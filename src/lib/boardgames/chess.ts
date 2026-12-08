/**
 * Task 54: chess, full rules (castling, en passant, promotion, check, checkmate, stalemate,
 * 50-move rule, bare kings / single minor piece draw). Side 0 = white (moves first).
 * b = 64 chars, index 0 = a8 ... 63 = h1; "." empty, upper case = white, lower case = black.
 */
import type { GameDef, Side } from "./core";

export type ChessState = { b: string; c: string; ep: number; half: number; last: [number, number] | null; check: boolean };
export type ChessMove = { from: number; to: number; promo?: "q" | "r" | "b" | "n" };

export const START = "rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR";
export const sideOfPiece = (p: string): Side | null => (p === "." ? null : p === p.toUpperCase() ? 0 : 1);
const rc = (sq: number) => [Math.floor(sq / 8), sq % 8] as const;
const on = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Is square sq attacked by side `by`? */
export function attacked(b: string, sq: number, by: Side): boolean {
  const [r, c] = rc(sq);
  const is = (rr: number, cc: number, kinds: string) => {
    if (!on(rr, cc)) return false;
    const p = b[rr * 8 + cc];
    return p !== "." && sideOfPiece(p) === by && kinds.includes(p.toLowerCase());
  };
  const pr = by === 0 ? r + 1 : r - 1;
  if (is(pr, c - 1, "p") || is(pr, c + 1, "p")) return true;
  for (const [dr, dc] of KN) if (is(r + dr, c + dc, "n")) return true;
  for (const [dr, dc] of KG) if (is(r + dr, c + dc, "k")) return true;
  const ray = (dirs: number[][], kinds: string) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (on(rr, cc)) {
        const p = b[rr * 8 + cc];
        if (p !== ".") {
          if (sideOfPiece(p) === by && kinds.includes(p.toLowerCase())) return true;
          break;
        }
        rr += dr;
        cc += dc;
      }
    }
    return false;
  };
  return ray(DIAG, "bq") || ray(ORTH, "rq");
}

export const kingSq = (b: string, side: Side) => b.indexOf(side === 0 ? "K" : "k");
export const inCheck = (b: string, side: Side) => attacked(b, kingSq(b, side), (1 - side) as Side);

function pseudo(s: ChessState, side: Side): ChessMove[] {
  const out: ChessMove[] = [];
  const b = s.b;
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (sideOfPiece(p) !== side) continue;
    const [r, c] = rc(sq);
    const k = p.toLowerCase();
    const add = (rr: number, cc: number) => {
      if (!on(rr, cc)) return false;
      const t = b[rr * 8 + cc];
      if (t !== "." && sideOfPiece(t) === side) return false;
      out.push({ from: sq, to: rr * 8 + cc });
      return t === ".";
    };
    if (k === "p") {
      const d = side === 0 ? -1 : 1;
      const r1 = r + d;
      const promo = r1 === 0 || r1 === 7;
      const push = (to: number) => {
        if (promo) for (const pr of ["q", "r", "b", "n"] as const) out.push({ from: sq, to, promo: pr });
        else out.push({ from: sq, to });
      };
      if (on(r1, c) && b[r1 * 8 + c] === ".") {
        push(r1 * 8 + c);
        const startRow = side === 0 ? 6 : 1;
        if (r === startRow && b[(r + 2 * d) * 8 + c] === ".") out.push({ from: sq, to: (r + 2 * d) * 8 + c });
      }
      for (const dc of [-1, 1]) {
        if (!on(r1, c + dc)) continue;
        const to = r1 * 8 + c + dc;
        const t = b[to];
        if ((t !== "." && sideOfPiece(t) !== side) || to === s.ep) push(to);
      }
    } else if (k === "n") for (const [dr, dc] of KN) add(r + dr, c + dc);
    else if (k === "k") {
      for (const [dr, dc] of KG) add(r + dr, c + dc);
      // Castling (rights, empty squares, not through or out of check).
      const foe = (1 - side) as Side;
      const row = side === 0 ? 7 : 0;
      if (sq === row * 8 + 4 && !attacked(b, sq, foe)) {
        const [kk, qq] = side === 0 ? ["K", "Q"] : ["k", "q"];
        if (s.c.includes(kk) && b[row * 8 + 5] === "." && b[row * 8 + 6] === "." && !attacked(b, row * 8 + 5, foe) && !attacked(b, row * 8 + 6, foe))
          out.push({ from: sq, to: row * 8 + 6 });
        if (s.c.includes(qq) && b[row * 8 + 3] === "." && b[row * 8 + 2] === "." && b[row * 8 + 1] === "." && !attacked(b, row * 8 + 3, foe) && !attacked(b, row * 8 + 2, foe))
          out.push({ from: sq, to: row * 8 + 2 });
      }
    } else {
      const dirs = k === "b" ? DIAG : k === "r" ? ORTH : [...DIAG, ...ORTH];
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (add(rr, cc)) {
          rr += dr;
          cc += dc;
        }
      }
    }
  }
  return out;
}

