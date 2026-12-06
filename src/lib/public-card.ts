/**
 * Task 66 (contacts step 2): the "About" line and the public card strangers see in Meet new people.
 * Public card: first name, photos, age RANGE (never the exact age), About (only if allowed), up to
 * 3 chat goals, ~distance, badge. Never phone, email, exact age, area name or last seen.
 */
export const ABOUT_MAX = 140;

export const ABOUT_PRESETS = [
  "New here, say hi 👋",
  "Coffee, music and good conversations ☕",
  "Looking for friends to chat with 🙂",
  "Love games and a bit of fun 🎮",
  "Happy to help you practise my language 🌍",
] as const;

export const CHAT_GOALS = ["Friendship", "Chat & fun", "Games", "Dating", "Marriage", "Language exchange", "Just talk"] as const;
export type ChatGoal = (typeof CHAT_GOALS)[number];
export const MAX_GOALS = 3;

export function cleanGoals(v: unknown): ChatGoal[] {
  if (!Array.isArray(v)) return [];
  const out: ChatGoal[] = [];
  for (const g of v) if ((CHAT_GOALS as readonly string[]).includes(g) && !out.includes(g)) out.push(g as ChatGoal);
  return out.slice(0, MAX_GOALS);
}

export function cleanAbout(v: string): string {
  return Array.from((v ?? "").replace(/\s+/g, " ").trim()).slice(0, ABOUT_MAX).join("");
}

/** 18-24, 25-29, 30-34, ... (5-year buckets, never the exact age). */
export function ageRange(age: number | null | undefined): string {
  const a = Math.floor(Number(age) || 0);
  if (a < 18) return "";
  if (a < 25) return "18–24";
  if (a >= 60) return "60+";
  const lo = a - (a % 5);
  return `${lo}–${lo + 4}`;
}

/** Task 105: every age range the rules accept on the public profile ("" = unknown). */
export const AGE_RANGES = ["", "18–24", "25–29", "30–34", "35–39", "40–44", "45–49", "50–54", "55–59", "60+"] as const;

/** Task 105: an age inside a range (its lower bound), so ageRange(ageFromRange(r)) === r. */
export function ageFromRange(range: unknown): number {
  const m = /^(\d+)/.exec(String(range ?? ""));
  return m ? Number(m[1]) : 0;
}

/** Fields that never go on the public profile (task 105); they live in profiles/{uid}/contactCard/main. */
export const PRIVATE_CARD_KEYS = ["age", "area", "birthDate"] as const;

export type ContactCard = { age: number; area: string; bio: string };

/**
 * Task 105: split my profile into the public card (anyone signed in may read it) and the contact
 * card (only me and my contacts). About goes public only when aboutPublic is not false.
 */
export function splitPublicCard<T extends { age?: number | null; area?: string | null; bio?: string | null; aboutPublic?: boolean }>(
  p: T,
): { publicFields: Omit<T, "age" | "area" | "bio"> & { ageRange: string; bio: string | null }; card: ContactCard } {
  const { age, area, bio, ...rest } = p as T & { birthDate?: unknown };
  delete (rest as { birthDate?: unknown }).birthDate;
  const about = String(bio ?? "");
  return {
    publicFields: { ...(rest as Omit<T, "age" | "area" | "bio">), ageRange: ageRange(age), bio: p.aboutPublic === false ? null : about },
    card: { age: Math.floor(Number(age) || 0), area: String(area ?? ""), bio: about },
  };
}
