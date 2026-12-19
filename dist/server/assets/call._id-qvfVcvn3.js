import { i as answerIncomingCall, o as realCallUid, s as startOutgoingCall } from "./contacts-remote-C-JXJlkX.js";
import { Tn as ECONOMY } from "./local-store-BzWQ087i.js";
import { i as Route } from "./router-DZjuSdSW.js";
import { t as AppGate } from "./app-gate-tzkr4QkR.js";
import { Bt as maskName, E as endVideoCall, M as getMe, O as getChat, St as tickVideoMinute, W as rateCall, kt as isNativeApp, t as DEMO_NO_PAID, xt as tickAudioMinute } from "./local-api-DyOqF7My.js";
import { t as Portrait } from "./portrait-LKJlIndd.js";
import { t as SafetyMenu } from "./safety-menu-UGSEzIdE.js";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/call.$id.tsx?tsr-split=component
/** Task 50: no calls with demo profiles. Checked before the camera / ringing ever start. */
function CallGate() {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const q = useQuery({
		queryKey: ["chat", id],
		queryFn: () => getChat({ data: { conversationId: id } })
	});
	if (q.isPending) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "Connecting…"
	});
	if (q.data?.peer.sample) return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		"data-testid": "call-demo-blocked",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-fg",
				children: "Calls aren't available with demo profiles."
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-sm text-muted",
				children: DEMO_NO_PAID
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "mt-4 rounded-full border border-border px-4 py-2",
				onClick: () => void navigate({
					to: "/chats/$id",
					params: { id }
				}),
				children: "Back to chat"
			})
		]
	});
	return /* @__PURE__ */ jsx(Call, {});
}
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
function fmt(sec) {
	return `${Math.floor(sec / 60)}:${(sec % 60).toString().padStart(2, "0")}`;
}
function Call() {
	const { id } = Route.useParams();
	const { mode, incoming } = Route.useSearch();
	/** Voice-only call: microphone only, no camera preview. */
	const audioOnly = mode === "audio";
	const callKind = audioOnly ? "audio" : "video";
	/** Callee side of a real call (answered from the incoming-call banner). Callee pays nothing. */
	const isCallee = Boolean(incoming);
	const navigate = useNavigate();
	const qc = useQueryClient();
	const videoRef = useRef(null);
	const remoteVideoRef = useRef(null);
	const remoteAudioRef = useRef(null);
	const streamRef = useRef(null);
	const remoteStreamRef = useRef(null);
	const sessionRef = useRef(null);
	const q = useQuery({
		queryKey: ["chat", id],
		queryFn: () => getChat({ data: { conversationId: id } })
	});
	const meQ = useQuery({
		queryKey: ["me", "call"],
		queryFn: () => getMe()
	});
	const RING_SEC = 30;
	const [phase, setPhase] = useState("ringing");
	const phaseRef = useRef("ringing");
	phaseRef.current = phase;
	const [ringSec, setRingSec] = useState(0);
	const [talkSec, setTalkSec] = useState(0);
	const [ending, setEnding] = useState(false);
	const [cameraOn, setCameraOn] = useState(true);
	const [cameraMinimized, setCameraMinimized] = useState(false);
	const [cameraReady, setCameraReady] = useState(false);
	const [cameraError, setCameraError] = useState(null);
	const [hasRemote, setHasRemote] = useState(false);
	const connectFee = audioOnly ? ECONOMY.audioCallStartCredits : ECONOMY.videoCallStartCredits;
	const freeSeconds = audioOnly ? ECONOMY.audioFreeSeconds : ECONOMY.videoFreeSeconds;
	/** Per-minute credits charged during this call (caller only). */
	const minuteCreditsRef = useRef(0);
	useRingtone(phase === "ringing" && !ending && !isCallee);
	const peer = q.data?.peer;
	const finishRef = useRef(async () => {});
	/** Set after a call that really connected: show the 1-5 star rating sheet (task 7). */
	const [rateFor, setRateFor] = useState(null);
	const [stars, setStars] = useState(0);
	const [rateComment, setRateComment] = useState("");
	const [rateSaving, setRateSaving] = useState(false);
	useEffect(() => {
		if (phase !== "ringing" || isCallee) return;
		const t = setInterval(() => {
			setRingSec((s) => {
				if (s + 1 >= RING_SEC) finishRef.current("no_answer");
				return s + 1;
			});
		}, 1e3);
		return () => clearInterval(t);
	}, [phase, isCallee]);
	useEffect(() => {
		if (phase !== "connected") return;
		const t = setInterval(() => {
			setTalkSec((s) => {
				const next = s + 1;
				if (!isCallee && next >= freeSeconds && (next - freeSeconds) % 60 === 0) (async () => {
					const r = audioOnly ? await tickAudioMinute(id) : await tickVideoMinute(id);
					if (!r.ok) {
						finishRef.current("ended");
						return;
					}
					minuteCreditsRef.current += r.creditsCharged;
					qc.invalidateQueries({ queryKey: ["me"] });
				})();
				return next;
			});
		}, 1e3);
		return () => clearInterval(t);
	}, [
		phase,
		isCallee,
		audioOnly,
		freeSeconds,
		qc
	]);
	function attachRemote(stream) {
		remoteStreamRef.current = stream;
		setHasRemote(true);
		const v = remoteVideoRef.current;
		if (v && v.srcObject !== stream) {
			v.srcObject = stream;
			v.play().catch(() => void 0);
		}
		const a = remoteAudioRef.current;
		if (a && a.srcObject !== stream) {
			a.srcObject = stream;
			a.play().catch(() => void 0);
		}
	}
	useEffect(() => {
		if (hasRemote && remoteStreamRef.current) attachRemote(remoteStreamRef.current);
	}, [hasRemote, phase]);
	function onRemoteStatus(st) {
		if (st === "active") {
			setPhase("connected");
			return;
		}
		if (st === "declined" || st === "missed") finishRef.current("no_answer", true);
		else if (st === "ended" || st === "cancelled") finishRef.current(phaseRef.current === "connected" ? "ended" : isCallee ? "ended" : "no_answer", true);
	}
	/** Try a real WebRTC call. Falls back to practice ringing when not possible. */
	async function connectReal(stream) {
		try {
			const myUid = await realCallUid();
			if (!myUid) return;
			if (incoming) {
				sessionRef.current = await answerIncomingCall({
					callId: incoming,
					localStream: stream,
					onRemoteStream: attachRemote,
					onStatus: onRemoteStatus
				});
				return;
			}
			const chat = await getChat({ data: { conversationId: id } });
			if (!chat || chat.peerKind !== "user" || !chat.peerId || chat.peerId === myUid) return;
			const me = await getMe();
			sessionRef.current = await startOutgoingCall({
				callerUid: myUid,
				calleeUid: chat.peerId,
				callerName: me.profile?.display_name ?? "Someone",
				kind: callKind,
				localStream: stream,
				onRemoteStream: attachRemote,
				onStatus: onRemoteStatus
			});
		} catch (e) {
			console.warn("Real call could not start (practice mode):", e);
			if (incoming) finishRef.current("ended");
		}
	}
	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				if (!window.isSecureContext && location.hostname !== "localhost") {
					setCameraError(audioOnly ? "Microphone needs HTTPS or localhost." : "Camera needs HTTPS or localhost.");
					return;
				}
				const stream = await navigator.mediaDevices.getUserMedia({
					video: !audioOnly,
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
				if (!cancelled) connectReal(stream);
			} catch {
				if (cancelled) return;
				setCameraError(isNativeApp() ? audioOnly ? "Allow the microphone in app settings (Settings → Apps → RadiusMeet → Permissions)." : "Allow the camera and microphone in app settings (Settings → Apps → RadiusMeet → Permissions)." : audioOnly ? "Allow microphone access (browser address bar → site settings)." : "Allow camera access (browser address bar → site settings). Works best on phone or Chrome/Edge.");
				if (!endedRef.current) {
					endedRef.current = true;
					setEnding(true);
					setPhase("ended");
					sessionRef.current?.hangUp(isCallee ? "ended" : "cancelled");
					endVideoCall({ data: {
						conversationId: id,
						durationSeconds: 0,
						creditsUsed: 0,
						peerName: q.data?.peer?.name,
						outcome: isCallee ? "ended" : "no_media",
						kind: callKind
					} }).then(() => {
						qc.invalidateQueries({ queryKey: ["chat", id] });
						qc.invalidateQueries({ queryKey: ["me"] });
						qc.invalidateQueries({ queryKey: ["inbox"] });
						setTimeout(() => {
							if (!cancelled) navigate({
								to: "/chats/$id",
								params: { id }
							});
						}, 4e3);
					});
				}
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
	/** Total credits this call cost the caller (connect fee + minutes). */
	function totalCredits() {
		if (isCallee || meQ.data?.profile?.is_admin) return minuteCreditsRef.current;
		return connectFee + minuteCreditsRef.current;
	}
	const endedRef = useRef(false);
	const unmountInfoRef = useRef({
		ringSec: 0,
		talkSec: 0,
		peerName: void 0
	});
	unmountInfoRef.current = {
		ringSec,
		talkSec,
		peerName: peer?.name
	};
	const mountedRef = useRef(false);
	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			setTimeout(() => {
				if (mountedRef.current || endedRef.current) return;
				endedRef.current = true;
				const info = unmountInfoRef.current;
				const connected = phaseRef.current === "connected";
				sessionRef.current?.hangUp(connected ? "ended" : "cancelled");
				endVideoCall({ data: {
					conversationId: id,
					durationSeconds: connected ? info.talkSec : info.ringSec,
					creditsUsed: totalCredits(),
					peerName: info.peerName,
					outcome: connected || isCallee ? "ended" : "cancelled",
					kind: callKind
				} }).then(() => {
					qc.invalidateQueries({ queryKey: ["chat", id] });
					qc.invalidateQueries({ queryKey: ["me"] });
					qc.invalidateQueries({ queryKey: ["inbox"] });
				});
			}, 0);
		};
	}, [id]);
	async function finish(outcome, remote = false, skipRating = false) {
		if (endedRef.current) return;
		endedRef.current = true;
		const wasConnected = phaseRef.current === "connected";
		setEnding(true);
		setPhase("ended");
		if (!remote) sessionRef.current?.hangUp(outcome === "no_answer" ? "missed" : outcome === "cancelled" ? "cancelled" : "ended");
		else sessionRef.current?.hangUp(outcome === "no_answer" ? "missed" : "ended");
		streamRef.current?.getTracks().forEach((tr) => tr.stop());
		await endVideoCall({ data: {
			conversationId: id,
			durationSeconds: wasConnected ? talkSec : ringSec || (outcome === "no_answer" ? RING_SEC : 0),
			creditsUsed: outcome === "ended" ? totalCredits() : connectFee,
			peerName: peer?.name,
			outcome,
			kind: callKind
		} });
		await qc.invalidateQueries({ queryKey: ["chat", id] });
		await qc.invalidateQueries({ queryKey: ["me"] });
		await qc.invalidateQueries({ queryKey: ["inbox"] });
		if (wasConnected && !skipRating) {
			setRateFor({ durationSeconds: talkSec });
			return;
		}
		navigate({
			to: "/chats/$id",
			params: { id }
		});
	}
	finishRef.current = finish;
	async function submitRating(skip) {
		if (!skip && stars > 0 && rateFor) {
			setRateSaving(true);
			await rateCall({ data: {
				conversationId: id,
				stars,
				comment: rateComment,
				kind: callKind,
				durationSeconds: rateFor.durationSeconds
			} }).finally(() => setRateSaving(false));
		}
		navigate({
			to: "/chats/$id",
			params: { id }
		});
	}
	const connected = phase === "connected";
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
			audioOnly ? /* @__PURE__ */ jsx("div", {
				className: "absolute right-4 bottom-28 z-20 rounded-full border border-border bg-surface px-3 py-2 text-xs",
				"data-testid": "voice-call-mic",
				children: cameraError ? cameraError : cameraReady ? "🎙️ Voice call · mic on" : "Starting microphone…"
			}) : !cameraMinimized ? /* @__PURE__ */ jsxs("div", {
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
			connected && !audioOnly ? /* @__PURE__ */ jsx("video", {
				ref: remoteVideoRef,
				autoPlay: true,
				playsInline: true,
				className: "absolute inset-0 z-0 h-full w-full bg-black object-cover",
				"data-testid": "remote-video"
			}) : null,
			connected && audioOnly ? /* @__PURE__ */ jsx("audio", {
				ref: remoteAudioRef,
				autoPlay: true,
				"data-testid": "remote-audio"
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "relative z-10 pt-6",
				children: [
					peer ? /* @__PURE__ */ jsx(SafetyMenu, {
						conversationId: id,
						peerName: peer.name,
						context: "call",
						className: "absolute top-6 right-0 bg-surface",
						onBlocked: () => void finishRef.current(phaseRef.current === "connected" || isCallee ? "ended" : "cancelled", false, true)
					}) : null,
					/* @__PURE__ */ jsx("p", {
						className: "font-display text-3xl",
						children: peer?.name ? maskName(peer.name) : "Call"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-2 text-lg text-gold",
						children: phase === "ringing" ? isCallee ? "Connecting…" : audioOnly ? "Voice calling…" : "Calling…" : connected ? `${audioOnly ? "Voice call" : "Video call"} · ${fmt(talkSec)}` : "Ending…"
					}),
					phase === "ringing" ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("div", {
						className: "mt-4 flex justify-center gap-2",
						children: [
							0,
							1,
							2
						].map((i) => /* @__PURE__ */ jsx("span", {
							className: "size-3 animate-pulse rounded-full bg-gold",
							style: { animationDelay: `${i * .2}s` }
						}, i))
					}), !isCallee ? /* @__PURE__ */ jsxs("p", {
						className: "mt-3 text-sm text-muted",
						children: [
							"Ringing ",
							peer?.name ?? "them",
							"… ",
							Math.max(0, RING_SEC - ringSec),
							"s"
						]
					}) : null] }) : null,
					connected && !isCallee && talkSec < freeSeconds ? /* @__PURE__ */ jsxs("p", {
						className: "mt-3 text-sm text-muted",
						children: [
							"First ",
							freeSeconds,
							"s free, then ",
							audioOnly ? ECONOMY.audioCreditsPerMinute : ECONOMY.videoCreditsPerMinute,
							" tokens/min"
						]
					}) : null
				]
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: ending,
				onClick: () => void finish(connected || isCallee ? "ended" : "cancelled"),
				className: "absolute inset-x-5 bottom-8 z-20 rounded-full bg-primary py-3 text-center font-semibold text-primary-fg",
				children: ending ? "Ending…" : connected ? "End call" : "Cancel"
			}),
			rateFor ? /* @__PURE__ */ jsx("div", {
				className: "fixed inset-0 z-50 flex items-end justify-center bg-black/60",
				children: /* @__PURE__ */ jsxs("div", {
					role: "dialog",
					"aria-label": "Rate this call",
					className: "w-full max-w-md rounded-t-3xl border border-border bg-surface p-5 text-fg",
					children: [
						/* @__PURE__ */ jsxs("p", {
							className: "font-display text-xl",
							children: [
								"How was your call",
								peer ? ` with ${peer.name}` : "",
								"?"
							]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "mt-4 flex justify-center gap-2",
							children: [
								1,
								2,
								3,
								4,
								5
							].map((n) => /* @__PURE__ */ jsx("button", {
								type: "button",
								"aria-label": `${n} star${n === 1 ? "" : "s"}`,
								"aria-pressed": stars >= n,
								onClick: () => setStars(n),
								className: `text-4xl ${stars >= n ? "text-gold" : "text-muted"}`,
								children: "★"
							}, n))
						}),
						/* @__PURE__ */ jsx("textarea", {
							value: rateComment,
							onChange: (e) => setRateComment(e.target.value),
							placeholder: "Anything we should know? (optional)",
							maxLength: 500,
							className: "mt-3 h-16 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							disabled: stars === 0 || rateSaving,
							onClick: () => void submitRating(false),
							className: "mt-3 w-full rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg disabled:opacity-50",
							children: "Send rating"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => void submitRating(true),
							className: "mt-2 w-full py-1 text-xs text-muted",
							children: "Skip"
						})
					]
				})
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(CallGate, {}) });
//#endregion
export { SplitComponent as component };
