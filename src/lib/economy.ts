/**
 * RadiusMeet freemium economy (coin-style chat apps).
 */

export const ECONOMY = {
  /** Max free conversations for a new account (no plan). */
  freeChatsOnSignup: 10,
  /**
   * Free outgoing text messages per DAY, counted across all chats (task 16).
   * Resets at midnight on the phone's own clock. Only used while the chat paywall is ON.
   */
  freeMessagesPerDayWomen: 50,
  /** Men (and anyone not set as a woman) get this many free messages a day. */
  freeMessagesPerDayMen: 10,
  /**
   * Gifts (all GIFT_PRESETS are "special" gifts) always cost credits for men.
   * Women get this many free gifts per day, then pay like everyone else.
   * Count still waiting on the owner (questions.md Q15); 3 is the placeholder.
   */
  womanFreeGiftsPerDay: 3,
  /** Free readable peer messages per conversation (then unlock with credits). */
  freeReadsPerChat: 5,
  /** @deprecated kept for wallet shape / migration; not used for new logic */
  freeTextsOnSignup: 0,
  /** One-time credits for woman accounts after setup (engagement / attract buyers). */
  womanWelcomeCredits: 250,
  sendMessageCredits: 1,
  unlockMessageCredits: 1,
  sendGiftCredits: 8,
  unlockGiftCredits: 5,
  unlockPhotoCredits: 4,
  videoFreeSeconds: 10,
  videoCreditsPerMinute: 15,
  /** Charged once when you place a video call (even practice). */
  videoCallStartCredits: 5,
  /**
   * Voice-only calls. Paid on purpose (cheaper than video) so nobody can
   * spam-call women for free. Same flow as video: connect fee, refunded on no answer.
   */
  audioFreeSeconds: 10,
  audioCreditsPerMinute: 10,
  audioCallStartCredits: 3,
  /** Share of payer's video spend credited to woman peer */
  videoCreatorShare: 0.3,
  /** Credits credited to woman when someone unlocks her message */
  girlEarnOnMessageUnlock: 1,
  /** When someone sends her a gift (from the gift spend) */
  girlEarnOnGiftReceived: 3,
  /** When someone unlocks her photo */
  girlEarnOnPhotoUnlock: 2,
  starterUnlockCredits: 40,
  /**
   * Woman reward points (not auto-cash).
   * At this threshold she can notify admin; admin pays cash OR grants credit reward.
   * User purchases still go to admin via Google Play → bank.
   */
  withdrawCreditsRequired: 1000,
  /** Suggested cash reward when admin marks paid (manual) */
  withdrawUsd: 10,
  /** Optional credit reward admin can grant instead of / with cash */
  withdrawCreditReward: 100,
  /** Earnings older than this do not count toward withdraw */
  withdrawWindowMs: 1000 * 60 * 60 * 24 * 183, // ~6 months
  /**
   * Task 50: the first `foundingMemberLimit` real members get the "Founding member" badge and
   * these one-time free welcome credits (counted on the server in backend mode, per device locally).
   */
  foundingMemberCredits: 20,
  foundingMemberLimit: 500,

} as const;

/**
 * ONE switch for the text-chat paywall (free messages per day, 1 credit per message after,
 * locked peer replies after the free reads, max free chats without a plan).
 * OFF for now (free text chat while the app grows). Set to `true` before public launch.
 */
export const CHAT_PAYWALL_ENABLED = false;

/** localStorage key that can turn the paywall ON at runtime (used by the e2e tests). */
export const CHAT_PAYWALL_OVERRIDE_KEY = "radiusmeet.chatPaywall";

/**
 * Is the text-chat paywall active? The runtime override can only turn it ON,
 * never off, so editing storage can't be used to skip charges.
 */
