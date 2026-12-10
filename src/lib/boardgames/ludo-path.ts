/** Task 54b: shared geometry for the ludo boards (2D grid + 3D scene).
 * Grid units: the board is 15x15, x = column 0..15 left to right, y = row 0..15 top to bottom.
 * scripts/3d/ludo_build.py builds the 3D board with the SAME track, so pieces stand on the modelled squares. */
import { HOME, absSquare } from "./ludo";

export type RC = [number, number];
/** The 52 track squares [row, col], index 0 = red's start (6,1). */
export const TRACK: RC[] = (() => {
  const t: RC[] = [];
  for (let c = 1; c <= 5; c++) t.push([6, c]);
  for (let r = 5; r >= 0; r--) t.push([r, 6]);
  t.push([0, 7]);
  for (let r = 0; r <= 5; r++) t.push([r, 8]);
  for (let c = 9; c <= 14; c++) t.push([6, c]);
  t.push([7, 14]);
  for (let c = 14; c >= 9; c--) t.push([8, c]);
  for (let r = 9; r <= 14; r++) t.push([r, 8]);
  t.push([14, 7]);
  for (let r = 14; r >= 9; r--) t.push([r, 6]);
  for (let c = 5; c >= 0; c--) t.push([8, c]);
  t.push([7, 0]);
  t.push([6, 0]);
  return t;
})();

/** Yard spots (centre points, grid units): red top-left, yellow bottom-right. */
const YARD_C: [number, number][] = [[3, 3], [12, 12]];
const YARD_OFF: [number, number][] = [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]];

/** Centre point (x, y in grid units) of piece i of `side` at progress p. */
export function pieceXY(side: 0 | 1, p: number, i: number): [number, number] {
  if (p === -1) return [YARD_C[side][0] + YARD_OFF[i][0], YARD_C[side][1] + YARD_OFF[i][1]];
  let r: number, c: number;
  if (p <= 50) [r, c] = TRACK[absSquare(side, p)];
  else if (p < HOME) [r, c] = side === 0 ? [7, p - 50] : [7, 14 - (p - 50)];
  else return [7.5 + (side === 0 ? -0.75 : 0.75), 7.5 + (i - 1.5) * 0.32]; // home triangle
  return [c + 0.5, r + 0.5];
}

/** Progress values a piece passes through, one box at a time (excluding `from`). */
export function walkPath(from: number, to: number): number[] {
  if (from === to) return [];
  if (from === -1) return to === 0 ? [0] : [to];
  if (to === -1 || to < from) return [to]; // sent back to the yard (or out of sync): one jump
  const out: number[] = [];
  for (let p = from + 1; p <= to; p++) out.push(p);
  return out;
}

export const HOP_MS = 360;
export const BACK_MS = 900;
