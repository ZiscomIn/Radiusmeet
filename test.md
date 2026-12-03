# Test results & bug list

The tester agent (`.claude/agents/e2e-tester.md`) adds new bugs at the **top** of the "Open bugs" list.
The fixer handles them from the top down, then moves each fixed bug to "Fixed" with the date.

**How to run:** `npm run dev`, then `node scripts/e2e/run-e2e.mjs` (report: `screenshots/e2e/report.json`)

## Last run: 2026-12-03 (run 7, re-check BUG-025, local mode on dev server :8082) — 21 suites: 21 PASS · test:rules 31/31 PASS
Phone (Redmi Note 8 Pro): NOT RUN. Real Play charges / Firebase Functions not provable from a browser (Play bridge mocked).
Backend-on run (`npm run e2e:backend`, VITE_RADIUSMEET_BACKEND=on, Firebase not deployed): 21/21 PASS incl. payment (BUG-025 test fix confirmed). Note: the :8080 dev server serves stale code (chatsync fails there, duplicate module copies) — environment issue, not an app bug; tests run against fresh :8082.
| Suite | Result | Notes |
|---|---|---|
| presence | PASS | |
| dailyfree | PASS | |
| chatsync | PASS | |
| auth | PASS | |
| profile | PASS | |
| discover | PASS | |
| chat | PASS | |
| paywall | PASS | |
| gifts | PASS | |
| video | PASS | |
| audio | PASS | |
| webrtc | PASS | |
| payment | PASS | backend-on: FAIL, test-only (BUG-025) |
| paymentSignedOut | PASS | BUG-022/023 |
| paymentReview | PASS | BUG-024 |
| earnings | PASS | |
| admin | PASS | |
| isolation | PASS | |
| safety | PASS | |
| rating | PASS | |
| ui | PASS | |

## Open bugs (newest first)


