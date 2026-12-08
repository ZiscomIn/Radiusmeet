/** Task 54: 2D ludo board (15x15). Red (side 0) top-left, yellow (side 1) bottom-right. */
import type { BoardProps } from "@/components/board-games";
import { rollDie } from "@/lib/boardgames/core";
import { HOME, SAFE, absSquare, movableTokens, type LudoState } from "@/lib/boardgames/ludo";

type RC = [number, number];
/** The 52 track squares, index 0 = red's start (6,1). */
const TRACK: RC[] = (() => {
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
const YARD: [RC[], RC[]] = [
  [[2, 2], [2, 3], [3, 2], [3, 3]],
  [[11, 11], [11, 12], [12, 11], [12, 12]],
];
const COL = ["#e5534b", "#e3b341"];
const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];

function cellOf(side: 0 | 1, p: number, i: number): RC {
  if (p === -1) return YARD[side][i];
  if (p <= 50) return TRACK[absSquare(side, p)];
  if (p < HOME) return side === 0 ? [7, p - 50] : [7, 14 - (p - 50)];
  return [7, 7];
}

function cellColour(r: number, c: number): string {
  if (r < 6 && c < 6) return "bg-[#e5534b]/35";
  if (r > 8 && c > 8) return "bg-[#e3b341]/35";
  if (r < 6 && c > 8) return "bg-emerald-600/15";
  if (r > 8 && c < 6) return "bg-sky-600/15";
  if (r === 7 && c >= 1 && c <= 5) return "bg-[#e5534b]/70";
  if (r === 7 && c >= 9 && c <= 13) return "bg-[#e3b341]/70";
  if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return "bg-gradient-to-br from-[#e5534b]/60 to-[#e3b341]/60";
  return "bg-surface";
}

export function LudoBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as LudoState;
  const safe = new Set(SAFE.map((i) => TRACK[i].join(",")));
  const movable = new Set(myTurn && s.roll ? movableTokens(s, side) : []);
  const cells = [];
  for (let r = 0; r < 15; r++)
    for (let c = 0; c < 15; c++)
      cells.push(
        <div key={`${r},${c}`} className={`flex items-center justify-center border-[0.5px] border-black/10 text-[9px] text-white/60 ${cellColour(r, c)}`}>
          {safe.has(`${r},${c}`) ? "★" : ""}
        </div>,
      );
  // Pieces, nudged apart when several share a square.
  const seen = new Map<string, number>();
  const pieces: { side: 0 | 1; i: number; r: number; c: number; k: number }[] = [];
  for (const who of [0, 1] as const)
    s.t[who].forEach((p, i) => {
      const [r, c] = cellOf(who, p, i);
      const key = `${r},${c}`;
      const k = seen.get(key) ?? 0;
      seen.set(key, k + 1);
      pieces.push({ side: who, i, r, c, k });
    });
  const pct = 100 / 15;
  const last = s.last;
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border">
        <div className="grid h-full w-full grid-cols-[repeat(15,1fr)] grid-rows-[repeat(15,1fr)]">{cells}</div>
        {pieces.map((p) => {
          const mine = p.side === side;
          const can = mine && movable.has(p.i);
          return (
            <button
              key={`${p.side}-${p.i}`}
              type="button"
              data-testid={mine ? `ludo-token-${p.i}` : `ludo-foe-${p.i}`}
              data-pos={s.t[p.side][p.i]}
              data-movable={can ? "1" : undefined}
              disabled={!can}
              onClick={() => onMove({ token: p.i })}
              style={{
                left: `${p.c * pct + pct * 0.15 + p.k * pct * 0.18}%`,
                top: `${p.r * pct + pct * 0.15 - p.k * pct * 0.12}%`,
                width: `${pct * 0.7}%`,
                height: `${pct * 0.7}%`,
                background: COL[p.side],
                position: "absolute",
              }}
              className={`absolute rounded-full border-2 border-white shadow ${can ? "animate-pulse ring-2 ring-white" : ""}`}
            />
          );
        })}
      </div>
      <div className="flex w-full items-center justify-between text-xs">
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: COL[side] }} />
          You: {s.t[side].filter((p) => p === HOME).length}/4 home
        </span>
        <span className="text-2xl leading-none" data-testid="ludo-dice" data-roll={s.roll || last?.roll || 0}>
          {DICE[s.roll || last?.roll || 0]}
        </span>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: COL[1 - side] }} />
          Them: {s.t[1 - side].filter((p) => p === HOME).length}/4 home
        </span>
      </div>
      {last && !s.roll ? (
        <p className="text-[11px] text-muted">
          {last.side === side ? "You" : "They"} rolled {last.roll}
          {"pass" in last ? ": no move" : "cut" in last && last.cut ? ": sent a piece back!" : ""}
        </p>
      ) : null}
      {myTurn && s.roll ? (
        <p className="text-xs" data-testid="ludo-pick">
          You rolled {s.roll}: tap a glowing piece
        </p>
      ) : (
        <button type="button" data-testid="ludo-roll" disabled={!myTurn} onClick={() => onMove({ roll: rollDie() })} className="rounded-full bg-primary px-6 py-2 text-sm text-primary-fg disabled:opacity-40">
          🎲 Roll
        </button>
      )}
    </div>
  );
}
