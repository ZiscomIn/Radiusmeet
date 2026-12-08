/**
 * Task 54: checkers (English draughts, 8x8). Side 0 starts at the bottom (rows 5-7) and moves up.
 * b = 64 chars: "." empty, "a" side-0 man, "A" side-0 king, "z" side-1 man, "Z" side-1 king.
 */
import type { GameDef, Side } from "./core";

export type CheckersState = { b: string; jump: number; quiet: number; last: [number, number] | null };
export type CheckersMove = { from: number; to: number };

const DRAW_QUIET = 80;

export function initCheckers(): CheckersState {
  let b = "";
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) b += (r + c) % 2 === 1 ? (r < 3 ? "z" : r > 4 ? "a" : ".") : ".";
  return { b, jump: -1, quiet: 0, last: null };
}

export const ownerOf = (p: string): Side | null => (p === "a" || p === "A" ? 0 : p === "z" || p === "Z" ? 1 : null);
const isKing = (p: string) => p === "A" || p === "Z";

function dirs(p: string): [number, number][] {
  if (isKing(p)) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  return ownerOf(p) === 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
}
const at = (r: number, c: number) => (r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1);

export function capturesFrom(b: string, sq: number): CheckersMove[] {
  const p = b[sq];
  const me = ownerOf(p);
  if (me == null) return [];
  const r = Math.floor(sq / 8), c = sq % 8;
  const out: CheckersMove[] = [];
  for (const [dr, dc] of dirs(p)) {
    const mid = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
    if (mid < 0 || to < 0) continue;
    const o = ownerOf(b[mid]);
    if (o != null && o !== me && b[to] === ".") out.push({ from: sq, to });
  }
  return out;
}
function stepsFrom(b: string, sq: number): CheckersMove[] {
  const p = b[sq];
  const r = Math.floor(sq / 8), c = sq % 8;
  const out: CheckersMove[] = [];
  for (const [dr, dc] of dirs(p)) {
    const to = at(r + dr, c + dc);
    if (to >= 0 && b[to] === ".") out.push({ from: sq, to });
  }
  return out;
}

/** All legal moves (captures are compulsory; a jump in progress must continue). */
export function legalCheckers(s: CheckersState, side: Side): CheckersMove[] {
  if (s.jump >= 0) return capturesFrom(s.b, s.jump);
  const caps: CheckersMove[] = [];
  const steps: CheckersMove[] = [];
  for (let i = 0; i < 64; i++) {
    if (ownerOf(s.b[i]) !== side) continue;
    caps.push(...capturesFrom(s.b, i));
    if (!caps.length) steps.push(...stepsFrom(s.b, i));
  }
  return caps.length ? caps : steps;
}

export const checkers: GameDef<CheckersState, CheckersMove> = {
  kind: "checkers",
  title: "Checkers",
  emoji: "⛀",
  rules: [
    "Each player has 12 pieces on the dark squares. The player who sent the invite moves first.",
    "Pieces move one square diagonally forward. Tap a piece, then tap where it should go.",
    "Jump over an opponent's piece to an empty square right behind it to capture it.",
    "Captures are compulsory: if you can jump, you must. After a jump, keep jumping with the same piece if you can.",
    "A piece that reaches the far row becomes a king (♛) and can move and jump backwards too.",
    "You win when your opponent has no pieces left or can't move. 40 moves each without a capture or a plain piece moving is a draw.",
  ],
  init: initCheckers,
  apply(s, side, m) {
    if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return "bad_move";
    const legal = legalCheckers(s, side);
    if (!legal.some((x) => x.from === m.from && x.to === m.to)) return "illegal";
    const arr = s.b.split("");
    const p = arr[m.from];
    const capture = Math.abs(m.to - m.from) > 9;
    arr[m.from] = ".";
    if (capture) arr[(m.from + m.to) / 2] = ".";
    const row = Math.floor(m.to / 8);
    const promote = !isKing(p) && ((side === 0 && row === 0) || (side === 1 && row === 7));
    arr[m.to] = promote ? p.toUpperCase() : p;
    const b = arr.join("");
    const quiet = capture || !isKing(p) ? 0 : s.quiet + 1;
    if (capture && !promote && capturesFrom(b, m.to).length) {
      return { s: { b, jump: m.to, quiet, last: [m.from, m.to] }, next: side };
    }
    const ns: CheckersState = { b, jump: -1, quiet, last: [m.from, m.to] };
    const foe = (1 - side) as Side;
    if (!legalCheckers(ns, foe).length) return { s: ns, next: foe, win: true };
    return { s: ns, next: foe, draw: quiet >= DRAW_QUIET };
  },
  bot(s, side) {
    const l = legalCheckers(s, side);
    return l.length ? l[Math.floor(Math.random() * l.length)] : null;
  },
};
