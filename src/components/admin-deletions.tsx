import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listDeletionsForAdmin, markDeletionDone } from "@/lib/account-delete";
import type { AccountDeletion } from "@/lib/local-store";

const DAY = 86_400_000;

/** Task 100: deleted accounts; the admin removes the leftover server data by hand within 30 days. */
export function DeletionsAdmin() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-deletions"], queryFn: () => listDeletionsForAdmin() });
  const mark = useMutation({
    mutationFn: (a: { row: AccountDeletion; done: boolean }) => markDeletionDone(a.row, a.done),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-deletions"] }),
  });
  const rows = q.data ?? [];
  return (
    <section className="mt-6 rounded-3xl border border-border bg-surface p-4" data-testid="admin-deletions">
      <h2 className="text-lg font-medium text-gold">Deletions ({rows.filter((r) => !r.done).length} to finish)</h2>
      <p className="mt-1 text-xs text-muted">
        Accounts deleted in the app. Remove the listed leftovers by hand (Firebase console) before the due date: keep
        reports/bans 1 year and anonymised purchase/payout records.
      </p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted">None.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {rows.map((r) => (
            <li key={`${r.source}-${r.id}`} data-testid="deletion-row" className="rounded-2xl border border-border bg-bg p-3 text-xs">
              <p className="font-mono">{r.userId}</p>
              <p className="text-muted">
                Deleted {new Date(r.at).toLocaleDateString()} · due {new Date(r.at + 30 * DAY).toLocaleDateString()} · {r.source}
              </p>
              <p className="text-muted">Leftover: {r.leftover.length ? r.leftover.join(", ") : "nothing (device only)"}</p>
              <label className="mt-1 flex items-center gap-2">
                <input type="checkbox" checked={Boolean(r.done)} onChange={(e) => mark.mutate({ row: r, done: e.target.checked })} />
                Done
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
