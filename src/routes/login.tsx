import { createFileRoute, Link, Navigate, useNavigate } from "@tanstack/react-router";
import { LegalLinks } from "@/components/legal-page";
import { recordAgreement } from "@/lib/legal";
import { BrandScreen } from "@/components/brand-screen";
import {
  getSessionUserId,
  isFirebaseConfigured,
  requestPasswordReset,
  resetCooldownLeft,
  signIn,
  signUp,
} from "@/lib/local-api";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showPw, setShowPw] = useState(false);

  // Session is local (this phone only)
  if (getSessionUserId()) return <Navigate to="/discover" />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "up" && !agreed) {
      setError('Please tick "I agree" to create an account.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res =
        mode === "up" ? await signUp(email, password) : await signIn(email, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (mode === "up") recordAgreement(getSessionUserId(), "signup");
      void navigate({ to: "/discover" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-bg relative mx-auto min-h-dvh max-w-lg overflow-hidden bg-bg px-6 pt-14 pb-10">
      <span className="login-orb login-orb-a" aria-hidden />
      <span className="login-orb login-orb-b" aria-hidden />
      <div className="relative">
        <p className="font-display text-5xl text-fg">RadiusMeet</p>
        <p className="mt-2 max-w-xs text-muted">
          {isFirebaseConfigured()
            ? "Your account is saved online. Sign in on any phone to get your profile and credits back."
            : "Account stays on this phone only. Uninstall the app and your profile is gone — you’ll set up again."}
        </p>
      </div>
      <form className="relative mt-8 space-y-3" onSubmit={onSubmit}>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("up")}
            className={`flex-1 rounded-full py-2 text-sm ${mode === "up" ? "bg-primary text-primary-fg" : "border border-border"}`}
          >
            Create account
          </button>
          <button
            type="button"
            onClick={() => setMode("in")}
            className={`flex-1 rounded-full py-2 text-sm ${mode === "in" ? "bg-primary text-primary-fg" : "border border-border"}`}
          >
            Sign in
          </button>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-muted">Password</span>
          <span className="relative block">
          <input
            type={showPw ? "text" : "password"}
            data-testid="login-password"
            required
            minLength={4}
            autoComplete={mode === "up" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface py-3 pl-4 pr-12"
          />
          <button
            type="button"
            data-testid="password-toggle"
            aria-label={showPw ? "Hide password" : "Show password"}
            aria-pressed={showPw}
            onClick={() => setShowPw((v) => !v)}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
              {showPw ? <path d="M3 3l18 18" /> : null}
            </svg>
          </button>
          </span>
        </label>
        {mode === "up" ? (
          <label className="flex items-start gap-2 text-xs text-muted" data-testid="signup-agree">
            <input
              type="checkbox"
              data-testid="signup-agree-box"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              I'm 18+ and I agree to the{" "}
              <Link to="/terms" className="underline">Terms of Service</Link>,{" "}
              <Link to="/privacy" className="underline">Privacy policy</Link> and{" "}
              <Link to="/fair-use" className="underline">Fair use & rules</Link>. All decisions by RadiusMeet
              (bans, refunds, moderation, disputes between users) are final, and you meet and talk to people
              at your own risk. If you don't agree, don't use the app.
            </span>
          </label>
        ) : null}
        {error ? <p className="text-sm text-primary">{error}</p> : null}
        {mode === "in" ? (
          <button
            type="button"
            data-testid="forgot-open"
            onClick={() => setForgot(true)}
            className="block text-sm text-muted underline"
          >
            Forgot password?
          </button>
        ) : null}
        <button
          type="submit"
          disabled={busy || (mode === "up" && !agreed)}
          className="w-full rounded-full bg-primary py-3 font-semibold text-primary-fg disabled:opacity-50"
        >
          {busy ? "Please wait…" : mode === "up" ? "Create on this phone" : "Sign in on this phone"}
        </button>
        <p className="text-xs text-muted">
          {isFirebaseConfigured()
            ? "Live profiles: Firebase is configured. Your profile can appear to others in your area."
            : "Firebase not configured yet — account stays on this phone. After download, paste Firebase keys in src/lib/firebase.ts to enable live users."}
        </p>
      </form>
      <LegalLinks className="relative mt-6" />
      {forgot ? <ForgotPassword initialEmail={email} onClose={() => setForgot(false)} /> : null}
    </main>
  );
}

/** Task 47: "Forgot password?" panel. Neutral success message, clear errors, 60 s cooldown. */
function ForgotPassword({ initialEmail, onClose }: { initialEmail: string; onClose: () => void }) {
  const online = isFirebaseConfigured();
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [left, setLeft] = useState(() => resetCooldownLeft());

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(resetCooldownLeft()), 1000);
    return () => clearTimeout(t);
  }, [left]);

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await requestPasswordReset(email);
      setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
    } finally {
      setBusy(false);
      setLeft(resetCooldownLeft());
    }
  }

  return (
    <section data-testid="forgot-panel" className="relative mt-6 space-y-3 rounded-2xl border border-border bg-surface p-4">
      <p className="font-semibold text-fg">Reset your password</p>
      {!online ? (
        <p data-testid="forgot-local-note" className="text-sm text-muted">
          Password reset needs the online account. This account is stored on this phone only, so it
          can't be reset by email.
        </p>
      ) : (
        <form className="space-y-3" onSubmit={onSend} noValidate>
          <p className="text-sm text-muted">Enter your account email and we'll send you a link to set a new password.</p>
          <input
            type="email"
            data-testid="forgot-email"
            autoComplete="email"
            aria-label="Email for password reset"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-2xl border border-border bg-bg px-4 py-3"
          />
          {msg ? (
            <p data-testid="forgot-msg" role="status" className={`text-sm ${msg.ok ? "text-fg" : "text-primary"}`}>
              {msg.text}
            </p>
          ) : null}
          <button
            type="submit"
            data-testid="forgot-send"
            disabled={busy || left > 0}
            className="w-full rounded-full bg-primary py-3 font-semibold text-primary-fg disabled:opacity-50"
          >
            {busy ? "Sending…" : left > 0 ? `Send again in ${left} s` : "Send reset link"}
          </button>
        </form>
      )}
      <button type="button" onClick={onClose} className="text-sm text-muted underline">
        Back to sign in
      </button>
    </section>
  );
}
