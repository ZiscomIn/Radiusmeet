import { PUSH_READY, getPhoneNotify, getStrangerNotify, setPhoneNotify, setStrangerNotify } from "@/lib/stranger-world";
import { sentence } from "@/lib/utils";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AppGate } from "@/components/app-gate";
import { Portrait } from "@/components/portrait";
import { BATCH3 } from "@/lib/economy";
import { getThemeChoice, setThemeChoice, type ThemeChoice } from "@/lib/theme";
import { getFeedbackSettings, setSoundOn, setVibrateOn } from "@/lib/sounds";
import { isBackendConfigured } from "@/lib/backend";
import {
  badgeChip,
  contactSupport,
  convertEarnings,
  getMe,
  getLocationSettings,
  setLocationSettings,
  setSearchAround,
  listMySupport,
  requestWithdraw,
  saveSelfie,
  setMyStatus,
  syncRemoteEarnings,
  setPhotoShown,
  setMainPhoto,
  preloadPhotoCheck,
  addMyPhoto,
  deleteMyPhoto,
} from "@/lib/local-api";
import { photoId, type PayoutMethod } from "@/lib/local-store";
import { SelfieCapture } from "@/components/selfie-capture";
import { ShareProfileBox } from "@/components/share-profile";
import { PublicCardEditor } from "@/components/meet-new-people";
import { LegalLinks } from "@/components/legal-page";
import { ownerDetailsMissing } from "@/lib/legal-content";
import { USER_STATUSES, type UserStatus } from "@/lib/presence";
import { DeleteAccountBox } from "@/components/delete-account";

/** Task 104: shrink a picked photo like setup does (square JPEG). */
async function shrinkPhoto(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const size = 400;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Could not read this photo");
  const scale = Math.max(size / bmp.width, size / bmp.height);
  ctx.drawImage(bmp, (size - bmp.width * scale) / 2, (size - bmp.height * scale) / 2, bmp.width * scale, bmp.height * scale);
  return c.toDataURL("image/jpeg", 0.72);
}

