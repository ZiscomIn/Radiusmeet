/**
 * Task 37: radius search with location privacy.
 *
 * Only a rounded ~1 km area is ever stored or shared: a 6-character geohash (cell about
 * 1.2 km x 0.6 km). Exact coordinates are dropped as soon as the geohash is made.
 * Distances between people are measured between cell centres and shown rounded, never
 * below "Under 2 km". Free: no paid maps, an offline city list, Firestore range queries.
 */

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
/** 6 chars ~ 1.2 km x 0.6 km. Never store more. */
export const GEOHASH_PRECISION = 6;
export const GEOHASH_RE = /^[0-9bcdefghjkmnpqrstuvwxyz]{6}$/;

export function encodeGeohash(lat: number, lng: number, precision = GEOHASH_PRECISION): string {
  let latMin = -90,
    latMax = 90,
    lngMin = -180,
    lngMax = 180;
  let hash = "";
  let bit = 0,
    ch = 0,
    even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) {
        ch = (ch << 1) | 1;
        lngMin = mid;
      } else {
        ch <<= 1;
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latMin = mid;
      } else {
        ch <<= 1;
        latMax = mid;
      }
    }
    even = !even;
    if (++bit === 5) {
      hash += BASE32[ch];
      bit = 0;
      ch = 0;
    }
  }
  return hash;
}

/** Centre and size (degrees) of a geohash cell. */
export function decodeGeohash(hash: string): { lat: number; lng: number; latErr: number; lngErr: number } {
  let latMin = -90,
    latMax = 90,
    lngMin = -180,
    lngMax = 180;
  let even = true;
  for (const c of hash) {
    const v = BASE32.indexOf(c);
    if (v < 0) break;
    for (let b = 4; b >= 0; b--) {
      const on = (v >> b) & 1;
      if (even) {
        const mid = (lngMin + lngMax) / 2;
        if (on) lngMin = mid;
        else lngMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (on) latMin = mid;
        else latMax = mid;
      }
      even = !even;
    }
  }
  return { lat: (latMin + latMax) / 2, lng: (lngMin + lngMax) / 2, latErr: (latMax - latMin) / 2, lngErr: (lngMax - lngMin) / 2 };
}

export function isValidGeohash(h: unknown): h is string {
  return typeof h === "string" && GEOHASH_RE.test(h);
}

/** Haversine distance in km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Distance between two rounded areas (cell centres), km. */
export function geohashDistanceKm(a: string, b: string): number {
  const p = decodeGeohash(a);
  const q = decodeGeohash(b);
  return haversineKm(p.lat, p.lng, q.lat, q.lng);
}

/** Rounded label shown to others: never more exact than "Under 2 km". */
export function distanceLabel(km: number | null | undefined): string | null {
  if (km == null || !Number.isFinite(km)) return null;
  if (km < 2) return "Under 2 km away";
  if (km < 10) return `About ${Math.round(km)} km away`;
  if (km < 100) return `About ${Math.round(km / 5) * 5} km away`;
  return `About ${Math.round(km / 10) * 10} km away`;
}

// ---------- radius choices ----------
export type RadiusChoice = 2 | 5 | 10 | 20 | 50 | 100 | "country" | "world";
export const RADIUS_CHOICES: Array<{ id: RadiusChoice; label: string; silver?: boolean }> = [
  { id: 2, label: "2 km" },
  { id: 5, label: "5 km" },
  { id: 10, label: "10 km" },
  { id: 20, label: "20 km" },
  { id: 50, label: "50 km" },
  { id: 100, label: "100 km" },
  { id: "country", label: "My country" },
  { id: "world", label: "Worldwide", silver: true },
];
/** Task 49: default radius once the app has enough members. */
export const DEFAULT_RADIUS_KM = 20;
/**
 * Task 49: while few users exist, the first search starts wide ("My country") and the user
 * narrows it. Turn off when there are enough members; then the first search is 20 km.
 */
export const START_WIDE_WHILE_FEW_USERS = true;
export function firstSearchRadius(): RadiusChoice {
  return START_WIDE_WHILE_FEW_USERS ? "country" : DEFAULT_RADIUS_KM;
}
/** Below this many people, offer "Widen to 50 km?". */
export const FEW_PEOPLE = 5;
export const WIDEN_TO_KM = 50;
/** Women can hide themselves from people closer than this. */
export const HIDE_NEARBY_KM = 2;

