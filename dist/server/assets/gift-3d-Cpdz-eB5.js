import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
//#region src/components/gift-3d.tsx
/** Task 77: the four release-1 3D gifts. Files live in public/gifts/<id>.glb + <id>.webp. */
var GIFT_3D_IDS = [
	"rose-bouquet",
	"heart-balloon",
	"diamond-ring",
	"royal-crown"
];
var gift3dModelUrl = (id) => `/gifts/${id}.glb`;
var gift3dThumbUrl = (id) => `/gifts/${id}.webp`;
var loadScene = () => import("./gift-3d-scene-C8RkzPhg.js");
var Gift3DScene = lazy(loadScene);
var prefetched = false;
/** Warm the three.js chunk and the model files so a popup can show 3D right away. */
function prefetchGift3D(ids = GIFT_3D_IDS) {
	if (typeof window === "undefined" || prefetched) return;
	prefetched = true;
	loadScene().catch(() => {});
	for (const id of ids) fetch(gift3dModelUrl(id)).catch(() => {});
}
/**
* Pops a 3D gift up over the screen (gentle spin + sparkle). It stays until the user closes it
* with the x button, a tap outside the gift, or Esc (Task 77 step D); then onDone is called and
* the 3D scene unmounts, which frees the renderer and GPU memory.
* Shows the photo thumbnail while the 3D chunk/model loads, or if WebGL is unavailable.
* durationMs only sets the turntable phase (the model faces the camera at durationMs/2).
*/
function Gift3DPopup({ id, onDone, durationMs = 3e3 }) {
	const [failed, setFailed] = useState(false);
	const done = useRef(onDone);
	done.current = onDone;
	const [ready, setReady] = useState(false);
	const [started, setStarted] = useState(false);
	useEffect(() => {
		if (started) return;
		const t = setTimeout(() => setStarted(true), 8e3);
		return () => clearTimeout(t);
	}, [started]);
	const close = () => done.current?.();
	const closeBtn = useRef(null);
	useEffect(() => {
		closeBtn.current?.focus({ preventScroll: true });
		const onKey = (e) => {
			if (e.key === "Escape") done.current?.();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);
	const thumb = /* @__PURE__ */ jsx("img", {
		src: gift3dThumbUrl(id),
		alt: "",
		className: "gift3d-thumb h-40 w-40 rounded-3xl object-cover shadow-xl",
		"data-testid": "gift3d-fallback"
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "gift3d-overlay fixed inset-0 z-50 flex items-center justify-center",
		"data-testid": "gift3d-popup",
		"data-gift": id,
		"data-started": started ? "1" : void 0,
		role: "dialog",
		"aria-modal": "true",
		"aria-label": `Gift: ${id.replace("-", " ")}`,
		onClick: (e) => {
			if (e.target === e.currentTarget) close();
		},
		children: [
			/* @__PURE__ */ jsx("button", {
				ref: closeBtn,
				type: "button",
				onClick: close,
				"aria-label": "Close gift",
				"data-testid": "gift3d-close",
				className: "absolute right-3 flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-black/60 text-2xl leading-none text-white shadow-lg backdrop-blur focus-visible:outline focus-visible:outline-2 focus-visible:outline-white",
				style: { top: "max(0.75rem, env(safe-area-inset-top))" },
				children: /* @__PURE__ */ jsx("span", {
					"aria-hidden": true,
					children: "×"
				})
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "gift3d-stage relative h-72 w-72",
				"data-testid": "gift3d-stage",
				children: [/* @__PURE__ */ jsx(Sparkles, {}), /* @__PURE__ */ jsxs("div", {
					className: "absolute inset-0 flex items-center justify-center",
					children: [(failed || !ready) && thumb, !failed && /* @__PURE__ */ jsx("div", {
						className: `gift3d-glow absolute inset-0 ${ready ? "" : "opacity-0"}`,
						children: /* @__PURE__ */ jsx(Suspense, {
							fallback: null,
							children: /* @__PURE__ */ jsx(Gift3DScene, {
								url: gift3dModelUrl(id),
								durationMs,
								onError: () => {
									setFailed(true);
									setStarted(true);
								},
								onReady: () => {
									setReady(true);
									setStarted(true);
								}
							})
						})
					})]
				})]
			}),
			/* @__PURE__ */ jsx("style", { children: GIFT3D_CSS })
		]
	});
}
function Sparkles() {
	const stars = Array.from({ length: 14 }, (_, i) => {
		const a = i / 14 * Math.PI * 2 + i % 3 * .4;
		const r = 38 + i * 37 % 12;
		return {
			left: 50 + Math.cos(a) * r,
			top: 50 + Math.sin(a) * r,
			delay: i * 173 % 900,
			size: 6 + i * 5 % 8
		};
	});
	return /* @__PURE__ */ jsx("div", {
		className: "absolute inset-0",
		"aria-hidden": true,
		children: stars.map((s, i) => /* @__PURE__ */ jsx("span", {
			className: "gift3d-star absolute",
			style: {
				left: `${s.left}%`,
				top: `${s.top}%`,
				width: s.size,
				height: s.size,
				animationDelay: `${s.delay}ms`
			}
		}, i))
	});
}
var GIFT3D_CSS = `
.gift3d-overlay { background: radial-gradient(circle at center, rgb(0 0 0 / 0.45), rgb(0 0 0 / 0.25) 70%); }
.gift3d-glow { transition: opacity .25s; }
.gift3d-glow::before { content: ""; position: absolute; inset: 12%; border-radius: 50%; z-index: -1;
  background: radial-gradient(circle, rgb(255 240 200 / 0.55), transparent 70%); animation: gift3d-pulse 1.6s ease-in-out infinite; }
@keyframes gift3d-pulse { 0%, 100% { opacity: .55; transform: scale(.92) } 50% { opacity: 1; transform: scale(1.06) } }
.gift3d-stage { animation: gift3d-pop 480ms cubic-bezier(.34,1.56,.64,1) both; }
.gift3d-star { margin: -6px 0 0 -6px; background: radial-gradient(circle, #fff 0 30%, #ffe9a8 45%, transparent 70%);
  clip-path: polygon(50% 0, 61% 39%, 100% 50%, 61% 61%, 50% 100%, 39% 61%, 0 50%, 39% 39%);
  animation: gift3d-twinkle 900ms ease-in-out infinite; opacity: 0; }
@keyframes gift3d-pop { from { transform: scale(.3) translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes gift3d-twinkle { 0%, 100% { opacity: 0; transform: scale(.4) rotate(0) } 50% { opacity: 1; transform: scale(1.1) rotate(45deg) } }
@media (prefers-reduced-motion: reduce) { .gift3d-stage, .gift3d-star, .gift3d-glow::before { animation: none; opacity: 1 } }
`;
//#endregion
export { prefetchGift3D as i, Gift3DPopup as n, gift3dThumbUrl as r, GIFT_3D_IDS as t };
