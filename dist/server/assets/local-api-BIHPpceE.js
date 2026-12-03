import { $ as localSignUp, A as getMessages, B as listConversations, Bt as getLocationConsent, C as freeGiftsLeftToday, Ct as touchLocalPresence, D as getConversation, Dt as BATCH3, E as getBadge, Et as BADGE_INFO, F as getWallet, Ft as cityGeohash, G as listOtherLocalProfiles, Gt as nearestCity, H as listLocalCallRatings, Ht as hasSilverOrAbove, I as hiddenPeerIdsForMe, It as distanceLabel, J as listSupportThreads, Jt as snapRadius, K as listSelfieReviews, Kt as sampleDistanceKm, L as isBlockedEitherWay, Lt as findCity, M as getProfile, Mt as tokensToUsd, Nt as CITIES, O as getDailyRewardState, Ot as ECONOMY, Q as localSignOut, R as isWomanReplyFree, Rt as geohashDistanceKm, S as findUserIdByEmail, St as spendForSendText, T as freeSendsLeft, Tt as unlockMessage, U as listLocalReports, Ut as isRadiusChoice, V as listFlaggedPeople, Vt as getRoundedPosition, W as listMySupportMessages, Wt as isValidGeohash, X as listWithdrawRequests, Y as listUserStats, Z as localSignIn, _ as canPairWith, _t as setSpendListener, a as adminBlockFrom, at as refundCredits, b as createWithdrawRequest, bt as setWithdrawStatus, c as adminReplyToUser, ct as sendSupportMessage, d as adminSetStar, dt as setLocalLocationPrefs, et as markSupportReadByAdmin, f as appendMessage, ft as setLocalReportStatus, g as canCreditGiftTokensLocally, gt as setPeerBlocked, h as autoCheckWithdraws, ht as setPayoutPaypal, i as addLocalReport, it as openLocalChat, j as getPayoutPaypal, jt as isChatPaywallEnabled, k as getEligibleEarnings, kt as GIFT_PRESETS, l as adminReviewSelfie, lt as setLedgerListener, m as applyRemoteEarning, mt as setLocalUnread, n as addLocalAutoSupportReply, nt as nextPeerReplyShouldBeFree, o as adminFulfillWithdraw, ot as saveLocalProfile, p as applyRemoteConversation, pt as setLocalStatus, q as listSupportMessages, r as addLocalCallRating, rt as openLocalAutoTicket, s as adminGrantCreditsToEmail, st as saveLocalSelfie, t as addCredits, tt as mergeRemoteMessages, u as adminSetBanned, ut as setLocalAdminFlag, v as claimDailyReward, vt as setSupportTicketStatus, w as freeMessagesPerDay, wt as transferGiftTokens, x as enforceSelfieDeadlines, xt as spendCredits, y as convertEarningsToTokens, yt as setWalletFromServer, z as listBlockedPeers, zt as geohashQueryPrefixes } from "./local-store-B-Vcg-3l.js";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, increment, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";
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
	if (!auth) auth = getAuth(a);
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
async function saveFirebaseProfile(profile) {
	const firestore = getFirebaseDb();
	if (!firestore) return;
	const ref = doc(firestore, PROFILES, profile.userId);
	await setDoc(ref, {
		...profile,
		lat: null,
		lng: null,
		photoData: profile.photoData && profile.photoData.length > 4e5 ? null : profile.photoData,
		updatedAt: Date.now()
	}, { merge: true });
}
/** Update a few fields of my existing profile doc (no-op if it doesn't exist yet). */
async function updateMyFirebaseProfile(fields) {
	const firestore = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!firestore || !uid) return;
	try {
		await updateDoc(doc(firestore, PROFILES, uid), fields);
	} catch (e) {
		if (e?.code !== "not-found") throw e;
	}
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
	const q = query(collection(firestore, PROFILES), limit(opts.limitCount ?? 80));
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
	const queries = scope.kind === "near" ? scope.prefixes.map((p) => query(col, where("geohash", ">=", p), where("geohash", "<", p + "~"), limit(limitEach))) : scope.kind === "country" ? [query(col, where("country", "==", scope.country), limit(100))] : [query(col, orderBy("lastActiveAt", "desc"), limit(100))];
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
		answer: "Payments: tokens are bought through Google Play in the Android app. If you paid but the tokens did not arrive, keep the app open on Wi-Fi: the purchase is re-checked automatically and the tokens are added. Refunds for Play purchases go through Google Play."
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
		listUnconsumed: () => call("listUnconsumed", [])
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
	return isFirebaseConfigured() && true;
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
/** Legacy email admin only when the backend is off; with it on, only the custom claim counts. */
function legacyAdmin(email, phone) {
	if (isBackendConfigured()) return false;
	return isAdminEmail(email) || isAdminPhone(phone);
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
/** Create account: local always; Firebase when configured. */
async function signUp(email, password) {
	if (isFirebaseConfigured()) try {
		const user = await firebaseSignUp(email, password);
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
			error: e instanceof Error ? e.message : "Sign up failed"
		};
	}
	return localSignUp(email, password);
}
/** Sign in: Firebase when configured, else local-only. */
async function signIn(email, password) {
	if (isFirebaseConfigured()) try {
		await firebaseSignIn(email, password);
		if (!(await localSignIn(email, password)).ok) await localSignUp(email, password);
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Sign in failed"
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
async function getMe() {
	let profile = getProfile();
	if (profile && legacyAdmin(profile.email, profile.phone) && !profile.isAdmin) profile = saveLocalProfile({
		...profile,
		isAdmin: true
	});
	if (profile && isBackendConfigured()) {
		await syncFromBackend();
		profile = getProfile();
	}
	if (profile) {
		enforceSelfieDeadlines();
		profile = getProfile();
	}
	const daily = profile && !profile.banned && !isBackendConfigured() ? claimDailyReward() : null;
	if (daily?.granted) lastDailyReward = daily;
	const wallet = getWallet();
	if (!profile) return {
		profile: null,
		wallet: {
			credits: wallet.credits,
			free_texts: wallet.freeTexts,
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
			selfie_warn_at: profile.selfieWarnAt ?? null
		},
		daily_reward: {
			...getDailyRewardState(),
			justGranted: lastDailyReward
		},
		needs_email_verification: await needsEmailVerification().catch(() => false),
		wallet: {
			credits: wallet.credits,
			free_texts: wallet.freeTexts,
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			credits_spent: wallet.creditsSpent ?? 0,
			credits_purchased: wallet.creditsPurchased ?? 0,
			eligible_earnings: getEligibleEarnings(profile.userId),
			eligible_usd: tokensToUsd(getEligibleEarnings(profile.userId))
		}
	};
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
	if (!d.email?.trim() || !d.phone?.trim()) throw new Error("Email and phone number are required.");
	const admin = isBackendConfigured() ? Boolean(getProfile()?.isAdmin) : legacyAdmin(d.email, d.phone);
	const local = saveLocalProfile({
		displayName: d.displayName,
		age: d.age,
		gender: d.gender,
		seeking: d.seeking,
		bio: d.bio,
		photoData: d.photos[0] ?? null,
		photos: d.photos,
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
	if (isFirebaseConfigured()) try {
		await uploadProfileToFirebase(local, admin);
	} catch (err) {
		console.warn("Firebase profile sync failed (local profile still saved):", err);
	}
	return { ok: true };
}
/** Upload my local profile to Firestore (setup, and again after the email is verified). */
async function uploadProfileToFirebase(local, admin) {
	await saveFirebaseProfile({
		userId: getFirebaseCurrentUser()?.uid ?? local.userId,
		email: local.email,
		displayName: local.displayName,
		age: local.age,
		gender: local.gender,
		seeking: local.seeking,
		bio: local.bio,
		photoData: local.photoData,
		area: local.area,
		lat: local.lat,
		lng: local.lng,
		searchRadiusKm: local.searchRadiusKm,
		geohash: local.geohash ?? null,
		country: local.country ?? null,
		hideDistance: Boolean(local.hideDistance),
		hideNearby: Boolean(local.hideNearby),
		phone: local.phone,
		hobbies: local.hobbies,
		smoke: local.smoke,
		drink: local.drink,
		photosCount: local.photos.length,
		isAdmin: admin,
		creditsSpent: 0,
		creditsEarned: 0,
		lastActiveAt: Date.now(),
		...local.status ? { status: local.status } : {},
		...admin ? {} : { badge: getBadge(local.userId).badge }
	});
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
/** Called every few minutes while the app is open: marks me active (local + Firestore). */
async function heartbeatPresence() {
	const p = touchLocalPresence();
	if (!p || !isFirebaseConfigured()) return;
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
/** Sample profiles: stable status for the ones that appear online. */
function sampleStatus(peerId) {
	if (!isSampleOnline(peerId)) return null;
	const seed = peerId.split("").reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
	return [
		"available",
		"looking",
		"looking",
		"busy"
	][Math.abs(seed) % 4];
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
	return isRadiusChoice(v) ? v : null;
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
		cities: CITIES.map((c) => c.name)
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
		country: city?.country ?? getProfile()?.country ?? null,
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
		radiusKm: 50,
		radius: 50,
		onlineCount: 0,
		offlineCount: 0,
		hasLocation: false,
		canWorldwide: false,
		suggestWiden: false,
		country: null
	};
	const meOrNull = getProfile();
	if (!meOrNull) return empty;
	const me = meOrNull;
	const canWorldwide = canUseWorldwide();
	let radius = args?.data?.radius ?? readRadiusChoice() ?? snapRadius(me.searchRadiusKm);
	if (!isRadiusChoice(radius)) radius = 50;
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
	if (isFirebaseConfigured() && (myArea || centre.geohash || radius === "world")) try {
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
			if ((p.email || "").toLowerCase() === (me.email || "").toLowerCase()) continue;
			if (!genderMatches(p.gender) || hidden.has(p.userId) || p.banned) continue;
			const place = placeOf(p);
			if (!place) continue;
			live.push({
				id: p.userId,
				kind: "user",
				online: isOnlineAt(p.lastActiveAt),
				lastActiveAt: p.lastActiveAt ?? 0,
				status: isUserStatus(p.status) ? p.status : null,
				name: p.displayName,
				age: p.age,
				gender: p.gender,
				bio: p.bio,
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
				star: Boolean(p.star)
			});
		}
	} catch (err) {
		console.warn("Firebase discover failed:", err);
	}
	const localOthers = [];
	for (const p of listOtherLocalProfiles()) {
		if (!genderMatches(p.gender) || hidden.has(p.userId) || p.banned) continue;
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
			bio: p.bio,
			hue: 200,
			tagline: p.isAdmin ? "Admin" : "On this device",
			photo: p.photoData ?? p.photos?.[0] ?? null,
			area: p.area || myArea || "Nearby",
			distanceLabel: place.label ?? (place.km == null && !p.hideDistance ? "Same device" : null),
			distanceKm: place.km,
			badge: p.isAdmin ? null : getBadge(p.userId).badge,
			star: Boolean(p.star)
		});
	}
	const seed = normalizeArea(myArea).split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
	const samples = [...DUMMY_PROFILES.filter((s) => genderMatches(s.gender))].sort((a, b) => {
		return (a.id.charCodeAt(2) * 17 + seed) % 997 - (b.id.charCodeAt(2) * 17 + seed) % 997;
	}).slice(0, 20).map((s) => ({
		s,
		km: sampleDistanceKm(s.id)
	})).filter(({ km }) => typeof radius !== "number" || km <= radius).map(({ s, km }) => ({
		id: s.id,
		kind: "sample",
		online: isSampleOnline(s.id),
		lastActiveAt: 0,
		status: sampleStatus(s.id),
		name: s.display_name,
		age: s.age,
		gender: s.gender,
		bio: s.bio,
		hue: s.hue,
		tagline: s.tagline,
		photo: null,
		area: myArea || "Nearby",
		distanceLabel: distanceLabel(km),
		distanceKm: km,
		badge: null,
		star: false
	}));
	const rank = (p) => p.star ? 2 : p.badge === "diamond" ? 1 : 0;
	const byActivity = (a, b) => rank(b) - rank(a) || b.lastActiveAt - a.lastActiveAt;
	const members = [...live, ...localOthers];
	const onlineMembers = members.filter((p) => p.online).sort(byActivity);
	const offlineMembers = members.filter((p) => !p.online).sort(byActivity);
	const onlineSamples = samples.filter((p) => p.online);
	const offlineSamples = samples.filter((p) => !p.online);
	const people = [
		...onlineMembers,
		...onlineSamples,
		...offlineMembers,
		...offlineSamples
	];
	return {
		people,
		area: myArea,
		radiusKm,
		radius,
		onlineCount: onlineMembers.length + onlineSamples.length,
		offlineCount: offlineMembers.length + offlineSamples.length,
		hasLocation: Boolean(centre.geohash),
		canWorldwide,
		suggestWiden: typeof radius === "number" && radius < 25 && people.length < 5,
		country: myCountry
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
	return canPairWith(await peerGender(peerId, peerKind));
}
async function listInbox() {
	const wallet = getWallet();
	const profile = getProfile();
	const paywallTeaser = isChatPaywallEnabled() && !wallet.hasPlan && !profile?.isAdmin;
	const convs = listConversations();
	const presence = new Map(await Promise.all(convs.filter((c) => c.peerKind === "user").map(async (c) => [c.peerId, await memberPresence(c.peerId)])));
	return {
		conversations: convs.map((c) => {
			let peerName = "Chat";
			let peerAge = null;
			let peerOnline = false;
			if (c.peerKind === "sample") {
				const s = DUMMY_PROFILES.find((d) => d.id === c.peerId);
				if (s) {
					peerName = s.display_name;
					peerAge = s.age;
					peerOnline = isSampleOnline(c.peerId);
				} else peerName = "Nearby";
			} else {
				const p = getProfile(c.peerId);
				peerName = p?.displayName ?? "Member";
				peerAge = p?.age ?? null;
				peerOnline = presence.get(c.peerId)?.online ?? false;
			}
			return {
				id: c.id,
				peer_id: c.peerId,
				peer_kind: c.peerKind,
				peer_name: peerName,
				peer_age: peerAge,
				peer_online: peerOnline,
				last_body: paywallTeaser && c.lastBody ? "New message — unlock to read" : c.lastBody,
				last_at: c.lastAt,
				locked_preview: paywallTeaser && Boolean(c.lastBody),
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
				online: timing.online,
				status: sampleStatus(conv.peerId)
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
			photo: p?.photoData ?? p?.photos?.[0] ?? null,
			sample: false,
			online: pres.online,
			status: pres.status,
			...p ? {
				badge: p.isAdmin ? null : getBadge(p.userId).badge,
				star: Boolean(p.star)
			} : {}
		};
	}
	const wallet = getWallet();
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
		messages,
		wallet: {
			credits: wallet.credits,
			free_texts: freeSendsLeft(conv.id),
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			free_sends_left: freeSendsLeft(conv.id),
			free_reads_per_chat: ECONOMY.freeReadsPerChat,
			free_sends_per_day: freeMessagesPerDay(),
			free_gifts_left: freeGiftsLeftToday(),
			free_chats_max: ECONOMY.freeChatsOnSignup,
			chat_paywall: isChatPaywallEnabled(),
			woman_reply_free: isWomanReplyFree(conv.id),
			can_gift_tokens: conv.peerKind === "user" && getProfile()?.gender !== "woman" && !isBackendConfigured() && canCreditGiftTokensLocally(conv.id)
		},
		costs: {
			unlockMessage: ECONOMY.unlockMessageCredits,
			unlockGift: ECONOMY.unlockGiftCredits,
			unlockPhoto: ECONOMY.unlockPhotoCredits,
			sendGift: ECONOMY.sendGiftCredits,
			sendMessage: ECONOMY.sendMessageCredits,
			videoPerMinute: ECONOMY.videoCreditsPerMinute,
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
async function getSafetyState(args) {
	const conv = getConversation(args.data.conversationId);
	if (!conv) return {
		blockedByMe: false,
		blocked: false
	};
	const blockedByMe = listBlockedPeers().includes(conv.peerId);
	return {
		blockedByMe,
		blocked: blockedByMe || await isConversationBlocked(conv.id)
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
	const spend = spendForSendText(args.data.conversationId);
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
		...remoteId ? { remoteId } : {}
	});
	if (remoteError) noteUndelivered(args.data.conversationId, remoteError);
	const willReply = getConversation(args.data.conversationId)?.peerKind === "sample";
	return {
		ok: true,
		willReply: Boolean(willReply),
		freeSendsLeft: spend.freeLeft
	};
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
async function sendGift(args) {
	const gift = GIFT_PRESETS.find((g) => g.id === args.data.giftId);
	if (!gift) return {
		ok: false,
		reason: "error",
		message: "Unknown gift"
	};
	if (await isConversationBlocked(args.data.conversationId)) return {
		ok: false,
		reason: "blocked"
	};
	const freeGift = freeGiftsLeftToday() > 0;
	if (!freeGift) {
		if (!spendCredits(ECONOMY.sendGiftCredits, {
			reason: "gift",
			ref: args.data.conversationId,
			conversationId: args.data.conversationId,
			kind: "gift"
		}).ok) return {
			ok: false,
			reason: "paywall"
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
	const callRef = `${conversationId}:${Date.now()}`;
	if (me?.isAdmin) {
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
			message: "Admin — free call."
		};
	}
	const connectFee = rates.connect;
	if (wallet.credits < connectFee) return {
		ok: false,
		reason: "paywall",
		credits: wallet.credits,
		message: `Need ${connectFee} credits to place a ${rates.label}.`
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
		message: `Call placed · ${connectFee} credits. Ringing…`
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
	if (getProfile()?.isAdmin) return {
		ok: true,
		creatorShareCredits: 0,
		creditsCharged: 0
	};
	const cost = callRates(kind).perMinute;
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
	const plural = (n) => `${n} credit${n === 1 ? "" : "s"}`;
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
		message: "Buy credits in the RadiusMeet Android app (Google Play).",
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
			message: "Payment received. Your credits will be added automatically as soon as Google confirms it.",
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
			message: "Payment received; sign in to add your credits.",
			wallet: null
		};
	}
	addCredits(result.creditsGranted);
	if (result.source === "play" && result.purchaseToken) await consumeNativePurchase(result.purchaseToken);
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
				message: `Reward request sent to admin (${r.request.amountCredits} points). Payment or credit reward is released only after admin approval — not automatic.`,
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
	const res = createWithdrawRequest(payout);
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
			withdrawRequests: shared.withdrawRequests,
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
		withdrawRequests: listWithdrawRequests(),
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
			message: `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} credits. New balance: ${r.credits}`,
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
		message: `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} credits. New balance: ${res.credits}`,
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
//#endregion
export { tickAudioMinute as $, openChat as A, saveSelfie as B, getMe as C, listDiscover as D, heartbeatPresence as E, requestPasswordReset as F, setLocationSettings as G, sendGiftTokens as H, requestWithdraw as I, signOutAll as J, setMyStatus as K, resetCooldownLeft as L, rateCall as M, refreshMyArea as N, listInbox as O, reportPeer as P, syncRemoteEarnings as Q, resyncAfterEmailVerified as R, getLocationSettings as S, getSampleReplyTiming as T, sendMessage as U, sendGift as V, setDiscoverRadius as W, startAudio as X, signUp as Y, startVideo as Z, convertEarnings as _, watchIncomingCalls as _t, adminCloseSupportTicket as a, PURCHASES_UNAVAILABLE as at, getAdminDashboard as b, resendVerificationEmail as bt, adminReplySupport as c, PAYOUT_PAYPAL_EMAIL as ct, adminSetReportStatus as d, USER_STATUSES as dt, tickVideoMinute as et, adminSetStarProfile as f, statusLabel as ft, contactSupport as g, startOutgoingCall as gt, blockPeer as h, realCallUid as ht, adminBlockFromUsers as i, isBackendConfigured as it, purchaseCredits as j, listMySupport as k, adminReviewSelfieAction as l, remoteIsBlockedEitherWay as lt, badgeChip as m, declineIncomingCall as mt, REPORT_REASONS as n, watchRemoteChat as nt, adminGrantCredits as o, isNativeApp as ot, adminSetWithdraw as p, answerIncomingCall as pt, signIn as q, adminBanUser as r, watchRemoteInbox as rt, adminReopenSupportTicket as s, isNativePlayBillingAvailable as st, PACKS as t, unlockChatMessage as tt, adminSetPayoutPaypal as u, PRESENCE as ut, deliverSampleReply as v, isFirebaseConfigured as vt, getSafetyState as w, getChat as x, endVideoCall as y, recheckEmailVerified as yt, saveProfile as z };