## Fixed
- [x] **BUG-025** (LOW, test-only, fixed 2026-12-03) `payment` suite (`scripts/e2e/run-e2e.mjs`) now branches the native Play part: backend on + signed out expects `pending` and no consume; local mode keeps the `source === "play"` checks. New `npm run e2e:backend` (`scripts/e2e/backend-on.mjs`) runs the full suite on a backend-on server on :8083 and stops it after.
- [x] **BUG-024** (HIGH, 2026-12-03) `retryPendingPurchases` (`src/lib/local-api.ts`, core in `retryPendingPurchasesWith`) no longer drops purchases the server refuses (permission-denied / invalid-argument / other errors): they stay queued as `needsReview` (error + time, `src/lib/backend.ts`), retry at most once per day, are consumed only when granted, and show in Admin "Payments needing review" (device queue + Firestore `purchases` not yet granted). New e2e `paymentReview` (mocked Play bridge + server).
- [x] **BUG-023** (2026-12-03) Login intro text follows the mode: Firebase configured = "account saved online", local = "stays on this phone only" (`src/routes/login.tsx`). e2e `paymentSignedOut` checks it.
- [x] **BUG-022** (2026-12-03) `purchaseCredits` (`src/lib/local-api.ts`) with the backend on but signed out of Firebase no longer grants locally: the Play purchase is queued, left unconsumed, returns pending "Payment received; sign in to add your credits.", and is verified by `retryPendingPurchases` after sign-in. New e2e `paymentSignedOut` (mocked Play bridge, runs fully on a backend-on server).
- [x] **BUG-021** (2026-12-03) `audio` suite waits for the chat page to settle and runs `getMe` (daily reward) before reading `before`. Test-only.
- [x] **BUG-020** (2026-12-03) `earnings`/`admin` suites pass a payout method; new checks: under-$20 refused, no/invalid payout refused, 7-day auto-approve (not before, approves matching records, leaves unmatched for admin), admin sees payout + per-spender breakdown. Test-only.
- [x] **BUG-019** (2026-12-03) Wallet daily-reward line and the Gold/Diamond pack-bonus text (wallet + profile badge help) hidden when the backend is on; reward text uses `BATCH3.dailyRewardMen/dailyStreakBonus/dailyStreakDays`. Grant already local-only.
- [x] **BUG-018** (2026-12-03) Gift tokens: `can_gift_tokens` false when the backend is on or the receiver isn't on this device (buttons hidden); `sendGiftTokens` refuses with the backend on, and `transferGiftTokens` refuses (`not_deliverable`) before any debit if the receiver can't be credited. No "N tokens" message without delivery.
- [x] **BUG-017** (2026-12-02, code done, needs rules deploy + 2-phone test) Member chat/gifts sync through Firestore: `conversations/{sortedUidPair}` (members, lastBody, lastAt, lastSender, unread.{uid}) + `messages` subcollection; new `src/lib/chat-remote.ts`, live inbox (`ChatSync` in app shell) and open-chat (`watchRemoteChat`) listeners merge into the local cache; gifts show unlocked for the receiver; unread badge; member "Online" no longer faked. Rules: members only, senderUid == auth.uid, blocked either way refused, 2000-char cap, kinds text/gift, no edits/deletes. Samples stay local; coin spend unchanged; earnings untouched (Q8). New e2e `chatsync` (mock Firestore layer + static rules check).
- [x] **BUG-016 (a)** (2026-12-02) New `npm run cap:build` (`scripts/cap-build.mjs`): `npm run build` -> copies `dist/client/_shell.html` to `index.html` -> `npx cap sync android` (verified: sync finishes). Part (b) (JDK 21 for `gradlew assembleDebug`) is a machine setup task for the user, not code.
- [x] **BUG-015** (2026-12-02) Accepting an incoming call opens the chat with `openChat({ incomingCall: true })` -> `openLocalChat(..., { bypassLimit: true })`, so the free-chat limit doesn't apply (the caller started it); if opening still fails the call is declined instead of ringing on. e2e `isolation`.
- [x] **BUG-014** (2026-12-02) `unlockMessage` (`local-store.ts`) now adds the cost to `creditsSpent`. e2e `isolation`.
- [x] **BUG-013** (2026-12-02) `LocalConversation.ownerId`; `listConversations`, `openLocalChat`, `getConversation` and `canOpenNewChat` only see the signed-in account's chats; old ownerless chats are given to the account signed in when the store is first read after the fix. e2e `isolation`.
- [x] **BUG-003** (2026-12-02, needs 2-phone test) Real video + voice calls: `src/lib/webrtc.ts` (WebRTC, Firestore signaling in `calls/{id}` + caller/callee candidate subcollections, STUN + optional TURN from `VITE_TURN_URLS/USERNAME/CREDENTIAL`). Call screen places a real call to member peers when signed in to Firebase (practice ringing otherwise), shows remote video/audio, talk timer, per-minute charge after the free seconds; `IncomingCallBanner` (Accept/Decline) in the app shell. Rules for `calls` in `firestore.rules`. New `webrtc` e2e suite (ICE config + local loopback).
- [x] **BUG-004** (2026-12-02, code done, needs deploy) New `functions/` (Cloud Functions v2): `verifyPlayPurchase` checks the token with the Play Developer API and grants credits in a Firestore transaction keyed by sha256(token) (idempotent, replay by another uid rejected); server-held `wallets/{uid}` + `ledger`; client wallet is synced from it (`src/lib/backend.ts`, `local-api.ts` syncFromBackend) and every local spend is mirrored via `spendCredits`. Active only with `VITE_RADIUSMEET_BACKEND=on`; local/sandbox mode unchanged.
- [x] **BUG-011** (2026-12-02, code done, needs deploy) Withdraw requests (`requestWithdraw`/`adminSetWithdraw`) and support tickets (`sendSupportMessage`/`adminReplySupport`/`adminSetSupportStatus`) live in Firestore; /admin reads them from any device (`adminReadShared`, `adminListUsers`). Local mode unchanged.
- [x] **BUG-006** (2026-12-02, code done, needs deploy) Admin = Firebase custom claim `admin` (`setAdminRole` callable, `functions/scripts/set-admin.mjs`); with the backend on, email lists are ignored. Personal emails removed from `src/lib/admin.ts` (dev builds: local test admin only; prod legacy mode: optional `VITE_ADMIN_EMAILS`). `firestore.rules` stop users writing `isAdmin: true`.
- [x] **BUG-007** (2026-12-02) `BillingBridge.kt` no longer consumes in `onPurchasesUpdated`; adds `consume()` and `listUnconsumed()`. App consumes only after credits are granted (local) / after the server granted + acknowledged (backend). Tokens queue on the device until granted; `retryMyPurchases` + scheduled `reconcilePurchases` re-check with Google. Payment suite checks consume happens after the grant. Needs a device test.
- [x] **BUG-005** (2026-12-02) Passwords now stored as SHA-256(salt+password) with a per-user random salt (`local-store.ts` localSignUp/localSignIn, now async); legacy plain-text accounts are migrated on next successful sign-in. Auth suite extended to check hash storage + legacy migration.
- [x] **BUG-010** (2026-12-02) Removed stale `VIDEO_COST`/`VIDEO_COST_CREDITS` (local-api.ts, billing.ts) and the unused import in wallet.tsx; `ECONOMY` is the only client price source.
- [x] **BUG-009** (2026-12-02) e2e: video suite waits for `video.srcObject` tracks (15s) instead of a fixed 1.5s; runner waits for networkidle after first goto and `inApp` retries once on "Execution context was destroyed".
- [x] **BUG-008 (b only)** (2026-12-02) `call.$id.tsx` ends the call (`endVideoCall`, chat summary) on unmount via Back/nav; deferred check so StrictMode remount doesn't end it.
- [x] **BUG-008 (a)** (2026-12-02) `endVideoCall` takes `outcome` (`no_answer`/`cancelled`/`ended`); Cancel and Back/nav post "Cancelled · rang Ns · N credits". Q7 rule: no answer refunds the connect fee once (fee tracked per call in `radiusmeet.pendingCallFee`), cancel keeps it. Video suite checks refund, no double refund, and the UI Cancel message.
- [x] **BUG-012** (2026-12-02) `npm run typecheck` works again: tsconfig `ignoreDeprecations` "6.0" -> "5.0"; dropped stale `app.config.ts` from `include`; typed `ADMIN_PHONES`; added `scripts/sign-out-plan.mjs` + `.d.mts` decls for it and `migration-plan.mjs`; fixed null narrowing in `local-api.ts` listDiscover and `radiusmeet.ts` discover typing; removed stale `VIDEO_COST = 25` (server fn now uses `ECONOMY.videoCallStartCredits`).
- [x] **BUG-001** (2026-12-02) Voice (audio-only) calls: "Voice" button in chat -> `/call/$id?mode=audio` (mic only, no camera). Paid: `audioCallStartCredits` 3, `audioCreditsPerMinute` 10 in `economy.ts`; same flow as video (`startAudio`/`tickAudioMinute`, summary, no-answer refund, admin free). New `audio` e2e suite (API + UI) passes.
- [x] **BUG-002** (2026-12-02) Text-chat paywall is behind ONE switch `CHAT_PAYWALL_ENABLED` in `economy.ts` (default false; `isChatPaywallEnabled()`; a localStorage override can only turn it ON, for tests). Restored free sends, per-message charge, locked peer replies after free reads, chat limit, inbox teaser and chat banners under the switch. New `paywall` e2e suite; full suite passes with the switch off and on.
_(none yet)_
