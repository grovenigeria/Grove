import { getPaymentProvider, isMockPaymentsEnabled } from "@/lib/env";
import { findNigerianBank } from "@/lib/nigerian-banks";
import { paystackProvider } from "@/lib/payments/paystack";
import {
  fetchVelvPayBankList,
  getFallbackBankList,
  velvpayProvider,
  type SlimBankItem,
} from "@/lib/payments/velvpay";

export const ACCOUNT_VERIFY_ERROR =
  "We couldn't verify this account. Check the details and try again.";
export const ACCOUNT_NOT_FOUND_ERROR =
  "We couldn't find that account at this bank. Check the bank and account number.";

export type BankResolverProviderId = "velvpay" | "paystack" | "mock";

export interface BankResolver {
  readonly id: BankResolverProviderId;
  resolveAccount(
    bankCode: string,
    accountNumber: string
  ): Promise<{ accountName: string }>;
}

export function getBankResolverProviderId(): BankResolverProviderId {
  const configured = process.env.BANK_RESOLVER_PROVIDER?.trim().toLowerCase();
  const isProd = process.env.NODE_ENV === "production";

  if (isProd && configured === "mock") {
    throw new Error("BANK_RESOLVER_PROVIDER=mock is forbidden in production.");
  }

  if (configured === "velvpay" || configured === "paystack") {
    return configured;
  }
  if (configured === "mock") {
    return "mock";
  }

  const paymentProvider = getPaymentProvider();
  if (paymentProvider === "velvpay") {
    return "velvpay";
  }

  if (isMockPaymentsEnabled()) {
    if (isProd) {
      throw new Error("Mock BankResolver is forbidden in production.");
    }
    return "mock";
  }

  if (paymentProvider === "mock") {
    if (isProd) {
      throw new Error("Mock BankResolver is forbidden in production.");
    }
    return "mock";
  }

  return paymentProvider;
}

export function validateBankAccountInput(
  bankCode: string,
  accountNumber: string,
  banks?: SlimBankItem[]
): { ok: true; bankName: string } | { ok: false; error: string } {
  const trimmedCode = bankCode.trim();
  const matched = banks
    ? banks.find((b) => b.code === trimmedCode)
    : findNigerianBank(trimmedCode);

  if (!matched) {
    return { ok: false, error: "Select a valid Nigerian bank or fintech." };
  }
  if (!/^\d{10}$/.test(accountNumber)) {
    return { ok: false, error: "Account number must be exactly 10 digits." };
  }
  return { ok: true, bankName: matched.name };
}

export async function getActiveBankList(): Promise<{
  banks: SlimBankItem[];
  source: "velvpay" | "fallback";
}> {
  const provider = getBankResolverProviderId();
  if (provider === "velvpay") {
    return fetchVelvPayBankList();
  }
  return { banks: getFallbackBankList(), source: "fallback" };
}

export async function validateBankAccountWithActiveList(
  bankCode: string,
  accountNumber: string
): Promise<{ ok: true; bankName: string } | { ok: false; error: string }> {
  const { banks } = await getActiveBankList();
  return validateBankAccountInput(bankCode, accountNumber, banks);
}

export function getBankResolver(): BankResolver {
  const provider = getBankResolverProviderId();

  if (provider === "mock") {
    return {
      id: "mock",
      async resolveAccount(bankCode: string, accountNumber: string) {
        const check = validateBankAccountInput(bankCode, accountNumber);
        if (!check.ok) throw new Error(check.error);
        return { accountName: "GROVE TEST ACCOUNT" };
      },
    };
  }

  if (provider === "velvpay") {
    return {
      id: "velvpay",
      async resolveAccount(bankCode: string, accountNumber: string) {
        const check = await validateBankAccountWithActiveList(bankCode, accountNumber);
        if (!check.ok) {
          throw new Error(ACCOUNT_VERIFY_ERROR);
        }
        try {
          return await velvpayProvider.resolveBankAccount({
            bankCode: bankCode.trim(),
            accountNumber,
          });
        } catch (err) {
          if (err instanceof Error && err.message === ACCOUNT_NOT_FOUND_ERROR) {
            throw err;
          }
          throw new Error(ACCOUNT_VERIFY_ERROR);
        }
      },
    };
  }

  return {
    id: "paystack",
    async resolveAccount(bankCode: string, accountNumber: string) {
      const check = validateBankAccountInput(bankCode, accountNumber);
      if (!check.ok) throw new Error(check.error);
      try {
        return await paystackProvider.resolveBankAccount({
          bankCode: bankCode.trim(),
          accountNumber,
        });
      } catch {
        throw new Error(ACCOUNT_VERIFY_ERROR);
      }
    },
  };
}

export interface BankVerificationState {
  bankCode: string;
  accountNumber: string;
  verifiedName: string | null;
  confirmed: boolean;
}

export function updateBankField(
  prev: BankVerificationState,
  patch: Partial<Pick<BankVerificationState, "bankCode" | "accountNumber">>
): BankVerificationState {
  const nextBank = patch.bankCode ?? prev.bankCode;
  const nextAcct =
    patch.accountNumber !== undefined
      ? patch.accountNumber.replace(/\D/g, "").slice(0, 10)
      : prev.accountNumber;

  const changed = nextBank !== prev.bankCode || nextAcct !== prev.accountNumber;
  return {
    bankCode: nextBank,
    accountNumber: nextAcct,
    verifiedName: changed ? null : prev.verifiedName,
    confirmed: changed ? false : prev.confirmed,
  };
}

export function canSaveVerifiedBank(state: BankVerificationState): boolean {
  return (
    state.bankCode.trim().length >= 2 &&
    /^\d{10}$/.test(state.accountNumber) &&
    Boolean(state.verifiedName && state.verifiedName.trim().length >= 2) &&
    state.confirmed
  );
}

export function isSavedAccountVerified(
  profile:
    | {
        bank_code?: string | null;
        bank_name?: string | null;
        account_number?: string | null;
        account_name?: string | null;
      }
    | null
    | undefined,
  options?: { provider?: BankResolverProviderId }
): boolean {
  if (!profile) return false;
  const code = profile.bank_code?.trim() ?? "";
  if (!code || !profile.bank_name?.trim()) return false;
  if (!/^\d{10}$/.test(profile.account_number ?? "")) return false;
  if (!profile.account_name || profile.account_name.trim().length < 2) return false;
  if (profile.account_name === "Verified Account Holder") return false;

  // Legacy 3-digit codes (e.g. "058") must be re-verified when VelvPay is active
  if (options?.provider === "velvpay" && /^\d{3}$/.test(code)) {
    return false;
  }

  return true;
}
