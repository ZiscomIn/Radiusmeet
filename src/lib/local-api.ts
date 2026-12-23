/**
 * Client API for routes.
 * - Always keeps a local copy on the phone (works offline / before Firebase is hooked up).
 * - When Firebase config is filled in, also syncs profiles and loads live users.
 */
import { installWalletSync, noteWalletPurchase, setPurchaseCommittedListener, syncWalletNow } from "@/lib/wallet-sync";
setPurchaseCommittedListener((token) => {
  if (!token.startsWith("sandbox-")) void consumeNativePurchase(token).catch(() => {});
});
import {
  addCredits,
  adminGrantCreditsToEmail,
  getPayoutPaypal,
  setPayoutPaypal,
  adminReplyToUser,
  appendMessage,
  createWithdrawRequest,
  getConversation,
  getEligibleEarnings,
  getMessages,
  getProfile,
  listOtherLocalProfiles,
  getSessionUserId,
  getWallet,
  listConversations,
  listSupportMessages,
  listSupportThreads,
  setSupportTicketStatus,
  listUserStats,
  listWithdrawRequests,
  localAdoptPassword,
  localSignIn,
  localSignOut,
  localSignUp,
  markSupportReadByAdmin,
  openLocalChat,
  saveLocalProfile,
  sendSupportMessage,
  setWithdrawStatus,
  adminFulfillWithdraw,
  spendCredits,
  spendForSendText,
  settlePendingCharges,
  freeSendsLeft,
  freeMessagesPerDay,
  nextPeerReplyShouldBeFree,
  canOpenNewChat,
  unlockMessage,
  refundCredits,
  setSpendListener,
  setWalletFromServer,
  setLocalAdminFlag,
  isDemoConversation,
  getFounding,
  localFoundingCount,
  recordFounding,
  markFoundingWelcomeSeen,
  grantWelcomeBonus,
  grantFoundingCredits,
  isWelcomeBonusEligibleLocally,
  type Gender,
  type Seeking,
  addLocalCallRating,
  addLocalReport,
  isBlockedEitherWay,
  listBlockedPeers,
  listLocalCallRatings,
  listLocalReports,
  setLocalReportStatus,
  setPeerBlocked,
  type ReportReason,
  applyRemoteConversation,
  mergeRemoteMessages,
  setLocalUnread,
  touchLocalPresence,
  setLocalStatus,
  autoCheckWithdraws,
  canPairWith,
  claimDailyReward,
  convertEarningsToTokens,
  enforceSelfieDeadlines,
  getBadge,
  setLocalLocationPrefs,
  getDailyRewardState,
  hiddenPeerIdsForMe,
  isWomanReplyFree,
  listFlaggedPeople,
  listSelfieReviews,
  saveLocalSelfie,
  setLedgerListener,
  transferGiftTokens,
  canCreditGiftTokensLocally,
  type PayoutMethod,
  applyRemoteEarning,
  openLocalAutoTicket,
  addLocalAutoSupportReply,
  listMySupportMessages,
  adminSetBanned,
  adminBlockFrom,
  adminSetStar,
  adminReviewSelfie,
  findUserIdByEmail,
  GAME_INVITE_PAYLOAD,
  photoId,
  publicMainPhoto,
  localExtrasFor,
  setLocalExtraAccess,
  setLocalExtrasPublic,
  setLocalPhotoShown,
  setLocalMyPhotos,
  isPhotoShown,
  approvedExtras,
  markLocalPhotoApproved,
  listPhotoReviews,
  adminReviewPhoto,
  isDiscoverableProfile,
  isContactConversation,
  isFreeConversation,
  isContactWith,
  listMyContactLinks,
  getContactLink,
  putContactLink,
  removeContactLinkLocal,
  pruneRemoteContactLinks,
  contactSearchesLeft,
  useContactSearch,
  contactQueryKind,
  contactPairId,
  findLocalByContact,
  setLocalDiscoverable,
  setLocalFindable,
  markFindableChosen,
  setLocalMeetIntroDone,
  setLocalRulesAccepted,
  setLocalPublicCard,
  CONTACT_REQUESTS_PER_DAY,
  type ContactLink,
} from "@/lib/local-store";
import { lookupIdFor, remoteContacts } from "@/lib/contacts-remote";
import { hasBadWords } from "@/lib/word-filter";
import { ageFromRange, ageRange, cleanAbout, cleanGoals, CHAT_GOALS, type ChatGoal } from "@/lib/public-card";
import {
  adminApplyPhotoReview,
  adminListPhotoReviews,
  fetchPeerExtras,
  myCloudExtraIds,
  queuePhotoReview,
  removeMyPhotoReview,
  saveMyExtras,
  setRemoteExtraAccess,
} from "@/lib/photo-remote";
import { batch3Remote, type RemoteEarning } from "@/lib/batch3-remote";
import { realCallUid } from "@/lib/webrtc";
import type { WithdrawLine } from "@/lib/local-store";
import { faqAutoReply } from "@/lib/support-faq";
import { isOnlineAt, isUserStatus, type UserStatus } from "@/lib/presence";
import {
  adminReadSafety,
  adminSetRemoteReportStatus,
  remoteAddCallRating,
  remoteAddReport,
  remoteIsBlockedEitherWay,
  remoteSetBlocked,
} from "@/lib/safety";
import {
  BADGE_INFO,
  BATCH3,
  ECONOMY,
  GIFT_PRESETS,
  GIFT_3D_PRESETS,
  gift3DPrice,
  badgeForSpendUsd,
  isChatPaywallEnabled,
  tokensToUsd,
  type MessageKind,
  type SpenderBadge,
} from "@/lib/economy";
import { remoteChat, remoteChatUid } from "@/lib/chat-remote";
// e2e: reach chat-remote through the app's own module graph (BUG-032).
export { __setRemoteChatImpl, conversationIdFor } from "@/lib/chat-remote";
export { __setWalletRemoteImpl, syncWalletNow, noteWalletPurchase, purchaseRowId } from "@/lib/wallet-sync";
import { isAdminEmail, isAdminPhone } from "@/lib/admin";
import {
  CREDIT_PACKS,
  consumeNativePurchase,
  getNativeBilling,
  purchasePack,
  type PackId,
} from "@/lib/billing";
import {
  addPendingPurchase,
  adminReadShared,
  fetchServerWallet,
  getAdminClaim,
  isBackendActive,
  isBackendConfigured,
  readPendingPurchases,
  markPendingNeedsReview,
  readPurchasesNeedingReview,
  adminReadPurchasesNeedingReview,
  REVIEW_RETRY_MS,
  removePendingPurchase,
  retryMyPurchases,
  serverAdminGrantCredits,
  serverAdminListUsers,
  serverAdminReplySupport,
  serverAdminSetSupportStatus,
  serverAdminSetWithdraw,
  serverRefundCallFee,
  serverRequestWithdraw,
  serverSendSupport,
  serverSpend,
  verifyPlayPurchase,
} from "@/lib/backend";
import {
  firebaseSignIn,
  firebaseSendPasswordReset,
  getFirebaseProfile,
  getFirebaseAuth,
  type FirebaseProfile,
  getFirebasePrivateInfo,
  getFirebaseContactCard,
  migrateMyPublicCard,
  saveFirebasePrivateInfo,
  updateMyFirebaseProfile,
  firebaseSignOut,
  firebaseSignUp,
  getFirebaseCurrentUser,
  isFirebaseConfigured,
  listFirebaseProfilesNearby,
  listFirebaseProfilesByScope,
  saveFirebaseProfile,
  needsEmailVerification,
  claimFirebaseFoundingPlace,
  claimFirebaseWelcomeBonus,
} from "@/lib/firebase";
export { recheckEmailVerified, resendVerificationEmail } from "@/lib/firebase";
import {
  CITIES,
  FEW_PEOPLE,
  DEFAULT_RADIUS_KM,
  firstSearchRadius,
  lookupPlace,
  HIDE_NEARBY_KM,
  WIDEN_TO_KM,
  cityGeohash,
  distanceLabel,
  findCity,
  geohashDistanceKm,
  geohashQueryPrefixes,
  getLocationConsent,
  getRoundedPosition,
  hasSilverOrAbove,
  isRadiusChoice,
  isValidGeohash,
  nearestCity,
  sampleDistanceKm,
  snapRadius,
  type RadiusChoice,
} from "@/lib/geo";

// ---------- backend sync (only when VITE_RADIUSMEET_BACKEND=on and signed in to Firebase) ----------

/** Server calls run one at a time, so a refund never overtakes the spend it refunds. */
let serverQueue: Promise<unknown> = Promise.resolve();
function enqueueServer<T>(fn: () => Promise<T>): Promise<T | undefined> {
  const next = serverQueue.then(fn).catch((e) => {
    console.warn("RadiusMeet backend call failed:", e);
    return undefined;
  });
  serverQueue = next;
  return next;
}

// Mirror every local spend on the server wallet (the server is the source of truth).
setSpendListener((amount, reason, ref) => {
  if (!isBackendConfigured()) return;
  void enqueueServer(async () => {
    if (!(await isBackendActive())) return;
    const r = await serverSpend(amount, reason, ref);
    if (r.wallet) setWalletFromServer(r.wallet);
  });
});

// Task 24: every spend on a real member is also written to Firestore (spendLedger), which the
// receiver can read but not change. Sample and same-device peers stay local.
setLedgerListener((entry) => {
  if (entry.receiverKind !== "user" || getProfile(entry.receiverId)) return;
  void batch3Remote()
    .addLedger(entry)
    .catch((e) => console.warn("ledger sync failed", e));
});

/**
 * Legacy email admin only for local-only accounts (no Firebase user). BUG-043: with a Firebase
 * account, only the ID token `admin` claim counts, and the flag is never written to Firestore.
 */
function legacyAdmin(email?: string | null, phone?: string | null) {
  if (isBackendConfigured() || getFirebaseCurrentUser()) return false;
  return isAdminEmail(email) || isAdminPhone(phone);
}

installWalletSync();
let lastWalletPull = 0;
let remoteEarnPulled = false;
/** BUG-037: pull/push the Firestore wallet mirror (Firebase on, Functions backend off). Max ~4 s. */
async function pullWallet() {
  if (isBackendConfigured() || Date.now() - lastWalletPull < 15_000) return;
  lastWalletPull = Date.now();
  const timeout = new Promise<boolean>((res) => setTimeout(() => res(false), 4_000));
  const ok = await Promise.race([syncWalletNow({ pull: true }), timeout]);
  if (ok && !remoteEarnPulled) {
    remoteEarnPulled = true;
    // Earnings from men on other phones (Firestore spendLedger) on a fresh device.
    void syncRemoteEarnings().catch(() => {});
  }
}

let lastBackendSync = 0;
let purchaseRetryDone = false;
/** Pull wallet + admin claim from the server; retry any paid-but-not-granted purchases. */
async function syncFromBackend(force = false) {
  if (!(await isBackendActive())) return;
  if (!force && Date.now() - lastBackendSync < 15_000) return;
  lastBackendSync = Date.now();
  await serverQueue;
  try {
    setLocalAdminFlag(await getAdminClaim());
    const { wallet } = await fetchServerWallet();
    setWalletFromServer(wallet);
  } catch (e) {
    console.warn("Wallet sync failed (showing cached wallet):", e);
  }
  if (!purchaseRetryDone) {
    purchaseRetryDone = true;
    void retryPendingPurchases();
  }
}

/**
 * Task 48: when the app returns to the foreground, reconcile unconsumed Play purchases again
 * (a "pending" payment may have completed while the app was in the background). Throttled.
 */
const FOREGROUND_RETRY_MS = 30_000;
let lastForegroundRetry = 0;
export function onAppForegroundWith(run: () => unknown, now = Date.now()) {
  if (now - lastForegroundRetry < FOREGROUND_RETRY_MS) return false;
  lastForegroundRetry = now;
  void Promise.resolve().then(run).catch(() => {});
  return true;
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && getNativeBilling()) {
      onAppForegroundWith(() => retryPendingPurchases());
    }
  });
}

/**
 * Re-send purchases that were paid but not confirmed (app closed, network error...).
 * Sources: the device queue + unconsumed purchases reported by Google Play on the device.
 * The server is idempotent, so a token is never credited twice.
 */
export async function retryPendingPurchases() {
  if (!(await isBackendActive())) return { ok: false as const };
  return retryPendingPurchasesWith(retryMyPurchases);
}

/**
 * Core of retryPendingPurchases (send fn injectable for e2e). BUG-024: a purchase the server
 * refuses (permission-denied / invalid-argument / error) is never dropped: it stays queued,
 * marked needsReview, is retried at most once per day, and is only consumed once granted.
 */
export async function retryPendingPurchasesWith(
  send: typeof retryMyPurchases,
  now = Date.now(),
) {
  const stored = readPendingPurchases();
  const waiting = new Set(
    stored.filter((p) => p.needsReview && now - (p.lastTriedAt ?? 0) < REVIEW_RETRY_MS).map((p) => p.purchaseToken),
  );
  const queue = stored
    .filter((p) => !waiting.has(p.purchaseToken))
    .map(({ productId, purchaseToken }) => ({ productId, purchaseToken }));
  const native = getNativeBilling();
  if (native?.listUnconsumed) {
    try {
      for (const p of await native.listUnconsumed()) {
        if (waiting.has(p.purchaseToken)) continue;
        if (!queue.some((q) => q.purchaseToken === p.purchaseToken)) queue.push(p);
      }
    } catch {
      /* billing not ready */
    }
  }
  if (queue.length === 0) return { ok: true as const, results: [] };
  const res = await send(queue);
  setWalletFromServer(res.wallet);
  for (let i = 0; i < queue.length; i++) {
    const status = res.results[i]?.status ?? "no-result";
    const item = queue[i]!;
    if (status === "granted") {
      await consumeNativePurchase(item.purchaseToken);
      removePendingPurchase(item.purchaseToken);
    } else if (status === "cancelled") {
      removePendingPurchase(item.purchaseToken);
    } else if (status === "pending_payment" || status === "verify_failed") {
      // transient: keep queued and retry normally
    } else {
      markPendingNeedsReview(item, status, now);
    }
  }
  return { ok: true as const, results: res.results };
}


/** BUG-052: plain-language text for Firebase auth error codes (never show raw codes). */
export function friendlyAuthError(e: unknown, fallback: string): string {
  const code = String((e as { code?: string })?.code || "");
  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-login-credentials":
      return 'Wrong email or password. Tap "Forgot password?" to reset it.';
    case "auth/invalid-email":
    case "auth/missing-email":
      return "Enter a valid email address.";
    case "auth/email-already-in-use":
      return "An account with this email already exists. Sign in instead.";
    case "auth/weak-password":
      return "Password is too weak. Use at least 6 characters.";
    case "auth/missing-password":
      return "Enter your password.";
    case "auth/too-many-requests":
      return "Too many tries. Please wait a few minutes and try again.";
    case "auth/network-request-failed":
      return "No internet. Connect and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Use Report a problem if you think this is a mistake.";
    case "auth/operation-not-allowed":
      return "Email sign-in is not available right now. Please try again later.";
  }
  if (code) console.warn("auth error", code);
  const msg = e instanceof Error ? e.message : "";
  return msg && !/firebase|auth\//i.test(msg) ? msg : fallback;
}

/** Create account: local always; Firebase when configured. */
export async function signUp(email: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isFirebaseConfigured()) {
    try {
      const user = await firebaseSignUp(email.trim().toLowerCase(), password);
      // Mirror session on device for offline-friendly profile/wallet
      const local = await localSignUp(email, password);
      if (!local.ok) {
        // Account may already exist locally — force local session by sign-in
        const li = await localSignIn(email, password);
        if (!li.ok) {
          // Create local slot tied to firebase uid
          const forced = await localSignUp(`${user.uid}@firebase.local`, password);
          if (!forced.ok) return { ok: false, error: forced.error };
        }
      }
      return { ok: true };
    } catch (e: unknown) {
      return { ok: false, error: friendlyAuthError(e, "Couldn't create the account. Please try again.") };
    }
  }
  return localSignUp(email, password);
}

/** Sign in: Firebase when configured, else local-only. */
export async function signIn(email: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isFirebaseConfigured()) {
    try {
      const em = email.trim().toLowerCase();
      await firebaseSignIn(em, password);
      const local = await localSignIn(em, password);
      if (!local.ok) {
        // BUG-052: password changed online (reset) -> update this device's copy; else first time here
        if (!(await localAdoptPassword(em, password))) {
          const up = await localSignUp(em, password);
          if (!up.ok) return { ok: false, error: up.error };
        }
      }
      return { ok: true };
    } catch (e: unknown) {
      return { ok: false, error: friendlyAuthError(e, "Sign in failed. Please try again.") };
    }
  }
  return localSignIn(email, password);
}

// ---------- Task 47: forgot password ----------
export const RESET_COOLDOWN_MS = 60_000;
const RESET_KEY = "radiusmeet.pwReset.lastAt";
export const RESET_SENT_MESSAGE = "If an account exists for this email, we've sent a reset link. Check your inbox and spam folder.";

/** Seconds left before another reset email may be requested (0 = allowed). */
export function resetCooldownLeft(now = Date.now()): number {
  const last = Number(localStorage.getItem(RESET_KEY) || 0);
  const left = last + RESET_COOLDOWN_MS - now;
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

export async function requestPasswordReset(
  email: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string; local?: boolean }> {
  if (!isFirebaseConfigured()) {
    return {
      ok: false,
      local: true,
      error: "Password reset needs an online account. This account is stored on this phone only, so it can't be reset by email.",
    };
  }
  const e = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, error: "Enter a valid email address." };
  const left = resetCooldownLeft();
  if (left > 0) return { ok: false, error: `Please wait ${left} s before asking for another link.` };
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return { ok: false, error: "You're offline. Connect to the internet and try again." };
  try {
    await firebaseSendPasswordReset(e);
  } catch (err: unknown) {
    const code = String((err as { code?: string })?.code || "");
    if (code === "auth/invalid-email" || code === "auth/missing-email") return { ok: false, error: "Enter a valid email address." };
    if (code === "auth/too-many-requests") {
      localStorage.setItem(RESET_KEY, String(Date.now()));
      return { ok: false, error: "Too many requests. Please wait a few minutes and try again." };
    }
    if (code === "auth/network-request-failed") return { ok: false, error: "You're offline. Connect to the internet and try again." };
    // user-not-found: same neutral answer as success, so we never reveal if the email exists.
    if (code !== "auth/user-not-found") {
      console.warn("password reset failed", err);
      return { ok: false, error: "Couldn't send the reset link right now. Please try again later." };
    }
  }
  localStorage.setItem(RESET_KEY, String(Date.now()));
  return { ok: true, message: RESET_SENT_MESSAGE };
}

