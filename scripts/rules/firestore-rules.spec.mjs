/**
 * Firestore security rules tests (task 7e). Runs against the local Firestore emulator:
 *   npm run test:rules
 * (scripts/test-rules.mjs starts the emulator with firebase-tools and runs this file.)
 * Uses a "demo-" project id, so nothing ever touches the real Firebase project.
 */
import { after, before, beforeEach, describe, test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, query, where, setDoc, updateDoc, deleteDoc, addDoc, collection, writeBatch, increment, setLogLevel, deleteField, serverTimestamp } from "firebase/firestore";
import { createHash } from "node:crypto";

// Denied writes are expected in these tests; keep the output readable.
setLogLevel("silent");

const PROJECT = "demo-radiusmeet";
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");

let env;
const A = "uidA";
const B = "uidB";
const C = "uidC";
const D = "uidD";
const PAIR = [A, B].sort();
const CONV = PAIR.join("_");

const db = (uid, claims) => (uid ? env.authenticatedContext(uid, claims).firestore() : env.unauthenticatedContext().firestore());
const seed = (fn) => env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore()));

function sendBatch(fdb, me, peer, msg = {}) {
  const members = [me, peer].sort();
  const id = members.join("_");
  const b = writeBatch(fdb);
  b.set(
    doc(fdb, "conversations", id),
    { members, lastBody: "hi", lastAt: Date.now(), lastSender: me, unread: { [peer]: increment(1), [me]: 0 } },
    { merge: true },
  );
  b.set(doc(fdb, "conversations", id, "messages", msg.id ?? "m1"), {
    senderUid: msg.senderUid ?? me,
    body: msg.body ?? "hello",
    kind: msg.kind ?? "text",
    payload: msg.payload ?? null,
    createdAt: Date.now(),
  });
  return b.commit();
}

const profile = (uid, extra = {}) => ({
  userId: uid, displayName: uid, ageRange: "25–29", gender: "woman", seeking: "men",
  bio: "", photoData: null, lat: null, lng: null, searchRadiusKm: 50, updatedAt: 1, ...extra,
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host, port: Number(port), rules: fs.readFileSync(path.resolve("firestore.rules"), "utf8") },
  });
});
after(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  // Task 20: chats/calls need the two profiles; A and C are men, B and D are women.
  await seed(async (f) => {
    await setDoc(doc(f, "profiles", A), profile(A, { gender: "man", seeking: "women" }));
    await setDoc(doc(f, "profiles", B), profile(B));
    await setDoc(doc(f, "profiles", C), profile(C, { gender: "man", seeking: "women" }));
    await setDoc(doc(f, "profiles", D), profile(D));
  });
});

describe("profiles", () => {
  test("owner can write, others can't, signed-out can't read", async () => {
    await assertSucceeds(setDoc(doc(db(A), "profiles", A), profile(A)));
    await assertFails(setDoc(doc(db(B), "profiles", A), profile(A)));
    await assertSucceeds(getDoc(doc(db(B), "profiles", A)));
    await assertFails(getDoc(doc(db(null), "profiles", A)));
  });
  test("can't make yourself admin", async () => {
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { isAdmin: true })));
    await assertSucceeds(setDoc(doc(db(A, { admin: true }), "profiles", A), profile(A, { isAdmin: true })));
  });
  test("presence + status (tasks 7d, 13)", async () => {
    await assertSucceeds(setDoc(doc(db(A), "profiles", A), profile(A)));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: Date.now(), status: "looking" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { status: "invisible" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: "now" }));
    await assertFails(updateDoc(doc(db(B), "profiles", A), { lastActiveAt: Date.now() }));
  });
});

describe("BUG-043/044: admin flag and private contact details", () => {
  test("other users can't read private info; owner and admin can", async () => {
    await seed((f) => setDoc(doc(f, "profiles", A, "private", "info"), { email: "a@t.io", phone: "+1" }));
    await assertSucceeds(getDoc(doc(db(A), "profiles", A, "private", "info")));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "profiles", A, "private", "info")));
    await assertFails(getDoc(doc(db(B), "profiles", A, "private", "info")));
    await assertFails(getDoc(doc(db(null), "profiles", A, "private", "info")));
    await assertSucceeds(setDoc(doc(db(A), "profiles", A, "private", "info"), { email: "a2@t.io", phone: "+2", updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", A, "private", "info"), { email: "x@t.io" }));
    await assertFails(setDoc(doc(db(A), "profiles", A, "private", "info"), { email: "a@t.io", isAdmin: true }));
    await assertFails(setDoc(doc(db(A), "profiles", A, "private", "other"), { email: "a@t.io" }));
  });
  test("private info: email <= 320, phone <= 30, updatedAt int or timestamp", async () => {
    const ref = doc(db(A), "profiles", A, "private", "info");
    await assertSucceeds(setDoc(ref, { email: "a".repeat(310) + "@t.io", phone: "+".repeat(30), updatedAt: new Date() }));
    await assertFails(setDoc(ref, { email: "a".repeat(321) }));
    await assertFails(setDoc(ref, { phone: "1".repeat(31) }));
    await assertFails(setDoc(ref, { email: "a@t.io", updatedAt: "now" }));
  });
  test("public profile can't carry email or phone", async () => {
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { email: "a@t.io" })));
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { phone: "+1" })));
    await assertSucceeds(setDoc(doc(db(A), "profiles", A), profile(A)));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { email: "a@t.io" }));
  });
  test("owner can remove old isAdmin/email/phone; isAdmin true refused without claim", async () => {
    await seed((f) => setDoc(doc(f, "profiles", A), profile(A, { isAdmin: true, email: "a@t.io", phone: "+1" })));
    // The old doc blocks plain updates until the fields are removed.
    await assertFails(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: 5 }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: 5, email: deleteField(), phone: deleteField() }));
    await assertSucceeds(
      updateDoc(doc(db(A), "profiles", A), { lastActiveAt: 5, isAdmin: deleteField(), email: deleteField(), phone: deleteField() }),
    );
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: 6 }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { isAdmin: true }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { isAdmin: false }));
    await seed((f) => setDoc(doc(f, "profiles", B), profile(B, { isAdmin: true })));
    await assertSucceeds(setDoc(doc(db(B), "profiles", B), { isAdmin: deleteField(), lastActiveAt: 1 }, { merge: true }));
  });
});

describe("task 37: radius search location privacy", () => {
  test("only a 6-char geohash, never exact coordinates", async () => {
    await assertSucceeds(setDoc(doc(db(B), "profiles", B), profile(B, { geohash: "ttnfv2", country: "IN" })));
    await assertFails(setDoc(doc(db(B), "profiles", B), profile(B, { lat: 28.6139, lng: 77.209 })));
    await assertFails(updateDoc(doc(db(B), "profiles", B), { lat: 12.97 }));
    await assertFails(setDoc(doc(db(B), "profiles", B), profile(B, { geohash: "ttnfv2xyz" })));
    await assertFails(setDoc(doc(db(B), "profiles", B), profile(B, { geohash: "ttnfa2" })));
    await assertFails(setDoc(doc(db(B), "profiles", B), profile(B, { country: "India" })));
    await assertSucceeds(updateDoc(doc(db(B), "profiles", B), { geohash: null, country: null }));
  });
  test("old exact coordinates may stay until re-saved, but can't be changed", async () => {
    await seed((f) => setDoc(doc(f, "profiles", D), profile(D, { lat: 1.5, lng: 2.5 })));
    await assertSucceeds(updateDoc(doc(db(D), "profiles", D), { lastActiveAt: 5 }));
    await assertFails(updateDoc(doc(db(D), "profiles", D), { lat: 1.6 }));
    await assertSucceeds(updateDoc(doc(db(D), "profiles", D), { lat: null, lng: null }));
  });
  test("hide distance / hide from people within 2 km: women only", async () => {
    await assertSucceeds(updateDoc(doc(db(B), "profiles", B), { hideDistance: true, hideNearby: true }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { hideDistance: true }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { hideNearby: true }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { hideDistance: false, hideNearby: false }));
    await assertFails(updateDoc(doc(db(B), "profiles", B), { hideNearby: "yes" }));
  });
});

describe("money data is server-only", () => {
  test("wallets / purchases / withdraw / support can't be written by clients", async () => {
    await assertFails(setDoc(doc(db(A), "wallets", A), { credits: 99999 }));
    await assertFails(setDoc(doc(db(B), "wallets", A), { credits: 99999 }));
    await assertFails(setDoc(doc(db(A), "wallets", A, "ledger", "x"), { amount: 1 }));
    await assertFails(setDoc(doc(db(A), "purchases", "p"), { uid: A }));
    await assertFails(setDoc(doc(db(A), "withdrawRequests", "w"), { userId: A }));
    await assertFails(setDoc(doc(db(A), "supportThreads", A), { x: 1 }));
  });
  test("own wallet readable, other wallet not; admin reads all", async () => {
    await seed((f) => setDoc(doc(f, "wallets", A), { credits: 5 }));
    await assertSucceeds(getDoc(doc(db(A), "wallets", A)));
    await assertFails(getDoc(doc(db(B), "wallets", A)));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "wallets", A)));
  });
});

