/**
 * Task 54: 2-player board games in a chat (snakes and ladders, checkers, ludo for 2, chess).
 * Tic-tac-toe keeps its own doc (task 76, src/lib/tictactoe.ts).
 *
 *  boardGames/{uidA_uidB}   (Firestore, same id as the conversation; one board game per pair)
 *    players [a,b] sorted, inviter (side 0, moves first), kind, status invited|playing|won|draw|declined,
 *    invitedAt (ms, invite valid 10 min), state (JSON string, the game's own state), turn (uid),
 *    winner (uid|null), moves, lastMoveAt (ms), contact (true for contacts: no move limit),
 *    presence.{uid} = { s, at }, updatedAt.
 * Every move is checked by the game's own code (apply) on both phones; firestore.rules check who
 * moves, the move counter, turn, result and the 3-day limit. Moves are saved, so a player can move
 * the next day. Contacts: no limit (a friendly reminder after 3 days). Strangers: 3 days without a
 * move, then the game ends in a draw. Nothing can be won (no tokens/credits). The doc is deleted
 * when a player closes a finished game or quits.
 */
import { doc, onSnapshot, runTransaction, updateDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";

export type Side = 0 | 1;
export type BoardKind = "snakes" | "checkers" | "ludo" | "chess";
export type BoardStatus = "invited" | "playing" | "won" | "draw" | "declined";
export type Presence = { s: "playing" | "paused"; at: number };

export type BoardGame = {
  players: [string, string];
  inviter: string;
  kind: BoardKind;
  status: BoardStatus;
  invitedAt: number;
  state: string;
  turn: string;
  winner: string | null;
  moves: number;
  lastMoveAt: number;
  contact: boolean;
  presence: Record<string, Presence>;
  updatedAt: number;
};

export type ApplyResult<S> = { s: S; next: Side; win?: boolean; draw?: boolean };
export interface GameDef<S, M> {
  kind: BoardKind;
  title: string;
  emoji: string;
  /** "How to play" lines. */
  rules: string[];
  init(): S;
  /** Rule check: the next state, or a reason when the move isn't allowed. */
  apply(s: S, side: Side, m: M): ApplyResult<S> | string;
  /** Demo bot: a legal move (null = none). */
  bot(s: S, side: Side): M | null;
}

export const INVITE_TTL_MS = 10 * 60 * 1000;
export const MOVE_LIMIT_MS = 3 * 24 * 3600 * 1000;
export const PRESENCE_BEAT_MS = 25_000;
export const AWAY_AFTER_MS = 75_000;
export const MAX_STATE_LEN = 4000;

export function gameIdFor(a: string, b: string) {
  return [a, b].sort().join("_");
}
export function sideOf(g: BoardGame, uid: string): Side {
  return g.inviter === uid ? 0 : 1;
}
export function uidOf(g: BoardGame, side: Side) {
  return side === 0 ? g.inviter : otherPlayer(g, g.inviter);
}
export function otherPlayer(g: BoardGame, uid: string) {
  return g.players[0] === uid ? g.players[1] : g.players[0];
}
export function isExpired(g: BoardGame, now = Date.now()) {
  return g.status === "invited" && now - g.invitedAt >= INVITE_TTL_MS;
}
export function isOver(g: BoardGame) {
  return g.status === "won" || g.status === "draw" || g.status === "declined";
}
/** No move for 3 days. Strangers: the game becomes a draw; contacts: a reminder only. */
export function isStale(g: BoardGame, now = Date.now()) {
  return g.status === "playing" && now - g.lastMoveAt >= MOVE_LIMIT_MS;
}

export function newInvite<S>(def: GameDef<S, unknown>, me: string, peer: string, contact: boolean, now = Date.now()): BoardGame {
  return {
    players: [me, peer].sort() as [string, string],
    inviter: me,
    kind: def.kind,
    status: "invited",
    invitedAt: now,
    state: JSON.stringify(def.init()),
    turn: me,
    winner: null,
    moves: 0,
    lastMoveAt: now,
    contact,
    presence: { [me]: { s: "playing", at: now } },
    updatedAt: now,
  };
}

export function readState<S>(g: BoardGame): S {
  return JSON.parse(g.state) as S;
}

/** Apply a move to the doc: the next doc, or a reason string. */
export function applyBoardMove<S, M>(def: GameDef<S, M>, g: BoardGame, uid: string, m: M, now = Date.now()): BoardGame | string {
  if (g.kind !== def.kind) return "wrong_game";
  if (g.status !== "playing") return "not_playing";
  if (g.turn !== uid) return "not_your_turn";
  const side = sideOf(g, uid);
  let r: ApplyResult<S> | string;
  try {
    r = def.apply(readState<S>(g), side, m);
  } catch {
    return "bad_move";
  }
  if (typeof r === "string") return r;
  const state = JSON.stringify(r.s);
  if (state.length > MAX_STATE_LEN) return "too_big";
  return {
    ...g,
    state,
    moves: g.moves + 1,
    turn: r.win || r.draw ? otherPlayer(g, uid) : uidOf(g, r.next),
    status: r.win ? "won" : r.draw ? "draw" : "playing",
    winner: r.win ? uid : null,
    lastMoveAt: now,
    updatedAt: now,
  };
}

export function resign(g: BoardGame, uid: string, now = Date.now()): BoardGame | undefined {
  if (g.status !== "playing") return undefined;
  return { ...g, status: "won", winner: otherPlayer(g, uid), updatedAt: now };
}

export function timeoutDraw(g: BoardGame, now = Date.now()): BoardGame | undefined {
  if (g.contact || !isStale(g, now)) return undefined;
  return { ...g, status: "draw", updatedAt: now };
}

export function rollDie() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return (a[0] % 6) + 1;
}

