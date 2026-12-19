import { C as contactPairId, Mt as normalizeEmail, Nt as normalizePhone, xn as utcDay } from "./local-store-BzWQ087i.js";
import { browserLocalPersistence, createUserWithEmailAndPassword, getAuth, indexedDBLocalPersistence, initializeAuth, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { getApps, initializeApp } from "firebase/app";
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
//#region src/lib/notify.ts
function notifyContact(pair, message) {
	const user = getFirebaseAuth()?.currentUser;
	if (!user) return;
	user.getIdToken().then(async (token) => {
		const response = await fetch("https://radiusmeet-notifications.radiusmeet.workers.dev/notify", {
			method: "POST",
			headers: {
				Authorization: "Bearer " + token,
				"Content-Type": "application/json"
			},
			body: JSON.stringify({
				pair,
				message
			})
		});
		if (!response.ok) console.warn("Notification unavailable", response.status);
	}).catch(() => console.warn("Notification unavailable"));
}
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
var impl = {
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
		notifyContact(contactPairId(me, to));
	},
	async respond(_me, linkId, accept, myName) {
		const db = getFirebaseDb();
		await updateDoc(doc(db, "contactLinks", linkId), {
			status: accept ? "accepted" : "declined",
			...accept ? { toName: myName.slice(0, 60) } : {},
			updatedAt: Date.now()
		});
		if (accept) notifyContact(linkId);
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
				...x.toName ? { toName: String(x.toName) } : d.get("via") === "welcome" ? { toName: "Indrjeet" } : {},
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
	return impl;
}
//#endregion
export { resendVerificationEmail as A, isFirebaseConfigured as C, needsEmailVerification as D, migrateMyPublicCard as E, CHAT_GOALS as F, ageFromRange as I, ageRange as L, saveFirebaseProfile as M, updateMyFirebaseProfile as N, publicCleanup as O, ABOUT_PRESETS as P, cleanAbout as R, getFirebaseProfile as S, listFirebaseProfilesNearby as T, getFirebaseAuth as _, declineIncomingCall as a, getFirebaseDb as b, watchIncomingCalls as c, claimFirebaseWelcomeBonus as d, firebaseSendPasswordReset as f, getFirebaseApp as g, firebaseSignUp as h, answerIncomingCall as i, saveFirebasePrivateInfo as j, recheckEmailVerified as k, notifyContact as l, firebaseSignOut as m, remoteContacts as n, realCallUid as o, firebaseSignIn as p, sha256Hex as r, startOutgoingCall as s, lookupIdFor as t, claimFirebaseFoundingPlace as u, getFirebaseContactCard as v, listFirebaseProfilesByScope as w, getFirebasePrivateInfo as x, getFirebaseCurrentUser as y, cleanGoals as z };
