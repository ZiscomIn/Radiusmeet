/**
 * Phone-only storage. Everything lives in localStorage on this device.
 * Delete the app / clear site data → profile is gone. No backend.
 * BUG-037: when signed in to Firebase the wallet is also mirrored to Firestore (wallet-sync.ts).
 */

import { encodeGeohash, findCity, isValidGeohash, nearestCity } from "@/lib/geo";
import {
  BADGE_INFO,
  BATCH3,
  ECONOMY,
  badgeForSpendUsd,
  canPairGenders,
  freeMessagesPerDayFor,
  isChatPaywallEnabled,
  isWomanSide,
  tokensToUsd,
  type MessageKind,
  type SpenderBadge,
} from "@/lib/economy";
import type { UserStatus } from "@/lib/presence";

export type Gender = "woman" | "man" | "nonbinary";
export type Seeking = "women" | "men" | "everyone";

export type LocalProfile = {
  userId: string;
  displayName: string;
  age: number;
  gender: Gender;
  seeking: Seeking;
  bio: string;
  /** Legacy single photo; prefer photos[] */
  photoData: string | null;
  /** At least 3 required at setup */
  photos: string[];
  email: string;
  phone: string;
  hobbies: string[];
  smoke: "no" | "sometimes" | "yes" | "prefer_not";
  drink: "no" | "sometimes" | "yes" | "prefer_not";
  area: string;
  /** Task 37: always null now. Exact coordinates are never stored (only `geohash`). */
  lat: number | null;
  lng: number | null;
  searchRadiusKm: number;
  /** Task 37: rounded ~1 km area (6-char geohash). */
  geohash?: string | null;
  /** Task 37: ISO country code, for "My country". */
  country?: string | null;
  /** Task 37 (women): show the city only, no distance. */
  hideDistance?: boolean;
  /** Task 37 (women): don't show me to people within 2 km. */
  hideNearby?: boolean;
  /** Task 37: travel mode city (Silver+), device only. */
  travelCity?: string | null;
  /** Task 49: "Search around" my current location (default) or my home area. */
  searchFrom?: "current" | "home";
  /** Task 49: home area the user typed (city/area name) and its rounded ~1 km cell. */
  homeArea?: string | null;
  homeGeohash?: string | null;
  homeCountry?: string | null;
  /** Task 49: my last device area, kept while searching from home (restored when switching back). */
  currentGeohash?: string | null;
  currentCountry?: string | null;
  currentArea?: string | null;
  /** Set for admin accounts */
  isAdmin?: boolean;
  /** Last time the app was open for this account, ms (task 7d). */
  lastActiveAt?: number;
  /** Available / Looking to chat / Busy / Away (task 13). */
  status?: UserStatus;
  /** Task 27: ⭐ Star, given by the admin only. */
  star?: boolean;
  /** Task 28/29: banned by the admin (or the selfie deadline). */
  banned?: boolean;
  bannedReason?: string;
  /** Task 29: live selfie from sign-up (never from the gallery). */
  selfie?: { data: string; pose: string; at: number };
  /** Task 29: admin review: auto (approved straight away), ok, warned. */
  selfieReview?: "auto" | "ok" | "warned";
  selfieWarnAt?: number;
  /** Task 84: ids (photoId) of my photos held for admin review (others don't see them yet). */
  pendingPhotos?: string[];
  /** Task 84: people I allowed to see my extra photos (photos[1..4]); locked for everyone else. */
  extraAccess?: string[];
  /** Task 84b: show my extra photos to everyone (off = hidden until I reveal them per person). */
  extrasPublic?: boolean;
  /** Task 99b: ids of extra photos the owner made visible to everyone (others stay hidden). */
  shownPhotos?: string[];
  /**
   * Task 66: "Meet new people" (Discover) on/off. Missing = an account from before the switch,
   * which already used Discover, so it stays ON (migration). New accounts are created with false.
   */
  discoverable?: boolean;
  /** Task 58/66/113: "People who have my number/email can find me" (ON by default). */
  findable?: boolean;
  /** Task 113: the user set the findable switch themselves (so the ON-by-default migration leaves it alone). */
  findableChosen?: boolean;
  /** Task 66: the "Enter Meet new people" intro was finished once (not repeated on return). */
  meetIntroDone?: boolean;
  /** vc19: confirmed "I'm 18 or older" + "I'll be kind and respectful" (setup or Explore Mode flow). */
  rulesAccepted?: boolean;
  /** Task 66 step 2: strangers may see my About line (missing = yes; contacts always see it). */
  aboutPublic?: boolean;
  /** Task 66 step 2: up to 3 chat goals on my public card. */
  goals?: string[];
};

/** Task 66: is this person in Meet new people? (missing field = old account = on) */
export function isDiscoverableProfile(p: Pick<LocalProfile, "discoverable"> | null | undefined): boolean {
  return Boolean(p) && p!.discoverable !== false;
}

/** Task 84: short stable id of a photo (FNV-1a of the data URL). */
export function photoId(data: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    h ^= data.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + data.length.toString(36);
}

/** Task 84: the main photo others may see (null while it waits for admin review). */
export function publicMainPhoto(p: Pick<LocalProfile, "photos" | "photoData" | "pendingPhotos"> | null | undefined): string | null {
  if (!p) return null;
  const main = p.photos?.[0] ?? p.photoData ?? null;
  if (!main) return null;
  return p.pendingPhotos?.includes(photoId(main)) ? null : main;
}

/** Task 84: extra photos (after the main one) that passed review. */
export function approvedExtras(p: Pick<LocalProfile, "photos" | "pendingPhotos"> | null | undefined): string[] {
  if (!p) return [];
  return (p.photos ?? []).slice(1, 5).filter((x) => !p.pendingPhotos?.includes(photoId(x)));
}

/** Task 84: extra photos of `ownerId` that `viewerId` may see (owner's allow list, local mode). */
export function localExtrasFor(ownerId: string, viewerId: string | null): string[] {
  const p = read().profiles[ownerId];
  if (!p || !viewerId) return [];
  const all = approvedExtras(p);
  if (ownerId === viewerId || p.extraAccess?.includes(viewerId)) return all;
  return all.filter((x) => isPhotoShown(p, x));
}

/** Task 99b: is this extra photo visible to everyone? (legacy "show all" switch counts as shown). */
export function isPhotoShown(p: Pick<LocalProfile, "shownPhotos" | "extrasPublic">, data: string): boolean {
  return p.shownPhotos ? p.shownPhotos.includes(photoId(data)) : Boolean(p.extrasPublic);
}

/** Task 99b: show / hide one of my extra photos for everyone. Returns the shown ids. */
export function setLocalPhotoShown(id: string, shown: boolean): string[] {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p) return [];
  const extras = (p.photos ?? []).slice(1).map(photoId);
  const cur = new Set(p.shownPhotos ?? (p.extrasPublic ? extras : []));
  if (shown) cur.add(id);
  else cur.delete(id);
  p.shownPhotos = [...cur].filter((x) => extras.includes(x));
  p.extrasPublic = false;
  write(s);
  return p.shownPhotos;
}

/**
 * Task 104: replace my photo list (Set as main / add / delete on the You page). Keeps the
 * shown / pending ids in step; `hide` is forced hidden (old main), `pending` is held for review.
 */
export function setLocalMyPhotos(photos: string[], opts: { hide?: string; pending?: string } = {}): LocalProfile | null {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p) return null;
  const oldExtras = (p.photos ?? []).slice(1).map(photoId);
  const shown = new Set(p.shownPhotos ?? (p.extrasPublic ? oldExtras : []));
  if (opts.hide) shown.delete(opts.hide);
  const ids = photos.map(photoId);
  p.photos = photos.slice(0, 5);
  p.photoData = p.photos[0] ?? null;
  p.shownPhotos = [...shown].filter((x) => ids.slice(1).includes(x));
  p.extrasPublic = false;
  const pend = new Set((p.pendingPhotos ?? []).filter((x) => ids.includes(x)));
  if (opts.pending) pend.add(opts.pending);
  p.pendingPhotos = [...pend];
  write(s);
  return p;
}

/** Task 84: allow / lock my extra photos for one person. Returns the new allow list. */
export function setLocalExtraAccess(viewerId: string, allow: boolean): string[] {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p || !viewerId || viewerId === me) return p?.extraAccess ?? [];
  const cur = new Set(p.extraAccess ?? []);
  if (allow) cur.add(viewerId);
  else cur.delete(viewerId);
  p.extraAccess = [...cur].slice(-500);
  write(s);
  return p.extraAccess;
}

/** Task 84b: show / hide my extra photos for everyone. */
export function setLocalExtrasPublic(on: boolean): boolean {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p) return false;
  p.extrasPublic = on;
  write(s);
  return on;
}

/** Task 84: mark one of my photos approved (the cloud says the admin approved it). */
export function markLocalPhotoApproved(userId: string, id: string) {
  const s = read();
  const p = s.profiles[userId];
  if (!p?.pendingPhotos?.includes(id)) return;
  p.pendingPhotos = p.pendingPhotos.filter((x) => x !== id);
  write(s);
}

/** Task 84: admin queue (local mode): photos held for review. */
export function listPhotoReviews() {
  const out: Array<{ userId: string; name: string; email: string; photoId: string; data: string; main: boolean }> = [];
  for (const p of Object.values(read().profiles)) {
    for (const id of p.pendingPhotos ?? []) {
      const i = (p.photos ?? []).findIndex((x) => photoId(x) === id);
      if (i < 0) continue;
      out.push({ userId: p.userId, name: p.displayName, email: p.email, photoId: id, data: p.photos[i], main: i === 0 });
    }
  }
  return out;
}

/** Task 84: admin approves (others can see it) or rejects (photo removed) a held photo. */
export function adminReviewPhoto(userId: string, id: string, action: "approve" | "reject"): boolean {
  const s = read();
  const p = s.profiles[userId];
  if (!p?.pendingPhotos?.includes(id)) return false;
  p.pendingPhotos = p.pendingPhotos.filter((x) => x !== id);
  if (action === "reject") {
    p.photos = (p.photos ?? []).filter((x) => photoId(x) !== id);
    p.photoData = p.photos[0] ?? null;
    // A rejected main photo is never shown: the next photo waits for review too.
    if (p.photos[0] && !p.pendingPhotos.includes(photoId(p.photos[0]))) p.pendingPhotos.push(photoId(p.photos[0]));
  }
  write(s);
  return true;
}

export type LocalWallet = {
  credits: number;
  freeTexts: number;
  hasPlan: boolean;
  /** Lifetime earnings total (display) */
  earnings: number;
  /** Lifetime credits spent buying unlocks/gifts/video (not packs) */
  creditsSpent: number;
  /** Pack purchase total credits bought */
  creditsPurchased: number;
  /** One-time woman welcome pack already applied */
  womanBonusGranted?: boolean;
  /** Task 50: founding member welcome credits given (once). */
  foundingBonusGranted?: boolean;
  /**
   * Task 107: welcome BONUS tokens still unspent (a part of `credits`). Spent first, not cashable,
   * never count toward a woman's earnings.
   */
  bonusCredits?: number;
  /** Task 107: the one-time welcome bonus was given (or decided). */
  welcomeBonusGranted?: boolean;
  /** Task 107 (local mode): account created on this device after the bonus existed. */
  welcomeBonusEligible?: boolean;
};

export type EarningsEntry = {
  amount: number;
  at: number;
  reason: string;
  /** Task 24/25: the spend this came from + who paid. */
  spendId?: string;
  fromId?: string;
  /** Task 25/26: set when used by a withdraw request ("w:<id>") or a conversion ("convert"). */
  claimedBy?: string;
};

export type PayoutMethod =
  | { method: "upi"; upiId: string }
  | { method: "bank"; accountName: string; accountNumber: string; ifsc: string }
  | { method: "paypal"; email: string };

export type WithdrawLine = { spenderId: string; spenderName: string; kinds: Record<string, number>; tokens: number; share: number };

export type WithdrawRequest = {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  amountCredits: number;
  amountUsd: number;
  status: "pending" | "approved" | "paid" | "rejected" | "credits_rewarded";
  createdAt: number;
  /** Task 25 */
  earnedTokens?: number;
  payout?: PayoutMethod;
  breakdown?: WithdrawLine[];
  autoApproved?: boolean;
  checkedAt?: number;
  /** How admin fulfilled: cash outside app, or in-app credits */
  fulfillNote?: string;
  /** Firebase uid of the requester (admin checks the Firestore spendLedger). */
  requesterUid?: string;
};

