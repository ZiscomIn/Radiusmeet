import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminReviewPhotoAction, getPhotoReviewQueue } from "@/lib/local-api";

/** Task 84: photos held by the on-device check (borderline adult, or the check could not run). */
export function PhotoReviewAdmin() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-photo-reviews"], queryFn: () => getPhotoReviewQueue() });
  const act = useMutation({
    mutationFn: (p: { key: string; action: "approve" | "reject" }) => adminReviewPhotoAction({ data: p }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-photo-reviews"] }),
  });
  const rows = q.data ?? [];
  return (
    <section className="mt-6 rounded-3xl border border-border bg-surface p-4" data-testid="admin-photo-reviews">
      <h2 className="text-lg font-medium text-gold">Photo review</h2>
      <p className="text-xs text-muted">
        Held photos are hidden from others until approved. Reject removes the photo.
      </p>
      <ul className="mt-3 space-y-3">
        {!rows.length ? <li className="text-sm text-muted">{q.isPending ? "Loading…" : "Nothing to review"}</li> : null}
        {rows.map((r) => (
          <li key={r.key} data-testid="photo-review-row" className="flex gap-3 rounded-2xl border border-border bg-surface p-3 text-sm">
            <img src={r.data} alt="Held photo" className="h-24 w-24 rounded-lg object-cover" />
            <div className="flex-1">
              <p className="font-medium">{r.name}</p>
              {r.email ? <p className="text-xs text-muted">{r.email}</p> : null}
              <p className="text-xs text-muted">{r.main ? "Main photo" : "Extra photo"}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" data-testid="photo-approve" className="rounded-full bg-primary px-3 py-1 text-xs text-primary-fg"
                  disabled={act.isPending} onClick={() => act.mutate({ key: r.key, action: "approve" })}>
                  Approve
                </button>
                <button type="button" data-testid="photo-reject" className="rounded-full border border-border px-3 py-1 text-xs"
                  disabled={act.isPending} onClick={() => act.mutate({ key: r.key, action: "reject" })}>
                  Reject
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