export function isRadiusChoice(v: unknown): v is RadiusChoice {
  return RADIUS_CHOICES.some((r) => r.id === v);
}

/** Snap an old saved radius (e.g. the old 25 km choice) to the nearest choice. Default 20 km. */
export function snapRadius(km: number | null | undefined): RadiusChoice {
  const kms = [2, 5, 10, 20, 50, 100] as const;
  if (!km || !Number.isFinite(km)) return DEFAULT_RADIUS_KM;
  return kms.reduce((best, k) => (Math.abs(k - km) < Math.abs(best - km) ? k : best), DEFAULT_RADIUS_KM as (typeof kms)[number]);
}

/** Silver badge or higher (Star and admin too) unlocks Worldwide and travel mode. */
export function hasSilverOrAbove(badge: string | null | undefined, star?: boolean, admin?: boolean): boolean {
  return Boolean(admin || star || badge === "silver" || badge === "gold" || badge === "diamond");
}

// ---------- Firestore geohash range queries ----------
/**
 * Prefix ranges that cover a circle of radiusKm around `center` (a geohash). Uses the
 * 3x3 cells around the centre at a precision whose cells are at least radiusKm tall,
 * so every point within the radius is inside one of them. Max 9 queries.
 */
export function geohashQueryPrefixes(center: string, radiusKm: number): string[] {
  // Smallest cell side (km) per precision: 1: 4992, 2: 624, 3: 156, 4: 19.5, 5: 4.9
  const side = [0, 4992, 624, 156, 19.5, 4.9];
  let p = 1;
  for (let i = 5; i >= 1; i--) {
    if (side[i]! >= radiusKm) {
      p = i;
      break;
    }
  }
  const c = decodeGeohash(center.slice(0, p));
  const out = new Set<string>();
  for (const dy of [-1, 0, 1]) {
    for (const dx of [-1, 0, 1]) {
      const lat = Math.max(-89.999, Math.min(89.999, c.lat + dy * 2 * c.latErr));
      let lng = c.lng + dx * 2 * c.lngErr;
      if (lng > 180) lng -= 360;
      if (lng < -180) lng += 360;
      out.add(encodeGeohash(lat, lng, p));
    }
  }
  return [...out];
}

