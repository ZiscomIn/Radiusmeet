import { Link, useRouter } from "@tanstack/react-router";
import { jsx, jsxs } from "react/jsx-runtime";
//#region src/lib/legal-content.ts
/**
* Task 38: Terms of Service, Privacy policy and "Fair use & rules".
* One source for the in-app pages (/terms, /privacy, /fair-use) and the static copies in
* hosting/ (scripts/legal-pages.mjs). Keep this file free of imports so the script can load it.
*
* Task 74 (user 2026-12-04): grievance officer = "Grievance Officer, RadiusMeet"; no email, no phone;
* complaints only through the in-app \"Report a problem\" form (You page). After any change run
* `npm run legal:pages` to refresh hosting/terms, hosting/privacy and hosting/fair-use.
* Changing the meaning of the Terms? Bump TERMS_VERSION: everyone is asked to agree again.
*/
var TERMS_VERSION = "2026-12-04";
var OWNER_DETAILS = {
	grievanceName: "Grievance Officer, RadiusMeet",
	contact: "the in-app \"Report a problem\" form (You page)"
};
/** True while any owner detail is still a placeholder (shown as a warning to the admin). */
function ownerDetailsMissing() {
	return Object.values(OWNER_DETAILS).some((v) => v.startsWith("[OWNER TO FILL"));
}
/** The user's own clause (2026-12-03), shown at sign-up and before the first purchase. */
var AGREEMENT_CLAUSE = "By using RadiusMeet or buying any pack or subscription, you agree that all decisions by RadiusMeet (bans, refunds, moderation, disputes between users) are final. RadiusMeet is not responsible for any damage, harm, injury, or loss of money or property caused by other users, during chats, calls or meetings. You meet and talk to people at your own risk. If you don't agree, don't buy or use the app.";
/** Task 52 wording: shown before paying for a subscription and repeated here. */
var SUBSCRIPTION_TERMS = "Renews every month. Cancel any time in Google Play; cancelling stops the next month's payment. The current month is already paid and is not refunded; your benefits stay until the month ends.";
var REFUND_RULE = "Refund requests: we deduct the submission fee and the withdrawal/payment fee from any refund. A refund can never be more than what you paid minus those fees. If the fees are more than the refund, no refund is paid. Google Play can also refund a purchase under its own policy; that is decided by Google, outside the app.";
var BLOCKED_CREDITS_RULE = "If your account is permanently blocked for breaking these rules, your unused tokens are forfeited (not refunded) as a penalty.";
var g = OWNER_DETAILS;
var grievance = {
	h: "Grievance officer",
	p: [
		"Under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, you can contact our grievance officer about any complaint, including content or accounts you want removed:",
		`${g.grievanceName}. Contact: ${g.contact} only. We don't take complaints by email or phone.`,
		"We acknowledge a complaint within 24 hours and resolve it within 15 days. You can also report a person or message from the chat."
	]
};
var TERMS = {
	id: "terms",
	title: "Terms of Service",
	sections: [
		{
			h: "Agreement",
			p: [
				`These terms apply to everyone who uses RadiusMeet.`,
				AGREEMENT_CLAUSE,
				"You must be 18 or older. You are responsible for your account and for everything you post, send or say on chats and calls."
			]
		},
		{
			h: "Meeting people",
			p: ["Users are responsible for their own chats, calls and meetings. RadiusMeet does not check who people are beyond the in-app selfie check and cannot control what users do to each other.", "Meet only in public places, tell a friend where you are going, never send money to people you met in the app, and report anyone who makes you feel unsafe. In an emergency call 112."]
		},
		{
			h: "Tokens, packs and subscriptions",
			p: [
				"Tokens are bought through Google Play and can only be used inside RadiusMeet. They are not money, can't be exchanged for cash (except a woman's earnings under the Fair use & rules page) and can't be moved to another account.",
				`Monthly subscriptions: ${SUBSCRIPTION_TERMS}`,
				REFUND_RULE,
				BLOCKED_CREDITS_RULE
			]
		},
		{
			h: "Moderation",
			p: ["RadiusMeet may hide content, limit, ban or permanently block accounts that break the Fair use & rules page. Decisions by RadiusMeet on bans, refunds, moderation and disputes between users are final inside the app. This does not take away any right you have under Indian law."]
		},
		{
			h: "Limitation of liability",
			p: ["As far as the law allows, RadiusMeet is not liable for anything other users do, say or send, online or in person, or for indirect losses. If RadiusMeet is found liable for anything, the total is limited to the amount you paid to RadiusMeet in the last 3 months.", "The app is provided as it is; it may sometimes be unavailable, and features may change."]
		},
		grievance,
		{
			h: "Changes",
			p: ["If we change these terms in a meaningful way, the version above changes and the app asks you to agree again. If you don't agree, stop using the app."]
		}
	]
};
var PRIVACY = {
	id: "privacy",
	title: "Privacy policy",
	sections: [
		{
			h: "Who we are and who can use the app",
			p: ["This policy explains what RadiusMeet (the app) collects, why, who can see it, how long it is kept and how to delete it.", "RadiusMeet is only for adults aged 18 or over. We do not knowingly collect data from anyone under 18; if we learn an account belongs to a minor, we close it and delete its data."]
		},
		{
			h: "Account and profile",
			p: [
				"Account: your email address and password login, handled by Google Firebase Authentication (we never see your password). Your email and phone number are stored in a private record that only you and the RadiusMeet admin can read.",
				"Profile (Google Firebase Firestore, readable by signed-in RadiusMeet users): name, age, gender, who you are looking for, bio, main profile photo, hobbies, smoking/drinking choices, status, badges, when you were last active, and your area.",
				"Agreements: when you tick \"I agree\", we store the date and the terms version."
			]
		},
		{
			h: "Location (approximate only)",
			p: [
				"Location: only a rounded area of about 1 km (a 6-character geohash cell) and your country are stored. Your precise position is used only on your phone to work out that area and then dropped; it is never stored, sent or shown. The app does not track your location in the background.",
				"Distances to other people are shown rounded, and women can hide their distance or hide from people very close by.",
				"Area names: to turn your typed area or the rounded cell centre into a place name, the app asks OpenStreetMap's free Nominatim service. That request contains the area text or the rounded point, not your account."
			]
		},
		{
			h: "Photos and selfie verification",
			p: [
				"You add 3 to 5 photos. Your main photo is visible to signed-in users. Your other photos are hidden by default: they are shown only if you turn on \"Show my other photos\" (everyone) or reveal them to one person from a chat; you can hide them again at any time.",
				"Photo checks (a face on the main photo and an adult-content check) run on your phone. No photo is uploaded to any service for these checks. If a result is borderline, the photo is held and shown only to the RadiusMeet admin for a manual review; it becomes visible to others only after approval, and a rejected photo is removed.",
				"Selfie check: the live selfie you take at sign-up is visible only to you and the RadiusMeet admin, to stop fake profiles."
			]
		},
		{
			h: "Chats, calls, games and gifts",
			p: [
				"Chats and calls: messages and gifts you send are stored in Firestore for the two people in the chat. A bad-word filter on your phone can hide or warn about offensive words; repeated abuse can lead to moderation.",
				"Voice and video calls go directly between the two phones (WebRTC). When a direct link isn't possible, the call is passed through an encrypted relay (TURN) server run by metered.ca, which does not record it. Call ratings and reports are stored for moderation.",
				"Tic-tac-toe: game moves are stored only while a game is running and are deleted when the game is closed or quit.",
				"3D gifts: the gift you send appears in the chat. Your count of free gifts per day is kept only on your phone.",
				"Sounds and vibration settings are saved only on your phone."
			]
		},
		{
			h: "Sharing your profile",
			p: ["You can share a link or QR code to your profile. The link contains a random code, not your personal details. If someone installs the app from your link, Google Play passes that code to the app (Play Install Referrer) so your profile opens for them; no other install data is used."]
		},
		{
			h: "Tokens, purchases and earnings",
			p: [
				"Purchases: tokens and subscriptions are bought through Google Play Billing. We receive the order ID, product and purchase token, never your card or UPI details. Paid chat is currently switched off.",
				"Wallet: your token balance, earnings and a history of token changes are kept on your phone and mirrored to Firestore so they are restored when you sign in again.",
				"Eligible users can earn tokens and request a withdrawal. For that we store the payout details you enter and the withdrawal history, used only to process and check payments."
			]
		},
		{
			h: "Why we use your data",
			p: ["To show you to people nearby and them to you, to run chats, calls, games, gifts and tokens, to keep the app safe (fake profiles, abuse, fraud), to answer support requests, and to meet legal duties. We don't sell your data and we don't show third-party ads."]
		},
		{
			h: "Who can see it",
			p: [
				"Other signed-in users see your public profile, main photo and rounded area (never your email, phone or precise location), and your other photos only if you reveal them.",
				"Find friends: while Find friends is ON, new people nearby can find your public profile and message you. Turn it OFF any time with the Find friends button on Chats: new people then see you offline and only your contacts can chat with you.",
				"The RadiusMeet admin can see reports, selfies, photos held for review and payment records, to moderate the app.",
				"Third parties that process data only to run their part of the app: Google Play (app delivery, billing, install referrer), Google Firebase Authentication and Firestore (accounts and data storage), metered.ca (call relay) and OpenStreetMap Nominatim (place names). We may also disclose data when the law requires it."
			]
		},
		{
			h: "How long we keep it",
			p: [
				"Profile, photos, chats and wallet: while your account exists.",
				"Tic-tac-toe moves: only until the game is closed. Photos held for review: until the admin approves or rejects them.",
				"After an account is deleted, its data is removed within 30 days, except records we must keep longer: payments and withdrawals (as long as tax and accounting law requires), and reports, bans and agreements (up to 1 year, or longer if needed for a legal claim or to prevent abuse)."
			]
		},
		{
			h: "Your choices and deleting your account",
			p: ["You can edit your profile, photos and area any time, hide or reveal your other photos, hide your distance (women), turn sounds and vibration on or off, and block and report people.", "To delete your account and data, open the You page in the app, scroll to Settings and tap \"Delete my account\" (you confirm with your password). Your profile, photos, contact details and the data on your phone are deleted straight away; the rest (chats, tokens, selfie) is removed from our servers within 30 days. We keep only reports and bans (1 year) and purchase and payout records the law or refunds need, without your name or contact details. If you can't sign in, send \"Delete my account\" through \"Report a problem\" or follow the steps on our \"Delete your account\" web page. Uninstalling the app alone does not delete your account."]
		},
		{
			h: "Child safety",
			p: ["RadiusMeet has zero tolerance for child sexual abuse and exploitation (CSAE). Any such content or behaviour is removed, the account is banned, and we report it to the relevant authorities. Report it from the chat or through \"Report a problem\"."]
		},
		{
			h: "Contact",
			p: [`Questions about this policy or your data: ${g.grievanceName}, through ${g.contact}. We don't take requests by email or phone.`, "If this policy changes, the new version is shown in the app."]
		},
		grievance
	]
};
var FAIR_USE = {
	id: "fair-use",
	title: "Fair use & rules",
	sections: [
		{
			h: "Be real and respectful",
			p: [
				"One account per person, 18+, with your own real photos and a real selfie. RadiusMeet connects men and women.",
				"No harassment, threats, hate, nudity or sexual content, spam, scams, asking for money, selling, or sharing someone's private details. No under-18s, ever.",
				"Report anyone who breaks these rules. Reports and repeat offences can lead to hidden profiles, limits, bans or a permanent block, decided by RadiusMeet; these decisions are final inside the app."
			]
		},
		{
			h: "Tokens and fees",
			p: [
				"The buy screen shows the Google Play price only. Of every purchase, Google Play keeps its service fee (15%) plus taxes such as GST; the rest is the platform's share.",
				"Women earn 10% of the platform's share of the tokens men spend with them. Withdrawals are paid by hand (UPI in India, PayPal abroad) above the minimum shown on the earnings screen; any payout/transfer fee is deducted and shown before you confirm.",
				`Subscriptions: ${SUBSCRIPTION_TERMS}`,
				REFUND_RULE,
				BLOCKED_CREDITS_RULE
			]
		},
		{
			h: "Safety",
			p: ["You meet and talk to people at your own risk. Meet in public, keep chats in the app until you trust someone, never send money, and report problems. In an emergency call 112."]
		},
		grievance
	]
};
/** Task 100: what "Delete my account" removes and keeps (confirm screen + hosting/delete-account). */
var DELETE_REMOVES = [
	"Your profile, photos, selfie and contact details (email, phone)",
	"Your area, status and online presence",
	"Your chats, game invites and blocks",
	"Your tokens, earnings and rewards (unused tokens are lost)",
	"Everything the app stored on your phone"
];
var DELETE_KEEPS = ["Reports and bans about safety: kept for 1 year", "Purchase and payout records the law or refunds need: kept without your name or contact details"];
var LEGAL_DOCS = {
	terms: TERMS,
	privacy: PRIVACY,
	"fair-use": FAIR_USE
};
//#endregion
//#region src/components/legal-page.tsx
/** Task 38: public legal page (no sign-in needed, so it opens from sign-up too). */
function LegalPage({ id }) {
	const doc = LEGAL_DOCS[id];
	const router = useRouter();
	return /* @__PURE__ */ jsxs("main", {
		"data-testid": `legal-${id}`,
		className: "mx-auto max-w-lg bg-bg px-5 pt-6 pb-16 text-fg",
		children: [
			/* @__PURE__ */ jsxs("div", {
				className: "flex items-center justify-between",
				children: [/* @__PURE__ */ jsx("button", {
					type: "button",
					onClick: () => router.history.back(),
					className: "rounded-full border border-border px-4 py-1.5 text-sm",
					children: "← Back"
				}), /* @__PURE__ */ jsx("span", {
					className: "font-display text-lg",
					children: "RadiusMeet"
				})]
			}),
			/* @__PURE__ */ jsx("h1", {
				className: "mt-6 font-display text-3xl",
				children: doc.title
			}),
			/* @__PURE__ */ jsxs("p", {
				className: "mt-1 text-xs text-muted",
				children: ["Version ", TERMS_VERSION]
			}),
			doc.sections.map((s) => /* @__PURE__ */ jsxs("section", {
				className: "mt-4 rounded-2xl border border-border bg-surface px-4 py-3",
				children: [/* @__PURE__ */ jsx("h2", {
					className: "font-semibold text-gold",
					children: s.h
				}), s.p.map((t, i) => /* @__PURE__ */ jsx("p", {
					className: "mt-2 text-sm text-muted",
					children: t
				}, i))]
			}, s.h)),
			/* @__PURE__ */ jsx(LegalLinks, { className: "mt-8" })
		]
	});
}
function LegalLinks({ className = "" }) {
	return /* @__PURE__ */ jsxs("p", {
		"data-testid": "legal-links",
		className: `flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted ${className}`,
		children: [
			/* @__PURE__ */ jsx(Link, {
				to: "/terms",
				className: "underline",
				children: "Terms of Service"
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/privacy",
				className: "underline",
				children: "Privacy policy"
			}),
			/* @__PURE__ */ jsx(Link, {
				to: "/fair-use",
				className: "underline",
				children: "Fair use & rules"
			})
		]
	});
}
//#endregion
export { DELETE_REMOVES as a, DELETE_KEEPS as i, LegalPage as n, TERMS_VERSION as o, AGREEMENT_CLAUSE as r, ownerDetailsMissing as s, LegalLinks as t };
