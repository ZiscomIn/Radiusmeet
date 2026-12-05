import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { listInbox } from "@/lib/local-api";
import { maskName, maskText } from "@/lib/word-filter";
import { isChatPaywallEnabled } from "@/lib/economy";

export const Route = createFileRoute("/chats/")({
  component: () => (
    <AppGate>
      <Inbox />
    </AppGate>
  ),
});

function Inbox() {
  const q = useQuery({ queryKey: ["inbox"], queryFn: () => listInbox() });
  const rows = q.data?.conversations ?? [];
  const wallet = q.data?.wallet;
  const navigate = useNavigate();
  return (
    <div className="px-5">
      <h1 className="font-display text-3xl">Chats</h1>
      <p className="mt-1 text-sm text-muted">
        {wallet?.has_plan
          ? `${wallet.credits} credits`
          : isChatPaywallEnabled()
            ? "Free tier: limited chats & messages. Buy Starter for full access."
            : "Text chat is free · gifts & calls use credits"}
      </p>
      <ul className="mt-6 space-y-2">
        {rows.length === 0 && !q.isPending ? (
          <li data-testid="inbox-empty" className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center">
            <span className="empty-float text-5xl" aria-hidden>💬</span>
            <p className="mt-3 font-display text-xl">No conversations yet</p>
            <p className="mt-1 text-sm text-muted">Meet someone nearby and say hi.</p>
            <button type="button" className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg" onClick={() => void navigate({ to: "/discover" })}>
              Find people
            </button>
          </li>
        ) : null}
        {rows.map((c) => (
          <li key={c.id}>
            <Link
              to="/chats/$id"
              params={{ id: c.id }}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3"
            >
              <div className="size-11 shrink-0 overflow-hidden rounded-full">
                <Portrait name={c.peer_name} className="text-base [&>span]:text-xl" />
              </div>
              <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-fg">
                  {maskName(c.peer_name)}
                  {c.peer_age ? `, ${c.peer_age}` : ""}
                </p>
                {c.unread > 0 ? (
                  <span className="ml-auto shrink-0 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-black" aria-label={`${c.unread} unread`}>
                    {c.unread}
                  </span>
                ) : null}
                {c.peer_demo ? (
                  <span data-testid="inbox-demo-label" className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                    Demo profile
                  </span>
                ) : c.peer_online == null ? null : (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    c.peer_online
                      ? "bg-emerald-500/20 text-emerald-400"
                      : "bg-muted/30 text-muted"
                  }`}
                >
                  {c.peer_online ? "Online" : "Offline"}
                </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-sm text-muted">
                {c.last_body ? maskText(c.last_body).text : "Say hello"}
                {c.locked_preview ? " · locked" : ""}
              </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length > 0 && rows.length < 4 ? (
        <div className="mt-8 flex flex-col items-center text-center text-sm text-muted">
          <span className="empty-float text-4xl" aria-hidden>✨</span>
          <p className="mt-2">Want more people to talk to?</p>
          <button type="button" className="mt-3 rounded-full border border-border px-5 py-2 text-sm text-fg" onClick={() => void navigate({ to: "/discover" })}>
            Discover nearby
          </button>
        </div>
      ) : null}
    </div>
  );
}