export type SupportMessage = {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  phone: string;
  body: string;
  fromAdmin: boolean;
  /** Task 32: written by the FAQ bot, not the admin. */
  auto?: boolean;
  createdAt: number;
  readByAdmin: boolean;
};

export type LocalConversation = {
  freeChat?: boolean;
  id: string;
  peerId: string;
  peerKind: "sample" | "user";
  /** Account that owns this chat (BUG-013). Old rows without one are adopted by the signed-in account. */
  ownerId?: string;
  lastBody: string;
  lastAt: string;
  /** Unread count from Firestore (BUG-017, real members only). */
  unread?: number;
};

export type LocalMessage = {
  id: number;
  conversationId: string;
  sender: "me" | "peer";
  body: string;
  createdAt: string;
  kind: MessageKind;
  /** Gift preset id or photo data-url */
  payload?: string;
  /** Incoming content locked until user pays to unlock */
  locked: boolean;
  /** Firestore message id (BUG-017): de-duplicates the live listener echo. */
  remoteId?: string;
  /** Task 108: tokens owed for a message sent while the peer was away; charged once they read it. */
  chargePending?: number;
};

export type ReportReason = "spam" | "harassment" | "fake" | "nudity" | "underage" | "other";
export type SafetyReport = {
  id: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  peerId: string;
  peerKind: "sample" | "user";
  peerName: string;
  reason: ReportReason;
  details: string;
  /** Where the report was made from. */
  context: "chat" | "call";
  conversationId: string;
  createdAt: number;
  status: "open" | "resolved";
};
export type CallRating = {
  id: string;
  raterId: string;
  raterName: string;
  peerId: string;
  peerName: string;
  kind: "video" | "audio";
  stars: number;
  comment: string;
  durationSeconds: number;
  conversationId: string;
  createdAt: number;
};

type Account = {
  userId: string;
  email: string;
  /** SHA-256(salt + password), hex. */
  passwordHash?: string;
  salt?: string;
  /** Legacy plain-text password (pre-hashing); migrated and removed on next sign-in. */
  password?: string;
};

type Store = {
  sessionUserId: string | null;
  accounts: Record<string, Account>;
  profiles: Record<string, LocalProfile>;
  wallets: Record<string, LocalWallet>;
  /** Per-user earnings with timestamps (6‑month window) */
  earningsLedger: Record<string, EarningsEntry[]>;
  withdrawRequests: WithdrawRequest[];
  supportMessages: SupportMessage[];
  /** email -> open|closed */
  supportTickets: Record<string, { status: "open" | "closed"; closedAt?: number; number?: string; openedAt?: number }>;
  conversations: LocalConversation[];
  messages: LocalMessage[];
  messageSeq: number;
  /** userId -> peer ids that user blocked */
  blocks: Record<string, string[]>;
  reports: SafetyReport[];
  callRatings: CallRating[];
  /** Task 24: every token spend: who spent, on whom, what, how many. */
  spendLedger: SpendEntry[];
  /** Task 8: daily login reward state per user. */
  dailyRewards: Record<string, { lastDay: string; streak: number }>;
  /** Task 28: person id -> user ids the admin blocked them from. */
  adminBlocks: Record<string, string[]>;
  /**
   * Task 50: founding members. userId -> member number (1..limit), or null when the account was
   * checked after the limit was reached. Kept outside the profile so a profile edit can't change it.
   */
  founding?: Record<string, { n: number | null; city: string; welcomeSeen: boolean; source: "device" | "server"; creditsDue?: boolean }>;
  /** Task 100: accounts deleted on this device (admin "Deletions" list). */
  deletions?: AccountDeletion[];
  /** Task 58: contact requests / contacts (same-device accounts + a cache of Firestore rows). */
  contactLinks?: ContactLink[];
  /** Task 58: contact searches per user per day (max CONTACT_REQUESTS_PER_DAY). */
  contactQuota?: Record<string, { day: number; count: number }>;
};

/** Task 58: a contact request between two people; "accepted" = contacts (free chat, any gender). */
export type ContactLink = {
  /** The two user ids sorted and joined with "_" (same id as the Firestore doc). */
  id: string;
  members: [string, string];
  from: string;
  to: string;
  fromName: string;
  toName?: string;
  status: "pending" | "accepted" | "declined";
  createdAt: number;
  /** Came from Firestore (another phone). */
  remote?: boolean;
  /** Local account that cached this Firestore row (its members are Firebase uids). */
  owner?: string;
  /** What I typed (email / number), shown only to me in "Requests sent". Never uploaded. */
  toLabel?: string;
};
export const CONTACT_REQUESTS_PER_DAY = 20;

/** Task 100: one deleted account, for the admin's 30-day manual clean-up list. */
export type AccountDeletion = {
  id: string;
  /** Anonymous reference (not the email): the deleted user id. */
  userId: string;
  at: number;
  /** "device" = local mode; "server" = Firestore deletionRequests row. */
  source: "device" | "server";
  /** What the app could not delete itself (the admin removes it by hand). */
  leftover: string[];
  done?: boolean;
};

export type SpendKind = "text" | "unlock_text" | "unlock_gift" | "unlock_photo" | "gift" | "gift_tokens" | "call_connect" | "call_minute";
export const SPEND_KINDS: SpendKind[] = ["text", "unlock_text", "unlock_gift", "unlock_photo", "gift", "gift_tokens", "call_connect", "call_minute"];
export type SpendEntry = {
  id: string;
  spenderId: string;
  receiverId: string;
  receiverKind: "sample" | "user";
  kind: SpendKind;
  tokens: number;
  conversationId: string;
  at: number;
  /** Receiver's share in tokens (0 unless the receiver is a woman and the spender a man). */
  share: number;
};

const KEY = "radiusmeet.local.v2";

function emptyWallet(): LocalWallet {
  return {
    credits: 0,
    freeTexts: ECONOMY.freeTextsOnSignup,
    hasPlan: false,
    earnings: 0,
    creditsSpent: 0,
    creditsPurchased: 0,
    womanBonusGranted: false,
  };
}

function emptyStore(): Store {
  return {
    sessionUserId: null,
    accounts: {},
    profiles: {},
    wallets: {},
    earningsLedger: {},
    withdrawRequests: [],
    supportMessages: [],
    supportTickets: {},
    conversations: [],
    messages: [],
    messageSeq: 1,
    blocks: {},
    reports: [],
    callRatings: [],
    spendLedger: [],
    dailyRewards: {},
    adminBlocks: {},
    founding: {},
  };
}

function read(): Store {
  if (typeof localStorage === "undefined") return emptyStore();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const parsed = { ...emptyStore(), ...JSON.parse(raw) } as Store;
    // BUG-013 migration: chats from before owners existed go to the account signed in now.
    if (parsed.sessionUserId && parsed.conversations.some((c) => !c.ownerId)) {
      for (const c of parsed.conversations) if (!c.ownerId) c.ownerId = parsed.sessionUserId;
      write(parsed);
    }
    return parsed;
  } catch {
    return emptyStore();
  }
}

function write(s: Store) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
  try {
    storeWriteListener?.();
  } catch {
    /* sync never breaks a local write */
  }
}

/** BUG-037: wallet-sync.ts listens to every store write (it debounces and diffs the wallet). */
let storeWriteListener: (() => void) | null = null;
export function setStoreWriteListener(fn: (() => void) | null) {
  storeWriteListener = fn;
}

function uid() {
  return crypto.randomUUID();
}

function ensureWallet(s: Store, userId: string): LocalWallet {
  if (!s.wallets[userId]) s.wallets[userId] = emptyWallet();
  const w = s.wallets[userId]!;
  if (typeof w.hasPlan !== "boolean") w.hasPlan = false;
  if (typeof w.earnings !== "number") w.earnings = 0;
  if (typeof w.creditsSpent !== "number") w.creditsSpent = 0;
  if (typeof w.creditsPurchased !== "number") w.creditsPurchased = 0;
  return w;
}

/**
 * Task 107: take `amount` from the wallet, welcome bonus tokens first. Returns the PAID part
 * (the only part that can count toward a woman's earnings).
 */
function debit(w: LocalWallet, amount: number): number {
  const fromBonus = Math.min(Math.max(0, w.bonusCredits ?? 0), amount);
  w.bonusCredits = (w.bonusCredits ?? 0) - fromBonus;
  w.credits -= amount;
  w.creditsSpent = (w.creditsSpent || 0) + amount;
  return amount - fromBonus;
}

/** Task 107: give the one-time welcome bonus to the signed-in account (caller decides eligibility). */
export function grantWelcomeBonus(eligible: boolean): boolean {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return false;
  const w = ensureWallet(s, id);
  if (w.welcomeBonusGranted) return false;
  w.welcomeBonusGranted = true;
  if (eligible && !s.profiles[id]?.isAdmin) {
    w.credits += ECONOMY.welcomeBonusCredits;
    w.bonusCredits = (w.bonusCredits ?? 0) + ECONOMY.welcomeBonusCredits;
  }
  s.wallets[id] = w;
  write(s);
  return eligible;
}

/** Task 107 (local mode): this device account was created after the welcome bonus existed. */
export function isWelcomeBonusEligibleLocally(): boolean {
  const s = read();
  const id = s.sessionUserId;
  return Boolean(id && s.wallets[id]?.welcomeBonusEligible);
}

export function getSessionUserId(): string | null {
  return read().sessionUserId;
}

export function getSessionAccount(): Account | null {
  const s = read();
  if (!s.sessionUserId) return null;
  return Object.values(s.accounts).find((a) => a.userId === s.sessionUserId) ?? null;
}

function randomSalt(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(salt + password);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, "0")).join("");
}

export async function localSignUp(
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = email.trim().toLowerCase();
  if (!e || password.length < 4) return { ok: false, error: "Email and password (min 4 chars) required." };
  const salt = randomSalt();
  const passwordHash = await hashPassword(password, salt);
  const s = read();
  if (s.accounts[e]) return { ok: false, error: "Account already exists on this phone. Sign in instead." };
  const userId = uid();
  s.accounts[e] = { userId, email: e, salt, passwordHash };
  s.wallets[userId] = { ...emptyWallet(), welcomeBonusEligible: true };
  s.sessionUserId = userId;
  write(s);
  return { ok: true };
}

/** BUG-052: Firebase already verified this password (e.g. after a reset): store it on this device and open the session. */
export async function localAdoptPassword(email: string, password: string): Promise<boolean> {
  const e = email.trim().toLowerCase();
  const salt = randomSalt();
  const passwordHash = await hashPassword(password, salt);
  const s = read();
  const cur = s.accounts[e];
  if (!cur) return false;
  cur.salt = salt;
  cur.passwordHash = passwordHash;
  delete cur.password;
  s.sessionUserId = cur.userId;
  write(s);
  return true;
}

export async function localSignIn(
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = email.trim().toLowerCase();
  const fail = { ok: false as const, error: "Wrong email or password on this device." };
  const acc = read().accounts[e];
  if (!acc) return fail;
  let migrate = false;
  if (acc.passwordHash && acc.salt) {
    if ((await hashPassword(password, acc.salt)) !== acc.passwordHash) return fail;
  } else if (typeof acc.password === "string" && acc.password === password) {
    migrate = true; // legacy plain-text account: upgrade to salted hash now
  } else {
    return fail;
  }
  const salt = migrate ? randomSalt() : "";
  const passwordHash = migrate ? await hashPassword(password, salt) : "";
  const s = read();
  const cur = s.accounts[e];
  if (!cur) return fail;
  if (migrate) {
    cur.salt = salt;
    cur.passwordHash = passwordHash;
    delete cur.password;
  }
  s.sessionUserId = cur.userId;
  write(s);
  return { ok: true };
}

export function localSignOut() {
  const s = read();
  s.sessionUserId = null;
  write(s);
}

export function getProfile(userId?: string): LocalProfile | null {
  const s = read();
  const id = userId ?? s.sessionUserId;
  if (!id) return null;
  return s.profiles[id] ?? null;
}

/** Presence heartbeat (task 7d) for the signed-in account. */
export function touchLocalPresence(now = Date.now()): LocalProfile | null {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!p) return null;
  p.lastActiveAt = now;
  write(s);
  return { ...p };
}