export async function signOutAll() {
  localSignOut();
  if (isFirebaseConfigured()) {
    try {
      await firebaseSignOut();
    } catch {
      /* ignore */
    }
  }
}


export const PACKS = CREDIT_PACKS;

/** Offline dummy profiles (code array — no server). */
export const DUMMY_PROFILES = [
  { id: "d-01", display_name: "Aisha", age: 23, gender: "woman" as const, bio: "Coffee, sketchbooks, and long evening walks.", hue: 18, tagline: "Quiet corners" },
  { id: "d-02", display_name: "Rohan", age: 27, gender: "man" as const, bio: "Software by day, cricket on Sundays.", hue: 205, tagline: "Weekend pitch" },
  { id: "d-03", display_name: "Priya", age: 25, gender: "woman" as const, bio: "Books, indie music, and street food hunts.", hue: 310, tagline: "Page turner" },
  { id: "d-04", display_name: "Arjun", age: 30, gender: "man" as const, bio: "Gym, travel vlogs, terrible dad jokes.", hue: 45, tagline: "On the road" },
  { id: "d-05", display_name: "Meera", age: 22, gender: "woman" as const, bio: "Design student. Plants on every windowsill.", hue: 140, tagline: "Green room" },
  { id: "d-06", display_name: "Kabir", age: 28, gender: "man" as const, bio: "Barista who knows every playlist by heart.", hue: 25, tagline: "Late shift" },
  { id: "d-07", display_name: "Ananya", age: 26, gender: "woman" as const, bio: "Yoga, chai, and slow mornings.", hue: 280, tagline: "Sunrise" },
  { id: "d-08", display_name: "Dev", age: 32, gender: "man" as const, bio: "Photographer. Golden hour is non-negotiable.", hue: 35, tagline: "Lens ready" },
  { id: "d-09", display_name: "Sana", age: 24, gender: "woman" as const, bio: "Law student. Debates and dessert.", hue: 330, tagline: "After class" },
  { id: "d-10", display_name: "Vikram", age: 29, gender: "man" as const, bio: "Startup life. Looking for unhurried talks.", hue: 190, tagline: "Founder hours" },
  { id: "d-11", display_name: "Isha", age: 27, gender: "woman" as const, bio: "Nurse. Soft playlists and long walks.", hue: 12, tagline: "Off duty" },
  { id: "d-12", display_name: "Nikhil", age: 25, gender: "man" as const, bio: "Football, anime, and late-night drives.", hue: 160, tagline: "Match day" },
  { id: "d-13", display_name: "Tara", age: 23, gender: "woman" as const, bio: "Writer. Cafés with good windows.", hue: 300, tagline: "First draft" },
  { id: "d-14", display_name: "Aditya", age: 31, gender: "man" as const, bio: "Architect. Rooftops and city maps.", hue: 50, tagline: "Skyline" },
  { id: "d-15", display_name: "Zara", age: 26, gender: "woman" as const, bio: "DJ on weekends. Quiet books on weekdays.", hue: 320, tagline: "After hours" },
  { id: "d-16", display_name: "Karan", age: 28, gender: "man" as const, bio: "Chef. Still learning not to burn toast.", hue: 22, tagline: "Kitchen" },
  { id: "d-17", display_name: "Naina", age: 24, gender: "woman" as const, bio: "Dance teacher. Always moving.", hue: 350, tagline: "Studio" },
  { id: "d-18", display_name: "Sameer", age: 33, gender: "man" as const, bio: "Teacher. Board games and strong tea.", hue: 175, tagline: "Break time" },
  { id: "d-19", display_name: "Riya", age: 22, gender: "woman" as const, bio: "Art school. Paint on my sleeves.", hue: 8, tagline: "Canvas" },
  { id: "d-20", display_name: "Harsh", age: 27, gender: "man" as const, bio: "Cyclist. Sunrise rides preferred.", hue: 150, tagline: "Open roads" },
  { id: "d-21", display_name: "Pooja", age: 29, gender: "woman" as const, bio: "Marketing by day, pottery by night.", hue: 290, tagline: "Clay hands" },
  { id: "d-22", display_name: "Yash", age: 24, gender: "man" as const, bio: "Gamer and board-game host.", hue: 210, tagline: "Game night" },
  { id: "d-23", display_name: "Diya", age: 25, gender: "woman" as const, bio: "Vet student. Dogs over drama.", hue: 100, tagline: "Soft paws" },
  { id: "d-24", display_name: "Aman", age: 30, gender: "man" as const, bio: "Finance. Hiking every chance I get.", hue: 40, tagline: "Trail" },
  { id: "d-25", display_name: "Kriti", age: 23, gender: "woman" as const, bio: "Singer. Open mics and rainy days.", hue: 340, tagline: "Stage light" },
  { id: "d-26", display_name: "Rahul", age: 26, gender: "man" as const, bio: "Mechanic who restores old scooters.", hue: 55, tagline: "Garage" },
  { id: "d-27", display_name: "Sneha", age: 28, gender: "woman" as const, bio: "Librarian. Quiet corners and tea.", hue: 265, tagline: "Stacks" },
  { id: "d-28", display_name: "Imran", age: 31, gender: "man" as const, bio: "Pilot on leave. Stories from the sky.", hue: 195, tagline: "Above clouds" },
  { id: "d-29", display_name: "Lavanya", age: 24, gender: "woman" as const, bio: "Fashion intern. Thrift stores first.", hue: 15, tagline: "Vintage" },
  { id: "d-30", display_name: "Siddharth", age: 29, gender: "man" as const, bio: "Doctor. Soft voice, long shifts.", hue: 170, tagline: "Off call" },
  { id: "d-31", display_name: "Fatima", age: 27, gender: "woman" as const, bio: "Baker. Sourdough and early alarms.", hue: 30, tagline: "Oven warm" },
  { id: "d-32", display_name: "Varun", age: 25, gender: "man" as const, bio: "Journalist. Curious about everything.", hue: 220, tagline: "Byline" },
  { id: "d-33", display_name: "Aditi", age: 26, gender: "woman" as const, bio: "UX designer. Empathy over ego.", hue: 125, tagline: "Wireframes" },
  { id: "d-34", display_name: "Mohit", age: 32, gender: "man" as const, bio: "Farmer's market regular. Fresh produce.", hue: 70, tagline: "Market day" },
  { id: "d-35", display_name: "Neha", age: 23, gender: "woman" as const, bio: "Podcaster. Always recording stories.", hue: 305, tagline: "Mic on" },
  { id: "d-36", display_name: "Farhan", age: 28, gender: "man" as const, bio: "Guitar on balconies after work.", hue: 240, tagline: "Strings" },
  { id: "d-37", display_name: "Shruti", age: 30, gender: "woman" as const, bio: "Therapist. Listening is my craft.", hue: 275, tagline: "Quiet room" },
  { id: "d-38", display_name: "Raj", age: 27, gender: "man" as const, bio: "Electrician. Fixing things, building trust.", hue: 60, tagline: "Toolkit" },
  { id: "d-39", display_name: "Maya", age: 25, gender: "nonbinary" as const, bio: "Illustrator. Soft colors, bold lines.", hue: 335, tagline: "Sketchbook" },
  { id: "d-40", display_name: "Omar", age: 29, gender: "man" as const, bio: "Translator. Languages and long dinners.", hue: 185, tagline: "Table talk" },
  { id: "d-41", display_name: "Gauri", age: 24, gender: "woman" as const, bio: "Marine biologist on land this month.", hue: 155, tagline: "Tide charts" },
  { id: "d-42", display_name: "Tejas", age: 26, gender: "man" as const, bio: "Runner. 5K before breakfast.", hue: 145, tagline: "Pace" },
  { id: "d-43", display_name: "Hina", age: 22, gender: "woman" as const, bio: "College. Debate club and ice cream.", hue: 320, tagline: "Campus" },
  { id: "d-44", display_name: "Arnav", age: 34, gender: "man" as const, bio: "Ex-army. Calm under pressure.", hue: 90, tagline: "Steady" },
  { id: "d-45", display_name: "Simran", age: 28, gender: "woman" as const, bio: "Event planner. Chaos with a smile.", hue: 5, tagline: "Guest list" },
  { id: "d-46", display_name: "Jatin", age: 25, gender: "man" as const, bio: "Street photographer. Faces and light.", hue: 48, tagline: "Click" },
  { id: "d-47", display_name: "Aarohi", age: 27, gender: "woman" as const, bio: "Classical dancer. Rhythm over rush.", hue: 355, tagline: "Footwork" },
  { id: "d-48", display_name: "Rehan", age: 30, gender: "man" as const, bio: "Cafe owner. Tables and conversations.", hue: 20, tagline: "Corner table" },
  { id: "d-49", display_name: "Malini", age: 26, gender: "woman" as const, bio: "Researcher. Labs and late notes.", hue: 285, tagline: "Lab coat" },
  { id: "d-50", display_name: "Samar", age: 23, gender: "man" as const, bio: "Film student. Short films, long nights.", hue: 230, tagline: "Cut" },
  { id: "d-51", display_name: "Ira", age: 29, gender: "woman" as const, bio: "Florist. Petals and patience.", hue: 10, tagline: "Bloom" },
  { id: "d-52", display_name: "Kunal", age: 31, gender: "man" as const, bio: "Coach. Early drills, honest feedback.", hue: 165, tagline: "Whistle" },
  { id: "d-53", display_name: "Bhavya", age: 24, gender: "woman" as const, bio: "Animator. Frames between frames.", hue: 315, tagline: "Timeline" },
  { id: "d-54", display_name: "Naveen", age: 28, gender: "man" as const, bio: "Driver-turned-guide. City secrets.", hue: 80, tagline: "Side streets" },
  { id: "d-55", display_name: "Leela", age: 32, gender: "woman" as const, bio: "Social worker. Quiet strength.", hue: 270, tagline: "Field notes" },
  { id: "d-56", display_name: "Ashwin", age: 26, gender: "nonbinary" as const, bio: "Poet. Lines that land softly.", hue: 295, tagline: "Verse" },
];

const REPLIES = [
  "Hey — good to hear from someone nearby.",
  "I'm around this area too. How's your day?",
  "Nice to meet you. What brought you to RadiusMeet?",
  "Hello! Always up for a local chat.",
  "Hi! Saw you're in the same area — small world.",
  "Hey there. Hope your day's going well.",
  "Thanks for saying hi. What do you usually do around here?",
  "Hi! Always nice to meet someone local.",
  "Hey — free this evening or just browsing?",
  "Hello! Coffee spots near you any good?",
  "Hi there. What made you open the app today?",
  "Hey! I'm usually around this side of town.",
  "Nice to connect. Any favorite places nearby?",
  "Hi — weekend plans or keeping it quiet?",
  "Hey! Work nearby or just visiting?",
  "Hello. Music or movies more your thing?",
  "Hi! The weather's been decent here lately.",
  "Hey — glad you reached out.",
  "Hi there. Early bird or night owl?",
  "Hello! Looking for friends or something more casual?",
  "Hey. Food recommendations in this area?",
  "Hi! Do you walk a lot around here?",
  "Hello — new to the neighborhood or long-time local?",
  "Hey! Pets or plants — which one wins?",
  "Hi. Quiet cafes or busy streets for you?",
  "Hello! Hope I'm not interrupting anything.",
  "Hey there. Weekdays busy or flexible?",
  "Hi! Always open to a good conversation.",
  "Hello. Sports fan or more of a reader?",
  "Hey — what time do you usually get free?",
  "Hi! Rain or sunshine preferred?",
  "Hello. Trying new places or sticking to favorites?",
  "Hey there. Morning walks or evening ones?",
  "Hi — any hobby you're into lately?",
  "Hello! Good to see someone friendly nearby.",
  "Hey. Short chats or long ones preferred?",
  "Hi there. Hope your week's been kind.",
  "Hello — curious what you're looking for here.",
  "Hey! Nice profile, by the way.",
  "Hi. Free to chat a bit more?",
];

/** Stable online/offline for dummy profiles (same on Discover + Chat). */
export function isSampleOnline(peerId: string): boolean {
  const seed = peerId.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0);
  return seed % 100 < 35;
}

