import { $ as isDiscoverableProfile, $t as setLocalMeetIntroDone, A as findUserIdByEmail, An as isChatPaywallEnabled, At as mergeRemoteMessages, B as getPayoutPaypal, Bn as firstSearchRadius, Bt as recordFounding, C as contactPairId, Cn as BATCH3, Ct as localSignIn, D as createWithdrawRequest, Dn as GIFT_PRESETS, Dt as markFoundingWelcomeSeen, E as convertEarningsToTokens, En as GIFT_3D_PRESETS, Et as markFindableChosen, F as getConversation, Fn as CITIES, Ft as openLocalChat, G as getWalletSyncSnapshot, Gn as hasSilverOrAbove, Gt as sendSupportMessage, Hn as geohashQueryPrefixes, Ht as removeContactLinkLocal, I as getDailyRewardState, It as photoId, J as hiddenPeerIdsForMe, Jn as lookupPlace, Jt as setLocalAdminFlag, K as grantFoundingCredits, Kn as isRadiusChoice, L as getEligibleEarnings, Ln as cityGeohash, Lt as pruneRemoteContactLinks, M as freeSendsLeft, Mt as normalizeEmail, N as getBadge, Nn as tokensToUsd, Nt as normalizePhone, O as enforceSelfieDeadlines, Ot as markLocalPhotoApproved, P as getContactLink, Pt as openLocalAutoTicket, Q as isDemoConversation, Qn as snapRadius, Qt as setLocalLocationPrefs, R as getFounding, Rn as distanceLabel, Rt as publicMainPhoto, S as claimDailyReward, Sn as BADGE_INFO, St as localFoundingCount, T as contactSearchesLeft, Tn as ECONOMY, Tt as localSignUp, U as getSessionUserId, Un as getLocationConsent, Ut as saveLocalProfile, V as getProfile, Vn as geohashDistanceKm, Vt as refundCredits, W as getWallet, Wn as getRoundedPosition, Wt as saveLocalSelfie, X as isContactConversation, Xn as sampleDistanceKm, Xt as setLocalExtraAccess, Y as isBlockedEitherWay, Yn as nearestCity, Yt as setLocalDiscoverable, Z as isContactWith, Zt as setLocalFindable, _ as applyWalletSync, _n as touchLocalPresence, _t as listWithdrawRequests, a as addLocalReport, an as setLocalStatus, at as listConversations, b as canCreditGiftTokensLocally, bn as useContactSearch, c as adminGrantCreditsToEmail, cn as setPeerBlocked, ct as listLocalReports, d as adminReviewSelfie, dn as setSupportTicketStatus, dt as listOtherLocalProfiles, en as setLocalMyPhotos, et as isPhotoShown, f as adminSetBanned, fn as setWalletFromServer, ft as listPhotoReviews, g as applyRemoteEarning, gn as spendForSendText, gt as listUserStats, h as applyRemoteConversation, hn as spendCredits, ht as listSupportThreads, i as addLocalCallRating, in as setLocalRulesAccepted, it as listBlockedPeers, j as freeMessagesPerDay, jt as nextPeerReplyShouldBeFree, k as findLocalByContact, kn as gift3DPrice, kt as markSupportReadByAdmin, l as adminReplyToUser, ln as setSpendListener, lt as listMyContactLinks, m as appendMessage, mn as settlePendingCharges, mt as listSupportMessages, n as addCredits, nn as setLocalPublicCard, nt as isWomanReplyFree, o as adminBlockFrom, on as setLocalUnread, ot as listFlaggedPeople, p as adminSetStar, pn as setWithdrawStatus, pt as listSelfieReviews, q as grantWelcomeBonus, qn as isValidGeohash, qt as setLedgerListener, r as addLocalAutoSupportReply, rn as setLocalReportStatus, s as adminFulfillWithdraw, sn as setPayoutPaypal, st as listLocalCallRatings, t as GAME_INVITE_PAYLOAD, tn as setLocalPhotoShown, tt as isWelcomeBonusEligibleLocally, u as adminReviewPhoto, un as setStoreWriteListener, ut as listMySupportMessages, v as approvedExtras, vn as transferGiftTokens, vt as localAdoptPassword, w as contactQueryKind, wt as localSignOut, x as canPairWith, xn as utcDay, xt as localExtrasFor, y as autoCheckWithdraws, yn as unlockMessage, z as getMessages, zn as findCity, zt as putContactLink } from "./local-store-BzWQ087i.js";
import { useEffect, useState } from "react";
import { addDoc, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, increment, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
import { browserLocalPersistence, createUserWithEmailAndPassword, getAuth, indexedDBLocalPersistence, initializeAuth, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
var ABOUT_PRESETS = [
	"New here, say hi 👋",
	"Coffee, music and good conversations ☕",
	"Looking for friends to chat with 🙂",
	"Love games and a bit of fun 🎮",
	"Happy to help you practise my language 🌍"
];
var CHAT_GOALS = [
	"Friendship",
	"Chat & fun",
	"Games",
	"Dating",
	"Marriage",
	"Language exchange",
	"Just talk"
];
function cleanGoals(v) {
	if (!Array.isArray(v)) return [];
	const out = [];
	for (const g of v) if (CHAT_GOALS.includes(g) && !out.includes(g)) out.push(g);
	return out.slice(0, 3);
}
function cleanAbout(v) {
	return Array.from((v ?? "").replace(/\s+/g, " ").trim()).slice(0, 140).join("");
}
/** 18-24, 25-29, 30-34, ... (5-year buckets, never the exact age). */
function ageRange(age) {
	const a = Math.floor(Number(age) || 0);
	if (a < 18) return "";
	if (a < 25) return "18–24";
	if (a >= 60) return "60+";
	const lo = a - a % 5;
	return `${lo}–${lo + 4}`;
}
/** Task 105: an age inside a range (its lower bound), so ageRange(ageFromRange(r)) === r. */
function ageFromRange(range) {
	const m = /^(\d+)/.exec(String(range ?? ""));
	return m ? Number(m[1]) : 0;
}
/**
* Task 105: split my profile into the public card (anyone signed in may read it) and the contact
* card (only me and my contacts). About goes public only when aboutPublic is not false.
*/
function splitPublicCard(p) {
	const { age, area, bio, ...rest } = p;
	delete rest.birthDate;
	const about = String(bio ?? "");
	return {
		publicFields: {
			...rest,
			ageRange: ageRange(age),
			bio: p.aboutPublic === false ? null : about
		},
		card: {
			age: Math.floor(Number(age) || 0),
			area: String(area ?? ""),
			bio: about
		}
	};
}
//#endregion
//#region src/lib/firebase.ts
/**
* Firebase client for RadiusMeet (live profiles).
*
* After download:
* 1. Create a project at https://console.firebase.google.com
* 2. Enable Authentication → Email/Password
* 3. Create Firestore database (start in test mode, then lock rules)
* 4. Project settings → Your apps → Web app → copy config
* 5. Paste values into the FIREBASE_CONFIG object below (or use env vars)
*
* Free Spark plan is enough for early users (Auth + Firestore quotas).
*/
/** Paste your Firebase web config here after download. */
var FIREBASE_CONFIG = {
	apiKey: "AIzaSyC23YnjbWUvxQ2D2VT7NEfT83gdDschefY",
	authDomain: "radiusmeet.firebaseapp.com",
	projectId: "radiusmeet",
	storageBucket: "radiusmeet.firebasestorage.app",
	messagingSenderId: "501170180915",
	appId: "1:501170180915:web:d12f5d404072cbb165a446"
};
function isFirebaseConfigured() {
	const k = FIREBASE_CONFIG.apiKey;
	return Boolean(k && !k.startsWith("PASTE_") && k.length > 10);
}
var app = null;
var auth = null;
var db = null;
function getFirebaseApp() {
	if (!isFirebaseConfigured()) return null;
	if (!app) app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
	return app;
}
function getFirebaseAuth() {
	const a = getFirebaseApp();
	if (!a) return null;
	if (!auth) try {
		auth = initializeAuth(a, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
	} catch {
		auth = getAuth(a);
	}
	return auth;
}
function getFirebaseDb() {
	const a = getFirebaseApp();
	if (!a) return null;
	if (!db) db = getFirestore(a);
	return db;
}
var PROFILES = "profiles";
async function firebaseSignUp(email, password) {
	const a = getFirebaseAuth();
	if (!a) throw new Error("Firebase is not configured yet.");
	const cred = await createUserWithEmailAndPassword(a, email.trim(), password);
	await sendEmailVerification(cred.user).catch((e) => console.warn("verification email failed", e));
	return cred.user;
}
async function firebaseSignIn(email, password) {
	const a = getFirebaseAuth();
	if (!a) throw new Error("Firebase is not configured yet.");
	return (await signInWithEmailAndPassword(a, email.trim(), password)).user;
}
/** Task 47: password reset email (free on Spark). Throws Firebase errors (code: auth/...). */
async function firebaseSendPasswordReset(email) {
	const a = getFirebaseAuth();
	if (!a) throw new Error("Firebase is not configured yet.");
	await sendPasswordResetEmail(a, email.trim());
}
async function firebaseSignOut() {
	const a = getFirebaseAuth();
	if (!a) return;
	await signOut(a);
}
/**
* Task 31: does the signed-in Firebase user still need to verify the email?
* false when Firebase is off or nobody is signed in to it (local / sandbox mode).
*/
async function needsEmailVerification() {
	const a = getFirebaseAuth();
	if (!a) return false;
	await a.authStateReady().catch(() => {});
	const u = a.currentUser;
	return Boolean(u && !u.emailVerified);
}
/** Re-check after the user clicked the link (reload the user from Firebase). */
async function recheckEmailVerified() {
	const u = getFirebaseAuth()?.currentUser;
	if (!u) return true;
	await u.reload();
	if (u.emailVerified) await u.getIdToken(true);
	return u.emailVerified;
}
async function resendVerificationEmail() {
	const u = getFirebaseAuth()?.currentUser;
	if (u && !u.emailVerified) await sendEmailVerification(u);
}
function getFirebaseCurrentUser() {
	return getFirebaseAuth()?.currentUser ?? null;
}
/**
* BUG-043/044: fields that must never be on the public profile (readable by every signed-in user).
* Admin comes only from the ID token claim; email/phone live in profiles/{uid}/private/info.
* Sent with every profile write so old docs drop them (the rules refuse a doc that still has them).
*/
function publicCleanup() {
	return {
		isAdmin: deleteField(),
		email: deleteField(),
		phone: deleteField(),
		age: deleteField(),
		area: deleteField(),
		birthDate: deleteField()
	};
}
/** Task 105: my contact card (exact age, area name, full About): read by me, my contacts, the admin. */
async function saveMyContactCard(card) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid) return;
	await setDoc(doc(firestore, PROFILES, uid, "contactCard", "main"), {
		...card,
		updatedAt: Date.now()
	}, { merge: true });
}
/** Task 105: a contact card (null when missing or not allowed: not my contact). */
async function getFirebaseContactCard(userId) {
	const firestore = getFirebaseDb();
	if (!firestore) return null;
	const snap = await getDoc(doc(firestore, PROFILES, userId, "contactCard", "main")).catch(() => null);
	if (!snap?.exists()) return null;
	return {
		age: Number(snap.get("age") ?? 0) || 0,
		area: String(snap.get("area") ?? ""),
		bio: String(snap.get("bio") ?? "")
	};
}
/**
* Task 105 migration: an old public doc still holding age / area / a private About moves them to
* the contact card and drops them (run once per sign-in, and when a write is refused).
*/
var migratedFor = null;
async function migrateMyPublicCard(local, force = false) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid || !force && migratedFor === uid) return false;
	migratedFor = uid;
	const snap = await getDoc(doc(firestore, PROFILES, uid)).catch(() => null);
	if (!snap?.exists()) return false;
	const d = snap.data();
	const aboutPublic = local?.aboutPublic ?? d.aboutPublic !== false;
	const privateBio = !aboutPublic && typeof d.bio === "string" && d.bio !== "";
	if (![
		"age",
		"area",
		"birthDate",
		"isAdmin",
		"email",
		"phone"
	].some((k) => k in d) && !privateBio && typeof d.ageRange === "string") return false;
	const age = Number(local?.age ?? d.age ?? 0) || 0;
	await saveMyContactCard({
		age,
		area: String(local?.area ?? d.area ?? ""),
		bio: String(local?.bio ?? d.bio ?? "")
	});
	await updateDoc(doc(firestore, PROFILES, uid), {
		...publicCleanup(),
		ageRange: age ? ageRange(age) : String(d.ageRange ?? ""),
		...aboutPublic ? {} : { bio: deleteField() }
	});
	return true;
}
/** BUG-044: my owner-only contact details (profiles/{uid}/private/info). */
async function saveFirebasePrivateInfo(info) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid) return;
	await setDoc(doc(firestore, PROFILES, uid, "private", "info"), {
		email: info.email,
		phone: info.phone,
		updatedAt: Date.now()
	});
}
/** BUG-044: owner or admin reads a user's contact details (null when missing or not allowed). */
async function getFirebasePrivateInfo(userId) {
	const firestore = getFirebaseDb();
	if (!firestore) return null;
	const snap = await getDoc(doc(firestore, PROFILES, userId, "private", "info")).catch(() => null);
	if (!snap?.exists()) return null;
	return {
		email: String(snap.get("email") ?? ""),
		phone: String(snap.get("phone") ?? "")
	};
}
async function saveFirebaseProfile(profile, privateInfo) {
	const firestore = getFirebaseDb();
	if (!firestore) return;
	const ref = doc(firestore, PROFILES, profile.userId);
	const { email: _e, phone: _p, isAdmin: _a, ...rest } = profile;
	const { publicFields, card } = splitPublicCard(rest);
	await saveMyContactCard(card).catch((e) => console.warn("contact card save failed", e));
	await setDoc(ref, {
		...publicFields,
		...publicCleanup(),
		bio: publicFields.bio ?? deleteField(),
		lat: null,
		lng: null,
		photoData: profile.photoData && profile.photoData.length > 4e5 ? null : profile.photoData,
		updatedAt: Date.now()
	}, { merge: true });
	if (privateInfo) await setDoc(doc(firestore, PROFILES, profile.userId, "private", "info"), {
		email: privateInfo.email,
		phone: privateInfo.phone,
		updatedAt: Date.now()
	}).catch((e) => console.warn("private info save failed", e));
}
/** Update a few fields of my existing profile doc (no-op if it doesn't exist yet). */
async function updateMyFirebaseProfile(fields) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid) return;
	const { area, ...rest } = fields;
	if (area !== void 0 || fields.bio !== void 0) await saveMyContactCard({
		...area !== void 0 ? { area } : {},
		...fields.bio !== void 0 ? { bio: fields.bio } : {}
	}).catch((e) => console.warn("contact card save failed", e));
	const out = {
		...rest,
		...publicCleanup()
	};
	if (fields.bio !== void 0 && fields.aboutPublic === false) out.bio = deleteField();
	const write = () => updateDoc(doc(firestore, PROFILES, uid), out);
	try {
		await write();
	} catch (e) {
		const code = e?.code;
		if (code === "not-found") return;
		if (code === "permission-denied" && await migrateMyPublicCard(null, true).catch(() => false)) return void await write();
		throw e;
	}
}
/**
* Task 50: take a founding member place (server-side count, free Spark plan: a Firestore counter
* the rules only let grow by one, together with my own foundingMembers/{uid} row).
* Returns my member number, null when all places are taken, or throws (try again later).
*/
async function claimFirebaseFoundingPlace(maxPlaces) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid) throw new Error("not signed in");
	const counterRef = doc(firestore, "meta", "founding");
	const mineRef = doc(firestore, "foundingMembers", uid);
	const n = await runTransaction(firestore, async (tx) => {
		const mine = await tx.get(mineRef);
		if (mine.exists()) {
			if (mine.get("creditsGranted") === true) return {
				n: Number(mine.get("n")),
				grantCredits: false
			};
			tx.update(mineRef, { creditsGranted: true });
			return {
				n: Number(mine.get("n")),
				grantCredits: true
			};
		}
		const counter = await tx.get(counterRef);
		const count = counter.exists() ? Number(counter.get("count") ?? 0) : 0;
		if (count >= maxPlaces) return {
			n: null,
			grantCredits: false
		};
		tx.set(counterRef, { count: count + 1 });
		tx.set(mineRef, {
			n: count + 1,
			createdAt: Date.now(),
			creditsGranted: true
		});
		return {
			n: count + 1,
			grantCredits: true
		};
	});
	if (n.n != null) await updateDoc(doc(firestore, PROFILES, uid), {
		foundingMember: true,
		...publicCleanup()
	}).catch(() => void 0);
	return n;
}
/**
* Task 107: claim the one-time welcome bonus on the server (a welcomeBonus/{uid} row the rules
* only let be created once). true = granted now; false = not new enough or already claimed.
*/
async function claimFirebaseWelcomeBonus(sinceMs) {
	const firestore = getFirebaseDb();
	const user = getFirebaseCurrentUser();
	if (!firestore || !user) throw new Error("not signed in");
	const created = Date.parse(user.metadata.creationTime ?? "");
	if (!Number.isFinite(created) || created < sinceMs) return false;
	const ref = doc(firestore, "welcomeBonus", user.uid);
	return runTransaction(firestore, async (tx) => {
		if ((await tx.get(ref)).exists()) return false;
		tx.set(ref, { createdAt: Date.now() });
		return true;
	});
}
async function getFirebaseProfile(userId) {
	const firestore = getFirebaseDb();
	if (!firestore) return null;
	const snap = await getDoc(doc(firestore, PROFILES, userId));
	if (!snap.exists()) return null;
	return snap.data();
}
/**
* Load other users. Prefer same `area` (case-insensitive match done client-side).
* Free tier: simple queries; we fetch a batch and filter in app.
*/
async function listFirebaseProfilesNearby(opts) {
	const firestore = getFirebaseDb();
	if (!firestore) return [];
	const q = query(collection(firestore, PROFILES), where("discoverable", "==", true), limit(opts.limitCount ?? 80));
	const snap = await getDocs(q);
	const areaKey = opts.area.trim().toLowerCase();
	const rows = [];
	snap.forEach((d) => {
		const p = d.data();
		if (!p?.userId || p.userId === opts.myUserId) return;
		if (areaKey) {
			const their = (p.area || "").trim().toLowerCase();
			if (!their) return;
			if (!(their === areaKey || their.includes(areaKey) || areaKey.includes(their))) return;
		}
		if (opts.seeking === "women" && p.gender !== "woman") return;
		if (opts.seeking === "men" && p.gender !== "man") return;
		rows.push(p);
	});
	return rows;
}
/**
* Task 37: people by rounded area (free Spark plan: plain range queries on `geohash`).
* near: the 3x3 geohash cells around me (up to 9 small queries), filtered by distance later.
* country: same `country` code. world: most recently active.
*/
async function listFirebaseProfilesByScope(scope, limitEach = 40) {
	const firestore = getFirebaseDb();
	if (!firestore) return [];
	const col = collection(firestore, PROFILES);
	const queries = scope.kind === "near" ? scope.prefixes.map((p) => query(col, where("discoverable", "==", true), where("geohash", ">=", p), where("geohash", "<", p + "~"), limit(limitEach))) : scope.kind === "country" ? [query(col, where("discoverable", "==", true), where("country", "==", scope.country), limit(100))] : [query(col, where("discoverable", "==", true), orderBy("lastActiveAt", "desc"), limit(100))];
	const snaps = await Promise.all(queries.map((q) => getDocs(q)));
	const seen = /* @__PURE__ */ new Map();
	for (const snap of snaps) snap.forEach((d) => {
		const p = d.data();
		if (p?.userId) seen.set(p.userId, p);
	});
	return [...seen.values()];
}
`
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /profiles/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
`.trim();
//#endregion
//#region src/lib/webrtc.ts
/**
* Real 1:1 video / voice calls (BUG-003): WebRTC with Firestore signaling.
*
* calls/{callId}                     { callerUid, calleeUid, kind, status, offer, answer, ... }
* calls/{callId}/callerCandidates/*  ICE candidates from the caller
* calls/{callId}/calleeCandidates/*  ICE candidates from the callee
* Status: ringing -> active -> ended   (or ringing -> declined / missed / cancelled)
*
* ICE: public STUN by default. For calls on mobile data / strict NATs set a TURN server:
*   VITE_TURN_URLS="turn:turn.example.com:3478?transport=udp,turns:turn.example.com:443?transport=tcp"
*   VITE_TURN_USERNAME=...   VITE_TURN_CREDENTIAL=...
*
* Only used when Firebase is configured, the user is signed in to Firebase, and the peer is a
* real member (Firebase uid). Everything else falls back to the existing "practice" ringing.
*/
function iceServers() {
	const servers = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
	const turn = String("turn:global.relay.metered.ca:80,turn:global.relay.metered.ca:80?transport=tcp,turn:global.relay.metered.ca:443,turns:global.relay.metered.ca:443?transport=tcp").split(",").map((u) => u.trim()).filter(Boolean);
	if (turn.length) servers.push({
		urls: turn,
		username: "b0e16e60dc19c1d3eaee2883",
		credential: "MDGQvhatbaf8zhor"
	});
	return servers;
}
/** Firebase uid of the signed-in user, or null if real calls are not possible. */
async function realCallUid() {
	if (!isFirebaseConfigured() || !getFirebaseDb()) return null;
	const auth = getFirebaseAuth();
	if (!auth) return null;
	try {
		await auth.authStateReady();
	} catch {}
	return auth.currentUser?.uid ?? null;
}
function wireCandidates(callId, pc, mine, theirs, ready = Promise.resolve()) {
	const db = getFirebaseDb();
	pc.onicecandidate = (e) => {
		if (!e.candidate) return;
		const c = e.candidate.toJSON();
		ready.then(() => addDoc(collection(db, "calls", callId, mine), c)).catch(() => {});
	};
	return onSnapshot(collection(db, "calls", callId, theirs), (snap) => {
		snap.docChanges().forEach((ch) => {
			if (ch.type === "added") pc.addIceCandidate(new RTCIceCandidate(ch.doc.data())).catch(() => {});
		});
	});
}
function makePc(localStream, h) {
	const pc = new RTCPeerConnection({ iceServers: iceServers() });
	localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
	const remote = new MediaStream();
	pc.ontrack = (e) => {
		e.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
		if (!e.streams[0]) remote.addTrack(e.track);
		h.onRemoteStream(remote);
	};
	return pc;
}
/** Caller: create the call doc with an offer and wait for the answer. */
async function startOutgoingCall(opts) {
	const db = getFirebaseDb();
	if (!db) throw new Error("Firebase is not configured");
	const ref = doc(collection(db, "calls"));
	const pc = makePc(opts.localStream, opts);
	let markReady = () => {};
	const ready = new Promise((r) => markReady = r);
	const unsubs = [];
	const offer = await pc.createOffer();
	await setDoc(ref, {
		callerUid: opts.callerUid,
		calleeUid: opts.calleeUid,
		callerName: opts.callerName,
		kind: opts.kind,
		status: "ringing",
		offer: {
			type: offer.type,
			sdp: offer.sdp
		},
		createdAt: serverTimestamp()
	});
	markReady();
	unsubs.push(wireCandidates(ref.id, pc, "callerCandidates", "calleeCandidates", ready));
	await pc.setLocalDescription(offer);
	let last = "ringing";
	unsubs.push(onSnapshot(ref, (snap) => {
		const d = snap.data();
		if (!d) return;
		if (d.answer && !pc.currentRemoteDescription) pc.setRemoteDescription(new RTCSessionDescription(d.answer));
		if (d.status !== last) {
			last = d.status;
			opts.onStatus(last);
		}
	}));
	return {
		callId: ref.id,
		pc,
		hangUp: async (status = "ended") => {
			unsubs.forEach((u) => u());
			pc.close();
			await updateDoc(ref, {
				status,
				endedAt: serverTimestamp()
			}).catch(() => {});
		}
	};
}
/** Callee: answer a ringing call. */
async function answerIncomingCall(opts) {
	const db = getFirebaseDb();
	if (!db) throw new Error("Firebase is not configured");
	const ref = doc(db, "calls", opts.callId);
	const d = (await getDoc(ref)).data();
	if (!d || d.status !== "ringing" || !d.offer) throw new Error("This call is no longer ringing.");
	const pc = makePc(opts.localStream, opts);
	const unsubs = [wireCandidates(opts.callId, pc, "calleeCandidates", "callerCandidates")];
	await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
	const answer = await pc.createAnswer();
	await pc.setLocalDescription(answer);
	await updateDoc(ref, {
		answer: {
			type: answer.type,
			sdp: answer.sdp
		},
		status: "active",
		answeredAt: serverTimestamp()
	});
	let last = "active";
	opts.onStatus("active");
	unsubs.push(onSnapshot(ref, (s) => {
		const st = s.data()?.status;
		if (st && st !== last) {
			last = st;
			opts.onStatus(st);
		}
	}));
	return {
		callId: opts.callId,
		pc,
		hangUp: async (status = "ended") => {
			unsubs.forEach((u) => u());
			pc.close();
			await updateDoc(ref, {
				status,
				endedAt: serverTimestamp()
			}).catch(() => {});
		}
	};
}
async function declineIncomingCall(callId) {
	const db = getFirebaseDb();
	if (!db) return;
	await updateDoc(doc(db, "calls", callId), {
		status: "declined",
		endedAt: serverTimestamp()
	}).catch(() => {});
}
/** Watch for calls ringing for me. Returns an unsubscribe function. */
function watchIncomingCalls(myUid, cb) {
	const db = getFirebaseDb();
	if (!db) return () => {};
	const q = query(collection(db, "calls"), where("calleeUid", "==", myUid), where("status", "==", "ringing"));
	return onSnapshot(q, (snap) => {
		cb(snap.docs.map((d) => ({
			callId: d.id,
			callerUid: String(d.get("callerUid")),
			callerName: String(d.get("callerName") ?? "Someone"),
			kind: d.get("kind") === "audio" ? "audio" : "video"
		})));
	}, () => cb([]));
}
//#endregion
//#region src/lib/wallet-sync.ts
/**
* BUG-037: mirror the device wallet to Firestore (Spark plan, no server). Client-trusted interim
* until task 30 (server-verified purchases + server-held balance).
*
*  wallets/{uid}               credits, freeTexts, earningsBase, creditsSpent, creditsPurchased,
*                              hasPlan, bonus/daily flags, claims (earnings reservations),
*                              earnings + withdrawable (info), version, lastCommit, lastPurchase
*  wallets/{uid}/ledger/v{n}   one append-only row per wallet change (the delta of version n)
*  wallets/{uid}/ledger/p_*    one row per purchase, id from the Play purchase token (once only)
*
* Every local write is diffed against the last synced copy ("base"); the difference is applied on
* top of the server copy in a transaction (two phones never fork, credits never below 0). A fresh
* device (no base) adopts the server copy. Offline: the base is kept, so the change is simply
* pushed on the next attempt. Earnings that men on other phones spent on me come from the
* Firestore spendLedger (task 24) and are not counted in earningsBase (no double counting).
* Active only when Firebase is configured, the Cloud Functions backend is off and a Firebase
* user is signed in. Local mode (no Firebase) is unchanged.
*/
var NUMS = [
	"credits",
	"freeTexts",
	"earningsBase",
	"creditsSpent",
	"creditsPurchased",
	"bonusCredits"
];
var BOOLS = [
	"hasPlan",
	"womanBonusGranted",
	"foundingBonusGranted",
	"welcomeBonusGranted"
];
function parseServer(x) {
	const n = (k) => typeof x[k] === "number" ? x[k] : 0;
	return {
		credits: n("credits"),
		freeTexts: n("freeTexts"),
		earningsBase: n("earningsBase"),
		creditsSpent: n("creditsSpent"),
		creditsPurchased: n("creditsPurchased"),
		hasPlan: x.hasPlan === true,
		womanBonusGranted: x.womanBonusGranted === true,
		foundingBonusGranted: x.foundingBonusGranted === true,
		bonusCredits: n("bonusCredits"),
		welcomeBonusGranted: x.welcomeBonusGranted === true,
		dailyDay: typeof x.dailyDay === "string" ? x.dailyDay : "",
		dailyStreak: n("dailyStreak"),
		claims: x.claims && typeof x.claims === "object" ? x.claims : {},
		version: n("version"),
		lastCommit: typeof x.lastCommit === "string" ? x.lastCommit : "",
		lastPurchase: typeof x.lastPurchase === "string" ? x.lastPurchase : ""
	};
}
var impl$2 = {
	async myUid() {
		if (!isFirebaseConfigured() || false) return null;
		return realCallUid();
	},
	async commit(uid, plan) {
		const db = getFirebaseDb();
		if (!db) return null;
		return runTransaction(db, async (tx) => {
			const ref = doc(db, "wallets", uid);
			const snap = await tx.get(ref);
			const server = snap.exists() ? parseServer(snap.data()) : null;
			const { write, rows } = plan(server);
			if (!write) return server;
			for (const r of rows) tx.set(doc(db, "wallets", uid, "ledger", r.id), r.data);
			tx.set(ref, {
				...write,
				updatedAt: Date.now()
			});
			return write;
		});
	}
};
var STATE_KEY = "radiusmeet.walletSync.v1";
function readState() {
	try {
		return JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
	} catch {
		return {};
	}
}
function saveState(uid, st) {
	const all = readState();
	all[uid] = st;
	localStorage.setItem(STATE_KEY, JSON.stringify(all));
}
function rid() {
	return crypto.randomUUID();
}
/** Firestore doc id for a purchase (token chars outside [A-Za-z0-9._-] replaced). */
function purchaseRowId(token) {
	return "p_" + token.replace(/[^A-Za-z0-9._-]/g, "_").slice(0, 700);
}
/** Record a purchase before its credits are added, so the next sync writes its ledger row. */
async function noteWalletPurchase(p) {
	const uid = await impl$2.myUid().catch(() => null);
	if (!uid) return false;
	const st = readState()[uid] ?? {};
	const id = purchaseRowId(p.token || `sandbox-${rid()}`);
	st.purchases = [...(st.purchases ?? []).filter((x) => x.id !== id), {
		id,
		productId: p.productId,
		credits: p.credits,
		at: Date.now(),
		token: p.token
	}];
	saveState(uid, st);
	return true;
}
/** BUG-038: called with the Play token once a purchase's p_ row is committed (then consume it). */
var committedListener = null;
function setPurchaseCommittedListener(fn) {
	committedListener = fn;
}
function merge(server, local, base) {
	const out = { ...server };
	for (const k of NUMS) {
		const v = server[k] + (local[k] - base[k]);
		out[k] = k === "earningsBase" ? Math.round(v * 100) / 100 : Math.max(0, Math.round(v * 100) / 100);
	}
	for (const k of BOOLS) out[k] = server[k] || local[k];
	if (local.dailyDay > server.dailyDay) {
		out.dailyDay = local.dailyDay;
		out.dailyStreak = local.dailyStreak;
	}
	return out;
}
function same(a, b) {
	return Object.keys(a).every((k) => a[k] === b[k]);
}
function valsOf(w) {
	const { claims: _c, version: _v, lastCommit: _l, lastPurchase: _p, ...vals } = w;
	return { ...vals };
}
var running = null;
var again = false;
var retryTimer = null;
var retryMs = 5e3;
/** Push local changes / pull the server copy now. Resolves true when in sync. */
var pullNext = false;
function syncWalletNow(opts = {}) {
	if (opts.pull) pullNext = true;
	if (running) {
		again = true;
		return running;
	}
	running = (async () => {
		let ok = false;
		try {
			do {
				again = false;
				const pull = pullNext;
				pullNext = false;
				ok = await syncOnce(pull);
			} while (again);
		} finally {
			running = null;
		}
		return ok;
	})();
	return running;
}
async function syncOnce(pull) {
	if (typeof localStorage === "undefined") return false;
	const uid = await impl$2.myUid().catch(() => null);
	const snap = getWalletSyncSnapshot();
	if (!uid || !snap) return false;
	const st0 = readState()[uid] ?? {};
	const st = st0.localUserId && st0.localUserId !== snap.userId ? { purchases: st0.purchases } : st0;
	const base = st.base;
	const purchases = st.purchases ?? [];
	const batch = purchases.slice(0, 1);
	const rest = purchases.slice(1).reduce((a, p) => a + p.credits, 0);
	let heldPurchased = 0;
	let heldCredits = 0;
	const claimsChanged = Object.keys(snap.claims).some((k) => st.claims?.[k] !== snap.claims[k]);
	if (!pull && base && !st.inflight && purchases.length === 0 && !claimsChanged && same(base, snap.vals)) return true;
	const commitId = st.inflight ?? rid();
	saveState(uid, {
		...st,
		localUserId: snap.userId,
		inflight: commitId
	});
	let result;
	try {
		result = await impl$2.commit(uid, (server) => {
			if (server && server.lastCommit === commitId) {
				heldPurchased = rest;
				heldCredits = !base && server.version > 1 ? rest : 0;
				return {
					write: null,
					rows: []
				};
			}
			if (!base && server && purchases.length === 0) return {
				write: null,
				rows: []
			};
			const prev = server ?? null;
			let vals;
			if (prev && base) vals = merge(valsOf(prev), snap.vals, base);
			else if (prev) {
				const add = batch.reduce((a, p) => a + p.credits, 0);
				heldCredits = rest;
				vals = {
					...valsOf(prev),
					credits: prev.credits + add,
					creditsPurchased: prev.creditsPurchased + add,
					hasPlan: true
				};
			} else vals = { ...snap.vals };
			if (prev && !base) heldPurchased = rest;
			else {
				heldCredits = 0;
				heldPurchased = Math.min(rest, Math.max(0, vals.creditsPurchased - (prev?.creditsPurchased ?? 0)));
				vals = {
					...vals,
					creditsPurchased: vals.creditsPurchased - heldPurchased
				};
			}
			const claims = {
				...prev?.claims ?? {},
				...snap.claims
			};
			const claimsNew = Object.keys(claims).length !== Object.keys(prev?.claims ?? {}).length;
			if (prev && same(vals, valsOf(prev)) && !claimsNew && batch.length === 0) return {
				write: null,
				rows: []
			};
			const version = (prev?.version ?? 0) + 1;
			const lastPurchase = batch.length ? batch[0].id : prev?.lastPurchase ?? "";
			const d = (k) => Math.round((vals[k] - (prev ? prev[k] : 0)) * 100) / 100;
			const at = Date.now();
			const rows = [{
				id: `v${version}`,
				data: {
					type: "delta",
					version,
					commitId,
					at,
					credits: d("credits"),
					creditsPurchased: d("creditsPurchased"),
					creditsSpent: d("creditsSpent"),
					earningsBase: d("earningsBase"),
					freeTexts: d("freeTexts")
				}
			}, ...batch.map((p) => ({
				id: p.id,
				data: {
					type: "purchase",
					productId: p.productId,
					credits: p.credits,
					version,
					at: p.at
				}
			}))];
			const legacy = prev ? 0 : vals.creditsPurchased - batch.reduce((a, p) => a + p.credits, 0);
			if (legacy > 0) rows.push({
				id: `p_legacy_${uid}`,
				data: {
					type: "purchase",
					productId: "legacy",
					credits: Math.round(legacy),
					version,
					at
				}
			});
			return {
				write: {
					...vals,
					claims,
					version,
					lastCommit: commitId,
					lastPurchase,
					earnings: snap.earnings,
					withdrawable: snap.withdrawable
				},
				rows
			};
		});
	} catch (e) {
		console.warn("Wallet sync failed (kept on this phone, will retry):", e);
		scheduleRetry();
		return false;
	}
	retryMs = 5e3;
	if (!result) {
		saveState(uid, {
			...st,
			localUserId: snap.userId,
			inflight: void 0
		});
		return true;
	}
	const cur = getWalletSyncSnapshot();
	const local = cur && cur.userId === snap.userId ? merge(valsOf(result), cur.vals, snap.vals) : valsOf(result);
	if (heldPurchased || heldCredits) {
		local.creditsPurchased += heldPurchased;
		local.credits += heldCredits;
	}
	const claims = {
		...result.claims,
		...cur?.claims ?? {}
	};
	applyWalletSync(snap.userId, local, claims);
	const done = new Set(result.lastCommit === commitId ? batch.map((p) => p.id) : []);
	const latest = readState()[uid] ?? {};
	saveState(uid, {
		localUserId: snap.userId,
		base: valsOf(result),
		claims: result.claims,
		inflight: void 0,
		purchases: (latest.purchases ?? []).filter((p) => !done.has(p.id))
	});
	for (const p of purchases) if (done.has(p.id) && p.token) committedListener?.(p.token);
	if (!same(local, valsOf(result)) || (latest.purchases ?? []).some((p) => !done.has(p.id))) again = true;
	return purchases.every((p) => done.has(p.id));
}
function scheduleRetry() {
	if (retryTimer) return;
	retryTimer = setTimeout(() => {
		retryTimer = null;
		syncWalletNow();
	}, retryMs);
	retryMs = Math.min(retryMs * 2, 6e5);
}
var debounce = null;
var installed = false;
/** Write-through: every local store write schedules a (debounced) sync. */
function installWalletSync() {
	if (installed || typeof window === "undefined") return;
	installed = true;
	setStoreWriteListener(() => {
		if (debounce) clearTimeout(debounce);
		debounce = setTimeout(() => {
			debounce = null;
			syncWalletNow();
		}, 300);
	});
	window.addEventListener("online", () => void syncWalletNow());
}
//#endregion
//#region src/lib/contacts-remote.ts
/**
* Task 58 step 1: contacts on Firestore (free Spark plan, no server).
*
*  contactLookup/{e_<sha256(email)> | p_<sha256(phone digits)>}  { uid, createdAt }
*      exists only while the owner's "people who have my number/email can find me" switch is ON.
*      Signed-in users may get one id (exact match) but never list them.
*  contactLinks/{uidA_uidB}   { members, from, to, fromName, toName?, via, status, createdAt, updatedAt }
*      pending -> accepted | declined (only the invited person). accepted = contacts: free chat,
*      any gender. Either person may delete it (remove contact / cancel request).
*  contactQuota/{uid}         { day, count }  max 20 searches per UTC day (the rules check it in
*      the same batch as each request).
*
* Only used when this device is signed in to Firebase; same-device accounts stay in local-store.
*/
async function sha256Hex(text) {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Lookup doc id for an exact email / phone. */
async function lookupIdFor(kind, value) {
	return kind === "email" ? `e_${await sha256Hex(normalizeEmail(value))}` : `p_${await sha256Hex(normalizePhone(value))}`;
}
async function quotaNext(me) {
	const db = getFirebaseDb();
	const ref = doc(db, "contactQuota", me);
	const snap = await getDoc(ref);
	const day = utcDay();
	const used = snap.exists() && snap.get("day") === day ? Number(snap.get("count") ?? 0) : 0;
	if (used >= 20) throw new Error("CONTACT_LIMIT");
	return {
		ref,
		data: {
			day,
			count: used + 1
		}
	};
}
var impl$1 = {
	myUid: () => realCallUid(),
	async lookup(lookupId) {
		const db = getFirebaseDb();
		if (!db) return null;
		const snap = await getDoc(doc(db, "contactLookup", lookupId)).catch(() => null);
		return snap?.exists() ? String(snap.get("uid") ?? "") || null : null;
	},
	async useSearch(me) {
		getFirebaseDb();
		const q = await quotaNext(me);
		await setDoc(q.ref, q.data);
	},
	async request(me, to, fromName, via) {
		const db = getFirebaseDb();
		const q = await quotaNext(me);
		const now = Date.now();
		const b = writeBatch(db);
		b.set(q.ref, q.data);
		b.set(doc(db, "contactLinks", contactPairId(me, to)), {
			members: [me, to].sort(),
			from: me,
			to,
			fromName: fromName.slice(0, 60),
			via,
			status: "pending",
			createdAt: now,
			updatedAt: now
		});
		await b.commit();
	},
	async respond(_me, linkId, accept, myName) {
		const db = getFirebaseDb();
		await updateDoc(doc(db, "contactLinks", linkId), {
			status: accept ? "accepted" : "declined",
			...accept ? { toName: myName.slice(0, 60) } : {},
			updatedAt: Date.now()
		});
	},
	async remove(linkId) {
		const db = getFirebaseDb();
		await deleteDoc(doc(db, "contactLinks", linkId));
	},
	async list(me) {
		const db = getFirebaseDb();
		if (!db) return [];
		const snap = await getDocs(query(collection(db, "contactLinks"), where("members", "array-contains", me)));
		const out = [];
		snap.forEach((d) => {
			const x = d.data();
			if (!x.members || x.members.length !== 2 || !x.from || !x.to) return;
			out.push({
				id: d.id,
				members: [x.members[0], x.members[1]],
				from: x.from,
				to: x.to,
				fromName: String(x.fromName ?? "Member"),
				...x.toName ? { toName: String(x.toName) } : {},
				status: x.status === "accepted" || x.status === "declined" ? x.status : "pending",
				createdAt: Number(x.createdAt ?? 0),
				remote: true
			});
		});
		return out;
	},
	async setFindable(me, ids, on) {
		const db = getFirebaseDb();
		for (const id of ids) {
			const ref = doc(db, "contactLookup", id);
			if (on) {
				if ((await getDoc(ref).catch(() => null))?.exists()) continue;
				await setDoc(ref, {
					uid: me,
					createdAt: Date.now()
				}).catch((e) => console.warn("contact lookup save failed", e));
			} else await deleteDoc(ref).catch(() => void 0);
		}
	}
};
function remoteContacts() {
	return impl$1;
}
var default_words_default = {
	_note: "Task 44 default list (English + Hindi/Hinglish). Data only. Matched after lowercase, leetspeak and repeated-letter folding, plus common endings. The admin adds or allows words in Firestore config/badWords.",
	en: [
		"fuck",
		"fucker",
		"fucking",
		"fuk",
		"fck",
		"fuq",
		"phuck",
		"motherfucker",
		"mofo",
		"fuckoff",
		"stfu",
		"shit",
		"bullshit",
		"shithead",
		"bitch",
		"biatch",
		"bastard",
		"asshole",
		"arsehole",
		"dumbass",
		"jackass",
		"dick",
		"dickhead",
		"cock",
		"cocksucker",
		"pussy",
		"cunt",
		"twat",
		"prick",
		"wanker",
		"bollocks",
		"slut",
		"whore",
		"jerkoff",
		"blowjob",
		"dildo",
		"tits",
		"porn"
	],
	hi: [
		"chutiya",
		"chutia",
		"chootiya",
		"chutiye",
		"chut",
		"choot",
		"madarchod",
		"maderchod",
		"madarchodh",
		"mc",
		"behenchod",
		"bhenchod",
		"benchod",
		"bhanchod",
		"bahenchod",
		"bc",
		"bsdk",
		"bkl",
		"bhosdike",
		"bhosadike",
		"bhosdiwale",
		"bhosda",
		"bhosdi",
		"gandu",
		"gaandu",
		"gaand",
		"lund",
		"lauda",
		"lavda",
		"lawda",
		"laude",
		"lavde",
		"lodu",
		"randi",
		"raand",
		"randwa",
		"harami",
		"haramkhor",
		"haramzada",
		"kamina",
		"kamine",
		"kutiya",
		"kutte",
		"chodu",
		"jhaat",
		"jhatu",
		"chinal",
		"bhadwa",
		"bhadwe",
		"bhadve",
		"चूतिया",
		"चुतिया",
		"चूत",
		"मादरचोद",
		"बहनचोद",
		"भेनचोद",
		"भोसड़ीके",
		"भोसडीके",
		"गांडू",
		"गांड",
		"लंड",
		"लौड़ा",
		"रंडी",
		"हरामी",
		"हरामज़ादा",
		"कमीना",
		"कुतिया",
		"भड़वा"
	]
};
//#endregion
//#region src/lib/word-filter/index.ts
/**
* Task 44: bad-word filter. Words are hidden as "####" ON DISPLAY only; stored text never changes
* (reports and the admin need the original).
*
* List = default data (default-words.json) + admin extras - admin "allowed" words.
* Admin edits live in Firestore config/badWords { add: string[], allow: string[], updatedAt }
* (readable by signed-in users, writable only by the admin). A copy is cached in localStorage so
* the filter also works offline and in the local (no-backend) mode.
*/
var MASK = "####";
var CACHE_KEY = "rm_badwords_v1";
var ABUSE_KEY = "rm_abuse_sends_v1";
var LEET = {
	"0": "o",
	"1": "i",
	"3": "e",
	"4": "a",
	"5": "s",
	"7": "t",
	"8": "b",
	"@": "a",
	$: "s",
	"!": "i",
	"|": "i",
	"+": "t"
};
var ENDINGS = [
	"",
	"s",
	"es",
	"z",
	"er",
	"ers",
	"ing",
	"in",
	"ed",
	"y",
	"ey",
	"e",
	"a",
	"i",
	"o",
	"iya",
	"ya",
	"on",
	"pan"
];
var SHORT_STEM_ENDINGS = /* @__PURE__ */ new Set([
	"s",
	"es",
	"er",
	"ers",
	"ing",
	"in",
	"ed"
]);
/** Lowercase, leetspeak to letters, drop * . _ - inside a word, fold repeated letters (fuuuck -> fuck). */
function normalizeWord(raw) {
	let s = raw.toLowerCase().normalize("NFC");
	s = Array.from(s, (ch) => LEET[ch] ?? ch).join("");
	s = s.replace(/[*._\-]/g, "");
	return s.replace(/(.)\1+/gu, "$1");
}
var compiled = null;
var compiledFor = "";
function defaultList() {
	return [...default_words_default.en, ...default_words_default.hi];
}
function readOverrides() {
	try {
		const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(CACHE_KEY);
		if (raw) {
			const o = JSON.parse(raw);
			return {
				add: Array.isArray(o.add) ? o.add.map(String) : [],
				allow: Array.isArray(o.allow) ? o.allow.map(String) : [],
				updatedAt: Number(o.updatedAt) || 0
			};
		}
	} catch {}
	return {
		add: [],
		allow: [],
		updatedAt: 0
	};
}
function writeCache(o) {
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify(o));
	} catch {}
	compiled = null;
	for (const l of listeners) l();
}
function getCompiled() {
	const o = readOverrides();
	const key = JSON.stringify(o);
	if (compiled && compiledFor === key) return compiled;
	const allow = new Set(o.allow.map(normalizeWord).filter(Boolean));
	compiled = {
		set: new Set([...defaultList(), ...o.add].map(normalizeWord).filter((w) => w && !allow.has(w))),
		allow
	};
	compiledFor = key;
	return compiled;
}
function isBad(token, c) {
	const n = normalizeWord(token);
	if (!n || c.allow.has(n)) return false;
	if (c.set.has(n)) return true;
	for (const end of ENDINGS) {
		if (!end || !n.endsWith(end)) continue;
		const stem = n.slice(0, n.length - end.length);
		if ((stem.length >= 5 || stem.length >= 3 && SHORT_STEM_ENDINGS.has(end) && (end !== "s" && end !== "es" ? true : stem.length >= 4)) && c.set.has(stem)) return true;
	}
	return false;
}
var TOKEN = /[\p{L}\p{M}\p{N}@$!*|+]+(?:[._\-][\p{L}\p{M}\p{N}@$!*|+]+)*/gu;
/** Replace each bad word with ####. Never use the result for storage. */
function maskText(text) {
	if (!text) return {
		text: text ?? "",
		hidden: 0
	};
	const c = getCompiled();
	let hidden = 0;
	return {
		text: text.replace(TOKEN, (tok) => {
			const core = tok.replace(/!+$/, "");
			if (!/[\p{L}]/u.test(normalizeWord(core))) return tok;
			if (isBad(core, c)) {
				hidden++;
				return MASK + tok.slice(core.length);
			}
			return tok;
		}),
		hidden
	};
}
function hasBadWords(text) {
	return maskText(text).hidden > 0;
}
function maskName(name) {
	return maskText(name ?? "").text;
}
function abuseCount() {
	try {
		return Number(localStorage.getItem(ABUSE_KEY)) || 0;
	} catch {
		return 0;
	}
}
/** Call after a message with hidden words was sent. Returns the new count. */
function noteAbusiveSend() {
	const n = abuseCount() + 1;
	try {
		localStorage.setItem(ABUSE_KEY, String(n));
	} catch {}
	return n;
}
var listeners = /* @__PURE__ */ new Set();
var remoteLoaded = false;
async function loadRemoteWords(force = false) {
	if (remoteLoaded && !force) return;
	remoteLoaded = true;
	const db = getFirebaseDb();
	if (!db) return;
	try {
		const snap = await getDoc(doc(db, "config", "badWords"));
		if (!snap.exists()) return;
		const x = snap.data();
		writeCache({
			add: Array.isArray(x.add) ? x.add.map(String) : [],
			allow: Array.isArray(x.allow) ? x.allow.map(String) : [],
			updatedAt: Number(x.updatedAt) || 0
		});
	} catch {}
}
function cleanList(words) {
	return Array.from(new Set(words.map((w) => w.trim().toLowerCase()).filter((w) => w && w.length <= 40))).slice(0, 1e3);
}
/** Admin only (rules enforce it). Saves locally, then to Firestore when the backend is on. */
async function saveWordOverrides(add, allow) {
	const o = {
		add: cleanList(add),
		allow: cleanList(allow),
		updatedAt: Date.now()
	};
	writeCache(o);
	const db = getFirebaseDb();
	if (!db) return {
		ok: true,
		message: "Word list saved on this device"
	};
	try {
		await setDoc(doc(db, "config", "badWords"), o);
		return {
			ok: true,
			message: "Word list saved for everyone"
		};
	} catch (e) {
		return {
			ok: false,
			message: `Saved on this device only: ${e.message}`
		};
	}
}
function defaultWordCount() {
	return defaultList().length;
}
/** Re-render when the word list changes; loads the admin list once. */
function useWordFilter() {
	const [, setTick] = useState(0);
	useEffect(() => {
		const l = () => setTick((t) => t + 1);
		listeners.add(l);
		loadRemoteWords();
		return () => {
			listeners.delete(l);
		};
	}, []);
	return {
		mask: maskText,
		maskName
	};
}
//#endregion
//#region src/lib/photo-remote.ts
/**
* Task 84: Firestore side of the photo rules (free Spark plan, no server).
*
*  profiles/{uid}.photoData / photoId      main photo; null while it waits for admin review.
*  profiles/{uid}/extras/photos            { items: [{ id, data }] } up to 4 extra photos (only
*                                          approved ones); readable by the owner, the admin and
*                                          people with an extraAccess row.
*  profiles/{uid}/extraAccess/{viewerUid}  { at } the owner's allow list (one row per person).
*  photoReviews/{uid}_{photoId}            { uid, photoId, main, data, reason, createdAt }
*                                          the admin review queue (owner creates, admin reads).
*/
function ctx() {
	const db = getFirebaseDb();
	const me = getFirebaseCurrentUser()?.uid ?? null;
	return db && me ? {
		db,
		me
	} : null;
}
/** Ids of my extra photos the cloud already has (approved by the admin or sent as ok). */
async function myCloudExtraIds() {
	const c = ctx();
	if (!c) return [];
	const ids = [];
	for (const d of ["photos", "public"]) {
		const snap = await getDoc(doc(c.db, "profiles", c.me, "extras", d));
		const items = (snap.exists() ? snap.data().items : []) ?? [];
		ids.push(...items.map((x) => x.id));
	}
	return ids;
}
/** Write my approved extras (pending ones stay out until the admin approves them). */
/** Task 99b: photos the owner marked visible go to extras/public (any signed-in member reads it);
* hidden ones stay in the locked extras/photos (owner, admin, people with an extraAccess row). */
async function saveMyExtras(extras, shownIds = []) {
	const c = ctx();
	if (!c) return;
	const items = extras.slice(0, 4).map((data) => ({
		id: photoId(data),
		data
	}));
	await setDoc(doc(c.db, "profiles", c.me, "extras", "photos"), {
		items: items.filter((x) => !shownIds.includes(x.id)),
		updatedAt: Date.now()
	});
	await setDoc(doc(c.db, "profiles", c.me, "extras", "public"), {
		items: items.filter((x) => shownIds.includes(x.id)),
		updatedAt: Date.now()
	});
}
/** Put a held photo in the admin queue (once per photo). */
async function queuePhotoReview(data, main, reason) {
	const c = ctx();
	if (!c) return;
	const id = photoId(data);
	await setDoc(doc(c.db, "photoReviews", `${c.me}_${id}`), {
		uid: c.me,
		photoId: id,
		main,
		data,
		reason: reason.slice(0, 40),
		createdAt: Date.now()
	}).catch(() => {});
}
/** Task 66 step 2: I deleted a photo that was still waiting: drop it from the admin queue too. */
async function removeMyPhotoReview(id) {
	const c = ctx();
	if (!c || !id) return;
	await deleteDoc(doc(c.db, "photoReviews", `${c.me}_${id}`)).catch(() => {});
}
/** Extra photos of `uid` I may see (empty when locked for me). */
async function fetchPeerExtras(uid) {
	const c = ctx();
	if (!c || !uid) return [];
	const out = [];
	for (const d of ["public", "photos"]) try {
		const snap = await getDoc(doc(c.db, "profiles", uid, "extras", d));
		if (snap.exists()) out.push(...(snap.data().items ?? []).map((x) => x.data).filter(Boolean));
	} catch {}
	return [...new Set(out)].slice(0, 4);
}
async function setRemoteExtraAccess(viewerUid, allow) {
	const c = ctx();
	if (!c || !viewerUid || viewerUid === c.me) return;
	const ref = doc(c.db, "profiles", c.me, "extraAccess", viewerUid);
	if (allow) await setDoc(ref, { at: Date.now() });
	else await deleteDoc(ref);
}
async function adminListPhotoReviews() {
	const c = ctx();
	if (!c) return [];
	return (await getDocs(query(collection(c.db, "photoReviews"), limit(100)))).docs.map((d) => {
		const x = d.data();
		return {
			id: d.id,
			uid: String(x.uid),
			photoId: String(x.photoId),
			main: Boolean(x.main),
			data: String(x.data ?? ""),
			reason: String(x.reason ?? ""),
			createdAt: Number(x.createdAt) || 0
		};
	});
}
/** Admin: approve (main -> profile photo; extra -> extras list) or reject, then drop it from the queue. */
async function adminApplyPhotoReview(r, action) {
	const c = ctx();
	if (!c) return;
	if (action === "approve") {
		if (r.main) await updateDoc(doc(c.db, "profiles", r.uid), {
			photoData: r.data,
			photoId: r.photoId
		});
		else await setDoc(doc(c.db, "profiles", r.uid, "extras", "photos"), {
			items: arrayUnion({
				id: r.photoId,
				data: r.data
			}),
			updatedAt: Date.now()
		}, { merge: true });
	}
	await deleteDoc(doc(c.db, "photoReviews", r.id));
}
//#endregion
//#region src/lib/batch3-remote.ts
/**
* Firestore parts of batch 3 that work on the free Spark plan (no Cloud Functions):
*
*  spendLedger/{id}   task 24: one row per spend on a real member. Created by the spender only
*                     (spenderUid == auth.uid); readable by spender, receiver and the admin;
*                     never updated or deleted. The server check of these rows waits on task 30.
*  selfies/{uid}      task 29: the live selfie; owner writes, only the admin reads.
*
* Only used when Firebase is configured and this device is signed in to it.
*/
function batch3Remote() {
	return {
		async addLedger(e) {
			const db = getFirebaseDb();
			const me = await realCallUid();
			if (!db || !me) return;
			await setDoc(doc(db, "spendLedger", e.id), {
				spenderUid: me,
				receiverUid: e.receiverId,
				kind: e.kind,
				tokens: e.tokens,
				share: e.share,
				createdAt: e.at
			});
		},
		/** Spends other people made on me (I can read them, not change them). */
		async myReceived() {
			const db = getFirebaseDb();
			const me = await realCallUid();
			if (!db || !me) return [];
			return (await getDocs(query(collection(db, "spendLedger"), where("receiverUid", "==", me), limit(500)))).docs.map((d) => {
				const x = d.data();
				return {
					id: d.id,
					spenderUid: String(x.spenderUid),
					kind: String(x.kind),
					tokens: Number(x.tokens) || 0,
					share: Number(x.share) || 0,
					createdAt: Number(x.createdAt) || 0
				};
			});
		},
		/** Admin: spends recorded on Firestore for one receiver (withdraw check). */
		async adminReceivedBy(uid) {
			const db = getFirebaseDb();
			if (!db || !uid) return [];
			return (await getDocs(query(collection(db, "spendLedger"), where("receiverUid", "==", uid), limit(1e3)))).docs.map((d) => {
				const x = d.data();
				return {
					id: d.id,
					spenderUid: String(x.spenderUid),
					kind: String(x.kind),
					tokens: Number(x.tokens) || 0,
					share: Number(x.share) || 0,
					createdAt: Number(x.createdAt) || 0
				};
			});
		},
		async saveSelfie(data, pose) {
			const db = getFirebaseDb();
			const me = await realCallUid();
			if (!db || !me) return;
			await setDoc(doc(db, "selfies", me), {
				data,
				pose,
				at: Date.now()
			});
		}
	};
}
var FAQ = [
	{
		topic: "withdraw",
		words: /\b(withdraw\w*|payout|pay ?out|earning\w*|upi|paypal|bank|cash ?out|convert)\b/i,
		answer: `Withdraw: you earn ${Math.round(BATCH3.earningsShare * 100)}% of what men spend on you. The minimum withdraw is $${BATCH3.withdrawMinUsd}, paid by UPI, bank transfer (India) or PayPal. The admin checks each request against your records; if there is no answer within 7 days it is checked automatically and moved to the payment list. You can also turn earnings into tokens on the You page.`
	},
	{
		topic: "payments",
		words: /\b(pay\w*|purchas\w*|buy\w*|bought|token\w*|credit\w*|charged|refund\w*|google play|money)\b/i,
		answer: "Payments: tokens are bought through Google Play in the Android app. If you paid but the tokens did not arrive, keep the app open on Wi-Fi: the purchase is re-checked automatically and the tokens are added. Refunds for Play purchases go through Google Play. The refund rules (fees deducted) are on the Fair use & rules page, linked on the You page."
	},
	{
		topic: "verification",
		words: /\b(verif\w*|selfie|email|otp|code|confirm\w*|photo|camera)\b/i,
		answer: "Verification: confirm your email with the link we sent (check spam), and take the live selfie with the front camera, following the pose shown. If you got a selfie warning, take a new selfie on the You page within 2 days."
	},
	{
		topic: "ban",
		words: /\b(ban\w*|block\w*|report\w*|suspend\w*|hidden|disabled)\b/i,
		answer: "Bans and blocks: accounts are banned for breaking the rules or for not uploading a correct selfie after a warning. If you think this was a mistake, reply here with your account email and the admin will review it."
	}
];
function faqAutoReply(body) {
	const hit = FAQ.find((f) => f.words.test(body));
	const wait = `A person will reply within 7 days.`;
	if (!hit) return {
		topic: "other",
		reply: `Thanks, we got your message and opened a ticket. ${wait}`,
		short: wait
	};
	return {
		topic: hit.topic,
		reply: `${hit.answer}\n\n${wait}`,
		short: `Auto-answer sent (${hit.topic}). ${wait}`
	};
}
//#endregion
//#region src/lib/presence.ts
/**
* Online status (task 7d) and user status (task 13).
* While the app is open it writes `lastActiveAt` (ms) every PRESENCE.heartbeatMs;
* a member counts as "Online" when that is under PRESENCE.onlineWindowMs old.
*/
var PRESENCE = {
	heartbeatMs: 12e4,
	onlineWindowMs: 3e5
};
function isOnlineAt(lastActiveAt, now = Date.now()) {
	return typeof lastActiveAt === "number" && lastActiveAt > 0 && now - lastActiveAt < PRESENCE.onlineWindowMs;
}
var USER_STATUSES = [
	{
		id: "available",
		label: "Available"
	},
	{
		id: "looking",
		label: "Looking to chat"
	},
	{
		id: "busy",
		label: "Busy"
	},
	{
		id: "away",
		label: "Away"
	}
];
function isUserStatus(v) {
	return USER_STATUSES.some((s) => s.id === v);
}
function statusLabel(v) {
	return USER_STATUSES.find((s) => s.id === v)?.label ?? null;
}
//#endregion
//#region src/lib/safety.ts
/**
* Firestore mirror for report / block (task 6) and call ratings (task 7).
* Used only when Firebase is configured and the user is signed in to it (same condition as
* real calls). Local / sandbox mode keeps everything in localStorage (local-store.ts).
*
*  blocks/{uid}/blocked/{peerUid}   written by uid; readable by uid and by peerUid (so the
*                                   blocked person's app can refuse to call / message)
*  reports/{id}                     created by the reporter; read / resolved by admins
*  callRatings/{id}                 created by the rater; read by admins
*/
async function remoteSetBlocked(peerUid, blocked) {
	const db = getFirebaseDb();
	const me = await realCallUid();
	if (!db || !me) return;
	const ref = doc(db, "blocks", me, "blocked", peerUid);
	if (blocked) await setDoc(ref, {
		blockedAt: Date.now(),
		by: me,
		peer: peerUid
	});
	else await deleteDoc(ref);
}
/** True if either user blocked the other in Firestore. */
async function remoteIsBlockedEitherWay(peerUid) {
	const db = getFirebaseDb();
	const me = await realCallUid();
	if (!db || !me) return false;
	const [a, b] = await Promise.all([getDoc(doc(db, "blocks", me, "blocked", peerUid)).catch(() => null), getDoc(doc(db, "blocks", peerUid, "blocked", me)).catch(() => null)]);
	return Boolean(a?.exists() || b?.exists());
}
async function remoteAddReport(r) {
	const db = getFirebaseDb();
	const me = await realCallUid();
	if (!db || !me) return;
	const { id: _id, reporterId: _rid, ...rest } = r;
	await addDoc(collection(db, "reports"), {
		...rest,
		reporterUid: me
	});
}
async function remoteAddCallRating(r) {
	const db = getFirebaseDb();
	const me = await realCallUid();
	if (!db || !me) return;
	const { id: _id, raterId: _rid, ...rest } = r;
	await addDoc(collection(db, "callRatings"), {
		...rest,
		raterUid: me
	});
}
/** Admin only (rules: admin claim). */
async function adminReadSafety() {
	const db = getFirebaseDb();
	if (!db) return {
		reports: [],
		ratings: []
	};
	const [rep, rat] = await Promise.all([getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(200))), getDocs(query(collection(db, "callRatings"), orderBy("createdAt", "desc"), limit(200)))]);
	return {
		reports: rep.docs.map((d) => {
			const x = d.data();
			return {
				...x,
				id: d.id,
				reporterId: String(x.reporterUid ?? "")
			};
		}),
		ratings: rat.docs.map((d) => {
			const x = d.data();
			return {
				...x,
				id: d.id,
				raterId: String(x.raterUid ?? "")
			};
		})
	};
}
async function adminSetRemoteReportStatus(reportId, status) {
	const db = getFirebaseDb();
	if (!db) return;
	await updateDoc(doc(db, "reports", reportId), { status });
}
//#endregion
//#region src/lib/chat-remote.ts
/**
* Real chat between Firebase members (BUG-017).
*
*  conversations/{uidA_uidB}            members [a,b] (sorted), lastBody, lastAt, lastSender, unread.{uid}
*  conversations/{id}/messages/{msgId}  senderUid, body, kind, payload, createdAt (ms)
*
* Only used when the peer is a real member (peerKind "user") and this device is signed in to
* Firebase. Sample profiles and same-device test accounts stay in localStorage (local-store.ts),
* which is also the render cache: listeners merge Firestore rows into it.
* Rules (firestore.rules) enforce: members only, senderUid == auth.uid, not blocked either way,
* size caps, no edits to messages.
*/
var MAX_BODY = 2e3;
function conversationIdFor(a, b) {
	return [a, b].sort().join("_");
}
function previewOf(kind, body) {
	return kind === "gift" ? "🎁 Gift" : kind === "photo" ? "📷 Photo" : body.slice(0, 140);
}
var impl = {
	myUid: () => realCallUid(),
	newMessageId(me, peer) {
		const db = getFirebaseDb();
		return doc(collection(db, "conversations", conversationIdFor(me, peer), "messages")).id;
	},
	async send(me, peer, msg) {
		const db = getFirebaseDb();
		if (!db) throw new Error("Firebase not configured");
		const id = conversationIdFor(me, peer);
		const now = Date.now();
		const batch = writeBatch(db);
		batch.set(doc(db, "conversations", id), {
			members: [me, peer].sort(),
			lastBody: previewOf(msg.kind, msg.body),
			lastAt: now,
			lastSender: me,
			unread: {
				[peer]: increment(1),
				[me]: 0
			}
		}, { merge: true });
		batch.set(doc(db, "conversations", id, "messages", msg.id), {
			senderUid: me,
			body: msg.body.slice(0, MAX_BODY),
			kind: msg.kind,
			payload: msg.payload ?? null,
			createdAt: now
		});
		await batch.commit();
	},
	async markRead(me, peer) {
		const db = getFirebaseDb();
		if (!db) return;
		await updateDoc(doc(db, "conversations", conversationIdFor(me, peer)), { [`unread.${me}`]: 0 });
	},
	watchInbox(me, cb) {
		const db = getFirebaseDb();
		if (!db) return () => {};
		const q = query(collection(db, "conversations"), where("members", "array-contains", me));
		return onSnapshot(q, (snap) => {
			const rows = [];
			snap.forEach((d) => {
				const x = d.data();
				const peerUid = (x.members ?? []).find((m) => m !== me);
				if (!peerUid) return;
				rows.push({
					peerUid,
					lastBody: x.lastBody ?? "",
					lastAt: new Date(x.lastAt ?? 0).toISOString(),
					unread: x.unread?.[me] ?? 0
				});
			});
			cb(rows);
		}, (e) => console.warn("inbox listener failed", e));
	},
	watchMessages(me, peer, cb) {
		const db = getFirebaseDb();
		if (!db) return () => {};
		const q = query(collection(db, "conversations", conversationIdFor(me, peer), "messages"), orderBy("createdAt", "asc"), limit(500));
		return onSnapshot(q, (snap) => {
			const rows = [];
			snap.forEach((d) => {
				const x = d.data();
				rows.push({
					remoteId: d.id,
					senderUid: x.senderUid,
					body: x.body ?? "",
					kind: x.kind ?? "text",
					payload: x.payload ?? void 0,
					createdAt: new Date(x.createdAt ?? Date.now()).toISOString()
				});
			});
			cb(rows);
		}, (e) => console.warn("chat listener failed", e));
	}
};
function remoteChat() {
	return impl;
}
/** My Firebase uid when a chat with this peer must go through Firestore, else null (local only). */
async function remoteChatUid(peerKind, peerId) {
	if (peerKind !== "user" || !peerId) return null;
	const me = await impl.myUid().catch(() => null);
	if (!me || me === peerId) return null;
	return me;
}
var ADMIN_EMAILS = [...[], ...String("").split(",").map((e) => e.trim()).filter(Boolean)].map((e) => e.toLowerCase());
var ADMIN_PHONES = String("").split(",").map((p) => p.replace(/\s+/g, "")).filter(Boolean);
/** Your business PayPal (manual woman payouts / records). Set on /admin or via VITE_PAYOUT_PAYPAL_EMAIL. */
var PAYOUT_PAYPAL_EMAIL = String("");
function isAdminEmail(email) {
	if (!email) return false;
	return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}
