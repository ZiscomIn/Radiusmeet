/** Task 54b: shared geometry + move timeline for snakes and ladders (2D board, 3D scene).
 * Grid units: the board is 10x10, x 0..10 left to right, y 0..10 top to bottom, 1 square = 1.
 * scripts/3d/snakes_build.py uses the SAME snake curve formula, so a piece slides along the
 * snake that is drawn / modelled. */
import { LADDERS, SNAKES } from "./snakes";

export type Pt = [number, number];

/** Centre of square n (1..100). 0 = the start spot just below square 1. */
export function cellXY(n: number): Pt {
  if (n <= 0) return [0.5, 10.5];
  const i = n - 1;
  const row = Math.floor(i / 10);
  const col = row % 2 === 0 ? i % 10 : 9 - (i % 10);
  return [col + 0.5, 9 - row + 0.5];
}

/** Point t (0 = head, 1 = tail) on the wavy snake from square `head` to square `tail`. */
export function snakePoint(head: number, tail: number, t: number): Pt {
  const [hx, hy] = cellXY(head);
  const [tx, ty] = cellXY(tail);
  const dx = tx - hx, dy = ty - hy;
  const L = Math.hypot(dx, dy) || 1;
  const waves = Math.max(1, Math.round(L / 2.2));
  const amp = Math.min(0.42, 0.14 + 0.05 * L);
  const w = amp * Math.sin(Math.PI * waves * t);
  return [hx + dx * t - (dy / L) * w, hy + dy * t + (dx / L) * w];
}

/** One step of a move animation: a hop to the next square, or a slide along a ladder / snake. */
export type WalkStep = { kind: "hop"; from: number; to: number } | { kind: "ladder" | "snake"; from: number; to: number };

/** Box-by-box steps for a move from `from` with `roll`, ending at `to` (game logic result). */
export function walkSteps(from: number, roll: number, to: number): WalkStep[] {
  const land = from + roll;
  if (land > 100) return []; // overshoot: the piece stays
  const out: WalkStep[] = [];
  for (let n = from; n < land; n++) out.push({ kind: "hop", from: n, to: n + 1 });
  if (to !== land) out.push({ kind: LADDERS[land] === to ? "ladder" : SNAKES[land] === to ? "snake" : to > land ? "ladder" : "snake", from: land, to });
  return out;
}

/** Steps when the shown square is out of sync (missed update): walk forward box by box, else slide. */
export function catchUpSteps(from: number, to: number): WalkStep[] {
  if (to === from) return [];
  if (to > from && to - from <= 6) return Array.from({ length: to - from }, (_, i) => ({ kind: "hop" as const, from: from + i, to: from + i + 1 }));
  return [{ kind: to > from ? "ladder" : "snake", from, to }];
}

export const HOP_MS = 380;
export const slideMs = (s: WalkStep) => {
  const [ax, ay] = cellXY(s.from);
  const [bx, by] = cellXY(s.to);
  return Math.min(2200, 500 + Math.hypot(bx - ax, by - ay) * 170);
};
export const stepMs = (s: WalkStep) => (s.kind === "hop" ? HOP_MS : slideMs(s));

/** Position (grid units) + lift (0..1, for a hop arc) at progress p (0..1) of a step. */
export function stepPoint(s: WalkStep, p: number): { x: number; y: number; lift: number } {
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  if (s.kind === "snake" && SNAKES[s.from] === s.to) {
    const [x, y] = snakePoint(s.from, s.to, e);
    return { x, y, lift: 0 };
  }
  const [ax, ay] = cellXY(s.from);
  const [bx, by] = cellXY(s.to);
  return { x: ax + (bx - ax) * e, y: ay + (by - ay) * e, lift: s.kind === "hop" ? Math.sin(Math.PI * p) : 0 };
}
