//#region src/lib/geo.ts
/**
* Task 37: radius search with location privacy.
*
* Only a rounded ~1 km area is ever stored or shared: a 6-character geohash (cell about
* 1.2 km x 0.6 km). Exact coordinates are dropped as soon as the geohash is made.
* Distances between people are measured between cell centres and shown rounded, never
* below "Under 2 km". Free: no paid maps, an offline city list, Firestore range queries.
*/
var BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
var GEOHASH_RE = /^[0-9bcdefghjkmnpqrstuvwxyz]{6}$/;
function encodeGeohash(lat, lng, precision = 6) {
	let latMin = -90, latMax = 90, lngMin = -180, lngMax = 180;
	let hash = "";
	let bit = 0, ch = 0, even = true;
	while (hash.length < precision) {
		if (even) {
			const mid = (lngMin + lngMax) / 2;
			if (lng >= mid) {
				ch = ch << 1 | 1;
				lngMin = mid;
			} else {
				ch <<= 1;
				lngMax = mid;
			}
		} else {
			const mid = (latMin + latMax) / 2;
			if (lat >= mid) {
				ch = ch << 1 | 1;
				latMin = mid;
			} else {
				ch <<= 1;
				latMax = mid;
			}
		}
		even = !even;
		if (++bit === 5) {
			hash += BASE32[ch];
			bit = 0;
			ch = 0;
		}
	}
	return hash;
}
/** Centre and size (degrees) of a geohash cell. */
function decodeGeohash(hash) {
	let latMin = -90, latMax = 90, lngMin = -180, lngMax = 180;
	let even = true;
	for (const c of hash) {
		const v = BASE32.indexOf(c);
		if (v < 0) break;
		for (let b = 4; b >= 0; b--) {
			const on = v >> b & 1;
			if (even) {
				const mid = (lngMin + lngMax) / 2;
				if (on) lngMin = mid;
				else lngMax = mid;
			} else {
				const mid = (latMin + latMax) / 2;
				if (on) latMin = mid;
				else latMax = mid;
			}
			even = !even;
		}
	}
	return {
		lat: (latMin + latMax) / 2,
		lng: (lngMin + lngMax) / 2,
		latErr: (latMax - latMin) / 2,
		lngErr: (lngMax - lngMin) / 2
	};
}
function isValidGeohash(h) {
	return typeof h === "string" && GEOHASH_RE.test(h);
}
/** Haversine distance in km. */
function haversineKm(lat1, lng1, lat2, lng2) {
	const R = 6371;
	const toRad = (d) => d * Math.PI / 180;
	const dLat = toRad(lat2 - lat1);
	const dLng = toRad(lng2 - lng1);
	const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Distance between two rounded areas (cell centres), km. */
function geohashDistanceKm(a, b) {
	const p = decodeGeohash(a);
	const q = decodeGeohash(b);
	return haversineKm(p.lat, p.lng, q.lat, q.lng);
}
/** Rounded label shown to others: never more exact than "Under 2 km". */
function distanceLabel(km) {
	if (km == null || !Number.isFinite(km)) return null;
	if (km < 2) return "Under 2 km away";
	if (km < 10) return `About ${Math.round(km)} km away`;
	if (km < 100) return `About ${Math.round(km / 5) * 5} km away`;
	return `About ${Math.round(km / 10) * 10} km away`;
}
var RADIUS_CHOICES = [
	{
		id: 2,
		label: "2 km"
	},
	{
		id: 5,
		label: "5 km"
	},
	{
		id: 10,
		label: "10 km"
	},
	{
		id: 25,
		label: "25 km"
	},
	{
		id: 50,
		label: "50 km"
	},
	{
		id: 100,
		label: "100 km"
	},
	{
		id: "country",
		label: "My country"
	},
	{
		id: "world",
		label: "Worldwide",
		silver: true
	}
];
function isRadiusChoice(v) {
	return RADIUS_CHOICES.some((r) => r.id === v);
}
/** Snap an old saved radius (setup had 20/50/100) to the nearest choice. */
function snapRadius(km) {
	const kms = [
		2,
		5,
		10,
		25,
		50,
		100
	];
	if (!km || !Number.isFinite(km)) return 50;
	return kms.reduce((best, k) => Math.abs(k - km) < Math.abs(best - km) ? k : best, 50);
}
/** Silver badge or higher (Star and admin too) unlocks Worldwide and travel mode. */
function hasSilverOrAbove(badge, star, admin) {
	return Boolean(admin || star || badge === "silver" || badge === "gold" || badge === "diamond");
}
/**
* Prefix ranges that cover a circle of radiusKm around `center` (a geohash). Uses the
* 3x3 cells around the centre at a precision whose cells are at least radiusKm tall,
* so every point within the radius is inside one of them. Max 9 queries.
*/
function geohashQueryPrefixes(center, radiusKm) {
	const side = [
		0,
		4992,
		624,
		156,
		19.5,
		4.9
	];
	let p = 1;
	for (let i = 5; i >= 1; i--) if (side[i] >= radiusKm) {
		p = i;
		break;
	}
	const c = decodeGeohash(center.slice(0, p));
	const out = /* @__PURE__ */ new Set();
	for (const dy of [
		-1,
		0,
		1
	]) for (const dx of [
		-1,
		0,
		1
	]) {
		const lat = Math.max(-89.999, Math.min(89.999, c.lat + dy * 2 * c.latErr));
		let lng = c.lng + dx * 2 * c.lngErr;
		if (lng > 180) lng -= 360;
		if (lng < -180) lng += 360;
		out.add(encodeGeohash(lat, lng, p));
	}
	return [...out];
}
var CITIES = [
	{
		name: "Delhi",
		country: "IN",
		lat: 28.61,
		lng: 77.21
	},
	{
		name: "Mumbai",
		country: "IN",
		lat: 19.08,
		lng: 72.88
	},
	{
		name: "Bangalore",
		country: "IN",
		lat: 12.97,
		lng: 77.59
	},
	{
		name: "Hyderabad",
		country: "IN",
		lat: 17.39,
		lng: 78.49
	},
	{
		name: "Chennai",
		country: "IN",
		lat: 13.08,
		lng: 80.27
	},
	{
		name: "Kolkata",
		country: "IN",
		lat: 22.57,
		lng: 88.36
	},
	{
		name: "Pune",
		country: "IN",
		lat: 18.52,
		lng: 73.86
	},
	{
		name: "Ahmedabad",
		country: "IN",
		lat: 23.02,
		lng: 72.57
	},
	{
		name: "Jaipur",
		country: "IN",
		lat: 26.91,
		lng: 75.79
	},
	{
		name: "Chandigarh",
		country: "IN",
		lat: 30.73,
		lng: 76.78
	},
	{
		name: "Ludhiana",
		country: "IN",
		lat: 30.9,
		lng: 75.86
	},
	{
		name: "Amritsar",
		country: "IN",
		lat: 31.63,
		lng: 74.87
	},
	{
		name: "Lucknow",
		country: "IN",
		lat: 26.85,
		lng: 80.95
	},
	{
		name: "Goa",
		country: "IN",
		lat: 15.5,
		lng: 73.83
	},
	{
		name: "Kochi",
		country: "IN",
		lat: 9.93,
		lng: 76.27
	},
	{
		name: "Karachi",
		country: "PK",
		lat: 24.86,
		lng: 67.01
	},
	{
		name: "Lahore",
		country: "PK",
		lat: 31.55,
		lng: 74.34
	},
	{
		name: "Dhaka",
		country: "BD",
		lat: 23.81,
		lng: 90.41
	},
	{
		name: "Kathmandu",
		country: "NP",
		lat: 27.72,
		lng: 85.32
	},
	{
		name: "Colombo",
		country: "LK",
		lat: 6.93,
		lng: 79.86
	},
	{
		name: "Dubai",
		country: "AE",
		lat: 25.2,
		lng: 55.27
	},
	{
		name: "Riyadh",
		country: "SA",
		lat: 24.71,
		lng: 46.68
	},
	{
		name: "Singapore",
		country: "SG",
		lat: 1.35,
		lng: 103.82
	},
	{
		name: "Kuala Lumpur",
		country: "MY",
		lat: 3.14,
		lng: 101.69
	},
	{
		name: "Bangkok",
		country: "TH",
		lat: 13.76,
		lng: 100.5
	},
	{
		name: "Jakarta",
		country: "ID",
		lat: -6.2,
		lng: 106.85
	},
	{
		name: "Manila",
		country: "PH",
		lat: 14.6,
		lng: 120.98
	},
	{
		name: "Tokyo",
		country: "JP",
		lat: 35.68,
		lng: 139.69
	},
	{
		name: "Seoul",
		country: "KR",
		lat: 37.57,
		lng: 126.98
	},
	{
		name: "Sydney",
		country: "AU",
		lat: -33.87,
		lng: 151.21
	},
	{
		name: "Melbourne",
		country: "AU",
		lat: -37.81,
		lng: 144.96
	},
	{
		name: "Auckland",
		country: "NZ",
		lat: -36.85,
		lng: 174.76
	},
	{
		name: "London",
		country: "GB",
		lat: 51.51,
		lng: -.13
	},
	{
		name: "Manchester",
		country: "GB",
		lat: 53.48,
		lng: -2.24
	},
	{
		name: "Paris",
		country: "FR",
		lat: 48.86,
		lng: 2.35
	},
	{
		name: "Berlin",
		country: "DE",
		lat: 52.52,
		lng: 13.4
	},
	{
		name: "Amsterdam",
		country: "NL",
		lat: 52.37,
		lng: 4.9
	},
	{
		name: "Madrid",
		country: "ES",
		lat: 40.42,
		lng: -3.7
	},
	{
		name: "Rome",
		country: "IT",
		lat: 41.9,
		lng: 12.5
	},
	{
		name: "Istanbul",
		country: "TR",
		lat: 41.01,
		lng: 28.98
	},
	{
		name: "Cairo",
		country: "EG",
		lat: 30.04,
		lng: 31.24
	},
	{
		name: "Lagos",
		country: "NG",
		lat: 6.52,
		lng: 3.38
	},
	{
		name: "Nairobi",
		country: "KE",
		lat: -1.29,
		lng: 36.82
	},
	{
		name: "Johannesburg",
		country: "ZA",
		lat: -26.2,
		lng: 28.05
	},
	{
		name: "New York",
		country: "US",
		lat: 40.71,
		lng: -74.01
	},
	{
		name: "Los Angeles",
		country: "US",
		lat: 34.05,
		lng: -118.24
	},
	{
		name: "Chicago",
		country: "US",
		lat: 41.88,
		lng: -87.63
	},
	{
		name: "Toronto",
		country: "CA",
		lat: 43.65,
		lng: -79.38
	},
	{
		name: "Vancouver",
		country: "CA",
		lat: 49.28,
		lng: -123.12
	},
	{
		name: "Mexico City",
		country: "MX",
		lat: 19.43,
		lng: -99.13
	},
	{
		name: "Sao Paulo",
		country: "BR",
		lat: -23.55,
		lng: -46.63
	},
	{
		name: "Buenos Aires",
		country: "AR",
		lat: -34.6,
		lng: -58.38
	}
];
function findCity(name) {
	const n = name.trim().toLowerCase();
	if (!n) return null;
	return CITIES.find((c) => c.name.toLowerCase() === n) ?? CITIES.find((c) => n.includes(c.name.toLowerCase())) ?? null;
}
/** Nearest city in the offline list (within 80 km), for a city name and country without the network. */
function nearestCity(geohash) {
	const p = decodeGeohash(geohash);
	let best = null;
	let bestKm = 80;
	for (const c of CITIES) {
		const d = haversineKm(p.lat, p.lng, c.lat, c.lng);
		if (d < bestKm) {
			bestKm = d;
			best = c;
		}
	}
	return best;
}
function cityGeohash(c) {
	return encodeGeohash(c.lat, c.lng);
}
var CONSENT_KEY = "radiusmeet.locationConsent.v1";
function getLocationConsent() {
	if (typeof localStorage === "undefined") return null;
	const v = localStorage.getItem(CONSENT_KEY);
	return v === "granted" || v === "declined" ? v : null;
}
function setLocationConsent(v) {
	if (typeof localStorage !== "undefined") localStorage.setItem(CONSENT_KEY, v);
}
/**
* Coarse position, rounded at once to a geohash. The exact coordinates never leave this
* function. Low accuracy only (Android: ACCESS_COARSE_LOCATION).
*/
function getRoundedPosition(timeoutMs = 12e3) {
	return new Promise((resolve, reject) => {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			reject(/* @__PURE__ */ new Error("Location not supported on this device."));
			return;
		}
		navigator.geolocation.getCurrentPosition((pos) => {
			const geohash = encodeGeohash(pos.coords.latitude, pos.coords.longitude);
			const c = decodeGeohash(geohash);
			resolve({
				geohash,
				lat: Math.round(c.lat * 100) / 100,
				lng: Math.round(c.lng * 100) / 100
			});
		}, (err) => reject(new Error(err.message || "Could not get location.")), {
			enableHighAccuracy: false,
			timeout: timeoutMs,
			maximumAge: 6e5
		});
	});
}
/** Stable fake distance (km) for a sample profile: a spread from under 1 km to ~150 km. */
function sampleDistanceKm(id) {
	const seed = id.split("").reduce((a, ch) => (a * 33 + ch.charCodeAt(0)) % 100003, 11);
	const buckets = [
		.8,
		1.5,
		3,
		4,
		7,
		9,
		14,
		18,
		22,
		30,
		38,
		45,
		60,
		75,
		90,
		120,
		150
	];
	return buckets[seed % buckets.length];
}
//#endregion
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
/**
* Men <-> women only (task 20). Exactly one side must be a woman. Nonbinary accounts are on the
* men's side (same as their free limits).
*/
function isWomanSide(gender) {
	return gender === "woman";
}
function canPairGenders(a, b) {
	if (!a || !b) return true;
	return isWomanSide(a) !== isWomanSide(b);
}
var BATCH3 = {
	/** Task 24: a woman earns this share of the tokens men spend on her. */
	earningsShare: .1,
	/**
	* Task 26/27/25: dollar value of one token = the cheapest price a buyer pays per token
	* (biggest pack, no bonus). Earnings are kept in tokens; USD = tokens x this.
	* Converting earnings to tokens is then 1:1 (same price buyers pay).
	*/
	tokenUsd: 19.99 / 300,
	/** Task 25: minimum withdraw, in USD. */
	withdrawMinUsd: 20,
	/** Task 25: pending withdraw requests are auto-checked after this long. */
	withdrawAutoApproveMs: 6048e5,
	/** Task 8: daily login reward (men side only). */
	dailyRewardMen: 2,
	dailyStreakBonus: 5,
	dailyStreakDays: 7,
	/** Task 23: "Gift tokens" amounts a man can send. */
	giftTokenAmounts: [
		10,
		25,
		50,
		100
	],
	/** Task 28: distinct reporters before the person is hidden from them + flagged to the admin. */
	reportsToHide: 3,
	/** Task 29: after a selfie warning, the account is banned automatically after this long. */
	selfieWarnMs: 1728e5,
	/** Task 27: badge window. */
	badgeWindowMs: 2592e6
};
/** Task 27: badge from USD spent in the last 30 days. */
function badgeForSpendUsd(usd) {
	if (usd >= 100) return "diamond";
	if (usd >= 25) return "gold";
	if (usd >= 5) return "silver";
	return "bronze";
}
var BADGE_INFO = {
	bronze: {
		label: "Bronze",
		emoji: "🥉",
		bonus: 0
	},
	silver: {
		label: "Silver",
		emoji: "🥈",
		bonus: 0
	},
	gold: {
		label: "Gold",
		emoji: "🥇",
		bonus: .05
	},
	diamond: {
		label: "Diamond",
		emoji: "💎",
		bonus: .1
	},
	star: {
		label: "Star",
		emoji: "⭐",
		bonus: 0
	}
};
function tokensToUsd(tokens) {
	return Math.round(tokens * BATCH3.tokenUsd * 100) / 100;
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
		callRatings: [],
		spendLedger: [],
		dailyRewards: {},
		adminBlocks: {}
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
/** Task 37: update my rounded area / country / privacy / travel city. */
function setLocalLocationPrefs(fields) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!p) return null;
	if (fields.geohash !== void 0) p.geohash = fields.geohash && isValidGeohash(fields.geohash) ? fields.geohash : null;
	if (fields.country !== void 0) p.country = fields.country;
	if (fields.area !== void 0 && fields.area.trim()) p.area = fields.area.trim();
	const woman = p.gender === "woman";
	if (fields.hideDistance !== void 0) p.hideDistance = woman && fields.hideDistance;
	if (fields.hideNearby !== void 0) p.hideNearby = woman && fields.hideNearby;
	if (fields.travelCity !== void 0) p.travelCity = fields.travelCity;
	p.lat = null;
	p.lng = null;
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
		lat: null,
		lng: null,
		searchRadiusKm: data.searchRadiusKm,
		geohash: data.lat != null && data.lng != null ? encodeGeohash(data.lat, data.lng) : data.geohash !== void 0 ? data.geohash && isValidGeohash(data.geohash) ? data.geohash : null : s.profiles[userId]?.geohash ?? null,
		country: data.country !== void 0 ? data.country : data.lat != null && data.lng != null ? nearestCity(encodeGeohash(data.lat, data.lng))?.country ?? s.profiles[userId]?.country ?? null : s.profiles[userId]?.country ?? findCity(data.area || "")?.country ?? null,
		hideDistance: data.gender === "woman" ? data.hideDistance ?? s.profiles[userId]?.hideDistance ?? false : false,
		hideNearby: data.gender === "woman" ? data.hideNearby ?? s.profiles[userId]?.hideNearby ?? false : false,
		travelCity: data.travelCity !== void 0 ? data.travelCity : s.profiles[userId]?.travelCity ?? null,
		isAdmin: data.isAdmin,
		lastActiveAt: data.lastActiveAt ?? s.profiles[userId]?.lastActiveAt,
		status: data.status ?? s.profiles[userId]?.status,
		star: s.profiles[userId]?.star ?? (data.star || void 0),
		banned: s.profiles[userId]?.banned,
		bannedReason: s.profiles[userId]?.bannedReason,
		selfie: s.profiles[userId]?.selfie,
		selfieReview: s.profiles[userId]?.selfieReview,
		selfieWarnAt: s.profiles[userId]?.selfieWarnAt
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
	const bonus = packCredits > 0 ? Math.floor(packCredits * BADGE_INFO[spenderBadgeOf(s, id)].bonus) : 0;
	w.credits += packCredits + bonus;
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
	if (meta?.conversationId && meta.kind) recordSpend(s, id, meta.conversationId, meta.kind, amount);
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
	if (womanReplyIsFree(s, id, conversationId)) return true;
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
	if (womanReplyIsFree(s, id, conversationId)) return {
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
		recordSpend(s, id, conversationId, "text", ECONOMY.sendMessageCredits);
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
/** Earnings within the last ~6 months (for withdraw eligibility). */
function getEligibleEarnings(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	if (!id) return 0;
	const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
	const sum = (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff && !e.claimedBy).reduce((acc, e) => acc + e.amount, 0);
	return Math.round(sum * 100) / 100;
}
/** Task 25: payout details are required (UPI / bank in India, or PayPal). */
function validatePayout(p) {
	if (!p) return "Choose how you want to be paid.";
	if (p.method === "upi") return /^[\w.\-]{2,}@[a-z]{2,}$/i.test(p.upiId.trim()) ? null : "Enter a valid UPI ID (name@bank).";
	if (p.method === "bank") {
		if (!p.accountName.trim()) return "Enter the account holder name.";
		if (!/^\d{9,18}$/.test(p.accountNumber.trim())) return "Enter a valid bank account number.";
		if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(p.ifsc.trim())) return "Enter a valid IFSC code.";
		return null;
	}
	if (p.method === "paypal") return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim()) ? null : "Enter your PayPal email.";
	return "Choose how you want to be paid.";
}
function breakdownOf(s, entries) {
	const by = /* @__PURE__ */ new Map();
	for (const e of entries) {
		const key = e.fromId ?? "other";
		let line = by.get(key);
		if (!line) {
			line = {
				spenderId: key,
				spenderName: s.profiles[key]?.displayName ?? (key === "other" ? "Other / older points" : "Member"),
				kinds: {},
				tokens: 0,
				share: 0
			};
			by.set(key, line);
		}
		const tokens = (e.spendId ? s.spendLedger.find((x) => x.id === e.spendId) : void 0)?.tokens ?? 0;
		line.kinds[e.reason] = (line.kinds[e.reason] ?? 0) + tokens;
		line.tokens += tokens;
		line.share = Math.round((line.share + e.amount) * 100) / 100;
	}
	return [...by.values()].sort((x, y) => y.share - x.share);
}
/** Task 25: a woman asks for her earnings (min $20). Her unclaimed earnings are reserved for it. */
function createWithdrawRequest(payout) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		message: "Not signed in"
	};
	const profile = s.profiles[id];
	if (!profile || profile.gender !== "woman") return {
		ok: false,
		message: "Withdraw is for woman accounts."
	};
	if (s.withdrawRequests.find((r) => r.userId === id && (r.status === "pending" || r.status === "approved"))) return {
		ok: false,
		message: "You already have a withdraw request waiting. The admin will review it."
	};
	const eligible = getEligibleEarnings(id);
	const usd = tokensToUsd(eligible);
	if (usd < BATCH3.withdrawMinUsd) return {
		ok: false,
		message: `Minimum withdraw is $${BATCH3.withdrawMinUsd} (you have $${usd.toFixed(2)}).`
	};
	const bad = validatePayout(payout);
	if (bad) return {
		ok: false,
		message: bad
	};
	const reqId = uid();
	const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
	const entries = (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff && !e.claimedBy);
	for (const e of entries) e.claimedBy = `w:${reqId}`;
	const req = {
		id: reqId,
		userId: id,
		displayName: profile.displayName,
		email: profile.email,
		phone: profile.phone,
		amountCredits: Math.round(eligible),
		amountUsd: usd,
		earnedTokens: eligible,
		payout,
		breakdown: breakdownOf(s, entries),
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
/** Do this request's reserved earnings still match the spend ledger? (task 25 auto-check) */
function withdrawRecordsMatch(s, r) {
	const entries = (s.earningsLedger[r.userId] ?? []).filter((e) => e.claimedBy === `w:${r.id}`);
	if (!entries.length) return false;
	let sum = 0;
	for (const e of entries) {
		const spend = e.spendId ? s.spendLedger.find((x) => x.id === e.spendId) : void 0;
		if (!spend || spend.receiverId !== r.userId || Math.abs(spend.share - e.amount) > .001) return false;
		sum += e.amount;
	}
	return Math.abs(sum - (r.earnedTokens ?? -1)) < .01;
}
/**
* Task 25: requests the admin hasn't handled within 7 days are checked automatically: if the
* records match they move to "Ready to pay" (approved); the payout itself is still sent by hand.
*/
function autoCheckWithdraws(now = Date.now()) {
	const s = read();
	let moved = 0;
	for (const r of s.withdrawRequests) {
		if (r.status !== "pending" || now - r.createdAt < BATCH3.withdrawAutoApproveMs) continue;
		r.checkedAt = now;
		if (withdrawRecordsMatch(s, r)) {
			r.status = "approved";
			r.autoApproved = true;
			r.fulfillNote = "Auto-approved after 7 days: records match";
			moved++;
		} else r.fulfillNote = "Auto-check: records don't match, needs the admin";
	}
	write(s);
	return moved;
}
/** Admin: approve (ready to pay), mark paid (cash sent outside the app), reject, or grant credits. */
function adminFulfillWithdraw(requestId, mode) {
	const s = read();
	const r = s.withdrawRequests.find((x) => x.id === requestId);
	if (!r) return {
		ok: false,
		message: "Request not found"
	};
	if (!(r.status === "pending" || r.status === "approved" && mode !== "approved")) return {
		ok: false,
		message: "Already handled"
	};
	if (mode === "rejected") {
		r.status = "rejected";
		r.fulfillNote = "Rejected by admin";
		for (const e of s.earningsLedger[r.userId] ?? []) if (e.claimedBy === `w:${r.id}`) e.claimedBy = void 0;
		write(s);
		return { ok: true };
	}
	if (mode === "approved") {
		r.status = "approved";
		r.fulfillNote = "Approved by admin: ready to pay";
		write(s);
		return { ok: true };
	}
	if (mode === "paid") {
		r.status = "paid";
		r.fulfillNote = `$${r.amountUsd} paid outside the app`;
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
		...s.supportTickets[key],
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
	recordSpend(s, id, msg.conversationId, `unlock_${kind}`, cost);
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
	return Boolean(s.blocks[id]?.includes(peerId) || s.blocks[peerId]?.includes(id) || s.adminBlocks?.[peerId]?.includes(id) || s.adminBlocks?.[id]?.includes(peerId));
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
var ledgerListener = null;
function setLedgerListener(fn) {
	ledgerListener = fn;
}
/**
* Task 24: record a spend (spender, receiver, kind, tokens). If the receiver is a woman on this
* device and the spender is on the men's side, she earns BATCH3.earningsShare of it right away.
* Receivers on other phones get theirs from the Firestore ledger (server check: task 30).
* Admin spends are left out (free, no earnings).
*/
function recordSpend(s, spenderId, conversationId, kind, tokens) {
	const conv = s.conversations.find((c) => c.id === conversationId);
	if (!conv || tokens <= 0 || s.profiles[spenderId]?.isAdmin) return;
	const receiver = conv.peerKind === "user" ? s.profiles[conv.peerId] : void 0;
	const spender = s.profiles[spenderId];
	const earns = conv.peerKind === "user" && isWomanSide(receiver?.gender ?? (spender && !isWomanSide(spender.gender) ? "woman" : void 0)) && !isWomanSide(spender?.gender) && !receiver?.isAdmin;
	const entry = {
		id: uid(),
		spenderId,
		receiverId: conv.peerId,
		receiverKind: conv.peerKind,
		kind,
		tokens,
		conversationId,
		at: Date.now(),
		share: earns ? Math.round(tokens * BATCH3.earningsShare * 100) / 100 : 0
	};
	if (!s.spendLedger) s.spendLedger = [];
	s.spendLedger.push(entry);
	if (entry.share > 0 && receiver) {
		const w = ensureWallet(s, receiver.userId);
		w.earnings = Math.round(((w.earnings || 0) + entry.share) * 100) / 100;
		if (!s.earningsLedger[receiver.userId]) s.earningsLedger[receiver.userId] = [];
		s.earningsLedger[receiver.userId].push({
			amount: entry.share,
			at: entry.at,
			reason: kind,
			spendId: entry.id,
			fromId: spenderId
		});
	}
	try {
		ledgerListener?.(entry);
	} catch {}
}
/** Merge earnings from a Firestore ledger entry someone on another phone spent on me (task 24). */
function applyRemoteEarning(e) {
	const s = read();
	const me = s.sessionUserId;
	if (!me || !(e.share > 0)) return false;
	const list = s.earningsLedger[me] ??= [];
	if (list.some((x) => x.spendId === e.id)) return false;
	const w = ensureWallet(s, me);
	w.earnings = Math.round(((w.earnings || 0) + e.share) * 100) / 100;
	list.push({
		amount: e.share,
		at: e.createdAt,
		reason: e.kind,
		spendId: e.id,
		fromId: e.spenderUid
	});
	write(s);
	return true;
}
/** Task 22: a woman replying to a man who messaged her first never pays (texts or reads). */
function womanReplyIsFree(s, me, conversationId) {
	const mine = s.profiles[me];
	if (!isWomanSide(mine?.gender)) return false;
	const conv = s.conversations.find((c) => c.id === conversationId);
	if (!conv) return false;
	if (isWomanSide(conv.peerKind === "user" ? s.profiles[conv.peerId]?.gender ?? "man" : "man")) return false;
	return s.messages.some((m) => m.conversationId === conversationId && m.sender === "peer");
}
function isWomanReplyFree(conversationId) {
	const s = read();
	return Boolean(s.sessionUserId && womanReplyIsFree(s, s.sessionUserId, conversationId));
}
/** Task 27: USD spent in the last 30 days (tokens spent x token price). */
function spentUsd30d(s, userId, now = Date.now()) {
	return tokensToUsd((s.spendLedger ?? []).filter((e) => e.spenderId === userId && now - e.at <= BATCH3.badgeWindowMs).reduce((a, e) => a + e.tokens, 0));
}
function spenderBadgeOf(s, userId) {
	return badgeForSpendUsd(spentUsd30d(s, userId));
}
function getBadge(userId) {
	const s = read();
	const id = userId ?? s.sessionUserId;
	if (!id) return {
		badge: "bronze",
		star: false,
		spentUsd30d: 0
	};
	return {
		badge: spenderBadgeOf(s, id),
		star: Boolean(s.profiles[id]?.star),
		spentUsd30d: spentUsd30d(s, id)
	};
}
/** Task 20: may I chat / call / gift this person? Men <-> women only (admin exempt). */
function canPairWith(peerGender) {
	const s = read();
	const me = s.sessionUserId ? s.profiles[s.sessionUserId] : null;
	if (!me || me.isAdmin) return true;
	return canPairGenders(me.gender, peerGender);
}
/**
* Task 23: "Gift tokens": move tokens from me to the receiver. Counts as spending on her
* (ledger + her 10%). Receiver on this device gets them now; on another phone they arrive
* with the server (task 30), so the app only allows same-device / sample receivers to be credited.
*/
/** BUG-018: gift tokens can only be delivered to a member whose profile is on this device. */
function canCreditGiftTokensLocally(conversationId) {
	const s = read();
	const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === s.sessionUserId);
	return !!conv && conv.peerKind === "user" && !!s.profiles[conv.peerId];
}
function transferGiftTokens(conversationId, tokens) {
	const s = read();
	const id = s.sessionUserId;
	const conv = s.conversations.find((c) => c.id === conversationId && c.ownerId === id);
	if (!id || !conv) return {
		ok: false,
		reason: "not_allowed"
	};
	if (isWomanSide(s.profiles[id]?.gender)) return {
		ok: false,
		reason: "not_allowed"
	};
	if (!canCreditGiftTokensLocally(conversationId)) return {
		ok: false,
		reason: "not_deliverable"
	};
	const w = ensureWallet(s, id);
	if (!s.profiles[id]?.isAdmin && w.credits < tokens) return {
		ok: false,
		reason: "paywall"
	};
	if (!s.profiles[id]?.isAdmin) {
		w.credits -= tokens;
		w.creditsSpent = (w.creditsSpent || 0) + tokens;
	}
	let credited = false;
	const receiver = conv.peerKind === "user" ? s.profiles[conv.peerId] : void 0;
	if (receiver) {
		const rw = ensureWallet(s, receiver.userId);
		rw.credits += tokens;
		credited = true;
	}
	recordSpend(s, id, conversationId, "gift_tokens", tokens);
	write(s);
	notifySpend(tokens, "gift_tokens", conversationId);
	return {
		ok: true,
		credited
	};
}
function dayKey(d) {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/**
* Task 8: daily login reward for men: dailyRewardMen tokens a day (phone's calendar day),
* plus dailyStreakBonus on every 7th day in a row. Women and admins get none.
*/
function claimDailyReward(now = /* @__PURE__ */ new Date()) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!id || !p || p.isAdmin || isWomanSide(p.gender) || p.banned) return {
		granted: false,
		streak: 0
	};
	if (!s.dailyRewards) s.dailyRewards = {};
	const today = dayKey(now);
	const cur = s.dailyRewards[id];
	if (cur?.lastDay === today) return {
		granted: false,
		streak: cur.streak
	};
	const y = new Date(now);
	y.setDate(y.getDate() - 1);
	const streak = cur?.lastDay === dayKey(y) ? cur.streak + 1 : 1;
	const bonus = streak % BATCH3.dailyStreakDays === 0;
	const tokens = BATCH3.dailyRewardMen + (bonus ? BATCH3.dailyStreakBonus : 0);
	s.dailyRewards[id] = {
		lastDay: today,
		streak
	};
	const w = ensureWallet(s, id);
	w.credits += tokens;
	write(s);
	return {
		granted: true,
		tokens,
		streak,
		bonus
	};
}
function getDailyRewardState() {
	const s = read();
	const id = s.sessionUserId;
	const cur = id ? s.dailyRewards?.[id] : void 0;
	return {
		lastDay: cur?.lastDay ?? null,
		streak: cur?.streak ?? 0
	};
}
/** Task 26: turn all my unclaimed earnings into tokens, 1:1 (= the price buyers pay). */
function convertEarningsToTokens() {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return {
		ok: false,
		message: "Not signed in"
	};
	const cutoff = Date.now() - ECONOMY.withdrawWindowMs;
	const entries = (s.earningsLedger[id] ?? []).filter((e) => e.at >= cutoff && !e.claimedBy);
	const total = Math.round(entries.reduce((a, e) => a + e.amount, 0) * 100) / 100;
	const tokens = Math.floor(total);
	if (tokens < 1) return {
		ok: false,
		message: "You need at least 1 token of earnings to convert."
	};
	for (const e of entries) e.claimedBy = "convert";
	const rest = Math.round((total - tokens) * 100) / 100;
	if (rest > 0) s.earningsLedger[id].push({
		amount: rest,
		at: Date.now(),
		reason: "remainder"
	});
	const w = ensureWallet(s, id);
	w.credits += tokens;
	write(s);
	return {
		ok: true,
		tokens
	};
}
/** Distinct reporters per person. */
function reportersOf(s, peerId) {
	return new Set(s.reports.filter((r) => r.peerId === peerId).map((r) => r.reporterId));
}
/** People hidden from me: 3+ different people reported them and I am one of them. Also banned people. */
function hiddenPeerIdsForMe() {
	const s = read();
	const me = s.sessionUserId;
	const out = /* @__PURE__ */ new Set();
	for (const p of Object.values(s.profiles)) if (p.banned) out.add(p.userId);
	if (!me) return out;
	for (const peer of new Set(s.reports.map((r) => r.peerId))) {
		const who = reportersOf(s, peer);
		if (who.size >= BATCH3.reportsToHide && who.has(me)) out.add(peer);
	}
	for (const [person, from] of Object.entries(s.adminBlocks ?? {})) if (from.includes(me)) out.add(person);
	return out;
}
/** Admin: people with 3+ distinct reporters, with their badge. */
function listFlaggedPeople() {
	const s = read();
	const peers = new Set(s.reports.map((r) => r.peerId));
	const out = [];
	for (const peerId of peers) {
		const who = reportersOf(s, peerId);
		if (who.size < BATCH3.reportsToHide) continue;
		const p = s.profiles[peerId];
		const reps = s.reports.filter((r) => r.peerId === peerId);
		out.push({
			peerId,
			name: p?.displayName ?? reps[0]?.peerName ?? "Member",
			email: p?.email ?? "",
			reporters: who.size,
			reasons: [...new Set(reps.map((r) => r.reason))],
			badge: spenderBadgeOf(s, peerId),
			star: Boolean(p?.star),
			banned: Boolean(p?.banned),
			blockedFrom: s.adminBlocks?.[peerId] ?? [],
			reporterIds: [...who]
		});
	}
	return out.sort((a, b) => b.reporters - a.reporters);
}
function adminSetBanned(userId, banned, reason = "Banned by admin") {
	const s = read();
	const p = s.profiles[userId];
	if (!p) return false;
	p.banned = banned || void 0;
	p.bannedReason = banned ? reason : void 0;
	write(s);
	return true;
}
function adminSetStar(userId, star) {
	const s = read();
	const p = s.profiles[userId];
	if (!p) return false;
	p.star = star || void 0;
	write(s);
	return true;
}
/** Admin: block one person from chosen users only (instead of a ban). */
function adminBlockFrom(personId, userIds, blocked = true) {
	const s = read();
	if (!s.adminBlocks) s.adminBlocks = {};
	const cur = new Set(s.adminBlocks[personId] ?? []);
	for (const u of userIds) {
		if (u === personId) continue;
		if (blocked) cur.add(u);
		else cur.delete(u);
	}
	s.adminBlocks[personId] = [...cur];
	write(s);
	return [...cur];
}
function findUserIdByEmail(email) {
	const s = read();
	const e = email.trim().toLowerCase();
	const p = Object.values(s.profiles).find((x) => (x.email || "").toLowerCase() === e);
	if (p) return p.userId;
	return Object.values(s.accounts).find((a) => a.email.toLowerCase() === e)?.userId ?? null;
}
function saveLocalSelfie(data, pose, now = Date.now()) {
	const s = read();
	const id = s.sessionUserId;
	const p = id ? s.profiles[id] : null;
	if (!p) throw new Error("Not signed in");
	if (!/^data:image\/(jpeg|png|webp);base64,/.test(data)) throw new Error("Selfie must be a camera photo");
	const wasWarned = p.selfieReview === "warned";
	p.selfie = {
		data,
		pose,
		at: now
	};
	p.selfieReview = "auto";
	if (wasWarned) p.selfieWarnAt = void 0;
	write(s);
	return { ...p };
}
/** Admin review: ok, warn (auto-ban in 2 days unless re-uploaded), or ban. */
function adminReviewSelfie(userId, action, now = Date.now()) {
	const s = read();
	const p = s.profiles[userId];
	if (!p) return false;
	if (action === "ok") p.selfieReview = "ok";
	if (action === "warn") {
		p.selfieReview = "warned";
		p.selfieWarnAt = now;
	}
	if (action === "ban") {
		p.banned = true;
		p.bannedReason = "Selfie rejected by admin";
	}
	write(s);
	return true;
}
/** Ban accounts whose selfie warning ran out without a new selfie. Returns banned ids. */
function enforceSelfieDeadlines(now = Date.now()) {
	const s = read();
	const out = [];
	for (const p of Object.values(s.profiles)) {
		if (p.selfieReview !== "warned" || !p.selfieWarnAt || p.banned) continue;
		if (now - p.selfieWarnAt >= BATCH3.selfieWarnMs) {
			p.banned = true;
			p.bannedReason = "No correct selfie within 2 days of the warning";
			out.push(p.userId);
		}
	}
	if (out.length) write(s);
	return out;
}
/** Selfies the admin hasn't looked at yet (auto-approved) or warned. */
function listSelfieReviews() {
	return Object.values(read().profiles).filter((p) => !p.isAdmin && (p.selfie || p.selfieReview === "warned") && p.selfieReview !== "ok").map((p) => ({
		userId: p.userId,
		name: p.displayName,
		email: p.email,
		photo: p.photoData ?? p.photos?.[0] ?? null,
		selfie: p.selfie ?? null,
		review: p.selfieReview ?? "auto",
		warnAt: p.selfieWarnAt ?? null,
		banned: Boolean(p.banned)
	}));
}
/** Open (or reuse) my support ticket; returns its short number like "#A1B2C3". */
function openLocalAutoTicket() {
	const s = read();
	const id = s.sessionUserId;
	const key = ((id ? s.profiles[id] : null)?.email || id || "unknown").toLowerCase();
	if (!s.supportTickets) s.supportTickets = {};
	const cur = s.supportTickets[key];
	if (cur?.status === "open" && cur.number) return cur.number;
	const number = `#${uid().slice(0, 6).toUpperCase()}`;
	s.supportTickets[key] = {
		status: "open",
		number,
		openedAt: Date.now()
	};
	write(s);
	return number;
}
/** Bot answer in my support thread (marked auto, so the admin still sees the ticket as unanswered). */
function addLocalAutoSupportReply(body) {
	const s = read();
	const id = s.sessionUserId;
	if (!id) return;
	const p = s.profiles[id];
	s.supportMessages.push({
		id: uid(),
		userId: id,
		displayName: p?.displayName ?? "User",
		email: p?.email ?? "",
		phone: p?.phone ?? "",
		body,
		fromAdmin: true,
		auto: true,
		createdAt: Date.now() + 1,
		readByAdmin: true
	});
	write(s);
}
/** My own support thread (user side). */
function listMySupportMessages() {
	const s = read();
	const id = s.sessionUserId;
	return s.supportMessages.filter((m) => m.userId === id).sort((a, b) => a.createdAt - b.createdAt);
}
//#endregion
export { localSignUp as $, getMessages as A, HOBBY_OPTIONS as At, listConversations as B, getLocationConsent as Bt, freeGiftsLeftToday as C, touchLocalPresence as Ct, getConversation as D, BATCH3 as Dt, getBadge as E, BADGE_INFO as Et, getWallet as F, cityGeohash as Ft, listOtherLocalProfiles as G, nearestCity as Gt, listLocalCallRatings as H, hasSilverOrAbove as Ht, hiddenPeerIdsForMe as I, distanceLabel as It, listSupportThreads as J, snapRadius as Jt, listSelfieReviews as K, sampleDistanceKm as Kt, isBlockedEitherWay as L, findCity as Lt, getProfile as M, tokensToUsd as Mt, getSessionAccount as N, CITIES as Nt, getDailyRewardState as O, ECONOMY as Ot, getSessionUserId as P, RADIUS_CHOICES as Pt, localSignOut as Q, isWomanReplyFree as R, geohashDistanceKm as Rt, findUserIdByEmail as S, spendForSendText as St, freeSendsLeft as T, unlockMessage as Tt, listLocalReports as U, isRadiusChoice as Ut, listFlaggedPeople as V, getRoundedPosition as Vt, listMySupportMessages as W, isValidGeohash as Wt, listWithdrawRequests as X, listUserStats as Y, localSignIn as Z, canPairWith as _, setSpendListener as _t, adminBlockFrom as a, refundCredits as at, createWithdrawRequest as b, setWithdrawStatus as bt, adminReplyToUser as c, sendSupportMessage as ct, adminSetStar as d, setLocalLocationPrefs as dt, markSupportReadByAdmin as et, appendMessage as f, setLocalReportStatus as ft, canCreditGiftTokensLocally as g, setPeerBlocked as gt, autoCheckWithdraws as h, setPayoutPaypal as ht, addLocalReport as i, openLocalChat as it, getPayoutPaypal as j, isChatPaywallEnabled as jt, getEligibleEarnings as k, GIFT_PRESETS as kt, adminReviewSelfie as l, setLedgerListener as lt, applyRemoteEarning as m, setLocalUnread as mt, addLocalAutoSupportReply as n, nextPeerReplyShouldBeFree as nt, adminFulfillWithdraw as o, saveLocalProfile as ot, applyRemoteConversation as p, setLocalStatus as pt, listSupportMessages as q, setLocationConsent as qt, addLocalCallRating as r, openLocalAutoTicket as rt, adminGrantCreditsToEmail as s, saveLocalSelfie as st, addCredits as t, mergeRemoteMessages as tt, adminSetBanned as u, setLocalAdminFlag as ut, claimDailyReward as v, setSupportTicketStatus as vt, freeMessagesPerDay as w, transferGiftTokens as wt, enforceSelfieDeadlines as x, spendCredits as xt, convertEarningsToTokens as y, setWalletFromServer as yt, listBlockedPeers as z, geohashQueryPrefixes as zt };
