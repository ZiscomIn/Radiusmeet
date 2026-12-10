import { checkPhoto } from "./photo-check-D2K84_IT.js";
import { T as sentence, t as AppGate } from "./app-gate-m4qOG_Ec.js";
import { $ as saveProfile, et as saveSelfie } from "./local-api-BPnZEX3S.js";
import { H as getSessionAccount, In as RADIUS_CHOICES, It as photoId, On as HOBBY_OPTIONS, V as getProfile, Wn as getRoundedPosition, Yn as nearestCity, Zn as setLocationConsent, wt as localSignOut } from "./local-store-BzWQ087i.js";
import { i as RulesConfirm } from "./meet-new-people-C1apULJX.js";
import { t as SelfieCapture } from "./selfie-capture-5xjY8a1E.js";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQueryClient } from "@tanstack/react-query";
//#region src/routes/setup.tsx?tsr-split=component
var MAX_PHOTOS = 5;
var RADIUS_OPTIONS = RADIUS_CHOICES.flatMap((r) => typeof r.id === "number" ? [{
	km: r.id,
	label: r.label
}] : []);
function Setup() {
	const navigate = useNavigate();
	const qc = useQueryClient();
	const account = getSessionAccount();
	const [name, setName] = useState("");
	const [age, setAge] = useState(24);
	const [gender, setGender] = useState("woman");
	const [seeking, setSeeking] = useState("everyone");
	const [bio, setBio] = useState("");
	const [photos, setPhotos] = useState([]);
	const [pending, setPending] = useState([]);
	const [faceOk, setFaceOk] = useState([]);
	const [checking, setChecking] = useState(false);
	const [email, setEmail] = useState(account?.email ?? "");
	const [phone, setPhone] = useState("");
	const [hobbies, setHobbies] = useState([]);
	const [smoke, setSmoke] = useState("no");
	const [drink, setDrink] = useState("no");
	const [area, setArea] = useState("");
	const [radiusKm, setRadiusKm] = useState(20);
	const [lat, setLat] = useState(null);
	const [lng, setLng] = useState(null);
	const [locStatus, setLocStatus] = useState(null);
	const [error, setError] = useState(null);
	const [hasSelfie] = useState(() => Boolean(getProfile()?.selfie));
	const [selfie, setSelfie] = useState(null);
	const [isNewAccount] = useState(() => !getProfile());
	const [findNew, setFindNew] = useState(true);
	const [rulesStep, setRulesStep] = useState(false);
	const save = useMutation({
		mutationFn: async () => {
			await saveProfile({ data: {
				displayName: name.trim(),
				age,
				gender,
				seeking,
				bio,
				photoData: photos[0] ?? null,
				photos,
				pendingPhotos: pending.filter((id) => photos.some((x) => photoId(x) === id)),
				email: email.trim(),
				phone: phone.trim(),
				hobbies,
				smoke,
				drink,
				area: area.trim(),
				lat,
				lng,
				searchRadiusKm: radiusKm,
				...isNewAccount ? {
					findNewFriends: findNew,
					...findNew ? { rulesAccepted: true } : {}
				} : {}
			} });
			if (selfie) await saveSelfie({ data: selfie });
		},
		onSuccess: async () => {
			await qc.invalidateQueries({ queryKey: ["me"] });
			await qc.invalidateQueries({ queryKey: ["discover"] });
			navigate({ to: "/chats" });
		},
		onError: (e) => setError(e.message)
	});
	async function onPhoto(file) {
		if (photos.length >= MAX_PHOTOS) {
			setError("Maximum 5 photos: 1 main photo + 4 extra.");
			return;
		}
		setError(null);
		const bmp = await createImageBitmap(file);
		const size = photos.length === 0 ? 480 : 400;
		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const scale = Math.max(size / bmp.width, size / bmp.height);
		const w = bmp.width * scale;
		const h = bmp.height * scale;
		ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h);
		const data = canvas.toDataURL("image/jpeg", .72);
		const main = photos.length === 0;
		setChecking(true);
		const v = await checkPhoto(data, { needFace: main }).finally(() => setChecking(false));
		if (!v.ok) {
			setError(v.message ?? "Please use a clear photo of yourself");
			return;
		}
		const id = photoId(data);
		if (v.review) setPending((p) => [...p, id]);
		if (main) setFaceOk((p) => [...p, id]);
		setPhotos((p) => [...p, data]);
	}
	function toggleHobby(h) {
		setHobbies((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]);
	}
	function useMyLocation() {
		setLocStatus("Getting your approximate area…");
		getRoundedPosition().then(async (pos) => {
			setLocationConsent("granted");
			setLat(pos.lat);
			setLng(pos.lng);
			const city = nearestCity(pos.geohash);
			if (city) {
				if (!area.trim()) setArea(city.name);
				setLocStatus(`Approximate area saved (${city.name}). Only a rounded ~1 km area is stored.`);
				return;
			}
			try {
				const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${pos.lat}&lon=${pos.lng}&format=json&zoom=10`, { headers: { Accept: "application/json" } });
				const a = res.ok ? (await res.json()).address ?? {} : {};
				const label = a.city || a.town || a.county || a.state || "";
				if (label && !area.trim()) setArea(label);
				setLocStatus(label ? "Approximate area saved." : "Approximate area saved. Please type your city.");
			} catch {
				setLocStatus("Approximate area saved. Please type your city.");
			}
		}).catch(() => {
			setLocStatus("Could not get location. You can still type your city.");
			setLat(null);
			setLng(null);
		});
	}
	const smokeDrinkOpts = [
		{
			id: "no",
			label: "No"
		},
		{
			id: "sometimes",
			label: "Sometimes"
		},
		{
			id: "yes",
			label: "Yes"
		},
		{
			id: "prefer_not",
			label: "Prefer not"
		}
	];
	return /* @__PURE__ */ jsxs("main", {
		className: "mx-auto min-h-dvh max-w-lg bg-bg px-5 py-8",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ jsx("p", {
					className: "rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold",
					children: "✨ Free setup"
				}), /* @__PURE__ */ jsx("button", {
					type: "button",
					className: "rounded-full border border-border px-3 py-1.5 text-sm text-fg",
					onClick: () => {
						localSignOut();
						qc.clear();
						window.location.href = "/login";
					},
					children: "Sign out"
				})]
			}),
			/* @__PURE__ */ jsx("h1", {
				className: "font-display mt-3 text-4xl",
				children: "Who are you?"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-2 text-sm text-muted",
				children: "📸 3+ photos · ✉️ email · 📱 phone · 📍 your area"
			}),
			/* @__PURE__ */ jsxs("details", {
				className: "mt-1 text-xs text-muted",
				children: [/* @__PURE__ */ jsx("summary", {
					className: "cursor-pointer",
					children: "Why?"
				}), "Finish setup to use the app, or Sign out to return to login. Admin access needs a completed profile with an admin email. A clear main photo of your face plus extras. Turning on Find friends gives a one-time welcome token bonus; women can also earn tokens from chats and video."]
			}),
			/* @__PURE__ */ jsxs("form", {
				className: "mt-8 space-y-4",
				onSubmit: (e) => {
					e.preventDefault();
					setError(null);
					if (photos.length < 3) {
						setError("Add at least 3 photos.");
						return;
					}
					if (!faceOk.includes(photoId(photos[0]))) {
						setChecking(true);
						checkPhoto(photos[0], { needFace: true }).then((v) => {
							if (!v.ok) {
								setError(`Main photo: ${v.message ?? "Please use a clear photo of yourself"}`);
								return;
							}
							const id = photoId(photos[0]);
							setFaceOk((p) => [...p, id]);
							if (v.review) setPending((p) => p.includes(id) ? p : [...p, id]);
							setError("Main photo checked. Tap Save again.");
						}).finally(() => setChecking(false));
						return;
					}
					if (!email.trim() || !phone.trim()) {
						setError("Email and phone are required.");
						return;
					}
					if (!hasSelfie && !selfie) {
						setError("Take your live selfie first.");
						return;
					}
					if (!area.trim() || area.trim().length < 2) {
						setError("Please enter your city or area.");
						return;
					}
					if (isNewAccount && findNew) {
						setRulesStep(true);
						return;
					}
					save.mutate();
				},
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "block",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "mb-2 block text-sm text-muted",
								children: "Photos (min 3, max 5)"
							}),
							/* @__PURE__ */ jsx("p", {
								className: "mb-2 text-xs text-muted",
								"data-testid": "photo-rules",
								children: "Photo 1 is your main photo: a clear photo of your face (everyone sees it). Up to 4 extra photos of you (face or full body) stay locked: only people you allow in a chat can see them."
							}),
							/* @__PURE__ */ jsxs("label", {
								className: "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-6 text-center transition hover:border-gold hover:bg-gold/5",
								children: [
									/* @__PURE__ */ jsx("span", {
										className: "text-2xl",
										children: "📷"
									}),
									/* @__PURE__ */ jsx("span", {
										className: "text-sm font-medium text-fg",
										children: checking ? "Checking photo…" : photos.length >= MAX_PHOTOS ? "Maximum 5 photos reached" : photos.length === 0 ? "Tap to upload your main photo (your face)" : "Tap to upload an extra photo"
									}),
									/* @__PURE__ */ jsx("span", {
										className: "text-xs text-muted",
										children: "JPG or PNG · square crop applied · checked on your phone"
									}),
									/* @__PURE__ */ jsx("input", {
										type: "file",
										accept: "image/*",
										className: "sr-only",
										"data-testid": "photo-input",
										disabled: photos.length >= MAX_PHOTOS || checking,
										onChange: (e) => {
											const f = e.target.files?.[0];
											if (f) onPhoto(f);
											e.target.value = "";
										}
									})
								]
							}),
							/* @__PURE__ */ jsx("div", {
								className: "mt-3 flex flex-wrap gap-2",
								children: photos.map((src, i) => /* @__PURE__ */ jsxs("div", {
									className: "relative",
									"data-testid": "setup-photo",
									children: [
										/* @__PURE__ */ jsx("img", {
											src,
											alt: "",
											className: "h-24 w-24 rounded-2xl object-cover"
										}),
										/* @__PURE__ */ jsx("span", {
											className: "absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 text-[10px] text-white",
											children: i === 0 ? "Main" : "🔒 Extra"
										}),
										pending.includes(photoId(src)) ? /* @__PURE__ */ jsx("span", {
											"data-testid": "photo-pending",
											className: "absolute top-1 left-1 rounded-full bg-gold px-1.5 text-[10px] text-black",
											children: "In review"
										}) : null,
										/* @__PURE__ */ jsx("button", {
											type: "button",
											className: "absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-xs text-primary-fg",
											onClick: () => setPhotos((p) => p.filter((_, j) => j !== i)),
											children: "×"
										})
									]
								}, i))
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "mt-1 text-xs text-muted",
								children: [photos.length, "/3 minimum"]
							}),
							pending.some((id) => photos.some((x) => photoId(x) === id)) ? /* @__PURE__ */ jsx("p", {
								className: "mt-1 text-xs text-gold",
								children: "Photos marked \"In review\" are shown to others after a quick admin check."
							}) : null
						]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Name"
						}), /* @__PURE__ */ jsx("input", {
							required: true,
							minLength: 2,
							value: name,
							onChange: (e) => setName(e.target.value),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Email (required)"
						}), /* @__PURE__ */ jsx("input", {
							type: "email",
							required: true,
							value: email,
							onChange: (e) => setEmail(e.target.value),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Phone (required)"
						}), /* @__PURE__ */ jsx("input", {
							type: "tel",
							required: true,
							placeholder: "+91…",
							value: phone,
							onChange: (e) => setPhone(e.target.value),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "Age"
						}), /* @__PURE__ */ jsx("input", {
							type: "number",
							min: 18,
							max: 99,
							value: age,
							onChange: (e) => setAge(Number(e.target.value)),
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					/* @__PURE__ */ jsxs("fieldset", { children: [
						/* @__PURE__ */ jsx("legend", {
							className: "mb-1 text-sm text-muted",
							children: "I am"
						}),
						/* @__PURE__ */ jsx("div", {
							className: "flex flex-wrap gap-2",
							children: [
								"woman",
								"man",
								"nonbinary"
							].map((g) => /* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: () => setGender(g),
								className: `rounded-full px-4 py-2 text-sm ${gender === g ? "bg-primary text-primary-fg" : "bg-surface text-fg"}`,
								children: sentence(g)
							}, g))
						}),
						gender === "woman" ? /* @__PURE__ */ jsx("p", {
							className: "mt-2 text-xs text-gold",
							children: "Woman accounts can earn tokens from messages, gifts, and video — withdraw at 1000 tokens ≈ $10."
						}) : null
					] }),
					/* @__PURE__ */ jsxs("fieldset", { children: [/* @__PURE__ */ jsx("legend", {
						className: "mb-1 text-sm text-muted",
						children: "Looking for"
					}), /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-2",
						children: [
							"women",
							"men",
							"everyone"
						].map((g) => /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setSeeking(g),
							className: `rounded-full px-4 py-2 text-sm ${seeking === g ? "bg-primary text-primary-fg" : "bg-surface text-fg"}`,
							children: sentence(g)
						}, g))
					})] }),
					/* @__PURE__ */ jsxs("fieldset", { children: [/* @__PURE__ */ jsx("legend", {
						className: "mb-1 text-sm text-muted",
						children: "Hobbies"
					}), /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-2",
						children: HOBBY_OPTIONS.map((h) => /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => toggleHobby(h),
							className: `rounded-full px-3 py-1.5 text-xs ${hobbies.includes(h) ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: h
						}, h))
					})] }),
					/* @__PURE__ */ jsxs("fieldset", { children: [/* @__PURE__ */ jsx("legend", {
						className: "mb-1 text-sm text-muted",
						children: "Smoke?"
					}), /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-2",
						children: smokeDrinkOpts.map((o) => /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setSmoke(o.id),
							className: `rounded-full px-3 py-1.5 text-xs ${smoke === o.id ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: o.label
						}, o.id))
					})] }),
					/* @__PURE__ */ jsxs("fieldset", { children: [/* @__PURE__ */ jsx("legend", {
						className: "mb-1 text-sm text-muted",
						children: "Drink?"
					}), /* @__PURE__ */ jsx("div", {
						className: "flex flex-wrap gap-2",
						children: smokeDrinkOpts.map((o) => /* @__PURE__ */ jsx("button", {
							type: "button",
							onClick: () => setDrink(o.id),
							className: `rounded-full px-3 py-1.5 text-xs ${drink === o.id ? "bg-primary text-primary-fg" : "border border-border"}`,
							children: o.label
						}, o.id))
					})] }),
					/* @__PURE__ */ jsxs("div", {
						className: "space-y-3 rounded-3xl border border-border bg-surface p-4",
						children: [
							/* @__PURE__ */ jsx("p", {
								className: "text-sm font-medium text-gold",
								children: "Your area"
							}),
							/* @__PURE__ */ jsxs("label", {
								className: "block",
								children: [/* @__PURE__ */ jsx("span", {
									className: "mb-1 block text-sm text-muted",
									children: "City or area name"
								}), /* @__PURE__ */ jsx("input", {
									required: true,
									minLength: 2,
									maxLength: 80,
									placeholder: "e.g. Koramangala, Bangalore",
									value: area,
									onChange: (e) => setArea(e.target.value),
									className: "w-full rounded-2xl border border-border bg-bg px-4 py-3"
								})]
							}),
							/* @__PURE__ */ jsxs("div", { children: [/* @__PURE__ */ jsx("span", {
								className: "mb-2 block text-sm text-muted",
								children: "Search radius"
							}), /* @__PURE__ */ jsx("div", {
								className: "flex flex-wrap gap-2",
								children: RADIUS_OPTIONS.map((r) => /* @__PURE__ */ jsx("button", {
									type: "button",
									onClick: () => setRadiusKm(r.km),
									className: `rounded-full px-4 py-2 text-sm ${radiusKm === r.km ? "bg-primary text-primary-fg" : "border border-border bg-bg text-fg"}`,
									children: r.label
								}, r.km))
							})] }),
							/* @__PURE__ */ jsx("button", {
								type: "button",
								onClick: useMyLocation,
								className: "w-full rounded-full border border-border py-2.5 text-sm",
								children: "Use my approximate location (optional, rounded to ~1 km)"
							}),
							locStatus ? /* @__PURE__ */ jsx("p", {
								className: "text-xs text-muted",
								children: locStatus
							}) : null
						]
					}),
					/* @__PURE__ */ jsxs("label", {
						className: "block",
						children: [/* @__PURE__ */ jsx("span", {
							className: "mb-1 block text-sm text-muted",
							children: "About (one short line, up to 140 characters)"
						}), /* @__PURE__ */ jsx("textarea", {
							value: bio,
							onChange: (e) => setBio(e.target.value),
							maxLength: 140,
							rows: 2,
							className: "w-full rounded-2xl border border-border bg-surface px-4 py-3"
						})]
					}),
					!hasSelfie ? selfie ? /* @__PURE__ */ jsxs("div", {
						className: "flex items-center gap-3 rounded-2xl border border-border bg-surface p-3",
						"data-testid": "selfie-done",
						children: [/* @__PURE__ */ jsx("img", {
							src: selfie.data,
							alt: "Your selfie",
							className: "h-20 w-16 rounded-lg object-cover"
						}), /* @__PURE__ */ jsxs("div", {
							className: "text-xs text-muted",
							children: [/* @__PURE__ */ jsx("p", {
								className: "text-fg",
								children: "Selfie taken"
							}), /* @__PURE__ */ jsx("button", {
								type: "button",
								className: "underline",
								onClick: () => setSelfie(null),
								children: "Take again"
							})]
						})]
					}) : /* @__PURE__ */ jsx(SelfieCapture, { onCapture: (data, pose) => setSelfie({
						data,
						pose
					}) }) : null,
					isNewAccount ? /* @__PURE__ */ jsxs("label", {
						className: "flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm",
						children: [/* @__PURE__ */ jsx("span", { children: "Find friends: let new people nearby find you?" }), /* @__PURE__ */ jsx("input", {
							type: "checkbox",
							role: "switch",
							"data-testid": "setup-find-new",
							checked: findNew,
							onChange: (e) => setFindNew(e.target.checked),
							className: "size-5"
						})]
					}) : null,
					error ? /* @__PURE__ */ jsx("p", {
						className: "text-sm text-primary",
						children: error
					}) : null,
					/* @__PURE__ */ jsx("button", {
						className: "w-full rounded-full bg-primary py-3 font-semibold text-primary-fg",
						disabled: save.isPending || checking,
						children: save.isPending ? "Saving…" : "Enter RadiusMeet"
					})
				]
			}),
			rulesStep ? /* @__PURE__ */ jsx("div", {
				className: "fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center",
				role: "dialog",
				"aria-modal": "true",
				"data-testid": "setup-rules",
				children: /* @__PURE__ */ jsxs("div", {
					className: "max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-5",
					children: [/* @__PURE__ */ jsx(RulesConfirm, {
						welcomeNote: true,
						busy: save.isPending,
						onCancel: () => setRulesStep(false),
						onAccept: () => save.mutate()
					}), error ? /* @__PURE__ */ jsx("p", {
						className: "mt-2 text-sm text-primary",
						children: error
					}) : null]
				})
			}) : null
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Setup, {}) });
//#endregion
export { SplitComponent as component };
