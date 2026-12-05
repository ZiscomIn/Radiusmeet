import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMe, setDiscoverable } from "@/lib/local-api";
import { Portrait } from "@/components/portrait";
import { maskName, maskText } from "@/lib/word-filter";

/**
 * Task 66: the deliberate "Enter Meet new people" flow (opened from the Chats menu or the card,
 * never pushed): intro -> 18+ and rules -> public card -> safety tips + what strangers see.
 * Not repeated on return: after the first time it's one confirm step.
 */
export function MeetNewPeopleFlow({ onClose, onEntered }: { onClose: () => void; onEntered: () => void }) {
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const p = meQ.data?.profile;
  const returning = Boolean(p?.meet_intro_done);
  const [step, setStep] = useState(returning ? 4 : 1);
  const [adult, setAdult] = useState(false);
  const [rules, setRules] = useState(false);
  const [busy, setBusy] = useState(false);
  const firstName = (p?.display_name ?? "").trim().split(/\s+/)[0] ?? "";

  async function enter() {
    setBusy(true);
    await setDiscoverable({ data: { on: true } });
    setBusy(false);
    onEntered();
  }

  const btn = "rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-fg disabled:opacity-50";
  const ghost = "rounded-full border border-border px-5 py-2 text-sm text-fg";
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" data-testid="meet-flow">
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-5">
        {!returning ? <p className="text-xs text-muted" data-testid="meet-step">Step {step} of 4</p> : null}
        {step === 1 ? (
          <>
            <h2 className="mt-1 font-display text-2xl">Meet new people</h2>
            <p className="mt-2 text-sm text-muted">
              This is optional. Here you can find and chat with people nearby who also chose to be here.
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
              <li>Your contacts and their free chats don't change.</li>
              <li>You can leave any time from the Chats menu. Then nobody new can see or message you.</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={onClose}>Not now</button>
              <button type="button" className={btn} data-testid="meet-next" onClick={() => setStep(2)}>Continue</button>
            </div>
          </>
        ) : step === 2 ? (
          <>
            <h2 className="mt-1 font-display text-2xl">18+ and the rules</h2>
            <label className="mt-3 flex items-start gap-2 text-sm">
              <input type="checkbox" data-testid="meet-adult" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1" />
              <span>I'm 18 or older.</span>
            </label>
            <label className="mt-2 flex items-start gap-2 text-sm">
              <input type="checkbox" data-testid="meet-rules" checked={rules} onChange={(e) => setRules(e.target.checked)} className="mt-1" />
              <span>I'll be respectful: no harassment, nudity, scams or asking for money. Breaking the rules can get me banned.</span>
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={onClose}>Not now</button>
              <button type="button" className={btn} data-testid="meet-next" disabled={!adult || !rules} onClick={() => setStep(3)}>Continue</button>
            </div>
          </>
        ) : step === 3 ? (
          <>
            <h2 className="mt-1 font-display text-2xl">Your public card</h2>
            <p className="mt-1 text-sm text-muted">Made from your profile. Change it any time on the You page.</p>
            <div className="mt-3 flex gap-3 rounded-2xl border border-border p-3" data-testid="meet-card-preview">
              <div className="size-20 shrink-0 overflow-hidden rounded-2xl">
                <Portrait name={firstName || "You"} photo={p?.photo_data ?? null} />
              </div>
              <div className="min-w-0">
                <p className="font-medium">
                  {maskName(firstName || "You")}
                  {p?.age ? `, ${p.age}` : ""}
                </p>
                {p?.bio ? <p className="mt-1 line-clamp-3 text-sm text-muted">{maskText(p.bio).text}</p> : null}
                {p?.hobbies?.length ? <p className="mt-1 text-xs text-muted">{p.hobbies.slice(0, 5).join(" · ")}</p> : null}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setStep(2)}>Back</button>
              <button type="button" className={btn} data-testid="meet-next" onClick={() => setStep(4)}>Looks good</button>
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-1 font-display text-2xl">{returning ? "Back to Meet new people?" : "Stay safe"}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
              <li>New people see your public card: first name, photos, age, About, hobbies and a rough distance.</li>
              <li>They never see your phone number, email, contacts or exact location.</li>
              <li>Never send money or codes. Meet in public places. Report or block anyone from the ⚑ menu.</li>
            </ul>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={onClose}>Not now</button>
              <button type="button" className={btn} data-testid="meet-turn-on" disabled={busy} onClick={() => void enter()}>
                Turn on Meet new people
              </button>
            </div>
          </>
        )}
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
        <h2 className="font-display text-2xl">Leave Meet new people?</h2>
        <p className="mt-2 text-sm text-muted">
          You'll be hidden right away: nobody new can see your card or message you, and chats with people who aren't
          your contacts are paused. Your contacts stay. You can come back any time.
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
            Leave
          </button>
        </div>
      </div>
    </div>
  );
}