export function isChatPaywallEnabled(): boolean {
  if (CHAT_PAYWALL_ENABLED) return true;
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(CHAT_PAYWALL_OVERRIDE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Free text messages per day for this gender (task 16). */
export function freeMessagesPerDayFor(gender: string | undefined): number {
  return gender === "woman" ? ECONOMY.freeMessagesPerDayWomen : ECONOMY.freeMessagesPerDayMen;
}

// ---------- batch 3 (2026-12-02) ----------

/**
 * Men <-> women only (task 20). Exactly one side must be a woman. Nonbinary accounts are on the
 * men's side (same as their free limits).
 */
export function isWomanSide(gender: string | undefined | null): boolean {
  return gender === "woman";
}
export function canPairGenders(a: string | undefined | null, b: string | undefined | null): boolean {
  if (!a || !b) return true; // unknown gender (e.g. a sample shell): let other checks decide
  return isWomanSide(a) !== isWomanSide(b);
}

export const BATCH3 = {
  /** Task 24: a woman earns this share of the tokens men spend on her. */
  earningsShare: 0.1,
  /**
   * Task 26/27/25: dollar value of one token = the cheapest price a buyer pays per token
   * (biggest pack, no bonus). Earnings are kept in tokens; USD = tokens x this.
   * Converting earnings to tokens is then 1:1 (same price buyers pay).
   */
  tokenUsd: 19.99 / 300,
  /** Task 25: minimum withdraw, in USD. */
  withdrawMinUsd: 20,
  /** Task 25: pending withdraw requests are auto-checked after this long. */
  withdrawAutoApproveMs: 7 * 24 * 60 * 60 * 1000,
  /** Task 8: daily login reward (men side only). */
  dailyRewardMen: 2,
  dailyStreakBonus: 5,
  dailyStreakDays: 7,
  /** Task 23: "Gift tokens" amounts a man can send. */
  giftTokenAmounts: [10, 25, 50, 100] as const,
  /** Task 28: distinct reporters before the person is hidden from them + flagged to the admin. */
  reportsToHide: 3,
  /** Task 29: after a selfie warning, the account is banned automatically after this long. */
  selfieWarnMs: 2 * 24 * 60 * 60 * 1000,
  /** Task 27: badge window. */
  badgeWindowMs: 30 * 24 * 60 * 60 * 1000,
} as const;

export type SpenderBadge = "bronze" | "silver" | "gold" | "diamond";

/** Task 27: badge from USD spent in the last 30 days. */
export function badgeForSpendUsd(usd: number): SpenderBadge {
  if (usd >= 100) return "diamond";
  if (usd >= 25) return "gold";
  if (usd >= 5) return "silver";
  return "bronze";
}

export const BADGE_INFO: Record<SpenderBadge | "star", { label: string; emoji: string; bonus: number }> = {
  bronze: { label: "Bronze", emoji: "🥉", bonus: 0 },
  silver: { label: "Silver", emoji: "🥈", bonus: 0 },
  gold: { label: "Gold", emoji: "🥇", bonus: 0.05 },
  diamond: { label: "Diamond", emoji: "💎", bonus: 0.1 },
  star: { label: "Star", emoji: "⭐", bonus: 0 },
};

export function tokensToUsd(tokens: number): number {
  return Math.round(tokens * BATCH3.tokenUsd * 100) / 100;
}

export type MessageKind = "text" | "gift" | "photo" | "system";

export const GIFT_PRESETS = [
  { id: "heart", label: "Heart", emoji: "💕", blurb: "A warm hello" },
  { id: "rose", label: "Rose", emoji: "🌹", blurb: "Classic" },
  { id: "star", label: "Star", emoji: "⭐", blurb: "You're a star" },
] as const;

/**
 * Task 77: the four 3D gifts (files in public/gifts/<id>.glb + .webp). While the chat paywall
 * switch is OFF they are free, up to GIFT_3D_FREE_PER_DAY per user per day; with the switch ON
 * they cost like any other gift (sendGiftCredits, women's daily free gifts apply).
 */
export const GIFT_3D_PRESETS = [
  { id: "rose-bouquet", label: "Rose bouquet", emoji: "🌹" },
  { id: "heart-balloon", label: "Heart balloon", emoji: "🎈" },
  { id: "diamond-ring", label: "Diamond ring", emoji: "💍" },
  { id: "royal-crown", label: "Royal crown", emoji: "👑" },
] as const;
export const GIFT_3D_FREE_PER_DAY = 5;
export const isGift3DId = (id: unknown): boolean => GIFT_3D_PRESETS.some((g) => g.id === id);

export const HOBBY_OPTIONS = [
  "Music",
  "Travel",
  "Fitness",
  "Cooking",
  "Movies",
  "Reading",
  "Gaming",
  "Dance",
  "Photography",
  "Sports",
  "Art",
  "Fashion",
] as const;

export type SmokeDrink = "no" | "sometimes" | "yes" | "prefer_not";
