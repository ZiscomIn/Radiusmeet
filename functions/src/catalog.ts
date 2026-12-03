/**
 * Server-trusted prices. Keep in sync with src/lib/billing.ts (CREDIT_PACKS)
 * and src/lib/economy.ts (ECONOMY). The client values are for display only;
 * these are the ones that move credits.
 */
export const PACKS = [
  { id: "starter", productId: "radiusmeet_credits_starter", credits: 40 },
  { id: "plus", productId: "radiusmeet_credits_plus", credits: 120 },
  { id: "night", productId: "radiusmeet_credits_night", credits: 300 },
] as const;

export type Pack = (typeof PACKS)[number];

export function packByProductId(productId: string): Pack | undefined {
  return PACKS.find((p) => p.productId === productId);
}

export const SERVER_ECONOMY = {
  womanWelcomeCredits: 250,
  withdrawCreditsRequired: 1000,
  withdrawUsd: 10,
  withdrawCreditReward: 100,
  /** Largest single spend the client may ask for (a minute of video is 15). */
  maxSpendPerCall: 100,
  /** A call connect fee can only be refunded within this window. */
  callRefundWindowMs: 15 * 60 * 1000,
  /** Call connect fees that may be refunded (Q7: refund when nobody answers). */
  refundableReasons: ["call_connect_video", "call_connect_audio"],
} as const;
