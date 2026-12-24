import { createCipheriv, createHash, randomBytes } from "crypto";
import { getVelvPayConfig } from "@/lib/env";
import { logStructured } from "@/lib/logger";
import { NIGERIAN_BANKS } from "@/lib/nigerian-banks";
import type {
  InitializeCheckoutInput,
  InitializeCheckoutResult,
  PaymentProvider,
  ResolveBankAccountInput,
  ResolveBankAccountResult,
  VerifyTransactionResult,
} from "./types";

export interface SlimBankItem {
  code: string;
  name: string;
}

const BANK_LIST_TTL_MS = 24 * 60 * 60 * 1000;
let bankListCache: { items: SlimBankItem[]; expiresAt: number } | null = null;

export function clearVelvPayBankListCacheForTests() {
  bankListCache = null;
}

export function normalizeVelvPayBankList(raw: unknown): SlimBankItem[] {
  const arr = Array.isArray((raw as { data?: unknown })?.data)
    ? ((raw as { data: unknown[] }).data)
    : Array.isArray(raw)
      ? (raw as unknown[])
      : [];

  const byCode = new Map<string, SlimBankItem>();
  for (const entry of arr) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    const code = typeof item.code === "string" ? item.code.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!code || !name || byCode.has(code)) continue;
    byCode.set(code, { code, name });
  }

  return Array.from(byCode.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export function getFallbackBankList(): SlimBankItem[] {
  const byCode = new Map<string, SlimBankItem>();
  for (const b of NIGERIAN_BANKS) {
    if (!byCode.has(b.code)) {
      byCode.set(b.code, { code: b.code, name: b.name });
    }
  }
  return Array.from(byCode.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchVelvPayBankList(): Promise<{
  banks: SlimBankItem[];
  source: "velvpay" | "fallback";
}> {
  if (bankListCache && bankListCache.expiresAt > Date.now()) {
    return { banks: bankListCache.items, source: "velvpay" };
  }

  try {
    const requestRef = `bnkl_${Date.now()}_${randomBytes(4).toString("hex")}`;
    const { headers, baseUrl } = buildVelvPayHeaders(requestRef, false);
    const res = await fetch(`${baseUrl}/general/bank-list`, {
      method: "GET",
      headers,
      next: { revalidate: 86400 },
    });

    const json = await res.json().catch(() => null);
    const normalized = normalizeVelvPayBankList(json);
    if (!res.ok || normalized.length === 0) {
      logStructured("warn", "velvpay.bank_list_fallback", {
        httpStatus: res.status,
        count: normalized.length,
      });
      return { banks: getFallbackBankList(), source: "fallback" };
    }

    bankListCache = {
      items: normalized,
      expiresAt: Date.now() + BANK_LIST_TTL_MS,
    };
    return { banks: normalized, source: "velvpay" };
  } catch (err) {
    logStructured("warn", "velvpay.bank_list_error", {
      reason: err instanceof Error ? err.message : "unknown",
    });
    return { banks: getFallbackBankList(), source: "fallback" };
  }
}

export function extractVelvPayAccountName(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const root = payload as Record<string, unknown>;
  const data =
    root.data && typeof root.data === "object"
      ? (root.data as Record<string, unknown>)
      : null;

  const candidates = [
    data?.account_name,
    data?.accountName,
    data?.name,
    root.account_name,
    root.accountName,
  ];

  for (const val of candidates) {
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

/**
 * OpenSSL EVP_BytesToKey (MD5) key/IV derivation matching CryptoJS.AES.encrypt(plaintext, passphrase).
 */
function evpBytesToKey(password: string, salt: Buffer): { key: Buffer; iv: Buffer } {
  const passBuf = Buffer.from(password, "utf8");
  const blocks: Buffer[] = [];
  let prev = Buffer.alloc(0);

  while (Buffer.concat(blocks).length < 48) {
    const hash = createHash("md5");
    if (prev.length > 0) hash.update(prev);
    hash.update(passBuf);
    hash.update(salt);
    prev = hash.digest();
    blocks.push(prev);
  }

  const derived = Buffer.concat(blocks);
  return {
    key: derived.subarray(0, 32),
    iv: derived.subarray(32, 48),
  };
}

/**
 * Generates VelvPay's `api-key` header:
 * CryptoJS-compatible AES-256-CBC encryption of `secretKey + publicKey + referenceId`.
 */
export function generateVelvPayApiKey(params: {
  secretKey: string;
  publicKey: string;
  referenceId: string;
  encryptionKey?: string;
}): string {
  const plaintext = `${params.secretKey}${params.publicKey}${params.referenceId}`;
  const passphrase = params.encryptionKey || params.secretKey;
  const salt = randomBytes(8);
  const { key, iv } = evpBytesToKey(passphrase, salt);
  const cipher = createCipheriv("aes-256-cbc", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from("Salted__", "utf8"), salt, encrypted]).toString("base64");
}

function buildVelvPayHeaders(referenceId: string, includeIdempotency = false) {
  const cfg = getVelvPayConfig();
  if (!cfg.publicKey || !cfg.secretKey) {
    throw new Error("VelvPay is not configured.");
  }

  const apiKey = generateVelvPayApiKey({
    secretKey: cfg.secretKey,
    publicKey: cfg.publicKey,
    referenceId,
    encryptionKey: cfg.encryptionKey,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "public-key": cfg.publicKey,
    "reference-id": referenceId,
    "api-key": apiKey,
  };
  if (includeIdempotency) {
    headers.idempotencykey = referenceId;
  }
  return { headers, baseUrl: cfg.baseUrl };
}

export function normalizeVelvPayStatus(rawStatus: unknown): string {
  const s = String(rawStatus ?? "pending").trim().toLowerCase();
  if (s === "confirmed" || s === "success" || s === "successful" || s === "00") {
    return "success";
  }
  if (s === "failed" || s === "abandoned" || s === "expired" || s === "cancelled") {
    return s;
  }
  return "pending";
}

export interface VelvPayVirtualAccountResult {
  reference: string;
  transactionId: string;
  accountNumber: string;
  bank: string;
  amountKobo: number;
  validityTime: number;
}

/**
 * Creates a dynamic virtual account (bank transfer) via VelvPay:
 * POST {baseUrl}/payment/collection/transaction
 */
export async function createVelvPayVirtualAccount(input: {
  amountKobo: number;
  email: string;
  reference: string;
  validityTime?: number;
}): Promise<VelvPayVirtualAccountResult> {
  const cfg = getVelvPayConfig();
  const requestRef = input.reference || `va_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const { headers, baseUrl } = buildVelvPayHeaders(requestRef, false);
  const validityTime = Math.max(
    5,
    Math.min(60, Math.floor(input.validityTime ?? cfg.vaValidityMinutes))
  );

  const res = await fetch(`${baseUrl}/payment/collection/transaction`, {
    method: "POST",
    headers: {
      ...headers,
      Authorization: `Bearer ${cfg.secretKey}`,
    },
    body: JSON.stringify({
      amount: input.amountKobo,
      isNaira: false,
      email: input.email,
      validityTime,
    }),
  });

  const json = await res.json().catch(() => ({}));
  const data = json?.data ?? {};
  const returnedStatus = String(data?.status ?? "");
  const returnedAmount = Number(data?.amount);
  const accountNumber = typeof data?.accountNumber === "string" ? data.accountNumber.trim() : "";
  const bank = typeof data?.bank === "string" ? data.bank.trim() : "";

  if (
    !res.ok ||
    json?.status !== "success" ||
    returnedStatus !== "00" ||
    !Number.isFinite(returnedAmount) ||
    returnedAmount !== input.amountKobo ||
    !accountNumber ||
    !bank
  ) {
    logStructured("error", "velvpay.virtual_account_failed", {
      httpStatus: res.status,
      sentAmountKobo: input.amountKobo,
      returnedAmount: Number.isFinite(returnedAmount) ? returnedAmount : null,
      velvStatus: returnedStatus || json?.status || null,
      velvMessage: String(data?.message || json?.msg || json?.message || "unknown"),
      reference: requestRef,
    });
    throw new Error("We couldn't start your payment. Please try again in a moment.");
  }

  return {
    reference: String(data.reference || requestRef),
    transactionId: String(data.transactionId || ""),
    accountNumber,
    bank,
    amountKobo: returnedAmount,
    validityTime: Number.isFinite(Number(data.validityTime))
      ? Number(data.validityTime)
      : validityTime,
  };
}

export const velvpayProvider: PaymentProvider = {
  id: "velvpay",

  async initializeCheckout(input: InitializeCheckoutInput): Promise<InitializeCheckoutResult> {
    const cfg = getVelvPayConfig();
    const { headers, baseUrl } = buildVelvPayHeaders(input.reference, true);

    const treeTitle =
      typeof input.metadata?.tree_slug === "string"
        ? `Gift on grove.ng/${input.metadata.tree_slug}`
        : "Grove Gift";

    const payload: Record<string, unknown> = {
      amount: input.amountKobo,
      title: treeTitle,
      description: "Grove gift box checkout",
      currency: input.currency.toLowerCase(),
      isNaira: false,
      chargeCustomer: false,
      redirectUrl: input.callbackUrl,
    };

    if (cfg.merchantPayerInfoEnabled) {
      payload.contactInfo = {
        name:
          typeof input.metadata?.giver_name === "string" &&
          input.metadata.giver_name.trim().length > 0
            ? input.metadata.giver_name.trim().slice(0, 60)
            : "Grove Giver",
        emailAddress: input.email,
      };
    }

    const res = await fetch(`${baseUrl}/payment/initiate`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({}));
    const authorizationUrl =
      json?.link ||
      json?.data?.link ||
      json?.data?.authorizationUrl ||
      json?.authorizationUrl;

    if (!res.ok || json?.status === "error" || !authorizationUrl) {
      const providerMessage =
        json?.reason || json?.msg || json?.message || "Missing checkout link";
      logStructured("error", "velvpay_initiate_failed", {
        status: res.status,
        message: String(providerMessage),
        reference: input.reference,
      });
      throw new Error("We couldn't start your payment. Please try again in a moment.");
    }

    return {
      authorizationUrl: String(authorizationUrl),
      reference: input.reference,
    };
  },

  async verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    const requestRef = `vfy_${Date.now()}_${randomBytes(4).toString("hex")}`;
    const { headers, baseUrl } = buildVelvPayHeaders(requestRef, false);

    const res = await fetch(
      `${baseUrl}/payment/collection/transaction/details?transaction_id=${encodeURIComponent(
        reference
      )}`,
      {
        method: "GET",
        headers,
        cache: "no-store",
      }
    );

    const json = await res.json().catch(() => ({}));
    const tx = json?.data ?? json;
    const status = normalizeVelvPayStatus(tx?.status ?? tx?.data?.status);

    let amountKobo = 0;
    if (typeof tx?.amount === "number" && Number.isFinite(tx.amount)) {
      amountKobo = Math.round(tx.amount);
    } else if (typeof tx?.amountInNaira === "number" && Number.isFinite(tx.amountInNaira)) {
      amountKobo = Math.round(tx.amountInNaira * 100);
    }

    const currency = String(tx?.currency ?? "NGN").toUpperCase();

    return {
      verified: Boolean(res.ok && json?.status !== "error" && status === "success"),
      status,
      amountKobo,
      currency,
    };
  },

  async resolveBankAccount(input: ResolveBankAccountInput): Promise<ResolveBankAccountResult> {
    const requestRef = `bnk_${Date.now()}_${randomBytes(4).toString("hex")}`;
    const { headers, baseUrl } = buildVelvPayHeaders(requestRef, false);

    const url = `${baseUrl}/general/bank-account-detail?account_number=${encodeURIComponent(
      input.accountNumber
    )}&bank_code=${encodeURIComponent(input.bankCode)}`;

    const res = await fetch(url, {
      method: "GET",
      headers,
      cache: "no-store",
    });

    const json = await res.json().catch(() => ({}));
    const accountName = extractVelvPayAccountName(json);

    if (!res.ok || json?.status === "error" || !accountName) {
      const rootKeys =
        json && typeof json === "object" ? Object.keys(json as Record<string, unknown>) : [];
      const dataObj = (json as { data?: unknown })?.data;
      const dataKeys =
        dataObj && typeof dataObj === "object"
          ? Object.keys(dataObj as Record<string, unknown>)
          : [];
      const velvErr =
        typeof json?.err === "string"
          ? json.err
          : typeof json?.message === "string"
            ? json.message
            : typeof json?.msg === "string"
              ? json.msg
              : typeof json?.reason === "string"
                ? json.reason
                : null;
      logStructured("warn", "velvpay.resolve_bank_failed", {
        httpStatus: res.status,
        velvErr,
        rootKeys,
        dataKeys,
      });
      if (res.status === 404) {
        throw new Error(
          "We couldn't find that account at this bank. Check the bank and account number."
        );
      }
      throw new Error("We couldn't verify this account. Check the details and try again.");
    }

    return { accountName };
  },
};
