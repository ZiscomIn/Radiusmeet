import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AppGate } from "@/components/app-gate";
import { isNativeApp, isNativePlayBillingAvailable, PURCHASES_UNAVAILABLE } from "@/lib/billing";
import { PACKS, getMe, getSessionUserId, purchaseCredits } from "@/lib/local-api";
import { BATCH3, ECONOMY, isChatPaywallEnabled } from "@/lib/economy";
import { isBackendConfigured } from "@/lib/backend";
import { hasAgreed, recordAgreement } from "@/lib/legal";
import { AGREEMENT_CLAUSE } from "@/lib/legal-content";
import { LegalLinks } from "@/components/legal-page";

export const Route = createFileRoute("/wallet")({
  component: () => (
    <AppGate>
      <Wallet />
    </AppGate>
  ),
});

const FRIENDLY_PLAY_ERROR = "This pack isn't available right now, try again later.";

function friendlyPurchaseError(res: { reason?: string; message?: string }): string | null {
  if (res.reason === "cancelled") return null; // user backed out: stay quiet
  if (res.reason === "pending" && res.message) return res.message; // our own wording
  if (res.reason === "unavailable") return res.message || "Purchases unavailable";
  return FRIENDLY_PLAY_ERROR;
}

function Wallet() {
  const qc = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: () => getMe() });
  // Credit packs are hidden while the paywall is off (task 30 turns it on).
  const packsOn = isChatPaywallEnabled();
  const [open, setOpen] = useState<(typeof PACKS)[number] | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const native = isNativePlayBillingAvailable();
  // Native app without the Play bridge: no sandbox, purchases are off (BUG-026)
  const unavailable = !native && isNativeApp();
  // Task 38: before the first purchase (per terms version) the user must tick "I agree".
  const uid = getSessionUserId();
  const [agreedBefore, setAgreedBefore] = useState(() => hasAgreed(uid, "purchase"));
  const [agreeTick, setAgreeTick] = useState(false);
  const needsAgree = !agreedBefore && !agreeTick;

  const buy = useMutation({
    mutationFn: (packId: "starter" | "plus" | "night") => purchaseCredits({ data: { packId } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        // BUG-030: shown inside the sheet; raw Play errors become a friendly line.
        setStatus(friendlyPurchaseError(res));
        return;
      }
      setOpen(null);
      setStatus(
        res.source === "play"
          ? "Payment successful. Credits added."
          : "Sandbox purchase — credits added on this device (no real charge).",
      );
      await qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: () => setStatus(FRIENDLY_PLAY_ERROR),
  });

  const w = me.data?.wallet;

  return (
    <div className="px-5">
      <h1 className="font-display text-3xl">Wallet</h1>
      <p className="mt-2 rounded-2xl border border-border bg-surface px-3 py-2 text-xs text-muted">
        <strong className="text-fg">Video terms:</strong> Placing a video call costs{" "}
        {ECONOMY.videoCallStartCredits} credits (connect fee). Per-minute rates apply only when both
        people are connected on a live video link. If nobody answers or the video never connects, the connect fee is refunded.
      </p>
      <p className="mt-1 text-muted">
        {packsOn
          ? "Setup is free. A few free texts, then credits. Buy Starter to unlock reading messages, gifts, photos, and video."
          : "Setup is free. Text chat is free; credit packs are not on sale yet."}
      </p>
      <div className="mt-6 rounded-3xl border border-border bg-surface p-5">
        <p className="text-sm text-muted">Balance</p>
        <p className="font-display text-4xl">{w?.credits ?? 0} credits</p>
        <p className="text-sm text-gold">{w?.free_texts ?? 0} free texts remaining</p>
      </div>
      <p className="mt-3 text-xs text-muted" data-testid="wallet-everyone">
        Men and women can both buy and spend tokens.
        {!isBackendConfigured() ? " Gold badge: +5% tokens on every pack, Diamond: +10%." : ""}
        {!isBackendConfigured() && me.data?.profile && me.data.profile.gender !== "woman" && !me.data.profile.is_admin
          ? ` Daily login reward: ${BATCH3.dailyRewardMen} tokens a day, +${BATCH3.dailyStreakBonus} on every ${BATCH3.dailyStreakDays}th day in a row (streak: ${me.data.daily_reward?.streak ?? 0}).`
          : ""}
      </p>
      {w?.has_plan ? (
        <p className="mt-3 text-sm text-gold">Plan active — you can unlock messages, gifts, and video.</p>
      ) : !packsOn ? null : (
        <p className="mt-3 text-sm text-muted">
          Buy any pack to unlock reading messages. Free users only see notifications.
        </p>
      )}
      <div className="mt-4 rounded-2xl border border-border bg-surface p-4 text-xs text-muted space-y-1">
        <p className="font-medium text-fg">Credit costs</p>
        <p>Send text: free × few, then 1 credit</p>
        <p>Unlock message: 1 · gift: 5 · photo: 4</p>
        <p>Send gift card: 8 credits</p>
        <p>Video: 10s free, then 15 credits/min (peer can earn ~30% share)</p>
        {typeof w?.earnings === "number" && w.earnings > 0 ? (
          <p className="text-gold">Your earnings balance: {w.earnings} credits (from video shares)</p>
        ) : null}
      </div>
      {packsOn ? (
      <ul className="mt-6 space-y-3" data-testid="credit-packs">
        {PACKS.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between rounded-3xl border border-border bg-surface p-4"
          >
            <div>
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-muted">
                {p.credits} credits · {p.blurb}
              </p>
              <p className="mt-1 text-[10px] text-muted">SKU: {p.playProductId}</p>
            </div>
            <button
              onClick={() => {
                setStatus(null);
                setOpen(p);
              }}
              className="rounded-full bg-primary px-4 py-2 text-sm text-primary-fg"
            >
              ${(p.cents / 100).toFixed(2)}
            </button>
          </li>
        ))}
      </ul>
      ) : (
        <p className="mt-6 text-xs text-muted" data-testid="packs-hidden">Credit packs are not on sale yet.</p>
      )}
      {packsOn ? (
      <p className="mt-6 text-xs text-muted">
        {unavailable
          ? `${PURCHASES_UNAVAILABLE}: Google Play Billing is not available in this app build.`
          : native
          ? "Google Play Billing is available — purchases charge through Play and pay out to your developer account."
          : "Web/preview mode uses sandbox checkout (no real charge). On the Play Store APK, the same buttons use Google Play Billing so money goes to you."}
      </p>
      ) : null}
      {status && !open ? <p className="mt-3 text-sm text-gold">{status}</p> : null}
      {open ? (
        <div className="fixed inset-0 z-30 grid place-items-end bg-bg/70 p-4" role="dialog">
          <div className="w-full max-w-lg rounded-3xl bg-surface p-5 text-fg border border-border">
            <p className="text-sm font-semibold text-gold">
              {native || unavailable ? "Google Play" : "Google Play (sandbox)"}
            </p>
            <p className="mt-2 text-lg font-medium">
              RadiusMeet · {open.name}
            </p>
            <p className="text-sm text-muted">
              ${(open.cents / 100).toFixed(2)} for {open.credits} credits
            </p>
            <p className="mt-2 text-xs text-muted">Product ID: {open.playProductId}</p>
            <p className="mt-3 text-xs text-muted">
              {unavailable
                ? PURCHASES_UNAVAILABLE
                : native
                ? "You will complete payment in the Google Play purchase sheet."
                : "Sandbox only — no card is charged here. Wire window.RadiusMeetBilling in your Android shell for real Play purchases."}
            </p>
            {agreedBefore ? (
              <p className="mt-3 text-[11px] text-muted" data-testid="purchase-terms-line">
                Buying means you accept the Terms of Service and Fair use & rules.
              </p>
            ) : (
              <div className="mt-3 rounded-2xl border border-border bg-bg p-3" data-testid="purchase-agree">
                <p className="text-xs text-fg">{AGREEMENT_CLAUSE}</p>
                <LegalLinks className="mt-2" />
                <label className="mt-2 flex items-center gap-2 text-xs text-fg">
                  <input
                    type="checkbox"
                    data-testid="purchase-agree-box"
                    checked={agreeTick}
                    onChange={(e) => setAgreeTick(e.target.checked)}
                  />
                  I agree
                </label>
              </div>
            )}
            {status ? (
              <p className="mt-3 text-sm text-gold" data-testid="wallet-sheet-status">{status}</p>
            ) : null}
            <div className="mt-4 flex gap-2">
              <button
                className="flex-1 rounded-full border border-border py-3"
                onClick={() => {
                  setOpen(null);
                  setStatus(null);
                }}
              >
                Cancel
              </button>
              <button
                className="flex-1 rounded-full bg-primary py-3 text-primary-fg"
                onClick={() => {
                  if (!agreedBefore) {
                    recordAgreement(uid, "purchase");
                    setAgreedBefore(true);
                  }
                  buy.mutate(open.id);
                }}
                disabled={buy.isPending || unavailable || needsAgree}
              >
                {unavailable ? PURCHASES_UNAVAILABLE : buy.isPending ? "Processing…" : native ? "Buy with Play" : "Add credits (sandbox)"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
