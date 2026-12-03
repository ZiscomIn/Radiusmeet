/**
 * Client for the RadiusMeet Cloud Functions backend (see /functions).
 *
 * The backend is used only when ALL of these are true:
 *  - Firebase web config is present (isFirebaseConfigured)
 *  - VITE_RADIUSMEET_BACKEND=on at build time (set it after deploying the functions)
 *  - the user is signed in to Firebase
 * Otherwise the app keeps working in local / sandbox mode (localStorage), which is
 * what the e2e suite exercises.
 */
import { getFunctions, httpsCallable, type Functions } from "firebase/functions";
import { collection, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import {
  getFirebaseApp,
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseConfigured,
} from "@/lib/firebase";

export function isBackendConfigured(): boolean {
  return isFirebaseConfigured() && import.meta.env.VITE_RADIUSMEET_BACKEND === "on";
}

/** Backend is configured and a Firebase user is signed in (waits for auth restore). */
export async function isBackendActive(): Promise<boolean> {
  if (!isBackendConfigured()) return false;
  const auth = getFirebaseAuth();
  if (!auth) return false;
  try {
    await auth.authStateReady();
  } catch {
    /* older SDK — fall through */
  }
  return auth.currentUser != null;
}

let fns: Functions | null = null;
function functionsClient(): Functions {
  const app = getFirebaseApp();
  if (!app) throw new Error("Firebase is not configured");
  if (!fns) fns = getFunctions(app, import.meta.env.VITE_FIREBASE_FUNCTIONS_REGION || "us-central1");
  return fns;
}

export async function callFn<T = unknown>(name: string, data: unknown = {}): Promise<T> {
  const res = await httpsCallable(functionsClient(), name)(data);
  return res.data as T;
}

export type ServerWallet = {
  credits: number;
  earnings: number;
  hasPlan: boolean;
  creditsSpent: number;
  creditsPurchased: number;
};

/** Admin comes ONLY from the Firebase custom claim (BUG-006). */
export async function getAdminClaim(forceRefresh = false): Promise<boolean> {
  const user = getFirebaseAuth()?.currentUser;
  if (!user) return false;
  const t = await user.getIdTokenResult(forceRefresh);
  return t.claims.admin === true;
}

export function fetchServerWallet() {
  return callFn<{ wallet: ServerWallet; isAdmin: boolean }>("getMyWallet");
}

export function serverSpend(amount: number, reason: string, ref?: string) {
  return callFn<{ ok: boolean; reason?: string; wallet?: ServerWallet }>("spendCredits", { amount, reason, ref });
}

export function serverRefundCallFee(ref: string) {
  return callFn<{ ok: boolean; refunded?: number; wallet?: ServerWallet }>("refundCallFee", { ref });
}

export type VerifyResult =
  | { status: "granted"; alreadyGranted: boolean; credits: number; wallet: ServerWallet | null }
  | { status: "pending_payment" | "cancelled" | "verify_failed"; message: string };

export function verifyPlayPurchase(productId: string, purchaseToken: string) {
  return callFn<VerifyResult>("verifyPlayPurchase", { productId, purchaseToken });
}

export function retryMyPurchases(purchases: Array<{ productId: string; purchaseToken: string }>) {
  return callFn<{ results: Array<{ productId: string; status: string }>; wallet: ServerWallet }>(
    "retryMyPurchases",
    { purchases },
  );
}

// ---------- pending purchase queue (device) ----------
// A purchase token is stored here the moment Play returns it and removed only after the
// server granted it and the device consumed it. Survives app restarts.
const PENDING_KEY = "radiusmeet.pendingPurchases.v1";
export type PendingPurchase = {
  productId: string;
  purchaseToken: string;
  at: number;
  /** BUG-024: server refused it (permission-denied / invalid-argument...). Kept, never dropped. */
  needsReview?: boolean;
  reviewError?: string;
  reviewAt?: number;
  /** Last retry of a needsReview purchase (retried at most once per day). */
  lastTriedAt?: number;
};
export const REVIEW_RETRY_MS = 24 * 60 * 60 * 1000;

export function readPendingPurchases(): PendingPurchase[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY) || "[]") as PendingPurchase[];
  } catch {
    return [];
  }
}
export function addPendingPurchase(p: Omit<PendingPurchase, "at">) {
  if (typeof localStorage === "undefined") return;
  const all = readPendingPurchases().filter((x) => x.purchaseToken !== p.purchaseToken);
  all.push({ ...p, at: Date.now() });
  localStorage.setItem(PENDING_KEY, JSON.stringify(all));
}
/** Keep the purchase queued but flag it for admin review (adds it if it came from Play only). */
export function markPendingNeedsReview(p: { productId: string; purchaseToken: string }, error: string, now = Date.now()) {
  if (typeof localStorage === "undefined") return;
  const all = readPendingPurchases();
  const cur = all.find((x) => x.purchaseToken === p.purchaseToken);
  const next: PendingPurchase = {
    ...(cur ?? { productId: p.productId, purchaseToken: p.purchaseToken, at: now }),
    needsReview: true,
    reviewError: error,
    reviewAt: cur?.reviewAt ?? now,
    lastTriedAt: now,
  };
  localStorage.setItem(
    PENDING_KEY,
    JSON.stringify([...all.filter((x) => x.purchaseToken !== p.purchaseToken), next]),
  );
}
/** Purchases on this device that need an admin to look at them. */
export function readPurchasesNeedingReview() {
  return readPendingPurchases().filter((p) => p.needsReview);
}
/** Admin: server-recorded purchases that were paid/recorded but not granted yet. */
export async function adminReadPurchasesNeedingReview() {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, "purchases"), where("status", "in", ["verify_failed", "verifying", "pending_payment"]), limit(100)),
  );
  return snap.docs.map((d) => {
    const x = d.data();
    const ts = (v: unknown) => (v && typeof (v as { toMillis?: () => number }).toMillis === "function" ? (v as { toMillis: () => number }).toMillis() : Number(v ?? 0));
    return {
      id: d.id,
      uid: String(x.uid ?? ""),
      productId: String(x.productId ?? ""),
      status: String(x.status ?? ""),
      error: String(x.lastError ?? ""),
      orderId: x.orderId ? String(x.orderId) : null,
      at: ts(x.updatedAt ?? x.createdAt),
    };
  });
}
export function removePendingPurchase(token: string) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(
    PENDING_KEY,
    JSON.stringify(readPendingPurchases().filter((x) => x.purchaseToken !== token)),
  );
}