// BUG-037: client-written wallet mirror with an append-only ledger.
describe("wallet mirror (BUG-037)", () => {
  const W = (o = {}) => ({
    credits: 0, freeTexts: 3, earningsBase: 0, creditsSpent: 0, creditsPurchased: 0, hasPlan: false,
    womanBonusGranted: false, foundingBonusGranted: false, dailyDay: "", dailyStreak: 0, claims: {},
    earnings: 0, withdrawable: 0, version: 1, lastCommit: "c1", lastPurchase: "", updatedAt: 1, ...o,
  });
  const delta = (version, credits, o = {}) => ({ type: "delta", version, commitId: "c", at: 1, credits, creditsPurchased: 0, creditsSpent: 0, earningsBase: 0, freeTexts: 0, ...o });
  function commit(fdb, uid, wallet, rows) {
    const b = writeBatch(fdb);
    for (const [id, data] of rows) b.set(doc(fdb, "wallets", uid, "ledger", id), data);
    b.set(doc(fdb, "wallets", uid), wallet);
    return b.commit();
  }
  const buy = (fdb, prev, token, version) => commit(fdb, A, W({ credits: prev + 100, creditsPurchased: 100 * (version - 1), hasPlan: true, version, lastPurchase: `p_${token}` }),
    [[`v${version}`, delta(version, 100)], [`p_${token}`, { type: "purchase", productId: "starter", credits: 100, version, at: 1 }]]);

  test("owner creates + updates with matching ledger rows; others can't", async () => {
    await assertSucceeds(commit(db(A), A, W({ credits: 5 }), [["v1", delta(1, 5)]]));
    await assertFails(commit(db(B), A, W({ credits: 5, version: 2 }), [["v2", delta(2, 0)]]));
    await assertSucceeds(buy(db(A), 5, "tok1", 2));
    await assertSucceeds(getDoc(doc(db(A), "wallets", A, "ledger", "p_tok1")));
    await assertFails(getDoc(doc(db(B), "wallets", A, "ledger", "p_tok1")));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "wallets", A, "ledger", "v2")));
  });
  test("task 107: bonusCredits / welcomeBonusGranted allowed, negative bonus refused", async () => {
    await assertSucceeds(commit(db(A), A, W({ credits: 500, bonusCredits: 500, welcomeBonusGranted: true }), [["v1", delta(1, 500)]]));
    await assertFails(commit(db(A), A, W({ credits: 500, bonusCredits: -1, version: 2 }), [["v2", delta(2, 0)]]));
  });
  test("refused: no ledger row, wrong delta, version skip, negative, unknown keys, reuse of a token", async () => {
    await assertSucceeds(commit(db(A), A, W({ credits: 5 }), [["v1", delta(1, 5)]]));
    await assertFails(setDoc(doc(db(A), "wallets", A), W({ credits: 900, version: 2 })));
    await assertFails(commit(db(A), A, W({ credits: 900, version: 2 }), [["v2", delta(2, 1)]]));
    await assertFails(commit(db(A), A, W({ credits: 5, version: 3 }), [["v3", delta(3, 0)]]));
    await assertFails(commit(db(A), A, W({ credits: -1, version: 2 }), [["v2", delta(2, -6)]]));
    await assertFails(commit(db(A), A, W({ credits: 5, version: 2, admin: true }), [["v2", delta(2, 0)]]));
    // More purchased credits without a new purchase row.
    await assertFails(commit(db(A), A, W({ credits: 105, creditsPurchased: 100, version: 2 }), [["v2", delta(2, 100)]]));
    await assertSucceeds(buy(db(A), 5, "tok1", 2));
    // Same token again: the row exists, create-only.
    await assertFails(buy(db(A), 105, "tok1", 3));
    await assertSucceeds(buy(db(A), 105, "tok2", 3));
  });
  test("BUG-039: pre-mirror purchases create once with p_legacy_<uid>, never on update", async () => {
    const leg = (uid, credits, version) => [`p_legacy_${uid}`, { type: "purchase", productId: "legacy", credits, version, at: 1 }];
    // Without the legacy row the create is refused (the bug); someone else's legacy id is refused.
    await assertFails(commit(db(A), A, W({ credits: 40, creditsPurchased: 40, hasPlan: true }), [["v1", delta(1, 40)]]));
    await assertFails(commit(db(A), A, W({ credits: 40, creditsPurchased: 40, hasPlan: true }), [["v1", delta(1, 40)], leg(B, 40, 1)]));
    // BUG-040: creditsPurchased must match the legacy row (+ the lastPurchase row).
    await assertFails(commit(db(A), A, W({ credits: 40, creditsPurchased: 1000000, hasPlan: true }), [["v1", delta(1, 40)], leg(A, 1, 1)]));
    await assertFails(commit(db(A), A, W({ credits: 60, creditsPurchased: 99, hasPlan: true, lastPurchase: "p_t0" }),
      [["v1", delta(1, 60)], leg(A, 40, 1), ["p_t0", { type: "purchase", productId: "starter", credits: 20, version: 1, at: 1 }]]));
    await assertSucceeds(commit(db(B), B, W({ credits: 60, creditsPurchased: 60, hasPlan: true, lastPurchase: "p_t0" }),
      [["v1", delta(1, 60)], leg(B, 40, 1), ["p_t0", { type: "purchase", productId: "starter", credits: 20, version: 1, at: 1 }]]));
    await assertSucceeds(commit(db(A), A, W({ credits: 40, creditsPurchased: 40, hasPlan: true }), [["v1", delta(1, 40)], leg(A, 40, 1)]));
    // Later increases can't use a legacy row again (exists, version != 1, or lastPurchase p_legacy_).
    await assertFails(commit(db(A), A, W({ credits: 140, creditsPurchased: 140, hasPlan: true, version: 2 }), [["v2", delta(2, 100)], leg(A, 100, 2)]));
    await assertFails(commit(db(A), A, W({ credits: 140, creditsPurchased: 140, hasPlan: true, version: 2, lastPurchase: `p_legacy_${A}` }), [["v2", delta(2, 100)]]));
    await assertFails(commit(db(A), A, W({ credits: 140, creditsPurchased: 140, hasPlan: true, version: 2, lastPurchase: "p_legacy_x" }), [["v2", delta(2, 100)], leg("x", 100, 2)]));
    await assertSucceeds(commit(db(A), A, W({ credits: 140, creditsPurchased: 140, hasPlan: true, version: 2, lastPurchase: "p_tokL" }),
      [["v2", delta(2, 100)], ["p_tokL", { type: "purchase", productId: "starter", credits: 100, version: 2, at: 1 }]]));
  });
  test("BUG-041: creditsPurchased rise must equal the lastPurchase row credits", async () => {
    const row = (credits, version) => ({ type: "purchase", productId: "starter", credits, version, at: 1 });
    // Create without legacy row: inflated rise refused, exact accepted.
    await assertFails(commit(db(A), A, W({ credits: 1, creditsPurchased: 500, hasPlan: true, lastPurchase: "p_c1" }), [["v1", delta(1, 1)], ["p_c1", row(1, 1)]]));
    await assertSucceeds(commit(db(A), A, W({ credits: 10, creditsPurchased: 10, hasPlan: true, lastPurchase: "p_c1" }), [["v1", delta(1, 10)], ["p_c1", row(10, 1)]]));
    // Update: inflated rise refused, exact rise accepted.
    await assertFails(commit(db(A), A, W({ credits: 11, creditsPurchased: 1000, hasPlan: true, version: 2, lastPurchase: "p_x" }), [["v2", delta(2, 1)], ["p_x", row(1, 2)]]));
    await assertSucceeds(commit(db(A), A, W({ credits: 40, creditsPurchased: 40, hasPlan: true, version: 2, lastPurchase: "p_x" }), [["v2", delta(2, 30)], ["p_x", row(30, 2)]]));
  });
  test("ledger is append-only", async () => {
    await assertSucceeds(commit(db(A), A, W({ credits: 5 }), [["v1", delta(1, 5)]]));
    await assertFails(updateDoc(doc(db(A), "wallets", A, "ledger", "v1"), { credits: 500 }));
    await assertFails(deleteDoc(doc(db(A), "wallets", A, "ledger", "v1")));
    await assertFails(deleteDoc(doc(db(A), "wallets", A)));
    // A loose ledger row without the wallet change.
    await assertFails(setDoc(doc(db(A), "wallets", A, "ledger", "v9"), delta(9, 1)));
  });
});

describe("conversations + messages (BUG-017)", () => {
  test("only the receiving admin can waive their own chat, and ordinary sends preserve it", async () => {
    const ref = (uid, admin = false) => doc(db(uid, { admin }), "conversations", CONV);
    const waiver = { freeChatMessage: "m1" };
    await assertSucceeds(sendBatch(db(A), A, B));
    await assertFails(updateDoc(ref(B), waiver));
    await assertFails(updateDoc(ref(C, true), waiver));
    await assertFails(updateDoc(ref(A, true), waiver));
    await assertFails(updateDoc(ref(B, true), { freeChatMessage: "missing" }));
    await assertFails(updateDoc(ref(B, true), { ...waiver, lastBody: "changed" }));
    await assertSucceeds(updateDoc(ref(B, true), waiver));
    await assertSucceeds(sendBatch(db(A), A, B, { id: "m2" }));
    await assertFails(updateDoc(ref(A), { freeChatMessage: deleteField(), lastSender: A }));
  });
  test("members can send and read; others can't read", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    await assertSucceeds(getDoc(doc(db(B), "conversations", CONV)));
    await assertSucceeds(getDoc(doc(db(B), "conversations", CONV, "messages", "m1")));
    await assertFails(getDoc(doc(db(C), "conversations", CONV)));
    await assertFails(getDoc(doc(db(C), "conversations", CONV, "messages", "m1")));
  });
  test("sender must be the signed-in user", async () => {
    await assertFails(sendBatch(db(A), A, B, { senderUid: B }));
  });
  test("outsider can't write into someone else's conversation", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    const f = db(C);
    await assertFails(setDoc(doc(f, "conversations", CONV, "messages", "x"), {
      senderUid: C, body: "spam", kind: "text", payload: null, createdAt: Date.now(),
    }));
  });
  test("message size cap and kinds", async () => {
    await assertFails(sendBatch(db(A), A, B, { body: "x".repeat(2001) }));
    await assertFails(sendBatch(db(A), A, B, { kind: "photo" }));
    await assertSucceeds(sendBatch(db(A), A, B, { kind: "gift", body: "Rose", payload: "rose" }));
  });
  test("messages can't be edited or deleted", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    const ref = doc(db(A), "conversations", CONV, "messages", "m1");
    await assertFails(updateDoc(ref, { body: "changed" }));
    await assertFails(deleteDoc(ref));
  });
  test("refused when blocked, either way", async () => {
    await seed((f) => setDoc(doc(f, "blocks", B, "blocked", A), { by: B, peer: A, blockedAt: 1 }));
    await assertFails(sendBatch(db(A), A, B));
    await assertFails(sendBatch(db(B), B, A, { id: "m2" }));
  });
  test("mark read: only my own unread counter", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    await assertSucceeds(updateDoc(doc(db(B), "conversations", CONV), { [`unread.${B}`]: 0 }));
    await assertFails(updateDoc(doc(db(B), "conversations", CONV), { [`unread.${A}`]: 5 }));
  });
});

