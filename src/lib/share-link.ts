/**
 * Task 46: share my profile as a link / QR code.
 *
 * - Link: `${SHARE_BASE_URL}/p/<code>`; the code is random (10 chars), never the user id.
 * - Women: sharing is OFF until they turn it on. Men/others: on by default.
 * - "Reset link" makes a new code; the old link stops working at once.
 * - Opening a link shows name, photos, bio and hobbies only: no distance, area, age or contacts.
 * - Backend on: Firestore `shareLinks/{code}` = { uid, createdAt } and `profiles/{uid}.shareCode`.
 *   Otherwise (local mode / tests): kept on this device.
 * - Not installed: the web page sends people to Play with `referrer=share%3D<code>`; the Android
 *   bridge (ShareLinkBridge.java) reads the Play Install Referrer and hands the code to the app,
 *   which opens the profile after sign-up (see consumePendingShare).
 */
import { deleteDoc, doc, getDoc, writeBatch } from "firebase/firestore";
import { publicCleanup, getFirebaseCurrentUser, getFirebaseDb, getFirebaseProfile, isFirebaseConfigured } from "@/lib/firebase";
import { getProfile, getSessionUserId } from "@/lib/local-store";

export const SHARE_BASE_URL = (
  (import.meta.env.VITE_SHARE_BASE_URL as string | undefined) || "https://radiusmeet.web.app"
).replace(/\/$/, "");
export const ANDROID_PACKAGE = "app.radiusmeet.android";
export const CODE_RE = /^[A-Za-z0-9]{10}$/;

const LINKS_KEY = "rm_share_links_v1"; // { [code]: uid } (device copy)
const SETTINGS_KEY = "rm_share_settings_v1"; // { [uid]: { enabled, code } }
const PENDING_KEY = "rm_pending_share_code";

type Settings = { enabled: boolean; code: string | null };

function readJson<T>(key: string, fallback: T): T {
  if (typeof localStorage === "undefined") return fallback;
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return fallback;
  }
}
function writeJson(key: string, v: unknown) {
  if (typeof localStorage !== "undefined") localStorage.setItem(key, JSON.stringify(v));
}

/** 10 random letters/digits (crypto). Without look-alikes 0/O/1/l/I to read it out loud. */
export function newShareCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}

export function shareUrlFor(code: string) {
  return `${SHARE_BASE_URL}/p/${code}`;
}

export function playStoreUrlFor(code: string) {
  return `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}&referrer=${encodeURIComponent(`share=${code}`)}`;
}

/** A code from a scanned QR / pasted text: a full link, radiusmeet://p/<code>, a referrer, or the bare code. */
export function parseShareCode(text: string | null | undefined): string | null {
  if (!text) return null;
  const t = text.trim();
  if (CODE_RE.test(t)) return t;
  const m = t.match(/(?:\/p\/|share=|share%3D)([A-Za-z0-9]{10})(?![A-Za-z0-9])/i);
  return m ? m[1] : null;
}

function remoteOn() {
  return isFirebaseConfigured() && Boolean(getFirebaseCurrentUser());
}
function myUid(): string | null {
  return getFirebaseCurrentUser()?.uid ?? getSessionUserId();
}

function settingsFor(uid: string): Settings {
  const all = readJson<Record<string, Settings>>(SETTINGS_KEY, {});
  if (all[uid]) return all[uid];
  const me = getProfile(uid) ?? getProfile();
  return { enabled: me?.gender !== "woman", code: null };
}
function saveSettings(uid: string, s: Settings) {
  const all = readJson<Record<string, Settings>>(SETTINGS_KEY, {});
  all[uid] = s;
  writeJson(SETTINGS_KEY, all);
}

/** Publish `code` for me (removing `old`), or unpublish when code is null. */
async function publish(uid: string, code: string | null, old: string | null) {
  const links = readJson<Record<string, string>>(LINKS_KEY, {});
  if (old) delete links[old];
  if (code) links[code] = uid;
  writeJson(LINKS_KEY, links);
  if (!remoteOn()) return;
  const db = getFirebaseDb();
  const fbUid = getFirebaseCurrentUser()?.uid;
  if (!db || !fbUid) return;
  const b = writeBatch(db);
  if (code) b.set(doc(db, "shareLinks", code), { uid: fbUid, createdAt: Date.now() });
  b.set(doc(db, "profiles", fbUid), { shareCode: code, ...publicCleanup() }, { merge: true });
  await b.commit();
  if (old && old !== code) await deleteDoc(doc(db, "shareLinks", old)).catch((e) => console.warn("old share link not removed", e));
}

export type ShareState = { enabled: boolean; code: string | null; url: string | null; womanDefaultOff: boolean };

