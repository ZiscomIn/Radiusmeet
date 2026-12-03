/**
 * Online status (task 7d) and user status (task 13).
 * While the app is open it writes `lastActiveAt` (ms) every PRESENCE.heartbeatMs;
 * a member counts as "Online" when that is under PRESENCE.onlineWindowMs old.
 */

export const PRESENCE = {
  heartbeatMs: 2 * 60 * 1000,
  onlineWindowMs: 5 * 60 * 1000,
} as const;

export function isOnlineAt(lastActiveAt: unknown, now = Date.now()): boolean {
  return typeof lastActiveAt === "number" && lastActiveAt > 0 && now - lastActiveAt < PRESENCE.onlineWindowMs;
}

export type UserStatus = "available" | "looking" | "busy" | "away";

export const USER_STATUSES: Array<{ id: UserStatus; label: string }> = [
  { id: "available", label: "Available" },
  { id: "looking", label: "Looking to chat" },
  { id: "busy", label: "Busy" },
  { id: "away", label: "Away" },
];

export function isUserStatus(v: unknown): v is UserStatus {
  return USER_STATUSES.some((s) => s.id === v);
}

export function statusLabel(v: unknown): string | null {
  return USER_STATUSES.find((s) => s.id === v)?.label ?? null;
}
