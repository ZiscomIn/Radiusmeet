import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { maskName, maskText } from "@/lib/word-filter";
import { openChat } from "@/lib/local-api";
import { clearPendingShare, rememberPendingShare, resolveShareCode } from "@/lib/share-link";

/** Task 46: a shared profile link. Remembered before sign-in, so it opens after sign-up too. */
export const Route = createFileRoute("/p/$code")({
  component: SharedProfileRoute,
});

function SharedProfileRoute() {
  const { code } = Route.useParams();
  // Before AppGate: a signed-out visitor is sent to /login, the code waits for them.
  rememberPendingShare(code);
  return (
    <AppGate>
      <SharedProfile code={code} />
    </AppGate>
  );
}

function SharedProfile({ code }: { code: string }) {
  const navigate = useNavigate();
  const [err, setErr] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["shared-profile", code], queryFn: () => resolveShareCode(code), retry: 1 });
  useEffect(() => {
    if (!q.isPending) clearPendingShare();
  }, [q.isPending]);
  const open = useMutation({
    mutationFn: (peerId: string) => openChat({ data: { peerId, peerKind: "user" } }),
    onSuccess: (r) => {
      if (r.ok) void navigate({ to: "/chats/$id", params: { id: String(r.conversationId) } });
      else if (r.reason === "same_gender") setErr("RadiusMeet connects men and women only, so you can't chat with this profile.");
      else setErr("You've reached today's free chats. Try again tomorrow or add credits.");
    },
    onError: (e) => setErr(e instanceof Error ? e.message : "Could not open the chat."),
  });

  if (q.isPending) return <p className="px-5 py-10 text-center text-muted">Opening profile…</p>;
  const p = q.data;
  if (!p) {
    return (
      <div className="px-5 py-10 text-center" data-testid="shared-missing">
        <p className="font-display text-2xl">Link not found</p>
        <p className="mt-2 text-sm text-muted">This link was reset or sharing was turned off.</p>
        <button className="mt-4 rounded-full border border-border px-4 py-2 text-sm" onClick={() => void navigate({ to: "/discover" })}>
          Go to Discover
        </button>
      </div>
    );
  }
  return (
    <div className="px-5" data-testid="shared-profile">
      <article className="mt-4 overflow-hidden rounded-3xl border border-border bg-surface">
        <div className="flex gap-1 overflow-x-auto">
          {(p.photos.length ? p.photos : [null]).map((src, i) => (
            <div key={i} className={p.photos.length > 1 ? "h-72 w-56 shrink-0" : "h-80 w-full"}>
              <Portrait name={p.name} photo={src} />
            </div>
          ))}
        </div>
        <div className="p-5">
          <p className="font-display text-3xl" data-testid="shared-name">
            {maskName(p.name)}
          </p>
          {p.bio ? <p className="mt-2 text-muted">{maskText(p.bio).text}</p> : null}
          {p.hobbies.length ? <p className="mt-2 text-xs text-muted">Hobbies: {p.hobbies.join(", ")}</p> : null}
          {p.isMe ? (
            <p className="mt-4 text-sm text-gold" data-testid="shared-is-me">
              This is your own profile link.
            </p>
          ) : (
            <button
              className="mt-4 w-full rounded-full bg-primary py-3 font-semibold text-primary-fg"
              disabled={open.isPending}
              onClick={() => open.mutate(p.userId)}
            >
              {open.isPending ? "Opening…" : "Say hi"}
            </button>
          )}
          {err ? (
            <p className="mt-2 text-sm text-muted" data-testid="shared-error">
              {err}
            </p>
          ) : null}
        </div>
      </article>
    </div>
  );
}
