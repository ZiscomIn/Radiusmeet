import { o as getThemeChoice, s as setThemeChoice } from "./router-BU_9nqRH.js";
import { C as setStrangerNotify, T as sentence, a as parseShareCode, b as getStrangerNotify, d as shareText, f as getFeedbackSettings, h as setVibrateOn, i as getMyShare, l as saveQrImage, m as setSoundOn, s as resetShareLink, t as AppGate, u as setShareEnabled, v as getPhoneNotify } from "./app-gate-m4qOG_Ec.js";
import { C as deleteMyPhoto, Et as isBackendConfigured, Ft as USER_STATUSES, H as preloadPhotoCheck, M as getMe, S as convertEarnings, Y as requestWithdraw, bt as syncRemoteEarnings, dt as setMyStatus, et as saveSelfie, ft as setPhotoShown, gt as signOutAll, j as getLocationSettings, lt as setLocationSettings, mt as setSearchAround, o as addMyPhoto, ut as setMainPhoto, x as contactSupport, y as badgeChip, z as listMySupport } from "./local-api-BPnZEX3S.js";
import { Cn as BATCH3, It as photoId } from "./local-store-BzWQ087i.js";
import { a as DELETE_REMOVES, i as DELETE_KEEPS, s as ownerDetailsMissing, t as LegalLinks } from "./legal-page-BrXClzMo.js";
import { t as deleteMyAccount } from "./account-delete-D2cGGw_N.js";
import { t as Portrait } from "./portrait-D61C1iI6.js";
import { r as PublicCardEditor } from "./meet-new-people-C1apULJX.js";
import { t as SelfieCapture } from "./selfie-capture-5xjY8a1E.js";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import jsQR from "jsqr";
//#region src/components/share-profile.tsx
/** Task 46: share my profile (link + QR) and scan someone else's QR. */
function ShareProfileBox() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["my-share"],
		queryFn: () => getMyShare()
	});
	const [msg, setMsg] = useState(null);
	const [qr, setQr] = useState(null);
	const [showQr, setShowQr] = useState(false);
	const s = q.data;
	const toggle = useMutation({
		mutationFn: (on) => setShareEnabled(on),
		onMutate: async () => {
			await qc.cancelQueries({ queryKey: ["my-share"] });
		},
		onSettled: () => void qc.invalidateQueries({ queryKey: ["my-share"] }),
		onSuccess: (r) => {
			qc.setQueryData(["my-share"], r);
			setMsg(r.enabled ? "Sharing is on." : "Sharing is off. Your old link no longer works.");
		},
		onError: (e) => setMsg(e instanceof Error ? e.message : "Could not save.")
	});
	const reset = useMutation({
		mutationFn: () => resetShareLink(),
		onSuccess: (r) => {
			qc.setQueryData(["my-share"], r);
			setMsg("New link made. The old link and QR code no longer work.");
		},
		onError: (e) => setMsg(e instanceof Error ? e.message : "Could not reset.")
	});
	useEffect(() => {
		if (!s?.url) {
			setQr(null);
			return;
		}
		QRCode.toDataURL(s.url, {
			width: 512,
			margin: 2
		}).then(setQr);
	}, [s?.url]);
	if (!s) return null;
	const text = s.url ? `Meet me on RadiusMeet: ${s.url}` : "";
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-6 rounded-2xl border border-border p-4",
		"data-testid": "share-profile",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				children: "Share my profile"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: ["A link and QR code that open your profile in RadiusMeet. It shows your name, photos, bio and hobbies only: never your distance, area, age, email or phone.", s.womanDefaultOff ? " Off until you turn it on." : ""]
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "mt-3 flex items-center gap-2 text-sm",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "share-toggle",
					checked: s.enabled,
					disabled: toggle.isPending || q.isFetching,
					onChange: (e) => toggle.mutate(e.target.checked)
				}), "Let people open my profile from a link"]
			}),
			s.enabled && s.url ? /* @__PURE__ */ jsxs(Fragment, { children: [
				/* @__PURE__ */ jsx("p", {
					className: "mt-3 break-all rounded-xl bg-surface px-3 py-2 text-xs",
					"data-testid": "share-url",
					children: s.url
				}),
				/* @__PURE__ */ jsxs("div", {
					className: "mt-3 grid grid-cols-2 gap-2",
					children: [
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg",
							onClick: () => void shareText(text).then((how) => setMsg(how === "copied" ? "Link copied." : null)),
							children: "Share link"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full border border-border px-3 py-1.5 text-xs",
							onClick: () => void navigator.clipboard?.writeText(s.url).then(() => setMsg("Link copied."), () => setMsg(s.url)),
							children: "Copy"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full border border-border px-3 py-1.5 text-xs",
							onClick: () => setShowQr((v) => !v),
							children: showQr ? "Hide QR code" : "QR code"
						}),
						/* @__PURE__ */ jsx("button", {
							type: "button",
							className: "rounded-full border border-border px-3 py-1.5 text-xs",
							disabled: reset.isPending,
							onClick: () => {
								if (confirm("Make a new link? Anyone with the old link or QR code can no longer open your profile.")) reset.mutate();
							},
							children: "Reset link"
						})
					]
				}),
				showQr && qr ? /* @__PURE__ */ jsxs("div", {
					className: "mt-3 flex flex-col items-center gap-2",
					children: [/* @__PURE__ */ jsx("img", {
						src: qr,
						alt: "QR code for my profile link",
						"data-testid": "share-qr",
						className: "h-48 w-48 rounded-xl bg-white p-2"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-3 py-1.5 text-xs",
						onClick: () => setMsg(saveQrImage(qr, `radiusmeet-${s.code}.png`)),
						children: "Save QR code"
					})]
				}) : null
			] }) : null,
			/* @__PURE__ */ jsx(ScanQr, { onMessage: setMsg }),
			msg ? /* @__PURE__ */ jsx("p", {
				className: "mt-2 text-xs text-muted",
				"data-testid": "share-msg",
				children: msg
			}) : null
		]
	});
}
function decodeImageData(img) {
	return jsQR(img.data, img.width, img.height)?.data ?? null;
}
/** Scan a RadiusMeet QR code with the camera, or pick a saved QR image. */
function ScanQr({ onMessage }) {
	const navigate = useNavigate();
	const [scanning, setScanning] = useState(false);
	const video = useRef(null);
	const file = useRef(null);
	const found = (text) => {
		const code = parseShareCode(text);
		if (!code) {
			onMessage(text ? "That QR code is not a RadiusMeet profile link." : "No QR code found.");
			return false;
		}
		setScanning(false);
		navigate({
			to: "/p/$code",
			params: { code }
		});
		return true;
	};
	useEffect(() => {
		if (!scanning) return;
		let stream = null;
		let stop = false;
		const canvas = document.createElement("canvas");
		(async () => {
			try {
				stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
			} catch {
				onMessage("Camera not available. Pick a QR image instead.");
				setScanning(false);
				return;
			}
			const v = video.current;
			if (!v || stop) return;
			v.srcObject = stream;
			await v.play().catch(() => {});
			const tick = () => {
				if (stop) return;
				if (v.videoWidth) {
					canvas.width = v.videoWidth;
					canvas.height = v.videoHeight;
					const c = canvas.getContext("2d", { willReadFrequently: true });
					c.drawImage(v, 0, 0);
					const text = decodeImageData(c.getImageData(0, 0, canvas.width, canvas.height));
					if (text && parseShareCode(text)) {
						found(text);
						return;
					}
				}
				setTimeout(tick, 250);
			};
			tick();
		})();
		return () => {
			stop = true;
			stream?.getTracks().forEach((t) => t.stop());
		};
	}, [scanning]);
	const fromFile = async (f) => {
		const url = URL.createObjectURL(f);
		try {
			const img = new Image();
			await new Promise((res, rej) => {
				img.onload = res;
				img.onerror = rej;
				img.src = url;
			});
			const canvas = document.createElement("canvas");
			canvas.width = img.naturalWidth;
			canvas.height = img.naturalHeight;
			const c = canvas.getContext("2d");
			c.drawImage(img, 0, 0);
			found(decodeImageData(c.getImageData(0, 0, canvas.width, canvas.height)));
		} catch {
			onMessage("Could not read that image.");
		} finally {
			URL.revokeObjectURL(url);
		}
	};
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 border-t border-border pt-3",
		children: [/* @__PURE__ */ jsxs("div", {
			className: "flex flex-wrap gap-2",
			children: [
				/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1.5 text-xs",
					onClick: () => setScanning((v) => !v),
					children: scanning ? "Stop scanning" : "Scan a QR code"
				}),
				/* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1.5 text-xs",
					onClick: () => file.current?.click(),
					children: "Open a QR image"
				}),
				/* @__PURE__ */ jsx("input", {
					ref: file,
					type: "file",
					accept: "image/*",
					className: "hidden",
					"data-testid": "scan-file",
					onChange: (e) => {
						const f = e.target.files?.[0];
						if (f) fromFile(f);
						e.target.value = "";
					}
				})
			]
		}), scanning ? /* @__PURE__ */ jsx("video", {
			ref: video,
			muted: true,
			playsInline: true,
			className: "mt-3 w-full rounded-xl",
			"data-testid": "scan-video"
		}) : null]
	});
}
//#endregion
//#region src/components/delete-account.tsx
/** Task 100: You → Settings → Delete my account (Google Play account deletion requirement). */
function DeleteAccountBox() {
	const qc = useQueryClient();
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const [password, setPassword] = useState("");
	const [busy, setBusy] = useState(false);
	const [err, setErr] = useState(null);
	const [relogin, setRelogin] = useState(false);
	async function confirm() {
		setBusy(true);
		setErr(null);
		const r = await deleteMyAccount(password);
		setBusy(false);
		if (!r.ok) {
			setErr(r.error);
			setRelogin(Boolean(r.needsRecentLogin));
			return;
		}
		await signOutAll();
		qc.clear();
		navigate({ to: "/login" });
	}
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-6 border-t border-border pt-4",
		"data-testid": "settings-delete",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-xs text-muted",
			children: "Settings"
		}), !open ? /* @__PURE__ */ jsx("button", {
			type: "button",
			"data-testid": "delete-account",
			className: "mt-2 w-full rounded-full border border-red-500/50 px-4 py-2.5 text-sm font-medium text-red-500",
			onClick: () => setOpen(true),
			children: "Delete my account"
		}) : /* @__PURE__ */ jsxs("div", {
			className: "mt-2 rounded-2xl border border-red-500/60 bg-bg p-3 text-sm",
			"data-testid": "delete-confirm",
			children: [
				/* @__PURE__ */ jsx("p", {
					className: "font-medium text-red-500",
					children: "Delete your account for good?"
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2 text-xs text-muted",
					children: "This removes:"
				}),
				/* @__PURE__ */ jsx("ul", {
					className: "ml-4 list-disc text-xs",
					children: DELETE_REMOVES.map((t) => /* @__PURE__ */ jsx("li", { children: t }, t))
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2 text-xs text-muted",
					children: "We keep only:"
				}),
				/* @__PURE__ */ jsx("ul", {
					className: "ml-4 list-disc text-xs",
					children: DELETE_KEEPS.map((t) => /* @__PURE__ */ jsx("li", { children: t }, t))
				}),
				/* @__PURE__ */ jsx("p", {
					className: "mt-2 text-xs text-muted",
					children: "Anything left on our servers is removed within 30 days. This can't be undone."
				}),
				/* @__PURE__ */ jsx("input", {
					type: "password",
					"data-testid": "delete-password",
					autoComplete: "current-password",
					value: password,
					onChange: (e) => setPassword(e.target.value),
					placeholder: "Enter your password to confirm",
					className: "mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm"
				}),
				err ? /* @__PURE__ */ jsx("p", {
					className: "mt-2 text-xs text-red-500",
					"data-testid": "delete-error",
					children: err
				}) : null,
				relogin ? /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "mt-1 text-xs text-gold underline",
					onClick: () => void signOutAll().then(() => {
						qc.clear();
						navigate({ to: "/login" });
					}),
					children: "Sign out now"
				}) : null,
				/* @__PURE__ */ jsxs("div", {
					className: "mt-3 flex gap-2",
					children: [/* @__PURE__ */ jsx("button", {
						type: "button",
						"data-testid": "delete-confirm-btn",
						disabled: busy || !password,
						onClick: () => void confirm(),
						className: "rounded-full bg-red-600 px-4 py-1.5 text-sm text-white disabled:opacity-50",
						children: busy ? "Deleting…" : "Delete my account"
					}), /* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full border border-border px-4 py-1.5 text-sm",
						onClick: () => {
							setOpen(false);
							setPassword("");
							setErr(null);
						},
						children: "Cancel"
					})]
				})
			]
		})]
	});
}
//#endregion
//#region src/routes/me.tsx?tsr-split=component
/** Task 104: shrink a picked photo like setup does (square JPEG). */
async function shrinkPhoto(file) {
	const bmp = await createImageBitmap(file);
	const size = 400;
	const c = document.createElement("canvas");
	c.width = c.height = size;
	const ctx = c.getContext("2d");
	if (!ctx) throw new Error("Could not read this photo");
	const scale = Math.max(size / bmp.width, size / bmp.height);
	ctx.drawImage(bmp, (size - bmp.width * scale) / 2, (size - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale);
	return c.toDataURL("image/jpeg", .72);
}
/** Available / Looking to chat / Busy / Away (task 13). Shown to others in Discover and chat. */
function StatusPicker({ current }) {
	const qc = useQueryClient();
	const set = useMutation({
		mutationFn: (status) => setMyStatus({ data: { status } }),
		onSuccess: () => void qc.invalidateQueries({ queryKey: ["me"] })
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4",
		"data-testid": "status-picker",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-sm font-medium",
			children: "Your status"
		}), /* @__PURE__ */ jsx("div", {
			className: "mt-2 grid grid-cols-2 gap-2",
			children: USER_STATUSES.map((s) => /* @__PURE__ */ jsx("button", {
				type: "button",
				"aria-pressed": current === s.id,
				"data-status": s.id,
				disabled: set.isPending,
				onClick: () => set.mutate(s.id),
				className: current === s.id ? "truncate rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg" : "truncate rounded-full border border-border px-3 py-1.5 text-xs",
				children: s.label
			}, s.id))
		})]
	});
}
/** Task 37: location privacy (women) and travel mode (Silver+). */
function LocationBox() {
	const qc = useQueryClient();
	const q = useQuery({
		queryKey: ["location-settings"],
		queryFn: () => getLocationSettings()
	});
	const [msg, setMsg] = useState(null);
	const set = useMutation({
		mutationFn: (data) => setLocationSettings({ data }),
		onSuccess: async (r) => {
			setMsg(r.ok ? "Saved." : r.message);
			await qc.invalidateQueries({ queryKey: ["location-settings"] });
			await qc.invalidateQueries({ queryKey: ["discover"] });
		}
	});
	const [homeText, setHomeText] = useState(null);
	const around = useMutation({
		mutationFn: (data) => setSearchAround({ data }),
		onSuccess: async (r) => {
			setMsg(r.ok ? r.from === "home" ? `Searching around ${r.homeArea}.` : "Searching around your current location." : r.message);
			await qc.invalidateQueries({ queryKey: ["location-settings"] });
			await qc.invalidateQueries({ queryKey: ["discover"] });
		}
	});
	const s = q.data;
	if (!s) return null;
	const home = homeText ?? s.homeArea ?? "";
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4",
		"data-testid": "location-box",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				children: "Location"
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: [s.hasArea ? "Only a rounded ~1 km area is stored." : "Using the city you typed.", " Others see your city and a rounded distance, never your exact spot."]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-2 text-xs",
				"data-testid": "search-around",
				children: [
					/* @__PURE__ */ jsx("p", {
						className: "text-muted",
						children: "Search around"
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "mt-1 flex items-center gap-2",
						children: [/* @__PURE__ */ jsx("input", {
							type: "radio",
							name: "search-around",
							"data-testid": "search-around-current",
							checked: s.searchFrom === "current",
							disabled: around.isPending,
							onChange: () => around.mutate({ from: "current" })
						}), "My current location (rounded, updated while the app is open)"]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "mt-1 flex items-center gap-2",
						children: [/* @__PURE__ */ jsx("input", {
							type: "radio",
							name: "search-around",
							"data-testid": "search-around-home",
							checked: s.searchFrom === "home",
							disabled: around.isPending || !home.trim(),
							onChange: () => around.mutate({
								from: "home",
								homeArea: home
							})
						}), "My home area (for travellers and renters)"]
					}),
					/* @__PURE__ */ jsxs("div", {
						className: "mt-1 flex gap-2",
						children: [
							/* @__PURE__ */ jsx("input", {
								"data-testid": "home-area",
								list: "home-area-cities",
								value: home,
								placeholder: "City or area, e.g. Pune or a small town",
								onChange: (e) => setHomeText(e.target.value),
								className: "min-w-0 flex-1 rounded-2xl border border-border bg-bg px-3 py-2"
							}),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								"data-testid": "home-area-save",
								disabled: around.isPending || !home.trim(),
								onClick: () => around.mutate({
									from: "home",
									homeArea: home
								}),
								className: "rounded-full bg-primary px-3 py-1 text-primary-fg disabled:opacity-50",
								children: around.isPending ? "Finding…" : "Use"
							}),
							/* @__PURE__ */ jsx("datalist", {
								id: "home-area-cities",
								children: s.cities.map((c) => /* @__PURE__ */ jsx("option", { value: c }, c))
							})
						]
					})
				]
			}),
			s.isWoman ? /* @__PURE__ */ jsxs("div", {
				className: "mt-2 space-y-1 text-xs",
				children: [/* @__PURE__ */ jsxs("label", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						"data-testid": "hide-distance",
						checked: s.hideDistance,
						onChange: (e) => set.mutate({ hideDistance: e.target.checked })
					}), "Hide my distance (show my city only)"]
				}), /* @__PURE__ */ jsxs("label", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ jsx("input", {
						type: "checkbox",
						"data-testid": "hide-nearby",
						checked: s.hideNearby,
						onChange: (e) => set.mutate({ hideNearby: e.target.checked })
					}), "Don't show me to people within 2 km"]
				})]
			}) : null,
			/* @__PURE__ */ jsxs("label", {
				className: "mt-2 block text-xs",
				children: [/* @__PURE__ */ jsxs("span", {
					className: "text-muted",
					children: ["Travel mode ", s.canTravel ? "" : "(Silver badge and up)"]
				}), /* @__PURE__ */ jsxs("select", {
					"data-testid": "travel-city",
					disabled: !s.canTravel || set.isPending,
					value: s.travelCity ?? "",
					onChange: (e) => set.mutate({ travelCity: e.target.value || null }),
					className: "mt-1 block w-full rounded-2xl border border-border bg-bg px-3 py-2",
					children: [/* @__PURE__ */ jsx("option", {
						value: "",
						children: "Off (use my own area)"
					}), s.cities.map((c) => /* @__PURE__ */ jsx("option", {
						value: c,
						children: c
					}, c))]
				})]
			}),
			msg ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: msg
			}) : null
		]
	});
}
/** Task 110: "Dark mode" switch (saved on this phone). Light is the default. */
function ThemeBox() {
	const [t, setT] = useState(() => getThemeChoice());
	return /* @__PURE__ */ jsxs("label", {
		className: "mt-4 flex items-center justify-between gap-3 rounded-2xl border border-border p-3 text-sm",
		children: [/* @__PURE__ */ jsxs("span", { children: ["Dark mode", /* @__PURE__ */ jsx("span", {
			className: "block text-[11px] text-muted",
			children: "Saved on this phone."
		})] }), /* @__PURE__ */ jsx("input", {
			type: "checkbox",
			role: "switch",
			"data-testid": "theme-dark-switch",
			"aria-label": "Dark mode",
			checked: t === "dark",
			onChange: (e) => {
				const v = e.target.checked ? "dark" : "light";
				setThemeChoice(v);
				setT(v);
			},
			className: "size-5 accent-[var(--color-primary)]"
		})]
	});
}
/** Task 94: sound / vibrate for new messages and the opponent's game moves (saved on this phone). */
function SoundBox() {
	const [s, setS] = useState(() => getFeedbackSettings());
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 space-y-1 rounded-2xl border border-border p-3 text-sm",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Sounds (new messages, opponent's game moves)"
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "sound-on",
					checked: s.sound,
					onChange: (e) => {
						setSoundOn(e.target.checked);
						setS(getFeedbackSettings());
					}
				}), "Sound"]
			}),
			/* @__PURE__ */ jsxs("label", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ jsx("input", {
					type: "checkbox",
					"data-testid": "vibrate-on",
					checked: s.vibrate,
					onChange: (e) => {
						setVibrateOn(e.target.checked);
						setS(getFeedbackSettings());
					}
				}), "Vibrate"]
			})
		]
	});
}
/** Task 108: how new people (stranger world) notify me; contacts keep the Sound / Vibrate switches. */
function StrangerNotifyBox() {
	const [mode, setMode] = useState(() => getStrangerNotify());
	const [push, setPush] = useState(() => getPhoneNotify());
	const [note, setNote] = useState(null);
	const opt = (id, label) => /* @__PURE__ */ jsxs("label", {
		className: "flex items-center gap-2",
		children: [/* @__PURE__ */ jsx("input", {
			type: "radio",
			name: "stranger-notify",
			"data-testid": `stranger-notify-${id}`,
			checked: mode === id,
			onChange: () => {
				setStrangerNotify(id);
				setMode(id);
			}
		}), label]
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 space-y-1 rounded-2xl border border-border p-3 text-sm",
		"data-testid": "stranger-notify",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "New people (Find new people)"
			}),
			opt("badge", "Badge only (no sound)"),
			opt("loud", "Loud: sound and/or vibration (uses the switches above)"),
			/* @__PURE__ */ jsx("p", {
				className: "text-[11px] text-muted",
				children: "On the Chats home, new people only ever show as a number on the Find friends button."
			}),
			null,
			note ? /* @__PURE__ */ jsx("p", {
				className: "text-[11px] text-gold",
				children: note
			}) : null
		]
	});
}
function SupportBox() {
	const qc = useQueryClient();
	const [body, setBody] = useState("");
	const [note, setNote] = useState(null);
	const thread = useQuery({
		queryKey: ["my-support"],
		queryFn: () => listMySupport()
	});
	const send = useMutation({
		mutationFn: () => contactSupport({ data: { body } }),
		onSuccess: (res) => {
			setNote(res.message ?? (res.ok ? "Sent" : "Failed"));
			if (res.ok) setBody("");
			qc.invalidateQueries({ queryKey: ["my-support"] });
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-border bg-bg p-3",
		children: [
			/* @__PURE__ */ jsx("p", {
				className: "text-sm font-medium",
				"data-testid": "report-problem",
				children: "Report a problem"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "text-xs text-muted",
				children: "Questions, complaints and grievances (including content or accounts you want removed). You get an instant answer for common questions; a person replies within 7 days."
			}),
			thread.data?.length ? /* @__PURE__ */ jsx("ul", {
				className: "mt-2 max-h-48 space-y-1 overflow-y-auto",
				"data-testid": "support-thread",
				children: thread.data.map((m) => /* @__PURE__ */ jsxs("li", {
					className: m.fromAdmin ? "rounded-xl bg-surface px-2 py-1 text-xs" : "rounded-xl px-2 py-1 text-right text-xs",
					children: [m.fromAdmin ? /* @__PURE__ */ jsx("span", {
						className: "text-gold",
						children: m.auto ? "Auto-answer: " : "Support: "
					}) : null, /* @__PURE__ */ jsx("span", {
						className: "whitespace-pre-line",
						children: m.body
					})]
				}, m.id))
			}) : null,
			/* @__PURE__ */ jsx("textarea", {
				value: body,
				onChange: (e) => setBody(e.target.value),
				rows: 2,
				className: "mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm",
				placeholder: "Issue or question…"
			}),
			/* @__PURE__ */ jsx("button", {
				type: "button",
				className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
				disabled: send.isPending || !body.trim(),
				onClick: () => send.mutate(),
				children: "Send to support"
			}),
			note ? /* @__PURE__ */ jsx("p", {
				className: "mt-1 text-xs text-muted",
				children: note
			}) : null
		]
	});
}
function Me() {
	const qc = useQueryClient();
	const me = useQuery({
		queryKey: ["me"],
		queryFn: () => getMe()
	});
	const [msg, setMsg] = useState(null);
	const p = me.data?.profile;
	const w = me.data?.wallet;
	const savedPhotos = p ? p.photos?.length ? p.photos : p.photo_data ? [p.photo_data] : [] : [];
	const [photoBusy, setPhotoBusy] = useState(false);
	const [mainPending, setMainPending] = useState(null);
	const pendingIdx = mainPending ? savedPhotos.findIndex((x) => photoId(x) === mainPending) : -1;
	const allPhotos = pendingIdx > 0 ? [
		savedPhotos[pendingIdx],
		savedPhotos[0],
		...savedPhotos.filter((_, k) => k !== 0 && k !== pendingIdx)
	] : savedPhotos;
	useEffect(() => {
		preloadPhotoCheck();
	}, []);
	const [photoMsg, setPhotoMsg] = useState(null);
	const [confirmDel, setConfirmDel] = useState(null);
	async function photoAction(fn) {
		setPhotoBusy(true);
		setPhotoMsg(null);
		try {
			await fn();
			setConfirmDel(null);
		} catch (e) {
			setPhotoMsg(e.message);
		} finally {
			setPhotoBusy(false);
			await qc.invalidateQueries({ queryKey: ["me"] });
			qc.invalidateQueries({ queryKey: ["discover"] });
		}
	}
	useMutation({
		mutationFn: () => requestWithdraw(),
		onSuccess: (res) => {
			setMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "px-5",
		children: [/* @__PURE__ */ jsx("h1", {
			className: "font-display text-3xl",
			children: "You"
		}), p ? /* @__PURE__ */ jsxs("div", {
			className: "mt-6 overflow-hidden rounded-3xl border border-border bg-surface",
			children: [
				/* @__PURE__ */ jsxs("div", {
					className: "grid grid-cols-3 gap-1",
					children: [
						allPhotos.map((src, i) => {
							const id = photoId(src);
							const hidden = i > 0 && (pendingIdx > 0 && i === 1 ? true : !(p.shown_photos ?? []).includes(id));
							return /* @__PURE__ */ jsxs("div", {
								className: "flex flex-col",
								"data-testid": "me-photo-cell",
								children: [/* @__PURE__ */ jsxs("button", {
									type: "button",
									className: "relative aspect-[3/4] w-full overflow-hidden",
									"data-testid": "me-photo",
									"data-photo-id": id,
									"data-hidden": hidden ? "1" : "0",
									disabled: i === 0,
									"aria-label": i === 0 ? "Main photo, always visible" : hidden ? "Hidden photo, tap to show" : "Visible photo, tap to hide",
									onClick: async () => {
										if (i === 0) return;
										await setPhotoShown({ data: {
											id,
											shown: hidden
										} });
										qc.invalidateQueries({ queryKey: ["me"] });
									},
									children: [
										/* @__PURE__ */ jsx(Portrait, {
											name: p.display_name,
											photo: src
										}),
										hidden ? /* @__PURE__ */ jsxs(Fragment, { children: [/* @__PURE__ */ jsx("span", { className: "absolute inset-0 bg-black/55" }), /* @__PURE__ */ jsx("span", {
											"data-testid": "me-photo-hidden",
											className: "absolute top-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white",
											children: "🔒 Hidden"
										})] }) : null,
										i === 0 ? /* @__PURE__ */ jsx("span", {
											className: "absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white",
											"data-testid": "me-photo-main-badge",
											children: pendingIdx > 0 ? "Saving…" : "Main photo"
										}) : null,
										(p.pending_photos ?? []).includes(id) ? /* @__PURE__ */ jsx("span", {
											"data-testid": "me-photo-pending",
											className: "absolute top-2 left-2 rounded-full bg-gold px-2 py-0.5 text-[10px] text-black",
											children: "In review"
										}) : null
									]
								}), i > 0 ? confirmDel === id ? /* @__PURE__ */ jsxs("div", {
									className: "flex gap-1 p-1",
									"data-testid": "me-photo-confirm",
									children: [/* @__PURE__ */ jsx("button", {
										type: "button",
										"data-testid": "me-photo-delete-yes",
										disabled: photoBusy,
										onClick: () => void photoAction(() => deleteMyPhoto({ data: { id } })),
										className: "flex-1 rounded-full border border-border px-1 py-1 text-[11px] text-primary",
										children: "Delete"
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										"data-testid": "me-photo-delete-no",
										onClick: () => setConfirmDel(null),
										className: "flex-1 rounded-full border border-border px-1 py-1 text-[11px]",
										children: "Keep"
									})]
								}) : /* @__PURE__ */ jsxs("div", {
									className: "flex gap-1 p-1",
									children: [/* @__PURE__ */ jsx("button", {
										type: "button",
										"data-testid": "me-photo-main",
										disabled: photoBusy,
										onClick: () => {
											setMainPending(id);
											photoAction(() => setMainPhoto({ data: { id } })).finally(() => setMainPending(null));
										},
										className: "flex-1 truncate rounded-full border border-border px-1 py-1 text-[11px]",
										children: "Set as main"
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										"data-testid": "me-photo-delete",
										"aria-label": "Delete photo",
										disabled: photoBusy,
										onClick: () => {
											setPhotoMsg(null);
											if (allPhotos.length <= 3) setPhotoMsg("Keep at least 3 photos. Add a new one first.");
											else setConfirmDel(id);
										},
										className: "rounded-full border border-border px-2 py-1 text-[11px]",
										children: "🗑"
									})]
								}) : null]
							}, id + i);
						}),
						allPhotos.length > 0 && allPhotos.length < 5 ? /* @__PURE__ */ jsxs("label", {
							"data-testid": "me-photo-add",
							className: "flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-xs text-muted hover:border-gold",
							children: [
								/* @__PURE__ */ jsx("span", {
									className: "text-2xl",
									children: "+"
								}),
								photoBusy ? "Checking…" : "Add photo",
								/* @__PURE__ */ jsx("input", {
									type: "file",
									accept: "image/*",
									className: "hidden",
									"data-testid": "me-photo-input",
									disabled: photoBusy,
									onChange: (e) => {
										const f = e.target.files?.[0];
										e.target.value = "";
										if (f) photoAction(async () => addMyPhoto({ data: { data: await shrinkPhoto(f) } }));
									}
								})
							]
						}) : null,
						!p.photos?.length && !p.photo_data ? /* @__PURE__ */ jsx("div", {
							className: "col-span-3 h-56 w-full",
							children: /* @__PURE__ */ jsx(Portrait, {
								name: p.display_name,
								photo: null
							})
						}) : null
					]
				}),
				photoMsg ? /* @__PURE__ */ jsx("p", {
					"data-testid": "me-photo-msg",
					className: "border-t border-border px-5 py-2 text-xs text-primary",
					children: photoMsg
				}) : null,
				(p.photos?.length ?? 0) > 1 ? /* @__PURE__ */ jsx("p", {
					className: "border-t border-border px-5 py-2 text-xs text-muted",
					children: "Tap a photo to hide or show it. Hidden photos can still be shared with one person from their chat profile."
				}) : null,
				/* @__PURE__ */ jsxs("div", {
					className: "p-5",
					children: [
						/* @__PURE__ */ jsxs("p", {
							className: "text-xl font-medium",
							children: [
								p.display_name,
								", ",
								p.age,
								p.is_admin ? /* @__PURE__ */ jsx("span", {
									className: "ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold",
									children: "Admin"
								}) : badgeChip(p.badge, p.star) ? /* @__PURE__ */ jsx("span", {
									"data-testid": "my-badge",
									className: "ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold",
									children: badgeChip(p.badge, p.star)
								}) : null,
								p.founding_member != null ? /* @__PURE__ */ jsx("span", {
									"data-testid": "founding-badge",
									title: `Founding member #${p.founding_member}`,
									className: "ml-2 rounded-full border border-gold/60 px-2 py-0.5 text-xs text-gold",
									children: "🌱 Founding"
								}) : null
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "text-muted",
							children: [
								sentence(p.gender),
								" looking for ",
								p.seeking
							]
						}),
						/* @__PURE__ */ jsxs("p", {
							className: "mt-1 text-sm text-muted",
							children: [
								p.email,
								" · ",
								p.phone
							]
						}),
						p.area ? /* @__PURE__ */ jsxs("p", {
							className: "mt-2 text-sm text-gold",
							children: [p.area, p.search_radius_km ? ` · within ${p.search_radius_km} km` : ""]
						}) : null,
						p.hobbies?.length ? /* @__PURE__ */ jsxs("p", {
							className: "mt-2 text-xs text-muted",
							children: ["Hobbies: ", p.hobbies.join(", ")]
						}) : null,
						/* @__PURE__ */ jsxs("p", {
							className: "mt-1 text-xs text-muted",
							children: [
								"Smoke: ",
								sentence(p.smoke).toLowerCase(),
								" · Drink: ",
								sentence(p.drink).toLowerCase()
							]
						}),
						/* @__PURE__ */ jsx("p", {
							className: "mt-2",
							"data-testid": "me-about",
							children: p.bio
						}),
						/* @__PURE__ */ jsxs("div", {
							className: "mt-4 rounded-2xl border border-border p-4",
							"data-testid": "me-public-card",
							children: [
								/* @__PURE__ */ jsx("p", {
									className: "text-sm font-medium",
									children: "About and public card"
								}),
								/* @__PURE__ */ jsx("p", {
									className: "mt-1 text-xs text-muted",
									children: "Your contacts always see your About. New people in Find new people see only your public card."
								}),
								/* @__PURE__ */ jsx(PublicCardEditor, {})
							]
						}),
						!p.is_admin ? /* @__PURE__ */ jsxs("p", {
							className: "mt-1 text-xs text-muted",
							"data-testid": "badge-help",
							children: [
								isBackendConfigured() ? "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+), Diamond ($100+, shown first in Discover)." : "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+, +5% tokens), Diamond ($100+, +10% tokens, shown first in Discover).",
								" You spent $",
								(p.spent_usd_30d ?? 0).toFixed(2),
								"."
							]
						}) : null,
						me.data?.daily_reward?.justGranted ? /* @__PURE__ */ jsxs("p", {
							className: "mt-2 text-sm text-gold",
							"data-testid": "daily-reward",
							children: [
								"Daily reward: +",
								me.data.daily_reward.justGranted.tokens,
								" tokens (day ",
								me.data.daily_reward.justGranted.streak,
								" in a row)"
							]
						}) : null,
						!p.is_admin && (p.selfie_review === "warned" || !p.has_selfie) ? /* @__PURE__ */ jsx(SelfieRetake, { warned: p.selfie_review === "warned" }) : null,
						/* @__PURE__ */ jsx(StatusPicker, { current: p.status ?? null }),
						/* @__PURE__ */ jsx(LocationBox, {}),
						/* @__PURE__ */ jsx(ThemeBox, {}),
						/* @__PURE__ */ jsx(SoundBox, {}),
						/* @__PURE__ */ jsx(StrangerNotifyBox, {}),
						p.discoverable ? /* @__PURE__ */ jsx(ShareProfileBox, {}) : null,
						p.gender === "woman" && !p.is_admin ? /* @__PURE__ */ jsx(EarningsBox, {
							usd: w?.eligible_usd ?? 0,
							tokens: w?.eligible_earnings ?? 0,
							lifetime: w?.earnings ?? 0,
							onMsg: setMsg
						}) : null,
						/* @__PURE__ */ jsx(SupportBox, {}),
						p.is_admin ? /* @__PURE__ */ jsx(Link, {
							to: "/admin",
							className: "mt-4 block rounded-full border border-border px-4 py-2.5 text-center text-sm font-semibold text-gold",
							children: "🛡️ Open admin dashboard"
						}) : null,
						p.is_admin ? /* @__PURE__ */ jsx("p", {
							className: "mt-3 text-xs text-gold",
							children: "Admin: chat, video, gifts, and unlocks are free. Users messaging you are not charged for admin threads (wire free-with-admin flag when you add live peers)."
						}) : null,
						msg ? /* @__PURE__ */ jsx("p", {
							className: "mt-2 text-sm text-muted",
							children: msg
						}) : null,
						/* @__PURE__ */ jsx(Link, {
							to: "/setup",
							className: "mt-4 block rounded-full border border-border px-4 py-2.5 text-center text-sm font-semibold text-fg",
							children: "✏️ Edit profile & area"
						}),
						/* @__PURE__ */ jsx(LegalLinks, { className: "mt-4" }),
						p.is_admin && ownerDetailsMissing() ? /* @__PURE__ */ jsx("p", {
							className: "mt-2 text-xs text-primary",
							"data-testid": "legal-owner-missing",
							children: "Admin: the grievance officer name/email/address and your city are still placeholders in src/lib/legal-content.ts. Fill them in before publishing."
						}) : null,
						/* @__PURE__ */ jsx(DeleteAccountBox, {})
					]
				})
			]
		}) : null]
	});
}
function SelfieRetake({ warned }) {
	const qc = useQueryClient();
	const [open, setOpen] = useState(warned);
	const save = useMutation({
		mutationFn: (x) => saveSelfie({ data: x }),
		onSuccess: () => {
			setOpen(false);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-gold/60 bg-bg p-3",
		"data-testid": "selfie-warning",
		children: [/* @__PURE__ */ jsx("p", {
			className: "text-sm text-gold",
			children: warned ? "Please upload a correct selfie, or your account will be banned automatically in 2 days." : "Add your live selfie so our team can check your account."
		}), open ? /* @__PURE__ */ jsx("div", {
			className: "mt-2",
			children: /* @__PURE__ */ jsx(SelfieCapture, {
				busy: save.isPending,
				onCapture: (data, pose) => save.mutate({
					data,
					pose
				})
			})
		}) : /* @__PURE__ */ jsx("button", {
			type: "button",
			className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
			onClick: () => setOpen(true),
			children: "Take selfie"
		})]
	});
}
/** Tasks 24-26: her 10% earnings, withdraw (min $20, UPI / bank / PayPal), convert to tokens. */
function EarningsBox({ usd, tokens, lifetime, onMsg }) {
	const qc = useQueryClient();
	const [method, setMethod] = useState("upi");
	const [upiId, setUpi] = useState("");
	const [accountName, setAccName] = useState("");
	const [accountNumber, setAccNo] = useState("");
	const [ifsc, setIfsc] = useState("");
	const [paypal, setPaypal] = useState("");
	useQuery({
		queryKey: ["remote-earnings"],
		queryFn: async () => {
			const n = await syncRemoteEarnings();
			if (n) qc.invalidateQueries({ queryKey: ["me"] });
			return n;
		}
	});
	const payout = () => method === "upi" ? {
		method,
		upiId
	} : method === "bank" ? {
		method,
		accountName,
		accountNumber,
		ifsc
	} : {
		method,
		email: paypal
	};
	const withdraw = useMutation({
		mutationFn: () => requestWithdraw(payout()),
		onSuccess: (res) => {
			onMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	const convert = useMutation({
		mutationFn: () => convertEarnings(),
		onSuccess: (res) => {
			onMsg(res.message);
			qc.invalidateQueries({ queryKey: ["me"] });
		}
	});
	const field = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm";
	return /* @__PURE__ */ jsxs("div", {
		className: "mt-4 rounded-2xl border border-border bg-bg p-3",
		"data-testid": "earnings-box",
		children: [
			/* @__PURE__ */ jsxs("p", {
				className: "text-sm text-gold",
				children: [
					"Earnings: $",
					usd.toFixed(2),
					" ",
					/* @__PURE__ */ jsxs("span", {
						className: "text-muted",
						children: [
							"(",
							tokens,
							" tokens)"
						]
					})
				]
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "text-xs text-muted",
				children: [
					"You earn ",
					Math.round(BATCH3.earningsShare * 100),
					"% of what men spend on you (paid messages, unlocks, gifts, calls). Lifetime: ",
					lifetime,
					" tokens. Withdraw from $",
					BATCH3.withdrawMinUsd,
					", or turn earnings into tokens at the price buyers pay."
				]
			}),
			/* @__PURE__ */ jsxs("button", {
				type: "button",
				className: "mt-2 rounded-full border border-border px-4 py-1.5 text-sm",
				disabled: convert.isPending || tokens < 1,
				onClick: () => convert.mutate(),
				children: [
					"Convert to ",
					Math.floor(tokens),
					" tokens"
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "mt-3 space-y-2",
				children: [
					/* @__PURE__ */ jsx("div", {
						className: "flex gap-2 text-xs",
						children: [
							"upi",
							"bank",
							"paypal"
						].map((m) => /* @__PURE__ */ jsx("button", {
							type: "button",
							"aria-pressed": method === m,
							onClick: () => setMethod(m),
							className: method === m ? "rounded-full bg-primary px-3 py-1 text-primary-fg" : "rounded-full border border-border px-3 py-1",
							children: m === "upi" ? "UPI" : m === "bank" ? "Bank (India)" : "PayPal"
						}, m))
					}),
					method === "upi" ? /* @__PURE__ */ jsx("input", {
						className: field,
						placeholder: "UPI ID (name@bank)",
						value: upiId,
						onChange: (e) => setUpi(e.target.value)
					}) : null,
					method === "bank" ? /* @__PURE__ */ jsxs(Fragment, { children: [
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "Account holder name",
							value: accountName,
							onChange: (e) => setAccName(e.target.value)
						}),
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "Account number",
							inputMode: "numeric",
							value: accountNumber,
							onChange: (e) => setAccNo(e.target.value)
						}),
						/* @__PURE__ */ jsx("input", {
							className: field,
							placeholder: "IFSC code",
							value: ifsc,
							onChange: (e) => setIfsc(e.target.value.toUpperCase())
						})
					] }) : null,
					method === "paypal" ? /* @__PURE__ */ jsx("input", {
						className: field,
						placeholder: "PayPal email",
						value: paypal,
						onChange: (e) => setPaypal(e.target.value)
					}) : null,
					/* @__PURE__ */ jsx("button", {
						type: "button",
						className: "rounded-full bg-primary px-4 py-2 text-sm text-primary-fg",
						disabled: withdraw.isPending,
						onClick: () => withdraw.mutate(),
						children: "Request withdraw"
					}),
					/* @__PURE__ */ jsx("p", {
						className: "text-[11px] text-muted",
						children: "The admin checks your request against your records. If there is no answer in 7 days it is checked automatically and paid in the next payout round."
					})
				]
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Me, {}) });
//#endregion
export { SplitComponent as component };