/** Task 37: update my rounded area / country / privacy / travel city. */
export function setLocalLocationPrefs(fields: {
  geohash?: string | null;
  country?: string | null;
  area?: string;
  hideDistance?: boolean;
  hideNearby?: boolean;
  travelCity?: string | null;
  searchFrom?: "current" | "home";
  homeArea?: string | null;
  homeGeohash?: string | null;
  homeCountry?: string | null;
  currentGeohash?: string | null;
  currentCountry?: string | null;
  currentArea?: string | null;
}): LocalProfile | null {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!p) return null;
  if (fields.geohash !== undefined) p.geohash = fields.geohash && isValidGeohash(fields.geohash) ? fields.geohash : null;
  if (fields.country !== undefined) p.country = fields.country;
  if (fields.area !== undefined && fields.area.trim()) p.area = fields.area.trim();
  const woman = p.gender === "woman";
  if (fields.hideDistance !== undefined) p.hideDistance = woman && fields.hideDistance;
  if (fields.hideNearby !== undefined) p.hideNearby = woman && fields.hideNearby;
  if (fields.travelCity !== undefined) p.travelCity = fields.travelCity;
  if (fields.searchFrom !== undefined) p.searchFrom = fields.searchFrom === "home" ? "home" : "current";
  if (fields.homeArea !== undefined) p.homeArea = fields.homeArea?.trim() || null;
  if (fields.homeGeohash !== undefined)
    p.homeGeohash = fields.homeGeohash && isValidGeohash(fields.homeGeohash) ? fields.homeGeohash : null;
  if (fields.homeCountry !== undefined) p.homeCountry = fields.homeCountry;
  if (fields.currentGeohash !== undefined)
    p.currentGeohash = fields.currentGeohash && isValidGeohash(fields.currentGeohash) ? fields.currentGeohash : null;
  if (fields.currentCountry !== undefined) p.currentCountry = fields.currentCountry;
  if (fields.currentArea !== undefined) p.currentArea = fields.currentArea;
  p.lat = null;
  p.lng = null;
  write(s);
  return { ...p };
}

/** Set my status (task 13). */
export function setLocalStatus(status: UserStatus): LocalProfile | null {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!p) return null;
  p.status = status;
  write(s);
  return { ...p };
}

/** Other completed profiles on this device (for same-browser multi-account testing). */
export function listOtherLocalProfiles(): LocalProfile[] {
  const s = read();
  const me = s.sessionUserId;
  return Object.values(s.profiles).filter((p) => p.userId !== me && p.displayName);
}

export function saveLocalProfile(
  data: Omit<LocalProfile, "userId"> & { userId?: string },
): LocalProfile {
  const s = read();
  const userId = data.userId ?? s.sessionUserId;
  if (!userId) throw new Error("Not signed in");
  const photos = (data.photos ?? []).filter(Boolean);
  const profile: LocalProfile = {
    userId,
    displayName: data.displayName,
    age: data.age,
    gender: data.gender,
    seeking: data.seeking,
    bio: data.bio,
    photoData: photos[0] ?? data.photoData ?? null,
    photos,
    email: data.email,
    phone: data.phone,
    hobbies: data.hobbies ?? [],
    smoke: data.smoke,
    drink: data.drink,
    area: data.area,
    // Task 37: exact coordinates are turned into a ~1 km geohash and dropped.
    lat: null,
    lng: null,
    searchRadiusKm: data.searchRadiusKm,
    geohash:
      data.lat != null && data.lng != null
        ? encodeGeohash(data.lat, data.lng)
        : data.geohash !== undefined
          ? data.geohash && isValidGeohash(data.geohash) ? data.geohash : null
          : (s.profiles[userId]?.geohash ?? null),
    country:
      data.country !== undefined
        ? data.country
        : data.lat != null && data.lng != null
          ? (nearestCity(encodeGeohash(data.lat, data.lng))?.country ?? s.profiles[userId]?.country ?? null)
          : (s.profiles[userId]?.country ?? findCity(data.area || "")?.country ?? null),
    hideDistance: data.gender === "woman" ? (data.hideDistance ?? s.profiles[userId]?.hideDistance ?? false) : false,
    hideNearby: data.gender === "woman" ? (data.hideNearby ?? s.profiles[userId]?.hideNearby ?? false) : false,
    travelCity: data.travelCity !== undefined ? data.travelCity : (s.profiles[userId]?.travelCity ?? null),
    isAdmin: data.isAdmin,
    // Keep presence + status across profile edits.
    lastActiveAt: data.lastActiveAt ?? s.profiles[userId]?.lastActiveAt,
    status: data.status ?? s.profiles[userId]?.status,
    // Admin-set fields and the selfie are never changed by a profile edit (batch 3).
    star: s.profiles[userId]?.star ?? (data.star || undefined),
    banned: s.profiles[userId]?.banned,
    bannedReason: s.profiles[userId]?.bannedReason,
    selfie: s.profiles[userId]?.selfie,
    selfieReview: s.profiles[userId]?.selfieReview,
    selfieWarnAt: s.profiles[userId]?.selfieWarnAt,
    // Task 84: held photos (only ids of photos still in the list) and the extra-photo allow list.
    pendingPhotos: (data.pendingPhotos ?? s.profiles[userId]?.pendingPhotos ?? []).filter((id) =>
      photos.some((x) => photoId(x) === id),
    ),
    extraAccess: s.profiles[userId]?.extraAccess ?? data.extraAccess ?? [],
    extrasPublic: data.extrasPublic ?? s.profiles[userId]?.extrasPublic ?? false,
    ...keepField("discoverable", data.discoverable, s.profiles[userId]?.discoverable),
    ...keepField("findable", data.findable, s.profiles[userId]?.findable),
    ...keepField("findableChosen", data.findableChosen, s.profiles[userId]?.findableChosen),
    ...keepField("meetIntroDone", data.meetIntroDone, s.profiles[userId]?.meetIntroDone),
    ...keepField("rulesAccepted", data.rulesAccepted, s.profiles[userId]?.rulesAccepted),
    ...keepField("aboutPublic", data.aboutPublic, s.profiles[userId]?.aboutPublic),
    ...keepField("goals", data.goals, s.profiles[userId]?.goals),
  };
  s.profiles[userId] = profile;
  const w = ensureWallet(s, userId);
  if (profile.isAdmin) {
    w.hasPlan = true;
    w.credits = Math.max(w.credits, 99999);
    w.freeTexts = 9999;
  }
  // Task 106: no extra welcome credits for women (same founding welcome as everyone).
  s.wallets[userId] = w;
  write(s);
  return profile;
}

function keepField<K extends string, T>(k: K, v: T | undefined, old: T | undefined): Partial<Record<K, T>> {
  const out = v !== undefined ? v : old;
  return out === undefined ? {} : ({ [k]: out } as Partial<Record<K, T>>);
}

export function getWallet(userId?: string): LocalWallet {
  const s = read();
  const id = userId ?? s.sessionUserId;
  if (!id) return emptyWallet();
  return { ...emptyWallet(), ...ensureWallet(s, id) };
}

export function addCredits(packCredits: number) {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const w = ensureWallet(s, id);
  // Task 27: Gold +5% / Diamond +10% bonus tokens on purchases.
  const bonus = packCredits > 0 ? Math.floor(packCredits * BADGE_INFO[spenderBadgeOf(s, id)].bonus) : 0;
  w.credits += packCredits + bonus;
  w.creditsPurchased = (w.creditsPurchased || 0) + packCredits;
  if (packCredits > 0) w.hasPlan = true;
  s.wallets[id] = w;
  write(s);
  return w;
}

/** Admin: add credits to any account on this device by email (or current user). */
export function adminGrantCreditsToEmail(
  email: string,
  amount: number,
): { ok: true; userId: string; credits: number } | { ok: false; message: string } {
  if (!amount || amount === 0) return { ok: false, message: "Enter a non-zero amount" };
  const s = read();
  const e = email.trim().toLowerCase();
  let userId: string | null = null;
  for (const p of Object.values(s.profiles)) {
    if ((p.email || "").toLowerCase() === e) {
      userId = p.userId;
      break;
    }
  }
  if (!userId) {
    for (const a of Object.values(s.accounts)) {
      if (a.email.toLowerCase() === e) {
        userId = a.userId;
        break;
      }
    }
  }
  if (!userId) return { ok: false, message: "No user with that email on this device" };
  const w = ensureWallet(s, userId);
  const next = w.credits + amount;
  if (next < 0) return { ok: false, message: `Cannot go below 0 (current balance ${w.credits})` };
  w.credits = next;
  // Only real pack purchases should raise creditsPurchased.
  // Admin grant adjusts balance only (Bought column stays purchase history).
  if (amount > 0) {
    w.hasPlan = true;
  }
  s.wallets[userId] = w;
  write(s);
  return { ok: true, userId, credits: w.credits };
}

const PAYOUT_KEY = "radiusmeet.payout.paypal";

export function getPayoutPaypal(): string {
  if (typeof localStorage === "undefined") return "";
  return localStorage.getItem(PAYOUT_KEY) || "";
}

export function setPayoutPaypal(email: string) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(PAYOUT_KEY, email.trim());
}

/** Hook so the backend (src/lib/backend.ts) can mirror every local spend on the server wallet. */
type SpendListener = (amount: number, reason: string, ref?: string) => void;
let spendListener: SpendListener | null = null;
export function setSpendListener(fn: SpendListener | null) {
  spendListener = fn;
}
function notifySpend(amount: number, reason: string, ref?: string) {
  try {
    spendListener?.(amount, reason, ref);
  } catch {
    /* never break a local spend because of sync */
  }
}

/** Give back credits that were spent (e.g. unanswered call fee). Does not grant a plan. */
export function refundCredits(amount: number) {
  const s = read();
  const id = s.sessionUserId;
  if (!id || amount <= 0) return getWallet();
  const w = ensureWallet(s, id);
  w.credits += amount;
  w.creditsSpent = Math.max(0, (w.creditsSpent || 0) - amount);
  s.wallets[id] = w;
  write(s);
  return { ...w };
}

/** Replace the local wallet cache with the server-held wallet (backend mode). */
export function setWalletFromServer(server: {
  credits: number;
  earnings?: number;
  hasPlan: boolean;
  creditsSpent?: number;
  creditsPurchased?: number;
}) {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return;
  const w = ensureWallet(s, id);
  w.credits = server.credits;
  w.hasPlan = server.hasPlan;
  if (typeof server.creditsSpent === "number") w.creditsSpent = server.creditsSpent;
  if (typeof server.creditsPurchased === "number") w.creditsPurchased = server.creditsPurchased;
  w.womanBonusGranted = true; // server grants the welcome credits in backend mode
  s.wallets[id] = w;
  write(s);
}

// ---------- BUG-037: wallet mirror to Firestore (see wallet-sync.ts) ----------

/** The synced wallet values. earningsBase = earnings minus those that came from other phones' spends. */
export type WalletSyncVals = {
  credits: number;
  freeTexts: number;
  earningsBase: number;
  creditsSpent: number;
  creditsPurchased: number;
  hasPlan: boolean;
  womanBonusGranted: boolean;
  foundingBonusGranted: boolean;
  /** Task 107 */
  bonusCredits: number;
  welcomeBonusGranted: boolean;
  dailyDay: string;
  dailyStreak: number;
};
export type WalletSyncSnapshot = {
  userId: string;
  vals: WalletSyncVals;
  /** spendId -> claimedBy (withdraw / convert reservations of earnings rows). */
  claims: Record<string, string>;
  earnings: number;
  withdrawable: number;
};

/** Earnings rows from spends made on another phone (Firestore spendLedger), not in my own ledger. */
function remoteEarnSum(s: Store, id: string): number {
  const mine = new Set((s.spendLedger ?? []).map((e) => e.id));
  const sum = (s.earningsLedger[id] ?? [])
    .filter((e) => e.spendId && !mine.has(e.spendId))
    .reduce((a, e) => a + e.amount, 0);
  return Math.round(sum * 100) / 100;
}