function normalizeArea(area: string) {
  return area.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * BUG-054: signed in on a new install (or after local data was cleared) with an existing
 * cloud profile: rebuild the local profile from Firestore so setup is never asked again.
 */
async function restoreProfileFromFirebase() {
  if (!isFirebaseConfigured() || !getSessionUserId()) return;
  const a = getFirebaseAuth();
  if (!a) return;
  await a.authStateReady().catch(() => {});
  const uid = a.currentUser?.uid;
  if (!uid) return;
  await restoreProfileFromCloud(uid, a.currentUser?.email ?? "", getFirebaseProfile, getFirebasePrivateInfo, getFirebaseContactCard);
}

/** Core of the BUG-054 restore (fetchers injectable for e2e). True when a profile was restored. */
export async function restoreProfileFromCloud(
  uid: string,
  authEmail: string,
  fetchProfile: (uid: string) => Promise<FirebaseProfile | null>,
  fetchPrivate: (uid: string) => Promise<{ email: string; phone: string } | null>,
  // Task 105: exact age, area name and full About live in the owner's contact card.
  fetchCard: (uid: string) => Promise<{ age: number; area: string; bio: string } | null> = async () => null,
): Promise<boolean> {
  if (!getSessionUserId() || getProfile()) return false;
  const fp = await fetchProfile(uid).catch(() => null);
  if (!fp || !fp.displayName) return false;
  const priv = await fetchPrivate(uid).catch(() => null);
  const card = await fetchCard(uid).catch(() => null);
  const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
  saveLocalProfile({
    displayName: fp.displayName,
    age: card?.age || fp.age || ageFromRange(fp.ageRange),
    gender: fp.gender as any,
    seeking: fp.seeking as any,
    bio: card?.bio || fp.bio || "",
    photoData: fp.photoData ?? null,
    photos: fp.photoData ? [fp.photoData, ...(await fetchPeerExtras(uid).catch(() => [] as string[]))] : [],
    email: priv?.email || authEmail,
    phone: priv?.phone ?? "",
    hobbies: fp.hobbies ?? [],
    smoke: pick(fp.smoke, ["no", "sometimes", "yes", "prefer_not"] as const, "prefer_not"),
    drink: pick(fp.drink, ["no", "sometimes", "yes", "prefer_not"] as const, "prefer_not"),
    area: card?.area || fp.area || "",
    lat: null,
    lng: null,
    searchRadiusKm: fp.searchRadiusKm ?? 25,
    geohash: fp.geohash ?? null,
    country: fp.country ?? null,
    hideDistance: Boolean(fp.hideDistance),
    hideNearby: Boolean(fp.hideNearby),
    extrasPublic: Boolean(fp.extrasPublic),
    ...(fp.status ? { status: fp.status as any } : {}),
    // Task 66: a cloud profile without the field is an old account (stays in Meet new people).
    discoverable: fp.discoverable !== false,
    findable: fp.findable === true,
    ...(fp.findableChosen === true ? { findableChosen: true } : {}),
    aboutPublic: fp.aboutPublic !== false,
    goals: cleanGoals(fp.goals),
  });
  privateInfoSynced = true;
  return true;
}

export async function getMe() {
  let profile = getProfile();
  if (!profile) {
    await restoreProfileFromFirebase().catch((e) => console.warn("profile restore failed", e));
    profile = getProfile();
  }
  // Re-apply admin flag from current ADMIN_EMAILS (so new admin emails work without re-setup)
  if (profile && legacyAdmin(profile.email, profile.phone) && !profile.isAdmin) {
    profile = saveLocalProfile({ ...profile, isAdmin: true });
  }
  if (profile && isBackendConfigured()) {
    await syncFromBackend();
    profile = getProfile();
  } else if (profile && getFirebaseCurrentUser()) {
    // BUG-043: Firebase account without the backend: admin comes only from the ID token claim.
    setLocalAdminFlag(await getAdminClaim().catch(() => false));
    profile = getProfile();
  }
  // Task 29: a selfie warning that ran out bans the account; task 8: daily login reward.
  if (profile) {
    enforceSelfieDeadlines();
    profile = getProfile();
  }
  if (profile) {
    await pullWallet();
    profile = getProfile();
  }
  // Task 66 migration: accounts from before the switch already used Discover, so they stay ON.
  if (profile && profile.discoverable === undefined) {
    profile = setLocalDiscoverable(true) ?? profile;
    if (getFirebaseCurrentUser()) void updateMyFirebaseProfile({ discoverable: true }).catch(() => undefined);
  }
  // Task 113 migration: "People who have my number/email can find me" is ON by default; only a
  // user who set the switch themselves (findableChosen) keeps their own choice.
  if (profile && !profile.findableChosen && profile.findable !== true) {
    profile = setLocalFindable(true) ?? profile;
    if (getFirebaseCurrentUser()) void publishFindable(true).catch(() => undefined);
  }
  // Task 105: an old public doc moves exact age / area / private About to the contact card.
  if (profile && getFirebaseCurrentUser()) void migrateMyPublicCard(profile).catch((e) => console.warn("public card migration failed", e));
  if (profile && !profile.banned && !profile.isAdmin) await checkFounding(profile);
  // Task 110d: the welcome bonus comes with Explore Mode ON (not at sign-up).
  if (profile && !profile.banned && !profile.isAdmin && isDiscoverableProfile(profile)) {
    await checkWelcomeBonus();
    grantFoundingCredits();
  }
  // Task 110d: daily tokens only with Explore Mode ON too (a free-only user keeps an empty wallet).
  const daily = profile && !profile.banned && isDiscoverableProfile(profile) && !isBackendConfigured() ? claimDailyReward() : null;
  if (daily?.granted) lastDailyReward = daily;
  const wallet = getWallet();
  if (!profile) {
    return {
      profile: null,
      wallet: {
        credits: wallet.credits,
        free_texts: wallet.freeTexts,
        bonus_credits: 0,
        has_plan: wallet.hasPlan,
        earnings: wallet.earnings,
        credits_spent: wallet.creditsSpent ?? 0,
        credits_purchased: wallet.creditsPurchased ?? 0,
        eligible_earnings: 0,
      },
    };
  }
  return {
    profile: {
      user_id: profile.userId,
      display_name: profile.displayName,
      age: profile.age,
      gender: profile.gender,
      seeking: profile.seeking,
      bio: profile.bio,
      photo_data: profile.photoData,
      photos: profile.photos ?? (profile.photoData ? [profile.photoData] : []),
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      hobbies: profile.hobbies ?? [],
      smoke: profile.smoke ?? "prefer_not",
      drink: profile.drink ?? "prefer_not",
      area: profile.area,
      lat: profile.lat,
      lng: profile.lng,
      search_radius_km: profile.searchRadiusKm,
      is_admin: Boolean(profile.isAdmin) || legacyAdmin(profile.email, profile.phone),
      status: profile.status ?? null,
      ...badgeFields(profile.userId),
      banned: Boolean(profile.banned),
      banned_reason: profile.bannedReason ?? null,
      has_selfie: Boolean(profile.selfie),
      selfie_review: profile.selfieReview ?? null,
      selfie_warn_at: profile.selfieWarnAt ?? null,
      founding_member: getFounding(profile.userId)?.n ?? null,
      pending_photos: profile.pendingPhotos ?? [],
      extra_access_count: profile.extraAccess?.length ?? 0,
      extras_public: Boolean(profile.extrasPublic),
      discoverable: isDiscoverableProfile(profile),
      findable: profile.findable === true,
      meet_intro_done: Boolean(profile.meetIntroDone),
      rules_accepted: Boolean(profile.rulesAccepted || profile.meetIntroDone),
      about_public: profile.aboutPublic !== false,
      goals: cleanGoals(profile.goals),
      age_range: ageRange(profile.age),
      shown_photos: (profile.photos ?? []).slice(1).filter((x) => isPhotoShown(profile, x)).map(photoId),
    },
    founding_welcome: foundingWelcome(),
    daily_reward: { ...getDailyRewardState(), justGranted: lastDailyReward },
    needs_email_verification: await needsEmailVerification().catch(() => false),
    wallet: {
      credits: wallet.credits,
      // Task 107: free messages left today (daily, all chats).
      free_texts: freeSendsLeft(),
      bonus_credits: Math.min(wallet.credits, Math.max(0, wallet.bonusCredits ?? 0)),
      has_plan: wallet.hasPlan,
      earnings: wallet.earnings,
      credits_spent: wallet.creditsSpent ?? 0,
      credits_purchased: wallet.creditsPurchased ?? 0,
      eligible_earnings: getEligibleEarnings(profile.userId),
      eligible_usd: tokensToUsd(getEligibleEarnings(profile.userId)),
    },
  };
}

// ---------- Task 50: founding members ----------

let foundingInFlight: Promise<void> | null = null;
/**
 * Once per account: the first ECONOMY.foundingMemberLimit real members get a member number, the
 * "Founding member" badge and ECONOMY.foundingMemberCredits free credits. Backend on and signed in
 * to Firebase: counted on the server (Firestore counter). Otherwise: counted on this device.
 */
async function checkFounding(profile: { userId: string; area?: string; geohash?: string | null }) {
  if (getFounding(profile.userId)) return;
  if (foundingInFlight) return foundingInFlight;
  foundingInFlight = (async () => {
    const city = profile.area?.trim() || (profile.geohash ? nearestCity(profile.geohash)?.name : "") || "";
    const limit = ECONOMY.foundingMemberLimit;
    if (await isBackendActive()) {
      try {
        const r = await claimFirebaseFoundingPlace(limit);
        recordFounding(r.n, city, "server", r.grantCredits);
      } catch (e) {
        console.warn("Founding member check failed (will retry):", e);
      }
      return;
    }
    const used = localFoundingCount();
    recordFounding(used < limit ? used + 1 : null, city, "device");
  })().finally(() => {
    foundingInFlight = null;
  });
  return foundingInFlight;
}

/**
 * Task 107: ECONOMY.welcomeBonusCredits BONUS tokens once per new account (men and women alike).
 * Backend: counted on the server (welcomeBonus/{uid}); local mode: accounts created on this device.
 */
let welcomeInFlight: Promise<void> | null = null;
async function checkWelcomeBonus() {
  if (getWallet().welcomeBonusGranted) return;
  if (welcomeInFlight) return welcomeInFlight;
  welcomeInFlight = (async () => {
    if (await isBackendActive()) {
      try {
        grantWelcomeBonus(await claimFirebaseWelcomeBonus(ECONOMY.welcomeBonusSince));
      } catch (e) {
        console.warn("Welcome bonus check failed (will retry):", e);
      }
      return;
    }
    grantWelcomeBonus(isWelcomeBonusEligibleLocally());
  })().finally(() => {
    welcomeInFlight = null;
  });
  return welcomeInFlight;
}

/** The one-time welcome for a new founding member (null once seen). */
function foundingWelcome(): { city: string; n: number; credits: number } | null {
  const f = getFounding();
  if (!f || f.n == null || f.welcomeSeen) return null;
  return { city: f.city, n: f.n, credits: ECONOMY.foundingMemberCredits };
}

export function dismissFoundingWelcome() {
  markFoundingWelcomeSeen();
  return { ok: true as const };
}

let lastDailyReward: { tokens: number; streak: number; bonus: boolean } | null = null;
/** Show the daily reward note once. */
export function takeDailyRewardNote() {
  const r = lastDailyReward;
  lastDailyReward = null;
  return r;
}

/** Task 27: badge, star and the label to show. */
function badgeFields(userId: string) {
  const b = getBadge(userId);
  const admin = Boolean(getProfile(userId)?.isAdmin);
  return { badge: b.badge, star: b.star || false, badge_label: admin ? null : BADGE_INFO[b.badge].label, spent_usd_30d: b.spentUsd30d };
}

export function badgeChip(badge: SpenderBadge | null | undefined, star?: boolean) {
  if (star) return `${BADGE_INFO.star.emoji} ${BADGE_INFO.star.label}`;
  if (!badge) return null;
  return `${BADGE_INFO[badge].emoji} ${BADGE_INFO[badge].label}`;
}

export async function saveProfile(args: {
  data: {
    displayName: string;
    age: number;
    gender: Gender;
    seeking: Seeking;
    bio: string;
    photoData: string | null;
    photos: string[];
    /** Task 84: ids of photos the on-device check held for admin review. */
    pendingPhotos?: string[];
    email: string;
    phone: string;
    hobbies: string[];
    smoke: "no" | "sometimes" | "yes" | "prefer_not";
    drink: "no" | "sometimes" | "yes" | "prefer_not";
    area: string;
    lat: number | null;
    lng: number | null;
    searchRadiusKm: number;
    /** Task 108: "Find new friends nearby?" at the end of setup (new accounts only, default ON). */
    findNewFriends?: boolean;
    rulesAccepted?: boolean;
  };
}) {
  const d = args.data;
  if (!d.photos || d.photos.length < 3) {
    throw new Error("Add at least 3 photos.");
  }
  if (d.photos.length > 5) {
    throw new Error("Maximum 5 photos: 1 main photo + 4 extra.");
  }
  if (!d.email?.trim() || !d.phone?.trim()) {
    throw new Error("Email and phone number are required.");
  }
  const admin = isBackendConfigured() || getFirebaseCurrentUser() ? Boolean(getProfile()?.isAdmin) : legacyAdmin(d.email, d.phone);
  // Task 108: a NEW account is Discoverable by default ("Find new friends nearby?" switch at the end
  // of setup) and (task 113) findable by exact number/email. Existing users keep their setting.
  const isNew = !getProfile();
  const local = saveLocalProfile({
    ...(isNew ? { discoverable: d.findNewFriends !== false, findable: true } : {}),
    ...(d.rulesAccepted ? { rulesAccepted: true } : {}),
    displayName: d.displayName,
    age: d.age,
    gender: d.gender,
    seeking: d.seeking,
    bio: cleanAbout(d.bio),
    photoData: d.photos[0] ?? null,
    photos: d.photos,
    pendingPhotos: d.pendingPhotos,
    email: d.email.trim(),
    phone: d.phone.trim(),
    hobbies: d.hobbies,
    smoke: d.smoke,
    drink: d.drink,
    area: d.area.trim(),
    lat: d.lat,
    lng: d.lng,
    searchRadiusKm: d.searchRadiusKm,
    isAdmin: admin,
  });

  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    try {
      await uploadProfileToFirebase(local, admin);
      // Task 58: keep my lookup ids in step with a changed email / phone.
      if (local.findable) await publishFindable(true).catch(() => undefined);
    } catch (err) {
      console.warn("Firebase profile sync failed (local profile still saved):", err);
    }
  }

  return { ok: true as const };
}

/** Upload my local profile to Firestore (setup, and again after the email is verified). */
async function uploadProfileToFirebase(local: NonNullable<ReturnType<typeof getProfile>>, admin: boolean) {
  const fbUser = getFirebaseCurrentUser();
  const userId = fbUser?.uid ?? local.userId;
  // Task 84: held photos stay out of the public profile until the admin approves them.
  const pend = new Set(local.pendingPhotos ?? []);
  const main = local.photos[0] ?? local.photoData ?? null;
  let mainOut: string | null = main;
  let mainId: string | null = main ? photoId(main) : null;
  if (main && mainId && pend.has(mainId)) {
    const cloud = await getFirebaseProfile(userId).catch(() => null);
    if (cloud?.photoId === mainId && cloud.photoData) markLocalPhotoApproved(local.userId, mainId);
    else {
      void queuePhotoReview(main, true, "review").catch(() => {});
      mainOut = null;
      mainId = null;
    }
  }
  const extras = local.photos.slice(1, 5);
  if (extras.length || local.photos.length) {
    const cloudIds = extras.some((x) => pend.has(photoId(x))) ? await myCloudExtraIds().catch(() => [] as string[]) : [];
    const okExtras: string[] = [];
    for (const x of extras) {
      const id = photoId(x);
      if (!pend.has(id)) okExtras.push(x);
      else if (cloudIds.includes(id)) {
        markLocalPhotoApproved(local.userId, id);
        okExtras.push(x);
      } else void queuePhotoReview(x, false, "review").catch(() => {});
    }
    await saveMyExtras(okExtras, okExtras.filter((x) => isPhotoShown(local, x)).map(photoId)).catch((e) => console.warn("extra photos sync failed", e));
  }
  // BUG-043/044: email/phone go to the owner-only private doc; isAdmin is never written.
  await saveFirebaseProfile({
    userId,
    displayName: local.displayName,
    age: local.age,
    gender: local.gender,
    seeking: local.seeking,
    bio: local.bio,
    photoData: mainOut,
    photoId: mainId,
    area: local.area,
    lat: local.lat,
    lng: local.lng,
    searchRadiusKm: local.searchRadiusKm,
    geohash: local.geohash ?? null,
    country: local.country ?? null,
    hideDistance: Boolean(local.hideDistance),
    hideNearby: Boolean(local.hideNearby),
    extrasPublic: Boolean(local.extrasPublic),
    discoverable: isDiscoverableProfile(local),
    findable: local.findable === true,
    aboutPublic: local.aboutPublic !== false,
    goals: cleanGoals(local.goals),
    hobbies: local.hobbies,
    smoke: local.smoke,
    drink: local.drink,
    photosCount: local.photos.length,
    creditsSpent: 0,
    creditsEarned: 0,
    lastActiveAt: Date.now(),
    ...(local.status ? { status: local.status } : {}),
    ...(admin ? {} : { badge: getBadge(local.userId).badge }),
  } as any, { email: local.email ?? "", phone: local.phone ?? "" });
  privateInfoSynced = true;
}

/**
 * After "I verified my email": Firestore refused the profile and selfie while the email was
 * unverified, so upload them again now (the ID token was refreshed by recheckEmailVerified).
 */
export async function resyncAfterEmailVerified() {
  if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return;
  const local = getProfile();
  if (!local || !local.displayName) return;
  await uploadProfileToFirebase(local, Boolean(local.isAdmin)).catch((e) =>
    console.warn("profile re-sync after email verification failed", e),
  );
  if (local.selfie) {
    await batch3Remote()
      .saveSelfie(local.selfie.data, local.selfie.pose)
      .catch((e) => console.warn("selfie re-sync after email verification failed", e));
  }
}

// ---------- online status (task 7d) + user status (task 13) ----------

let privateInfoSynced = false;

/** Called every few minutes while the app is open: marks me active (local + Firestore). */
export async function heartbeatPresence() {
  const p = touchLocalPresence();
  if (!p || !isFirebaseConfigured()) return;
  // BUG-044: once per session, copy my contact details to the owner-only private doc (the
  // profile updates below remove them from the public doc).
  if (!privateInfoSynced && getFirebaseCurrentUser() && (p.email || p.phone)) {
    await saveFirebasePrivateInfo({ email: p.email ?? "", phone: p.phone ?? "" })
      .then(() => { privateInfoSynced = true; })
      .catch((e) => console.warn("private info sync failed", e));
  }
  await updateMyFirebaseProfile({ lastActiveAt: p.lastActiveAt! }).catch((e) => console.warn("presence sync failed", e));
}

export async function setMyStatus(args: { data: { status: UserStatus } }) {
  if (!isUserStatus(args.data.status)) return { ok: false as const, message: "Unknown status" };
  const p = setLocalStatus(args.data.status);
  if (!p) return { ok: false as const, message: "Not signed in" };
  if (isFirebaseConfigured()) {
    await updateMyFirebaseProfile({ status: args.data.status, lastActiveAt: Date.now() }).catch((e) =>
      console.warn("status sync failed", e),
    );
  }
  return { ok: true as const, status: args.data.status };
}

/** Online + status of a real member: same-device profile, else their Firestore profile. */
async function memberPresence(peerId: string): Promise<{ online: boolean; status: UserStatus | null }> {
  let last = getProfile(peerId)?.lastActiveAt;
  let status: unknown = getProfile(peerId)?.status;
  if (last == null && isFirebaseConfigured() && getFirebaseCurrentUser()) {
    const r = await getFirebaseProfile(peerId).catch(() => null);
    last = r?.lastActiveAt;
    status = r?.status;
  }
  return { online: isOnlineAt(last), status: isUserStatus(status) ? status : null };
}

// ---------- Task 37: radius search ----------

const RADIUS_KEY = "radiusmeet.discoverRadius.v1";
function readRadiusChoice(): RadiusChoice | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(RADIUS_KEY);
  if (raw == null) return null;
  const v = /^\d+$/.test(raw) ? Number(raw) : raw;
  if (isRadiusChoice(v)) return v;
  // Task 49: an old saved number (e.g. 25 km) snaps to the nearest choice.
  return typeof v === "number" ? snapRadius(v) : null;
}

/** Can I use Worldwide + travel mode? (Silver badge or higher, Star, admin.) */
export function canUseWorldwide(): boolean {
  const me = getProfile();
  if (!me) return false;
  const b = getBadge(me.userId);
  return hasSilverOrAbove(b.badge, b.star || Boolean(me.star), Boolean(me.isAdmin));
}

/** Save the Discover radius (device). Worldwide needs Silver+. */
export function setDiscoverRadius(args: { data: { radius: RadiusChoice } }) {
  const r = args.data.radius;
  if (!isRadiusChoice(r)) return { ok: false as const, message: "Unknown radius" };
  if (r === "world" && !canUseWorldwide()) return { ok: false as const, message: "Worldwide unlocks at the Silver badge." };
  localStorage.setItem(RADIUS_KEY, String(r));
  return { ok: true as const, radius: r };
}

/** The area my search starts from: travel city (Silver+), my rounded area, else my typed city. */
function mySearchCentre(me: NonNullable<ReturnType<typeof getProfile>>): { geohash: string | null; country: string | null; city: string } {
  if (me.travelCity && canUseWorldwide()) {
    const c = findCity(me.travelCity);
    if (c) return { geohash: cityGeohash(c), country: c.country, city: c.name };
  }
  // Task 49: "Search around" my home area (a city/area I typed), for travellers/renters.
  if (me.searchFrom === "home" && me.homeGeohash && isValidGeohash(me.homeGeohash)) {
    return { geohash: me.homeGeohash, country: me.homeCountry ?? nearestCity(me.homeGeohash)?.country ?? null, city: me.homeArea || me.area || "" };
  }
  if (me.geohash && isValidGeohash(me.geohash)) {
    return { geohash: me.geohash, country: me.country ?? nearestCity(me.geohash)?.country ?? null, city: me.area || "" };
  }
  const c = findCity(me.area || "");
  return { geohash: c ? cityGeohash(c) : null, country: me.country ?? c?.country ?? null, city: me.area || "" };
}

/** My location / privacy settings, for the profile page. */
export function getLocationSettings() {
  const me = getProfile();
  return {
    hasArea: Boolean(me?.geohash),
    area: me?.area ?? "",
    country: me?.country ?? null,
    isWoman: me?.gender === "woman",
    hideDistance: Boolean(me?.hideDistance),
    hideNearby: Boolean(me?.hideNearby),
    travelCity: me?.travelCity ?? null,
    canTravel: canUseWorldwide(),
    consent: getLocationConsent(),
    cities: CITIES.map((c) => c.name),
    searchFrom: (me?.searchFrom === "home" ? "home" : "current") as "current" | "home",
    homeArea: me?.homeArea ?? null,
  };
}

/**
 * Task 49: "Search around" my current location (auto, rounded, refreshed while the app is
 * open) OR my home area (a city/area I type: the 50-city list, else the free OpenStreetMap
 * lookup). With the home area on, others also see me there and the device location is not used.
 */
export async function setSearchAround(args: { data: { from: "current" | "home"; homeArea?: string } }) {
  const d = args.data;
  if (d.from === "current") {
    const before = getProfile();
    const p = setLocalLocationPrefs({ searchFrom: "current" });
    if (!p) return { ok: false as const, message: "Not signed in" };
    // Put back my last device area (or none), then refresh it if location is allowed.
    if (before?.searchFrom === "home") {
      if (before.currentGeohash) {
        await updateMyArea({ data: { geohash: before.currentGeohash, area: before.currentArea ?? undefined, country: before.currentCountry ?? null } });
      } else {
        setLocalLocationPrefs({ geohash: null, country: before.currentCountry ?? null, area: before.currentArea ?? undefined });
        if (isFirebaseConfigured()) {
          await updateMyFirebaseProfile({ geohash: null, country: before.currentCountry ?? null }).catch((e) => console.warn("area sync failed", e));
        }
      }
    }
    if (getLocationConsent() === "granted") await refreshMyArea();
    return { ok: true as const, from: "current" as const };
  }
  const query = (d.homeArea ?? getProfile()?.homeArea ?? "").trim();
  if (!query) return { ok: false as const, message: "Type your home city or area." };
  const place = await lookupPlace(query);
  if (!place) return { ok: false as const, message: "Could not find that place. Try a nearby city." };
  const cur = getProfile();
  const keep =
    cur && cur.searchFrom !== "home"
      ? { currentGeohash: cur.geohash ?? null, currentCountry: cur.country ?? null, currentArea: cur.area ?? null }
      : {};
  const p = setLocalLocationPrefs({ ...keep, searchFrom: "home", homeArea: place.name, homeGeohash: place.geohash, homeCountry: place.country });
  if (!p) return { ok: false as const, message: "Not signed in" };
  await updateMyArea({ data: { geohash: place.geohash, area: place.name, country: place.country } });
  return { ok: true as const, from: "home" as const, homeArea: place.name };
}