// ---------- withdraw / support / admin ----------

export function serverRequestWithdraw(eligibleEarnings: number) {
  return callFn<{ ok: true; request: { id: string; amountCredits: number; amountUsd: number } }>(
    "requestWithdraw",
    { eligibleEarnings },
  );
}
export function serverAdminSetWithdraw(requestId: string, status: string) {
  return callFn<{ ok: boolean }>("adminSetWithdraw", { requestId, status });
}
export function serverSendSupport(body: string) {
  return callFn<{ ok: boolean }>("sendSupportMessage", { body });
}
export function serverAdminReplySupport(toUserId: string, body: string) {
  return callFn<{ ok: boolean }>("adminReplySupport", { toUserId, body });
}
export function serverAdminSetSupportStatus(userId: string, status: "open" | "closed") {
  return callFn<{ ok: boolean }>("adminSetSupportStatus", { userId, status });
}
export function serverAdminGrantCredits(email: string, amount: number) {
  return callFn<{ ok: boolean; credits: number }>("adminGrantCredits", { email, amount });
}
export function serverAdminListUsers() {
  return callFn<{
    users: Array<{
      userId: string;
      displayName: string;
      email: string;
      phone: string;
      gender: string;
      area: string;
      credits: number;
      creditsSpent: number;
      creditsPurchased: number;
      earnings: number;
      eligibleEarnings: number;
      hasPlan: boolean;
    }>;
  }>("adminListUsers");
}

/** Admin: read withdraw requests and support threads straight from Firestore (rules: admin claim). */
export async function adminReadShared() {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured");
  const wr = await getDocs(query(collection(db, "withdrawRequests"), orderBy("createdAt", "desc"), limit(200)));
  const threadsSnap = await getDocs(query(collection(db, "supportThreads"), orderBy("lastAt", "desc"), limit(100)));
  const threads = await Promise.all(
    threadsSnap.docs.map(async (t) => {
      const msgs = await getDocs(query(collection(db, "supportThreads", t.id, "messages"), orderBy("createdAt", "asc"), limit(200)));
      const d = t.data();
      return {
        email: String(d.email ?? ""),
        userId: t.id,
        displayName: String(d.displayName ?? "User"),
        phone: String(d.phone ?? ""),
        status: (d.status === "closed" ? "closed" : "open") as "open" | "closed",
        lastAt: Number(d.lastAt ?? 0),
        preview: String(d.preview ?? ""),
        messages: msgs.docs.map((m) => {
          const x = m.data();
          return {
            id: m.id,
            userId: t.id,
            displayName: String(d.displayName ?? "User"),
            email: String(d.email ?? ""),
            phone: String(d.phone ?? ""),
            body: String(x.body ?? ""),
            fromAdmin: Boolean(x.fromAdmin),
            createdAt: Number(x.createdAt ?? 0),
            readByAdmin: !d.unreadByAdmin,
          };
        }),
      };
    }),
  );
  return {
    withdrawRequests: wr.docs.map((d) => d.data() as {
      id: string;
      userId: string;
      displayName: string;
      email: string;
      phone: string;
      amountCredits: number;
      amountUsd: number;
      status: "pending" | "paid" | "rejected" | "credits_rewarded";
      createdAt: number;
      fulfillNote?: string;
    }),
    supportThreads: threads,
  };
}
