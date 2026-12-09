/** Task 54: snakes and ladders board (10x10, square 1 bottom-left, zig-zag up).
 * Task 54b: 3D board first (lazy three.js chunk), this 2D board only if 3D fails; 2D/3D button to switch.
 * Both play every move the same way: dice, then the piece walks box by box, then ladder / snake slide. */
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { BoardProps } from "@/components/board-games";
import { rollDie } from "@/lib/boardgames/core";
import { LADDERS, ROLL_SECONDS, SNAKES, type SnakesState } from "@/lib/boardgames/snakes";
import { cellXY, snakePoint } from "@/lib/boardgames/snakes-path";
import { tokenXY, useSnakesWalk, type SnakesWalk } from "@/components/boardgames/use-snakes-walk";

const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
const Snakes3DScene = lazy(() => import("@/components/boardgames/snakes-3d-scene"));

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

function Board2D({ walk }: { walk: SnakesWalk }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!walk.step) return;
    let raf = requestAnimationFrame(function f(t) {
      setNow(t);
      raf = requestAnimationFrame(f);
    });
    return () => cancelAnimationFrame(raf);
  }, [walk.step]);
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
    if (!walk.shown[who] && !(walk.step && walk.step.who === who)) return null;
    const p = tokenXY(walk, who, walk.step ? now : performance.now());
    const dx = who === 0 ? -0.18 : 0.18;
    return (
      <circle
        key={who}
        data-testid={`snakes-tok-${who}`}
        data-sq={walk.shown[who]}
        cx={p.x + dx}
        cy={p.y + 0.1 - p.lift * 0.35}
        r={0.28}
        className={who === 0 ? "fill-primary" : "fill-gold"}
        stroke="white"
        strokeWidth={0.06}
      />
    );
  };
  return (
    <div data-testid="snakes-2d" className="relative aspect-square w-full max-w-[min(20rem,36dvh)] overflow-hidden rounded-xl border border-border">
      <div className="grid h-full w-full grid-cols-10 grid-rows-10">{cells}</div>
      <svg viewBox="0 0 10 10" className="pointer-events-none absolute inset-0 h-full w-full">
        {Object.entries(LADDERS).map(([a, b]) => {
          const [x1, y1] = cellXY(+a);
          const [x2, y2] = cellXY(b);
          return <line key={"l" + a} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3fb950" strokeWidth={0.14} strokeLinecap="round" strokeDasharray="0.25 0.12" />;
        })}
        {Object.entries(SNAKES).map(([a, b]) => {
          const pts = Array.from({ length: 25 }, (_, i) => snakePoint(+a, b, i / 24));
          const [hx, hy] = pts[0];
          return (
            <g key={"s" + a}>
              <polyline points={pts.map((p) => p.join(",")).join(" ")} stroke="#e5534b" strokeWidth={0.16} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={hx} cy={hy} r={0.16} fill="#e5534b" />
            </g>
          );
        })}
        {tok(0)}
        {tok(1)}
      </svg>
    </div>
  );
}

