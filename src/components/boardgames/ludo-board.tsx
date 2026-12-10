/** Task 54: ludo board (15x15). Red (side 0) top-left, yellow (side 1) bottom-right.
 * Task 54b: 3D board first (lazy three.js chunk), this 2D board only if 3D fails; 2D/3D button to switch.
 * Both play every move the same way: the die rolls, then the piece walks one box at a time. */
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import type { BoardProps } from "@/components/board-games";
import { rollDie } from "@/lib/boardgames/core";
import { HOME, SAFE, movableTokens, type LudoState } from "@/lib/boardgames/ludo";
import { TRACK } from "@/lib/boardgames/ludo-path";
import { ludoXY, stackOffsets, useLudoWalk, type LudoWalk } from "@/components/boardgames/use-ludo-walk";

const COL = ["#e5534b", "#e3b341"];
const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const Ludo3DScene = lazy(() => import("@/components/boardgames/ludo-3d-scene"));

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

function Board2D({ walk, side, movable, onPick }: { walk: LudoWalk; side: 0 | 1; movable: Set<number>; onPick: (i: number) => void }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!walk.step) return;
    let raf = requestAnimationFrame(function f(t) {
      setNow(t);
      raf = requestAnimationFrame(f);
    });
    return () => cancelAnimationFrame(raf);
  }, [walk.step]);
  const safe = new Set(SAFE.map((i) => TRACK[i].join(",")));
  const cells = [];
  for (let r = 0; r < 15; r++)
    for (let c = 0; c < 15; c++)
      cells.push(
        <div key={`${r},${c}`} className={`flex items-center justify-center border-[0.5px] border-black/10 text-[9px] text-white/60 ${cellColour(r, c)}`}>
          {safe.has(`${r},${c}`) ? "★" : ""}
        </div>,
      );
  const offs = stackOffsets(walk);
  const pct = 100 / 15;
  const t = walk.step ? now : performance.now();
  return (
    <div data-testid="ludo-2d" className="relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border">
      <div className="grid h-full w-full grid-cols-[repeat(15,1fr)] grid-rows-[repeat(15,1fr)]">{cells}</div>
      {([0, 1] as const).flatMap((who) =>
        [0, 1, 2, 3].map((i) => {
          const mine = who === side;
          const can = mine && movable.has(i);
          const p = ludoXY(walk, who, i, t);
          const off = offs.get(`${who}-${i}`) ?? [0, 0];
          return (
            <button
              key={`${who}-${i}`}
              type="button"
              data-testid={mine ? `ludo-token-${i}` : `ludo-foe-${i}`}
              data-pos={walk.shown[who][i]}
              data-movable={can ? "1" : undefined}
              disabled={!can}
              onClick={() => onPick(i)}
              style={{
                left: `${(p.x + off[0] - 0.35) * pct}%`,
                top: `${(p.y + off[1] - 0.35 - p.lift * 0.4) * pct}%`,
                width: `${pct * 0.7}%`,
                height: `${pct * 0.7}%`,
                background: COL[who],
                position: "absolute",
              }}
              className={`absolute rounded-full border-2 border-white shadow ${can ? "animate-pulse ring-2 ring-white" : ""}`}
            />
          );
        }),
      )}
    </div>
  );
}

export function LudoBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as LudoState;
  const walk = useLudoWalk(s);
  const [use3D, setUse3D] = useState(true);
  const [failed3D, setFailed3D] = useState(false);
  const show3D = use3D && !failed3D;
  const settled = !walk.busy;
  const movableList = myTurn && s.roll && settled ? movableTokens(s, side) : [];
  const movable = new Set(movableList);
  const pick = (i: number) => {
    if (movable.has(i)) void onMove({ token: i });
  };
  const last = s.last;
  const home = (who: number) => walk.shown[who].filter((p) => p === HOME).length;
  return (
    <div className="flex w-full flex-col items-center gap-2" data-testid="ludo-board" data-shown={walk.shown.map((x) => x.join(",")).join("|")} data-busy={walk.busy ? "1" : "0"}>
      {show3D ? (
        <div data-testid="ludo-3d" className="relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl">
          <Suspense fallback={<div className="h-full w-full animate-pulse rounded-xl bg-surface" />}>
            <Scene3DBoundary onError={() => setFailed3D(true)}>
              <Ludo3DScene walk={walk} side={side as 0 | 1} movable={movableList} onPick={pick} onError={() => setFailed3D(true)} />
            </Scene3DBoundary>
          </Suspense>
        </div>
      ) : (
        <Board2D walk={walk} side={side as 0 | 1} movable={movable} onPick={pick} />
      )}
      <div className="flex w-full items-center justify-between text-xs">
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: COL[side] }} />
          You: {home(side)}/4 home
        </span>
        <span className="text-2xl leading-none" data-testid="ludo-dice" data-roll={s.roll || last?.roll || 0}>
          {walk.dice ? <span className="inline-block animate-spin">🎲</span> : DICE[s.roll || last?.roll || 0]}
        </span>
        <span>
          <span className="mr-1 inline-block size-2.5 rounded-full" style={{ background: COL[1 - side] }} />
          Them: {home(1 - side)}/4 home
        </span>
      </div>
      {last && !s.roll && settled ? (
        <p className="text-[11px] text-muted">
          {last.side === side ? "You" : "They"} rolled {last.roll}
          {"pass" in last ? ": no move" : "cut" in last && last.cut ? ": sent a piece back!" : ""}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        {myTurn && s.roll ? (
          <p className="text-xs" data-testid="ludo-pick">
            {settled ? `You rolled ${s.roll}: tap a glowing piece` : "Rolling…"}
          </p>
        ) : (
          <button type="button" data-testid="ludo-roll" disabled={!myTurn || !settled} onClick={() => onMove({ roll: rollDie() })} className="rounded-full bg-primary px-6 py-2 text-sm text-primary-fg disabled:opacity-40">
            🎲 Roll
          </button>
        )}
        <button
          type="button"
          data-testid="ludo-view"
          onClick={() => {
            setFailed3D(false);
            setUse3D(!show3D);
          }}
          className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold"
        >
          {show3D ? "2D" : "3D"}
        </button>
      </div>
    </div>
  );
}
