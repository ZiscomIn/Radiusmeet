/** Task 54: all board games by kind. */
import type { BoardKind, GameDef } from "./core";
import { snakes } from "./snakes";
import { checkers } from "./checkers";
import { ludo } from "./ludo";
import { chess } from "./chess";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const BOARD_GAMES: Partial<Record<BoardKind, GameDef<any, any>>> = {
  snakes,
  checkers,
  ludo,
  chess,
};
export function gameDef(kind: BoardKind) {
  const d = BOARD_GAMES[kind];
  if (!d) throw new Error(`unknown game ${kind}`);
  return d;
}
export * from "./core";
