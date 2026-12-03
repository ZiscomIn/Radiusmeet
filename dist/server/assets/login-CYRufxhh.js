import { P as getSessionUserId } from "./local-store-ZgH3fqua.js";
import { U as signUp, V as signIn, ft as isFirebaseConfigured } from "./local-api-ppDU_eVz.js";
import { useState } from "react";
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
		children: [/* @__PURE__ */ jsxs("div", {
			className: "relative",
			children: [/* @__PURE__ */ jsx("p", {
				className: "font-display text-5xl text-fg",
				children: "RadiusMeet"
			}), /* @__PURE__ */ jsx("p", {
				className: "mt-2 max-w-xs text-muted",
				children: isFirebaseConfigured() ? "Your account is saved online. Sign in on any phone to get your profile and credits back." : "Account stays on this phone only. Uninstall the app and your profile is gone — you’ll set up again."
			})]
		}), /* @__PURE__ */ jsxs("form", {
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
		})]
	});
}
//#endregion
export { Login as component };
