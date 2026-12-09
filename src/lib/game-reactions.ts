/**
 * Task 55: free in-game emoji reactions (all games). Never charged, no earnings, not chat messages.
 * Backend: gameReactions/{uidA_uidB}/from/{uid} = { emoji, k, at: serverTime } (one doc per player,
 * overwritten each time; rules: players only, fixed emoji list, 1 per 1.5 s).
 * Demo / same-device: the same shape in localStorage.
 */
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { getSessionUserId, isBlockedEitherWay } from "@/lib/local-store";

export const REACTION_EMOJIS = ["😊", "🙂", "😀", "😂", "😍", "😮", "😢", "👍", "👏", "🔥"] as const;
export const REACTION_GAP_MS = 2000;

export type Reaction = { by: string; emoji: string; k: string };
type Cb = (r: Reaction) => void;

export type ReactionStore = {
  watch(pairId: string, cb: Cb): () => void;
  send(pairId: string, me: string, emoji: string): Promise<void>;
};

const newKey = () => Math.random().toString(36).slice(2, 10);

const LS_KEY = "radiusmeet.gamereactions.v1";
type LsAll = Record<string, Record<string, { emoji: string; k: string; at: number }>>;
const localWatchers = new Map<string, Set<Cb>>();
function lsRead(): LsAll {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
}
const seenLocal = new Set<string>();
function emitLocal(pairId: string, by: string, r: { emoji: string; k: string }) {
  for (const cb of localWatchers.get(pairId) ?? []) cb({ by, emoji: r.emoji, k: r.k });
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== LS_KEY) return;
    const all = lsRead();
    for (const [pairId, per] of Object.entries(all))
      for (const [by, r] of Object.entries(per)) {
        if (seenLocal.has(r.k)) continue;
        seenLocal.add(r.k);
        if (Date.now() - r.at < 10_000) emitLocal(pairId, by, r);
      }
  });
}

export const localReactionStore: ReactionStore = {
  watch(pairId, cb) {
    let set = localWatchers.get(pairId);
    if (!set) localWatchers.set(pairId, (set = new Set()));
    set.add(cb);
    return () => void set!.delete(cb);
  },
  async send(pairId, me, emoji) {
    // Same as the cloud rules: no reactions between blocked people (either way).
    const self = getSessionUserId();
    const other = pairId.split("_").find((u) => u !== self);
    if (self && other && pairId.split("_").includes(self) && isBlockedEitherWay(other)) throw new Error("blocked");
    const all = lsRead();
    const r = { emoji, k: newKey(), at: Date.now() };
    all[pairId] = { ...(all[pairId] ?? {}), [me]: r };
    seenLocal.add(r.k);
    localStorage.setItem(LS_KEY, JSON.stringify(all));
    emitLocal(pairId, me, r);
  },
};

export const firestoreReactionStore: ReactionStore = {
  watch(pairId, cb) {
    const db = getFirebaseDb();
    if (!db) return () => {};
    let first = true;
    return onSnapshot(
      collection(db, "gameReactions", pairId, "from"),
      (s) => {
        // Skip what was already there when the game opened (old reactions).
        if (first) {
          first = false;
          return;
        }
        for (const ch of s.docChanges()) {
          if (ch.type === "removed") continue;
          const d = ch.doc.data() as { emoji?: string; k?: string };
          if (d.emoji && d.k) cb({ by: ch.doc.id, emoji: d.emoji, k: d.k });
        }
      },
      (e) => console.warn("reactions listener failed", e),
    );
  },
  async send(pairId, me, emoji) {
    const db = getFirebaseDb();
    if (!db) return;
    await setDoc(doc(db, "gameReactions", pairId, "from", me), { emoji, k: newKey(), at: serverTimestamp() });
  },
};

export function reactionStore(remote: boolean): ReactionStore {
  return remote ? firestoreReactionStore : localReactionStore;
}