describe("blocks", () => {
  test("blocker owns the list; blocked person can read the doc about them", async () => {
    await assertSucceeds(setDoc(doc(db(A), "blocks", A, "blocked", B), { by: A, peer: B, blockedAt: 1 }));
    await assertFails(setDoc(doc(db(C), "blocks", A, "blocked", C), { by: C, peer: C, blockedAt: 1 }));
    await assertSucceeds(getDoc(doc(db(B), "blocks", A, "blocked", B)));
    await assertFails(getDoc(doc(db(C), "blocks", A, "blocked", B)));
    await assertFails(deleteDoc(doc(db(B), "blocks", A, "blocked", B)));
    await assertSucceeds(deleteDoc(doc(db(A), "blocks", A, "blocked", B)));
  });
});

describe("reports + call ratings", () => {
  const report = (uid, extra = {}) => ({
    reporterUid: uid, peerId: B, reason: "spam", details: "x", status: "open", createdAt: 1, ...extra,
  });
  test("anyone signed in can report; only admin reads / resolves", async () => {
    await assertSucceeds(setDoc(doc(db(A), "reports", "r1"), report(A)));
    await assertFails(setDoc(doc(db(A), "reports", "r2"), report(B)));
    await assertFails(setDoc(doc(db(A), "reports", "r3"), report(A, { reason: "boring" })));
    await assertFails(setDoc(doc(db(A), "reports", "r4"), report(A, { details: "x".repeat(1001) })));
    await assertFails(getDoc(doc(db(A), "reports", "r1")));
    const admin = db(C, { admin: true });
    await assertSucceeds(getDoc(doc(admin, "reports", "r1")));
    await assertSucceeds(updateDoc(doc(admin, "reports", "r1"), { status: "resolved" }));
    await assertFails(updateDoc(doc(admin, "reports", "r1"), { details: "edited" }));
  });
  test("call ratings: 1-5 stars, rater = me, admin-only read", async () => {
    const r = (extra = {}) => ({ raterUid: A, stars: 4, comment: "", createdAt: 1, ...extra });
    await assertSucceeds(addDoc(collection(db(A), "callRatings"), r()));
    await assertFails(addDoc(collection(db(A), "callRatings"), r({ stars: 6 })));
    await assertFails(addDoc(collection(db(A), "callRatings"), r({ raterUid: B })));
    await assertSucceeds(setDoc(doc(db(A), "callRatings", "k"), r()));
    await assertFails(getDoc(doc(db(A), "callRatings", "k")));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "callRatings", "k")));
  });
});

describe("calls (WebRTC signaling)", () => {
  const call = (extra = {}) => ({ callerUid: A, calleeUid: B, callerName: "A", kind: "video", status: "ringing", ...extra });
  test("caller creates, both read, outsiders can't", async () => {
    await assertSucceeds(setDoc(doc(db(A), "calls", "c1"), call()));
    await assertFails(setDoc(doc(db(A), "calls", "c2"), call({ callerUid: C })));
    await assertFails(setDoc(doc(db(A), "calls", "c3"), call({ kind: "screen" })));
    await assertSucceeds(getDoc(doc(db(B), "calls", "c1")));
    await assertFails(getDoc(doc(db(C), "calls", "c1")));
  });
  test("callee answers; nobody swaps the people on the call", async () => {
    await assertSucceeds(setDoc(doc(db(A), "calls", "c1"), call()));
    await assertSucceeds(updateDoc(doc(db(B), "calls", "c1"), { status: "answered" }));
    await assertFails(updateDoc(doc(db(B), "calls", "c1"), { calleeUid: C }));
    await assertFails(updateDoc(doc(db(C), "calls", "c1"), { status: "ended" }));
  });
  test("ICE candidates: only people on the call", async () => {
    await assertSucceeds(setDoc(doc(db(A), "calls", "c1"), call()));
    await assertSucceeds(addDoc(collection(db(A), "calls", "c1", "callerCandidates"), { c: 1 }));
    await assertFails(addDoc(collection(db(C), "calls", "c1", "callerCandidates"), { c: 1 }));
    await assertFails(addDoc(collection(db(A), "calls", "c1", "otherSide"), { c: 1 }));
  });
  test("no calls when blocked, either way", async () => {
    await seed((f) => setDoc(doc(f, "blocks", B, "blocked", A), { by: B, peer: A, blockedAt: 1 }));
    await assertFails(setDoc(doc(db(A), "calls", "c1"), call()));
    await assertFails(setDoc(doc(db(B), "calls", "c2"), call({ callerUid: B, calleeUid: A })));
  });
});

describe("batch 3: men <-> women only (task 20)", () => {
  test("man-man and woman-woman chats are refused, man-woman works", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    await assertFails(sendBatch(db(A), A, C));
    await assertFails(sendBatch(db(B), B, D));
  });
  test("same-side calls are refused", async () => {
    const call = (callee) => ({ callerUid: A, calleeUid: callee, callerName: "A", kind: "audio", status: "ringing" });
    await assertSucceeds(setDoc(doc(db(A), "calls", "k1"), call(B)));
    await assertFails(setDoc(doc(db(A), "calls", "k2"), call(C)));
  });
  test("no chat with someone without a profile", async () => {
    await assertFails(sendBatch(db(A), A, "uidNobody"));
  });
  test("a gift sent into an existing man-man conversation is refused", async () => {
    const id = [A, C].sort().join("_");
    await seed((f) => setDoc(doc(f, "conversations", id), { members: [A, C].sort(), lastBody: "", lastAt: 1, lastSender: A, unread: {} }));
    await assertFails(sendBatch(db(A), A, C, { kind: "gift", body: "Rose", payload: "rose" }));
  });
});

describe("batch 3: admin-only profile fields (tasks 27-29)", () => {
  test("owner can't give themselves Star, unban, or clear a selfie warning", async () => {
    await assertFails(updateDoc(doc(db(A), "profiles", A), { star: true }));
    await assertFails(setDoc(doc(db("uidNew"), "profiles", "uidNew"), profile("uidNew", { banned: false })));
    await seed((f) => updateDoc(doc(f, "profiles", B), { banned: true, selfieReview: "warned", selfieWarnAt: 1 }));
    await assertFails(updateDoc(doc(db(B), "profiles", B), { banned: false }));
    await assertFails(updateDoc(doc(db(B), "profiles", B), { selfieReview: "ok" }));
    await assertSucceeds(updateDoc(doc(db(B), "profiles", B), { bio: "still fine" }));
  });
  test("admin may change only the admin fields", async () => {
    const admin = db(C, { admin: true });
    await assertSucceeds(updateDoc(doc(admin, "profiles", B), { star: true }));
    await assertSucceeds(updateDoc(doc(admin, "profiles", B), { banned: true, bannedReason: "x" }));
    await assertFails(updateDoc(doc(admin, "profiles", B), { bio: "edited by admin" }));
  });
  test("badge values", async () => {
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { badge: "gold" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { badge: "platinum" }));
  });
  test("admin block-from-users: admin writes it, the user can't lift it", async () => {
    const admin = db(C, { admin: true });
    await assertSucceeds(setDoc(doc(admin, "blocks", B, "blocked", A), { by: "admin", peer: A, blockedAt: 1 }));
    await assertFails(deleteDoc(doc(db(B), "blocks", B, "blocked", A)));
    await assertFails(sendBatch(db(A), A, B));
    await assertFails(setDoc(doc(db(D), "blocks", D, "blocked", A), { by: "admin", peer: A, blockedAt: 1 }));
  });
});

describe("batch 3: spend ledger (task 24)", () => {
  const row = (extra = {}) => ({ spenderUid: A, receiverUid: B, kind: "gift", tokens: 8, share: 0.8, createdAt: 1, ...extra });
  test("spender creates; receiver reads but can't write; others can't read", async () => {
    await assertSucceeds(setDoc(doc(db(A), "spendLedger", "e1"), row()));
    await assertSucceeds(getDoc(doc(db(B), "spendLedger", "e1")));
    await assertFails(getDoc(doc(db(C), "spendLedger", "e1")));
    await assertFails(updateDoc(doc(db(B), "spendLedger", "e1"), { tokens: 999 }));
    await assertFails(deleteDoc(doc(db(B), "spendLedger", "e1")));
    await assertFails(setDoc(doc(db(B), "spendLedger", "e2"), row()));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "spendLedger", "e1")));
  });
  test("share can't be more than 10%, kinds and sizes are checked", async () => {
    await assertFails(setDoc(doc(db(A), "spendLedger", "e3"), row({ share: 5 })));
    await assertFails(setDoc(doc(db(A), "spendLedger", "e4"), row({ kind: "bonus" })));
    await assertFails(setDoc(doc(db(A), "spendLedger", "e5"), row({ tokens: 0 })));
    await assertFails(setDoc(doc(db(A), "spendLedger", "e6"), row({ receiverUid: A })));
  });
});