export function getWalletSyncSnapshot(): WalletSyncSnapshot | null {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return null;
  const w = ensureWallet(s, id);
  const claims: Record<string, string> = {};
  for (const e of s.earningsLedger[id] ?? []) if (e.spendId && e.claimedBy) claims[e.spendId] = e.claimedBy;
  const d = s.dailyRewards?.[id];
  return {
    userId: id,
    vals: {
      credits: w.credits,
      freeTexts: w.freeTexts,
      earningsBase: Math.round(((w.earnings || 0) - remoteEarnSum(s, id)) * 100) / 100,
      creditsSpent: w.creditsSpent || 0,
      creditsPurchased: w.creditsPurchased || 0,
      hasPlan: Boolean(w.hasPlan),
      womanBonusGranted: Boolean(w.womanBonusGranted),
      foundingBonusGranted: Boolean(w.foundingBonusGranted),
      bonusCredits: Math.max(0, w.bonusCredits ?? 0),
      welcomeBonusGranted: Boolean(w.welcomeBonusGranted),
      dailyDay: d?.lastDay ?? "",
      dailyStreak: d?.streak ?? 0,
    },
    claims,
    earnings: w.earnings || 0,
    withdrawable: getEligibleEarnings(id),
  };
}

/** Write merged server values into the local wallet of `userId` (only if still signed in as them). */
export function applyWalletSync(userId: string, v: WalletSyncVals, claims: Record<string, string>) {
  const s = read();
  if (s.sessionUserId !== userId) return;
  const w = ensureWallet(s, userId);
  w.credits = v.credits;
  w.freeTexts = v.freeTexts;
  w.earnings = Math.round((v.earningsBase + remoteEarnSum(s, userId)) * 100) / 100;
  w.creditsSpent = v.creditsSpent;
  w.creditsPurchased = v.creditsPurchased;
  w.hasPlan = v.hasPlan;
  w.womanBonusGranted = v.womanBonusGranted;
  w.foundingBonusGranted = v.foundingBonusGranted;
  w.bonusCredits = Math.min(v.bonusCredits, v.credits);
  w.welcomeBonusGranted = v.welcomeBonusGranted;
  if (v.dailyDay) (s.dailyRewards ??= {})[userId] = { lastDay: v.dailyDay, streak: v.dailyStreak };
  for (const e of s.earningsLedger[userId] ?? []) {
    if (e.spendId && !e.claimedBy && claims[e.spendId]) e.claimedBy = claims[e.spendId];
  }
  s.wallets[userId] = w;
  localStorage.setItem(KEY, JSON.stringify(s)); // no write listener: this IS the sync
}

/** Set or clear the admin flag on the current profile (backend mode: from the custom claim). */
export function setLocalAdminFlag(isAdmin: boolean) {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!id || !p || Boolean(p.isAdmin) === isAdmin) return;
  p.isAdmin = isAdmin;
  write(s);
}

export function spendCredits(
  amount: number,
  meta?: { reason?: string; ref?: string; conversationId?: string; kind?: SpendKind },
): { ok: true; wallet: LocalWallet } | { ok: false; reason: "paywall"; wallet: LocalWallet } {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, reason: "paywall", wallet: emptyWallet() };
  const w = ensureWallet(s, id);
  const profile = s.profiles[id];
  if (profile?.isAdmin) return { ok: true, wallet: { ...w } };
  if (w.credits < amount) return { ok: false, reason: "paywall", wallet: { ...w } };
  // Task 50: never spend credits on a demo profile (the API refuses these first; this is the backstop).
  if (meta?.conversationId && isDemoConv(s, meta.conversationId)) return { ok: false, reason: "paywall", wallet: { ...w } };
  // Task 58: contact chats are always free (the API skips charges; this is the backstop).
  if (meta?.conversationId && isFreeConv(s, meta.conversationId)) return { ok: true, wallet: { ...w } };
  const paid = debit(w, amount);
  s.wallets[id] = w;
  if (meta?.conversationId && meta.kind) recordSpend(s, id, meta.conversationId, meta.kind, amount, paid);
  write(s);
  notifySpend(amount, meta?.reason ?? "spend", meta?.ref);
  return { ok: true, wallet: { ...w } };
}

// ---------- Task 50: demo (sample) profiles never cost or earn anything ----------

function isDemoConv(s: Store, conversationId: string): boolean {
  return s.conversations.find((c) => c.id === conversationId)?.peerKind === "sample";
}

/** Is this chat with a demo profile? Demo chats are free: no paid texts, unlocks, gifts or calls. */
export function isDemoConversation(conversationId: string): boolean {
  return isDemoConv(read(), conversationId);
}

/** Count my text sends in a conversation. */
export function countMySends(conversationId: string): number {
  return read().messages.filter(
    (m) => m.conversationId === conversationId && m.sender === "me" && (m.kind ?? "text") === "text",
  ).length;
}

/** Count peer text messages in a conversation. */
export function countPeerTexts(conversationId: string): number {
  return read().messages.filter(
    (m) => m.conversationId === conversationId && m.sender === "peer" && (m.kind ?? "text") === "text" && m.payload !== GAME_INVITE_PAYLOAD,
  ).length;
}

function sameLocalDay(iso: string, now: Date): boolean {
  const d = new Date(iso);
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

/** My sends of this kind today (phone's own calendar day), across all my chats (task 16). */
export function countMySendsToday(kind: MessageKind = "text", now = new Date()): number {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return 0;
  // Demo chats are free and don't use up the daily free messages (task 50).
  const mine = new Set(s.conversations.filter((c) => c.ownerId === me && c.peerKind !== "sample" && !isFreeConv(s, c.id)).map((c) => c.id));
  return s.messages.filter(
    // Game invite lines never count (games never touch free messages or tokens).
    (m) => mine.has(m.conversationId) && m.sender === "me" && (m.kind ?? "text") === kind && m.payload !== GAME_INVITE_PAYLOAD && sameLocalDay(m.createdAt, now),
  ).length;
}

/** Free text messages per day for the signed-in account (woman 50 / others 10 by default). */
export function freeMessagesPerDay(): number {
  const s = read();
  const id = s.sessionUserId;
  return freeMessagesPerDayFor(id ? s.profiles[id]?.gender : undefined);
}

/**
 * Free sends left TODAY, across all chats (9999 = unlimited). The argument is ignored
 * (kept so older callers still work): the free count is daily, not per chat.
 */
export function freeSendsLeft(conversationId?: string): number {
  // Task 107: the daily free messages apply always (low early prices), plan or not.
  const s = read();
  const id = s.sessionUserId;
  if (!id) return 0;
  if (s.profiles[id]?.isAdmin || (conversationId && isFreeConv(s, conversationId))) return 9999;
  return Math.max(0, freeMessagesPerDay() - countMySendsToday("text"));
}

/** Whether the next peer reply should be free to read. */
export function nextPeerReplyShouldBeFree(conversationId: string): boolean {
  if (!isChatPaywallEnabled()) return true;
  const s = read();
  const id = s.sessionUserId;
  if (!id) return false;
  const w = ensureWallet(s, id);
  if (w.hasPlan || s.profiles[id]?.isAdmin) return true;
  if (isDemoConv(s, conversationId)) return true;
  if (isFreeConv(s, conversationId)) return true;
  if (womanReplyIsFree(s, id, conversationId)) return true;
  return countPeerTexts(conversationId) < ECONOMY.freeReadsPerChat;
}

/**
 * Send text: the first freeMessagesPerDay messages each day (all chats together) are free,
 * then sendMessageCredits each. Free for everyone when the paywall switch is off.
 */
export function spendForSendText(conversationId: string, opts?: { defer?: boolean }):
  | { ok: true; freeLeft: number; deferred?: number }
  | { ok: false; reason: "paywall" } {
  // Task 107: always on (first ECONOMY.freeMessagesPerDay* free, then sendMessageCredits each).
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, reason: "paywall" };
  const w = ensureWallet(s, id);
  if (s.profiles[id]?.isAdmin) return { ok: true, freeLeft: 9999 };
  // Task 50: texting a demo profile is always free and doesn't count.
  if (isDemoConv(s, conversationId)) return { ok: true, freeLeft: freeSendsLeft() };
  // Task 58: contact chats are free, always, and don't use up the daily free messages.
  if (isFreeConv(s, conversationId)) return { ok: true, freeLeft: 9999 };
  // Task 22: a woman never pays to reply to a man who is chatting with her.
  if (womanReplyIsFree(s, id, conversationId)) return { ok: true, freeLeft: 9999 };

  // Daily free messages across all chats (task 16); the count is derived from today's messages.
  const perDay = freeMessagesPerDay();
  const used = countMySendsToday("text");
  if (used < perDay) {
    return { ok: true, freeLeft: perDay - used - 1 };
  }
  // Task 108: the peer is away (Discoverable off): tokens are only charged once they read it.
  if (opts?.defer) {
    const owed = pendingChargeTotal(s, id);
    if (w.credits - owed >= ECONOMY.sendMessageCredits) return { ok: true, freeLeft: 0, deferred: ECONOMY.sendMessageCredits };
    return { ok: false, reason: "paywall" };
  }
  // After the free quota, spend credits (with or without a plan)
  if (w.credits - pendingChargeTotal(s, id) >= ECONOMY.sendMessageCredits) {
    const paid = debit(w, ECONOMY.sendMessageCredits);
    s.wallets[id] = w;
    recordSpend(s, id, conversationId, "text", ECONOMY.sendMessageCredits, paid);
    write(s);
    notifySpend(ECONOMY.sendMessageCredits, "text", conversationId);
    return { ok: true, freeLeft: 0 };
  }
  return { ok: false, reason: "paywall" };
}

function pendingChargeTotal(s: Store, me: string): number {
  const mine = new Set(s.conversations.filter((c) => c.ownerId === me).map((c) => c.id));
  return s.messages.reduce((n, m) => n + (m.sender === "me" && mine.has(m.conversationId) ? (m.chargePending ?? 0) : 0), 0);
}

/** Task 108: tokens still owed for messages sent while the peer was away (this account). */
export function pendingChargeTokens(): number {
  const s = read();
  return s.sessionUserId ? pendingChargeTotal(s, s.sessionUserId) : 0;
}

/**
 * Task 108: the peer is back (Discoverable on) and reads the chat: charge what was deferred.
 * Returns the tokens charged. Never goes below zero (a short wallet just clears the debt).
 */
export function settlePendingCharges(conversationId: string): number {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return 0;
  const w = ensureWallet(s, id);
  let total = 0;
  for (const m of s.messages) {
    if (m.conversationId !== conversationId || m.sender !== "me" || !m.chargePending) continue;
    const cost = Math.min(m.chargePending, Math.max(0, w.credits));
    delete m.chargePending;
    if (cost <= 0) continue;
    const paid = debit(w, cost);
    recordSpend(s, id, conversationId, "text", cost, paid);
    total += cost;
  }
  if (!total) {
    write(s);
    return 0;
  }
  s.wallets[id] = w;
  write(s);
  notifySpend(total, "text", conversationId);
  return total;
}

/** Can this user open a new chat? (max freeChatsOnSignup without a plan) */
export function canOpenNewChat():
  | { ok: true }
  | { ok: false; reason: "chat_limit" } {
  if (!isChatPaywallEnabled()) return { ok: true };
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, reason: "chat_limit" };
  const w = ensureWallet(s, id);
  if (w.hasPlan || s.profiles[id]?.isAdmin) return { ok: true };
  if (s.conversations.filter((c) => c.ownerId === id && c.peerKind !== "sample" && !isFreeConv(s, c.id)).length >= ECONOMY.freeChatsOnSignup) {
    return { ok: false, reason: "chat_limit" };
  }
  return { ok: true };
}

export function addEarnings(amount: number, reason = "activity") {
  const s = read();
  const id = s.sessionUserId;
  if (!id || amount <= 0) return;
  const w = ensureWallet(s, id);
  w.earnings += amount;
  if (!s.earningsLedger[id]) s.earningsLedger[id] = [];
  s.earningsLedger[id]!.push({ amount, at: Date.now(), reason });
  s.wallets[id] = w;
  write(s);
}

/** Earnings within the last ~6 months (for withdraw eligibility). */
export function getEligibleEarnings(userId?: string): number {
  const s = read();
  const id = userId ?? s.sessionUserId;
  if (!id) return 0;
  const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
  const ledger = s.earningsLedger[id] ?? [];
  const sum = ledger.filter((e) => e.at >= cutoff && !e.claimedBy).reduce((acc, e) => acc + e.amount, 0);
  return Math.round(sum * 100) / 100;
}

