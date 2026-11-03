import { r as Route } from "./router-BmZOvw9Q.js";
import { L as ECONOMY } from "./local-store-BSFYfOfE.js";
import { f as getChat, u as endVideoCall } from "./local-api-DJAUdA5y.js";
import { t as AppGate } from "./app-gate-LWFeUX2U.js";
import { t as Portrait } from "./portrait-XnxrqmEG.js";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/call.$id.tsx?tsr-split=component
/** Continuous phone-like ringtone until stopped. */
function useRingtone(enabled) {
	useEffect(() => {
		if (!enabled) return;
		let ctx = null;
		let stopped = false;
		let timer = 0;
		const schedule = () => {
			if (stopped || !ctx) return;
			const t = ctx.currentTime;
			const tone = (freq, at, dur) => {
				const osc = ctx.createOscillator();
				const gain = ctx.createGain();
				osc.type = "sine";
				osc.frequency.value = freq;
				gain.gain.setValueAtTime(1e-4, at);
				gain.gain.exponentialRampToValueAtTime(.1, at + .05);
				gain.gain.exponentialRampToValueAtTime(1e-4, at + dur);
				osc.connect(gain);
				gain.connect(ctx.destination);
				osc.start(at);
				osc.stop(at + dur + .02);
			};
			tone(440, t, .45);
			tone(480, t, .45);
			tone(440, t + .55, .45);
			tone(480, t + .55, .45);
			timer = window.setTimeout(schedule, 3e3);
		};
		(async () => {
			try {
				ctx = new AudioContext();
				await ctx.resume();
				schedule();
			} catch {}
		})();
		return () => {
			stopped = true;
			window.clearTimeout(timer);
			ctx?.close();
		};
	}, [enabled]);
}
function Call() {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const qc = useQueryClient();
	const videoRef = useRef(null);
	const streamRef = useRef(null);
	const q = useQuery({
		queryKey: ["chat", id],
		queryFn: () => getChat({ data: { conversationId: id } })
	});
	const RING_SEC = 30;
	const [phase, setPhase] = useState("ringing");
	const [ringSec, setRingSec] = useState(0);
	const [ending, setEnding] = useState(false);
	const [cameraOn, setCameraOn] = useState(true);
	const [cameraMinimized, setCameraMinimized] = useState(false);
	const [cameraReady, setCameraReady] = useState(false);
	const [cameraError, setCameraError] = useState(null);
	const creditsUsed = ECONOMY.videoCallStartCredits;
	useRingtone(phase === "ringing" && !ending);
	useEffect(() => {
		if (phase !== "ringing") return;
		const t = setInterval(() => {
			setRingSec((s) => {
				if (s + 1 >= RING_SEC) {
					finish(true);
					return s + 1;
				}
				return s + 1;
			});
		}, 1e3);
		return () => clearInterval(t);
	}, [phase]);
	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				if (!window.isSecureContext && location.hostname !== "localhost") {
					setCameraError("Camera needs HTTPS or localhost.");
					return;
				}
				const stream = await navigator.mediaDevices.getUserMedia({
					video: true,
					audio: true
				});
				if (cancelled) {
					stream.getTracks().forEach((tr) => tr.stop());
					return;
				}
				streamRef.current = stream;
				const el = videoRef.current;
				if (el) {
					el.srcObject = stream;
					el.muted = true;
					el.playsInline = true;
					await el.play().catch(() => void 0);
				}
				setCameraReady(true);
			} catch {
				setCameraError("Allow camera access (browser address bar → site settings). Works best on phone or Chrome/Edge.");
			}
		})();
		return () => {
			cancelled = true;
			streamRef.current?.getTracks().forEach((tr) => tr.stop());
			streamRef.current = null;
		};
	}, []);
	useEffect(() => {
		if (cameraMinimized) return;
		const el = videoRef.current;
		const stream = streamRef.current;
		if (el && stream) {
			el.srcObject = stream;
			el.play().catch(() => void 0);
		}
	}, [cameraMinimized]);
	function toggleCamera() {
		const stream = streamRef.current;
		if (!stream) return;
		const next = !cameraOn;
		stream.getVideoTracks().forEach((tr) => {
			tr.enabled = next;
		});
		setCameraOn(next);
	}
	const peer = q.data?.peer;
	async function finish(noAnswer) {
		if (ending) return;
		setEnding(true);
		setPhase("ended");
		streamRef.current?.getTracks().forEach((tr) => tr.stop());
		await endVideoCall({ data: {
			conversationId: id,
			durationSeconds: ringSec || (noAnswer ? RING_SEC : 0),
			creditsUsed,
			peerName: peer?.name,
			practice: true
		} });
		await qc.invalidateQueries({ queryKey: ["chat", id] });
		await qc.invalidateQueries({ queryKey: ["me"] });
		await qc.invalidateQueries({ queryKey: ["inbox"] });
		navigate({
			to: "/chats/$id",
			params: { id }
		});
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "relative min-h-[calc(100dvh-8rem)] overflow-hidden bg-bg px-5",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "absolute inset-0",
				children: [peer ? /* @__PURE__ */ jsx(Portrait, {
					name: peer.name,
					photo: peer.photo,
					hue: peer.hue
				}) : null, /* @__PURE__ */ jsx("div", { className: "absolute inset-0 bg-bg/55" })]
			}),
			!cameraMinimized ? /* @__PURE__ */ jsxs("div", {
				className: "absolute right-4 bottom-28 z-20 h-44 w-32 overflow-hidden rounded-2xl border-2 border-white/40 bg-neutral-900 shadow-xl",
				children: [
					/* @__PURE__ */ jsx("video", {
						ref: videoRef,
						autoPlay: true,
						muted: true,
						playsInline: true,
						className: "h-full w-full scale-x-[-1] object-cover"
					}),
					!cameraReady && !cameraError ? /* @__PURE__ */ jsx("div", {
						className: "absolute inset-0 flex items-center justify-center bg-neutral-900 text-center text-[10px] text-muted",
						children: "Starting camera…"
					}) : null,
					cameraError ? /* @__PURE__ */ jsx("div", {
						className: "absolute inset-0 flex items-center justify-center bg-neutral-900 p-2 text-center text-[10px] text-primary",
						children: cameraError
					}) : null,
					!cameraOn && cameraReady ? /* @__PURE__ */ jsx("div", {
						className: "absolute inset-0 flex items-center justify-center bg-black/80 text-xs text-fg",
						children: "Camera off"
					}) : null,
					/* @__PURE__ */ jsxs("div", {
						className: "absolute inset-x-1 bottom-1 flex gap-1",
						children: [/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "flex-1 rounded-full bg-black/70 px-1 py-0.5 text-[10px] text-white",
							onClick: toggleCamera,
							children: cameraOn ? "Cam off" : "Cam on"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							className: "flex-1 rounded-full bg-black/70 px-1 py-0.5 text-[10px] text-white",
							onClick: () => setCameraMinimized(true),
							children: "Minimize"
						})]
					})
				]
			}) : /* @__PURE__ */ jsx("button", {
				type: "button",
				className: "absolute right-4 bottom-28 z-20 rounded-full border border-border bg-surface px-3 py-2 text-xs",
				onClick: () => setCameraMinimized(false),
				children: "Show my camera"
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "relative z-10 pt-6",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "font-display text-3xl",
						children: peer?.name ?? "Call"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-2 text-lg text-gold",
						children: phase === "ringing" ? "Calling…" : "Ending…"
					}),
					/* @__PURE__ */ jsx("div", {
						className: "mt-4 flex justify-center gap-2",
						children: [
							0,
							1,
							2
						].map((i) => /* @__PURE__ */ jsx("span", {
							className: "size-3 animate-pulse rounded-full bg-gold",
							style: { animationDelay: `${i * .2}s` }
						}, i))
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-3 text-sm text-muted",
						children: [
							"Ringing ",
							peer?.name ?? "them",
							"… ",
							Math.max(0, RING_SEC - ringSec),
							"s"
						]
					})
				]
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: ending,
				onClick: () => void finish(false),
				className: "absolute inset-x-5 bottom-8 z-20 rounded-full bg-primary py-3 text-center font-semibold text-primary-fg",
				children: ending ? "Ending…" : "Cancel"
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Call, {}) });
//#endregion
export { SplitComponent as component };
