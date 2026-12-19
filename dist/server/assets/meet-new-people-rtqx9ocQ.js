import { F as CHAT_GOALS, L as ageRange, P as ABOUT_PRESETS } from "./contacts-remote-C-JXJlkX.js";
import { Tn as ECONOMY } from "./local-store-BzWQ087i.js";
import { Bt as maskName, M as getMe, Vt as maskText, i as acceptCommunityRules, ot as setDiscoverable, pt as setPublicCard } from "./local-api-DyOqF7My.js";
import { t as Portrait } from "./portrait-LKJlIndd.js";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/components/meet-new-people.tsx
/**
* Task 66: the deliberate "Enter Meet new people" flow (opened from the Chats menu or the card,
* never pushed): intro -> 18+ and rules -> public card -> safety tips + what strangers see.
* Not repeated on return: after the first time it's one confirm step.
*/
function MeetNewPeopleFlow({ onClose, onEntered }) {
	const p = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	}).data?.profile;
	const returning = Boolean(p?.meet_intro_done);
	const rulesDone = Boolean(p?.rules_accepted);
	const [step, setStep] = useState(returning ? 4 : 1);
	const after1 = rulesDone ? 3 : 2;
	const [busy, setBusy] = useState(false);
	(p?.display_name ?? "").trim().split(/\s+/)[0];
	async function enter() {
		setBusy(true);
		const r = await setDiscoverable({ data: { on: true } });
		setBusy(false);
		onEntered(r.ok ? r.newFromPeople : 0);
	}
	const btn = "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50";
	const ghost = "rounded-full border border-border px-5 py-2 text-sm text-fg";
	return /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center",
		role: "dialog",
		"aria-modal": "true",
		"data-testid": "meet-flow",
		children: /* @__PURE__ */ jsxs("div", {
			className: "max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-5",
			children: [!returning ? /* @__PURE__ */ jsxs("p", {
				className: "text-xs text-muted",
				"data-testid": "meet-step",
				children: [
					"Step ",
					step,
					" of 4"
				]
			}) : null, step === 1 ? /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("h2", {
					className: "mt-1 font-display text-2xl",
					children: "Find new people"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2 text-sm text-muted",
					children: "This is optional. Here you can find and chat with people nearby who also chose to be here."
				}),
				/* @__PURE__ */ jsxs("ul", {
					className: "mt-3 list-disc space-y-1 pl-5 text-sm text-muted",
					children: [/* @__PURE__ */ jsx("li", { children: "Your contacts and their free chats don't change." }), /* @__PURE__ */ jsx("li", { children: "Turn it off any time with the Find friends button on Chats. Then you look offline to new people." })]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "mt-5 flex justify-end gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						className: ghost,
						onClick: onClose,
						children: "Not now"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: btn,
						"data-testid": "meet-next",
						onClick: () => setStep(after1),
						children: "Continue"
					})]
				})
			] }) : step === 2 ? /* @__PURE__ */ jsx(Fragment, { children: /* @__PURE__ */ jsx(RulesConfirm, {
				onCancel: onClose,
				cancelLabel: "Not now",
				onAccept: () => {
					acceptCommunityRules();
					setStep(3);
				}
			}) }) : step === 3 ? /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("h2", {
					className: "mt-1 font-display text-2xl",
					children: "Your public card"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-1 text-sm text-muted",
					children: "What new people see. Change it any time on the You page."
				}),
				/* @__PURE__ */ jsx(PublicCardEditor, {
					saveLabel: "Looks good",
					saveTestId: "meet-next",
					onBack: () => setStep(after1 === 2 ? 2 : 1),
					onSaved: () => setStep(4)
				})
			] }) : /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("h2", {
					className: "mt-1 font-display text-2xl",
					children: returning ? "Turn on Find friends?" : "Stay safe"
				}),
				/* @__PURE__ */ jsxs("ul", {
					className: "mt-2 list-disc space-y-1 pl-5 text-sm text-muted",
					children: [
						/* @__PURE__ */ jsx("li", { children: "New people see your public card: first name, photos, age range, About (if you allow it), chat goals and a rough distance." }),
						/* @__PURE__ */ jsx("li", { children: "They never see your phone number, email, exact age, area name, contacts, last seen or exact location." }),
						/* @__PURE__ */ jsx("li", { children: "Never send money or codes. Meet in public places. Report or block anyone from the ⚑ menu." })
					]
				}),
				!returning && /* @__PURE__ */ jsxs("p", {
					className: "mt-3 text-sm font-semibold text-fg",
					"data-testid": "meet-welcome-tokens",
					children: [
						"🎁 You get ",
						ECONOMY.welcomeBonusCredits,
						" welcome tokens to chat with new people"
					]
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "mt-5 flex justify-end gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						className: ghost,
						onClick: onClose,
						children: "Not now"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: btn,
						"data-testid": "meet-turn-on",
						disabled: busy,
						onClick: () => void enter(),
						children: "Turn on Find friends"
					})]
				})
			] })]
		})
	});
}
/**
* vc19: the 18+ / rules step in positive wording (end of setup with Find friends ON, and the first
* time an existing user turns Find friends on). The full Community rules are behind a link.
*/
function RulesConfirm({ onAccept, onCancel, cancelLabel = "Back", busy = false, welcomeNote = false }) {
	const [adult, setAdult] = useState(false);
	const [kind, setKind] = useState(false);
	return /* @__PURE__ */ jsxs("div", {
		"data-testid": "rules-step",
		children: [
			/* @__PURE__ */ jsx("h2", {
				className: "mt-1 font-display text-2xl",
				children: "Welcome to Find friends"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-2 text-sm text-muted",
				children: "A friendly place to meet people nearby. Please confirm:"
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "mt-3 flex items-start gap-2 text-sm",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "meet-adult",
					checked: adult,
					onChange: (e) => setAdult(e.target.checked),
					className: "mt-1"
				}), /* @__PURE__ */ jsx("span", { children: "I'm 18 or older" })]
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "mt-2 flex items-start gap-2 text-sm",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "meet-rules",
					checked: kind,
					onChange: (e) => setKind(e.target.checked),
					className: "mt-1"
				}), /* @__PURE__ */ jsx("span", { children: "I'll be kind and respectful to everyone" })]
			}),
			welcomeNote && /* @__PURE__ */ jsxs("p", {
				className: "mt-3 text-sm font-semibold text-fg",
				"data-testid": "meet-welcome-tokens",
				children: [
					"🎁 You get ",
					ECONOMY.welcomeBonusCredits,
					" welcome tokens to chat with new people"
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-3 text-xs text-muted",
				children: [
					"Read the full",
					" ",
					/* @__PURE__ */ jsx(Link, {
						to: "/fair-use",
						target: "_blank",
						"data-testid": "rules-link",
						className: "underline",
						children: "Community rules"
					})
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-5 flex justify-end gap-2",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-5 py-2 text-sm text-fg",
					onClick: onCancel,
					children: cancelLabel
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50",
					"data-testid": "meet-next",
					disabled: !adult || !kind || busy,
					onClick: onAccept,
					children: "Continue"
				})]
			})
		]
	});
}
/** Task 66: leave Meet new people (one confirm). */
function LeaveMeetConfirm({ onClose, onLeft }) {
	const [busy, setBusy] = useState(false);
	return /* @__PURE__ */ jsx("div", {
		className: "fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center",
		role: "dialog",
		"aria-modal": "true",
		"data-testid": "meet-leave",
		children: /* @__PURE__ */ jsxs("div", {
			className: "w-full max-w-md rounded-3xl border border-border bg-surface p-5",
			children: [
				/* @__PURE__ */ jsx("h2", {
					className: "font-display text-2xl",
					children: "Turn off Find friends?"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2 text-sm text-muted",
					children: "You'll look offline to new people and leave Discover. They can still message you; you get no notifications or badges until you turn it back on. Your contacts don't change."
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "mt-5 flex justify-end gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-5 py-2 text-sm",
						onClick: onClose,
						children: "Stay"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "meet-leave-confirm",
						disabled: busy,
						className: "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg",
						onClick: () => {
							setBusy(true);
							setDiscoverable({ data: { on: false } }).then(onLeft);
						},
						children: "Leave"
					})]
				})
			]
		})
	});
}
/**
* Task 66 step 2: edit the About line (140 chars, presets, emoji ok, bad words refused), whether
* new people see it (contacts always do), and up to 3 chat goals; with a live public card preview.
*/
function PublicCardEditor({ saveLabel = "Save", saveTestId = "card-save", onSaved, onBack }) {
	const qc = useQueryClient();
	const p = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	}).data?.profile;
	if (!p) return null;
	return /* @__PURE__ */ jsx(PublicCardForm, {
		p,
		saveLabel,
		saveTestId,
		onBack,
		onSaved: () => {
			qc.invalidateQueries({ queryKey: ["me"] });
			onSaved?.();
		}
	}, p.user_id);
}
function PublicCardForm({ p, saveLabel, saveTestId, onSaved, onBack }) {
	const [about, setAbout] = useState(() => Array.from(p.bio ?? "").slice(0, 140).join(""));
	const [aboutPublic, setAboutPublic] = useState(p.about_public !== false);
	const [goals, setGoals] = useState(() => p.goals ?? []);
	const [busy, setBusy] = useState(false);
	const [msg, setMsg] = useState(null);
	const firstName = (p.display_name ?? "").trim().split(/\s+/)[0] ?? "";
	const len = Array.from(about).length;
	async function save() {
		setBusy(true);
		setMsg(null);
		const r = await setPublicCard({ data: {
			bio: about,
			aboutPublic,
			goals
		} });
		setBusy(false);
		if (!r.ok) return setMsg(r.message);
		setMsg("Saved.");
		onSaved();
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-3 space-y-3 text-left",
		"data-testid": "public-card-editor",
		children: [
			/* @__PURE__ */ jsxs("label", {
				className: "block",
				children: [/* @__PURE__ */ jsxs("span", {
					className: "mb-1 flex justify-between text-sm text-muted",
					children: [/* @__PURE__ */ jsx("span", { children: "About" }), /* @__PURE__ */ jsxs("span", {
						"data-testid": "about-count",
						children: [
							len,
							"/",
							140
						]
					})]
				}), /* @__PURE__ */ jsx("textarea", {
					"data-testid": "about-input",
					value: about,
					rows: 2,
					onChange: (e) => setAbout(Array.from(e.target.value.replace(/\s*\n\s*/g, " ")).slice(0, 140).join("")),
					className: "w-full rounded-2xl border border-border bg-bg px-3 py-2 text-sm",
					placeholder: "A short line about you (emoji welcome)"
				})]
			}),
			/* @__PURE__ */ jsx("div", {
				className: "flex flex-wrap gap-1",
				children: ABOUT_PRESETS.map((t) => /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": "about-preset",
					onClick: () => setAbout(t),
					className: "rounded-full border border-border px-2 py-1 text-[11px] text-muted",
					children: t
				}, t))
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "flex items-start gap-2 text-sm",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "about-public",
					checked: aboutPublic,
					onChange: (e) => setAboutPublic(e.target.checked),
					className: "mt-1"
				}), /* @__PURE__ */ jsxs("span", { children: ["New people can see my About. ", /* @__PURE__ */ jsx("span", {
					className: "text-muted",
					children: "(Your contacts always see it.)"
				})] })]
			}),
			/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsxs("p", {
				className: "text-sm text-muted",
				children: [
					"Chat goals (up to ",
					3,
					")"
				]
			}), /* @__PURE__ */ jsx("div", {
				className: "mt-1 flex flex-wrap gap-1",
				"data-testid": "goal-picker",
				children: CHAT_GOALS.map((g) => {
					const on = goals.includes(g);
					return /* @__PURE__ */ jsx("button", {
						type: "button",
						"aria-pressed": on,
						"data-testid": "goal-chip",
						disabled: !on && goals.length >= 3,
						onClick: () => setGoals((cur) => on ? cur.filter((x) => x !== g) : [...cur, g].slice(0, 3)),
						className: `rounded-full px-3 py-1 text-xs disabled:opacity-40 ${on ? "bg-primary text-primary-fg" : "border border-border"}`,
						children: g
					}, g);
				})
			})] }),
			/* @__PURE__ */ jsxs("div", {
				className: "flex gap-3 rounded-2xl border border-border p-3",
				"data-testid": "meet-card-preview",
				children: [/* @__PURE__ */ jsx("div", {
					className: "size-20 shrink-0 overflow-hidden rounded-2xl",
					children: /* @__PURE__ */ jsx(Portrait, {
						name: firstName || "You",
						photo: p.photo_data ?? null
					})
				}), /* @__PURE__ */ jsxs("div", {
					className: "min-w-0",
					children: [
						/* @__PURE__ */ jsxs("p", {
							className: "font-medium",
							children: [maskName(firstName || "You"), p.age ? `, ${ageRange(p.age)}` : ""]
						}),
						aboutPublic && about ? /* @__PURE__ */ jsx("p", {
							className: "mt-1 line-clamp-3 text-sm text-muted",
							children: maskText(about).text
						}) : null,
						goals.length ? /* @__PURE__ */ jsx("p", {
							className: "mt-1 text-xs text-gold",
							children: goals.join(" · ")
						}) : null,
						/* @__PURE__ */ jsx("p", {
							className: "mt-1 text-xs text-muted",
							children: "~ km away"
						})
					]
				})]
			}),
			msg ? /* @__PURE__ */ jsx("p", {
				className: "text-xs text-primary",
				"data-testid": "card-msg",
				children: msg
			}) : null,
			/* @__PURE__ */ jsxs("div", {
				className: "flex justify-end gap-2",
				children: [onBack ? /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-5 py-2 text-sm text-fg",
					onClick: onBack,
					children: "Back"
				}) : null, /* @__PURE__ */ jsx("button", {
					type: "button",
					"data-testid": saveTestId,
					disabled: busy,
					onClick: () => void save(),
					className: "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50",
					children: saveLabel
				})]
			})
		]
	});
}
//#endregion
export { RulesConfirm as i, MeetNewPeopleFlow as n, PublicCardEditor as r, LeaveMeetConfirm as t };
