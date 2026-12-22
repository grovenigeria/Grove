import { createCipheriv, createHash, randomBytes } from "crypto";
import { getVelvPayConfig } from "@/lib/env";
import { logStructured } from "@/lib/logger";
import type {
  InitializeCheckoutInput,
  InitializeCheckoutResult,
  PaymentProvider,
  ResolveBankAccountInput,
  ResolveBankAccountResult,
  VerifyTransactionResult,
} from "./types";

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
    const accountName =
      json?.data?.account_name ||
      json?.data?.accountName ||
      json?.account_name ||
      json?.accountName;

    if (!res.ok || json?.status === "error" || !accountName) {
      throw new Error(
        json?.reason || json?.msg || json?.message || "Could not verify bank account."
      );
    }

    return { accountName: String(accountName) };
  },
};
