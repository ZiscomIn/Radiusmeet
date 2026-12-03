import { Dt as BATCH3 } from "./local-store-B-Vcg-3l.js";
import { B as saveSelfie, C as getMe, G as setLocationSettings, I as requestWithdraw, K as setMyStatus, Q as syncRemoteEarnings, S as getLocationSettings, _ as convertEarnings, dt as USER_STATUSES, g as contactSupport, it as isBackendConfigured, k as listMySupport, m as badgeChip } from "./local-api-CEqco0wg.js";
import { t as AppGate } from "./app-gate-CBlmj6AW.js";
import { t as Portrait } from "./portrait-D8GeEsf4.js";
import { t as SelfieCapture } from "./selfie-capture-CaJJZNP-.js";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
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
/** Task 37: location privacy (women) and travel mode (Silver+). */
function LocationBox() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["location-settings"],
		queryFn: () => getLocationSettings()
	});
	const [msg, setMsg] = useState(null);
	const set = useMutation({
		mutationFn: (data) => setLocationSettings({ data }),
		onSuccess: async (r) => {
			setMsg(r.ok ? "Saved." : r.message);
			await qc.invalidateQueries({ queryKey: ["location-settings"] });
			await qc.invalidateQueries({ queryKey: ["discover"] });
		}
	});
	const s = q.data;
	if (!s) return null;
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4",
		"data-testid": "location-box",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				children: "Location"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: [s.hasArea ? "Only a rounded ~1 km area is stored." : "Using the city you typed.", " Others see your city and a rounded distance, never your exact spot."]
			}),
			s.isWoman ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 space-y-1 text-xs",
				children: [/* @__PURE__ */ jsxs("label", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						"data-testid": "hide-distance",
						checked: s.hideDistance,
						onChange: (e) => set.mutate({ hideDistance: e.target.checked })
					}), "Hide my distance (show my city only)"]
				}), /* @__PURE__ */ jsxs("label", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						"data-testid": "hide-nearby",
						checked: s.hideNearby,
						onChange: (e) => set.mutate({ hideNearby: e.target.checked })
					}), "Don't show me to people within 2 km"]
				})]
			}) : null,
			/* @__PURE__ */ jsxs("label", {
				className: "mt-2 block text-xs",
				children: [/* @__PURE__ */ jsxs("span", {
					className: "text-muted",
					children: ["Travel mode ", s.canTravel ? "" : "(Silver badge and up)"]
				}), /* @__PURE__ */ jsxs("select", {
					"data-testid": "travel-city",
					disabled: !s.canTravel || set.isPending,
					value: s.travelCity ?? "",
					onChange: (e) => set.mutate({ travelCity: e.target.value || null }),
					className: "mt-1 block w-full rounded-2xl border border-border bg-bg px-3 py-2",
					children: [/* @__PURE__ */ jsx("option", {
						value: "",
						children: "Off (use my own area)"
					}), s.cities.map((c) => /* @__PURE__ */ jsx("option", {
						value: c,
						children: c
					}, c))]
				})]
			}),
			msg ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: msg
			}) : null
		]
	});
}
function SupportBox() {
	const qc = useQueryClient();
	const [body, setBody] = useState("");
	const [note, setNote] = useState(null);
	const thread = useQuery({
		queryKey: ["my-support"],
		queryFn: () => listMySupport()
	});
	const send = useMutation({
		mutationFn: () => contactSupport({ data: { body } }),
		onSuccess: (res) => {
			setNote(res.message ?? (res.ok ? "Sent" : "Failed"));
			if (res.ok) setBody("");
			qc.invalidateQueries({ queryKey: ["my-support"] });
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
				children: "You get an instant answer for common questions; a person replies within 7 days."
			}),
			thread.data?.length ? /* @__PURE__ */ jsx("ul", {
				className: "mt-2 max-h-48 space-y-1 overflow-y-auto",
				"data-testid": "support-thread",
				children: thread.data.map((m) => /* @__PURE__ */ jsxs("li", {
					className: m.fromAdmin ? "rounded-xl bg-surface px-2 py-1 text-xs" : "rounded-xl px-2 py-1 text-right text-xs",
					children: [m.fromAdmin ? /* @__PURE__ */ jsx("span", {
						className: "text-gold",
						children: m.auto ? "Auto-answer: " : "Support: "
					}) : null, /* @__PURE__ */ jsx("span", {
						className: "whitespace-pre-line",
						children: m.body
					})]
				}, m.id))
			}) : null,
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
	useMutation({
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
							}) : badgeChip(p.badge, p.star) ? /* @__PURE__ */ jsx("span", {
								"data-testid": "my-badge",
								className: "ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold",
								children: badgeChip(p.badge, p.star)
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
					!p.is_admin ? /* @__PURE__ */ jsxs("p", {
						className: "mt-1 text-xs text-muted",
						"data-testid": "badge-help",
						children: [
							isBackendConfigured() ? "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+), Diamond ($100+, shown first in Discover)." : "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+, +5% tokens), Diamond ($100+, +10% tokens, shown first in Discover).",
							" You spent $",
							(p.spent_usd_30d ?? 0).toFixed(2),
							"."
						]
					}) : null,
					me.data?.daily_reward?.justGranted ? /* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-sm text-gold",
						"data-testid": "daily-reward",
						children: [
							"Daily reward: +",
							me.data.daily_reward.justGranted.tokens,
							" tokens (day ",
							me.data.daily_reward.justGranted.streak,
							" in a row)"
						]
					}) : null,
					!p.is_admin && (p.selfie_review === "warned" || !p.has_selfie) ? /* @__PURE__ */ jsx(SelfieRetake, { warned: p.selfie_review === "warned" }) : null,
					/* @__PURE__ */ jsx(StatusPicker, { current: p.status ?? null }),
					/* @__PURE__ */ jsx(LocationBox, {}),
					p.gender === "woman" && !p.is_admin ? /* @__PURE__ */ jsx(EarningsBox, {
						usd: w?.eligible_usd ?? 0,
						tokens: w?.eligible_earnings ?? 0,
						lifetime: w?.earnings ?? 0,
						onMsg: setMsg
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
function SelfieRetake({ warned }) {
	const qc = useQueryClient();
	const [open, setOpen] = useState(warned);
	const save = useMutation({
		mutationFn: (x) => saveSelfie({ data: x }),
		onSuccess: () => {
			setOpen(false);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-gold/60 bg-bg p-3",
		"data-testid": "selfie-warning",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-sm text-gold",
			children: warned ? "Please upload a correct selfie, or your account will be banned automatically in 2 days." : "Add your live selfie so our team can check your account."
		}), open ? /* @__PURE__ */ jsx("div", {
			className: "mt-2",
			children: /* @__PURE__ */ jsx(SelfieCapture, {
				busy: save.isPending,
				onCapture: (data, pose) => save.mutate({
					data,
					pose
				})
			})
		}) : /* @__PURE__ */ jsx("button", {
			type: "button",
			className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
			onClick: () => setOpen(true),
			children: "Take selfie"
		})]
	});
}
/** Tasks 24-26: her 10% earnings, withdraw (min $20, UPI / bank / PayPal), convert to tokens. */
function EarningsBox({ usd, tokens, lifetime, onMsg }) {
	const qc = useQueryClient();
	const [method, setMethod] = useState("upi");
	const [upiId, setUpi] = useState("");
	const [accountName, setAccName] = useState("");
	const [accountNumber, setAccNo] = useState("");
	const [ifsc, setIfsc] = useState("");
	const [paypal, setPaypal] = useState("");
	useQuery({
		queryKey: ["remote-earnings"],
		queryFn: async () => {
			const n = await syncRemoteEarnings();
			if (n) qc.invalidateQueries({ queryKey: ["me"] });
			return n;
		}
	});
	const payout = () => method === "upi" ? {
		method,
		upiId
	} : method === "bank" ? {
		method,
		accountName,
		accountNumber,
		ifsc
	} : {
		method,
		email: paypal
	};
	const withdraw = useMutation({
		mutationFn: () => requestWithdraw(payout()),
		onSuccess: (res) => {
			onMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	const convert = useMutation({
		mutationFn: () => convertEarnings(),
		onSuccess: (res) => {
			onMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	const field = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm";
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-border bg-bg p-3",
		"data-testid": "earnings-box",
		children: [
			/* @__PURE__ */ jsxs("p", {
				className: "text-sm text-gold",
				children: [
					"Earnings: $",
					usd.toFixed(2),
					" ",
					/* @__PURE__ */ jsxs("span", {
						className: "text-muted",
						children: [
							"(",
							tokens,
							" tokens)"
						]
					})
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "text-xs text-muted",
				children: [
					"You earn ",
					Math.round(BATCH3.earningsShare * 100),
					"% of what men spend on you (paid messages, unlocks, gifts, calls). Lifetime: ",
					lifetime,
					" tokens. Withdraw from $",
					BATCH3.withdrawMinUsd,
					", or turn earnings into tokens at the price buyers pay."
				]
			}),
			/* @__PURE__ */ jsxs("button", {
				type: "button",
				className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
				disabled: convert.isPending || tokens < 1,
				onClick: () => convert.mutate(),
				children: [
					"Convert to ",
					Math.floor(tokens),
					" tokens"
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-3 space-y-2",
				children: [
					/* @__PURE__ */ jsx("div", {
						className: "flex gap-2 text-xs",
						children: [
							"upi",
							"bank",
							"paypal"
						].map((m) => /* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-pressed": method === m,
							onClick: () => setMethod(m),
							className: method === m ? "rounded-full bg-primary px-3 py-1 text-primary-fg" : "rounded-full border border-border px-3 py-1",
							children: m === "upi" ? "UPI" : m === "bank" ? "Bank (India)" : "PayPal"
						}, m))
					}),
					method === "upi" ? /* @__PURE__ */ jsx("input", {
						className: field,
						placeholder: "UPI ID (name@bank)",
						value: upiId,
						onChange: (e) => setUpi(e.target.value)
					}) : null,
					method === "bank" ? /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "Account holder name",
							value: accountName,
							onChange: (e) => setAccName(e.target.value)
						}),
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "Account number",
							inputMode: "numeric",
							value: accountNumber,
							onChange: (e) => setAccNo(e.target.value)
						}),
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "IFSC code",
							value: ifsc,
							onChange: (e) => setIfsc(e.target.value.toUpperCase())
						})
					] }) : null,
					method === "paypal" ? /* @__PURE__ */ jsx("input", {
						className: field,
						placeholder: "PayPal email",
						value: paypal,
						onChange: (e) => setPaypal(e.target.value)
					}) : null,
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						disabled: withdraw.isPending,
						onClick: () => withdraw.mutate(),
						children: "Request withdraw"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-[11px] text-muted",
						children: "The admin checks your request against your records. If there is no answer in 7 days it is checked automatically and paid in the next payout round."
					})
				]
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Me, {}) });
//#endregion
export { SplitComponent as component };
