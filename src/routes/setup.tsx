import { sentence } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AppGate } from "@/components/app-gate";
import { HOBBY_OPTIONS, type SmokeDrink } from "@/lib/economy";
import { saveProfile, saveSelfie } from "@/lib/local-api";
import { RulesConfirm } from "@/components/meet-new-people";
import { SelfieCapture } from "@/components/selfie-capture";
import { getRoundedPosition, nearestCity, RADIUS_CHOICES, setLocationConsent } from "@/lib/geo";
import { getProfile, getSessionAccount, localSignOut, photoId } from "@/lib/local-store";
import { checkPhoto, NO_FACE_MESSAGE } from "@/lib/photo-check";

const MAX_PHOTOS = 5; // task 84: 1 main photo + 4 extra

export const Route = createFileRoute("/setup")({
  component: () => (
    <AppGate>
      <Setup />
    </AppGate>
  ),
});

const RADIUS_OPTIONS = RADIUS_CHOICES.flatMap((r) => (typeof r.id === "number" ? [{ km: r.id, label: r.label }] : []));

function Setup() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const account = getSessionAccount();
  const [name, setName] = useState("");
  const [age, setAge] = useState(24);
  const [gender, setGender] = useState<"woman" | "man" | "nonbinary">("woman");
  const [seeking, setSeeking] = useState<"women" | "men" | "everyone">("everyone");
  const [bio, setBio] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  // Task 84: photo ids held for admin review, and ids that passed the face check (main photo).
  const [pending, setPending] = useState<string[]>([]);
  const [faceOk, setFaceOk] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [email, setEmail] = useState(account?.email ?? "");
  const [phone, setPhone] = useState("");
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [smoke, setSmoke] = useState<SmokeDrink>("no");
  const [drink, setDrink] = useState<SmokeDrink>("no");
  const [area, setArea] = useState("");
  const [radiusKm, setRadiusKm] = useState<number>(20);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [locStatus, setLocStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Task 29: live selfie at sign-up (skipped when editing a profile that already has one).
  const [hasSelfie] = useState(() => Boolean(getProfile()?.selfie));
  const [selfie, setSelfie] = useState<{ data: string; pose: string } | null>(null);
  // Task 108: new accounts are Discoverable by default; editing an existing profile hides the switch.
  const [isNewAccount] = useState(() => !getProfile());
  const [findNew, setFindNew] = useState(true);
  // vc19: Explore Mode ON at the end of setup -> the 18+ / rules step before saving.
  const [rulesStep, setRulesStep] = useState(false);

  const save = useMutation({
    mutationFn: async () => {
      await saveProfile({
        data: {
          displayName: name.trim(),
          age,
          gender,
          seeking,
          bio,
          photoData: photos[0] ?? null,
          photos,
          pendingPhotos: pending.filter((id) => photos.some((x) => photoId(x) === id)),
          email: email.trim(),
          phone: phone.trim(),
          hobbies,
          smoke,
          drink,
          area: area.trim(),
          lat,
          lng,
          searchRadiusKm: radiusKm,
          ...(isNewAccount ? { findNewFriends: findNew, ...(findNew ? { rulesAccepted: true } : {}) } : {}),
        },
      });
      if (selfie) await saveSelfie({ data: selfie });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["me"] });
      await qc.invalidateQueries({ queryKey: ["discover"] });
      void navigate({ to: "/chats" });
    },
    onError: (e: Error) => setError(e.message),
  });

  async function onPhoto(file: File) {
    if (photos.length >= MAX_PHOTOS) {
      setError("Maximum 5 photos: 1 main photo + 4 extra.");
      return;
    }
    setError(null);
    const bmp = await createImageBitmap(file);
    const size = photos.length === 0 ? 480 : 400;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const scale = Math.max(size / bmp.width, size / bmp.height);
    const w = bmp.width * scale;
    const h = bmp.height * scale;
    ctx.drawImage(bmp, (size - w) / 2, (size - h) / 2, w, h);
    const data = canvas.toDataURL("image/jpeg", 0.72);
    const main = photos.length === 0;
    // Task 84: on-device checks (face for the main photo, adult content for every photo).
    setChecking(true);
    const v = await checkPhoto(data, { needFace: main }).finally(() => setChecking(false));
    if (!v.ok) {
      setError(v.message ?? NO_FACE_MESSAGE);
      return;
    }
    const id = photoId(data);
    if (v.review) setPending((p) => [...p, id]);
    if (main) setFaceOk((p) => [...p, id]);
    setPhotos((p) => [...p, data]);
  }

  function toggleHobby(h: string) {
    setHobbies((prev) => (prev.includes(h) ? prev.filter((x) => x !== h) : [...prev, h]));
  }

  // Task 37: only a rounded ~1 km area (geohash cell centre) is used, never the exact spot.
  function useMyLocation() {
    setLocStatus("Getting your approximate area…");
    getRoundedPosition()
      .then(async (pos) => {
        setLocationConsent("granted");
        setLat(pos.lat);
        setLng(pos.lng);
        const city = nearestCity(pos.geohash);
        if (city) {
          if (!area.trim()) setArea(city.name);
          setLocStatus(`Approximate area saved (${city.name}). Only a rounded ~1 km area is stored.`);
          return;
        }
        try {
          // Free OpenStreetMap lookup with the rounded cell centre only (no API key).
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${pos.lat}&lon=${pos.lng}&format=json&zoom=10`,
            { headers: { Accept: "application/json" } },
          );
          const a = res.ok ? ((await res.json()).address ?? {}) : {};
          const label = a.city || a.town || a.county || a.state || "";
          if (label && !area.trim()) setArea(label);
          setLocStatus(label ? "Approximate area saved." : "Approximate area saved. Please type your city.");
        } catch {
          setLocStatus("Approximate area saved. Please type your city.");
        }
      })
      .catch(() => {
        setLocStatus("Could not get location. You can still type your city.");
        setLat(null);
        setLng(null);
      });
  }

  const smokeDrinkOpts: { id: SmokeDrink; label: string }[] = [
    { id: "no", label: "No" },
    { id: "sometimes", label: "Sometimes" },
    { id: "yes", label: "Yes" },
    { id: "prefer_not", label: "Prefer not" },
  ];

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-bg px-5 py-8">
      <div className="flex items-center justify-between">
        <p className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">✨ Free setup</p>
        <button
          type="button"
          className="rounded-full border border-border px-3 py-1.5 text-sm text-fg"
          onClick={() => {
            localSignOut();
            qc.clear();
            window.location.href = "/login";
          }}
        >
          Sign out
        </button>
      </div>
      <h1 className="font-display mt-3 text-4xl">Who are you?</h1>
      <p className="mt-2 text-sm text-muted">📸 3+ photos · ✉️ email · 📱 phone · 📍 your area</p>
      <details className="mt-1 text-xs text-muted">
        <summary className="cursor-pointer">Why?</summary>
        Finish setup to use the app, or Sign out to return to login. Admin access needs a completed profile with an
        admin email. A clear main photo of your face plus extras. Turning on Explore Mode gives a one-time welcome
        token bonus; women can also earn tokens from chats and video.
      </details>
      <form
        className="mt-8 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          if (photos.length < 3) {
            setError("Add at least 3 photos.");
            return;
          }
          if (!faceOk.includes(photoId(photos[0]))) {
            // The main photo changed (first one removed): check the new one for a face.
            setChecking(true);
            void checkPhoto(photos[0], { needFace: true })
              .then((v) => {
                if (!v.ok) {
                  setError(`Main photo: ${v.message ?? NO_FACE_MESSAGE}`);
                  return;
                }
                const id = photoId(photos[0]);
                setFaceOk((p) => [...p, id]);
                if (v.review) setPending((p) => (p.includes(id) ? p : [...p, id]));
                setError("Main photo checked. Tap Save again.");
              })
              .finally(() => setChecking(false));
            return;
          }
          if (!email.trim() || !phone.trim()) {
            setError("Email and phone are required.");
            return;
          }
          if (!hasSelfie && !selfie) {
            setError("Take your live selfie first.");
            return;
          }
          if (!area.trim() || area.trim().length < 2) {
            setError("Please enter your city or area.");
            return;
          }
          if (isNewAccount && findNew) {
            setRulesStep(true);
            return;
          }
          save.mutate();
        }}
      >
        <div className="block">
          <span className="mb-2 block text-sm text-muted">Photos (min 3, max 5)</span>
          <p className="mb-2 text-xs text-muted" data-testid="photo-rules">
            Photo 1 is your main photo: a clear photo of your face (everyone sees it). Up to 4 extra photos of you
            (face or full body) stay locked: only people you allow in a chat can see them.
          </p>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-6 text-center transition hover:border-gold hover:bg-gold/5">
            <span className="text-2xl">📷</span>
            <span className="text-sm font-medium text-fg">
              {checking
                ? "Checking photo…"
                : photos.length >= MAX_PHOTOS
                  ? "Maximum 5 photos reached"
                  : photos.length === 0
                    ? "Tap to upload your main photo (your face)"
                    : "Tap to upload an extra photo"}
            </span>
            <span className="text-xs text-muted">JPG or PNG · square crop applied · checked on your phone</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              data-testid="photo-input"
              disabled={photos.length >= MAX_PHOTOS || checking}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onPhoto(f);
                e.target.value = "";
              }}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {photos.map((src, i) => (
              <div key={i} className="relative" data-testid="setup-photo">
                <img src={src} alt="" className="h-24 w-24 rounded-2xl object-cover" />
                <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 text-[10px] text-white">
                  {i === 0 ? "Main" : "🔒 Extra"}
                </span>
                {pending.includes(photoId(src)) ? (
                  <span data-testid="photo-pending" className="absolute top-1 left-1 rounded-full bg-gold px-1.5 text-[10px] text-black">
                    In review
                  </span>
                ) : null}
                <button
                  type="button"
                  className="absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-xs text-primary-fg"
                  onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">{photos.length}/3 minimum</p>
          {pending.some((id) => photos.some((x) => photoId(x) === id)) ? (
            <p className="mt-1 text-xs text-gold">Photos marked "In review" are shown to others after a quick admin check.</p>
          ) : null}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm text-muted">Name</span>
          <input
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-muted">Email (required)</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-muted">Phone (required)</span>
          <input
            type="tel"
            required
            placeholder="+91…"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm text-muted">Age</span>
          <input
            type="number"
            min={18}
            max={99}
            value={age}
            onChange={(e) => setAge(Number(e.target.value))}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>

        <fieldset>
          <legend className="mb-1 text-sm text-muted">I am</legend>
          <div className="flex flex-wrap gap-2">
            {(["woman", "man", "nonbinary"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGender(g)}
                className={`rounded-full px-4 py-2 text-sm ${gender === g ? "bg-primary text-primary-fg" : "bg-surface text-fg"}`}
              >
                {sentence(g)}
              </button>
            ))}
          </div>
          {gender === "woman" ? (
            <p className="mt-2 text-xs text-gold">
              Woman accounts can earn tokens from messages, gifts, and video — withdraw at 1000 tokens ≈ $10.
            </p>
          ) : null}
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm text-muted">Looking for</legend>
          <div className="flex flex-wrap gap-2">
            {(["women", "men", "everyone"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setSeeking(g)}
                className={`rounded-full px-4 py-2 text-sm ${seeking === g ? "bg-primary text-primary-fg" : "bg-surface text-fg"}`}
              >
                {sentence(g)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm text-muted">Hobbies</legend>
          <div className="flex flex-wrap gap-2">
            {HOBBY_OPTIONS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => toggleHobby(h)}
                className={`rounded-full px-3 py-1.5 text-xs ${hobbies.includes(h) ? "bg-primary text-primary-fg" : "border border-border"}`}
              >
                {h}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm text-muted">Smoke?</legend>
          <div className="flex flex-wrap gap-2">
            {smokeDrinkOpts.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSmoke(o.id)}
                className={`rounded-full px-3 py-1.5 text-xs ${smoke === o.id ? "bg-primary text-primary-fg" : "border border-border"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm text-muted">Drink?</legend>
          <div className="flex flex-wrap gap-2">
            {smokeDrinkOpts.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setDrink(o.id)}
                className={`rounded-full px-3 py-1.5 text-xs ${drink === o.id ? "bg-primary text-primary-fg" : "border border-border"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="space-y-3 rounded-3xl border border-border bg-surface p-4">
          <p className="text-sm font-medium text-gold">Your area</p>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">City or area name</span>
            <input
              required
              minLength={2}
              maxLength={80}
              placeholder="e.g. Koramangala, Bangalore"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full rounded-2xl border border-border bg-bg px-4 py-3"
            />
          </label>
          <div>
            <span className="mb-2 block text-sm text-muted">Search radius</span>
            <div className="flex flex-wrap gap-2">
              {RADIUS_OPTIONS.map((r) => (
                <button
                  key={r.km}
                  type="button"
                  onClick={() => setRadiusKm(r.km)}
                  className={`rounded-full px-4 py-2 text-sm ${
                    radiusKm === r.km ? "bg-primary text-primary-fg" : "border border-border bg-bg text-fg"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <button type="button" onClick={useMyLocation} className="w-full rounded-full border border-border py-2.5 text-sm">
            Use my approximate location (optional, rounded to ~1 km)
          </button>
          {locStatus ? <p className="text-xs text-muted">{locStatus}</p> : null}
        </div>

        <label className="block">
          <span className="mb-1 block text-sm text-muted">About (one short line, up to 140 characters)</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={140}
            rows={2}
            className="w-full rounded-2xl border border-border bg-surface px-4 py-3"
          />
        </label>

        {!hasSelfie ? (
          selfie ? (
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3" data-testid="selfie-done">
              <img src={selfie.data} alt="Your selfie" className="h-20 w-16 rounded-lg object-cover" />
              <div className="text-xs text-muted">
                <p className="text-fg">Selfie taken</p>
                <button type="button" className="underline" onClick={() => setSelfie(null)}>
                  Take again
                </button>
              </div>
            </div>
          ) : (
            <SelfieCapture onCapture={(data, pose) => setSelfie({ data, pose })} />
          )
        ) : null}

        {isNewAccount ? (
          <label className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
            <span>
              <strong className="block">Explore Mode</strong>
              <span className="text-xs text-muted">Show the Explore tab and let people nearby find your profile. You can turn this off on Home.</span>
            </span>
            <input type="checkbox" role="switch" data-testid="setup-find-new" checked={findNew} onChange={(e) => setFindNew(e.target.checked)} className="size-5" />
          </label>
        ) : null}

        {error ? <p className="text-sm text-primary">{error}</p> : null}
        <button
          className="w-full rounded-full bg-primary py-3 font-semibold text-primary-fg"
          disabled={save.isPending || checking}
        >
          {save.isPending ? "Saving…" : "Enter RadiusMeet"}
        </button>
      </form>
      {rulesStep ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 sm:items-center" role="dialog" aria-modal="true" data-testid="setup-rules">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-surface p-5">
            <RulesConfirm
              welcomeNote
              busy={save.isPending}
              onCancel={() => setRulesStep(false)}
              onAccept={() => save.mutate()}
            />
            {error ? <p className="mt-2 text-sm text-primary">{error}</p> : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
