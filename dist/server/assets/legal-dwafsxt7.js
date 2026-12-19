import { C as isFirebaseConfigured, b as getFirebaseDb, y as getFirebaseCurrentUser } from "./contacts-remote-C-JXJlkX.js";
import { o as TERMS_VERSION } from "./legal-page-BrXClzMo.js";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
//#region src/lib/legal.ts
/**
* Task 38: "I agree" records. Stored on this phone (per account) and, when Firebase is on,
* as an append-only row in agreements/{uid}/events (date + terms version), for the audit log.
*/
var KEY = "radiusmeet.agreements.v1";
function read() {
	try {
		return JSON.parse(localStorage.getItem(KEY) || "{}");
	} catch {
		return {};
	}
}
function getAgreement(userId, kind) {
	if (!userId) return null;
	return read()[userId]?.[kind] ?? null;
}
/** Agreed to the CURRENT terms version (a new version asks again). */
function hasAgreed(userId, kind) {
	return getAgreement(userId, kind)?.version === TERMS_VERSION;
}
function recordAgreement(userId, kind) {
	if (!userId) return;
	const at = Date.now();
	const s = read();
	s[userId] = {
		...s[userId],
		[kind]: {
			version: TERMS_VERSION,
			at
		}
	};
	try {
		localStorage.setItem(KEY, JSON.stringify(s));
	} catch {}
	if (!isFirebaseConfigured()) return;
	const db = getFirebaseDb();
	const uid = getFirebaseCurrentUser()?.uid;
	if (!db || !uid) return;
	addDoc(collection(db, "agreements", uid, "events"), {
		kind,
		version: TERMS_VERSION,
		at: serverTimestamp(),
		clientAt: at
	}).catch((e) => console.warn("agreement audit row not saved", e));
}
//#endregion
export { recordAgreement as n, hasAgreed as t };
