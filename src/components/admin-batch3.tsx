/**
 * Admin panel sections for batch 3:
 *  - withdraw requests with the per-payer breakdown, approve / reject, and "Ready to pay" (task 25)
 *  - people with 3+ reports, with their badge; ban (badge shown first) or block from chosen users (task 28)
 *  - selfie review: ok / warn (auto-ban in 2 days) / ban (task 29)
 *  - Star toggle (task 27)
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  adminBanUser,
  adminBlockFromUsers,
  adminReviewSelfieAction,
  adminSetStarProfile,
  adminSetWithdraw,
  badgeChip,
} from "@/lib/local-api";
import type { SpenderBadge } from "@/lib/economy";
import type { PayoutMethod, WithdrawLine } from "@/lib/local-store";

type Req = {
  id: string;
  displayName: string;
  email: string;
  phone: string;
  amountUsd: number;
  earnedTokens?: number;
  status: string;
  createdAt: number;
  payout?: PayoutMethod;
  breakdown?: WithdrawLine[];
  autoApproved?: boolean;
  fulfillNote?: string;
  ledgerCheck?: { lines: WithdrawLine[]; share: number; claimed: number; mismatch: boolean };
};

function payoutText(p?: PayoutMethod) {
  if (!p) return "No payout details";
  if (p.method === "upi") return `UPI: ${p.upiId}`;
  if (p.method === "bank") return `Bank: ${p.accountName} · ${p.accountNumber} · IFSC ${p.ifsc}`;
  return `PayPal: ${p.email}`;
}

const KIND_LABEL: Record<string, string> = {
  text: "paid messages",
  unlock_text: "unlocked messages",
  unlock_gift: "unlocked gifts",
  unlock_photo: "unlocked photos",
  gift: "gifts",
  gift_tokens: "gift tokens",
  call_connect: "call connect",
  call_minute: "call minutes",
};

export function WithdrawAdmin({ requests, onNote }: { requests: Req[]; onNote: (s: string) => void }) {
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: (p: { requestId: string; status: "approved" | "paid" | "rejected" }) => adminSetWithdraw({ data: p }),
    onSuccess: (res) => {
      onNote(res.ok ? "Request updated" : (res.message ?? "Failed"));
      void qc.invalidateQueries({ queryKey: ["admin-dash"] });
    },
  });
  const pending = requests.filter((r) => r.status === "pending");
  const ready = requests.filter((r) => r.status === "approved");
  const card = (r: Req, ready: boolean) => (
    <li key={r.id} className="rounded-2xl border border-border bg-surface p-4 text-sm" data-testid={ready ? "ready-row" : "withdraw-row"}>
      <p className="font-medium">
        {r.displayName} · ${r.amountUsd.toFixed(2)}
        {r.earnedTokens != null ? <span className="text-muted"> ({r.earnedTokens} tokens)</span> : null}
      </p>
      <p className="text-muted">
        {r.email} · {r.phone} · asked {new Date(r.createdAt).toLocaleDateString()}
      </p>
      <p className="text-xs text-gold">{payoutText(r.payout)}</p>
      {r.fulfillNote ? <p className="text-xs text-muted">{r.fulfillNote}</p> : null}
      {r.breakdown?.length ? (
        <table className="mt-2 w-full text-left text-xs" data-testid="withdraw-breakdown">
          <thead className="text-muted">
            <tr>
              <th>Paid by</th>
              <th>What</th>
              <th>Tokens</th>
              <th>Her 10%</th>
            </tr>
          </thead>
          <tbody>
            {r.breakdown.map((l) => (
              <tr key={l.spenderId} className="border-t border-border">
                <td className="py-1">{l.spenderName}</td>
                <td>
                  {Object.entries(l.kinds)
                    .map(([k, n]) => `${KIND_LABEL[k] ?? k} ${n}`)
                    .join(", ")}
                </td>
                <td>{l.tokens}</td>
                <td>{l.share}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {r.ledgerCheck ? (
        <div className="mt-2 text-xs" data-testid="withdraw-ledger">
          <p className={r.ledgerCheck.mismatch ? "font-semibold text-red-400" : "text-emerald-400"} data-testid={r.ledgerCheck.mismatch ? "withdraw-mismatch" : "withdraw-match"}>
            {r.ledgerCheck.mismatch
              ? `Mismatch: claims ${r.ledgerCheck.claimed}, server ledger shows ${r.ledgerCheck.share}. Check before paying.`
              : `Server ledger matches (${r.ledgerCheck.share}).`}
          </p>
          {r.ledgerCheck.lines.length ? (
            <ul className="text-muted">
              {r.ledgerCheck.lines.map((l) => (
                <li key={l.spenderId}>
                  {l.spenderName}: {Object.entries(l.kinds).map(([k, n]) => `${KIND_LABEL[k] ?? k} ${n}`).join(", ")} · {l.tokens} tokens · {l.share}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {ready ? (
          <button
            type="button"
            className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg"
            onClick={() => set.mutate({ requestId: r.id, status: "paid" })}
          >
            Mark paid
          </button>
        ) : (
          <button
            type="button"
            className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg"
            onClick={() => set.mutate({ requestId: r.id, status: "approved" })}
          >
            Approve
          </button>
        )}
        <button
          type="button"
          className="rounded-full border border-border px-3 py-1 text-xs"
          onClick={() => set.mutate({ requestId: r.id, status: "rejected" })}
        >
          Reject
        </button>
      </div>
    </li>
  );
  return (
    <>
      <section className="mt-6" data-testid="admin-withdraw">
        <h2 className="text-lg font-medium text-gold">
          Withdraw requests {pending.length ? <span className="rounded-full bg-primary px-2 text-xs text-primary-fg">{pending.length}</span> : null}
        </h2>
        <p className="text-xs text-muted">
          Each request shows who paid, what they bought and her 10%. Requests you don't handle within 7 days are checked
          automatically and move to "Ready to pay" when the records match.
        </p>
        <ul className="mt-3 space-y-2">
          {!pending.length ? <li className="text-sm text-muted">No pending requests</li> : null}
          {pending.map((r) => card(r, false))}
        </ul>
      </section>
      <section className="mt-6" data-testid="admin-ready-to-pay">
        <h2 className="text-lg font-medium text-gold">Ready to pay</h2>
        <p className="text-xs text-muted">Send these by hand (UPI / bank / PayPal), then mark them paid.</p>
        <ul className="mt-3 space-y-2">
          {!ready.length ? <li className="text-sm text-muted">Nothing to pay</li> : null}
          {ready.map((r) => card(r, true))}
        </ul>
      </section>
    </>
  );
}

type Flagged = {
  peerId: string;
  name: string;
  email: string;
  reporters: number;
  reasons: string[];
  badge: SpenderBadge;
  star: boolean;
  banned: boolean;
  blockedFrom: string[];
};

type SelfieRow = {
  userId: string;
  name: string;
  email: string;
  photo: string | null;
  selfie: { data: string; pose: string; at: number } | null;
  review: string;
  warnAt: number | null;
  banned: boolean;
};

export function SafetyAdmin({
  flagged,
  selfies,
  users,
  onNote,
}: {
  flagged: Flagged[];
  selfies: SelfieRow[];
  users: Array<{ userId: string; displayName: string; email: string; star?: boolean; badge?: SpenderBadge; banned?: boolean }>;
  onNote: (s: string) => void;
}) {
  const qc = useQueryClient();
  const done = (res: { ok: boolean; message?: string }) => {
    onNote(res.ok ? "Saved" : (res.message ?? "Failed"));
    void qc.invalidateQueries({ queryKey: ["admin-dash"] });
  };
  const ban = useMutation({ mutationFn: (p: { userId: string; banned: boolean }) => adminBanUser({ data: p }), onSuccess: done });
  const blockFrom = useMutation({
    mutationFn: (p: { userId: string; emails: string[] }) => adminBlockFromUsers({ data: p }),
    onSuccess: done,
  });
  const review = useMutation({
    mutationFn: (p: { userId: string; action: "ok" | "warn" | "ban" }) => adminReviewSelfieAction({ data: p }),
    onSuccess: done,
  });
  const star = useMutation({ mutationFn: (p: { userId: string; star: boolean }) => adminSetStarProfile({ data: p }), onSuccess: done });
  const [blockEmails, setBlockEmails] = useState<Record<string, string>>({});

  const confirmBan = (userId: string, name: string, badge: SpenderBadge | undefined, starred?: boolean) => {
    // The ban button shows the person's badge first (don't auto-ban high spenders by mistake).
    const chip = badgeChip(badge, starred) ?? "no badge";
    if (typeof window !== "undefined" && !window.confirm(`Ban ${name}? Badge: ${chip}.`)) return;
    ban.mutate({ userId, banned: true });
  };

  return (
    <>
      <section className="mt-6 rounded-3xl border border-border bg-surface p-4" data-testid="admin-flagged">
        <h2 className="text-lg font-medium text-gold">
          Reported 3+ times{" "}
          {flagged.filter((f) => !f.banned).length ? (
            <span className="rounded-full bg-primary px-2 text-xs text-primary-fg">{flagged.filter((f) => !f.banned).length}</span>
          ) : null}
        </h2>
        <p className="text-xs text-muted">Already hidden from the people who reported them. Ban, or block them only from some users.</p>
        <ul className="mt-3 space-y-2">
          {!flagged.length ? <li className="text-sm text-muted">Nobody flagged</li> : null}
          {flagged.map((f) => (
            <li key={f.peerId} className="rounded-2xl border border-border bg-surface p-4 text-sm" data-testid="flagged-row">
              <p className="font-medium">
                {f.name} <span data-testid="flagged-badge" className="text-gold">{badgeChip(f.badge, f.star)}</span>
                {f.banned ? <span className="ml-2 text-xs text-primary">banned</span> : null}
              </p>
              <p className="text-xs text-muted">
                {f.email} · {f.reporters} people · {f.reasons.join(", ")}
                {f.blockedFrom.length ? ` · blocked from ${f.blockedFrom.length} users` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {f.banned ? (
                  <button type="button" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => ban.mutate({ userId: f.peerId, banned: false })}>
                    Unban
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="ban-button"
                    className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg"
                    onClick={() => confirmBan(f.peerId, f.name, f.badge, f.star)}
                  >
                    Ban ({badgeChip(f.badge, f.star)})
                  </button>
                )}
                <input
                  className="min-w-0 flex-1 rounded-xl border border-border bg-bg px-2 py-1 text-xs"
                  placeholder="Block only from: emails, comma separated"
                  value={blockEmails[f.peerId] ?? ""}
                  onChange={(e) => setBlockEmails((m) => ({ ...m, [f.peerId]: e.target.value }))}
                />
                <button
                  type="button"
                  className="rounded-full border border-border px-3 py-1 text-xs"
                  onClick={() => blockFrom.mutate({ userId: f.peerId, emails: (blockEmails[f.peerId] ?? "").split(",") })}
                >
                  Block from them
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-3xl border border-border bg-surface p-4" data-testid="admin-selfies">
        <h2 className="text-lg font-medium text-gold">Selfie review</h2>
        <p className="text-xs text-muted">
          Accounts are approved straight away. Look when you have time: OK, warn (banned automatically in 2 days unless they
          upload a correct selfie), or ban.
        </p>
        <ul className="mt-3 space-y-2">
          {!selfies.length ? <li className="text-sm text-muted">Nothing to review</li> : null}
          {selfies.map((r) => (
            <li key={r.userId} className="flex gap-3 rounded-2xl border border-border bg-surface p-3 text-sm" data-testid="selfie-row">
              {r.selfie ? <img src={r.selfie.data} alt="Selfie" className="h-24 w-18 rounded-lg object-cover" /> : null}
              {r.photo ? <img src={r.photo} alt="Profile" className="h-24 w-18 rounded-lg object-cover" /> : null}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{r.name}</p>
                <p className="text-xs text-muted">{r.email}</p>
                <p className="text-xs text-muted">Pose: {r.selfie?.pose ?? "none"}</p>
                {r.review === "warned" && r.warnAt ? (
                  <p className="text-xs text-gold">Warned {new Date(r.warnAt).toLocaleString()}</p>
                ) : null}
                {r.banned ? <p className="text-xs text-primary">Banned</p> : null}
                <div className="mt-1 flex gap-2">
                  <button type="button" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => review.mutate({ userId: r.userId, action: "ok" })}>
                    OK
                  </button>
                  <button type="button" data-testid="selfie-warn" className="rounded-full border border-gold px-3 py-1 text-xs text-gold" onClick={() => review.mutate({ userId: r.userId, action: "warn" })}>
                    Warn
                  </button>
                  <button type="button" className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg" onClick={() => review.mutate({ userId: r.userId, action: "ban" })}>
                    Ban
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-3xl border border-border bg-surface p-4" data-testid="admin-star">
        <h2 className="text-lg font-medium text-gold">Badges and Star</h2>
        <p className="text-xs text-muted">Spender badges come from the last 30 days. Only you can give ⭐ Star.</p>
        <ul className="mt-2 space-y-1 text-sm">
          {users.map((u) => (
            <li key={u.userId} className="flex items-center justify-between gap-2 border-b border-border py-1">
              <span className="min-w-0 truncate">
                {u.displayName} <span className="text-xs text-muted">{badgeChip(u.badge, u.star)}</span>
                {u.banned ? <span className="ml-1 text-xs text-primary">banned</span> : null}
              </span>
              <span className="flex gap-1">
                <button type="button" className="rounded-full border border-border px-2 py-0.5 text-xs" onClick={() => star.mutate({ userId: u.userId, star: !u.star })}>
                  {u.star ? "Remove Star" : "Give Star"}
                </button>
                {u.banned ? (
                  <button type="button" className="rounded-full border border-border px-2 py-0.5 text-xs" onClick={() => ban.mutate({ userId: u.userId, banned: false })}>
                    Unban
                  </button>
                ) : (
                  <button type="button" className="rounded-full border border-border px-2 py-0.5 text-xs" onClick={() => confirmBan(u.userId, u.displayName, u.badge, u.star)}>
                    Ban
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
