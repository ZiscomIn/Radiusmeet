import { Cn as BATCH3, Mn as isTokenPacksEnabled, Tn as ECONOMY, U as getSessionUserId, wn as EARLY_PRICES_NOTE } from "./local-store-BzWQ087i.js";
import { t as AppGate } from "./app-gate-tzkr4QkR.js";
import { At as isNativePlayBillingAvailable, Dt as PURCHASES_UNAVAILABLE, Et as isBackendConfigured, M as getMe, Ot as formatPackPrice, U as purchaseCredits, kt as isNativeApp, n as PACKS } from "./local-api-DyOqF7My.js";
import { r as AGREEMENT_CLAUSE, t as LegalLinks } from "./legal-page-BrXClzMo.js";
import { n as recordAgreement, t as hasAgreed } from "./legal-dwafsxt7.js";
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
	const packsOn = isTokenPacksEnabled();
	const [open, setOpen] = useState(null);
	const [status, setStatus] = useState(null);
	const native = isNativePlayBillingAvailable();
	const unavailable = !native && isNativeApp();
	const uid = getSessionUserId();
	const [agreedBefore, setAgreedBefore] = useState(() => hasAgreed(uid, "purchase"));
	const [agreeTick, setAgreeTick] = useState(false);
	const needsAgree = !agreedBefore && !agreeTick;
	const buy = useMutation({
		mutationFn: (packId) => purchaseCredits({ data: { packId } }),
		onSuccess: async (res) => {
			if (!res.ok) {
				setStatus(friendlyPurchaseError(res));
				return;
			}
			setOpen(null);
			setStatus(res.source === "play" ? "Payment successful. Tokens added." : "Sandbox purchase — tokens added on this device (no real charge).");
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
			/* @__PURE__ */ jsxs("div", {
				className: "wallet-balance mt-4 rounded-3xl border border-border p-5",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-muted",
						children: "Balance"
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "font-display text-4xl",
						children: [
							/* @__PURE__ */ jsx("span", {
								"aria-hidden": true,
								children: "🪙 "
							}),
							w?.credits ?? 0,
							" tokens"
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-sm text-gold",
						children: [w?.free_texts ?? 0, " free messages left today"]
					}),
					w?.bonus_credits ? /* @__PURE__ */ jsxs("p", {
						className: "text-xs text-muted",
						"data-testid": "bonus-credits",
						children: [
							"Includes ",
							w.bonus_credits,
							" welcome bonus tokens (spent first, not cashable)."
						]
					}) : null
				]
			}),
			!packsOn ? /* @__PURE__ */ jsxs("p", {
				className: "mt-3 flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				"data-testid": "packs-hidden",
				children: [
					/* @__PURE__ */ jsx("span", {
						"aria-hidden": true,
						children: "💬"
					}),
					" ",
					ECONOMY.freeMessagesPerDayMen,
					" messages a day free. Token packs are not on sale yet."
				]
			}) : /* @__PURE__ */ jsx("p", {
				className: "mt-3 text-xs text-muted",
				children: "Setup is free. A few free texts, then tokens. Buy Starter to unlock messages, gifts, photos and video."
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
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "mt-4 rounded-3xl border border-border bg-surface p-4 text-xs text-muted",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "mb-2 font-semibold text-fg",
						children: "What things cost"
					}),
					/* @__PURE__ */ jsxs("ul", {
						className: "grid grid-cols-2 gap-2",
						children: [
							/* @__PURE__ */ jsxs("li", {
								className: "rounded-2xl bg-bg/60 p-2",
								children: [
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": true,
										children: "✉️ "
									}),
									"Text: free × few, then ",
									ECONOMY.sendMessageCredits
								]
							}),
							/* @__PURE__ */ jsxs("li", {
								className: "rounded-2xl bg-bg/60 p-2",
								children: [
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": true,
										children: "🔓 "
									}),
									"Replies free · photo ",
									ECONOMY.unlockPhotoCredits
								]
							}),
							/* @__PURE__ */ jsxs("li", {
								className: "rounded-2xl bg-bg/60 p-2",
								children: [
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": true,
										children: "🎁 "
									}),
									"Gifts: ",
									ECONOMY.sendGiftCredits,
									", 3D 1–2 tokens"
								]
							}),
							/* @__PURE__ */ jsxs("li", {
								className: "rounded-2xl bg-bg/60 p-2",
								children: [
									/* @__PURE__ */ jsx("span", {
										"aria-hidden": true,
										children: "📞 "
									}),
									"Voice: ",
									ECONOMY.audioCreditsPerMinute,
									" token/min"
								]
							})
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-2 rounded-2xl bg-bg/60 p-2",
						"data-testid": "video-price",
						children: [
							/* @__PURE__ */ jsx("span", {
								"aria-hidden": true,
								children: "📹 "
							}),
							/* @__PURE__ */ jsx("strong", {
								className: "text-fg",
								children: "Video:"
							}),
							" ",
							ECONOMY.videoFreeSeconds,
							"s free, then ",
							ECONOMY.videoCreditsPerMinute,
							" tokens/min once you're both live. No connect fee."
						]
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-2 text-[11px]",
						"data-testid": "early-prices-note",
						children: EARLY_PRICES_NOTE
					}),
					typeof w?.earnings === "number" && w.earnings > 0 ? /* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-gold",
						children: [
							"Your earnings balance: ",
							w.earnings,
							" tokens (from video shares)"
						]
					}) : null
				]
			}),
			packsOn ? /* @__PURE__ */ jsx("ul", {
				className: "mt-6 space-y-3",
				"data-testid": "credit-packs",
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
								" tokens · ",
								p.blurb
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "mt-1 text-[10px] text-muted",
							children: ["SKU: ", p.playProductId]
						})
					] }), /* @__PURE__ */ jsx("button", {
						onClick: () => {
							setStatus(null);
							setOpen(p);
						},
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						children: formatPackPrice(p)
					})]
				}, p.id))
			}) : null,
			packsOn ? /* @__PURE__ */ jsx("p", {
				className: "mt-6 text-xs text-muted",
				children: unavailable ? `${PURCHASES_UNAVAILABLE}: Google Play Billing is not available in this app build.` : native ? "Google Play Billing is available — purchases charge through Play and pay out to your developer account." : "Web/preview mode uses sandbox checkout (no real charge). On the Play Store APK, the same buttons use Google Play Billing so money goes to you."
			}) : null,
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
								formatPackPrice(open),
								" for ",
								open.credits,
								" tokens"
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
						agreedBefore ? /* @__PURE__ */ jsx("p", {
							className: "mt-3 text-[11px] text-muted",
							"data-testid": "purchase-terms-line",
							children: "Buying means you accept the Terms of Service and Fair use & rules."
						}) : /* @__PURE__ */ jsxs("div", {
							className: "mt-3 rounded-2xl border border-border bg-bg p-3",
							"data-testid": "purchase-agree",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-xs text-fg",
									children: AGREEMENT_CLAUSE
								}),
								/* @__PURE__ */ jsx(LegalLinks, { className: "mt-2" }),
								/* @__PURE__ */ jsxs("label", {
									className: "mt-2 flex items-center gap-2 text-xs text-fg",
									children: [/* @__PURE__ */ jsx("input", {
										type: "checkbox",
										"data-testid": "purchase-agree-box",
										checked: agreeTick,
										onChange: (e) => setAgreeTick(e.target.checked)
									}), "I agree"]
								})
							]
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
								onClick: () => {
									if (!agreedBefore) {
										recordAgreement(uid, "purchase");
										setAgreedBefore(true);
									}
									buy.mutate(open.id);
								},
								disabled: buy.isPending || unavailable || needsAgree,
								children: unavailable ? PURCHASES_UNAVAILABLE : buy.isPending ? "Processing…" : native ? "Buy with Play" : "Add tokens (sandbox)"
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
