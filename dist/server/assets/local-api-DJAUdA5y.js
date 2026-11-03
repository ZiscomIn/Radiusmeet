import { A as sendSupportMessage, C as localSignIn, D as nextPeerReplyShouldBeFree, E as markSupportReadByAdmin, F as spendForSendText, I as unlockMessage, L as ECONOMY, M as setSupportTicketStatus, N as setWithdrawStatus, O as openLocalChat, P as spendCredits, R as GIFT_PRESETS, S as listWithdrawRequests, T as localSignUp, _ as listConversations, a as adminReplyToUser, b as listSupportThreads, c as freeSendsLeft, d as getMessages, f as getPayoutPaypal, g as getWallet, i as adminGrantCreditsToEmail, j as setPayoutPaypal, k as saveLocalProfile, l as getConversation, n as addEarnings, o as appendMessage, p as getProfile, r as adminFulfillWithdraw, s as createWithdrawRequest, t as addCredits, u as getEligibleEarnings, v as listOtherLocalProfiles, w as localSignOut, x as listUserStats, y as listSupportMessages } from "./local-store-BSFYfOfE.js";
import { getApps, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, limit, query, setDoc } from "firebase/firestore";
//#region src/lib/admin.ts
/**
* Admin accounts: everything free (chat, video, gifts, unlocks).
*
* PAYMENTS (two different flows):
*
* 1) Users BUYING credits (men / payers)
*    → Google Play Billing only (Android).
*    → Money goes to YOUR bank account linked in Google Play Console
*      (not PayPal). Web is sandbox only.
*
* 2) Women WITHDRAWING earnings
*    → User requests withdraw in app → you approve in /admin
*    → You send money manually via PayPal / UPI / bank to HER details
*    → PAYOUT_PAYPAL_EMAIL is YOUR account (optional note of where you
*      pay FROM, or your business PayPal). Edit on /admin too.
*/
var ADMIN_EMAILS = [
	"admin@radiusmeet.app",
	"admin@radiusmeet.local",
	"mstrinderjeet@gmail.com",
	"misterinderjeet@gmail.com"
].map((e) => e.toLowerCase());
var ADMIN_PHONES = [].map((p) => p.replace(/\s+/g, ""));
/** Your business PayPal (manual woman payouts / records). Not used for Play purchases. */
var PAYOUT_PAYPAL_EMAIL = "mstrinderjeet@gmail.com";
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
/** Detect Capacitor / Android Play Billing bridge if you inject one later */
function getNativeBilling() {
	if (typeof window === "undefined") return null;
	return window.RadiusMeetBilling ?? null;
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
			purchaseToken: result.purchaseToken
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
	return {
		ok: true,
		packId: pack.id,
		creditsGranted: pack.credits,
		source: "sandbox"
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
	return (await createUserWithEmailAndPassword(a, email.trim(), password)).user;
}
async function firebaseSignIn(email, password) {
	const a = getFirebaseAuth();
	if (!a) throw new Error("Firebase is not configured yet.");
	return (await signInWithEmailAndPassword(a, email.trim(), password)).user;
}
async function firebaseSignOut() {
	const a = getFirebaseAuth();
	if (!a) return;
	await signOut(a);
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
		photoData: profile.photoData && profile.photoData.length > 4e5 ? null : profile.photoData,
		updatedAt: Date.now()
	}, { merge: true });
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
//#region src/lib/local-api.ts
/**
* Client API for routes.
* - Always keeps a local copy on the phone (works offline / before Firebase is hooked up).
* - When Firebase config is filled in, also syncs profiles and loads live users.
*/
/** Create account: local always; Firebase when configured. */
async function signUp(email, password) {
	if (isFirebaseConfigured()) try {
		const user = await firebaseSignUp(email, password);
		if (!localSignUp(email, password).ok) {
			if (!localSignIn(email, password).ok) {
				const forced = localSignUp(`${user.uid}@firebase.local`, password);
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
		if (!localSignIn(email, password).ok) localSignUp(email, password);
		return { ok: true };
	} catch (e) {
		return {
			ok: false,
			error: e instanceof Error ? e.message : "Sign in failed"
		};
	}
	return localSignIn(email, password);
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
	const wallet = getWallet();
	if (profile && (isAdminEmail(profile.email) || isAdminPhone(profile.phone)) && !profile.isAdmin) profile = saveLocalProfile({
		...profile,
		isAdmin: true
	});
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
			is_admin: Boolean(profile.isAdmin) || isAdminEmail(profile.email) || isAdminPhone(profile.phone)
		},
		wallet: {
			credits: wallet.credits,
			free_texts: wallet.freeTexts,
			has_plan: wallet.hasPlan,
			earnings: wallet.earnings,
			credits_spent: wallet.creditsSpent ?? 0,
			credits_purchased: wallet.creditsPurchased ?? 0,
			eligible_earnings: getEligibleEarnings(profile.userId)
		}
	};
}
async function saveProfile(args) {
	const d = args.data;
	if (!d.photos || d.photos.length < 3) throw new Error("Add at least 3 photos.");
	if (!d.email?.trim() || !d.phone?.trim()) throw new Error("Email and phone number are required.");
	const admin = isAdminEmail(d.email) || isAdminPhone(d.phone);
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
	if (isFirebaseConfigured()) {
		const userId = getFirebaseCurrentUser()?.uid ?? local.userId;
		try {
			await saveFirebaseProfile({
				userId,
				email: d.email.trim(),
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
				phone: local.phone,
				hobbies: local.hobbies,
				smoke: local.smoke,
				drink: local.drink,
				photosCount: local.photos.length,
				isAdmin: admin,
				creditsSpent: 0,
				creditsEarned: 0
			});
		} catch (err) {
			console.warn("Firebase profile sync failed (local profile still saved):", err);
		}
	}
	return { ok: true };
}
async function listDiscover() {
	const me = getProfile();
	if (!me) return {
		people: [],
		area: "",
		radiusKm: 50,
		onlineCount: 0,
		offlineCount: 0
	};
	const radiusKm = me.searchRadiusKm || 50;
	const myArea = me.area || "";
	function genderMatches(gender) {
		if (me.seeking === "everyone") return true;
		if (me.seeking === "women") return gender === "woman";
		if (me.seeking === "men") return gender === "man";
		return true;
	}
	let live = [];
	if (isFirebaseConfigured() && myArea) try {
		const fbUser = getFirebaseCurrentUser();
		const rows = await listFirebaseProfilesNearby({
			myUserId: fbUser?.uid ?? me.userId,
			area: myArea,
			seeking: me.seeking,
			limitCount: 80
		});
		const myIds = new Set([me.userId, fbUser?.uid].filter(Boolean));
		live = rows.filter((p) => p.userId && !myIds.has(p.userId)).filter((p) => (p.email || "").toLowerCase() !== (me.email || "").toLowerCase()).map((p) => ({
			id: p.userId,
			kind: "user",
			online: true,
			name: p.displayName,
			age: p.age,
			gender: p.gender,
			bio: p.bio,
			hue: 0,
			tagline: "On RadiusMeet",
			photo: p.photoData,
			area: p.area || myArea,
			distanceLabel: p.area || "Same area",
			distanceKm: null
		}));
	} catch (err) {
		console.warn("Firebase discover failed:", err);
	}
	const localOthers = listOtherLocalProfiles().filter((p) => genderMatches(p.gender)).filter((p) => {
		if (!myArea) return true;
		const a = normalizeArea(p.area || "");
		const b = normalizeArea(myArea);
		return !a || !b || a === b || a.includes(b) || b.includes(a);
	}).map((p) => ({
		id: p.userId,
		kind: "user",
		online: true,
		name: p.displayName,
		age: p.age,
		gender: p.gender,
		bio: p.bio,
		hue: 200,
		tagline: p.isAdmin ? "Admin" : "On this device",
		photo: p.photoData ?? p.photos?.[0] ?? null,
		area: p.area || myArea || "Nearby",
		distanceLabel: "Same device",
		distanceKm: null
	}));
	const seed = normalizeArea(myArea).split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
	const shuffled = [...DUMMY_PROFILES.filter((s) => genderMatches(s.gender))].sort((a, b) => {
		return (a.id.charCodeAt(2) * 17 + seed) % 997 - (b.id.charCodeAt(2) * 17 + seed) % 997;
	});
	const offlineCount = Math.min(20, shuffled.length);
	const samples = shuffled.slice(0, offlineCount).map((s, idx) => {
		const fakeKm = radiusKm <= 20 ? 1 + idx % 12 : radiusKm <= 50 ? 2 + idx * 3 % 40 : 5 + idx * 5 % 80;
		const capped = Math.min(fakeKm, Math.max(1, radiusKm - 1));
		const appearsOnline = isSampleOnline(s.id);
		return {
			id: s.id,
			kind: "sample",
			online: appearsOnline,
			name: s.display_name,
			age: s.age,
			gender: s.gender,
			bio: s.bio,
			hue: s.hue,
			tagline: s.tagline,
			photo: null,
			area: myArea || "Nearby",
			distanceLabel: `About ${capped} km away`,
			distanceKm: capped
		};
	});
	const onlineSamples = samples.filter((p) => p.online);
	const offlineSamples = samples.filter((p) => !p.online);
	return {
		people: [
			...live,
			...localOthers,
			...onlineSamples,
			...offlineSamples
		],
		area: myArea,
		radiusKm,
		onlineCount: live.length + localOthers.length + onlineSamples.length,
		offlineCount: offlineSamples.length
	};
}
async function openChat(args) {
	try {
		return {
			ok: true,
			conversationId: openLocalChat(args.data.peerId, args.data.peerKind)
		};
	} catch (e) {
		if (e instanceof Error && e.message === "CHAT_LIMIT") return {
			ok: false,
			reason: "chat_limit"
		};
		throw e;
	}
}
async function listInbox() {
	const wallet = getWallet();
	const profile = getProfile();
	return {
		conversations: listConversations().map((c) => {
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
				peerOnline = true;
			}
			return {
				id: c.id,
				peer_id: c.peerId,
				peer_kind: c.peerKind,
				peer_name: peerName,
				peer_age: peerAge,
				peer_online: peerOnline,
				last_body: c.lastBody,
				last_at: c.lastAt,
				locked_preview: false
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
				online: timing.online
			};
		}
	} else {
		const p = getProfile(conv.peerId);
		peer = {
			name: p?.displayName ?? "Member",
			age: p?.age ?? 0,
			gender: p?.gender ?? "",
			bio: p?.bio ?? "",
			hue: 200,
			photo: p?.photoData ?? p?.photos?.[0] ?? null,
			sample: false,
			online: true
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
			free_sends_per_chat: ECONOMY.freeSendsPerChat,
			free_chats_max: ECONOMY.freeChatsOnSignup
		},
		costs: {
			unlockMessage: ECONOMY.unlockMessageCredits,
			unlockGift: ECONOMY.unlockGiftCredits,
			unlockPhoto: ECONOMY.unlockPhotoCredits,
			sendGift: ECONOMY.sendGiftCredits,
			sendMessage: ECONOMY.sendMessageCredits,
			videoPerMinute: ECONOMY.videoCreditsPerMinute,
			videoFreeSeconds: ECONOMY.videoFreeSeconds
		}
	};
}
async function sendMessage(args) {
	const spend = spendForSendText(args.data.conversationId);
	if (!spend.ok) return {
		ok: false,
		reason: "paywall"
	};
	appendMessage(args.data.conversationId, {
		sender: "me",
		body: args.data.body.trim(),
		kind: "text",
		locked: false
	});
	const willReply = getConversation(args.data.conversationId)?.peerKind === "sample";
	const me = getProfile();
	if (me?.gender === "woman" && !me.isAdmin) addEarnings(ECONOMY.girlEarnOnMessageUnlock);
	return {
		ok: true,
		willReply: Boolean(willReply),
		freeSendsLeft: spend.freeLeft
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
	if (!spendCredits(ECONOMY.sendGiftCredits).ok) return {
		ok: false,
		reason: "paywall"
	};
	appendMessage(args.data.conversationId, {
		sender: "me",
		body: `${gift.emoji} ${gift.label}`,
		kind: "gift",
		payload: gift.id,
		locked: false
	});
	if (getConversation(args.data.conversationId)?.peerKind === "sample") appendMessage(args.data.conversationId, {
		sender: "peer",
		body: "Thank you 💕",
		kind: "text",
		locked: false
	});
	return { ok: true };
}
async function unlockChatMessage(args) {
	const res = unlockMessage(args.data.messageId);
	if (!res.ok) return {
		ok: false,
		reason: res.reason
	};
	return { ok: true };
}
/**
* Start video: first 10s free conceptually; charge one minute upfront after that.
* Creator share of spend is tracked as local "earnings" (for demo; real cash-out needs payout system).
*/
async function startVideo(args) {
	const wallet = getWallet();
	const me = getProfile();
	getConversation(args.data.conversationId);
	if (me?.isAdmin) return {
		ok: true,
		freeSeconds: ECONOMY.videoFreeSeconds,
		creditsPerMinute: ECONOMY.videoCreditsPerMinute,
		creatorShareCredits: 0,
		creditsCharged: 0,
		practice: true,
		ringSeconds: 8,
		message: "Admin — free call."
	};
	const connectFee = ECONOMY.videoCallStartCredits;
	if (wallet.credits < connectFee && !wallet.hasPlan) {}
	if (wallet.credits < connectFee) return {
		ok: false,
		reason: "paywall",
		credits: wallet.credits,
		message: `Need ${connectFee} credits to place a video call.`
	};
	const spent = spendCredits(connectFee);
	if (!spent.ok) return {
		ok: false,
		reason: "paywall",
		credits: spent.wallet.credits
	};
	return {
		ok: true,
		freeSeconds: ECONOMY.videoFreeSeconds,
		creditsPerMinute: ECONOMY.videoCreditsPerMinute,
		creatorShareCredits: 0,
		creditsCharged: connectFee,
		practice: true,
		ringSeconds: 8,
		message: `Call placed · ${connectFee} credits. Ringing…`
	};
}
/** End video call: post a system summary message into the chat. */
async function endVideoCall(args) {
	const secs = Math.max(0, Math.floor(args.data.durationSeconds));
	const mins = Math.floor(secs / 60);
	const rem = secs % 60;
	const dur = mins > 0 ? `${mins} min ${rem.toString().padStart(2, "0")} sec` : `${rem} sec`;
	const credits = Math.max(0, Math.floor(args.data.creditsUsed));
	const peer = args.data.peerName ? ` with ${args.data.peerName}` : "";
	const practice = Boolean(args.data.practice);
	let body;
	if (practice && credits > 0) body = `📹 No answer${peer} · rang ${dur} · ${credits} credit${credits === 1 ? "" : "s"}`;
	else if (practice) body = `📹 No answer${peer} · rang ${dur}`;
	else if (credits > 0) body = `📹 Video call ended${peer} · ${dur} · ${credits} credit${credits === 1 ? "" : "s"} used`;
	else body = `📹 Video call ended${peer} · ${dur}`;
	appendMessage(args.data.conversationId, {
		sender: "me",
		body,
		kind: "system",
		locked: false
	});
	return {
		ok: true,
		body
	};
}
/** Purchase credits via Google Play Billing (native) or sandbox (web). */
async function purchaseCredits(args) {
	const result = await purchasePack(args.data.packId);
	if (!result.ok) return {
		ok: false,
		reason: result.reason,
		message: result.message,
		wallet: null
	};
	const w = addCredits(result.creditsGranted);
	return {
		ok: true,
		source: result.source,
		purchaseToken: result.purchaseToken,
		wallet: {
			credits: w.credits,
			free_texts: w.freeTexts,
			has_plan: w.hasPlan,
			earnings: w.earnings
		}
	};
}
async function requestWithdraw() {
	const res = createWithdrawRequest();
	if (!res.ok) return {
		ok: false,
		message: res.message
	};
	return {
		ok: true,
		message: `Reward request sent to admin (${res.request.amountCredits} points). Payment or credit reward is released only after admin approval — not automatic.`,
		amountUsd: res.request.amountUsd,
		requestId: res.request.id
	};
}
async function getAdminDashboard() {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	markSupportReadByAdmin();
	const users = listUserStats();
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
		payoutPaypal: getPayoutPaypal()
	};
}
async function adminSetWithdraw(args) {
	if (!getProfile()?.isAdmin) return {
		ok: false,
		message: "Admin only"
	};
	if (args.data.status === "pending") {
		setWithdrawStatus(args.data.requestId, "pending");
		return { ok: true };
	}
	if (args.data.status === "paid" || args.data.status === "rejected" || args.data.status === "credits_rewarded") {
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
	sendSupportMessage(args.data.body.trim());
	return {
		ok: true,
		message: "Message sent to support / admin."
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
	setSupportTicketStatus(args.data.email, "open");
	return {
		ok: true,
		message: "Ticket reopened"
	};
}
//#endregion
export { PAYOUT_PAYPAL_EMAIL as A, signIn as C, unlockChatMessage as D, startVideo as E, isFirebaseConfigured as O, sendMessage as S, signUp as T, openChat as _, adminReplySupport as a, saveProfile as b, contactSupport as c, getAdminDashboard as d, getChat as f, listInbox as g, listDiscover as h, adminReopenSupportTicket as i, isNativePlayBillingAvailable as k, deliverSampleReply as l, getSampleReplyTiming as m, adminCloseSupportTicket as n, adminSetPayoutPaypal as o, getMe as p, adminGrantCredits as r, adminSetWithdraw as s, PACKS as t, endVideoCall as u, purchaseCredits as v, signOutAll as w, sendGift as x, requestWithdraw as y };
