import { h as getSessionUserId, w as localSignOut } from "./local-store-BSFYfOfE.js";
import { p as getMe, w as signOutAll } from "./local-api-DJAUdA5y.js";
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
	if (pathname === "/setup") return /* @__PURE__ */ jsx(Fragment, { children });
	return /* @__PURE__ */ jsx(Shell, { children });
}
//#endregion
export { cn as n, AppGate as t };
