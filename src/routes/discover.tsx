import { isTokenPacksEnabled } from "@/lib/economy";
import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { useCardTilt } from "@/lib/card-tilt";
import { BadgeCoin, badgeKindFor } from "@/components/badge-coin";
import { dismissFoundingWelcome, getMe, listDiscover, openChat, refreshMyArea, setDiscoverRadius } from "@/lib/local-api";
import { AREA_REFRESH_MS, getLocationConsent, RADIUS_CHOICES, setLocationConsent, WIDEN_TO_KM, type RadiusChoice } from "@/lib/geo";
import { statusLabel } from "@/lib/presence";
import { maskName, maskText } from "@/lib/word-filter";
import { CHAT_GOALS, type ChatGoal } from "@/lib/public-card";

export const Route = createFileRoute("/discover")({
  component: () => (
    <AppGate>
      <DiscoverGate />
    </AppGate>
  ),
});

/** Task 66: Contacts-only accounts have no Discover; they enter Meet new people from Chats. */
function DiscoverGate() {
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  if (meQ.isPending) return null;
  if (meQ.data?.profile && meQ.data.profile.discoverable === false) return <Navigate to="/chats" />;
  return <Discover />;
}

function Discover() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  // Task 66 step 2: filter by chat goals (any of the chosen ones).
  const [goalFilter, setGoalFilter] = useState<ChatGoal[]>([]);
  const q = useQuery({
    queryKey: ["discover", goalFilter.join("|")],
    queryFn: () => listDiscover(goalFilter.length ? { data: { goals: goalFilter } } : undefined),
  });
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const welcome = meQ.data?.founding_welcome ?? null;
  const [i, setI] = useState(0);
  const [consent, setConsent] = useState(() => getLocationConsent());
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [radiusMsg, setRadiusMsg] = useState<string | null>(null);

  // Task 37/49: the rounded area is refreshed only while the app is open (on open, then every
  // few minutes while the page is visible; never in the background).
  useEffect(() => {
    const tick = () => {
      if (getLocationConsent() !== "granted") return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void refreshMyArea().then((r) => {
        if (r.ok && r.message !== "home") void qc.invalidateQueries({ queryKey: ["discover"] });
      });
    };
    tick();
    const t = setInterval(tick, AREA_REFRESH_MS);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [qc]);

  async function allowLocation() {
    setLocMsg("Getting your approximate area…");
    const r = await refreshMyArea();
    if (r.ok) {
      setLocationConsent("granted");
      setConsent("granted");
      setLocMsg(null);
      await qc.invalidateQueries({ queryKey: ["discover"] });
    } else {
      setLocMsg(`${r.message ?? "Could not get location."} Discover uses your city instead.`);
    }
  }
  function declineLocation() {
    setLocationConsent("declined");
    setConsent("declined");
  }
  async function pickRadius(r: RadiusChoice) {
    const res = setDiscoverRadius({ data: { radius: r } });
    if (!res.ok) {
      setRadiusMsg(res.message);
      return;
    }
    setRadiusMsg(null);
    setI(0);
    await qc.invalidateQueries({ queryKey: ["discover"] });
  }
  const [limitMsg, setLimitMsg] = useState<string | null>(null);
  const open = useMutation({
    mutationFn: (p: { peerId: string; peerKind: "sample" | "user" }) => openChat({ data: p }),
    onSuccess: (res) => {
      if (res.ok === false) {
        setLimitMsg(
          res.reason === "same_gender"
            ? "RadiusMeet connects men and women only."
            : isTokenPacksEnabled()
              ? "Free limit: you can chat with up to 10 people. Buy Starter for unlimited chats."
              : "Free limit: you can chat with up to 10 people for now.",
        );
        return;
      }
      setLimitMsg(null);
      void navigate({ to: "/chats/$id", params: { id: res.conversationId } });
    },
  });
  const people = q.data?.people ?? [];
  const idx = people.length ? i % people.length : 0;
  const person = people[idx];
  // Task 101: swipe left/right (touch + mouse) or the arrow buttons to move between cards.
  const go = (d: number) => setI((n) => (people.length ? (((n % people.length) + d) % people.length + people.length) % people.length : 0));
  const [dragX, setDragX] = useState(0);
  const cardRef = useRef<HTMLElement | null>(null);
  useCardTilt(cardRef, person?.id);
  const [dragStart, setDragStart] = useState<number | null>(null);
  function onPointerDown(e: React.PointerEvent) {
    setDragStart(e.clientX);
    setDragX(0);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (dragStart != null) setDragX(e.clientX - dragStart);
  }
  function onPointerEnd() {
    if (dragStart == null) return;
    if (dragX <= -50) go(1);
    else if (dragX >= 50) go(-1);
    setDragStart(null);
    setDragX(0);
  }
  const area = q.data?.area ?? "";
  const radius = q.data?.radius ?? 20;
  const radiusText =
    radius === "world" ? "worldwide" : radius === "country" ? "in my country" : `within ${radius} km`;
  const onlineCount = q.data?.onlineCount ?? 0;
  const offlineCount = q.data?.offlineCount ?? 0;

  return (
    <div className="px-5">
      <p className="text-sm text-muted">
        {area
          ? `Around ${area}${q.data?.searchFrom === "home" ? " (home area)" : ""} · ${radiusText}`
          : "Set your area in setup to find people nearby."}
      </p>
      <div data-testid="radius-picker" className="chip-scroll mt-2 flex gap-1.5 overflow-x-auto pb-1 pr-6">
        {RADIUS_CHOICES.map((r) => {
          const locked = r.silver && !q.data?.canWorldwide;
          return (
            <button
              key={String(r.id)}
              type="button"
              data-radius={String(r.id)}
              aria-pressed={radius === r.id}
              onClick={() => void pickRadius(r.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs ${
                radius === r.id ? "bg-primary text-primary-fg" : "border border-border bg-bg text-fg"
              } ${locked ? "opacity-60" : ""}`}
            >
              {r.label}
              {locked ? " (Silver)" : ""}
            </button>
          );
        })}
      </div>
      {radiusMsg ? (
        <p data-testid="radius-msg" className="mt-1 text-xs text-gold">
          {radiusMsg}
        </p>
      ) : null}
      {welcome ? (
        <div data-testid="founding-welcome" className="mt-2 rounded-2xl border border-gold/50 bg-gold/10 px-3 py-2 text-xs">
          <p className="font-semibold text-fg">
            You're one of the first members{welcome.city ? ` in ${welcome.city}` : ""} 🎉
          </p>
          <p className="mt-1 text-muted">
            Thanks for joining early. You get the Founding member badge and {welcome.credits} free tokens.
          </p>
          <button
            type="button"
            className="mt-2 rounded-full bg-primary px-3 py-1 text-primary-fg"
            onClick={() => {
              dismissFoundingWelcome();
              void qc.invalidateQueries({ queryKey: ["me"] });
            }}
          >
            Thanks!
          </button>
        </div>
      ) : null}
      {/* Task 49: shown once to everyone, even when a city is already known. */}
      {consent === null && !q.isPending ? (
        <div data-testid="location-ask" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-lg" aria-hidden>📍</span>
            <p className="flex-1 font-semibold text-fg">Find people near you?</p>
            <button type="button" className="rounded-full bg-primary px-3 py-1 text-primary-fg" onClick={() => void allowLocation()}>
              Allow location
            </button>
            <button type="button" className="rounded-full border border-border px-3 py-1" onClick={declineLocation}>
              Not now
            </button>
          </div>
          <details className="mt-1 text-muted">
            <summary className="cursor-pointer">Why?</summary>
            Used only while the app is open; we keep a rounded ~1 km area. Others see "about X km away" and your
            city, never your exact spot or a map pin.
          </details>
        </div>
      ) : null}
      {locMsg ? <p className="mt-1 text-xs text-muted">{locMsg}</p> : null}
      {!q.isPending && q.data?.suggestWiden ? (
        <p data-testid="widen-offer" className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs">
          Only a few people in this range.{" "}
          <button type="button" className="font-semibold text-gold underline" onClick={() => void pickRadius(WIDEN_TO_KM)}>
            Widen to {WIDEN_TO_KM} km?
          </button>
        </p>
      ) : null}
      {limitMsg ? (
        <p className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-gold">
          {limitMsg}{" "}
          <button type="button" className="underline" onClick={() => navigate({ to: "/wallet" })}>
            Open wallet
          </button>
        </p>
      ) : null}
      {!q.isPending && (onlineCount > 0 || offlineCount > 0) ? (
        <p className="mt-1 text-xs text-muted">
          {onlineCount > 0 ? (
            <span className="text-gold">{onlineCount} online</span>
          ) : (
            <span>No online members yet</span>
          )}
          {offlineCount > 0 ? <span> · {offlineCount} more {radius === "world" ? "worldwide" : "nearby"}</span> : null}
        </p>
      ) : null}

      {!q.isPending && onlineCount === 0 && offlineCount === 0 && (q.data?.demoCount ?? 0) > 0 ? (
        <p data-testid="demo-only" className="mt-1 text-xs text-muted">
          No members here yet · showing demo profiles until real people join
        </p>
      ) : null}
      <div className="mt-2 flex gap-1 overflow-x-auto pb-1" data-testid="goal-filter" aria-label="Filter by chat goal">
        {CHAT_GOALS.map((g) => {
          const on = goalFilter.includes(g);
          return (
            <button
              key={g}
              type="button"
              aria-pressed={on}
              data-testid="goal-filter-chip"
              onClick={() => {
                setI(0);
                setGoalFilter((cur) => (on ? cur.filter((x) => x !== g) : [...cur, g]));
              }}
              className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs ${on ? "bg-primary text-primary-fg" : "border border-border text-muted"}`}
            >
              {g}
            </button>
          );
        })}
      </div>
      {q.isPending ? <p className="mt-10 text-muted">Looking around…</p> : null}
      {!q.isPending && !person ? (
        <p className="mt-10 text-muted">
          {goalFilter.length
            ? "No one with these chat goals here yet. Try another goal."
            : "No one in your area yet. Check that your city or area is set in You → Edit profile."}
        </p>
      ) : null}

      {person ? (
        <div className="card-stage mt-4">
        <article
          ref={cardRef}
          data-testid="discover-card"
          className={`card-frame card-tilt relative overflow-hidden rounded-[2rem]${dragStart == null ? "" : " dragging"}`}
          style={{ ["--drag" as string]: `${dragX}px` }}
        >
          <div
            data-testid="discover-swipe"
            className="relative h-64 max-h-[38dvh] min-h-52 cursor-grab touch-pan-y select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            onPointerLeave={onPointerEnd}
          >
            <Portrait name={person.name} photo={person.photo} hue={person.hue} hideInitial />
            {badgeKindFor(person) ? <BadgeCoin kind={badgeKindFor(person)!} /> : null}
            <div className="force-dark absolute inset-x-0 bottom-0 bg-gradient-to-t from-bg via-bg/70 to-transparent px-5 pt-5 pb-3">
              <div className="mb-1 flex items-center gap-2">
                {person.demo ? (
                  <span
                    data-testid="demo-label"
                    className="glass rounded-full px-2 py-0.5 text-[10px] font-semibold text-fg"
                  >
                    Demo profile
                  </span>
                ) : person.online ? (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                    Online
                  </span>
                ) : (
                  <span className="rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white/85">
                    Offline
                  </span>
                )}
                {statusLabel(person.status) ? (
                  <span
                    data-testid="discover-status"
                    className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold"
                  >
                    {statusLabel(person.status)}
                  </span>
                ) : null}
                {person.founding && badgeKindFor(person) !== "founding" ? (
                  <span data-testid="discover-founding" className="whitespace-nowrap rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-semibold text-gold">
                    🌱 Founding
                  </span>
                ) : null}
              </div>
              <p className="font-display text-3xl">
                {maskName(person.name)}
                {person.ageRange ? <span data-testid="discover-age">, {person.ageRange}</span> : null}
              </p>
              <p className="text-gold">{person.tagline}</p>
              {person.distanceLabel ? (
                <p data-testid="discover-distance" className="mt-1 text-sm text-fg/90">
                  {person.distanceLabel}
                </p>
              ) : null}
              {person.goals.length ? (
                <div className="mt-1 flex flex-wrap gap-1" data-testid="discover-goals">
                  {person.goals.map((g) => (
                    <span key={g} className="whitespace-nowrap rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white">{g}</span>
                  ))}
                </div>
              ) : null}
              {person.kind === "sample" ? (
                <p data-testid="demo-note" className="mt-1 text-xs text-muted">
                  Demo profile, not a real person · chat and 3D gifts are free
                </p>
              ) : (
                <p className="mt-1 text-xs text-muted">Signed-in member</p>
              )}
            </div>
          </div>
          <span className="glass-sheen" aria-hidden />
          <p className="line-clamp-2 px-5 pt-3 pb-3 text-sm text-muted">{maskText(person.bio).text}</p>
          <div className="flex gap-3 px-5 pb-4">
            <button
              className="flex-1 rounded-full border border-border py-2.5"
              onClick={() => go(1)}
            >
              Next
            </button>
            <button
              className="flex-1 rounded-full bg-primary py-2.5 font-semibold text-primary-fg"
              disabled={open.isPending}
              onClick={() => open.mutate({ peerId: person.id, peerKind: person.kind })}
            >
              {open.isPending ? "Opening…" : "Say hi"}
            </button>
          </div>
        </article>
        </div>
      ) : null}
      {people.length > 1 ? (
        <div className="mt-2 text-center text-xs text-muted">
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              aria-label="Previous profile"
              data-testid="discover-prev"
              className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-2xl leading-none text-fg shadow-sm"
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <p data-testid="discover-counter" className="min-w-12 text-sm font-semibold text-fg">
              {idx + 1} / {people.length}
            </p>
            <button
              type="button"
              aria-label="Next profile"
              data-testid="discover-next"
              className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-2xl leading-none text-fg shadow-sm"
              onClick={() => go(1)}
            >
              ›
            </button>
          </div>
          {people.length <= 15 ? (
            <div className="mt-1 flex justify-center gap-1" aria-hidden>
              {people.map((p, n) => (
                <span key={p.id} className={`h-1.5 w-1.5 rounded-full ${n === idx ? "bg-gold" : "bg-muted/40"}`} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
