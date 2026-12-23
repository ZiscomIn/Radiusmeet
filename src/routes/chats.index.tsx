import { WelcomeCard } from "@/components/welcome";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MessageCircle, MoreVertical, Plus, Search, X } from "lucide-react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { LeaveMeetConfirm, MeetNewPeopleFlow } from "@/components/meet-new-people";
import { finishMeetInvite, noteFirstUse, shouldShowMeetInvite } from "@/lib/meet-invite";
import { addContact, getMe, signOutAll, getContacts, listInbox, openContactChat, removeContact, respondContact, setFindable } from "@/lib/local-api";
import { maskName, maskText } from "@/lib/word-filter";
import { isChatPaywallEnabled, isTokenPacksEnabled } from "@/lib/economy";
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

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=app.radiusmeet.android";
const INVITE_TEXT = `Chat with me for free on RadiusMeet. Get the app: ${PLAY_STORE_URL}`;

/**
 * Tasks 108 / 111: invite someone. Native share sheet (Capacitor Share) if the plugin is there,
 * else the browser share sheet, else copy the text.
 */
async function invitePeople(): Promise<string> {
  try {
    const native = typeof window !== "undefined" && Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
    if (native) {
      const { Share } = await import("@capacitor/share");
      await Share.share({ title: "RadiusMeet", text: INVITE_TEXT, dialogTitle: "Invite to RadiusMeet" });
      return "Invite ready: pick an app to send it.";
    }
  } catch {
    /* cancelled or not available: try the next way */
  }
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
    return "Invite text with the RadiusMeet link copied. Paste it in WhatsApp, SMS or email.";
  } catch {
    return INVITE_TEXT;
  }
}

