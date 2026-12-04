/**
 * Firestore parts of batch 3 that work on the free Spark plan (no Cloud Functions):
 *
 *  spendLedger/{id}   task 24: one row per spend on a real member. Created by the spender only
 *                     (spenderUid == auth.uid); readable by spender, receiver and the admin;
 *                     never updated or deleted. The server check of these rows waits on task 30.
 *  selfies/{uid}      task 29: the live selfie; owner writes, only the admin reads.
 *
 * Only used when Firebase is configured and this device is signed in to it.
 */
import { collection, doc, getDocs, limit, query, setDoc, where } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import type { SpendEntry } from "@/lib/local-store";

export type RemoteEarning = { id: string; spenderUid: string; kind: string; tokens: number; share: number; createdAt: number };

export function batch3Remote() {
  return {
    async addLedger(e: SpendEntry) {
      const db = getFirebaseDb();
      const me = await realCallUid();
      if (!db || !me) return;
      await setDoc(doc(db, "spendLedger", e.id), {
        spenderUid: me,
        receiverUid: e.receiverId,
        kind: e.kind,
        tokens: e.tokens,
        share: e.share,
        createdAt: e.at,
      });
    },
    /** Spends other people made on me (I can read them, not change them). */
    async myReceived(): Promise<RemoteEarning[]> {
      const db = getFirebaseDb();
      const me = await realCallUid();
      if (!db || !me) return [];
      const snap = await getDocs(query(collection(db, "spendLedger"), where("receiverUid", "==", me), limit(500)));
      return snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          spenderUid: String(x.spenderUid),
          kind: String(x.kind),
          tokens: Number(x.tokens) || 0,
          share: Number(x.share) || 0,
          createdAt: Number(x.createdAt) || 0,
        };
      });
    },
    /** Admin: spends recorded on Firestore for one receiver (withdraw check). */
    async adminReceivedBy(uid: string): Promise<RemoteEarning[]> {
      const db = getFirebaseDb();
      if (!db || !uid) return [];
      const snap = await getDocs(query(collection(db, "spendLedger"), where("receiverUid", "==", uid), limit(1000)));
      return snap.docs.map((d) => {
        const x = d.data();
        return { id: d.id, spenderUid: String(x.spenderUid), kind: String(x.kind), tokens: Number(x.tokens) || 0, share: Number(x.share) || 0, createdAt: Number(x.createdAt) || 0 };
      });
    },
    async saveSelfie(data: string, pose: string) {
      const db = getFirebaseDb();
      const me = await realCallUid();
      if (!db || !me) return;
      await setDoc(doc(db, "selfies", me), { data, pose, at: Date.now() });
    },
  };
}