/** Available / Looking to chat / Busy / Away (task 13). Shown to others in Discover and chat. */
function StatusPicker({ current }: { current: UserStatus | null }) {
  const qc = useQueryClient();
  const set = useMutation({
    mutationFn: (status: UserStatus) => setMyStatus({ data: { status } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["me"] }),
  });
  return (
    <div className="mt-4" data-testid="status-picker">
      <p className="text-sm font-medium">Your status</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {USER_STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={current === s.id}
            data-status={s.id}
            disabled={set.isPending}
            onClick={() => set.mutate(s.id)}
            className={
              current === s.id
                ? "truncate rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-fg"
                : "truncate rounded-full border border-border px-3 py-1.5 text-xs"
            }
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Task 37: location privacy (women) and travel mode (Silver+). */
function LocationBox() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["location-settings"], queryFn: () => getLocationSettings() });
  const [msg, setMsg] = useState<string | null>(null);
  const set = useMutation({
    mutationFn: (data: { hideDistance?: boolean; hideNearby?: boolean; travelCity?: string | null }) =>
      setLocationSettings({ data }),
    onSuccess: async (r) => {
      setMsg(r.ok ? "Saved." : r.message);
      await qc.invalidateQueries({ queryKey: ["location-settings"] });
      await qc.invalidateQueries({ queryKey: ["discover"] });
    },
  });
  const [homeText, setHomeText] = useState<string | null>(null);
  const around = useMutation({
    mutationFn: (data: { from: "current" | "home"; homeArea?: string }) => setSearchAround({ data }),
    onSuccess: async (r) => {
      setMsg(r.ok ? (r.from === "home" ? `Searching around ${r.homeArea}.` : "Searching around your current location.") : r.message);
      await qc.invalidateQueries({ queryKey: ["location-settings"] });
      await qc.invalidateQueries({ queryKey: ["discover"] });
    },
  });
  const s = q.data;
  if (!s) return null;
  const home = homeText ?? s.homeArea ?? "";
  return (
    <div className="mt-4" data-testid="location-box">
      <p className="text-sm font-medium">Location</p>
      <p className="mt-1 text-xs text-muted">
        {s.hasArea ? "Only a rounded ~1 km area is stored." : "Using the city you typed."} Others see your city and a
        rounded distance, never your exact spot.
      </p>
      <div className="mt-2 text-xs" data-testid="search-around">
        <p className="text-muted">Search around</p>
        <label className="mt-1 flex items-center gap-2">
          <input
            type="radio"
            name="search-around"
            data-testid="search-around-current"
            checked={s.searchFrom === "current"}
            disabled={around.isPending}
            onChange={() => around.mutate({ from: "current" })}
          />
          My current location (rounded, updated while the app is open)
        </label>
        <label className="mt-1 flex items-center gap-2">
          <input
            type="radio"
            name="search-around"
            data-testid="search-around-home"
            checked={s.searchFrom === "home"}
            disabled={around.isPending || !home.trim()}
            onChange={() => around.mutate({ from: "home", homeArea: home })}
          />
          My home area (for travellers and renters)
        </label>
        <div className="mt-1 flex gap-2">
          <input
            data-testid="home-area"
            list="home-area-cities"
            value={home}
            placeholder="City or area, e.g. Pune or a small town"
            onChange={(e) => setHomeText(e.target.value)}
            className="min-w-0 flex-1 rounded-2xl border border-border bg-bg px-3 py-2"
          />
          <button
            type="button"
            data-testid="home-area-save"
            disabled={around.isPending || !home.trim()}
            onClick={() => around.mutate({ from: "home", homeArea: home })}
            className="rounded-full bg-primary px-3 py-1 text-primary-fg disabled:opacity-50"
          >
            {around.isPending ? "Finding…" : "Use"}
          </button>
          <datalist id="home-area-cities">
            {s.cities.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      {s.isWoman ? (
        <div className="mt-2 space-y-1 text-xs">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              data-testid="hide-distance"
              checked={s.hideDistance}
              onChange={(e) => set.mutate({ hideDistance: e.target.checked })}
            />
            Hide my distance (show my city only)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              data-testid="hide-nearby"
              checked={s.hideNearby}
              onChange={(e) => set.mutate({ hideNearby: e.target.checked })}
            />
            Don't show me to people within 2 km
          </label>
        </div>
      ) : null}
      <label className="mt-2 block text-xs">
        <span className="text-muted">Travel mode {s.canTravel ? "" : "(Silver badge and up)"}</span>
        <select
          data-testid="travel-city"
          disabled={!s.canTravel || set.isPending}
          value={s.travelCity ?? ""}
          onChange={(e) => set.mutate({ travelCity: e.target.value || null })}
          className="mt-1 block w-full rounded-2xl border border-border bg-bg px-3 py-2"
        >
          <option value="">Off (use my own area)</option>
          {s.cities.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      {msg ? <p className="mt-1 text-xs text-muted">{msg}</p> : null}
    </div>
  );
}

/** Task 99: Dark / Light / System theme (saved on this phone). */
function ThemeBox() {
  const [t, setT] = useState<ThemeChoice>(() => getThemeChoice());
  const opts: { v: ThemeChoice; label: string }[] = [
    { v: "dark", label: "Dark" },
    { v: "light", label: "Light" },
    { v: "system", label: "System" },
  ];
  return (
    <div className="mt-4 rounded-2xl border border-border p-3 text-sm">
      <p className="text-xs text-muted">Theme</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Theme">
        {opts.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={t === o.v}
            data-testid={`theme-${o.v}`}
            onClick={() => {
              setThemeChoice(o.v);
              setT(o.v);
            }}
            className={
              t === o.v
                ? "rounded-full border border-primary bg-primary/15 px-3 py-1.5 font-medium text-fg"
                : "rounded-full border border-border px-3 py-1.5 text-muted"
            }
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Task 94: sound / vibrate for new messages and the opponent's game moves (saved on this phone). */
function SoundBox() {
  const [s, setS] = useState(() => getFeedbackSettings());
  return (
    <div className="mt-4 space-y-1 rounded-2xl border border-border p-3 text-sm">
      <p className="text-xs text-muted">Sounds (new messages, opponent's game moves)</p>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          data-testid="sound-on"
          checked={s.sound}
          onChange={(e) => {
            setSoundOn(e.target.checked);
            setS(getFeedbackSettings());
          }}
        />
        Sound
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          data-testid="vibrate-on"
          checked={s.vibrate}
          onChange={(e) => {
            setVibrateOn(e.target.checked);
            setS(getFeedbackSettings());
          }}
        />
        Vibrate
      </label>
    </div>
  );
}

/** Task 108: how new people (stranger world) notify me; contacts keep the Sound / Vibrate switches. */
function StrangerNotifyBox() {
  const [mode, setMode] = useState(() => getStrangerNotify());
  const [push, setPush] = useState(() => getPhoneNotify());
  const [note, setNote] = useState<string | null>(null);
  const opt = (id: "badge" | "loud", label: string) => (
    <label className="flex items-center gap-2">
      <input
        type="radio"
        name="stranger-notify"
        data-testid={`stranger-notify-${id}`}
        checked={mode === id}
        onChange={() => {
          setStrangerNotify(id);
          setMode(id);
        }}
      />
      {label}
    </label>
  );
  return (
    <div className="mt-4 space-y-1 rounded-2xl border border-border p-3 text-sm" data-testid="stranger-notify">
      <p className="text-xs text-muted">New people (Find new people)</p>
      {opt("badge", "Badge only (no sound)")}
      {opt("loud", "Loud: sound and/or vibration (uses the switches above)")}
      <p className="text-[11px] text-muted">On the Chats home, new people only ever show as a number on the Find friends button.</p>
      {PUSH_READY ? (
        <label className="mt-2 flex items-center gap-2 border-t border-border pt-2">
          <input
            type="checkbox"
            data-testid="phone-notify"
            checked={push}
            onChange={(e) => {
              const on = e.target.checked;
              setPush(on);
              void setPhoneNotify(on).then((r) => setNote(r.ok ? null : "Phone notifications aren't available yet."));
            }}
          />
          Phone notifications (while the app is closed)
        </label>
      ) : null}
      {note ? <p className="text-[11px] text-gold">{note}</p> : null}
    </div>
  );
}

function SupportBox() {
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const thread = useQuery({ queryKey: ["my-support"], queryFn: () => listMySupport() });
  const send = useMutation({
    mutationFn: () => contactSupport({ data: { body } }),
    onSuccess: (res) => {
      setNote(res.message ?? (res.ok ? "Sent" : "Failed"));
      if (res.ok) setBody("");
      void qc.invalidateQueries({ queryKey: ["my-support"] });
    },
  });
  return (
    <div className="mt-4 rounded-2xl border border-border bg-bg p-3">
      <p className="text-sm font-medium" data-testid="report-problem">Report a problem</p>
      <p className="text-xs text-muted">Questions, complaints and grievances (including content or accounts you want removed). You get an instant answer for common questions; a person replies within 7 days.</p>
      {thread.data?.length ? (
        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto" data-testid="support-thread">
          {thread.data.map((m) => (
            <li key={m.id} className={m.fromAdmin ? "rounded-xl bg-surface px-2 py-1 text-xs" : "rounded-xl px-2 py-1 text-right text-xs"}>
              {m.fromAdmin ? <span className="text-gold">{m.auto ? "Auto-answer: " : "Support: "}</span> : null}
              <span className="whitespace-pre-line">{m.body}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={2}
        className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm"
        placeholder="Issue or question…"
      />
      <button
        type="button"
        className="mt-2 rounded-full border border-border px-4 py-1.5 text-sm"
        disabled={send.isPending || !body.trim()}
        onClick={() => send.mutate()}
      >
        Send to support
      </button>
      {note ? <p className="mt-1 text-xs text-muted">{note}</p> : null}
    </div>
  );
}

export const Route = createFileRoute("/me")({
  component: () => (
    <AppGate>
      <Me />
    </AppGate>
  ),
});

function Me() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  const [msg, setMsg] = useState<string | null>(null);
  const p = me.data?.profile;
  const w = me.data?.wallet;
  // Task 104: photo management on the You page.
  const savedPhotos: string[] = p ? (p.photos?.length ? p.photos : p.photo_data ? [p.photo_data] : []) : [];
  const [photoBusy, setPhotoBusy] = useState(false);
  // BUG-079: optimistic "Set as main": show the tapped photo as main at once, roll back on error.
  const [mainPending, setMainPending] = useState<string | null>(null);
  const pendingIdx = mainPending ? savedPhotos.findIndex((x) => photoId(x) === mainPending) : -1;
  const allPhotos: string[] =
    pendingIdx > 0
      ? [savedPhotos[pendingIdx], savedPhotos[0], ...savedPhotos.filter((_, k) => k !== 0 && k !== pendingIdx)]
      : savedPhotos;
  useEffect(() => {
    preloadPhotoCheck();
  }, []);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  async function photoAction(fn: () => Promise<unknown>) {
    setPhotoBusy(true);
    setPhotoMsg(null);
    try {
      await fn();
      setConfirmDel(null);
    } catch (e) {
      setPhotoMsg((e as Error).message);
    } finally {
      setPhotoBusy(false);
      await qc.invalidateQueries({ queryKey: ["me"] });
      void qc.invalidateQueries({ queryKey: ["discover"] });
    }
  }

  const withdraw = useMutation({
    mutationFn: () => requestWithdraw(),
    onSuccess: (res) => {
      setMsg(res.message);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  return (
    <div className="px-5">
      <h1 className="font-display text-3xl">You</h1>
      {p ? (
        <div className="mt-6 overflow-hidden rounded-3xl border border-border bg-surface">
          <div className="grid grid-cols-3 gap-1">
            {allPhotos.map((src: string, i: number) => {
              const id = photoId(src);
              const hidden = i > 0 && (pendingIdx > 0 && i === 1 ? true : !(p.shown_photos ?? []).includes(id));
              return (
                <div key={id + i} className="flex flex-col" data-testid="me-photo-cell">
                <button
                  type="button"
                  className="relative aspect-[3/4] w-full overflow-hidden"
                  data-testid="me-photo"
                  data-photo-id={id}
                  data-hidden={hidden ? "1" : "0"}
                  disabled={i === 0}
                  aria-label={i === 0 ? "Main photo, always visible" : hidden ? "Hidden photo, tap to show" : "Visible photo, tap to hide"}
                  onClick={async () => {
                    if (i === 0) return;
                    await setPhotoShown({ data: { id, shown: hidden } });
                    void qc.invalidateQueries({ queryKey: ["me"] });
                  }}
                >
                  <Portrait name={p.display_name} photo={src} />
                  {hidden ? (
                    <>
                      <span className="absolute inset-0 bg-black/55" />
                      <span data-testid="me-photo-hidden" className="absolute top-2 right-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold text-white">
                        🔒 Hidden
                      </span>
                    </>
                  ) : null}
                  {i === 0 ? (
                    <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] text-white" data-testid="me-photo-main-badge">{pendingIdx > 0 ? "Saving…" : "Main photo"}</span>
                  ) : null}
                  {(p.pending_photos ?? []).includes(id) ? (
                    <span data-testid="me-photo-pending" className="absolute top-2 left-2 rounded-full bg-gold px-2 py-0.5 text-[10px] text-black">
                      In review
                    </span>
                  ) : null}
                </button>
                {i > 0 ? (
                  confirmDel === id ? (
                    <div className="flex gap-1 p-1" data-testid="me-photo-confirm">
                      <button type="button" data-testid="me-photo-delete-yes" disabled={photoBusy} onClick={() => void photoAction(() => deleteMyPhoto({ data: { id } }))} className="flex-1 rounded-full border border-border px-1 py-1 text-[11px] text-primary">
                        Delete
                      </button>
                      <button type="button" data-testid="me-photo-delete-no" onClick={() => setConfirmDel(null)} className="flex-1 rounded-full border border-border px-1 py-1 text-[11px]">
                        Keep
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-1 p-1">
                      <button type="button" data-testid="me-photo-main" disabled={photoBusy} onClick={() => {
                          setMainPending(id);
                          void photoAction(() => setMainPhoto({ data: { id } })).finally(() => setMainPending(null));
                        }} className="flex-1 truncate rounded-full border border-border px-1 py-1 text-[11px]">
                        Set as main
                      </button>
                      <button
                        type="button"
                        data-testid="me-photo-delete"
                        aria-label="Delete photo"
                        disabled={photoBusy}
                        onClick={() => {
                          setPhotoMsg(null);
                          if (allPhotos.length <= 3) setPhotoMsg("Keep at least 3 photos. Add a new one first.");
                          else setConfirmDel(id);
                        }}
                        className="rounded-full border border-border px-2 py-1 text-[11px]"
                      >
                        🗑
                      </button>
                    </div>
                  )
                ) : null}
                </div>
              );
            })}
            {allPhotos.length > 0 && allPhotos.length < 5 ? (
              <label
                data-testid="me-photo-add"
                className="flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border text-xs text-muted hover:border-gold"
              >
                <span className="text-2xl">+</span>
                {photoBusy ? "Checking…" : "Add photo"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  data-testid="me-photo-input"
                  disabled={photoBusy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void photoAction(async () => addMyPhoto({ data: { data: await shrinkPhoto(f) } }));
                  }}
                />
              </label>
            ) : null}
            {!p.photos?.length && !p.photo_data ? (
              <div className="col-span-3 h-56 w-full">
                <Portrait name={p.display_name} photo={null} />
              </div>
            ) : null}
          </div>
          {photoMsg ? (
            <p data-testid="me-photo-msg" className="border-t border-border px-5 py-2 text-xs text-primary">
              {photoMsg}
            </p>
          ) : null}
          {(p.photos?.length ?? 0) > 1 ? (
            <p className="border-t border-border px-5 py-2 text-xs text-muted">
              Tap a photo to hide or show it. Hidden photos can still be shared with one person from their chat profile.
            </p>
          ) : null}
          <div className="p-5">
            <p className="text-xl font-medium">
              {p.display_name}, {p.age}
              {p.is_admin ? (
                <span className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold">Admin</span>
              ) : badgeChip(p.badge, p.star) ? (
                <span data-testid="my-badge" className="ml-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-gold">
                  {badgeChip(p.badge, p.star)}
                </span>
              ) : null}
              {p.founding_member != null ? (
                <span
                  data-testid="founding-badge"
                  title={`Founding member #${p.founding_member}`}
                  className="ml-2 rounded-full border border-gold/60 px-2 py-0.5 text-xs text-gold"
                >
                  🌱 Founding
                </span>
              ) : null}
            </p>
            <p className="text-muted">
              {sentence(p.gender)} looking for {p.seeking}
            </p>
            <p className="mt-1 text-sm text-muted">
              {p.email} · {p.phone}
            </p>
            {p.area ? (
              <p className="mt-2 text-sm text-gold">
                {p.area}
                {p.search_radius_km ? ` · within ${p.search_radius_km} km` : ""}
              </p>
            ) : null}
            {p.hobbies?.length ? (
              <p className="mt-2 text-xs text-muted">Hobbies: {p.hobbies.join(", ")}</p>
            ) : null}
            <p className="mt-1 text-xs text-muted">
              Smoke: {sentence(p.smoke).toLowerCase()} · Drink: {sentence(p.drink).toLowerCase()}
            </p>
            <p className="mt-2" data-testid="me-about">{p.bio}</p>
            <div className="mt-4 rounded-2xl border border-border p-4" data-testid="me-public-card">
              <p className="text-sm font-medium">About and public card</p>
              <p className="mt-1 text-xs text-muted">
                Your contacts always see your About. New people in Find new people see only your public card.
              </p>
              <PublicCardEditor />
            </div>

            {!p.is_admin ? (
              <p className="mt-1 text-xs text-muted" data-testid="badge-help">
                {isBackendConfigured()
                  ? "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+), Diamond ($100+, shown first in Discover)."
                  : "Badge from the last 30 days: Bronze, Silver ($5+), Gold ($25+, +5% tokens), Diamond ($100+, +10% tokens, shown first in Discover)."} You spent ${(p.spent_usd_30d ?? 0).toFixed(2)}.
              </p>
            ) : null}
            {me.data?.daily_reward?.justGranted ? (
              <p className="mt-2 text-sm text-gold" data-testid="daily-reward">
                Daily reward: +{me.data.daily_reward.justGranted.tokens} tokens (day {me.data.daily_reward.justGranted.streak} in a row)
              </p>
            ) : null}
            {!p.is_admin && (p.selfie_review === "warned" || !p.has_selfie) ? (
              <SelfieRetake warned={p.selfie_review === "warned"} />
            ) : null}

            <StatusPicker current={(p.status as UserStatus | null) ?? null} />
            <LocationBox />
            <ThemeBox />
            <SoundBox />
            <StrangerNotifyBox />
            {/* Task 66 step 2: no share link while Meet new people is OFF. */}
            {p.discoverable ? <ShareProfileBox /> : null}

            {p.gender === "woman" && !p.is_admin ? (
              <EarningsBox usd={w?.eligible_usd ?? 0} tokens={w?.eligible_earnings ?? 0} lifetime={w?.earnings ?? 0} onMsg={setMsg} />
            ) : null}

            <SupportBox />

            {p.is_admin ? (
              <Link to="/admin" className="mt-4 block rounded-full border border-border px-4 py-2.5 text-center text-sm font-semibold text-gold">
                🛡️ Open admin dashboard
              </Link>
            ) : null}

            {p.is_admin ? (
              <p className="mt-3 text-xs text-gold">
                Admin: chat, video, gifts, and unlocks are free. Users messaging you are not charged for admin
                threads (wire free-with-admin flag when you add live peers).
              </p>
            ) : null}

            {msg ? <p className="mt-2 text-sm text-muted">{msg}</p> : null}

            <Link to="/setup" className="mt-4 block rounded-full border border-border px-4 py-2.5 text-center text-sm font-semibold text-fg">
              ✏️ Edit profile & area
            </Link>

            <LegalLinks className="mt-4" />
            {p.is_admin && ownerDetailsMissing() ? (
              <p className="mt-2 text-xs text-primary" data-testid="legal-owner-missing">
                Admin: the grievance officer name/email/address and your city are still placeholders in
                src/lib/legal-content.ts. Fill them in before publishing.
              </p>
            ) : null}

            <DeleteAccountBox />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SelfieRetake({ warned }: { warned: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(warned);
  const save = useMutation({
    mutationFn: (x: { data: string; pose: string }) => saveSelfie({ data: x }),
    onSuccess: () => {
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  return (
    <div className="mt-4 rounded-2xl border border-gold/60 bg-bg p-3" data-testid="selfie-warning">
      <p className="text-sm text-gold">
        {warned
          ? "Please upload a correct selfie, or your account will be banned automatically in 2 days."
          : "Add your live selfie so our team can check your account."}
      </p>
      {open ? (
        <div className="mt-2">
          <SelfieCapture busy={save.isPending} onCapture={(data, pose) => save.mutate({ data, pose })} />
        </div>
      ) : (
        <button type="button" className="mt-2 rounded-full border border-border px-4 py-1.5 text-sm" onClick={() => setOpen(true)}>
          Take selfie
        </button>
      )}
    </div>
  );
}

/** Tasks 24-26: her 10% earnings, withdraw (min $20, UPI / bank / PayPal), convert to tokens. */
function EarningsBox({
  usd,
  tokens,
  lifetime,
  onMsg,
}: {
  usd: number;
  tokens: number;
  lifetime: number;
  onMsg: (m: string) => void;
}) {
  const qc = useQueryClient();
  const [method, setMethod] = useState<PayoutMethod["method"]>("upi");
  const [upiId, setUpi] = useState("");
  const [accountName, setAccName] = useState("");
  const [accountNumber, setAccNo] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [paypal, setPaypal] = useState("");
  // Earnings from men on other phones (Firestore ledger, read-only for her).
  useQuery({
    queryKey: ["remote-earnings"],
    queryFn: async () => {
      const n = await syncRemoteEarnings();
      if (n) void qc.invalidateQueries({ queryKey: ["me"] });
      return n;
    },
  });
  const payout = (): PayoutMethod =>
    method === "upi"
      ? { method, upiId }
      : method === "bank"
        ? { method, accountName, accountNumber, ifsc }
        : { method, email: paypal };
  const withdraw = useMutation({
    mutationFn: () => requestWithdraw(payout()),
    onSuccess: (res) => {
      onMsg(res.message);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const convert = useMutation({
    mutationFn: () => convertEarnings(),
    onSuccess: (res) => {
      onMsg(res.message);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });
  const field = "w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm";
  return (
    <div className="mt-4 rounded-2xl border border-border bg-bg p-3" data-testid="earnings-box">
      <p className="text-sm text-gold">
        Earnings: ${usd.toFixed(2)} <span className="text-muted">({tokens} tokens)</span>
      </p>
      <p className="text-xs text-muted">
        You earn {Math.round(BATCH3.earningsShare * 100)}% of what men spend on you (paid messages, unlocks, gifts, calls).
        Lifetime: {lifetime} tokens. Withdraw from ${BATCH3.withdrawMinUsd}, or turn earnings into tokens at the price buyers pay.
      </p>
      <button
        type="button"
        className="mt-2 rounded-full border border-border px-4 py-1.5 text-sm"
        disabled={convert.isPending || tokens < 1}
        onClick={() => convert.mutate()}
      >
        Convert to {Math.floor(tokens)} tokens
      </button>
      <div className="mt-3 space-y-2">
        <div className="flex gap-2 text-xs">
          {(["upi", "bank", "paypal"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              onClick={() => setMethod(m)}
              className={method === m ? "rounded-full bg-primary px-3 py-1 text-primary-fg" : "rounded-full border border-border px-3 py-1"}
            >
              {m === "upi" ? "UPI" : m === "bank" ? "Bank (India)" : "PayPal"}
            </button>
          ))}
        </div>
        {method === "upi" ? (
          <input className={field} placeholder="UPI ID (name@bank)" value={upiId} onChange={(e) => setUpi(e.target.value)} />
        ) : null}
        {method === "bank" ? (
          <>
            <input className={field} placeholder="Account holder name" value={accountName} onChange={(e) => setAccName(e.target.value)} />
            <input
              className={field}
              placeholder="Account number"
              inputMode="numeric"
              value={accountNumber}
              onChange={(e) => setAccNo(e.target.value)}
            />
            <input className={field} placeholder="IFSC code" value={ifsc} onChange={(e) => setIfsc(e.target.value.toUpperCase())} />
          </>
        ) : null}
        {method === "paypal" ? (
          <input className={field} placeholder="PayPal email" value={paypal} onChange={(e) => setPaypal(e.target.value)} />
        ) : null}
        <button
          type="button"
          className="rounded-full bg-primary px-4 py-2 text-sm text-primary-fg"
          disabled={withdraw.isPending}
          onClick={() => withdraw.mutate()}
        >
          Request withdraw
        </button>
        <p className="text-[11px] text-muted">
          The admin checks your request against your records. If there is no answer in 7 days it is checked automatically and
          paid in the next payout round.
        </p>
      </div>
    </div>
  );
}
