import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { LeaveMeetConfirm, MeetNewPeopleFlow } from "@/components/meet-new-people";
import { finishMeetInvite, noteFirstUse, shouldShowMeetInvite } from "@/lib/meet-invite";
import { addContact, getMe, getContacts, listInbox, openContactChat, removeContact, respondContact, setFindable } from "@/lib/local-api";
import { maskName, maskText } from "@/lib/word-filter";
import { isChatPaywallEnabled } from "@/lib/economy";
import { SHARE_BASE_URL } from "@/lib/share-link";
import { comeBackLine, getHomeTab, getSilencedStrangerCalls, setHomeTab, type HomeTab } from "@/lib/stranger-world";

export const Route = createFileRoute("/chats/")({
  component: () => (
    <AppGate>
      <Inbox />
    </AppGate>
  ),
});

type InboxRow = Awaited<ReturnType<typeof listInbox>>["conversations"][number];

const INVITE_TEXT = `Chat with me for free on RadiusMeet: ${SHARE_BASE_URL}`;

/** Task 108: "Invite people" from the top menu (share sheet, or copy the text). */
async function invitePeople(): Promise<string> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({ title: "RadiusMeet", text: INVITE_TEXT });
      return "Invite sent.";
    }
  } catch {
    /* cancelled: fall back to copying */
  }
  try {
    await navigator.clipboard.writeText(INVITE_TEXT);
    return "Invite text copied. Paste it in any app.";
  } catch {
    return INVITE_TEXT;
  }
}

function useSilencedCalls() {
  const [n, setN] = useState(() => getSilencedStrangerCalls());
  useEffect(() => {
    const f = () => setN(getSilencedStrangerCalls());
    window.addEventListener("rm-stranger-world", f);
    return () => window.removeEventListener("rm-stranger-world", f);
  }, []);
  return n;
}

/**
 * Task 108: WhatsApp-style home. Tab 1 = free chats with contacts, tab 2 = "Find new people"
 * (Discover, chats with new people), active only while Discoverable (top right) is ON.
 */