/** My share settings; creates the first code when sharing is on (men by default). */
export async function getMyShare(): Promise<ShareState> {
  const uid = myUid();
  if (!uid) return { enabled: false, code: null, url: null, womanDefaultOff: false };
  const s = settingsFor(uid);
  if (s.enabled && !s.code) {
    s.code = newShareCode();
    await publish(uid, s.code, null);
    saveSettings(uid, s);
  }
  return {
    enabled: s.enabled,
    code: s.enabled ? s.code : null,
    url: s.enabled && s.code ? shareUrlFor(s.code) : null,
    womanDefaultOff: (getProfile(uid) ?? getProfile())?.gender === "woman",
  };
}

export async function setShareEnabled(enabled: boolean): Promise<ShareState> {
  const uid = myUid();
  if (!uid) throw new Error("Sign in first.");
  const s = settingsFor(uid);
  if (enabled) {
    const code = s.code ?? newShareCode();
    await publish(uid, code, null);
    saveSettings(uid, { enabled: true, code });
  } else {
    await publish(uid, null, s.code);
    saveSettings(uid, { enabled: false, code: s.code });
  }
  return getMyShare();
}

/** New random code; the old link stops working. */
export async function resetShareLink(): Promise<ShareState> {
  const uid = myUid();
  if (!uid) throw new Error("Sign in first.");
  const s = settingsFor(uid);
  const code = newShareCode();
  await publish(uid, code, s.code);
  saveSettings(uid, { enabled: true, code });
  return getMyShare();
}

/** What a link shows. Never distance, area, age, email or phone. */
export type SharedProfile = {
  userId: string;
  name: string;
  photos: string[];
  bio: string;
  hobbies: string[];
  isMe: boolean;
};

export async function resolveShareCode(code: string): Promise<SharedProfile | null> {
  if (!CODE_RE.test(code)) return null;
  const me = myUid();
  const localUid = readJson<Record<string, string>>(LINKS_KEY, {})[code];
  if (localUid) {
    const p = getProfile(localUid);
    const s = settingsFor(localUid);
    if (p && s.enabled && s.code === code) {
      return {
        userId: p.userId,
        name: p.displayName,
        photos: p.photos?.length ? p.photos : p.photoData ? [p.photoData] : [],
        bio: p.bio,
        hobbies: p.hobbies ?? [],
        isMe: p.userId === me,
      };
    }
  }
  if (!remoteOn()) return null;
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, "shareLinks", code));
  const uid = snap.exists() ? (snap.data().uid as string) : null;
  if (!uid) return null;
  const p = (await getFirebaseProfile(uid)) as (Record<string, any> | null);
  if (!p || p.shareCode !== code || p.banned) return null;
  return {
    userId: uid,
    name: String(p.displayName ?? ""),
    photos: p.photoData ? [p.photoData] : [],
    bio: String(p.bio ?? ""),
    hobbies: Array.isArray(p.hobbies) ? p.hobbies : [],
    isMe: uid === getFirebaseCurrentUser()?.uid,
  };
}

// ---------- opening a link before sign-in / after install ----------

export function rememberPendingShare(code: string) {
  if (CODE_RE.test(code) && typeof localStorage !== "undefined") localStorage.setItem(PENDING_KEY, code);
}
export function peekPendingShare(): string | null {
  return typeof localStorage === "undefined" ? null : localStorage.getItem(PENDING_KEY);
}
export function clearPendingShare() {
  if (typeof localStorage !== "undefined") localStorage.removeItem(PENDING_KEY);
}

type NativeShare = {
  takeLaunchCode?: () => string;
  takeReferrerCode?: () => string;
  shareText?: (text: string) => void;
  saveImage?: (base64Png: string, name: string) => string;
};
function native(): NativeShare | null {
  return typeof window !== "undefined" ? ((window as any).RadiusMeetShareNative ?? null) : null;
}

/** Codes from an app link / radiusmeet:// intent or the Play Install Referrer go to "pending". */
export function collectNativeShareCodes() {
  const n = native();
  if (!n) return;
  for (const take of [n.takeLaunchCode, n.takeReferrerCode]) {
    try {
      const c = parseShareCode(take?.call(n) ?? "");
      if (c) rememberPendingShare(c);
    } catch {
      /* bridge missing on old builds */
    }
  }
}

/** Android share sheet when installed, else the Web Share API, else copy to clipboard. */
export async function shareText(text: string): Promise<"native" | "web" | "copied"> {
  const n = native();
  if (n?.shareText) {
    n.shareText(text);
    return "native";
  }
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ text });
      return "web";
    } catch {
      /* cancelled or unsupported: copy instead */
    }
  }
  await navigator.clipboard?.writeText(text).catch(() => {});
  return "copied";
}

/** Save a PNG data URL: Pictures/RadiusMeet on Android, a download in the browser. */
export function saveQrImage(dataUrl: string, name: string): string {
  const n = native();
  if (n?.saveImage) return n.saveImage(dataUrl.replace(/^data:image\/png;base64,/, ""), name);
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return "Saved to downloads.";
}
