/**
 * Task 44: bad-word filter. Words are hidden as "####" ON DISPLAY only; stored text never changes
 * (reports and the admin need the original).
 *
 * List = default data (default-words.json) + admin extras - admin "allowed" words.
 * Admin edits live in Firestore config/badWords { add: string[], allow: string[], updatedAt }
 * (readable by signed-in users, writable only by the admin). A copy is cached in localStorage so
 * the filter also works offline and in the local (no-backend) mode.
 */
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import defaults from "./default-words.json";

export const MASK = "####";
const CACHE_KEY = "rm_badwords_v1";
const ABUSE_KEY = "rm_abuse_sends_v1";
/** After this many sends with hidden words, the sender sees a warning (no auto-ban). */
export const ABUSE_WARN_AT = 3;

export type WordOverrides = { add: string[]; allow: string[]; updatedAt: number };

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", $: "s", "!": "i", "|": "i", "+": "t" };
const ENDINGS = ["", "s", "es", "z", "er", "ers", "ing", "in", "ed", "y", "ey", "e", "a", "i", "o", "iya", "ya", "on", "pan"];
const SHORT_STEM_ENDINGS = new Set(["s", "es", "er", "ers", "ing", "in", "ed"]);

/** Lowercase, leetspeak to letters, drop * . _ - inside a word, fold repeated letters (fuuuck -> fuck). */
export function normalizeWord(raw: string): string {
  let s = raw.toLowerCase().normalize("NFC");
  s = Array.from(s, (ch) => LEET[ch] ?? ch).join("");
  s = s.replace(/[*._\-]/g, "");
  return s.replace(/(.)\1+/gu, "$1");
}

type Compiled = { set: Set<string>; allow: Set<string> };
let compiled: Compiled | null = null;
let compiledFor = "";

function defaultList(): string[] {
  return [...defaults.en, ...defaults.hi];
}

export function readOverrides(): WordOverrides {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(CACHE_KEY);
    if (raw) {
      const o = JSON.parse(raw) as Partial<WordOverrides>;
      return { add: Array.isArray(o.add) ? o.add.map(String) : [], allow: Array.isArray(o.allow) ? o.allow.map(String) : [], updatedAt: Number(o.updatedAt) || 0 };
    }
  } catch {
    /* ignore */
  }
  return { add: [], allow: [], updatedAt: 0 };
}

function writeCache(o: WordOverrides) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
  compiled = null;
  for (const l of listeners) l();
}

function getCompiled(): Compiled {
  const o = readOverrides();
  const key = JSON.stringify(o);
  if (compiled && compiledFor === key) return compiled;
  const allow = new Set(o.allow.map(normalizeWord).filter(Boolean));
  const set = new Set([...defaultList(), ...o.add].map(normalizeWord).filter((w) => w && !allow.has(w)));
  compiled = { set, allow };
  compiledFor = key;
  return compiled;
}

function isBad(token: string, c: Compiled): boolean {
  const n = normalizeWord(token);
  if (!n || c.allow.has(n)) return false;
  if (c.set.has(n)) return true;
  // Common endings: "fucks", "chutiye", "bitchy". Short stems only take English verb endings, so
  // everyday words like "ganda" (dirty) or "chhuti" (holiday) are not hidden.
  for (const end of ENDINGS) {
    if (!end || !n.endsWith(end)) continue;
    const stem = n.slice(0, n.length - end.length);
    const ok = stem.length >= 5 || (stem.length >= 3 && SHORT_STEM_ENDINGS.has(end) && (end !== "s" && end !== "es" ? true : stem.length >= 4));
    if (ok && c.set.has(stem)) return true;
  }
  return false;
}

// A "word": letters (any script, incl. Devanagari marks), digits and leetspeak symbols.
const TOKEN = /[\p{L}\p{M}\p{N}@$!*|+]+(?:[._\-][\p{L}\p{M}\p{N}@$!*|+]+)*/gu;

export type Masked = { text: string; hidden: number };

/** Replace each bad word with ####. Never use the result for storage. */
export function maskText(text: string | null | undefined): Masked {
  if (!text) return { text: text ?? "", hidden: 0 };
  const c = getCompiled();
  let hidden = 0;
  const out = text.replace(TOKEN, (tok) => {
    // Keep pure numbers (prices, ages) and trailing "!" out of it.
    const core = tok.replace(/!+$/, "");
    if (!/[\p{L}]/u.test(normalizeWord(core))) return tok;
    if (isBad(core, c)) {
      hidden++;
      return MASK + tok.slice(core.length);
    }
    return tok;
  });
  return { text: out, hidden };
}

export function hasBadWords(text: string): boolean {
  return maskText(text).hidden > 0;
}

export function maskName(name: string | null | undefined): string {
  return maskText(name ?? "").text;
}

// ---------- repeat abuse (sender side, this device) ----------
export function abuseCount(): number {
  try {
    return Number(localStorage.getItem(ABUSE_KEY)) || 0;
  } catch {
    return 0;
  }
}
/** Call after a message with hidden words was sent. Returns the new count. */
export function noteAbusiveSend(): number {
  const n = abuseCount() + 1;
  try {
    localStorage.setItem(ABUSE_KEY, String(n));
  } catch {
    /* ignore */
  }
  return n;
}

// ---------- admin-editable list (Firestore config/badWords) ----------
const listeners = new Set<() => void>();
let remoteLoaded = false;

export async function loadRemoteWords(force = false): Promise<void> {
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
      updatedAt: Number(x.updatedAt) || 0,
    });
  } catch {
    /* signed out or offline: keep the cache */
  }
}

function cleanList(words: string[]): string[] {
  return Array.from(new Set(words.map((w) => w.trim().toLowerCase()).filter((w) => w && w.length <= 40))).slice(0, 1000);
}

/** Admin only (rules enforce it). Saves locally, then to Firestore when the backend is on. */
export async function saveWordOverrides(add: string[], allow: string[]): Promise<{ ok: boolean; message: string }> {
  const o: WordOverrides = { add: cleanList(add), allow: cleanList(allow), updatedAt: Date.now() };
  writeCache(o);
  const db = getFirebaseDb();
  if (!db) return { ok: true, message: "Word list saved on this device" };
  try {
    await setDoc(doc(db, "config", "badWords"), o);
    return { ok: true, message: "Word list saved for everyone" };
  } catch (e) {
    return { ok: false, message: `Saved on this device only: ${(e as Error).message}` };
  }
}

export function defaultWordCount(): number {
  return defaultList().length;
}

/** Re-render when the word list changes; loads the admin list once. */
export function useWordFilter() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const l = () => setTick((t) => t + 1);
    listeners.add(l);
    void loadRemoteWords();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return { mask: maskText, maskName };
}
