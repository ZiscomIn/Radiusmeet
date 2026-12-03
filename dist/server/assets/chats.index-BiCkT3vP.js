import { at as isChatPaywallEnabled } from "./local-store-DQmyiskn.js";
import { x as listInbox } from "./local-api-QvReXL2Q.js";
import { t as AppGate } from "./app-gate-pxJm-_C-.js";
import { Link } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useQuery } from "@tanstack/react-query";
//#region src/routes/chats.index.tsx?tsr-split=component
function Inbox() {
	const q = useQuery({
		queryKey: ["inbox"],
		queryFn: () => listInbox()
	});
	const rows = q.data?.conversations ?? [];
	const wallet = q.data?.wallet;
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [
			/* @__PURE__ */ jsx("h1", {
				className: "font-display text-3xl",
				children: "Chats"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-sm text-muted",
				children: wallet?.has_plan ? `${wallet.credits} credits` : isChatPaywallEnabled() ? "Free tier: limited chats & messages. Buy Starter for full access." : "Text chat is free · gifts & calls use credits"
			}),
			/* @__PURE__ */ jsxs("ul", {
				className: "mt-6 space-y-2",
				children: [rows.length === 0 ? /* @__PURE__ */ jsx("li", {
					className: "text-muted",
					children: "No conversations yet. Meet someone first."
				}) : null, rows.map((c) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs(Link, {
					to: "/chats/$id",
					params: { id: c.id },
					className: "block rounded-2xl border border-border bg-surface px-4 py-3",
					children: [/* @__PURE__ */ jsxs("div", {
						className: "flex items-center justify-between gap-2",
						children: [
							/* @__PURE__ */ jsxs("p", {
								className: "font-medium text-fg",
								children: [c.peer_name, c.peer_age != null ? `, ${c.peer_age}` : ""]
							}),
							c.unread > 0 ? /* @__PURE__ */ jsx("span", {
								className: "ml-auto shrink-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-black",
								"aria-label": `${c.unread} unread`,
								children: c.unread
							}) : null,
							c.peer_online == null ? null : /* @__PURE__ */ jsx("span", {
								className: `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${c.peer_online ? "bg-emerald-500/20 text-emerald-400" : "bg-muted/30 text-muted"}`,
								children: c.peer_online ? "Online" : "Offline"
							})
						]
					}), /* @__PURE__ */ jsxs("p", {
						className: "mt-0.5 truncate text-sm text-muted",
						children: [c.last_body || "Say hello", c.locked_preview ? " · locked" : ""]
					})]
				}) }, c.id))]
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Inbox, {}) });
//#endregion
export { SplitComponent as component };
