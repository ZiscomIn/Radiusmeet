/**
 * RadiusMeet backend (Firebase Cloud Functions v2 + Firestore).
 *
 * Collections (all client writes are denied by firestore.rules; only these functions write):
 *   wallets/{uid}                 server-held wallet (credits, earnings, hasPlan, ...)
 *   wallets/{uid}/ledger/{id}     every credit movement (purchase, spend, refund, admin grant)
 *   purchases/{sha256(token)}     every Google Play purchase (orderId, token, uid, pack, status)
 *   withdrawRequests/{id}         woman reward requests (admin sees them from any device)
 *   supportThreads/{uid}          support ticket per user (+ messages subcollection)
 *   calls/{callId}                WebRTC signaling (written by clients, see rules)
 *
 * Admin = Firebase custom claim `admin: true` (set with setAdminRole or scripts/set-admin.mjs).
 *
 * Purchase flow (BUG-004 / BUG-007):
 *   1. App buys on Play -> gets purchaseToken (the Android bridge does NOT consume yet).
 *   2. App calls verifyPlayPurchase. We record the purchase FIRST (status "verifying"),
 *      verify with the Google Play Developer API, grant credits in a transaction
 *      (idempotent: one grant per token), then acknowledge with Google.
 *   3. Only after we return ok does the app consume the token on the device.
 *   4. If anything fails, reconcilePurchases (every 30 min) and retryMyPurchases re-check
 *      the stored tokens with Google and grant them, so Google never auto-refunds a paid order.
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type DocumentSnapshot, type Transaction } from "firebase-admin/firestore";
import { setGlobalOptions } from "firebase-functions/v2";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { defineString } from "firebase-functions/params";
import * as logger from "firebase-functions/logger";
import { google } from "googleapis";
import { createHash } from "node:crypto";
import { PACKS, SERVER_ECONOMY, packByProductId } from "./catalog";

initializeApp();
const db = getFirestore();

const REGION = defineString("FUNCTIONS_REGION", { default: "us-central1" });
const PLAY_PACKAGE_NAME = defineString("PLAY_PACKAGE_NAME", { default: "app.radiusmeet.android" });

setGlobalOptions({ region: REGION, maxInstances: 10 });

// ---------- helpers ----------

type Wallet = {
  credits: number;
  earnings: number;
  hasPlan: boolean;
  creditsSpent: number;
  creditsPurchased: number;
  womanBonusGranted?: boolean;
  updatedAt?: unknown;
};

const emptyWallet = (): Wallet => ({
  credits: 0,
  earnings: 0,
  hasPlan: false,
  creditsSpent: 0,
  creditsPurchased: 0,
});

/** BUG-044: phone from the owner-only private doc, falling back to an old inline value. */
async function privatePhone(uid: string, profile: DocumentSnapshot): Promise<string> {
  const p = await db.collection("profiles").doc(uid).collection("private").doc("info").get();
  return String(p.get("phone") ?? profile.get("phone") ?? "");
}

function requireUser(req: CallableRequest): { uid: string; email: string; admin: boolean } {
  if (!req.auth) throw new HttpsError("unauthenticated", "Sign in first.");
  return {
    uid: req.auth.uid,
    email: String(req.auth.token.email ?? ""),
    admin: req.auth.token.admin === true,
  };
}

function requireAdmin(req: CallableRequest) {
  const u = requireUser(req);
  if (!u.admin) throw new HttpsError("permission-denied", "Admin only.");
  return u;
}

function int(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpsError("invalid-argument", `${name} must be an integer ${min}..${max}`);
  }
  return n;
}

function str(v: unknown, name: string, max = 2000): string {
  if (typeof v !== "string" || !v.trim() || v.length > max) {
    throw new HttpsError("invalid-argument", `${name} is required (max ${max} chars)`);
  }
  return v.trim();
}

const walletRef = (uid: string) => db.collection("wallets").doc(uid);
const tokenId = (token: string) => createHash("sha256").update(token).digest("hex");

async function readWallet(tx: Transaction, uid: string): Promise<Wallet> {
  const snap = await tx.get(walletRef(uid));
  return { ...emptyWallet(), ...(snap.data() as Partial<Wallet> | undefined) };
}

