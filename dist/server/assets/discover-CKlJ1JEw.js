import { Bt as getLocationConsent, Pt as RADIUS_CHOICES, qt as setLocationConsent } from "./local-store-B-Vcg-3l.js";
import { A as openChat, D as listDiscover, N as refreshMyArea, W as setDiscoverRadius, ft as statusLabel, m as badgeChip } from "./local-api-CEqco0wg.js";
import { t as AppGate } from "./app-gate-CBlmj6AW.js";
import { t as Portrait } from "./portrait-D8GeEsf4.js";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/routes/discover.tsx?tsr-split=component
function Discover() {
	const navigate = useNavigate();
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["discover"],
		queryFn: () => listDiscover()
	});
	const [i, setI] = useState(0);
	const [consent, setConsent] = useState(() => getLocationConsent());
	const [locMsg, setLocMsg] = useState(null);
	const [radiusMsg, setRadiusMsg] = useState(null);
	useEffect(() => {
		if (getLocationConsent() !== "granted") return;
		refreshMyArea().then((r) => {
			if (r.ok) qc.invalidateQueries({ queryKey: ["discover"] });
		});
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
				setLimitMsg(res.reason === "same_gender" ? "RadiusMeet connects men and women only." : "Free limit: you can chat with up to 10 people. Buy Starter for unlimited chats.");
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
	const person = people[i];
	const area = q.data?.area ?? "";
	const radius = q.data?.radius ?? 50;
	const radiusText = radius === "world" ? "worldwide" : radius === "country" ? "in my country" : `within ${radius} km`;
	const onlineCount = q.data?.onlineCount ?? 0;
	const offlineCount = q.data?.offlineCount ?? 0;
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm text-muted",
				children: area ? `Around ${area} · ${radiusText}` : "Set your area in setup to find people nearby."
			}),
			/* @__PURE__ */ jsx("div", {
				"data-testid": "radius-picker",
				className: "mt-2 flex gap-1.5 overflow-x-auto pb-1",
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
			consent === null && !q.isPending && !q.data?.hasLocation ? /* @__PURE__ */ jsxs("div", {
				"data-testid": "location-ask",
				className: "mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs",
				children: [/* @__PURE__ */ jsx("p", {
					className: "text-fg",
					children: "Find people near you? We use your location only while the app is open and keep just a rounded ~1 km area. Others see \"about X km away\" and your city, never your exact spot or a map pin."
				}), /* @__PURE__ */ jsxs("div", {
					className: "mt-2 flex gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full bg-primary px-3 py-1 text-primary-fg",
						onClick: () => void allowLocation(),
						children: "Allow location"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-3 py-1",
						onClick: declineLocation,
						children: "Not now"
					})]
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
					"Only a few people this close.",
					" ",
					/* @__PURE__ */ jsxs("button", {
						type: "button",
						className: "font-semibold text-gold underline",
						onClick: () => void pickRadius(25),
						children: [
							"Widen to ",
							25,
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
			q.isPending ? /* @__PURE__ */ jsx("p", {
				className: "mt-10 text-muted",
				children: "Looking around…"
			}) : null,
			!q.isPending && !person ? /* @__PURE__ */ jsx("p", {
				className: "mt-10 text-muted",
				children: "No one in your area yet. Check that your city or area is set in You → Edit profile."
			}) : null,
			person ? /* @__PURE__ */ jsxs("article", {
				className: "mt-4 overflow-hidden rounded-[2rem] border border-border bg-surface",
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "relative h-72 max-h-[50vh]",
						children: [/* @__PURE__ */ jsx(Portrait, {
							name: person.name,
							photo: person.photo,
							hue: person.hue
						}), /* @__PURE__ */ jsxs("div", {
							className: "absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg to-transparent p-5",
							children: [
								/* @__PURE__ */ jsxs("div", {
									className: "mb-1 flex items-center gap-2",
									children: [
										person.online ? /* @__PURE__ */ jsx("span", {
											className: "rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-emerald-400 uppercase",
											children: "Online"
										}) : /* @__PURE__ */ jsx("span", {
											className: "rounded-full bg-muted/30 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase",
											children: person.kind === "user" ? "Offline" : "Nearby"
										}),
										statusLabel(person.status) ? /* @__PURE__ */ jsx("span", {
											"data-testid": "discover-status",
											className: "rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-gold uppercase",
											children: statusLabel(person.status)
										}) : null,
										badgeChip(person.badge, person.star) ? /* @__PURE__ */ jsx("span", {
											"data-testid": "discover-badge",
											className: person.star ? "rounded-full border border-gold bg-gold/25 px-2 py-0.5 text-[10px] font-semibold text-gold" : "rounded-full bg-surface/80 px-2 py-0.5 text-[10px] font-semibold text-fg",
											children: badgeChip(person.badge, person.star)
										}) : null
									]
								}),
								/* @__PURE__ */ jsxs("p", {
									className: "font-display text-3xl",
									children: [
										person.name,
										", ",
										person.age
									]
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
								person.area ? /* @__PURE__ */ jsx("p", {
									"data-testid": "discover-city",
									className: "text-xs text-muted",
									children: person.area
								}) : null,
								person.kind === "sample" ? /* @__PURE__ */ jsx("p", {
									className: "mt-1 text-xs tracking-wide text-muted uppercase",
									children: "Offline profile · say hi anytime"
								}) : /* @__PURE__ */ jsx("p", {
									className: "mt-1 text-xs tracking-wide text-muted uppercase",
									children: "Signed-in member"
								})
							]
						})]
					}),
					/* @__PURE__ */ jsx("p", {
						className: "p-5 text-muted",
						children: person.bio
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "flex gap-3 px-5 pb-5",
						children: [/* @__PURE__ */ jsx("button", {
							className: "flex-1 rounded-full border border-border py-3",
							onClick: () => setI((n) => (n + 1) % people.length),
							children: "Next"
						}), /* @__PURE__ */ jsx("button", {
							className: "flex-1 rounded-full bg-primary py-3 font-semibold text-primary-fg",
							disabled: open.isPending,
							onClick: () => open.mutate({
								peerId: person.id,
								peerKind: person.kind
							}),
							children: open.isPending ? "Opening…" : "Say hi"
						})]
					})
				]
			}) : null,
			people.length > 1 ? /* @__PURE__ */ jsxs("p", {
				className: "mt-3 text-center text-xs text-muted",
				children: [
					i + 1,
					" of ",
					people.length,
					" around you"
				]
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Discover, {}) });
//#endregion
export { SplitComponent as component };
