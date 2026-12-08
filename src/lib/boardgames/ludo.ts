/**
 * Task 54: ludo for 2 (red = side 0, yellow = side 1, opposite corners), 4 pieces each.
 * Piece progress: -1 = in the yard, 0..50 = on the main track (square (start + p) % 52),
 * 51..55 = own home column, 56 = home. A turn is two writes: roll, then pick a piece.
 */
import type { GameDef, Side } from "./core";

export const HOME = 56;
export const STARTS = [0, 26];
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
export type LudoState = {
  t: [number[], number[]];
  /** Current roll waiting for a piece choice (0 = roll first). */
  roll: number;
  sixes: number;
  last: { side: Side; roll: number; token: number; from: number; to: number; cut: boolean } | { side: Side; roll: number; pass: true } | null;
};
export type LudoMove = { roll: number } | { token: number };

export const absSquare = (side: Side, p: number) => (STARTS[side] + p) % 52;

export function movableTokens(s: LudoState, side: Side, roll = s.roll): number[] {
  const out: number[] = [];
  s.t[side].forEach((p, i) => {
    if (p === -1 ? roll === 6 : p !== HOME && p + roll <= HOME) out.push(i);
  });
  return out;
}

export const ludo: GameDef<LudoState, LudoMove> = {
  kind: "ludo",
  title: "Ludo",
  emoji: "🎲",
  rules: [
    "Each player has 4 pieces in their corner (you are red or yellow). Tap Roll, then tap the piece to move.",
    "Roll a 6 to bring a piece out onto your start square.",
    "Pieces go once around the board, then up your own coloured path to the centre (home).",
    "Land on your opponent's piece to send it back to their corner, except on the star and start squares (safe).",
    "Roll a 6, send a piece back or reach home and you roll again. Three 6s in a row lose the turn.",
    "You need the exact number to reach home. If no piece can move, the turn passes.",
    "Bring all 4 pieces home first to win. It's just for fun: nothing is won or lost.",
  ],
  init: () => ({ t: [[-1, -1, -1, -1], [-1, -1, -1, -1]], roll: 0, sixes: 0, last: null }),
  apply(s, side, m) {
    const foe = (1 - side) as Side;
    if ("roll" in m) {
      if (s.roll) return "pick_a_piece";
      const roll = m.roll;
      if (!Number.isInteger(roll) || roll < 1 || roll > 6) return "bad_roll";
      const sixes = roll === 6 ? s.sixes + 1 : 0;
      if (sixes >= 3 || !movableTokens(s, side, roll).length) {
        return { s: { ...s, roll: 0, sixes: 0, last: { side, roll, pass: true } }, next: foe };
      }
      return { s: { ...s, roll, sixes }, next: side };
    }
    if (!("token" in m)) return "bad_move";
    const i = m.token;
    if (!s.roll) return "roll_first";
    if (!Number.isInteger(i) || !movableTokens(s, side).includes(i)) return "illegal";
    const t: [number[], number[]] = [s.t[0].slice(), s.t[1].slice()];
    const from = t[side][i];
    const to = from === -1 ? 0 : from + s.roll;
    t[side][i] = to;
    let cut = false;
    if (to <= 50) {
      const sq = absSquare(side, to);
      if (!SAFE.includes(sq)) {
        t[foe] = t[foe].map((p) => (p >= 0 && p <= 50 && absSquare(foe, p) === sq ? ((cut = true), -1) : p));
      }
    }
    const win = t[side].every((p) => p === HOME);
    const again = !win && (s.roll === 6 || cut || to === HOME);
    return {
      s: { t, roll: 0, sixes: again && s.roll === 6 ? s.sixes : 0, last: { side, roll: s.roll, token: i, from, to, cut } },
      next: again ? side : foe,
      win,
    };
  },
  bot(s, side) {
    if (!s.roll) return { roll: Math.floor(Math.random() * 6) + 1 };
    const l = movableTokens(s, side);
    if (!l.length) return null;
    // Prefer the piece furthest along.
    return { token: l.reduce((a, b) => (s.t[side][b] > s.t[side][a] ? b : a)) };
  },
};