// ---------- offline city list (travel mode + naming without the network) ----------
export type City = { name: string; country: string; lat: number; lng: number };
export const CITIES: City[] = [
  { name: "Delhi", country: "IN", lat: 28.61, lng: 77.21 },
  { name: "Mumbai", country: "IN", lat: 19.08, lng: 72.88 },
  { name: "Bangalore", country: "IN", lat: 12.97, lng: 77.59 },
  { name: "Hyderabad", country: "IN", lat: 17.39, lng: 78.49 },
  { name: "Chennai", country: "IN", lat: 13.08, lng: 80.27 },
  { name: "Kolkata", country: "IN", lat: 22.57, lng: 88.36 },
  { name: "Pune", country: "IN", lat: 18.52, lng: 73.86 },
  { name: "Ahmedabad", country: "IN", lat: 23.02, lng: 72.57 },
  { name: "Jaipur", country: "IN", lat: 26.91, lng: 75.79 },
  { name: "Chandigarh", country: "IN", lat: 30.73, lng: 76.78 },
  { name: "Ludhiana", country: "IN", lat: 30.9, lng: 75.86 },
  { name: "Amritsar", country: "IN", lat: 31.63, lng: 74.87 },
  { name: "Lucknow", country: "IN", lat: 26.85, lng: 80.95 },
  { name: "Goa", country: "IN", lat: 15.5, lng: 73.83 },
  { name: "Kochi", country: "IN", lat: 9.93, lng: 76.27 },
  { name: "Karachi", country: "PK", lat: 24.86, lng: 67.01 },
  { name: "Lahore", country: "PK", lat: 31.55, lng: 74.34 },
  { name: "Dhaka", country: "BD", lat: 23.81, lng: 90.41 },
  { name: "Kathmandu", country: "NP", lat: 27.72, lng: 85.32 },
  { name: "Colombo", country: "LK", lat: 6.93, lng: 79.86 },
  { name: "Dubai", country: "AE", lat: 25.2, lng: 55.27 },
  { name: "Riyadh", country: "SA", lat: 24.71, lng: 46.68 },
  { name: "Singapore", country: "SG", lat: 1.35, lng: 103.82 },
  { name: "Kuala Lumpur", country: "MY", lat: 3.14, lng: 101.69 },
  { name: "Bangkok", country: "TH", lat: 13.76, lng: 100.5 },
  { name: "Jakarta", country: "ID", lat: -6.2, lng: 106.85 },
  { name: "Manila", country: "PH", lat: 14.6, lng: 120.98 },
  { name: "Tokyo", country: "JP", lat: 35.68, lng: 139.69 },
  { name: "Seoul", country: "KR", lat: 37.57, lng: 126.98 },
  { name: "Sydney", country: "AU", lat: -33.87, lng: 151.21 },
  { name: "Melbourne", country: "AU", lat: -37.81, lng: 144.96 },
  { name: "Auckland", country: "NZ", lat: -36.85, lng: 174.76 },
  { name: "London", country: "GB", lat: 51.51, lng: -0.13 },
  { name: "Manchester", country: "GB", lat: 53.48, lng: -2.24 },
  { name: "Paris", country: "FR", lat: 48.86, lng: 2.35 },
  { name: "Berlin", country: "DE", lat: 52.52, lng: 13.4 },
  { name: "Amsterdam", country: "NL", lat: 52.37, lng: 4.9 },
  { name: "Madrid", country: "ES", lat: 40.42, lng: -3.7 },
  { name: "Rome", country: "IT", lat: 41.9, lng: 12.5 },
  { name: "Istanbul", country: "TR", lat: 41.01, lng: 28.98 },
  { name: "Cairo", country: "EG", lat: 30.04, lng: 31.24 },
  { name: "Lagos", country: "NG", lat: 6.52, lng: 3.38 },
  { name: "Nairobi", country: "KE", lat: -1.29, lng: 36.82 },
  { name: "Johannesburg", country: "ZA", lat: -26.2, lng: 28.05 },
  { name: "New York", country: "US", lat: 40.71, lng: -74.01 },
  { name: "Los Angeles", country: "US", lat: 34.05, lng: -118.24 },
  { name: "Chicago", country: "US", lat: 41.88, lng: -87.63 },
  { name: "Toronto", country: "CA", lat: 43.65, lng: -79.38 },
  { name: "Vancouver", country: "CA", lat: 49.28, lng: -123.12 },
  { name: "Mexico City", country: "MX", lat: 19.43, lng: -99.13 },
  { name: "Sao Paulo", country: "BR", lat: -23.55, lng: -46.63 },
  { name: "Buenos Aires", country: "AR", lat: -34.6, lng: -58.38 },
];

export function findCity(name: string): City | null {
  const n = name.trim().toLowerCase();
  if (!n) return null;
  return CITIES.find((c) => c.name.toLowerCase() === n) ?? CITIES.find((c) => n.includes(c.name.toLowerCase())) ?? null;
}

/** Nearest city in the offline list (within 80 km), for a city name and country without the network. */
export function nearestCity(geohash: string): City | null {
  const p = decodeGeohash(geohash);
  let best: City | null = null;
  let bestKm = 80;
  for (const c of CITIES) {
    const d = haversineKm(p.lat, p.lng, c.lat, c.lng);
    if (d < bestKm) {
      bestKm = d;
      best = c;
    }
  }
  return best;
}

export function cityGeohash(c: City): string {
  return encodeGeohash(c.lat, c.lng);
}

/**
 * Task 49: find a home area the user typed. The offline 50-city list first; if not there,
 * the free OpenStreetMap lookup (Nominatim, no key), rounded at once to a ~1 km geohash.
 */
