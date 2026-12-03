import { P as getSessionUserId } from "./local-store-B-Vcg-3l.js";
import { F as requestPasswordReset, L as resetCooldownLeft, Y as signUp, q as signIn, vt as isFirebaseConfigured } from "./local-api-CEqco0wg.js";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
//#region src/routes/login.tsx?tsr-split=component
function Login() {
	const navigate = useNavigate();
	const [mode, setMode] = useState("up");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState(null);
	const [busy, setBusy] = useState(false);
	const [forgot, setForgot] = useState(false);
	if (getSessionUserId()) return /* @__PURE__ */ jsx(Navigate, { to: "/discover" });
	async function onSubmit(e) {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const res = mode === "up" ? await signUp(email, password) : await signIn(email, password);
			if (!res.ok) {
				setError(res.error);
				return;
			}
			navigate({ to: "/discover" });
		} finally {
			setBusy(false);
		}
	}
	return /* @__PURE__ */ jsxs("main", {
		className: "relative mx-auto max-w-lg bg-bg px-6 pt-14 pb-10",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "relative",
				children: [/* @__PURE__ */ jsx("p", {
					className: "font-display text-5xl text-fg",
					children: "RadiusMeet"
				}), /* @__PURE__ */ jsx("p", {
					className: "mt-2 max-w-xs text-muted",
					children: isFirebaseConfigured() ? "Your account is saved online. Sign in on any phone to get your profile and credits back." : "Account stays on this phone only. Uninstall the app and your profile is gone — you’ll set up again."
				})]
			}),
			/* @__PURE__ */ jsxs("form", {
				className: "relative mt-8 space-y-3",
				onSubmit,
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "flex gap-2",
						children: [/* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setMode("up"),
							className: `flex-1 rounded-full py-2 text-sm ${mode === "up" ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: "Create account"
						}), /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setMode("in"),
							className: `flex-1 rounded-full py-2 text-sm ${mode === "in" ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: "Sign in"
						})]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Email"
						}), /* @__PURE__ */ jsx("input", {
							type: "email",
							required: true,
							autoComplete: "email",
							value: email,
							onChange: (e) => setEmail(e.target.value),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Password"
						}), /* @__PURE__ */ jsx("input", {
							type: "password",
							required: true,
							minLength: 4,
							autoComplete: mode === "up" ? "new-password" : "current-password",
							value: password,
							onChange: (e) => setPassword(e.target.value),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					error ? /* @__PURE__ */ jsx("p", {
						className: "text-sm text-primary",
						children: error
					}) : null,
					mode === "in" ? /* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "forgot-open",
						onClick: () => setForgot(true),
						className: "block text-sm text-muted underline",
						children: "Forgot password?"
					}) : null,
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						disabled: busy,
						className: "w-full rounded-full bg-primary py-3 font-semibold text-primary-fg",
						children: busy ? "Please wait…" : mode === "up" ? "Create on this phone" : "Sign in on this phone"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-xs text-muted",
						children: isFirebaseConfigured() ? "Live profiles: Firebase is configured. Your profile can appear to others in your area." : "Firebase not configured yet — account stays on this phone. After download, paste Firebase keys in src/lib/firebase.ts to enable live users."
					})
				]
			}),
			forgot ? /* @__PURE__ */ jsx(ForgotPassword, {
				initialEmail: email,
				onClose: () => setForgot(false)
			}) : null
		]
	});
}
/** Task 47: "Forgot password?" panel. Neutral success message, clear errors, 60 s cooldown. */
function ForgotPassword({ initialEmail, onClose }) {
	const online = isFirebaseConfigured();
	const [email, setEmail] = useState(initialEmail);
	const [busy, setBusy] = useState(false);
	const [msg, setMsg] = useState(null);
	const [left, setLeft] = useState(() => resetCooldownLeft());
	useEffect(() => {
		if (left <= 0) return;
		const t = setTimeout(() => setLeft(resetCooldownLeft()), 1e3);
		return () => clearTimeout(t);
	}, [left]);
	async function onSend(e) {
		e.preventDefault();
		setBusy(true);
		setMsg(null);
		try {
			const r = await requestPasswordReset(email);
			setMsg(r.ok ? {
				ok: true,
				text: r.message
			} : {
				ok: false,
				text: r.error
			});
		} finally {
			setBusy(false);
			setLeft(resetCooldownLeft());
		}
	}
	return /* @__PURE__ */ jsxs("section", {
		"data-testid": "forgot-panel",
		className: "relative mt-6 space-y-3 rounded-2xl border border-border bg-surface p-4",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "font-semibold text-fg",
				children: "Reset your password"
			}),
			!online ? /* @__PURE__ */ jsx("p", {
				"data-testid": "forgot-local-note",
				className: "text-sm text-muted",
				children: "Password reset needs the online account. This account is stored on this phone only, so it can't be reset by email."
			}) : /* @__PURE__ */ jsxs("form", {
				className: "space-y-3",
				onSubmit: onSend,
				noValidate: true,
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-sm text-muted",
						children: "Enter your account email and we'll send you a link to set a new password."
					}),
					/* @__PURE__ */ jsx("input", {
						type: "email",
						"data-testid": "forgot-email",
						autoComplete: "email",
						"aria-label": "Email for password reset",
						value: email,
						onChange: (e) => setEmail(e.target.value),
						className: "w-full rounded-2xl border border-border bg-bg px-4 py-3"
					}),
					msg ? /* @__PURE__ */ jsx("p", {
						"data-testid": "forgot-msg",
						role: "status",
						className: `text-sm ${msg.ok ? "text-fg" : "text-primary"}`,
						children: msg.text
					}) : null,
					/* @__PURE__ */ jsx("button", {
						type: "submit",
						"data-testid": "forgot-send",
						disabled: busy || left > 0,
						className: "w-full rounded-full bg-primary py-3 font-semibold text-primary-fg disabled:opacity-50",
						children: busy ? "Sending…" : left > 0 ? `Send again in ${left} s` : "Send reset link"
					})
				]
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				onClick: onClose,
				className: "text-sm text-muted underline",
				children: "Back to sign in"
			})
		]
	});
}
//#endregion
export { Login as component };
