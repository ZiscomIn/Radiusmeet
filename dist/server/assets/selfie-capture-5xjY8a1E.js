import { kt as isNativeApp } from "./local-api-BPnZEX3S.js";
import { useEffect, useRef, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
//#region src/components/selfie-capture.tsx
/** Task 29: random pose, so an old photo can't be used. */
var SELFIE_POSES = [
	"Touch your nose with one finger",
	"Show two fingers next to your face",
	"Put one hand on your head",
	"Give a thumbs up next to your chin",
	"Cover one eye with your hand",
	"Touch your ear"
];
function randomPose() {
	return SELFIE_POSES[Math.floor(Math.random() * SELFIE_POSES.length)];
}
/**
* Live front-camera selfie (no gallery / file picker). Calls onCapture with a small JPEG.
*/
function SelfieCapture({ onCapture, busy }) {
	const video = useRef(null);
	const [pose, setPose] = useState(() => randomPose());
	const [error, setError] = useState(null);
	const [ready, setReady] = useState(false);
	useEffect(() => {
		let stream = null;
		let stopped = false;
		if (!navigator.mediaDevices?.getUserMedia) {
			setError("This device has no camera access. Use the app on your phone.");
			return;
		}
		navigator.mediaDevices.getUserMedia({
			video: { facingMode: "user" },
			audio: false
		}).then((s) => {
			if (stopped) {
				s.getTracks().forEach((t) => t.stop());
				return;
			}
			stream = s;
			if (video.current) {
				video.current.srcObject = s;
				video.current.play().catch(() => {});
			}
			setReady(true);
		}).catch(() => setError(isNativeApp() ? "Allow the camera in app settings (Settings → Apps → RadiusMeet → Permissions) to take your selfie." : "Allow the camera to take your selfie."));
		return () => {
			stopped = true;
			stream?.getTracks().forEach((t) => t.stop());
		};
	}, []);
	function take() {
		const v = video.current;
		if (!v || !v.videoWidth) return;
		const w = 320;
		const h = Math.round(v.videoHeight / v.videoWidth * w);
		const c = document.createElement("canvas");
		c.width = w;
		c.height = h;
		const ctx = c.getContext("2d");
		if (!ctx) return;
		ctx.translate(w, 0);
		ctx.scale(-1, 1);
		ctx.drawImage(v, 0, 0, w, h);
		onCapture(c.toDataURL("image/jpeg", .7), pose);
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "rounded-2xl border border-border bg-bg p-3",
		"data-testid": "selfie-capture",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				children: "Live selfie"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "text-xs text-muted",
				children: [
					"Pose: ",
					/* @__PURE__ */ jsx("strong", {
						className: "text-gold",
						"data-testid": "selfie-pose",
						children: pose
					}),
					" ",
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "underline",
						onClick: () => setPose(randomPose()),
						children: "another pose"
					})
				]
			}),
			error ? /* @__PURE__ */ jsx("p", {
				className: "mt-2 text-xs text-gold",
				children: error
			}) : /* @__PURE__ */ jsx("video", {
				ref: video,
				muted: true,
				playsInline: true,
				className: "mt-2 aspect-[3/4] w-40 -scale-x-100 rounded-xl bg-surface object-cover"
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				"data-testid": "selfie-take",
				className: "mt-2 rounded-full bg-primary px-4 py-1.5 text-sm text-primary-fg",
				disabled: !ready || busy,
				onClick: take,
				children: "Take selfie"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-[11px] text-muted",
				children: "Only our team sees this photo. It is never shown on your profile."
			})
		]
	});
}
//#endregion
export { SelfieCapture as t };