function Inbox() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["inbox"], queryFn: () => listInbox() });
  const discoverable = q.data?.discoverable ?? false;
  const [active, setActiveState] = useState<HomeTab>(() => getHomeTab());
  const setActive = (t: HomeTab) => {
    setHomeTab(t);
    setActiveState(t);
  };
  const [menu, setMenu] = useState(false);
  const [flow, setFlow] = useState(false);
  const [leave, setLeave] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [backLine, setBackLine] = useState<string | null>(null);
  const silencedCalls = useSilencedCalls();
  const navigate = useNavigate();
  // Task 66 step 2: one gentle invite card after 3 days of use (only while OFF, never repeated).
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const uid = meQ.data?.profile?.user_id ?? "";
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    if (!uid || !q.data) return;
    noteFirstUse(uid);
    setInvite(shouldShowMeetInvite(uid, discoverable));
  }, [uid, q.data, discoverable]);
  const closeInvite = () => {
    finishMeetInvite(uid);
    setInvite(false);
  };
  const refreshAll = async () => {
    await Promise.all(["inbox", "me", "discover", "contacts"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
  };
  const strangerRows = (q.data?.conversations ?? []).filter((c) => !c.contact);
  // Task 108b: number bubbles on the home tabs. Find new people: stranger messages + silenced
  // calls (none while Find friends is OFF). Contacts: unread contact activity. Hidden on the open tab.
  const badges: Record<HomeTab, number> = {
    contacts: q.data?.contact_unread ?? 0,
    find: discoverable ? (q.data?.stranger_unread ?? 0) + silencedCalls : 0,
  };
  const tabBtn = (id: HomeTab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={active === id}
      data-testid={`chats-tab-${id}`}
      onClick={() => setActive(id)}
      className={`flex-1 rounded-full px-3 py-1.5 text-sm ${active === id ? "bg-primary text-primary-fg font-semibold" : "text-muted"} ${id === "find" && !discoverable ? "opacity-60" : ""}`}
    >
      <span className="relative inline-block">
        {label}
        {active !== id && badges[id] > 0 ? (
          <span
            data-testid={`tab-badge-${id}`}
            aria-label={`${badges[id]} new`}
            className="absolute -top-2.5 -right-4 min-w-5 rounded-full bg-emerald-500 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-black"
          >
            {badges[id] > 99 ? "99+" : badges[id]}
          </span>
        ) : null}
      </span>
    </button>
  );
  return (
    <div className="px-5">
      <div className="flex items-start justify-between gap-2">
        <h1 className="mt-1 font-display text-3xl">Chats</h1>
        <div className="flex items-start gap-2">
          <div className="flex flex-col items-center">
            <div className="relative">
              <button
                type="button"
                role="switch"
                aria-checked={discoverable}
                aria-label="Find friends"
                data-testid="discoverable-button"
                onClick={() => (discoverable ? setLeave(true) : setFlow(true))}
                className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  discoverable ? "border-primary bg-primary/15 text-primary" : "border-border bg-surface text-muted"
                }`}
              >
                <span className={`size-2 rounded-full ${discoverable ? "bg-emerald-400" : "bg-muted"}`} aria-hidden />
                Find friends {discoverable ? "ON" : "OFF"}
              </button>
            </div>
            <span className="mt-0.5 text-[10px] text-muted">New people nearby</span>
          </div>
          <div className="relative">
            <button
              type="button"
              aria-label="Chats menu"
              data-testid="chats-menu"
              className="rounded-full border border-border px-3 py-1.5 text-lg leading-none"
              onClick={() => setMenu((v) => !v)}
            >
              ⋮
            </button>
            {menu ? (
              <div className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-border bg-surface p-1 shadow-lg" role="menu">
                <button type="button" role="menuitem" className="block w-full rounded-xl px-3 py-2 text-left text-sm" onClick={() => { setMenu(false); setActive("contacts"); }}>
                  Add a contact
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="menu-invite"
                  className="block w-full rounded-xl px-3 py-2 text-left text-sm"
                  onClick={() => {
                    setMenu(false);
                    void invitePeople().then(setNote);
                  }}
                >
                  Invite people
                </button>
                {discoverable ? (
                  <button type="button" role="menuitem" data-testid="menu-leave-meet" className="block w-full rounded-xl px-3 py-2 text-left text-sm" onClick={() => { setMenu(false); setLeave(true); }}>
                    Turn off Find friends
                  </button>
                ) : (
                  <button type="button" role="menuitem" data-testid="menu-enter-meet" className="block w-full rounded-xl px-3 py-2 text-left text-sm" onClick={() => { setMenu(false); setFlow(true); }}>
                    Turn on Find friends
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {note ? <p data-testid="invite-note" className="mt-2 text-xs text-gold">{note}</p> : null}
      {backLine && discoverable ? (
        <p data-testid="come-back-line" className="mt-2 rounded-2xl border border-primary/40 bg-primary/10 px-3 py-2 text-sm">
          {backLine}
        </p>
      ) : null}
      <div className="mt-3 flex gap-1 rounded-full border border-border p-1" role="tablist">
        {tabBtn("contacts", "Contacts")}
        {tabBtn("find", "Find new people")}
      </div>
      {invite && active === "contacts" ? (
        <div data-testid="meet-invite" className="mt-4 rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
          <div className="flex items-start gap-3">
            <span className="text-2xl" aria-hidden>👋</span>
            <div className="flex-1">
              <p className="font-medium">Want to find new friends nearby?</p>
              <p className="mt-0.5 text-xs text-muted">Optional. Your contacts don't change and you can turn it off any time.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" data-testid="meet-invite-open" className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-fg" onClick={() => { closeInvite(); setFlow(true); }}>
                  Have a look
                </button>
                <button type="button" data-testid="meet-invite-dismiss" className="rounded-full border border-border px-3 py-1 text-xs" onClick={closeInvite}>
                  No thanks
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {active === "contacts" ? <ContactsTab /> : discoverable ? (
        <MeetChats rows={strangerRows} loading={q.isPending} wallet={q.data?.wallet} onFind={() => void navigate({ to: "/discover" })} />
      ) : (
        <div className="mt-5" data-testid="find-off">
          <div data-testid="meet-card" className="rounded-3xl border border-border bg-surface px-5 py-6 text-center">
            <div className="pointer-events-none opacity-40 grayscale" aria-hidden>
              <span className="text-4xl">👋</span>
              <p className="mt-2 font-display text-xl">Find new people</p>
              <p className="mt-1 text-sm text-muted">Discover cards, search and chats with new people nearby.</p>
            </div>
            <p className="mt-3 text-sm text-muted">
              Find friends is off: new people see you offline. They can still message you; you'll see it when you turn it on.
            </p>
            <button type="button" data-testid="meet-enter" className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg" onClick={() => setFlow(true)}>
              Turn on Find friends
            </button>
          </div>
        </div>
      )}
      {flow ? (
        <MeetNewPeopleFlow
          onClose={() => setFlow(false)}
          onEntered={(n) => {
            setFlow(false);
            setBackLine(comeBackLine(n));
            setActive("find");
            void refreshAll();
          }}
        />
      ) : null}
      {leave ? (
        <LeaveMeetConfirm
          onClose={() => setLeave(false)}
          onLeft={() => {
            setLeave(false);
            setBackLine(null);
            setActive("contacts");
            void refreshAll();
          }}
        />
      ) : null}
    </div>
  );
}

function ChatRow({ c, paused }: { c: InboxRow; paused?: boolean }) {
  return (
    <li>
      <Link to="/chats/$id" params={{ id: c.id }} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3">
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
            {paused ? (
              <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">Paused</span>
            ) : c.peer_demo ? (
              <span data-testid="inbox-demo-label" className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                Demo profile
              </span>
            ) : c.peer_online == null ? null : (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${c.peer_online ? "bg-emerald-500/20 text-emerald-400" : "bg-muted/30 text-muted"}`}>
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
  );
}

