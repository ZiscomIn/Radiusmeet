import { M as getProfile, N as getSessionAccount, Q as localSignOut, kt as HOBBY_OPTIONS } from "./local-store-ZgH3fqua.js";
import { F as saveProfile, I as saveSelfie } from "./local-api-ppDU_eVz.js";
import { t as AppGate } from "./app-gate-4igKL8TH.js";
import { t as SelfieCapture } from "./selfie-capture-DpZkN1Ro.js";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
import { useMutation, useQueryClient } from "@tanstack/react-query";
//#region src/routes/setup.tsx?tsr-split=component
var RADIUS_OPTIONS = [
	{
		km: 20,
		label: "20 km"
	},
	{
		km: 50,
		label: "50 km"
	},
	{
		km: 100,
		label: "100 km"
	}
];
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
	const [email, setEmail] = useState(account?.email ?? "");
	const [phone, setPhone] = useState("");
	const [hobbies, setHobbies] = useState([]);
	const [smoke, setSmoke] = useState("no");
	const [drink, setDrink] = useState("no");
	const [area, setArea] = useState("");
	const [radiusKm, setRadiusKm] = useState(50);
	const [lat, setLat] = useState(null);
	const [lng, setLng] = useState(null);
	const [locStatus, setLocStatus] = useState(null);
	const [error, setError] = useState(null);
	const [hasSelfie] = useState(() => Boolean(getProfile()?.selfie));
	const [selfie, setSelfie] = useState(null);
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
				email: email.trim(),
				phone: phone.trim(),
				hobbies,
				smoke,
				drink,
				area: area.trim(),
				lat,
				lng,
				searchRadiusKm: radiusKm
			} });
			if (selfie) await saveSelfie({ data: selfie });
		},
		onSuccess: async () => {
			await qc.invalidateQueries({ queryKey: ["me"] });
			await qc.invalidateQueries({ queryKey: ["discover"] });
			navigate({ to: "/discover" });
		},
		onError: (e) => setError(e.message)
	});
	async function onPhoto(file) {
		if (photos.length >= 6) {
			setError("Maximum 6 photos.");
			return;
		}
		const bmp = await createImageBitmap(file);
		const size = 480;
		const canvas = document.createElement("canvas");
		canvas.width = size;
		canvas.height = size;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const scale = Math.max(size / bmp.width, size / bmp.height);
		const w = bmp.width * scale;
		const h = bmp.height * scale;
		ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h);
		setPhotos((p) => [...p, canvas.toDataURL("image/jpeg", .72)]);
	}
	function toggleHobby(h) {
		setHobbies((prev) => prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]);
	}
	function useMyLocation() {
		if (!navigator.geolocation) {
			setLocStatus("Location not supported on this device.");
			return;
		}
		setLocStatus("Getting location…");
		navigator.geolocation.getCurrentPosition(async (pos) => {
			const latitude = pos.coords.latitude;
			const longitude = pos.coords.longitude;
			setLat(latitude);
			setLng(longitude);
			setLocStatus("Looking up area name…");
			try {
				const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&zoom=12`, { headers: { Accept: "application/json" } });
				if (res.ok) {
					const a = (await res.json()).address || {};
					const label = [a.suburb || a.neighbourhood || a.city_district || a.town || a.city || a.village || a.county || a.state || "", a.city || a.town || a.state || ""].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(", ");
					if (label) {
						setArea(label);
						setLocStatus("Location detected and filled.");
					} else setLocStatus("Location saved. Please type your area name.");
				} else setLocStatus("Location saved. Please type your area name.");
			} catch {
				setLocStatus("Location saved. Please type your area name.");
			}
		}, () => {
			setLocStatus("Could not get location. You can still type your area.");
			setLat(null);
			setLng(null);
		}, {
			enableHighAccuracy: false,
			timeout: 12e3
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
				className: "mb-4 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted",
				children: [
					"Finish setup to use the app, or ",
					/* @__PURE__ */ jsx("strong", {
						className: "text-fg",
						children: "Sign out"
					}),
					" (top right) to return to login. Admin access needs a completed profile with an admin email."
				]
			}),
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ jsx("p", {
					className: "text-sm tracking-widest text-gold uppercase",
					children: "Free setup"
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
				className: "font-display mt-2 text-4xl",
				children: "Who are you?"
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-2 text-xs text-muted",
				children: "Woman accounts receive 250 welcome credits after setup to chat and stay active."
			}),
			/* @__PURE__ */ jsx("p", {
				className: "mt-2 text-muted",
				children: "At least 3 photos, email, phone, and your area. Woman accounts can earn credits from chats and video."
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
					save.mutate();
				},
				children: [
					/* @__PURE__ */ jsxs("div", {
						className: "block",
						children: [
							/* @__PURE__ */ jsx("span", {
								className: "mb-2 block text-sm text-muted",
								children: "Photos (min 3, max 6)"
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
										children: photos.length >= 6 ? "Maximum 6 photos reached" : "Tap to upload a photo"
									}),
									/* @__PURE__ */ jsx("span", {
										className: "text-xs text-muted",
										children: "JPG or PNG · square crop applied"
									}),
									/* @__PURE__ */ jsx("input", {
										type: "file",
										accept: "image/*",
										className: "sr-only",
										disabled: photos.length >= 6,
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
									children: [/* @__PURE__ */ jsx("img", {
										src,
										alt: "",
										className: "h-24 w-24 rounded-2xl object-cover"
									}), /* @__PURE__ */ jsx("button", {
										type: "button",
										className: "absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-xs text-primary-fg",
										onClick: () => setPhotos((p) => p.filter((_, j) => j !== i)),
										children: "×"
									})]
								}, i))
							}),
							/* @__PURE__ */ jsxs("p", {
								className: "mt-1 text-xs text-muted",
								children: [photos.length, "/3 minimum"]
							})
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
								children: g
							}, g))
						}),
						gender === "woman" ? /* @__PURE__ */ jsx("p", {
							className: "mt-2 text-xs text-gold",
							children: "Woman accounts can earn credits from messages, gifts, and video — withdraw at 1000 credits ≈ $10."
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
							children: g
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
								children: "Use my current location (optional)"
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
							children: "A little about you"
						}), /* @__PURE__ */ jsx("textarea", {
							value: bio,
							onChange: (e) => setBio(e.target.value),
							maxLength: 280,
							rows: 3,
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
					error ? /* @__PURE__ */ jsx("p", {
						className: "text-sm text-primary",
						children: error
					}) : null,
					/* @__PURE__ */ jsx("button", {
						className: "w-full rounded-full bg-primary py-3 font-semibold text-primary-fg",
						disabled: save.isPending,
						children: save.isPending ? "Saving…" : "Enter RadiusMeet"
					})
				]
			})
		]
	});
}
var SplitComponent = () => /* @__PURE__ */ jsx(AppGate, { children: /* @__PURE__ */ jsx(Setup, {}) });
//#endregion
export { SplitComponent as component };
