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

import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  type Auth,
  type User,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  deleteField,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  limit,
  orderBy,
  runTransaction,
  type Firestore,
} from "firebase/firestore";
import { ageRange, splitPublicCard, type ContactCard } from "@/lib/public-card";

/** Paste your Firebase web config here after download. */
export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyC23YnjbWUvxQ2D2VT7NEfT83gdDschefY",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "radiusmeet.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "radiusmeet",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "radiusmeet.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "501170180915",
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "1:501170180915:web:d12f5d404072cbb165a446",
};

export function isFirebaseConfigured(): boolean {
  const k = FIREBASE_CONFIG.apiKey;
  return Boolean(k && !k.startsWith("PASTE_") && k.length > 10);
}

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (!app) {
    app = getApps().length ? getApps()[0]! : initializeApp(FIREBASE_CONFIG);
  }
  return app;
}

export function getFirebaseAuth(): Auth | null {
  const a = getFirebaseApp();
  if (!a) return null;
  if (!auth) {
    // BUG-054: explicit on-device persistence (IndexedDB, then localStorage) and no popup/redirect
    // resolver, so the session survives app restarts in the Android WebView (getAuth's default
    // resolver loads an iframe that can stall auth start-up there).
    try {
      auth = initializeAuth(a, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
    } catch {
      auth = getAuth(a); // already initialised (hot reload)
    }
  }
  return auth;
}

export function getFirebaseDb(): Firestore | null {
  const a = getFirebaseApp();
  if (!a) return null;
  if (!db) db = getFirestore(a);
  return db;
}

export type FirebaseProfile = {
  userId: string;
  displayName: string;
  /** Task 105: never on the public doc (contactCard/main); old docs may still carry it. */
  age?: number;
  /** Task 105: 5-year range shown to strangers ("25–29"). */
  ageRange?: string;
  gender: string;
  seeking: string;
  bio: string;
  photoData: string | null;
  /** Task 84: id of the main photo (null while it waits for admin review). */
  photoId?: string | null;
  /** Task 105: never on the public doc (contactCard/main); old docs may still carry it. */
  area?: string;
  /** Task 37: always null (exact coordinates are never stored). */
  lat: number | null;
  lng: number | null;
  searchRadiusKm: number;
  /** Task 37: rounded ~1 km area (6-char geohash), the only location others can read. */
  geohash?: string | null;
  country?: string | null;
  hideDistance?: boolean;
  hideNearby?: boolean;
  /** Task 84b: extra photos shown to everyone (hidden by default). */
  extrasPublic?: boolean;
  /** Task 66: in Meet new people (missing = old account = on). */
  discoverable?: boolean;
  /** Task 58: can be found by exact number/email. */
  findable?: boolean;
  findableChosen?: boolean;
  /** Task 66 step 2: strangers may see the About line (missing = yes). */
  aboutPublic?: boolean;
  /** Task 66 step 2: up to 3 chat goals. */
  goals?: string[];
  hobbies?: string[];
  smoke?: string;
  drink?: string;
  photosCount?: number;
  creditsSpent?: number;
  creditsEarned?: number;
  /** ms; written every few minutes while the app is open (task 7d) */
  lastActiveAt?: number;
  /** available | looking | busy | away (task 13) */
  status?: string;
  /** Task 50: one of the first members (rules: only with a foundingMembers/{uid} row). */
  foundingMember?: boolean;
  updatedAt: number;
};

const PROFILES = "profiles";


export async function firebaseSignUp(email: string, password: string) {
  const a = getFirebaseAuth();
  if (!a) throw new Error("Firebase is not configured yet.");
  const cred = await createUserWithEmailAndPassword(a, email.trim(), password);
  // Task 31: email verification (free in Firebase Auth).
  await sendEmailVerification(cred.user).catch((e) => console.warn("verification email failed", e));
  return cred.user;
}

export async function firebaseSignIn(email: string, password: string) {
  const a = getFirebaseAuth();
  if (!a) throw new Error("Firebase is not configured yet.");
  const cred = await signInWithEmailAndPassword(a, email.trim(), password);
  return cred.user;
}

/** Task 47: password reset email (free on Spark). Throws Firebase errors (code: auth/...). */
export async function firebaseSendPasswordReset(email: string) {
  const a = getFirebaseAuth();
  if (!a) throw new Error("Firebase is not configured yet.");
  await sendPasswordResetEmail(a, email.trim());
}

export async function firebaseSignOut() {
  const a = getFirebaseAuth();
  if (!a) return;
  await fbSignOut(a);
}

export function watchFirebaseUser(cb: (user: User | null) => void) {
  const a = getFirebaseAuth();
  if (!a) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(a, cb);
}

/**
 * Task 31: does the signed-in Firebase user still need to verify the email?
 * false when Firebase is off or nobody is signed in to it (local / sandbox mode).
 */
export async function needsEmailVerification(): Promise<boolean> {
  const a = getFirebaseAuth();
  if (!a) return false;
  await a.authStateReady().catch(() => {});
  const u = a.currentUser;
  return Boolean(u && !u.emailVerified);
}

/** Re-check after the user clicked the link (reload the user from Firebase). */
export async function recheckEmailVerified(): Promise<boolean> {
  const u = getFirebaseAuth()?.currentUser;
  if (!u) return true;
  await u.reload();
  // Refresh the ID token so Firestore rules see email_verified = true right away.
  if (u.emailVerified) await u.getIdToken(true);
  return u.emailVerified;
}

export async function resendVerificationEmail(): Promise<void> {
  const u = getFirebaseAuth()?.currentUser;
  if (u && !u.emailVerified) await sendEmailVerification(u);
}

export function getFirebaseCurrentUser(): User | null {
  return getFirebaseAuth()?.currentUser ?? null;
}

/**
 * BUG-043/044: fields that must never be on the public profile (readable by every signed-in user).
 * Admin comes only from the ID token claim; email/phone live in profiles/{uid}/private/info.
 * Sent with every profile write so old docs drop them (the rules refuse a doc that still has them).
 */
function publicCleanup() {
  return {
    isAdmin: deleteField(), email: deleteField(), phone: deleteField(),
    // Task 105: exact age, birth date and area name live in contactCard/main.
    age: deleteField(), area: deleteField(), birthDate: deleteField(),
  };
}

/** Task 105: my contact card (exact age, area name, full About): read by me, my contacts, the admin. */
export async function saveMyContactCard(card: Partial<ContactCard>): Promise<void> {
  const firestore = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!firestore || !uid) return;
  await setDoc(doc(firestore, PROFILES, uid, "contactCard", "main"), { ...card, updatedAt: Date.now() }, { merge: true });
}

