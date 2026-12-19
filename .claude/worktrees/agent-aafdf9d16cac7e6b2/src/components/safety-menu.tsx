import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { blockPeer, getSafetyState, REPORT_REASONS, reportPeer } from "@/lib/local-api";
import type { ReportReason } from "@/lib/local-store";

/**
 * "Report / Block" button + sheet, used on every chat and call screen (task 6).
 * Reports go to the admin panel; blocking stops messages, calls and gifts both ways.
 */
export function SafetyMenu({
  conversationId,
  peerName,
  context,
  onBlocked,
  className = "",
}: {
  conversationId: string;
  peerName: string;
  context: "chat" | "call";
  /** Called after the user blocks (e.g. the call screen hangs up). */
  onBlocked?: () => void;
  className?: string;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [done, setDone] = useState<string | null>(null);
  const safety = useQuery({
    queryKey: ["safety", conversationId],
    queryFn: () => getSafetyState({ data: { conversationId } }),
  });
  const blockedByMe = Boolean(safety.data?.blockedByMe);

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["safety", conversationId] });
    await qc.invalidateQueries({ queryKey: ["chat", conversationId] });
  };

  const block = useMutation({
    mutationFn: (blocked: boolean) => blockPeer({ data: { conversationId, blocked } }),
    onSuccess: async (res, blocked) => {
      await refresh();
      if (res.ok) {
        setDone(blocked ? `${peerName} is blocked.` : `${peerName} is unblocked.`);
        if (blocked) onBlocked?.();
      }
    },
  });

  const report = useMutation({
    mutationFn: () =>
      reportPeer({ data: { conversationId, reason: reason as ReportReason, details, context, alsoBlock } }),
    onSuccess: async (res) => {
      await refresh();
      if (!res.ok) {
        setDone(res.message);
        return;
      }
      setDone(alsoBlock ? "Thanks. Report sent to our team, and this person is blocked." : "Thanks. Report sent to our team.");
      if (alsoBlock) onBlocked?.();
    },
  });

  function close() {
    setOpen(false);
    setDone(null);
    setReason("");
    setDetails("");
  }

  return (
    <>
      <button
        type="button"
        aria-label="Report or block"
        className={`rounded-full border border-border px-3 py-1.5 text-xs ${className}`}
        onClick={() => setOpen(true)}
      >
        ⚑
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={close}>
          <div
            role="dialog"
            aria-label="Report or block"
            className="w-full max-w-md rounded-t-3xl border border-border bg-surface p-5 text-fg"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-display text-xl">Safety · {peerName}</p>
            {done ? (
              <>
                <p className="mt-3 text-sm" data-testid="safety-done">
                  {done}
                </p>
                <button type="button" className="mt-4 w-full rounded-full border border-border py-2 text-sm" onClick={close}>
                  Close
                </button>
              </>
            ) : (
              <>
                <p className="mt-1 text-xs text-muted">Reports are private. The other person is not told.</p>
                <label className="mt-4 block text-sm" htmlFor="report-reason">
                  Report reason
                </label>
                <select
                  id="report-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as ReportReason)}
                  className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm"
                >
                  <option value="">Choose…</option>
                  {REPORT_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <textarea
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="What happened? (optional)"
                  maxLength={1000}
                  className="mt-2 h-20 w-full rounded-xl border border-border bg-bg px-3 py-2 text-sm"
                />
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} />
                  Also block {peerName}
                </label>
                <button
                  type="button"
                  disabled={!reason || report.isPending}
                  onClick={() => report.mutate()}
                  className="mt-4 w-full rounded-full bg-primary py-2 text-sm font-semibold text-primary-fg disabled:opacity-50"
                >
                  Send report
                </button>
                <button
                  type="button"
                  disabled={block.isPending}
                  onClick={() => block.mutate(!blockedByMe)}
                  className="mt-2 w-full rounded-full border border-border py-2 text-sm"
                >
                  {blockedByMe ? `Unblock ${peerName}` : `Block ${peerName}`}
                </button>
                <button type="button" className="mt-2 w-full py-1 text-xs text-muted" onClick={close}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