/** Board after a move (no legality check). */
function play(s: ChessState, side: Side, m: ChessMove): ChessState {
  const a = s.b.split("");
  const p = a[m.from];
  const k = p.toLowerCase();
  const capture = a[m.to] !== "." || (k === "p" && m.to === s.ep);
  if (k === "p" && m.to === s.ep) a[m.to + (side === 0 ? 8 : -8)] = ".";
  if (k === "k" && Math.abs(m.to - m.from) === 2) {
    const row = Math.floor(m.from / 8) * 8;
    if (m.to % 8 === 6) [a[row + 5], a[row + 7]] = [a[row + 7], "."];
    else [a[row + 3], a[row]] = [a[row], "."];
  }
  a[m.from] = ".";
  const row = Math.floor(m.to / 8);
  a[m.to] = k === "p" && (row === 0 || row === 7) ? (side === 0 ? (m.promo ?? "q").toUpperCase() : m.promo ?? "q") : p;
  let c = s.c;
  const drop = (ch: string) => (c = c.replace(ch, ""));
  if (p === "K") (drop("K"), drop("Q"));
  if (p === "k") (drop("k"), drop("q"));
  for (const sq of [m.from, m.to]) {
    if (sq === 63) drop("K");
    if (sq === 56) drop("Q");
    if (sq === 7) drop("k");
    if (sq === 0) drop("q");
  }
  const b = a.join("");
  return {
    b,
    c,
    ep: k === "p" && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1,
    half: capture || k === "p" ? 0 : s.half + 1,
    last: [m.from, m.to],
    check: inCheck(b, (1 - side) as Side),
  };
}

export function legalChess(s: ChessState, side: Side): ChessMove[] {
  return pseudo(s, side).filter((m) => !inCheck(play(s, side, m).b, side));
}

function insufficient(b: string) {
  const rest = b.replace(/[.kK]/g, "");
  return rest === "" || rest === "n" || rest === "N" || rest === "b" || rest === "B";
}

export const chess: GameDef<ChessState, ChessMove> = {
  kind: "chess",
  title: "Chess",
  emoji: "♟️",
  rules: [
    "The player who sent the invite plays white and moves first. Tap a piece, then tap a highlighted square.",
    "King: one square any way. Queen: any distance straight or diagonal. Rook: straight. Bishop: diagonal. Knight: an L-shape, jumping over pieces.",
    "Pawns move one square forward (two on their first move) and capture one square diagonally forward. A pawn reaching the far row becomes a queen (or choose another piece).",
    "Castling: move the king two squares toward a rook that hasn't moved; the rook jumps over. Not allowed out of, through or into check.",
    "En passant: a pawn that moved two squares can be taken by a pawn beside it, as if it moved one, right away on the next move.",
    "You can never leave your own king in check. Checkmate (the king is in check and can't escape) wins.",
    "Draws: stalemate (no legal move but not in check), only kings left (or a single bishop/knight), or 50 moves each without a capture or pawn move.",
  ],
  init: () => ({ b: START, c: "KQkq", ep: -1, half: 0, last: null, check: false }),
  apply(s, side, m) {
    if (!m || !Number.isInteger(m.from) || !Number.isInteger(m.to)) return "bad_move";
    const legal = legalChess(s, side).filter((x) => x.from === m.from && x.to === m.to);
    if (!legal.length) return "illegal";
    const mv = legal.find((x) => x.promo === (m.promo ?? (legal[0].promo ? "q" : undefined)));
    if (!mv) return "bad_promo";
    const ns = play(s, side, mv);
    const foe = (1 - side) as Side;
    if (!legalChess(ns, foe).length) return ns.check ? { s: ns, next: foe, win: true } : { s: ns, next: foe, draw: true };
    return { s: ns, next: foe, draw: ns.half >= 100 || insufficient(ns.b) };
  },
  bot(s, side) {
    const l = legalChess(s, side);
    if (!l.length) return null;
    const caps = l.filter((m) => s.b[m.to] !== "." && (!m.promo || m.promo === "q"));
    const pool = caps.length && Math.random() < 0.7 ? caps : l.filter((m) => !m.promo || m.promo === "q");
    return pool[Math.floor(Math.random() * pool.length)];
  },
};