/** vc19: the big die over the board. Waiting: tap to roll, 8 s ring; rolling: it tumbles. */
function BigDie({ waiting, rolling, face, onRoll, onTimeout }: { waiting: boolean; rolling: boolean; face: number; onRoll: () => void | Promise<boolean>; onTimeout: () => void | Promise<boolean> }) {
  const [left, setLeft] = useState(ROLL_SECONDS * 1000);
  const [tapped, setTapped] = useState(false);
  const [err, setErr] = useState(false);
  const [round, setRound] = useState(0);
  const tappedRef = useRef(false);
  // BUG-080: a failed save shows the die again and restarts the countdown.
  const send = async (fn: () => void | Promise<boolean>) => {
    const ok = await fn();
    if (ok === false) {
      setErr(true);
      setRound((r) => r + 1);
    } else setErr(false);
  };
  useEffect(() => {
    if (!waiting) return;
    setTapped(false);
    tappedRef.current = false;
    const end = performance.now() + ROLL_SECONDS * 1000;
    let done = false;
    let raf = requestAnimationFrame(function f(t) {
      const l = Math.max(0, end - t);
      setLeft(l);
      if (l <= 0 && !done) {
        done = true;
        if (!tappedRef.current) {
          tappedRef.current = true;
          void send(onTimeout);
        }
        return;
      }
      raf = requestAnimationFrame(f);
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, round]);
  if (!(waiting && !tapped) && !rolling) return null;
  const frac = left / (ROLL_SECONDS * 1000);
  const C = 2 * Math.PI * 46;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/25" data-testid="snakes-die-layer">
      <button
        type="button"
        data-testid="snakes-roll"
        data-left={Math.ceil(left / 1000)}
        disabled={!waiting || tapped}
        aria-label="Tap the die to roll"
        onClick={() => {
          if (tappedRef.current) return;
          tappedRef.current = true;
          setTapped(true);
          void send(onRoll);
        }}
        className="pointer-events-auto relative flex size-32 items-center justify-center"
      >
        {waiting && !tapped ? (
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="5" />
            <circle cx="50" cy="50" r="46" fill="none" stroke={frac < 0.3 ? "#e5534b" : "#3fb950"} strokeWidth="5" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
          </svg>
        ) : null}
        <span className={`text-[5.5rem] leading-none text-white drop-shadow-lg ${rolling ? "animate-spin" : "animate-bounce"}`}>{rolling ? "🎲" : DICE[face] || "🎲"}</span>
        {waiting && !tapped ? <span className="absolute -bottom-5 text-xs font-semibold text-white drop-shadow">Tap to roll · {Math.ceil(left / 1000)}s</span> : null}
        {waiting && !tapped && err ? <span data-testid="snakes-roll-error" className="absolute -top-6 whitespace-nowrap rounded bg-black/60 px-2 text-xs font-semibold text-white">Couldn't roll, tap again</span> : null}
      </button>
    </div>
  );
}

export function SnakesBoard({ state, side, myTurn, onMove }: BoardProps) {
  const s = state as SnakesState;
  const walk = useSnakesWalk(s);
  const [use3D, setUse3D] = useState(true);
  const [failed3D, setFailed3D] = useState(false);
  const show3D = use3D && !failed3D;
  const toggle3D = () => {
    setFailed3D(false);
    setUse3D(!show3D);
  };
  const meName = (who: 0 | 1) => (who === side ? "You" : "Them");
  const settled = !walk.busy;
  const waiting = myTurn && settled;
  return (
    <div className="flex w-full flex-col items-center gap-2" data-testid="snakes-board" data-shown={walk.shown.join(",")} data-busy={walk.busy ? "1" : "0"}>
      <div className="relative w-full flex justify-center">
      {show3D ? (
        <div data-testid="snakes-3d" className="relative aspect-square w-full max-w-[min(22rem,40dvh)] overflow-hidden rounded-xl">
          <Suspense fallback={<div className="h-full w-full animate-pulse rounded-xl bg-surface" />}>
            <Scene3DBoundary onError={() => setFailed3D(true)}>
              <Snakes3DScene walk={walk} onError={() => setFailed3D(true)} />
            </Scene3DBoundary>
          </Suspense>
        </div>
      ) : (
        <Board2D walk={walk} />
      )}
        <BigDie
          waiting={waiting}
          rolling={!show3D && Boolean(walk.dice)}
          face={s.last?.roll ?? 0}
          onRoll={() => onMove({ roll: rollDie() })}
          onTimeout={() => onMove({ pass: true })}
        />
      </div>
      <div className="flex w-full items-center justify-between text-xs">
        <span data-testid="snakes-pos-me" data-pos={s.pos[side]}>
          <span className={`mr-1 inline-block size-2.5 rounded-full ${side === 0 ? "bg-primary" : "bg-gold"}`} />
          {meName(side)}: {walk.shown[side] || "start"}
        </span>
        <span className="text-2xl leading-none" data-testid="snakes-last" data-roll={s.last?.roll ?? 0}>
          {walk.dice ? <span className="inline-block animate-spin">🎲</span> : s.last ? DICE[s.last.roll] : ""}
        </span>
        <span data-testid="snakes-pos-peer" data-pos={s.pos[1 - side]}>
          <span className={`mr-1 inline-block size-2.5 rounded-full ${side === 1 ? "bg-primary" : "bg-gold"}`} />
          {meName((1 - side) as 0 | 1)}: {walk.shown[1 - side] || "start"}
        </span>
      </div>
      {s.last?.pass && settled ? (
        <p className="text-[11px] text-muted" data-testid="snakes-passed">{s.last.side === side ? "You" : "They"} didn't roll in time: turn passed.</p>
      ) : s.last && settled ? (
        <p className="text-[11px] text-muted">
          {s.last.side === side ? "You" : "They"} rolled {s.last.roll}: {s.last.from || "start"} → {s.last.to}
          {LADDERS[s.last.from + s.last.roll] ? " (ladder! roll again)" : SNAKES[s.last.from + s.last.roll] ? " (snake!)" : ""}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <span className="text-[11px] text-muted">{waiting ? "Your turn: tap the die" : myTurn ? "" : "Their turn"}</span>
        <button type="button" data-testid="snakes-view" onClick={toggle3D} className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold">
          {show3D ? "2D" : "3D"}
        </button>
      </div>
    </div>
  );
}
