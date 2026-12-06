/**
 * Task 100: "Delete my account" (Google Play requirement).
 *
 * Online (Firebase): re-check the password, write deletionRequests/{uid} (admin list), delete what
 * the rules let the owner delete (contact details, extra photos + allow list, share link, own
 * blocks, profile), then the Firebase Auth user. Rules keep wallet, ledger, selfie, chats and
 * reports away from the client: those are listed in `leftover` and the admin removes / anonymises
 * them by hand within 30 days. Local data on this phone is removed in every mode.
 */
import { EmailAuthProvider, deleteUser, reauthenticateWithCredential } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { getFirebaseCurrentUser, getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";
import {
  getSessionUserId,
  listAccountDeletions,
  localCheckPassword,
  localDeleteAccount,
  setAccountDeletionDone,
  type AccountDeletion,
} from "@/lib/local-store";

export { DELETE_KEEPS, DELETE_REMOVES } from "@/lib/legal-content";

/** Server data the rules don't let the client delete: the admin removes these by hand. */
export const SERVER_LEFTOVER = ["wallet", "ledger", "selfie", "conversations", "spendLedger (anonymise)", "photoReviews"];

export type DeleteResult = { ok: true } | { ok: false; error: string; needsRecentLogin?: boolean };

function friendly(e: unknown): DeleteResult {
  const code = String((e as { code?: string })?.code || "");
  if (code === "auth/wrong-password" || code === "auth/invalid-credential" || code === "auth/invalid-login-credentials")
    return { ok: false, error: "Wrong password." };
  if (code === "auth/requires-recent-login" || code === "auth/user-mismatch" || code === "auth/user-token-expired")
    return { ok: false, needsRecentLogin: true, error: "For your safety, sign out, sign in again, then delete your account." };
  if (code === "auth/too-many-requests") return { ok: false, error: "Too many tries. Please wait a few minutes and try again." };
  if (code === "auth/network-request-failed") return { ok: false, error: "No internet. Connect and try again." };
  console.warn("delete account failed", e);
  return { ok: false, error: "Couldn't delete the account right now. Please try again, or send 'Delete my account' via Report a problem." };
}

async function deleteRemote(password: string): Promise<DeleteResult> {
  const user = getFirebaseCurrentUser();
  const db = getFirebaseDb();
  if (!user || !db) return { ok: true }; // not signed in online: local only
  try {
    if (user.email) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } catch (e) {
    return friendly(e);
  }
  const uid = user.uid;
  const reqRef = doc(db, "deletionRequests", uid);
  try {
    const have = await getDoc(reqRef).catch(() => null);
    if (!have?.exists()) await setDoc(reqRef, { uid, at: Date.now(), leftover: SERVER_LEFTOVER });
  } catch (e) {
    return friendly(e);
  }
  const quiet = (p: Promise<unknown>) => p.catch((e) => console.warn("delete step skipped", e));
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
export async function deleteMyAccount(password: string): Promise<DeleteResult> {
  if (!password) return { ok: false, error: "Enter your password." };
  if (!getSessionUserId()) return { ok: false, error: "You're not signed in." };
  const online = isFirebaseConfigured() && Boolean(getFirebaseCurrentUser());
  if (online) {
    const r = await deleteRemote(password);
    if (!r.ok) return r;
  } else if (!(await localCheckPassword(password))) {
    return { ok: false, error: "Wrong password." };
  }
  localDeleteAccount(online ? SERVER_LEFTOVER : [], online ? "server" : "device");
  return { ok: true };
}

/** Admin "Deletions" list: Firestore rows (online) + rows from this device. */
export async function listDeletionsForAdmin(): Promise<AccountDeletion[]> {
  const local = listAccountDeletions().filter((d) => d.source === "device");
  const db = getFirebaseDb();
  if (!db || !getFirebaseCurrentUser()) return local;
  const snap = await getDocs(collection(db, "deletionRequests")).catch(() => null);
  const remote: AccountDeletion[] = (snap?.docs ?? []).map((d) => ({
    id: d.id,
    userId: String(d.get("uid") ?? d.id),
    at: Number(d.get("at") ?? 0),
    source: "server",
    leftover: (d.get("leftover") as string[] | undefined) ?? [],
    done: Boolean(d.get("done")),
  }));
  return [...remote, ...local].sort((a, b) => b.at - a.at);
}

export async function markDeletionDone(row: AccountDeletion, done: boolean): Promise<void> {
  if (row.source === "device") return setAccountDeletionDone(row.id, done);
  const db = getFirebaseDb();
  if (db) await updateDoc(doc(db, "deletionRequests", row.id), { done, doneAt: Date.now() });
}
