import type {
  InitializeCheckoutInput,
  InitializeCheckoutResult,
  PaymentProvider,
  ResolveBankAccountInput,
  ResolveBankAccountResult,
  VerifyTransactionResult,
} from "./types";

/**
 * VelvPay payment provider skeleton.
 * All methods intentionally throw until VelvPay API documentation and credentials are added.
 */
export const velvpayProvider: PaymentProvider = {
  id: "velvpay",

  async initializeCheckout(_input: InitializeCheckoutInput): Promise<InitializeCheckoutResult> {
    void _input;
    throw new Error("VelvPay not configured");
  },

  async verifyTransaction(_reference: string): Promise<VerifyTransactionResult> {
    void _reference;
    throw new Error("VelvPay not configured");
  },

  async resolveBankAccount(_input: ResolveBankAccountInput): Promise<ResolveBankAccountResult> {
    void _input;
    throw new Error("VelvPay not configured");
  },
};
