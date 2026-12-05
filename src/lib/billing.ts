/**
 * Google Play Billing layer for RadiusMeet credit packs.
 *
 * On a real Play Store Android build:
 *  - Create the same product IDs in Play Console → Monetize → Products → In-app products
 *  - Use Google Play Billing Library (or Capacitor Purchases / cordova-plugin-purchase)
 *  - Call purchasePack() which will route to native billing when available
 *
 * In web / preview: uses sandbox mode (grants credits without charging).
 *
 * You get paid via Play Console → financial reports → your bank account
 * (after Google’s commission, typically ~15% after the first year threshold rules).
 */

export type PackId = "starter" | "plus" | "night";

export type CreditPack = {
  id: PackId;
  /** Must match Play Console product id exactly */
  playProductId: string;
  name: string;
  credits: number;
  /** Display price in minor units (cents). Real price is set in Play Console. */
  cents: number;
  currency: "USD";
  blurb: string;
};

/** Catalog — create these three managed products in Play Console */
export const CREDIT_PACKS: CreditPack[] = [
  {
    id: "starter",
    playProductId: "radiusmeet_credits_starter",
    name: "Starter",
    credits: 40,
    cents: 499,
    currency: "USD",
    blurb: "A handful of extra texts",
  },
  {
    id: "plus",
    playProductId: "radiusmeet_credits_plus",
    name: "Plus",
    credits: 120,
    cents: 999,
    currency: "USD",
    blurb: "Texts plus a video night",
  },
  {
    id: "night",
    playProductId: "radiusmeet_credits_night",
    name: "Night",
    credits: 300,
    cents: 1999,
    currency: "USD",
    blurb: "For people who stay up talking",
  },
];

export const EXTRA_TEXT_COST_CREDITS = 1;

export type PurchaseResult =
  | {
      ok: true;
      packId: PackId;
      creditsGranted: number;
      /** play = real Play Billing; sandbox = preview / web */
      source: "play" | "sandbox";
      /** Play purchase token when real (verified by the backend when it is on) */
      purchaseToken?: string;
      /** Play product id (for server verification) */
      productId?: string;
    }
  | { ok: false; reason: "cancelled" | "unavailable" | "error" | "unknown_pack"; message?: string };

/**
 * Android bridge contract (android-bridge/BillingBridge.kt):
 *  - purchase(productId) -> { purchaseToken, productId, orderId? }   (does NOT consume)
 *  - consume(purchaseToken) -> void        called by the app only AFTER credits were granted
 *  - listUnconsumed() -> [{ purchaseToken, productId }]   paid but not yet consumed (for retry)
 */
export type NativeBilling = {
  purchase: (productId: string) => Promise<{ purchaseToken: string; productId: string; orderId?: string }>;
  consume?: (purchaseToken: string) => Promise<unknown>;
  listUnconsumed?: () => Promise<Array<{ purchaseToken: string; productId: string }>>;
  /** BUG-050b: product id -> Play localized formatted price (from ProductDetails). */
  prices?: Record<string, string> | (() => Record<string, string>);
};

/** BUG-050b: read the price map the Java bridge caches (pricesJson() returns a JSON object string). */
function nativePrices(n: NativeIface | undefined): Record<string, string> {
  try {
    const raw = n && typeof n.pricesJson === "function" ? (n.pricesJson as unknown as () => string)() : "";
    const o = raw ? (JSON.parse(raw) as unknown) : null;
    return o && typeof o === "object" ? (o as Record<string, string>) : {};
  } catch {
    return {};
  }
}

type NativeIface = Record<string, (...args: string[]) => void>;
type BillingWindow = {
  RadiusMeetBilling?: NativeBilling;
  RadiusMeetBillingNative?: NativeIface;
  __rmBillingResolve?: (id: string, data: unknown) => void;
  __rmBillingReject?: (id: string, msg: string) => void;
  Capacitor?: { isNativePlatform?: () => boolean };
};

/** True inside the Capacitor Android/iOS app (never use the sandbox grant there, BUG-026). */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as BillingWindow;
  try {
    return !!w.Capacitor?.isNativePlatform?.();
  } catch {
    return false;
  }
}

