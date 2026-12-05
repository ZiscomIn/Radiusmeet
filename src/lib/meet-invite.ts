/**
 * Task 66 step 2: ONE gentle in-app card after 3 days of use inviting a Contacts-only user to
 * "Meet new people". Only while it's OFF, dismissible, never a push, never shown again once
 * dismissed or opened. Kept on this device (localStorage), per account.
 */
const DAY_MS = 24 * 60 * 60 * 1000;
export const MEET_INVITE_AFTER_MS = 3 * DAY_MS;
const firstKey = (uid: string) => `rm.firstUse.${uid}`;
const doneKey = (uid: string) => `rm.meetInviteDone.${uid}`;

function ls(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Remember the first day this account used the app on this device (call on every open). */
export function noteFirstUse(uid: string, now = Date.now()): number {
  const s = ls();
  if (!s || !uid) return now;
  const v = Number(s.getItem(firstKey(uid)));
  if (v > 0) return v;
  s.setItem(firstKey(uid), String(now));
  return now;
}

export function shouldShowMeetInvite(uid: string, discoverable: boolean, now = Date.now()): boolean {
  const s = ls();
  if (!s || !uid || discoverable) return false;
  if (s.getItem(doneKey(uid))) return false;
  return now - noteFirstUse(uid, now) >= MEET_INVITE_AFTER_MS;
}

/** Dismissed (or opened): never shown again for this account. */
export function finishMeetInvite(uid: string) {
  ls()?.setItem(doneKey(uid), String(Date.now()));
}
