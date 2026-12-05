import { lazy, Suspense, useEffect, useRef, useState } from "react";

/** Task 77: the four release-1 3D gifts. Files live in public/gifts/<id>.glb + <id>.webp. */
export const GIFT_3D_IDS = ["rose-bouquet", "heart-balloon", "diamond-ring", "royal-crown"] as const;
export type Gift3DId = (typeof GIFT_3D_IDS)[number];

export const gift3dModelUrl = (id: Gift3DId) => `/gifts/${id}.glb`;
export const gift3dThumbUrl = (id: Gift3DId) => `/gifts/${id}.webp`;

// three.js lives only in this lazily loaded chunk, so it never lands in the main bundle.
const loadScene = () => import("./gift-3d-scene");
const Gift3DScene = lazy(loadScene);

let prefetched = false;
/** Warm the three.js chunk and the model files so a popup can show 3D right away. */
export function prefetchGift3D(ids: readonly Gift3DId[] = GIFT_3D_IDS) {
  if (typeof window === "undefined" || prefetched) return;
  prefetched = true;
  loadScene().catch(() => {});
  for (const id of ids) fetch(gift3dModelUrl(id)).catch(() => {});
}

/**
 * Pops a 3D gift up over the screen for ~3 s (gentle spin + sparkle), then calls onDone.
 * Shows the photo thumbnail while the 3D chunk/model loads, or if WebGL is unavailable.
 */
export function Gift3DPopup({ id, onDone, durationMs = 3000 }: { id: Gift3DId; onDone?: () => void; durationMs?: number }) {
  const [failed, setFailed] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  // The ~3 s show starts once the model is on screen (or it failed / took over 5 s to load,
  // in which case the photo thumbnail is shown instead), so slow networks don't cut it short.
  const [started, setStarted] = useState(false);
  // 3D on screen. Before that (chunk/model still loading) the photo thumbnail shows under the canvas.
  const [ready, setReady] = useState(false);
  // The show starts once the model is on screen. If it is slow (> 8 s) the show starts with the
  // thumbnail, but the model still replaces it as soon as it arrives. Only a load error / no WebGL
  // switches to the thumbnail for good.
  useEffect(() => {
    if (started) return;
    const t = setTimeout(() => setStarted(true), 8000);
    return () => clearTimeout(t);
  }, [id, started]);
  useEffect(() => {
    if (!started) return;
    // restarts when a late model arrives, so it always gets the full show
    const t = setTimeout(() => done.current?.(), durationMs);
    return () => clearTimeout(t);
  }, [started, ready, durationMs]);

  const thumb = (
    <img
      src={gift3dThumbUrl(id)}
      alt=""
      className="gift3d-thumb h-40 w-40 rounded-3xl object-cover shadow-xl"
      data-testid="gift3d-fallback"
    />
  );
  return (
    <div
      className="gift3d-overlay pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
      style={started ? { animation: `${ready ? "gift3d-fade-b" : "gift3d-fade"} ${durationMs}ms ease forwards` } : undefined}
      data-testid="gift3d-popup"
      data-gift={id}
      data-started={started ? "1" : undefined}
      role="img"
      aria-label={`Gift: ${id.replace("-", " ")}`}
    >
      <div className="gift3d-stage relative h-72 w-72">
        <Sparkles />
        <div className="absolute inset-0 flex items-center justify-center">
          {(failed || !ready) && thumb}
          {!failed && (
            <div className={`gift3d-glow absolute inset-0 ${ready ? "" : "opacity-0"}`}>
              <Suspense fallback={null}>
                <Gift3DScene url={gift3dModelUrl(id)} durationMs={durationMs} onError={() => { setFailed(true); setStarted(true); }} onReady={() => { setReady(true); setStarted(true); }} />
              </Suspense>
            </div>
          )}
        </div>
      </div>
      <style>{GIFT3D_CSS}</style>
    </div>
  );
}

function Sparkles() {
  // 14 small stars at fixed pseudo-random spots, twinkling with staggered delays.
  const stars = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.4;
    const r = 38 + ((i * 37) % 12);
    return { left: 50 + Math.cos(a) * r, top: 50 + Math.sin(a) * r, delay: (i * 173) % 900, size: 6 + ((i * 5) % 8) };
  });
  return (
    <div className="absolute inset-0" aria-hidden>
      {stars.map((s, i) => (
        <span
          key={i}
          className="gift3d-star absolute"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}ms` }}
        />
      ))}
    </div>
  );
}

const GIFT3D_CSS = `
.gift3d-overlay { background: radial-gradient(circle at center, rgb(0 0 0 / 0.28), transparent 65%); }
.gift3d-glow { transition: opacity .25s; }
.gift3d-glow::before { content: ""; position: absolute; inset: 12%; border-radius: 50%; z-index: -1;
  background: radial-gradient(circle, rgb(255 240 200 / 0.55), transparent 70%); animation: gift3d-pulse 1.6s ease-in-out infinite; }
@keyframes gift3d-pulse { 0%, 100% { opacity: .55; transform: scale(.92) } 50% { opacity: 1; transform: scale(1.06) } }
.gift3d-stage { animation: gift3d-pop 480ms cubic-bezier(.34,1.56,.64,1) both; }
.gift3d-star { margin: -6px 0 0 -6px; background: radial-gradient(circle, #fff 0 30%, #ffe9a8 45%, transparent 70%);
  clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
  animation: gift3d-twinkle 900ms ease-in-out infinite; opacity: 0; }
@keyframes gift3d-pop { from { transform: scale(.3) translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes gift3d-fade { 0%, 85% { opacity: 1 } 100% { opacity: 0 } }
@keyframes gift3d-fade-b { 0%, 85% { opacity: 1 } 100% { opacity: 0 } }
@keyframes gift3d-twinkle { 0%, 100% { opacity: 0; transform: scale(.4) rotate(0) } 50% { opacity: 1; transform: scale(1.1) rotate(45deg) } }
@media (prefers-reduced-motion: reduce) { .gift3d-stage, .gift3d-star, .gift3d-glow::before { animation: none; opacity: 1 } }
`;
