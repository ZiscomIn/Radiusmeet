import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { maskName } from "@/lib/word-filter";
import { SafetyMenu } from "@/components/safety-menu";
import {
  endVideoCall,
  DEMO_NO_PAID,
  getChat,
  getMe,
  rateCall,
  tickAudioMinute,
  tickVideoMinute,
  type CallOutcome,
} from "@/lib/local-api";
import { ECONOMY } from "@/lib/economy";
import { isNativeApp } from "@/lib/billing";
import {
  answerIncomingCall,
  realCallUid,
  startOutgoingCall,
  type CallSession,
  type CallStatus,
} from "@/lib/webrtc";

export const Route = createFileRoute("/call/$id")({
  validateSearch: (search: Record<string, unknown>): { mode?: "audio" | "video"; incoming?: string } => {
    const out: { mode?: "audio" | "video"; incoming?: string } = {};
    if (search.mode === "audio") out.mode = "audio";
    if (typeof search.incoming === "string" && search.incoming) out.incoming = search.incoming;
    return out;
  },
  component: () => (
    <AppGate>
      <CallGate />
    </AppGate>
  ),
});

/** Task 50: no calls with demo profiles. Checked before the camera / ringing ever start. */
function CallGate() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["chat", id],
    queryFn: () => getChat({ data: { conversationId: id } }),
  });
  if (q.isPending) return <p className="px-5 text-muted">Connecting…</p>;
  if (q.data?.peer.sample) {
    return (
      <div className="px-5" data-testid="call-demo-blocked">
        <p className="text-fg">Calls aren't available with demo profiles.</p>
        <p className="mt-1 text-sm text-muted">{DEMO_NO_PAID}</p>
        <button
          type="button"
          className="mt-4 rounded-full border border-border px-4 py-2"
          onClick={() => void navigate({ to: "/chats/$id", params: { id } })}
        >
          Back to chat
        </button>
      </div>
    );
  }
  return <Call />;
}

/** Continuous phone-like ringtone until stopped. */
function useRingtone(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let ctx: AudioContext | null = null;
    let stopped = false;
    let timer = 0;

    const schedule = () => {
      if (stopped || !ctx) return;
      const t = ctx.currentTime;
      const tone = (freq: number, at: number, dur: number) => {
        const osc = ctx!.createOscillator();
        const gain = ctx!.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.1, at + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        osc.connect(gain);
        gain.connect(ctx!.destination);
        osc.start(at);
        osc.stop(at + dur + 0.02);
      };
      // two dual-tone bursts (classic ring), then pause, repeat
      tone(440, t, 0.45);
      tone(480, t, 0.45);
      tone(440, t + 0.55, 0.45);
      tone(480, t + 0.55, 0.45);
      timer = window.setTimeout(schedule, 3000);
    };

    void (async () => {
      try {
        ctx = new AudioContext();
        await ctx.resume();
        schedule();
      } catch {
        /* autoplay */
      }
    })();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      void ctx?.close();
    };
  }, [enabled]);
}

