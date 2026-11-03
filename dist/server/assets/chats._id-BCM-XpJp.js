import { n as Route } from "./router-BmZOvw9Q.js";
import { L as ECONOMY, R as GIFT_PRESETS } from "./local-store-BSFYfOfE.js";
import { D as unlockChatMessage, E as startVideo, S as sendMessage, f as getChat, l as deliverSampleReply, m as getSampleReplyTiming, x as sendGift } from "./local-api-DJAUdA5y.js";
import { t as AppGate } from "./app-gate-LWFeUX2U.js";
import { t as Portrait } from "./portrait-XnxrqmEG.js";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/chats.$id.tsx?tsr-split=component
function Thread() {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const qc = useQueryClient();
	const [text, setText] = useState("");
	const [showGifts, setShowGifts] = useState(false);
	const [isPeerTyping, setIsPeerTyping] = useState(false);
	const q = useQuery({
		queryKey: ["chat", id],
		queryFn: () => getChat({ data: { conversationId: id } })
	});
	const refresh = async () => {
		await qc.invalidateQueries({ queryKey: ["chat", id] });
		await qc.invalidateQueries({ queryKey: ["me"] });
		await qc.invalidateQueries({ queryKey: ["inbox"] });
	};
	const send = useMutation({
		mutationFn: () => sendMessage({ data: {
			conversationId: id,
			body: text
		} }),
		onSuccess: async (res) => {
			if (res.ok === false) {
				navigate({ to: "/wallet" });
				return;
			}
			setText("");
			await refresh();
			if (res.willReply) {
				const peerId = q.data?.peerId ?? "";
				const timing = peerId ? getSampleReplyTiming(peerId) : {
					waitBeforeTypingMs: 1e3,
					typingMs: 2e3,
					online: false
				};
				await new Promise((r) => setTimeout(r, timing.waitBeforeTypingMs));
				setIsPeerTyping(true);
				await new Promise((r) => setTimeout(r, timing.typingMs));
				await deliverSampleReply({ data: { conversationId: id } });
				setIsPeerTyping(false);
				await refresh();
			}
		}
	});
	const gift = useMutation({
		mutationFn: (giftId) => sendGift({ data: {
			conversationId: id,
			giftId
		} }),
		onSuccess: async (res) => {
			if (!res.ok) {
				navigate({ to: "/wallet" });
				return;
			}
			setShowGifts(false);
			await refresh();
		}
	});
	const unlock = useMutation({
		mutationFn: (messageId) => unlockChatMessage({ data: { messageId } }),
		onSuccess: async (res) => {
			if (!res.ok) {
				if (res.reason === "need_plan" || res.reason === "paywall") navigate({ to: "/wallet" });
				return;
			}
			await refresh();
		}
	});
	const video = useMutation({
		mutationFn: () => startVideo({ data: { conversationId: id } }),
		onSuccess: (res) => {
			if (!res.ok) {
				navigate({ to: "/wallet" });
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id }
			});
		}
	});
	const data = q.data;
	if (q.isPending) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "Opening…"
	});
	if (!data) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "This chat is gone."
	});
	const costs = data.costs;
	return /* @__PURE__ */ jsxs("div", {
		className: "flex h-[calc(100dvh-8rem)] flex-col px-5",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center gap-3",
				children: [
					/* @__PURE__ */ jsx("div", {
						className: "size-12 overflow-hidden rounded-full",
						children: /* @__PURE__ */ jsx(Portrait, {
							name: data.peer.name,
							photo: data.peer.photo,
							hue: data.peer.hue
						})
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "min-w-0 flex-1",
						children: [/* @__PURE__ */ jsxs("p", {
							className: "font-medium",
							children: [
								data.peer.name,
								", ",
								data.peer.age
							]
						}), /* @__PURE__ */ jsx("p", {
							className: "text-xs text-muted",
							children: data.peer.sample ? data.peer.online ? "Online · nearby" : "Offline · may reply in a few minutes" : "Member"
						})]
					}),
					/* @__PURE__ */ jsx("button", {
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						disabled: video.isPending,
						onClick: () => video.mutate(),
						children: "Video"
					})
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto",
				children: [data.messages.map((m) => m.kind === "system" ? /* @__PURE__ */ jsx("div", {
					className: "mx-auto max-w-[95%] rounded-2xl border border-border bg-surface/80 px-3 py-2 text-center text-xs text-muted",
					children: m.body
				}, m.id) : /* @__PURE__ */ jsx("div", {
					className: `max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.sender === "me" ? "ml-auto bg-primary text-primary-fg" : "bg-surface text-fg"}`,
					children: m.locked ? /* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("p", {
						className: "text-muted",
						children: m.body
					}), /* @__PURE__ */ jsxs("button", {
						type: "button",
						className: "mt-2 rounded-full bg-gold/20 px-3 py-1 text-xs text-gold",
						disabled: unlock.isPending,
						onClick: () => unlock.mutate(m.id),
						children: [
							"Unlock ·",
							" ",
							m.kind === "gift" ? costs.unlockGift : m.kind === "photo" ? costs.unlockPhoto : costs.unlockMessage,
							" ",
							"credits"
						]
					})] }) : m.kind === "gift" ? /* @__PURE__ */ jsx("p", {
						className: "text-2xl",
						children: m.body
					}) : /* @__PURE__ */ jsx("p", { children: m.body })
				}, m.id)), isPeerTyping ? /* @__PURE__ */ jsxs("div", {
					className: "max-w-[85%] rounded-2xl bg-surface px-4 py-3 text-sm text-muted",
					children: [/* @__PURE__ */ jsxs("span", {
						className: "inline-flex gap-1",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "animate-bounce",
								style: { animationDelay: "0ms" },
								children: "."
							}),
							/* @__PURE__ */ jsx("span", {
								className: "animate-bounce",
								style: { animationDelay: "150ms" },
								children: "."
							}),
							/* @__PURE__ */ jsx("span", {
								className: "animate-bounce",
								style: { animationDelay: "300ms" },
								children: "."
							})
						]
					}), /* @__PURE__ */ jsx("span", {
						className: "ml-2 text-xs",
						children: "typing…"
					})]
				}) : null]
			}),
			showGifts ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex flex-wrap gap-2 border-t border-border pt-2",
				children: [GIFT_PRESETS.map((g) => /* @__PURE__ */ jsxs("button", {
					type: "button",
					className: "rounded-2xl border border-border bg-surface px-3 py-2 text-sm",
					disabled: gift.isPending,
					onClick: () => gift.mutate(g.id),
					children: [
						g.emoji,
						" ",
						g.label,
						" · ",
						costs.sendGift,
						" cr"
					]
				}, g.id)), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "text-xs text-muted",
					onClick: () => setShowGifts(false),
					children: "Cancel"
				})]
			}) : null,
			/* @__PURE__ */ jsxs("form", {
				className: "mt-2 flex gap-2 border-t border-border pt-3 pb-2",
				onSubmit: (e) => {
					e.preventDefault();
					if (!text.trim()) return;
					send.mutate();
				},
				children: [
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-3 text-sm",
						onClick: () => setShowGifts(true),
						children: "🎁"
					}),
					/* @__PURE__ */ jsx("input", {
						value: text,
						onChange: (e) => setText(e.target.value),
						placeholder: "Message",
						className: "min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						disabled: send.isPending || !text.trim(),
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						children: "Send"
					})
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "pb-2 text-[10px] text-muted",
				children: [
					"Video: ",
					ECONOMY.videoCallStartCredits,
					" credits to place a call · per-minute rates when both sides are live. See Wallet for terms."
				]
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Thread, {}) });
//#endregion
export { SplitComponent as component };
