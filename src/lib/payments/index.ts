import { getPaymentProvider, type PaymentProviderId } from "@/lib/env";
import { paystackProvider } from "./paystack";
import type { PaymentProvider } from "./types";
import { velvpayProvider } from "./velvpay";

export type {
  InitializeCheckoutInput,
  InitializeCheckoutResult,
  PaymentProvider,
  ResolveBankAccountInput,
  ResolveBankAccountResult,
  VerifyTransactionResult,
} from "./types";
export { paystackProvider } from "./paystack";
export { velvpayProvider } from "./velvpay";

export function getPaymentClient(providerOverride?: PaymentProviderId): PaymentProvider {
  const provider = providerOverride ?? getPaymentProvider();
  if (provider === "velvpay") {
    return velvpayProvider;
  }
  if (provider === "paystack") {
    return paystackProvider;
  }
  throw new Error("Mock payment mode does not use a live PaymentProvider client.");
}