function ledger(tx: Transaction, uid: string, entry: Record<string, unknown>) {
  tx.set(walletRef(uid).collection("ledger").doc(), { ...entry, at: FieldValue.serverTimestamp() });
}

function publicWallet(w: Wallet) {
  return {
    credits: w.credits,
    earnings: w.earnings,
    hasPlan: w.hasPlan,
    creditsSpent: w.creditsSpent,
    creditsPurchased: w.creditsPurchased,
  };
}

// ---------- Google Play ----------

async function playApi() {
  // Uses the function's runtime service account. That account must be invited in
  // Play Console -> Users and permissions (view financial data + manage orders).
  const auth = new google.auth.GoogleAuth({
    scopes: ["https://www.googleapis.com/auth/androidpublisher"],
  });
  return google.androidpublisher({ version: "v3", auth });
}

type PlayCheck = {
  purchaseState: number | null | undefined; // 0 purchased, 1 canceled, 2 pending
  acknowledgementState: number | null | undefined;
  consumptionState: number | null | undefined;
  orderId: string | null | undefined;
  purchaseType: number | null | undefined; // 0 = license test
};

async function checkWithGoogle(productId: string, token: string): Promise<PlayCheck> {
  const api = await playApi();
  const res = await api.purchases.products.get({
    packageName: PLAY_PACKAGE_NAME.value(),
    productId,
    token,
  });
  return {
    purchaseState: res.data.purchaseState,
    acknowledgementState: res.data.acknowledgementState,
    consumptionState: res.data.consumptionState,
    orderId: res.data.orderId,
    purchaseType: res.data.purchaseType,
  };
}

async function acknowledgeWithGoogle(productId: string, token: string) {
  const api = await playApi();
  await api.purchases.products.acknowledge({
    packageName: PLAY_PACKAGE_NAME.value(),
    productId,
    token,
    requestBody: {},
  });
}

type GrantResult =
  | { status: "granted"; alreadyGranted: boolean; credits: number; wallet: ReturnType<typeof publicWallet> | null }
  | { status: "pending_payment" | "cancelled" | "verify_failed"; message: string };

/**
 * Record, verify and grant one purchase. Safe to call any number of times for the same
 * token: credits are granted at most once (transaction on purchases/{sha256(token)}).
 */
