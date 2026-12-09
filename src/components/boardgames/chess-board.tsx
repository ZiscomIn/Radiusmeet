/** Task 54: chess board, seen from my side (black sees it turned around).
 * Task 54b: 3D board (lazy three.js chunk), 2D grid only if the 3D scene fails; 2D/3D button to switch. */
import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import type { BoardProps } from "@/components/board-games";
import { kingSq, legalChess, sideOfPiece, type ChessMove, type ChessState } from "@/lib/boardgames/chess";

const GLYPH: Record<string, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };

const Chess3DScene = lazy(() => import("@/components/boardgames/chess-3d-scene"));
/** 54b-fix (user 2026-12-09): 3D always first on every phone; 2D only when 3D fails (no WebGL, model
 * load error, render/runtime error caught by the boundary below). The 2D/3D button is a manual switch
 * for this board only (not saved, so the next game opens in 3D again). */
class Scene3DBoundary extends Component<{ onError: () => void; children: ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.bad ? null : this.props.children;
  }
}

export function ChessBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as ChessState;
  const [sel, setSel] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const [use3D, setUse3D] = useState(true);
  const [failed3D, setFailed3D] = useState(false);
  const toggle3D = () => {
    const next = !(use3D && !failed3D);
    setFailed3D(false);
    setUse3D(next);
  };
  const show3D = use3D && !failed3D;
  useEffect(() => {
    setSel(null);
    setPromo(null);
  }, [s.b]);
  const legal: ChessMove[] = myTurn ? legalChess(s, side) : [];
  const targets = new Set(legal.filter((m) => m.from === sel).map((m) => m.to));
  const movable = new Set(legal.map((m) => m.from));
  const order = Array.from({ length: 64 }, (_, i) => (side === 0 ? i : 63 - i));
  const checkSq = s.check ? kingSq(s.b, (s.last ? 1 - (sideOfPiece(s.b[s.last[1]]) ?? 0) : 0) as 0 | 1) : -1;
  const tap = (sq: number) => {
    if (sel != null && targets.has(sq)) {
      const opts = legal.filter((m) => m.from === sel && m.to === sq);
      if (opts.some((m) => m.promo)) setPromo({ from: sel, to: sq });
      else onMove({ from: sel, to: sq });
      setSel(null);
    } else if (movable.has(sq)) setSel(sq === sel ? null : sq);
    else setSel(null);
  };
  const targetList = [...targets].join(",");
  const view3D = useMemo(
    () => ({ board: s.b, side: side as 0 | 1, sel, targets: targetList ? targetList.split(",").map(Number) : [], last: s.last, checkSq }),
    [s.b, side, sel, targetList, s.last, checkSq],
  );
  const promoPicker = promo ? (
    <div data-testid="ch-promo" className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60">
      {(["q", "r", "b", "n"] as const).map((k) => (
        <button
          key={k}
          type="button"
          data-testid={`ch-promo-${k}`}
          className="flex size-11 items-center justify-center rounded-xl bg-surface text-3xl"
          onClick={() => {
            onMove({ ...promo, promo: k });
            setPromo(null);
          }}
        >
          {GLYPH[k]}
        </button>
      ))}
    </div>
  ) : null;
  const info = (
    <p className="flex items-center gap-2 text-[11px] text-muted" data-testid="ch-info">
      <span>
        You play {side === 0 ? "white" : "black"}
        {s.check ? " · Check!" : ""}
      </span>
      <button type="button" data-testid="ch-view" onClick={toggle3D} className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold">
        {show3D ? "2D" : "3D"}
      </button>
    </p>
  );
  if (show3D) {
    return (
      <div className="flex w-full flex-col items-center gap-2">
        <div data-testid="ch-3d" className="relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl">
          <Suspense fallback={<div className="h-full w-full animate-pulse rounded-xl bg-surface" />}>
            <Scene3DBoundary onError={() => setFailed3D(true)}>
              <Chess3DScene view={view3D} onTap={(sq) => myTurn && tap(sq)} onError={() => setFailed3D(true)} />
            </Scene3DBoundary>
          </Suspense>
          {promoPicker}
        </div>
        {info}
      </div>
    );
  }
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <div className="relative grid aspect-square w-full max-w-[min(20rem,36dvh)] grid-cols-8 grid-rows-8 overflow-hidden rounded-xl border border-border">
        {order.map((sq) => {
          const r = Math.floor(sq / 8), c = sq % 8;
          const light = (r + c) % 2 === 0;
          const p = s.b[sq];
          const o = sideOfPiece(p);
          const last = s.last && (s.last[0] === sq || s.last[1] === sq);
          return (
            <button
              key={sq}
              type="button"
              data-testid={`ch-${sq}`}
              data-piece={p}
              data-target={targets.has(sq) ? "1" : undefined}
              data-movable={movable.has(sq) ? "1" : undefined}
              disabled={!myTurn}
              onClick={() => tap(sq)}
              className={`relative flex items-center justify-center text-[min(7vw,1.6rem)] leading-none ${light ? "bg-[#ecd8b6]" : "bg-[#9c6b43]"} ${
                sel === sq ? "ring-2 ring-gold ring-inset" : ""
              } ${last ? "after:absolute after:inset-0 after:bg-yellow-300/30" : ""} ${checkSq === sq ? "bg-red-500/80" : ""}`}
            >
              {o != null ? (
                <span className={o === 0 ? "text-white [text-shadow:0_0_2px_#000,0_0_1px_#000]" : "text-black [text-shadow:0_0_1px_#fff8]"}>{GLYPH[p.toLowerCase()]}</span>
              ) : targets.has(sq) ? (
                <span className="size-2.5 rounded-full bg-black/30" />
              ) : null}
              {o != null && targets.has(sq) ? <span className="absolute inset-0.5 rounded-full border-2 border-black/30" /> : null}
            </button>
          );
        })}
        {promoPicker}
      </div>
      {info}
    </div>
  );
}