function MeetChats({
  rows,
  loading,
  wallet,
  onFind,
}: {
  rows: InboxRow[];
  loading: boolean;
  wallet?: Awaited<ReturnType<typeof listInbox>>["wallet"];
  onFind: () => void;
}) {
  return (
    <>
      <p className="mt-3 text-sm text-muted">
        {wallet?.has_plan
          ? `${wallet.credits} credits`
          : isChatPaywallEnabled()
            ? "Free tier: limited chats & messages. Buy Starter for full access."
            : "10 messages a day free · low early prices for the rest"}
      </p>
      <ul className="mt-4 space-y-2">
        {rows.length === 0 && !loading ? (
          <li data-testid="inbox-empty" className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center">
            <span className="empty-float text-5xl" aria-hidden>💬</span>
            <p className="mt-3 font-display text-xl">No conversations yet</p>
            <p className="mt-1 text-sm text-muted">Meet someone nearby and say hi.</p>
            <button type="button" className="mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg" onClick={onFind}>
              Find people
            </button>
          </li>
        ) : null}
        {rows.map((c) => <ChatRow key={c.id} c={c} />)}
      </ul>
      {rows.length > 0 && rows.length < 4 ? (
        <div className="mt-8 flex flex-col items-center text-center text-sm text-muted">
          <span className="empty-float text-4xl" aria-hidden>✨</span>
          <p className="mt-2">Want more people to talk to?</p>
          <button type="button" className="mt-3 rounded-full border border-border px-5 py-2 text-sm text-fg" onClick={onFind}>
            Discover nearby
          </button>
        </div>
      ) : null}
    </>
  );
}