describe("batch 3: selfies (task 29)", () => {
  const img = "data:image/jpeg;base64,AAAA";
  test("owner writes a camera image; only owner and admin read", async () => {
    await assertSucceeds(setDoc(doc(db(A), "selfies", A), { data: img, pose: "Touch your nose", at: 1 }));
    await assertFails(setDoc(doc(db(A), "selfies", A), { data: "https://x/y.png", pose: "p", at: 1 }));
    await assertFails(setDoc(doc(db(B), "selfies", A), { data: img, pose: "p", at: 1 }));
    await assertFails(getDoc(doc(db(B), "selfies", A)));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "selfies", A)));
  });
});

describe("task 50: founding members counter", () => {
  const claim = (fdb, uid, n, count = n) => {
    const b = writeBatch(fdb);
    b.set(doc(fdb, "meta", "founding"), { count });
    b.set(doc(fdb, "foundingMembers", uid), { n, createdAt: 1 });
    return b.commit();
  };
  test("first and next members take one place each, with matching numbers", async () => {
    await assertSucceeds(claim(db(A), A, 1));
    await assertSucceeds(claim(db(B), B, 2));
    await assertSucceeds(getDoc(doc(db(C), "meta", "founding")));
    await assertSucceeds(getDoc(doc(db(C), "foundingMembers", A)));
    await assertFails(getDoc(doc(db(null), "meta", "founding")));
  });
  test("no skipping, no second place, no editing, no place for someone else", async () => {
    await assertFails(claim(db(A), A, 5)); // must start at 1
    await assertSucceeds(claim(db(A), A, 1));
    await assertFails(claim(db(A), A, 2)); // already has a place
    await assertFails(claim(db(B), B, 3)); // skips a number
    await assertFails(claim(db(B), B, 2, 3)); // counter and number differ
    await assertFails(claim(db(B), C, 2)); // for another user
    await assertFails(setDoc(doc(db(B), "meta", "founding"), { count: 2 })); // counter alone
    await assertFails(setDoc(doc(db(B), "foundingMembers", B), { n: 2, createdAt: 1 })); // row alone
    await assertFails(updateDoc(doc(db(A), "foundingMembers", A), { n: 7 }));
    await assertFails(deleteDoc(doc(db(A), "foundingMembers", A)));
    await assertFails(deleteDoc(doc(db(A), "meta", "founding")));
  });
  test("BUG-036: creditsGranted set once by the owner, never back", async () => {
    await assertSucceeds(claim(db(A), A, 1)); // old row without the flag
    await assertFails(updateDoc(doc(db(B), "foundingMembers", A), { creditsGranted: true }));
    await assertFails(updateDoc(doc(db(A), "foundingMembers", A), { creditsGranted: "yes" }));
    await assertSucceeds(updateDoc(doc(db(A), "foundingMembers", A), { creditsGranted: true }));
    await assertFails(updateDoc(doc(db(A), "foundingMembers", A), { creditsGranted: false }));
    await assertFails(updateDoc(doc(db(A), "foundingMembers", A), { creditsGranted: true, n: 1 }));
    const fb = db(B);
    const b = writeBatch(fb);
    b.set(doc(fb, "meta", "founding"), { count: 2 });
    b.set(doc(fb, "foundingMembers", B), { n: 2, createdAt: 1, creditsGranted: false });
    await assertFails(b.commit()); // created with false
    const b2 = writeBatch(fb);
    b2.set(doc(fb, "meta", "founding"), { count: 2 });
    b2.set(doc(fb, "foundingMembers", B), { n: 2, createdAt: 1, creditsGranted: true });
    await assertSucceeds(b2.commit());
    await assertFails(updateDoc(doc(db(B), "foundingMembers", B), { creditsGranted: true })); // already set
  });
  test("needs a profile and stops at 500", async () => {
    await assertFails(claim(db("noProfile"), "noProfile", 1));
    await seed(async (f) => setDoc(doc(f, "meta", "founding"), { count: 500 }));
    await assertFails(claim(db(A), A, 501));
  });
  test("Founding member profile flag only with a place", async () => {
    await assertFails(updateDoc(doc(db(C), "profiles", C), { foundingMember: true }));
    await assertSucceeds(claim(db(C), C, 1));
    await assertSucceeds(updateDoc(doc(db(C), "profiles", C), { foundingMember: true }));
  });
});

describe("task 107: welcome bonus row", () => {
  test("owner creates it once; nobody edits, deletes or reads someone else's", async () => {
    await assertFails(setDoc(doc(db(B), "welcomeBonus", A), { createdAt: 1 }));
    await assertFails(setDoc(doc(db(A), "welcomeBonus", A), { createdAt: 1, credits: 500 }));
    await assertSucceeds(setDoc(doc(db(A), "welcomeBonus", A), { createdAt: 1 }));
    await assertSucceeds(getDoc(doc(db(A), "welcomeBonus", A)));
    await assertFails(getDoc(doc(db(B), "welcomeBonus", A)));
    await assertFails(setDoc(doc(db(A), "welcomeBonus", A), { createdAt: 2 }));
    await assertFails(deleteDoc(doc(db(A), "welcomeBonus", A)));
  });
});

describe("task 46: shared profile links", () => {
  const CODE = "AbCdEf2345";
  const CODE2 = "ZyXwVu6789";
  const publish = (fdb, uid, code, owner = uid) => {
    const b = writeBatch(fdb);
    b.set(doc(fdb, "shareLinks", code), { uid: owner, createdAt: Date.now() });
    b.set(doc(fdb, "profiles", uid), { shareCode: code }, { merge: true });
    return b.commit();
  };
  test("owner publishes a code with their profile; others can open it but not list", async () => {
    await assertSucceeds(publish(db(A), A, CODE));
    await assertSucceeds(getDoc(doc(db(B), "shareLinks", CODE)));
    await assertFails(getDoc(doc(db(null), "shareLinks", CODE)));
    const { getDocs } = await import("firebase/firestore");
    await assertFails(getDocs(collection(db(B), "shareLinks")));
    // Later profile saves keep the code without touching shareLinks.
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { bio: "new", shareCode: CODE }));
  });
  test("can't claim a link for someone else, a bad code, extra fields, or a code without its link", async () => {
    await assertFails(publish(db(A), A, CODE, B));
    await assertFails(setDoc(doc(db(A), "shareLinks", CODE), { uid: B, createdAt: 1 }));
    await assertFails(setDoc(doc(db(A), "shareLinks", "short"), { uid: A, createdAt: 1 }));
    await assertFails(setDoc(doc(db(A), "shareLinks", CODE), { uid: A, createdAt: 1, age: 25 }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { shareCode: CODE }));
    // B's link can't be pointed at by A's profile.
    await assertSucceeds(publish(db(B), B, CODE2));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { shareCode: CODE2 }));
  });
  test("reset: owner deletes the old link, nobody else can; links can't be edited", async () => {
    await assertSucceeds(publish(db(A), A, CODE));
    await assertFails(deleteDoc(doc(db(B), "shareLinks", CODE)));
    await assertFails(updateDoc(doc(db(A), "shareLinks", CODE), { createdAt: 2 }));
    await assertSucceeds(publish(db(A), A, CODE2));
    await assertSucceeds(deleteDoc(doc(db(A), "shareLinks", CODE)));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { shareCode: null }));
  });
});

describe("task 38: agreements audit log", () => {
  const row = { kind: "signup", version: "2026-12-04", at: serverTimestamp(), clientAt: Date.now() };
  test("owner appends; others can't; nobody edits or deletes", async () => {
    const ref = doc(db(A), "agreements", A, "events", "e1");
    await assertSucceeds(setDoc(ref, row));
    await assertSucceeds(addDoc(collection(db(A), "agreements", A, "events"), { ...row, kind: "purchase" }));
    await assertFails(setDoc(doc(db(B), "agreements", A, "events", "e2"), row));
    await assertFails(setDoc(doc(db(A), "agreements", A, "events", "e3"), { ...row, kind: "other" }));
    await assertFails(setDoc(doc(db(A), "agreements", A, "events", "e4"), { ...row, extra: 1 }));
    await assertFails(updateDoc(ref, { version: "x" }));
    await assertFails(deleteDoc(ref));
    await assertSucceeds(getDoc(ref));
    await assertFails(getDoc(doc(db(B), "agreements", A, "events", "e1")));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "agreements", A, "events", "e1")));
  });
  test("at must be the server time; clientAt (any device clock) is unchecked", async () => {
    await assertFails(setDoc(doc(db(A), "agreements", A, "events", "t1"), { ...row, at: 1 }));
    await assertFails(setDoc(doc(db(A), "agreements", A, "events", "t2"), { ...row, at: Date.now() }));
    await assertSucceeds(setDoc(doc(db(A), "agreements", A, "events", "t3"), { ...row, clientAt: 1 }));
    await assertSucceeds(setDoc(doc(db(A), "agreements", A, "events", "t4"), { kind: "signup", version: "v", at: serverTimestamp() }));
    await assertFails(setDoc(doc(db(A), "agreements", A, "events", "t5"), { ...row, clientAt: "x" }));
  });
});

