/**
 * Task 108: the WhatsApp-style home. Tab 1 = contacts (free chats), tab 2 = "Find new people"
 * (the stranger world: Discover, search, chats with new people), active only while Discoverable is ON.
 *
 * - On the home (contacts) screen, stranger activity shows ONLY as a number badge on the
 *   Discoverable button (no sound, no pop-ups, no ringing).
 * - Inside the stranger world, new-people notifications are "badge" only (default) or "loud"
 *   (uses the Sound / Vibrate switches).
 * Everything here is saved on this phone only (localStorage).
 */

export type HomeTab = "contacts" | "find";
export type StrangerNotify = "badge" | "loud";


const TAB_KEY = "rm_home_tab";
const NOTIFY_KEY = "rm_stranger_notify";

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