async function processPurchase(uid: string, productId: string, token: string): Promise<GrantResult> {
  const pack = packByProductId(productId);
  if (!pack) throw new HttpsError("invalid-argument", `Unknown product ${productId}`);
  const ref = db.collection("purchases").doc(tokenId(token));

  // 1. Record it before anything else, so every payment is traceable.
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists) {
      const owner = snap.get("uid");
      if (owner !== uid) {
        logger.warn("purchase token replayed by another user", { owner, uid, id: ref.id });
        throw new HttpsError("permission-denied", "This purchase belongs to another account.");
      }
      return;
    }
    tx.set(ref, {
      uid,
      packId: pack.id,
      productId,
      purchaseToken: token,
      credits: pack.credits,
      status: "verifying",
      attempts: 0,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  const existing = await ref.get();
  if (existing.get("status") === "granted") {
    const w = await walletRef(uid).get();
    return {
      status: "granted",
      alreadyGranted: true,
      credits: pack.credits,
      wallet: publicWallet({ ...emptyWallet(), ...(w.data() as Partial<Wallet>) }),
    };
  }

  // 2. Verify with Google.
  let play: PlayCheck;
  try {
    play = await checkWithGoogle(productId, token);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await ref.update({
      status: "verify_failed",
      lastError: message.slice(0, 500),
      attempts: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });
    logger.error("Play verify failed", { id: ref.id, message });
    return { status: "verify_failed", message: "Could not reach Google Play. We'll retry automatically." };
  }

  const base = {
    orderId: play.orderId ?? null,
    purchaseState: play.purchaseState ?? null,
    acknowledgementState: play.acknowledgementState ?? null,
    consumptionState: play.consumptionState ?? null,
    testPurchase: play.purchaseType === 0,
    attempts: FieldValue.increment(1),
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (play.purchaseState === 2) {
    await ref.update({ ...base, status: "pending_payment" });
    return { status: "pending_payment", message: "Payment is still pending at Google Play." };
  }
  if (play.purchaseState !== 0) {
    await ref.update({ ...base, status: "cancelled" });
    return { status: "cancelled", message: "Google Play says this purchase was cancelled." };
  }

  // 3. Grant exactly once.
  let alreadyGranted = false;
  let wallet: Wallet = emptyWallet();
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const w = await readWallet(tx, uid);
    if (snap.get("status") === "granted") {
      alreadyGranted = true;
      wallet = w;
      return;
    }
    wallet = {
      ...w,
      credits: w.credits + pack.credits,
      creditsPurchased: w.creditsPurchased + pack.credits,
      hasPlan: true,
    };
    tx.set(walletRef(uid), { ...wallet, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.update(ref, { ...base, status: "granted", grantedAt: FieldValue.serverTimestamp() });
    ledger(tx, uid, {
      type: "purchase",
      amount: pack.credits,
      packId: pack.id,
      orderId: play.orderId ?? null,
      purchaseId: ref.id,
    });
  });

  // 4. Acknowledge after granting (prevents the 3-day auto refund even if the app never consumes).
  if (play.acknowledgementState !== 1) {
    try {
      await acknowledgeWithGoogle(productId, token);
      await ref.update({ acknowledged: true, acknowledgedAt: FieldValue.serverTimestamp() });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await ref.update({ acknowledged: false, ackError: message.slice(0, 500) });
      logger.warn("acknowledge failed (client consume also acknowledges)", { id: ref.id, message });
    }
  }

  return { status: "granted", alreadyGranted, credits: pack.credits, wallet: publicWallet(wallet) };
}

// ---------- purchases ----------

export const verifyPlayPurchase = onCall(async (req) => {
  const { uid } = requireUser(req);
  const productId = str(req.data?.productId, "productId", 200);
  const token = str(req.data?.purchaseToken, "purchaseToken", 4000);
  return processPurchase(uid, productId, token);
});

/** Called by the app when the Play client is ready; re-sends any unconsumed tokens. */
export const retryMyPurchases = onCall(async (req) => {
  const { uid } = requireUser(req);
  const tokens = Array.isArray(req.data?.purchases) ? req.data.purchases.slice(0, 20) : [];
  const results: Array<{ productId: string; status: string }> = [];
  for (const p of tokens) {
    if (typeof p?.productId !== "string" || typeof p?.purchaseToken !== "string") continue;
    try {
      const r = await processPurchase(uid, p.productId, p.purchaseToken);
      results.push({ productId: p.productId, status: r.status });
    } catch (e) {
      results.push({ productId: p.productId, status: e instanceof HttpsError ? e.code : "error" });
    }
  }
  // Also re-check this user's stored, not-yet-granted purchases.
  const open = await db
    .collection("purchases")
    .where("uid", "==", uid)
    .where("status", "in", ["verifying", "verify_failed", "pending_payment"])
    .limit(20)
    .get();
  for (const d of open.docs) {
    const r = await processPurchase(uid, d.get("productId"), d.get("purchaseToken"));
    results.push({ productId: d.get("productId"), status: r.status });
  }
  const w = await walletRef(uid).get();
  return { results, wallet: publicWallet({ ...emptyWallet(), ...(w.data() as Partial<Wallet>) }) };
});

/** Every 30 min: re-check purchases that were recorded but not granted yet. */
export const reconcilePurchases = onSchedule("every 30 minutes", async () => {
  const open = await db
    .collection("purchases")
    .where("status", "in", ["verifying", "verify_failed", "pending_payment"])
    .limit(200)
    .get();
  let granted = 0;
  for (const d of open.docs) {
    try {
      const r = await processPurchase(d.get("uid"), d.get("productId"), d.get("purchaseToken"));
      if (r.status === "granted") granted++;
      if (r.status !== "granted" && Number(d.get("attempts") ?? 0) > 100) {
        await d.ref.update({ needsReview: true });
      }
    } catch (e) {
      logger.error("reconcile failed", { id: d.id, error: String(e) });
    }
  }
  logger.info("reconcilePurchases", { checked: open.size, granted });
});

// ---------- wallet ----------

/** Server wallet for the signed-in user . */
export const getMyWallet = onCall(async (req) => {
  const { uid, admin } = requireUser(req);
  const wallet = await db.runTransaction(async (tx) => {
    const w = await readWallet(tx, uid);
    // Task 106: no extra welcome credits for women.
    if (!(await tx.get(walletRef(uid))).exists) {
      tx.set(walletRef(uid), { ...w, updatedAt: FieldValue.serverTimestamp() });
    }
    return w;
  });
  return { wallet: publicWallet(wallet), isAdmin: admin };
});

/** Spend credits (gift, unlock, paid text, call connect fee, call minute). Admins spend nothing. */
export const spendCredits = onCall(async (req) => {
  const { uid, admin } = requireUser(req);
  const amount = int(req.data?.amount, "amount", 1, SERVER_ECONOMY.maxSpendPerCall);
  const reason = str(req.data?.reason, "reason", 60);
  const ref = typeof req.data?.ref === "string" ? req.data.ref.slice(0, 200) : null;
  if (admin) return { ok: true, charged: 0 };
  return db.runTransaction(async (tx) => {
    const w = await readWallet(tx, uid);
    if (w.credits < amount) {
      return { ok: false, reason: "paywall", wallet: publicWallet(w) };
    }
    const next = { ...w, credits: w.credits - amount, creditsSpent: w.creditsSpent + amount };
    tx.set(walletRef(uid), { ...next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    ledger(tx, uid, { type: "spend", amount: -amount, reason, ref, refunded: false });
    return { ok: true, charged: amount, wallet: publicWallet(next) };
  });
});

/** Refund a call connect fee when nobody answered (Q7). Only once, only recent, only call fees. */
export const refundCallFee = onCall(async (req) => {
  const { uid } = requireUser(req);
  const ref = str(req.data?.ref, "ref", 200);
  const q = await walletRef(uid).collection("ledger").where("ref", "==", ref).where("type", "==", "spend").limit(5).get();
  const entry = q.docs.find((d) => (SERVER_ECONOMY.refundableReasons as readonly string[]).includes(d.get("reason")));
  if (!entry) return { ok: false, reason: "not_found" };
  return db.runTransaction(async (tx) => {
    const e = await tx.get(entry.ref);
    if (e.get("refunded")) return { ok: false, reason: "already_refunded" };
    const at = e.get("at")?.toMillis?.() ?? 0;
    if (Date.now() - at > SERVER_ECONOMY.callRefundWindowMs) return { ok: false, reason: "too_late" };
    const amount = Math.abs(Number(e.get("amount")));
    const w = await readWallet(tx, uid);
    const next = { ...w, credits: w.credits + amount, creditsSpent: Math.max(0, w.creditsSpent - amount) };
    tx.set(walletRef(uid), { ...next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    tx.update(entry.ref, { refunded: true });
    ledger(tx, uid, { type: "refund", amount, reason: "call_no_answer", ref });
    return { ok: true, refunded: amount, wallet: publicWallet(next) };
  });
});

// ---------- withdraw requests ----------

export const requestWithdraw = onCall(async (req) => {
  const { uid, email } = requireUser(req);
  const profile = await db.collection("profiles").doc(uid).get();
  if (profile.get("gender") !== "woman") {
    throw new HttpsError("failed-precondition", "Reward requests are for woman accounts.");
  }
  // NOTE: earnings are still counted on the device; the admin reviews every request by hand.
  const eligible = int(req.data?.eligibleEarnings ?? 0, "eligibleEarnings", 0, 10_000_000);
  if (eligible < SERVER_ECONOMY.withdrawCreditsRequired) {
    throw new HttpsError("failed-precondition", `Need ${SERVER_ECONOMY.withdrawCreditsRequired} points.`);
  }
  const pending = await db.collection("withdrawRequests").where("userId", "==", uid).where("status", "==", "pending").limit(1).get();
  if (!pending.empty) {
    throw new HttpsError("already-exists", "You already have a pending reward request. Admin will review it.");
  }
  const doc = db.collection("withdrawRequests").doc();
  const request = {
    id: doc.id,
    userId: uid,
    displayName: String(profile.get("displayName") ?? "User"),
    email,
    phone: await privatePhone(uid, profile),
    amountCredits: SERVER_ECONOMY.withdrawCreditsRequired,
    amountUsd: SERVER_ECONOMY.withdrawUsd,
    claimedEligibleEarnings: eligible,
    status: "pending",
    createdAt: Date.now(),
  };
  await doc.set(request);
  return { ok: true, request };
});

export const adminSetWithdraw = onCall(async (req) => {
  const adminUser = requireAdmin(req);
  const requestId = str(req.data?.requestId, "requestId", 200);
  const status = req.data?.status;
  if (!["paid", "rejected", "credits_rewarded", "pending"].includes(status)) {
    throw new HttpsError("invalid-argument", "Unknown status");
  }
  const ref = db.collection("withdrawRequests").doc(requestId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError("not-found", "Request not found");
    if (status === "pending") {
      tx.update(ref, { status: "pending", fulfillNote: FieldValue.delete() });
      return { ok: true };
    }
    if (snap.get("status") !== "pending") throw new HttpsError("failed-precondition", "Already handled");
    const userId = String(snap.get("userId"));
    let fulfillNote = "Rejected by admin";
    if (status === "paid") fulfillNote = `Cash ~$${snap.get("amountUsd")} paid outside app`;
    if (status === "credits_rewarded") {
      const bonus = SERVER_ECONOMY.withdrawCreditReward;
      const w = await readWallet(tx, userId);
      tx.set(walletRef(userId), { ...w, credits: w.credits + bonus, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      ledger(tx, userId, { type: "withdraw_reward", amount: bonus, requestId, by: adminUser.uid });
      fulfillNote = `Granted ${bonus} credits in-app`;
    }
    tx.update(ref, { status, fulfillNote, handledBy: adminUser.uid, handledAt: Date.now() });
    return { ok: true };
  });
});

// ---------- support ----------

export const sendSupportMessage = onCall(async (req) => {
  const { uid, email, admin } = requireUser(req);
  const body = str(req.data?.body, "body", 4000);
  const profile = await db.collection("profiles").doc(uid).get();
  const thread = db.collection("supportThreads").doc(uid);
  const now = Date.now();
  await thread.set(
    {
      userId: uid,
      email,
      displayName: String(profile.get("displayName") ?? "User"),
      phone: await privatePhone(uid, profile),
      status: "open",
      lastAt: now,
      preview: body.slice(0, 200),
      unreadByAdmin: !admin,
    },
    { merge: true },
  );
  await thread.collection("messages").add({ body, fromAdmin: admin, createdAt: now, by: uid });
  return { ok: true };
});

export const adminReplySupport = onCall(async (req) => {
  const adminUser = requireAdmin(req);
  const toUserId = str(req.data?.toUserId, "toUserId", 200);
  const body = str(req.data?.body, "body", 4000);
  const thread = db.collection("supportThreads").doc(toUserId);
  const now = Date.now();
  await thread.set({ lastAt: now, preview: body.slice(0, 200), unreadByUser: true }, { merge: true });
  await thread.collection("messages").add({ body, fromAdmin: true, createdAt: now, by: adminUser.uid });
  return { ok: true };
});

export const adminSetSupportStatus = onCall(async (req) => {
  requireAdmin(req);
  const userId = str(req.data?.userId, "userId", 200);
  const status = req.data?.status === "closed" ? "closed" : "open";
  await db.collection("supportThreads").doc(userId).set(
    { status, closedAt: status === "closed" ? Date.now() : null, unreadByAdmin: false },
    { merge: true },
  );
  return { ok: true };
});

// ---------- admin ----------

export const adminGrantCredits = onCall(async (req) => {
  const adminUser = requireAdmin(req);
  const email = str(req.data?.email, "email", 320).toLowerCase();
  const amount = int(req.data?.amount, "amount", -100_000, 100_000);
  if (amount === 0) throw new HttpsError("invalid-argument", "amount must not be 0");
  let target;
  try {
    target = await getAuth().getUserByEmail(email);
  } catch {
    throw new HttpsError("not-found", `No user with email ${email}`);
  }
  const credits = await db.runTransaction(async (tx) => {
    const w = await readWallet(tx, target.uid);
    const next = Math.max(0, w.credits + amount);
    tx.set(walletRef(target.uid), { ...w, credits: next, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    ledger(tx, target.uid, { type: "admin_grant", amount: next - w.credits, by: adminUser.uid });
    return next;
  });
  return { ok: true, credits };
});

/** Users + wallets for the admin dashboard (any device). */
export const adminListUsers = onCall(async (req) => {
  requireAdmin(req);
  const [profiles, wallets] = await Promise.all([
    db.collection("profiles").limit(500).get(),
    db.collection("wallets").limit(500).get(),
  ]);
  const byUid = new Map(wallets.docs.map((d) => [d.id, { ...emptyWallet(), ...(d.data() as Partial<Wallet>) }]));
  // BUG-044: contact details live in profiles/{uid}/private/info (old docs may still have them inline).
  const privRefs = profiles.docs.map((d) => d.ref.collection("private").doc("info"));
  const privDocs = privRefs.length ? await db.getAll(...privRefs) : [];
  const priv = new Map(privDocs.filter((p) => p.exists).map((p) => [p.ref.parent.parent!.id, p.data() as { email?: string; phone?: string }]));
  const users = profiles.docs.map((d) => {
    const w = byUid.get(d.id) ?? emptyWallet();
    return {
      userId: d.id,
      displayName: String(d.get("displayName") ?? ""),
      email: String(priv.get(d.id)?.email ?? d.get("email") ?? ""),
      phone: String(priv.get(d.id)?.phone ?? d.get("phone") ?? ""),
      gender: String(d.get("gender") ?? ""),
      area: String(d.get("area") ?? ""),
      credits: w.credits,
      creditsSpent: w.creditsSpent,
      creditsPurchased: w.creditsPurchased,
      earnings: w.earnings,
      eligibleEarnings: Number(d.get("creditsEarned") ?? 0),
      hasPlan: w.hasPlan,
    };
  });
  return { users };
});

/** Give or remove admin. Only an existing admin may call it; the first admin is set by scripts/set-admin.mjs. */
export const setAdminRole = onCall(async (req) => {
  requireAdmin(req);
  const email = str(req.data?.email, "email", 320).toLowerCase();
  const makeAdmin = req.data?.admin !== false;
  const user = await getAuth().getUserByEmail(email);
  // Task 31: one admin only. A second admin can't be made from the app; use scripts/set-admin.mjs.
  if (makeAdmin && user.uid !== req.auth?.uid) {
    throw new HttpsError("failed-precondition", "One admin only. Use scripts/set-admin.mjs to move the admin role.");
  }
  if (makeAdmin && !user.emailVerified) {
    throw new HttpsError("failed-precondition", "That email is not verified yet.");
  }
  await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: makeAdmin });
  return { ok: true, uid: user.uid, admin: makeAdmin };
});

/** Exported for tests / scripts. */
export const _internal = { PACKS, tokenId };


// Data only. Android checks the current account and local preference before displaying.
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { contactRecipient, messageRecipient } from "./alert-routing";

async function alertDevices(uid: string, sender: string, kind: "request" | "accepted" | "message", event: string) {
  const store = getFirestore();
  if (!uid || !sender || sender === uid) return;
  const devices = await store.collection("pushDevices").doc(uid).collection("tokens")
    .orderBy("updated", "desc").limit(10).get();
  if (devices.empty) return;
  const [a,b,profile] = await store.getAll(
    store.doc("blocks/"+uid+"/blocked/"+sender),
    store.doc("blocks/"+sender+"/blocked/"+uid),
    store.doc("profiles/"+sender));
  if (a.exists || b.exists || profile.get("banned")) return;
  const response = await getMessaging().sendEachForMulticast({
    tokens: devices.docs.map(d => d.get("token")),
    android: {priority:"high", ttl:3600000},
    data: {uid,kind,event}
  });
  await Promise.all(response.responses.map(async (r,i) => {
    if (r.error?.code === "messaging/registration-token-not-registered") {
      await devices.docs[i].ref.delete({lastUpdateTime:devices.docs[i].updateTime});
    } else if (r.error) logger.warn("Push delivery failed", r.error.code);
  }));
}

export const contactAlert = onDocumentWritten("contactLinks/{pair}", async event => {
  const link = event.data?.after.data();
  if (!link) return;
  const target = contactRecipient({
    from: link.from, to: link.to, status: link.status, via: link.via
  }, event.data?.before.get("status"));
  if (target) await alertDevices(target.uid, target.sender, target.kind, event.id);
});

export const messageAlert = onDocumentCreated("conversations/{pair}/messages/{id}", async event => {
  const sender = event.data?.get("senderUid");
  const link = await getFirestore().collection("contactLinks").doc(event.params.pair).get();
  const receiver = messageRecipient(link.get("members"), link.get("status"), sender);
  if (receiver) await alertDevices(receiver,sender,"message",event.id);
});