describe("task 44: bad-word list config/badWords", () => {
  const list = { add: ["extraword"], allow: ["kutta"], updatedAt: 1 };
  test("admin writes, signed-in users read, others can't write", async () => {
    const adminRef = doc(db(C, { admin: true }), "config", "badWords");
    await assertSucceeds(setDoc(adminRef, list));
    await assertSucceeds(updateDoc(adminRef, { add: ["a", "b"], updatedAt: 2 }));
    await assertFails(setDoc(adminRef, { ...list, extra: 1 }));
    await assertFails(setDoc(adminRef, { ...list, add: "notalist" }));
    await assertSucceeds(getDoc(doc(db(A), "config", "badWords")));
    await assertFails(getDoc(doc(db(null), "config", "badWords")));
    await assertFails(setDoc(doc(db(A), "config", "badWords"), list));
    await assertFails(updateDoc(doc(db(A), "config", "badWords"), { add: [] }));
    await assertFails(deleteDoc(doc(db(A), "config", "badWords")));
    await assertFails(setDoc(doc(db(C, { admin: true }), "config", "other"), { a: 1 }));
  });
});

describe("everything else is closed", () => {
  test("unknown collections", async () => {
    await assertFails(setDoc(doc(db(A), "anything", "x"), { a: 1 }));
    await assertFails(getDoc(doc(db(A, { admin: true }), "anything", "x")));
  });
});

describe("task 76: tic-tac-toe games", () => {
  const E = ["", "", "", "", "", "", "", "", ""];
  const invite = (by, extra = {}) => ({
    players: PAIR, inviter: by, status: "invited", invitedAt: Date.now(), board: E, cell: -1,
    turn: by, winner: null, moves: 0, presence: { [by]: { s: "playing", at: Date.now() } }, updatedAt: Date.now(), ...extra,
  });
  const g = (uid) => doc(db(uid), "games", CONV);
  const playing = (board, turn, moves) => seed((f) => setDoc(doc(f, "games", CONV), { ...invite(A), status: "playing", board, turn, moves }));
  const move = (uid, board, cell, extra = {}) =>
    updateDoc(g(uid), { board, cell, turn: uid === A ? B : A, moves: board.filter((c) => c).length, status: "playing", winner: null, updatedAt: Date.now(), ...extra });

  test("invite: only a player, sorted id, fresh board; outsiders can't read", async () => {
    await assertFails(setDoc(doc(db(C), "games", CONV), invite(C)));
    await assertFails(setDoc(g(A), invite(A, { board: ["X", "", "", "", "", "", "", "", ""] })));
    await assertFails(setDoc(g(A), invite(B)));
    await assertFails(setDoc(g(A), invite(A, { invitedAt: Date.now() - 3600_000 })));
    await assertSucceeds(setDoc(g(A), invite(A)));
    await assertSucceeds(getDoc(g(B)));
    await assertFails(getDoc(doc(db(C), "games", CONV)));
  });
  test("blocked pair can't invite", async () => {
    await seed((f) => setDoc(doc(f, "blocks", B, "blocked", A), { at: 1 }));
    await assertFails(setDoc(g(A), invite(A)));
  });
  test("accept only by the invitee within 10 min; decline", async () => {
    await seed((f) => setDoc(doc(f, "games", CONV), invite(A)));
    await assertFails(updateDoc(g(A), { status: "playing" }));
    await assertFails(updateDoc(g(B), { status: "playing", turn: B }));
    await assertSucceeds(updateDoc(g(B), { status: "playing", [`presence.${B}`]: { s: "playing", at: Date.now() } }));
    await seed((f) => setDoc(doc(f, "games", CONV), invite(A, { invitedAt: Date.now() - 11 * 60_000 })));
    await assertFails(updateDoc(g(B), { status: "playing" }));
    await seed((f) => setDoc(doc(f, "games", CONV), invite(A)));
    await assertSucceeds(updateDoc(g(B), { status: "declined", updatedAt: Date.now() }));
  });
  test("moves: own turn, empty cell, own mark, one cell only", async () => {
    await playing(E, A, 0);
    await assertFails(move(B, ["", "", "", "", "O", "", "", "", ""], 4)); // not B's turn
    await assertFails(move(A, ["", "", "", "", "O", "", "", "", ""], 4)); // wrong mark
    await assertFails(move(A, ["X", "", "", "", "X", "", "", "", ""], 4)); // two cells
    await assertFails(move(A, ["", "", "", "", "X", "", "", "", ""], 9));
    await assertFails(move(A, ["", "", "", "", "X", "", "", "", ""], 4, { turn: A }));
    await assertSucceeds(move(A, ["", "", "", "", "X", "", "", "", ""], 4));
    await assertFails(move(B, ["", "", "", "", "O", "", "", "", ""], 4)); // taken
    await assertFails(updateDoc(doc(db(C), "games", CONV), { status: "draw" }));
  });
  test("win/draw must match the board", async () => {
    const pre = ["X", "X", "", "O", "O", "", "", "", ""];
    const win = ["X", "X", "X", "O", "O", "", "", "", ""];
    await playing(pre, A, 4);
    await assertFails(move(A, win, 2)); // claims playing although won
    await assertFails(move(A, win, 2, { status: "won", winner: B }));
    await assertSucceeds(move(A, win, 2, { status: "won", winner: A }));
    await assertFails(move(B, ["X", "X", "X", "O", "O", "O", "", "", ""], 5)); // game over
    const almost = ["X", "O", "X", "X", "O", "O", "O", "X", ""];
    await playing(almost, A, 8);
    await assertFails(move(A, ["X", "O", "X", "X", "O", "O", "O", "X", "X"], 8, { status: "won", winner: A }));
    await assertSucceeds(move(A, ["X", "O", "X", "X", "O", "O", "O", "X", "X"], 8, { status: "draw" }));
    // rematch after the end, then delete by a player only
    await assertSucceeds(setDoc(g(B), invite(B)));
    await assertFails(deleteDoc(doc(db(C), "games", CONV)));
    await assertSucceeds(deleteDoc(g(A)));
  });
  test("presence: only my own entry; no re-invite over a running game", async () => {
    await playing(E, A, 0);
    await assertSucceeds(updateDoc(g(B), { [`presence.${B}`]: { s: "paused", at: Date.now() } }));
    await assertFails(updateDoc(g(B), { [`presence.${A}`]: { s: "paused", at: Date.now() } }));
    await assertFails(setDoc(g(B), invite(B)));
  });
});

