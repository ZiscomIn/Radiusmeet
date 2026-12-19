import { An as isChatPaywallEnabled, Mn as isTokenPacksEnabled } from "./local-store-BzWQ087i.js";
import { f as comeBackLine, g as setHomeTab, m as getSilencedStrangerCalls, p as getHomeTab, t as AppGate } from "./app-gate-tzkr4QkR.js";
import { A as getContacts, Bt as maskName, K as removeContact, M as getMe, R as listInbox, V as openContactChat, Vt as maskText, Z as respondContact, a as addContact, ct as setFindable, gt as signOutAll } from "./local-api-DyOqF7My.js";
import { t as Portrait } from "./portrait-LKJlIndd.js";
import { t as WelcomeCard } from "./welcome-CplGT9WB.js";
import { n as MeetNewPeopleFlow, t as LeaveMeetConfirm } from "./meet-new-people-rtqx9ocQ.js";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { MessageCircle, MoreVertical, Plus, Search, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
var MEET_INVITE_AFTER_MS = 2592e5;
var firstKey = (uid) => `rm.firstUse.${uid}`;
var doneKey = (uid) => `rm.meetInviteDone.${uid}`;
function ls() {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
}
/** Remember the first day this account used the app on this device (call on every open). */
function noteFirstUse(uid, now = Date.now()) {
	const s = ls();
	if (!s || !uid) return now;
	const v = Number(s.getItem(firstKey(uid)));
	if (v > 0) return v;
	s.setItem(firstKey(uid), String(now));
	return now;
}
function shouldShowMeetInvite(uid, discoverable, now = Date.now()) {
	const s = ls();
	if (!s || !uid || discoverable) return false;
	if (s.getItem(doneKey(uid))) return false;
	return now - noteFirstUse(uid, now) >= MEET_INVITE_AFTER_MS;
}
/** Dismissed (or opened): never shown again for this account. */
function finishMeetInvite(uid) {
	ls()?.setItem(doneKey(uid), String(Date.now()));
}
//#endregion
//#region src/routes/chats.index.tsx?tsr-split=component
var INVITE_TEXT = `Chat with me for free on RadiusMeet. Get the app: https://play.google.com/store/apps/details?id=app.radiusmeet.android`;
/**
* Tasks 108 / 111: invite someone. Native share sheet (Capacitor Share) if the plugin is there,
* else the browser share sheet, else copy the text.
*/
async function invitePeople() {
	try {
		if (typeof window !== "undefined" && Boolean(window.Capacitor?.isNativePlatform?.())) {
			const { Share } = await import("@capacitor/share");
			await Share.share({
				title: "RadiusMeet",
				text: INVITE_TEXT,
				dialogTitle: "Invite to RadiusMeet"
			});
			return "Invite ready: pick an app to send it.";
		}
	} catch {}
	try {
		if (typeof navigator !== "undefined" && navigator.share) {
			await navigator.share({
				title: "RadiusMeet",
				text: INVITE_TEXT
			});
			return "Invite sent.";
		}
	} catch {}
	try {
		await navigator.clipboard.writeText(INVITE_TEXT);
		return "Invite text with the RadiusMeet link copied. Paste it in WhatsApp, SMS or email.";
	} catch {
		return INVITE_TEXT;
	}
}
/** WhatsApp-style time: 9:28 AM today, Yesterday, else a short date. */
function rowTime(at) {
	if (!at) return "";
	const d = new Date(at);
	const now = /* @__PURE__ */ new Date();
	const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
	const diff = Math.round((day(now) - day(d)) / 864e5);
	if (diff === 0) return d.toLocaleTimeString([], {
		hour: "numeric",
		minute: "2-digit"
	});
	if (diff === 1) return "Yesterday";
	return d.toLocaleDateString([], {
		day: "numeric",
		month: "short"
	});
}
function useSilencedCalls() {
	const [n, setN] = useState(() => getSilencedStrangerCalls());
	useEffect(() => {
		const f = () => setN(getSilencedStrangerCalls());
		window.addEventListener("rm-stranger-world", f);
		return () => window.removeEventListener("rm-stranger-world", f);
	}, []);
	return n;
}
/**
* Task 110: WhatsApp-style home. Title bar (RadiusMeet, Find friends switch, ⋮ menu with Admin /
* Sign out), Search, chips, one chat list newest first, round "+" = Add a contact sheet.
* The Contacts | Find new people tabs only exist while Find friends is ON.
*/
function Inbox() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["inbox"],
		queryFn: () => listInbox()
	});
	const discoverable = q.data?.discoverable ?? false;
	const [active, setActiveState] = useState(() => getHomeTab());
	const setActive = (t) => {
		setHomeTab(t);
		setActiveState(t);
	};
	const [menu, setMenu] = useState(false);
	const [flow, setFlow] = useState(false);
	const [leave, setLeave] = useState(false);
	const [sheet, setSheet] = useState(false);
	const [note, setNote] = useState(null);
	const [backLine, setBackLine] = useState(null);
	const silencedCalls = useSilencedCalls();
	const navigate = useNavigate();
	const meQ = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const uid = meQ.data?.profile?.user_id ?? "";
	const isAdmin = Boolean(meQ.data?.profile?.is_admin);
	const [invite, setInvite] = useState(false);
	useEffect(() => {
		if (!uid || !q.data) return;
		noteFirstUse(uid);
		setInvite(shouldShowMeetInvite(uid, discoverable));
	}, [
		uid,
		q.data,
		discoverable
	]);
	const closeInvite = () => {
		finishMeetInvite(uid);
		setInvite(false);
	};
	const refreshAll = async () => {
		await Promise.all([
			"inbox",
			"me",
			"discover",
			"contacts"
		].map((k) => qc.invalidateQueries({ queryKey: [k] })));
	};
	const strangerRows = (q.data?.conversations ?? []).filter((c) => !c.contact);
	const badges = {
		contacts: q.data?.contact_unread ?? 0,
		find: discoverable ? (q.data?.stranger_unread ?? 0) + silencedCalls : 0
	};
	const onList = active === "contacts" || !discoverable;
	const tabBtn = (id, label) => /* @__PURE__ */ jsx("button", {
		type: "button",
		role: "tab",
		"aria-selected": active === id,
		"data-testid": `chats-tab-${id}`,
		onClick: () => setActive(id),
		className: `flex-1 rounded-full px-3 py-1.5 text-sm ${active === id ? "bg-primary text-primary-fg font-semibold" : "text-muted"}`,
		children: /* @__PURE__ */ jsxs("span", {
			className: "relative inline-block",
			children: [label, active !== id && badges[id] > 0 ? /* @__PURE__ */ jsx("span", {
				"data-testid": `tab-badge-${id}`,
				"aria-label": `${badges[id]} new`,
				className: "absolute -top-2.5 -right-4 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-primary-fg",
				children: badges[id] > 99 ? "99+" : badges[id]
			}) : null]
		})
	});
	const item = "block w-full rounded-xl px-3 py-2 text-left text-sm";
	return /* @__PURE__ */ jsxs("div", {
		className: "px-4",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between gap-2",
				children: [/* @__PURE__ */ jsx("h1", {
					"data-testid": "home-title",
					className: "font-display text-2xl tracking-tight text-primary",
					children: "RadiusMeet"
				}), /* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-1",
					children: [/* @__PURE__ */ jsxs("button", {
						type: "button",
						role: "switch",
						"aria-checked": discoverable,
						"aria-label": "Find friends",
						title: "New people nearby",
						"data-testid": "discoverable-button",
						onClick: () => discoverable ? setLeave(true) : setFlow(true),
						className: `flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${discoverable ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface text-muted"}`,
						children: [
							/* @__PURE__ */ jsx("span", {
								className: `size-2 rounded-full ${discoverable ? "bg-primary" : "bg-muted"}`,
								"aria-hidden": true
							}),
							"Find friends ",
							discoverable ? "ON" : "OFF"
						]
					}), /* @__PURE__ */ jsxs("div", {
						className: "relative",
						children: [/* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-label": "Chats menu",
							"data-testid": "chats-menu",
							className: "grid size-9 place-items-center rounded-full text-fg",
							onClick: () => setMenu((v) => !v),
							children: /* @__PURE__ */ jsx(MoreVertical, { className: "size-5" })
						}), menu ? /* @__PURE__ */ jsxs("div", {
							className: "absolute right-0 z-30 mt-1 w-60 rounded-2xl border border-border bg-surface p-1 shadow-lg",
							role: "menu",
							children: [
								/* @__PURE__ */ jsx("button", {
									type: "button",
									role: "menuitem",
									"data-testid": "menu-add-contact",
									className: item,
									onClick: () => {
										setMenu(false);
										setSheet(true);
									},
									children: "Add a contact"
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									role: "menuitem",
									"data-testid": "menu-invite",
									className: item,
									onClick: () => {
										setMenu(false);
										invitePeople().then(setNote);
									},
									children: "Invite people"
								}),
								discoverable ? /* @__PURE__ */ jsx("button", {
									type: "button",
									role: "menuitem",
									"data-testid": "menu-leave-meet",
									className: item,
									onClick: () => {
										setMenu(false);
										setLeave(true);
									},
									children: "Turn off Find friends"
								}) : /* @__PURE__ */ jsx("button", {
									type: "button",
									role: "menuitem",
									"data-testid": "menu-enter-meet",
									className: item,
									onClick: () => {
										setMenu(false);
										setFlow(true);
									},
									children: "Turn on Find friends"
								}),
								isAdmin ? /* @__PURE__ */ jsx(Link, {
									to: "/admin",
									role: "menuitem",
									"data-testid": "menu-admin",
									className: `${item} text-gold`,
									onClick: () => setMenu(false),
									children: "Admin"
								}) : null,
								/* @__PURE__ */ jsx("button", {
									type: "button",
									role: "menuitem",
									"data-testid": "menu-sign-out",
									className: `${item} text-muted`,
									onClick: () => {
										setMenu(false);
										signOutAll();
										navigate({ to: "/login" });
									},
									children: "Sign out"
								})
							]
						}) : null]
					})]
				})]
			}),
			note ? /* @__PURE__ */ jsx("p", {
				"data-testid": "invite-note",
				className: "mt-2 text-xs text-gold",
				children: note
			}) : null,
			backLine && discoverable ? /* @__PURE__ */ jsx("p", {
				"data-testid": "come-back-line",
				className: "mt-2 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm",
				children: backLine
			}) : null,
			discoverable ? /* @__PURE__ */ jsxs("div", {
				className: "mt-3 flex gap-1 rounded-full border border-border p-1",
				role: "tablist",
				children: [tabBtn("contacts", "Chats"), tabBtn("find", "Find new people")]
			}) : null,
			invite && onList ? /* @__PURE__ */ jsx("div", {
				"data-testid": "meet-invite",
				className: "mt-4 rounded-2xl border border-border bg-surface px-4 py-3 text-sm",
				children: /* @__PURE__ */ jsxs("div", {
					className: "flex items-start gap-3",
					children: [/* @__PURE__ */ jsx("span", {
						className: "text-2xl",
						"aria-hidden": true,
						children: "👋"
					}), /* @__PURE__ */ jsxs("div", {
						className: "flex-1",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "font-medium",
								children: "Want to find new friends nearby?"
							}),
							/* @__PURE__ */ jsx("p", {
								className: "mt-0.5 text-xs text-muted",
								children: "Optional. Your contacts don't change and you can turn it off any time."
							}),
							/* @__PURE__ */ jsxs("div", {
								className: "mt-2 flex gap-2",
								children: [/* @__PURE__ */ jsx("button", {
									type: "button",
									"data-testid": "meet-invite-open",
									className: "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-fg",
									onClick: () => {
										closeInvite();
										setFlow(true);
									},
									children: "Have a look"
								}), /* @__PURE__ */ jsx("button", {
									type: "button",
									"data-testid": "meet-invite-dismiss",
									className: "rounded-full border border-border px-3 py-1 text-xs",
									onClick: closeInvite,
									children: "No thanks"
								})]
							})
						]
					})]
				})
			}) : null,
			onList && uid && !isAdmin && /* @__PURE__ */ jsx(WelcomeCard, {}, uid),
			onList ? /* @__PURE__ */ jsx(HomeList, {
				inbox: q.data?.conversations ?? [],
				discoverable
			}) : /* @__PURE__ */ jsx(MeetChats, {
				rows: strangerRows,
				loading: q.isPending,
				wallet: q.data?.wallet,
				onFind: () => void navigate({ to: "/discover" })
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-label": "Add a contact",
				"data-testid": "home-fab",
				onClick: () => setSheet(true),
				className: "fixed bottom-24 right-[max(1rem,calc(50%-15rem))] z-20 grid size-14 place-items-center rounded-[1.1rem] bg-primary text-primary-fg shadow-lg",
				children: /* @__PURE__ */ jsx(Plus, { className: "size-7" })
			}),
			sheet ? /* @__PURE__ */ jsx(AddContactSheet, { onClose: () => setSheet(false) }) : null,
			flow ? /* @__PURE__ */ jsx(MeetNewPeopleFlow, {
				onClose: () => setFlow(false),
				onEntered: (n) => {
					setFlow(false);
					setBackLine(comeBackLine(n));
					setActive("find");
					refreshAll();
				}
			}) : null,
			leave ? /* @__PURE__ */ jsx(LeaveMeetConfirm, {
				onClose: () => setLeave(false),
				onLeft: () => {
					setLeave(false);
					setBackLine(null);
					setActive("contacts");
					refreshAll();
				}
			}) : null
		]
	});
}
function ChatRow({ c, paused }) {
	return /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs(Link, {
		to: "/chats/$id",
		params: { id: c.id },
		className: "flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3",
		children: [/* @__PURE__ */ jsx("div", {
			className: "size-11 shrink-0 overflow-hidden rounded-full",
			children: /* @__PURE__ */ jsx(Portrait, {
				name: c.peer_name,
				className: "text-base [&>span]:text-xl"
			})
		}), /* @__PURE__ */ jsxs("div", {
			className: "min-w-0 flex-1",
			children: [/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between gap-2",
				children: [
					/* @__PURE__ */ jsxs("p", {
						className: "font-medium text-fg",
						children: [maskName(c.peer_name), c.peer_age ? `, ${c.peer_age}` : ""]
					}),
					c.unread > 0 ? /* @__PURE__ */ jsx("span", {
						className: "ml-auto shrink-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-black",
						"aria-label": `${c.unread} unread`,
						children: c.unread
					}) : null,
					paused ? /* @__PURE__ */ jsx("span", {
						className: "shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted",
						children: "Paused"
					}) : c.peer_demo ? /* @__PURE__ */ jsx("span", {
						"data-testid": "inbox-demo-label",
						className: "shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted",
						children: "Demo profile"
					}) : c.peer_online == null ? null : /* @__PURE__ */ jsx("span", {
						className: `shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.peer_online ? "bg-emerald-500/20 text-emerald-400" : "bg-muted/30 text-muted"}`,
						children: c.peer_online ? "Online" : "Offline"
					})
				]
			}), /* @__PURE__ */ jsxs("p", {
				className: "mt-0.5 truncate text-sm text-muted",
				children: [c.last_body ? maskText(c.last_body).text : "Say hello", c.locked_preview ? " · locked" : ""]
			})]
		})]
	}) });
}
function MeetChats({ rows, loading, wallet, onFind }) {
	return /* @__PURE__ */ jsxs(Fragment, { children: [
		/* @__PURE__ */ jsx("p", {
			className: "mt-3 text-sm text-muted",
			children: wallet?.has_plan ? `${wallet.credits} tokens` : isChatPaywallEnabled() ? isTokenPacksEnabled() ? "Free tier: limited chats & messages. Buy Starter for full access." : "10 messages a day free to new people · contacts always free" : "10 messages a day free · low early prices for the rest"
		}),
		/* @__PURE__ */ jsxs("ul", {
			className: "mt-4 space-y-2",
			children: [rows.length === 0 && !loading ? /* @__PURE__ */ jsxs("li", {
				"data-testid": "inbox-empty",
				className: "flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center",
				children: [
					/* @__PURE__ */ jsx("span", {
						className: "empty-float text-5xl",
						"aria-hidden": true,
						children: "💬"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-3 font-display text-xl",
						children: "No conversations yet"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "mt-1 text-sm text-muted",
						children: "Meet someone nearby and say hi."
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg",
						onClick: onFind,
						children: "Find people"
					})
				]
			}) : null, rows.map((c) => /* @__PURE__ */ jsx(ChatRow, { c }, c.id))]
		}),
		rows.length > 0 && rows.length < 4 ? /* @__PURE__ */ jsxs("div", {
			className: "mt-8 flex flex-col items-center text-center text-sm text-muted",
			children: [
				/* @__PURE__ */ jsx("span", {
					className: "empty-float text-4xl",
					"aria-hidden": true,
					children: "✨"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2",
					children: "Want more people to talk to?"
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "mt-3 rounded-full border border-border px-5 py-2 text-sm text-fg",
					onClick: onFind,
					children: "Discover nearby"
				})
			]
		}) : null
	] });
}
/** Task 110: Search + chips + one chat list (newest first). Contact requests sit on top. */
function HomeList({ inbox, discoverable }) {
	const qc = useQueryClient();
	const navigate = useNavigate();
	const d = useQuery({
		queryKey: ["contacts"],
		queryFn: () => getContacts()
	}).data;
	const [search, setSearch] = useState("");
	const [chip, setChip] = useState("all");
	const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["contacts"] }), qc.invalidateQueries({ queryKey: ["inbox"] })]);
	const chipNow = chip;
	const rows = [];
	const seen = /* @__PURE__ */ new Set();
	for (const c of inbox) {
		if (!c.contact) continue;
		seen.add(c.peer_id);
		rows.push({
			key: c.id,
			name: c.peer_name,
			age: c.contact ? null : c.peer_age,
			contact: c.contact,
			convId: c.id,
			peerId: c.peer_id,
			body: c.last_body ? maskText(c.last_body).text : "",
			locked: c.locked_preview,
			at: c.last_at ? Date.parse(c.last_at) || 0 : 0,
			unread: c.unread,
			demo: c.peer_demo
		});
	}
	for (const c of d?.contacts ?? []) {
		if (seen.has(c.peerId)) continue;
		rows.push({
			key: c.id,
			name: c.name,
			age: null,
			contact: true,
			convId: null,
			peerId: c.peerId,
			body: c.lastBody ? maskText(c.lastBody).text : "",
			locked: false,
			at: 0,
			unread: c.unread,
			demo: false
		});
	}
	rows.sort((a, b) => b.at - a.at);
	const needle = search.trim().toLowerCase();
	const shown = rows.filter((r) => {
		if (needle && !maskName(r.name).toLowerCase().includes(needle) && !r.name.toLowerCase().includes(needle)) return false;
		if (chipNow === "unread") return r.unread > 0;
		return true;
	});
	async function open(r) {
		if (r.convId) {
			navigate({
				to: "/chats/$id",
				params: { id: r.convId }
			});
			return;
		}
		const o = await openContactChat({ data: { peerId: r.peerId } });
		if (o.ok) navigate({
			to: "/chats/$id",
			params: { id: o.conversationId }
		});
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-3",
		"data-testid": "contacts-tab",
		children: [
			/* @__PURE__ */ jsxs("label", {
				className: "flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 ring-1 ring-border",
				children: [
					/* @__PURE__ */ jsx(Search, {
						className: "size-4 text-muted",
						"aria-hidden": true
					}),
					/* @__PURE__ */ jsx("input", {
						"data-testid": "home-search",
						value: search,
						onChange: (e) => setSearch(e.target.value),
						placeholder: "Search",
						"aria-label": "Search chats",
						className: "min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
					}),
					search ? /* @__PURE__ */ jsx("button", {
						type: "button",
						"aria-label": "Clear search",
						onClick: () => setSearch(""),
						className: "text-muted",
						children: /* @__PURE__ */ jsx(X, { className: "size-4" })
					}) : null
				]
			}),
			/* @__PURE__ */ jsx("div", {
				className: "mt-3 flex gap-2 overflow-x-auto",
				role: "group",
				"aria-label": "Filter chats",
				children: [["all", "All"], ["unread", "Unread"]].map(([id, label]) => /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": `home-chip-${id}`,
					"aria-pressed": chipNow === id,
					onClick: () => setChip(id),
					className: `shrink-0 rounded-full px-3.5 py-1 text-sm ${chipNow === id ? "bg-primary/20 font-semibold text-primary" : "bg-surface text-muted ring-1 ring-border"}`,
					children: label
				}, id))
			}),
			d?.incoming.length ? /* @__PURE__ */ jsxs("section", {
				className: "mt-4",
				children: [/* @__PURE__ */ jsx("p", {
					className: "text-xs font-semibold uppercase tracking-wide text-muted",
					children: "Contact requests"
				}), /* @__PURE__ */ jsx("ul", {
					className: "mt-2 space-y-2",
					children: d.incoming.map((r) => /* @__PURE__ */ jsxs("li", {
						"data-testid": "contact-request",
						className: "flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2",
						children: [
							/* @__PURE__ */ jsxs("p", {
								className: "min-w-0 flex-1 truncate text-sm",
								children: [/* @__PURE__ */ jsx("span", {
									className: "font-medium",
									children: maskName(r.name)
								}), " wants to add you"]
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								"data-testid": "contact-accept",
								className: "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-fg",
								onClick: () => void respondContact({ data: {
									id: r.id,
									accept: true
								} }).then(refresh),
								children: "Accept"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								"data-testid": "contact-decline",
								className: "rounded-full border border-border px-3 py-1 text-xs",
								onClick: () => void respondContact({ data: {
									id: r.id,
									accept: false
								} }).then(refresh),
								children: "Decline"
							})
						]
					}, r.id))
				})]
			}) : null,
			/* @__PURE__ */ jsxs("ul", {
				className: "mt-2",
				"data-testid": "home-list",
				children: [
					d && rows.length === 0 ? /* @__PURE__ */ jsx("li", {
						"data-testid": "contacts-empty",
						className: "mt-2 rounded-2xl border border-border bg-surface px-4 py-5 text-center text-sm text-muted",
						children: "No chats yet. Tap + to add someone with their exact email or phone number."
					}) : null,
					rows.length > 0 && shown.length === 0 ? /* @__PURE__ */ jsx("li", {
						"data-testid": "home-no-match",
						className: "px-2 py-6 text-center text-sm text-muted",
						children: needle ? `No chats match "${search.trim()}".` : "Nothing here."
					}) : null,
					shown.map((r) => /* @__PURE__ */ jsx("li", { children: /* @__PURE__ */ jsxs("button", {
						type: "button",
						"data-testid": r.contact ? "contact-row" : "home-row",
						onClick: () => void open(r),
						className: "flex w-full items-center gap-3 rounded-[0.9rem] px-1 py-2.5 text-left active:bg-surface",
						children: [/* @__PURE__ */ jsx("div", {
							className: "size-12 shrink-0 overflow-hidden rounded-full",
							children: /* @__PURE__ */ jsx(Portrait, {
								name: r.name,
								className: "text-base [&>span]:text-xl"
							})
						}), /* @__PURE__ */ jsxs("div", {
							className: "min-w-0 flex-1 border-b border-border/60 pb-2.5",
							children: [/* @__PURE__ */ jsxs("div", {
								className: "flex items-center gap-2",
								children: [/* @__PURE__ */ jsxs("p", {
									className: "min-w-0 flex-1 truncate font-semibold text-fg",
									"data-testid": "home-row-name",
									children: [maskName(r.name), r.age ? `, ${r.age}` : ""]
								}), /* @__PURE__ */ jsx("span", {
									"data-testid": "home-row-time",
									className: `shrink-0 text-[11px] ${r.unread > 0 ? "font-semibold text-primary" : "text-muted"}`,
									children: rowTime(r.at)
								})]
							}), /* @__PURE__ */ jsxs("div", {
								className: "mt-0.5 flex items-center gap-2",
								children: [
									/* @__PURE__ */ jsxs("p", {
										className: "min-w-0 flex-1 truncate text-sm text-muted",
										children: [r.body || "Say hello", r.locked ? " · locked" : ""]
									}),
									r.demo ? /* @__PURE__ */ jsx("span", {
										"data-testid": "inbox-demo-label",
										className: "shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted",
										children: "Demo profile"
									}) : r.contact ? /* @__PURE__ */ jsx("span", {
										className: "shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted",
										children: "Free"
									}) : null,
									r.unread > 0 ? /* @__PURE__ */ jsx("span", {
										"data-testid": "home-row-unread",
										"aria-label": `${r.unread} unread`,
										className: "grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-fg",
										children: r.unread > 99 ? "99+" : r.unread
									}) : null
								]
							})]
						})]
					}) }, r.key))
				]
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-4 text-center text-xs text-muted",
				children: "Chats with your contacts are always free: no tokens, any time."
			})
		]
	});
}
/** Task 110 "+" sheet: Add a contact (exact email / phone) + "can find me"; task 111 invite on no match. */
function AddContactSheet({ onClose }) {
	const qc = useQueryClient();
	const d = useQuery({
		queryKey: ["contacts"],
		queryFn: () => getContacts()
	}).data;
	const [query, setQuery] = useState("");
	const [msg, setMsg] = useState(null);
	const [inviteNote, setInviteNote] = useState(null);
	const [busy, setBusy] = useState(false);
	const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["contacts"] }), qc.invalidateQueries({ queryKey: ["inbox"] })]);
	async function send(e) {
		e.preventDefault();
		if (!query.trim()) return;
		setBusy(true);
		setInviteNote(null);
		const r = await addContact({ data: { query } });
		setBusy(false);
		setMsg({
			ok: r.ok,
			text: r.message ?? (r.ok ? "Request sent." : "Couldn't send the request."),
			notFound: !r.ok && r.reason === "not_found"
		});
		if (r.ok) setQuery("");
		await refresh();
	}
	return /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-40 flex items-end justify-center bg-black/50",
		onClick: onClose,
		children: /* @__PURE__ */ jsxs("div", {
			role: "dialog",
			"aria-label": "Add a contact",
			"data-testid": "add-contact-sheet",
			className: "max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
			onClick: (e) => e.stopPropagation(),
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "flex items-center justify-between",
					children: [/* @__PURE__ */ jsx("p", {
						className: "font-display text-xl",
						children: "Add a contact"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						"aria-label": "Close",
						"data-testid": "add-contact-close",
						className: "grid size-9 place-items-center rounded-full text-muted",
						onClick: onClose,
						children: /* @__PURE__ */ jsx(X, { className: "size-5" })
					})]
				}),
				/* @__PURE__ */ jsxs("div", {
					"data-testid": "free-chat-card",
					className: "mt-2 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-3 text-black shadow",
					children: [/* @__PURE__ */ jsx("span", {
						className: "grid size-9 shrink-0 place-items-center rounded-full bg-white/30",
						"aria-hidden": true,
						children: /* @__PURE__ */ jsx(MessageCircle, { className: "size-5" })
					}), /* @__PURE__ */ jsxs("p", {
						className: "text-sm",
						children: [/* @__PURE__ */ jsx("span", {
							className: "font-semibold",
							children: "Free chat:"
						}), " contacts you add here chat with you for free, no tokens."]
					})]
				}),
				/* @__PURE__ */ jsxs("form", {
					className: "mt-3 flex gap-2",
					onSubmit: (e) => void send(e),
					children: [/* @__PURE__ */ jsx("input", {
						"data-testid": "contact-query",
						value: query,
						onChange: (e) => setQuery(e.target.value),
						placeholder: "Exact email or phone number",
						inputMode: "email",
						autoComplete: "off",
						className: "min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm"
					}), /* @__PURE__ */ jsx("button", {
						type: "submit",
						"data-testid": "contact-add",
						disabled: busy || !query.trim(),
						className: "rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50",
						children: busy ? "Sending…" : "Send request"
					})]
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-1 text-[11px] text-muted",
					children: "The request appears in their app. No email or SMS is sent."
				}),
				msg ? /* @__PURE__ */ jsxs("div", {
					"data-testid": "contact-result",
					className: `mt-2 rounded-2xl px-3 py-2 text-sm ${msg.ok ? "bg-emerald-500/15 text-emerald-500" : "bg-gold/10 text-gold"}`,
					children: [
						/* @__PURE__ */ jsx("p", {
							"data-testid": "contact-msg",
							children: msg.text
						}),
						msg.notFound ? /* @__PURE__ */ jsx("button", {
							type: "button",
							"data-testid": "contact-invite",
							className: "mt-2 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg",
							onClick: () => void invitePeople().then(setInviteNote),
							children: "Not on RadiusMeet yet? Invite them"
						}) : null,
						inviteNote ? /* @__PURE__ */ jsx("p", {
							"data-testid": "contact-invite-note",
							className: "mt-1 text-xs",
							children: inviteNote
						}) : null
					]
				}) : null,
				d ? /* @__PURE__ */ jsxs("p", {
					className: "mt-1 text-[11px] text-muted",
					"data-testid": "contact-left",
					children: [
						d.searchesLeft,
						" of ",
						d.perDay,
						" searches left today"
					]
				}) : null,
				/* @__PURE__ */ jsxs("label", {
					className: "mt-3 flex items-start gap-2 border-t border-border pt-3 text-sm",
					children: [/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						"data-testid": "findable-switch",
						checked: Boolean(d?.findable),
						onChange: (e) => void setFindable({ data: { on: e.target.checked } }).then(refresh),
						className: "mt-1"
					}), /* @__PURE__ */ jsxs("span", { children: ["People who have my number/email can find me", /* @__PURE__ */ jsx("span", {
						className: "block text-[11px] text-muted",
						children: "On by default. Only an exact number or email finds you; turn off anytime."
					})] })]
				}),
				d?.outgoing.length ? /* @__PURE__ */ jsxs("section", {
					className: "mt-3 border-t border-border pt-3",
					children: [/* @__PURE__ */ jsx("p", {
						className: "text-xs font-semibold uppercase tracking-wide text-muted",
						children: "Requests sent"
					}), /* @__PURE__ */ jsx("ul", {
						className: "mt-2 space-y-2",
						children: d.outgoing.map((r) => /* @__PURE__ */ jsxs("li", {
							"data-testid": "contact-outgoing",
							className: "flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "min-w-0 flex-1 truncate",
									children: r.label
								}),
								/* @__PURE__ */ jsx("span", {
									className: "text-xs text-muted",
									children: "Waiting"
								}),
								/* @__PURE__ */ jsx("button", {
									type: "button",
									className: "rounded-full border border-border px-3 py-1 text-xs",
									onClick: () => void removeContact({ data: { id: r.id } }).then(refresh),
									children: "Cancel"
								})
							]
						}, r.id))
					})]
				}) : null
			]
		})
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Inbox, {}) });
//#endregion
export { SplitComponent as component };
