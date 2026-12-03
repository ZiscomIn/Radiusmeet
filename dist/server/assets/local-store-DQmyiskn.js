//#region src/lib/economy.ts
/**
* RadiusMeet freemium economy (coin-style chat apps).
*/
var ECONOMY = {
	/** Max free conversations for a new account (no plan). */
	freeChatsOnSignup: 10,
	/**
	* Free outgoing text messages per DAY, counted across all chats (task 16).
	* Resets at midnight on the phone's own clock. Only used while the chat paywall is ON.
	*/
	freeMessagesPerDayWomen: 50,
	/** Men (and anyone not set as a woman) get this many free messages a day. */
	freeMessagesPerDayMen: 10,
	/**
	* Gifts (all GIFT_PRESETS are "special" gifts) always cost credits for men.
	* Women get this many free gifts per day, then pay like everyone else.
	* Count still waiting on the owner (questions.md Q15); 3 is the placeholder.
	*/
	womanFreeGiftsPerDay: 3,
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
	/**
	* Voice-only calls. Paid on purpose (cheaper than video) so nobody can
	* spam-call women for free. Same flow as video: connect fee, refunded on no answer.
	*/
	audioFreeSeconds: 10,
	audioCreditsPerMinute: 10,
	audioCallStartCredits: 3,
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
/**
* Is the text-chat paywall active? The runtime override can only turn it ON,
* never off, so editing storage can't be used to skip charges.
*/
function isChatPaywallEnabled() {
	try {
		return typeof localStorage !== "undefined" && localStorage.getItem("radiusmeet.chatPaywall") === "1";
	} catch {
		return false;
	}
}
/** Free text messages per day for this gender (task 16). */
function freeMessagesPerDayFor(gender) {
	return gender === "woman" ? ECONOMY.freeMessagesPerDayWomen : ECONOMY.freeMessagesPerDayMen;
}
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
		messageSeq: 1,
		blocks: {},
		reports: [],
		callRatings: []
	};
}
function read() {
	if (typeof localStorage === "undefined") return emptyStore();
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return emptyStore();
		const parsed = {
			...emptyStore(),
			...JSON.parse(raw)
		};
		if (parsed.sessionUserId && parsed.conversations.some((c) => !c.ownerId)) {
			for (const c of parsed.conversations) if (!c.ownerId) c.ownerId = parsed.sessionUserId;
			write(parsed);
		}
		return parsed;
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
function randomSalt() {
	const b = crypto.getRandomValues(/* @__PURE__ */ new Uint8Array(16));
	return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
async function hashPassword(password, salt) {
	const data = new TextEncoder().encode(salt + password);
	const digest = await crypto.subtle.digest("SHA-256", data);
	return Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, "0")).join("");
}
async function localSignUp(email, password) {
	const e = email.trim().toLowerCase();
	if (!e || password.length < 4) return {
		ok: false,
		error: "Email and password (min 4 chars) required."
	};
	const salt = randomSalt();
	const passwordHash = await hashPassword(password, salt);
	const s = read();
	if (s.accounts[e]) return {
		ok: false,
		error: "Account already exists on this phone. Sign in instead."
	};
	const userId = uid();
	s.accounts[e] = {
		userId,
		email: e,
		salt,
		passwordHash
	};
	s.wallets[userId] = emptyWallet();
	s.sessionUserId = userId;
	write(s);
	return { ok: true };
}
async function localSignIn(email, password) {
	const e = email.trim().toLowerCase();
	const fail = {
		ok: false,
		error: "Wrong email or password on this device."
	};
	const acc = read().accounts[e];
	if (!acc) return fail;
	let migrate = false;
	if (acc.passwordHash && acc.salt) {
		if (await hashPassword(password, acc.salt) !== acc.passwordHash) return fail;
	} else if (typeof acc.password === "string" && acc.password === password) migrate = true;
	else return fail;
	const salt = migrate ? randomSalt() : "";
	const passwordHash = migrate ? await hashPassword(password, salt) : "";
	const s = read();
	const cur = s.accounts[e];
	if (!cur) return fail;
	if (migrate) {
		cur.salt = salt;
		cur.passwordHash = passwordHash;
		delete cur.password;
	}
	s.sessionUserId = cur.userId;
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
/** Presence heartbeat (task 7d) for the signed-in account. */
function touchLocalPresence(now = Date.now()) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!p) return null;
	p.lastActiveAt = now;
	write(s);
	return { ...p };
}
/** Set my status (task 13). */
function setLocalStatus(status) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!p) return null;
	p.status = status;
	write(s);
	return { ...p };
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
		isAdmin: data.isAdmin,
		lastActiveAt: data.lastActiveAt ?? s.profiles[userId]?.lastActiveAt,
		status: data.status ?? s.profiles[userId]?.status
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
var spendListener = null;
function setSpendListener(fn) {
	spendListener = fn;
}
function notifySpend(amount, reason, ref) {
	try {
		spendListener?.(amount, reason, ref);
	} catch {}
}
/** Give back credits that were spent (e.g. unanswered call fee). Does not grant a plan. */
function refundCredits(amount) {
	const s = read();
	const id = s.sessionUserId;
	if (!id || amount <= 0) return getWallet();
	const w = ensureWallet(s, id);
	w.credits += amount;
	w.creditsSpent = Math.max(0, (w.creditsSpent || 0) - amount);
	s.wallets[id] = w;
	write(s);
	return { ...w };
}
/** Replace the local wallet cache with the server-held wallet (backend mode). */
function setWalletFromServer(server) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return;
	const w = ensureWallet(s, id);
	w.credits = server.credits;
	w.hasPlan = server.hasPlan;
	if (typeof server.creditsSpent === "number") w.creditsSpent = server.creditsSpent;
	if (typeof server.creditsPurchased === "number") w.creditsPurchased = server.creditsPurchased;
	w.womanBonusGranted = true;
	s.wallets[id] = w;
	write(s);
}
/** Set or clear the admin flag on the current profile (backend mode: from the custom claim). */
function setLocalAdminFlag(isAdmin) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!id || !p || Boolean(p.isAdmin) === isAdmin) return;
	p.isAdmin = isAdmin;
	write(s);
}
function spendCredits(amount, meta) {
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
	notifySpend(amount, meta?.reason ?? "spend", meta?.ref);
	return {
		ok: true,
		wallet: { ...w }
	};
}
/** Count peer text messages in a conversation. */
function countPeerTexts(conversationId) {
	return read().messages.filter((m) => m.conversationId === conversationId && m.sender === "peer" && (m.kind ?? "text") === "text").length;
}
function sameLocalDay(iso, now) {
	const d = new Date(iso);
	return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}
