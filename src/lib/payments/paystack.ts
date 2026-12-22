import type {
  InitializeCheckoutInput,
  InitializeCheckoutResult,
  PaymentProvider,
  ResolveBankAccountInput,
  ResolveBankAccountResult,
  VerifyTransactionResult,
} from "./types";

function getPaystackSecret(): string {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    throw new Error("Paystack is not configured. Enable MOCK_PAYMENTS=true for local testing.");
  }
  return secret;
}

export const paystackProvider: PaymentProvider = {
  id: "paystack",

  async initializeCheckout(input: InitializeCheckoutInput): Promise<InitializeCheckoutResult> {
    const secret = getPaystackSecret();
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountKobo,
        currency: input.currency,
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.status || !json.data?.authorization_url) {
      throw new Error(json.message || "Payment provider could not initialize checkout.");
    }

    return {
      authorizationUrl: json.data.authorization_url,
      reference: input.reference,
    };
  },

  async verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
    const secret = getPaystackSecret();
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secret}` },
        cache: "no-store",
      }
    );
    const json = await res.json();
    const tx = json?.data;

    const status = String(tx?.status ?? "pending");
    const currency = String(tx?.currency ?? "").toUpperCase();
    const amountKobo = Number(tx?.amount ?? 0);

    return {
      verified: Boolean(res.ok && json.status && status === "success"),
      status,
      amountKobo,
      currency,
    };
  },

  async resolveBankAccount(input: ResolveBankAccountInput): Promise<ResolveBankAccountResult> {
    const secret = getPaystackSecret();
    const url = `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(
      input.accountNumber
    )}&bank_code=${encodeURIComponent(input.bankCode)}`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    });
    const json = await res.json();

    if (!res.ok || !json.status || !json.data?.account_name) {
      throw new Error(json.message || "Could not verify bank account.");
    }

    return { accountName: json.data.account_name };
  },
};