function ContactsTab() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const cq = useQuery({ queryKey: ["contacts"], queryFn: () => getContacts() });
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const d = cq.data;
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["contacts"] }), qc.invalidateQueries({ queryKey: ["inbox"] })]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    const r = await addContact({ data: { query } });
    setBusy(false);
    setMsg(r.message ?? null);
    if (r.ok) setQuery("");
    await refresh();
  }
  async function open(peerId: string) {
    const r = await openContactChat({ data: { peerId } });
    if (r.ok) void navigate({ to: "/chats/$id", params: { id: r.conversationId } });
  }

  return (
    <div className="mt-4 space-y-5" data-testid="contacts-tab">
      <p className="text-sm text-muted">Chats with your contacts are always free: no credits, any time.</p>

      {d?.incoming.length ? (
        <section>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Contact requests</p>
          <ul className="mt-2 space-y-2">
            {d.incoming.map((r) => (
              <li key={r.id} data-testid="contact-request" className="flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2">
                <p className="min-w-0 flex-1 truncate text-sm">
                  <span className="font-medium">{maskName(r.name)}</span> wants to add you
                </p>
                <button type="button" data-testid="contact-accept" className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-fg" onClick={() => void respondContact({ data: { id: r.id, accept: true } }).then(refresh)}>
                  Accept
                </button>
                <button type="button" data-testid="contact-decline" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => void respondContact({ data: { id: r.id, accept: false } }).then(refresh)}>
                  Decline
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Contacts</p>
        <ul className="mt-2 space-y-2">
          {d && d.contacts.length === 0 ? (
            <li data-testid="contacts-empty" className="rounded-2xl border border-border bg-surface px-4 py-5 text-center text-sm text-muted">
              No contacts yet. Add someone below with their exact email or phone number.
            </li>
          ) : null}
          {d?.contacts.map((c) => (
            <li key={c.id}>
              <button type="button" data-testid="contact-row" className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3 text-left" onClick={() => void open(c.peerId)}>
                <div className="size-11 shrink-0 overflow-hidden rounded-full">
                  <Portrait name={c.name} className="text-base [&>span]:text-xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    {maskName(c.name)}
                    <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">Free</span>
                    {c.unread > 0 ? <span className="ml-auto rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-black">{c.unread}</span> : null}
                  </p>
                  <p className="mt-0.5 truncate text-sm text-muted">{c.lastBody ? maskText(c.lastBody).text : "Say hello"}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-3">
        <p className="text-sm font-medium">Add a contact</p>
        <div data-testid="free-chat-card" className="mt-2 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-3 text-black shadow">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/30" aria-hidden>
            <MessageCircle className="size-5" />
          </span>
          <p className="text-sm">
            <span className="font-semibold">Free chat:</span> contacts you add here chat with you for free, no tokens.
          </p>
        </div>
        <form className="mt-2 flex gap-2" onSubmit={(e) => void send(e)}>
          <input
            data-testid="contact-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Exact email or phone number"
            inputMode="email"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-full border border-border bg-bg px-4 py-2 text-sm"
          />
          <button type="submit" data-testid="contact-add" disabled={busy || !query.trim()} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50">
            Send request
          </button>
        </form>
        {msg ? <p data-testid="contact-msg" className="mt-2 text-xs text-gold">{msg}</p> : null}
        {d ? <p className="mt-1 text-[11px] text-muted" data-testid="contact-left">{d.searchesLeft} of {d.perDay} searches left today</p> : null}
        <label className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-sm">
          <input
            type="checkbox"
            data-testid="findable-switch"
            checked={Boolean(d?.findable)}
            onChange={(e) => void setFindable({ data: { on: e.target.checked } }).then(refresh)}
            className="mt-1"
          />
          <span>
            People who have my number/email can find me
            <span className="block text-[11px] text-muted">Off by default. Only an exact match finds you; nobody can browse numbers or emails.</span>
          </span>
        </label>
      </section>

      {d?.outgoing.length ? (
        <section>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Requests sent</p>
          <ul className="mt-2 space-y-2">
            {d.outgoing.map((r) => (
              <li key={r.id} data-testid="contact-outgoing" className="flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{r.label}</span>
                <span className="text-xs text-muted">Waiting</span>
                <button type="button" className="rounded-full border border-border px-3 py-1 text-xs" onClick={() => void removeContact({ data: { id: r.id } }).then(refresh)}>
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
