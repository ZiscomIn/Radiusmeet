/** Task 54b: plays each ludo move as an animation, the same on both phones: the die rolls, then the
 * piece walks ONE BOX AT A TIME to its new square (never jumps straight there); a piece that was cut
 * then flies back to its yard. Moves that arrive while one is playing are queued. Used by 2D and 3D. */
import { useEffect, useRef, useState } from "react";
import type { LudoState } from "@/lib/boardgames/ludo";
import { BACK_MS, HOP_MS, pieceXY, walkPath } from "@/lib/boardgames/ludo-path";

export const LUDO_DICE_MS = 1100;
type Pos = [number[], number[]];
type Job = { kind: "dice"; roll: number } | { kind: "walk"; who: 0 | 1; i: number; path: number[] };
export type LudoStep = { who: 0 | 1; i: number; from: number; to: number; t0: number; dur: number };
export type LudoWalk = {
  /** progress shown for each piece (updated as each box is reached) */
  shown: Pos;
  step: LudoStep | null;
  dice: { roll: number; t0: number; dur: number } | null;
  busy: boolean;
};

const copy = (t: Pos): Pos => [t[0].slice(), t[1].slice()];

export function useLudoWalk(s: LudoState): LudoWalk {
  const [w, setW] = useState<LudoWalk>({ shown: copy(s.t), step: null, dice: null, busy: false });
  const planned = useRef<Pos>(copy(s.t));
  const shown = useRef<Pos>(copy(s.t));
  const prev = useRef({ last: JSON.stringify(s.last), roll: s.roll, diced: s.roll > 0 });
  const queue = useRef<Job[]>([]);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduced = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  const k = reduced ? 0.25 : 1;

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const key = JSON.stringify([s.t, s.roll, s.last]);
  useEffect(() => {
    const p = prev.current;
    const lastKey = JSON.stringify(s.last);
    const newLast = lastKey !== p.last;
    // a fresh roll waiting for a piece choice
    if (s.roll && s.roll !== p.roll) {
      queue.current.push({ kind: "dice", roll: s.roll });
      p.diced = true;
    }
    const l = s.last;
    if (newLast && l) {
      if ("pass" in l) queue.current.push({ kind: "dice", roll: l.roll });
      else {
        if (!p.diced) queue.current.push({ kind: "dice", roll: l.roll });
        if (planned.current[l.side][l.token] === l.from && s.t[l.side][l.token] === l.to) {
          queue.current.push({ kind: "walk", who: l.side, i: l.token, path: walkPath(l.from, l.to) });
          planned.current[l.side][l.token] = l.to;
        }
      }
      p.diced = s.roll > 0 && s.roll !== p.roll;
    }
    // cut pieces + anything out of sync: one move each
    for (const who of [0, 1] as const)
      s.t[who].forEach((to, i) => {
        const from = planned.current[who][i];
        if (from !== to) queue.current.push({ kind: "walk", who, i, path: walkPath(from, to) });
        planned.current[who][i] = to;
      });
    p.last = lastKey;
    p.roll = s.roll;
    pump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function pump() {
    if (running.current) return;
    const job = queue.current.shift();
    if (!job) {
      setW({ shown: copy(shown.current), step: null, dice: null, busy: false });
      return;
    }
    running.current = true;
    const done = () => {
      running.current = false;
      pump();
    };
    if (job.kind === "dice") {
      const dur = LUDO_DICE_MS * k;
      setW({ shown: copy(shown.current), step: null, dice: { roll: job.roll, t0: performance.now(), dur }, busy: true });
      timer.current = setTimeout(done, dur);
      return;
    }
    let n = 0;
    const next = () => {
      if (n >= job.path.length) return done();
      const from = shown.current[job.who][job.i];
      const to = job.path[n++];
      const dur = Math.max(1, (to === -1 || to < from ? BACK_MS : HOP_MS) * k);
      setW({ shown: copy(shown.current), step: { who: job.who, i: job.i, from, to, t0: performance.now(), dur }, dice: null, busy: true });
      timer.current = setTimeout(() => {
        shown.current[job.who][job.i] = to;
        next();
      }, dur);
    };
    next();
  }

  return w;
}

/** Drawn point (grid units) + hop lift (0..1) of a piece right now. */
export function ludoXY(w: LudoWalk, who: 0 | 1, i: number, now: number): { x: number; y: number; lift: number } {
  const st = w.step;
  if (st && st.who === who && st.i === i) {
    const p = Math.min(1, Math.max(0, (now - st.t0) / st.dur));
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const [ax, ay] = pieceXY(who, st.from, i);
    const [bx, by] = pieceXY(who, st.to, i);
    const far = st.to === -1 || st.to < st.from;
    return { x: ax + (bx - ax) * e, y: ay + (by - ay) * e, lift: Math.sin(Math.PI * p) * (far ? 2.2 : 1) };
  }
  const [x, y] = pieceXY(who, w.shown[who][i], i);
  return { x, y, lift: 0 };
}

/** Small offsets for pieces that share a track square, so all stay visible. */
export function stackOffsets(w: LudoWalk): Map<string, [number, number]> {
  const groups = new Map<string, string[]>();
  for (const who of [0, 1] as const)
    w.shown[who].forEach((p, i) => {
      if (p === -1 || p === 56 || (w.step && w.step.who === who && w.step.i === i)) return;
      const [x, y] = pieceXY(who, p, i);
      const g = `${x},${y}`;
      groups.set(g, [...(groups.get(g) ?? []), `${who}-${i}`]);
    });
  const out = new Map<string, [number, number]>();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    ids.forEach((id, n) => {
      const a = (n / ids.length) * Math.PI * 2 + Math.PI / 4;
      out.set(id, [Math.cos(a) * 0.2, Math.sin(a) * 0.2]);
    });
  }
  return out;
}