/** Task 25: payout details are required (UPI / bank in India, or PayPal). */
export function validatePayout(p: PayoutMethod | undefined): string | null {
  if (!p) return "Choose how you want to be paid.";
  if (p.method === "upi") return /^[\w.\-]{2,}@[a-z]{2,}$/i.test(p.upiId.trim()) ? null : "Enter a valid UPI ID (name@bank).";
  if (p.method === "bank") {
    if (!p.accountName.trim()) return "Enter the account holder name.";
    if (!/^\d{9,18}$/.test(p.accountNumber.trim())) return "Enter a valid bank account number.";
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p.ifsc.trim())) return "Enter a valid IFSC code.";
    return null;
  }
  if (p.method === "paypal") return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim()) ? null : "Enter your PayPal email.";
  return "Choose how you want to be paid.";
}

function breakdownOf(s: Store, entries: EarningsEntry[]): WithdrawLine[] {
  const by = new Map<string, WithdrawLine>();
  for (const e of entries) {
    const key = e.fromId ?? "other";
    let line = by.get(key);
    if (!line) {
      line = {
        spenderId: key,
        spenderName: s.profiles[key]?.displayName ?? (key === "other" ? "Other / older points" : "Member"),
        kinds: {},
        tokens: 0,
        share: 0,
      };
      by.set(key, line);
    }
    const spend = e.spendId ? s.spendLedger.find((x) => x.id === e.spendId) : undefined;
    const tokens = spend?.tokens ?? 0;
    line.kinds[e.reason] = (line.kinds[e.reason] ?? 0) + tokens;
    line.tokens += tokens;
    line.share = Math.round((line.share + e.amount) * 100) / 100;
  }
  return [...by.values()].sort((x, y) => y.share - x.share);
}

/** Task 25: a woman asks for her earnings (min $20). Her unclaimed earnings are reserved for it. */
export function createWithdrawRequest(payout?: PayoutMethod, requesterUid?: string):
  | { ok: true; request: WithdrawRequest }
  | { ok: false; message: string } {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, message: "Not signed in" };
  const profile = s.profiles[id];
  if (!profile || profile.gender !== "woman") {
    return { ok: false, message: "Withdraw is for woman accounts." };
  }
  const pending = s.withdrawRequests.find((r) => r.userId === id && (r.status === "pending" || r.status === "approved"));
  if (pending) return { ok: false, message: "You already have a withdraw request waiting. The admin will review it." };
  const eligible = getEligibleEarnings(id);
  const usd = tokensToUsd(eligible);
  if (usd < BATCH3.withdrawMinUsd) {
    return { ok: false, message: `Minimum withdraw is $${BATCH3.withdrawMinUsd} (you have $${usd.toFixed(2)}).` };
  }
  const bad = validatePayout(payout);
  if (bad) return { ok: false, message: bad };
  const reqId = uid();
  const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
  const entries = (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff && !e.claimedBy);
  for (const e of entries) e.claimedBy = `w:${reqId}`;
  const req: WithdrawRequest = {
    id: reqId,
    userId: id,
    displayName: profile.displayName,
    email: profile.email,
    phone: profile.phone,
    amountCredits: Math.round(eligible),
    amountUsd: usd,
    earnedTokens: eligible,
    payout,
    breakdown: breakdownOf(s, entries),
    ...(requesterUid ? { requesterUid } : {}),
    status: "pending",
    createdAt: Date.now(),
  };
  s.withdrawRequests.unshift(req);
  write(s);
  return { ok: true, request: req };
}

/** Do this request's reserved earnings still match the spend ledger? (task 25 auto-check) */
function withdrawRecordsMatch(s: Store, r: WithdrawRequest): boolean {
  const entries = (s.earningsLedger[r.userId] ?? []).filter((e) => e.claimedBy === `w:${r.id}`);
  if (!entries.length) return false;
  let sum = 0;
  for (const e of entries) {
    const spend = e.spendId ? s.spendLedger.find((x) => x.id === e.spendId) : undefined;
    if (!spend || spend.receiverId !== r.userId || Math.abs(spend.share - e.amount) > 0.001) return false;
    sum += e.amount;
  }
  return Math.abs(sum - (r.earnedTokens ?? -1)) < 0.01;
}

/**
 * Task 25: requests the admin hasn't handled within 7 days are checked automatically: if the
 * records match they move to "Ready to pay" (approved); the payout itself is still sent by hand.
 */
export function autoCheckWithdraws(now = Date.now()): number {
  const s = read();
  let moved = 0;
  for (const r of s.withdrawRequests) {
    if (r.status !== "pending" || now - r.createdAt < BATCH3.withdrawAutoApproveMs) continue;
    r.checkedAt = now;
    if (withdrawRecordsMatch(s, r)) {
      r.status = "approved";
      r.autoApproved = true;
      r.fulfillNote = "Auto-approved after 7 days: records match";
      moved++;
    } else {
      r.fulfillNote = "Auto-check: records don't match, needs the admin";
    }
  }
  write(s);
  return moved;
}

/** Admin: approve (ready to pay), mark paid (cash sent outside the app), reject, or grant credits. */
export function adminFulfillWithdraw(
  requestId: string,
  mode: "approved" | "paid" | "credits_rewarded" | "rejected",
): { ok: true } | { ok: false; message: string } {
  const s = read();
  const r = s.withdrawRequests.find((x) => x.id === requestId);
  if (!r) return { ok: false, message: "Request not found" };
  const open = r.status === "pending" || (r.status === "approved" && mode !== "approved");
  if (!open) return { ok: false, message: "Already handled" };

  if (mode === "rejected") {
    r.status = "rejected";
    r.fulfillNote = "Rejected by admin";
    // Give the reserved earnings back.
    for (const e of s.earningsLedger[r.userId] ?? []) {
      if (e.claimedBy === `w:${r.id}`) e.claimedBy = undefined;
    }
    write(s);
    return { ok: true };
  }
  if (mode === "approved") {
    r.status = "approved";
    r.fulfillNote = "Approved by admin: ready to pay";
    write(s);
    return { ok: true };
  }
  if (mode === "paid") {
    r.status = "paid";
    r.fulfillNote = `$${r.amountUsd} paid outside the app`;
    write(s);
    return { ok: true };
  }
  // credits reward to woman wallet
  const w = ensureWallet(s, r.userId);
  const bonus = ECONOMY.withdrawCreditReward;
  w.credits += bonus;
  r.status = "credits_rewarded";
  r.fulfillNote = `Granted ${bonus} tokens in-app`;
  s.wallets[r.userId] = w;
  write(s);
  return { ok: true };
}

export function listWithdrawRequests(): WithdrawRequest[] {
  return [...read().withdrawRequests].sort((a, b) => b.createdAt - a.createdAt);
}

export function setWithdrawStatus(requestId: string, status: "paid" | "rejected" | "pending") {
  const s = read();
  const r = s.withdrawRequests.find((x) => x.id === requestId);
  if (!r) return;
  r.status = status;
  write(s);
}

export function sendSupportMessage(body: string): SupportMessage {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const profile = s.profiles[id];
  const msg: SupportMessage = {
    id: uid(),
    userId: id,
    displayName: profile?.displayName ?? "User",
    email: profile?.email ?? "",
    phone: profile?.phone ?? "",
    body: body.trim(),
    fromAdmin: Boolean(profile?.isAdmin),
    createdAt: Date.now(),
    readByAdmin: Boolean(profile?.isAdmin),
  };
  s.supportMessages.push(msg);
  write(s);
  return msg;
}

/** Admin reply shown in support thread (fromAdmin = true). */
export function adminReplyToUser(opts: {
  body: string;
  toUserId?: string;
  toEmail?: string;
  toName?: string;
  toPhone?: string;
}): SupportMessage {
  const s = read();
  const adminId = s.sessionUserId;
  if (!adminId) throw new Error("Not signed in");
  const admin = s.profiles[adminId];
  const msg: SupportMessage = {
    id: uid(),
    userId: opts.toUserId || adminId,
    displayName: opts.toName || "User",
    email: opts.toEmail || "",
    phone: opts.toPhone || "",
    body: opts.body.trim(),
    fromAdmin: true,
    createdAt: Date.now(),
    readByAdmin: true,
  };
  s.supportMessages.push(msg);
  write(s);
  return msg;
}

export function listSupportMessages(): SupportMessage[] {
  return [...read().supportMessages].sort((a, b) => b.createdAt - a.createdAt);
}

export function getSupportTicketStatus(email: string): "open" | "closed" {
  const key = email.trim().toLowerCase();
  return read().supportTickets?.[key]?.status ?? "open";
}

export function setSupportTicketStatus(
  email: string,
  status: "open" | "closed",
): void {
  const s = read();
  if (!s.supportTickets) s.supportTickets = {};
  const key = email.trim().toLowerCase();
  s.supportTickets[key] = {
    ...s.supportTickets[key],
    status,
    closedAt: status === "closed" ? Date.now() : undefined,
  };
  write(s);
}

export function listSupportThreads(): Array<{
  email: string;
  userId: string;
  displayName: string;
  phone: string;
  status: "open" | "closed";
  lastAt: number;
  preview: string;
  messages: SupportMessage[];
}> {
  const s = read();
  if (!s.supportTickets) s.supportTickets = {};
  const byEmail = new Map<string, SupportMessage[]>();
  for (const m of s.supportMessages) {
    const key = (m.email || m.userId || "unknown").toLowerCase();
    if (!byEmail.has(key)) byEmail.set(key, []);
    byEmail.get(key)!.push(m);
  }
  const threads = [];
  for (const [email, msgs] of byEmail) {
    const sorted = [...msgs].sort((a, b) => a.createdAt - b.createdAt);
    const last = sorted[sorted.length - 1]!;
    const firstUser = sorted.find((x) => !x.fromAdmin) ?? last;
    threads.push({
      email: firstUser.email || email,
      userId: firstUser.userId,
      displayName: firstUser.displayName,
      phone: firstUser.phone,
      status: (s.supportTickets[email]?.status ?? "open") as "open" | "closed",
      lastAt: last.createdAt,
      preview: last.body,
      messages: sorted,
    });
  }
  return threads.sort((a, b) => b.lastAt - a.lastAt);
}


export function markSupportReadByAdmin() {
  const s = read();
  for (const m of s.supportMessages) {
    if (!m.fromAdmin) m.readByAdmin = true;
  }
  write(s);
}

/** All non-admin profiles with wallet stats (admin dashboard). */
export function listUserStats() {
  const s = read();
  const rows = Object.values(s.profiles)
    .filter((p) => !p.isAdmin)
    .map((p) => {
      const w = ensureWallet(s, p.userId);
      const eligible = getEligibleEarnings(p.userId);
      return {
        userId: p.userId,
        displayName: p.displayName,
        email: p.email,
        phone: p.phone,
        gender: p.gender,
        area: p.area,
        credits: w.credits,
        creditsSpent: w.creditsSpent || 0,
        creditsPurchased: w.creditsPurchased || 0,
        earnings: w.earnings || 0,
        eligibleEarnings: eligible,
        hasPlan: w.hasPlan,
      };
    });
  return rows;
}


export function listConversations(): LocalConversation[] {
  const s = read();
  if (!s.sessionUserId) return [];
  const me = s.sessionUserId;
  return s.conversations.filter((c) => c.ownerId === me).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
}

export function openLocalChat(
  peerId: string,
  peerKind: "sample" | "user",
  opts?: { bypassLimit?: boolean },
): string {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const existing = s.conversations.find(
    (c) => c.ownerId === id && c.peerId === peerId && c.peerKind === peerKind,
  );
  if (existing) return existing.id;
  // New conversation — enforce free chat limit (skipped when accepting a call someone else started,
  // and for demo profiles, which are always free: task 50)
  if (!opts?.bypassLimit && peerKind !== "sample") {
    const gate = canOpenNewChat();
    if (!gate.ok) throw new Error("CHAT_LIMIT");
  }
  const convId = uid();
  s.conversations.push({
    id: convId,
    peerId,
    peerKind,
    ownerId: id,
    lastBody: "",
    lastAt: new Date().toISOString(),
  });
  write(s);
  return convId;
}

export function getMessages(conversationId: string): LocalMessage[] {
  const s = read();
  return s.messages
    .filter((m) => m.conversationId === conversationId)
    .map((m) => {
      const kind = m.kind ?? "text";
      // Paywall off: text is free; only honor explicit locks on gifts/photos
      const paywall = isChatPaywallEnabled();
      const locked =
        typeof m.locked === "boolean"
          ? m.locked && (paywall || kind === "gift" || kind === "photo")
          : false;
      return {
        ...m,
        kind,
        locked,
      };
    })
    .sort((a, b) => a.id - b.id);
}

