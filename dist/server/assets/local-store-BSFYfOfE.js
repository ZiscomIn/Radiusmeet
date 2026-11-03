//#region src/lib/economy.ts
/**
* RadiusMeet freemium economy (coin-style chat apps).
*/
var ECONOMY = {
	/** Max free conversations for a new account (no plan). */
	freeChatsOnSignup: 10,
	/** Free outgoing text messages per conversation. */
	freeSendsPerChat: 5,
	/** Free readable peer messages per conversation (then unlock with credits). */
	freeReadsPerChat: 5,
	/** @deprecated kept for wallet shape / migration; not used for new logic */
	freeTextsOnSignup: 0,
	/** One-time credits for woman accounts after setup (engagement / attract buyers). */
	womanWelcomeCredits: 250,
	sendMessageCredits: 1,
	unlockMessageCredits: 1,
	sendGiftCredits: 8,
	unlockGiftCredits: 5,
	unlockPhotoCredits: 4,
	videoFreeSeconds: 10,
	videoCreditsPerMinute: 15,
	/** Charged once when you place a video call (even practice). */
	videoCallStartCredits: 5,
	/** Share of payer's video spend credited to woman peer */
	videoCreatorShare: .3,
	/** Credits credited to woman when someone unlocks her message */
	girlEarnOnMessageUnlock: 1,
	/** When someone sends her a gift (from the gift spend) */
	girlEarnOnGiftReceived: 3,
	/** When someone unlocks her photo */
	girlEarnOnPhotoUnlock: 2,
	starterUnlockCredits: 40,
	/**
	* Woman reward points (not auto-cash).
	* At this threshold she can notify admin; admin pays cash OR grants credit reward.
	* User purchases still go to admin via Google Play → bank.
	*/
	withdrawCreditsRequired: 1e3,
	/** Suggested cash reward when admin marks paid (manual) */
	withdrawUsd: 10,
	/** Optional credit reward admin can grant instead of / with cash */
	withdrawCreditReward: 100,
	/** Earnings older than this do not count toward withdraw */
	withdrawWindowMs: 158112e5
};
var GIFT_PRESETS = [
	{
		id: "heart",
		label: "Heart",
		emoji: "💕",
		blurb: "A warm hello"
	},
	{
		id: "rose",
		label: "Rose",
		emoji: "🌹",
		blurb: "Classic"
	},
	{
		id: "star",
		label: "Star",
		emoji: "⭐",
		blurb: "You're a star"
	}
];
var HOBBY_OPTIONS = [
	"Music",
	"Travel",
	"Fitness",
	"Cooking",
	"Movies",
	"Reading",
	"Gaming",
	"Dance",
	"Photography",
	"Sports",
	"Art",
	"Fashion"
];
//#endregion
//#region src/lib/local-store.ts
/**
* Phone-only storage. Everything lives in localStorage on this device.
* Delete the app / clear site data → profile is gone. No backend.
*/
var KEY = "radiusmeet.local.v2";
function emptyWallet() {
	return {
		credits: 0,
		freeTexts: ECONOMY.freeTextsOnSignup,
		hasPlan: false,
		earnings: 0,
		creditsSpent: 0,
		creditsPurchased: 0,
		womanBonusGranted: false
	};
}
function emptyStore() {
	return {
		sessionUserId: null,
		accounts: {},
		profiles: {},
		wallets: {},
		earningsLedger: {},
		withdrawRequests: [],
		supportMessages: [],
		supportTickets: {},
		conversations: [],
		messages: [],
		messageSeq: 1
	};
}
function read() {
	if (typeof localStorage === "undefined") return emptyStore();
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return emptyStore();
		return {
			...emptyStore(),
			...JSON.parse(raw)
		};
	} catch {
		return emptyStore();
	}
}
function write(s) {
	if (typeof localStorage === "undefined") return;
	localStorage.setItem(KEY, JSON.stringify(s));
}
function uid() {
	return crypto.randomUUID();
}
function ensureWallet(s, userId) {
	if (!s.wallets[userId]) s.wallets[userId] = emptyWallet();
	const w = s.wallets[userId];
	if (typeof w.hasPlan !== "boolean") w.hasPlan = false;
	if (typeof w.earnings !== "number") w.earnings = 0;
	if (typeof w.creditsSpent !== "number") w.creditsSpent = 0;
	if (typeof w.creditsPurchased !== "number") w.creditsPurchased = 0;
	return w;
}
function getSessionUserId() {
	return read().sessionUserId;
}
function getSessionAccount() {
	const s = read();
	if (!s.sessionUserId) return null;
	return Object.values(s.accounts).find((a) => a.userId === s.sessionUserId) ?? null;
}
function localSignUp(email, password) {
	const e = email.trim().toLowerCase();
	if (!e || password.length < 4) return {
		ok: false,
		error: "Email and password (min 4 chars) required."
	};
	const s = read();
	if (s.accounts[e]) return {
		ok: false,
		error: "Account already exists on this phone. Sign in instead."
	};
	const userId = uid();
	s.accounts[e] = {
		userId,
		email: e,
		password
	};
	s.wallets[userId] = emptyWallet();
	s.sessionUserId = userId;
	write(s);
	return { ok: true };
}
function localSignIn(email, password) {
	const e = email.trim().toLowerCase();
	const s = read();
	const acc = s.accounts[e];
	if (!acc || acc.password !== password) return {
		ok: false,
		error: "Wrong email or password on this device."
	};
	s.sessionUserId = acc.userId;
	write(s);
	return { ok: true };
}
function localSignOut() {
	const s = read();
	s.sessionUserId = null;
	write(s);
}
function getProfile(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	if (!id) return null;
	return s.profiles[id] ?? null;
}
/** Other completed profiles on this device (for same-browser multi-account testing). */
function listOtherLocalProfiles() {
	const s = read();
	const me = s.sessionUserId;
	return Object.values(s.profiles).filter((p) => p.userId !== me && p.displayName);
}
function saveLocalProfile(data) {
	const s = read();
	const userId = data.userId ?? s.sessionUserId;
	if (!userId) throw new Error("Not signed in");
	const photos = (data.photos ?? []).filter(Boolean);
	const profile = {
		userId,
		displayName: data.displayName,
		age: data.age,
		gender: data.gender,
		seeking: data.seeking,
		bio: data.bio,
		photoData: photos[0] ?? data.photoData ?? null,
		photos,
		email: data.email,
		phone: data.phone,
		hobbies: data.hobbies ?? [],
		smoke: data.smoke,
		drink: data.drink,
		area: data.area,
		lat: data.lat,
		lng: data.lng,
		searchRadiusKm: data.searchRadiusKm,
		isAdmin: data.isAdmin
	};
	s.profiles[userId] = profile;
	const w = ensureWallet(s, userId);
	if (profile.isAdmin) {
		w.hasPlan = true;
		w.credits = Math.max(w.credits, 99999);
		w.freeTexts = 9999;
	} else if (profile.gender === "woman" && !w.womanBonusGranted) {
		w.credits += ECONOMY.womanWelcomeCredits;
		w.womanBonusGranted = true;
	}
	s.wallets[userId] = w;
	write(s);
	return profile;
}
function getWallet(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	if (!id) return emptyWallet();
	return {
		...emptyWallet(),
		...ensureWallet(s, id)
	};
}
function addCredits(packCredits) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const w = ensureWallet(s, id);
	w.credits += packCredits;
	w.creditsPurchased = (w.creditsPurchased || 0) + packCredits;
	if (packCredits > 0) w.hasPlan = true;
	s.wallets[id] = w;
	write(s);
	return w;
}
/** Admin: add credits to any account on this device by email (or current user). */
function adminGrantCreditsToEmail(email, amount) {
	if (!amount || amount === 0) return {
		ok: false,
		message: "Enter a non-zero amount"
	};
	const s = read();
	const e = email.trim().toLowerCase();
	let userId = null;
	for (const p of Object.values(s.profiles)) if ((p.email || "").toLowerCase() === e) {
		userId = p.userId;
		break;
	}
	if (!userId) {
		for (const a of Object.values(s.accounts)) if (a.email.toLowerCase() === e) {
			userId = a.userId;
			break;
		}
	}
	if (!userId) return {
		ok: false,
		message: "No user with that email on this device"
	};
	const w = ensureWallet(s, userId);
	const next = w.credits + amount;
	if (next < 0) return {
		ok: false,
		message: `Cannot go below 0 (current balance ${w.credits})`
	};
	w.credits = next;
	if (amount > 0) w.hasPlan = true;
	s.wallets[userId] = w;
	write(s);
	return {
		ok: true,
		userId,
		credits: w.credits
	};
}
var PAYOUT_KEY = "radiusmeet.payout.paypal";
function getPayoutPaypal() {
	if (typeof localStorage === "undefined") return "";
	return localStorage.getItem(PAYOUT_KEY) || "";
}
function setPayoutPaypal(email) {
	if (typeof localStorage === "undefined") return;
	localStorage.setItem(PAYOUT_KEY, email.trim());
}
function spendCredits(amount) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		reason: "paywall",
		wallet: emptyWallet()
	};
	const w = ensureWallet(s, id);
	if (s.profiles[id]?.isAdmin) return {
		ok: true,
		wallet: { ...w }
	};
	if (w.credits < amount) return {
		ok: false,
		reason: "paywall",
		wallet: { ...w }
	};
	w.credits -= amount;
	w.creditsSpent = (w.creditsSpent || 0) + amount;
	s.wallets[id] = w;
	write(s);
	return {
		ok: true,
		wallet: { ...w }
	};
}
/** How many free sends left in this chat (0 if has plan = unlimited via credits path). */
function freeSendsLeft(conversationId) {
	return 9999;
}
/** Whether the next peer reply should be free to read. */
function nextPeerReplyShouldBeFree(conversationId) {
	return true;
}
/**
* Send text: first freeSendsPerChat messages in this conversation are free,
* then 1 credit each. Requires conversationId.
*
* TEMP (quick publish): normal text messages are always free (no credits / plan).
* Gifts, video, and paid unlocks still use the credit system.
*/
function spendForSendText(conversationId) {
	return {
		ok: true,
		freeLeft: 9999
	};
}
/** Can this user open a new chat? (max freeChatsOnSignup without a plan) */
function canOpenNewChat() {
	return { ok: true };
}
function addEarnings(amount, reason = "activity") {
	const s = read();
	const id = s.sessionUserId;
	if (!id || amount <= 0) return;
	const w = ensureWallet(s, id);
	w.earnings += amount;
	if (!s.earningsLedger[id]) s.earningsLedger[id] = [];
	s.earningsLedger[id].push({
		amount,
		at: Date.now(),
		reason
	});
	s.wallets[id] = w;
	write(s);
}
/** Earnings within the last ~6 months (for withdraw eligibility). */
function getEligibleEarnings(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	if (!id) return 0;
	const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
	return (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff).reduce((sum, e) => sum + e.amount, 0);
}
function createWithdrawRequest() {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		message: "Not signed in"
	};
	const profile = s.profiles[id];
	if (!profile || profile.gender !== "woman") return {
		ok: false,
		message: "Reward requests are for woman accounts."
	};
	const eligible = getEligibleEarnings(id);
	if (eligible < ECONOMY.withdrawCreditsRequired) return {
		ok: false,
		message: `Need ${ECONOMY.withdrawCreditsRequired} points (you have ${eligible}). Keep chatting to earn more.`
	};
	if (s.withdrawRequests.find((r) => r.userId === id && r.status === "pending")) return {
		ok: false,
		message: "You already have a pending reward request. Admin will review it."
	};
	const req = {
		id: uid(),
		userId: id,
		displayName: profile.displayName,
		email: profile.email,
		phone: profile.phone,
		amountCredits: ECONOMY.withdrawCreditsRequired,
		amountUsd: ECONOMY.withdrawUsd,
		status: "pending",
		createdAt: Date.now()
	};
	s.withdrawRequests.unshift(req);
	write(s);
	return {
		ok: true,
		request: req
	};
}
/** Admin: mark request paid (cash outside app) or grant credit reward. */
function adminFulfillWithdraw(requestId, mode) {
	const s = read();
	const r = s.withdrawRequests.find((x) => x.id === requestId);
	if (!r) return {
		ok: false,
		message: "Request not found"
	};
	if (r.status !== "pending") return {
		ok: false,
		message: "Already handled"
	};
	if (mode === "rejected") {
		r.status = "rejected";
		r.fulfillNote = "Rejected by admin";
		write(s);
		return { ok: true };
	}
	if (mode === "paid") {
		r.status = "paid";
		r.fulfillNote = `Cash ~$${r.amountUsd} paid outside app`;
		write(s);
		return { ok: true };
	}
	const w = ensureWallet(s, r.userId);
	const bonus = ECONOMY.withdrawCreditReward;
	w.credits += bonus;
	r.status = "credits_rewarded";
	r.fulfillNote = `Granted ${bonus} credits in-app`;
	s.wallets[r.userId] = w;
	write(s);
	return { ok: true };
}
function listWithdrawRequests() {
	return [...read().withdrawRequests].sort((a, b) => b.createdAt - a.createdAt);
}
function setWithdrawStatus(requestId, status) {
	const s = read();
	const r = s.withdrawRequests.find((x) => x.id === requestId);
	if (!r) return;
	r.status = status;
	write(s);
}
function sendSupportMessage(body) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const profile = s.profiles[id];
	const msg = {
		id: uid(),
		userId: id,
		displayName: profile?.displayName ?? "User",
		email: profile?.email ?? "",
		phone: profile?.phone ?? "",
		body: body.trim(),
		fromAdmin: Boolean(profile?.isAdmin),
		createdAt: Date.now(),
		readByAdmin: Boolean(profile?.isAdmin)
	};
	s.supportMessages.push(msg);
	write(s);
	return msg;
}
/** Admin reply shown in support thread (fromAdmin = true). */
function adminReplyToUser(opts) {
	const s = read();
	const adminId = s.sessionUserId;
	if (!adminId) throw new Error("Not signed in");
	s.profiles[adminId];
	const msg = {
		id: uid(),
		userId: opts.toUserId || adminId,
		displayName: opts.toName || "User",
		email: opts.toEmail || "",
		phone: opts.toPhone || "",
		body: opts.body.trim(),
		fromAdmin: true,
		createdAt: Date.now(),
		readByAdmin: true
	};
	s.supportMessages.push(msg);
	write(s);
	return msg;
}
function listSupportMessages() {
	return [...read().supportMessages].sort((a, b) => b.createdAt - a.createdAt);
}
function setSupportTicketStatus(email, status) {
	const s = read();
	if (!s.supportTickets) s.supportTickets = {};
	const key = email.trim().toLowerCase();
	s.supportTickets[key] = {
		status,
		closedAt: status === "closed" ? Date.now() : void 0
	};
	write(s);
}
function listSupportThreads() {
	const s = read();
	if (!s.supportTickets) s.supportTickets = {};
	const byEmail = /* @__PURE__ */ new Map();
	for (const m of s.supportMessages) {
		const key = (m.email || m.userId || "unknown").toLowerCase();
		if (!byEmail.has(key)) byEmail.set(key, []);
		byEmail.get(key).push(m);
	}
	const threads = [];
	for (const [email, msgs] of byEmail) {
		const sorted = [...msgs].sort((a, b) => a.createdAt - b.createdAt);
		const last = sorted[sorted.length - 1];
		const firstUser = sorted.find((x) => !x.fromAdmin) ?? last;
		threads.push({
			email: firstUser.email || email,
			userId: firstUser.userId,
			displayName: firstUser.displayName,
			phone: firstUser.phone,
			status: s.supportTickets[email]?.status ?? "open",
			lastAt: last.createdAt,
			preview: last.body,
			messages: sorted
		});
	}
	return threads.sort((a, b) => b.lastAt - a.lastAt);
}
function markSupportReadByAdmin() {
	const s = read();
	for (const m of s.supportMessages) if (!m.fromAdmin) m.readByAdmin = true;
	write(s);
}
/** All non-admin profiles with wallet stats (admin dashboard). */
function listUserStats() {
	const s = read();
	return Object.values(s.profiles).filter((p) => !p.isAdmin).map((p) => {
		const w = ensureWallet(s, p.userId);
		const eligible = getEligibleEarnings(p.userId);
		return {
			userId: p.userId,
			displayName: p.displayName,
			email: p.email,
			phone: p.phone,
			gender: p.gender,
			area: p.area,
			credits: w.credits,
			creditsSpent: w.creditsSpent || 0,
			creditsPurchased: w.creditsPurchased || 0,
			earnings: w.earnings || 0,
			eligibleEarnings: eligible,
			hasPlan: w.hasPlan
		};
	});
}
function listConversations() {
	const s = read();
	if (!s.sessionUserId) return [];
	return [...s.conversations].sort((a, b) => a.lastAt < b.lastAt ? 1 : -1);
}
function openLocalChat(peerId, peerKind) {
	const s = read();
	if (!s.sessionUserId) throw new Error("Not signed in");
	const existing = s.conversations.find((c) => c.peerId === peerId && c.peerKind === peerKind);
	if (existing) return existing.id;
	if (!canOpenNewChat().ok) throw new Error("CHAT_LIMIT");
	const convId = uid();
	s.conversations.push({
		id: convId,
		peerId,
		peerKind,
		lastBody: "",
		lastAt: (/* @__PURE__ */ new Date()).toISOString()
	});
	write(s);
	return convId;
}
function getMessages(conversationId) {
	return read().messages.filter((m) => m.conversationId === conversationId).map((m) => {
		const kind = m.kind ?? "text";
		const locked = typeof m.locked === "boolean" ? m.locked && (kind === "gift" || kind === "photo") : false;
		return {
			...m,
			kind,
			locked
		};
	}).sort((a, b) => a.id - b.id);
}
function getConversation(conversationId) {
	return read().conversations.find((c) => c.id === conversationId) ?? null;
}
function appendMessage(conversationId, msg) {
	const s = read();
	const conv = s.conversations.find((c) => c.id === conversationId);
	if (!conv) throw new Error("Chat not found");
	const now = msg.createdAt ?? (/* @__PURE__ */ new Date()).toISOString();
	const full = {
		id: s.messageSeq++,
		conversationId,
		sender: msg.sender,
		body: msg.body,
		kind: msg.kind ?? "text",
		payload: msg.payload,
		locked: msg.locked ?? false,
		createdAt: now
	};
	s.messages.push(full);
	conv.lastBody = full.kind === "gift" ? "🎁 Gift" : full.kind === "photo" ? "📷 Photo" : full.kind === "system" ? full.body : full.body;
	conv.lastAt = now;
	write(s);
	return full;
}
function unlockMessage(messageId) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		reason: "paywall"
	};
	const w = ensureWallet(s, id);
	const msg = s.messages.find((m) => m.id === messageId);
	if (!msg) return {
		ok: false,
		reason: "not_found"
	};
	if (!msg.locked) return { ok: true };
	const kind = msg.kind ?? "text";
	if (kind === "text" || kind === "system") {
		msg.locked = false;
		write(s);
		return { ok: true };
	}
	if (s.profiles[id]?.isAdmin) {
		msg.locked = false;
		write(s);
		return { ok: true };
	}
	if (!w.hasPlan) return {
		ok: false,
		reason: "need_plan"
	};
	const cost = kind === "gift" ? ECONOMY.unlockGiftCredits : kind === "photo" ? ECONOMY.unlockPhotoCredits : ECONOMY.unlockMessageCredits;
	if (w.credits < cost) return {
		ok: false,
		reason: "paywall"
	};
	w.credits -= cost;
	msg.locked = false;
	s.wallets[id] = w;
	write(s);
	return { ok: true };
}
//#endregion
export { sendSupportMessage as A, localSignIn as C, nextPeerReplyShouldBeFree as D, markSupportReadByAdmin as E, spendForSendText as F, unlockMessage as I, ECONOMY as L, setSupportTicketStatus as M, setWithdrawStatus as N, openLocalChat as O, spendCredits as P, GIFT_PRESETS as R, listWithdrawRequests as S, localSignUp as T, listConversations as _, adminReplyToUser as a, listSupportThreads as b, freeSendsLeft as c, getMessages as d, getPayoutPaypal as f, getWallet as g, getSessionUserId as h, adminGrantCreditsToEmail as i, setPayoutPaypal as j, saveLocalProfile as k, getConversation as l, getSessionAccount as m, addEarnings as n, appendMessage as o, getProfile as p, adminFulfillWithdraw as r, createWithdrawRequest as s, addCredits as t, getEligibleEarnings as u, listOtherLocalProfiles as v, localSignOut as w, listUserStats as x, listSupportMessages as y, HOBBY_OPTIONS as z };