/** WhatsApp-style time: 9:28 AM today, Yesterday, else a short date. */
function rowTime(at: number | null | undefined): string {
  if (!at) return "";
  const d = new Date(at);
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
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
 * Task 108: WhatsApp-style home. Tab 1 = free chats with contacts, tab 2 = "Explore"
 * (Discover, chats with new people), active only while Discoverable (top right) is ON.
 */
type HomeChip = "all" | "unread";

/** One row in the Task 110 home list: a chat (contact or new person) or a contact with no chat yet. */
type HomeRow = {
  key: string;
  name: string;
  age: number | null;
  contact: boolean;
  convId: string | null;
  peerId: string;
  body: string;
  locked: boolean;
  at: number;
  unread: number;
  demo: boolean;
};

/**
 * Task 110: WhatsApp-style home. Title bar (RadiusMeet, Explore Mode switch, ⋮ menu with Admin /
 * Sign out), Search, chips, one chat list newest first, round "+" = Add a contact sheet.
 * The Personal Chats | Explore tabs only exist while Explore Mode is ON.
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
  const [sheet, setSheet] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [backLine, setBackLine] = useState<string | null>(null);
  const silencedCalls = useSilencedCalls();
  const navigate = useNavigate();
  // Task 66 step 2: one gentle invite card after 3 days of use (only while OFF, never repeated).
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const uid = meQ.data?.profile?.user_id ?? "";
  const isAdmin = Boolean(meQ.data?.profile?.is_admin);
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
  // Task 108b: number bubbles on the home tabs. Explore: stranger messages + silenced
  // calls (none while Explore Mode is OFF). Contacts: unread contact activity. Hidden on the open tab.
  const badges: Record<HomeTab, number> = {
    contacts: q.data?.contact_unread ?? 0,
    find: discoverable ? (q.data?.stranger_unread ?? 0) + silencedCalls : 0,
  };
  const onList = active === "contacts" || !discoverable;
  const tabBtn = (id: HomeTab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={active === id}
      data-testid={`chats-tab-${id}`}
      onClick={() => setActive(id)}
      className={`flex-1 rounded-full px-3 py-1.5 text-sm ${active === id ? "bg-primary text-primary-fg font-semibold" : "text-muted"}`}
    >
      <span className="relative inline-block">
        {label}
        {active !== id && badges[id] > 0 ? (
          <span
            data-testid={`tab-badge-${id}`}
            aria-label={`${badges[id]} new`}
            className="absolute -top-2.5 -right-4 min-w-5 rounded-full bg-primary px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-primary-fg"
          >
            {badges[id] > 99 ? "99+" : badges[id]}
          </span>
        ) : null}
      </span>
    </button>
  );
  const item = "block w-full rounded-xl px-3 py-2 text-left text-sm";
  return (
    <div className="px-4">
      <div className="flex items-center justify-between gap-2">
        <h1 data-testid="home-title" className="font-display text-2xl tracking-tight text-primary">
          RadiusMeet
        </h1>
        <div className="flex items-center gap-1">
          <button
            type="button"
            role="switch"
            aria-checked={discoverable}
            aria-label="Explore Mode"
            aria-describedby="explore-mode-help"
            data-testid="discoverable-button"
            onClick={() => (discoverable ? setLeave(true) : setFlow(true))}
            className="flex min-h-11 items-center gap-2 px-1 text-xs font-semibold text-fg"
          >
            Explore Mode
            <span aria-hidden="true" className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${discoverable ? "bg-primary" : "bg-muted"}`}>
              <span className={`size-5 rounded-full bg-white shadow-sm motion-safe:transition-transform ${discoverable ? "translate-x-4" : "translate-x-0"}`} />
            </span>
          </button>
          <span id="explore-mode-help" className="sr-only">
            Turning off Explore Mode hides Explore and makes you appear offline to people there. Personal Chats stay available.
          </span>
          <div className="relative">
            <button
              type="button"
              aria-label="Home menu"
              data-testid="chats-menu"
              className="grid size-9 place-items-center rounded-full text-fg"
              onClick={() => setMenu((v) => !v)}
            >
              <MoreVertical className="size-5" />
            </button>
            {menu ? (
              <div className="absolute right-0 z-30 mt-1 w-60 rounded-2xl border border-border bg-surface p-1 shadow-lg" role="menu">
                <button type="button" role="menuitem" data-testid="menu-add-contact" className={item} onClick={() => { setMenu(false); setSheet(true); }}>
                  Add a contact
                </button>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="menu-invite"
                  className={item}
                  onClick={() => {
                    setMenu(false);
                    void invitePeople().then(setNote);
                  }}
                >
                  Invite people
                </button>
                {discoverable ? (
                  <button type="button" role="menuitem" data-testid="menu-leave-meet" className={item} onClick={() => { setMenu(false); setLeave(true); }}>
                    Turn off Explore Mode
                  </button>
                ) : (
                  <button type="button" role="menuitem" data-testid="menu-enter-meet" className={item} onClick={() => { setMenu(false); setFlow(true); }}>
                    Turn on Explore Mode
                  </button>
                )}
                {isAdmin ? (
                  <Link to="/admin" role="menuitem" data-testid="menu-admin" className={`${item} text-gold`} onClick={() => setMenu(false)}>
                    Admin
                  </Link>
                ) : null}
                <button
                  type="button"
                  role="menuitem"
                  data-testid="menu-sign-out"
                  className={`${item} text-muted`}
                  onClick={() => {
                    setMenu(false);
                    void signOutAll();
                    void navigate({ to: "/login" });
                  }}
                >
                  Sign out
                </button>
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
      {discoverable ? (
        <div className="mt-3 flex gap-1 rounded-full border border-border p-1" role="tablist">
          {tabBtn("contacts", "Personal Chats")}
          {tabBtn("find", "Explore")}
        </div>
      ) : null}
      {invite && onList ? (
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
      {onList && uid && !isAdmin && <WelcomeCard key={uid} />}
      {onList ? <HomeList inbox={q.data?.conversations ?? []} discoverable={discoverable} /> : (
        <MeetChats rows={strangerRows} loading={q.isPending} wallet={q.data?.wallet} onFind={() => void navigate({ to: "/discover" })} />
      )}
      {onList && (
        <button
          type="button"
          aria-label="Add a contact"
          data-testid="home-fab"
          onClick={() => setSheet(true)}
          className="fixed bottom-24 right-[max(1rem,calc(50%-15rem))] z-20 grid size-14 place-items-center rounded-[1.1rem] bg-primary text-primary-fg shadow-lg"
        >
          <Plus className="size-7" />
        </button>
      )}
      {sheet ? <AddContactSheet onClose={() => setSheet(false)} /> : null}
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
  const discoverButton = (
    <button type="button" className="mt-3 min-h-11 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white" onClick={onFind}>
      Discover nearby
    </button>
  );
  return (
    <>
      <p className="mt-3 text-sm text-muted">
        {wallet?.has_plan
          ? `${wallet.credits} tokens`
          : isChatPaywallEnabled()
            ? isTokenPacksEnabled()
              ? "Free tier: limited chats & messages. Buy Starter for full access."
              : "10 messages a day free to new people · contacts always free"
            : "10 messages a day free · low early prices for the rest"}
      </p>
      <ul className="mt-4 space-y-2">
        {rows.length === 0 && !loading ? (
          <li data-testid="inbox-empty" className="flex flex-col items-center rounded-3xl border border-border bg-surface px-6 py-10 text-center">
            <span className="empty-float text-5xl" aria-hidden>💬</span>
            <p className="mt-3 font-display text-xl">No conversations yet</p>
            <p className="mt-1 text-sm text-muted">Meet someone nearby and say hi.</p>
            {discoverButton}
          </li>
        ) : null}
        {rows.map((c) => <ChatRow key={c.id} c={c} />)}
      </ul>
      {rows.length > 0 ? (
        <div className="mt-8 flex flex-col items-center text-center text-sm text-muted">
          <span className="empty-float text-4xl" aria-hidden>✨</span>
          <p className="mt-2">Want more people to talk to?</p>
          {discoverButton}
        </div>
      ) : null}
    </>
  );
}


/** Task 110: Search + chips + one chat list (newest first). Contact requests sit on top. */
function HomeList({ inbox, discoverable }: { inbox: InboxRow[]; discoverable: boolean }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const cq = useQuery({ queryKey: ["contacts"], queryFn: () => getContacts() });
  const d = cq.data;
  const [search, setSearch] = useState("");
  const [chip, setChip] = useState<HomeChip>("all");
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["contacts"] }), qc.invalidateQueries({ queryKey: ["inbox"] })]);
  // Task 110b: only All / Unread; the list is contacts only.
  const chipNow: HomeChip = chip;

  const rows: HomeRow[] = [];
  const seen = new Set<string>();
  for (const c of inbox) {
    // Task 110b: chats with new people (incl. demo profiles) live only in the Explore tab.
    if (!c.contact) continue;
    seen.add(c.peer_id);
    rows.push({
      key: c.id,
      name: c.peer_name,
      age: c.contact ? null : c.peer_age,
      contact: c.contact,
      convId: c.id,
      peerId: c.peer_id,
      body: c.last_body ? maskText(c.last_body).text : "",
      locked: c.locked_preview,
      at: c.last_at ? Date.parse(c.last_at) || 0 : 0,
      unread: c.unread,
      demo: c.peer_demo,
    });
  }
  for (const c of d?.contacts ?? []) {
    if (seen.has(c.peerId)) continue;
    rows.push({ key: c.id, name: c.name, age: null, contact: true, convId: null, peerId: c.peerId, body: c.lastBody ? maskText(c.lastBody).text : "", locked: false, at: 0, unread: c.unread, demo: false });
  }
  rows.sort((a, b) => b.at - a.at);
  const needle = search.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (needle && !maskName(r.name).toLowerCase().includes(needle) && !r.name.toLowerCase().includes(needle)) return false;
    if (chipNow === "unread") return r.unread > 0;
    return true;
  });

  async function open(r: HomeRow) {
    if (r.convId) {
      void navigate({ to: "/chats/$id", params: { id: r.convId } });
      return;
    }
    const o = await openContactChat({ data: { peerId: r.peerId } });
    if (o.ok) void navigate({ to: "/chats/$id", params: { id: o.conversationId } });
  }

  const chips: [HomeChip, string][] = [["all", "All"], ["unread", "Unread"]];
  void discoverable;
  return (
    <div className="mt-3" data-testid="contacts-tab">
      <label className="flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 ring-1 ring-border">
        <Search className="size-4 text-muted" aria-hidden />
        <input
          data-testid="home-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search"
          aria-label="Search chats"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
        />
        {search ? (
          <button type="button" aria-label="Clear search" onClick={() => setSearch("")} className="text-muted">
            <X className="size-4" />
          </button>
        ) : null}
      </label>
      <div className="mt-3 flex gap-2 overflow-x-auto" role="group" aria-label="Filter chats">
        {chips.map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`home-chip-${id}`}
            aria-pressed={chipNow === id}
            onClick={() => setChip(id)}
            className={`shrink-0 rounded-full px-3.5 py-1 text-sm ${chipNow === id ? "bg-primary/20 font-semibold text-primary" : "bg-surface text-muted ring-1 ring-border"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {d?.incoming.length ? (
        <section className="mt-4">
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

      <ul className="mt-2" data-testid="home-list">
        {d && rows.length === 0 ? (
          <li data-testid="contacts-empty" className="mt-2 rounded-2xl border border-border bg-surface px-4 py-5 text-center text-sm text-muted">
            No chats yet. Tap + to add someone with their exact email or phone number.
          </li>
        ) : null}
        {rows.length > 0 && shown.length === 0 ? (
          <li data-testid="home-no-match" className="px-2 py-6 text-center text-sm text-muted">
            {needle ? `No chats match "${search.trim()}".` : "Nothing here."}
          </li>
        ) : null}
        {shown.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              data-testid={r.contact ? "contact-row" : "home-row"}
              onClick={() => void open(r)}
              className="flex w-full items-center gap-3 rounded-[0.9rem] px-1 py-2.5 text-left active:bg-surface"
            >
              <div className="size-12 shrink-0 overflow-hidden rounded-full">
                <Portrait name={r.name} className="text-base [&>span]:text-xl" />
              </div>
              <div className="min-w-0 flex-1 border-b border-border/60 pb-2.5">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate font-semibold text-fg" data-testid="home-row-name">
                    {maskName(r.name)}
                    {r.age ? `, ${r.age}` : ""}
                  </p>
                  <span data-testid="home-row-time" className={`shrink-0 text-[11px] ${r.unread > 0 ? "font-semibold text-primary" : "text-muted"}`}>
                    {rowTime(r.at)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <p className="min-w-0 flex-1 truncate text-sm text-muted">
                    {r.body || "Say hello"}
                    {r.locked ? " · locked" : ""}
                  </p>
                  {r.demo ? (
                    <span data-testid="inbox-demo-label" className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">
                      Demo profile
                    </span>
                  ) : r.contact ? (
                    <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted">Free</span>
                  ) : null}
                  {r.unread > 0 ? (
                    <span
                      data-testid="home-row-unread"
                      aria-label={`${r.unread} unread`}
                      className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-fg"
                    >
                      {r.unread > 99 ? "99+" : r.unread}
                    </span>
                  ) : null}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-center text-xs text-muted">Messages and calls in Personal Chats are always free.</p>
    </div>
  );
}

/** Task 110 "+" sheet: Add a contact (exact email / phone) + "can find me"; task 111 invite on no match. */
function AddContactSheet({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const cq = useQuery({ queryKey: ["contacts"], queryFn: () => getContacts() });
  const d = cq.data;
  const [query, setQuery] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string; notFound: boolean } | null>(null);
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["contacts"] }), qc.invalidateQueries({ queryKey: ["inbox"] })]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    setInviteNote(null);
    const r = await addContact({ data: { query } });
    setBusy(false);
    setMsg({ ok: r.ok, text: r.message ?? (r.ok ? "Request sent." : "Couldn't send the request."), notFound: !r.ok && r.reason === "not_found" });
    if (r.ok) setQuery("");
    await refresh();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Add a contact"
        data-testid="add-contact-sheet"
        className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-bg p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-xl">Add a contact</p>
          <button type="button" aria-label="Close" data-testid="add-contact-close" className="grid size-9 place-items-center rounded-full text-muted" onClick={onClose}>
            <X className="size-5" />
          </button>
        </div>
        <div data-testid="free-chat-card" className="mt-2 flex items-center gap-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-3 text-black shadow">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/30" aria-hidden>
            <MessageCircle className="size-5" />
          </span>
          <p className="text-sm">
            <span className="font-semibold">Free chat:</span> contacts you add here chat with you for free, no tokens.
          </p>
        </div>
        <form className="mt-3 flex gap-2" onSubmit={(e) => void send(e)}>
          <input
            data-testid="contact-query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Exact email or phone number"
            inputMode="email"
            autoComplete="off"
            className="min-w-0 flex-1 rounded-full border border-border bg-surface px-4 py-2 text-sm"
          />
          <button type="submit" data-testid="contact-add" disabled={busy || !query.trim()} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50">
            {busy ? "Sending…" : "Send request"}
          </button>
        </form>
        <p className="mt-1 text-[11px] text-muted">The request appears in their app. No email or SMS is sent.</p>
        {msg ? (
          <div data-testid="contact-result" className={`mt-2 rounded-2xl px-3 py-2 text-sm ${msg.ok ? "bg-emerald-500/15 text-emerald-500" : "bg-gold/10 text-gold"}`}>
            <p data-testid="contact-msg">{msg.text}</p>
            {msg.notFound ? (
              <button
                type="button"
                data-testid="contact-invite"
                className="mt-2 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg"
                onClick={() => void invitePeople().then(setInviteNote)}
              >
                Not on RadiusMeet yet? Invite them
              </button>
            ) : null}
            {inviteNote ? <p data-testid="contact-invite-note" className="mt-1 text-xs">{inviteNote}</p> : null}
          </div>
        ) : null}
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
            <span className="block text-[11px] text-muted">On by default. Only an exact number or email finds you; turn off anytime.</span>
          </span>
        </label>
        {d?.outgoing.length ? (
          <section className="mt-3 border-t border-border pt-3">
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
    </div>
  );
}
