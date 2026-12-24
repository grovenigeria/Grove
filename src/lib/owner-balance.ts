export interface StoredGiftAmounts {
  amount_kobo?: number | null;
  charge_kobo?: number | null;
  fee_kobo?: number | null;
}

export interface StoredPayoutAmounts {
  amount_kobo?: number | null;
  status?: string | null;
}

/**
 * Amount actually paid by the giver in kobo (stored `charge_kobo`, falling back to `amount_kobo`).
 */
export function getGiftPaidKobo(gift: StoredGiftAmounts): number {
  const charge = Number(gift.charge_kobo);
  if (Number.isFinite(charge) && charge > 0) return charge;
  const amount = Number(gift.amount_kobo ?? 0);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/**
 * Amount the tree owner receives per confirmed gift:
 * amount actually paid by the giver minus the stored platform fee.
 */
export function getGiftOwnerReceivesKobo(gift: StoredGiftAmounts): number {
  const paid = getGiftPaidKobo(gift);
  const fee = Math.max(0, Number(gift.fee_kobo ?? 0) || 0);
  return Math.max(0, paid - fee);
}

/**
 * Computes available owner balance from stored confirmed gifts and non-rejected payouts.
 */
export function computeOwnerAvailableBalanceKobo(
  gifts: StoredGiftAmounts[],
  payouts: StoredPayoutAmounts[]
): number {
  const totalReceivable = gifts.reduce(
    (sum, g) => sum + getGiftOwnerReceivesKobo(g),
    0
  );
  const committedPayouts = payouts
    .filter(
      (p) =>
        p.status === "pending" ||
        p.status === "processing" ||
        p.status === "paid"
    )
    .reduce((sum, p) => sum + Math.max(0, Number(p.amount_kobo ?? 0) || 0), 0);

  return Math.max(0, totalReceivable - committedPayouts);
}