/** Save privacy (women) / travel city (Silver+). Syncs the shared fields to Firestore. */
export async function setLocationSettings(args: {
  data: { hideDistance?: boolean; hideNearby?: boolean; travelCity?: string | null };
}) {
  const d = args.data;
  if (d.travelCity) {
    if (!canUseWorldwide()) return { ok: false as const, message: "Travel mode unlocks at the Silver badge." };
    if (!findCity(d.travelCity)) return { ok: false as const, message: "Pick a city from the list." };
  }
  const p = setLocalLocationPrefs({
    hideDistance: d.hideDistance,
    hideNearby: d.hideNearby,
    travelCity: d.travelCity === undefined ? undefined : d.travelCity ? findCity(d.travelCity)!.name : null,
  });
  if (!p) return { ok: false as const, message: "Not signed in" };
  if (isFirebaseConfigured() && (d.hideDistance !== undefined || d.hideNearby !== undefined)) {
    await updateMyFirebaseProfile({ hideDistance: Boolean(p.hideDistance), hideNearby: Boolean(p.hideNearby) }).catch((e) =>
      console.warn("location privacy sync failed", e),
    );
  }
  return { ok: true as const };
}

/**
 * Save my rounded area (already a 6-char geohash; exact coordinates never reach here).
 * Called once after the user allows location, then on each app open (only while it's open).
 */
export async function updateMyArea(args: { data: { geohash: string; area?: string; country?: string | null } }) {
  if (!isValidGeohash(args.data.geohash)) return { ok: false as const, message: "Bad area" };
  const city = nearestCity(args.data.geohash);
  const p = setLocalLocationPrefs({
    geohash: args.data.geohash,
    country: args.data.country ?? city?.country ?? getProfile()?.country ?? null,
    area: args.data.area,
  });
  if (!p) return { ok: false as const, message: "Not signed in" };
  if (isFirebaseConfigured()) {
    await updateMyFirebaseProfile({ geohash: p.geohash ?? null, country: p.country ?? null, area: p.area }).catch((e) =>
      console.warn("area sync failed", e),
    );
  }
  return { ok: true as const, geohash: p.geohash, country: p.country ?? null };
}

/** Ask once (with a reason), then refresh the rounded area while the app is open. */
export async function refreshMyArea(): Promise<{ ok: boolean; message?: string }> {
  // Task 49: with "Search around: home area", the device location is not used.
  if (getProfile()?.searchFrom === "home") return { ok: true, message: "home" };
  try {
    const pos = await getRoundedPosition();
    await updateMyArea({ data: { geohash: pos.geohash } });
    return { ok: true };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function listDiscover(args?: { data?: { radius?: RadiusChoice; goals?: string[] } }) {
  const empty = {
    people: [],
    area: "",
    radiusKm: DEFAULT_RADIUS_KM as number,
    radius: DEFAULT_RADIUS_KM as RadiusChoice,
    onlineCount: 0,
    offlineCount: 0,
    demoCount: 0,
    hasLocation: false,
    canWorldwide: false,
    suggestWiden: false,
    country: null as string | null,
    searchFrom: "current" as "current" | "home",
  };
  const meOrNull = getProfile();
  if (!meOrNull) return empty;
  const me = meOrNull;
  // Task 66: Contacts-only accounts have no Discover at all (demo profiles included).
  if (!isDiscoverableProfile(me)) return { ...empty, hidden: true as const };

  const canWorldwide = canUseWorldwide();
  // Task 49: the first search starts wide ("My country") while few users exist; default 20 km.
  let radius: RadiusChoice = args?.data?.radius ?? readRadiusChoice() ?? firstSearchRadius();
  if (!isRadiusChoice(radius)) radius = DEFAULT_RADIUS_KM;
  if (radius === "world" && !canWorldwide) radius = "country";
  const radiusKm = typeof radius === "number" ? radius : radius === "country" ? 5000 : 40000;
  const centre = mySearchCentre(me);
  const myArea = centre.city || me.area || "";
  const myCountry = centre.country;

  function genderMatches(gender: string) {
    // Task 20: men <-> women only (whatever "seeking" says).
    if (!canPairWith(gender)) return false;
    if (me.seeking === "everyone") return true;
    if (me.seeking === "women") return gender === "woman";
    if (me.seeking === "men") return gender === "man";
    return true;
  }

  function areaMatches(area: string) {
    if (!myArea) return true;
    const a = normalizeArea(area || "");
    const b = normalizeArea(myArea);
    return !a || !b || a === b || a.includes(b) || b.includes(a);
  }

  /**
   * Where someone is, as others may see it. null = leave them out of this search.
   * Distance is between rounded cells; women may hide it, or hide from people within 2 km.
   */
  function placeOf(p: { geohash?: string | null; country?: string | null; area?: string; hideDistance?: boolean; hideNearby?: boolean }) {
    const theirHash = p.geohash && isValidGeohash(p.geohash) ? p.geohash : null;
    const km = theirHash && centre.geohash ? geohashDistanceKm(centre.geohash, theirHash) : null;
    if (p.hideNearby && km != null && km < HIDE_NEARBY_KM) return null;
    if (typeof radius === "number") {
      if (km != null) {
        if (km > radius) return null;
      } else if (!areaMatches(p.area || "")) return null; // no rounded area yet: same typed city
    } else if (radius === "country") {
      const theirCountry = p.country ?? (theirHash ? nearestCity(theirHash)?.country : findCity(p.area || "")?.country) ?? null;
      if (myCountry && theirCountry ? myCountry !== theirCountry : !areaMatches(p.area || "")) return null;
    }
    const label = p.hideDistance ? null : distanceLabel(km);
    return { km: p.hideDistance ? null : km, label };
  }

  type Person = {
    id: string;
    kind: "user" | "sample";
    online: boolean;
    lastActiveAt: number;
    status: UserStatus | null;
    name: string;
    age: number;
    gender: string;
    bio: string;
    hue: number;
    tagline: string;
    photo: string | null;
    area: string;
    distanceLabel: string | null;
    distanceKm: number | null;
    badge: SpenderBadge | null;
    star: boolean;
    /** Task 50: a sample profile, labelled "Demo profile" (free only, never earns). */
    demo: boolean;
    /** Task 50: one of the first members. */
    founding: boolean;
    /** Task 66 step 2: public card: age range (never the exact age shown) and up to 3 chat goals. */
    ageRange: string;
    goals: ChatGoal[];
  };

  // --- Live Firebase users (real people) ---
  let live: Person[] = [];
  const hidden = hiddenPeerIdsForMe();

  if (isFirebaseConfigured() && getFirebaseCurrentUser() && (myArea || centre.geohash || radius === "world")) {
    try {
      const fbUser = getFirebaseCurrentUser();
      const rows =
        radius === "world"
          ? await listFirebaseProfilesByScope({ kind: "world" })
          : radius === "country" && myCountry
            ? await listFirebaseProfilesByScope({ kind: "country", country: myCountry })
            : typeof radius === "number" && centre.geohash
              ? await listFirebaseProfilesByScope({ kind: "near", prefixes: geohashQueryPrefixes(centre.geohash, radius) })
              : await listFirebaseProfilesNearby({
                  myUserId: fbUser?.uid ?? me.userId,
                  area: myArea,
                  seeking: me.seeking,
                  limitCount: 80,
                });
      const myIds = new Set([me.userId, fbUser?.uid].filter(Boolean) as string[]);
      for (const p of rows) {
        if (!p.userId || myIds.has(p.userId)) continue;
        if (!genderMatches(p.gender) || hidden.has(p.userId) || (p as { banned?: boolean }).banned) continue;
        if ((p as { discoverable?: boolean }).discoverable === false) continue;
        const place = placeOf(p);
        if (!place) continue;
        live.push({
          id: p.userId,
          kind: "user",
          online: isOnlineAt(p.lastActiveAt),
          lastActiveAt: p.lastActiveAt ?? 0,
          status: isUserStatus(p.status) ? p.status : null,
          name: p.displayName,
          // Task 105: the public doc holds only the age range (old docs: the exact age).
          age: p.age || ageFromRange(p.ageRange),
          gender: p.gender,
          // Task 66 step 2: About only if the owner allows strangers to see it.
          bio: (p as { aboutPublic?: boolean }).aboutPublic === false ? "" : (p.bio ?? ""),
          ageRange: p.ageRange || ageRange(p.age),
          goals: cleanGoals((p as { goals?: unknown }).goals),
          hue: 0,
          tagline: "On RadiusMeet",
          photo: p.photoData,
          area: p.area || "",
          distanceLabel: place.label,
          distanceKm: place.km,
          badge: (["bronze", "silver", "gold", "diamond"] as const).find((b) => b === (p as { badge?: string }).badge) ?? null,
          star: Boolean((p as { star?: boolean }).star),
          demo: false,
          founding: Boolean((p as { foundingMember?: boolean }).foundingMember),
        });
      }
    } catch (err) {
      console.warn("Firebase discover failed:", err);
    }
  }

  // --- Other accounts on this device ---
  const localOthers: Person[] = [];
  for (const p of listOtherLocalProfiles()) {
    if (!genderMatches(p.gender) || hidden.has(p.userId) || p.banned) continue;
    if (!isDiscoverableProfile(p)) continue;
    if (live.some((l) => l.id === p.userId)) continue;
    const place = placeOf(p);
    if (!place) continue;
    localOthers.push({
      id: p.userId,
      kind: "user",
      online: isOnlineAt(p.lastActiveAt),
      lastActiveAt: p.lastActiveAt ?? 0,
      status: p.status ?? null,
      name: p.displayName,
      age: p.age,
      gender: p.gender,
      bio: p.aboutPublic === false ? "" : p.bio,
      ageRange: ageRange(p.age),
      goals: cleanGoals(p.goals),
      hue: 200,
      tagline: p.isAdmin ? "Admin" : "On this device",
      photo: publicMainPhoto(p),
      area: p.area || myArea || "Nearby",
      distanceLabel: place.label ?? (place.km == null && !p.hideDistance ? "Same device" : null),
      distanceKm: place.km,
      badge: p.isAdmin ? null : getBadge(p.userId).badge,
      star: Boolean(p.star),
      demo: false,
      founding: getFounding(p.userId)?.n != null,
    });
  }

  // --- Demo (sample) profiles, each at a stable fake distance (task 50, task 101) ---
  // Clearly labelled "Demo profile", never shown as online. Shown after real members while few
  // real people are in this search, so Discover holds about 10 profiles. Task 101: placed inside
  // the chosen radius around the user's approximate area (they used to be filtered out by fake
  // distances up to 150 km, leaving only 1 at 20 km).
  const members = [...live, ...localOthers];
  const hashOf = (str: string) => str.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100003, 7);
  const seed = hashOf(normalizeArea(myArea) || "x");
  const pool = DUMMY_PROFILES.filter((s) => genderMatches(s.gender));
  const shuffled = [...pool].sort((a, b) => ((hashOf(a.id) + seed) % 997) - ((hashOf(b.id) + seed) % 997) || a.id.localeCompare(b.id));
  // BUG-077: fewer demos at a smaller radius (2 km 3, 5 km 4, 10 km 6, 20 km 8, 50 km+ / wide 10).
  const DEMO_TARGET = typeof radius !== "number" ? 10 : radius <= 2 ? 3 : radius <= 5 ? 4 : radius <= 10 ? 6 : radius <= 20 ? 8 : 10;
  const demoWanted = members.length >= FEW_PEOPLE ? 0 : Math.max(0, DEMO_TARGET - members.length);
  // Spread evenly from near to the edge of the radius, with a little stable jitter.
  const demoKm = (id: string, k: number) => {
    if (typeof radius !== "number") return sampleDistanceKm(id);
    const jitter = (((hashOf(id) + seed) % 21) - 10) / 100; // +-0.1 step
    const frac = Math.min(0.95, Math.max(0.04, (k + 0.5 + jitter) / Math.max(1, demoWanted)));
    return Math.max(0.5, Math.round(radius * frac * 10) / 10);
  };
  const samples: Person[] = shuffled
    .slice(0, demoWanted)
    .map((s, k) => ({ s, km: demoKm(s.id, k) }))
    .sort((a, b) => a.km - b.km)
    .map(({ s, km }) => ({
      id: s.id,
      kind: "sample" as const,
      online: false,
      lastActiveAt: 0,
      status: null,
      name: s.display_name,
      age: s.age,
      gender: s.gender,
      bio: s.bio,
      ageRange: ageRange(s.age),
      goals: demoGoals(s.id),
      hue: s.hue,
      tagline: s.tagline,
      photo: null,
      area: myArea || "Nearby",
      distanceLabel: distanceLabel(km),
      distanceKm: km,
      badge: null,
      star: false,
      demo: true,
      founding: false,
    }));

  // Order: online first, then recently active. Star / Diamond first inside each (task 27).
  const rank = (p: Person) => (p.star ? 2 : p.badge === "diamond" ? 1 : 0);
  const byActivity = (a: Person, b: Person) => rank(b) - rank(a) || b.lastActiveAt - a.lastActiveAt;
  const onlineMembers = members.filter((p) => p.online).sort(byActivity);
  const offlineMembers = members.filter((p) => !p.online).sort(byActivity);
  // Task 66 step 2: Discover can filter by chat goals (any of the chosen ones).
  const wantGoals = cleanGoals(args?.data?.goals);
  const people = [...onlineMembers, ...offlineMembers, ...samples].filter(
    (p) => !wantGoals.length || p.goals.some((g) => wantGoals.includes(g)),
  );

  return {
    people,
    area: myArea,
    radiusKm,
    radius,
    // Demo profiles are never counted as people (no fake counts).
    onlineCount: onlineMembers.length,
    offlineCount: offlineMembers.length,
    demoCount: samples.length,
    hasLocation: Boolean(centre.geohash),
    canWorldwide,
    searchFrom: (me.searchFrom === "home" && me.homeGeohash ? "home" : "current") as "current" | "home",
    // Few people nearby: offer "Widen to 50 km?".
    suggestWiden: typeof radius === "number" && radius < WIDEN_TO_KM && members.length < FEW_PEOPLE,
    country: myCountry,
    hidden: false as const,
  };
}

/** Task 66 step 2: stable chat goals for demo profiles (so the goal filter has something to show). */
function demoGoals(id: string): ChatGoal[] {
  const h = id.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100003, 11);
  const n = 1 + (h % 3);
  return cleanGoals(Array.from({ length: n }, (_, k) => CHAT_GOALS[(h + k * 3) % CHAT_GOALS.length]));
}

/** Task 66 step 2: save my About line (140 chars, bad words refused), who sees it, and my chat goals. */
export async function setPublicCard(args: { data: { bio: string; aboutPublic: boolean; goals: string[] } }) {
  const bio = cleanAbout(args.data.bio);
  if (hasBadWords(bio)) return { ok: false as const, message: "Please remove the rude words from your About line." };
  const goals = cleanGoals(args.data.goals);
  const p = setLocalPublicCard({ bio, aboutPublic: Boolean(args.data.aboutPublic), goals });
  if (!p) return { ok: false as const, message: "Not signed in" };
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    await updateMyFirebaseProfile({ bio, aboutPublic: p.aboutPublic !== false, goals }).catch((e) => console.warn("public card sync failed", e));
  }
  return { ok: true as const, bio, aboutPublic: p.aboutPublic !== false, goals };
}

export async function openChat(args: {
  data: { peerId: string; peerKind: "sample" | "user"; incomingCall?: boolean };
}) {
  if (!(await peerPairAllowed(args.data.peerId, args.data.peerKind))) {
    return { ok: false as const, reason: "same_gender" as const };
  }
  try {
    // Accepting an incoming call: the caller started it, so the free-chat limit doesn't apply (BUG-015).
    const conversationId = openLocalChat(args.data.peerId, args.data.peerKind, {
      bypassLimit: Boolean(args.data.incomingCall),
    });
    return { ok: true as const, conversationId };
  } catch (e) {
    if (e instanceof Error && e.message === "CHAT_LIMIT") {
      return { ok: false as const, reason: "chat_limit" as const };
    }
    throw e;
  }
}

/** Task 20: gender of a peer (sample list, same-device profile, else their Firestore profile). */
async function peerGender(peerId: string, peerKind: "sample" | "user"): Promise<string | null> {
  if (peerKind === "sample") return DUMMY_PROFILES.find((d) => d.id === peerId)?.gender ?? null;
  const local = getProfile(peerId);
  if (local) return local.gender;
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    const r = await getFirebaseProfile(peerId).catch(() => null);
    return r?.gender ?? null;
  }
  return null;
}
async function peerPairAllowed(peerId: string, peerKind: "sample" | "user") {
  // Task 58: contacts chat with anyone (any gender).
  if (peerKind === "user" && isContactWith(peerId)) return true;
  return canPairWith(await peerGender(peerId, peerKind));
}

