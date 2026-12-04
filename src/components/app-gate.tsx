import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  contactSupport,
  getMe,
  getSessionUserId,
  heartbeatPresence,
  recheckEmailVerified,
  resyncAfterEmailVerified,
  resendVerificationEmail,
  signOutAll,
} from "@/lib/local-api";
import { PRESENCE } from "@/lib/presence";
import { localSignOut } from "@/lib/local-store";
import { BrandScreen } from "./brand-screen";
import { Shell } from "./shell";
import { IncomingCallBanner } from "./incoming-call";
import { ChatSync } from "./chat-sync";
import { collectNativeShareCodes, parseShareCode, peekPendingShare, rememberPendingShare } from "@/lib/share-link";

export function AppGate({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    setUserId(getSessionUserId());
  }, [pathname]);

  const me = useQuery({
    queryKey: ["me", userId],
    queryFn: () => getMe(),
    enabled: !!userId,
    retry: 1,
  });

  // Online status (task 7d): mark me active now and every few minutes while the app is open.
  const hasProfile = Boolean(me.data?.profile);
  useEffect(() => {
    if (!userId || !hasProfile) return;
    const beat = () => {
      if (document.visibilityState === "visible") void heartbeatPresence();
    };
    beat();
    const t = setInterval(beat, PRESENCE.heartbeatMs);
    document.addEventListener("visibilitychange", beat);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", beat);
    };
  }, [userId, hasProfile]);

  useEffect(() => {
    if (!userId || me.isPending || me.isError) return;
    // Only force setup when profile is missing — never block /login after sign-out
    if (!me.data?.profile && pathname !== "/setup" && pathname !== "/login") {
      void navigate({ to: "/setup" });
    }
  }, [userId, me.data, me.isPending, me.isError, pathname, navigate]);

  // Task 46: a shared profile link (app link, radiusmeet:// or Play Install Referrer) opens once
  // the user is signed in with a finished profile.
  const ready = Boolean(me.data?.profile) && !me.data?.profile?.banned && !me.data?.needs_email_verification;
  useEffect(() => {
    collectNativeShareCodes();
    const onLink = (e: Event) => {
      const code = parseShareCode(String((e as CustomEvent).detail ?? ""));
      if (code) {
        rememberPendingShare(code);
        setUserId(getSessionUserId());
        if (getSessionUserId()) void navigate({ to: "/p/$code", params: { code } });
      }
    };
    window.addEventListener("radiusmeet-share", onLink);
    return () => window.removeEventListener("radiusmeet-share", onLink);
  }, [navigate]);
  useEffect(() => {
    if (!ready || pathname === "/setup" || pathname.startsWith("/p/")) return;
    collectNativeShareCodes();
    const code = peekPendingShare();
    if (code) void navigate({ to: "/p/$code", params: { code } });
  }, [ready, pathname, navigate]);

  if (userId === undefined) {
    return <BrandScreen message="Lighting the room…" />;
  }
  if (!userId) return <Navigate to="/login" />;
  if (me.isError) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5">
        <p className="text-muted">Could not load your profile on this phone.</p>
        <button
          type="button"
          className="rounded-full border border-border px-4 py-2 text-sm"
          onClick={() => {
            localSignOut();
            qc.clear();
            setUserId(null);
            void navigate({ to: "/login" });
          }}
        >
          Sign out and try again
        </button>
      </div>
    );
  }
  if (me.isPending) {
    return <BrandScreen message="Lighting the room…" />;
  }
  if (!me.data?.profile && pathname !== "/setup") {
    return <BrandScreen message="Taking you to setup…" />;
  }
  // Task 28/29: banned accounts can only read why and contact support.
  if (me.data?.profile?.banned) {
    return <BannedScreen reason={me.data.profile.banned_reason ?? "Banned by admin"} onSignOut={() => {
      void signOutAll().then(() => { qc.clear(); setUserId(null); void navigate({ to: "/login" }); });
    }} />;
  }
  // Task 31: verify the email first (Firebase accounts only).
  if (me.data?.needs_email_verification && pathname !== "/setup") {
    return <VerifyEmailScreen
        onDone={() => void qc.invalidateQueries({ queryKey: ["me"] })}
        onSignOut={() => {
          void signOutAll().then(() => { qc.clear(); setUserId(null); void navigate({ to: "/login" }); });
        }}
      />;
  }
  if (pathname === "/setup") return <>{children}</>;
  return (
    <Shell>
      <IncomingCallBanner />
      <ChatSync />
      {children}
    </Shell>
  );
}

function BannedScreen({ reason, onSignOut }: { reason: string; onSignOut: () => void }) {
  const [body, setBody] = useState("");
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center" data-testid="banned-screen">
      <p className="font-display text-2xl">Account banned</p>
      <p className="text-sm text-muted">{reason}</p>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        className="w-full max-w-sm rounded-xl border border-border bg-surface px-3 py-2 text-sm"
        placeholder="Think this is a mistake? Tell support…"
      />
      <button
        type="button"
        className="rounded-full border border-border px-4 py-2 text-sm"
        disabled={!body.trim()}
        onClick={() => void contactSupport({ data: { body: `[ban appeal] ${body}` } }).then((r) => { setNote(r.message ?? null); setBody(""); })}
      >
        Send to support
      </button>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
      <button type="button" className="text-sm text-gold underline" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}

function VerifyEmailScreen({ onDone, onSignOut }: { onDone: () => void; onSignOut: () => void }) {
  const [note, setNote] = useState<string | null>(null);
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center" data-testid="verify-email">
      <p className="font-display text-2xl">Check your email</p>
      <p className="text-sm text-muted">
        We sent you a link to confirm your email address. Open it, then come back and tap the button.
      </p>
      <button
        type="button"
        className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg"
        onClick={() =>
          void recheckEmailVerified()
            .then(async (ok) => {
              if (!ok) {
                setNote("Not verified yet. Check your inbox and spam folder.");
                return;
              }
              // Re-upload the profile + selfie Firestore refused while unverified.
              await resyncAfterEmailVerified().catch(() => undefined);
              onDone();
            })
            .catch(() => setNote("Could not check right now. Try again."))
        }
      >
        I verified my email
      </button>
      <button
        type="button"
        className="text-sm text-gold underline"
        onClick={() =>
          void resendVerificationEmail()
            .then(() => setNote("Sent again."))
            .catch(() => setNote("Please wait a minute before asking again."))
        }
      >
        Send the link again
      </button>
      {note ? <p className="text-xs text-muted">{note}</p> : null}
      <button type="button" className="text-sm text-muted underline" onClick={onSignOut} data-testid="verify-email-signout">
        Sign out
      </button>
    </div>
  );
}
