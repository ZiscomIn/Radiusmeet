/**
 * Task 38: "I agree" records. Stored on this phone (per account) and, when Firebase is on,
 * as an append-only row in agreements/{uid}/events (date + terms version), for the audit log.
 */
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { getFirebaseCurrentUser, getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";
import { TERMS_VERSION } from "@/lib/legal-content";

export type AgreementKind = "signup" | "purchase";
type Record_ = { version: string; at: number };
type Store = Record<string, Partial<Record<AgreementKind, Record_>>>;

const KEY = "radiusmeet.agreements.v1";

function read(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Store;
  } catch {
    return {};
  }
}

export function getAgreement(userId: string | null, kind: AgreementKind): Record_ | null {
  if (!userId) return null;
  return read()[userId]?.[kind] ?? null;
}

/** Agreed to the CURRENT terms version (a new version asks again). */
export function hasAgreed(userId: string | null, kind: AgreementKind): boolean {
  return getAgreement(userId, kind)?.version === TERMS_VERSION;
}

export function recordAgreement(userId: string | null, kind: AgreementKind): void {
  if (!userId) return;
  const at = Date.now();
  const s = read();
  s[userId] = { ...s[userId], [kind]: { version: TERMS_VERSION, at } };
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full: the Firestore row below still records it */
  }
  if (!isFirebaseConfigured()) return;
  const db = getFirebaseDb();
  const uid = getFirebaseCurrentUser()?.uid;
  if (!db || !uid) return;
  void addDoc(collection(db, "agreements", uid, "events"), { kind, version: TERMS_VERSION, at: serverTimestamp(), clientAt: at }).catch(
    (e) => console.warn("agreement audit row not saved", e),
  );
}