export async function lookupPlace(
  query: string,
): Promise<{ name: string; country: string | null; geohash: string } | null> {
  const q = query.trim();
  if (!q) return null;
  const c = findCity(q);
  if (c) return { name: c.name, country: c.country, geohash: cityGeohash(c) };
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&addressdetails=1`,
      { headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const list = (await res.json()) as Array<{ lat: string; lon: string; name?: string; display_name?: string; address?: { country_code?: string } }>;
    const hit = list[0];
    if (!hit) return null;
    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    const name = hit.name || (hit.display_name ?? q).split(",")[0]!.trim() || q;
    return { name, country: hit.address?.country_code?.toUpperCase() ?? null, geohash: encodeGeohash(lat, lng) };
  } catch {
    return null;
  }
}

/** How often the rounded area is refreshed while the app is open (never in the background). */
export const AREA_REFRESH_MS = 10 * 60 * 1000;

// ---------- "ask once" + device location ----------
const CONSENT_KEY = "radiusmeet.locationConsent.v1";
export type LocationConsent = "granted" | "declined" | null;
export function getLocationConsent(): LocationConsent {
  if (typeof localStorage === "undefined") return null;
  const v = localStorage.getItem(CONSENT_KEY);
  return v === "granted" || v === "declined" ? v : null;
}
export function setLocationConsent(v: Exclude<LocationConsent, null>) {
  if (typeof localStorage !== "undefined") localStorage.setItem(CONSENT_KEY, v);
}

/**
 * Coarse position, rounded at once to a geohash. The exact coordinates never leave this
 * function. Low accuracy only (Android: ACCESS_COARSE_LOCATION).
 */
type RoundedPos = { geohash: string; lat: number; lng: number };
function roundPos(lat: number, lng: number): RoundedPos {
  const geohash = encodeGeohash(lat, lng);
  const c = decodeGeohash(geohash);
  return { geohash, lat: Math.round(c.lat * 100) / 100, lng: Math.round(c.lng * 100) / 100 };
}

type GeoNative = { request(id: string): void };
type GeoWin = Window & {
  RadiusMeetGeoNative?: GeoNative;
  __rmGeoResult?: (id: string, lat: number | null, lng: number | null, err: string | null) => void;
  __rmGeoWaiters?: Map<string, (r: { lat: number | null; lng: number | null; err: string | null }) => void>;
};

/** BUG-062: Android app only. Native coarse location (NETWORK provider), COARSE permission only. */
function nativeCoarsePosition(timeoutMs: number): Promise<RoundedPos> | null {
  if (typeof window === "undefined") return null;
  const w = window as GeoWin;
  const bridge = w.RadiusMeetGeoNative;
  if (!bridge || typeof bridge.request !== "function") return null;
  if (!w.__rmGeoWaiters) {
    w.__rmGeoWaiters = new Map();
    w.__rmGeoResult = (id, lat, lng, err) => {
      const cb = w.__rmGeoWaiters!.get(id);
      w.__rmGeoWaiters!.delete(id);
      cb?.({ lat, lng, err });
    };
  }
  const id = `g${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      w.__rmGeoWaiters!.delete(id);
      reject(new Error("Timeout expired"));
    }, timeoutMs);
    w.__rmGeoWaiters!.set(id, ({ lat, lng, err }) => {
      clearTimeout(t);
      if (lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng)) resolve(roundPos(lat, lng));
      else reject(new Error(err || "Could not get location."));
    });
    try {
      bridge.request(id);
    } catch (e) {
      clearTimeout(t);
      w.__rmGeoWaiters!.delete(id);
      reject(e instanceof Error ? e : new Error("Could not get location."));
    }
  });
}

export async function getRoundedPosition(timeoutMs = 12000): Promise<RoundedPos> {
  // Android app: native first (permission prompt + 15 s network fix), then the WebView.
  const native = nativeCoarsePosition(Math.max(timeoutMs, 20000));
  if (native) {
    try {
      return await native;
    } catch (e) {
      if (e instanceof Error && /denied/i.test(e.message)) throw e;
    }
  }
  return webPosition(timeoutMs);
}

function webPosition(timeoutMs: number): Promise<RoundedPos> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location not supported on this device."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      // Only the cell centre is returned (used for the free city-name lookup).
      (pos) => resolve(roundPos(pos.coords.latitude, pos.coords.longitude)),
      (err) => reject(new Error(err.message || "Could not get location.")),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 },
    );
  });
}

// ---------- sample profiles: stable fake places ----------
/** Stable fake distance (km) for a sample profile: a spread from under 1 km to ~150 km. */
export function sampleDistanceKm(id: string): number {
  const seed = id.split("").reduce((a, ch) => (a * 33 + ch.charCodeAt(0)) % 100003, 11);
  const buckets = [0.8, 1.5, 3, 4, 7, 9, 14, 18, 22, 30, 38, 45, 60, 75, 90, 120, 150];
  return buckets[seed % buckets.length]!;
}
