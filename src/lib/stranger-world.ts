/**
 * Task 108: the WhatsApp-style home. Tab 1 = contacts (free chats), tab 2 = "Find new people"
 * (the stranger world: Discover, search, chats with new people), active only while Discoverable is ON.
 *
 * - On the home (contacts) screen, stranger activity shows ONLY as a number badge on the
 *   Discoverable button (no sound, no pop-ups, no ringing).
 * - Inside the stranger world, new-people notifications are "badge" only (default) or "loud"
 *   (uses the Sound / Vibrate switches).
 * - "Phone notifications" (push while the app is closed) needs FCM sent from the task-30 Worker,
 *   which isn't deployed yet: the switch and client wiring exist but stay behind PUSH_READY.
 * Everything here is saved on this phone only (localStorage).
 */

export type HomeTab = "contacts" | "find";
export type StrangerNotify = "badge" | "loud";

/** Flip to true once the task-30 Worker sends FCM pushes (then registerPhonePush does the real work). */
export const PUSH_READY = false;

const TAB_KEY = "rm_home_tab";
const NOTIFY_KEY = "rm_stranger_notify";
const PUSH_KEY = "rm_phone_push";

function get(key: string, storage: "local" | "session" = "local"): string | null {
  try {
    if (typeof window === "undefined") return null;
    return (storage === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}
function set(key: string, v: string, storage: "local" | "session" = "local") {
  try {
    (storage === "local" ? localStorage : sessionStorage).setItem(key, v);
  } catch {
    /* storage unavailable */
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("rm-stranger-world"));
}

export function getHomeTab(): HomeTab {
  return get(TAB_KEY, "session") === "find" ? "find" : "contacts";
}
export function setHomeTab(t: HomeTab) {
  set(TAB_KEY, t, "session");
}

export function getStrangerNotify(): StrangerNotify {
  return get(NOTIFY_KEY) === "loud" ? "loud" : "badge";
}
export function setStrangerNotify(v: StrangerNotify) {
  set(NOTIFY_KEY, v);
}

export function getPhoneNotify(): boolean {
  return get(PUSH_KEY) === "1";
}
/** Saves the switch; with PUSH_READY it would ask permission and register the FCM token. */
export async function setPhoneNotify(on: boolean): Promise<{ ok: boolean; reason?: "not_ready" }> {
  set(PUSH_KEY, on ? "1" : "0");
  if (!on) return { ok: true };
  return registerPhonePush();
}
export async function registerPhonePush(): Promise<{ ok: boolean; reason?: "not_ready" }> {
  // The Worker (task 30) is what sends FCM messages; without it a token would be useless.
  if (!PUSH_READY) return { ok: false, reason: "not_ready" };
  return { ok: false, reason: "not_ready" };
}

/** Is the user looking at the stranger world right now (Discover, the Find tab, or a stranger chat)? */
export function inStrangerWorld(pathname: string, strangerChatOpen = false): boolean {
  if (pathname.startsWith("/discover")) return true;
  if (pathname === "/chats" || pathname === "/chats/") return getHomeTab() === "find";
  if (pathname.startsWith("/chats/")) return strangerChatOpen;
  return false;
}

/** Should a stranger message / call make a sound or pop up? (Otherwise: badge only.) */
export function strangerAlertsLoud(discoverable: boolean, pathname: string, strangerChatOpen = false): boolean {
  if (!discoverable) return false;
  if (!inStrangerWorld(pathname, strangerChatOpen)) return false;
  return getStrangerNotify() === "loud";
}

// Pending stranger calls that were silenced (shown on the badge instead).
let silencedCalls = 0;
export function setSilencedStrangerCalls(n: number) {
  if (n === silencedCalls) return;
  silencedCalls = n;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("rm-stranger-world"));
}
export function getSilencedStrangerCalls() {
  return silencedCalls;
}

/** The one line shown when Discoverable is turned back ON. */
export function comeBackLine(n: number): string | null {
  if (n <= 0) return null;
  return `${n} new message${n === 1 ? "" : "s"} from new people`;
}