/** My sends of this kind today (phone's own calendar day), across all my chats (task 16). */
function countMySendsToday(kind = "text", now = /* @__PURE__ */ new Date()) {
	const s = read();
	const me = s.sessionUserId;
	if (!me) return 0;
	const mine = new Set(s.conversations.filter((c) => c.ownerId === me).map((c) => c.id));
	return s.messages.filter((m) => mine.has(m.conversationId) && m.sender === "me" && (m.kind ?? "text") === kind && sameLocalDay(m.createdAt, now)).length;
}
/** Free text messages per day for the signed-in account (woman 50 / others 10 by default). */
function freeMessagesPerDay() {
	const s = read();
	const id = s.sessionUserId;
	return freeMessagesPerDayFor(id ? s.profiles[id]?.gender : void 0);
}
/**
* Free sends left TODAY, across all chats (9999 = unlimited). The argument is ignored
* (kept so older callers still work): the free count is daily, not per chat.
*/
function freeSendsLeft(_conversationId) {
	if (!isChatPaywallEnabled()) return 9999;
	const s = read();
	const id = s.sessionUserId;
	if (!id) return 0;
	if (ensureWallet(s, id).hasPlan || s.profiles[id]?.isAdmin) return 9999;
	return Math.max(0, freeMessagesPerDay() - countMySendsToday("text"));
}
/** Women: free gifts left today (task 16). Men always pay for gifts, so 0. */
function freeGiftsLeftToday() {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!p || p.gender !== "woman" || p.isAdmin) return 0;
	return Math.max(0, ECONOMY.womanFreeGiftsPerDay - countMySendsToday("gift"));
}
/** Whether the next peer reply should be free to read. */
function nextPeerReplyShouldBeFree(conversationId) {
	if (!isChatPaywallEnabled()) return true;
	const s = read();
	const id = s.sessionUserId;
	if (!id) return false;
	if (ensureWallet(s, id).hasPlan || s.profiles[id]?.isAdmin) return true;
	return countPeerTexts(conversationId) < ECONOMY.freeReadsPerChat;
}
/**
* Send text: the first freeMessagesPerDay messages each day (all chats together) are free,
* then sendMessageCredits each. Free for everyone when the paywall switch is off.
*/
function spendForSendText(conversationId) {
	if (!isChatPaywallEnabled()) return {
		ok: true,
		freeLeft: 9999
	};
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		reason: "paywall"
	};
	const w = ensureWallet(s, id);
	if (s.profiles[id]?.isAdmin) return {
		ok: true,
		freeLeft: 9999
	};
	const perDay = freeMessagesPerDay();
	const used = countMySendsToday("text");
	if (used < perDay) return {
		ok: true,
		freeLeft: perDay - used - 1
	};
	if (w.credits >= ECONOMY.sendMessageCredits) {
		w.credits -= ECONOMY.sendMessageCredits;
		w.creditsSpent = (w.creditsSpent ?? 0) + ECONOMY.sendMessageCredits;
		s.wallets[id] = w;
		write(s);
		notifySpend(ECONOMY.sendMessageCredits, "text", conversationId);
		return {
			ok: true,
			freeLeft: 0
		};
	}
	return {
		ok: false,
		reason: "paywall"
	};
}
/** Can this user open a new chat? (max freeChatsOnSignup without a plan) */
function canOpenNewChat() {
	if (!isChatPaywallEnabled()) return { ok: true };
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		reason: "chat_limit"
	};
	if (ensureWallet(s, id).hasPlan || s.profiles[id]?.isAdmin) return { ok: true };
	if (s.conversations.filter((c) => c.ownerId === id).length >= ECONOMY.freeChatsOnSignup) return {
		ok: false,
		reason: "chat_limit"
	};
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
	const me = s.sessionUserId;
	return s.conversations.filter((c) => c.ownerId === me).sort((a, b) => a.lastAt < b.lastAt ? 1 : -1);
}
function openLocalChat(peerId, peerKind, opts) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const existing = s.conversations.find((c) => c.ownerId === id && c.peerId === peerId && c.peerKind === peerKind);
	if (existing) return existing.id;
	if (!opts?.bypassLimit) {
		if (!canOpenNewChat().ok) throw new Error("CHAT_LIMIT");
	}
	const convId = uid();
	s.conversations.push({
		id: convId,
		peerId,
		peerKind,
		ownerId: id,
		lastBody: "",
		lastAt: (/* @__PURE__ */ new Date()).toISOString()
	});
	write(s);
	return convId;
}
function getMessages(conversationId) {
	return read().messages.filter((m) => m.conversationId === conversationId).map((m) => {
		const kind = m.kind ?? "text";
		const paywall = isChatPaywallEnabled();
		const locked = typeof m.locked === "boolean" ? m.locked && (paywall || kind === "gift" || kind === "photo") : false;
		return {
			...m,
			kind,
			locked
		};
	}).sort((a, b) => a.id - b.id);
}
function getConversation(conversationId) {
	const s = read();
	return s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId) ?? null;
}
function appendMessage(conversationId, msg) {
	const s = read();
	const conv = s.conversations.find((c) => c.id === conversationId);
	if (!conv) throw new Error("Chat not found");
	const dup = msg.remoteId ? s.messages.find((m) => m.remoteId === msg.remoteId && m.conversationId === conversationId) : null;
	if (dup) return dup;
	const now = msg.createdAt ?? (/* @__PURE__ */ new Date()).toISOString();
	const full = {
		id: s.messageSeq++,
		conversationId,
		sender: msg.sender,
		body: msg.body,
		kind: msg.kind ?? "text",
		payload: msg.payload,
		locked: msg.locked ?? false,
		createdAt: now,
		...msg.remoteId ? { remoteId: msg.remoteId } : {}
	};
	s.messages.push(full);
	conv.lastBody = full.kind === "gift" ? "🎁 Gift" : full.kind === "photo" ? "📷 Photo" : full.kind === "system" ? full.body : full.body;
	conv.lastAt = now;
	write(s);
	return full;
}
/** Firestore conversation summary -> local inbox row (BUG-017). Creates the local chat if needed (no chat limit: the peer started it). */
function applyRemoteConversation(peerId, info) {
	const s = read();
	const me = s.sessionUserId;
	if (!me) return null;
	let conv = s.conversations.find((c) => c.ownerId === me && c.peerId === peerId && c.peerKind === "user");
	if (!conv) {
		conv = {
			id: uid(),
			peerId,
			peerKind: "user",
			ownerId: me,
			lastBody: "",
			lastAt: info.lastAt
		};
		s.conversations.push(conv);
	}
	if (info.lastAt >= conv.lastAt || !conv.lastBody) {
		conv.lastBody = info.lastBody;
		conv.lastAt = info.lastAt;
	}
	conv.unread = info.unread;
	write(s);
	return conv.id;
}
/** Merge Firestore messages into a local chat (BUG-017). Returns how many were new. */
function mergeRemoteMessages(conversationId, rows) {
	const s = read();
	const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
	if (!conv) return 0;
	const seen = new Set(s.messages.filter((m) => m.conversationId === conversationId && m.remoteId).map((m) => m.remoteId));
	let added = 0;
	for (const r of rows) {
		if (seen.has(r.remoteId)) continue;
		seen.add(r.remoteId);
		const peerCount = s.messages.filter((m) => m.conversationId === conversationId && m.sender === "peer").length;
		const me = s.sessionUserId;
		const paid = ensureWallet(s, me).hasPlan || Boolean(s.profiles[me]?.isAdmin);
		const locked = !r.mine && r.kind === "text" && isChatPaywallEnabled() && !paid && peerCount >= ECONOMY.freeReadsPerChat;
		s.messages.push({
			id: s.messageSeq++,
			conversationId,
			sender: r.mine ? "me" : "peer",
			body: r.body,
			kind: r.kind,
			payload: r.payload,
			locked,
			createdAt: r.createdAt,
			remoteId: r.remoteId
		});
		if (r.createdAt >= conv.lastAt) {
			conv.lastAt = r.createdAt;
			conv.lastBody = r.kind === "gift" ? "🎁 Gift" : r.kind === "photo" ? "📷 Photo" : r.body;
		}
		added++;
	}
	if (added) write(s);
	return added;
}
function setLocalUnread(conversationId, unread) {
	const s = read();
	const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
	if (!conv || conv.unread === unread) return;
	conv.unread = unread;
	write(s);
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
	if (kind === "system" || kind === "text" && !isChatPaywallEnabled()) {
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
	w.creditsSpent = (w.creditsSpent || 0) + cost;
	msg.locked = false;
	s.wallets[id] = w;
	write(s);
	notifySpend(cost, `unlock_${kind}`, String(messageId));
	return { ok: true };
}
function listBlockedPeers(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	return id ? [...s.blocks[id] ?? []] : [];
}
function setPeerBlocked(peerId, blocked) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const cur = new Set(s.blocks[id] ?? []);
	if (blocked) cur.add(peerId);
	else cur.delete(peerId);
	s.blocks[id] = [...cur];
	write(s);
}
/** Either side blocked the other (same-device accounts; remote blocks are checked via Firestore). */
function isBlockedEitherWay(peerId) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return false;
	return Boolean(s.blocks[id]?.includes(peerId) || s.blocks[peerId]?.includes(id));
}
function addLocalReport(r) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const p = s.profiles[id];
	const report = {
		...r,
		id: uid(),
		reporterId: id,
		reporterName: p?.displayName ?? "User",
		reporterEmail: p?.email ?? "",
		createdAt: Date.now(),
		status: "open"
	};
	s.reports.push(report);
	write(s);
	return report;
}
function listLocalReports() {
	return [...read().reports].sort((a, b) => b.createdAt - a.createdAt);
}
function setLocalReportStatus(reportId, status) {
	const s = read();
	const rep = s.reports.find((x) => x.id === reportId);
	if (!rep) return false;
	rep.status = status;
	write(s);
	return true;
}
function addLocalCallRating(r) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) throw new Error("Not signed in");
	const rating = {
		...r,
		id: uid(),
		raterId: id,
		raterName: s.profiles[id]?.displayName ?? "User",
		createdAt: Date.now()
	};
	s.callRatings.push(rating);
	write(s);
	return rating;
}
function listLocalCallRatings() {
	return [...read().callRatings].sort((a, b) => b.createdAt - a.createdAt);
}
//#endregion
export { spendForSendText as $, listUserStats as A, saveLocalProfile as B, listBlockedPeers as C, listOtherLocalProfiles as D, listLocalReports as E, markSupportReadByAdmin as F, setLocalUnread as G, setLocalAdminFlag as H, mergeRemoteMessages as I, setSpendListener as J, setPayoutPaypal as K, nextPeerReplyShouldBeFree as L, localSignIn as M, localSignOut as N, listSupportMessages as O, localSignUp as P, spendCredits as Q, openLocalChat as R, isBlockedEitherWay as S, listLocalCallRatings as T, setLocalReportStatus as U, sendSupportMessage as V, setLocalStatus as W, setWalletFromServer as X, setSupportTicketStatus as Y, setWithdrawStatus as Z, getPayoutPaypal as _, adminFulfillWithdraw as a, isChatPaywallEnabled as at, getSessionUserId as b, appendMessage as c, freeGiftsLeftToday as d, touchLocalPresence as et, freeMessagesPerDay as f, getMessages as g, getEligibleEarnings as h, addLocalReport as i, HOBBY_OPTIONS as it, listWithdrawRequests as j, listSupportThreads as k, applyRemoteConversation as l, getConversation as m, addEarnings as n, ECONOMY as nt, adminGrantCreditsToEmail as o, freeSendsLeft as p, setPeerBlocked as q, addLocalCallRating as r, GIFT_PRESETS as rt, adminReplyToUser as s, addCredits as t, unlockMessage as tt, createWithdrawRequest as u, getProfile as v, listConversations as w, getWallet as x, getSessionAccount as y, refundCredits as z };
