import { getPaymentProvider, type PaymentProviderId } from "@/lib/env";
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
export { velvpayProvider } from "./velvpay";

export function getPaymentClient(providerOverride?: PaymentProviderId): PaymentProvider {
  const provider = providerOverride ?? getPaymentProvider();
  if (provider === "velvpay") {
    return velvpayProvider;
  }
  throw new Error("Mock payment mode does not use a live PaymentProvider client.");
}
