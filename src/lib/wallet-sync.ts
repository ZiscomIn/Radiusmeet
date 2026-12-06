/**
 * BUG-037: mirror the device wallet to Firestore (Spark plan, no server). Client-trusted interim
 * until task 30 (server-verified purchases + server-held balance).
 *
 *  wallets/{uid}               credits, freeTexts, earningsBase, creditsSpent, creditsPurchased,
 *                              hasPlan, bonus/daily flags, claims (earnings reservations),
 *                              earnings + withdrawable (info), version, lastCommit, lastPurchase
 *  wallets/{uid}/ledger/v{n}   one append-only row per wallet change (the delta of version n)
 *  wallets/{uid}/ledger/p_*    one row per purchase, id from the Play purchase token (once only)
 *
 * Every local write is diffed against the last synced copy ("base"); the difference is applied on
 * top of the server copy in a transaction (two phones never fork, credits never below 0). A fresh
 * device (no base) adopts the server copy. Offline: the base is kept, so the change is simply
 * pushed on the next attempt. Earnings that men on other phones spent on me come from the
 * Firestore spendLedger (task 24) and are not counted in earningsBase (no double counting).
 * Active only when Firebase is configured, the Cloud Functions backend is off and a Firebase
 * user is signed in. Local mode (no Firebase) is unchanged.
 */
import { doc, runTransaction } from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import {
  applyWalletSync,
  getWalletSyncSnapshot,
  setStoreWriteListener,
  type WalletSyncVals,
} from "@/lib/local-store";

export type ServerWallet = WalletSyncVals & {
  claims: Record<string, string>;
  version: number;
  lastCommit: string;
  lastPurchase: string;
};
export type LedgerRow = { id: string; data: Record<string, unknown> };
export type CommitPlan = (server: ServerWallet | null) => { write: (ServerWallet & { earnings: number; withdrawable: number }) | null; rows: LedgerRow[] };

export type WalletRemoteImpl = {
  myUid(): Promise<string | null>;
  /** Run plan in a transaction; returns the server wallet after it (written or read). */
  commit(uid: string, plan: CommitPlan): Promise<ServerWallet | null>;
};

const NUMS = ["credits", "freeTexts", "earningsBase", "creditsSpent", "creditsPurchased", "bonusCredits"] as const;
const BOOLS = ["hasPlan", "womanBonusGranted", "foundingBonusGranted", "welcomeBonusGranted"] as const;

function parseServer(x: Record<string, unknown>): ServerWallet {
  const n = (k: string) => (typeof x[k] === "number" ? (x[k] as number) : 0);
  return {
    credits: n("credits"),
    freeTexts: n("freeTexts"),
    earningsBase: n("earningsBase"),
    creditsSpent: n("creditsSpent"),
    creditsPurchased: n("creditsPurchased"),
    hasPlan: x.hasPlan === true,
    womanBonusGranted: x.womanBonusGranted === true,
    foundingBonusGranted: x.foundingBonusGranted === true,
    bonusCredits: n("bonusCredits"),
    welcomeBonusGranted: x.welcomeBonusGranted === true,
    dailyDay: typeof x.dailyDay === "string" ? x.dailyDay : "",
    dailyStreak: n("dailyStreak"),
    claims: x.claims && typeof x.claims === "object" ? (x.claims as Record<string, string>) : {},
    version: n("version"),
    lastCommit: typeof x.lastCommit === "string" ? x.lastCommit : "",
    lastPurchase: typeof x.lastPurchase === "string" ? x.lastPurchase : "",
  };
}

const firestoreImpl: WalletRemoteImpl = {
  async myUid() {
    if (!isFirebaseConfigured() || import.meta.env.VITE_RADIUSMEET_BACKEND === "on") return null;
    return realCallUid();
  },
  async commit(uid, plan) {
    const db = getFirebaseDb();
    if (!db) return null;
    return runTransaction(db, async (tx) => {
      const ref = doc(db, "wallets", uid);
      const snap = await tx.get(ref);
      const server = snap.exists() ? parseServer(snap.data()) : null;
      const { write, rows } = plan(server);
      if (!write) return server;
      for (const r of rows) tx.set(doc(db, "wallets", uid, "ledger", r.id), r.data);
      tx.set(ref, { ...write, updatedAt: Date.now() });
      return write;
    });
  },
};

let impl: WalletRemoteImpl = firestoreImpl;
/** e2e: swap the Firestore layer for an in-memory one (null = back to Firestore). */
export function __setWalletRemoteImpl(next: WalletRemoteImpl | null) {
  impl = next ?? firestoreImpl;
}

// ---------- per-device sync state (base = last synced server copy) ----------

