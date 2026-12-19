import { F as CHAT_GOALS } from "./contacts-remote-C-JXJlkX.js";
import { In as RADIUS_CHOICES, Mn as isTokenPacksEnabled, Pn as AREA_REFRESH_MS, Sn as BADGE_INFO, Un as getLocationConsent, Zn as setLocationConsent } from "./local-store-BzWQ087i.js";
import { t as AppGate } from "./app-gate-tzkr4QkR.js";
import { B as openChat, Bt as maskName, G as refreshMyArea, It as statusLabel, L as listDiscover, M as getMe, T as dismissFoundingWelcome, Vt as maskText, at as setDiscoverRadius } from "./local-api-DyOqF7My.js";
import { t as Portrait } from "./portrait-LKJlIndd.js";
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
//#region src/lib/card-tilt.ts
/**
* Task 99: gentle 3D tilt + moving specular highlight for the Discover card ("glass" feel).
* Writes --tx / --ty (-1..1) on the element; CSS (.card-tilt) turns them into rotateX/Y and a glare.
* Follows the finger (pointer move) and the phone's tilt (deviceorientation, no permission prompt:
* where the browser needs permission it simply never fires). Off with prefers-reduced-motion or on low-end phones.
*/
function useCardTilt(ref, key) {
	useEffect(() => {
		const el = ref.current;
		if (!el || typeof window === "undefined") return;
		const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 1;
		if (reduced || lowEnd) return;
		el.classList.add("card-tilt-on");
		let raf = 0;
		const set = (x, y) => {
			cancelAnimationFrame(raf);
			raf = requestAnimationFrame(() => {
				el.style.setProperty("--tx", Math.max(-1, Math.min(1, x)).toFixed(3));
				el.style.setProperty("--ty", Math.max(-1, Math.min(1, y)).toFixed(3));
			});
		};
		let lastPointer = 0;
		const onMove = (e) => {
			const r = el.getBoundingClientRect();
			lastPointer = Date.now();
			set((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
		};
		const onLeave = () => set(0, 0);
		const onOrient = (e) => {
			if (Date.now() - lastPointer < 1500 || e.gamma == null || e.beta == null) return;
			set(e.gamma / 25, (e.beta - 45) / 25);
		};
		el.addEventListener("pointermove", onMove);
		el.addEventListener("pointerleave", onLeave);
		el.addEventListener("pointerup", onLeave);
		window.addEventListener("deviceorientation", onOrient);
		return () => {
			cancelAnimationFrame(raf);
			el.removeEventListener("pointermove", onMove);
			el.removeEventListener("pointerleave", onLeave);
			el.removeEventListener("pointerup", onLeave);
			window.removeEventListener("deviceorientation", onOrient);
			el.classList.remove("card-tilt-on");
		};
	}, [ref, key]);
}
//#endregion
//#region src/components/badge-coin.tsx
function badgeKindFor(p) {
	if (p.star) return "star";
	if (p.badge) return p.badge;
	if (p.founding) return "founding";
	return null;
}
var label = (k) => k === "founding" ? "Founding member" : BADGE_INFO[k].label;
function BadgeCoin({ kind }) {
	const [open, setOpen] = useState(false);
	const src = `/badges/${kind}.webp`;
	return /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("button", {
		type: "button",
		"data-testid": "badge-coin",
		"data-badge": kind,
		"aria-label": `${label(kind)} badge`,
		onPointerDown: (e) => e.stopPropagation(),
		onClick: (e) => {
			e.stopPropagation();
			setOpen(true);
		},
		className: "absolute top-2 right-2 z-10 grid h-16 w-16 place-items-center",
		children: /* @__PURE__ */ jsx("img", {
			src,
			alt: "",
			width: 64,
			height: 64,
			className: "badge-anim h-16 w-16 drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]",
			draggable: false
		})
	}), open && typeof document !== "undefined" ? createPortal(/* @__PURE__ */ jsxs("div", {
		"data-testid": "badge-coin-view",
		className: "fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-black/80",
		onClick: () => setOpen(false),
		children: [
			/* @__PURE__ */ jsx("img", {
				src,
				alt: `${label(kind)} badge`,
				width: 220,
				height: 220,
				className: "h-56 w-56"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "font-display text-2xl text-white",
				children: label(kind)
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-white/70",
				children: "Tap to close"
			})
		]
	}), document.body) : null] });
}
//#endregion
//#region src/routes/discover.tsx?tsr-split=component
/** Task 66: Contacts-only accounts have no Discover; they enter Meet new people from Chats. */
function DiscoverGate() {
	const meQ = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	if (meQ.isPending) return null;
	if (meQ.data?.profile && meQ.data.profile.discoverable === false) return /* @__PURE__ */ jsx(Navigate, { to: "/chats" });
	return /* @__PURE__ */ jsx(Discover, {});
}
function Discover() {
	const navigate = useNavigate();
	const qc = useQueryClient();
	const [goalFilter, setGoalFilter] = useState([]);
	const q = useQuery({
		queryKey: ["discover", goalFilter.join("|")],
		queryFn: () => listDiscover(goalFilter.length ? { data: { goals: goalFilter } } : void 0)
	});
	const welcome = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	}).data?.founding_welcome ?? null;
	const [i, setI] = useState(0);
	const [consent, setConsent] = useState(() => getLocationConsent());
	const [locMsg, setLocMsg] = useState(null);
	const [radiusMsg, setRadiusMsg] = useState(null);
	useEffect(() => {
		const tick = () => {
			if (getLocationConsent() !== "granted") return;
			if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
			refreshMyArea().then((r) => {
				if (r.ok && r.message !== "home") qc.invalidateQueries({ queryKey: ["discover"] });
			});
		};
		tick();
		const t = setInterval(tick, AREA_REFRESH_MS);
		const onVis = () => {
			if (document.visibilityState === "visible") tick();
		};
		document.addEventListener("visibilitychange", onVis);
		return () => {
			clearInterval(t);
			document.removeEventListener("visibilitychange", onVis);
		};
	}, [qc]);
	async function allowLocation() {
		setLocMsg("Getting your approximate area…");
		const r = await refreshMyArea();
		if (r.ok) {
			setLocationConsent("granted");
			setConsent("granted");
			setLocMsg(null);
			await qc.invalidateQueries({ queryKey: ["discover"] });
		} else setLocMsg(`${r.message ?? "Could not get location."} Discover uses your city instead.`);
	}
	function declineLocation() {
		setLocationConsent("declined");
		setConsent("declined");
	}
	async function pickRadius(r) {
		const res = setDiscoverRadius({ data: { radius: r } });
		if (!res.ok) {
			setRadiusMsg(res.message);
			return;
		}
		setRadiusMsg(null);
		setI(0);
		await qc.invalidateQueries({ queryKey: ["discover"] });
	}
	const [limitMsg, setLimitMsg] = useState(null);
	const open = useMutation({
		mutationFn: (p) => openChat({ data: p }),
		onSuccess: (res) => {
			if (res.ok === false) {
				setLimitMsg(res.reason === "same_gender" ? "RadiusMeet connects men and women only." : isTokenPacksEnabled() ? "Free limit: you can chat with up to 10 people. Buy Starter for unlimited chats." : "Free limit: you can chat with up to 10 people for now.");
				return;
			}
			setLimitMsg(null);
			navigate({
				to: "/chats/$id",
				params: { id: res.conversationId }
			});
		}
	});
	const people = q.data?.people ?? [];
	const idx = people.length ? i % people.length : 0;
	const person = people[idx];
	const go = (d) => setI((n) => people.length ? ((n % people.length + d) % people.length + people.length) % people.length : 0);
	const [dragX, setDragX] = useState(0);
	const cardRef = useRef(null);
	useCardTilt(cardRef, person?.id);
	const [dragStart, setDragStart] = useState(null);
	function onPointerDown(e) {
		setDragStart(e.clientX);
		setDragX(0);
	}
	function onPointerMove(e) {
		if (dragStart != null) setDragX(e.clientX - dragStart);
	}
	function onPointerEnd() {
		if (dragStart == null) return;
		if (dragX <= -50) go(1);
		else if (dragX >= 50) go(-1);
		setDragStart(null);
		setDragX(0);
	}
	const area = q.data?.area ?? "";
	const radius = q.data?.radius ?? 20;
	const radiusText = radius === "world" ? "worldwide" : radius === "country" ? "in my country" : `within ${radius} km`;
	const onlineCount = q.data?.onlineCount ?? 0;
	const offlineCount = q.data?.offlineCount ?? 0;
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm text-muted",
				children: area ? `Around ${area}${q.data?.searchFrom === "home" ? " (home area)" : ""} · ${radiusText}` : "Set your area in setup to find people nearby."
			}),
			/* @__PURE__ */ jsx("div", {
				"data-testid": "radius-picker",
				className: "chip-scroll mt-2 flex gap-1.5 overflow-x-auto pb-1 pr-6",
				children: RADIUS_CHOICES.map((r) => {
					const locked = r.silver && !q.data?.canWorldwide;
					return /* @__PURE__ */ jsxs("button", {
						type: "button",
						"data-radius": String(r.id),
						"aria-pressed": radius === r.id,
						onClick: () => void pickRadius(r.id),
						className: `shrink-0 rounded-full px-3 py-1 text-xs ${radius === r.id ? "bg-primary text-primary-fg" : "border border-border bg-bg text-fg"} ${locked ? "opacity-60" : ""}`,
						children: [r.label, locked ? " (Silver)" : ""]
					}, String(r.id));
				})
			}),
			radiusMsg ? /* @__PURE__ */ jsx("p", {
				"data-testid": "radius-msg",
				className: "mt-1 text-xs text-gold",
				children: radiusMsg
			}) : null,
			welcome ? /* @__PURE__ */ jsxs("div", {
				"data-testid": "founding-welcome",
				className: "mt-2 rounded-2xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs",
				children: [
					/* @__PURE__ */ jsxs("p", {
						className: "font-semibold text-fg",
						children: [
							"You're one of the first members",
							welcome.city ? ` in ${welcome.city}` : "",
							" 🎉"
						]
					}),
					/* @__PURE__ */ jsxs("p", {
						className: "mt-1 text-muted",
						children: [
							"Thanks for joining early. You get the Founding member badge and ",
							welcome.credits,
							" free tokens."
						]
					}),
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "mt-2 rounded-full bg-primary px-3 py-1 text-primary-fg",
						onClick: () => {
							dismissFoundingWelcome();
							qc.invalidateQueries({ queryKey: ["me"] });
						},
						children: "Thanks!"
					})
				]
			}) : null,
			consent === null && !q.isPending ? /* @__PURE__ */ jsxs("div", {
				"data-testid": "location-ask",
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex items-center gap-2",
					children: [
						/* @__PURE__ */ jsx("span", {
							className: "text-lg",
							"aria-hidden": true,
							children: "📍"
						}),
						/* @__PURE__ */ jsx("p", {
							className: "flex-1 font-semibold text-fg",
							children: "Find people near you?"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full bg-primary px-3 py-1 text-primary-fg",
							onClick: () => void allowLocation(),
							children: "Allow location"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full border border-border px-3 py-1",
							onClick: declineLocation,
							children: "Not now"
						})
					]
				}), /* @__PURE__ */ jsxs("details", {
					className: "mt-1 text-muted",
					children: [/* @__PURE__ */ jsx("summary", {
						className: "cursor-pointer",
						children: "Why?"
					}), "Used only while the app is open; we keep a rounded ~1 km area. Others see \"about X km away\" and your city, never your exact spot or a map pin."]
				})]
			}) : null,
			locMsg ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: locMsg
			}) : null,
			!q.isPending && q.data?.suggestWiden ? /* @__PURE__ */ jsxs("p", {
				"data-testid": "widen-offer",
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs",
				children: [
					"Only a few people in this range.",
					" ",
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						className: "font-semibold text-gold underline",
						onClick: () => void pickRadius(50),
						children: [
							"Widen to ",
							50,
							" km?"
						]
					})
				]
			}) : null,
			limitMsg ? /* @__PURE__ */ jsxs("p", {
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-gold",
				children: [
					limitMsg,
					" ",
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "underline",
						onClick: () => navigate({ to: "/wallet" }),
						children: "Open wallet"
					})
				]
			}) : null,
			!q.isPending && (onlineCount > 0 || offlineCount > 0) ? /* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: [onlineCount > 0 ? /* @__PURE__ */ jsxs("span", {
					className: "text-gold",
					children: [onlineCount, " online"]
				}) : /* @__PURE__ */ jsx("span", { children: "No online members yet" }), offlineCount > 0 ? /* @__PURE__ */ jsxs("span", { children: [
					" · ",
					offlineCount,
					" more ",
					radius === "world" ? "worldwide" : "nearby"
				] }) : null]
			}) : null,
			!q.isPending && onlineCount === 0 && offlineCount === 0 && (q.data?.demoCount ?? 0) > 0 ? /* @__PURE__ */ jsx("p", {
				"data-testid": "demo-only",
				className: "mt-1 text-xs text-muted",
				children: "No members here yet · showing demo profiles until real people join"
			}) : null,
			/* @__PURE__ */ jsx("div", {
				className: "mt-2 flex gap-1 overflow-x-auto pb-1",
				"data-testid": "goal-filter",
				"aria-label": "Filter by chat goal",
				children: CHAT_GOALS.map((g) => {
					const on = goalFilter.includes(g);
					return /* @__PURE__ */ jsx("button", {
						type: "button",
						"aria-pressed": on,
						"data-testid": "goal-filter-chip",
						onClick: () => {
							setI(0);
							setGoalFilter((cur) => on ? cur.filter((x) => x !== g) : [...cur, g]);
						},
						className: `shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs ${on ? "bg-primary text-primary-fg" : "border border-border text-muted"}`,
						children: g
					}, g);
				})
			}),
			q.isPending ? /* @__PURE__ */ jsx("p", {
				className: "mt-10 text-muted",
				children: "Looking around…"
			}) : null,
			!q.isPending && !person ? /* @__PURE__ */ jsx("p", {
				className: "mt-10 text-muted",
				children: goalFilter.length ? "No one with these chat goals here yet. Try another goal." : "No one in your area yet. Check that your city or area is set in You → Edit profile."
			}) : null,
			person ? /* @__PURE__ */ jsx("div", {
				className: "card-stage mt-4",
				children: /* @__PURE__ */ jsxs("article", {
					ref: cardRef,
					"data-testid": "discover-card",
					className: `card-frame card-tilt relative overflow-hidden rounded-[2rem]${dragStart == null ? "" : " dragging"}`,
					style: { ["--drag"]: `${dragX}px` },
					children: [
						/* @__PURE__ */ jsxs("div", {
							"data-testid": "discover-swipe",
							className: "relative h-64 max-h-[38dvh] min-h-52 cursor-grab touch-pan-y select-none",
							onPointerDown,
							onPointerMove,
							onPointerUp: onPointerEnd,
							onPointerCancel: onPointerEnd,
							onPointerLeave: onPointerEnd,
							children: [
								/* @__PURE__ */ jsx(Portrait, {
									name: person.name,
									photo: person.photo,
									hue: person.hue,
									hideInitial: true
								}),
								badgeKindFor(person) ? /* @__PURE__ */ jsx(BadgeCoin, { kind: badgeKindFor(person) }) : null,
								/* @__PURE__ */ jsxs("div", {
									className: "force-dark absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg via-bg/70 to-transparent px-5 pt-5 pb-3",
									children: [
										/* @__PURE__ */ jsxs("div", {
											className: "mb-1 flex items-center gap-2",
											children: [
												person.demo ? /* @__PURE__ */ jsx("span", {
													"data-testid": "demo-label",
													className: "glass rounded-full px-2 py-0.5 text-[10px] font-semibold text-fg",
													children: "Demo profile"
												}) : person.online ? /* @__PURE__ */ jsx("span", {
													className: "rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400",
													children: "Online"
												}) : /* @__PURE__ */ jsx("span", {
													className: "rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white/85",
													children: "Offline"
												}),
												statusLabel(person.status) ? /* @__PURE__ */ jsx("span", {
													"data-testid": "discover-status",
													className: "rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold",
													children: statusLabel(person.status)
												}) : null,
												person.founding && badgeKindFor(person) !== "founding" ? /* @__PURE__ */ jsx("span", {
													"data-testid": "discover-founding",
													className: "whitespace-nowrap rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold",
													children: "🌱 Founding"
												}) : null
											]
										}),
										/* @__PURE__ */ jsxs("p", {
											className: "font-display text-3xl",
											children: [maskName(person.name), person.ageRange ? /* @__PURE__ */ jsxs("span", {
												"data-testid": "discover-age",
												children: [", ", person.ageRange]
											}) : null]
										}),
										/* @__PURE__ */ jsx("p", {
											className: "text-gold",
											children: person.tagline
										}),
										person.distanceLabel ? /* @__PURE__ */ jsx("p", {
											"data-testid": "discover-distance",
											className: "mt-1 text-sm text-fg/90",
											children: person.distanceLabel
										}) : null,
										person.goals.length ? /* @__PURE__ */ jsx("div", {
											className: "mt-1 flex flex-wrap gap-1",
											"data-testid": "discover-goals",
											children: person.goals.map((g) => /* @__PURE__ */ jsx("span", {
												className: "whitespace-nowrap rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white",
												children: g
											}, g))
										}) : null,
										person.kind === "sample" ? /* @__PURE__ */ jsx("p", {
											"data-testid": "demo-note",
											className: "mt-1 text-xs text-muted",
											children: "Demo profile, not a real person · chat and 3D gifts are free"
										}) : /* @__PURE__ */ jsx("p", {
											className: "mt-1 text-xs text-muted",
											children: "Signed-in member"
										})
									]
								})
							]
						}),
						/* @__PURE__ */ jsx("span", {
							className: "glass-sheen",
							"aria-hidden": true
						}),
						/* @__PURE__ */ jsx("p", {
							className: "line-clamp-2 px-5 pt-3 pb-3 text-sm text-muted",
							children: maskText(person.bio).text
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "flex gap-3 px-5 pb-4",
							children: [/* @__PURE__ */ jsx("button", {
								className: "flex-1 rounded-full border border-border py-2.5",
								onClick: () => go(1),
								children: "Next"
							}), /* @__PURE__ */ jsx("button", {
								className: "flex-1 rounded-full bg-primary py-2.5 font-semibold text-primary-fg",
								disabled: open.isPending,
								onClick: () => open.mutate({
									peerId: person.id,
									peerKind: person.kind
								}),
								children: open.isPending ? "Opening…" : "Say hi"
							})]
						})
					]
				})
			}) : null,
			people.length > 1 ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 text-center text-xs text-muted",
				children: [/* @__PURE__ */ jsxs("div", {
					className: "flex items-center justify-center gap-4",
					children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-label": "Previous profile",
							"data-testid": "discover-prev",
							className: "grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-2xl leading-none text-fg shadow-sm",
							onClick: () => go(-1),
							children: "‹"
						}),
						/* @__PURE__ */ jsxs("p", {
							"data-testid": "discover-counter",
							className: "min-w-12 text-sm font-semibold text-fg",
							children: [
								idx + 1,
								" / ",
								people.length
							]
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-label": "Next profile",
							"data-testid": "discover-next",
							className: "grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-2xl leading-none text-fg shadow-sm",
							onClick: () => go(1),
							children: "›"
						})
					]
				}), people.length <= 15 ? /* @__PURE__ */ jsx("div", {
					className: "mt-1 flex justify-center gap-1",
					"aria-hidden": true,
					children: people.map((p, n) => /* @__PURE__ */ jsx("span", { className: `h-1.5 w-1.5 rounded-full ${n === idx ? "bg-gold" : "bg-muted/40"}` }, p.id))
				}) : null]
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(DiscoverGate, {}) });
//#endregion
export { SplitComponent as component };