export function getConversation(conversationId: string): LocalConversation | null {
  const s = read();
  return s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId) ?? null;
}

export function appendMessage(
  conversationId: string,
  msg: Omit<LocalMessage, "id" | "conversationId" | "createdAt"> & { createdAt?: string },
) {
  const s = read();
  const conv = s.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error("Chat not found");
  // The live listener may already have stored this Firestore message (BUG-017).
  const dup = msg.remoteId ? s.messages.find((m) => m.remoteId === msg.remoteId && m.conversationId === conversationId) : null;
  if (dup) return dup;
  const now = msg.createdAt ?? new Date().toISOString();
  const full: LocalMessage = {
    id: s.messageSeq++,
    conversationId,
    sender: msg.sender,
    body: msg.body,
    kind: msg.kind ?? "text",
    payload: msg.payload,
    locked: msg.locked ?? false,
    createdAt: now,
    ...(msg.remoteId ? { remoteId: msg.remoteId } : {}),
    ...(msg.chargePending ? { chargePending: msg.chargePending } : {}),
  };
  s.messages.push(full);
  conv.lastBody =
    full.kind === "gift" ? "🎁 Gift" : full.kind === "photo" ? "📷 Photo" : full.kind === "system" ? full.body : full.body;
  conv.lastAt = now;
  write(s);
  return full;
}

/** Firestore conversation summary -> local inbox row (BUG-017). Creates the local chat if needed (no chat limit: the peer started it). */
export function applyRemoteConversation(
  peerId: string,
  info: { lastBody: string; lastAt: string; unread: number; freeChat?: boolean },
): string | null {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return null;
  let conv = s.conversations.find((c) => c.ownerId === me && c.peerId === peerId && c.peerKind === "user");
  if (!conv) {
    conv = { id: uid(), peerId, peerKind: "user", ownerId: me, lastBody: "", lastAt: info.lastAt };
    s.conversations.push(conv);
  }
  if (info.lastAt >= conv.lastAt || !conv.lastBody) {
    conv.lastBody = info.lastBody;
    conv.lastAt = info.lastAt;
  }
  if (info.freeChat && !conv.freeChat) {
    conv.freeChat = true;
    for (const m of s.messages) {
      if (m.conversationId !== conv.id) continue;
      m.locked = false;
      delete m.chargePending;
    }
  }
  conv.unread = info.unread;
  write(s);
  return conv.id;
}

/** Merge Firestore messages into a local chat (BUG-017). Returns how many were new. */
/** Task 91: payload marking the free "invited you to play" chat line. */
export const GAME_INVITE_PAYLOAD = "game:ttt";

export function mergeRemoteMessages(
  conversationId: string,
  rows: Array<{ remoteId: string; mine: boolean; body: string; kind: MessageKind; payload?: string; createdAt: string }>,
): number {
  const s = read();
  const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
  if (!conv) return 0;
  const seen = new Set(s.messages.filter((m) => m.conversationId === conversationId && m.remoteId).map((m) => m.remoteId));
  let added = 0;
  for (const r of rows) {
    if (seen.has(r.remoteId)) continue;
    seen.add(r.remoteId);
    // Free game-invite lines (Task 91) never count against free reads.
    const peerCount = s.messages.filter(
      (m) => m.conversationId === conversationId && m.sender === "peer" && m.payload !== GAME_INVITE_PAYLOAD,
    ).length;
    // Text from the peer follows the paywall (free reads first); received gifts always show.
    const me = s.sessionUserId!;
    const paid = ensureWallet(s, me).hasPlan || Boolean(s.profiles[me]?.isAdmin);
    const locked =
      !isFreeConv(s, conversationId) && !r.mine && r.kind === "text" && r.payload !== GAME_INVITE_PAYLOAD && isChatPaywallEnabled() && !paid && peerCount >= ECONOMY.freeReadsPerChat;
    s.messages.push({
      id: s.messageSeq++,
      conversationId,
      sender: r.mine ? "me" : "peer",
      body: r.body,
      kind: r.kind,
      payload: r.payload,
      locked,
      createdAt: r.createdAt,
      remoteId: r.remoteId,
    });
    if (r.createdAt >= conv.lastAt) {
      conv.lastAt = r.createdAt;
      conv.lastBody = r.kind === "gift" ? "🎁 Gift" : r.kind === "photo" ? "📷 Photo" : r.body;
    }
    added++;
  }
  if (added) write(s);
  return added;
}

export function setLocalUnread(conversationId: string, unread: number) {
  const s = read();
  const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
  if (!conv || conv.unread === unread) return;
  conv.unread = unread;
  write(s);
}

export function unlockMessage(messageId: number):
  | { ok: true }
  | { ok: false; reason: "paywall" | "need_plan" | "not_found" } {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, reason: "paywall" };
  const w = ensureWallet(s, id);
  const msg = s.messages.find((m) => m.id === messageId);
  if (!msg) return { ok: false, reason: "not_found" };
  if (!msg.locked) return { ok: true };
  // Task 50: nothing in a demo chat is ever paid for.
  if (isDemoConv(s, msg.conversationId) || isFreeConv(s, msg.conversationId)) {
    msg.locked = false;
    write(s);
    return { ok: true };
  }

  // Task 107: peer replies / gifts unlock free while the paywall is off; photos cost unlockPhotoCredits.
  const kind = msg.kind ?? "text";
  if (kind === "system" || (!isChatPaywallEnabled() && kind !== "photo")) {
    msg.locked = false;
    write(s);
    return { ok: true };
  }

  if (s.profiles[id]?.isAdmin) {
    msg.locked = false;
    write(s);
    return { ok: true };
  }
  if (!w.hasPlan && kind !== "photo") return { ok: false, reason: "need_plan" };
  const cost =
    kind === "gift"
      ? ECONOMY.unlockGiftCredits
      : kind === "photo"
        ? ECONOMY.unlockPhotoCredits
        : ECONOMY.unlockMessageCredits;
  if (w.credits < cost) return { ok: false, reason: "paywall" };
  const paid = debit(w, cost);
  msg.locked = false;
  s.wallets[id] = w;
  recordSpend(s, id, msg.conversationId, `unlock_${kind}` as SpendKind, cost, paid);
  write(s);
  notifySpend(cost, `unlock_${kind}`, String(messageId));
  return { ok: true };
}

/** Task 100: check the signed-in account's password on this device (local mode re-auth). */
export async function localCheckPassword(password: string): Promise<boolean> {
  const acc = getSessionAccount();
  if (!acc) return false;
  if (acc.passwordHash && acc.salt) return (await hashPassword(password, acc.salt)) === acc.passwordHash;
  return typeof acc.password === "string" && acc.password === password;
}

const DELETED = "deleted-user";

/**
 * Task 100: delete the signed-in account from this device. Removes the account, profile, wallet,
 * earnings, rewards, blocks, chats and messages, support thread and founding place. Kept (policy):
 * reports/bans (reporter anonymised), spend ledger and withdraw records (anonymised, for law and
 * refunds). Adds a row to the admin's Deletions list. Signs out.
 */
export function localDeleteAccount(leftover: string[] = [], source: "device" | "server" = "device"): AccountDeletion | null {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return null;
  const email = Object.keys(s.accounts).find((k) => s.accounts[k]!.userId === me);
  if (email) delete s.accounts[email];
  delete s.profiles[me];
  delete s.wallets[me];
  delete s.earningsLedger[me];
  delete s.dailyRewards[me];
  delete s.blocks[me];
  if (s.founding) delete s.founding[me];
  const convIds = new Set(s.conversations.filter((c) => c.ownerId === me).map((c) => c.id));
  s.conversations = s.conversations.filter((c) => !convIds.has(c.id));
  s.messages = s.messages.filter((m) => !convIds.has(m.conversationId));
  s.supportMessages = s.supportMessages.filter((m) => m.userId !== me);
  if (email) delete s.supportTickets[email];
  for (const r of s.reports) {
    if (r.reporterId === me) { r.reporterName = "Deleted user"; r.reporterEmail = ""; }
  }
  for (const w of s.withdrawRequests) {
    if (w.userId === me) { w.displayName = "Deleted user"; w.email = ""; w.phone = ""; delete w.payout; }
  }
  for (const e of s.spendLedger) {
    if (e.spenderId === me) e.spenderId = DELETED;
    if (e.receiverId === me) e.receiverId = DELETED;
  }
  const row: AccountDeletion = { id: uid(), userId: me, at: Date.now(), source, leftover };
  s.deletions = [row, ...(s.deletions ?? [])];
  s.sessionUserId = null;
  write(s);
  return row;
}

export function listAccountDeletions(): AccountDeletion[] {
  return read().deletions ?? [];
}

export function setAccountDeletionDone(id: string, done: boolean) {
  const s = read();
  const r = (s.deletions ?? []).find((d) => d.id === id);
  if (r) { r.done = done; write(s); }
}

export function clearAllLocalData() {
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(KEY);
    localStorage.removeItem("radiusmeet.walletSync.v1"); // BUG-037: base goes with the wallet
  }
}


export function isCurrentUserAdmin(): boolean {
  const p = getProfile();
  return Boolean(p?.isAdmin);
}

/** Admin and chats with admin: never charge. */
export function shouldSkipCharges(): boolean {
  return isCurrentUserAdmin();
}

// ---------- safety: block / report (task 6) ----------

export function listBlockedPeers(userId?: string): string[] {
  const s = read();
  const id = userId ?? s.sessionUserId;
  return id ? [...(s.blocks[id] ?? [])] : [];
}

export function setPeerBlocked(peerId: string, blocked: boolean) {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const cur = new Set(s.blocks[id] ?? []);
  if (blocked) cur.add(peerId);
  else cur.delete(peerId);
  s.blocks[id] = [...cur];
  write(s);
}

/** Either side blocked the other (same-device accounts; remote blocks are checked via Firestore). */
export function isBlockedEitherWay(peerId: string): boolean {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return false;
  return Boolean(
    s.blocks[id]?.includes(peerId) ||
      s.blocks[peerId]?.includes(id) ||
      // Task 28: the admin blocked one of us from the other.
      s.adminBlocks?.[peerId]?.includes(id) ||
      s.adminBlocks?.[id]?.includes(peerId),
  );
}

export function addLocalReport(r: Omit<SafetyReport, "id" | "reporterId" | "reporterName" | "reporterEmail" | "createdAt" | "status">): SafetyReport {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const p = s.profiles[id];
  const report: SafetyReport = {
    ...r,
    id: uid(),
    reporterId: id,
    reporterName: p?.displayName ?? "User",
    reporterEmail: p?.email ?? "",
    createdAt: Date.now(),
    status: "open",
  };
  s.reports.push(report);
  write(s);
  return report;
}

export function listLocalReports(): SafetyReport[] {
  return [...read().reports].sort((a, b) => b.createdAt - a.createdAt);
}

export function setLocalReportStatus(reportId: string, status: "open" | "resolved") {
  const s = read();
  const rep = s.reports.find((x) => x.id === reportId);
  if (!rep) return false;
  rep.status = status;
  write(s);
  return true;
}

// ---------- call rating (task 7) ----------

export function addLocalCallRating(r: Omit<CallRating, "id" | "raterId" | "raterName" | "createdAt">): CallRating {
  const s = read();
  const id = s.sessionUserId;
  if (!id) throw new Error("Not signed in");
  const rating: CallRating = {
    ...r,
    id: uid(),
    raterId: id,
    raterName: s.profiles[id]?.displayName ?? "User",
    createdAt: Date.now(),
  };
  s.callRatings.push(rating);
  write(s);
  return rating;
}

export function listLocalCallRatings(): CallRating[] {
  return [...read().callRatings].sort((a, b) => b.createdAt - a.createdAt);
}

// ---------- batch 3 (tasks 8, 20-29) ----------

/** Firestore mirror of each spend (task 24); set by local-api. */
type LedgerListener = (entry: SpendEntry) => void;
let ledgerListener: LedgerListener | null = null;
export function setLedgerListener(fn: LedgerListener | null) {
  ledgerListener = fn;
}

/**
 * Task 24: record a spend (spender, receiver, kind, tokens). If the receiver is a woman on this
 * device and the spender is on the men's side, she earns BATCH3.earningsShare of it right away.
 * Receivers on other phones get theirs from the Firestore ledger (server check: task 30).
 * Admin spends are left out (free, no earnings).
 */
