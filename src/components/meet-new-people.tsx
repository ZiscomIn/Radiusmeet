import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { acceptCommunityRules, getMe, setDiscoverable, setPublicCard } from "@/lib/local-api";
import { ECONOMY } from "@/lib/economy";
import { ABOUT_MAX, ABOUT_PRESETS, CHAT_GOALS, MAX_GOALS, ageRange, type ChatGoal } from "@/lib/public-card";
import { Portrait } from "@/components/portrait";
import { maskName, maskText } from "@/lib/word-filter";

/**
 * Task 66: the deliberate "Enter Meet new people" flow (opened from the Chats menu or the card,
 * never pushed): intro -> 18+ and rules -> public card -> safety tips + what strangers see.
 * Not repeated on return: after the first time it's one confirm step.
 */
export function MeetNewPeopleFlow({ onClose, onEntered }: { onClose: () => void; onEntered: (newFromPeople: number) => void }) {
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const p = meQ.data?.profile;
  const returning = Boolean(p?.meet_intro_done);
  const rulesDone = Boolean(p?.rules_accepted);
  const [step, setStep] = useState(returning ? 4 : 1);
  const after1 = rulesDone ? 3 : 2;
  const [busy, setBusy] = useState(false);
  const firstName = (p?.display_name ?? "").trim().split(/\s+/)[0] ?? "";

  async function enter() {
    setBusy(true);
    const r = await setDiscoverable({ data: { on: true } });
    setBusy(false);
    onEntered(r.ok ? r.newFromPeople : 0);
  }

  const btn = "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50";
  const ghost = "rounded-full border border-border px-5 py-2 text-sm text-fg";
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" data-testid="meet-flow">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-5">
        {!returning ? <p className="text-xs text-muted" data-testid="meet-step">Step {step} of 4</p> : null}
        {step === 1 ? (
          <>
            <h2 className="mt-1 font-display text-2xl">Explore</h2>
            <p className="mt-2 text-sm text-muted">
              Turn on Explore Mode to meet people nearby and keep chatting with them in Explore.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              <li>Your free conversations stay in Personal Chats.</li>
              <li>Use the Explore Mode switch on Home to hide Explore and appear offline to people there.</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={onClose}>Not now</button>
              <button type="button" className={btn} data-testid="meet-next" onClick={() => setStep(after1)}>Continue</button>
            </div>
          </>
        ) : step === 2 ? (
          <>
            <RulesConfirm
              onCancel={onClose}
              cancelLabel="Not now"
              onAccept={() => {
                void acceptCommunityRules();
                setStep(3);
              }}
            />
          </>
        ) : step === 3 ? (
          <>
            <h2 className="mt-1 font-display text-2xl">Your public card</h2>
            <p className="mt-1 text-sm text-muted">What new people see. Change it any time on the You page.</p>
            <PublicCardEditor saveLabel="Looks good" saveTestId="meet-next" onBack={() => setStep(after1 === 2 ? 2 : 1)} onSaved={() => setStep(4)} />
          </>
        ) : (
          <>
            <h2 className="mt-1 font-display text-2xl">{returning ? "Turn on Explore Mode?" : "Stay safe"}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
              <li>New people see your public card: first name, photos, age range, About (if you allow it), chat goals and a rough distance.</li>
              <li>They never see your phone number, email, exact age, area name, contacts, last seen or exact location.</li>
              <li>Never send money or codes. Meet in public places. Report or block anyone from the ⚑ menu.</li>
            </ul>
            {!returning && <p className="mt-3 text-sm font-semibold text-fg" data-testid="meet-welcome-tokens">🎁 You get {ECONOMY.welcomeBonusCredits} welcome tokens to chat with new people</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={onClose}>Not now</button>
              <button type="button" className={btn} data-testid="meet-turn-on" disabled={busy} onClick={() => void enter()}>
                Turn on Explore Mode
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * vc19: the 18+ / rules step in positive wording (end of setup with Explore Mode ON, and the first
 * time an existing user turns Explore Mode on). The full Community rules are behind a link.
 */
export function RulesConfirm({ onAccept, onCancel, cancelLabel = "Back", busy = false, welcomeNote = false }: { onAccept: () => void; onCancel: () => void; cancelLabel?: string; busy?: boolean; welcomeNote?: boolean }) {
  const [adult, setAdult] = useState(false);
  const [kind, setKind] = useState(false);
  return (
    <div data-testid="rules-step">
      <h2 className="mt-1 font-display text-2xl">Welcome to Explore Mode</h2>
      <p className="mt-2 text-sm text-muted">A friendly place to meet people nearby. Please confirm:</p>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" data-testid="meet-adult" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1" />
        <span>I'm 18 or older</span>
      </label>
      <label className="mt-2 flex items-start gap-2 text-sm">
        <input type="checkbox" data-testid="meet-rules" checked={kind} onChange={(e) => setKind(e.target.checked)} className="mt-1" />
        <span>I'll be kind and respectful to everyone</span>
      </label>
      {welcomeNote && <p className="mt-3 text-sm font-semibold text-fg" data-testid="meet-welcome-tokens">🎁 You get {ECONOMY.welcomeBonusCredits} welcome tokens to chat with new people</p>}
      <p className="mt-3 text-xs text-muted">
        Read the full{" "}
        <Link to="/fair-use" target="_blank" data-testid="rules-link" className="underline">Community rules</Link>
      </p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="rounded-full border border-border px-5 py-2 text-sm text-fg" onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50" data-testid="meet-next" disabled={!adult || !kind || busy} onClick={onAccept}>Continue</button>
      </div>
    </div>
  );
}

/** Task 66: leave Meet new people (one confirm). */
export function LeaveMeetConfirm({ onClose, onLeft }: { onClose: () => void; onLeft: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" data-testid="meet-leave">
      <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-5">
        <h2 className="font-display text-2xl">Turn off Explore Mode?</h2>
        <p className="mt-2 text-sm text-muted">
          The Explore tab will disappear and you?ll appear offline to people there. They can still send messages,
          but you won?t get alerts or badges from Explore until you turn it back on. Personal Chats stay available.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="rounded-full border border-border px-5 py-2 text-sm" onClick={onClose}>Stay</button>
          <button
            type="button"
            data-testid="meet-leave-confirm"
            disabled={busy}
            className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg"
            onClick={() => {
              setBusy(true);
              void setDiscoverable({ data: { on: false } }).then(onLeft);
            }}
          >
            Turn off
          </button>
        </div>
      </div>
    </div>
  );
}

type MeProfile = NonNullable<NonNullable<Awaited<ReturnType<typeof getMe>>>["profile"]>;

/**
 * Task 66 step 2: edit the About line (140 chars, presets, emoji ok, bad words refused), whether
 * new people see it (contacts always do), and up to 3 chat goals; with a live public card preview.
 */
export function PublicCardEditor({
  saveLabel = "Save",
  saveTestId = "card-save",
  onSaved,
  onBack,
}: {
  saveLabel?: string;
  saveTestId?: string;
  onSaved?: () => void;
  onBack?: () => void;
}) {
  const qc = useQueryClient();
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const p = meQ.data?.profile;
  if (!p) return null;
  return <PublicCardForm key={p.user_id} p={p} saveLabel={saveLabel} saveTestId={saveTestId} onBack={onBack} onSaved={() => { void qc.invalidateQueries({ queryKey: ["me"] }); onSaved?.(); }} />;
}

function PublicCardForm({ p, saveLabel, saveTestId, onSaved, onBack }: { p: MeProfile; saveLabel: string; saveTestId: string; onSaved: () => void; onBack?: () => void }) {
  const [about, setAbout] = useState(() => Array.from(p.bio ?? "").slice(0, ABOUT_MAX).join(""));
  const [aboutPublic, setAboutPublic] = useState<boolean>(p.about_public !== false);
  const [goals, setGoals] = useState<ChatGoal[]>(() => (p.goals ?? []) as ChatGoal[]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const firstName = (p.display_name ?? "").trim().split(/\s+/)[0] ?? "";
  const len = Array.from(about).length;

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await setPublicCard({ data: { bio: about, aboutPublic, goals } });
    setBusy(false);
    if (!r.ok) return setMsg(r.message);
    setMsg("Saved.");
    onSaved();
  }

  return (
    <div className="mt-3 space-y-3 text-left" data-testid="public-card-editor">
      <label className="block">
        <span className="mb-1 flex justify-between text-sm text-muted">
          <span>About</span>
          <span data-testid="about-count">{len}/{ABOUT_MAX}</span>
        </span>
        <textarea
          data-testid="about-input"
          value={about}
          rows={2}
          onChange={(e) => setAbout(Array.from(e.target.value.replace(/\s*\n\s*/g, " ")).slice(0, ABOUT_MAX).join(""))}
          className="w-full rounded-2xl border border-border bg-bg px-3 py-2 text-sm"
          placeholder="A short line about you (emoji welcome)"
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {ABOUT_PRESETS.map((t) => (
          <button key={t} type="button" data-testid="about-preset" onClick={() => setAbout(t)} className="rounded-full border border-border px-2 py-1 text-[11px] text-muted">
            {t}
          </button>
        ))}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" data-testid="about-public" checked={aboutPublic} onChange={(e) => setAboutPublic(e.target.checked)} className="mt-1" />
        <span>New people can see my About. <span className="text-muted">(Your contacts always see it.)</span></span>
      </label>
      <div>
        <p className="text-sm text-muted">Chat goals (up to {MAX_GOALS})</p>
        <div className="mt-1 flex flex-wrap gap-1" data-testid="goal-picker">
          {CHAT_GOALS.map((g) => {
            const on = goals.includes(g);
            return (
              <button
                key={g}
                type="button"
                aria-pressed={on}
                data-testid="goal-chip"
                disabled={!on && goals.length >= MAX_GOALS}
                onClick={() => setGoals((cur) => (on ? cur.filter((x) => x !== g) : [...cur, g].slice(0, MAX_GOALS)))}
                className={`rounded-full px-3 py-1 text-xs disabled:opacity-40 ${on ? "bg-primary text-primary-fg" : "border border-border"}`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-3 rounded-2xl border border-border p-3" data-testid="meet-card-preview">
        <div className="size-20 shrink-0 overflow-hidden rounded-2xl">
          <Portrait name={firstName || "You"} photo={p.photo_data ?? null} />
        </div>
        <div className="min-w-0">
          <p className="font-medium">
            {maskName(firstName || "You")}
            {p.age ? `, ${ageRange(p.age)}` : ""}
          </p>
          {aboutPublic && about ? <p className="mt-1 line-clamp-3 text-sm text-muted">{maskText(about).text}</p> : null}
          {goals.length ? <p className="mt-1 text-xs text-gold">{goals.join(" · ")}</p> : null}
          <p className="mt-1 text-xs text-muted">~ km away</p>
        </div>
      </div>
      {msg ? <p className="text-xs text-primary" data-testid="card-msg">{msg}</p> : null}
      <div className="flex justify-end gap-2">
        {onBack ? (
          <button type="button" className="rounded-full border border-border px-5 py-2 text-sm text-fg" onClick={onBack}>Back</button>
        ) : null}
        <button type="button" data-testid={saveTestId} disabled={busy} onClick={() => void save()} className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50">
          {saveLabel}
        </button>
      </div>
    </div>
  );
}
