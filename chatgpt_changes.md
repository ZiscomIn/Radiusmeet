# Radius Meet changes on 17 December 2026

## Personal welcome in Personal Chats

After signing in and completing a profile, eligible members see a card in the Personal Chats tab.

> I'm Indrjeet. I built Radius Meet, a chat app, and I'd like to hear from you.

**Add friend & message** accepts the invitation and opens a free chat with Indrjeet. The member decides whether to send a message. **No thanks** dismisses the card for that account on the device. Existing members can also see the invitation on their next visit.

This invitation only authorizes a direct friendship with the account selected by the admin. Other people still use the existing email or phone lookup and request process. Explore Mode remains separate. The welcome works with Explore Mode switched off.

## Personal welcome on You

Under **You > Personal welcome**, select Save welcome to use the signed-in chat profile. This control is visible only to the owner. Free conversations appear in Personal Chats and support queries stay in Admin. The defaults are **Show welcome** on and **Everyone**. The other available audiences are **Women only** and **Men only**, based on the saved profile. Switching the invitation off leaves existing contacts intact. No invitation appears until the personal account is linked.

## Notifications

**Friends and messages** offers three settings on Android.

- **Always** requests Android permission and registers the device for background alerts.
- **Only while the app is open** is the default. Members can receive in-app feedback without opting into push.
- **Off** silences these alerts. Unread counts stay visible.

New friend requests alert the recipient. Acceptance alerts the requester. When a member accepts Indrjeet's welcome, the linked chat account gets the new-friend alert. Messages between accepted contacts can also generate alerts. Background notifications omit names and message text. The separate stranger notification settings remain in place.

## Follow-up on 17 December 2026

Moved Personal welcome from Admin to You. The You button opens the current profile under the same sign-in. Only the owner sees this setting. Save welcome uses that profile automatically, so no share link or Explore Mode activation is required. Admin remains the place for support queries.

The updated Firestore rule requires the admin claim and a target matching the signed-in user. The owner reported publishing the updated rules. The earlier full suite passed 98 tests. After this change, all six welcome and device tests and all five standard contact tests passed in the emulator. TypeScript and the production web build passed.

The signed debug APK was checked for the updated screen and installed over version 20 on the Redmi Note 8 Pro at 22:56. Android confirmed successful installation. This test build used cached Firebase Installations 18.0.0 and coroutines-play-services 1.7.3. The live two-account welcome flow still needs verification.

The project stays on Spark. Background alert delivery requires a free sender and remains unverified. No paid services were enabled. See [setup and verification](docs/welcome-alerts.md).

## Free notification Worker

The Cloudflare dashboard entry is notification-worker/worker.js. Replace the Hello World script in radiusmeet-notifications and deploy with FIREBASE_SA_JSON set as a production secret. No Firebase Functions deployment is needed. The app source now requests notification delivery after a confirmed request, acceptance, welcome connection or contact message. Always saves a pending preference and retries failed registration. Local routing checks are separate from live delivery. The Worker uses best-effort in-memory throttling and duplicate suppression. 

## 18 December 2026 | Notification update

Built and installed RadiusMeet-push-test.apk as an in-place debug update on the Redmi Note 8 Pro. Version code 20, installation time 07:42:40. Android reported a successful launch and Firebase initialization. The offline build used the same two cached dependency substitutions described above. No billing change was made.

TypeScript, the production web build, Android packaging, signature verification and checks for the Worker endpoint and pending registration code passed. The Worker simulation used ephemeral test credentials and mocked Firebase endpoints. It covered welcome acceptance, contact messages, forged or stale requests, blocked contacts and duplicate suppression. A separate simulation verified that Always stays selected on registration failure, retries, clears pending status on success and stops on Off.

The live Worker could not be reached from the workspace. Confirm that the version containing notification-worker/worker.js has production traffic. With Always selected and the app in the background, verify a real notification from a second updated account. Initialization alone does not confirm a successful push registration or delivery.

## 18 December 2026 | Signing from the main folder and store media

The main Android Studio project now links to the existing android Gradle project. After reopening the root and syncing, choose Build Signed Bundle in the run configurations. It runs :app:bundleRelease using the existing release signing configuration and the web assets already synced into Android. After web changes, refresh the packaged assets before signing. The output path is android/app/build/outputs/bundle/release/app-release.aab. A dry run confirmed the signing and bundle tasks. No release bundle was generated by that check.

Captured on the Redmi Note 8 Pro in Aisha's demo conversation. The six Play screenshots use the app viewport at 1080 by 2134 pixels, excluding system bars. The vertical video features demo gameplay and animated gifts. Nothing was uploaded to Play or YouTube.