function isAdminPhone(phone) {
	if (!phone) return false;
	const p = phone.replace(/\s+/g, "");
	return ADMIN_PHONES.includes(p);
}
//#endregion
//#region src/lib/billing.ts
/** Catalog — create these three managed products in Play Console */
var CREDIT_PACKS = [
	{
		id: "starter",
		playProductId: "radiusmeet_credits_starter",
		name: "Starter",
		credits: 40,
		cents: 499,
		currency: "USD",
		blurb: "A handful of extra texts"
	},
	{
		id: "plus",
		playProductId: "radiusmeet_credits_plus",
		name: "Plus",
		credits: 120,
		cents: 999,
		currency: "USD",
		blurb: "Texts plus a video night"
	},
	{
		id: "night",
		playProductId: "radiusmeet_credits_night",
		name: "Night",
		credits: 300,
		cents: 1999,
		currency: "USD",
		blurb: "For people who stay up talking"
	}
];
/** BUG-050b: read the price map the Java bridge caches (pricesJson() returns a JSON object string). */
function nativePrices(n) {
	try {
		const raw = n && typeof n.pricesJson === "function" ? n.pricesJson() : "";
		const o = raw ? JSON.parse(raw) : null;
		return o && typeof o === "object" ? o : {};
	} catch {
		return {};
	}
}
/** True inside the Capacitor Android/iOS app (never use the sandbox grant there, BUG-026). */
function isNativeApp() {
	if (typeof window === "undefined") return false;
	const w = window;
	try {
		return !!w.Capacitor?.isNativePlatform?.();
	} catch {
		return false;
	}
}
/** Wrap the Java JS interface (android BillingBridge.java) in Promises as window.RadiusMeetBilling. */
function installFromNativeInterface(w) {
	const n = w.RadiusMeetBillingNative;
	if (!n) return null;
	const pending = {};
	w.__rmBillingResolve = (id, data) => {
		pending[id]?.resolve(data);
		delete pending[id];
	};
	w.__rmBillingReject = (id, msg) => {
		pending[id]?.reject(new Error(msg || "error"));
		delete pending[id];
	};
	const call = (method, args) => new Promise((resolve, reject) => {
		const id = `cb_${Date.now()}_${Math.random().toString(36).slice(2)}`;
		pending[id] = {
			resolve,
			reject
		};
		try {
			n[method](...args, id);
		} catch (e) {
			delete pending[id];
			reject(e instanceof Error ? e : new Error(String(e)));
		}
	});
	const bridge = {
		purchase: (productId) => call("purchase", [productId]),
		consume: (token) => call("consume", [token]),
		listUnconsumed: () => call("listUnconsumed", []),
		prices: () => nativePrices(n)
	};
	w.RadiusMeetBilling = bridge;
	return bridge;
}
function getNativeBilling() {
	if (typeof window === "undefined") return null;
	const w = window;
	return w.RadiusMeetBilling ?? installFromNativeInterface(w);
}
var PURCHASES_UNAVAILABLE = "Purchases unavailable";
/** Consume a Play purchase after the credits were granted. Errors are swallowed (retry later). */
async function consumeNativePurchase(purchaseToken) {
	const native = getNativeBilling();
	if (!native?.consume) return false;
	try {
		await native.consume(purchaseToken);
		return true;
	} catch {
		return false;
	}
}
function isNativePlayBillingAvailable() {
	return getNativeBilling() != null;
}
/**
* Buy a credit pack.
* - Android with bridge → Google Play purchase sheet (real money to you)
* - Otherwise → sandbox grant (for testing UI)
*/
async function purchasePack(packId) {
	const pack = CREDIT_PACKS.find((p) => p.id === packId);
	if (!pack) return {
		ok: false,
		reason: "unknown_pack",
		message: "Unknown pack"
	};
	const native = getNativeBilling();
	if (native) try {
		const result = await native.purchase(pack.playProductId);
		return {
			ok: true,
			packId: pack.id,
			creditsGranted: pack.credits,
			source: "play",
			purchaseToken: result.purchaseToken,
			productId: result.productId || pack.playProductId
		};
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		if (/cancel/i.test(msg)) return {
			ok: false,
			reason: "cancelled",
			message: msg
		};
		return {
			ok: false,
			reason: "error",
			message: msg
		};
	}
	if (isNativeApp()) return {
		ok: false,
		reason: "unavailable",
		message: PURCHASES_UNAVAILABLE
	};
	return {
		ok: true,
		packId: pack.id,
		creditsGranted: pack.credits,
		source: "sandbox"
	};
}
/** BUG-050: Play-set prices in India (rupees); keep in sync with Play Console. */
var INR_PRICES = {
	starter: 149,
	plus: 349,
	night: 749
};
/** Best guess that the user is in India (timezone or locale), used only for the price fallback. */
function isIndiaRegion() {
	try {
		const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
		if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return true;
		return (typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : []).some((l) => /-IN$/i.test(l || ""));
	} catch {
		return false;
	}
}
/** Localized price string from the native Play bridge (ProductDetails formattedPrice), if it exposes one. */
function playFormattedPrice(pack) {
	if (typeof window === "undefined") return null;
	const w = window;
	const raw = w.RadiusMeetBilling?.prices;
	try {
		const v = ((typeof raw === "function" ? raw() : raw) ?? nativePrices(w.RadiusMeetBillingNative))?.[pack.playProductId];
		return typeof v === "string" && v.trim() ? v : null;
	} catch {
		return null;
	}
}
function formatPackPrice(pack) {
	const play = playFormattedPrice(pack);
	if (play) return play;
	if (isIndiaRegion()) return `₹${INR_PRICES[pack.id]}`;
	return `$${(pack.cents / 100).toFixed(2)}`;
}
//#endregion
//#region src/lib/backend.ts
/**
* Client for the RadiusMeet Cloud Functions backend (see /functions).
*
* The backend is used only when ALL of these are true:
*  - Firebase web config is present (isFirebaseConfigured)
*  - VITE_RADIUSMEET_BACKEND=on at build time (set it after deploying the functions)
*  - the user is signed in to Firebase
* Otherwise the app keeps working in local / sandbox mode (localStorage), which is
* what the e2e suite exercises.
*/
function isBackendConfigured() {
	return isFirebaseConfigured() && false;
}
/** Backend is configured and a Firebase user is signed in (waits for auth restore). */
async function isBackendActive() {
	if (!isBackendConfigured()) return false;
	const auth = getFirebaseAuth();
	if (!auth) return false;
	try {
		await auth.authStateReady();
	} catch {}
	return auth.currentUser != null;
}
var fns = null;
function functionsClient() {
	const app = getFirebaseApp();
	if (!app) throw new Error("Firebase is not configured");
	if (!fns) fns = getFunctions(app, "us-central1");
	return fns;
}
async function callFn(name, data = {}) {
	return (await httpsCallable(functionsClient(), name)(data)).data;
}
/** Admin comes ONLY from the Firebase custom claim (BUG-006). */
async function getAdminClaim(forceRefresh = false) {
	const user = getFirebaseAuth()?.currentUser;
	if (!user) return false;
	return (await user.getIdTokenResult(forceRefresh)).claims.admin === true;
}
function fetchServerWallet() {
	return callFn("getMyWallet");
}
function serverSpend(amount, reason, ref) {
	return callFn("spendCredits", {
		amount,
		reason,
		ref
	});
}
function serverRefundCallFee(ref) {
	return callFn("refundCallFee", { ref });
}
function verifyPlayPurchase(productId, purchaseToken) {
	return callFn("verifyPlayPurchase", {
		productId,
		purchaseToken
	});
}
function retryMyPurchases(purchases) {
	return callFn("retryMyPurchases", { purchases });
}
var PENDING_KEY = "radiusmeet.pendingPurchases.v1";
function readPendingPurchases() {
	if (typeof localStorage === "undefined") return [];
	try {
		return JSON.parse(localStorage.getItem(PENDING_KEY) || "[]");
	} catch {
		return [];
	}
}
function addPendingPurchase(p) {
	if (typeof localStorage === "undefined") return;
	const all = readPendingPurchases().filter((x) => x.purchaseToken !== p.purchaseToken);
	all.push({
		...p,
		at: Date.now()
	});
	localStorage.setItem(PENDING_KEY, JSON.stringify(all));
}
/** Keep the purchase queued but flag it for admin review (adds it if it came from Play only). */
function markPendingNeedsReview(p, error, now = Date.now()) {
	if (typeof localStorage === "undefined") return;
	const all = readPendingPurchases();
	const cur = all.find((x) => x.purchaseToken === p.purchaseToken);
	const next = {
		...cur ?? {
			productId: p.productId,
			purchaseToken: p.purchaseToken,
			at: now
		},
		needsReview: true,
		reviewError: error,
		reviewAt: cur?.reviewAt ?? now,
		lastTriedAt: now
	};
	localStorage.setItem(PENDING_KEY, JSON.stringify([...all.filter((x) => x.purchaseToken !== p.purchaseToken), next]));
}
/** Purchases on this device that need an admin to look at them. */
function readPurchasesNeedingReview() {
	return readPendingPurchases().filter((p) => p.needsReview);
}
/** Admin: server-recorded purchases that were paid/recorded but not granted yet. */
async function adminReadPurchasesNeedingReview() {
	const db = getFirebaseDb();
	if (!db) return [];
	return (await getDocs(query(collection(db, "purchases"), where("status", "in", [
		"verify_failed",
		"verifying",
		"pending_payment"
	]), limit(100)))).docs.map((d) => {
		const x = d.data();
		const ts = (v) => v && typeof v.toMillis === "function" ? v.toMillis() : Number(v ?? 0);
		return {
			id: d.id,
			uid: String(x.uid ?? ""),
			productId: String(x.productId ?? ""),
			status: String(x.status ?? ""),
			error: String(x.lastError ?? ""),
			orderId: x.orderId ? String(x.orderId) : null,
			at: ts(x.updatedAt ?? x.createdAt)
		};
	});
}
function removePendingPurchase(token) {
	if (typeof localStorage === "undefined") return;
	localStorage.setItem(PENDING_KEY, JSON.stringify(readPendingPurchases().filter((x) => x.purchaseToken !== token)));
}
function serverRequestWithdraw(eligibleEarnings) {
	return callFn("requestWithdraw", { eligibleEarnings });
}
function serverAdminSetWithdraw(requestId, status) {
	return callFn("adminSetWithdraw", {
		requestId,
		status
	});
}
function serverSendSupport(body) {
	return callFn("sendSupportMessage", { body });
}
function serverAdminReplySupport(toUserId, body) {
	return callFn("adminReplySupport", {
		toUserId,
		body
	});
}
function serverAdminSetSupportStatus(userId, status) {
	return callFn("adminSetSupportStatus", {
		userId,
		status
	});
}
function serverAdminGrantCredits(email, amount) {
	return callFn("adminGrantCredits", {
		email,
		amount
	});
}
function serverAdminListUsers() {
	return callFn("adminListUsers");
}
/** Admin: read withdraw requests and support threads straight from Firestore (rules: admin claim). */
async function adminReadShared() {
	const db = getFirebaseDb();
	if (!db) throw new Error("Firebase is not configured");
	const wr = await getDocs(query(collection(db, "withdrawRequests"), orderBy("createdAt", "desc"), limit(200)));
	const threadsSnap = await getDocs(query(collection(db, "supportThreads"), orderBy("lastAt", "desc"), limit(100)));
	const threads = await Promise.all(threadsSnap.docs.map(async (t) => {
		const msgs = await getDocs(query(collection(db, "supportThreads", t.id, "messages"), orderBy("createdAt", "asc"), limit(200)));
		const d = t.data();
		return {
			email: String(d.email ?? ""),
			userId: t.id,
			displayName: String(d.displayName ?? "User"),
			phone: String(d.phone ?? ""),
			status: d.status === "closed" ? "closed" : "open",
			lastAt: Number(d.lastAt ?? 0),
			preview: String(d.preview ?? ""),
			messages: msgs.docs.map((m) => {
				const x = m.data();
				return {
					id: m.id,
					userId: t.id,
					displayName: String(d.displayName ?? "User"),
					email: String(d.email ?? ""),
					phone: String(d.phone ?? ""),
					body: String(x.body ?? ""),
					fromAdmin: Boolean(x.fromAdmin),
					createdAt: Number(x.createdAt ?? 0),
					readByAdmin: !d.unreadByAdmin
				};
			})
		};
	}));
	return {
		withdrawRequests: wr.docs.map((d) => d.data()),
		supportThreads: threads
	};
}
//#endregion
//#region src/lib/local-api.ts
/**
* Client API for routes.
* - Always keeps a local copy on the phone (works offline / before Firebase is hooked up).
* - When Firebase config is filled in, also syncs profiles and loads live users.
*/
setPurchaseCommittedListener((token) => {
	if (!token.startsWith("sandbox-")) consumeNativePurchase(token).catch(() => {});
});
/** Server calls run one at a time, so a refund never overtakes the spend it refunds. */
var serverQueue = Promise.resolve();
function enqueueServer(fn) {
	const next = serverQueue.then(fn).catch((e) => {
		console.warn("RadiusMeet backend call failed:", e);
	});
	serverQueue = next;
	return next;
}
setSpendListener((amount, reason, ref) => {
	if (!isBackendConfigured()) return;
	enqueueServer(async () => {
		if (!await isBackendActive()) return;
		const r = await serverSpend(amount, reason, ref);
		if (r.wallet) setWalletFromServer(r.wallet);
	});
});
setLedgerListener((entry) => {
	if (entry.receiverKind !== "user" || getProfile(entry.receiverId)) return;
	batch3Remote().addLedger(entry).catch((e) => console.warn("ledger sync failed", e));
});
/**
* Legacy email admin only for local-only accounts (no Firebase user). BUG-043: with a Firebase
* account, only the ID token `admin` claim counts, and the flag is never written to Firestore.
*/
function legacyAdmin(email, phone) {
	if (isBackendConfigured() || getFirebaseCurrentUser()) return false;
	return isAdminEmail(email) || isAdminPhone(phone);
}
installWalletSync();
var lastWalletPull = 0;
var remoteEarnPulled = false;
/** BUG-037: pull/push the Firestore wallet mirror (Firebase on, Functions backend off). Max ~4 s. */
async function pullWallet() {
	if (isBackendConfigured() || Date.now() - lastWalletPull < 15e3) return;
	lastWalletPull = Date.now();
	const timeout = new Promise((res) => setTimeout(() => res(false), 4e3));
	if (await Promise.race([syncWalletNow({ pull: true }), timeout]) && !remoteEarnPulled) {
		remoteEarnPulled = true;
		syncRemoteEarnings().catch(() => {});
	}
}
var lastBackendSync = 0;
var purchaseRetryDone = false;
/** Pull wallet + admin claim from the server; retry any paid-but-not-granted purchases. */
async function syncFromBackend(force = false) {
	if (!await isBackendActive()) return;
	if (!force && Date.now() - lastBackendSync < 15e3) return;
	lastBackendSync = Date.now();
	await serverQueue;
	try {
		setLocalAdminFlag(await getAdminClaim());
		const { wallet } = await fetchServerWallet();
		setWalletFromServer(wallet);
	} catch (e) {
		console.warn("Wallet sync failed (showing cached wallet):", e);
	}
	if (!purchaseRetryDone) {
		purchaseRetryDone = true;
		retryPendingPurchases();
	}
}
/**
* Task 48: when the app returns to the foreground, reconcile unconsumed Play purchases again
* (a "pending" payment may have completed while the app was in the background). Throttled.
*/
var FOREGROUND_RETRY_MS = 3e4;
var lastForegroundRetry = 0;
function onAppForegroundWith(run, now = Date.now()) {
	if (now - lastForegroundRetry < FOREGROUND_RETRY_MS) return false;
	lastForegroundRetry = now;
	Promise.resolve().then(run).catch(() => {});
	return true;
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
	if (document.visibilityState === "visible" && getNativeBilling()) onAppForegroundWith(() => retryPendingPurchases());
});
/**
* Re-send purchases that were paid but not confirmed (app closed, network error...).
* Sources: the device queue + unconsumed purchases reported by Google Play on the device.
* The server is idempotent, so a token is never credited twice.
*/
async function retryPendingPurchases() {
	if (!await isBackendActive()) return { ok: false };
	return retryPendingPurchasesWith(retryMyPurchases);
}
/**
* Core of retryPendingPurchases (send fn injectable for e2e). BUG-024: a purchase the server
* refuses (permission-denied / invalid-argument / error) is never dropped: it stays queued,
* marked needsReview, is retried at most once per day, and is only consumed once granted.
*/
async function retryPendingPurchasesWith(send, now = Date.now()) {
	const stored = readPendingPurchases();
	const waiting = new Set(stored.filter((p) => p.needsReview && now - (p.lastTriedAt ?? 0) < 864e5).map((p) => p.purchaseToken));
	const queue = stored.filter((p) => !waiting.has(p.purchaseToken)).map(({ productId, purchaseToken }) => ({
		productId,
		purchaseToken
	}));
	const native = getNativeBilling();
	if (native?.listUnconsumed) try {
		for (const p of await native.listUnconsumed()) {
			if (waiting.has(p.purchaseToken)) continue;
			if (!queue.some((q) => q.purchaseToken === p.purchaseToken)) queue.push(p);
		}
	} catch {}
	if (queue.length === 0) return {
		ok: true,
		results: []
	};
	const res = await send(queue);
	setWalletFromServer(res.wallet);
	for (let i = 0; i < queue.length; i++) {
		const status = res.results[i]?.status ?? "no-result";
		const item = queue[i];
		if (status === "granted") {
			await consumeNativePurchase(item.purchaseToken);
			removePendingPurchase(item.purchaseToken);
		} else if (status === "cancelled") removePendingPurchase(item.purchaseToken);
		else if (status === "pending_payment" || status === "verify_failed") {} else markPendingNeedsReview(item, status, now);
	}
	return {
		ok: true,
		results: res.results
	};
}
/** BUG-052: plain-language text for Firebase auth error codes (never show raw codes). */
function friendlyAuthError(e, fallback) {
	const code = String(e?.code || "");
	switch (code) {
		case "auth/invalid-credential":
		case "auth/wrong-password":
		case "auth/user-not-found":
		case "auth/invalid-login-credentials": return "Wrong email or password. Tap \"Forgot password?\" to reset it.";
		case "auth/invalid-email":
		case "auth/missing-email": return "Enter a valid email address.";
		case "auth/email-already-in-use": return "An account with this email already exists. Sign in instead.";
		case "auth/weak-password": return "Password is too weak. Use at least 6 characters.";
		case "auth/missing-password": return "Enter your password.";
		case "auth/too-many-requests": return "Too many tries. Please wait a few minutes and try again.";
		case "auth/network-request-failed": return "No internet. Connect and try again.";
		case "auth/user-disabled": return "This account has been disabled. Use Report a problem if you think this is a mistake.";
		case "auth/operation-not-allowed": return "Email sign-in is not available right now. Please try again later.";
	}
	if (code) console.warn("auth error", code);
	const msg = e instanceof Error ? e.message : "";
	return msg && !/firebase|auth\//i.test(msg) ? msg : fallback;
}
/** Create account: local always; Firebase when configured. */
async function signUp(email, password) {
	if (isFirebaseConfigured()) try {
		const user = await firebaseSignUp(email.trim().toLowerCase(), password);
		if (!(await localSignUp(email, password)).ok) {
			if (!(await localSignIn(email, password)).ok) {
				const forced = await localSignUp(`${user.uid}@firebase.local`, password);
				if (!forced.ok) return {
					ok: false,
					error: forced.error
				};
			}
		}
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			error: friendlyAuthError(e, "Couldn't create the account. Please try again.")
		};
	}
	return localSignUp(email, password);
}
/** Sign in: Firebase when configured, else local-only. */
async function signIn(email, password) {
	if (isFirebaseConfigured()) try {
		const em = email.trim().toLowerCase();
		await firebaseSignIn(em, password);
		if (!(await localSignIn(em, password)).ok) {
			if (!await localAdoptPassword(em, password)) {
				const up = await localSignUp(em, password);
				if (!up.ok) return {
					ok: false,
					error: up.error
				};
			}
		}
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			error: friendlyAuthError(e, "Sign in failed. Please try again.")
		};
	}
	return localSignIn(email, password);
}
var RESET_COOLDOWN_MS = 6e4;
var RESET_KEY = "radiusmeet.pwReset.lastAt";
var RESET_SENT_MESSAGE = "If an account exists for this email, we've sent a reset link. Check your inbox and spam folder.";
/** Seconds left before another reset email may be requested (0 = allowed). */
function resetCooldownLeft(now = Date.now()) {
	const left = Number(localStorage.getItem(RESET_KEY) || 0) + RESET_COOLDOWN_MS - now;
	return left > 0 ? Math.ceil(left / 1e3) : 0;
}
async function requestPasswordReset(email) {
	if (!isFirebaseConfigured()) return {
		ok: false,
		local: true,
		error: "Password reset needs an online account. This account is stored on this phone only, so it can't be reset by email."
	};
	const e = email.trim();
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return {
		ok: false,
		error: "Enter a valid email address."
	};
	const left = resetCooldownLeft();
	if (left > 0) return {
		ok: false,
		error: `Please wait ${left} s before asking for another link.`
	};
	if (typeof navigator !== "undefined" && navigator.onLine === false) return {
		ok: false,
		error: "You're offline. Connect to the internet and try again."
	};
	try {
		await firebaseSendPasswordReset(e);
	} catch (err) {
		const code = String(err?.code || "");
		if (code === "auth/invalid-email" || code === "auth/missing-email") return {
			ok: false,
			error: "Enter a valid email address."
		};
		if (code === "auth/too-many-requests") {
			localStorage.setItem(RESET_KEY, String(Date.now()));
			return {
				ok: false,
				error: "Too many requests. Please wait a few minutes and try again."
			};
		}
		if (code === "auth/network-request-failed") return {
			ok: false,
			error: "You're offline. Connect to the internet and try again."
		};
		if (code !== "auth/user-not-found") {
			console.warn("password reset failed", err);
			return {
				ok: false,
				error: "Couldn't send the reset link right now. Please try again later."
			};
		}
	}
	localStorage.setItem(RESET_KEY, String(Date.now()));
	return {
		ok: true,
		message: RESET_SENT_MESSAGE
	};
}
async function signOutAll() {
	localSignOut();
	if (isFirebaseConfigured()) try {
		await firebaseSignOut();
	} catch {}
}
var PACKS = CREDIT_PACKS;
/** Offline dummy profiles (code array — no server). */
var DUMMY_PROFILES = [
	{
		id: "d-01",
		display_name: "Aisha",
		age: 23,
		gender: "woman",
		bio: "Coffee, sketchbooks, and long evening walks.",
		hue: 18,
		tagline: "Quiet corners"
	},
	{
		id: "d-02",
		display_name: "Rohan",
		age: 27,
		gender: "man",
		bio: "Software by day, cricket on Sundays.",
		hue: 205,
		tagline: "Weekend pitch"
	},
	{
		id: "d-03",
		display_name: "Priya",
		age: 25,
		gender: "woman",
		bio: "Books, indie music, and street food hunts.",
		hue: 310,
		tagline: "Page turner"
	},
	{
		id: "d-04",
		display_name: "Arjun",
		age: 30,
		gender: "man",
		bio: "Gym, travel vlogs, terrible dad jokes.",
		hue: 45,
		tagline: "On the road"
	},
	{
		id: "d-05",
		display_name: "Meera",
		age: 22,
		gender: "woman",
		bio: "Design student. Plants on every windowsill.",
		hue: 140,
		tagline: "Green room"
	},
	{
		id: "d-06",
		display_name: "Kabir",
		age: 28,
		gender: "man",
		bio: "Barista who knows every playlist by heart.",
		hue: 25,
		tagline: "Late shift"
	},
	{
		id: "d-07",
		display_name: "Ananya",
		age: 26,
		gender: "woman",
		bio: "Yoga, chai, and slow mornings.",
		hue: 280,
		tagline: "Sunrise"
	},
	{
		id: "d-08",
		display_name: "Dev",
		age: 32,
		gender: "man",
		bio: "Photographer. Golden hour is non-negotiable.",
		hue: 35,
		tagline: "Lens ready"
	},
	{
		id: "d-09",
		display_name: "Sana",
		age: 24,
		gender: "woman",
		bio: "Law student. Debates and dessert.",
		hue: 330,
		tagline: "After class"
	},
	{
		id: "d-10",
		display_name: "Vikram",
		age: 29,
		gender: "man",
		bio: "Startup life. Looking for unhurried talks.",
		hue: 190,
		tagline: "Founder hours"
	},
	{
		id: "d-11",
		display_name: "Isha",
		age: 27,
		gender: "woman",
		bio: "Nurse. Soft playlists and long walks.",
		hue: 12,
		tagline: "Off duty"
	},
	{
		id: "d-12",
		display_name: "Nikhil",
		age: 25,
		gender: "man",
		bio: "Football, anime, and late-night drives.",
		hue: 160,
		tagline: "Match day"
	},
	{
		id: "d-13",
		display_name: "Tara",
		age: 23,
		gender: "woman",
		bio: "Writer. Cafés with good windows.",
		hue: 300,
		tagline: "First draft"
	},
	{
		id: "d-14",
		display_name: "Aditya",
		age: 31,
		gender: "man",
		bio: "Architect. Rooftops and city maps.",
		hue: 50,
		tagline: "Skyline"
	},
	{
		id: "d-15",
		display_name: "Zara",
		age: 26,
		gender: "woman",
		bio: "DJ on weekends. Quiet books on weekdays.",
		hue: 320,
		tagline: "After hours"
	},
	{
		id: "d-16",
		display_name: "Karan",
		age: 28,
		gender: "man",
		bio: "Chef. Still learning not to burn toast.",
		hue: 22,
		tagline: "Kitchen"
	},
	{
		id: "d-17",
		display_name: "Naina",
		age: 24,
		gender: "woman",
		bio: "Dance teacher. Always moving.",
		hue: 350,
		tagline: "Studio"
	},
	{
		id: "d-18",
		display_name: "Sameer",
		age: 33,
		gender: "man",
		bio: "Teacher. Board games and strong tea.",
		hue: 175,
		tagline: "Break time"
	},
	{
		id: "d-19",
		display_name: "Riya",
		age: 22,
		gender: "woman",
		bio: "Art school. Paint on my sleeves.",
		hue: 8,
		tagline: "Canvas"
	},
	{
		id: "d-20",
		display_name: "Harsh",
		age: 27,
		gender: "man",
		bio: "Cyclist. Sunrise rides preferred.",
		hue: 150,
		tagline: "Open roads"
	},
	{
		id: "d-21",
		display_name: "Pooja",
		age: 29,
		gender: "woman",
		bio: "Marketing by day, pottery by night.",
		hue: 290,
		tagline: "Clay hands"
	},
	{
		id: "d-22",
		display_name: "Yash",
		age: 24,
		gender: "man",
		bio: "Gamer and board-game host.",
		hue: 210,
		tagline: "Game night"
	},
	{
		id: "d-23",
		display_name: "Diya",
		age: 25,
		gender: "woman",
		bio: "Vet student. Dogs over drama.",
		hue: 100,
		tagline: "Soft paws"
	},
	{
		id: "d-24",
		display_name: "Aman",
		age: 30,
		gender: "man",
		bio: "Finance. Hiking every chance I get.",
		hue: 40,
		tagline: "Trail"
	},
	{
		id: "d-25",
		display_name: "Kriti",
		age: 23,
		gender: "woman",
		bio: "Singer. Open mics and rainy days.",
		hue: 340,
		tagline: "Stage light"
	},
	{
		id: "d-26",
		display_name: "Rahul",
		age: 26,
		gender: "man",
		bio: "Mechanic who restores old scooters.",
		hue: 55,
		tagline: "Garage"
	},
	{
		id: "d-27",
		display_name: "Sneha",
		age: 28,
		gender: "woman",
		bio: "Librarian. Quiet corners and tea.",
		hue: 265,
		tagline: "Stacks"
	},
	{
		id: "d-28",
		display_name: "Imran",
		age: 31,
		gender: "man",
		bio: "Pilot on leave. Stories from the sky.",
		hue: 195,
		tagline: "Above clouds"
	},
	{
		id: "d-29",
		display_name: "Lavanya",
		age: 24,
		gender: "woman",
		bio: "Fashion intern. Thrift stores first.",
		hue: 15,
		tagline: "Vintage"
	},
	{
		id: "d-30",
		display_name: "Siddharth",
		age: 29,
		gender: "man",
		bio: "Doctor. Soft voice, long shifts.",
		hue: 170,
		tagline: "Off call"
	},
	{
		id: "d-31",
		display_name: "Fatima",
		age: 27,
		gender: "woman",
		bio: "Baker. Sourdough and early alarms.",
		hue: 30,
		tagline: "Oven warm"
	},
	{
		id: "d-32",
		display_name: "Varun",
		age: 25,
		gender: "man",
		bio: "Journalist. Curious about everything.",
		hue: 220,
		tagline: "Byline"
	},
	{
		id: "d-33",
		display_name: "Aditi",
		age: 26,
		gender: "woman",
		bio: "UX designer. Empathy over ego.",
		hue: 125,
		tagline: "Wireframes"
	},
	{
		id: "d-34",
		display_name: "Mohit",
		age: 32,
		gender: "man",
		bio: "Farmer's market regular. Fresh produce.",
		hue: 70,
		tagline: "Market day"
	},
	{
		id: "d-35",
		display_name: "Neha",
		age: 23,
		gender: "woman",
		bio: "Podcaster. Always recording stories.",
		hue: 305,
		tagline: "Mic on"
	},
	{
		id: "d-36",
		display_name: "Farhan",
		age: 28,
		gender: "man",
		bio: "Guitar on balconies after work.",
		hue: 240,
		tagline: "Strings"
	},
	{
		id: "d-37",
		display_name: "Shruti",
		age: 30,
		gender: "woman",
		bio: "Therapist. Listening is my craft.",
		hue: 275,
		tagline: "Quiet room"
	},
	{
		id: "d-38",
		display_name: "Raj",
		age: 27,
		gender: "man",
		bio: "Electrician. Fixing things, building trust.",
		hue: 60,
		tagline: "Toolkit"
	},
	{
		id: "d-39",
		display_name: "Maya",
		age: 25,
		gender: "nonbinary",
		bio: "Illustrator. Soft colors, bold lines.",
		hue: 335,
		tagline: "Sketchbook"
	},
	{
		id: "d-40",
		display_name: "Omar",
		age: 29,
		gender: "man",
		bio: "Translator. Languages and long dinners.",
		hue: 185,
		tagline: "Table talk"
	},
	{
		id: "d-41",
		display_name: "Gauri",
		age: 24,
		gender: "woman",
		bio: "Marine biologist on land this month.",
		hue: 155,
		tagline: "Tide charts"
	},
	{
		id: "d-42",
		display_name: "Tejas",
		age: 26,
		gender: "man",
		bio: "Runner. 5K before breakfast.",
		hue: 145,
		tagline: "Pace"
	},
	{
		id: "d-43",
		display_name: "Hina",
		age: 22,
		gender: "woman",
		bio: "College. Debate club and ice cream.",
		hue: 320,
		tagline: "Campus"
	},
	{
		id: "d-44",
		display_name: "Arnav",
		age: 34,
		gender: "man",
		bio: "Ex-army. Calm under pressure.",
		hue: 90,
		tagline: "Steady"
	},
	{
		id: "d-45",
		display_name: "Simran",
		age: 28,
		gender: "woman",
		bio: "Event planner. Chaos with a smile.",
		hue: 5,
		tagline: "Guest list"
	},
	{
		id: "d-46",
		display_name: "Jatin",
		age: 25,
		gender: "man",
		bio: "Street photographer. Faces and light.",
		hue: 48,
		tagline: "Click"
	},
	{
		id: "d-47",
		display_name: "Aarohi",
		age: 27,
		gender: "woman",
		bio: "Classical dancer. Rhythm over rush.",
		hue: 355,
		tagline: "Footwork"
	},
	{
		id: "d-48",
		display_name: "Rehan",
		age: 30,
		gender: "man",
		bio: "Cafe owner. Tables and conversations.",
		hue: 20,
		tagline: "Corner table"
	},
	{
		id: "d-49",
		display_name: "Malini",
		age: 26,
		gender: "woman",
		bio: "Researcher. Labs and late notes.",
		hue: 285,
		tagline: "Lab coat"
	},
	{
		id: "d-50",
		display_name: "Samar",
		age: 23,
		gender: "man",
		bio: "Film student. Short films, long nights.",
		hue: 230,
		tagline: "Cut"
	},
	{
		id: "d-51",
		display_name: "Ira",
		age: 29,
		gender: "woman",
		bio: "Florist. Petals and patience.",
		hue: 10,
		tagline: "Bloom"
	},
	{
		id: "d-52",
		display_name: "Kunal",
		age: 31,
		gender: "man",
		bio: "Coach. Early drills, honest feedback.",
		hue: 165,
		tagline: "Whistle"
	},
	{
		id: "d-53",
		display_name: "Bhavya",
		age: 24,
		gender: "woman",
		bio: "Animator. Frames between frames.",
		hue: 315,
		tagline: "Timeline"
	},
	{
		id: "d-54",
		display_name: "Naveen",
		age: 28,
		gender: "man",
		bio: "Driver-turned-guide. City secrets.",
		hue: 80,
		tagline: "Side streets"
	},
	{
		id: "d-55",
		display_name: "Leela",
		age: 32,
		gender: "woman",
		bio: "Social worker. Quiet strength.",
		hue: 270,
		tagline: "Field notes"
	},
	{
		id: "d-56",
		display_name: "Ashwin",
		age: 26,
		gender: "nonbinary",
		bio: "Poet. Lines that land softly.",
		hue: 295,
		tagline: "Verse"
	}
];
var REPLIES = [
	"Hey — good to hear from someone nearby.",
	"I'm around this area too. How's your day?",
	"Nice to meet you. What brought you to RadiusMeet?",
	"Hello! Always up for a local chat.",
	"Hi! Saw you're in the same area — small world.",
	"Hey there. Hope your day's going well.",
	"Thanks for saying hi. What do you usually do around here?",
	"Hi! Always nice to meet someone local.",
	"Hey — free this evening or just browsing?",
	"Hello! Coffee spots near you any good?",
	"Hi there. What made you open the app today?",
	"Hey! I'm usually around this side of town.",
	"Nice to connect. Any favorite places nearby?",
	"Hi — weekend plans or keeping it quiet?",
	"Hey! Work nearby or just visiting?",
	"Hello. Music or movies more your thing?",
	"Hi! The weather's been decent here lately.",
	"Hey — glad you reached out.",
	"Hi there. Early bird or night owl?",
	"Hello! Looking for friends or something more casual?",
	"Hey. Food recommendations in this area?",
	"Hi! Do you walk a lot around here?",
	"Hello — new to the neighborhood or long-time local?",
	"Hey! Pets or plants — which one wins?",
	"Hi. Quiet cafes or busy streets for you?",
	"Hello! Hope I'm not interrupting anything.",
	"Hey there. Weekdays busy or flexible?",
	"Hi! Always open to a good conversation.",
	"Hello. Sports fan or more of a reader?",
	"Hey — what time do you usually get free?",
	"Hi! Rain or sunshine preferred?",
	"Hello. Trying new places or sticking to favorites?",
	"Hey there. Morning walks or evening ones?",
	"Hi — any hobby you're into lately?",
	"Hello! Good to see someone friendly nearby.",
	"Hey. Short chats or long ones preferred?",
	"Hi there. Hope your week's been kind.",
	"Hello — curious what you're looking for here.",
	"Hey! Nice profile, by the way.",
	"Hi. Free to chat a bit more?"
];
/** Stable online/offline for dummy profiles (same on Discover + Chat). */
function isSampleOnline(peerId) {
	return peerId.split("").reduce((a, ch) => a + ch.charCodeAt(0), 0) % 100 < 35;
}
function normalizeArea(area) {
	return area.trim().toLowerCase().replace(/\s+/g, " ");
}
/**
* BUG-054: signed in on a new install (or after local data was cleared) with an existing
* cloud profile: rebuild the local profile from Firestore so setup is never asked again.
*/
async function restoreProfileFromFirebase() {
	if (!isFirebaseConfigured() || !getSessionUserId()) return;
	const a = getFirebaseAuth();
	if (!a) return;
	await a.authStateReady().catch(() => {});
	const uid = a.currentUser?.uid;
	if (!uid) return;
	await restoreProfileFromCloud(uid, a.currentUser?.email ?? "", getFirebaseProfile, getFirebasePrivateInfo, getFirebaseContactCard);
}
/** Core of the BUG-054 restore (fetchers injectable for e2e). True when a profile was restored. */
async function restoreProfileFromCloud(uid, authEmail, fetchProfile, fetchPrivate, fetchCard = async () => null) {
	if (!getSessionUserId() || getProfile()) return false;
	const fp = await fetchProfile(uid).catch(() => null);
	if (!fp || !fp.displayName) return false;
	const priv = await fetchPrivate(uid).catch(() => null);
	const card = await fetchCard(uid).catch(() => null);
	const pick = (v, ok, d) => ok.includes(v) ? v : d;
	saveLocalProfile({
		displayName: fp.displayName,
		age: card?.age || fp.age || ageFromRange(fp.ageRange),
		gender: fp.gender,
		seeking: fp.seeking,
		bio: card?.bio || fp.bio || "",
		photoData: fp.photoData ?? null,
		photos: fp.photoData ? [fp.photoData, ...await fetchPeerExtras(uid).catch(() => [])] : [],
		email: priv?.email || authEmail,
		phone: priv?.phone ?? "",
		hobbies: fp.hobbies ?? [],
		smoke: pick(fp.smoke, [
			"no",
			"sometimes",
			"yes",
			"prefer_not"
		], "prefer_not"),
		drink: pick(fp.drink, [
			"no",
			"sometimes",
			"yes",
			"prefer_not"
		], "prefer_not"),
		area: card?.area || fp.area || "",
		lat: null,
		lng: null,
		searchRadiusKm: fp.searchRadiusKm ?? 25,
		geohash: fp.geohash ?? null,
		country: fp.country ?? null,
		hideDistance: Boolean(fp.hideDistance),
		hideNearby: Boolean(fp.hideNearby),
		extrasPublic: Boolean(fp.extrasPublic),
		...fp.status ? { status: fp.status } : {},
		discoverable: fp.discoverable !== false,
		findable: fp.findable === true,
		...fp.findableChosen === true ? { findableChosen: true } : {},
		aboutPublic: fp.aboutPublic !== false,
		goals: cleanGoals(fp.goals)
	});
	privateInfoSynced = true;
	return true;
}
async function getMe() {
	let profile = getProfile();
	if (!profile) {
		await restoreProfileFromFirebase().catch((e) => console.warn("profile restore failed", e));
		profile = getProfile();
	}
	if (profile && legacyAdmin(profile.email, profile.phone) && !profile.isAdmin) profile = saveLocalProfile({
		...profile,
		isAdmin: true
	});
	if (profile && isBackendConfigured()) {
		await syncFromBackend();
		profile = getProfile();
	} else if (profile && getFirebaseCurrentUser()) {
		setLocalAdminFlag(await getAdminClaim().catch(() => false));
		profile = getProfile();
	}
	if (profile) {
		enforceSelfieDeadlines();
		profile = getProfile();
	}
	if (profile) {
		await pullWallet();
		profile = getProfile();
	}
	if (profile && profile.discoverable === void 0) {
		profile = setLocalDiscoverable(true) ?? profile;
		if (getFirebaseCurrentUser()) updateMyFirebaseProfile({ discoverable: true }).catch(() => void 0);
	}
	if (profile && !profile.findableChosen && profile.findable !== true) {
		profile = setLocalFindable(true) ?? profile;
		if (getFirebaseCurrentUser()) publishFindable(true).catch(() => void 0);
	}
	if (profile && getFirebaseCurrentUser()) migrateMyPublicCard(profile).catch((e) => console.warn("public card migration failed", e));
	if (profile && !profile.banned && !profile.isAdmin) await checkFounding(profile);
	if (profile && !profile.banned && !profile.isAdmin && isDiscoverableProfile(profile)) {
		await checkWelcomeBonus();
		grantFoundingCredits();
	}
	const daily = profile && !profile.banned && isDiscoverableProfile(profile) && !isBackendConfigured() ? claimDailyReward() : null;
	if (daily?.granted) lastDailyReward = daily;
	const wallet = getWallet();
	if (!profile) return {
		profile: null,
		wallet: {
			credits: wallet.credits,
			free_texts: wallet.freeTexts,
			bonus_credits: 0,
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			credits_spent: wallet.creditsSpent ?? 0,
			credits_purchased: wallet.creditsPurchased ?? 0,
			eligible_earnings: 0
		}
	};
	return {
		profile: {
			user_id: profile.userId,
			display_name: profile.displayName,
			age: profile.age,
			gender: profile.gender,
			seeking: profile.seeking,
			bio: profile.bio,
			photo_data: profile.photoData,
			photos: profile.photos ?? (profile.photoData ? [profile.photoData] : []),
			email: profile.email ?? "",
			phone: profile.phone ?? "",
			hobbies: profile.hobbies ?? [],
			smoke: profile.smoke ?? "prefer_not",
			drink: profile.drink ?? "prefer_not",
			area: profile.area,
			lat: profile.lat,
			lng: profile.lng,
			search_radius_km: profile.searchRadiusKm,
			is_admin: Boolean(profile.isAdmin) || legacyAdmin(profile.email, profile.phone),
			status: profile.status ?? null,
			...badgeFields(profile.userId),
			banned: Boolean(profile.banned),
			banned_reason: profile.bannedReason ?? null,
			has_selfie: Boolean(profile.selfie),
			selfie_review: profile.selfieReview ?? null,
			selfie_warn_at: profile.selfieWarnAt ?? null,
			founding_member: getFounding(profile.userId)?.n ?? null,
			pending_photos: profile.pendingPhotos ?? [],
			extra_access_count: profile.extraAccess?.length ?? 0,
			extras_public: Boolean(profile.extrasPublic),
			discoverable: isDiscoverableProfile(profile),
			findable: profile.findable === true,
			meet_intro_done: Boolean(profile.meetIntroDone),
			rules_accepted: Boolean(profile.rulesAccepted || profile.meetIntroDone),
			about_public: profile.aboutPublic !== false,
			goals: cleanGoals(profile.goals),
			age_range: ageRange(profile.age),
			shown_photos: (profile.photos ?? []).slice(1).filter((x) => isPhotoShown(profile, x)).map(photoId)
		},
		founding_welcome: foundingWelcome(),
		daily_reward: {
			...getDailyRewardState(),
			justGranted: lastDailyReward
		},
		needs_email_verification: await needsEmailVerification().catch(() => false),
		wallet: {
			credits: wallet.credits,
			free_texts: freeSendsLeft(),
			bonus_credits: Math.min(wallet.credits, Math.max(0, wallet.bonusCredits ?? 0)),
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			credits_spent: wallet.creditsSpent ?? 0,
			credits_purchased: wallet.creditsPurchased ?? 0,
			eligible_earnings: getEligibleEarnings(profile.userId),
			eligible_usd: tokensToUsd(getEligibleEarnings(profile.userId))
		}
	};
}
var foundingInFlight = null;
/**
* Once per account: the first ECONOMY.foundingMemberLimit real members get a member number, the
* "Founding member" badge and ECONOMY.foundingMemberCredits free credits. Backend on and signed in
* to Firebase: counted on the server (Firestore counter). Otherwise: counted on this device.
*/
async function checkFounding(profile) {
	if (getFounding(profile.userId)) return;
	if (foundingInFlight) return foundingInFlight;
	foundingInFlight = (async () => {
		const city = profile.area?.trim() || (profile.geohash ? nearestCity(profile.geohash)?.name : "") || "";
		const limit = ECONOMY.foundingMemberLimit;
		if (await isBackendActive()) {
			try {
				const r = await claimFirebaseFoundingPlace(limit);
				recordFounding(r.n, city, "server", r.grantCredits);
			} catch (e) {
				console.warn("Founding member check failed (will retry):", e);
			}
			return;
		}
		const used = localFoundingCount();
		recordFounding(used < limit ? used + 1 : null, city, "device");
	})().finally(() => {
		foundingInFlight = null;
	});
	return foundingInFlight;
}
/**
* Task 107: ECONOMY.welcomeBonusCredits BONUS tokens once per new account (men and women alike).
* Backend: counted on the server (welcomeBonus/{uid}); local mode: accounts created on this device.
*/
var welcomeInFlight = null;
async function checkWelcomeBonus() {
	if (getWallet().welcomeBonusGranted) return;
	if (welcomeInFlight) return welcomeInFlight;
	welcomeInFlight = (async () => {
		if (await isBackendActive()) {
			try {
				grantWelcomeBonus(await claimFirebaseWelcomeBonus(ECONOMY.welcomeBonusSince));
			} catch (e) {
				console.warn("Welcome bonus check failed (will retry):", e);
			}
			return;
		}
		grantWelcomeBonus(isWelcomeBonusEligibleLocally());
	})().finally(() => {
		welcomeInFlight = null;
	});
	return welcomeInFlight;
}
/** The one-time welcome for a new founding member (null once seen). */
function foundingWelcome() {
	const f = getFounding();
	if (!f || f.n == null || f.welcomeSeen) return null;
	return {
		city: f.city,
		n: f.n,
		credits: ECONOMY.foundingMemberCredits
	};
}
function dismissFoundingWelcome() {
	markFoundingWelcomeSeen();
	return { ok: true };
}
var lastDailyReward = null;
/** Task 27: badge, star and the label to show. */
function badgeFields(userId) {
	const b = getBadge(userId);
	const admin = Boolean(getProfile(userId)?.isAdmin);
	return {
		badge: b.badge,
		star: b.star || false,
		badge_label: admin ? null : BADGE_INFO[b.badge].label,
		spent_usd_30d: b.spentUsd30d
	};
}
function badgeChip(badge, star) {
	if (star) return `${BADGE_INFO.star.emoji} ${BADGE_INFO.star.label}`;
	if (!badge) return null;
	return `${BADGE_INFO[badge].emoji} ${BADGE_INFO[badge].label}`;
}
async function saveProfile(args) {
	const d = args.data;
	if (!d.photos || d.photos.length < 3) throw new Error("Add at least 3 photos.");
	if (d.photos.length > 5) throw new Error("Maximum 5 photos: 1 main photo + 4 extra.");
	if (!d.email?.trim() || !d.phone?.trim()) throw new Error("Email and phone number are required.");
	const admin = isBackendConfigured() || getFirebaseCurrentUser() ? Boolean(getProfile()?.isAdmin) : legacyAdmin(d.email, d.phone);
	const isNew = !getProfile();
	const local = saveLocalProfile({
		...isNew ? {
			discoverable: d.findNewFriends !== false,
			findable: true
		} : {},
		...d.rulesAccepted ? { rulesAccepted: true } : {},
		displayName: d.displayName,
		age: d.age,
		gender: d.gender,
		seeking: d.seeking,
		bio: cleanAbout(d.bio),
		photoData: d.photos[0] ?? null,
		photos: d.photos,
		pendingPhotos: d.pendingPhotos,
		email: d.email.trim(),
		phone: d.phone.trim(),
		hobbies: d.hobbies,
		smoke: d.smoke,
		drink: d.drink,
		area: d.area.trim(),
		lat: d.lat,
		lng: d.lng,
		searchRadiusKm: d.searchRadiusKm,
		isAdmin: admin
	});
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) try {
		await uploadProfileToFirebase(local, admin);
		if (local.findable) await publishFindable(true).catch(() => void 0);
	} catch (err) {
		console.warn("Firebase profile sync failed (local profile still saved):", err);
	}
	return { ok: true };
}
/** Upload my local profile to Firestore (setup, and again after the email is verified). */
async function uploadProfileToFirebase(local, admin) {
	const userId = getFirebaseCurrentUser()?.uid ?? local.userId;
	const pend = new Set(local.pendingPhotos ?? []);
	const main = local.photos[0] ?? local.photoData ?? null;
	let mainOut = main;
	let mainId = main ? photoId(main) : null;
	if (main && mainId && pend.has(mainId)) {
		const cloud = await getFirebaseProfile(userId).catch(() => null);
		if (cloud?.photoId === mainId && cloud.photoData) markLocalPhotoApproved(local.userId, mainId);
		else {
			queuePhotoReview(main, true, "review").catch(() => {});
			mainOut = null;
			mainId = null;
		}
	}
	const extras = local.photos.slice(1, 5);
	if (extras.length || local.photos.length) {
		const cloudIds = extras.some((x) => pend.has(photoId(x))) ? await myCloudExtraIds().catch(() => []) : [];
		const okExtras = [];
		for (const x of extras) {
			const id = photoId(x);
			if (!pend.has(id)) okExtras.push(x);
			else if (cloudIds.includes(id)) {
				markLocalPhotoApproved(local.userId, id);
				okExtras.push(x);
			} else queuePhotoReview(x, false, "review").catch(() => {});
		}
		await saveMyExtras(okExtras, okExtras.filter((x) => isPhotoShown(local, x)).map(photoId)).catch((e) => console.warn("extra photos sync failed", e));
	}
	await saveFirebaseProfile({
		userId,
		displayName: local.displayName,
		age: local.age,
		gender: local.gender,
		seeking: local.seeking,
		bio: local.bio,
		photoData: mainOut,
		photoId: mainId,
		area: local.area,
		lat: local.lat,
		lng: local.lng,
		searchRadiusKm: local.searchRadiusKm,
		geohash: local.geohash ?? null,
		country: local.country ?? null,
		hideDistance: Boolean(local.hideDistance),
		hideNearby: Boolean(local.hideNearby),
		extrasPublic: Boolean(local.extrasPublic),
		discoverable: isDiscoverableProfile(local),
		findable: local.findable === true,
		aboutPublic: local.aboutPublic !== false,
		goals: cleanGoals(local.goals),
		hobbies: local.hobbies,
		smoke: local.smoke,
		drink: local.drink,
		photosCount: local.photos.length,
		creditsSpent: 0,
		creditsEarned: 0,
		lastActiveAt: Date.now(),
		...local.status ? { status: local.status } : {},
		...admin ? {} : { badge: getBadge(local.userId).badge }
	}, {
		email: local.email ?? "",
		phone: local.phone ?? ""
	});
	privateInfoSynced = true;
}
/**
* After "I verified my email": Firestore refused the profile and selfie while the email was
* unverified, so upload them again now (the ID token was refreshed by recheckEmailVerified).
*/
async function resyncAfterEmailVerified() {
	if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return;
	const local = getProfile();
	if (!local || !local.displayName) return;
	await uploadProfileToFirebase(local, Boolean(local.isAdmin)).catch((e) => console.warn("profile re-sync after email verification failed", e));
	if (local.selfie) await batch3Remote().saveSelfie(local.selfie.data, local.selfie.pose).catch((e) => console.warn("selfie re-sync after email verification failed", e));
}
var privateInfoSynced = false;
/** Called every few minutes while the app is open: marks me active (local + Firestore). */
async function heartbeatPresence() {
	const p = touchLocalPresence();
	if (!p || !isFirebaseConfigured()) return;
	if (!privateInfoSynced && getFirebaseCurrentUser() && (p.email || p.phone)) await saveFirebasePrivateInfo({
		email: p.email ?? "",
		phone: p.phone ?? ""
	}).then(() => {
		privateInfoSynced = true;
	}).catch((e) => console.warn("private info sync failed", e));
	await updateMyFirebaseProfile({ lastActiveAt: p.lastActiveAt }).catch((e) => console.warn("presence sync failed", e));
}
async function setMyStatus(args) {
	if (!isUserStatus(args.data.status)) return {
		ok: false,
		message: "Unknown status"
	};
	if (!setLocalStatus(args.data.status)) return {
		ok: false,
		message: "Not signed in"
	};
	if (isFirebaseConfigured()) await updateMyFirebaseProfile({
		status: args.data.status,
		lastActiveAt: Date.now()
	}).catch((e) => console.warn("status sync failed", e));
	return {
		ok: true,
		status: args.data.status
	};
}
/** Online + status of a real member: same-device profile, else their Firestore profile. */
async function memberPresence(peerId) {
	let last = getProfile(peerId)?.lastActiveAt;
	let status = getProfile(peerId)?.status;
	if (last == null && isFirebaseConfigured() && getFirebaseCurrentUser()) {
		const r = await getFirebaseProfile(peerId).catch(() => null);
		last = r?.lastActiveAt;
		status = r?.status;
	}
	return {
		online: isOnlineAt(last),
		status: isUserStatus(status) ? status : null
	};
}
var RADIUS_KEY = "radiusmeet.discoverRadius.v1";
function readRadiusChoice() {
	if (typeof localStorage === "undefined") return null;
	const raw = localStorage.getItem(RADIUS_KEY);
	if (raw == null) return null;
	const v = /^\d+$/.test(raw) ? Number(raw) : raw;
	if (isRadiusChoice(v)) return v;
	return typeof v === "number" ? snapRadius(v) : null;
}
/** Can I use Worldwide + travel mode? (Silver badge or higher, Star, admin.) */
function canUseWorldwide() {
	const me = getProfile();
	if (!me) return false;
	const b = getBadge(me.userId);
	return hasSilverOrAbove(b.badge, b.star || Boolean(me.star), Boolean(me.isAdmin));
}
/** Save the Discover radius (device). Worldwide needs Silver+. */
function setDiscoverRadius(args) {
	const r = args.data.radius;
	if (!isRadiusChoice(r)) return {
		ok: false,
		message: "Unknown radius"
	};
	if (r === "world" && !canUseWorldwide()) return {
		ok: false,
		message: "Worldwide unlocks at the Silver badge."
	};
	localStorage.setItem(RADIUS_KEY, String(r));
	return {
		ok: true,
		radius: r
	};
}
/** The area my search starts from: travel city (Silver+), my rounded area, else my typed city. */
function mySearchCentre(me) {
	if (me.travelCity && canUseWorldwide()) {
		const c = findCity(me.travelCity);
		if (c) return {
			geohash: cityGeohash(c),
			country: c.country,
			city: c.name
		};
	}
	if (me.searchFrom === "home" && me.homeGeohash && isValidGeohash(me.homeGeohash)) return {
		geohash: me.homeGeohash,
		country: me.homeCountry ?? nearestCity(me.homeGeohash)?.country ?? null,
		city: me.homeArea || me.area || ""
	};
	if (me.geohash && isValidGeohash(me.geohash)) return {
		geohash: me.geohash,
		country: me.country ?? nearestCity(me.geohash)?.country ?? null,
		city: me.area || ""
	};
	const c = findCity(me.area || "");
	return {
		geohash: c ? cityGeohash(c) : null,
		country: me.country ?? c?.country ?? null,
		city: me.area || ""
	};
}
/** My location / privacy settings, for the profile page. */
function getLocationSettings() {
	const me = getProfile();
	return {
		hasArea: Boolean(me?.geohash),
		area: me?.area ?? "",
		country: me?.country ?? null,
		isWoman: me?.gender === "woman",
		hideDistance: Boolean(me?.hideDistance),
		hideNearby: Boolean(me?.hideNearby),
		travelCity: me?.travelCity ?? null,
		canTravel: canUseWorldwide(),
		consent: getLocationConsent(),
		cities: CITIES.map((c) => c.name),
		searchFrom: me?.searchFrom === "home" ? "home" : "current",
		homeArea: me?.homeArea ?? null
	};
}
/**
* Task 49: "Search around" my current location (auto, rounded, refreshed while the app is
* open) OR my home area (a city/area I type: the 50-city list, else the free OpenStreetMap
* lookup). With the home area on, others also see me there and the device location is not used.
*/
async function setSearchAround(args) {
	const d = args.data;
	if (d.from === "current") {
		const before = getProfile();
		if (!setLocalLocationPrefs({ searchFrom: "current" })) return {
			ok: false,
			message: "Not signed in"
		};
		if (before?.searchFrom === "home") {
			if (before.currentGeohash) await updateMyArea({ data: {
				geohash: before.currentGeohash,
				area: before.currentArea ?? void 0,
				country: before.currentCountry ?? null
			} });
			else {
				setLocalLocationPrefs({
					geohash: null,
					country: before.currentCountry ?? null,
					area: before.currentArea ?? void 0
				});
				if (isFirebaseConfigured()) await updateMyFirebaseProfile({
					geohash: null,
					country: before.currentCountry ?? null
				}).catch((e) => console.warn("area sync failed", e));
			}
		}
		if (getLocationConsent() === "granted") await refreshMyArea();
		return {
			ok: true,
			from: "current"
		};
	}
	const query = (d.homeArea ?? getProfile()?.homeArea ?? "").trim();
	if (!query) return {
		ok: false,
		message: "Type your home city or area."
	};
	const place = await lookupPlace(query);
	if (!place) return {
		ok: false,
		message: "Could not find that place. Try a nearby city."
	};
	const cur = getProfile();
	const keep = cur && cur.searchFrom !== "home" ? {
		currentGeohash: cur.geohash ?? null,
		currentCountry: cur.country ?? null,
		currentArea: cur.area ?? null
	} : {};
	if (!setLocalLocationPrefs({
		...keep,
		searchFrom: "home",
		homeArea: place.name,
		homeGeohash: place.geohash,
		homeCountry: place.country
	})) return {
		ok: false,
		message: "Not signed in"
	};
	await updateMyArea({ data: {
		geohash: place.geohash,
		area: place.name,
		country: place.country
	} });
	return {
		ok: true,
		from: "home",
		homeArea: place.name
	};
}
/** Save privacy (women) / travel city (Silver+). Syncs the shared fields to Firestore. */
async function setLocationSettings(args) {
	const d = args.data;
	if (d.travelCity) {
		if (!canUseWorldwide()) return {
			ok: false,
			message: "Travel mode unlocks at the Silver badge."
		};
		if (!findCity(d.travelCity)) return {
			ok: false,
			message: "Pick a city from the list."
		};
	}
	const p = setLocalLocationPrefs({
		hideDistance: d.hideDistance,
		hideNearby: d.hideNearby,
		travelCity: d.travelCity === void 0 ? void 0 : d.travelCity ? findCity(d.travelCity).name : null
	});
	if (!p) return {
		ok: false,
		message: "Not signed in"
	};
	if (isFirebaseConfigured() && (d.hideDistance !== void 0 || d.hideNearby !== void 0)) await updateMyFirebaseProfile({
		hideDistance: Boolean(p.hideDistance),
		hideNearby: Boolean(p.hideNearby)
	}).catch((e) => console.warn("location privacy sync failed", e));
	return { ok: true };
}
/**
* Save my rounded area (already a 6-char geohash; exact coordinates never reach here).
* Called once after the user allows location, then on each app open (only while it's open).
*/
async function updateMyArea(args) {
	if (!isValidGeohash(args.data.geohash)) return {
		ok: false,
		message: "Bad area"
	};
	const city = nearestCity(args.data.geohash);
	const p = setLocalLocationPrefs({
		geohash: args.data.geohash,
		country: args.data.country ?? city?.country ?? getProfile()?.country ?? null,
		area: args.data.area
	});
	if (!p) return {
		ok: false,
		message: "Not signed in"
	};
	if (isFirebaseConfigured()) await updateMyFirebaseProfile({
		geohash: p.geohash ?? null,
		country: p.country ?? null,
		area: p.area
	}).catch((e) => console.warn("area sync failed", e));
	return {
		ok: true,
		geohash: p.geohash,
		country: p.country ?? null
	};
}
/** Ask once (with a reason), then refresh the rounded area while the app is open. */
async function refreshMyArea() {
	if (getProfile()?.searchFrom === "home") return {
		ok: true,
		message: "home"
	};
	try {
		await updateMyArea({ data: { geohash: (await getRoundedPosition()).geohash } });
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			message: e.message
		};
	}
}
async function listDiscover(args) {
	const empty = {
		people: [],
		area: "",
		radiusKm: 20,
		radius: 20,
		onlineCount: 0,
		offlineCount: 0,
		demoCount: 0,
		hasLocation: false,
		canWorldwide: false,
		suggestWiden: false,
		country: null,
		searchFrom: "current"
	};
	const meOrNull = getProfile();
	if (!meOrNull) return empty;
	const me = meOrNull;
	if (!isDiscoverableProfile(me)) return {
		...empty,
		hidden: true
	};
	const canWorldwide = canUseWorldwide();
	let radius = args?.data?.radius ?? readRadiusChoice() ?? firstSearchRadius();
	if (!isRadiusChoice(radius)) radius = 20;
	if (radius === "world" && !canWorldwide) radius = "country";
	const radiusKm = typeof radius === "number" ? radius : radius === "country" ? 5e3 : 4e4;
	const centre = mySearchCentre(me);
	const myArea = centre.city || me.area || "";
	const myCountry = centre.country;
	function genderMatches(gender) {
		if (!canPairWith(gender)) return false;
		if (me.seeking === "everyone") return true;
		if (me.seeking === "women") return gender === "woman";
		if (me.seeking === "men") return gender === "man";
		return true;
	}
	function areaMatches(area) {
		if (!myArea) return true;
		const a = normalizeArea(area || "");
		const b = normalizeArea(myArea);
		return !a || !b || a === b || a.includes(b) || b.includes(a);
	}
	/**
	* Where someone is, as others may see it. null = leave them out of this search.
	* Distance is between rounded cells; women may hide it, or hide from people within 2 km.
	*/
	function placeOf(p) {
		const theirHash = p.geohash && isValidGeohash(p.geohash) ? p.geohash : null;
		const km = theirHash && centre.geohash ? geohashDistanceKm(centre.geohash, theirHash) : null;
		if (p.hideNearby && km != null && km < 2) return null;
		if (typeof radius === "number") {
			if (km != null) {
				if (km > radius) return null;
			} else if (!areaMatches(p.area || "")) return null;
		} else if (radius === "country") {
			const theirCountry = p.country ?? (theirHash ? nearestCity(theirHash)?.country : findCity(p.area || "")?.country) ?? null;
			if (myCountry && theirCountry ? myCountry !== theirCountry : !areaMatches(p.area || "")) return null;
		}
		const label = p.hideDistance ? null : distanceLabel(km);
		return {
			km: p.hideDistance ? null : km,
			label
		};
	}
	let live = [];
	const hidden = hiddenPeerIdsForMe();
	if (isFirebaseConfigured() && getFirebaseCurrentUser() && (myArea || centre.geohash || radius === "world")) try {
		const fbUser = getFirebaseCurrentUser();
		const rows = radius === "world" ? await listFirebaseProfilesByScope({ kind: "world" }) : radius === "country" && myCountry ? await listFirebaseProfilesByScope({
			kind: "country",
			country: myCountry
		}) : typeof radius === "number" && centre.geohash ? await listFirebaseProfilesByScope({
			kind: "near",
			prefixes: geohashQueryPrefixes(centre.geohash, radius)
		}) : await listFirebaseProfilesNearby({
			myUserId: fbUser?.uid ?? me.userId,
			area: myArea,
			seeking: me.seeking,
			limitCount: 80
		});
		const myIds = new Set([me.userId, fbUser?.uid].filter(Boolean));
		for (const p of rows) {
			if (!p.userId || myIds.has(p.userId)) continue;
			if (!genderMatches(p.gender) || hidden.has(p.userId) || p.banned) continue;
			if (p.discoverable === false) continue;
			const place = placeOf(p);
			if (!place) continue;
			live.push({
				id: p.userId,
				kind: "user",
				online: isOnlineAt(p.lastActiveAt),
				lastActiveAt: p.lastActiveAt ?? 0,
				status: isUserStatus(p.status) ? p.status : null,
				name: p.displayName,
				age: p.age || ageFromRange(p.ageRange),
				gender: p.gender,
				bio: p.aboutPublic === false ? "" : p.bio ?? "",
				ageRange: p.ageRange || ageRange(p.age),
				goals: cleanGoals(p.goals),
				hue: 0,
				tagline: "On RadiusMeet",
				photo: p.photoData,
				area: p.area || "",
				distanceLabel: place.label,
				distanceKm: place.km,
				badge: [
					"bronze",
					"silver",
					"gold",
					"diamond"
				].find((b) => b === p.badge) ?? null,
				star: Boolean(p.star),
				demo: false,
				founding: Boolean(p.foundingMember)
			});
		}
	} catch (err) {
		console.warn("Firebase discover failed:", err);
	}
	const localOthers = [];
	for (const p of listOtherLocalProfiles()) {
		if (!genderMatches(p.gender) || hidden.has(p.userId) || p.banned) continue;
		if (!isDiscoverableProfile(p)) continue;
		if (live.some((l) => l.id === p.userId)) continue;
		const place = placeOf(p);
		if (!place) continue;
		localOthers.push({
			id: p.userId,
			kind: "user",
			online: isOnlineAt(p.lastActiveAt),
			lastActiveAt: p.lastActiveAt ?? 0,
			status: p.status ?? null,
			name: p.displayName,
			age: p.age,
			gender: p.gender,
			bio: p.aboutPublic === false ? "" : p.bio,
			ageRange: ageRange(p.age),
			goals: cleanGoals(p.goals),
			hue: 200,
			tagline: p.isAdmin ? "Admin" : "On this device",
			photo: publicMainPhoto(p),
			area: p.area || myArea || "Nearby",
			distanceLabel: place.label ?? (place.km == null && !p.hideDistance ? "Same device" : null),
			distanceKm: place.km,
			badge: p.isAdmin ? null : getBadge(p.userId).badge,
			star: Boolean(p.star),
			demo: false,
			founding: getFounding(p.userId)?.n != null
		});
	}
	const members = [...live, ...localOthers];
	const hashOf = (str) => str.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100003, 7);
	const seed = hashOf(normalizeArea(myArea) || "x");
	const shuffled = [...DUMMY_PROFILES.filter((s) => genderMatches(s.gender))].sort((a, b) => (hashOf(a.id) + seed) % 997 - (hashOf(b.id) + seed) % 997 || a.id.localeCompare(b.id));
	const DEMO_TARGET = typeof radius !== "number" ? 10 : radius <= 2 ? 3 : radius <= 5 ? 4 : radius <= 10 ? 6 : radius <= 20 ? 8 : 10;
	const demoWanted = members.length >= 5 ? 0 : Math.max(0, DEMO_TARGET - members.length);
	const demoKm = (id, k) => {
		if (typeof radius !== "number") return sampleDistanceKm(id);
		const jitter = ((hashOf(id) + seed) % 21 - 10) / 100;
		const frac = Math.min(.95, Math.max(.04, (k + .5 + jitter) / Math.max(1, demoWanted)));
		return Math.max(.5, Math.round(radius * frac * 10) / 10);
	};
	const samples = shuffled.slice(0, demoWanted).map((s, k) => ({
		s,
		km: demoKm(s.id, k)
	})).sort((a, b) => a.km - b.km).map(({ s, km }) => ({
		id: s.id,
		kind: "sample",
		online: false,
		lastActiveAt: 0,
		status: null,
		name: s.display_name,
		age: s.age,
		gender: s.gender,
		bio: s.bio,
		ageRange: ageRange(s.age),
		goals: demoGoals(s.id),
		hue: s.hue,
		tagline: s.tagline,
		photo: null,
		area: myArea || "Nearby",
		distanceLabel: distanceLabel(km),
		distanceKm: km,
		badge: null,
		star: false,
		demo: true,
		founding: false
	}));
	const rank = (p) => p.star ? 2 : p.badge === "diamond" ? 1 : 0;
	const byActivity = (a, b) => rank(b) - rank(a) || b.lastActiveAt - a.lastActiveAt;
	const onlineMembers = members.filter((p) => p.online).sort(byActivity);
	const offlineMembers = members.filter((p) => !p.online).sort(byActivity);
	const wantGoals = cleanGoals(args?.data?.goals);
	return {
		people: [
			...onlineMembers,
			...offlineMembers,
			...samples
		].filter((p) => !wantGoals.length || p.goals.some((g) => wantGoals.includes(g))),
		area: myArea,
		radiusKm,
		radius,
		onlineCount: onlineMembers.length,
		offlineCount: offlineMembers.length,
		demoCount: samples.length,
		hasLocation: Boolean(centre.geohash),
		canWorldwide,
		searchFrom: me.searchFrom === "home" && me.homeGeohash ? "home" : "current",
		suggestWiden: typeof radius === "number" && radius < 50 && members.length < 5,
		country: myCountry,
		hidden: false
	};
}
/** Task 66 step 2: stable chat goals for demo profiles (so the goal filter has something to show). */
function demoGoals(id) {
	const h = id.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 100003, 11);
	const n = 1 + h % 3;
	return cleanGoals(Array.from({ length: n }, (_, k) => CHAT_GOALS[(h + k * 3) % CHAT_GOALS.length]));
}
/** Task 66 step 2: save my About line (140 chars, bad words refused), who sees it, and my chat goals. */
async function setPublicCard(args) {
	const bio = cleanAbout(args.data.bio);
	if (hasBadWords(bio)) return {
		ok: false,
		message: "Please remove the rude words from your About line."
	};
	const goals = cleanGoals(args.data.goals);
	const p = setLocalPublicCard({
		bio,
		aboutPublic: Boolean(args.data.aboutPublic),
		goals
	});
	if (!p) return {
		ok: false,
		message: "Not signed in"
	};
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) await updateMyFirebaseProfile({
		bio,
		aboutPublic: p.aboutPublic !== false,
		goals
	}).catch((e) => console.warn("public card sync failed", e));
	return {
		ok: true,
		bio,
		aboutPublic: p.aboutPublic !== false,
		goals
	};
}
async function openChat(args) {
	if (!await peerPairAllowed(args.data.peerId, args.data.peerKind)) return {
		ok: false,
		reason: "same_gender"
	};
	try {
		return {
			ok: true,
			conversationId: openLocalChat(args.data.peerId, args.data.peerKind, { bypassLimit: Boolean(args.data.incomingCall) })
		};
	} catch (e) {
		if (e instanceof Error && e.message === "CHAT_LIMIT") return {
			ok: false,
			reason: "chat_limit"
		};
		throw e;
	}
}
/** Task 20: gender of a peer (sample list, same-device profile, else their Firestore profile). */
async function peerGender(peerId, peerKind) {
	if (peerKind === "sample") return DUMMY_PROFILES.find((d) => d.id === peerId)?.gender ?? null;
	const local = getProfile(peerId);
	if (local) return local.gender;
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) return (await getFirebaseProfile(peerId).catch(() => null))?.gender ?? null;
	return null;
}
async function peerPairAllowed(peerId, peerKind) {
	if (peerKind === "user" && isContactWith(peerId)) return true;
	return canPairWith(await peerGender(peerId, peerKind));
}
async function listInbox() {
	const wallet = getWallet();
	const profile = getProfile();
	const paywallTeaser = isChatPaywallEnabled() && !wallet.hasPlan && !profile?.isAdmin;
	const convs = listConversations();
	const presence = new Map(await Promise.all(convs.filter((c) => c.peerKind === "user").map(async (c) => [c.peerId, await memberPresence(c.peerId)])));
	const discoverable = isDiscoverableProfile(profile);
	return {
		discoverable,
		stranger_unread: discoverable ? convs.reduce((n, c) => n + (!(c.peerKind === "user" && isContactConversation(c.id)) ? c.unread ?? 0 : 0), 0) : 0,
		contact_unread: convs.reduce((n, c) => n + (c.peerKind === "user" && isContactConversation(c.id) ? c.unread ?? 0 : 0), 0),
		conversations: convs.map((c) => {
			let peerName = "Chat";
			let peerAge = null;
			let peerOnline = false;
			if (c.peerKind === "sample") {
				const s = DUMMY_PROFILES.find((d) => d.id === c.peerId);
				if (s) {
					peerName = s.display_name;
					peerAge = s.age;
					peerOnline = false;
				} else peerName = "Nearby";
			} else {
				const p = getProfile(c.peerId);
				peerName = p?.displayName ?? "Member";
				peerAge = p?.age ?? null;
				peerOnline = presence.get(c.peerId)?.online ?? false;
			}
			const contact = c.peerKind === "user" && isContactConversation(c.id);
			if (!contact && c.peerKind === "user" && getProfile(c.peerId) && !isDiscoverableProfile(getProfile(c.peerId))) peerOnline = false;
			return {
				id: c.id,
				contact,
				peer_id: c.peerId,
				peer_kind: c.peerKind,
				peer_name: peerName,
				peer_age: peerAge,
				peer_online: peerOnline,
				peer_demo: c.peerKind === "sample",
				last_body: paywallTeaser && !contact && c.lastBody ? "New message — unlock to read" : c.lastBody,
				last_at: c.lastAt,
				locked_preview: paywallTeaser && !contact && Boolean(c.lastBody),
				unread: c.unread ?? 0
			};
		}),
		wallet: {
			credits: wallet.credits,
			free_texts: wallet.freeTexts,
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			credits_spent: wallet.creditsSpent ?? 0,
			credits_purchased: wallet.creditsPurchased ?? 0,
			eligible_earnings: profile ? getEligibleEarnings(profile.userId) : 0
		}
	};
}
async function getChat(args) {
	const rawId = args.data.conversationId;
	const conv = getConversation(rawId) || getConversation(decodeURIComponent(rawId)) || null;
	if (!conv) return null;
	let peer;
	if (conv.peerKind === "sample") {
		const s = DUMMY_PROFILES.find((d) => d.id === conv.peerId);
		if (!s) peer = {
			name: "Nearby",
			age: 0,
			gender: "",
			bio: "",
			hue: 200,
			photo: null,
			sample: true,
			online: false
		};
		else {
			const timing = getSampleReplyTiming(conv.peerId);
			peer = {
				name: s.display_name,
				age: s.age,
				gender: s.gender,
				bio: s.bio,
				hue: s.hue,
				photo: null,
				sample: true,
				online: false,
				replySoon: timing.online,
				status: null
			};
		}
	} else {
		const p = getProfile(conv.peerId);
		const pres = await memberPresence(conv.peerId);
		peer = {
			name: p?.displayName ?? "Member",
			age: p?.age ?? 0,
			gender: p?.gender ?? "",
			bio: p?.bio ?? "",
			hue: 200,
			photo: publicMainPhoto(p),
			sample: false,
			online: pres.online,
			status: pres.status,
			...p ? {
				badge: p.isAdmin ? null : getBadge(p.userId).badge,
				star: Boolean(p.star)
			} : {}
		};
	}
	const away = await isPeerAway(conv.id);
	if (away) peer.online = false;
	else settlePendingCharges(conv.id);
	const wallet = getWallet();
	const contact = conv.peerKind === "user" && isContactConversation(conv.id);
	const messages = getMessages(conv.id).map((m) => {
		const locked = m.sender === "peer" && m.locked;
		return {
			id: m.id,
			sender: m.sender,
			kind: m.kind ?? "text",
			payload: m.payload,
			locked,
			body: locked ? m.kind === "gift" ? "🎁 Gift locked" : m.kind === "photo" ? "📷 Photo locked" : "Message locked — pay to read" : m.body,
			created_at: m.createdAt
		};
	});
	return {
		conversationId: conv.id,
		peerId: conv.peerId,
		peerKind: conv.peerKind,
		peer,
		away,
		messages,
		wallet: {
			credits: wallet.credits,
			free_texts: freeSendsLeft(conv.id),
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			free_sends_left: freeSendsLeft(conv.id),
			free_reads_per_chat: ECONOMY.freeReadsPerChat,
			free_sends_per_day: freeMessagesPerDay(),
			free_gifts: contact || conv.peerKind === "sample",
			free_3d_gifts: contact || conv.peerKind === "sample",
			free_chats_max: ECONOMY.freeChatsOnSignup,
			chat_paywall: isChatPaywallEnabled() && !contact,
			contact,
			woman_reply_free: isWomanReplyFree(conv.id),
			demo: conv.peerKind === "sample",
			can_gift_tokens: !contact && conv.peerKind === "user" && getProfile()?.gender !== "woman" && !isBackendConfigured() && canCreditGiftTokensLocally(conv.id)
		},
		costs: {
			unlockMessage: ECONOMY.unlockMessageCredits,
			unlockGift: ECONOMY.unlockGiftCredits,
			unlockPhoto: ECONOMY.unlockPhotoCredits,
			sendGift: ECONOMY.sendGiftCredits,
			sendMessage: ECONOMY.sendMessageCredits,
			videoPerMinute: ECONOMY.videoCreditsPerMinute,
			audioPerMinute: ECONOMY.audioCreditsPerMinute,
			videoFreeSeconds: ECONOMY.videoFreeSeconds,
			giftTokenAmounts: [...BATCH3.giftTokenAmounts]
		}
	};
}
/** Blocked either way (local accounts + Firestore for real members). Blocked people can't message, call or gift. */
async function isConversationBlocked(conversationId) {
	const conv = getConversation(conversationId);
	if (!conv) return false;
	if (isBlockedEitherWay(conv.peerId)) return true;
	if (!await peerPairAllowed(conv.peerId, conv.peerKind)) return true;
	if (conv.peerKind !== "user") return false;
	return remoteIsBlockedEitherWay(conv.peerId).catch(() => false);
}
var PAUSED_MESSAGE = "This chat is paused: Find friends is off. Contacts can always chat.";
/**
* Task 66 + 108: a chat with someone who is not my contact is frozen while *I* am not Discoverable
* (no messages, gifts, calls or games from me). Contacts are never paused. If only the OTHER person
* turned Discoverable off they are "away": I can still message them (they see it later).
*/
async function isConversationPaused(conversationId) {
	const conv = getConversation(conversationId);
	if (!conv) return false;
	if (conv.peerKind === "user" && isContactConversation(conv.id)) return false;
	return !isDiscoverableProfile(getProfile());
}
var AWAY_MESSAGE = "Away, will see your message later";
/** Task 108: a stranger who turned Discoverable off: shown offline, no ringing, messages wait. */
async function isPeerAway(conversationId) {
	const conv = getConversation(conversationId);
	if (!conv || conv.peerKind !== "user" || isContactConversation(conv.id)) return false;
	const local = getProfile(conv.peerId);
	if (local) return !isDiscoverableProfile(local);
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) try {
		const fp = await getFirebaseProfile(conv.peerId);
		return Boolean(fp && fp.discoverable === false);
	} catch {
		return true;
	}
	return false;
}
async function getSafetyState(args) {
	const conv = getConversation(args.data.conversationId);
	if (!conv) return {
		blockedByMe: false,
		blocked: false,
		paused: false
	};
	const blockedByMe = listBlockedPeers().includes(conv.peerId);
	return {
		blockedByMe,
		blocked: blockedByMe || await isConversationBlocked(conv.id),
		paused: await isConversationPaused(conv.id)
	};
}
async function blockPeer(args) {
	const conv = getConversation(args.data.conversationId);
	if (!conv) return {
		ok: false,
		message: "Chat not found"
	};
	setPeerBlocked(conv.peerId, args.data.blocked);
	if (conv.peerKind === "user") await remoteSetBlocked(conv.peerId, args.data.blocked).catch((e) => console.warn("block sync failed", e));
	return {
		ok: true,
		blocked: args.data.blocked
	};
}
var REPORT_REASONS = [
	{
		id: "harassment",
		label: "Harassment or threats"
	},
	{
		id: "spam",
		label: "Spam or scam"
	},
	{
		id: "fake",
		label: "Fake profile"
	},
	{
		id: "nudity",
		label: "Nudity or sexual content"
	},
	{
		id: "underage",
		label: "Looks under 18"
	},
	{
		id: "other",
		label: "Something else"
	}
];
async function reportPeer(args) {
	const d = args.data;
	const conv = getConversation(d.conversationId);
	if (!conv) return {
		ok: false,
		message: "Chat not found"
	};
	if (!REPORT_REASONS.some((x) => x.id === d.reason)) return {
		ok: false,
		message: "Pick a reason"
	};
	const chat = await getChat({ data: { conversationId: conv.id } });
	const report = addLocalReport({
		peerId: conv.peerId,
		peerKind: conv.peerKind,
		peerName: chat?.peer.name ?? "Member",
		reason: d.reason,
		details: (d.details ?? "").trim().slice(0, 1e3),
		context: d.context === "call" ? "call" : "chat",
		conversationId: conv.id
	});
	await remoteAddReport(report).catch((e) => console.warn("report sync failed", e));
	if (d.alsoBlock) await blockPeer({ data: {
		conversationId: conv.id,
		blocked: true
	} });
	return {
		ok: true,
		reportId: report.id
	};
}
async function adminSetReportStatus(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (!setLocalReportStatus(args.data.reportId, args.data.status)) await adminSetRemoteReportStatus(args.data.reportId, args.data.status);
	return { ok: true };
}
async function rateCall(args) {
	const d = args.data;
	const stars = Math.round(d.stars);
	if (!(stars >= 1 && stars <= 5)) return {
		ok: false,
		message: "Stars must be 1-5"
	};
	const conv = getConversation(d.conversationId);
	if (!conv) return {
		ok: false,
		message: "Chat not found"
	};
	const chat = await getChat({ data: { conversationId: conv.id } });
	const rating = addLocalCallRating({
		peerId: conv.peerId,
		peerName: chat?.peer.name ?? "Member",
		kind: d.kind === "audio" ? "audio" : "video",
		stars,
		comment: (d.comment ?? "").trim().slice(0, 500),
		durationSeconds: Math.max(0, Math.floor(d.durationSeconds)),
		conversationId: conv.id
	});
	await remoteAddCallRating(rating).catch((e) => console.warn("rating sync failed", e));
	return {
		ok: true,
		ratingId: rating.id
	};
}
async function readSafetyForAdmin(remote) {
	let reports = listLocalReports();
	let ratings = listLocalCallRatings();
	if (remote) {
		const r = await adminReadSafety().catch(() => ({
			reports: [],
			ratings: []
		}));
		reports = [...r.reports, ...reports];
		ratings = [...r.ratings, ...ratings];
	}
	const avg = ratings.length ? ratings.reduce((a, x) => a + x.stars, 0) / ratings.length : null;
	return {
		reports,
		lowRatings: ratings.filter((x) => x.stars <= 2),
		ratingSummary: {
			count: ratings.length,
			average: avg
		}
	};
}
/**
* Real member chat (BUG-017): write the message to Firestore as well, so it reaches the peer.
* Returns the Firestore id (used to de-duplicate the listener echo), null for local-only chats.
* Throws if Firestore refuses (e.g. blocked by rules).
*/
async function deliverRemote(conversationId, msg) {
	const conv = getConversation(conversationId);
	if (!conv) return null;
	const me = await remoteChatUid(conv.peerKind, conv.peerId);
	if (!me) return null;
	const rc = remoteChat();
	const id = rc.newMessageId(me, conv.peerId);
	await rc.send(me, conv.peerId, {
		id,
		...msg
	});
	return id;
}
function noteUndelivered(conversationId, e) {
	console.warn("message not delivered", e);
	appendMessage(conversationId, {
		sender: "me",
		body: "Not delivered. Check your connection and try again.",
		kind: "system",
		locked: false
	});
}
async function sendMessage(args) {
	if (await isConversationBlocked(args.data.conversationId)) return {
		ok: false,
		reason: "blocked"
	};
	if (await isConversationPaused(args.data.conversationId)) return {
		ok: false,
		reason: "paused",
		message: PAUSED_MESSAGE
	};
	const away = await isPeerAway(args.data.conversationId);
	if (!away) settlePendingCharges(args.data.conversationId);
	const spend = spendForSendText(args.data.conversationId, { defer: away });
	if (!spend.ok) return {
		ok: false,
		reason: "paywall"
	};
	const body = args.data.body.trim().slice(0, 2e3);
	let remoteId = null;
	let remoteError = null;
	try {
		remoteId = await deliverRemote(args.data.conversationId, {
			body,
			kind: "text"
		});
	} catch (e) {
		remoteError = e;
	}
	appendMessage(args.data.conversationId, {
		sender: "me",
		body,
		kind: "text",
		locked: false,
		...remoteId ? { remoteId } : {},
		...spend.deferred ? { chargePending: spend.deferred } : {}
	});
	if (remoteError) noteUndelivered(args.data.conversationId, remoteError);
	const willReply = getConversation(args.data.conversationId)?.peerKind === "sample";
	return {
		ok: true,
		willReply: Boolean(willReply),
		freeSendsLeft: spend.freeLeft,
		away,
		...away ? { awayMessage: AWAY_MESSAGE } : {}
	};
}
/** Task 91: free chat line when a tic-tac-toe invite is sent (no credits, no free-message count, never locked). */
async function sendGameInviteLine(args) {
	if (await isConversationBlocked(args.data.conversationId)) return { ok: false };
	if (await isConversationPaused(args.data.conversationId)) return { ok: false };
	const body = "🎮 invited you to play";
	let remoteId = null;
	try {
		remoteId = await deliverRemote(args.data.conversationId, {
			body,
			kind: "text",
			payload: GAME_INVITE_PAYLOAD
		});
	} catch (e) {
		console.warn("game invite line not delivered", e);
	}
	appendMessage(args.data.conversationId, {
		sender: "me",
		body,
		kind: "text",
		payload: GAME_INVITE_PAYLOAD,
		locked: false,
		...remoteId ? { remoteId } : {}
	});
	return { ok: true };
}
/** Inbox listener: Firestore conversations -> local inbox rows. Returns unsubscribe. */
function watchRemoteInbox(onChange) {
	let unsub = null;
	let stopped = false;
	remoteChat().myUid().then((me) => {
		if (!me || stopped) return;
		unsub = remoteChat().watchInbox(me, (rows) => {
			for (const r of rows) {
				if (isBlockedEitherWay(r.peerUid)) continue;
				applyRemoteConversation(r.peerUid, r);
			}
			onChange();
		});
	}).catch(() => {});
	return () => {
		stopped = true;
		unsub?.();
	};
}
/** Open-chat listener: Firestore messages -> local chat, and marks them read. Returns unsubscribe. */
function watchRemoteChat(conversationId, onChange) {
	let unsub = null;
	let stopped = false;
	const conv = getConversation(conversationId);
	if (!conv) return () => {};
	remoteChatUid(conv.peerKind, conv.peerId).then((me) => {
		if (!me || stopped) return;
		unsub = remoteChat().watchMessages(me, conv.peerId, (rows) => {
			const added = mergeRemoteMessages(conversationId, rows.map((r) => ({
				...r,
				mine: r.senderUid === me
			})));
			setLocalUnread(conversationId, 0);
			if (rows.some((r) => r.senderUid !== me)) remoteChat().markRead(me, conv.peerId).catch(() => {});
			if (added) onChange();
		});
	}).catch(() => {});
	return () => {
		stopped = true;
		unsub?.();
	};
}
/** Deliver a delayed sample-peer reply (call after typing indicator). */
async function deliverSampleReply(args) {
	const conv = getConversation(args.data.conversationId);
	if (!conv || conv.peerKind !== "sample") return { ok: false };
	const peerLocked = !nextPeerReplyShouldBeFree(args.data.conversationId);
	const used = new Set(getMessages(args.data.conversationId).filter((m) => m.sender === "peer").map((m) => m.body));
	const unused = REPLIES.filter((r) => !used.has(r));
	const pool = unused.length > 0 ? unused : REPLIES;
	const reply = pool[Math.floor(Math.random() * pool.length)];
	appendMessage(args.data.conversationId, {
		sender: "peer",
		body: reply,
		kind: "text",
		locked: peerLocked
	});
	return { ok: true };
}
/** Timing hints for sample peers: online = quick, offline = minutes. */
function getSampleReplyTiming(peerId) {
	if (isSampleOnline(peerId)) return {
		online: true,
		waitBeforeTypingMs: 400 + Math.floor(Math.random() * 1600),
		typingMs: 1200 + Math.floor(Math.random() * 2800)
	};
	return {
		online: false,
		waitBeforeTypingMs: (120 + Math.floor(Math.random() * 3 * 60)) * 1e3,
		typingMs: 2e3 + Math.floor(Math.random() * 5e3)
	};
}
/** Task 50: shown when someone tries a paid feature with a demo profile. */
var DEMO_NO_PAID = "This is a demo profile: chat is free, but calls and gifts are only for real members.";
async function sendGift(args) {
	const gift = [...GIFT_PRESETS, ...GIFT_3D_PRESETS].find((g) => g.id === args.data.giftId);
	if (!gift) return {
		ok: false,
		reason: "error",
		message: "Unknown gift"
	};
	const is3D = GIFT_3D_PRESETS.some((g) => g.id === gift.id);
	if (await isConversationBlocked(args.data.conversationId)) return {
		ok: false,
		reason: "blocked"
	};
	if (await isConversationPaused(args.data.conversationId)) return {
		ok: false,
		reason: "paused",
		message: PAUSED_MESSAGE
	};
	const contact = isContactConversation(args.data.conversationId);
	if (isDemoConversation(args.data.conversationId) && (!is3D || isChatPaywallEnabled())) return {
		ok: false,
		reason: "demo",
		message: DEMO_NO_PAID
	};
	const cost = contact || isDemoConversation(args.data.conversationId) ? 0 : is3D ? gift3DPrice(gift.id) : ECONOMY.sendGiftCredits;
	const freeGift = cost === 0 || !!getProfile()?.isAdmin;
	if (!freeGift) {
		if (getWallet().credits < cost) return {
			ok: false,
			reason: "tokens",
			message: `Not enough tokens: this gift costs ${cost} token${cost === 1 ? "" : "s"}.`
		};
		if (!spendCredits(cost, {
			reason: "gift",
			ref: args.data.conversationId,
			conversationId: args.data.conversationId,
			kind: "gift"
		}).ok) return {
			ok: false,
			reason: "tokens",
			message: "Not enough tokens."
		};
	}
	const giftBody = `${gift.emoji} ${gift.label}`;
	let remoteId = null;
	let remoteError = null;
	try {
		remoteId = await deliverRemote(args.data.conversationId, {
			body: giftBody,
			kind: "gift",
			payload: gift.id
		});
	} catch (e) {
		remoteError = e;
	}
	appendMessage(args.data.conversationId, {
		sender: "me",
		body: giftBody,
		kind: "gift",
		payload: gift.id,
		locked: false,
		...remoteId ? { remoteId } : {}
	});
	if (remoteError) noteUndelivered(args.data.conversationId, remoteError);
	if (getConversation(args.data.conversationId)?.peerKind === "sample") appendMessage(args.data.conversationId, {
		sender: "peer",
		body: "Thank you 💕",
		kind: "text",
		locked: !nextPeerReplyShouldBeFree(args.data.conversationId)
	});
	return {
		ok: true,
		free: freeGift
	};
}
/** Task 23: "Gift tokens": a man sends some of his tokens to the woman he is chatting with. */
async function sendGiftTokens(args) {
	const tokens = Math.floor(args.data.tokens);
	if (!BATCH3.giftTokenAmounts.includes(tokens)) return {
		ok: false,
		reason: "error",
		message: "Pick an amount"
	};
	if (await isConversationBlocked(args.data.conversationId)) return {
		ok: false,
		reason: "blocked"
	};
	if (isContactConversation(args.data.conversationId) || await isConversationPaused(args.data.conversationId)) return {
		ok: false,
		reason: "error",
		message: "Gift tokens are not available in this chat."
	};
	if (isBackendConfigured()) return {
		ok: false,
		reason: "error",
		message: "Gift tokens are not available yet."
	};
	const r = transferGiftTokens(args.data.conversationId, tokens);
	if (!r.ok) return {
		ok: false,
		reason: r.reason,
		message: r.reason === "paywall" ? `Need ${tokens} tokens.` : r.reason === "not_deliverable" ? "Gift tokens are not available for this chat yet." : "Only men can send gift tokens."
	};
	const body = `🪙 ${tokens} tokens`;
	let remoteId = null;
	let remoteError = null;
	try {
		remoteId = await deliverRemote(args.data.conversationId, {
			body,
			kind: "gift",
			payload: `tokens:${tokens}`
		});
	} catch (e) {
		remoteError = e;
	}
	appendMessage(args.data.conversationId, {
		sender: "me",
		body,
		kind: "gift",
		payload: `tokens:${tokens}`,
		locked: false,
		...remoteId ? { remoteId } : {}
	});
	if (remoteError) noteUndelivered(args.data.conversationId, remoteError);
	return {
		ok: true,
		tokens,
		credited: r.credited
	};
}
async function unlockChatMessage(args) {
	const res = unlockMessage(args.data.messageId);
	if (!res.ok) return {
		ok: false,
		reason: res.reason
	};
	return { ok: true };
}
function callRates(kind) {
	return kind === "audio" ? {
		connect: ECONOMY.audioCallStartCredits,
		perMinute: ECONOMY.audioCreditsPerMinute,
		freeSeconds: ECONOMY.audioFreeSeconds,
		label: "voice call"
	} : {
		connect: ECONOMY.videoCallStartCredits,
		perMinute: ECONOMY.videoCreditsPerMinute,
		freeSeconds: ECONOMY.videoFreeSeconds,
		label: "video call"
	};
}
/**
* Connect fee actually charged for the call in progress, per conversation.
* Used to refund it (once) when nobody answers, and never more than was charged.
*/
var PENDING_CALL_KEY = "radiusmeet.pendingCallFee";
function readPendingFees() {
	if (typeof localStorage === "undefined") return {};
	try {
		return JSON.parse(localStorage.getItem(PENDING_CALL_KEY) || "{}");
	} catch {
		return {};
	}
}
function setPendingFee(conversationId, fee) {
	if (typeof localStorage === "undefined") return;
	const all = readPendingFees();
	if (fee == null) delete all[conversationId];
	else all[conversationId] = fee;
	localStorage.setItem(PENDING_CALL_KEY, JSON.stringify(all));
}
/**
* Place a call (video or voice). Both are paid so nobody can spam-call people for free.
* Charges the connect fee up front; refunded by endCall if nobody answers.
*/
async function startCall(kind, conversationId) {
	const wallet = getWallet();
	const me = getProfile();
	getConversation(conversationId);
	const rates = callRates(kind);
	if (await isConversationBlocked(conversationId)) return {
		ok: false,
		reason: "blocked",
		message: "You can't call this person."
	};
	if (isDemoConversation(conversationId)) return {
		ok: false,
		reason: "demo",
		message: DEMO_NO_PAID
	};
	if (await isConversationPaused(conversationId)) return {
		ok: false,
		reason: "paused",
		message: PAUSED_MESSAGE
	};
	if (await isPeerAway(conversationId)) return {
		ok: false,
		reason: "away",
		message: "Away right now. Send a message instead, they'll see it later."
	};
	const callRef = `${conversationId}:${Date.now()}`;
	const contactCall = isContactConversation(conversationId);
	const freeCall = rates.connect <= 0 && rates.perMinute <= 0;
	if (me?.isAdmin || contactCall || freeCall) {
		setPendingFee(conversationId, {
			fee: 0,
			ref: callRef
		});
		return {
			ok: true,
			kind,
			freeSeconds: rates.freeSeconds,
			creditsPerMinute: rates.perMinute,
			creatorShareCredits: 0,
			creditsCharged: 0,
			practice: true,
			ringSeconds: 8,
			message: contactCall ? "Contact call: free." : freeCall && !me?.isAdmin ? "Free call. Ringing…" : "Admin — free call."
		};
	}
	const connectFee = rates.connect;
	if (connectFee <= 0) {
		if (wallet.credits < rates.perMinute) return {
			ok: false,
			reason: "paywall",
			credits: wallet.credits,
			message: `Need ${rates.perMinute} token${rates.perMinute === 1 ? "" : "s"} to place a ${rates.label}.`
		};
		setPendingFee(conversationId, {
			fee: 0,
			ref: callRef
		});
		return {
			ok: true,
			kind,
			freeSeconds: rates.freeSeconds,
			creditsPerMinute: rates.perMinute,
			creatorShareCredits: 0,
			creditsCharged: 0,
			practice: true,
			ringSeconds: 8,
			message: `First ${rates.freeSeconds}s free, then ${rates.perMinute} token${rates.perMinute === 1 ? "" : "s"}/min. Ringing…`
		};
	}
	if (wallet.credits < connectFee) return {
		ok: false,
		reason: "paywall",
		credits: wallet.credits,
		message: `Need ${connectFee} tokens to place a ${rates.label}.`
	};
	const spent = spendCredits(connectFee, {
		reason: `call_connect_${kind}`,
		ref: callRef,
		conversationId,
		kind: "call_connect"
	});
	if (!spent.ok) return {
		ok: false,
		reason: "paywall",
		credits: spent.wallet.credits
	};
	setPendingFee(conversationId, {
		fee: connectFee,
		ref: callRef
	});
	return {
		ok: true,
		kind,
		freeSeconds: rates.freeSeconds,
		creditsPerMinute: rates.perMinute,
		creatorShareCredits: 0,
		creditsCharged: connectFee,
		practice: true,
		ringSeconds: 8,
		message: `Call placed · ${connectFee} tokens. Ringing…`
	};
}
/** Place a video call (connect fee in ECONOMY.videoCallStartCredits). */
async function startVideo(args) {
	return startCall("video", args.data.conversationId);
}
/** Place a voice-only (audio) call (connect fee in ECONOMY.audioCallStartCredits). */
async function startAudio(args) {
	return startCall("audio", args.data.conversationId);
}
function tickCallMinute(kind, conversationId) {
	if (conversationId && isDemoConversation(conversationId)) return {
		ok: false,
		reason: "demo",
		credits: getWallet().credits
	};
	const me = getProfile();
	const cost = callRates(kind).perMinute;
	if (me?.isAdmin || cost <= 0 || conversationId && isContactConversation(conversationId)) return {
		ok: true,
		creatorShareCredits: 0,
		creditsCharged: 0
	};
	const spent = spendCredits(cost, {
		reason: `call_minute_${kind}`,
		conversationId,
		kind: "call_minute"
	});
	if (!spent.ok) return {
		ok: false,
		reason: "paywall",
		credits: spent.wallet.credits
	};
	return {
		ok: true,
		creatorShareCredits: Math.floor(cost * ECONOMY.videoCreatorShare),
		creditsCharged: cost
	};
}
async function tickVideoMinute(conversationId) {
	return tickCallMinute("video", conversationId);
}
async function tickAudioMinute(conversationId) {
	return tickCallMinute("audio", conversationId);
}
/**
* End a call and post a summary into the chat.
* - outcome "no_answer": the connect fee is refunded (Q7).
* - outcome "cancelled": the caller hung up while ringing; fee is kept.
* - outcome "ended": a connected call; `creditsUsed` is what was spent.
* Legacy callers: `practice: true` without an outcome means "no_answer".
*/
async function endVideoCall(args) {
	const d = args.data;
	const kind = d.kind ?? "video";
	const icon = kind === "audio" ? "📞" : "📹";
	const callName = kind === "audio" ? "Voice call" : "Video call";
	const outcome = d.outcome ?? (d.practice ? "no_answer" : "ended");
	const secs = Math.max(0, Math.floor(d.durationSeconds));
	const mins = Math.floor(secs / 60);
	const rem = secs % 60;
	const dur = mins > 0 ? `${mins} min ${rem.toString().padStart(2, "0")} sec` : `${rem} sec`;
	const peer = d.peerName ? ` with ${d.peerName}` : "";
	const plural = (n) => `${n} token${n === 1 ? "" : "s"}`;
	const pending = readPendingFees()[d.conversationId];
	const fee = Math.max(0, Math.floor(pending?.fee ?? (outcome === "ended" ? 0 : d.creditsUsed)));
	setPendingFee(d.conversationId, null);
	let body;
	let refunded = 0;
	if (outcome === "no_answer" || outcome === "no_media") {
		if (pending != null && fee > 0) {
			refundCredits(fee);
			refunded = fee;
			if (isBackendConfigured()) {
				const ref = pending.ref;
				enqueueServer(async () => {
					if (!await isBackendActive()) return;
					const r = await serverRefundCallFee(ref);
					if (r.wallet) setWalletFromServer(r.wallet);
				});
			}
		}
		if (outcome === "no_media") {
			const what = kind === "audio" ? "microphone" : "camera/microphone";
			body = refunded > 0 ? `${icon} ${callName} didn't start (no ${what} access) · ${plural(refunded)} refunded` : `${icon} ${callName} didn't start (no ${what} access)`;
		} else body = refunded > 0 ? `${icon} No answer${peer} · rang ${dur} · ${plural(refunded)} refunded` : `${icon} No answer${peer} · rang ${dur}`;
	} else if (outcome === "cancelled") body = fee > 0 ? `${icon} Cancelled${peer} · rang ${dur} · ${plural(fee)}` : `${icon} Cancelled${peer} · rang ${dur}`;
	else {
		const credits = Math.max(0, Math.floor(d.creditsUsed));
		body = credits > 0 ? `${icon} ${callName} ended${peer} · ${dur} · ${plural(credits)} used` : `${icon} ${callName} ended${peer} · ${dur}`;
	}
	appendMessage(d.conversationId, {
		sender: "me",
		body,
		kind: "system",
		locked: false
	});
	return {
		ok: true,
		body,
		refunded
	};
}
/**
* Purchase credits via Google Play Billing (native) or sandbox (web).
* Backend on: record + verify on the server, grant there, THEN consume on the device.
* Backend off: grant locally, then consume (never consume before credits are granted).
*/
async function purchaseCredits(args) {
	const backend = isBackendConfigured();
	const pack = CREDIT_PACKS.find((p) => p.id === args.data.packId);
	if (backend && pack && !getNativeBilling() && true) return {
		ok: false,
		reason: "unavailable",
		message: "Buy tokens in the RadiusMeet Android app (Google Play).",
		wallet: null
	};
	const result = await purchasePack(args.data.packId);
	if (!result.ok) return {
		ok: false,
		reason: result.reason,
		message: result.message,
		wallet: null
	};
	const walletOut = () => {
		const w = getWallet();
		return {
			credits: w.credits,
			free_texts: w.freeTexts,
			has_plan: w.hasPlan,
			earnings: w.earnings
		};
	};
	if (result.source === "play" && result.purchaseToken && backend && await isBackendActive()) {
		const token = result.purchaseToken;
		const productId = result.productId ?? pack?.playProductId ?? "";
		addPendingPurchase({
			productId,
			purchaseToken: token
		});
		const v = await enqueueServer(() => verifyPlayPurchase(productId, token));
		if (!v) return {
			ok: false,
			reason: "pending",
			message: "Payment received. Your tokens will be added automatically as soon as Google confirms it.",
			wallet: null
		};
		if (v.status !== "granted") {
			if (v.status === "cancelled") removePendingPurchase(token);
			return {
				ok: false,
				reason: v.status === "cancelled" ? "cancelled" : "pending",
				message: v.message,
				wallet: null
			};
		}
		if (v.wallet) setWalletFromServer(v.wallet);
		await consumeNativePurchase(token);
		removePendingPurchase(token);
		return {
			ok: true,
			source: result.source,
			purchaseToken: token,
			wallet: walletOut()
		};
	}
	if (result.source === "play" && result.purchaseToken && backend) {
		addPendingPurchase({
			productId: result.productId ?? pack?.playProductId ?? "",
			purchaseToken: result.purchaseToken
		});
		purchaseRetryDone = false;
		return {
			ok: false,
			reason: "pending",
			message: "Payment received; sign in to add your tokens.",
			wallet: null
		};
	}
	const tracked = await noteWalletPurchase({
		token: result.purchaseToken,
		productId: result.productId ?? pack?.playProductId ?? args.data.packId,
		credits: result.creditsGranted
	});
	addCredits(result.creditsGranted);
	if (result.source === "play" && result.purchaseToken) {
		if (tracked) await Promise.race([syncWalletNow(), new Promise((res) => setTimeout(res, 8e3))]);
		else await consumeNativePurchase(result.purchaseToken);
	}
	return {
		ok: true,
		source: result.source,
		purchaseToken: result.purchaseToken,
		wallet: walletOut()
	};
}
async function requestWithdraw(payout) {
	if (await isBackendActive()) {
		const me = getProfile();
		if (!me || me.gender !== "woman") return {
			ok: false,
			message: "Reward requests are for woman accounts."
		};
		const eligible = getEligibleEarnings(me.userId);
		if (eligible < ECONOMY.withdrawCreditsRequired) return {
			ok: false,
			message: `Need ${ECONOMY.withdrawCreditsRequired} points (you have ${eligible}). Keep chatting to earn more.`
		};
		try {
			const r = await serverRequestWithdraw(eligible);
			return {
				ok: true,
				message: `Reward request sent to admin (${r.request.amountCredits} points). Payment or token reward is released only after admin approval — not automatic.`,
				amountUsd: r.request.amountUsd,
				requestId: r.request.id
			};
		} catch (e) {
			return {
				ok: false,
				message: e instanceof Error ? e.message : "Could not send request"
			};
		}
	}
	const res = createWithdrawRequest(payout, await realCallUid().catch(() => null) ?? void 0);
	if (!res.ok) return {
		ok: false,
		message: res.message
	};
	return {
		ok: true,
		message: `Withdraw request for $${res.request.amountUsd.toFixed(2)} sent. The admin checks it against your records; if the admin doesn't answer within 7 days it is checked automatically.`,
		amountUsd: res.request.amountUsd,
		requestId: res.request.id
	};
}
/** Task 26: earnings -> tokens at the price buyers pay. */
async function convertEarnings() {
	const r = convertEarningsToTokens();
	if (!r.ok) return r;
	return {
		ok: true,
		tokens: r.tokens,
		message: `Added ${r.tokens} tokens to your wallet.`
	};
}
/** Task 24: earnings that men on other phones spent on me (Firestore ledger, read-only for me). */
async function syncRemoteEarnings() {
	const rows = await batch3Remote().myReceived().catch(() => []);
	let n = 0;
	for (const r of rows) if (applyRemoteEarningSafe(r)) n++;
	return n;
}
/** email -> userId for support threads (backend mode; close/reopen are keyed by email in the UI). */
var supportUserByEmail = /* @__PURE__ */ new Map();
/** Admin: breakdown of each withdraw request from the Firestore spendLedger, flagged when it doesn't match the claim. */
async function withLedgerCheck(reqs, backend) {
	const cache = /* @__PURE__ */ new Map();
	return Promise.all(reqs.map(async (r) => {
		const uid = r.requesterUid ?? (backend ? r.userId : void 0);
		if (!uid || r.status === "rejected") return r;
		if (!cache.has(uid)) cache.set(uid, batch3Remote().adminReceivedBy(uid).catch(() => []));
		const rows = await cache.get(uid);
		const prev = reqs.filter((x) => x !== r && x.status !== "rejected" && (x.requesterUid ?? (backend ? x.userId : void 0)) === uid && x.createdAt < r.createdAt).reduce((a, x) => Math.max(a, x.createdAt), r.createdAt - ECONOMY.withdrawWindowMs);
		const by = /* @__PURE__ */ new Map();
		let share = 0;
		for (const e of rows) {
			if (e.createdAt <= prev || e.createdAt > r.createdAt) continue;
			let l = by.get(e.spenderUid);
			if (!l) by.set(e.spenderUid, l = {
				spenderId: e.spenderUid,
				spenderName: e.spenderUid.slice(0, 8),
				kinds: {},
				tokens: 0,
				share: 0
			});
			l.kinds[e.kind] = (l.kinds[e.kind] ?? 0) + 1;
			l.tokens += e.tokens;
			l.share += e.share;
			share += e.share;
		}
		const claimed = r.earnedTokens ?? r.amountCredits;
		return {
			...r,
			ledgerCheck: {
				lines: [...by.values()],
				share,
				claimed,
				mismatch: Math.abs(share - claimed) > .5
			}
		};
	}));
}
async function getAdminDashboard() {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (await isBackendActive()) {
		const [{ users }, shared] = await Promise.all([serverAdminListUsers(), adminReadShared()]);
		for (const t of shared.supportThreads) supportUserByEmail.set(t.email.toLowerCase(), t.userId);
		const bySpend = [...users].sort((a, b) => b.creditsSpent - a.creditsSpent);
		const byEarn = [...users].sort((a, b) => b.earnings - a.earnings);
		return {
			ok: true,
			users: bySpend,
			topSpenders: bySpend.slice(0, 10),
			topEarners: byEarn.slice(0, 10),
			withdrawRequests: await withLedgerCheck(shared.withdrawRequests, true),
			supportMessages: shared.supportThreads.flatMap((t) => t.messages).sort((a, b) => b.createdAt - a.createdAt),
			supportThreads: shared.supportThreads,
			payoutPaypal: getPayoutPaypal(),
			paymentsNeedingReview: [...readPurchasesNeedingReview().map((p) => ({
				id: p.purchaseToken,
				productId: p.productId,
				error: p.reviewError ?? "",
				at: p.reviewAt ?? p.at,
				source: "device"
			})), ...(await adminReadPurchasesNeedingReview().catch(() => [])).map((p) => ({
				id: p.id,
				productId: p.productId,
				error: `${p.status}${p.error ? ": " + p.error : ""}`,
				at: p.at,
				source: "server"
			}))],
			...await readSafetyForAdmin(true)
		};
	}
	markSupportReadByAdmin();
	autoCheckWithdraws();
	enforceSelfieDeadlines();
	const users = listUserStats().map((u) => ({
		...u,
		...badgeFields(u.userId),
		banned: Boolean(getProfile(u.userId)?.banned)
	}));
	const bySpend = [...users].sort((a, b) => b.creditsSpent - a.creditsSpent);
	const byEarn = [...users].sort((a, b) => b.earnings - a.earnings);
	return {
		ok: true,
		users: bySpend,
		topSpenders: bySpend.slice(0, 10),
		topEarners: byEarn.slice(0, 10),
		withdrawRequests: await withLedgerCheck(listWithdrawRequests(), false),
		supportMessages: listSupportMessages(),
		supportThreads: listSupportThreads(),
		payoutPaypal: getPayoutPaypal(),
		paymentsNeedingReview: readPurchasesNeedingReview().map((p) => ({
			id: p.purchaseToken,
			productId: p.productId,
			error: p.reviewError ?? "",
			at: p.reviewAt ?? p.at,
			source: "device"
		})),
		...await readSafetyForAdmin(false),
		flagged: listFlaggedPeople(),
		selfieReviews: listSelfieReviews()
	};
}
async function adminSetWithdraw(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (await isBackendActive()) try {
		await serverAdminSetWithdraw(args.data.requestId, args.data.status);
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			message: e instanceof Error ? e.message : "Failed"
		};
	}
	if (args.data.status === "pending") {
		setWithdrawStatus(args.data.requestId, "pending");
		return { ok: true };
	}
	if (args.data.status === "approved" || args.data.status === "paid" || args.data.status === "rejected" || args.data.status === "credits_rewarded") {
		const res = adminFulfillWithdraw(args.data.requestId, args.data.status);
		if (!res.ok) return {
			ok: false,
			message: res.message
		};
		return { ok: true };
	}
	return {
		ok: false,
		message: "Unknown status"
	};
}
async function contactSupport(args) {
	if (!args.data.body.trim()) return {
		ok: false,
		message: "Write a message"
	};
	if (await isBackendActive()) {
		try {
			await serverSendSupport(args.data.body.trim());
		} catch (e) {
			return {
				ok: false,
				message: e instanceof Error ? e.message : "Could not send"
			};
		}
		return {
			ok: true,
			message: "Message sent to support / admin."
		};
	}
	sendSupportMessage(args.data.body.trim());
	const auto = faqAutoReply(args.data.body);
	const ticket = openAutoTicket();
	addAutoSupportReply(auto.reply);
	return {
		ok: true,
		message: `Ticket ${ticket} opened. ${auto.short}`,
		ticket,
		topic: auto.topic
	};
}
async function adminReplySupport(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (!args.data.body.trim()) return {
		ok: false,
		message: "Write a reply"
	};
	if (await isBackendActive()) {
		const to = args.data.toUserId || supportUserByEmail.get((args.data.toEmail ?? "").toLowerCase());
		if (!to) return {
			ok: false,
			message: "Unknown user"
		};
		try {
			await serverAdminReplySupport(to, args.data.body.trim());
		} catch (e) {
			return {
				ok: false,
				message: e instanceof Error ? e.message : "Failed"
			};
		}
		return {
			ok: true,
			message: "Reply sent"
		};
	}
	adminReplyToUser({
		body: args.data.body.trim(),
		toUserId: args.data.toUserId,
		toEmail: args.data.toEmail,
		toName: args.data.toName,
		toPhone: args.data.toPhone
	});
	return {
		ok: true,
		message: "Reply saved"
	};
}
async function adminGrantCredits(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (await isBackendActive()) try {
		const r = await serverAdminGrantCredits(args.data.email, args.data.amount);
		const n = args.data.amount;
		return {
			ok: true,
			message: `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} tokens. New balance: ${r.credits}`,
			credits: r.credits
		};
	} catch (e) {
		return {
			ok: false,
			message: e instanceof Error ? e.message : "Failed"
		};
	}
	const res = adminGrantCreditsToEmail(args.data.email, args.data.amount);
	if (!res.ok) return {
		ok: false,
		message: res.message
	};
	const n = args.data.amount;
	return {
		ok: true,
		message: `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} tokens. New balance: ${res.credits}`,
		credits: res.credits
	};
}
async function adminSetPayoutPaypal(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	setPayoutPaypal(args.data.email);
	return {
		ok: true,
		email: args.data.email.trim(),
		message: "Payout email saved"
	};
}
async function adminCloseSupportTicket(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (await isBackendActive()) {
		const uid = supportUserByEmail.get(args.data.email.toLowerCase());
		if (!uid) return {
			ok: false,
			message: "Unknown ticket"
		};
		await serverAdminSetSupportStatus(uid, "closed");
		return {
			ok: true,
			message: "Ticket closed"
		};
	}
	setSupportTicketStatus(args.data.email, "closed");
	return {
		ok: true,
		message: "Ticket closed"
	};
}
async function adminReopenSupportTicket(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (await isBackendActive()) {
		const uid = supportUserByEmail.get(args.data.email.toLowerCase());
		if (!uid) return {
			ok: false,
			message: "Unknown ticket"
		};
		await serverAdminSetSupportStatus(uid, "open");
		return {
			ok: true,
			message: "Ticket reopened"
		};
	}
	setSupportTicketStatus(args.data.email, "open");
	return {
		ok: true,
		message: "Ticket reopened"
	};
}
/** Firestore earnings rows are written by the spender, so the share is recomputed here (never trusted). */
function applyRemoteEarningSafe(r) {
	const tokens = Math.max(0, Math.min(1e4, Math.floor(r.tokens)));
	const share = Math.round(tokens * BATCH3.earningsShare * 100) / 100;
	return applyRemoteEarning({
		...r,
		tokens,
		share
	});
}
function openAutoTicket() {
	return openLocalAutoTicket();
}
function addAutoSupportReply(body) {
	addLocalAutoSupportReply(body);
}
async function listMySupport() {
	return listMySupportMessages().map((m) => ({
		id: m.id,
		body: m.body,
		fromAdmin: m.fromAdmin,
		auto: Boolean(m.auto),
		createdAt: m.createdAt
	}));
}
function requireAdmin() {
	if (!getProfile()?.isAdmin) throw new Error("Admin only");
}
/** Task 28: ban / unban (the UI shows the badge before confirming). */
async function adminBanUser(args) {
	requireAdmin();
	return adminSetBanned(args.data.userId, args.data.banned) ? {
		ok: true,
		badge: getBadge(args.data.userId).badge
	} : {
		ok: false,
		message: "User not found"
	};
}
/** Task 28: block someone only from chosen users (by email), instead of a ban. */
async function adminBlockFromUsers(args) {
	requireAdmin();
	const ids = [];
	const unknown = [];
	for (const e of args.data.emails.map((x) => x.trim()).filter(Boolean)) {
		const id = findUserIdByEmail(e);
		if (id) ids.push(id);
		else unknown.push(e);
	}
	if (!ids.length) return {
		ok: false,
		message: unknown.length ? `Unknown: ${unknown.join(", ")}` : "Enter at least one email"
	};
	return {
		ok: true,
		blockedFrom: adminBlockFrom(args.data.userId, ids, args.data.blocked ?? true),
		unknown
	};
}
/** Task 27: ⭐ Star is given by the admin only. */
async function adminSetStarProfile(args) {
	requireAdmin();
	return adminSetStar(args.data.userId, args.data.star) ? { ok: true } : {
		ok: false,
		message: "User not found"
	};
}
/** Task 29: selfie review: ok / warn (auto-ban in 2 days unless re-uploaded) / ban. */
async function adminReviewSelfieAction(args) {
	requireAdmin();
	return adminReviewSelfie(args.data.userId, args.data.action) ? { ok: true } : {
		ok: false,
		message: "User not found"
	};
}
/** Task 29: live selfie (front camera, pose prompt). Approved straight away. */
async function saveSelfie(args) {
	if (args.data.data.length > 3e5) return {
		ok: false,
		message: "Selfie too large"
	};
	saveLocalSelfie(args.data.data, args.data.pose);
	await batch3Remote().saveSelfie(args.data.data, args.data.pose).catch((e) => console.warn("selfie sync failed", e));
	return { ok: true };
}
/**
* Task 83: profile sheet opened from the chat header. Area (rounded) + approximate distance only,
* never an exact address or live location; hidden fields (hideDistance / hideNearby) stay hidden.
*/
async function getChatPeerProfile(args) {
	const chat = await getChat(args);
	if (!chat) return null;
	const conv = getConversation(args.data.conversationId) || getConversation(decodeURIComponent(args.data.conversationId));
	const peerId = conv?.peerId ?? "";
	const me = getProfile();
	let area = null;
	let distance = null;
	let founding = false;
	const isContact = Boolean(conv && conv.peerKind === "user" && isContactConversation(conv.id));
	let aboutPublic = true;
	let goals = [];
	let cloudRange = null;
	let cloudAge = null;
	let cloudBio = null;
	if (chat.peer.sample) {
		area = me?.area || null;
		goals = demoGoals(peerId);
	} else {
		const local = getProfile(peerId);
		const cloud = !local && peerId && isFirebaseConfigured() && getFirebaseCurrentUser() ? await getFirebaseProfile(peerId).catch(() => null) : null;
		const p = local ? local : cloud ? {
			userId: cloud.userId,
			area: cloud.area,
			geohash: cloud.geohash ?? null,
			hideDistance: cloud.hideDistance,
			hideNearby: cloud.hideNearby
		} : null;
		aboutPublic = local ? local.aboutPublic !== false : cloud?.aboutPublic !== false;
		goals = cleanGoals(local ? local.goals : cloud?.goals);
		if (cloud) {
			cloudRange = cloud.ageRange || ageRange(cloud.age);
			if (!aboutPublic) cloudBio = "";
			else cloudBio = cloud.bio ?? "";
			if (isContact) {
				const card = await getFirebaseContactCard(peerId).catch(() => null);
				if (card) {
					cloudAge = card.age || null;
					cloudBio = card.bio;
					if (p) p.area = card.area;
				}
			}
		}
		if (p) {
			area = p.area || null;
			founding = local ? getFounding(p.userId)?.n != null : Boolean(cloud?.foundingMember);
			const theirHash = p.geohash && isValidGeohash(p.geohash) ? p.geohash : null;
			const centre = me ? mySearchCentre(me) : null;
			const km = theirHash && centre?.geohash ? geohashDistanceKm(centre.geohash, theirHash) : null;
			const nearHidden = Boolean(p.hideNearby) && km != null && km < 2;
			if (!p.hideDistance && !nearHidden && km != null) distance = `~${km < 2 ? "<2" : Math.round(km)} km`;
		}
	}
	const meId = getSessionUserId();
	const realPeer = !chat.peer.sample && Boolean(peerId);
	let extras = [];
	if (realPeer) extras = getProfile(peerId) ? localExtrasFor(peerId, meId) : isFirebaseConfigured() && getFirebaseCurrentUser() ? await fetchPeerExtras(peerId) : [];
	const myExtras = Math.max(0, (me?.photos?.length ?? 0) - 1);
	return {
		extras,
		canShareExtras: realPeer && myExtras > 0,
		sharingExtras: realPeer && Boolean(me?.extraAccess?.includes(peerId)),
		name: chat.peer.name,
		age: isContact ? cloudAge ?? (chat.peer.age || null) : null,
		age_range: cloudRange || ageRange(chat.peer.age),
		contact: isContact,
		goals,
		bio: cloudBio ?? (isContact || aboutPublic ? chat.peer.bio : ""),
		photo: chat.peer.photo,
		hue: chat.peer.hue,
		sample: chat.peer.sample,
		badge: chat.peer.badge ?? null,
		star: Boolean(chat.peer.star),
		founding,
		interests: [],
		area: isContact ? area : null,
		distance
	};
}
/** Task 84: let the person in this chat see my extra photos (or lock them again). */
async function setExtraPhotosAccess(args) {
	const conv = getConversation(args.data.conversationId) || getConversation(decodeURIComponent(args.data.conversationId));
	const peerId = conv?.peerId;
	if (!conv || !peerId || conv.peerKind === "sample" || isDemoConversation(conv.id)) return {
		ok: false,
		message: "Not available for demo profiles"
	};
	const list = setLocalExtraAccess(peerId, args.data.allow);
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) try {
		await setRemoteExtraAccess(peerId, args.data.allow);
	} catch (e) {
		console.warn("extra photo access sync failed", e);
	}
	return {
		ok: true,
		sharing: list.includes(peerId)
	};
}
/** Task 99b: tap an extra photo on the You page to hide it from / show it to everyone. */
async function setPhotoShown(args) {
	const shown = setLocalPhotoShown(String(args.data.id), Boolean(args.data.shown));
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) {
		const me = getProfile(getSessionUserId() ?? "");
		await saveMyExtras(approvedExtras(me), shown).catch((e) => console.warn("extra photos sync failed", e));
		await updateMyFirebaseProfile({ extrasPublic: false }).catch(() => {});
	}
	return {
		ok: true,
		shown
	};
}
/** Task 104: sync my photo list to Firestore (main photo + extras docs), same path as setup. */
async function syncMyPhotos() {
	if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return;
	const local = getProfile(getSessionUserId() ?? "");
	if (!local) return;
	await uploadProfileToFirebase(local, Boolean(local.isAdmin)).catch((e) => console.warn("photo sync failed", e));
}
function myPhotoList() {
	const me = getProfile(getSessionUserId() ?? "");
	if (!me) throw new Error("Not signed in");
	return me.photos?.length ? [...me.photos] : me.photoData ? [me.photoData] : [];
}
var FACE_OK_KEY = "rm_face_ok_photos";
function faceOkIds() {
	try {
		const v = JSON.parse(localStorage.getItem(FACE_OK_KEY) ?? "[]");
		return Array.isArray(v) ? v.map(String) : [];
	} catch {
		return [];
	}
}
function markFaceOk(id) {
	try {
		const ids = faceOkIds();
		if (!ids.includes(id)) localStorage.setItem(FACE_OK_KEY, JSON.stringify([...ids, id].slice(-20)));
	} catch {}
}
/** Task 104: make one of my extra photos the main one (face check); the old main becomes a hidden extra. */
async function setMainPhoto(args) {
	const photos = myPhotoList();
	const i = photos.findIndex((x) => photoId(x) === args.data.id);
	if (i <= 0) throw new Error("Photo not found");
	markFaceOk(photoId(photos[0]));
	if (!faceOkIds().includes(photoId(photos[i]))) {
		const { checkPhoto, NO_FACE_MESSAGE } = await import("./photo-check-D2K84_IT.js");
		const v = await checkPhoto(photos[i], { needFace: true });
		if (!v.ok) throw new Error(v.reason === "adult" ? v.message ?? NO_FACE_MESSAGE : NO_FACE_MESSAGE);
		markFaceOk(photoId(photos[i]));
	}
	const oldMain = photos[0];
	const next = [
		photos[i],
		oldMain,
		...photos.filter((_, k) => k !== 0 && k !== i)
	];
	setLocalMyPhotos(next, { hide: photoId(oldMain) });
	await syncMyPhotos();
	return { ok: true };
}
/** Task 104: add a photo from the You page (max 5; adult check, held for review when unsure). */
/** BUG-079: start loading the photo models early (You page open) so a needed check is quick. */
function preloadPhotoCheck() {
	import("./photo-check-D2K84_IT.js").then((m) => m.preloadPhotoModels?.()).catch(() => {});
}
async function addMyPhoto(args) {
	const photos = myPhotoList();
	if (photos.length >= 5) throw new Error("Maximum 5 photos: 1 main photo + 4 extra.");
	const data = String(args.data.data ?? "");
	if (!data.startsWith("data:image/")) throw new Error("Not an image");
	if (photos.some((x) => photoId(x) === photoId(data))) throw new Error("You already added this photo.");
	const { checkPhoto, NO_FACE_MESSAGE } = await import("./photo-check-D2K84_IT.js");
	const needFace = photos.length === 0;
	const v = await checkPhoto(data, { needFace });
	if (!v.ok) throw new Error(v.message ?? NO_FACE_MESSAGE);
	if (needFace) markFaceOk(photoId(data));
	setLocalMyPhotos([...photos, data], v.review ? { pending: photoId(data) } : {});
	await syncMyPhotos();
	return {
		ok: true,
		review: Boolean(v.review)
	};
}
/** Task 104: delete one extra photo (the main can't be deleted; at least 3 photos stay). */
async function deleteMyPhoto(args) {
	const photos = myPhotoList();
	const i = photos.findIndex((x) => photoId(x) === args.data.id);
	if (i === 0) throw new Error("Your main photo can't be deleted. Set another photo as main first.");
	if (i < 0) throw new Error("Photo not found");
	if (photos.length <= 3) throw new Error("Keep at least 3 photos.");
	setLocalMyPhotos(photos.filter((_, k) => k !== i));
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) await removeMyPhotoReview(args.data.id).catch((e) => console.warn("photo review removal failed", e));
	await syncMyPhotos();
	return { ok: true };
}
/** Task 84: admin queue of photos held for review (this device + Firestore). */
async function getPhotoReviewQueue() {
	const local = listPhotoReviews().map((r) => ({
		key: `l:${r.userId}:${r.photoId}`,
		source: "local",
		...r
	}));
	let remote = [];
	if (isFirebaseConfigured() && getFirebaseCurrentUser()) try {
		remote = (await adminListPhotoReviews()).map((r) => ({
			key: `c:${r.id}`,
			source: "cloud",
			userId: r.uid,
			name: r.uid.slice(0, 8),
			email: "",
			photoId: r.photoId,
			data: r.data,
			main: r.main
		}));
	} catch (e) {
		console.warn("photo review queue (cloud) failed", e);
	}
	return [...local, ...remote.filter((r) => !local.some((l) => l.userId === r.userId && l.photoId === r.photoId))];
}
async function adminReviewPhotoAction(args) {
	const { key, action } = args.data;
	if (key.startsWith("l:")) {
		const [, userId, id] = key.split(":");
		return adminReviewPhoto(userId, id, action) ? { ok: true } : {
			ok: false,
			message: "Not found"
		};
	}
	const id = key.slice(2);
	const r = (await adminListPhotoReviews()).find((x) => x.id === id);
	if (!r) return {
		ok: false,
		message: "Not found"
	};
	await adminApplyPhotoReview(r, action);
	return { ok: true };
}
async function contactsUid() {
	if (!isFirebaseConfigured() || !getFirebaseCurrentUser()) return null;
	return remoteContacts().myUid().catch(() => null);
}
/** Pull my contact rows from Firestore into the local cache (no-op without Firebase). */
async function syncContactsFromRemote() {
	const me = await contactsUid();
	if (!me) return;
	const rows = await remoteContacts().list(me).catch((e) => {
		console.warn("contacts sync failed", e);
		return null;
	});
	if (!rows) return;
	for (const r of rows) putContactLink({
		...r,
		...getContactLink(r.id)?.toLabel ? { toLabel: getContactLink(r.id).toLabel } : {}
	});
	pruneRemoteContactLinks(new Set(rows.map((r) => r.id)));
}
function otherOf(l, me) {
	return me.has(l.members[0]) ? l.members[1] : l.members[0];
}
function nameFor(l, me) {
	const peer = otherOf(l, me);
	const local = getProfile(peer)?.displayName;
	if (local) return local;
	return me.has(l.from) ? l.toName ?? "Contact" : l.fromName;
}
async function getContacts() {
	await syncContactsFromRemote();
	const me = getProfile();
	const remoteMe = await contactsUid();
	const meId = new Set([me?.userId, remoteMe].filter(Boolean));
	const links = listMyContactLinks();
	const convs = listConversations();
	return {
		discoverable: isDiscoverableProfile(me),
		findable: me?.findable === true,
		searchesLeft: contactSearchesLeft(),
		perDay: 20,
		contacts: links.filter((l) => l.status === "accepted").map((l) => {
			const peerId = otherOf(l, meId);
			const conv = convs.find((c) => c.peerKind === "user" && c.peerId === peerId);
			return {
				id: l.id,
				peerId,
				name: nameFor(l, meId),
				conversationId: conv?.id ?? null,
				lastBody: conv?.lastBody ?? "",
				unread: conv?.unread ?? 0
			};
		}),
		incoming: links.filter((l) => l.status === "pending" && meId.has(l.to)).map((l) => ({
			id: l.id,
			name: l.fromName
		})),
		outgoing: links.filter((l) => meId.has(l.from) && l.status !== "accepted").map((l) => ({
			id: l.id,
			status: l.status,
			label: l.toLabel ?? "Contact request"
		}))
	};
}
var NOT_FOUND = "No one found. Check the number or email: they also need \"People who have my number/email can find me\" turned on.";
/** Send a contact request to the person with this exact email or phone number. */
async function addContact(args) {
	const q = args.data.query.trim();
	const kind = contactQueryKind(q);
	if (!kind) return {
		ok: false,
		reason: "invalid",
		message: "Enter an exact email address or phone number."
	};
	const me = getProfile();
	if (!me) return {
		ok: false,
		reason: "invalid",
		message: "Finish your profile first."
	};
	if (contactSearchesLeft() <= 0) return {
		ok: false,
		reason: "limit",
		message: `You can look for 20 people a day. Try again tomorrow.`
	};
	const remoteMe = await contactsUid();
	let peerId = null;
	let via = null;
	const local = findLocalByContact(q);
	if (local) peerId = local.userId;
	else if (remoteMe) {
		via = await lookupIdFor(kind, q);
		const uid = await remoteContacts().lookup(via);
		if (uid && uid !== remoteMe) peerId = uid;
	}
	const meIds = new Set([me.userId, remoteMe].filter(Boolean));
	if (!peerId || meIds.has(peerId) || isBlockedEitherWay(peerId)) {
		useContactSearch();
		if (remoteMe) await remoteContacts().useSearch(remoteMe).catch(() => void 0);
		return {
			ok: false,
			reason: "not_found",
			message: NOT_FOUND
		};
	}
	const myId = local ? me.userId : remoteMe ?? me.userId;
	const id = contactPairId(myId, peerId);
	const existing = getContactLink(id);
	if (existing?.status === "declined" && existing.from === myId) return {
		ok: false,
		reason: "exists",
		message: "Request already sent."
	};
	if (existing?.status === "accepted") return {
		ok: false,
		reason: "exists",
		message: "You're already contacts."
	};
	if (existing?.status === "pending" && existing.from === myId) return {
		ok: false,
		reason: "exists",
		message: "Request already sent."
	};
	if (existing?.status === "declined" && existing.to === myId) await removeContact({ data: { id } });
	if (existing?.status === "pending" && existing.to === myId) return respondContact({ data: {
		id,
		accept: true
	} });
	if (!local && remoteMe && via) try {
		await remoteContacts().request(remoteMe, peerId, me.displayName, via);
	} catch (e) {
		if (e instanceof Error && e.message === "CONTACT_LIMIT") return {
			ok: false,
			reason: "limit",
			message: `You can look for 20 people a day. Try again tomorrow.`
		};
		console.warn("contact request failed", e);
		return {
			ok: false,
			reason: "error",
			message: "Couldn't send the request. Check your connection and try again."
		};
	}
	useContactSearch();
	putContactLink({
		id,
		members: [myId, peerId].sort(),
		from: myId,
		to: peerId,
		fromName: me.displayName,
		status: "pending",
		createdAt: Date.now(),
		...!local ? { remote: true } : {},
		toLabel: q
	});
	return {
		ok: true,
		message: "Request sent. You'll be contacts when they accept."
	};
}
/** Accept or decline a contact request sent to me. */
async function respondContact(args) {
	const l = getContactLink(args.data.id);
	const me = getProfile();
	if (!l || !me || l.status !== "pending") return {
		ok: false,
		reason: "not_found",
		message: "Request not found."
	};
	const remoteMe = await contactsUid();
	if (l.to !== me.userId && l.to !== remoteMe) return {
		ok: false,
		reason: "not_found",
		message: "Request not found."
	};
	if (l.remote && remoteMe) try {
		await remoteContacts().respond(remoteMe, l.id, args.data.accept, me.displayName);
	} catch (e) {
		console.warn("contact respond failed", e);
		return {
			ok: false,
			reason: "error",
			message: "Couldn't update the request. Try again."
		};
	}
	putContactLink({
		...l,
		status: args.data.accept ? "accepted" : "declined",
		...args.data.accept ? { toName: me.displayName } : {}
	});
	return {
		ok: true,
		message: args.data.accept ? "You're now contacts. Chat is free." : "Request declined."
	};
}
/** Remove a contact, or cancel / clear a request. */
async function removeContact(args) {
	const l = getContactLink(args.data.id);
	if (!l) return { ok: true };
	if (l.remote && await contactsUid()) await remoteContacts().remove(l.id).catch((e) => console.warn("contact remove failed", e));
	removeContactLinkLocal(l.id);
	return { ok: true };
}
/** Open (or create) the free chat with a contact. */
async function openContactChat(args) {
	if (!isContactWith(args.data.peerId)) return {
		ok: false,
		reason: "not_contact"
	};
	return {
		ok: true,
		conversationId: openLocalChat(args.data.peerId, "user", { bypassLimit: true })
	};
}
async function publishFindable(on, chosen = false) {
	const me = getProfile();
	const remoteMe = await contactsUid();
	if (!me || !remoteMe) return;
	const ids = [];
	if (contactQueryKind(me.email || "") === "email") ids.push(await lookupIdFor("email", me.email));
	if (contactQueryKind(me.phone || "") === "phone") ids.push(await lookupIdFor("phone", me.phone));
	await remoteContacts().setFindable(remoteMe, ids, on);
	await updateMyFirebaseProfile({
		findable: on,
		...chosen ? { findableChosen: true } : {}
	}).catch(() => void 0);
}
/** "People who have my number/email can find me" (Task 113: ON by default). */
async function setFindable(args) {
	markFindableChosen();
	if (!setLocalFindable(args.data.on)) return { ok: false };
	await publishFindable(args.data.on, true).catch((e) => console.warn("findable sync failed", e));
	return {
		ok: true,
		findable: args.data.on
	};
}
/** Task 66: enter (true) or leave (false) Meet new people. Off = fully hidden from strangers. */
/** vc19: the 18+ / Community rules confirm (Find friends flow). */
async function acceptCommunityRules() {
	setLocalRulesAccepted();
	return { ok: true };
}
async function setDiscoverable(args) {
	const p = setLocalDiscoverable(args.data.on);
	if (!p) return { ok: false };
	if (args.data.on) setLocalMeetIntroDone();
	if (getFirebaseCurrentUser()) await updateMyFirebaseProfile({ discoverable: args.data.on }).catch((e) => console.warn("discoverable sync failed", e));
	if (args.data.on && !p.banned && !p.isAdmin) {
		await checkWelcomeBonus();
		if (!getFounding()) await checkFounding(p);
		grantFoundingCredits();
	}
	const newFromPeople = args.data.on ? listConversations().reduce((n, c) => n + (c.peerKind === "user" && !isContactConversation(c.id) ? c.unread ?? 0 : 0), 0) : 0;
	return {
		ok: true,
		discoverable: args.data.on,
		newFromPeople
	};
}
//#endregion
export { saveProfile as $, getFirebaseProfile as $t, getContacts as A, isNativePlayBillingAvailable as At, openChat as B, maskName as Bt, deleteMyPhoto as C, unlockChatMessage as Ct, getAdminDashboard as D, PURCHASES_UNAVAILABLE as Dt, endVideoCall as E, isBackendConfigured as Et, getSampleReplyTiming as F, USER_STATUSES as Ft, refreshMyArea as G, useWordFilter as Gt, preloadPhotoCheck as H, noteAbusiveSend as Ht, heartbeatPresence as I, statusLabel as It, requestPasswordReset as J, realCallUid as Jt, removeContact as K, answerIncomingCall as Kt, listDiscover as L, defaultWordCount as Lt, getMe as M, remoteChatUid as Mt, getPhotoReviewQueue as N, remoteIsBlockedEitherWay as Nt, getChat as O, formatPackPrice as Ot, getSafetyState as P, PRESENCE as Pt, resyncAfterEmailVerified as Q, getFirebaseDb as Qt, listInbox as R, hasBadWords as Rt, convertEarnings as S, tickVideoMinute as St, dismissFoundingWelcome as T, watchRemoteInbox as Tt, purchaseCredits as U, readOverrides as Ut, openContactChat as V, maskText as Vt, rateCall as W, saveWordOverrides as Wt, resetCooldownLeft as X, watchIncomingCalls as Xt, requestWithdraw as Y, startOutgoingCall as Yt, respondContact as Z, getFirebaseCurrentUser as Zt, adminSetStarProfile as _, signUp as _t, addContact as a, CHAT_GOALS as an, setDiscoverRadius as at, blockPeer as b, syncRemoteEarnings as bt, adminBlockFromUsers as c, setFindable as ct, adminReopenSupportTicket as d, setMyStatus as dt, isFirebaseConfigured as en, saveSelfie as et, adminReplySupport as f, setPhotoShown as ft, adminSetReportStatus as g, signOutAll as gt, adminSetPayoutPaypal as h, signIn as ht, acceptCommunityRules as i, ABOUT_PRESETS as in, sendMessage as it, getLocationSettings as j, PAYOUT_PAYPAL_EMAIL as jt, getChatPeerProfile as k, isNativeApp as kt, adminCloseSupportTicket as l, setLocationSettings as lt, adminReviewSelfieAction as m, setSearchAround as mt, PACKS as n, recheckEmailVerified as nn, sendGift as nt, addMyPhoto as o, ageRange as on, setDiscoverable as ot, adminReviewPhotoAction as p, setPublicCard as pt, reportPeer as q, declineIncomingCall as qt, REPORT_REASONS as r, resendVerificationEmail as rn, sendGiftTokens as rt, adminBanUser as s, setExtraPhotosAccess as st, DEMO_NO_PAID as t, publicCleanup as tn, sendGameInviteLine as tt, adminGrantCredits as u, setMainPhoto as ut, adminSetWithdraw as v, startAudio as vt, deliverSampleReply as w, watchRemoteChat as wt, contactSupport as x, tickAudioMinute as xt, badgeChip as y, startVideo as yt, listMySupport as z, loadRemoteWords as zt };