export async function listInbox() {
  const wallet = getWallet();
  const profile = getProfile();
  const paywallTeaser = isChatPaywallEnabled() && !wallet.hasPlan && !profile?.isAdmin;
  const convs = listConversations();
  const presence = new Map(
    await Promise.all(
      convs.filter((c) => c.peerKind === "user").map(async (c) => [c.peerId, await memberPresence(c.peerId)] as const),
    ),
  );
  const discoverable = isDiscoverableProfile(profile);
  return {
    discoverable,
    // Task 108: stranger activity for the badge on the Discoverable button (none while OFF).
    stranger_unread: discoverable
      ? convs.reduce((n, c) => n + (!(c.peerKind === "user" && isFreeConversation(c.id)) ? (c.unread ?? 0) : 0), 0)
      : 0,
    // Task 108b: unread contact activity (messages, gifts, calls, game moves) for the Contacts tab badge.
    contact_unread: convs.reduce((n, c) => n + (c.peerKind === "user" && isFreeConversation(c.id) ? (c.unread ?? 0) : 0), 0),
    conversations: convs.map((c) => {
      let peerName = "Chat";
      let peerAge: number | null = null;
      let peerOnline: boolean | null = false;
      if (c.peerKind === "sample") {
        const s = DUMMY_PROFILES.find((d) => d.id === c.peerId);
        if (s) {
          peerName = s.display_name;
          peerAge = s.age;
          peerOnline = false;
        } else {
          peerName = "Nearby";
        }
      } else {
        const p = getProfile(c.peerId);
        peerName = p?.displayName ?? "Member";
        peerAge = p?.age ?? null;
        peerOnline = presence.get(c.peerId)?.online ?? false;
      }
      const contact = c.peerKind === "user" && isFreeConversation(c.id);
      // Task 108: a stranger with Discoverable off looks offline.
      if (!contact && c.peerKind === "user" && getProfile(c.peerId) && !isDiscoverableProfile(getProfile(c.peerId))) peerOnline = false;
      return {
        id: c.id,
        contact,
        peer_id: c.peerId,
        peer_kind: c.peerKind,
        peer_name: peerName,
        peer_age: peerAge,
        peer_online: peerOnline,
        peer_demo: c.peerKind === "sample",
        // Paywall on: teaser only if user has no plan — classic coin-app pattern
        last_body: paywallTeaser && !contact && c.lastBody ? "New message — unlock to read" : c.lastBody,
        last_at: c.lastAt,
        locked_preview: paywallTeaser && !contact && Boolean(c.lastBody),
        unread: c.unread ?? 0,
      };
    }),
    wallet: {
      credits: wallet.credits,
      free_texts: wallet.freeTexts,
      has_plan: wallet.hasPlan,
      earnings: wallet.earnings,
      credits_spent: wallet.creditsSpent ?? 0,
      credits_purchased: wallet.creditsPurchased ?? 0,
      eligible_earnings: profile ? getEligibleEarnings(profile.userId) : 0,
    },
  };
}

export async function getChat(args: { data: { conversationId: string } }) {
  const rawId = args.data.conversationId;
  const conv =
    getConversation(rawId) ||
    getConversation(decodeURIComponent(rawId)) ||
    null;
  if (!conv) return null;

  let peer: {
    name: string;
    age: number;
    gender: string;
    bio: string;
    hue: number;
    photo: string | null;
    sample: boolean;
    online?: boolean;
    replySoon?: boolean;
    status?: UserStatus | null;
    badge?: SpenderBadge | null;
    star?: boolean;
  };

  if (conv.peerKind === "sample") {
    const s = DUMMY_PROFILES.find((d) => d.id === conv.peerId);
    if (!s) {
      // Unknown dummy id — still open a usable chat shell
      peer = {
        name: "Nearby",
        age: 0,
        gender: "",
        bio: "",
        hue: 200,
        photo: null,
        sample: true,
        online: false,
      };
    } else {
      const timing = getSampleReplyTiming(conv.peerId);
      peer = {
        name: s.display_name,
        age: s.age,
        gender: s.gender,
        bio: s.bio,
        hue: s.hue,
        photo: null,
        sample: true,
        // Task 50: demo profiles are never shown as online. Their scripted replies still use the timing.
        online: false,
        replySoon: timing.online,
        status: null,
      };
    }
  } else {
    // Live Firebase member or same-device account
    const p = getProfile(conv.peerId);
    const pres = await memberPresence(conv.peerId);
    peer = {
      name: p?.displayName ?? "Member",
      age: p?.age ?? 0,
      gender: p?.gender ?? "",
      bio: p?.bio ?? "",
      hue: 200,
      photo: publicMainPhoto(p),
      sample: false,
      online: pres.online,
      status: pres.status,
      ...(p ? { badge: p.isAdmin ? null : getBadge(p.userId).badge, star: Boolean(p.star) } : {}),
    };
  }

  // Task 108: a stranger with Discoverable off is "away" (shown offline); deferred tokens are
  // charged once they're back and can read the chat.
  const away = await isPeerAway(conv.id);
  if (away) peer.online = false;
  else settlePendingCharges(conv.id);
  const wallet = getWallet();
  // Task 58: contact chat: free always (no credits, no paywall, no earnings).
  const contact = conv.peerKind === "user" && isContactConversation(conv.id);
  const free = contact || !!conv.freeChat;
  const messages = getMessages(conv.id).map((m) => {
    const locked = m.sender === "peer" && m.locked;
    return {
      id: m.id,
      sender: m.sender,
      kind: m.kind ?? "text",
      payload: m.payload,
      locked,
      // Hide body when locked
      body: locked
        ? m.kind === "gift"
          ? "🎁 Gift locked"
          : m.kind === "photo"
            ? "📷 Photo locked"
            : "Message locked — pay to read"
        : m.body,
      created_at: m.createdAt,
    };
  });

  return {
    conversationId: conv.id,
    peerId: conv.peerId,
    peerKind: conv.peerKind,
    peer,
    away,
    messages,
    wallet: {
      credits: wallet.credits,
      free_texts: freeSendsLeft(conv.id),
      has_plan: wallet.hasPlan,
      earnings: wallet.earnings,
      free_sends_left: freeSendsLeft(conv.id),
      free_reads_per_chat: ECONOMY.freeReadsPerChat,
      free_sends_per_day: freeMessagesPerDay(),
      // Task 107: gifts are free only in contact/demo chats (low early prices elsewhere).
      free_gifts: free || conv.peerKind === "sample",
      free_3d_gifts: free || conv.peerKind === "sample",
      free_chats_max: ECONOMY.freeChatsOnSignup,
      chat_paywall: isChatPaywallEnabled() && !free,
      free_chat: !!conv.freeChat,
      can_make_free: !free && conv.peerKind === "user" && !!getProfile()?.isAdmin && conv.ownerId === getSessionUserId(),
      contact,
      woman_reply_free: isWomanReplyFree(conv.id),
      // Task 50: demo profile chats are free; gifts and calls are off.
      demo: conv.peerKind === "sample",
      // Task 23: men can send some of their tokens to the woman they chat with (real members only).
      // BUG-018: hidden until the server (task 30) can credit a receiver on another phone.
      can_gift_tokens:
        !free &&
        conv.peerKind === "user" &&
        getProfile()?.gender !== "woman" &&
        !isBackendConfigured() &&
        canCreditGiftTokensLocally(conv.id),
    },
    costs: {
      unlockMessage: ECONOMY.unlockMessageCredits,
      unlockGift: ECONOMY.unlockGiftCredits,
      unlockPhoto: ECONOMY.unlockPhotoCredits,
      sendGift: ECONOMY.sendGiftCredits,
      sendMessage: ECONOMY.sendMessageCredits,
      videoPerMinute: ECONOMY.videoCreditsPerMinute,
      audioPerMinute: ECONOMY.audioCreditsPerMinute,
      videoFreeSeconds: ECONOMY.videoFreeSeconds,
      giftTokenAmounts: [...BATCH3.giftTokenAmounts],
    },
  };
}

// ---------- report / block (task 6) ----------

/** Blocked either way (local accounts + Firestore for real members). Blocked people can't message, call or gift. */
async function isConversationBlocked(conversationId: string): Promise<boolean> {
  const conv = getConversation(conversationId);
  if (!conv) return false;
  if (isBlockedEitherWay(conv.peerId)) return true;
  // Task 20: same-side chats are refused like blocks.
  if (!(await peerPairAllowed(conv.peerId, conv.peerKind))) return true;
  if (conv.peerKind !== "user") return false;
  return remoteIsBlockedEitherWay(conv.peerId).catch(() => false);
}

export const PAUSED_MESSAGE = "This chat is paused: Explore Mode is off. Contacts can always chat.";

/**
 * Task 66 + 108: a chat with someone who is not my contact is frozen while *I* am not Discoverable
 * (no messages, gifts, calls or games from me). Contacts are never paused. If only the OTHER person
 * turned Discoverable off they are "away": I can still message them (they see it later).
 */
async function isConversationPaused(conversationId: string): Promise<boolean> {
  const conv = getConversation(conversationId);
  if (!conv) return false;
  if (conv.peerKind === "user" && isFreeConversation(conv.id)) return false;
  return !isDiscoverableProfile(getProfile());
}

export const AWAY_MESSAGE = "Away, will see your message later";

/** Task 108: a stranger who turned Discoverable off: shown offline, no ringing, messages wait. */
async function isPeerAway(conversationId: string): Promise<boolean> {
  const conv = getConversation(conversationId);
  if (!conv || conv.peerKind !== "user" || isFreeConversation(conv.id)) return false;
  const local = getProfile(conv.peerId);
  if (local) return !isDiscoverableProfile(local);
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    // The rules hide the profile of someone who isn't Discoverable: unreadable = away.
    try {
      const fp = await getFirebaseProfile(conv.peerId);
      return Boolean(fp && (fp as { discoverable?: boolean }).discoverable === false);
    } catch {
      return true;
    }
  }
  return false;
}

export async function getSafetyState(args: { data: { conversationId: string } }) {
  const conv = getConversation(args.data.conversationId);
  if (!conv) return { blockedByMe: false, blocked: false, paused: false };
  const blockedByMe = listBlockedPeers().includes(conv.peerId);
  return {
    blockedByMe,
    blocked: blockedByMe || (await isConversationBlocked(conv.id)),
    paused: await isConversationPaused(conv.id),
  };
}

export async function blockPeer(args: { data: { conversationId: string; blocked: boolean } }) {
  const conv = getConversation(args.data.conversationId);
  if (!conv) return { ok: false as const, message: "Chat not found" };
  setPeerBlocked(conv.peerId, args.data.blocked);
  if (conv.peerKind === "user") {
    await remoteSetBlocked(conv.peerId, args.data.blocked).catch((e) => console.warn("block sync failed", e));
  }
  return { ok: true as const, blocked: args.data.blocked };
}

export const REPORT_REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: "harassment", label: "Harassment or threats" },
  { id: "spam", label: "Spam or scam" },
  { id: "fake", label: "Fake profile" },
  { id: "nudity", label: "Nudity or sexual content" },
  { id: "underage", label: "Looks under 18" },
  { id: "other", label: "Something else" },
];

export async function reportPeer(args: {
  data: { conversationId: string; reason: ReportReason; details?: string; context: "chat" | "call"; alsoBlock?: boolean };
}) {
  const d = args.data;
  const conv = getConversation(d.conversationId);
  if (!conv) return { ok: false as const, message: "Chat not found" };
  if (!REPORT_REASONS.some((x) => x.id === d.reason)) return { ok: false as const, message: "Pick a reason" };
  const chat = await getChat({ data: { conversationId: conv.id } });
  const report = addLocalReport({
    peerId: conv.peerId,
    peerKind: conv.peerKind,
    peerName: chat?.peer.name ?? "Member",
    reason: d.reason,
    details: (d.details ?? "").trim().slice(0, 1000),
    context: d.context === "call" ? "call" : "chat",
    conversationId: conv.id,
  });
  await remoteAddReport(report).catch((e) => console.warn("report sync failed", e));
  if (d.alsoBlock) await blockPeer({ data: { conversationId: conv.id, blocked: true } });
  return { ok: true as const, reportId: report.id };
}

export async function adminSetReportStatus(args: { data: { reportId: string; status: "open" | "resolved" } }) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  const local = setLocalReportStatus(args.data.reportId, args.data.status);
  if (!local) await adminSetRemoteReportStatus(args.data.reportId, args.data.status);
  return { ok: true as const };
}

// ---------- call rating (task 7) ----------

/** Ratings at or below this show in the admin "Low call ratings" list. */
export const LOW_RATING_MAX = 2;

export async function rateCall(args: {
  data: { conversationId: string; stars: number; comment?: string; kind: CallKind; durationSeconds: number };
}) {
  const d = args.data;
  const stars = Math.round(d.stars);
  if (!(stars >= 1 && stars <= 5)) return { ok: false as const, message: "Stars must be 1-5" };
  const conv = getConversation(d.conversationId);
  if (!conv) return { ok: false as const, message: "Chat not found" };
  const chat = await getChat({ data: { conversationId: conv.id } });
  const rating = addLocalCallRating({
    peerId: conv.peerId,
    peerName: chat?.peer.name ?? "Member",
    kind: d.kind === "audio" ? "audio" : "video",
    stars,
    comment: (d.comment ?? "").trim().slice(0, 500),
    durationSeconds: Math.max(0, Math.floor(d.durationSeconds)),
    conversationId: conv.id,
  });
  await remoteAddCallRating(rating).catch((e) => console.warn("rating sync failed", e));
  return { ok: true as const, ratingId: rating.id };
}

async function readSafetyForAdmin(remote: boolean) {
  let reports = listLocalReports();
  let ratings = listLocalCallRatings();
  if (remote) {
    const r = await adminReadSafety().catch(() => ({ reports: [], ratings: [] }));
    reports = [...r.reports, ...reports];
    ratings = [...r.ratings, ...ratings];
  }
  const avg = ratings.length ? ratings.reduce((a, x) => a + x.stars, 0) / ratings.length : null;
  return {
    reports,
    lowRatings: ratings.filter((x) => x.stars <= LOW_RATING_MAX),
    ratingSummary: { count: ratings.length, average: avg },
  };
}

/**
 * Real member chat (BUG-017): write the message to Firestore as well, so it reaches the peer.
 * Returns the Firestore id (used to de-duplicate the listener echo), null for local-only chats.
 * Throws if Firestore refuses (e.g. blocked by rules).
 */
async function deliverRemote(
  conversationId: string,
  msg: { body: string; kind: MessageKind; payload?: string },
): Promise<string | null> {
  const conv = getConversation(conversationId);
  if (!conv) return null;
  const me = await remoteChatUid(conv.peerKind, conv.peerId);
  if (!me) return null;
  const rc = remoteChat();
  const id = rc.newMessageId(me, conv.peerId);
  await rc.send(me, conv.peerId, { id, ...msg });
  return id;
}

function noteUndelivered(conversationId: string, e: unknown) {
  console.warn("message not delivered", e);
  appendMessage(conversationId, { sender: "me", body: "Not delivered. Check your connection and try again.", kind: "system", locked: false });
}

export async function sendMessage(args: { data: { conversationId: string; body: string } }) {
  if (await isConversationBlocked(args.data.conversationId)) {
    return { ok: false as const, reason: "blocked" as const };
  }
  if (await isConversationPaused(args.data.conversationId)) {
    return { ok: false as const, reason: "paused" as const, message: PAUSED_MESSAGE };
  }
  const away = await isPeerAway(args.data.conversationId);
  if (!away) settlePendingCharges(args.data.conversationId);
  const spend = spendForSendText(args.data.conversationId, { defer: away });
  if (!spend.ok) return { ok: false as const, reason: "paywall" as const };

  const body = args.data.body.trim().slice(0, 2000);
  let remoteId: string | null = null;
  let remoteError: unknown = null;
  try {
    remoteId = await deliverRemote(args.data.conversationId, { body, kind: "text" });
  } catch (e) {
    remoteError = e;
  }
  // Always show the user's own message immediately (feels good)
  appendMessage(args.data.conversationId, {
    sender: "me",
    body,
    kind: "text",
    locked: false,
    ...(remoteId ? { remoteId } : {}),
    ...(spend.deferred ? { chargePending: spend.deferred } : {}),
  });
  if (remoteError) noteUndelivered(args.data.conversationId, remoteError);

  const conv = getConversation(args.data.conversationId);
  const willReply = conv?.peerKind === "sample";

  // Earnings now come only from the 10% share of what men spend on her (task 24, local-store recordSpend).
  // Peer sample reply is delivered later by the client (typing delay)
  return {
    ok: true as const,
    willReply: Boolean(willReply),
    freeSendsLeft: spend.freeLeft,
    away,
    ...(away ? { awayMessage: AWAY_MESSAGE } : {}),
  };
}

/** Task 91: free chat line when a tic-tac-toe invite is sent (no credits, no free-message count, never locked). */
export async function sendGameInviteLine(args: { data: { conversationId: string } }) {
  if (await isConversationBlocked(args.data.conversationId)) return { ok: false as const };
  if (await isConversationPaused(args.data.conversationId)) return { ok: false as const };
  const body = "🎮 invited you to play";
  let remoteId: string | null = null;
  try {
    remoteId = await deliverRemote(args.data.conversationId, { body, kind: "text", payload: GAME_INVITE_PAYLOAD });
  } catch (e) {
    console.warn("game invite line not delivered", e);
  }
  appendMessage(args.data.conversationId, {
    sender: "me",
    body,
    kind: "text",
    payload: GAME_INVITE_PAYLOAD,
    locked: false,
    ...(remoteId ? { remoteId } : {}),
  });
  return { ok: true as const };
}

// ---------- live sync for real members (BUG-017) ----------

/** Inbox listener: Firestore conversations -> local inbox rows. Returns unsubscribe. */
export function watchRemoteInbox(onChange: () => void): () => void {
  const owner = getSessionUserId();
  let unsub: (() => void) | null = null;
  let stopped = false;
  void remoteChat()
    .myUid()
    .then((me) => {
      if (!me || stopped) return;
      unsub = remoteChat().watchInbox(me, (rows) => {
        if (stopped || getSessionUserId() !== owner) return;
        for (const r of rows) {
          if (isBlockedEitherWay(r.peerUid)) continue;
          applyRemoteConversation(r.peerUid, r);
        }
        onChange();
      });
    })
    .catch(() => {});
  return () => {
    stopped = true;
    unsub?.();
  };
}

/** Open-chat listener: Firestore messages -> local chat, and marks them read. Returns unsubscribe. */
export function watchRemoteChat(conversationId: string, onChange: () => void): () => void {
  let unsub: (() => void) | null = null;
  let stopped = false;
  const conv = getConversation(conversationId);
  if (!conv) return () => {};
  void remoteChatUid(conv.peerKind, conv.peerId)
    .then((me) => {
      if (!me || stopped) return;
      unsub = remoteChat().watchMessages(me, conv.peerId, (rows) => {
        const added = mergeRemoteMessages(
          conversationId,
          rows.map((r) => ({ ...r, mine: r.senderUid === me })),
        );
        setLocalUnread(conversationId, 0);
        if (rows.some((r) => r.senderUid !== me)) {
          void remoteChat().markRead(me, conv.peerId).catch(() => {});
        }
        if (added) onChange();
      });
    })
    .catch(() => {});
  return () => {
    stopped = true;
    unsub?.();
  };
}

/** Deliver a delayed sample-peer reply (call after typing indicator). */
export async function deliverSampleReply(args: { data: { conversationId: string } }) {
  const conv = getConversation(args.data.conversationId);
  if (!conv || conv.peerKind !== "sample") {
    return { ok: false as const };
  }
  // First freeReadsPerChat peer messages are free to read
  const peerLocked = !nextPeerReplyShouldBeFree(args.data.conversationId);
  // Avoid repeating a reply already used in this conversation
  const used = new Set(
    getMessages(args.data.conversationId)
      .filter((m) => m.sender === "peer")
      .map((m) => m.body),
  );
  const unused = REPLIES.filter((r) => !used.has(r));
  const pool = unused.length > 0 ? unused : REPLIES;
  const reply = pool[Math.floor(Math.random() * pool.length)]!;
  appendMessage(args.data.conversationId, {
    sender: "peer",
    body: reply,
    kind: "text",
    locked: peerLocked,
  });
  return { ok: true as const };
}

