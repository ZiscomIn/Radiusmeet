import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { openChat } from "@/lib/local-api";
import { getProfile, isBlockedEitherWay, isContactWith, isDiscoverableProfile } from "@/lib/local-store";
import { inStrangerWorld, setSilencedStrangerCalls } from "@/lib/stranger-world";
import { remoteIsBlockedEitherWay } from "@/lib/safety";
import {
  declineIncomingCall,
  realCallUid,
  watchIncomingCalls,
  type IncomingCall,
} from "@/lib/webrtc";

/**
 * Shows "Incoming voice / video call" when another member calls you (real WebRTC calls only,
 * i.e. Firebase configured and signed in). Accept opens the call screen as the callee.
 */
export function IncomingCallBanner() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [calls, setCalls] = useState<IncomingCall[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    let cancelled = false;
    void realCallUid().then((uid) => {
      if (!uid || cancelled) return;
      unsub = watchIncomingCalls(uid, (list) => {
        // Blocked callers (either way) are declined silently (task 6).
        void Promise.all(
          list.map(async (c) => {
            const blocked = isBlockedEitherWay(c.callerUid) || (await remoteIsBlockedEitherWay(c.callerUid));
            if (blocked) void declineIncomingCall(c.callId);
            return blocked ? null : c;
          }),
        ).then((ok) => {
          if (!cancelled) setCalls(ok.filter((c): c is IncomingCall => c != null));
        });
      });
    });
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  // Task 108: calls from new people (not contacts) only pop up inside Find new people;
  // alerts; elsewhere they show as the number badge on the Discoverable button.
  const discoverable = isDiscoverableProfile(getProfile());
  const audible = calls.filter((c) => isContactWith(c.callerUid) || (discoverable && inStrangerWorld(pathname)));
  const silenced = calls.length - audible.length;
  useEffect(() => setSilencedStrangerCalls(silenced), [silenced]);
  const call = audible[0];
  if (!call || pathname.startsWith("/call/")) return null;

  async function accept() {
    if (!call) return;
    setBusy(true);
    try {
      const r = await openChat({ data: { peerId: call.callerUid, peerKind: "user", incomingCall: true } });
      if (!r.ok) {
        await declineIncomingCall(call.callId);
        return;
      }
      void navigate({
        to: "/call/$id",
        params: { id: r.conversationId },
        search: call.kind === "audio" ? { mode: "audio", incoming: call.callId } : { incoming: call.callId },
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-label="Incoming call"
      className="fixed inset-x-3 top-3 z-50 rounded-2xl border border-border bg-surface p-4 shadow-xl"
    >
      <p className="font-medium">
        Incoming {call.kind === "audio" ? "voice" : "video"} call from {call.callerName}
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void declineIncomingCall(call.callId)}
          className="flex-1 rounded-full border border-border py-2 text-sm"
        >
          Decline
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void accept()}
          className="flex-1 rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg"
        >
          Accept
        </button>
      </div>
    </div>
  );
}
