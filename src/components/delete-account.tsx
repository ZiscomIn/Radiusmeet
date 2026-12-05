import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { DELETE_KEEPS, DELETE_REMOVES, deleteMyAccount } from "@/lib/account-delete";
import { signOutAll } from "@/lib/local-api";

/** Task 100: You → Settings → Delete my account (Google Play account deletion requirement). */
export function DeleteAccountBox() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [relogin, setRelogin] = useState(false);

  async function confirm() {
    setBusy(true);
    setErr(null);
    const r = await deleteMyAccount(password);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      setRelogin(Boolean(r.needsRecentLogin));
      return;
    }
    await signOutAll();
    qc.clear();
    void navigate({ to: "/login" });
  }

  return (
    <div className="mt-6 border-t border-border pt-4" data-testid="settings-delete">
      <p className="text-xs text-muted">Settings</p>
      {!open ? (
        <button
          type="button"
          data-testid="delete-account"
          className="mt-2 w-full rounded-full border border-red-500/50 px-4 py-2.5 text-sm font-medium text-red-500"
          onClick={() => setOpen(true)}
        >
          Delete my account
        </button>
      ) : (
        <div className="mt-2 rounded-2xl border border-red-500/60 bg-bg p-3 text-sm" data-testid="delete-confirm">
          <p className="font-medium text-red-500">Delete your account for good?</p>
          <p className="mt-2 text-xs text-muted">This removes:</p>
          <ul className="ml-4 list-disc text-xs">
            {DELETE_REMOVES.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="mt-2 text-xs text-muted">We keep only:</p>
          <ul className="ml-4 list-disc text-xs">
            {DELETE_KEEPS.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Anything left on our servers is removed within 30 days. This can't be undone.
          </p>
          <input
            type="password"
            data-testid="delete-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password to confirm"
            className="mt-3 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm"
          />
          {err ? <p className="mt-2 text-xs text-red-500" data-testid="delete-error">{err}</p> : null}
          {relogin ? (
            <button type="button" className="mt-1 text-xs text-gold underline" onClick={() => void signOutAll().then(() => { qc.clear(); void navigate({ to: "/login" }); })}>
              Sign out now
            </button>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              data-testid="delete-confirm-btn"
              disabled={busy || !password}
              onClick={() => void confirm()}
              className="rounded-full bg-red-600 px-4 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Delete my account"}
            </button>
            <button type="button" className="rounded-full border border-border px-4 py-1.5 text-sm" onClick={() => { setOpen(false); setPassword(""); setErr(null); }}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