type PendingPurchase = { id: string; productId: string; credits: number; at: number; token?: string };
type SyncState = {
  localUserId?: string;
  base?: WalletSyncVals;
  claims?: Record<string, string>;
  inflight?: string;
  purchases?: PendingPurchase[];
};
const STATE_KEY = "radiusmeet.walletSync.v1";
function readState(): Record<string, SyncState> {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) || "{}") as Record<string, SyncState>;
  } catch {
    return {};
  }
}
function saveState(uid: string, st: SyncState) {
  const all = readState();
  all[uid] = st;
  localStorage.setItem(STATE_KEY, JSON.stringify(all));
}

function rid() {
  return crypto.randomUUID();
}

/** Firestore doc id for a purchase (token chars outside [A-Za-z0-9._-] replaced). */
export function purchaseRowId(token: string) {
  return "p_" + token.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 700);
}

/** Record a purchase before its credits are added, so the next sync writes its ledger row. */
export async function noteWalletPurchase(p: { token?: string; productId: string; credits: number }): Promise<boolean> {
  const uid = await impl.myUid().catch(() => null);
  if (!uid) return false;
  const st = readState()[uid] ?? {};
  const id = purchaseRowId(p.token || `sandbox-${rid()}`);
  st.purchases = [...(st.purchases ?? []).filter((x) => x.id !== id), { id, productId: p.productId, credits: p.credits, at: Date.now(), token: p.token }];
  saveState(uid, st);
  return true;
}

/** BUG-038: called with the Play token once a purchase's p_ row is committed (then consume it). */
let committedListener: ((token: string) => void) | null = null;
export function setPurchaseCommittedListener(fn: ((token: string) => void) | null) {
  committedListener = fn;
}

function merge(server: WalletSyncVals, local: WalletSyncVals, base: WalletSyncVals): WalletSyncVals {
  const out = { ...server };
  for (const k of NUMS) {
    const v = server[k] + (local[k] - base[k]);
    out[k] = k === "earningsBase" ? Math.round(v * 100) / 100 : Math.max(0, Math.round(v * 100) / 100);
  }
  for (const k of BOOLS) out[k] = server[k] || local[k];
  if (local.dailyDay > server.dailyDay) {
    out.dailyDay = local.dailyDay;
    out.dailyStreak = local.dailyStreak;
  }
  return out;
}

function same(a: WalletSyncVals, b: WalletSyncVals) {
  return (Object.keys(a) as (keyof WalletSyncVals)[]).every((k) => a[k] === b[k]);
}

function valsOf(w: ServerWallet): WalletSyncVals {
  const { claims: _c, version: _v, lastCommit: _l, lastPurchase: _p, ...vals } = w;
  return { ...vals };
}

let running: Promise<boolean> | null = null;
let again = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryMs = 5_000;

/** Push local changes / pull the server copy now. Resolves true when in sync. */
let pullNext = false;
export function syncWalletNow(opts: { pull?: boolean } = {}): Promise<boolean> {
  if (opts.pull) pullNext = true;
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let ok = false;
    try {
      do {
        again = false;
        const pull = pullNext;
        pullNext = false;
        ok = await syncOnce(pull);
      } while (again);
    } finally {
      running = null;
    }
    return ok;
  })();
  return running;
}

