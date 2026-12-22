import type { PaymentProviderId } from "@/lib/env";

export interface InitializeCheckoutInput {
  email: string;
  amountKobo: number;
  currency: "NGN";
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}

export interface InitializeCheckoutResult {
  authorizationUrl: string;
  reference: string;
}

export interface VerifyTransactionResult {
  verified: boolean;
  status: string;
  amountKobo: number;
  currency: string;
}

export interface ResolveBankAccountInput {
  bankCode: string;
  accountNumber: string;
}

export interface ResolveBankAccountResult {
  accountName: string;
}

export interface PaymentProvider {
  readonly id: PaymentProviderId;
  initializeCheckout(input: InitializeCheckoutInput): Promise<InitializeCheckoutResult>;
  verifyTransaction(reference: string): Promise<VerifyTransactionResult>;
  resolveBankAccount(input: ResolveBankAccountInput): Promise<ResolveBankAccountResult>;
}
