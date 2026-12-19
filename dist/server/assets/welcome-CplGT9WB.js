import { b as getFirebaseDb, l as notifyContact, o as realCallUid } from "./contacts-remote-C-JXJlkX.js";
import { C as contactPairId, V as getProfile, Y as isBlockedEitherWay, zt as putContactLink } from "./local-store-BzWQ087i.js";
import { A as getContacts, V as openContactChat } from "./local-api-DyOqF7My.js";
import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
//#region src/components/welcome.tsx
var button = "rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg disabled:opacity-60";
function WelcomeSettings({ name }) {
	const [value, setValue] = useState({
		enabled: true,
		audience: "all",
		target: ""
	});
	const [note, setNote] = useState("");
	const [ready, setReady] = useState(false);
	useEffect(() => {
		const db = getFirebaseDb();
		if (!db) return setNote("Sign in with Firebase to manage the welcome.");
		getDoc(doc(db, "settings/welcome")).then((s) => {
			if (s.exists()) setValue(s.data());
			setReady(true);
		}).catch(() => setNote("Couldn't load welcome settings."));
	}, []);
	async function save() {
		setReady(false);
		try {
			const db = getFirebaseDb();
			const target = await realCallUid();
			if (!target) return setNote("Sign in again to save your welcome.");
			await setDoc(doc(db, "settings/welcome"), {
				...value,
				target
			});
			setValue({
				...value,
				target
			});
			setNote(value.enabled ? "Welcome enabled for this profile." : "Welcome turned off.");
		} catch {
			setNote("Couldn't save. Check your account and connection.");
		} finally {
			setReady(true);
		}
	}
	return /* @__PURE__ */ jsxs("fieldset", {
		disabled: !ready,
		className: "my-4 space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm",
		children: [
			/* @__PURE__ */ jsx("legend", {
				className: "px-1 text-lg font-medium",
				children: "Personal welcome"
			}),
			/* @__PURE__ */ jsxs("p", { children: [
				"People who accept will see your contact profile and chat with ",
				/* @__PURE__ */ jsx("strong", { children: name }),
				" for free in Contacts. Support queries stay in Admin."
			] }),
			/* @__PURE__ */ jsxs("label", {
				className: "flex gap-2",
				children: [
					/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						checked: value.enabled,
						onChange: (e) => setValue({
							...value,
							enabled: e.target.checked
						})
					}),
					" ",
					"Show welcome"
				]
			}),
			/* @__PURE__ */ jsxs("select", {
				"aria-label": "Welcome audience",
				className: "mr-2 rounded-xl bg-surface p-2",
				value: value.audience,
				onChange: (e) => setValue({
					...value,
					audience: e.target.value
				}),
				children: [
					/* @__PURE__ */ jsx("option", {
						value: "all",
						children: "Everyone"
					}),
					/* @__PURE__ */ jsx("option", {
						value: "woman",
						children: "Women only"
					}),
					/* @__PURE__ */ jsx("option", {
						value: "man",
						children: "Men only"
					})
				]
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: button,
				onClick: () => void save(),
				children: "Save welcome"
			}),
			/* @__PURE__ */ jsx("p", {
				role: "status",
				children: note
			})
		]
	});
}
function WelcomeCard() {
	const [target, setTarget] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");
	const navigate = useNavigate();
	const qc = useQueryClient();
	const me = getProfile();
	const key = "welcome-dismissed:" + me?.userId;
	useEffect(() => {
		const db = getFirebaseDb();
		if (!db || !me || localStorage.getItem(key)) return;
		let stop = () => {};
		let disposed = false;
		realCallUid().then((uid) => {
			if (!uid || disposed) return;
			stop = onSnapshot(doc(db, "settings/welcome"), (snap) => {
				const w = snap.data();
				setTarget(w?.enabled && uid !== w.target && !isBlockedEitherWay(w.target) && (w.audience === "all" || w.audience === me.gender) && !localStorage.getItem(key) ? w.target : "");
			}, () => setTarget(""));
		});
		return () => {
			disposed = true;
			stop();
		};
	}, [key, me?.gender]);
	const contacts = useQuery({
		queryKey: ["contacts"],
		queryFn: () => getContacts()
	}).data;
	function dismiss() {
		localStorage.setItem(key, "1");
		setTarget("");
	}
	async function connect() {
		setBusy(true);
		try {
			const uid = await realCallUid();
			if (!uid || !me || isBlockedEitherWay(target)) throw Error();
			const id = contactPairId(uid, target);
			const link = {
				members: [uid, target].sort(),
				from: uid,
				to: target,
				fromName: me.displayName.slice(0, 60),
				status: "accepted",
				createdAt: Date.now()
			};
			await setDoc(doc(getFirebaseDb(), "contactLinks", id), {
				...link,
				via: "welcome",
				updatedAt: link.createdAt
			});
			notifyContact(id);
			putContactLink({
				...link,
				id,
				toName: "Indrjeet",
				remote: true
			});
			const result = await openContactChat({ data: { peerId: target } });
			qc.invalidateQueries({ queryKey: ["contacts"] });
			if (!result.ok) throw Error();
			dismiss();
			await navigate({
				to: "/chats/$id",
				params: { id: result.conversationId }
			});
		} catch {
			setError("Couldn't open chat. Check your connection or refresh Contacts.");
		} finally {
			setBusy(false);
		}
	}
	if (!target || !me || !contacts || contacts.contacts.some((c) => c.peerId === target) || [...contacts.incoming, ...contacts.outgoing].some((c) => c.id === contactPairId(me.userId, target))) return null;
	return /* @__PURE__ */ jsxs("section", {
		className: "mt-4 rounded-3xl border border-primary/25 bg-primary/5 p-5",
		children: [
			/* @__PURE__ */ jsx("h2", {
				className: "font-display text-xl",
				children: "Welcome to Radius Meet 👋"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "my-2 text-sm leading-relaxed",
				children: "I'm Indrjeet. I built Radius Meet, a chat app, and I'd like to hear from you."
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mb-4 text-xs text-muted",
				children: "Chat for free as friends. You'll both see each other's contact profiles."
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex flex-wrap gap-2",
				children: [/* @__PURE__ */ jsx("button", {
					className: button,
					disabled: busy,
					onClick: () => void connect(),
					children: busy ? "Opening..." : "Add friend & message"
				}), /* @__PURE__ */ jsx("button", {
					className: "px-3 text-sm",
					disabled: busy,
					onClick: dismiss,
					children: "No thanks"
				})]
			}),
			error && /* @__PURE__ */ jsx("p", {
				role: "alert",
				children: error
			})
		]
	});
}
//#endregion
export { WelcomeSettings as n, WelcomeCard as t };