/** Task 105: a contact card (null when missing or not allowed: not my contact). */
export async function getFirebaseContactCard(userId: string): Promise<ContactCard | null> {
  const firestore = getFirebaseDb();
  if (!firestore) return null;
  const snap = await getDoc(doc(firestore, PROFILES, userId, "contactCard", "main")).catch(() => null);
  if (!snap?.exists()) return null;
  return { age: Number(snap.get("age") ?? 0) || 0, area: String(snap.get("area") ?? ""), bio: String(snap.get("bio") ?? "") };
}

/**
 * Task 105 migration: an old public doc still holding age / area / a private About moves them to
 * the contact card and drops them (run once per sign-in, and when a write is refused).
 */
let migratedFor: string | null = null;
export async function migrateMyPublicCard(local?: { age?: number; area?: string; bio?: string; aboutPublic?: boolean } | null, force = false): Promise<boolean> {
  const firestore = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!firestore || !uid || (!force && migratedFor === uid)) return false;
  migratedFor = uid;
  const snap = await getDoc(doc(firestore, PROFILES, uid)).catch(() => null);
  if (!snap?.exists()) return false;
  const d = snap.data() as Record<string, unknown>;
  const aboutPublic = local?.aboutPublic ?? d.aboutPublic !== false;
  const privateBio = !aboutPublic && typeof d.bio === "string" && d.bio !== "";
  const old = ["age", "area", "birthDate", "isAdmin", "email", "phone"].some((k) => k in d);
  if (!old && !privateBio && typeof d.ageRange === "string") return false;
  const age = Number(local?.age ?? d.age ?? 0) || 0;
  await saveMyContactCard({ age, area: String(local?.area ?? d.area ?? ""), bio: String(local?.bio ?? d.bio ?? "") });
  await updateDoc(doc(firestore, PROFILES, uid), {
    ...publicCleanup(),
    ageRange: age ? ageRange(age) : String(d.ageRange ?? ""),
    ...(aboutPublic ? {} : { bio: deleteField() }),
  });
  return true;
}