async function syncOnce(pull: boolean): Promise<boolean> {
  if (typeof localStorage === "undefined") return false;
  const uid = await impl.myUid().catch(() => null);
  const snap = getWalletSyncSnapshot();
  if (!uid || !snap) return false;
  const st0 = readState()[uid] ?? {};
  // A different local account slot on this device: its base doesn't apply.
  const st: SyncState = st0.localUserId && st0.localUserId !== snap.userId ? { purchases: st0.purchases } : st0;
  const base = st.base;
  const purchases = st.purchases ?? [];
  // BUG-041: rules tie the creditsPurchased rise to the lastPurchase row, so one purchase per
  // version; the rest stay pending (held back from creditsPurchased) for the next round.
  const batch = purchases.slice(0, 1);
  const rest = purchases.slice(1).reduce((a, p) => a + p.credits, 0);
  let heldPurchased = 0;
  let heldCredits = 0;
  // Nothing changed since the last sync: no network unless asked to pull (sign-in / app open).
  const claimsChanged = Object.keys(snap.claims).some((k) => st.claims?.[k] !== snap.claims[k]);
  if (!pull && base && !st.inflight && purchases.length === 0 && !claimsChanged && same(base, snap.vals)) return true;
  const commitId = st.inflight ?? rid();
  saveState(uid, { ...st, localUserId: snap.userId, inflight: commitId });

  let result: ServerWallet | null;
  try {
    result = await impl.commit(uid, (server) => {
      if (server && server.lastCommit === commitId) {
        // Landed before: the held amounts as that commit computed them.
        heldPurchased = rest;
        heldCredits = !base && server.version > 1 ? rest : 0;
        return { write: null, rows: [] };
      }
      // Fresh device: the server copy wins, plus purchases made here before the first sync (BUG-038).
      if (!base && server && purchases.length === 0) return { write: null, rows: [] };
      const prev = server ?? null;
      let vals: WalletSyncVals;
      if (prev && base) vals = merge(valsOf(prev), snap.vals, base);
      else if (prev) {
        const add = batch.reduce((a, p) => a + p.credits, 0);
        heldCredits = rest;
        vals = { ...valsOf(prev), credits: prev.credits + add, creditsPurchased: prev.creditsPurchased + add, hasPlan: true };
      } else vals = { ...snap.vals };
      if (prev && !base) heldPurchased = rest;
      else {
        heldCredits = 0;
        heldPurchased = Math.min(rest, Math.max(0, vals.creditsPurchased - (prev?.creditsPurchased ?? 0)));
        vals = { ...vals, creditsPurchased: vals.creditsPurchased - heldPurchased };
      }
      const claims = { ...(prev?.claims ?? {}), ...snap.claims };
      const claimsNew = Object.keys(claims).length !== Object.keys(prev?.claims ?? {}).length;
      if (prev && same(vals, valsOf(prev)) && !claimsNew && batch.length === 0) return { write: null, rows: [] };
      const version = (prev?.version ?? 0) + 1;
      const lastPurchase = batch.length ? batch[0]!.id : prev?.lastPurchase ?? "";
      const d = (k: (typeof NUMS)[number]) => Math.round((vals[k] - (prev ? prev[k] : 0)) * 100) / 100;
      const at = Date.now();
      const rows: LedgerRow[] = [
        {
          id: `v${version}`,
          data: {
            type: "delta", version, commitId, at,
            credits: d("credits"), creditsPurchased: d("creditsPurchased"), creditsSpent: d("creditsSpent"),
            earningsBase: d("earningsBase"), freeTexts: d("freeTexts"),
          },
        },
        ...batch.map((p) => ({ id: p.id, data: { type: "purchase", productId: p.productId, credits: p.credits, version, at: p.at } })),
      ];
      // BUG-039: first create for an account that bought credits before the mirror existed.
      // BUG-040: rules tie the legacy row to creditsPurchased minus the lastPurchase row only, so
      // earlier pending purchases in the same create are counted in the legacy amount too.
      // BUG-041: later pending purchases are held back above and committed one per version.
      const legacy = prev ? 0 : vals.creditsPurchased - batch.reduce((a, p) => a + p.credits, 0);
      if (legacy > 0) {
        rows.push({ id: `p_legacy_${uid}`, data: { type: "purchase", productId: "legacy", credits: Math.round(legacy), version, at } });
      }
      return {
        write: { ...vals, claims, version, lastCommit: commitId, lastPurchase, earnings: snap.earnings, withdrawable: snap.withdrawable },
        rows,
      };
    });
  } catch (e) {
    console.warn("Wallet sync failed (kept on this phone, will retry):", e);
    scheduleRetry();
    return false;
  }
  retryMs = 5_000;
  if (!result) {
    // No server copy and nothing written (cannot happen with a snapshot) — keep local.
    saveState(uid, { ...st, localUserId: snap.userId, inflight: undefined });
    return true;
  }
  // Keep any local change made while the transaction ran.
  const cur = getWalletSyncSnapshot();
  const local = cur && cur.userId === snap.userId ? merge(valsOf(result), cur.vals, snap.vals) : valsOf(result);
  if (heldPurchased || heldCredits) {
    // BUG-041: purchases not in this commit stay counted on this phone until their own commit.
    local.creditsPurchased += heldPurchased;
    local.credits += heldCredits;
  }
  const claims = { ...result.claims, ...(cur?.claims ?? {}) };
  applyWalletSync(snap.userId, local, claims);
  const done = new Set(result.lastCommit === commitId ? batch.map((p) => p.id) : []);
  const latest = readState()[uid] ?? {};
  saveState(uid, {
    localUserId: snap.userId,
    base: valsOf(result),
    claims: result.claims,
    inflight: undefined,
    purchases: (latest.purchases ?? []).filter((p) => !done.has(p.id)),
  });
  for (const p of purchases) if (done.has(p.id) && p.token) committedListener?.(p.token);
  if (!same(local, valsOf(result)) || (latest.purchases ?? []).some((p) => !done.has(p.id))) again = true;
  // In sync only when every purchase seen here has its p_ row on the server.
  return purchases.every((p) => done.has(p.id));
}

function scheduleRetry() {
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void syncWalletNow();
  }, retryMs);
  retryMs = Math.min(retryMs * 2, 10 * 60_000);
}

let debounce: ReturnType<typeof setTimeout> | null = null;
let installed = false;
/** Write-through: every local store write schedules a (debounced) sync. */
export function installWalletSync() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  setStoreWriteListener(() => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(() => {
      debounce = null;
      void syncWalletNow();
    }, 300);
  });
  window.addEventListener("online", () => void syncWalletNow());
}
