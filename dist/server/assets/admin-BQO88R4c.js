import { H as PAYOUT_PAYPAL_EMAIL, a as adminReopenSupportTicket, c as adminSetReportStatus, g as getMe, i as adminGrantCredits, l as adminSetWithdraw, m as getAdminDashboard, o as adminReplySupport, r as adminCloseSupportTicket, s as adminSetPayoutPaypal } from "./local-api-QvReXL2Q.js";
import { t as AppGate } from "./app-gate-pxJm-_C-.js";
import { useState } from "react";
import { Link, Navigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
	const setStatus = useMutation({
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
				to: "/discover",
				className: "mt-4 inline-block text-gold underline",
				children: "Back to Discover"
			})
		]
	});
	const d = dash.data?.ok ? dash.data : null;
	const reports = d?.reports ?? [];
	const lowRatings = d?.lowRatings ?? [];
	d?.supportMessages;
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
					className: "text-sm text-gold",
					children: "You"
				})]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-1 text-sm text-muted",
				children: "Support replies, manual credits, payouts, and user stats on this device."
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
							". Women only earn points; when they request a reward, you send cash via PayPal/UPI/bank or grant credits — never automatic to their wallet as cash."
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
						children: "Add or remove credits"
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
						className: "mt-2 flex flex-wrap gap-2",
						children: [
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
								disabled: grant.isPending || !grantEmail.trim() || grantAmount <= 0,
								onClick: () => grant.mutate(Math.abs(Number(grantAmount))),
								children: "Grant credits"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-4 py-2 text-sm",
								disabled: grant.isPending || !grantEmail.trim() || grantAmount <= 0,
								onClick: () => grant.mutate(-Math.abs(Number(grantAmount))),
								children: "Remove credits"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								className: "rounded-full border border-border px-4 py-2 text-sm",
								onClick: () => setGrantEmail(me.data?.profile?.email ?? ""),
								title: "Fill the form with your admin email so you can credit your own account",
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
			/* @__PURE__ */ jsxs("section", {
				className: "mt-6",
				children: [
					/* @__PURE__ */ jsx("h2", {
						className: "text-lg font-medium text-gold",
						children: "Pending reward requests"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-xs text-muted",
						children: "Women collect points only. You release cash outside the app or grant in-app credits. User purchases stay with the platform (Play → your bank)."
					}),
					/* @__PURE__ */ jsxs("ul", {
						className: "mt-3 space-y-2",
						children: [!d?.withdrawRequests?.filter((r) => r.status === "pending").length ? /* @__PURE__ */ jsx("li", {
							className: "text-sm text-muted",
							children: "No pending requests"
						}) : null, d?.withdrawRequests?.filter((r) => r.status === "pending").map((r) => /* @__PURE__ */ jsxs("li", {
							className: "rounded-2xl border border-border bg-surface p-4 text-sm",
							children: [
								/* @__PURE__ */ jsxs("p", {
									className: "font-medium",
									children: [
										r.displayName,
										" · $",
										r.amountUsd
									]
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "text-muted",
									children: [
										r.email,
										" · ",
										r.phone
									]
								}),
								/* @__PURE__ */ jsxs("div", {
									className: "mt-2 flex flex-wrap gap-2",
									children: [
										/* @__PURE__ */ jsx("button", {
											type: "button",
											className: "rounded-full bg-primary px-3 py-1 text-xs text-primary-fg",
											onClick: () => setStatus.mutate({
												requestId: r.id,
												status: "paid"
											}),
											children: "Mark cash paid"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											className: "rounded-full border border-gold px-3 py-1 text-xs text-gold",
											onClick: () => setStatus.mutate({
												requestId: r.id,
												status: "credits_rewarded"
											}),
											children: "Grant credit reward"
										}),
										/* @__PURE__ */ jsx("button", {
											type: "button",
											className: "rounded-full border border-border px-3 py-1 text-xs",
											onClick: () => setStatus.mutate({
												requestId: r.id,
												status: "rejected"
											}),
											children: "Reject"
										})
									]
								})
							]
						}, r.id))]
					})
				]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-8",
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
										className: `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${th.status === "open" ? "bg-emerald-500/20 text-emerald-400" : "bg-muted/30 text-muted"}`,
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
				className: "mt-8",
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
			/* @__PURE__ */ jsxs("section", {
				className: "mt-8",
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
			/* @__PURE__ */ jsxs("section", {
				className: "mt-8",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Top spenders"
				}), /* @__PURE__ */ jsx(StatsTable, { rows: d?.topSpenders ?? [] })]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-8",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "text-lg font-medium text-gold",
					children: "Top earners"
				}), /* @__PURE__ */ jsx(StatsTable, { rows: d?.topEarners ?? [] })]
			}),
			/* @__PURE__ */ jsxs("section", {
				className: "mt-8",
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
							children: r.gender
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
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(AdminPage, {}) });
//#endregion
export { SplitComponent as component };