/** BUG-044: my owner-only contact details (profiles/{uid}/private/info). */
export async function saveFirebasePrivateInfo(info: { email: string; phone: string }): Promise<void> {
  const firestore = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!firestore || !uid) return;
  await setDoc(doc(firestore, PROFILES, uid, "private", "info"), { email: info.email, phone: info.phone, updatedAt: Date.now() });
}

/** BUG-044: owner or admin reads a user's contact details (null when missing or not allowed). */
export async function getFirebasePrivateInfo(userId: string): Promise<{ email: string; phone: string } | null> {
  const firestore = getFirebaseDb();
  if (!firestore) return null;
  const snap = await getDoc(doc(firestore, PROFILES, userId, "private", "info")).catch(() => null);
  if (!snap?.exists()) return null;
  return { email: String(snap.get("email") ?? ""), phone: String(snap.get("phone") ?? "") };
}

export { publicCleanup };

export async function saveFirebaseProfile(
  profile: Omit<FirebaseProfile, "updatedAt">,
  privateInfo?: { email: string; phone: string },
): Promise<void> {
  const firestore = getFirebaseDb();
  if (!firestore) return; // not configured — caller keeps local copy
  const ref = doc(firestore, PROFILES, profile.userId);
  const { email: _e, phone: _p, isAdmin: _a, ...rest } = profile as Omit<FirebaseProfile, "updatedAt"> & {
    email?: unknown; phone?: unknown; isAdmin?: unknown;
  };
  // Task 105: exact age, area name and a private About go to the contact card first.
  const { publicFields, card } = splitPublicCard(rest);
  await saveMyContactCard(card).catch((e) => console.warn("contact card save failed", e));
  await setDoc(
    ref,
    {
      ...publicFields,
      ...publicCleanup(),
      bio: publicFields.bio ?? deleteField(),
      // Task 37: never send exact coordinates (also clears old ones).
      lat: null,
      lng: null,
      // Avoid huge base64 photos in free tier if very large
      photoData:
        profile.photoData && profile.photoData.length > 400_000
          ? null
          : profile.photoData,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
  // Separate write: the public profile still saves if the private rules are not published yet.
  if (privateInfo) {
    await setDoc(doc(firestore, PROFILES, profile.userId, "private", "info"), {
      email: privateInfo.email,
      phone: privateInfo.phone,
      updatedAt: Date.now(),
    }).catch((e) => console.warn("private info save failed", e));
  }
}

/** Update a few fields of my existing profile doc (no-op if it doesn't exist yet). */
export async function updateMyFirebaseProfile(fields: {
  lastActiveAt?: number;
  status?: string;
  geohash?: string | null;
  country?: string | null;
  area?: string;
  hideDistance?: boolean;
  hideNearby?: boolean;
  extrasPublic?: boolean;
  discoverable?: boolean;
  findable?: boolean;
  findableChosen?: boolean;
  bio?: string;
  aboutPublic?: boolean;
  goals?: string[];
}): Promise<void> {
  const firestore = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!firestore || !uid) return;
  // Task 105: the area name goes to the contact card; a private About leaves the public doc.
  const { area, ...rest } = fields;
  if (area !== undefined || fields.bio !== undefined) {
    await saveMyContactCard({ ...(area !== undefined ? { area } : {}), ...(fields.bio !== undefined ? { bio: fields.bio } : {}) })
      .catch((e) => console.warn("contact card save failed", e));
  }
  const out: Record<string, unknown> = { ...rest, ...publicCleanup() };
  if (fields.bio !== undefined && fields.aboutPublic === false) out.bio = deleteField();
  const write = () => updateDoc(doc(firestore, PROFILES, uid), out);
  try {
    await write();
  } catch (e) {
    const code = (e as { code?: string })?.code;
    // not-found: profile not created yet (setup unfinished). Anything else: try again next heartbeat.
    if (code === "not-found") return;
    // An old doc (private About still public) is refused until it is migrated: migrate, retry once.
    if (code === "permission-denied" && (await migrateMyPublicCard(null, true).catch(() => false))) return void (await write());
    throw e;
  }
}

/**
 * Task 50: take a founding member place (server-side count, free Spark plan: a Firestore counter
 * the rules only let grow by one, together with my own foundingMembers/{uid} row).
 * Returns my member number, null when all places are taken, or throws (try again later).
 */
export async function claimFirebaseFoundingPlace(
  maxPlaces: number,
): Promise<{ n: number | null; grantCredits: boolean }> {
  const firestore = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!firestore || !uid) throw new Error("not signed in");
  const counterRef = doc(firestore, "meta", "founding");
  const mineRef = doc(firestore, "foundingMembers", uid);
  const n = await runTransaction(firestore, async (tx) => {
    const mine = await tx.get(mineRef);
    if (mine.exists()) {
      // BUG-036: the welcome credits are granted once per account (flag on the server row),
      // so a reinstall / cleared app data does not grant them again.
      if (mine.get("creditsGranted") === true) return { n: Number(mine.get("n")), grantCredits: false };
      tx.update(mineRef, { creditsGranted: true });
      return { n: Number(mine.get("n")), grantCredits: true };
    }
    const counter = await tx.get(counterRef);
    const count = counter.exists() ? Number(counter.get("count") ?? 0) : 0;
    if (count >= maxPlaces) return { n: null, grantCredits: false };
    tx.set(counterRef, { count: count + 1 });
    tx.set(mineRef, { n: count + 1, createdAt: Date.now(), creditsGranted: true });
    return { n: count + 1, grantCredits: true };
  });
  if (n.n != null) {
    // Shown to others as a badge; the rules allow it only with a foundingMembers row.
    await updateDoc(doc(firestore, PROFILES, uid), { foundingMember: true, ...publicCleanup() }).catch(() => undefined);
  }
  return n;
}

