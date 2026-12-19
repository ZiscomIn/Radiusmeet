# Welcome and Android alerts

The personal welcome appears in Contacts after sign-in and profile setup. It also appears for existing users who have never dismissed it on this device. Nothing is sent automatically. Accepting creates an accepted contact with the configured account. Both sides receive the usual contact privileges, including contact profile details. Use a chat profile whose contact details you are comfortable sharing.

## Setup

1. Publish the updated Firestore rules. On You, open Personal welcome and save the signed-in owner profile. No share link is needed. Show welcome and Everyone are the defaults. The card stays hidden until a target is saved.
2. Switching off the welcome stops new invitations. It leaves existing friendships intact. Gender filters use the saved profile gender and do not change Find friends.
3. For Android push, register app.radiusmeet.android in the same Firebase project used by the web client. Supply android/app/google-services.json privately at build time. Build and sync the web assets, then build a new Android release.
4. Deploy notification-worker/worker.js to radiusmeet-notifications on Cloudflare Workers Free with FIREBASE_SA_JSON set as a production secret. Confirm the saved version is active under Deployments. Keep the private key out of the project and leave Firebase on Spark. Do not deploy the duplicate Firebase Functions senders. Run node --test notification-worker/worker.test.mjs for a local simulation. A POST to /notify with a valid pair and no authorization should return 401. That checks routing only. Confirm real delivery separately.
5. On Android choose Always under Friends and messages and allow notifications. Open-only is the default. Off preserves unread counts. The device refreshes its registration on authenticated startup. Android force-stop, permission denial, network loss and device battery restrictions can prevent delivery.

## Verification with two accounts

- Confirm that a non-admin cannot change the target or create an accepted contact with an unrelated user. A normal email or phone invitation must remain pending until accepted.
- Check a dismissal, a gender mismatch, and a disabled welcome. Accept on a matching account with Find friends off. Verify free chat, the expected recipient, and no automatic message.
- With Always enabled, put the receiving app in the background. Check a request, acceptance and a contact message. Verify generic notification text and no duplicate alert in the foreground. Repeat after switching to open-only, Off, blocking, and signing out. Verify no background alerts for strangers.
