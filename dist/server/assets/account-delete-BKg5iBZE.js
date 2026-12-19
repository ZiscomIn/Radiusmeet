import { C as isFirebaseConfigured, b as getFirebaseDb, y as getFirebaseCurrentUser } from "./contacts-remote-C-JXJlkX.js";
import { Kt as setAccountDeletionDone, U as getSessionUserId, bt as localDeleteAccount, rt as listAccountDeletions, yt as localCheckPassword } from "./local-store-BzWQ087i.js";
import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
//#region src/lib/account-delete.ts
/**
* Task 100: "Delete my account" (Google Play requirement).
*
* Online (Firebase): re-check the password, write deletionRequests/{uid} (admin list), delete what
* the rules let the owner delete (contact details, extra photos + allow list, share link, own
* blocks, profile), then the Firebase Auth user. Rules keep wallet, ledger, selfie, chats and
* reports away from the client: those are listed in `leftover` and the admin removes / anonymises
* them by hand within 30 days. Local data on this phone is removed in every mode.
*/
/** Server data the rules don't let the client delete: the admin removes these by hand. */
var SERVER_LEFTOVER = [
	"wallet",
	"ledger",
	"selfie",
	"conversations",
	"spendLedger (anonymise)",
	"photoReviews"
];
function friendly(e) {
	const code = String(e?.code || "");
	if (code === "auth/wrong-password" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials") return {
		ok: false,
		error: "Wrong password."
	};
	if (code === "auth/requires-recent-login" || code === "auth/user-mismatch" || code === "auth/user-token-expired") return {
		ok: false,
		needsRecentLogin: true,
		error: "For your safety, sign out, sign in again, then delete your account."
	};
	if (code === "auth/too-many-requests") return {
		ok: false,
		error: "Too many tries. Please wait a few minutes and try again."
	};
	if (code === "auth/network-request-failed") return {
		ok: false,
		error: "No internet. Connect and try again."
	};
	console.warn("delete account failed", e);
	return {
		ok: false,
		error: "Couldn't delete the account right now. Please try again, or send 'Delete my account' via Report a problem."
	};
}
async function deleteRemote(password) {
	const user = getFirebaseCurrentUser();
	const db = getFirebaseDb();
	if (!user || !db) return { ok: true };
	try {
		if (user.email) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
	} catch (e) {
		return friendly(e);
	}
	const uid = user.uid;
	const reqRef = doc(db, "deletionRequests", uid);
	try {
		if (!(await getDoc(reqRef).catch(() => null))?.exists()) await setDoc(reqRef, {
			uid,
			at: Date.now(),
			leftover: SERVER_LEFTOVER
		});
	} catch (e) {
		return friendly(e);
	}
	const quiet = (p) => p.catch((e) => console.warn("delete step skipped", e));
	const prof = await getDoc(doc(db, "profiles", uid)).catch(() => null);
	const shareCode = prof?.exists() ? prof.get("shareCode") : null;
	if (typeof shareCode === "string") await quiet(deleteDoc(doc(db, "shareLinks", shareCode)));
	await quiet(deleteDoc(doc(db, "profiles", uid, "private", "info")));
	await quiet(deleteDoc(doc(db, "profiles", uid, "contactCard", "main")));
	await quiet(deleteDoc(doc(db, "profiles", uid, "extras", "photos")));
	const access = await getDocs(collection(db, "profiles", uid, "extraAccess")).catch(() => null);
	for (const d of access?.docs ?? []) await quiet(deleteDoc(d.ref));
	const blocks = await getDocs(collection(db, "blocks", uid, "blocked")).catch(() => null);
	for (const d of blocks?.docs ?? []) if (d.get("by") !== "admin") await quiet(deleteDoc(d.ref));
	await quiet(deleteDoc(doc(db, "profiles", uid)));
	try {
		await deleteUser(user);
	} catch (e) {
		return friendly(e);
	}
	return { ok: true };
}
/** Delete the signed-in account (password re-check first). Signs out on success. */
async function deleteMyAccount(password) {
	if (!password) return {
		ok: false,
		error: "Enter your password."
	};
	if (!getSessionUserId()) return {
		ok: false,
		error: "You're not signed in."
	};
	const online = isFirebaseConfigured() && Boolean(getFirebaseCurrentUser());
	if (online) {
		const r = await deleteRemote(password);
		if (!r.ok) return r;
	} else if (!await localCheckPassword(password)) return {
		ok: false,
		error: "Wrong password."
	};
	localDeleteAccount(online ? SERVER_LEFTOVER : [], online ? "server" : "device");
	return { ok: true };
}
/** Admin "Deletions" list: Firestore rows (online) + rows from this device. */
async function listDeletionsForAdmin() {
	const local = listAccountDeletions().filter((d) => d.source === "device");
	const db = getFirebaseDb();
	if (!db || !getFirebaseCurrentUser()) return local;
	return [...((await getDocs(collection(db, "deletionRequests")).catch(() => null))?.docs ?? []).map((d) => ({
		id: d.id,
		userId: String(d.get("uid") ?? d.id),
		at: Number(d.get("at") ?? 0),
		source: "server",
		leftover: d.get("leftover") ?? [],
		done: Boolean(d.get("done"))
	})), ...local].sort((a, b) => b.at - a.at);
}
async function markDeletionDone(row, done) {
	if (row.source === "device") return setAccountDeletionDone(row.id, done);
	const db = getFirebaseDb();
	if (db) await updateDoc(doc(db, "deletionRequests", row.id), {
		done,
		doneAt: Date.now()
	});
}
//#endregion
export { listDeletionsForAdmin as n, markDeletionDone as r, deleteMyAccount as t };