function fmt(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

type Phase = "ringing" | "connected" | "ended";

function Call() {
  const { id } = Route.useParams();
  const { mode, incoming } = Route.useSearch();
  /** Voice-only call: microphone only, no camera preview. */
  const audioOnly = mode === "audio";
  const callKind = audioOnly ? ("audio" as const) : ("video" as const);
  /** Callee side of a real call (answered from the incoming-call banner). Callee pays nothing. */
  const isCallee = Boolean(incoming);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<CallSession | null>(null);
  const q = useQuery({
    queryKey: ["chat", id],
    queryFn: () => getChat({ data: { conversationId: id } }),
  });
  const meQ = useQuery({ queryKey: ["me", "call"], queryFn: () => getMe() });

  const RING_SEC = 30; // normal unanswered timeout
  const [phase, setPhase] = useState<Phase>("ringing");
  const phaseRef = useRef<Phase>("ringing");
  phaseRef.current = phase;
  const [ringSec, setRingSec] = useState(0);
  const [talkSec, setTalkSec] = useState(0);
  const [ending, setEnding] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [cameraMinimized, setCameraMinimized] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasRemote, setHasRemote] = useState(false);
  const freeCall = q.data?.wallet.free_chat || q.data?.wallet.contact || meQ.data?.profile?.is_admin;
  const connectFee = freeCall ? 0 : audioOnly ? ECONOMY.audioCallStartCredits : ECONOMY.videoCallStartCredits;
  const freeSeconds = audioOnly ? ECONOMY.audioFreeSeconds : ECONOMY.videoFreeSeconds;
  /** Per-minute credits charged during this call (caller only). */
  const minuteCreditsRef = useRef(0);

  useRingtone(phase === "ringing" && !ending && !isCallee);

  const peer = q.data?.peer;

  // Always call the latest finish from timers / Firestore listeners.
  const finishRef = useRef<(outcome: CallOutcome, remote?: boolean, skipRating?: boolean) => Promise<void>>(async () => {});
  /** Set after a call that really connected: show the 1-5 star rating sheet (task 7). */
  const [rateFor, setRateFor] = useState<{ durationSeconds: number } | null>(null);
  const [stars, setStars] = useState(0);
  const [rateComment, setRateComment] = useState("");
  const [rateSaving, setRateSaving] = useState(false);

  // Ring timer → auto end if no answer (caller only)
  useEffect(() => {
    if (phase !== "ringing" || isCallee) return;
    const t = setInterval(() => {
      setRingSec((s) => {
        if (s + 1 >= RING_SEC) void finishRef.current("no_answer");
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, isCallee]);

  // Talk timer + per-minute charge (first `freeSeconds` free, then one minute up front each minute)
  useEffect(() => {
    if (phase !== "connected") return;
    const t = setInterval(() => {
      setTalkSec((s) => {
        const next = s + 1;
        if (!isCallee && next >= freeSeconds && (next - freeSeconds) % 60 === 0) {
          void (async () => {
            const r = audioOnly ? await tickAudioMinute(id) : await tickVideoMinute(id);
            if (!r.ok) {
              void finishRef.current("ended");
              return;
            }
            minuteCreditsRef.current += r.creditsCharged;
            void qc.invalidateQueries({ queryKey: ["me"] });
          })();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [phase, isCallee, audioOnly, freeSeconds, qc]);

  function attachRemote(stream: MediaStream) {
    remoteStreamRef.current = stream;
    setHasRemote(true);
    const v = remoteVideoRef.current;
    if (v && v.srcObject !== stream) {
      v.srcObject = stream;
      void v.play().catch(() => undefined);
    }
    const a = remoteAudioRef.current;
    if (a && a.srcObject !== stream) {
      a.srcObject = stream;
      void a.play().catch(() => undefined);
    }
  }

  useEffect(() => {
    if (hasRemote && remoteStreamRef.current) attachRemote(remoteStreamRef.current);
  }, [hasRemote, phase]);

  function onRemoteStatus(st: CallStatus) {
    if (st === "active") {
      setPhase("connected");
      return;
    }
    if (st === "declined" || st === "missed") {
      void finishRef.current("no_answer", true);
    } else if (st === "ended" || st === "cancelled") {
      void finishRef.current(phaseRef.current === "connected" ? "ended" : isCallee ? "ended" : "no_answer", true);
    }
  }

  /** Try a real WebRTC call. Falls back to practice ringing when not possible. */
  async function connectReal(stream: MediaStream) {
    try {
      const myUid = await realCallUid();
      if (!myUid) return;
      if (incoming) {
        sessionRef.current = await answerIncomingCall({
          callId: incoming,
          localStream: stream,
          onRemoteStream: attachRemote,
          onStatus: onRemoteStatus,
        });
        return;
      }
      const chat = await getChat({ data: { conversationId: id } });
      if (!chat || chat.peerKind !== "user" || !chat.peerId || chat.peerId === myUid) return;
      const me = await getMe();
      sessionRef.current = await startOutgoingCall({
        callerUid: myUid,
        calleeUid: chat.peerId,
        callerName: me.profile?.display_name ?? "Someone",
        kind: callKind,
        localStream: stream,
        onRemoteStream: attachRemote,
        onStatus: onRemoteStatus,
      });
    } catch (e) {
      console.warn("Real call could not start (practice mode):", e);
      if (incoming) void finishRef.current("ended");
    }
  }

  // Camera / microphone
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (!window.isSecureContext && location.hostname !== "localhost") {
          setCameraError(audioOnly ? "Microphone needs HTTPS or localhost." : "Camera needs HTTPS or localhost.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: !audioOnly,
          audio: true,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        const el = videoRef.current;
        if (el) {
          el.srcObject = stream;
          el.muted = true;
          el.playsInline = true;
          await el.play().catch(() => undefined);
        }
        setCameraReady(true);
        if (!cancelled) void connectReal(stream);
      } catch {
        if (cancelled) return;
        setCameraError(
          isNativeApp()
            ? audioOnly
              ? "Allow the microphone in app settings (Settings → Apps → RadiusMeet → Permissions)."
              : "Allow the camera and microphone in app settings (Settings → Apps → RadiusMeet → Permissions)."
            : audioOnly
              ? "Allow microphone access (browser address bar → site settings)."
              : "Allow camera access (browser address bar → site settings). Works best on phone or Chrome/Edge.",
        );
        // No media stream: stop ringing and refund the connect fee (BUG-027).
        if (!endedRef.current) {
          endedRef.current = true;
          setEnding(true);
          setPhase("ended");
          void sessionRef.current?.hangUp(isCallee ? "ended" : "cancelled");
          void endVideoCall({
            data: {
              conversationId: id,
              durationSeconds: 0,
              creditsUsed: 0,
              peerName: q.data?.peer?.name,
              outcome: isCallee ? "ended" : "no_media",
              kind: callKind,
            },
          }).then(() => {
            void qc.invalidateQueries({ queryKey: ["chat", id] });
            void qc.invalidateQueries({ queryKey: ["me"] });
            void qc.invalidateQueries({ queryKey: ["inbox"] });
            // Leave the error on screen a moment, then back to the chat (summary message there).
            setTimeout(() => {
              if (!cancelled) void navigate({ to: "/chats/$id", params: { id } });
            }, 4000);
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cameraMinimized) return;
    const el = videoRef.current;
    const stream = streamRef.current;
    if (el && stream) {
      el.srcObject = stream;
      void el.play().catch(() => undefined);
    }
  }, [cameraMinimized]);

  function toggleCamera() {
    const stream = streamRef.current;
    if (!stream) return;
    const next = !cameraOn;
    stream.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
    setCameraOn(next);
  }

  /** Total credits this call cost the caller (connect fee + minutes). */
  function totalCredits() {
    if (isCallee || meQ.data?.profile?.is_admin) return minuteCreditsRef.current;
    return connectFee + minuteCreditsRef.current;
  }

  // Leaving via Back / bottom nav must still end the call (summary message in chat).
  const endedRef = useRef(false);
  const unmountInfoRef = useRef({
    ringSec: 0,
    talkSec: 0,
    peerName: undefined as string | undefined,
  });
  unmountInfoRef.current = { ringSec, talkSec, peerName: peer?.name };
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Defer so a dev StrictMode remount (cleanup + setup) does not end the call.
      setTimeout(() => {
        if (mountedRef.current || endedRef.current) return;
        endedRef.current = true;
        const info = unmountInfoRef.current;
        const connected = phaseRef.current === "connected";
        void sessionRef.current?.hangUp(connected ? "ended" : "cancelled");
        void endVideoCall({
          data: {
            conversationId: id,
            durationSeconds: connected ? info.talkSec : info.ringSec,
            creditsUsed: totalCredits(),
            peerName: info.peerName,
            outcome: connected || isCallee ? "ended" : "cancelled",
            kind: callKind,
          },
        }).then(() => {
          void qc.invalidateQueries({ queryKey: ["chat", id] });
          void qc.invalidateQueries({ queryKey: ["me"] });
          void qc.invalidateQueries({ queryKey: ["inbox"] });
        });
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function finish(outcome: CallOutcome, remote = false, skipRating = false) {
    if (endedRef.current) return;
    endedRef.current = true;
    const wasConnected = phaseRef.current === "connected";
    setEnding(true);
    setPhase("ended");
    if (!remote) {
      void sessionRef.current?.hangUp(
        outcome === "no_answer" ? "missed" : outcome === "cancelled" ? "cancelled" : "ended",
      );
    } else {
      void sessionRef.current?.hangUp(outcome === "no_answer" ? "missed" : "ended");
    }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    await endVideoCall({
      data: {
        conversationId: id,
        durationSeconds: wasConnected ? talkSec : ringSec || (outcome === "no_answer" ? RING_SEC : 0),
        creditsUsed: outcome === "ended" ? totalCredits() : connectFee,
        peerName: peer?.name,
        outcome,
        kind: callKind,
      },
    });
    await qc.invalidateQueries({ queryKey: ["chat", id] });
    await qc.invalidateQueries({ queryKey: ["me"] });
    await qc.invalidateQueries({ queryKey: ["inbox"] });
    if (wasConnected && !skipRating) {
      setRateFor({ durationSeconds: talkSec });
      return;
    }
    void navigate({ to: "/chats/$id", params: { id } });
  }
  finishRef.current = finish;

  async function submitRating(skip: boolean) {
    if (!skip && stars > 0 && rateFor) {
      setRateSaving(true);
      await rateCall({
        data: { conversationId: id, stars, comment: rateComment, kind: callKind, durationSeconds: rateFor.durationSeconds },
      }).finally(() => setRateSaving(false));
    }
    void navigate({ to: "/chats/$id", params: { id } });
  }

  const connected = phase === "connected";

  return (
    <div className="relative min-h-[calc(100dvh-8rem)] overflow-hidden bg-bg px-5">
      <div className="absolute inset-0">
        {peer ? (
          <Portrait name={peer.name} photo={peer.photo} hue={peer.hue} />
        ) : null}
        <div className="absolute inset-0 bg-bg/55" />
      </div>

      {/* Self camera (video calls only) */}
      {audioOnly ? (
        <div className="absolute right-4 bottom-28 z-20 rounded-full border border-border bg-surface px-3 py-2 text-xs" data-testid="voice-call-mic">
          {cameraError ? cameraError : cameraReady ? "🎙️ Voice call · mic on" : "Starting microphone…"}
        </div>
      ) : !cameraMinimized ? (
        <div className="absolute right-4 bottom-28 z-20 h-44 w-32 overflow-hidden rounded-2xl border-2 border-white/40 bg-neutral-900 shadow-xl">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="h-full w-full scale-x-[-1] object-cover"
          />
          {!cameraReady && !cameraError ? (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-900 text-center text-[10px] text-muted">
              Starting camera…
            </div>
          ) : null}
          {cameraError ? (
            <div className="absolute inset-0 flex items-center justify-center bg-neutral-900 p-2 text-center text-[10px] text-primary">
              {cameraError}
            </div>
          ) : null}
          {!cameraOn && cameraReady ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-xs text-fg">
              Camera off
            </div>
          ) : null}
          <div className="absolute inset-x-1 bottom-1 flex gap-1">
            <button
              type="button"
              className="flex-1 rounded-full bg-black/70 px-1 py-0.5 text-[10px] text-white"
              onClick={toggleCamera}
            >
              {cameraOn ? "Cam off" : "Cam on"}
            </button>
            <button
              type="button"
              className="flex-1 rounded-full bg-black/70 px-1 py-0.5 text-[10px] text-white"
              onClick={() => setCameraMinimized(true)}
            >
              Minimize
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="absolute right-4 bottom-28 z-20 rounded-full border border-border bg-surface px-3 py-2 text-xs"
          onClick={() => setCameraMinimized(false)}
        >
          Show my camera
        </button>
      )}

      {/* Remote side of a real call */}
      {connected && !audioOnly ? (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="absolute inset-0 z-0 h-full w-full bg-black object-cover"
          data-testid="remote-video"
        />
      ) : null}
      {connected && audioOnly ? <audio ref={remoteAudioRef} autoPlay data-testid="remote-audio" /> : null}

      <div className="relative z-10 pt-6">
        {peer ? (
          <SafetyMenu
            conversationId={id}
            peerName={peer.name}
            context="call"
            className="absolute top-6 right-0 bg-surface"
            onBlocked={() => void finishRef.current(phaseRef.current === "connected" || isCallee ? "ended" : "cancelled", false, true)}
          />
        ) : null}
        <p className="font-display text-3xl">{peer?.name ? maskName(peer.name) : "Call"}</p>
        <p className="mt-2 text-lg text-gold">
          {phase === "ringing"
            ? isCallee
              ? "Connecting…"
              : audioOnly
                ? "Voice calling…"
                : "Calling…"
            : connected
              ? `${audioOnly ? "Voice call" : "Video call"} · ${fmt(talkSec)}`
              : "Ending…"}
        </p>
        {phase === "ringing" ? (
          <>
            <div className="mt-4 flex justify-center gap-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-3 animate-pulse rounded-full bg-gold"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
            {!isCallee ? (
              <p className="mt-3 text-sm text-muted">
                Ringing {peer?.name ?? "them"}… {Math.max(0, RING_SEC - ringSec)}s
              </p>
            ) : null}
          </>
        ) : null}
        {connected && !isCallee && !freeCall && talkSec < freeSeconds ? (
          <p className="mt-3 text-sm text-muted">
            First {freeSeconds}s free, then {audioOnly ? ECONOMY.audioCreditsPerMinute : ECONOMY.videoCreditsPerMinute} tokens/min
          </p>
        ) : null}
      </div>

      <button
        type="button"
        disabled={ending}
        onClick={() => void finish(connected || isCallee ? "ended" : "cancelled")}
        className="absolute inset-x-5 bottom-8 z-20 rounded-full bg-primary py-3 text-center font-semibold text-primary-fg"
      >
        {ending ? "Ending…" : connected ? "End call" : "Cancel"}
      </button>

      {rateFor ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60">
          <div role="dialog" aria-label="Rate this call" className="w-full max-w-md rounded-t-3xl border border-border bg-surface p-5 text-fg">
            <p className="font-display text-xl">How was your call{peer ? ` with ${peer.name}` : ""}?</p>
            <div className="mt-4 flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  aria-pressed={stars >= n}
                  onClick={() => setStars(n)}
                  className={`text-4xl ${stars >= n ? "text-gold" : "text-muted"}`}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              value={rateComment}
              onChange={(e) => setRateComment(e.target.value)}
              placeholder="Anything we should know? (optional)"
              maxLength={500}
              className="mt-3 h-16 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm"
            />
            <button
              type="button"
              disabled={stars === 0 || rateSaving}
              onClick={() => void submitRating(false)}
              className="mt-3 w-full rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg disabled:opacity-50"
            >
              Send rating
            </button>
            <button type="button" onClick={() => void submitRating(true)} className="mt-2 w-full py-1 text-xs text-muted">
              Skip
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
