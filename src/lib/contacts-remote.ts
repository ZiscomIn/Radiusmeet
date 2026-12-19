import { notifyContact } from "@/lib/notify";
/**
 * Task 58 step 1: contacts on Firestore (free Spark plan, no server).
 *
 *  contactLookup/{e_<sha256(email)> | p_<sha256(phone digits)>}  { uid, createdAt }
 *      exists only while the owner's "people who have my number/email can find me" switch is ON.
 *      Signed-in users may get one id (exact match) but never list them.
 *  contactLinks/{uidA_uidB}   { members, from, to, fromName, toName?, via, status, createdAt, updatedAt }
 *      pending -> accepted | declined (only the invited person). accepted = contacts: free chat,
 *      any gender. Either person may delete it (remove contact / cancel request).
 *  contactQuota/{uid}         { day, count }  max 20 searches per UTC day (the rules check it in
 *      the same batch as each request).
 *
 * Only used when this device is signed in to Firebase; same-device accounts stay in local-store.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import { CONTACT_REQUESTS_PER_DAY, contactPairId, normalizeEmail, normalizePhone, utcDay, type ContactLink } from "@/lib/local-store";

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Lookup doc id for an exact email / phone. */
export async function lookupIdFor(kind: "email" | "phone", value: string): Promise<string> {
  return kind === "email" ? `e_${await sha256Hex(normalizeEmail(value))}` : `p_${await sha256Hex(normalizePhone(value))}`;
}

export type RemoteContactsImpl = {
  myUid(): Promise<string | null>;
  /** Uid behind a lookup id, or null. */
  lookup(lookupId: string): Promise<string | null>;
  /** Create a pending request (and use one daily search). */
  request(me: string, to: string, fromName: string, via: string): Promise<void>;
  /** Use one daily search without a request (no match). */
  useSearch(me: string): Promise<void>;
  respond(me: string, linkId: string, accept: boolean, myName: string): Promise<void>;
  remove(linkId: string): Promise<void>;
  list(me: string): Promise<ContactLink[]>;
  /** Publish / remove my lookup ids. */
  setFindable(me: string, ids: string[], on: boolean): Promise<void>;
};

async function quotaNext(me: string) {
  const db = getFirebaseDb()!;
  const ref = doc(db, "contactQuota", me);
  const snap = await getDoc(ref);
  const day = utcDay();
  const used = snap.exists() && snap.get("day") === day ? Number(snap.get("count") ?? 0) : 0;
  if (used >= CONTACT_REQUESTS_PER_DAY) throw new Error("CONTACT_LIMIT");
  return { ref, data: { day, count: used + 1 } };
}

const firestoreImpl: RemoteContactsImpl = {
  myUid: () => realCallUid(),
  async lookup(lookupId) {
    const db = getFirebaseDb();
    if (!db) return null;
    const snap = await getDoc(doc(db, "contactLookup", lookupId)).catch(() => null);
    return snap?.exists() ? String(snap.get("uid") ?? "") || null : null;
  },
  async useSearch(me) {
    const db = getFirebaseDb()!;
    const q = await quotaNext(me);
    await setDoc(q.ref, q.data);
  },
  async request(me, to, fromName, via) {
    const db = getFirebaseDb()!;
    const q = await quotaNext(me);
    const now = Date.now();
    const b = writeBatch(db);
    b.set(q.ref, q.data);
    b.set(doc(db, "contactLinks", contactPairId(me, to)), {
      members: [me, to].sort(),
      from: me,
      to,
      fromName: fromName.slice(0, 60),
      via,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    });
    await b.commit();
    notifyContact(contactPairId(me, to));
  },
  async respond(_me, linkId, accept, myName) {
    const db = getFirebaseDb()!;
    await updateDoc(doc(db, "contactLinks", linkId), {
      status: accept ? "accepted" : "declined",
      ...(accept ? { toName: myName.slice(0, 60) } : {}),
      updatedAt: Date.now(),
    });
    if (accept) notifyContact(linkId);
  },
  async remove(linkId) {
    const db = getFirebaseDb()!;
    await deleteDoc(doc(db, "contactLinks", linkId));
  },
  async list(me) {
    const db = getFirebaseDb();
    if (!db) return [];
    const snap = await getDocs(query(collection(db, "contactLinks"), where("members", "array-contains", me)));
    const out: ContactLink[] = [];
    snap.forEach((d) => {
      const x = d.data() as Partial<ContactLink>;
      if (!x.members || x.members.length !== 2 || !x.from || !x.to) return;
      out.push({
        id: d.id,
        members: [x.members[0]!, x.members[1]!],
        from: x.from,
        to: x.to,
        fromName: String(x.fromName ?? "Member"),
        ...(x.toName ? { toName: String(x.toName) } : d.get("via") === "welcome" ? {toName:"Indrjeet"} : {}),
        status: x.status === "accepted" || x.status === "declined" ? x.status : "pending",
        createdAt: Number(x.createdAt ?? 0),
        remote: true,
      });
    });
    return out;
  },
  async setFindable(me, ids, on) {
    const db = getFirebaseDb()!;
    for (const id of ids) {
      const ref = doc(db, "contactLookup", id);
      if (on) {
        const cur = await getDoc(ref).catch(() => null);
        if (cur?.exists()) continue; // already mine (or someone else's: first one keeps it)
        await setDoc(ref, { uid: me, createdAt: Date.now() }).catch((e) => console.warn("contact lookup save failed", e));
      } else {
        await deleteDoc(ref).catch(() => undefined);
      }
    }
  },
};

let impl: RemoteContactsImpl = firestoreImpl;

/** Test hook (e2e): swap the Firestore layer. Pass null to restore. */
export function __setRemoteContactsImpl(next: RemoteContactsImpl | null) {
  impl = next ?? firestoreImpl;
}

export function remoteContacts(): RemoteContactsImpl {
  return impl;
}
