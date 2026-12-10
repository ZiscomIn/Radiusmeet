import { $t as getFirebaseProfile, B as openChat, I as heartbeatPresence, Jt as realCallUid, M as getMe, Nt as remoteIsBlockedEitherWay, Pt as PRESENCE, Q as resyncAfterEmailVerified, Qt as getFirebaseDb, R as listInbox, Tt as watchRemoteInbox, Xt as watchIncomingCalls, Zt as getFirebaseCurrentUser, en as isFirebaseConfigured, gt as signOutAll, nn as recheckEmailVerified, qt as declineIncomingCall, rn as resendVerificationEmail, tn as publicCleanup, x as contactSupport } from "./local-api-BPnZEX3S.js";
import { $ as isDiscoverableProfile, U as getSessionUserId, V as getProfile, Y as isBlockedEitherWay, Z as isContactWith, wt as localSignOut } from "./local-store-BzWQ087i.js";
import { t as BrandScreen } from "./brand-screen-C3gTjsod.js";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { MessageCircle, UserRound, Wallet } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { deleteDoc, doc, getDoc, writeBatch } from "firebase/firestore";
//#region src/lib/utils.ts
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
/** Task 99b: sentence case for stored option values ("man" -> "Man", "prefer_not" -> "Prefer not", "nonbinary" -> "Non-binary"). */
function sentence(v) {
	if (!v) return "";
	const s = v === "nonbinary" ? "non-binary" : v.replace(/_/g, " ");
	return s.charAt(0).toUpperCase() + s.slice(1);
}
//#endregion
//#region src/components/shell.tsx
var TABS = [
	{
		to: "/chats",
		label: "Home",
		icon: MessageCircle
	},
	{
		to: "/wallet",
		label: "Wallet",
		icon: Wallet
	},
	{
		to: "/me",
		label: "You",
		icon: UserRound
	}
];
function Shell({ children }) {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const navigate = useNavigate();
	const me = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const isAdmin = Boolean(me.data?.profile?.is_admin);
	const w = me.data?.wallet;
	const tabs = Boolean(me.data?.profile) && !me.data?.profile?.discoverable && (w?.credits ?? 0) <= 0 && (w?.earnings ?? 0) <= 0 && (w?.eligible_earnings ?? 0) <= 0 ? TABS.filter((t) => t.to !== "/wallet") : TABS;
	const isHome = pathname === "/chats" || pathname === "/chats/";
	function onSignOut() {
		signOutAll();
		navigate({ to: "/login" });
	}
	return /* @__PURE__ */ jsxs("div", {
		className: cn("mx-auto flex min-h-full flex-col bg-bg", isHome && "home-white min-h-svh"),
		children: [
			isHome ? null : /* @__PURE__ */ jsxs("header", {
				className: "flex items-center justify-between px-5 pt-5 pb-2",
				children: [/* @__PURE__ */ jsx("p", {
					className: "font-display text-2xl tracking-tight text-fg",
					children: "RadiusMeet"
				}), /* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-2",
					children: [isAdmin ? /* @__PURE__ */ jsx(Link, {
						to: "/admin",
						className: cn("rounded-full border px-3 py-1.5 text-xs font-medium", pathname.startsWith("/admin") ? "border-gold bg-gold/15 text-gold" : "border-border text-gold"),
						children: "Admin"
					}) : null, /* @__PURE__ */ jsx("button", {
						type: "button",
						onClick: onSignOut,
						className: "rounded-full border border-border px-3 py-1.5 text-xs text-muted",
						children: "Sign out"
					})]
				})]
			}),
			/* @__PURE__ */ jsx("div", {
				className: cn("flex-1 pb-28", isHome && "pt-4"),
				children
			}),
			/* @__PURE__ */ jsx("nav", {
				className: "fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg border-t border-border bg-surface/95 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur",
				children: /* @__PURE__ */ jsx("ul", {
					className: cn("grid", tabs.length === 2 ? "grid-cols-2" : "grid-cols-3"),
					"data-testid": "bottom-tabs",
					children: tabs.map((tab) => {
						const active = pathname === tab.to || pathname.startsWith(`${tab.to}/`) || tab.to === "/chats" && pathname.startsWith("/discover");
						const Icon = tab.icon;
						return /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs(Link, {
							to: tab.to,
							"data-testid": `bottom-tab-${tab.label.toLowerCase()}`,
							className: cn("flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs", active ? "text-primary" : "text-muted"),
							children: [/* @__PURE__ */ jsx(Icon, { className: "size-5" }), tab.label]
						}) }, tab.to);
					})
				})
			})
		]
	});
}
//#endregion
//#region src/lib/stranger-world.ts
var TAB_KEY = "rm_home_tab";
var NOTIFY_KEY = "rm_stranger_notify";
var PUSH_KEY = "rm_phone_push";
function get(key, storage = "local") {
	try {
		if (typeof window === "undefined") return null;
		return (storage === "local" ? localStorage : sessionStorage).getItem(key);
	} catch {
		return null;
	}
}
function set(key, v, storage = "local") {
	try {
		(storage === "local" ? localStorage : sessionStorage).setItem(key, v);
	} catch {}
	if (typeof window !== "undefined") window.dispatchEvent(new Event("rm-stranger-world"));
}
function getHomeTab() {
	return get(TAB_KEY, "session") === "find" ? "find" : "contacts";
}
function setHomeTab(t) {
	set(TAB_KEY, t, "session");
}
function getStrangerNotify() {
	return get(NOTIFY_KEY) === "loud" ? "loud" : "badge";
}
function setStrangerNotify(v) {
	set(NOTIFY_KEY, v);
}
function getPhoneNotify() {
	return get(PUSH_KEY) === "1";
}
/** Saves the switch; with PUSH_READY it would ask permission and register the FCM token. */
async function setPhoneNotify(on) {
	set(PUSH_KEY, on ? "1" : "0");
	if (!on) return { ok: true };
	return registerPhonePush();
}
async function registerPhonePush() {
	return {
		ok: false,
		reason: "not_ready"
	};
}
/** Is the user looking at the stranger world right now (Discover, the Find tab, or a stranger chat)? */
function inStrangerWorld(pathname, strangerChatOpen = false) {
	if (pathname.startsWith("/discover")) return true;
	if (pathname === "/chats" || pathname === "/chats/") return getHomeTab() === "find";
	if (pathname.startsWith("/chats/")) return strangerChatOpen;
	return false;
}
/** Should a stranger message / call make a sound or pop up? (Otherwise: badge only.) */
function strangerAlertsLoud(discoverable, pathname, strangerChatOpen = false) {
	if (!discoverable) return false;
	if (!inStrangerWorld(pathname, strangerChatOpen)) return false;
	return getStrangerNotify() === "loud";
}
var silencedCalls = 0;
function setSilencedStrangerCalls(n) {
	if (n === silencedCalls) return;
	silencedCalls = n;
	if (typeof window !== "undefined") window.dispatchEvent(new Event("rm-stranger-world"));
}
function getSilencedStrangerCalls() {
	return silencedCalls;
}
/** The one line shown when Discoverable is turned back ON. */
function comeBackLine(n) {
	if (n <= 0) return null;
	return `${n} new message${n === 1 ? "" : "s"} from new people`;
}
//#endregion
//#region src/components/incoming-call.tsx
/**
* Shows "Incoming voice / video call" when another member calls you (real WebRTC calls only,
* i.e. Firebase configured and signed in). Accept opens the call screen as the callee.
*/
function IncomingCallBanner() {
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const [calls, setCalls] = useState([]);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		let unsub = null;
		let cancelled = false;
		realCallUid().then((uid) => {
			if (!uid || cancelled) return;
			unsub = watchIncomingCalls(uid, (list) => {
				Promise.all(list.map(async (c) => {
					const blocked = isBlockedEitherWay(c.callerUid) || await remoteIsBlockedEitherWay(c.callerUid);
					if (blocked) declineIncomingCall(c.callId);
					return blocked ? null : c;
				})).then((ok) => {
					if (!cancelled) setCalls(ok.filter((c) => c != null));
				});
			});
		});
		return () => {
			cancelled = true;
			unsub?.();
		};
	}, []);
	const discoverable = isDiscoverableProfile(getProfile());
	const audible = calls.filter((c) => isContactWith(c.callerUid) || discoverable && inStrangerWorld(pathname));
	const silenced = calls.length - audible.length;
	useEffect(() => setSilencedStrangerCalls(silenced), [silenced]);
	const call = audible[0];
	if (!call || pathname.startsWith("/call/")) return null;
	async function accept() {
		if (!call) return;
		setBusy(true);
		try {
			const r = await openChat({ data: {
				peerId: call.callerUid,
				peerKind: "user",
				incomingCall: true
			} });
			if (!r.ok) {
				await declineIncomingCall(call.callId);
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id: r.conversationId },
				search: call.kind === "audio" ? {
					mode: "audio",
					incoming: call.callId
				} : { incoming: call.callId }
			});
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ jsxs("div", {
		role: "alertdialog",
		"aria-label": "Incoming call",
		className: "fixed inset-x-3 top-3 z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl",
		children: [/* @__PURE__ */ jsxs("p", {
			className: "font-medium",
			children: [
				"Incoming ",
				call.kind === "audio" ? "voice" : "video",
				" call from ",
				call.callerName
			]
		}), /* @__PURE__ */ jsxs("div", {
			className: "mt-3 flex gap-2",
			children: [/* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: busy,
				onClick: () => void declineIncomingCall(call.callId),
				className: "flex-1 rounded-full border border-border py-2 text-sm",
				children: "Decline"
			}), /* @__PURE__ */ jsx("button", {
				type: "button",
				disabled: busy,
				onClick: () => void accept(),
				className: "flex-1 rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg",
				children: "Accept"
			})]
		})]
	});
}
//#endregion
//#region src/lib/sounds.ts
/**
* Task 94: a short soft sound (and a light vibration) for a new incoming message and for the
* opponent's tic-tac-toe move. The sound is generated with Web Audio (no audio file shipped).
* Settings are stored only on this phone (localStorage); both default to on.
*/
var SOUND_KEY = "rm_sound_on";
var VIBRATE_KEY = "rm_vibrate_on";
function readFlag(key) {
	try {
		return typeof localStorage === "undefined" || localStorage.getItem(key) !== "0";
	} catch {
		return true;
	}
}
function writeFlag(key, on) {
	try {
		localStorage.setItem(key, on ? "1" : "0");
	} catch {}
}
function getFeedbackSettings() {
	return {
		sound: readFlag(SOUND_KEY),
		vibrate: readFlag(VIBRATE_KEY)
	};
}
function setSoundOn(on) {
	writeFlag(SOUND_KEY, on);
}
function setVibrateOn(on) {
	writeFlag(VIBRATE_KEY, on);
}
var audioCtx = null;
function ctx() {
	if (typeof window === "undefined") return null;
	const AC = window.AudioContext || window.webkitAudioContext;
	if (!AC) return null;
	if (!audioCtx) audioCtx = new AC();
	if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
	return audioCtx;
}
function tone(kind) {
	const ac = ctx();
	if (!ac) return;
	const notes = kind === "message" ? [880, 1175] : [660];
	const t0 = ac.currentTime;
	notes.forEach((f, i) => {
		const osc = ac.createOscillator();
		const gain = ac.createGain();
		osc.type = "sine";
		osc.frequency.value = f;
		const start = t0 + i * .09;
		gain.gain.setValueAtTime(1e-4, start);
		gain.gain.exponentialRampToValueAtTime(.08, start + .015);
		gain.gain.exponentialRampToValueAtTime(1e-4, start + .16);
		osc.connect(gain).connect(ac.destination);
		osc.start(start);
		osc.stop(start + .18);
	});
}
function buzz(kind) {
	const haptics = window.Capacitor?.Plugins?.Haptics;
	if (haptics?.impact) {
		haptics.impact({ style: kind === "message" ? "MEDIUM" : "LIGHT" }).catch(() => navigator.vibrate?.(30));
		return;
	}
	navigator.vibrate?.(kind === "message" ? 40 : 20);
}
/** Play the feedback for something the OTHER person did (never call it for my own actions). */
function playFeedback(kind) {
	if (typeof window === "undefined") return;
	const s = getFeedbackSettings();
	(window.__rmFeedback ??= []).push({
		kind,
		sound: s.sound,
		vibrate: s.vibrate
	});
	try {
		if (s.sound) tone(kind);
		if (s.vibrate) buzz(kind);
	} catch {}
}
//#endregion
//#region src/components/chat-sync.tsx
/** Keeps the inbox in sync with Firestore for real members (BUG-017). Renders nothing. */
function ChatSync() {
	const qc = useQueryClient();
	useEffect(() => {
		let unread = null;
		const check = async () => {
			const inbox = await listInbox().catch(() => null);
			if (!inbox) return;
			const next = new Map(inbox.conversations.map((c) => [String(c.id), c.unread]));
			if (unread) {
				const here = decodeURIComponent(window.location.pathname);
				if (inbox.conversations.some((c) => c.unread > (unread.get(String(c.id)) ?? 0) && here !== `/chats/${c.id}` && !isBlockedEitherWay(c.peer_id) && (c.contact || strangerAlertsLoud(inbox.discoverable, here)))) playFeedback("message");
			}
			unread = next;
		};
		check();
		return watchRemoteInbox(() => {
			qc.invalidateQueries({ queryKey: ["inbox"] });
			check();
		});
	}, [qc]);
	return null;
}
//#endregion
//#region src/lib/share-link.ts
/**
* Task 46: share my profile as a link / QR code.
*
* - Link: `${SHARE_BASE_URL}/p/<code>`; the code is random (10 chars), never the user id.
* - Women: sharing is OFF until they turn it on. Men/others: on by default.
* - "Reset link" makes a new code; the old link stops working at once.
* - Opening a link shows name, photos, bio and hobbies only: no distance, area, age or contacts.
* - Backend on: Firestore `shareLinks/{code}` = { uid, createdAt } and `profiles/{uid}.shareCode`.
*   Otherwise (local mode / tests): kept on this device.
* - Not installed: the web page sends people to Play with `referrer=share%3D<code>`; the Android
*   bridge (ShareLinkBridge.java) reads the Play Install Referrer and hands the code to the app,
*   which opens the profile after sign-up (see consumePendingShare).
*/
var SHARE_BASE_URL = "https://radiusmeet.web.app".replace(/\/$/, "");
var CODE_RE = /^[A-Za-z0-9]{10}$/;
var LINKS_KEY = "rm_share_links_v1";
var SETTINGS_KEY = "rm_share_settings_v1";
var PENDING_KEY = "rm_pending_share_code";
function readJson(key, fallback) {
	if (typeof localStorage === "undefined") return fallback;
	try {
		return {
			...fallback,
			...JSON.parse(localStorage.getItem(key) || "{}")
		};
	} catch {
		return fallback;
	}
}
function writeJson(key, v) {
	if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(v));
}
/** 10 random letters/digits (crypto). Without look-alikes 0/O/1/l/I to read it out loud. */
function newShareCode() {
	const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
	const bytes = /* @__PURE__ */ new Uint8Array(10);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => abc[b % 57]).join("");
}
function shareUrlFor(code) {
	return `${SHARE_BASE_URL}/p/${code}`;
}
/** A code from a scanned QR / pasted text: a full link, radiusmeet://p/<code>, a referrer, or the bare code. */
function parseShareCode(text) {
	if (!text) return null;
	const t = text.trim();
	if (CODE_RE.test(t)) return t;
	const m = t.match(/(?:\/p\/|share=|share%3D)([A-Za-z0-9]{10})(?![A-Za-z0-9])/i);
	return m ? m[1] : null;
}
function remoteOn() {
	return isFirebaseConfigured() && Boolean(getFirebaseCurrentUser());
}
function myUid() {
	return getFirebaseCurrentUser()?.uid ?? getSessionUserId();
}
function settingsFor(uid) {
	const all = readJson(SETTINGS_KEY, {});
	if (all[uid]) return all[uid];
	return {
		enabled: (getProfile(uid) ?? getProfile())?.gender !== "woman",
		code: null
	};
}
function saveSettings(uid, s) {
	const all = readJson(SETTINGS_KEY, {});
	all[uid] = s;
	writeJson(SETTINGS_KEY, all);
}
/** Publish `code` for me (removing `old`), or unpublish when code is null. */
async function publish(uid, code, old) {
	const links = readJson(LINKS_KEY, {});
	if (old) delete links[old];
	if (code) links[code] = uid;
	writeJson(LINKS_KEY, links);
	if (!remoteOn()) return;
	const db = getFirebaseDb();
	const fbUid = getFirebaseCurrentUser()?.uid;
	if (!db || !fbUid) return;
	const b = writeBatch(db);
	if (code) b.set(doc(db, "shareLinks", code), {
		uid: fbUid,
		createdAt: Date.now()
	});
	b.set(doc(db, "profiles", fbUid), {
		shareCode: code,
		...publicCleanup()
	}, { merge: true });
	await b.commit();
	if (old && old !== code) await deleteDoc(doc(db, "shareLinks", old)).catch((e) => console.warn("old share link not removed", e));
}
/** My share settings; creates the first code when sharing is on (men by default). */
async function getMyShare() {
	const uid = myUid();
	if (!uid) return {
		enabled: false,
		code: null,
		url: null,
		womanDefaultOff: false
	};
	const s = settingsFor(uid);
	if (s.enabled && !s.code) {
		s.code = newShareCode();
		await publish(uid, s.code, null);
		saveSettings(uid, s);
	}
	return {
		enabled: s.enabled,
		code: s.enabled ? s.code : null,
		url: s.enabled && s.code ? shareUrlFor(s.code) : null,
		womanDefaultOff: (getProfile(uid) ?? getProfile())?.gender === "woman"
	};
}
async function setShareEnabled(enabled) {
	const uid = myUid();
	if (!uid) throw new Error("Sign in first.");
	const s = settingsFor(uid);
	if (enabled) {
		const code = s.code ?? newShareCode();
		await publish(uid, code, null);
		saveSettings(uid, {
			enabled: true,
			code
		});
	} else {
		await publish(uid, null, s.code);
		saveSettings(uid, {
			enabled: false,
			code: s.code
		});
	}
	return getMyShare();
}
/** New random code; the old link stops working. */
async function resetShareLink() {
	const uid = myUid();
	if (!uid) throw new Error("Sign in first.");
	const s = settingsFor(uid);
	const code = newShareCode();
	await publish(uid, code, s.code);
	saveSettings(uid, {
		enabled: true,
		code
	});
	return getMyShare();
}
async function resolveShareCode(code) {
	if (!CODE_RE.test(code)) return null;
	const me = myUid();
	const localUid = readJson(LINKS_KEY, {})[code];
	if (localUid) {
		const p = getProfile(localUid);
		const s = settingsFor(localUid);
		if (p && s.enabled && s.code === code) return {
			userId: p.userId,
			name: p.displayName,
			photos: p.photos?.length ? p.photos : p.photoData ? [p.photoData] : [],
			bio: p.bio,
			hobbies: p.hobbies ?? [],
			isMe: p.userId === me
		};
	}
	if (!remoteOn()) return null;
	const db = getFirebaseDb();
	if (!db) return null;
	const snap = await getDoc(doc(db, "shareLinks", code));
	const uid = snap.exists() ? snap.data().uid : null;
	if (!uid) return null;
	const p = await getFirebaseProfile(uid);
	if (!p || p.shareCode !== code || p.banned) return null;
	return {
		userId: uid,
		name: String(p.displayName ?? ""),
		photos: p.photoData ? [p.photoData] : [],
		bio: String(p.bio ?? ""),
		hobbies: Array.isArray(p.hobbies) ? p.hobbies : [],
		isMe: uid === getFirebaseCurrentUser()?.uid
	};
}
function rememberPendingShare(code) {
	if (CODE_RE.test(code) && typeof localStorage !== "undefined") localStorage.setItem(PENDING_KEY, code);
}
function peekPendingShare() {
	return typeof localStorage === "undefined" ? null : localStorage.getItem(PENDING_KEY);
}
function clearPendingShare() {
	if (typeof localStorage !== "undefined") localStorage.removeItem(PENDING_KEY);
}
function native() {
	return typeof window !== "undefined" ? window.RadiusMeetShareNative ?? null : null;
}
/** Codes from an app link / radiusmeet:// intent or the Play Install Referrer go to "pending". */
function collectNativeShareCodes() {
	const n = native();
	if (!n) return;
	for (const take of [n.takeLaunchCode, n.takeReferrerCode]) try {
		const c = parseShareCode(take?.call(n) ?? "");
		if (c) rememberPendingShare(c);
	} catch {}
}
/** Android share sheet when installed, else the Web Share API, else copy to clipboard. */
async function shareText(text) {
	const n = native();
	if (n?.shareText) {
		n.shareText(text);
		return "native";
	}
	if (typeof navigator !== "undefined" && navigator.share) try {
		await navigator.share({ text });
		return "web";
	} catch {}
	await navigator.clipboard?.writeText(text).catch(() => {});
	return "copied";
}
/** Save a PNG data URL: Pictures/RadiusMeet on Android, a download in the browser. */
function saveQrImage(dataUrl, name) {
	const n = native();
	if (n?.saveImage) return n.saveImage(dataUrl.replace(/^data:image\/png;base64,/, ""), name);
	const a = document.createElement("a");
	a.href = dataUrl;
	a.download = name;
	document.body.appendChild(a);
	a.click();
	a.remove();
	return "Saved to downloads.";
}
//#endregion
//#region src/components/app-gate.tsx
function AppGate({ children }) {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const navigate = useNavigate();
	const qc = useQueryClient();
	const [userId, setUserId] = useState(void 0);
	useEffect(() => {
		setUserId(getSessionUserId());
	}, [pathname]);
	const me = useQuery({
		queryKey: ["me", userId],
		queryFn: () => getMe(),
		enabled: !!userId,
		retry: 1
	});
	const hasProfile = Boolean(me.data?.profile);
	useEffect(() => {
		if (!userId || !hasProfile) return;
		const beat = () => {
			if (document.visibilityState === "visible") heartbeatPresence();
		};
		beat();
		const t = setInterval(beat, PRESENCE.heartbeatMs);
		document.addEventListener("visibilitychange", beat);
		return () => {
			clearInterval(t);
			document.removeEventListener("visibilitychange", beat);
		};
	}, [userId, hasProfile]);
	useEffect(() => {
		if (!userId || me.isPending || me.isError) return;
		if (!me.data?.profile && pathname !== "/setup" && pathname !== "/login") navigate({ to: "/setup" });
	}, [
		userId,
		me.data,
		me.isPending,
		me.isError,
		pathname,
		navigate
	]);
	const ready = Boolean(me.data?.profile) && !me.data?.profile?.banned && !me.data?.needs_email_verification;
	useEffect(() => {
		collectNativeShareCodes();
		const onLink = (e) => {
			const code = parseShareCode(String(e.detail ?? ""));
			if (code) {
				rememberPendingShare(code);
				setUserId(getSessionUserId());
				if (getSessionUserId()) navigate({
					to: "/p/$code",
					params: { code }
				});
			}
		};
		window.addEventListener("radiusmeet-share", onLink);
		return () => window.removeEventListener("radiusmeet-share", onLink);
	}, [navigate]);
	useEffect(() => {
		if (!ready || pathname === "/setup" || pathname.startsWith("/p/")) return;
		collectNativeShareCodes();
		const code = peekPendingShare();
		if (code) navigate({
			to: "/p/$code",
			params: { code }
		});
	}, [
		ready,
		pathname,
		navigate
	]);
	if (userId === void 0) return /* @__PURE__ */ jsx(BrandScreen, { message: "Lighting the room…" });
	if (!userId) return /* @__PURE__ */ jsx(Navigate, { to: "/login" });
	if (me.isError) return /* @__PURE__ */ jsxs("div", {
		className: "flex min-h-dvh flex-col items-center justify-center gap-4 px-5",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-muted",
			children: "Could not load your profile on this phone."
		}), /* @__PURE__ */ jsx("button", {
			type: "button",
			className: "rounded-full border border-border px-4 py-2 text-sm",
			onClick: () => {
				localSignOut();
				qc.clear();
				setUserId(null);
				navigate({ to: "/login" });
			},
			children: "Sign out and try again"
		})]
	});
	if (me.isPending) return /* @__PURE__ */ jsx(BrandScreen, { message: "Lighting the room…" });
	if (!me.data?.profile && pathname !== "/setup") return /* @__PURE__ */ jsx(BrandScreen, { message: "Taking you to setup…" });
	if (me.data?.profile?.banned) return /* @__PURE__ */ jsx(BannedScreen, {
		reason: me.data.profile.banned_reason ?? "Banned by admin",
		onSignOut: () => {
			signOutAll().then(() => {
				qc.clear();
				setUserId(null);
				navigate({ to: "/login" });
			});
		}
	});
	if (me.data?.needs_email_verification && pathname !== "/setup") return /* @__PURE__ */ jsx(VerifyEmailScreen, {
		onDone: () => void qc.invalidateQueries({ queryKey: ["me"] }),
		onSignOut: () => {
			signOutAll().then(() => {
				qc.clear();
				setUserId(null);
				navigate({ to: "/login" });
			});
		}
	});
	if (pathname === "/setup") return /* @__PURE__ */ jsx(Fragment, { children });
	return /* @__PURE__ */ jsxs(Shell, { children: [
		/* @__PURE__ */ jsx(IncomingCallBanner, {}),
		/* @__PURE__ */ jsx(ChatSync, {}),
		children
	] });
}
function BannedScreen({ reason, onSignOut }) {
	const [body, setBody] = useState("");
	const [note, setNote] = useState(null);
	return /* @__PURE__ */ jsxs("div", {
		className: "flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center",
		"data-testid": "banned-screen",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "font-display text-2xl",
				children: "Account banned"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-sm text-muted",
				children: reason
			}),
			/* @__PURE__ */ jsx("textarea", {
				value: body,
				onChange: (e) => setBody(e.target.value),
				rows: 2,
				className: "w-full max-w-sm rounded-xl border border-border bg-surface px-3 py-2 text-sm",
				placeholder: "Think this is a mistake? Tell support…"
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "rounded-full border border-border px-4 py-2 text-sm",
				disabled: !body.trim(),
				onClick: () => void contactSupport({ data: { body: `[ban appeal] ${body}` } }).then((r) => {
					setNote(r.message ?? null);
					setBody("");
				}),
				children: "Send to support"
			}),
			note ? /* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: note
			}) : null,
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "text-sm text-gold underline",
				onClick: onSignOut,
				children: "Sign out"
			})
		]
	});
}
function VerifyEmailScreen({ onDone, onSignOut }) {
	const [note, setNote] = useState(null);
	return /* @__PURE__ */ jsxs("div", {
		className: "flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center",
		"data-testid": "verify-email",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "font-display text-2xl",
				children: "Check your email"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-sm text-muted",
				children: "We sent you a link to confirm your email address. Open it, then come back and tap the button."
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg",
				onClick: () => void recheckEmailVerified().then(async (ok) => {
					if (!ok) {
						setNote("Not verified yet. Check your inbox and spam folder.");
						return;
					}
					await resyncAfterEmailVerified().catch(() => void 0);
					onDone();
				}).catch(() => setNote("Could not check right now. Try again.")),
				children: "I verified my email"
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "text-sm text-gold underline",
				onClick: () => void resendVerificationEmail().then(() => setNote("Sent again.")).catch(() => setNote("Please wait a minute before asking again.")),
				children: "Send the link again"
			}),
			note ? /* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: note
			}) : null,
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "text-sm text-muted underline",
				onClick: onSignOut,
				"data-testid": "verify-email-signout",
				children: "Sign out"
			})
		]
	});
}
//#endregion
export { setStrangerNotify as C, setPhoneNotify as S, sentence as T, getHomeTab as _, parseShareCode as a, getStrangerNotify as b, resolveShareCode as c, shareText as d, getFeedbackSettings as f, comeBackLine as g, setVibrateOn as h, getMyShare as i, saveQrImage as l, setSoundOn as m, SHARE_BASE_URL as n, rememberPendingShare as o, playFeedback as p, clearPendingShare as r, resetShareLink as s, AppGate as t, setShareEnabled as u, getPhoneNotify as v, cn as w, setHomeTab as x, getSilencedStrangerCalls as y };