describe("task 54: board games", () => {
  const invite = (by, extra = {}) => ({
    players: PAIR, inviter: by, kind: "snakes", status: "invited", invitedAt: Date.now(), state: '{"pos":[0,0],"last":null}',
    turn: by, winner: null, moves: 0, lastMoveAt: Date.now(), contact: false,
    presence: { [by]: { s: "playing", at: Date.now() } }, updatedAt: Date.now(), ...extra,
  });
  const g = (uid) => doc(db(uid), "boardGames", CONV);
  const playing = (extra = {}) => seed((f) => setDoc(doc(f, "boardGames", CONV), { ...invite(A), status: "playing", ...extra }));
  const move = (uid, extra = {}) =>
    updateDoc(g(uid), { state: '{"pos":[3,0]}', turn: uid === A ? B : A, moves: 1, status: "playing", winner: null, lastMoveAt: Date.now(), updatedAt: Date.now(), ...extra });

  test("invite: players only, known game, fresh, contact flag must be true to the link", async () => {
    await assertFails(setDoc(doc(db(C), "boardGames", CONV), invite(C)));
    await assertFails(setDoc(g(A), invite(A, { kind: "poker" })));
    await assertFails(setDoc(g(A), invite(A, { moves: 3 })));
    await assertFails(setDoc(g(A), invite(B)));
    await assertFails(setDoc(g(A), invite(A, { contact: true }))); // not contacts
    await assertFails(setDoc(g(A), invite(A, { state: "x".repeat(4001) })));
    await assertSucceeds(setDoc(g(A), invite(A)));
    await assertSucceeds(getDoc(g(B)));
    await assertFails(getDoc(doc(db(C), "boardGames", CONV)));
  });
  test("contacts (any gender) set contact true; blocked pair can't invite", async () => {
    const AC = [A, C].sort();
    const id = AC.join("_");
    await assertFails(setDoc(doc(db(A), "boardGames", id), { ...invite(A), players: AC })); // man-man strangers
    await seed((f) => setDoc(doc(f, "contactLinks", id), { members: AC, from: A, to: C, status: "accepted" }));
    await assertFails(setDoc(doc(db(A), "boardGames", id), { ...invite(A), players: AC }));
    await assertSucceeds(setDoc(doc(db(A), "boardGames", id), { ...invite(A), players: AC, contact: true }));
    await seed((f) => setDoc(doc(f, "blocks", B, "blocked", A), { at: 1 }));
    await assertFails(setDoc(g(A), invite(A)));
  });
  test("accept by the invitee in 10 min; decline", async () => {
    await seed((f) => setDoc(doc(f, "boardGames", CONV), invite(A)));
    await assertFails(updateDoc(g(A), { status: "playing" }));
    await assertFails(updateDoc(g(B), { status: "playing", turn: B }));
    await assertSucceeds(updateDoc(g(B), { status: "playing", lastMoveAt: Date.now(), [`presence.${B}`]: { s: "playing", at: Date.now() } }));
    await seed((f) => setDoc(doc(f, "boardGames", CONV), invite(A, { invitedAt: Date.now() - 11 * 60_000 })));
    await assertFails(updateDoc(g(B), { status: "playing" }));
    await seed((f) => setDoc(doc(f, "boardGames", CONV), invite(A)));
    await assertSucceeds(updateDoc(g(B), { status: "declined", updatedAt: Date.now() }));
  });
  test("moves: own turn, counter +1, only a win for the mover", async () => {
    await playing();
    await assertFails(move(B));
    await assertFails(move(A, { moves: 2 }));
    await assertFails(move(A, { kind: "chess" }));
    await assertFails(move(A, { status: "won", winner: B }));
    await assertFails(move(A, { turn: C }));
    await assertFails(move(A, { lastMoveAt: Date.now() - 3600_000 }));
    await assertSucceeds(move(A, { turn: A })); // extra turn (a 6)
    await assertSucceeds(updateDoc(g(A), { state: "{}", turn: B, moves: 2, status: "won", winner: A, lastMoveAt: Date.now(), updatedAt: Date.now() }));
    await assertFails(updateDoc(g(B), { state: "{}", turn: A, moves: 3, status: "playing", winner: null, lastMoveAt: Date.now(), updatedAt: Date.now() }));
    await assertSucceeds(setDoc(g(B), invite(B))); // rematch
    await assertFails(deleteDoc(doc(db(C), "boardGames", CONV)));
    await assertSucceeds(deleteDoc(g(A)));
  });
  test("vc19 snakes: extra turn after a ladder; timeout pass by the other player only after 25 s", async () => {
    const pass = (uid, extra = {}) => updateDoc(g(uid), { state: '{"pos":[0,0]}', turn: uid, moves: 1, lastMoveAt: Date.now(), updatedAt: Date.now(), ...extra });
    await playing();
    await assertSucceeds(move(A, { turn: A })); // ladder: A rolls again
    await playing({ lastMoveAt: Date.now() - 10_000 });
    await assertFails(pass(B)); // too early
    await playing({ lastMoveAt: Date.now() - 31_000 });
    await assertFails(pass(B, { turn: A }));
    await assertFails(pass(B, { moves: 2 }));
    await assertFails(pass(B, { status: "won", winner: B }));
    await assertFails(pass(C));
    await playing({ lastMoveAt: Date.now() - 31_000, kind: "chess" });
    await assertFails(pass(B));
    await playing({ lastMoveAt: Date.now() - 31_000 });
    await assertSucceeds(pass(B));
    // own phone passes at 8 s: a normal move
    await playing();
    await assertSucceeds(move(A));
  });
  test("give up: the other player wins", async () => {
    await playing();
    await assertFails(updateDoc(g(B), { status: "won", winner: B, updatedAt: Date.now() }));
    await assertSucceeds(updateDoc(g(B), { status: "won", winner: A, updatedAt: Date.now() }));
  });
  test("3-day limit: strangers draw after 3 days, contacts never", async () => {
    const old = Date.now() - 3 * 24 * 3600_000 - 60_000;
    await playing({ lastMoveAt: Date.now() - 2 * 24 * 3600_000 });
    await assertFails(updateDoc(g(B), { status: "draw", updatedAt: Date.now() }));
    await playing({ lastMoveAt: old });
    await assertSucceeds(updateDoc(g(B), { status: "draw", updatedAt: Date.now() }));
    await playing({ lastMoveAt: old, contact: true });
    await assertFails(updateDoc(g(B), { status: "draw", updatedAt: Date.now() }));
    // the late player can still move in a contact game
    await assertSucceeds(move(A));
  });
  test("presence: only my own entry; no re-invite over a running game", async () => {
    await playing();
    await assertSucceeds(updateDoc(g(B), { [`presence.${B}`]: { s: "paused", at: Date.now() } }));
    await assertFails(updateDoc(g(B), { [`presence.${A}`]: { s: "paused", at: Date.now() } }));
    await assertFails(setDoc(g(B), invite(B)));
  });
});

describe("task 84: locked extra photos + photo review queue", () => {
  const item = (id) => ({ id, data: "data:image/jpeg;base64,AAAA" });
  test("extra photos: owner writes <= 4, others read only with an allow row", async () => {
    await assertSucceeds(setDoc(doc(db(B), "profiles", B, "extras", "photos"), { items: [item("a"), item("b")], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extras", "photos"), { items: [1, 2, 3, 4, 5].map((n) => item(`x${n}`)), updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extras", "other"), { items: [], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(A), "profiles", B, "extras", "photos"), { items: [], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extras", "photos"), { items: [], secret: 1 }));
    // Locked by default.
    await assertFails(getDoc(doc(db(A), "profiles", B, "extras", "photos")));
    await assertSucceeds(getDoc(doc(db(B), "profiles", B, "extras", "photos")));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "profiles", B, "extras", "photos")));
    // B allows A: A can read, C still can't.
    await assertSucceeds(setDoc(doc(db(B), "profiles", B, "extraAccess", A), { at: Date.now() }));
    await assertSucceeds(getDoc(doc(db(A), "profiles", B, "extras", "photos")));
    await assertFails(getDoc(doc(db(C), "profiles", B, "extras", "photos")));
    // B locks again.
    await assertSucceeds(deleteDoc(doc(db(B), "profiles", B, "extraAccess", A)));
    await assertFails(getDoc(doc(db(A), "profiles", B, "extras", "photos")));
  });
  test("task 84b: extrasPublic on the profile shows extras to every signed-in user", async () => {
    await seed(async (f) => {
      await setDoc(doc(f, "profiles", B), { displayName: "B", gender: "woman" });
      await setDoc(doc(f, "profiles", B, "extras", "photos"), { items: [item("a")], updatedAt: 1 });
    });
    await assertFails(getDoc(doc(db(C), "profiles", B, "extras", "photos")));
    await seed((f) => setDoc(doc(f, "profiles", B), { displayName: "B", gender: "woman", extrasPublic: true }));
    await assertSucceeds(getDoc(doc(db(C), "profiles", B, "extras", "photos")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "profiles", B, "extras", "photos")));
  });
  test("task 99b: shown extras (extras/public) readable by signed-in users, hidden ones stay locked", async () => {
    await seed((f) => setDoc(doc(f, "profiles", B), { displayName: "B", gender: "woman" }));
    await assertSucceeds(setDoc(doc(db(B), "profiles", B, "extras", "public"), { items: [item("a")], updatedAt: 1 }));
    await assertSucceeds(setDoc(doc(db(B), "profiles", B, "extras", "photos"), { items: [item("b")], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extras", "other"), { items: [], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(C), "profiles", B, "extras", "public"), { items: [], updatedAt: 1 }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extras", "public"), { items: [1, 2, 3, 4, 5], updatedAt: 1 }));
    await assertSucceeds(getDoc(doc(db(C), "profiles", B, "extras", "public")));
    await assertFails(getDoc(doc(db(C), "profiles", B, "extras", "photos")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "profiles", B, "extras", "public")));
  });
  test("allow list: only the owner adds/removes, viewers can't add themselves", async () => {
    await assertFails(setDoc(doc(db(A), "profiles", B, "extraAccess", A), { at: Date.now() }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extraAccess", B), { at: Date.now() }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "extraAccess", A), { at: "now" }));
    await assertSucceeds(setDoc(doc(db(B), "profiles", B, "extraAccess", A), { at: 1 }));
    await assertSucceeds(getDoc(doc(db(A), "profiles", B, "extraAccess", A)));
    await assertFails(getDoc(doc(db(C), "profiles", B, "extraAccess", A)));
    await assertFails(deleteDoc(doc(db(A), "profiles", B, "extraAccess", A)));
  });
  test("photo review queue: owner creates own row, only the admin reads / approves; admin or owner deletes", async () => {
    const row = { uid: A, photoId: "p1", main: true, data: "data:image/jpeg;base64,AAAA", reason: "review", createdAt: Date.now() };
    await assertSucceeds(setDoc(doc(db(A), "photoReviews", `${A}_p1`), row));
    await assertFails(setDoc(doc(db(A), "photoReviews", `${B}_p1`), { ...row, uid: B }));
    await assertFails(setDoc(doc(db(A), "photoReviews", `${A}_p2`), row));
    await assertFails(setDoc(doc(db(A), "photoReviews", `${A}_p3`), { ...row, photoId: "p3", extra: 1 }));
    await assertFails(getDoc(doc(db(A), "photoReviews", `${A}_p1`)));
    await assertFails(getDoc(doc(db(B), "photoReviews", `${A}_p1`)));
    await assertFails(setDoc(doc(db(A), "photoReviews", `${A}_p1`), { ...row, reason: "ok" }));
    const admin = db(C, { admin: true });
    await assertSucceeds(getDoc(doc(admin, "photoReviews", `${A}_p1`)));
    // Approve: main photo onto the profile (photoData + photoId only), extra into the extras list.
    await assertSucceeds(updateDoc(doc(admin, "profiles", A), { photoData: row.data, photoId: "p1" }));
    await assertFails(updateDoc(doc(admin, "profiles", A), { photoData: row.data, bio: "x" }));
    await assertSucceeds(setDoc(doc(admin, "profiles", A, "extras", "photos"), { items: [item("p2")], updatedAt: 1 }, { merge: true }));
    await assertFails(deleteDoc(doc(db(B), "photoReviews", `${A}_p1`)));
    await assertSucceeds(deleteDoc(doc(admin, "photoReviews", `${A}_p1`)));
    // Task 66 step 2: the owner deletes a photo still in review -> their queue row goes too.
    await assertSucceeds(setDoc(doc(db(A), "photoReviews", `${A}_p1`), row));
    await assertFails(deleteDoc(doc(db(B), "photoReviews", `${A}_p1`)));
    await assertSucceeds(deleteDoc(doc(db(A), "photoReviews", `${A}_p1`)));
  });
  test("task 66 step 2: About line, aboutPublic and up to 3 known chat goals", async () => {
    await assertSucceeds(setDoc(doc(db(A), "profiles", A), profile(A)));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { bio: "Hi 👋", aboutPublic: true, goals: ["Friendship", "Games", "Just talk"] }));
    // Task 105: a non-public About is not allowed on the public doc.
    await assertFails(updateDoc(doc(db(A), "profiles", A), { aboutPublic: false }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { aboutPublic: false, bio: deleteField() }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { bio: "" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { goals: ["Friendship", "Games", "Just talk", "Dating"] }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { goals: ["Hookups"] }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { goals: "Dating" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { aboutPublic: "yes" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { bio: "x".repeat(601) }));
    await assertFails(updateDoc(doc(db(B), "profiles", A), { goals: ["Dating"] }));
  });
});

describe("task 105: public card enforced", () => {
  test("public doc refuses exact age, birth date and area name; age range must be a known bucket", async () => {
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { age: 25 })));
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { area: "Kasauli" })));
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { birthDate: "2000-01-01" })));
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { ageRange: "25" })));
    await assertSucceeds(setDoc(doc(db(A), "profiles", A), profile(A, { ageRange: "60+" })));
    await assertFails(setDoc(doc(db(A), "profiles", A), profile(A, { bio: "secret", aboutPublic: false })));
  });
  test("old doc: any update must drop age/area; dropping them (migration) works", async () => {
    await seed((f) => setDoc(doc(f, "profiles", A), profile(A, { age: 25, area: "X", bio: "secret", aboutPublic: false })));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: Date.now() }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: Date.now(), age: deleteField(), area: deleteField() }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), {
      age: deleteField(), area: deleteField(), birthDate: deleteField(), bio: deleteField(), ageRange: "25–29",
    }));
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { lastActiveAt: Date.now() }));
  });
  test("contact card: owner writes; owner, admin and contacts read; strangers can't", async () => {
    const card = (uid) => doc(db(uid), "profiles", B, "contactCard", "main");
    await assertSucceeds(setDoc(card(B), { age: 25, area: "Kasauli", bio: "secret", updatedAt: 1 }));
    await assertSucceeds(setDoc(card(B), { area: "Solan" }, { merge: true }));
    await assertFails(setDoc(card(A), { age: 30 }));
    await assertFails(setDoc(card(B), { age: 12 }));
    await assertFails(setDoc(card(B), { age: "25" }));
    await assertFails(setDoc(card(B), { phone: "+1" }));
    await assertFails(setDoc(doc(db(B), "profiles", B, "contactCard", "other"), { age: 25 }));
    await assertSucceeds(getDoc(card(B)));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "profiles", B, "contactCard", "main")));
    await assertFails(getDoc(card(A)));
    await seed((f) => setDoc(doc(f, "contactLinks", linkId(A, B)), {
      members: [A, B].sort(), from: A, to: B, fromName: A, via: "p_x", status: "pending", createdAt: 1, updatedAt: 1,
    }));
    await assertFails(getDoc(card(A))); // pending request is not a contact yet
    await acceptedLink(A, B);
    await assertSucceeds(getDoc(card(A)));
    await assertFails(getDoc(card(C)));
    await assertFails(deleteDoc(card(A)));
    await assertSucceeds(deleteDoc(card(B)));
  });
});

