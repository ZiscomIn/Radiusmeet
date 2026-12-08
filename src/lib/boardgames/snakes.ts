/** Task 54: snakes and ladders for 2 (100 squares, classic board). */
import type { GameDef, Side } from "./core";

export const LADDERS: Record<number, number> = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
export const SNAKES: Record<number, number> = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };

/** pos 0 = not on the board yet. last = the last move (who, roll, from, to). */
export type SnakesState = { pos: [number, number]; last: { side: Side; roll: number; from: number; to: number } | null };
export type SnakesMove = { roll: number };

export const snakes: GameDef<SnakesState, SnakesMove> = {
  kind: "snakes",
  title: "Snakes and ladders",
  emoji: "🐍",
  rules: [
    "Both players start off the board. Tap Roll on your turn; your piece moves that many squares.",
    "Land on the foot of a ladder: climb up. Land on a snake's head: slide down to its tail.",
    "You need the exact number to reach 100. A roll that goes past 100 doesn't move you.",
    "Roll a 6 and you get another turn.",
    "The first to reach square 100 wins. It's just for fun: nothing is won or lost.",
  ],
  init: () => ({ pos: [0, 0], last: null }),
  apply(s, side, m) {
    const roll = m?.roll;
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) return "bad_roll";
    const from = s.pos[side];
    let to = from + roll;
    if (to > 100) to = from;
    to = LADDERS[to] ?? SNAKES[to] ?? to;
    const pos = s.pos.slice() as [number, number];
    pos[side] = to;
    const win = to === 100;
    return { s: { pos, last: { side, roll, from, to } }, next: roll === 6 && !win ? side : ((1 - side) as Side), win };
  },
  bot: () => ({ roll: Math.floor(Math.random() * 6) + 1 }),
};