function recordSpend(s: Store, spenderId: string, conversationId: string, kind: SpendKind, tokens: number, paid = tokens) {
  const conv = s.conversations.find((c) => c.id === conversationId);
  // Task 58: nothing is ever spent or earned in a contact chat.
  if (!conv || conv.peerKind === "sample" || tokens <= 0 || s.profiles[spenderId]?.isAdmin || isFreeConv(s, conversationId)) return;
  const receiver = conv.peerKind === "user" ? s.profiles[conv.peerId] : undefined;
  const spender = s.profiles[spenderId];
  const earns =
    conv.peerKind === "user" && isWomanSide(receiver?.gender ?? (spender && !isWomanSide(spender.gender) ? "woman" : undefined)) &&
    !isWomanSide(spender?.gender) && !receiver?.isAdmin;
  const entry: SpendEntry = {
    id: uid(),
    spenderId,
    receiverId: conv.peerId,
    receiverKind: conv.peerKind,
    kind,
    tokens,
    conversationId,
    at: Date.now(),
    // Task 107: welcome bonus tokens never earn anything; only the paid part counts.
    share: earns ? Math.round(Math.max(0, paid) * BATCH3.earningsShare * 100) / 100 : 0,
  };
  if (!s.spendLedger) s.spendLedger = [];
  s.spendLedger.push(entry);
  if (entry.share > 0 && receiver) {
    const w = ensureWallet(s, receiver.userId);
    w.earnings = Math.round(((w.earnings || 0) + entry.share) * 100) / 100;
    if (!s.earningsLedger[receiver.userId]) s.earningsLedger[receiver.userId] = [];
    s.earningsLedger[receiver.userId]!.push({ amount: entry.share, at: entry.at, reason: kind, spendId: entry.id, fromId: spenderId });
  }
  try {
    ledgerListener?.(entry);
  } catch {
    /* sync never breaks a spend */
  }
}

export function listSpendLedger(): SpendEntry[] {
  return [...(read().spendLedger ?? [])].sort((a, b) => b.at - a.at);
}

/** Merge earnings from a Firestore ledger entry someone on another phone spent on me (task 24). */
export function applyRemoteEarning(e: { id: string; spenderUid: string; kind: string; tokens: number; share: number; createdAt: number }) {
  const s = read();
  const me = s.sessionUserId;
  if (!me || !(e.share > 0)) return false;
  const list = (s.earningsLedger[me] ??= []);
  if (list.some((x) => x.spendId === e.id)) return false;
  const w = ensureWallet(s, me);
  w.earnings = Math.round(((w.earnings || 0) + e.share) * 100) / 100;
  list.push({ amount: e.share, at: e.createdAt, reason: e.kind, spendId: e.id, fromId: e.spenderUid });
  write(s);
  return true;
}

/** Task 22: a woman replying to a man who messaged her first never pays (texts or reads). */
function womanReplyIsFree(s: Store, me: string, conversationId: string): boolean {
  const mine = s.profiles[me];
  if (!isWomanSide(mine?.gender)) return false;
  const conv = s.conversations.find((c) => c.id === conversationId);
  if (!conv) return false;
  const peerGender =
    conv.peerKind === "user" ? s.profiles[conv.peerId]?.gender ?? "man" : "man";
  if (isWomanSide(peerGender)) return false;
  return s.messages.some((m) => m.conversationId === conversationId && m.sender === "peer");
}

export function isWomanReplyFree(conversationId: string): boolean {
  const s = read();
  return Boolean(s.sessionUserId && womanReplyIsFree(s, s.sessionUserId, conversationId));
}

/** Task 27: USD spent in the last 30 days (tokens spent x token price). */
function spentUsd30d(s: Store, userId: string, now = Date.now()): number {
  const tokens = (s.spendLedger ?? [])
    .filter((e) => e.spenderId === userId && now - e.at <= BATCH3.badgeWindowMs)
    .reduce((a, e) => a + e.tokens, 0);
  return tokensToUsd(tokens);
}
function spenderBadgeOf(s: Store, userId: string): SpenderBadge {
  return badgeForSpendUsd(spentUsd30d(s, userId));
}
export function getBadge(userId?: string): { badge: SpenderBadge; star: boolean; spentUsd30d: number } {
  const s = read();
  const id = userId ?? s.sessionUserId;
  if (!id) return { badge: "bronze", star: false, spentUsd30d: 0 };
  return { badge: spenderBadgeOf(s, id), star: Boolean(s.profiles[id]?.star), spentUsd30d: spentUsd30d(s, id) };
}

/** Task 20: may I chat / call / gift this person? Men <-> women only (admin exempt). */
export function canPairWith(peerGender: string | undefined | null): boolean {
  const s = read();
  const me = s.sessionUserId ? s.profiles[s.sessionUserId] : null;
  if (!me || me.isAdmin) return true;
  return canPairGenders(me.gender, peerGender);
}

/**
 * Task 23: "Gift tokens": move tokens from me to the receiver. Counts as spending on her
 * (ledger + her 10%). Receiver on this device gets them now; on another phone they arrive
 * with the server (task 30), so the app only allows same-device / sample receivers to be credited.
 */
/** BUG-018: gift tokens can only be delivered to a member whose profile is on this device. */
export function canCreditGiftTokensLocally(conversationId: string): boolean {
  const s = read();
  const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
  return !!conv && conv.peerKind === "user" && !!s.profiles[conv.peerId];
}

export function transferGiftTokens(conversationId: string, tokens: number):
  | { ok: true; credited: boolean }
  | { ok: false; reason: "paywall" | "not_allowed" | "not_deliverable" } {
  const s = read();
  const id = s.sessionUserId;
  const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === id);
  if (!id || !conv) return { ok: false, reason: "not_allowed" };
  if (isWomanSide(s.profiles[id]?.gender)) return { ok: false, reason: "not_allowed" };
  // BUG-018: never debit unless the receiver can be credited right now (same device only).
  if (!canCreditGiftTokensLocally(conversationId)) return { ok: false, reason: "not_deliverable" };
  const w = ensureWallet(s, id);
  // Task 107: welcome bonus tokens can't be passed on (only bought/earned tokens).
  if (!s.profiles[id]?.isAdmin && w.credits - Math.max(0, w.bonusCredits ?? 0) < tokens) return { ok: false, reason: "paywall" };
  if (!s.profiles[id]?.isAdmin) {
    w.credits -= tokens;
    w.creditsSpent = (w.creditsSpent || 0) + tokens;
  }
  let credited = false;
  const receiver = conv.peerKind === "user" ? s.profiles[conv.peerId] : undefined;
  if (receiver) {
    const rw = ensureWallet(s, receiver.userId);
    rw.credits += tokens;
    credited = true;
  }
  recordSpend(s, id, conversationId, "gift_tokens", tokens);
  write(s);
  notifySpend(tokens, "gift_tokens", conversationId);
  return { ok: true, credited };
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * Task 8: daily login reward for men: dailyRewardMen tokens a day (phone's calendar day),
 * plus dailyStreakBonus on every 7th day in a row. Women and admins get none.
 */
export function claimDailyReward(now = new Date()):
  | { granted: true; tokens: number; streak: number; bonus: boolean }
  | { granted: false; streak: number } {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!id || !p || p.isAdmin || isWomanSide(p.gender) || p.banned) return { granted: false, streak: 0 };
  if (!s.dailyRewards) s.dailyRewards = {};
  const today = dayKey(now);
  const cur = s.dailyRewards[id];
  if (cur?.lastDay === today) return { granted: false, streak: cur.streak };
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const streak = cur?.lastDay === dayKey(y) ? cur.streak + 1 : 1;
  const bonus = streak % BATCH3.dailyStreakDays === 0;
  const tokens = BATCH3.dailyRewardMen + (bonus ? BATCH3.dailyStreakBonus : 0);
  s.dailyRewards[id] = { lastDay: today, streak };
  const w = ensureWallet(s, id);
  w.credits += tokens;
  write(s);
  return { granted: true, tokens, streak, bonus };
}

export function getDailyRewardState(): { lastDay: string | null; streak: number } {
  const s = read();
  const id = s.sessionUserId;
  const cur = id ? s.dailyRewards?.[id] : undefined;
  return { lastDay: cur?.lastDay ?? null, streak: cur?.streak ?? 0 };
}

/** Task 26: turn all my unclaimed earnings into tokens, 1:1 (= the price buyers pay). */
export function convertEarningsToTokens(): { ok: true; tokens: number } | { ok: false; message: string } {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { ok: false, message: "Not signed in" };
  const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
  const entries = (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff && !e.claimedBy);
  const total = Math.round(entries.reduce((a, e) => a + e.amount, 0) * 100) / 100;
  const tokens = Math.floor(total);
  if (tokens < 1) return { ok: false, message: "You need at least 1 token of earnings to convert." };
  for (const e of entries) e.claimedBy = "convert";
  const rest = Math.round((total - tokens) * 100) / 100;
  if (rest > 0) s.earningsLedger[id]!.push({ amount: rest, at: Date.now(), reason: "remainder" });
  const w = ensureWallet(s, id);
  w.credits += tokens;
  write(s);
  return { ok: true, tokens };
}

// ----- task 28: reports, hide, ban, admin block -----

/** Distinct reporters per person. */
function reportersOf(s: Store, peerId: string): Set<string> {
  return new Set(s.reports.filter((r) => r.peerId === peerId).map((r) => r.reporterId));
}

/** People hidden from me: 3+ different people reported them and I am one of them. Also banned people. */
export function hiddenPeerIdsForMe(): Set<string> {
  const s = read();
  const me = s.sessionUserId;
  const out = new Set<string>();
  for (const p of Object.values(s.profiles)) if (p.banned) out.add(p.userId);
  if (!me) return out;
  for (const peer of new Set(s.reports.map((r) => r.peerId))) {
    const who = reportersOf(s, peer);
    if (who.size >= BATCH3.reportsToHide && who.has(me)) out.add(peer);
  }
  for (const [person, from] of Object.entries(s.adminBlocks ?? {})) if (from.includes(me)) out.add(person);
  return out;
}

/** Admin: people with 3+ distinct reporters, with their badge. */
export function listFlaggedPeople() {
  const s = read();
  const peers = new Set(s.reports.map((r) => r.peerId));
  const out = [];
  for (const peerId of peers) {
    const who = reportersOf(s, peerId);
    if (who.size < BATCH3.reportsToHide) continue;
    const p = s.profiles[peerId];
    const reps = s.reports.filter((r) => r.peerId === peerId);
    out.push({
      peerId,
      name: p?.displayName ?? reps[0]?.peerName ?? "Member",
      email: p?.email ?? "",
      reporters: who.size,
      reasons: [...new Set(reps.map((r) => r.reason))],
      badge: spenderBadgeOf(s, peerId),
      star: Boolean(p?.star),
      banned: Boolean(p?.banned),
      blockedFrom: s.adminBlocks?.[peerId] ?? [],
      reporterIds: [...who],
    });
  }
  return out.sort((a, b) => b.reporters - a.reporters);
}

export function adminSetBanned(userId: string, banned: boolean, reason = "Banned by admin"): boolean {
  const s = read();
  const p = s.profiles[userId];
  if (!p) return false;
  p.banned = banned || undefined;
  p.bannedReason = banned ? reason : undefined;
  write(s);
  return true;
}

export function adminSetStar(userId: string, star: boolean): boolean {
  const s = read();
  const p = s.profiles[userId];
  if (!p) return false;
  p.star = star || undefined;
  write(s);
  return true;
}

/** Admin: block one person from chosen users only (instead of a ban). */
export function adminBlockFrom(personId: string, userIds: string[], blocked = true) {
  const s = read();
  if (!s.adminBlocks) s.adminBlocks = {};
  const cur = new Set(s.adminBlocks[personId] ?? []);
  for (const u of userIds) {
    if (u === personId) continue;
    if (blocked) cur.add(u);
    else cur.delete(u);
  }
  s.adminBlocks[personId] = [...cur];
  write(s);
  return [...cur];
}

export function findUserIdByEmail(email: string): string | null {
  const s = read();
  const e = email.trim().toLowerCase();
  const p = Object.values(s.profiles).find((x) => (x.email || "").toLowerCase() === e);
  if (p) return p.userId;
  return Object.values(s.accounts).find((a) => a.email.toLowerCase() === e)?.userId ?? null;
}

