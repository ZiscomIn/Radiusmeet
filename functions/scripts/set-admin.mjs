#!/usr/bin/env node
/**
 * Make (or unmake) an admin by setting the Firebase custom claim `admin`.
 * ONE admin only (task 31): granting admin to an email removes it from every other account.
 * The app never grants admin from sign-up; this script is the only way.
 *
 *   cd functions
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json node scripts/set-admin.mjs you@example.com
 *   GOOGLE_APPLICATION_CREDENTIALS=... node scripts/set-admin.mjs you@example.com --remove
 *
 * The account must already exist (sign up in the app first) and its email must be verified.
 * The user has to sign out and back in (or wait up to 1 hour) for the claim to reach the app.
 */
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const email = process.argv[2];
const remove = process.argv.includes("--remove");
if (!email) {
  console.error("Usage: node scripts/set-admin.mjs <email> [--remove]");
  process.exit(1);
}
initializeApp({ credential: applicationDefault() });
const user = await getAuth().getUserByEmail(email);
if (!remove && !user.emailVerified && !process.argv.includes("--allow-unverified")) {
  console.error(`${email} is not verified. Verify it first (or pass --allow-unverified if you are sure).`);
  process.exit(1);
}
if (!remove) {
  // One admin only: take the claim away from anyone else who has it.
  let pageToken;
  do {
    const page = await getAuth().listUsers(1000, pageToken);
    for (const u of page.users) {
      if (u.uid !== user.uid && u.customClaims?.admin) {
        await getAuth().setCustomUserClaims(u.uid, { ...u.customClaims, admin: false });
        console.log(`Removed admin from ${u.email ?? u.uid} (one admin only).`);
      }
    }
    pageToken = page.pageToken;
  } while (pageToken);
}
await getAuth().setCustomUserClaims(user.uid, { ...(user.customClaims ?? {}), admin: !remove });
console.log(`${remove ? "Removed" : "Granted"} admin for ${email} (uid ${user.uid}).`);
