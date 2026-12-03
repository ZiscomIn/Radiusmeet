/**
 * Real 1:1 video / voice calls (BUG-003): WebRTC with Firestore signaling.
 *
 * calls/{callId}                     { callerUid, calleeUid, kind, status, offer, answer, ... }
 * calls/{callId}/callerCandidates/*  ICE candidates from the caller
 * calls/{callId}/calleeCandidates/*  ICE candidates from the callee
 * Status: ringing -> active -> ended   (or ringing -> declined / missed / cancelled)
 *
 * ICE: public STUN by default. For calls on mobile data / strict NATs set a TURN server:
 *   VITE_TURN_URLS="turn:turn.example.com:3478?transport=udp,turns:turn.example.com:443?transport=tcp"
 *   VITE_TURN_USERNAME=...   VITE_TURN_CREDENTIAL=...
 *
 * Only used when Firebase is configured, the user is signed in to Firebase, and the peer is a
 * real member (Firebase uid). Everything else falls back to the existing "practice" ringing.
 */
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase";

export type CallKind = "video" | "audio";
export type CallStatus = "ringing" | "active" | "ended" | "declined" | "missed" | "cancelled";

export function iceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
  ];
  const turn = String(import.meta.env.VITE_TURN_URLS ?? "")
    .split(",")
    .map((u: string) => u.trim())
    .filter(Boolean);
  if (turn.length) {
    servers.push({
      urls: turn,
      username: import.meta.env.VITE_TURN_USERNAME || undefined,
      credential: import.meta.env.VITE_TURN_CREDENTIAL || undefined,
    });
  }
  return servers;
}

/** Firebase uid of the signed-in user, or null if real calls are not possible. */
export async function realCallUid(): Promise<string | null> {
  if (!isFirebaseConfigured() || !getFirebaseDb()) return null;
  const auth = getFirebaseAuth();
  if (!auth) return null;
  try {
    await auth.authStateReady();
  } catch {
    /* ignore */
  }
  return auth.currentUser?.uid ?? null;
}

export type CallSession = {
  callId: string;
  pc: RTCPeerConnection;
  hangUp: (status?: CallStatus) => Promise<void>;
};

type Handlers = {
  onRemoteStream: (stream: MediaStream) => void;
  onStatus: (status: CallStatus) => void;
};

function wireCandidates(
  callId: string,
  pc: RTCPeerConnection,
  mine: "callerCandidates" | "calleeCandidates",
  theirs: "callerCandidates" | "calleeCandidates",
  /** Resolves once the call doc exists (rules check it before accepting candidates). */
  ready: Promise<unknown> = Promise.resolve(),
): Unsubscribe {
  const db = getFirebaseDb()!;
  pc.onicecandidate = (e) => {
    if (!e.candidate) return;
    const c = e.candidate.toJSON();
    void ready.then(() => addDoc(collection(db, "calls", callId, mine), c)).catch(() => {});
  };
  return onSnapshot(collection(db, "calls", callId, theirs), (snap) => {
    snap.docChanges().forEach((ch) => {
      if (ch.type === "added") void pc.addIceCandidate(new RTCIceCandidate(ch.doc.data())).catch(() => {});
    });
  });
}

function makePc(localStream: MediaStream, h: Handlers) {
  const pc = new RTCPeerConnection({ iceServers: iceServers() });
  localStream.getTracks().forEach((t) => pc.addTrack(t, localStream));
  const remote = new MediaStream();
  pc.ontrack = (e) => {
    e.streams[0]?.getTracks().forEach((t) => remote.addTrack(t));
    if (!e.streams[0]) remote.addTrack(e.track);
    h.onRemoteStream(remote);
  };
  return pc;
}

/** Caller: create the call doc with an offer and wait for the answer. */
export async function startOutgoingCall(opts: {
  callerUid: string;
  calleeUid: string;
  callerName: string;
  kind: CallKind;
  localStream: MediaStream;
} & Handlers): Promise<CallSession> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured");
  const ref = doc(collection(db, "calls"));
  const pc = makePc(opts.localStream, opts);
  let markReady: () => void = () => {};
  const ready = new Promise<void>((r) => (markReady = r));
  const unsubs: Unsubscribe[] = [];

  const offer = await pc.createOffer();
  const created = setDoc(ref, {
    callerUid: opts.callerUid,
    calleeUid: opts.calleeUid,
    callerName: opts.callerName,
    kind: opts.kind,
    status: "ringing",
    offer: { type: offer.type, sdp: offer.sdp },
    createdAt: serverTimestamp(),
  });
  await created;
  markReady();
  unsubs.push(wireCandidates(ref.id, pc, "callerCandidates", "calleeCandidates", ready));
  await pc.setLocalDescription(offer);

  let last: CallStatus = "ringing";
  unsubs.push(
    onSnapshot(ref, (snap) => {
      const d = snap.data();
      if (!d) return;
      if (d.answer && !pc.currentRemoteDescription) {
        void pc.setRemoteDescription(new RTCSessionDescription(d.answer));
      }
      if (d.status !== last) {
        last = d.status as CallStatus;
        opts.onStatus(last);
      }
    }),
  );

  return {
    callId: ref.id,
    pc,
    hangUp: async (status: CallStatus = "ended") => {
      unsubs.forEach((u) => u());
      pc.close();
      await updateDoc(ref, { status, endedAt: serverTimestamp() }).catch(() => {});
    },
  };
}

/** Callee: answer a ringing call. */
export async function answerIncomingCall(opts: {
  callId: string;
  localStream: MediaStream;
} & Handlers): Promise<CallSession> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured");
  const ref = doc(db, "calls", opts.callId);
  const snap = await getDoc(ref);
  const d = snap.data();
  if (!d || d.status !== "ringing" || !d.offer) throw new Error("This call is no longer ringing.");
  const pc = makePc(opts.localStream, opts);
  const unsubs: Unsubscribe[] = [wireCandidates(opts.callId, pc, "calleeCandidates", "callerCandidates")];
  await pc.setRemoteDescription(new RTCSessionDescription(d.offer));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await updateDoc(ref, {
    answer: { type: answer.type, sdp: answer.sdp },
    status: "active",
    answeredAt: serverTimestamp(),
  });
  let last: CallStatus = "active";
  opts.onStatus("active");
  unsubs.push(
    onSnapshot(ref, (s) => {
      const st = s.data()?.status as CallStatus | undefined;
      if (st && st !== last) {
        last = st;
        opts.onStatus(st);
      }
    }),
  );
  return {
    callId: opts.callId,
    pc,
    hangUp: async (status: CallStatus = "ended") => {
      unsubs.forEach((u) => u());
      pc.close();
      await updateDoc(ref, { status, endedAt: serverTimestamp() }).catch(() => {});
    },
  };
}

export async function declineIncomingCall(callId: string) {
  const db = getFirebaseDb();
  if (!db) return;
  await updateDoc(doc(db, "calls", callId), { status: "declined", endedAt: serverTimestamp() }).catch(() => {});
}

export type IncomingCall = { callId: string; callerUid: string; callerName: string; kind: CallKind };

/** Watch for calls ringing for me. Returns an unsubscribe function. */
export function watchIncomingCalls(myUid: string, cb: (calls: IncomingCall[]) => void): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) return () => {};
  const q = query(collection(db, "calls"), where("calleeUid", "==", myUid), where("status", "==", "ringing"));
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => ({
          callId: d.id,
          callerUid: String(d.get("callerUid")),
          callerName: String(d.get("callerName") ?? "Someone"),
          kind: d.get("kind") === "audio" ? "audio" : "video",
        })),
      );
    },
    () => cb([]),
  );
}