/** Timing hints for sample peers: online = quick, offline = minutes. */
export function getSampleReplyTiming(peerId: string): {
  online: boolean;
  waitBeforeTypingMs: number;
  typingMs: number;
} {
  const online = isSampleOnline(peerId);
  if (online) {
    return {
      online: true,
      waitBeforeTypingMs: 400 + Math.floor(Math.random() * 1600), // 0.4–2s
      typingMs: 1200 + Math.floor(Math.random() * 2800), // 1.2–4s
    };
  }
  // Offline: reply after a few minutes, typing duration still varies
  return {
    online: false,
    waitBeforeTypingMs: (2 * 60 + Math.floor(Math.random() * 3 * 60)) * 1000, // 2–5 min
    typingMs: 2000 + Math.floor(Math.random() * 5000), // 2–7s typing once they "start"
  };
}

/** Task 50: shown when someone tries a paid feature with a demo profile. */
export const DEMO_NO_PAID = "This is a demo profile: chat is free, but calls and gifts are only for real members.";

export async function sendGift(args: { data: { conversationId: string; giftId: string } }) {
  const gift = [...GIFT_PRESETS, ...GIFT_3D_PRESETS].find((g) => g.id === args.data.giftId);
  if (!gift) return { ok: false as const, reason: "error" as const, message: "Unknown gift" };
  const is3D = GIFT_3D_PRESETS.some((g) => g.id === gift.id);
  if (await isConversationBlocked(args.data.conversationId)) {
    return { ok: false as const, reason: "blocked" as const };
  }
  if (await isConversationPaused(args.data.conversationId)) {
    return { ok: false as const, reason: "paused" as const, message: PAUSED_MESSAGE };
  }
  // Task 58: contact chats: every gift is free (no credits, no daily limit, no earnings).
  const contact = isFreeConversation(args.data.conversationId);
  // BUG-056: demo chats can get free 3D gifts (paywall off); nothing paid.
  if (isDemoConversation(args.data.conversationId) && (!is3D || isChatPaywallEnabled())) {
    return { ok: false as const, reason: "demo" as const, message: DEMO_NO_PAID };
  }
  // Task 106: 3D gifts always cost their own price (GIFT_3D_PRICES); regular gifts cost
  // sendGiftCredits only while the paywall is on. Contact and demo chats are free.
  const cost =
    contact || isDemoConversation(args.data.conversationId)
      ? 0
      : is3D
        ? gift3DPrice(gift.id)
        : ECONOMY.sendGiftCredits;
  const freeGift = cost === 0 || !!getProfile()?.isAdmin;
  if (!freeGift) {
    if (getWallet().credits < cost) {
      return {
        ok: false as const,
        reason: "tokens" as const,
        message: `Not enough tokens: this gift costs ${cost} token${cost === 1 ? "" : "s"}.`,
      };
    }
    const spent = spendCredits(cost, {
      reason: "gift",
      ref: args.data.conversationId,
      conversationId: args.data.conversationId,
      kind: "gift",
    });
    if (!spent.ok) return { ok: false as const, reason: "tokens" as const, message: "Not enough tokens." };
  }

  const giftBody = `${gift.emoji} ${gift.label}`;
  let remoteId: string | null = null;
  let remoteError: unknown = null;
  try {
    remoteId = await deliverRemote(args.data.conversationId, { body: giftBody, kind: "gift", payload: gift.id });
  } catch (e) {
    remoteError = e;
  }
  appendMessage(args.data.conversationId, {
    sender: "me",
    body: giftBody,
    kind: "gift",
    payload: gift.id,
    locked: false,
    ...(remoteId ? { remoteId } : {}),
  });
  if (remoteError) noteUndelivered(args.data.conversationId, remoteError);

  // Sample peer auto-thanks (locked like any peer text once the free reads are used)
  const conv = getConversation(args.data.conversationId);
  if (conv?.peerKind === "sample") {
    appendMessage(args.data.conversationId, {
      sender: "peer",
      body: "Thank you 💕",
      kind: "text",
      locked: !nextPeerReplyShouldBeFree(args.data.conversationId),
    });
  }
  return { ok: true as const, free: freeGift };
}

/** Task 23: "Gift tokens": a man sends some of his tokens to the woman he is chatting with. */
export async function sendGiftTokens(args: { data: { conversationId: string; tokens: number } }) {
  const tokens = Math.floor(args.data.tokens);
  if (!(BATCH3.giftTokenAmounts as readonly number[]).includes(tokens)) {
    return { ok: false as const, reason: "error" as const, message: "Pick an amount" };
  }
  if (await isConversationBlocked(args.data.conversationId)) return { ok: false as const, reason: "blocked" as const };
  if (isFreeConversation(args.data.conversationId) || (await isConversationPaused(args.data.conversationId))) {
    return { ok: false as const, reason: "error" as const, message: "Gift tokens are not available in this chat." };
  }
  if (isBackendConfigured()) {
    return { ok: false as const, reason: "error" as const, message: "Gift tokens are not available yet." };
  }
  const r = transferGiftTokens(args.data.conversationId, tokens);
  if (!r.ok) {
    return {
      ok: false as const,
      reason: r.reason,
      message:
        r.reason === "paywall"
          ? `Need ${tokens} tokens.`
          : r.reason === "not_deliverable"
            ? "Gift tokens are not available for this chat yet."
            : "Only men can send gift tokens.",
    };
  }
  const body = `🪙 ${tokens} tokens`;
  let remoteId: string | null = null;
  let remoteError: unknown = null;
  try {
    remoteId = await deliverRemote(args.data.conversationId, { body, kind: "gift", payload: `tokens:${tokens}` });
  } catch (e) {
    remoteError = e;
  }
  appendMessage(args.data.conversationId, {
    sender: "me",
    body,
    kind: "gift",
    payload: `tokens:${tokens}`,
    locked: false,
    ...(remoteId ? { remoteId } : {}),
  });
  if (remoteError) noteUndelivered(args.data.conversationId, remoteError);
  return { ok: true as const, tokens, credited: r.credited };
}

export async function unlockChatMessage(args: { data: { messageId: number } }) {
  const res = unlockMessage(args.data.messageId);
  if (!res.ok) return { ok: false as const, reason: res.reason };
  return { ok: true as const };
}

export type CallKind = "video" | "audio";
/** no_media: camera/mic could not start, the connect fee is refunded (BUG-027). */
export type CallOutcome = "no_answer" | "cancelled" | "ended" | "no_media";

function callRates(kind: CallKind) {
  // Task 107: calls are paid per minute (low early prices, no connect fee by default).
  const r = kind === "audio"
    ? {
        connect: ECONOMY.audioCallStartCredits,
        perMinute: ECONOMY.audioCreditsPerMinute,
        freeSeconds: ECONOMY.audioFreeSeconds,
        label: "voice call",
      }
    : {
        connect: ECONOMY.videoCallStartCredits,
        perMinute: ECONOMY.videoCreditsPerMinute,
        freeSeconds: ECONOMY.videoFreeSeconds,
        label: "video call",
      };
  return r;
}

/**
 * Connect fee actually charged for the call in progress, per conversation.
 * Used to refund it (once) when nobody answers, and never more than was charged.
 */
const PENDING_CALL_KEY = "radiusmeet.pendingCallFee";
type PendingFee = { fee: number; ref: string };
function readPendingFees(): Record<string, PendingFee> {
  if (typeof localStorage === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PENDING_CALL_KEY) || "{}") as Record<string, PendingFee>;
  } catch {
    return {};
  }
}
function setPendingFee(conversationId: string, fee: PendingFee | null) {
  if (typeof localStorage === "undefined") return;
  const all = readPendingFees();
  if (fee == null) delete all[conversationId];
  else all[conversationId] = fee;
  localStorage.setItem(PENDING_CALL_KEY, JSON.stringify(all));
}

/**
 * Place a call (video or voice). Both are paid so nobody can spam-call people for free.
 * Charges the connect fee up front; refunded by endCall if nobody answers.
 */
async function startCall(kind: CallKind, conversationId: string) {
  const wallet = getWallet();
  const me = getProfile();
  void getConversation(conversationId);
  const rates = callRates(kind);
  // Until real WebRTC connects both sides, call is "practice" (no per-minute fee).

  if (await isConversationBlocked(conversationId)) {
    return { ok: false as const, reason: "blocked" as const, message: "You can't call this person." };
  }
  if (isDemoConversation(conversationId)) {
    return { ok: false as const, reason: "demo" as const, message: DEMO_NO_PAID };
  }
  if (await isConversationPaused(conversationId)) {
    return { ok: false as const, reason: "paused" as const, message: PAUSED_MESSAGE };
  }
  if (await isPeerAway(conversationId)) {
    return { ok: false as const, reason: "away" as const, message: "Away right now. Send a message instead, they'll see it later." };
  }
  const callRef = `${conversationId}:${Date.now()}`;
  // Task 58: calls with a contact are free.
  const contactCall = isFreeConversation(conversationId);
  const freeCall = rates.connect <= 0 && rates.perMinute <= 0;
  if (me?.isAdmin || contactCall || freeCall) {
    setPendingFee(conversationId, { fee: 0, ref: callRef });
    return {
      ok: true as const,
      kind,
      freeSeconds: rates.freeSeconds,
      creditsPerMinute: rates.perMinute,
      creatorShareCredits: 0,
      creditsCharged: 0,
      practice: true as const,
      ringSeconds: 8,
      message: contactCall ? "Free call." : freeCall && !me?.isAdmin ? "Free call. Ringing…" : "Admin — free call.",
    };
  }

  const connectFee = rates.connect;
  if (connectFee <= 0) {
    // Task 107: no connect fee, only the per-minute price after the free seconds; you need
    // at least one minute's tokens to place the call.
    if (wallet.credits < rates.perMinute) {
      return {
        ok: false as const,
        reason: "paywall" as const,
        credits: wallet.credits,
        message: `Need ${rates.perMinute} token${rates.perMinute === 1 ? "" : "s"} to place a ${rates.label}.`,
      };
    }
    setPendingFee(conversationId, { fee: 0, ref: callRef });
    return {
      ok: true as const,
      kind,
      freeSeconds: rates.freeSeconds,
      creditsPerMinute: rates.perMinute,
      creatorShareCredits: 0,
      creditsCharged: 0,
      practice: true as const,
      ringSeconds: 8,
      message: `First ${rates.freeSeconds}s free, then ${rates.perMinute} token${rates.perMinute === 1 ? "" : "s"}/min. Ringing…`,
    };
  }
  if (wallet.credits < connectFee) {
    return {
      ok: false as const,
      reason: "paywall" as const,
      credits: wallet.credits,
      message: `Need ${connectFee} tokens to place a ${rates.label}.`,
    };
  }
  const spent = spendCredits(connectFee, { reason: `call_connect_${kind}`, ref: callRef, conversationId, kind: "call_connect" });
  if (!spent.ok) {
    return { ok: false as const, reason: "paywall" as const, credits: spent.wallet.credits };
  }
  setPendingFee(conversationId, { fee: connectFee, ref: callRef });

  return {
    ok: true as const,
    kind,
    freeSeconds: rates.freeSeconds,
    creditsPerMinute: rates.perMinute,
    creatorShareCredits: 0,
    creditsCharged: connectFee,
    practice: true as const,
    ringSeconds: 8,
    message: `Call placed · ${connectFee} tokens. Ringing…`,
  };
}

/** Place a video call (connect fee in ECONOMY.videoCallStartCredits). */
export async function startVideo(args: { data: { conversationId: string } }) {
  return startCall("video", args.data.conversationId);
}

/** Place a voice-only (audio) call (connect fee in ECONOMY.audioCallStartCredits). */
export async function startAudio(args: { data: { conversationId: string } }) {
  return startCall("audio", args.data.conversationId);
}

function tickCallMinute(kind: CallKind, conversationId?: string) {
  if (conversationId && isDemoConversation(conversationId)) {
    return { ok: false as const, reason: "demo" as const, credits: getWallet().credits };
  }
  const me = getProfile();
  const cost = callRates(kind).perMinute;
  if (me?.isAdmin || cost <= 0 || (conversationId && isFreeConversation(conversationId))) {
    return { ok: true as const, creatorShareCredits: 0, creditsCharged: 0 };
  }
  const spent = spendCredits(cost, { reason: `call_minute_${kind}`, conversationId, kind: "call_minute" });
  if (!spent.ok) return { ok: false as const, reason: "paywall" as const, credits: spent.wallet.credits };
  const share = Math.floor(cost * ECONOMY.videoCreatorShare);
  return { ok: true as const, creatorShareCredits: share, creditsCharged: cost };
}

export async function tickVideoMinute(conversationId?: string) {
  return tickCallMinute("video", conversationId);
}

export async function tickAudioMinute(conversationId?: string) {
  return tickCallMinute("audio", conversationId);
}

/**
 * End a call and post a summary into the chat.
 * - outcome "no_answer": the connect fee is refunded (Q7).
 * - outcome "cancelled": the caller hung up while ringing; fee is kept.
 * - outcome "ended": a connected call; `creditsUsed` is what was spent.
 * Legacy callers: `practice: true` without an outcome means "no_answer".
 */
