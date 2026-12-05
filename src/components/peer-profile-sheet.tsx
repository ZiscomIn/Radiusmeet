import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Portrait } from "@/components/portrait";
import { SafetyMenu } from "@/components/safety-menu";
import { badgeChip, getChatPeerProfile, setExtraPhotosAccess } from "@/lib/local-api";
import { SHARE_BASE_URL } from "@/lib/share-link";
import { useWordFilter } from "@/lib/word-filter";

/** Task 83: tap the chat header to see the other person's profile (area + approx distance only). */
export function PeerProfileSheet({ conversationId, onClose }: { conversationId: string; onClose: () => void }) {
  const { mask, maskName } = useWordFilter();
  const [msg, setMsg] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["peer-profile", conversationId],
    queryFn: () => getChatPeerProfile({ data: { conversationId } }),
  });
  const p = q.data;
  const qc = useQueryClient();
  // Task 84: my extra photos stay locked unless I allow this person.
  const toggle = useMutation({
    mutationFn: (allow: boolean) => setExtraPhotosAccess({ data: { conversationId, allow } }),
    onSuccess: (r) => {
      if (!r.ok) setMsg(r.message);
      void qc.invalidateQueries({ queryKey: ["peer-profile", conversationId] });
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const share = async () => {
    // Shares the app, never the person's location or contact details.
    const text = `Meet people nearby on RadiusMeet: ${SHARE_BASE_URL}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setMsg("Link copied.");
      }
    } catch {
      setMsg("Could not share.");
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60" onClick={onClose}>
      <div
        data-testid="peer-profile-sheet"
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        {!p ? (
          <p className="p-5 text-muted">{q.isPending ? "Loading…" : "Profile not available."}</p>
        ) : (
          <>
            <div className="aspect-[4/5] w-full overflow-hidden rounded-t-3xl">
              <Portrait name={p.name} photo={p.photo} hue={p.hue} />
            </div>
            <div className="space-y-2 px-5 pt-4">
              <p className="font-display text-2xl" data-testid="peer-profile-name">
                {maskName(p.name)}
                {p.age ? `, ${p.age}` : ""}
              </p>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {p.sample ? <span className="rounded-full border border-border px-2 py-0.5">Demo profile</span> : null}
                {badgeChip(p.badge, p.star) ? (
                  <span data-testid="peer-profile-badge" className="rounded-full bg-bg px-2 py-0.5">{badgeChip(p.badge, p.star)}</span>
                ) : null}
                {p.founding ? <span className="rounded-full bg-gold/20 px-2 py-0.5 text-gold">🌱 Founding member</span> : null}
              </div>
              {p.area || p.distance ? (
                <p data-testid="peer-profile-place" className="text-sm text-fg/90">
                  {[p.area, p.distance].filter(Boolean).join(", ")}
                </p>
              ) : null}
              {p.bio ? <p className="text-muted" data-testid="peer-profile-bio">{mask(p.bio).text}</p> : null}
              {p.extras.length ? (
                <div data-testid="peer-extra-photos" className="flex gap-2 overflow-x-auto pt-1">
                  {p.extras.map((src, i) => (
                    <img key={i} src={src} alt="" data-testid="peer-extra-photo" className="h-28 w-24 shrink-0 rounded-xl object-cover" />
                  ))}
                </div>
              ) : null}
              {p.canShareExtras ? (
                <button
                  type="button"
                  data-testid="share-extras-toggle"
                  disabled={toggle.isPending}
                  className="rounded-full border border-border px-3 py-1.5 text-xs"
                  onClick={() => toggle.mutate(!p.sharingExtras)}
                >
                  {p.sharingExtras ? "🔓 Your extra photos are visible to them · Lock" : "🔒 Let them see your extra photos"}
                </button>
              ) : null}
              {p.interests.length ? (
                <div className="flex flex-wrap gap-2">
                  {p.interests.map((t) => (
                    <span key={t} className="rounded-full border border-border px-2 py-0.5 text-xs">{t}</span>
                  ))}
                </div>
              ) : null}
              <div className="flex items-center gap-3 pt-3">
                <SafetyMenu conversationId={conversationId} peerName={p.name} context="chat" />
                <button data-testid="peer-profile-share" className="rounded-full border border-border px-3 py-1.5 text-xs" onClick={share}>
                  Share profile
                </button>
                <button className="ml-auto rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-fg" onClick={onClose}>
                  Close
                </button>
              </div>
              {msg ? <p className="text-xs text-muted">{msg}</p> : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
