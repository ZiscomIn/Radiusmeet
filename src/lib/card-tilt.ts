import { useEffect, type RefObject } from "react";

/**
 * Task 99: gentle 3D tilt + moving specular highlight for the Discover card ("glass" feel).
 * Writes --tx / --ty (-1..1) on the element; CSS (.card-tilt) turns them into rotateX/Y and a glare.
 * Follows the finger (pointer move) and the phone's tilt (deviceorientation, no permission prompt:
 * where the browser needs permission it simply never fires). Off with prefers-reduced-motion or on low-end phones.
 */
export function useCardTilt(ref: RefObject<HTMLElement | null>, key?: unknown) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 2 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 1;
    if (reduced || lowEnd) return;
    el.classList.add("card-tilt-on");
    let raf = 0;
    const set = (x: number, y: number) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--tx", Math.max(-1, Math.min(1, x)).toFixed(3));
        el.style.setProperty("--ty", Math.max(-1, Math.min(1, y)).toFixed(3));
      });
    };
    let lastPointer = 0;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      lastPointer = Date.now();
      set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onLeave = () => set(0, 0);
    const onOrient = (e: DeviceOrientationEvent) => {
      if (Date.now() - lastPointer < 1500 || e.gamma == null || e.beta == null) return;
      set(e.gamma / 25, (e.beta - 45) / 25);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    el.addEventListener("pointerup", onLeave);
    window.addEventListener("deviceorientation", onOrient);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointerup", onLeave);
      window.removeEventListener("deviceorientation", onOrient);
      el.classList.remove("card-tilt-on");
    };
  }, [ref, key]);
}