export async function endVideoCall(args: {
  data: {
    conversationId: string;
    durationSeconds: number;
    creditsUsed: number;
    peerName?: string;
    practice?: boolean;
    outcome?: CallOutcome;
    kind?: CallKind;
  };
}) {
  const d = args.data;
  const kind: CallKind = d.kind ?? "video";
  const icon = kind === "audio" ? "📞" : "📹";
  const callName = kind === "audio" ? "Voice call" : "Video call";
  const outcome: CallOutcome = d.outcome ?? (d.practice ? "no_answer" : "ended");
  const secs = Math.max(0, Math.floor(d.durationSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const dur =
    mins > 0 ? `${mins} min ${rem.toString().padStart(2, "0")} sec` : `${rem} sec`;
  const peer = d.peerName ? ` with ${d.peerName}` : "";
  const plural = (n: number) => `${n} token${n === 1 ? "" : "s"}`;

  // Connect fee that was really charged for this call (0 for admin / unknown).
  const pending = readPendingFees()[d.conversationId];
  const fee = Math.max(0, Math.floor(pending?.fee ?? (outcome === "ended" ? 0 : d.creditsUsed)));
  setPendingFee(d.conversationId, null);

  let body: string;
  let refunded = 0;
  if (outcome === "no_answer" || outcome === "no_media") {
    if (pending != null && fee > 0) {
      refundCredits(fee);
      refunded = fee;
      if (isBackendConfigured()) {
        const ref = pending.ref;
        void enqueueServer(async () => {
          if (!(await isBackendActive())) return;
          const r = await serverRefundCallFee(ref);
          if (r.wallet) setWalletFromServer(r.wallet);
        });
      }
    }
    if (outcome === "no_media") {
      const what = kind === "audio" ? "microphone" : "camera/microphone";
      body = refunded > 0
        ? `${icon} ${callName} didn't start (no ${what} access) · ${plural(refunded)} refunded`
        : `${icon} ${callName} didn't start (no ${what} access)`;
    } else body = refunded > 0
      ? `${icon} No answer${peer} · rang ${dur} · ${plural(refunded)} refunded`
      : `${icon} No answer${peer} · rang ${dur}`;
  } else if (outcome === "cancelled") {
    body = fee > 0
      ? `${icon} Cancelled${peer} · rang ${dur} · ${plural(fee)}`
      : `${icon} Cancelled${peer} · rang ${dur}`;
  } else {
    const credits = Math.max(0, Math.floor(d.creditsUsed));
    body = credits > 0
      ? `${icon} ${callName} ended${peer} · ${dur} · ${plural(credits)} used`
      : `${icon} ${callName} ended${peer} · ${dur}`;
  }
  appendMessage(d.conversationId, {
    sender: "me",
    body,
    kind: "system",
    locked: false,
  });
  return { ok: true as const, body, refunded };
}

/**
 * Purchase credits via Google Play Billing (native) or sandbox (web).
 * Backend on: record + verify on the server, grant there, THEN consume on the device.
 * Backend off: grant locally, then consume (never consume before credits are granted).
 */
export async function purchaseCredits(args: { data: { packId: PackId } }) {
  const backend = isBackendConfigured();
  const pack = CREDIT_PACKS.find((p) => p.id === args.data.packId);
  if (backend && pack && !getNativeBilling() && !import.meta.env.DEV) {
    return {
      ok: false as const,
      reason: "unavailable" as const,
      message: "Buy tokens in the RadiusMeet Android app (Google Play).",
      wallet: null,
    };
  }
  const result = await purchasePack(args.data.packId);
  if (!result.ok) {
    return {
      ok: false as const,
      reason: result.reason,
      message: result.message,
      wallet: null,
    };
  }

  const walletOut = () => {
    const w = getWallet();
    return { credits: w.credits, free_texts: w.freeTexts, has_plan: w.hasPlan, earnings: w.earnings };
  };

  if (result.source === "play" && result.purchaseToken && backend && (await isBackendActive())) {
    const token = result.purchaseToken;
    const productId = result.productId ?? pack?.playProductId ?? "";
    // Save first: if anything below fails, the payment is retried, not lost.
    addPendingPurchase({ productId, purchaseToken: token });
    const v = await enqueueServer(() => verifyPlayPurchase(productId, token));
    if (!v) {
      return {
        ok: false as const,
        reason: "pending" as const,
        message: "Payment received. Your tokens will be added automatically as soon as Google confirms it.",
        wallet: null,
      };
    }
    if (v.status !== "granted") {
      if (v.status === "cancelled") removePendingPurchase(token);
      return {
        ok: false as const,
        reason: v.status === "cancelled" ? ("cancelled" as const) : ("pending" as const),
        message: v.message,
        wallet: null,
      };
    }
    if (v.wallet) setWalletFromServer(v.wallet);
    await consumeNativePurchase(token);
    removePendingPurchase(token);
    return {
      ok: true as const,
      source: result.source,
      purchaseToken: token,
      wallet: walletOut(),
    };
  }

  if (result.source === "play" && result.purchaseToken && backend) {
    // BUG-022: backend on but not signed in to Firebase. Never grant locally; keep the purchase
    // queued and unconsumed so it is verified on the server after sign-in.
    addPendingPurchase({
      productId: result.productId ?? pack?.playProductId ?? "",
      purchaseToken: result.purchaseToken,
    });
    purchaseRetryDone = false;
    return {
      ok: false as const,
      reason: "pending" as const,
      message: "Payment received; sign in to add your tokens.",
      wallet: null,
    };
  }

  // BUG-037: ledger row for this purchase (id from the token) goes with the next wallet sync.
  const tracked = await noteWalletPurchase({ token: result.purchaseToken, productId: result.productId ?? pack?.playProductId ?? args.data.packId, credits: result.creditsGranted });
  addCredits(result.creditsGranted);
  if (result.source === "play" && result.purchaseToken) {
    if (tracked) {
      // BUG-038: consumed by the wallet-sync listener only once its p_ row is committed
      // (now or on a later retry, also after an app restart).
      await Promise.race([syncWalletNow(), new Promise((res) => setTimeout(res, 8_000))]);
    } else {
      // BUG-007: not synced to Firestore: consume once the credits are in the wallet.
      await consumeNativePurchase(result.purchaseToken);
    }
  }
  return {
    ok: true as const,
    source: result.source,
    purchaseToken: result.purchaseToken,
    wallet: walletOut(),
  };
}

/** @deprecated use purchaseCredits */
export async function mockPaypalPurchase(args: { data: { packId: PackId } }) {
  return purchaseCredits(args);
}

export { localSignIn, localSignUp, localSignOut, getSessionUserId };
export { isFirebaseConfigured } from "@/lib/firebase";


export async function requestWithdraw(payout?: PayoutMethod) {
  if (await isBackendActive()) {
    const me = getProfile();
    if (!me || me.gender !== "woman") return { ok: false as const, message: "Reward requests are for woman accounts." };
    const eligible = getEligibleEarnings(me.userId);
    if (eligible < ECONOMY.withdrawCreditsRequired) {
      return {
        ok: false as const,
        message: `Need ${ECONOMY.withdrawCreditsRequired} points (you have ${eligible}). Keep chatting to earn more.`,
      };
    }
    try {
      const r = await serverRequestWithdraw(eligible);
      return {
        ok: true as const,
        message: `Reward request sent to admin (${r.request.amountCredits} points). Payment or token reward is released only after admin approval — not automatic.`,
        amountUsd: r.request.amountUsd,
        requestId: r.request.id,
      };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Could not send request" };
    }
  }
  const res = createWithdrawRequest(payout, (await realCallUid().catch(() => null)) ?? undefined);
  if (!res.ok) return { ok: false as const, message: res.message };
  return {
    ok: true as const,
    message: `Withdraw request for $${res.request.amountUsd.toFixed(2)} sent. The admin checks it against your records; if the admin doesn't answer within 7 days it is checked automatically.`,
    amountUsd: res.request.amountUsd,
    requestId: res.request.id,
  };
}

/** Task 26: earnings -> tokens at the price buyers pay. */
export async function convertEarnings() {
  const r = convertEarningsToTokens();
  if (!r.ok) return r;
  return { ok: true as const, tokens: r.tokens, message: `Added ${r.tokens} tokens to your wallet.` };
}

/** Task 24: earnings that men on other phones spent on me (Firestore ledger, read-only for me). */
export async function syncRemoteEarnings() {
  const rows = await batch3Remote().myReceived().catch(() => []);
  let n = 0;
  for (const r of rows) if (applyRemoteEarningSafe(r)) n++;
  return n;
}

/** email -> userId for support threads (backend mode; close/reopen are keyed by email in the UI). */
const supportUserByEmail = new Map<string, string>();

export type LedgerCheck = { lines: WithdrawLine[]; share: number; claimed: number; mismatch: boolean };

/** Admin: breakdown of each withdraw request from the Firestore spendLedger, flagged when it doesn't match the claim. */
async function withLedgerCheck<R extends { id: string; userId: string; status: string; createdAt: number; amountCredits: number; earnedTokens?: number; requesterUid?: string }>(
  reqs: R[],
  backend: boolean,
): Promise<Array<R & { ledgerCheck?: LedgerCheck }>> {
  const cache = new Map<string, Promise<RemoteEarning[]>>();
  return Promise.all(
    reqs.map(async (r) => {
      const uid = r.requesterUid ?? (backend ? r.userId : undefined);
      if (!uid || r.status === "rejected") return r;
      if (!cache.has(uid)) cache.set(uid, batch3Remote().adminReceivedBy(uid).catch(() => []));
      const rows = await cache.get(uid)!;
      // Rows after this user's previous (not rejected) request, up to this one, inside the withdraw window.
      const prev = reqs
        .filter((x) => x !== r && x.status !== "rejected" && (x.requesterUid ?? (backend ? x.userId : undefined)) === uid && x.createdAt < r.createdAt)
        .reduce((a, x) => Math.max(a, x.createdAt), r.createdAt - ECONOMY.withdrawWindowMs);
      const by = new Map<string, WithdrawLine>();
      let share = 0;
      for (const e of rows) {
        if (e.createdAt <= prev || e.createdAt > r.createdAt) continue;
        let l = by.get(e.spenderUid);
        if (!l) by.set(e.spenderUid, (l = { spenderId: e.spenderUid, spenderName: e.spenderUid.slice(0, 8), kinds: {}, tokens: 0, share: 0 }));
        l.kinds[e.kind] = (l.kinds[e.kind] ?? 0) + 1;
        l.tokens += e.tokens;
        l.share += e.share;
        share += e.share;
      }
      const claimed = r.earnedTokens ?? r.amountCredits;
      return { ...r, ledgerCheck: { lines: [...by.values()], share, claimed, mismatch: Math.abs(share - claimed) > 0.5 } };
    }),
  );
}

export async function getAdminDashboard() {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (await isBackendActive()) {
    const [{ users }, shared] = await Promise.all([serverAdminListUsers(), adminReadShared()]);
    for (const t of shared.supportThreads) supportUserByEmail.set(t.email.toLowerCase(), t.userId);
    const bySpend = [...users].sort((a, b) => b.creditsSpent - a.creditsSpent);
    const byEarn = [...users].sort((a, b) => b.earnings - a.earnings);
    return {
      ok: true as const,
      users: bySpend,
      topSpenders: bySpend.slice(0, 10),
      topEarners: byEarn.slice(0, 10),
      withdrawRequests: await withLedgerCheck(shared.withdrawRequests, true),
      supportMessages: shared.supportThreads.flatMap((t) => t.messages).sort((a, b) => b.createdAt - a.createdAt),
      supportThreads: shared.supportThreads,
      payoutPaypal: getPayoutPaypal(),
      paymentsNeedingReview: [
        ...readPurchasesNeedingReview().map((p) => ({ id: p.purchaseToken, productId: p.productId, error: p.reviewError ?? "", at: p.reviewAt ?? p.at, source: "device" as const })),
        ...(await adminReadPurchasesNeedingReview().catch(() => [])).map((p) => ({ id: p.id, productId: p.productId, error: `${p.status}${p.error ? ": " + p.error : ""}`, at: p.at, source: "server" as const })),
      ],
      ...(await readSafetyForAdmin(true)),
    };
  }
  markSupportReadByAdmin();
  autoCheckWithdraws();
  enforceSelfieDeadlines();
  const users = listUserStats().map((u) => ({ ...u, ...badgeFields(u.userId), banned: Boolean(getProfile(u.userId)?.banned) }));
  const bySpend = [...users].sort((a, b) => b.creditsSpent - a.creditsSpent);
  const byEarn = [...users].sort((a, b) => b.earnings - a.earnings);
  return {
    ok: true as const,
    users: bySpend,
    topSpenders: bySpend.slice(0, 10),
    topEarners: byEarn.slice(0, 10),
    withdrawRequests: await withLedgerCheck(listWithdrawRequests(), false),
    supportMessages: listSupportMessages(),
    supportThreads: listSupportThreads(),
    payoutPaypal: getPayoutPaypal(),
    paymentsNeedingReview: readPurchasesNeedingReview().map((p) => ({ id: p.purchaseToken, productId: p.productId, error: p.reviewError ?? "", at: p.reviewAt ?? p.at, source: "device" as const })),
    ...(await readSafetyForAdmin(false)),
    flagged: listFlaggedPeople(),
    selfieReviews: listSelfieReviews(),
  };
}

export async function adminSetWithdraw(args: {
  data: {
    requestId: string;
    status: "approved" | "paid" | "rejected" | "pending" | "credits_rewarded";
  };
}) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (await isBackendActive()) {
    try {
      await serverAdminSetWithdraw(args.data.requestId, args.data.status);
      return { ok: true as const };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Failed" };
    }
  }
  if (args.data.status === "pending") {
    setWithdrawStatus(args.data.requestId, "pending");
    return { ok: true as const };
  }
  if (
    args.data.status === "approved" ||
    args.data.status === "paid" ||
    args.data.status === "rejected" ||
    args.data.status === "credits_rewarded"
  ) {
    const res = adminFulfillWithdraw(args.data.requestId, args.data.status);
    if (!res.ok) return { ok: false as const, message: res.message };
    return { ok: true as const };
  }
  return { ok: false as const, message: "Unknown status" };
}

export async function contactSupport(args: { data: { body: string } }) {
  if (!args.data.body.trim()) return { ok: false as const, message: "Write a message" };
  if (await isBackendActive()) {
    try {
      await serverSendSupport(args.data.body.trim());
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Could not send" };
    }
    return { ok: true as const, message: "Message sent to support / admin." };
  }
  sendSupportMessage(args.data.body.trim());
  // Task 32: free FAQ auto-reply + automatic ticket while the admin is away.
  const auto = faqAutoReply(args.data.body);
  const ticket = openAutoTicket();
  addAutoSupportReply(auto.reply);
  return { ok: true as const, message: `Ticket ${ticket} opened. ${auto.short}`, ticket, topic: auto.topic };
}

export async function adminReplySupport(args: {
  data: {
    body: string;
    toUserId?: string;
    toEmail?: string;
    toName?: string;
    toPhone?: string;
  };
}) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (!args.data.body.trim()) return { ok: false as const, message: "Write a reply" };
  if (await isBackendActive()) {
    const to = args.data.toUserId || supportUserByEmail.get((args.data.toEmail ?? "").toLowerCase());
    if (!to) return { ok: false as const, message: "Unknown user" };
    try {
      await serverAdminReplySupport(to, args.data.body.trim());
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Failed" };
    }
    return { ok: true as const, message: "Reply sent" };
  }
  adminReplyToUser({
    body: args.data.body.trim(),
    toUserId: args.data.toUserId,
    toEmail: args.data.toEmail,
    toName: args.data.toName,
    toPhone: args.data.toPhone,
  });
  return { ok: true as const, message: "Reply saved" };
}

export async function adminGrantCredits(args: { data: { email: string; amount: number } }) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (await isBackendActive()) {
    try {
      const r = await serverAdminGrantCredits(args.data.email, args.data.amount);
      const n = args.data.amount;
      return {
        ok: true as const,
        message: `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} tokens. New balance: ${r.credits}`,
        credits: r.credits,
      };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : "Failed" };
    }
  }
  const res = adminGrantCreditsToEmail(args.data.email, args.data.amount);
  if (!res.ok) return { ok: false as const, message: res.message };
  const n = args.data.amount;
  const verb = n > 0 ? "Added" : "Removed";
  return {
    ok: true as const,
    message: `${verb} ${Math.abs(n)} tokens. New balance: ${res.credits}`,
    credits: res.credits,
  };
}

export async function adminSetPayoutPaypal(args: { data: { email: string } }) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  setPayoutPaypal(args.data.email);
  return { ok: true as const, email: args.data.email.trim(), message: "Payout email saved" };
}

export async function adminCloseSupportTicket(args: { data: { email: string } }) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (await isBackendActive()) {
    const uid = supportUserByEmail.get(args.data.email.toLowerCase());
    if (!uid) return { ok: false as const, message: "Unknown ticket" };
    await serverAdminSetSupportStatus(uid, "closed");
    return { ok: true as const, message: "Ticket closed" };
  }
  setSupportTicketStatus(args.data.email, "closed");
  return { ok: true as const, message: "Ticket closed" };
}

export async function adminReopenSupportTicket(args: { data: { email: string } }) {
  const me = getProfile();
  if (!me?.isAdmin) return { ok: false as const, message: "Admin only" };
  if (await isBackendActive()) {
    const uid = supportUserByEmail.get(args.data.email.toLowerCase());
    if (!uid) return { ok: false as const, message: "Unknown ticket" };
    await serverAdminSetSupportStatus(uid, "open");
    return { ok: true as const, message: "Ticket reopened" };
  }
  setSupportTicketStatus(args.data.email, "open");
  return { ok: true as const, message: "Ticket reopened" };
}

// ---------- batch 3: admin actions, selfie, support helpers ----------

/** Firestore earnings rows are written by the spender, so the share is recomputed here (never trusted). */
function applyRemoteEarningSafe(r: { id: string; spenderUid: string; kind: string; tokens: number; createdAt: number }) {
  const tokens = Math.max(0, Math.min(10_000, Math.floor(r.tokens)));
  const share = Math.round(tokens * BATCH3.earningsShare * 100) / 100;
  return applyRemoteEarning({ ...r, tokens, share });
}

function openAutoTicket() {
  return openLocalAutoTicket();
}
function addAutoSupportReply(body: string) {
  addLocalAutoSupportReply(body);
}

export async function listMySupport() {
  return listMySupportMessages().map((m) => ({ id: m.id, body: m.body, fromAdmin: m.fromAdmin, auto: Boolean(m.auto), createdAt: m.createdAt }));
}

function requireAdmin() {
  if (!getProfile()?.isAdmin) throw new Error("Admin only");
}

/** Task 28: ban / unban (the UI shows the badge before confirming). */
export async function adminBanUser(args: { data: { userId: string; banned: boolean } }) {
  requireAdmin();
  const ok = adminSetBanned(args.data.userId, args.data.banned);
  return ok ? { ok: true as const, badge: getBadge(args.data.userId).badge } : { ok: false as const, message: "User not found" };
}

/** Task 28: block someone only from chosen users (by email), instead of a ban. */
export async function adminBlockFromUsers(args: { data: { userId: string; emails: string[]; blocked?: boolean } }) {
  requireAdmin();
  const ids: string[] = [];
  const unknown: string[] = [];
  for (const e of args.data.emails.map((x) => x.trim()).filter(Boolean)) {
    const id = findUserIdByEmail(e);
    if (id) ids.push(id);
    else unknown.push(e);
  }
  if (!ids.length) return { ok: false as const, message: unknown.length ? `Unknown: ${unknown.join(", ")}` : "Enter at least one email" };
  const list = adminBlockFrom(args.data.userId, ids, args.data.blocked ?? true);
  return { ok: true as const, blockedFrom: list, unknown };
}

/** Task 27: ⭐ Star is given by the admin only. */
export async function adminSetStarProfile(args: { data: { userId: string; star: boolean } }) {
  requireAdmin();
  return adminSetStar(args.data.userId, args.data.star) ? { ok: true as const } : { ok: false as const, message: "User not found" };
}

/** Task 29: selfie review: ok / warn (auto-ban in 2 days unless re-uploaded) / ban. */
export async function adminReviewSelfieAction(args: { data: { userId: string; action: "ok" | "warn" | "ban" } }) {
  requireAdmin();
  return adminReviewSelfie(args.data.userId, args.data.action) ? { ok: true as const } : { ok: false as const, message: "User not found" };
}

/** Task 29: live selfie (front camera, pose prompt). Approved straight away. */
export async function saveSelfie(args: { data: { data: string; pose: string } }) {
  if (args.data.data.length > 300_000) return { ok: false as const, message: "Selfie too large" };
  saveLocalSelfie(args.data.data, args.data.pose);
  await batch3Remote()
    .saveSelfie(args.data.data, args.data.pose)
    .catch((e) => console.warn("selfie sync failed", e));
  return { ok: true as const };
}

/**
 * Task 83: profile sheet opened from the chat header. Area (rounded) + approximate distance only,
 * never an exact address or live location; hidden fields (hideDistance / hideNearby) stay hidden.
 */
export async function getChatPeerProfile(args: { data: { conversationId: string } }) {
  const chat = await getChat(args);
  if (!chat) return null;
  const conv = getConversation(args.data.conversationId) || getConversation(decodeURIComponent(args.data.conversationId));
  const peerId = conv?.peerId ?? "";
  const me = getProfile();
  let area: string | null = null;
  let distance: string | null = null;
  let founding = false;
  // Task 66 step 2: contacts see the full card; strangers see the public card (age range, About
  // only if allowed, chat goals, ~distance; no area name).
  const isContact = Boolean(conv && conv.peerKind === "user" && isContactConversation(conv.id));
  let aboutPublic = true;
  let goals: ChatGoal[] = [];
  let cloudRange: string | null = null;
  let cloudAge: number | null = null;
  let cloudBio: string | null = null;
  if (chat.peer.sample) {
    area = me?.area || null;
    goals = demoGoals(peerId);
  } else {
    const local = getProfile(peerId);
    // BUG-053: peer only in Firestore -> use their public cloud profile (rounded geohash, never exact).
    const cloud =
      !local && peerId && isFirebaseConfigured() && getFirebaseCurrentUser()
        ? await getFirebaseProfile(peerId).catch(() => null)
        : null;
    const p = local
      ? local
      : cloud
        ? { userId: cloud.userId, area: cloud.area, geohash: cloud.geohash ?? null, hideDistance: cloud.hideDistance, hideNearby: cloud.hideNearby }
        : null;
    aboutPublic = local ? local.aboutPublic !== false : cloud?.aboutPublic !== false;
    goals = cleanGoals(local ? local.goals : cloud?.goals);
    if (cloud) {
      cloudRange = cloud.ageRange || ageRange(cloud.age);
      if (!aboutPublic) cloudBio = "";
      else cloudBio = cloud.bio ?? "";
      // Task 105: contacts read the contact card (exact age, area name, full About).
      if (isContact) {
        const card = await getFirebaseContactCard(peerId).catch(() => null);
        if (card) {
          cloudAge = card.age || null;
          cloudBio = card.bio;
          if (p) p.area = card.area;
        }
      }
    }
    if (p) {
      area = p.area || null;
      founding = local ? getFounding(p.userId)?.n != null : Boolean(cloud?.foundingMember);
      const theirHash = p.geohash && isValidGeohash(p.geohash) ? p.geohash : null;
      const centre = me ? mySearchCentre(me) : null;
      const km = theirHash && centre?.geohash ? geohashDistanceKm(centre.geohash, theirHash) : null;
      const nearHidden = Boolean(p.hideNearby) && km != null && km < HIDE_NEARBY_KM;
      if (!p.hideDistance && !nearHidden && km != null) distance = `~${km < 2 ? "<2" : Math.round(km)} km`;
    }
  }
  // Task 84: extra photos only if the owner unlocked them for me; my own allow toggle for them.
  const meId = getSessionUserId();
  const realPeer = !chat.peer.sample && Boolean(peerId);
  let extras: string[] = [];
  if (realPeer) {
    extras = getProfile(peerId)
      ? localExtrasFor(peerId, meId)
      : isFirebaseConfigured() && getFirebaseCurrentUser()
        ? await fetchPeerExtras(peerId)
        : [];
  }
  const myExtras = Math.max(0, (me?.photos?.length ?? 0) - 1);
  return {
    extras,
    canShareExtras: realPeer && myExtras > 0,
    sharingExtras: realPeer && Boolean(me?.extraAccess?.includes(peerId)),
    name: chat.peer.name,
    age: isContact ? (cloudAge ?? (chat.peer.age || null)) : null,
    age_range: cloudRange || ageRange(chat.peer.age),
    contact: isContact,
    goals,
    bio: cloudBio ?? (isContact || aboutPublic ? chat.peer.bio : ""),
    photo: chat.peer.photo,
    hue: chat.peer.hue,
    sample: chat.peer.sample,
    badge: chat.peer.badge ?? null,
    star: Boolean(chat.peer.star),
    founding,
    interests: [] as string[],
    area: isContact ? area : null,
    distance,
  };
}

