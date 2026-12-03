/**
 * Admin accounts: everything free (chat, video, gifts, unlocks).
 *
 * PAYMENTS (two different flows):
 *
 * 1) Users BUYING credits (men / payers)
 *    → Google Play Billing only (Android).
 *    → Money goes to YOUR bank account linked in Google Play Console
 *      (not PayPal). Web is sandbox only.
 *
 * 2) Women WITHDRAWING earnings
 *    → User requests withdraw in app → you approve in /admin
 *    → You send money manually via PayPal / UPI / bank to HER details
 *    → PAYOUT_PAYPAL_EMAIL is YOUR account (optional note of where you
 *      pay FROM, or your business PayPal). Edit on /admin too.
 */
/**
 * Legacy email-based admin, used ONLY when the Firebase backend is off (local / sandbox mode).
 * With the backend on (VITE_RADIUSMEET_BACKEND=on), admin comes only from the Firebase
 * custom claim `admin` (see functions/scripts/set-admin.mjs) and this list is ignored.
 *
 * No personal emails in source: dev builds get the local test admin, production builds read
 * the optional comma-separated VITE_ADMIN_EMAILS (set at build time, never committed).
 */
const DEV_ADMIN_EMAILS = import.meta.env.DEV ? ["admin@radiusmeet.local", "admin@radiusmeet.app"] : [];
export const ADMIN_EMAILS: string[] = [
  ...DEV_ADMIN_EMAILS,
  ...String(import.meta.env.VITE_ADMIN_EMAILS ?? "")
    .split(",")
    .map((e: string) => e.trim())
    .filter(Boolean),
].map((e) => e.toLowerCase());

export const ADMIN_PHONES: string[] = String(import.meta.env.VITE_ADMIN_PHONES ?? "")
  .split(",")
  .map((p: string) => p.replace(/\s+/g, ""))
  .filter(Boolean);

/** Your business PayPal (manual woman payouts / records). Set on /admin or via VITE_PAYOUT_PAYPAL_EMAIL. */
export const PAYOUT_PAYPAL_EMAIL: string = String(import.meta.env.VITE_PAYOUT_PAYPAL_EMAIL ?? "");

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export function isAdminPhone(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const p = phone.replace(/\s+/g, "");
  return ADMIN_PHONES.includes(p);
}
