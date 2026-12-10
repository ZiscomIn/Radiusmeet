import { P as getSafetyState, b as blockPeer, q as reportPeer, r as REPORT_REASONS } from "./local-api-BPnZEX3S.js";
import { useState } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/components/safety-menu.tsx
/**
* "Report / Block" button + sheet, used on every chat and call screen (task 6).
* Reports go to the admin panel; blocking stops messages, calls and gifts both ways.
*/
function SafetyMenu({ conversationId, peerName, context, onBlocked, className = "" }) {
	const qc = useQueryClient();
	const [open, setOpen] = useState(false);
	const [reason, setReason] = useState("");
	const [details, setDetails] = useState("");
	const [alsoBlock, setAlsoBlock] = useState(true);
	const [done, setDone] = useState(null);
	const safety = useQuery({
		queryKey: ["safety", conversationId],
		queryFn: () => getSafetyState({ data: { conversationId } })
	});
	const blockedByMe = Boolean(safety.data?.blockedByMe);
	const refresh = async () => {
		await qc.invalidateQueries({ queryKey: ["safety", conversationId] });
		await qc.invalidateQueries({ queryKey: ["chat", conversationId] });
	};
	const block = useMutation({
		mutationFn: (blocked) => blockPeer({ data: {
			conversationId,
			blocked
		} }),
		onSuccess: async (res, blocked) => {
			await refresh();
			if (res.ok) {
				setDone(blocked ? `${peerName} is blocked.` : `${peerName} is unblocked.`);
				if (blocked) onBlocked?.();
			}
		}
	});
	const report = useMutation({
		mutationFn: () => reportPeer({ data: {
			conversationId,
			reason,
			details,
			context,
			alsoBlock
		} }),
		onSuccess: async (res) => {
			await refresh();
			if (!res.ok) {
				setDone(res.message);
				return;
			}
			setDone(alsoBlock ? "Thanks. Report sent to our team, and this person is blocked." : "Thanks. Report sent to our team.");
			if (alsoBlock) onBlocked?.();
		}
	});
	function close() {
		setOpen(false);
		setDone(null);
		setReason("");
		setDetails("");
	}
	return /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("button", {
		type: "button",
		"aria-label": "Report or block",
		className: `rounded-full border border-border px-3 py-1.5 text-xs ${className}`,
		onClick: () => setOpen(true),
		children: "⚑"
	}), open ? /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-50 flex items-end justify-center bg-black/60",
		onClick: close,
		children: /* @__PURE__ */ jsxs("div", {
			role: "dialog",
			"aria-label": "Report or block",
			className: "w-full max-w-md rounded-t-3xl border border-border bg-surface p-5 text-fg",
			onClick: (e) => e.stopPropagation(),
			children: [/* @__PURE__ */ jsxs("p", {
				className: "font-display text-xl",
				children: ["Safety · ", peerName]
			}), done ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("p", {
				className: "mt-3 text-sm",
				"data-testid": "safety-done",
				children: done
			}), /* @__PURE__ */ jsx("button", {
				type: "button",
				className: "mt-4 w-full rounded-full border border-border py-2 text-sm",
				onClick: close,
				children: "Close"
			})] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("p", {
					className: "mt-1 text-xs text-muted",
					children: "Reports are private. The other person is not told."
				}),
				/* @__PURE__ */ jsx("label", {
					className: "mt-4 block text-sm",
					htmlFor: "report-reason",
					children: "Report reason"
				}),
				/* @__PURE__ */ jsxs("select", {
					id: "report-reason",
					value: reason,
					onChange: (e) => setReason(e.target.value),
					className: "mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm",
					children: [/* @__PURE__ */ jsx("option", {
						value: "",
						children: "Choose…"
					}), REPORT_REASONS.map((r) => /* @__PURE__ */ jsx("option", {
						value: r.id,
						children: r.label
					}, r.id))]
				}),
				/* @__PURE__ */ jsx("textarea", {
					value: details,
					onChange: (e) => setDetails(e.target.value),
					placeholder: "What happened? (optional)",
					maxLength: 1e3,
					className: "mt-2 h-20 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm"
				}),
				/* @__PURE__ */ jsxs("label", {
					className: "mt-2 flex items-center gap-2 text-sm",
					children: [
						/* @__PURE__ */ jsx("input", {
							type: "checkbox",
							checked: alsoBlock,
							onChange: (e) => setAlsoBlock(e.target.checked)
						}),
						"Also block ",
						peerName
					]
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: !reason || report.isPending,
					onClick: () => report.mutate(),
					className: "mt-4 w-full rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg disabled:opacity-50",
					children: "Send report"
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					disabled: block.isPending,
					onClick: () => block.mutate(!blockedByMe),
					className: "mt-2 w-full rounded-full border border-border py-2 text-sm",
					children: blockedByMe ? `Unblock ${peerName}` : `Block ${peerName}`
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "mt-2 w-full py-1 text-xs text-muted",
					onClick: close,
					children: "Cancel"
				})
			] })]
		})
	}) : null] });
}
//#endregion
export { SafetyMenu as t };
