import { n as Route } from "./router-XM6_bR16.js";
import { Ot as ECONOMY, kt as GIFT_PRESETS } from "./local-store-B-Vcg-3l.js";
import { H as sendGiftTokens, T as getSampleReplyTiming, U as sendMessage, V as sendGift, X as startAudio, Z as startVideo, ft as statusLabel, m as badgeChip, nt as watchRemoteChat, tt as unlockChatMessage, v as deliverSampleReply, w as getSafetyState, x as getChat } from "./local-api-CEqco0wg.js";
import { t as AppGate } from "./app-gate-CBlmj6AW.js";
import { t as Portrait } from "./portrait-D8GeEsf4.js";
import { t as SafetyMenu } from "./safety-menu-QtMDXi3Y.js";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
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
	const safetyQ = useQuery({
		queryKey: ["safety", id],
		queryFn: () => getSafetyState({ data: { conversationId: id } })
	});
	const isBlocked = Boolean(safetyQ.data?.blocked);
	const isMemberChat = q.data?.peerKind === "user";
	useEffect(() => {
		if (!isMemberChat) return;
		return watchRemoteChat(id, () => {
			qc.invalidateQueries({ queryKey: ["chat", id] });
			qc.invalidateQueries({ queryKey: ["inbox"] });
		});
	}, [
		id,
		isMemberChat,
		qc
	]);
	const [blockedNote, setBlockedNote] = useState(false);
	/** Blocked people can't message, call or gift: show a note instead of the wallet. */
	const onFail = (res) => {
		if (res.reason === "blocked") {
			setBlockedNote(true);
			qc.invalidateQueries({ queryKey: ["safety", id] });
			return;
		}
		navigate({ to: "/wallet" });
	};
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
				onFail(res);
				return;
			}
			setText("");
			await refresh();
			if (res.willReply) {
				const peerId = q.data?.peerId ?? "";
				(async () => {
					const timing = peerId ? await getSampleReplyTiming(peerId) : {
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
				})();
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
				onFail(res);
				return;
			}
			setShowGifts(false);
			await refresh();
		}
	});
	const [tokenNote, setTokenNote] = useState(null);
	const giftTokens = useMutation({
		mutationFn: (tokens) => sendGiftTokens({ data: {
			conversationId: id,
			tokens
		} }),
		onSuccess: async (res) => {
			if (!res.ok) {
				if (res.reason === "blocked") onFail(res);
				else setTokenNote(res.message ?? "Could not send tokens");
				return;
			}
			setTokenNote(null);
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
				onFail(res);
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id }
			});
		}
	});
	const voice = useMutation({
		mutationFn: () => startAudio({ data: { conversationId: id } }),
		onSuccess: (res) => {
			if (!res.ok) {
				onFail(res);
				return;
			}
			navigate({
				to: "/call/$id",
				params: { id },
				search: { mode: "audio" }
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
						}), /* @__PURE__ */ jsxs("p", {
							className: "text-xs text-muted",
							"data-testid": "peer-presence",
							children: [
								data.peer.sample ? data.peer.online ? "Online · nearby" : "Offline · may reply in a few minutes" : data.peer.online ? "Online" : "Offline",
								statusLabel(data.peer.status) ? ` · ${statusLabel(data.peer.status)}` : "",
								badgeChip(data.peer.badge, data.peer.star) ? /* @__PURE__ */ jsxs("span", {
									"data-testid": "chat-badge",
									children: [" · ", badgeChip(data.peer.badge, data.peer.star)]
								}) : null
							]
						})]
					}),
					/* @__PURE__ */ jsx(SafetyMenu, {
						conversationId: id,
						peerName: data.peer.name,
						context: "chat"
					}),
					/* @__PURE__ */ jsx("button", {
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						disabled: voice.isPending || isBlocked,
						onClick: () => voice.mutate(),
						"aria-label": "Voice call",
						children: "Voice"
					}),
					/* @__PURE__ */ jsx("button", {
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						disabled: video.isPending || isBlocked,
						onClick: () => video.mutate(),
						children: "Video"
					})
				]
			}),
			isBlocked || blockedNote ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				"data-testid": "blocked-banner",
				children: safetyQ.data?.blockedByMe ? `You blocked ${data.peer.name}. Unblock from the ⚑ menu to message, call or send gifts.` : "You can't message, call or send gifts to this person."
			}) : null,
			!data.wallet.chat_paywall || data.wallet.has_plan ? null : data.wallet.free_sends_left <= 0 ? /* @__PURE__ */ jsxs("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				children: [
					"Today's free messages are used up (",
					data.wallet.free_sends_per_day,
					" a day, back at midnight). Buy",
					" ",
					/* @__PURE__ */ jsx(Link, {
						to: "/wallet",
						className: "text-gold underline",
						children: "Starter"
					}),
					" ",
					"or use credits to keep chatting."
				]
			}) : data.wallet.free_sends_left < 100 ? /* @__PURE__ */ jsxs("p", {
				className: "mt-3 rounded-2xl border border-border bg-surface/60 px-3 py-2 text-xs text-muted",
				children: [
					data.wallet.free_sends_left,
					" free message",
					data.wallet.free_sends_left === 1 ? "" : "s",
					" left today · first",
					" ",
					data.wallet.free_reads_per_chat,
					" replies free to read"
				]
			}) : null,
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
				children: [
					GIFT_PRESETS.map((g) => /* @__PURE__ */ jsxs("button", {
						type: "button",
						className: "rounded-2xl border border-border bg-surface px-3 py-2 text-sm",
						disabled: gift.isPending,
						onClick: () => gift.mutate(g.id),
						children: [
							g.emoji,
							" ",
							g.label,
							" · ",
							data.wallet.free_gifts_left > 0 ? "free" : `${costs.sendGift} cr`
						]
					}, g.id)),
					data.wallet.can_gift_tokens ? /* @__PURE__ */ jsxs("div", {
						className: "flex w-full flex-wrap items-center gap-2",
						"data-testid": "gift-tokens",
						children: [/* @__PURE__ */ jsx("span", {
							className: "text-xs text-muted",
							children: "Gift tokens:"
						}), costs.giftTokenAmounts.map((n) => /* @__PURE__ */ jsxs("button", {
							type: "button",
							"data-tokens": n,
							className: "rounded-2xl border border-gold/50 bg-surface px-3 py-1.5 text-xs",
							disabled: giftTokens.isPending,
							onClick: () => giftTokens.mutate(n),
							children: ["🪙 ", n]
						}, n))]
					}) : null,
					tokenNote ? /* @__PURE__ */ jsx("p", {
						className: "w-full text-xs text-gold",
						children: tokenNote
					}) : null,
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "text-xs text-muted",
						onClick: () => setShowGifts(false),
						children: "Cancel"
					})
				]
			}) : null,
			data.wallet.woman_reply_free && data.wallet.chat_paywall ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-[11px] text-muted",
				"data-testid": "reply-free",
				children: "Replying to him is free for you."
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
						disabled: isBlocked,
						onClick: () => setShowGifts(true),
						children: "🎁"
					}),
					/* @__PURE__ */ jsx("input", {
						value: text,
						onChange: (e) => setText(e.target.value),
						placeholder: !data.wallet.chat_paywall || data.wallet.has_plan || data.wallet.free_sends_left >= 100 ? "Message" : data.wallet.free_sends_left > 0 ? `Message (${data.wallet.free_sends_left} free left today)` : `Message (${costs.sendMessage} credit)`,
						className: "min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm"
					}),
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						disabled: send.isPending || !text.trim() || isBlocked,
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						children: "Send"
					})
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "pb-2 text-[10px] text-muted",
				children: [
					"Voice: ",
					ECONOMY.audioCallStartCredits,
					" credits to call, ",
					ECONOMY.audioCreditsPerMinute,
					"/min · Video: ",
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
