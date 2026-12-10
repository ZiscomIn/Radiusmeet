import { n as Route } from "./router-BU_9nqRH.js";
import { c as resolveShareCode, o as rememberPendingShare, r as clearPendingShare, t as AppGate } from "./app-gate-m4qOG_Ec.js";
import { B as openChat, Bt as maskName, Vt as maskText } from "./local-api-BPnZEX3S.js";
import { t as Portrait } from "./portrait-D61C1iI6.js";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery } from "@tanstack/react-query";
//#region src/routes/p.$code.tsx?tsr-split=component
/** Task 46: a shared profile link. Remembered before sign-in, so it opens after sign-up too. */
function SharedProfileRoute() {
	const { code } = Route.useParams();
	rememberPendingShare(code);
	return /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(SharedProfile, { code }) });
}
function SharedProfile({ code }) {
	const navigate = useNavigate();
	const [err, setErr] = useState(null);
	const q = useQuery({
		queryKey: ["shared-profile", code],
		queryFn: () => resolveShareCode(code),
		retry: 1
	});
	useEffect(() => {
		if (!q.isPending) clearPendingShare();
	}, [q.isPending]);
	const open = useMutation({
		mutationFn: (peerId) => openChat({ data: {
			peerId,
			peerKind: "user"
		} }),
		onSuccess: (r) => {
			if (r.ok) navigate({
				to: "/chats/$id",
				params: { id: String(r.conversationId) }
			});
			else if (r.reason === "same_gender") setErr("RadiusMeet connects men and women only, so you can't chat with this profile.");
			else setErr("You've reached today's free chats. Try again tomorrow or add tokens.");
		},
		onError: (e) => setErr(e instanceof Error ? e.message : "Could not open the chat.")
	});
	if (q.isPending) return /* @__PURE__ */ jsx("p", {
		className: "px-5 py-10 text-center text-muted",
		children: "Opening profile…"
	});
	const p = q.data;
	if (!p) return /* @__PURE__ */ jsxs("div", {
		className: "px-5 py-10 text-center",
		"data-testid": "shared-missing",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "font-display text-2xl",
				children: "Link not found"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-2 text-sm text-muted",
				children: "This link was reset or sharing was turned off."
			}),
			/* @__PURE__ */ jsx("button", {
				className: "mt-4 rounded-full border border-border px-4 py-2 text-sm",
				onClick: () => void navigate({ to: "/chats" }),
				children: "Go to Home"
			})
		]
	});
	return /* @__PURE__ */ jsx("div", {
		className: "px-5",
		"data-testid": "shared-profile",
		children: /* @__PURE__ */ jsxs("article", {
			className: "mt-4 overflow-hidden rounded-3xl border border-border bg-surface",
			children: [/* @__PURE__ */ jsx("div", {
				className: "flex gap-1 overflow-x-auto",
				children: (p.photos.length ? p.photos : [null]).map((src, i) => /* @__PURE__ */ jsx("div", {
					className: p.photos.length > 1 ? "h-72 w-56 shrink-0" : "h-80 w-full",
					children: /* @__PURE__ */ jsx(Portrait, {
						name: p.name,
						photo: src
					})
				}, i))
			}), /* @__PURE__ */ jsxs("div", {
				className: "p-5",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "font-display text-3xl",
						"data-testid": "shared-name",
						children: maskName(p.name)
					}),
					p.bio ? /* @__PURE__ */ jsx("p", {
						className: "mt-2 text-muted",
						children: maskText(p.bio).text
					}) : null,
					p.hobbies.length ? /* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-xs text-muted",
						children: ["Hobbies: ", p.hobbies.join(", ")]
					}) : null,
					p.isMe ? /* @__PURE__ */ jsx("p", {
						className: "mt-4 text-sm text-gold",
						"data-testid": "shared-is-me",
						children: "This is your own profile link."
					}) : /* @__PURE__ */ jsx("button", {
						className: "mt-4 w-full rounded-full bg-primary py-3 font-semibold text-primary-fg",
						disabled: open.isPending,
						onClick: () => open.mutate(p.userId),
						children: open.isPending ? "Opening…" : "Say hi"
					}),
					err ? /* @__PURE__ */ jsx("p", {
						className: "mt-2 text-sm text-muted",
						"data-testid": "shared-error",
						children: err
					}) : null
				]
			})]
		})
	});
}
//#endregion
export { SharedProfileRoute as component };
