/** Task 54: 2D snakes and ladders board (10x10, square 1 bottom-left, zig-zag up). */
import type { BoardProps } from "@/components/board-games";
import { rollDie } from "@/lib/boardgames/core";
import { LADDERS, SNAKES, type SnakesState } from "@/lib/boardgames/snakes";

const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
/** Centre of square n (1..100) in a 0..10 grid. */
function xy(n: number): [number, number] {
  const i = n - 1;
  const row = Math.floor(i / 10);
  const col = row % 2 === 0 ? i % 10 : 9 - (i % 10);
  return [col + 0.5, 9 - row + 0.5];
}

export function SnakesBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as SnakesState;
  const cells = [];
  for (let r = 9; r >= 0; r--) {
    for (let c = 0; c < 10; c++) {
      const n = r * 10 + (r % 2 === 0 ? c + 1 : 10 - c);
      cells.push(
        <div key={n} className={`flex items-start justify-start p-0.5 text-[8px] leading-none text-muted ${(r + c) % 2 ? "bg-surface" : "bg-gold/10"}`}>
          {n}
        </div>,
      );
    }
  }
  const tok = (who: 0 | 1) => {
    const p = s.pos[who];
    if (!p) return null;
    const [x, y] = xy(p);
    const dx = who === 0 ? -0.18 : 0.18;
    return <circle key={who} cx={x + dx} cy={y + 0.1} r={0.28} className={who === 0 ? "fill-primary" : "fill-gold"} stroke="white" strokeWidth={0.06} />;
  };
  const meName = (who: 0 | 1) => (who === side ? "You" : "Them");
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10">{cells}</div>
        <svg viewBox="0 0 10 10" className="pointer-events-none absolute inset-0 h-full w-full">
          {Object.entries(LADDERS).map(([a, b]) => {
            const [x1, y1] = xy(+a);
            const [x2, y2] = xy(b);
            return <line key={"l" + a} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3fb950" strokeWidth={0.14} strokeLinecap="round" strokeDasharray="0.25 0.12" />;
          })}
          {Object.entries(SNAKES).map(([a, b]) => {
            const [x1, y1] = xy(+a);
            const [x2, y2] = xy(b);
            const mx = (x1 + x2) / 2 + 0.8;
            const my = (y1 + y2) / 2;
            return (
              <g key={"s" + a}>
                <path d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`} stroke="#e5534b" strokeWidth={0.16} fill="none" strokeLinecap="round" />
                <circle cx={x1} cy={y1} r={0.16} fill="#e5534b" />
              </g>
            );
          })}
          {tok(0)}
          {tok(1)}
        </svg>
      </div>
      <div className="flex w-full items-center justify-between text-xs">
        <span data-testid="snakes-pos-me" data-pos={s.pos[side]}>
          <span className={`mr-1 inline-block size-2.5 rounded-full ${side === 0 ? "bg-primary" : "bg-gold"}`} />
          {meName(side)}: {s.pos[side] || "start"}
        </span>
        <span className="text-2xl leading-none" data-testid="snakes-last" data-roll={s.last?.roll ?? 0}>
          {s.last ? DICE[s.last.roll] : ""}
        </span>
        <span data-testid="snakes-pos-peer" data-pos={s.pos[1 - side]}>
          <span className={`mr-1 inline-block size-2.5 rounded-full ${side === 1 ? "bg-primary" : "bg-gold"}`} />
          {meName((1 - side) as 0 | 1)}: {s.pos[1 - side] || "start"}
        </span>
      </div>
      {s.last ? (
        <p className="text-[11px] text-muted">
          {s.last.side === side ? "You" : "They"} rolled {s.last.roll}: {s.last.from || "start"} → {s.last.to}
          {LADDERS[s.last.from + s.last.roll] ? " (ladder!)" : SNAKES[s.last.from + s.last.roll] ? " (snake!)" : ""}
        </p>
      ) : null}
      <button type="button" data-testid="snakes-roll" disabled={!myTurn} onClick={() => onMove({ roll: rollDie() })} className="rounded-full bg-primary px-6 py-2 text-sm text-primary-fg disabled:opacity-40">
        🎲 Roll
      </button>
    </div>
  );
}
