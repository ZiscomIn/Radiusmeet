/** Task 54b: plays each snakes-and-ladders move as an animation, the same on both phones:
 * dice roll, then the piece walks ONE BOX AT A TIME to the rolled square, then slides along the
 * ladder / snake. Moves that arrive while one is playing are queued. Used by the 2D and 3D boards. */
import { useEffect, useRef, useState } from "react";
import { catchUpSteps, cellXY, stepMs, stepPoint, walkSteps, type WalkStep } from "@/lib/boardgames/snakes-path";
import type { SnakesState } from "@/lib/boardgames/snakes";

export const DICE_MS = 1300;
type Job = { who: 0 | 1; roll: number | null; steps: WalkStep[] };
export type SnakesWalk = {
  /** squares currently shown (updated as each box is reached) */
  shown: [number, number];
  /** the step playing now (renderers interpolate with stepPoint), t0 = performance.now() at start */
  step: { who: 0 | 1; s: WalkStep; t0: number; dur: number } | null;
  dice: { roll: number; who: 0 | 1; t0: number; dur: number } | null;
  busy: boolean;
};

export function useSnakesWalk(s: SnakesState): SnakesWalk {
  const [w, setW] = useState<SnakesWalk>({ shown: [s.pos[0], s.pos[1]], step: null, dice: null, busy: false });
  const planned = useRef<[number, number]>([s.pos[0], s.pos[1]]);
  const lastKey = useRef(JSON.stringify(s.last));
  const queue = useRef<Job[]>([]);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shown = useRef<[number, number]>([s.pos[0], s.pos[1]]);
  const reduced = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const k = reduced ? 0.25 : 1;

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    const key = JSON.stringify(s.last);
    const newMove = key !== lastKey.current;
    lastKey.current = key;
    for (const who of [0, 1] as const) {
      const from = planned.current[who];
      const to = s.pos[who];
      const l = s.last;
      if (newMove && l && l.roll > 0 && l.side === who && l.from === from && l.to === to) {
        queue.current.push({ who, roll: l.roll, steps: walkSteps(from, l.roll, to) });
      } else if (from !== to) {
        queue.current.push({ who, roll: null, steps: catchUpSteps(from, to) });
      }
      planned.current[who] = to;
    }
    pump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.pos[0], s.pos[1], JSON.stringify(s.last)]);

  function pump() {
    if (running.current) return;
    const job = queue.current.shift();
    if (!job) {
      setW({ shown: [...shown.current], step: null, dice: null, busy: false });
      return;
    }
    running.current = true;
    let i = 0;
    const next = () => {
      if (i >= job.steps.length) {
        running.current = false;
        pump();
        return;
      }
      const st = job.steps[i++];
      const dur = Math.max(1, stepMs(st) * k);
      setW({ shown: [...shown.current], step: { who: job.who, s: st, t0: performance.now(), dur }, dice: null, busy: true });
      timer.current = setTimeout(() => {
        shown.current[job.who] = st.to;
        next();
      }, dur);
    };
    if (job.roll != null) {
      const dur = DICE_MS * k;
      setW({ shown: [...shown.current], step: null, dice: { roll: job.roll, who: job.who, t0: performance.now(), dur }, busy: true });
      timer.current = setTimeout(next, dur);
    } else next();
  }

  return w;
}

/** Token position (grid units) for each side right now, interpolated while a step plays. */
export function tokenXY(w: SnakesWalk, who: 0 | 1, now: number): { x: number; y: number; lift: number } {
  if (w.step && w.step.who === who) return stepPoint(w.step.s, Math.min(1, Math.max(0, (now - w.step.t0) / w.step.dur)));
  const [x, y] = cellXY(w.shown[who]);
  return { x, y, lift: 0 };
}

