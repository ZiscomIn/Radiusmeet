/** Task 54: 2D checkers board, seen from my side (side 1 sees it turned around). */
import { useEffect, useState } from "react";
import type { BoardProps } from "@/components/board-games";
import { legalCheckers, ownerOf, type CheckersState } from "@/lib/boardgames/checkers";

export function CheckersBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as CheckersState;
  const [sel, setSel] = useState<number | null>(null);
  useEffect(() => setSel(s.jump >= 0 ? s.jump : null), [s.b, s.jump]);
  const legal = myTurn ? legalCheckers(s, side) : [];
  const targets = new Set(legal.filter((m) => m.from === sel).map((m) => m.to));
  const movable = new Set(legal.map((m) => m.from));
  const order = Array.from({ length: 64 }, (_, i) => (side === 0 ? i : 63 - i));
  const count = (who: 0 | 1) => s.b.split("").filter((p) => ownerOf(p) === who).length;
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="grid aspect-square w-full max-w-[min(20rem,36dvh)] grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border border-border">
        {order.map((sq) => {
          const r = Math.floor(sq / 8), c = sq % 8;
          const dark = (r + c) % 2 === 1;
          const p = s.b[sq];
          const o = ownerOf(p);
          const last = s.last && (s.last[0] === sq || s.last[1] === sq);
          return (
            <button
              key={sq}
              type="button"
              data-testid={`ck-${sq}`}
              data-piece={p}
              data-target={targets.has(sq) ? "1" : undefined}
              data-movable={movable.has(sq) ? "1" : undefined}
              disabled={!dark || !myTurn}
              onClick={() => {
                if (targets.has(sq) && sel != null) {
                  onMove({ from: sel, to: sq });
                  setSel(null);
                } else if (movable.has(sq) && s.jump < 0) setSel(sq);
              }}
              className={`relative flex items-center justify-center ${dark ? "bg-[#5b3b26]" : "bg-[#e8d3b0]"} ${sel === sq ? "ring-2 ring-gold ring-inset" : ""} ${last ? "after:absolute after:inset-0 after:bg-gold/20" : ""}`}
            >
              {o != null ? (
                <span
                  className={`flex size-[78%] items-center justify-center rounded-full border-2 text-[10px] font-bold shadow ${
                    o === 0 ? "border-white/70 bg-primary text-white" : "border-black/40 bg-gold text-black"
                  } ${movable.has(sq) && sel == null ? "ring-1 ring-white/60" : ""}`}
                >
                  {p === "A" || p === "Z" ? "♛" : ""}
                </span>
              ) : targets.has(sq) ? (
                <span className="size-3 rounded-full bg-gold/80" />
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-muted">
        You: {count(side)} pieces · Them: {count((1 - side) as 0 | 1)} pieces
        {s.jump >= 0 && myTurn ? " · keep jumping!" : ""}
      </p>
    </div>
  );
}