// ---------- task 84: extra photos + photo review ----------

/** Task 84: let the person in this chat see my extra photos (or lock them again). */
export async function setExtraPhotosAccess(args: { data: { conversationId: string; allow: boolean } }) {
  const conv = getConversation(args.data.conversationId) || getConversation(decodeURIComponent(args.data.conversationId));
  const peerId = conv?.peerId;
  if (!conv || !peerId || conv.peerKind === "sample" || isDemoConversation(conv.id)) {
    return { ok: false as const, message: "Not available for demo profiles" };
  }
  const list = setLocalExtraAccess(peerId, args.data.allow);
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    try {
      await setRemoteExtraAccess(peerId, args.data.allow);
    } catch (e) {
      console.warn("extra photo access sync failed", e);
    }
  }
  return { ok: true as const, sharing: list.includes(peerId) };
}

/** Task 99b: tap an extra photo on the You page to hide it from / show it to everyone. */
export async function setPhotoShown(args: { data: { id: string; shown: boolean } }) {
  const shown = setLocalPhotoShown(String(args.data.id), Boolean(args.data.shown));
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    const me = getProfile(getSessionUserId() ?? "");
    const extras = approvedExtras(me);
    await saveMyExtras(extras, shown).catch((e) => console.warn("extra photos sync failed", e));
    await updateMyFirebaseProfile({ extrasPublic: false }).catch(() => {});
  }
  return { ok: true as const, shown };
}

/** Task 104: sync my photo list to Firestore (main photo + extras docs), same path as setup. */
async function syncMyPhotos() {
  if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return;
  const local = getProfile(getSessionUserId() ?? "");
  if (!local) return;
  await uploadProfileToFirebase(local, Boolean(local.isAdmin)).catch((e) => console.warn("photo sync failed", e));
}

function myPhotoList(): string[] {
  const me = getProfile(getSessionUserId() ?? "");
  if (!me) throw new Error("Not signed in");
  return me.photos?.length ? [...me.photos] : me.photoData ? [me.photoData] : [];
}

// BUG-079: ids of my photos that already passed the face check (main photo, or a checked set-as-main),
// so moving them back to main doesn't re-run the slow model check.
const FACE_OK_KEY = "rm_face_ok_photos";
function faceOkIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FACE_OK_KEY) ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
function markFaceOk(id: string) {
  try {
    const ids = faceOkIds();
    if (!ids.includes(id)) localStorage.setItem(FACE_OK_KEY, JSON.stringify([...ids, id].slice(-20)));
  } catch {
    /* storage full / unavailable: the check just runs again */
  }
}

/** Task 104: make one of my extra photos the main one (face check); the old main becomes a hidden extra. */
export async function setMainPhoto(args: { data: { id: string } }) {
  const photos = myPhotoList();
  const i = photos.findIndex((x) => photoId(x) === args.data.id);
  if (i <= 0) throw new Error("Photo not found");
  // The current main photo passed the face check when it became main (setup / add / set-as-main).
  markFaceOk(photoId(photos[0]));
  if (!faceOkIds().includes(photoId(photos[i]))) {
    const { checkPhoto, NO_FACE_MESSAGE } = await import("@/lib/photo-check");
    const v = await checkPhoto(photos[i], { needFace: true });
    if (!v.ok) throw new Error(v.reason === "adult" ? (v.message ?? NO_FACE_MESSAGE) : NO_FACE_MESSAGE);
    markFaceOk(photoId(photos[i]));
  }
  const oldMain = photos[0];
  const next = [photos[i], oldMain, ...photos.filter((_, k) => k !== 0 && k !== i)];
  setLocalMyPhotos(next, { hide: photoId(oldMain) });
  await syncMyPhotos();
  return { ok: true as const };
}

/** Task 104: add a photo from the You page (max 5; adult check, held for review when unsure). */
/** BUG-079: start loading the photo models early (You page open) so a needed check is quick. */
export function preloadPhotoCheck() {
  void import("@/lib/photo-check").then((m) => m.preloadPhotoModels?.()).catch(() => {});
}

export async function addMyPhoto(args: { data: { data: string } }) {
  const photos = myPhotoList();
  if (photos.length >= 5) throw new Error("Maximum 5 photos: 1 main photo + 4 extra.");
  const data = String(args.data.data ?? "");
  if (!data.startsWith("data:image/")) throw new Error("Not an image");
  if (photos.some((x) => photoId(x) === photoId(data))) throw new Error("You already added this photo.");
  const { checkPhoto, NO_FACE_MESSAGE } = await import("@/lib/photo-check");
  const needFace = photos.length === 0;
  const v = await checkPhoto(data, { needFace });
  if (!v.ok) throw new Error(v.message ?? NO_FACE_MESSAGE);
  if (needFace) markFaceOk(photoId(data));
  setLocalMyPhotos([...photos, data], v.review ? { pending: photoId(data) } : {});
  await syncMyPhotos();
  return { ok: true as const, review: Boolean(v.review) };
}

/** Task 104: delete one extra photo (the main can't be deleted; at least 3 photos stay). */
export async function deleteMyPhoto(args: { data: { id: string } }) {
  const photos = myPhotoList();
  const i = photos.findIndex((x) => photoId(x) === args.data.id);
  if (i === 0) throw new Error("Your main photo can't be deleted. Set another photo as main first.");
  if (i < 0) throw new Error("Photo not found");
  if (photos.length <= 3) throw new Error("Keep at least 3 photos.");
  // Task 66 step 2: dropping it from my list also drops it from the local review queue
  // (pendingPhotos keeps only ids still in the list); the cloud queue row is deleted below.
  setLocalMyPhotos(photos.filter((_, k) => k !== i));
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    await removeMyPhotoReview(args.data.id).catch((e) => console.warn("photo review removal failed", e));
  }
  await syncMyPhotos();
  return { ok: true as const };
}

/** Task 84b: "Show my other photos" to everyone (off by default). */
export async function setExtrasPublic(args: { data: { on: boolean } }) {
  const on = setLocalExtrasPublic(Boolean(args.data.on));
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    await updateMyFirebaseProfile({ extrasPublic: on }).catch((e) => console.warn("extrasPublic sync failed", e));
  }
  return { ok: true as const, on };
}

/** Task 84: admin queue of photos held for review (this device + Firestore). */
export async function getPhotoReviewQueue() {
  const local = listPhotoReviews().map((r) => ({ key: `l:${r.userId}:${r.photoId}`, source: "local" as const, ...r }));
  let remote: Array<{ key: string; source: "cloud"; userId: string; name: string; email: string; photoId: string; data: string; main: boolean }> = [];
  if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
    try {
      remote = (await adminListPhotoReviews()).map((r) => ({
        key: `c:${r.id}`,
        source: "cloud" as const,
        userId: r.uid,
        name: r.uid.slice(0, 8),
        email: "",
        photoId: r.photoId,
        data: r.data,
        main: r.main,
      }));
    } catch (e) {
      console.warn("photo review queue (cloud) failed", e);
    }
  }
  return [...local, ...remote.filter((r) => !local.some((l) => l.userId === r.userId && l.photoId === r.photoId))];
}

export async function adminReviewPhotoAction(args: { data: { key: string; action: "approve" | "reject" } }) {
  const { key, action } = args.data;
  if (key.startsWith("l:")) {
    const [, userId, id] = key.split(":");
    return adminReviewPhoto(userId, id, action) ? { ok: true as const } : { ok: false as const, message: "Not found" };
  }
  const id = key.slice(2);
  const r = (await adminListPhotoReviews()).find((x) => x.id === id);
  if (!r) return { ok: false as const, message: "Not found" };
  await adminApplyPhotoReview(r, action);
  return { ok: true as const };
}

// ---------- Task 58 step 1 + 66: contacts and the "Meet new people" switch ----------

async function contactsUid(): Promise<string | null> {
  if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return null;
  return remoteContacts().myUid().catch(() => null);
}

/** Pull my contact rows from Firestore into the local cache (no-op without Firebase). */
export async function syncContactsFromRemote() {
  const me = await contactsUid();
  if (!me) return;
  const rows = await remoteContacts().list(me).catch((e) => {
    console.warn("contacts sync failed", e);
    return null;
  });
  if (!rows) return;
  for (const r of rows) putContactLink({ ...r, ...(getContactLink(r.id)?.toLabel ? { toLabel: getContactLink(r.id)!.toLabel } : {}) });
  pruneRemoteContactLinks(new Set(rows.map((r) => r.id)));
}

function otherOf(l: ContactLink, me: Set<string>) {
  return me.has(l.members[0]) ? l.members[1] : l.members[0];
}
function nameFor(l: ContactLink, me: Set<string>): string {
  const peer = otherOf(l, me);
  const local = getProfile(peer)?.displayName;
  if (local) return local;
  return me.has(l.from) ? (l.toName ?? "Contact") : l.fromName;
}

export async function getContacts() {
  await syncContactsFromRemote();
  const me = getProfile();
  const remoteMe = await contactsUid();
  const meId = new Set([me?.userId, remoteMe].filter(Boolean) as string[]);
  const links = listMyContactLinks();
  const convs = listConversations();
  return {
    discoverable: isDiscoverableProfile(me),
    findable: me?.findable === true,
    searchesLeft: contactSearchesLeft(),
    perDay: CONTACT_REQUESTS_PER_DAY,
    contacts: links
      .filter((l) => l.status === "accepted")
      .map((l) => {
        const peerId = otherOf(l, meId);
        const conv = convs.find((c) => c.peerKind === "user" && c.peerId === peerId);
        return { id: l.id, peerId, name: nameFor(l, meId), conversationId: conv?.id ?? null, lastBody: conv?.lastBody ?? "", unread: conv?.unread ?? 0 };
      }),
    incoming: links.filter((l) => l.status === "pending" && meId.has(l.to)).map((l) => ({ id: l.id, name: l.fromName })),
    outgoing: links
      .filter((l) => meId.has(l.from) && l.status !== "accepted")
      .map((l) => ({ id: l.id, status: l.status, label: l.toLabel ?? "Contact request" })),
  };
}

const NOT_FOUND =
  "No one found. Check the number or email: they also need \"People who have my number/email can find me\" turned on.";

/** Send a contact request to the person with this exact email or phone number. */
export async function addContact(args: { data: { query: string } }) {
  const q = args.data.query.trim();
  const kind = contactQueryKind(q);
  if (!kind) return { ok: false as const, reason: "invalid" as const, message: "Enter an exact email address or phone number." };
  const me = getProfile();
  if (!me) return { ok: false as const, reason: "invalid" as const, message: "Finish your profile first." };
  if (contactSearchesLeft() <= 0) {
    return { ok: false as const, reason: "limit" as const, message: `You can look for ${CONTACT_REQUESTS_PER_DAY} people a day. Try again tomorrow.` };
  }
  const remoteMe = await contactsUid();
  let peerId: string | null = null;
  let via: string | null = null;
  const local = findLocalByContact(q);
  if (local) peerId = local.userId;
  else if (remoteMe) {
    via = await lookupIdFor(kind, q);
    const uid = await remoteContacts().lookup(via);
    if (uid && uid !== remoteMe) peerId = uid;
  }
  const meIds = new Set([me.userId, remoteMe].filter(Boolean));
  if (!peerId || meIds.has(peerId) || isBlockedEitherWay(peerId)) {
    useContactSearch();
    if (remoteMe) await remoteContacts().useSearch(remoteMe).catch(() => undefined);
    return { ok: false as const, reason: "not_found" as const, message: NOT_FOUND };
  }
  const myId = local ? me.userId : (remoteMe ?? me.userId);
  const id = contactPairId(myId, peerId);
  const existing = getContactLink(id);
  if (existing?.status === "declined" && existing.from === myId) {
    return { ok: false as const, reason: "exists" as const, message: "Request already sent." };
  }
  if (existing?.status === "accepted") return { ok: false as const, reason: "exists" as const, message: "You're already contacts." };
  if (existing?.status === "pending" && existing.from === myId) {
    return { ok: false as const, reason: "exists" as const, message: "Request already sent." };
  }
  if (existing?.status === "declined" && existing.to === myId) {
    // I declined them before and now add them: start a fresh request.
    await removeContact({ data: { id } });
  }
  if (existing?.status === "pending" && existing.to === myId) {
    // They asked me first: adding them back accepts.
    return respondContact({ data: { id, accept: true } });
  }
  if (!local && remoteMe && via) {
    try {
      await remoteContacts().request(remoteMe, peerId, me.displayName, via);
    } catch (e) {
      if (e instanceof Error && e.message === "CONTACT_LIMIT") {
        return { ok: false as const, reason: "limit" as const, message: `You can look for ${CONTACT_REQUESTS_PER_DAY} people a day. Try again tomorrow.` };
      }
      console.warn("contact request failed", e);
      return { ok: false as const, reason: "error" as const, message: "Couldn't send the request. Check your connection and try again." };
    }
  }
  useContactSearch();
  putContactLink({
    id,
    members: [myId, peerId].sort() as [string, string],
    from: myId,
    to: peerId,
    fromName: me.displayName,
    status: "pending",
    createdAt: Date.now(),
    ...(!local ? { remote: true } : {}),
    toLabel: q,
  });
  return { ok: true as const, message: "Request sent. You'll be contacts when they accept." };
}

/** Accept or decline a contact request sent to me. */
export async function respondContact(args: { data: { id: string; accept: boolean } }) {
  const l = getContactLink(args.data.id);
  const me = getProfile();
  if (!l || !me || l.status !== "pending") return { ok: false as const, reason: "not_found" as const, message: "Request not found." };
  const remoteMe = await contactsUid();
  if (l.to !== me.userId && l.to !== remoteMe) return { ok: false as const, reason: "not_found" as const, message: "Request not found." };
  if (l.remote && remoteMe) {
    try {
      await remoteContacts().respond(remoteMe, l.id, args.data.accept, me.displayName);
    } catch (e) {
      console.warn("contact respond failed", e);
      return { ok: false as const, reason: "error" as const, message: "Couldn't update the request. Try again." };
    }
  }
  putContactLink({ ...l, status: args.data.accept ? "accepted" : "declined", ...(args.data.accept ? { toName: me.displayName } : {}) });
  return { ok: true as const, message: args.data.accept ? "You're now contacts. Chat is free." : "Request declined." };
}

/** Remove a contact, or cancel / clear a request. */
export async function removeContact(args: { data: { id: string } }) {
  const l = getContactLink(args.data.id);
  if (!l) return { ok: true as const };
  if (l.remote && (await contactsUid())) await remoteContacts().remove(l.id).catch((e) => console.warn("contact remove failed", e));
  removeContactLinkLocal(l.id);
  return { ok: true as const };
}

/** Open (or create) the free chat with a contact. */
export async function openContactChat(args: { data: { peerId: string } }) {
  if (!isContactWith(args.data.peerId)) return { ok: false as const, reason: "not_contact" as const };
  const conversationId = openLocalChat(args.data.peerId, "user", { bypassLimit: true });
  return { ok: true as const, conversationId };
}

async function publishFindable(on: boolean, chosen = false) {
  const me = getProfile();
  const remoteMe = await contactsUid();
  if (!me || !remoteMe) return;
  const ids: string[] = [];
  if (contactQueryKind(me.email || "") === "email") ids.push(await lookupIdFor("email", me.email));
  if (contactQueryKind(me.phone || "") === "phone") ids.push(await lookupIdFor("phone", me.phone));
  await remoteContacts().setFindable(remoteMe, ids, on);
  await updateMyFirebaseProfile({ findable: on, ...(chosen ? { findableChosen: true } : {}) }).catch(() => undefined);
}

/** "People who have my number/email can find me" (Task 113: ON by default). */
export async function setFindable(args: { data: { on: boolean } }) {
  markFindableChosen();
  const p = setLocalFindable(args.data.on);
  if (!p) return { ok: false as const };
  await publishFindable(args.data.on, true).catch((e) => console.warn("findable sync failed", e));
  return { ok: true as const, findable: args.data.on };
}

/** Task 66: enter (true) or leave (false) Meet new people. Off = fully hidden from strangers. */
/** vc19: the 18+ / Community rules confirm (Explore Mode flow). */
export async function acceptCommunityRules() {
  setLocalRulesAccepted();
  return { ok: true as const };
}

export async function setDiscoverable(args: { data: { on: boolean } }) {
  const p = setLocalDiscoverable(args.data.on);
  if (!p) return { ok: false as const };
  if (args.data.on) setLocalMeetIntroDone();
  if (getFirebaseCurrentUser()) {
    await updateMyFirebaseProfile({ discoverable: args.data.on }).catch((e) => console.warn("discoverable sync failed", e));
  }
  // Task 110d: the first time Explore Mode goes ON = the one-time welcome bonus.
  if (args.data.on && !p.banned && !p.isAdmin) {
    await checkWelcomeBonus();
    if (!getFounding()) await checkFounding(p);
    grantFoundingCredits();
  }
  // Task 108: back ON: one line "N new messages from new people" (unread stranger chats while away).
  const newFromPeople = args.data.on
    ? listConversations().reduce((n, c) => n + (c.peerKind === "user" && !isFreeConversation(c.id) ? (c.unread ?? 0) : 0), 0)
    : 0;
  return { ok: true as const, discoverable: args.data.on, newFromPeople };
}
