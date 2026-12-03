import { nt as ECONOMY } from "./local-store-DQmyiskn.js";
import { A as setMyStatus, E as requestWithdraw, Z as USER_STATUSES, d as contactSupport, g as getMe } from "./local-api-QvReXL2Q.js";
import { t as AppGate } from "./app-gate-pxJm-_C-.js";
import { t as Portrait } from "./portrait-yklngat6.js";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/me.tsx?tsr-split=component
/** Available / Looking to chat / Busy / Away (task 13). Shown to others in Discover and chat. */
function StatusPicker({ current }) {
	const qc = useQueryClient();
	const set = useMutation({
		mutationFn: (status) => setMyStatus({ data: { status } }),
		onSuccess: () => void qc.invalidateQueries({ queryKey: ["me"] })
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4",
		"data-testid": "status-picker",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-sm font-medium",
			children: "Your status"
		}), /* @__PURE__ */ jsx("div", {
			className: "mt-2 flex flex-wrap gap-2",
			children: USER_STATUSES.map((s) => /* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-pressed": current === s.id,
				"data-status": s.id,
				disabled: set.isPending,
				onClick: () => set.mutate(s.id),
				className: current === s.id ? "rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg" : "rounded-full border border-border px-3 py-1.5 text-xs",
				children: s.label
			}, s.id))
		})]
	});
}
function SupportBox() {
	const [body, setBody] = useState("");
	const [note, setNote] = useState(null);
	const send = useMutation({
		mutationFn: () => contactSupport({ data: { body } }),
		onSuccess: (res) => {
			setNote(res.message ?? (res.ok ? "Sent" : "Failed"));
			if (res.ok) setBody("");
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-border bg-bg p-3",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				children: "Contact support"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Message goes to admin (support inbox)."
			}),
			/* @__PURE__ */ jsx("textarea", {
				value: body,
				onChange: (e) => setBody(e.target.value),
				rows: 2,
				className: "mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm",
				placeholder: "Issue or question…"
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
				disabled: send.isPending || !body.trim(),
				onClick: () => send.mutate(),
				children: "Send to support"
			}),
			note ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: note
			}) : null
		]
	});
}
function Me() {
	const qc = useQueryClient();
	const me = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const [msg, setMsg] = useState(null);
	const p = me.data?.profile;
	const w = me.data?.wallet;
	const withdraw = useMutation({
		mutationFn: () => requestWithdraw(),
		onSuccess: (res) => {
			setMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [/* @__PURE__ */ jsx("h1", {
			className: "font-display text-3xl",
			children: "You"
		}), p ? /* @__PURE__ */ jsxs("div", {
			className: "mt-6 overflow-hidden rounded-3xl border border-border bg-surface",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "flex gap-1 overflow-x-auto",
				children: [(p.photos?.length ? p.photos : p.photo_data ? [p.photo_data] : []).map((src, i) => /* @__PURE__ */ jsx("div", {
					className: "h-56 w-40 shrink-0",
					children: /* @__PURE__ */ jsx(Portrait, {
						name: p.display_name,
						photo: src
					})
				}, i)), !p.photos?.length && !p.photo_data ? /* @__PURE__ */ jsx("div", {
					className: "h-56 w-full",
					children: /* @__PURE__ */ jsx(Portrait, {
						name: p.display_name,
						photo: null
					})
				}) : null]
			}), /* @__PURE__ */ jsxs("div", {
				className: "p-5",
				children: [
					/* @__PURE__ */ jsxs("p", {
						className: "text-xl font-medium",
						children: [
							p.display_name,
							", ",
							p.age,
							p.is_admin ? /* @__PURE__ */ jsx("span", {
								className: "ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold",
								children: "Admin"
							}) : null
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-muted",
						children: [
							p.gender,
							" · looking for ",
							p.seeking
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-1 text-sm text-muted",
						children: [
							p.email,
							" · ",
							p.phone
						]
					}),
					p.area ? /* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-sm text-gold",
						children: [p.area, p.search_radius_km ? ` · within ${p.search_radius_km} km` : ""]
					}) : null,
					p.hobbies?.length ? /* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-xs text-muted",
						children: ["Hobbies: ", p.hobbies.join(", ")]
					}) : null,
					/* @__PURE__ */ jsxs("p", {
						className: "mt-1 text-xs text-muted",
						children: [
							"Smoke: ",
							p.smoke,
							" · Drink: ",
							p.drink
						]
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-2",
						children: p.bio
					}),
					/* @__PURE__ */ jsx(StatusPicker, { current: p.status ?? null }),
					p.gender === "woman" && !p.is_admin ? /* @__PURE__ */ jsxs("div", {
						className: "mt-4 rounded-2xl border border-border bg-bg p-3",
						children: [
							/* @__PURE__ */ jsxs("p", {
								className: "text-sm text-gold",
								children: [
									"Reward points (last 6 months): ",
									w?.eligible_earnings ?? 0,
									" /",
									" ",
									ECONOMY.withdrawCreditsRequired
								]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "text-xs text-muted",
								children: ["Lifetime points: ", w?.earnings ?? 0]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "text-xs text-muted",
								children: [
									"Reach ",
									ECONOMY.withdrawCreditsRequired,
									" points to notify admin. Admin may release ~$",
									ECONOMY.withdrawUsd,
									" cash or ",
									ECONOMY.withdrawCreditReward,
									" credits — not automatic. Buyer payments stay with the platform."
								]
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "mt-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
								disabled: withdraw.isPending,
								onClick: () => withdraw.mutate(),
								children: "Request reward from admin"
							})
						]
					}) : null,
					/* @__PURE__ */ jsx(SupportBox, {}),
					p.is_admin ? /* @__PURE__ */ jsx(Link, {
						to: "/admin",
						className: "mt-4 inline-block text-sm text-gold underline",
						children: "Open admin dashboard →"
					}) : null,
					p.is_admin ? /* @__PURE__ */ jsx("p", {
						className: "mt-3 text-xs text-gold",
						children: "Admin: chat, video, gifts, and unlocks are free. Users messaging you are not charged for admin threads (wire free-with-admin flag when you add live peers)."
					}) : null,
					msg ? /* @__PURE__ */ jsx("p", {
						className: "mt-2 text-sm text-muted",
						children: msg
					}) : null,
					/* @__PURE__ */ jsx(Link, {
						to: "/setup",
						className: "mt-4 inline-block text-sm text-gold",
						children: "Edit profile & area"
					})
				]
			})]
		}) : null]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Me, {}) });
//#endregion
export { SplitComponent as component };
