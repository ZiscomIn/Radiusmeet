import { L as isBlockedEitherWay, P as getSessionUserId, Q as localSignOut } from "./local-store-B-Vcg-3l.js";
import { A as openChat, C as getMe, E as heartbeatPresence, J as signOutAll, R as resyncAfterEmailVerified, _t as watchIncomingCalls, bt as resendVerificationEmail, g as contactSupport, ht as realCallUid, lt as remoteIsBlockedEitherWay, mt as declineIncomingCall, rt as watchRemoteInbox, ut as PRESENCE, yt as recheckEmailVerified } from "./local-api-BIHPpceE.js";
import { t as BrandScreen } from "./brand-screen-C3gTjsod.js";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { Compass, MessageCircle, UserRound, Wallet } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
//#region src/lib/utils.ts
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
//#endregion
//#region src/components/shell.tsx
var TABS = [
	{
		to: "/discover",
		label: "Meet",
		icon: Compass
	},
	{
		to: "/chats",
		label: "Chats",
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
	function onSignOut() {
		signOutAll();
		navigate({ to: "/login" });
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "mx-auto flex min-h-full flex-col bg-bg",
		children: [
			/* @__PURE__ */ jsxs("header", {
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
				className: "flex-1 pb-28",
				children
			}),
			/* @__PURE__ */ jsx("nav", {
				className: "fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg border-t border-border bg-surface/95 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur",
				children: /* @__PURE__ */ jsx("ul", {
					className: "grid grid-cols-4",
					children: TABS.map((tab) => {
						const active = pathname === tab.to || pathname.startsWith(`${tab.to}/`);
						const Icon = tab.icon;
						return /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs(Link, {
							to: tab.to,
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
	const call = calls[0];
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
//#region src/components/chat-sync.tsx
/** Keeps the inbox in sync with Firestore for real members (BUG-017). Renders nothing. */
function ChatSync() {
	const qc = useQueryClient();
	useEffect(() => watchRemoteInbox(() => {
		qc.invalidateQueries({ queryKey: ["inbox"] });
	}), [qc]);
	return null;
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
export { cn as n, AppGate as t };