describe("task 100: delete my account", () => {
  test("owner writes one deletion row and deletes own profile data; admin reads and closes it", async () => {
    await seed(async (f) => {
      await setDoc(doc(f, "profiles", A), { displayName: "A", gender: "man" });
      await setDoc(doc(f, "profiles", A, "private", "info"), { email: "a@x.y", phone: "1" });
    });
    const row = { uid: A, at: 1, leftover: ["wallet"] };
    await assertFails(setDoc(doc(db(B), "deletionRequests", A), row));
    await assertFails(setDoc(doc(db(A), "deletionRequests", A), { ...row, email: "a@x.y" }));
    await assertSucceeds(setDoc(doc(db(A), "deletionRequests", A), row));
    await assertFails(setDoc(doc(db(A), "deletionRequests", A), { ...row, at: 2 }));
    await assertSucceeds(getDoc(doc(db(A), "deletionRequests", A)));
    await assertFails(getDoc(doc(db(B), "deletionRequests", A)));
    await assertSucceeds(deleteDoc(doc(db(A), "profiles", A, "private", "info")));
    await assertSucceeds(deleteDoc(doc(db(A), "profiles", A)));
    await assertFails(deleteDoc(doc(db(A), "deletionRequests", A)));
    const admin = db(C, { admin: true });
    await assertSucceeds(getDoc(doc(admin, "deletionRequests", A)));
    await assertSucceeds(updateDoc(doc(admin, "deletionRequests", A), { done: true, doneAt: 2 }));
    await assertFails(updateDoc(doc(admin, "deletionRequests", A), { uid: B }));
    await assertSucceeds(deleteDoc(doc(admin, "deletionRequests", A)));
  });
});

// ---------- Task 58 step 1 + 66: contacts and the "Meet new people" switch ----------
const sha = (t) => createHash("sha256").update(t).digest("hex");
const dayNow = () => Math.floor(Date.now() / 86400000);
const linkId = (a, b) => [a, b].sort().join("_");
function requestBatch(fdb, me, to, via, { quota = 1, day = dayNow(), extra = {}, skipQuota = false } = {}) {
  const b = writeBatch(fdb);
  if (!skipQuota) b.set(doc(fdb, "contactQuota", me), { day, count: quota });
  b.set(doc(fdb, "contactLinks", linkId(me, to)), {
    members: [me, to].sort(), from: me, to, fromName: me, via, status: "pending", createdAt: 1, updatedAt: 1, ...extra,
  });
  return b.commit();
}
const acceptedLink = (a, b) => seed((f) => setDoc(doc(f, "contactLinks", linkId(a, b)), {
  members: [a, b].sort(), from: a, to: b, fromName: a, via: "p_x", status: "accepted", createdAt: 1, updatedAt: 1,
}));
const off = (uid) => seed((f) => updateDoc(doc(f, "profiles", uid), { discoverable: false }));

describe("task 66: Meet new people switch (discoverable)", () => {
  test("off = profile unreadable for strangers; owner, admin and contacts still read it; old docs stay readable", async () => {
    await assertSucceeds(getDoc(doc(db(A), "profiles", B))); // no field = old account = on
    await off(B);
    await assertFails(getDoc(doc(db(A), "profiles", B)));
    await assertSucceeds(getDoc(doc(db(B), "profiles", B)));
    await assertSucceeds(getDoc(doc(db(C, { admin: true }), "profiles", B)));
    await acceptedLink(D, B);
    await assertSucceeds(getDoc(doc(db(D), "profiles", B)));
    await assertSucceeds(getDoc(doc(db(A), "profiles", "nobody"))); // missing doc: plain "not found"
  });
  test("Discover lists must ask for discoverable == true", async () => {
    await seed((f) => updateDoc(doc(f, "profiles", B), { discoverable: true }));
    await assertSucceeds(getDocs(query(collection(db(A), "profiles"), where("discoverable", "==", true))));
    await assertFails(getDocs(collection(db(A), "profiles")));
    await assertFails(getDocs(query(collection(db(A), "profiles"), where("country", "==", "IN"))));
  });
  test("owner sets the switches (bool only)", async () => {
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { discoverable: false, findable: true }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { discoverable: "yes" }));
    // Task 113: the "user chose the findable switch" marker is a bool.
    await assertSucceeds(updateDoc(doc(db(A), "profiles", A), { findable: false, findableChosen: true }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { findableChosen: "yes" }));
    await assertFails(updateDoc(doc(db(A), "profiles", A), { findable: 1 }));
  });
  test("off = away (task 108): strangers can still message them; they can't send, call or play; on again works", async () => {
    await assertSucceeds(sendBatch(db(A), A, B));
    await off(B);
    await assertSucceeds(sendBatch(db(A), A, B, { id: "m2" })); // B reads it later
    await assertFails(sendBatch(db(B), B, A, { id: "m3" }));
    await assertFails(setDoc(doc(db(A), "calls", "c1"), { callerUid: A, calleeUid: B, kind: "audio", status: "ringing" }));
    const players = [A, B].sort();
    await assertFails(setDoc(doc(db(A), "games", players.join("_")), {
      players, inviter: A, status: "invited", invitedAt: Date.now(), board: ["", "", "", "", "", "", "", "", ""], cell: -1,
      turn: A, winner: null, moves: 0, presence: {}, updatedAt: 1,
    }));
    await assertSucceeds(updateDoc(doc(db(B), "conversations", CONV), { [`unread.${B}`]: 0 })); // mark read still ok
    await off(A); // both off: nobody can send
    await assertFails(sendBatch(db(A), A, B, { id: "m5" }));
    await seed((f) => updateDoc(doc(f, "profiles", A), { discoverable: true }));
    await seed((f) => updateDoc(doc(f, "profiles", B), { discoverable: true }));
    await assertSucceeds(sendBatch(db(A), A, B, { id: "m4" }));
  });
  test("off = extra photos hidden from strangers, not from contacts", async () => {
    await seed((f) => setDoc(doc(f, "profiles", B, "extras", "public"), { items: [], updatedAt: 1 }));
    await assertSucceeds(getDoc(doc(db(A), "profiles", B, "extras", "public")));
    await off(B);
    await assertFails(getDoc(doc(db(A), "profiles", B, "extras", "public")));
    await acceptedLink(A, B);
    await assertSucceeds(getDoc(doc(db(A), "profiles", B, "extras", "public")));
  });
});

