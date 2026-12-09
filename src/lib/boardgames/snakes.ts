/** Task 54: snakes and ladders for 2 (100 squares, classic board). */
import type { GameDef, Side } from "./core";

export const LADDERS: Record<number, number> = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
export const SNAKES: Record<number, number> = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };

/** pos 0 = not on the board yet. last = the last move (who, roll, from, to). */
/** vc19: a pass (roll 0, pass true) = the player didn't tap the die in time; the turn goes over. */
export type SnakesState = { pos: [number, number]; last: { side: Side; roll: number; from: number; to: number; pass?: true } | null };
export type SnakesMove = { roll: number } | { pass: true };
/** vc19: seconds to tap the die; the opponent's phone may pass a stuck turn after PASS_BACKUP_MS. */
export const ROLL_SECONDS = 8;
export const PASS_BACKUP_MS = 30_000;

export const snakes: GameDef<SnakesState, SnakesMove> = {
  kind: "snakes",
  title: "Snakes and ladders",
  emoji: "🐍",
  rules: [
    "Both players start off the board. On your turn a big die appears: tap it to roll; your piece moves that many squares.",
    "You have 8 seconds to tap the die. If you don't, your turn passes to the other player.",
    "Land on the foot of a ladder: climb up. Land on a snake's head: slide down to its tail.",
    "You need the exact number to reach 100. A roll that goes past 100 doesn't move you.",
    "Roll a 6, or climb a ladder, and you roll again.",
    "The first to reach square 100 wins. It's just for fun: nothing is won or lost.",
  ],
  init: () => ({ pos: [0, 0], last: null }),
  apply(s, side, m) {
    const from = s.pos[side];
    if (m && "pass" in m && m.pass === true) {
      return { s: { pos: s.pos, last: { side, roll: 0, from, to: from, pass: true } }, next: (1 - side) as Side };
    }
    const roll = (m as { roll?: number } | null)?.roll as number;
    if (!Number.isInteger(roll) || roll < 1 || roll > 6) return "bad_roll";
    let to = from + roll;
    if (to > 100) to = from;
    const ladder = LADDERS[to] != null;
    to = LADDERS[to] ?? SNAKES[to] ?? to;
    const pos = s.pos.slice() as [number, number];
    pos[side] = to;
    const win = to === 100;
    return { s: { pos, last: { side, roll, from, to } }, next: (roll === 6 || ladder) && !win ? side : ((1 - side) as Side), win };
  },
  bot: () => ({ roll: Math.floor(Math.random() * 6) + 1 }),
};