/** Wrap the Java JS interface (android BillingBridge.java) in Promises as window.RadiusMeetBilling. */
function installFromNativeInterface(w: BillingWindow): NativeBilling | null {
  const n = w.RadiusMeetBillingNative;
  if (!n) return null;
  const pending: Record<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }> = {};
  w.__rmBillingResolve = (id, data) => {
    pending[id]?.resolve(data);
    delete pending[id];
  };
  w.__rmBillingReject = (id, msg) => {
    pending[id]?.reject(new Error(msg || "error"));
    delete pending[id];
  };
  const call = <T,>(method: string, args: string[]) =>
    new Promise<T>((resolve, reject) => {
      const id = `cb_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      pending[id] = { resolve: resolve as (v: unknown) => void, reject };
      try {
        n[method](...args, id);
      } catch (e) {
        delete pending[id];
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    });
  const bridge: NativeBilling = {
    purchase: (productId) => call("purchase", [productId]),
    consume: (token) => call("consume", [token]),
    listUnconsumed: () => call("listUnconsumed", []),
    prices: () => nativePrices(n),
  };
  w.RadiusMeetBilling = bridge;
  return bridge;
}

export function getNativeBilling(): NativeBilling | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as BillingWindow;
  return w.RadiusMeetBilling ?? installFromNativeInterface(w);
}

export const PURCHASES_UNAVAILABLE = "Purchases unavailable";

/** Consume a Play purchase after the credits were granted. Errors are swallowed (retry later). */
export async function consumeNativePurchase(purchaseToken: string): Promise<boolean> {
  const native = getNativeBilling();
  if (!native?.consume) return false;
  try {
    await native.consume(purchaseToken);
    return true;
  } catch {
    return false;
  }
}

export function isNativePlayBillingAvailable(): boolean {
  return getNativeBilling() != null;
}

/**
 * Buy a credit pack.
 * - Android with bridge → Google Play purchase sheet (real money to you)
 * - Otherwise → sandbox grant (for testing UI)
 */
export async function purchasePack(packId: PackId): Promise<PurchaseResult> {
  const pack = CREDIT_PACKS.find((p) => p.id === packId);
  if (!pack) return { ok: false, reason: "unknown_pack", message: "Unknown pack" };

  const native = getNativeBilling();
  if (native) {
    try {
      const result = await native.purchase(pack.playProductId);
      return {
        ok: true,
        packId: pack.id,
        creditsGranted: pack.credits,
        source: "play",
        purchaseToken: result.purchaseToken,
        productId: result.productId || pack.playProductId,
      };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/cancel/i.test(msg)) return { ok: false, reason: "cancelled", message: msg };
      return { ok: false, reason: "error", message: msg };
    }
  }

  // Native app without the Play bridge: never hand out free credits (BUG-026)
  if (isNativeApp()) {
    return { ok: false, reason: "unavailable", message: PURCHASES_UNAVAILABLE };
  }

  // Sandbox (web preview / before Android bridge is wired)
  return {
    ok: true,
    packId: pack.id,
    creditsGranted: pack.credits,
    source: "sandbox",
  };
}

/** BUG-050: Play-set prices in India (rupees); keep in sync with Play Console. */
const INR_PRICES: Record<PackId, number> = { starter: 149, plus: 349, night: 749 };

/** Best guess that the user is in India (timezone or locale), used only for the price fallback. */
export function isIndiaRegion(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    if (/^Asia\/(Kolkata|Calcutta)$/.test(tz)) return true;
    const langs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
    return langs.some((l) => /-IN$/i.test(l || ""));
  } catch {
    return false;
  }
}

/** Localized price string from the native Play bridge (ProductDetails formattedPrice), if it exposes one. */
function playFormattedPrice(pack: CreditPack): string | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as BillingWindow;
  const raw = w.RadiusMeetBilling?.prices;
  try {
    const map = (typeof raw === "function" ? raw() : raw) ?? nativePrices(w.RadiusMeetBillingNative);
    const v = map?.[pack.playProductId];
    return typeof v === "string" && v.trim() ? v : null;
  } catch {
    return null;
  }
}

export function formatPackPrice(pack: CreditPack): string {
  const play = playFormattedPrice(pack);
  if (play) return play;
  if (isIndiaRegion()) return `₹${INR_PRICES[pack.id]}`;
  return `$${(pack.cents / 100).toFixed(2)}`;
}