describe("task 58: contacts", () => {
  test("lookup ids: own uid only, email id must be my sign-in email, get but never list", async () => {
    const p = "p_" + sha("15550100000");
    await assertSucceeds(setDoc(doc(db(B), "contactLookup", p), { uid: B, createdAt: 1 }));
    await assertFails(setDoc(doc(db(A), "contactLookup", "p_" + sha("1")), { uid: B, createdAt: 1 }));
    await assertFails(setDoc(doc(db(A), "contactLookup", "p_bad"), { uid: A, createdAt: 1 }));
    const e = "e_" + sha("b@t.io");
    await assertSucceeds(setDoc(doc(db(B, { email: "B@t.io" }), "contactLookup", e), { uid: B, createdAt: 1 }));
    await assertFails(setDoc(doc(db(A, { email: "a@t.io" }), "contactLookup", "e_" + sha("d@t.io")), { uid: A, createdAt: 1 }));
    await assertSucceeds(getDoc(doc(db(A), "contactLookup", p)));
    await assertFails(getDoc(doc(db(null), "contactLookup", p)));
    await assertFails(getDocs(collection(db(A), "contactLookup")));
    await assertFails(setDoc(doc(db(B), "contactLookup", p), { uid: B, createdAt: 2 }));
    await assertFails(deleteDoc(doc(db(A), "contactLookup", p)));
    await assertSucceeds(deleteDoc(doc(db(B), "contactLookup", p)));
  });
  test("request -> accept: only findable people, with a quota bump; only the invited person accepts", async () => {
    const via = "p_" + sha("15550100000");
    // D isn't findable yet: no lookup row.
    await assertFails(requestBatch(db(A), A, D, via));
    await seed((f) => setDoc(doc(f, "contactLookup", via), { uid: D, createdAt: 1 }));
    await assertFails(requestBatch(db(A), A, B, via)); // lookup points at D, not B
    await assertFails(requestBatch(db(A), A, D, via, { skipQuota: true }));
    await assertFails(requestBatch(db(A), A, D, via, { extra: { status: "accepted" } }));
    await assertFails(requestBatch(db(A), A, D, via, { day: dayNow() - 1 }));
    await assertSucceeds(requestBatch(db(A), A, D, via));
    const ref = (u) => doc(db(u), "contactLinks", linkId(A, D));
    await assertSucceeds(getDoc(ref(D)));
    await assertFails(getDoc(ref(B)));
    await assertFails(updateDoc(ref(A), { status: "accepted", updatedAt: 2 }));
    await assertFails(updateDoc(ref(B), { status: "accepted", updatedAt: 2 }));
    await assertFails(updateDoc(ref(D), { status: "accepted", from: D, updatedAt: 2 }));
    await assertSucceeds(updateDoc(ref(D), { status: "accepted", toName: "D", updatedAt: 2 }));
    await assertFails(updateDoc(ref(D), { status: "declined", updatedAt: 3 }));
    await assertSucceeds(getDocs(query(collection(db(A), "contactLinks"), where("members", "array-contains", A))));
    await assertSucceeds(deleteDoc(ref(A)));
  });
  test("max 20 searches a day", async () => {
    const via = "p_" + sha("1555");
    await seed(async (f) => {
      await setDoc(doc(f, "contactLookup", via), { uid: D, createdAt: 1 });
      await setDoc(doc(f, "contactQuota", A), { day: dayNow(), count: 19 });
    });
    await assertFails(setDoc(doc(db(A), "contactQuota", A), { day: dayNow(), count: 5 }));
    await assertSucceeds(requestBatch(db(A), A, D, via, { quota: 20 }));
    await assertFails(setDoc(doc(db(A), "contactQuota", A), { day: dayNow(), count: 21 }));
    await assertSucceeds(setDoc(doc(db(C), "contactQuota", C), { day: dayNow(), count: 1 }));
    await assertFails(setDoc(doc(db(C), "contactQuota", A), { day: dayNow() + 1, count: 1 }));
  });
  test("contacts chat and call free with any gender, even with Meet new people off; nothing spent or earned", async () => {
    await assertFails(sendBatch(db(A), A, C)); // two men, strangers
    await acceptedLink(A, C);
    await off(A);
    await off(C);
    await assertSucceeds(sendBatch(db(A), A, C));
    await assertSucceeds(sendBatch(db(C), C, A, { id: "m2" }));
    await assertSucceeds(setDoc(doc(db(A), "calls", "c1"), { callerUid: A, calleeUid: C, kind: "video", status: "ringing" }));
    await acceptedLink(A, B);
    await assertFails(addDoc(collection(db(A), "spendLedger"), { spenderUid: A, receiverUid: B, kind: "text", tokens: 1, share: 0, createdAt: 1 }));
    await assertSucceeds(addDoc(collection(db(A), "spendLedger"), { spenderUid: A, receiverUid: D, kind: "text", tokens: 1, share: 0, createdAt: 1 }));
  });
  test("blocked people can't send requests", async () => {
    const via = "p_" + sha("1777");
    await seed(async (f) => {
      await setDoc(doc(f, "contactLookup", via), { uid: D, createdAt: 1 });
      await setDoc(doc(f, "blocks", D, "blocked", A), { by: D });
    });
    await assertFails(requestBatch(db(A), A, D, via));
  });
});

describe("task 55: free in-game emoji reactions", () => {
  const r = (uid, who = uid) => doc(db(uid), "gameReactions", CONV, "from", who);
  const ok = (emoji = "🔥") => ({ emoji, k: "abc123", at: serverTimestamp() });
  test("players only, own doc, fixed emoji list, exact fields", async () => {
    await assertSucceeds(setDoc(r(A), ok()));
    await assertSucceeds(getDoc(r(B, A)));
    await assertSucceeds(setDoc(doc(db(B), "gameReactions", CONV, "from", B), ok("😊")));
    await assertFails(getDoc(doc(db(C), "gameReactions", CONV, "from", A)));
    await assertFails(setDoc(doc(db(C), "gameReactions", CONV, "from", C), ok()));
    await assertFails(setDoc(r(B, A), ok()));
    await assertFails(setDoc(r(B), ok("💩")));
    await assertFails(setDoc(r(B), { ...ok(), extra: 1 }));
    await assertFails(setDoc(r(B), { ...ok(), at: 1 }));
    await assertFails(setDoc(r(B), { ...ok(), k: "x".repeat(40) }));
    await assertFails(setDoc(doc(db(B), "gameReactions", [B, A].join("_"), "from", B), ok()));
  });
  test("rate limit and blocks", async () => {
    await assertSucceeds(setDoc(r(B), ok()));
    await assertFails(setDoc(r(B), ok("👍")));
    await seed((f) => setDoc(doc(f, "gameReactions", CONV, "from", B), { emoji: "👍", k: "old", at: new Date(Date.now() - 5000) }));
    await assertSucceeds(setDoc(r(B), ok("👍")));
    await seed((f) => setDoc(doc(f, "blocks", A, "blocked", B), { by: A, peer: B, blockedAt: 1 }));
    await assertFails(setDoc(r(A), ok()));
  });
});

describe("Personal welcome and Android alerts", () => {
  const settings = {target:B, enabled:true, audience:"all"};
  const link = {members:PAIR,from:A,to:B,fromName:"A",via:"welcome",status:"accepted",createdAt:1,updatedAt:1};
  beforeEach(async () => {
    await seed(async store => {
      for (const id of [A,B,C]) await setDoc(doc(store,"profiles",id),profile(id,{discoverable:false}));
    });
    await assertSucceeds(setDoc(doc(db(B,{admin:true}),"settings/welcome"),settings));
  });
  test("only the owner can link their own chat profile", async () => {
    await assertFails(setDoc(doc(db(A),"settings/welcome"),{...settings,target:A}));
    await assertFails(setDoc(doc(db(D,{admin:true}),"settings/welcome"),settings));
    await assertFails(getDoc(doc(db(null),"settings/welcome")));
    await assertSucceeds(getDoc(doc(db(A),"settings/welcome")));
  });
  test("free contact can chat both ways with Explore Mode off", async () => {
    await assertSucceeds(setDoc(doc(db(A),"contactLinks",CONV),link));
    await assertSucceeds(sendBatch(db(A),A,B));
    await assertSucceeds(sendBatch(db(B),B,A,{id:"reply"}));
  });
  test("no direct friendship with another user or through normal lookup", async () => {
    await assertFails(setDoc(doc(db(A),"contactLinks",A+"_"+C),{...link,members:[A,C],to:C}));
    await assertFails(setDoc(doc(db(A),"contactLinks",CONV),{...link,via:"lookup"}));
  });
  test("disabled and excluded profiles cannot join, matching profiles can", async () => {
    const ref = doc(db(B,{admin:true}),"settings/welcome");
    const dest = doc(db(A),"contactLinks",CONV);
    await updateDoc(ref,{enabled:false});
    await assertFails(setDoc(dest,link));
    await updateDoc(ref,{enabled:true,audience:"man"});
    await assertFails(setDoc(dest,link));
    await updateDoc(ref,{audience:"woman"});
    await assertSucceeds(setDoc(dest,link));
  });
  test("a block prevents joining", async () => {
    await seed(store=>setDoc(doc(store,"blocks",B,"blocked",A),{createdAt:1}));
    await assertFails(setDoc(doc(db(A),"contactLinks",CONV),link));
  });
  test("device registration is private and can be disabled by its owner", async () => {
    const path = "pushDevices/"+A+"/tokens/device";
    const data = {token:"test",updated:serverTimestamp()};
    await assertSucceeds(setDoc(doc(db(A),path),data));
    await assertFails(getDoc(doc(db(B),path)));
    await assertFails(setDoc(doc(db(B),path),data));
    await assertFails(deleteDoc(doc(db(B),path)));
    await assertSucceeds(deleteDoc(doc(db(A),path)));
  });
});
