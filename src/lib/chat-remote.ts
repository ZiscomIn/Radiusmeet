import { notifyContact } from "@/lib/notify";
/**
 * Real chat between Firebase members (BUG-017).
 *
 *  conversations/{uidA_uidB}            members [a,b] (sorted), lastBody, lastAt, lastSender, unread.{uid}
 *  conversations/{id}/messages/{msgId}  senderUid, body, kind, payload, createdAt (ms)
 *
 * Only used when the peer is a real member (peerKind "user") and this device is signed in to
 * Firebase. Sample profiles and same-device test accounts stay in localStorage (local-store.ts),
 * which is also the render cache: listeners merge Firestore rows into it.
 * Rules (firestore.rules) enforce: members only, senderUid == auth.uid, not blocked either way,
 * size caps, no edits to messages.
 */
import {
  collection,
  doc,
  getDocsFromServer,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { realCallUid } from "@/lib/webrtc";
import type { MessageKind } from "@/lib/economy";

export const MAX_BODY = 2000;
export const MAX_PAYLOAD = 200;

export function conversationIdFor(a: string, b: string): string {
  return [a, b].sort().join("_");
}

export type RemoteMessage = {
  remoteId: string;
  senderUid: string;
  body: string;
  kind: MessageKind;
  payload?: string;
  createdAt: string;
};

// Check the full history, since the live message window may omit the first message.
export async function incomingChatStart(peer: string) {
  const me = await remoteChatUid("user", peer);
  const db = getFirebaseDb();
  if (!me || !db) return null;
  const thread = doc(db, "conversations", conversationIdFor(me, peer));
  const first = (await getDocsFromServer(query(collection(thread, "messages"), orderBy("createdAt"), limit(1)))).docs[0];
  const msg = first?.data();
  return msg?.senderUid === peer && msg.kind === "text" && msg.payload == null
    ? { thread, messageId: first.id } : null;
}

export async function makeChatFree(peer: string) {
  const start = await incomingChatStart(peer);
  if (!start) throw new Error("Ineligible conversation");
  await updateDoc(start.thread, { freeChatMessage: start.messageId });
}

export type RemoteConversation = {
  freeChat?: boolean;
  peerUid: string;
  lastBody: string;
  lastAt: string;
  unread: number;
};

export type RemoteChatImpl = {
  myUid(): Promise<string | null>;
  newMessageId(me: string, peer: string): string;
  send(me: string, peer: string, msg: { id: string; body: string; kind: MessageKind; payload?: string }): Promise<void>;
  markRead(me: string, peer: string): Promise<void>;
  watchInbox(me: string, cb: (rows: RemoteConversation[]) => void): () => void;
  watchMessages(me: string, peer: string, cb: (rows: RemoteMessage[]) => void): () => void;
};

function previewOf(kind: MessageKind, body: string) {
  return kind === "gift" ? "🎁 Gift" : kind === "photo" ? "📷 Photo" : body.slice(0, 140);
}

const firestoreImpl: RemoteChatImpl = {
  myUid: () => realCallUid(),
  newMessageId(me, peer) {
    const db = getFirebaseDb()!;
    return doc(collection(db, "conversations", conversationIdFor(me, peer), "messages")).id;
  },
  async send(me, peer, msg) {
    const db = getFirebaseDb();
    if (!db) throw new Error("Firebase not configured");
    const id = conversationIdFor(me, peer);
    const now = Date.now();
    const batch = writeBatch(db);
    batch.set(
      doc(db, "conversations", id),
      {
        members: [me, peer].sort(),
        lastBody: previewOf(msg.kind, msg.body),
        lastAt: now,
        lastSender: me,
        unread: { [peer]: increment(1), [me]: 0 },
      },
      { merge: true },
    );
    batch.set(doc(db, "conversations", id, "messages", msg.id), {
      senderUid: me,
      body: msg.body.slice(0, MAX_BODY),
      kind: msg.kind,
      payload: msg.payload ?? null,
      createdAt: now,
    });
    await batch.commit();
    notifyContact(id, msg.id);
  },
  async markRead(me, peer) {
    const db = getFirebaseDb();
    if (!db) return;
    await updateDoc(doc(db, "conversations", conversationIdFor(me, peer)), { [`unread.${me}`]: 0 });
  },
  watchInbox(me, cb) {
    const db = getFirebaseDb();
    if (!db) return () => {};
    // No orderBy: sorted on the device, so no composite index is needed.
    const q = query(collection(db, "conversations"), where("members", "array-contains", me));
    return onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const rows: RemoteConversation[] = [];
        snap.forEach((d) => {
          const x = d.data() as { members?: string[]; lastBody?: string; lastAt?: number; unread?: Record<string, number> };
          const peerUid = (x.members ?? []).find((m) => m !== me);
          if (!peerUid) return;
          rows.push({
            peerUid,
            freeChat: !d.metadata.hasPendingWrites && typeof d.get("freeChatMessage") === "string",
            lastBody: x.lastBody ?? "",
            lastAt: new Date(x.lastAt ?? 0).toISOString(),
            unread: x.unread?.[me] ?? 0,
          });
        });
        cb(rows);
      },
      (e) => console.warn("inbox listener failed", e),
    );
  },
  watchMessages(me, peer, cb) {
    const db = getFirebaseDb();
    if (!db) return () => {};
    const q = query(
      collection(db, "conversations", conversationIdFor(me, peer), "messages"),
      orderBy("createdAt", "asc"),
      limit(500),
    );
    return onSnapshot(
      q,
      (snap) => {
        const rows: RemoteMessage[] = [];
        snap.forEach((d) => {
          const x = d.data() as { senderUid: string; body: string; kind?: MessageKind; payload?: string | null; createdAt?: number };
          rows.push({
            remoteId: d.id,
            senderUid: x.senderUid,
            body: x.body ?? "",
            kind: x.kind ?? "text",
            payload: x.payload ?? undefined,
            createdAt: new Date(x.createdAt ?? Date.now()).toISOString(),
          });
        });
        cb(rows);
      },
      (e) => console.warn("chat listener failed", e),
    );
  },
};

let impl: RemoteChatImpl = firestoreImpl;

/** Test hook (e2e): swap the Firestore layer for an in-memory one. Pass null to restore. */
export function __setRemoteChatImpl(next: RemoteChatImpl | null) {
  impl = next ?? firestoreImpl;
}

export function remoteChat(): RemoteChatImpl {
  return impl;
}

/** My Firebase uid when a chat with this peer must go through Firestore, else null (local only). */
export async function remoteChatUid(peerKind: "sample" | "user", peerId: string): Promise<string | null> {
  if (peerKind !== "user" || !peerId) return null;
  const me = await impl.myUid().catch(() => null);
  if (!me || me === peerId) return null;
  return me;
}
