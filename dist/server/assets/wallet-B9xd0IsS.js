import { Dt as BATCH3, Ot as ECONOMY } from "./local-store-B-Vcg-3l.js";
import { C as getMe, at as PURCHASES_UNAVAILABLE, it as isBackendConfigured, j as purchaseCredits, ot as isNativeApp, st as isNativePlayBillingAvailable, t as PACKS } from "./local-api-BIHPpceE.js";
import { t as AppGate } from "./app-gate-kWKMgUX5.js";
import { useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/wallet.tsx?tsr-split=component
var FRIENDLY_PLAY_ERROR = "This pack isn't available right now, try again later.";
function friendlyPurchaseError(res) {
	if (res.reason === "cancelled") return null;
	if (res.reason === "pending" && res.message) return res.message;
	if (res.reason === "unavailable") return res.message || "Purchases unavailable";
	return FRIENDLY_PLAY_ERROR;
}
function Wallet() {
	const qc = useQueryClient();
	const me = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const [open, setOpen] = useState(null);
	const [status, setStatus] = useState(null);
	const native = isNativePlayBillingAvailable();
	const unavailable = !native && isNativeApp();
	const buy = useMutation({
		mutationFn: (packId) => purchaseCredits({ data: { packId } }),
		onSuccess: async (res) => {
			if (!res.ok) {
				setStatus(friendlyPurchaseError(res));
				return;
			}
			setOpen(null);
			setStatus(res.source === "play" ? "Payment successful. Credits added." : "Sandbox purchase — credits added on this device (no real charge).");
			await qc.invalidateQueries({ queryKey: ["me"] });
		},
		onError: () => setStatus(FRIENDLY_PLAY_ERROR)
	});
	const w = me.data?.wallet;
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [
			/* @__PURE__ */ jsx("h1", {
				className: "font-display text-3xl",
				children: "Wallet"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				children: [
					/* @__PURE__ */ jsx("strong", {
						className: "text-fg",
						children: "Video terms:"
					}),
					" Placing a video call costs",
					" ",
					ECONOMY.videoCallStartCredits,
					" credits (connect fee). Per-minute rates apply only when both people are connected on a live video link. If nobody answers or the video never connects, the connect fee is refunded."
				]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-muted",
				children: "Setup is free. A few free texts, then credits. Buy Starter to unlock reading messages, gifts, photos, and video."
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-5",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-muted",
						children: "Balance"
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "font-display text-4xl",
						children: [w?.credits ?? 0, " credits"]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-sm text-gold",
						children: [w?.free_texts ?? 0, " free texts remaining"]
					})
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-3 text-xs text-muted",
				"data-testid": "wallet-everyone",
				children: [
					"Men and women can both buy and spend tokens.",
					!isBackendConfigured() ? " Gold badge: +5% tokens on every pack, Diamond: +10%." : "",
					!isBackendConfigured() && me.data?.profile && me.data.profile.gender !== "woman" && !me.data.profile.is_admin ? ` Daily login reward: ${BATCH3.dailyRewardMen} tokens a day, +${BATCH3.dailyStreakBonus} on every ${BATCH3.dailyStreakDays}th day in a row (streak: ${me.data.daily_reward?.streak ?? 0}).` : ""
				]
			}),
			w?.has_plan ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 text-sm text-gold",
				children: "Plan active — you can unlock messages, gifts, and video."
			}) : /* @__PURE__ */ jsx("p", {
				className: "mt-3 text-sm text-muted",
				children: "Buy any pack to unlock reading messages. Free users only see notifications."
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-4 rounded-2xl border border-border bg-surface p-4 text-xs text-muted space-y-1",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "font-medium text-fg",
						children: "Credit costs"
					}),
					/* @__PURE__ */ jsx("p", { children: "Send text: free × few, then 1 credit" }),
					/* @__PURE__ */ jsx("p", { children: "Unlock message: 1 · gift: 5 · photo: 4" }),
					/* @__PURE__ */ jsx("p", { children: "Send gift card: 8 credits" }),
					/* @__PURE__ */ jsx("p", { children: "Video: 10s free, then 15 credits/min (peer can earn ~30% share)" }),
					typeof w?.earnings === "number" && w.earnings > 0 ? /* @__PURE__ */ jsxs("p", {
						className: "text-gold",
						children: [
							"Your earnings balance: ",
							w.earnings,
							" credits (from video shares)"
						]
					}) : null
				]
			}),
			/* @__PURE__ */ jsx("ul", {
				className: "mt-6 space-y-3",
				children: PACKS.map((p) => /* @__PURE__ */ jsxs("li", {
					className: "flex items-center justify-between rounded-3xl border border-border bg-surface p-4",
					children: [/* @__PURE__ */ jsxs("div", { children: [
						/* @__PURE__ */ jsx("p", {
							className: "font-medium",
							children: p.name
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-sm text-muted",
							children: [
								p.credits,
								" credits · ",
								p.blurb
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "mt-1 text-[10px] text-muted",
							children: ["SKU: ", p.playProductId]
						})
					] }), /* @__PURE__ */ jsxs("button", {
						onClick: () => {
							setStatus(null);
							setOpen(p);
						},
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						children: ["$", (p.cents / 100).toFixed(2)]
					})]
				}, p.id))
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-6 text-xs text-muted",
				children: unavailable ? `${PURCHASES_UNAVAILABLE}: Google Play Billing is not available in this app build.` : native ? "Google Play Billing is available — purchases charge through Play and pay out to your developer account." : "Web/preview mode uses sandbox checkout (no real charge). On the Play Store APK, the same buttons use Google Play Billing so money goes to you."
			}),
			status && !open ? /* @__PURE__ */ jsx("p", {
				className: "mt-3 text-sm text-gold",
				children: status
			}) : null,
			open ? /* @__PURE__ */ jsx("div", {
				className: "fixed inset-0 z-30 grid place-items-end bg-bg/70 p-4",
				role: "dialog",
				children: /* @__PURE__ */ jsxs("div", {
					className: "w-full max-w-lg rounded-3xl bg-surface p-5 text-fg border border-border",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "text-sm font-semibold text-gold",
							children: native || unavailable ? "Google Play" : "Google Play (sandbox)"
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "mt-2 text-lg font-medium",
							children: ["RadiusMeet · ", open.name]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-sm text-muted",
							children: [
								"$",
								(open.cents / 100).toFixed(2),
								" for ",
								open.credits,
								" credits"
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "mt-2 text-xs text-muted",
							children: ["Product ID: ", open.playProductId]
						}),
						/* @__PURE__ */ jsx("p", {
							className: "mt-3 text-xs text-muted",
							children: unavailable ? PURCHASES_UNAVAILABLE : native ? "You will complete payment in the Google Play purchase sheet." : "Sandbox only — no card is charged here. Wire window.RadiusMeetBilling in your Android shell for real Play purchases."
						}),
						status ? /* @__PURE__ */ jsx("p", {
							className: "mt-3 text-sm text-gold",
							"data-testid": "wallet-sheet-status",
							children: status
						}) : null,
						/* @__PURE__ */ jsxs("div", {
							className: "mt-4 flex gap-2",
							children: [/* @__PURE__ */ jsx("button", {
								className: "flex-1 rounded-full border border-border py-3",
								onClick: () => {
									setOpen(null);
									setStatus(null);
								},
								children: "Cancel"
							}), /* @__PURE__ */ jsx("button", {
								className: "flex-1 rounded-full bg-primary py-3 text-primary-fg",
								onClick: () => buy.mutate(open.id),
								disabled: buy.isPending || unavailable,
								children: unavailable ? PURCHASES_UNAVAILABLE : buy.isPending ? "Processing…" : native ? "Buy with Play" : "Add credits (sandbox)"
							})]
						})
					]
				})
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Wallet, {}) });
//#endregion
export { SplitComponent as component };