/**
 * Task 107: claim the one-time welcome bonus on the server (a welcomeBonus/{uid} row the rules
 * only let be created once). true = granted now; false = not new enough or already claimed.
 */
export async function claimFirebaseWelcomeBonus(sinceMs: number): Promise<boolean> {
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

export async function getFirebaseProfile(userId: string): Promise<FirebaseProfile | null> {
  const firestore = getFirebaseDb();
  if (!firestore) return null;
  const snap = await getDoc(doc(firestore, PROFILES, userId));
  if (!snap.exists()) return null;
  return snap.data() as FirebaseProfile;
}

/**
 * Load other users. Prefer same `area` (case-insensitive match done client-side).
 * Free tier: simple queries; we fetch a batch and filter in app.
 */
export async function listFirebaseProfilesNearby(opts: {
  myUserId: string;
  area: string;
  seeking: string;
  limitCount?: number;
}): Promise<FirebaseProfile[]> {
  const firestore = getFirebaseDb();
  if (!firestore) return [];

  // Task 66: only people in Meet new people (the rules refuse any other list query).
  const q = query(collection(firestore, PROFILES), where("discoverable", "==", true), limit(opts.limitCount ?? 80));
  const snap = await getDocs(q);
  const areaKey = opts.area.trim().toLowerCase();

  const rows: FirebaseProfile[] = [];
  snap.forEach((d) => {
    const p = d.data() as FirebaseProfile;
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
export async function listFirebaseProfilesByScope(
  scope: { kind: "near"; prefixes: string[] } | { kind: "country"; country: string } | { kind: "world" },
  limitEach = 40,
): Promise<FirebaseProfile[]> {
  const firestore = getFirebaseDb();
  if (!firestore) return [];
  const col = collection(firestore, PROFILES);
  const queries =
    scope.kind === "near"
      ? scope.prefixes.map((p) => query(col, where("discoverable", "==", true), where("geohash", ">=", p), where("geohash", "<", p + "~"), limit(limitEach)))
      : scope.kind === "country"
        ? [query(col, where("discoverable", "==", true), where("country", "==", scope.country), limit(100))]
        : [query(col, where("discoverable", "==", true), orderBy("lastActiveAt", "desc"), limit(100))];
  const snaps = await Promise.all(queries.map((q) => getDocs(q)));
  const seen = new Map<string, FirebaseProfile>();
  for (const snap of snaps) snap.forEach((d) => {
    const p = d.data() as FirebaseProfile;
    if (p?.userId) seen.set(p.userId, p);
  });
  return [...seen.values()];
}

/** Suggested Firestore rules (paste in Firebase Console → Firestore → Rules) */
export const FIRESTORE_RULES_HINT = `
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