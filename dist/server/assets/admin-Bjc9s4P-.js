import { t as AppGate, y as sentence } from "./app-gate-tzkr4QkR.js";
import { D as getAdminDashboard, Lt as defaultWordCount, M as getMe, N as getPhotoReviewQueue, Ut as readOverrides, Wt as saveWordOverrides, _ as adminSetStarProfile, c as adminBlockFromUsers, d as adminReopenSupportTicket, f as adminReplySupport, g as adminSetReportStatus, h as adminSetPayoutPaypal, jt as PAYOUT_PAYPAL_EMAIL, l as adminCloseSupportTicket, m as adminReviewSelfieAction, p as adminReviewPhotoAction, s as adminBanUser, u as adminGrantCredits, v as adminSetWithdraw, y as badgeChip, zt as loadRemoteWords } from "./local-api-DyOqF7My.js";
import { n as listDeletionsForAdmin, r as markDeletionDone } from "./account-delete-BKg5iBZE.js";
import { useState } from "react";
import { Link, Navigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/components/admin-photo-review.tsx
/** Task 84: photos held by the on-device check (borderline adult, or the check could not run). */
function PhotoReviewAdmin() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["admin-photo-reviews"],
		queryFn: () => getPhotoReviewQueue()
	});
	const act = useMutation({
		mutationFn: (p) => adminReviewPhotoAction({ data: p }),
		onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-photo-reviews"] })
	});
	const rows = q.data ?? [];
	return /* @__PURE__ */ jsxs("section", {
		className: "mt-6 rounded-3xl border border-border bg-surface p-4",
		"data-testid": "admin-photo-reviews",
		children: [
			/* @__PURE__ */ jsx("h2", {
				className: "text-lg font-medium text-gold",
				children: "Photo review"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Held photos are hidden from others until approved. Reject removes the photo."
			}),
			/* @__PURE__ */ jsxs("ul", {
				className: "mt-3 space-y-3",
				children: [!rows.length ? /* @__PURE__ */ jsx("li", {
					className: "text-sm text-muted",
					children: q.isPending ? "Loading…" : "Nothing to review"
				}) : null, rows.map((r) => /* @__PURE__ */ jsxs("li", {
					"data-testid": "photo-review-row",
					className: "flex gap-3 rounded-2xl border border-border bg-surface p-3 text-sm",
					children: [/* @__PURE__ */ jsx("img", {
						src: r.data,
						alt: "Held photo",
						className: "h-24 w-24 rounded-lg object-cover"
					}), /* @__PURE__ */ jsxs("div", {
						className: "flex-1",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "font-medium",
								children: r.name
							}),
							r.email ? /* @__PURE__ */ jsx("p", {
								className: "text-xs text-muted",
								children: r.email
							}) : null,
							/* @__PURE__ */ jsx("p", {
								className: "text-xs text-muted",
								children: r.main ? "Main photo" : "Extra photo"
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "mt-2 flex gap-2",
								children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									"data-testid": "photo-approve",
									className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
									disabled: act.isPending,
									onClick: () => act.mutate({
										key: r.key,
										action: "approve"
									}),
									children: "Approve"
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									"data-testid": "photo-reject",
									className: "rounded-full border border-border px-3 py-1 text-xs",
									disabled: act.isPending,
									onClick: () => act.mutate({
										key: r.key,
										action: "reject"
									}),
									children: "Reject"
								})]
							})
						]
					})]
				}, r.key))]
			})
		]
	});
}
//#endregion
//#region src/components/admin-batch3.tsx
/**
* Admin panel sections for batch 3:
*  - withdraw requests with the per-payer breakdown, approve / reject, and "Ready to pay" (task 25)
*  - people with 3+ reports, with their badge; ban (badge shown first) or block from chosen users (task 28)
*  - selfie review: ok / warn (auto-ban in 2 days) / ban (task 29)
*  - Star toggle (task 27)
*/
function payoutText(p) {
	if (!p) return "No payout details";
	if (p.method === "upi") return `UPI: ${p.upiId}`;
	if (p.method === "bank") return `Bank: ${p.accountName} · ${p.accountNumber} · IFSC ${p.ifsc}`;
	return `PayPal: ${p.email}`;
}
var KIND_LABEL = {
	text: "paid messages",
	unlock_text: "unlocked messages",
	unlock_gift: "unlocked gifts",
	unlock_photo: "unlocked photos",
	gift: "gifts",
	gift_tokens: "gift tokens",
	call_connect: "call connect",
	call_minute: "call minutes"
};
function WithdrawAdmin({ requests, onNote }) {
	const qc = useQueryClient();
	const set = useMutation({
		mutationFn: (p) => adminSetWithdraw({ data: p }),
		onSuccess: (res) => {
			onNote(res.ok ? "Request updated" : res.message ?? "Failed");
			qc.invalidateQueries({ queryKey: ["admin-dash"] });
		}
	});
	const pending = requests.filter((r) => r.status === "pending");
	const ready = requests.filter((r) => r.status === "approved");
	const card = (r, ready) => /* @__PURE__ */ jsxs("li", {
		className: "rounded-2xl border border-border bg-surface p-4 text-sm",
		"data-testid": ready ? "ready-row" : "withdraw-row",
		children: [
			/* @__PURE__ */ jsxs("p", {
				className: "font-medium",
				children: [
					r.displayName,
					" · $",
					r.amountUsd.toFixed(2),
					r.earnedTokens != null ? /* @__PURE__ */ jsxs("span", {
						className: "text-muted",
						children: [
							" (",
							r.earnedTokens,
							" tokens)"
						]
					}) : null
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "text-muted",
				children: [
					r.email,
					" · ",
					r.phone,
					" · asked ",
					new Date(r.createdAt).toLocaleDateString()
				]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-gold",
				children: payoutText(r.payout)
			}),
			r.fulfillNote ? /* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: r.fulfillNote
			}) : null,
			r.breakdown?.length ? /* @__PURE__ */ jsxs("table", {
				className: "mt-2 w-full text-left text-xs",
				"data-testid": "withdraw-breakdown",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "text-muted",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", { children: "Paid by" }),
						/* @__PURE__ */ jsx("th", { children: "What" }),
						/* @__PURE__ */ jsx("th", { children: "Tokens" }),
						/* @__PURE__ */ jsx("th", { children: "Her 10%" })
					] })
				}), /* @__PURE__ */ jsx("tbody", { children: r.breakdown.map((l) => /* @__PURE__ */ jsxs("tr", {
					className: "border-t border-border",
					children: [
						/* @__PURE__ */ jsx("td", {
							className: "py-1",
							children: l.spenderName
						}),
						/* @__PURE__ */ jsx("td", { children: Object.entries(l.kinds).map(([k, n]) => `${KIND_LABEL[k] ?? k} ${n}`).join(", ") }),
						/* @__PURE__ */ jsx("td", { children: l.tokens }),
						/* @__PURE__ */ jsx("td", { children: l.share })
					]
				}, l.spenderId)) })]
			}) : null,
			r.ledgerCheck ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 text-xs",
				"data-testid": "withdraw-ledger",
				children: [/* @__PURE__ */ jsx("p", {
					className: r.ledgerCheck.mismatch ? "font-semibold text-red-400" : "text-emerald-400",
					"data-testid": r.ledgerCheck.mismatch ? "withdraw-mismatch" : "withdraw-match",
					children: r.ledgerCheck.mismatch ? `Mismatch: claims ${r.ledgerCheck.claimed}, server ledger shows ${r.ledgerCheck.share}. Check before paying.` : `Server ledger matches (${r.ledgerCheck.share}).`
				}), r.ledgerCheck.lines.length ? /* @__PURE__ */ jsx("ul", {
					className: "text-muted",
					children: r.ledgerCheck.lines.map((l) => /* @__PURE__ */ jsxs("li", { children: [
						l.spenderName,
						": ",
						Object.entries(l.kinds).map(([k, n]) => `${KIND_LABEL[k] ?? k} ${n}`).join(", "),
						" · ",
						l.tokens,
						" tokens · ",
						l.share
					] }, l.spenderId))
				}) : null]
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex flex-wrap gap-2",
				children: [ready ? /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
					onClick: () => set.mutate({
						requestId: r.id,
						status: "paid"
					}),
					children: "Mark paid"
				}) : /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
					onClick: () => set.mutate({
						requestId: r.id,
						status: "approved"
					}),
					children: "Approve"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1 text-xs",
					onClick: () => set.mutate({
						requestId: r.id,
						status: "rejected"
					}),
					children: "Reject"
				})]
			})
		]
	}, r.id);
	return /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsxs("section", {
		className: "mt-6",
		"data-testid": "admin-withdraw",
		children: [
			/* @__PURE__ */ jsxs("h2", {
				className: "text-lg font-medium text-gold",
				children: ["Withdraw requests ", pending.length ? /* @__PURE__ */ jsx("span", {
					className: "rounded-full bg-primary px-2 text-xs text-primary-fg",
					children: pending.length
				}) : null]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Each request shows who paid, what they bought and her 10%. Requests you don't handle within 7 days are checked automatically and move to \"Ready to pay\" when the records match."
			}),
			/* @__PURE__ */ jsxs("ul", {
				className: "mt-3 space-y-2",
				children: [!pending.length ? /* @__PURE__ */ jsx("li", {
					className: "text-sm text-muted",
					children: "No pending requests"
				}) : null, pending.map((r) => card(r, false))]
			})
		]
	}), /* @__PURE__ */ jsxs("section", {
		className: "mt-6",
		"data-testid": "admin-ready-to-pay",
		children: [
			/* @__PURE__ */ jsx("h2", {
				className: "text-lg font-medium text-gold",
				children: "Ready to pay"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Send these by hand (UPI / bank / PayPal), then mark them paid."
			}),
			/* @__PURE__ */ jsxs("ul", {
				className: "mt-3 space-y-2",
				children: [!ready.length ? /* @__PURE__ */ jsx("li", {
					className: "text-sm text-muted",
					children: "Nothing to pay"
				}) : null, ready.map((r) => card(r, true))]
			})
		]
	})] });
}
function SafetyAdmin({ flagged, selfies, users, onNote }) {
	const qc = useQueryClient();
	const done = (res) => {
		onNote(res.ok ? "Saved" : res.message ?? "Failed");
		qc.invalidateQueries({ queryKey: ["admin-dash"] });
	};
	const ban = useMutation({
		mutationFn: (p) => adminBanUser({ data: p }),
		onSuccess: done
	});
	const blockFrom = useMutation({
		mutationFn: (p) => adminBlockFromUsers({ data: p }),
		onSuccess: done
	});
	const review = useMutation({
		mutationFn: (p) => adminReviewSelfieAction({ data: p }),
		onSuccess: done
	});
	const star = useMutation({
		mutationFn: (p) => adminSetStarProfile({ data: p }),
		onSuccess: done
	});
	const [blockEmails, setBlockEmails] = useState({});
	const confirmBan = (userId, name, badge, starred) => {
		const chip = badgeChip(badge, starred) ?? "no badge";
		if (typeof window !== "undefined" && !window.confirm(`Ban ${name}? Badge: ${chip}.`)) return;
		ban.mutate({
			userId,
			banned: true
		});
	};
	return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsxs("section", {
			className: "mt-6 rounded-3xl border border-border bg-surface p-4",
			"data-testid": "admin-flagged",
			children: [
				/* @__PURE__ */ jsxs("h2", {
					className: "text-lg font-medium text-gold",
					children: [
						"Reported 3+ times",
						" ",
						flagged.filter((f) => !f.banned).length ? /* @__PURE__ */ jsx("span", {
							className: "rounded-full bg-primary px-2 text-xs text-primary-fg",
							children: flagged.filter((f) => !f.banned).length
						}) : null
					]
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-xs text-muted",
					children: "Already hidden from the people who reported them. Ban, or block them only from some users."
				}),
				/* @__PURE__ */ jsxs("ul", {
					className: "mt-3 space-y-2",
					children: [!flagged.length ? /* @__PURE__ */ jsx("li", {
						className: "text-sm text-muted",
						children: "Nobody flagged"
					}) : null, flagged.map((f) => /* @__PURE__ */ jsxs("li", {
						className: "rounded-2xl border border-border bg-surface p-4 text-sm",
						"data-testid": "flagged-row",
						children: [
							/* @__PURE__ */ jsxs("p", {
								className: "font-medium",
								children: [
									f.name,
									" ",
									/* @__PURE__ */ jsx("span", {
										"data-testid": "flagged-badge",
										className: "text-gold",
										children: badgeChip(f.badge, f.star)
									}),
									f.banned ? /* @__PURE__ */ jsx("span", {
										className: "ml-2 text-xs text-primary",
										children: "banned"
									}) : null
								]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "text-xs text-muted",
								children: [
									f.email,
									" · ",
									f.reporters,
									" people · ",
									f.reasons.join(", "),
									f.blockedFrom.length ? ` · blocked from ${f.blockedFrom.length} users` : ""
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "mt-2 flex flex-wrap items-center gap-2",
								children: [
									f.banned ? /* @__PURE__ */ jsx("button", {
										type: "button",
										className: "rounded-full border border-border px-3 py-1 text-xs",
										onClick: () => ban.mutate({
											userId: f.peerId,
											banned: false
										}),
										children: "Unban"
									}) : /* @__PURE__ */ jsxs("button", {
										type: "button",
										"data-testid": "ban-button",
										className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
										onClick: () => confirmBan(f.peerId, f.name, f.badge, f.star),
										children: [
											"Ban (",
											badgeChip(f.badge, f.star),
											")"
										]
									}),
									/* @__PURE__ */ jsx("input", {
										className: "min-w-0 flex-1 rounded-xl border border-border bg-bg px-2 py-1 text-xs",
										placeholder: "Block only from: emails, comma separated",
										value: blockEmails[f.peerId] ?? "",
										onChange: (e) => setBlockEmails((m) => ({
											...m,
											[f.peerId]: e.target.value
										}))
									}),
									/* @__PURE__ */ jsx("button", {
										type: "button",
										className: "rounded-full border border-border px-3 py-1 text-xs",
										onClick: () => blockFrom.mutate({
											userId: f.peerId,
											emails: (blockEmails[f.peerId] ?? "").split(",")
										}),
										children: "Block from them"
									})
								]
							})
						]
					}, f.peerId))]
				})
			]
		}),
		/* @__PURE__ */ jsxs("section", {
			className: "mt-6 rounded-3xl border border-border bg-surface p-4",
			"data-testid": "admin-selfies",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Selfie review"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-xs text-muted",
					children: "Accounts are approved straight away. Look when you have time: OK, warn (banned automatically in 2 days unless they upload a correct selfie), or ban."
				}),
				/* @__PURE__ */ jsxs("ul", {
					className: "mt-3 space-y-2",
					children: [!selfies.length ? /* @__PURE__ */ jsx("li", {
						className: "text-sm text-muted",
						children: "Nothing to review"
					}) : null, selfies.map((r) => /* @__PURE__ */ jsxs("li", {
						className: "flex gap-3 rounded-2xl border border-border bg-surface p-3 text-sm",
						"data-testid": "selfie-row",
						children: [
							r.selfie ? /* @__PURE__ */ jsx("img", {
								src: r.selfie.data,
								alt: "Selfie",
								className: "h-24 w-18 rounded-lg object-cover"
							}) : null,
							r.photo ? /* @__PURE__ */ jsx("img", {
								src: r.photo,
								alt: "Profile",
								className: "h-24 w-18 rounded-lg object-cover"
							}) : null,
							/* @__PURE__ */ jsxs("div", {
								className: "min-w-0 flex-1",
								children: [
									/* @__PURE__ */ jsx("p", {
										className: "font-medium",
										children: r.name
									}),
									/* @__PURE__ */ jsx("p", {
										className: "text-xs text-muted",
										children: r.email
									}),
									/* @__PURE__ */ jsxs("p", {
										className: "text-xs text-muted",
										children: ["Pose: ", r.selfie?.pose ?? "none"]
									}),
									r.review === "warned" && r.warnAt ? /* @__PURE__ */ jsxs("p", {
										className: "text-xs text-gold",
										children: ["Warned ", new Date(r.warnAt).toLocaleString()]
									}) : null,
									r.banned ? /* @__PURE__ */ jsx("p", {
										className: "text-xs text-primary",
										children: "Banned"
									}) : null,
									/* @__PURE__ */ jsxs("div", {
										className: "mt-1 flex gap-2",
										children: [
											/* @__PURE__ */ jsx("button", {
												type: "button",
												className: "rounded-full border border-border px-3 py-1 text-xs",
												onClick: () => review.mutate({
													userId: r.userId,
													action: "ok"
												}),
												children: "OK"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												"data-testid": "selfie-warn",
												className: "rounded-full border border-gold px-3 py-1 text-xs text-gold",
												onClick: () => review.mutate({
													userId: r.userId,
													action: "warn"
												}),
												children: "Warn"
											}),
											/* @__PURE__ */ jsx("button", {
												type: "button",
												className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
												onClick: () => review.mutate({
													userId: r.userId,
													action: "ban"
												}),
												children: "Ban"
											})
										]
									})
								]
							})
						]
					}, r.userId))]
				})
			]
		}),
		/* @__PURE__ */ jsxs("section", {
			className: "mt-6 rounded-3xl border border-border bg-surface p-4",
			"data-testid": "admin-star",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Badges and Star"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "text-xs text-muted",
					children: "Spender badges come from the last 30 days. Only you can give ⭐ Star."
				}),
				/* @__PURE__ */ jsx("ul", {
					className: "mt-2 space-y-1 text-sm",
					children: users.map((u) => /* @__PURE__ */ jsxs("li", {
						className: "flex items-center justify-between gap-2 border-b border-border py-1",
						children: [/* @__PURE__ */ jsxs("span", {
							className: "min-w-0 truncate",
							children: [
								u.displayName,
								" ",
								/* @__PURE__ */ jsx("span", {
									className: "text-xs text-muted",
									children: badgeChip(u.badge, u.star)
								}),
								u.banned ? /* @__PURE__ */ jsx("span", {
									className: "ml-1 text-xs text-primary",
									children: "banned"
								}) : null
							]
						}), /* @__PURE__ */ jsxs("span", {
							className: "flex gap-1",
							children: [/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-2 py-0.5 text-xs",
								onClick: () => star.mutate({
									userId: u.userId,
									star: !u.star
								}),
								children: u.star ? "Remove Star" : "Give Star"
							}), u.banned ? /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-2 py-0.5 text-xs",
								onClick: () => ban.mutate({
									userId: u.userId,
									banned: false
								}),
								children: "Unban"
							}) : /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-2 py-0.5 text-xs",
								onClick: () => confirmBan(u.userId, u.displayName, u.badge, u.star),
								children: "Ban"
							})]
						})]
					}, u.userId))
				})
			]
		})
	] });
}
//#endregion
//#region src/components/admin-deletions.tsx
var DAY = 864e5;
/** Task 100: deleted accounts; the admin removes the leftover server data by hand within 30 days. */
function DeletionsAdmin() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["admin-deletions"],
		queryFn: () => listDeletionsForAdmin()
	});
	const mark = useMutation({
		mutationFn: (a) => markDeletionDone(a.row, a.done),
		onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-deletions"] })
	});
	const rows = q.data ?? [];
	return /* @__PURE__ */ jsxs("section", {
		className: "mt-6 rounded-3xl border border-border bg-surface p-4",
		"data-testid": "admin-deletions",
		children: [
			/* @__PURE__ */ jsxs("h2", {
				className: "text-lg font-medium text-gold",
				children: [
					"Deletions (",
					rows.filter((r) => !r.done).length,
					" to finish)"
				]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: "Accounts deleted in the app. Remove the listed leftovers by hand (Firebase console) before the due date: keep reports/bans 1 year and anonymised purchase/payout records."
			}),
			rows.length === 0 ? /* @__PURE__ */ jsx("p", {
				className: "mt-2 text-sm text-muted",
				children: "None."
			}) : /* @__PURE__ */ jsx("ul", {
				className: "mt-2 space-y-2",
				children: rows.map((r) => /* @__PURE__ */ jsxs("li", {
					"data-testid": "deletion-row",
					className: "rounded-2xl border border-border bg-bg p-3 text-xs",
					children: [
						/* @__PURE__ */ jsx("p", {
							className: "font-mono",
							children: r.userId
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-muted",
							children: [
								"Deleted ",
								new Date(r.at).toLocaleDateString(),
								" · due ",
								new Date(r.at + 30 * DAY).toLocaleDateString(),
								" · ",
								r.source
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-muted",
							children: ["Leftover: ", r.leftover.length ? r.leftover.join(", ") : "nothing (device only)"]
						}),
						/* @__PURE__ */ jsxs("label", {
							className: "mt-1 flex items-center gap-2",
							children: [/* @__PURE__ */ jsx("input", {
								type: "checkbox",
								checked: Boolean(r.done),
								onChange: (e) => mark.mutate({
									row: r,
									done: e.target.checked
								})
							}), "Done"]
						})
					]
				}, `${r.source}-${r.id}`))
			})
		]
	});
}
//#endregion
//#region src/routes/admin.tsx?tsr-split=component
function AdminPage() {
	const qc = useQueryClient();
	const me = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const dash = useQuery({
		queryKey: ["admin-dash"],
		queryFn: () => getAdminDashboard(),
		enabled: Boolean(me.data?.profile?.is_admin)
	});
	const [payoutEmail, setPayoutEmail] = useState("");
	const [grantEmail, setGrantEmail] = useState("");
	const [grantAmount, setGrantAmount] = useState(100);
	const [replyBody, setReplyBody] = useState("");
	const [activeThreadEmail, setActiveThreadEmail] = useState(null);
	const [ticketFilter, setTicketFilter] = useState("open");
	const [note, setNote] = useState(null);
	const savedPayout = dash.data && "payoutPaypal" in dash.data ? dash.data.payoutPaypal : "";
	const payoutDisplay = payoutEmail || savedPayout || PAYOUT_PAYPAL_EMAIL;
	useMutation({
		mutationFn: (p) => adminSetWithdraw({ data: p }),
		onSuccess: (res) => {
			if (res && "message" in res && res.message) setNote(String(res.message));
			else setNote("Request updated");
			qc.invalidateQueries({ queryKey: ["admin-dash"] });
		}
	});
	const savePayout = useMutation({
		mutationFn: () => adminSetPayoutPaypal({ data: { email: payoutDisplay } }),
		onSuccess: (res) => {
			setNote(res.message ?? "Saved");
			qc.invalidateQueries({ queryKey: ["admin-dash"] });
		}
	});
	const grant = useMutation({
		mutationFn: (amount) => adminGrantCredits({ data: {
			email: grantEmail.trim(),
			amount
		} }),
		onSuccess: (res) => {
			const msg = res.message ?? (res.ok ? "Done" : "Failed");
			setNote(msg);
			window.alert(msg);
			if (res.ok) {
				setGrantEmail("");
				setGrantAmount(100);
				qc.invalidateQueries({ queryKey: ["admin-dash"] });
				qc.invalidateQueries({ queryKey: ["me"] });
			}
		}
	});
	const threads = dash.data && dash.data.ok && "supportThreads" in dash.data ? dash.data.supportThreads : [];
	const activeThread = threads.find((th) => th.email.toLowerCase() === (activeThreadEmail || "").toLowerCase()) ?? null;
	const filteredThreads = threads.filter((th) => ticketFilter === "all" ? true : th.status === ticketFilter);
	const reply = useMutation({
		mutationFn: () => {
			if (!activeThread) return Promise.resolve({
				ok: false,
				message: "No thread"
			});
			return adminReplySupport({ data: {
				body: replyBody,
				toUserId: activeThread.userId,
				toEmail: activeThread.email,
				toName: activeThread.displayName,
				toPhone: activeThread.phone
			} });
		},
		onSuccess: (res) => {
			setNote(res.message ?? (res.ok ? "Reply sent" : "Failed"));
			if (res.ok) {
				setReplyBody("");
				qc.invalidateQueries({ queryKey: ["admin-dash"] });
			}
		}
	});
	const closeTicket = useMutation({
		mutationFn: (email) => adminCloseSupportTicket({ data: { email } }),
		onSuccess: (res) => {
			setNote(res.message ?? "Closed");
			setActiveThreadEmail(null);
			qc.invalidateQueries({ queryKey: ["admin-dash"] });
		}
	});
	const reopenTicket = useMutation({
		mutationFn: (email) => adminReopenSupportTicket({ data: { email } }),
		onSuccess: (res) => {
			setNote(res.message ?? "Reopened");
			qc.invalidateQueries({ queryKey: ["admin-dash"] });
		}
	});
	if (me.isPending) return /* @__PURE__ */ jsx("p", {
		className: "px-5 text-muted",
		children: "Loading…"
	});
	if (!me.data?.profile && me.data?.wallet) return /* @__PURE__ */ jsx(Navigate, { to: "/setup" });
	if (!me.data?.profile) return /* @__PURE__ */ jsx(Navigate, { to: "/login" });
	if (!me.data.profile.is_admin) return /* @__PURE__ */ jsxs("div", {
		className: "px-5 py-10",
		children: [
			/* @__PURE__ */ jsx("h1", {
				className: "font-display text-2xl",
				children: "Admin only"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-2 text-sm text-muted",
				children: ["Signed in as: ", me.data.profile.email]
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/chats",
				className: "mt-4 inline-block text-gold underline",
				children: "Back to Home"
			})
		]
	});
	const d = dash.data?.ok ? dash.data : null;
	const reports = d?.reports ?? [];
	const lowRatings = d?.lowRatings ?? [];
	d?.supportMessages;
	const reviewPays = d?.paymentsNeedingReview ?? [];
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5 pb-10",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ jsx("h1", {
					className: "font-display text-3xl",
					children: "Admin"
				}), /* @__PURE__ */ jsx(Link, {
					to: "/me",
					className: "rounded-full border border-border px-3 py-1.5 text-xs text-fg",
					children: "← You"
				})]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-sm text-muted",
				children: "Support replies, manual tokens, payouts, and user stats on this device."
			}),
			note ? /* @__PURE__ */ jsx("p", {
				className: "mt-2 text-sm text-gold",
				children: note
			}) : null,
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "text-lg font-medium text-gold",
						children: "Your payout tools (admin only)"
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "text-xs text-muted",
						children: [
							"Buyer payments: ",
							/* @__PURE__ */ jsx("strong", { children: "Google Play → your bank" }),
							". Women only earn points; when they request a reward, you send cash via PayPal/UPI/bank or grant tokens — never automatic to their wallet as cash."
						]
					}),
					/* @__PURE__ */ jsx("input", {
						type: "email",
						className: "mt-2 w-full rounded-2xl border border-border bg-bg px-4 py-2 text-sm",
						placeholder: "your-paypal@email.com",
						value: payoutEmail || savedPayout || PAYOUT_PAYPAL_EMAIL,
						onChange: (e) => setPayoutEmail(e.target.value)
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "mt-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						disabled: savePayout.isPending,
						onClick: () => savePayout.mutate(),
						children: "Save payout email"
					})
				]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "text-lg font-medium text-gold",
						children: "Add or remove tokens"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-xs text-muted",
						children: "Offline payments or fixes. User must already exist on this phone (same browser). After success, a popup confirms the new balance and the form clears."
					}),
					/* @__PURE__ */ jsx("label", {
						className: "mt-2 block text-sm text-muted",
						children: "User email"
					}),
					/* @__PURE__ */ jsx("input", {
						type: "email",
						className: "w-full rounded-2xl border border-border bg-bg px-4 py-2 text-sm",
						placeholder: "user@email.com",
						value: grantEmail,
						onChange: (e) => setGrantEmail(e.target.value)
					}),
					/* @__PURE__ */ jsx("label", {
						className: "mt-2 block text-sm text-muted",
						children: "Amount"
					}),
					/* @__PURE__ */ jsx("input", {
						type: "number",
						min: 1,
						className: "w-full rounded-2xl border border-border bg-bg px-4 py-2 text-sm",
						value: grantAmount,
						onChange: (e) => setGrantAmount(Number(e.target.value))
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "mt-2 grid grid-cols-3 gap-2",
						children: [
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full bg-primary px-2 py-2 text-xs whitespace-nowrap text-primary-fg",
								disabled: grant.isPending || !grantEmail.trim() || grantAmount <= 0,
								onClick: () => grant.mutate(Math.abs(Number(grantAmount))),
								children: "Grant tokens"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-2 py-2 text-xs whitespace-nowrap",
								disabled: grant.isPending || !grantEmail.trim() || grantAmount <= 0,
								onClick: () => grant.mutate(-Math.abs(Number(grantAmount))),
								children: "Remove tokens"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-2 py-2 text-xs whitespace-nowrap",
								onClick: () => setGrantEmail(me.data?.profile?.email ?? ""),
								title: "Fill the form with your admin email so you can top up your own account",
								children: "Use my email"
							})
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-2 text-[11px] text-muted",
						children: [/* @__PURE__ */ jsx("strong", { children: "Use my email" }), " only fills the email box with your admin address (for crediting yourself)."]
					})
				]
			}),
			/* @__PURE__ */ jsx(WithdrawAdmin, {
				requests: d?.withdrawRequests ?? [],
				onNote: setNote
			}),
			d && "flagged" in d ? /* @__PURE__ */ jsx(SafetyAdmin, {
				flagged: d.flagged,
				selfies: d.selfieReviews,
				users: d.users,
				onNote: setNote
			}) : null,
			/* @__PURE__ */ jsx(PhotoReviewAdmin, {}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "text-lg font-medium text-gold",
						children: "Support inbox"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-xs text-muted",
						children: "Each user is a separate ticket. Open to chat, close when resolved."
					}),
					/* @__PURE__ */ jsx("div", {
						className: "mt-2 flex gap-2",
						children: [
							"open",
							"closed",
							"all"
						].map((f) => /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setTicketFilter(f),
							className: `rounded-full px-3 py-1 text-xs ${ticketFilter === f ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: f
						}, f))
					}),
					/* @__PURE__ */ jsxs("ul", {
						className: "mt-3 max-h-72 space-y-2 overflow-y-auto",
						children: [!filteredThreads.length ? /* @__PURE__ */ jsxs("li", {
							className: "text-sm text-muted",
							children: [
								"No ",
								ticketFilter === "all" ? "" : ticketFilter + " ",
								"tickets"
							]
						}) : null, filteredThreads.map((th) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs("button", {
							type: "button",
							className: "w-full rounded-2xl border border-border bg-surface px-3 py-3 text-left text-sm",
							onClick: () => setActiveThreadEmail(th.email),
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ jsxs("p", {
										className: "font-medium",
										children: [
											th.displayName,
											" · ",
											th.email
										]
									}), /* @__PURE__ */ jsx("span", {
										className: `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${th.status === "open" ? "bg-emerald-500/20 text-emerald-400" : "bg-muted/30 text-muted"}`,
										children: th.status
									})]
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-xs text-muted",
									children: th.phone
								}),
								/* @__PURE__ */ jsx("p", {
									className: "mt-1 truncate text-muted",
									children: th.preview
								}),
								/* @__PURE__ */ jsx("p", {
									className: "text-[10px] text-muted",
									children: new Date(th.lastAt).toLocaleString()
								})
							]
						}) }, th.email))]
					})
				]
			}),
			activeThread ? /* @__PURE__ */ jsx("div", {
				className: "fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center",
				children: /* @__PURE__ */ jsxs("div", {
					className: "flex max-h-[85dvh] w-full max-w-lg flex-col rounded-3xl border border-border bg-bg shadow-xl",
					children: [
						/* @__PURE__ */ jsxs("div", {
							className: "flex items-start justify-between gap-2 border-b border-border px-4 py-3",
							children: [/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("p", {
								className: "font-medium",
								children: [activeThread.displayName, /* @__PURE__ */ jsx("span", {
									className: "ml-2 text-xs text-muted",
									children: activeThread.status
								})]
							}), /* @__PURE__ */ jsxs("p", {
								className: "text-xs text-muted",
								children: [
									activeThread.email,
									" · ",
									activeThread.phone
								]
							})] }), /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-3 py-1 text-xs",
								onClick: () => setActiveThreadEmail(null),
								children: "Close window"
							})]
						}),
						/* @__PURE__ */ jsx("div", {
							className: "min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3",
							children: activeThread.messages.map((m) => /* @__PURE__ */ jsxs("div", {
								className: `max-w-[90%] rounded-2xl px-3 py-2 text-sm ${m.fromAdmin ? "ml-auto bg-primary text-primary-fg" : "bg-surface text-fg"}`,
								children: [
									/* @__PURE__ */ jsx("p", {
										className: "text-[10px] opacity-70",
										children: m.fromAdmin ? "Admin" : m.displayName
									}),
									/* @__PURE__ */ jsx("p", { children: m.body }),
									/* @__PURE__ */ jsx("p", {
										className: "text-[10px] opacity-60",
										children: new Date(m.createdAt).toLocaleString()
									})
								]
							}, m.id))
						}),
						activeThread.status === "open" ? /* @__PURE__ */ jsxs("div", {
							className: "border-t border-border px-4 py-3",
							children: [/* @__PURE__ */ jsx("textarea", {
								rows: 2,
								className: "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm",
								placeholder: "Type a reply…",
								value: replyBody,
								onChange: (e) => setReplyBody(e.target.value)
							}), /* @__PURE__ */ jsxs("div", {
								className: "mt-2 flex flex-wrap gap-2",
								children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
									disabled: !replyBody.trim() || reply.isPending,
									onClick: () => reply.mutate(),
									children: "Send reply"
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									className: "rounded-full border border-border px-4 py-2 text-sm",
									disabled: closeTicket.isPending,
									onClick: () => closeTicket.mutate(activeThread.email),
									children: "Close ticket"
								})]
							})]
						}) : /* @__PURE__ */ jsxs("div", {
							className: "border-t border-border px-4 py-3",
							children: [/* @__PURE__ */ jsx("p", {
								className: "text-xs text-muted",
								children: "This ticket is closed."
							}), /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "mt-2 rounded-full border border-border px-4 py-2 text-sm",
								disabled: reopenTicket.isPending,
								onClick: () => reopenTicket.mutate(activeThread.email),
								children: "Reopen ticket"
							})]
						})
					]
				})
			}) : null,
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				"data-testid": "admin-payments-review",
				children: [/* @__PURE__ */ jsxs("h2", {
					className: "text-lg font-medium text-gold",
					children: [
						"Payments needing review (",
						reviewPays.length,
						")"
					]
				}), reviewPays.length === 0 ? /* @__PURE__ */ jsx("p", {
					className: "mt-2 text-sm text-muted",
					children: "No payments need review."
				}) : /* @__PURE__ */ jsx("ul", {
					className: "mt-2 space-y-2",
					children: reviewPays.map((p) => /* @__PURE__ */ jsxs("li", {
						className: "rounded-xl border border-white/10 p-3 text-sm",
						children: [
							/* @__PURE__ */ jsx("div", {
								className: "font-medium",
								children: p.productId
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "text-muted break-all",
								children: [
									p.source === "device" ? "This device" : "Server",
									" · ",
									p.error || "unknown",
									" ·",
									" ",
									p.at ? new Date(p.at).toLocaleString() : ""
								]
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "text-xs text-muted break-all",
								children: [p.id.slice(0, 24), "…"]
							})
						]
					}, p.source + p.id))
				})]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				"data-testid": "admin-reports",
				children: [/* @__PURE__ */ jsxs("h2", {
					className: "text-lg font-medium text-gold",
					children: [
						"Reports (",
						reports.filter((r) => r.status === "open").length,
						" open)"
					]
				}), reports.length === 0 ? /* @__PURE__ */ jsx("p", {
					className: "mt-2 text-sm text-muted",
					children: "No reports."
				}) : /* @__PURE__ */ jsx("ul", {
					className: "mt-2 space-y-2",
					children: reports.map((r) => /* @__PURE__ */ jsxs("li", {
						className: "rounded-2xl border border-border bg-surface p-3 text-sm",
						children: [
							/* @__PURE__ */ jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ jsxs("p", {
									className: "font-medium",
									children: [
										r.peerName,
										" ",
										/* @__PURE__ */ jsxs("span", {
											className: "text-xs text-muted",
											children: [
												"(",
												r.peerKind,
												" · ",
												r.peerId.slice(0, 10),
												")"
											]
										})
									]
								}), /* @__PURE__ */ jsx("span", {
									className: `text-xs ${r.status === "open" ? "text-primary" : "text-muted"}`,
									children: r.status
								})]
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "mt-1 text-xs text-muted",
								children: [
									r.reason,
									" · from ",
									r.context,
									" · by ",
									r.reporterName,
									" ",
									r.reporterEmail ? `<${r.reporterEmail}>` : "",
									" ·",
									" ",
									new Date(r.createdAt).toLocaleString()
								]
							}),
							r.details ? /* @__PURE__ */ jsx("p", {
								className: "mt-1 whitespace-pre-wrap",
								children: r.details
							}) : null,
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "mt-2 rounded-full border border-border px-3 py-1 text-xs",
								onClick: () => void adminSetReportStatus({ data: {
									reportId: r.id,
									status: r.status === "open" ? "resolved" : "open"
								} }).then(() => qc.invalidateQueries({ queryKey: ["admin-dash"] })),
								children: r.status === "open" ? "Mark resolved" : "Reopen"
							})
						]
					}, r.id))
				})]
			}),
			/* @__PURE__ */ jsx(WordListAdmin, {}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				"data-testid": "admin-low-ratings",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "text-lg font-medium text-gold",
						children: "Low call ratings"
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-1 text-xs text-muted",
						children: [
							d?.ratingSummary.count ? `${d.ratingSummary.count} ratings · average ${d.ratingSummary.average?.toFixed(1)} ★` : "No call ratings yet.",
							" ",
							"Showing 1–2 stars."
						]
					}),
					lowRatings.length === 0 ? null : /* @__PURE__ */ jsx("ul", {
						className: "mt-2 space-y-2",
						children: lowRatings.map((r) => /* @__PURE__ */ jsxs("li", {
							className: "rounded-2xl border border-border bg-surface p-3 text-sm",
							children: [
								/* @__PURE__ */ jsxs("p", { children: [
									/* @__PURE__ */ jsx("span", {
										className: "text-gold",
										children: "★".repeat(r.stars)
									}),
									/* @__PURE__ */ jsx("span", {
										className: "text-muted",
										children: "★".repeat(5 - r.stars)
									}),
									" · ",
									r.peerName,
									" ·",
									" ",
									r.kind === "audio" ? "voice" : "video",
									" · ",
									Math.round(r.durationSeconds / 60),
									" min"
								] }),
								/* @__PURE__ */ jsxs("p", {
									className: "mt-1 text-xs text-muted",
									children: [
										"by ",
										r.raterName,
										" · ",
										new Date(r.createdAt).toLocaleString()
									]
								}),
								r.comment ? /* @__PURE__ */ jsx("p", {
									className: "mt-1 whitespace-pre-wrap",
									children: r.comment
								}) : null
							]
						}, r.id))
					})
				]
			}),
			/* @__PURE__ */ jsx(DeletionsAdmin, {}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Top spenders"
				}), /* @__PURE__ */ jsx(StatsTable, { rows: d?.topSpenders ?? [] })]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Top earners"
				}), /* @__PURE__ */ jsx(StatsTable, { rows: d?.topEarners ?? [] })]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6 rounded-3xl border border-border bg-surface p-4",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "All users"
				}), /* @__PURE__ */ jsx(StatsTable, { rows: d?.users ?? [] })]
			})
		]
	});
}
function StatsTable({ rows, pageSize = 10 }) {
	const [page, setPage] = useState(0);
	const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
	const safePage = Math.min(page, totalPages - 1);
	const slice = rows.slice(safePage * pageSize, safePage * pageSize + pageSize);
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-3",
		children: [/* @__PURE__ */ jsx("div", {
			className: "overflow-x-auto rounded-2xl border border-border",
			children: /* @__PURE__ */ jsxs("table", {
				className: "w-full min-w-[32rem] text-left text-xs",
				children: [/* @__PURE__ */ jsx("thead", {
					className: "bg-surface text-muted",
					children: /* @__PURE__ */ jsxs("tr", { children: [
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Name"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Gender"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Spent"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Bought"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Earned"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "6mo"
						}),
						/* @__PURE__ */ jsx("th", {
							className: "px-3 py-2",
							children: "Bal"
						})
					] })
				}), /* @__PURE__ */ jsxs("tbody", { children: [slice.map((r, i) => /* @__PURE__ */ jsxs("tr", {
					className: "border-t border-border",
					children: [
						/* @__PURE__ */ jsxs("td", {
							className: "px-3 py-2",
							children: [/* @__PURE__ */ jsx("p", {
								className: "font-medium text-fg",
								children: r.displayName
							}), /* @__PURE__ */ jsx("p", {
								className: "text-muted",
								children: r.email
							})]
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: sentence(r.gender)
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: r.creditsSpent
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: r.creditsPurchased
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: r.earnings
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: r.eligibleEarnings
						}),
						/* @__PURE__ */ jsx("td", {
							className: "px-3 py-2",
							children: r.credits
						})
					]
				}, i)), !rows.length ? /* @__PURE__ */ jsx("tr", { children: /* @__PURE__ */ jsx("td", {
					colSpan: 7,
					className: "px-3 py-4 text-muted",
					children: "No other users on this device yet."
				}) }) : null] })]
			})
		}), rows.length > pageSize ? /* @__PURE__ */ jsxs("div", {
			className: "mt-2 flex items-center justify-between text-xs text-muted",
			children: [/* @__PURE__ */ jsxs("span", { children: [
				safePage * pageSize + 1,
				"–",
				Math.min((safePage + 1) * pageSize, rows.length),
				" of ",
				rows.length
			] }), /* @__PURE__ */ jsxs("div", {
				className: "flex gap-2",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1 disabled:opacity-40",
					disabled: safePage <= 0,
					onClick: () => setPage((p) => Math.max(0, p - 1)),
					children: "Prev"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1 disabled:opacity-40",
					disabled: safePage >= totalPages - 1,
					onClick: () => setPage((p) => Math.min(totalPages - 1, p + 1)),
					children: "Next"
				})]
			})]
		}) : null]
	});
}
/** Task 44: admin edits the bad-word list (extra words to hide, and words to allow). */
var NL = "\n";
function WordListAdmin() {
	const [add, setAdd] = useState(() => readOverrides().add.join(NL));
	const [allow, setAllow] = useState(() => readOverrides().allow.join(NL));
	const [msg, setMsg] = useState(null);
	const split = (t) => t.split(/[\n,]+/);
	return /* @__PURE__ */ jsxs("section", {
		className: "mt-6 rounded-3xl border border-border bg-surface p-4",
		"data-testid": "admin-word-list",
		children: [
			/* @__PURE__ */ jsx("h2", {
				className: "text-lg font-medium text-gold",
				children: "Bad-word filter"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: [defaultWordCount(), " built-in words (English + Hindi/Hinglish) are hidden as #### on screen. Stored messages are never changed. One word per line."]
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "mt-3 block text-xs text-muted",
				children: ["Extra words to hide", /* @__PURE__ */ jsx("textarea", {
					"data-testid": "word-add",
					value: add,
					onChange: (e) => setAdd(e.target.value),
					rows: 4,
					className: "mt-1 w-full rounded-2xl border border-border bg-bg p-2 text-sm"
				})]
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "mt-2 block text-xs text-muted",
				children: ["Words to allow (never hide)", /* @__PURE__ */ jsx("textarea", {
					"data-testid": "word-allow",
					value: allow,
					onChange: (e) => setAllow(e.target.value),
					rows: 3,
					className: "mt-1 w-full rounded-2xl border border-border bg-bg p-2 text-sm"
				})]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-2 flex gap-2",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
					onClick: async () => setMsg((await saveWordOverrides(split(add), split(allow))).message),
					children: "Save word list"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-4 py-2 text-sm",
					onClick: async () => {
						await loadRemoteWords(true);
						const o = readOverrides();
						setAdd(o.add.join(NL));
						setAllow(o.allow.join(NL));
						setMsg("Reloaded");
					},
					children: "Reload"
				})]
			}),
			msg ? /* @__PURE__ */ jsx("p", {
				"data-testid": "word-list-note",
				className: "mt-2 text-xs text-muted",
				children: msg
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(AdminPage, {}) });
//#endregion
export { SplitComponent as component };