// ----- task 29: selfie -----

export function saveLocalSelfie(data: string, pose: string, now = Date.now()) {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  if (!p) throw new Error("Not signed in");
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(data)) throw new Error("Selfie must be a camera photo");
  const wasWarned = p.selfieReview === "warned";
  p.selfie = { data, pose, at: now };
  // Approved straight away; a re-upload after a warning goes back to the admin's list.
  p.selfieReview = "auto";
  if (wasWarned) p.selfieWarnAt = undefined;
  write(s);
  return { ...p };
}

/** Admin review: ok, warn (auto-ban in 2 days unless re-uploaded), or ban. */
export function adminReviewSelfie(userId: string, action: "ok" | "warn" | "ban", now = Date.now()): boolean {
  const s = read();
  const p = s.profiles[userId];
  if (!p) return false;
  if (action === "ok") p.selfieReview = "ok";
  if (action === "warn") {
    p.selfieReview = "warned";
    p.selfieWarnAt = now;
  }
  if (action === "ban") {
    p.banned = true;
    p.bannedReason = "Selfie rejected by admin";
  }
  write(s);
  return true;
}

/** Ban accounts whose selfie warning ran out without a new selfie. Returns banned ids. */
export function enforceSelfieDeadlines(now = Date.now()): string[] {
  const s = read();
  const out: string[] = [];
  for (const p of Object.values(s.profiles)) {
    if (p.selfieReview !== "warned" || !p.selfieWarnAt || p.banned) continue;
    if (now - p.selfieWarnAt >= BATCH3.selfieWarnMs) {
      p.banned = true;
      p.bannedReason = "No correct selfie within 2 days of the warning";
      out.push(p.userId);
    }
  }
  if (out.length) write(s);
  return out;
}

/** Selfies the admin hasn't looked at yet (auto-approved) or warned. */
export function listSelfieReviews() {
  return Object.values(read().profiles)
    .filter((p) => !p.isAdmin && (p.selfie || p.selfieReview === "warned") && p.selfieReview !== "ok")
    .map((p) => ({
      userId: p.userId,
      name: p.displayName,
      email: p.email,
      photo: p.photoData ?? p.photos?.[0] ?? null,
      selfie: p.selfie ?? null,
      review: p.selfieReview ?? "auto",
      warnAt: p.selfieWarnAt ?? null,
      banned: Boolean(p.banned),
    }));
}

// ----- task 32: automatic support ticket + FAQ reply -----

/** Open (or reuse) my support ticket; returns its short number like "#A1B2C3". */
export function openLocalAutoTicket(): string {
  const s = read();
  const id = s.sessionUserId;
  const p = id ? s.profiles[id] : null;
  const key = (p?.email || id || "unknown").toLowerCase();
  if (!s.supportTickets) s.supportTickets = {};
  const cur = s.supportTickets[key];
  if (cur?.status === "open" && cur.number) return cur.number;
  const number = `#${uid().slice(0, 6).toUpperCase()}`;
  s.supportTickets[key] = { status: "open", number, openedAt: Date.now() };
  write(s);
  return number;
}

/** Bot answer in my support thread (marked auto, so the admin still sees the ticket as unanswered). */
export function addLocalAutoSupportReply(body: string) {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return;
  const p = s.profiles[id];
  s.supportMessages.push({
    id: uid(),
    userId: id,
    displayName: p?.displayName ?? "User",
    email: p?.email ?? "",
    phone: p?.phone ?? "",
    body,
    fromAdmin: true,
    auto: true,
    createdAt: Date.now() + 1,
    readByAdmin: true,
  });
  write(s);
}

/** My own support thread (user side). */
export function listMySupportMessages(): SupportMessage[] {
  const s = read();
  const id = s.sessionUserId;
  return s.supportMessages.filter((m) => m.userId === id).sort((a, b) => a.createdAt - b.createdAt);
}

// ---------- Task 50: founding members ----------

/** Founding member info for an account (null = not checked yet). */
export function getFounding(userId?: string): { n: number | null; city: string; welcomeSeen: boolean; source: "device" | "server"; creditsDue?: boolean } | null {
  const s = read();
  const id = userId ?? s.sessionUserId;
  return id ? (s.founding?.[id] ?? null) : null;
}

/** How many founding places this device has handed out (local mode count). */
export function localFoundingCount(): number {
  return Object.values(read().founding ?? {}).filter((f) => f.source === "device" && f.n != null).length;
}

/**
 * Record the founding result for the signed-in account (once) and give the welcome credits
 * when it got a place. `n` = member number, or null when the limit was already reached.
 */
export function recordFounding(n: number | null, city: string, source: "device" | "server", grantCredits = true):
  { granted: boolean; n: number | null } {
  const s = read();
  const id = s.sessionUserId;
  if (!id) return { granted: false, n: null };
  if (!s.founding) s.founding = {};
  const prev = s.founding[id];
  if (prev) return { granted: false, n: prev.n };
  // Task 110d: the place and badge now; the credits wait for Explore Mode ON (grantFoundingCredits).
  s.founding[id] = { n, city, welcomeSeen: n == null, source, creditsDue: n != null && grantCredits };
  write(s);
  return { granted: false, n };
}

/** Task 110d: founding credits once per account, the first time Explore Mode is ON. */
export function grantFoundingCredits(): boolean {
  const s = read();
  const id = s.sessionUserId;
  const f = id ? s.founding?.[id] : null;
  // Records from before 110d have no creditsDue: those got their credits at sign-up already.
  if (!id || !f || f.n == null || f.creditsDue !== true) return false;
  const w = ensureWallet(s, id);
  f.creditsDue = false;
  let granted = false;
  if (!w.foundingBonusGranted) {
    w.credits += ECONOMY.foundingMemberCredits;
    w.foundingBonusGranted = true;
    s.wallets[id] = w;
    granted = true;
  }
  write(s);
  return granted;
}

/** The one-time "You're one of the first members" message was shown. */
export function markFoundingWelcomeSeen() {
  const s = read();
  const id = s.sessionUserId;
  const f = id ? s.founding?.[id] : null;
  if (!f) return;
  f.welcomeSeen = true;
  write(s);
}

// ---------- Task 58 / 66: contacts + "Meet new people" switch ----------

export function contactPairId(a: string, b: string): string {
  return [a, b].sort().join("_");
}

function linkOf(s: Store, owner: string, peer: string): ContactLink | null {
  return (
    (s.contactLinks ?? []).find(
      (x) => x.members.includes(peer) && peer !== owner && (x.members.includes(owner) || x.owner === owner),
    ) ?? null
  );
}
function acceptedLink(s: Store, owner: string, peer: string): ContactLink | null {
  const l = linkOf(s, owner, peer);
  return l && l.status === "accepted" ? l : null;
}

// Billing only. This never grants contact privileges or profile access.
function isFreeConv(s: Store, conversationId: string): boolean {
  return isContactConv(s, conversationId) || s.conversations.some(c =>
    c.id === conversationId && c.ownerId === s.sessionUserId && c.peerKind === "user" && c.freeChat);
}

export function isFreeConversation(conversationId: string): boolean {
  return isFreeConv(read(), conversationId);
}

function isContactConv(s: Store, conversationId: string): boolean {
  const c = s.conversations.find((x) => x.id === conversationId);
  if (!c || c.peerKind !== "user" || !c.ownerId) return false;
  return Boolean(acceptedLink(s, c.ownerId, c.peerId));
}

/** Task 58: chat with a contact (free, any gender, never paid or earned). */
export function isContactConversation(conversationId: string): boolean {
  return isContactConv(read(), conversationId);
}

/** Task 58: is this person my contact (both accepted)? */
export function isContactWith(peerId: string): boolean {
  const s = read();
  return Boolean(s.sessionUserId && acceptedLink(s, s.sessionUserId, peerId));
}

export function listMyContactLinks(): ContactLink[] {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return [];
  return (s.contactLinks ?? []).filter((l) => l.members.includes(me) || l.owner === me).sort((a, b) => b.createdAt - a.createdAt);
}

export function getContactLink(id: string): ContactLink | null {
  return (read().contactLinks ?? []).find((l) => l.id === id) ?? null;
}

/** Insert / replace a contact link (local request, or a row from Firestore). */
export function putContactLink(link: ContactLink) {
  const s = read();
  if (link.remote && !link.owner && s.sessionUserId) link = { ...link, owner: s.sessionUserId };
  const list = (s.contactLinks ??= []);
  const i = list.findIndex((l) => l.id === link.id);
  if (i >= 0) list[i] = link;
  else list.push(link);
  write(s);
}

export function removeContactLinkLocal(id: string) {
  const s = read();
  s.contactLinks = (s.contactLinks ?? []).filter((l) => l.id !== id);
  write(s);
}

/** Drop cached Firestore rows that no longer exist (keeps same-device ones). */
export function pruneRemoteContactLinks(keepIds: Set<string>) {
  const s = read();
  const me = s.sessionUserId;
  const before = (s.contactLinks ?? []).length;
  s.contactLinks = (s.contactLinks ?? []).filter((l) => !l.remote || !me || l.owner !== me || keepIds.has(l.id));
  if (s.contactLinks.length !== before) write(s);
}

export function utcDay(now = Date.now()): number {
  return Math.floor(now / 86_400_000);
}

/** Contact searches left today for the signed-in user. */
export function contactSearchesLeft(now = Date.now()): number {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return 0;
  const q = s.contactQuota?.[me];
  const used = q && q.day === utcDay(now) ? q.count : 0;
  return Math.max(0, CONTACT_REQUESTS_PER_DAY - used);
}

/** Use one contact search (false = the daily limit is reached). */
export function useContactSearch(now = Date.now()): boolean {
  const s = read();
  const me = s.sessionUserId;
  if (!me) return false;
  const day = utcDay(now);
  const q = (s.contactQuota ??= {})[me];
  const used = q && q.day === day ? q.count : 0;
  if (used >= CONTACT_REQUESTS_PER_DAY) return false;
  s.contactQuota[me] = { day, count: used + 1 };
  write(s);
  return true;
}

export function normalizeEmail(v: string): string {
  return v.trim().toLowerCase();
}
/** Phone numbers match on their digits only ("+1 (555) 010-0000" == "15550100000"). */
export function normalizePhone(v: string): string {
  return v.replace(/\D/g, "");
}
export function contactQueryKind(q: string): "email" | "phone" | null {
  const t = q.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return "email";
  const d = normalizePhone(t);
  if (/^[+\d\s().-]+$/.test(t) && d.length >= 7 && d.length <= 15) return "phone";
  return null;
}

/** Same-device account with this exact email / phone that allows being found (never me). */
export function findLocalByContact(q: string): LocalProfile | null {
  const s = read();
  const me = s.sessionUserId;
  const kind = contactQueryKind(q);
  if (!kind) return null;
  const want = kind === "email" ? normalizeEmail(q) : normalizePhone(q);
  for (const p of Object.values(s.profiles)) {
    if (!p || p.userId === me || p.findable !== true || p.banned) continue;
    const have = kind === "email" ? normalizeEmail(p.email || "") : normalizePhone(p.phone || "");
    if (have && have === want) return p;
  }
  return null;
}

function setMyFlag(k: "discoverable" | "findable" | "findableChosen" | "meetIntroDone" | "rulesAccepted", on: boolean): LocalProfile | null {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p) return null;
  p[k] = on;
  write(s);
  return { ...p };
}
export function setLocalDiscoverable(on: boolean) {
  return setMyFlag("discoverable", on);
}
export function setLocalFindable(on: boolean) {
  return setMyFlag("findable", on);
}
/** Task 113: remember that the user chose the findable setting. */
export function markFindableChosen() {
  return setMyFlag("findableChosen", true);
}
/** Task 66 step 2: my About line, whether strangers see it, and my chat goals. */
export function setLocalPublicCard(v: { bio: string; aboutPublic: boolean; goals: string[] }): LocalProfile | null {
  const s = read();
  const me = s.sessionUserId;
  const p = me ? s.profiles[me] : null;
  if (!p) return null;
  p.bio = v.bio;
  p.aboutPublic = v.aboutPublic;
  p.goals = v.goals;
  write(s);
  return { ...p };
}
export function setLocalMeetIntroDone() {
  return setMyFlag("meetIntroDone", true);
}
export function setLocalRulesAccepted() {
  return setMyFlag("rulesAccepted", true);
}
