/**
 * Task 84: Firestore side of the photo rules (free Spark plan, no server).
 *
 *  profiles/{uid}.photoData / photoId      main photo; null while it waits for admin review.
 *  profiles/{uid}/extras/photos            { items: [{ id, data }] } up to 4 extra photos (only
 *                                          approved ones); readable by the owner, the admin and
 *                                          people with an extraAccess row.
 *  profiles/{uid}/extraAccess/{viewerUid}  { at } the owner's allow list (one row per person).
 *  photoReviews/{uid}_{photoId}            { uid, photoId, main, data, reason, createdAt }
 *                                          the admin review queue (owner creates, admin reads).
 */
import { arrayUnion, collection, deleteDoc, doc, getDoc, getDocs, limit, query, setDoc, updateDoc } from "firebase/firestore";
import { getFirebaseCurrentUser, getFirebaseDb } from "@/lib/firebase";
import { photoId } from "@/lib/local-store";

export type RemotePhotoReview = { id: string; uid: string; photoId: string; main: boolean; data: string; reason: string; createdAt: number };

function ctx() {
  const db = getFirebaseDb();
  const me = getFirebaseCurrentUser()?.uid ?? null;
  return db && me ? { db, me } : null;
}

/** Ids of my extra photos the cloud already has (approved by the admin or sent as ok). */
export async function myCloudExtraIds(): Promise<string[]> {
  const c = ctx();
  if (!c) return [];
  const ids: string[] = [];
  for (const d of ["photos", "public"]) {
    const snap = await getDoc(doc(c.db, "profiles", c.me, "extras", d));
    const items = (snap.exists() ? (snap.data().items as Array<{ id: string }>) : []) ?? [];
    ids.push(...items.map((x) => x.id));
  }
  return ids;
}

/** Write my approved extras (pending ones stay out until the admin approves them). */
/** Task 99b: photos the owner marked visible go to extras/public (any signed-in member reads it);
 * hidden ones stay in the locked extras/photos (owner, admin, people with an extraAccess row). */
export async function saveMyExtras(extras: string[], shownIds: string[] = []) {
  const c = ctx();
  if (!c) return;
  const items = extras.slice(0, 4).map((data) => ({ id: photoId(data), data }));
  await setDoc(doc(c.db, "profiles", c.me, "extras", "photos"), {
    items: items.filter((x) => !shownIds.includes(x.id)),
    updatedAt: Date.now(),
  });
  await setDoc(doc(c.db, "profiles", c.me, "extras", "public"), {
    items: items.filter((x) => shownIds.includes(x.id)),
    updatedAt: Date.now(),
  });
}

/** Put a held photo in the admin queue (once per photo). */
export async function queuePhotoReview(data: string, main: boolean, reason: string) {
  const c = ctx();
  if (!c) return;
  const id = photoId(data);
  await setDoc(doc(c.db, "photoReviews", `${c.me}_${id}`), {
    uid: c.me,
    photoId: id,
    main,
    data,
    reason: reason.slice(0, 40),
    createdAt: Date.now(),
  }).catch(() => {
    /* already queued (create-only) */
  });
}

/** Task 66 step 2: I deleted a photo that was still waiting: drop it from the admin queue too. */
export async function removeMyPhotoReview(id: string) {
  const c = ctx();
  if (!c || !id) return;
  await deleteDoc(doc(c.db, "photoReviews", `${c.me}_${id}`)).catch(() => {
    /* not queued */
  });
}

/** Extra photos of `uid` I may see (empty when locked for me). */
export async function fetchPeerExtras(uid: string): Promise<string[]> {
  const c = ctx();
  if (!c || !uid) return [];
  const out: string[] = [];
  for (const d of ["public", "photos"]) {
    try {
      const snap = await getDoc(doc(c.db, "profiles", uid, "extras", d));
      if (snap.exists()) out.push(...((snap.data().items as Array<{ data: string }>) ?? []).map((x) => x.data).filter(Boolean));
    } catch {
      /* permission denied = locked */
    }
  }
  return [...new Set(out)].slice(0, 4);
}

export async function setRemoteExtraAccess(viewerUid: string, allow: boolean) {
  const c = ctx();
  if (!c || !viewerUid || viewerUid === c.me) return;
  const ref = doc(c.db, "profiles", c.me, "extraAccess", viewerUid);
  if (allow) await setDoc(ref, { at: Date.now() });
  else await deleteDoc(ref);
}

export async function adminListPhotoReviews(): Promise<RemotePhotoReview[]> {
  const c = ctx();
  if (!c) return [];
  const snap = await getDocs(query(collection(c.db, "photoReviews"), limit(100)));
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      uid: String(x.uid),
      photoId: String(x.photoId),
      main: Boolean(x.main),
      data: String(x.data ?? ""),
      reason: String(x.reason ?? ""),
      createdAt: Number(x.createdAt) || 0,
    };
  });
}

/** Admin: approve (main -> profile photo; extra -> extras list) or reject, then drop it from the queue. */
export async function adminApplyPhotoReview(r: RemotePhotoReview, action: "approve" | "reject") {
  const c = ctx();
  if (!c) return;
  if (action === "approve") {
    if (r.main) await updateDoc(doc(c.db, "profiles", r.uid), { photoData: r.data, photoId: r.photoId });
    else
      await setDoc(
        doc(c.db, "profiles", r.uid, "extras", "photos"),
        { items: arrayUnion({ id: r.photoId, data: r.data }), updatedAt: Date.now() },
        { merge: true },
      );
  }
  await deleteDoc(doc(c.db, "photoReviews", r.id));
}
