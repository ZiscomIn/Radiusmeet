/**
 * Task 76: free tic-tac-toe inside any chat.
 *
 *  games/{uidA_uidB}   (Firestore, same id as the conversation; firestore.rules check every move)
 *    players [a,b] sorted, inviter (plays X and moves first), status invited|playing|won|draw|declined,
 *    invitedAt (ms, invite valid 10 min), board 9 x ""|"X"|"O", cell (last move, -1 none), turn,
 *    winner (uid|null), moves, presence.{uid} = { s: "playing"|"paused", at: ms }, updatedAt.
 * The doc (with its moves) is deleted when a player closes a finished game or quits.
 * Local demo mode / same-device accounts / sample peers: the same doc shape in localStorage;
 * sample (demo) peers are played by a small bot in the UI hook.
 */
import { deleteDoc, doc, onSnapshot, runTransaction, updateDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";

export type Mark = "X" | "O";
export type Cell = "" | Mark;
export type GameStatus = "invited" | "playing" | "won" | "draw" | "declined";
export type Presence = { s: "playing" | "paused"; at: number };
export type GameState = {
  players: [string, string];
  inviter: string;
  status: GameStatus;
  invitedAt: number;
  board: Cell[];
  cell: number;
  turn: string;
  winner: string | null;
  moves: number;
  presence: Record<string, Presence>;
  updatedAt: number;
};

export const INVITE_TTL_MS = 10 * 60 * 1000;
export const PRESENCE_BEAT_MS = 25_000;
export const AWAY_AFTER_MS = 75_000;
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function gameIdFor(a: string, b: string) {
  return [a, b].sort().join("_");
}
export function markOf(g: GameState, uid: string): Mark {
  return g.inviter === uid ? "X" : "O";
}
export function otherPlayer(g: GameState, uid: string) {
  return g.players[0] === uid ? g.players[1] : g.players[0];
}
export function winningLine(board: Cell[]): number[] | null {
  for (const l of LINES) if (board[l[0]] && board[l[0]] === board[l[1]] && board[l[1]] === board[l[2]]) return l;
  return null;
}
export function isExpired(g: GameState, now = Date.now()) {
  return g.status === "invited" && now - g.invitedAt >= INVITE_TTL_MS;
}
export function isOver(g: GameState) {
  return g.status === "won" || g.status === "draw" || g.status === "declined";
}

export function newInvite(me: string, peer: string, now = Date.now()): GameState {
  return {
    players: [me, peer].sort() as [string, string],
    inviter: me,
    status: "invited",
    invitedAt: now,
    board: ["", "", "", "", "", "", "", "", ""],
    cell: -1,
    turn: me,
    winner: null,
    moves: 0,
    presence: { [me]: { s: "playing", at: now } },
    updatedAt: now,
  };
}

/** Returns the next state, or a reason string when the move isn't allowed. */
export function applyMove(g: GameState, uid: string, cell: number, now = Date.now()): GameState | string {
  if (g.status !== "playing") return "not_playing";
  if (g.turn !== uid) return "not_your_turn";
  if (!Number.isInteger(cell) || cell < 0 || cell > 8 || g.board[cell]) return "bad_cell";
  const m = markOf(g, uid);
  const board = g.board.slice();
  board[cell] = m;
  const won = winningLine(board) !== null;
  const full = board.every((c) => c);
  return {
    ...g,
    board,
    cell,
    moves: g.moves + 1,
    turn: otherPlayer(g, uid),
    status: won ? "won" : full ? "draw" : "playing",
    winner: won ? uid : null,
    updatedAt: now,
  };
}

/** Demo bot: win, block, centre, corner, any. */
export function botMove(board: Cell[], mark: Mark): number {
  const foe: Mark = mark === "X" ? "O" : "X";
  const free = board.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  for (const who of [mark, foe]) {
    for (const i of free) {
      const b = board.slice();
      b[i] = who;
      if (winningLine(b)) return i;
    }
  }
  if (free.includes(4)) return 4;
  const corners = [0, 2, 6, 8].filter((i) => free.includes(i));
  if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
  return free[Math.floor(Math.random() * free.length)];
}

// ---------- storage ----------
export type GameStoreImpl = {
  watch(id: string, cb: (g: GameState | null) => void): () => void;
  /** Read-modify-write. fn returns the new state, null to delete, undefined to leave it. */
  transact(id: string, fn: (cur: GameState | null) => GameState | null | undefined): Promise<void>;
  setPresence(id: string, uid: string, p: Presence): Promise<void>;
  remove(id: string): Promise<void>;
};

const LS_KEY = "radiusmeet.games.v1";
const localWatchers = new Map<string, Set<(g: GameState | null) => void>>();
function lsRead(): Record<string, GameState> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
}
function lsWrite(all: Record<string, GameState>, id: string) {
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

export const localGameStore: GameStoreImpl = {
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
  async remove(id) {
    const all = lsRead();
    delete all[id];
    lsWrite(all, id);
  },
};

export const firestoreGameStore: GameStoreImpl = {
  watch(id, cb) {
    const db = getFirebaseDb();
    if (!db) return () => {};
    return onSnapshot(
      doc(db, "games", id),
      (s) => cb(s.exists() ? (s.data() as GameState) : null),
      (e) => console.warn("game listener failed", e),
    );
  },
  async transact(id, fn) {
    const db = getFirebaseDb();
    if (!db) throw new Error("Firebase not configured");
    const ref = doc(db, "games", id);
    await runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      const next = fn(s.exists() ? (s.data() as GameState) : null);
      if (next === undefined) return;
      if (next === null) tx.delete(ref);
      else tx.set(ref, next);
    });
  },
  async setPresence(id, uid, p) {
    const db = getFirebaseDb();
    if (!db) return;
    await updateDoc(doc(db, "games", id), { [`presence.${uid}`]: p });
  },
  async remove(id) {
    const db = getFirebaseDb();
    if (!db) return;
    await deleteDoc(doc(db, "games", id));
  },
};

let override: GameStoreImpl | null = null;
/** Test hook (e2e). */
export function __setGameStoreImpl(next: GameStoreImpl | null) {
  override = next;
}
export function gameStore(remote: boolean): GameStoreImpl {
  return override ?? (remote ? firestoreGameStore : localGameStore);
}
