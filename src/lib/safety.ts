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
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import type { CallRating, SafetyReport } from "@/lib/local-store";

export async function remoteSetBlocked(peerUid: string, blocked: boolean) {
  const db = getFirebaseDb();
  const me = await realCallUid();
  if (!db || !me) return;
  const ref = doc(db, "blocks", me, "blocked", peerUid);
  if (blocked) await setDoc(ref, { blockedAt: Date.now(), by: me, peer: peerUid });
  else await deleteDoc(ref);
}

/** True if either user blocked the other in Firestore. */
export async function remoteIsBlockedEitherWay(peerUid: string): Promise<boolean> {
  const db = getFirebaseDb();
  const me = await realCallUid();
  if (!db || !me) return false;
  const [a, b] = await Promise.all([
    getDoc(doc(db, "blocks", me, "blocked", peerUid)).catch(() => null),
    getDoc(doc(db, "blocks", peerUid, "blocked", me)).catch(() => null),
  ]);
  return Boolean(a?.exists() || b?.exists());
}

export async function remoteAddReport(r: SafetyReport) {
  const db = getFirebaseDb();
  const me = await realCallUid();
  if (!db || !me) return;
  const { id: _id, reporterId: _rid, ...rest } = r;
  await addDoc(collection(db, "reports"), { ...rest, reporterUid: me });
}

export async function remoteAddCallRating(r: CallRating) {
  const db = getFirebaseDb();
  const me = await realCallUid();
  if (!db || !me) return;
  const { id: _id, raterId: _rid, ...rest } = r;
  await addDoc(collection(db, "callRatings"), { ...rest, raterUid: me });
}

/** Admin only (rules: admin claim). */
export async function adminReadSafety(): Promise<{ reports: SafetyReport[]; ratings: CallRating[] }> {
  const db = getFirebaseDb();
  if (!db) return { reports: [], ratings: [] };
  const [rep, rat] = await Promise.all([
    getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(200))),
    getDocs(query(collection(db, "callRatings"), orderBy("createdAt", "desc"), limit(200))),
  ]);
  return {
    reports: rep.docs.map((d) => {
      const x = d.data();
      return { ...(x as Omit<SafetyReport, "id" | "reporterId">), id: d.id, reporterId: String(x.reporterUid ?? "") };
    }),
    ratings: rat.docs.map((d) => {
      const x = d.data();
      return { ...(x as Omit<CallRating, "id" | "raterId">), id: d.id, raterId: String(x.raterUid ?? "") };
    }),
  };
}

export async function adminSetRemoteReportStatus(reportId: string, status: "open" | "resolved") {
  const db = getFirebaseDb();
  if (!db) return;
  await updateDoc(doc(db, "reports", reportId), { status });
}