// ---------- storage ----------
export type BoardStoreImpl = {
  watch(id: string, cb: (g: BoardGame | null) => void): () => void;
  /** Read-modify-write. fn returns the new state, null to delete, undefined to leave it. */
  transact(id: string, fn: (cur: BoardGame | null) => BoardGame | null | undefined): Promise<void>;
  setPresence(id: string, uid: string, p: Presence): Promise<void>;
};

const LS_KEY = "radiusmeet.boardgames.v1";
const localWatchers = new Map<string, Set<(g: BoardGame | null) => void>>();
function lsRead(): Record<string, BoardGame> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
}
function lsWrite(all: Record<string, BoardGame>, id: string) {
  localStorage.setItem(LS_KEY, JSON.stringify(all));
  for (const cb of localWatchers.get(id) ?? []) cb(all[id] ?? null);
}
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== LS_KEY) return;
    const all = lsRead();
    for (const [id, set] of localWatchers) for (const cb of set) cb(all[id] ?? null);
  });
}

export const localBoardStore: BoardStoreImpl = {
  watch(id, cb) {
    let set = localWatchers.get(id);
    if (!set) localWatchers.set(id, (set = new Set()));
    set.add(cb);
    cb(lsRead()[id] ?? null);
    return () => void set!.delete(cb);
  },
  async transact(id, fn) {
    const all = lsRead();
    const next = fn(all[id] ?? null);
    if (next === undefined) return;
    if (next === null) delete all[id];
    else all[id] = next;
    lsWrite(all, id);
  },
  async setPresence(id, uid, p) {
    const all = lsRead();
    if (!all[id]) return;
    all[id] = { ...all[id], presence: { ...all[id].presence, [uid]: p } };
    lsWrite(all, id);
  },
};

export const firestoreBoardStore: BoardStoreImpl = {
  watch(id, cb) {
    const db = getFirebaseDb();
    if (!db) return () => {};
    return onSnapshot(
      doc(db, "boardGames", id),
      (s) => cb(s.exists() ? (s.data() as BoardGame) : null),
      (e) => console.warn("board game listener failed", e),
    );
  },
  async transact(id, fn) {
    const db = getFirebaseDb();
    if (!db) throw new Error("Firebase not configured");
    const ref = doc(db, "boardGames", id);
    await runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      const next = fn(s.exists() ? (s.data() as BoardGame) : null);
      if (next === undefined) return;
      if (next === null) tx.delete(ref);
      else tx.set(ref, next);
    });
  },
  async setPresence(id, uid, p) {
    const db = getFirebaseDb();
    if (!db) return;
    await updateDoc(doc(db, "boardGames", id), { [`presence.${uid}`]: p });
  },
};

let override: BoardStoreImpl | null = null;
/** Test hook (e2e). */
export function __setBoardStoreImpl(next: BoardStoreImpl | null) {
  override = next;
}
export function boardStore(remote: boolean): BoardStoreImpl {
  return override ?? (remote ? firestoreBoardStore : localBoardStore);
}
