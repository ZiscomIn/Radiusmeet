> **LATEST STATE (2026-12-03, user offline): START HERE.**
> - No open bugs (BUG-001 to 033 fixed; e2e 21/21, backend 21/21, rules 31/31). Checkpoint commit `71c5175`.
> - 2026-12-03: task 37 BUILT by feature-builder (typecheck OK, e2e 22/22, backend 22/22, rules 34/34; uncommitted). e2e-tester browser run DONE: 22/22, backend 22/22, rules 34/34, typecheck OK, no bugs. Phone test run 13 DONE: all PASS except BUG-034 (HIGH, no Android location permission → prompt never shows). BUG-034 FIXED (manifest COARSE+FINE location; e2e 21/22 with a webrtc flake, backend 22/22, rules OK). Phone re-check run 14 PASS (permission granted, geohash only, 22/22). Task 47 BUILT (typecheck OK, e2e 22/23 with a radius flake, backend 23/23, rules 34/34). Tester run 15 PASS, no bugs, radius flake not seen again. User said GO (2026-12-03). RELEASE BUILT: release/RadiusMeet-2.0.0.aab (versionCode 11, signed SHA-1 B8:CC..E5:54 verified, backend on, TURN in, paywall OFF), e2e 23/23. Committed c66d1e4 on v2. Phone data NOT cleared (MIUI refused pm clear; user clears by hand). Play REJECTED vc11: Billing 7.1.1 must be 8.0+; also "27 fewer devices" warning. BUG-035 FIXED: billing 8.3.0, optional features (portrait lock was the device-count cause), vc12 signed → release/RadiusMeet-2.0.0-vc12.aab, e2e 23/23, committed. vc12 UPLOADED to Play (in review, 2026-12-03). RESUMED 2026-12-03 (vc12 still in Play review; v2 pushed to github.com/ZiscomIn/Radiusmeet, remote "ziscom"). BUG-035 re-check run 16 PASS (23/23, backend 23/23, rules 34/34). vc12 APPROVED on Play internal testing; 3 products created. Task 48 TESTED run 17 PASS (vc13; real purchase on the minified build still to do by hand via internal track). Task 50 DONE (run 18 PASS, committed). BUG-036 FIXED (founding credits once per account). BUG-036 verified (run 19). BUG-037 (HIGH) confirmed: wallet only on the phone. Decided (main session): mirror the wallet to Firestore now (client-trusted until task 30). BUG-037 FIXED (wallet mirrored to Firestore wallets/{uid} + ledger; 26/26, backend 26/26, rules 42/42; only tested against a mock, not real Firestore). Tester RE-CHECK running. Then task 49. Decided: one line in the wallet "Your credits are saved to your account"; purchases lost before the fix are restored by hand via support (orderId from Play Console). Not synced yet: withdraw requests, own spend history for the 30-day badge. Before the next release: publish the new firestore.rules in the console (meta/founding, foundingMembers). NEXT RELEASE order (main session): 48 R8 → 50 demo labels + founding member → 49 radius refinements → 46 share link + QR → 38 Fair use page → 44 bad-word filter → 41 contact sharing → 8 daily reward → 14 two admin accounts + 43 Star → 40 → 42 → 39 → 45. One task at a time, tester after each. Next: when review passes → create the 3 products (Monetize → One-time products) → install from Play on two phones and test by hand → publish. Paywall OFF (free chat) confirmed by the user for this upload (2026-12-03); turn on later, after the products exist. Then: release build (signed with mqfy.jks, backend on, TURN) → Internal testing → products. Upload key NOT found on this PC (asked the user how v1 was built / upload key reset). TURN DONE: metered.ca credentials in .env.local (git-ignored, VITE_TURN_*); used by the next build. (adb is at D:\Andriod\Sdk\platform-tools). Low-priority note: console "Firebase discover failed: permissions" when not signed in (pre-existing noise). Then: bugs → release steps.
> - Task 37 (radius search, approved) PAUSED half-built: `src/lib/geo.ts` (new), `src/lib/firebase.ts`, `src/lib/local-store.ts` changed, uncommitted. To resume: start feature-builder "finish task 37 from the half-done changes (git diff), make it compile and pass, then continue", then e2e-tester (task + linked features + full run, both modes, phone).
> - Waiting on the user: decisions on ideas.md ideas 1–7 and 9; questions.md Q1–Q3; Tasks for you (`firebase login`, Play Console products + license tester, TURN, MIUI "USB debugging (Security settings)").
> - Before publishing: deploy rules, make admin, build with VITE_RADIUSMEET_BACKEND=on, clear the test data on the phone, upload to Internal testing.

﻿# Resume notes

To resume, say: **"Read resume_notes.md and continue."**

> **USER'S PLAN FOR THE NEXT SESSION: BUGS ONLY. No new features until the app is published.**
> 1. Make the code stable: the stopped feature batch left changes that may be half-done. Check `git status` / `git diff`. Each half-done feature is either finished just enough to compile and pass, or its half-done parts are cut out; ask the user if unsure. Nothing half-built may show to users.
> 2. e2e-tester: full run + the linked-feature checks + the phone test (needs JDK 21: ask the user to OK the install).
> 3. bug-fixer: fix every open bug in test.md, with the tester re-checking after each fix.
> 4. Help the user with the free setup (`firebase login`, deploy rules, admin, TURN), then upload to Internal testing; the user tests by hand on two phones.
> 5. The user publishes. **Only then** resume the feature queue below (feature-builder).

> **PAUSED 2026-12-02 (session limit 97%). The bug-fixer was STOPPED mid-way through batch 3** (tasks 20, 21, 22, 23, 8, 26, 27, 24-local, 25-local, 28, 29, 31, 32, 34). Some of those may be half-done. On resume: (1) run `git status` and `git diff --stat` to see changed files; (2) run `npm run typecheck`, `node scripts/e2e/run-e2e.mjs` and `npm run test:rules`; (3) start **feature-builder** (bug-fixer is for bugs only): "finish batch 3 from the resume_notes queue, first make the half-done changes compile and pass, then continue"; (4) tick finished tasks here and in work_done.md (features) — test.md is bugs only; the fixer was also asked to remove the 'Task 7d/7e/13/16' entries from test.md "Fixed" (check). Don't publish until the 'Before going live' list is done. The 8080 dev server may be stale: restart it with `npm run dev` (the user hasn't answered yet whether that's OK; ask).
>
> **Before going live:** fixer done → tester full run + phone test (needs JDK 21) → user runs `firebase login`, then deploy firestore rules → upload to Internal testing → two-phone checks (chat, gift, voice/video on Wi-Fi + mobile data, test purchase) → publish.
The agent takes the first task in the queue that isn't `[x]` and isn't blocked.
**Loop:** feature-builder (or bug-fixer) finishes ONE task → e2e-tester tests that task + linked features + a full run → fix any bugs → next task.

## Task queue (approved work, in order)
`[x]` = done · `[~]` = in progress · `[ ]` = pending · BLOCKED = waiting on an answer in `questions.md`

### Bug fixes (decisions from the user: see "Decisions" below) → bug-fixer
- [x] 1. BUG-008a "Cancelled" text, no-answer refund of the connect fee, tsconfig/typecheck + type errors (BUG-012), stale VIDEO_COST in radiusmeet.ts
- [x] 2. BUG-001 voice calls, paid: 3 to connect, 10/min
- [x] 3. BUG-002 chat paywall behind one switch, OFF by default, tests for both modes
- [x] 4. Firebase backend: Play verification + reconcile/retry, server wallet, withdraw/support in Firestore, admin custom claims, consume after grant (BUG-004/011/006/007)
- [x] 5. BUG-003 real WebRTC video + voice, Firestore signaling, STUN + TURN

### New bugs from tester run 3 → feature-builder (unblocked, do before the ideas)
- [x] 5a. BUG-013 chats shared between accounts on one device: add an owner; existing chats with no owner go to the account signed in when the fix first runs
- [x] 5b. BUG-014 unlockMessage must add to creditsSpent
- [x] 5c. BUG-015 accepting an incoming call skips the free-chat limit (the caller started it)
- [x] 5d. BUG-016 add an `npm run cap:build` script: web build → copy _shell.html to index.html → `npx cap sync android`

### Approved ideas (also in work_done.md) → feature-builder, after the bug fixes
- [x] 6. Report/block button on every chat and call screen; reports go to the admin panel (do first: needed for Play Store)
- [x] 7. Call rating: 1–5 stars after each video/voice call; admin sees low ratings
- [ ] 8. Daily login reward: 2 credits/day for men, +5 bonus for a 7-day streak (approved)

### Next (unblocked)
- [x] 7b. e2e-tester: confirmed as BUG-017 (CRITICAL). Was: log as a bug and confirm: messages between real members are stored only on each device (not synced through Firebase), so chat between two phones may not reach the other person. Likely HIGH; fixer then moves chat messages to Firestore.

- [x] 7c. bug-fixer: BUG-017. Messages, gifts and the inbox/unread go through Firestore (conversations/{pair} + messages subcollection, live listeners, rules: members only, sender = auth, refuse if blocked, size cap). Local storage only for sample profiles. Coin spend stays as it is now; earnings rules wait on questions.md Q8.

- [x] 7d. Real online status for members: `lastActiveAt` on the profile, updated every few minutes while the app is open; "Online" if under 5 min (fits task 13)
- [x] 7e. Firebase emulator as a dev dependency + real Firestore rules tests (conversations, messages, blocks, reports, calls)
- [ ] 7f. Server transaction for coin spend + gift delivery + earnings (Cloud Function `sendGift`/`sendPaidMessage`). Also fixes "charged but not delivered". BLOCKED on the earnings answers (questions.md Q8, Q11–Q14)

### Approved ideas, batch 2 (from ideas.md, 2026-12-02) → feature-builder, after 7c and after the backend is live
- [ ] 11. Admin new-user alert (push + "New users" list, grouped above ~20/day) + **admin stats dashboard**: joined today, last 7 / 30 days, total users, active today, men/women split, revenue
- [ ] 12. "Looking for" field (Marriage / Long-term friendship / Chat) + notification preferences page (new matching profile joins, matching profile comes online, messages/gifts/missed calls, quiet hours in **each user's own time zone**) + safety rules from the idea (no exact location/time, 5 alerts/day max, women's "notify others when I'm online" off by default)
- [x] 13. User status: Available / Looking to chat / Busy / Away, shown on profile and in Discover
- [ ] 14. Admin two profiles (Support + personal) with a quick switch and notifications for both. Support chat when the admin is offline: auto-reply "Admin is offline, will reply within X", the user can turn the message into a ticket, the admin can mark "reply later" or "ignore"
- [ ] 15. Phone number verification (SMS OTP, one account per number)
- [~] 16. (local parts done; the server-side count waits on 7f) Free messages reset **daily**: girls 50/day, boys 10/day (in economy.ts). Special gifts (heart etc.) must be bought by boys. Girls get a few free gifts (count: questions.md)
- [ ] 17. **Star profile** badge: chatting with Star profiles is free and unlimited; this is stated on the payment screens and in the privacy policy. The admin's personal profile is a Star profile. No earnings come from chats with Star profiles; admin activity is left out of revenue and spend stats. Admin powers stay in the admin panel only.
- Waiting on answers (questions.md): selfie auto-check, men↔men rule, earnings model, badges, Star details

### Approved batch 3 (questions.md answers, 2026-12-02) → feature-builder
Local / no-server parts can start now; parts marked (server) wait for task 30.
- [ ] 20. Men ↔ women only: block woman↔woman AND man↔man chats, calls and gifts (rules + app); Discover shows only the opposite gender
- [ ] 21. Girls can buy tokens and spend them too (same packs as boys)
- [ ] 22. A girl never pays to reply to a boy who is paying to chat with her
- [ ] 23. "Gift tokens" gift type: a boy sends chat tokens to a chosen girl; it counts as spending on her
- [ ] 24. Earnings: a girl earns **10%** of what boys spend on her (paid messages, unlocks, gifts, voice/video). One setting in economy.ts. Recorded per spend: who spent, on whom, what, how many tokens (server)
- [ ] 25. Withdraw flow: the girl requests → the admin is notified → the admin panel shows a breakdown (each paying user, what they bought, tokens spent on her, her 10%) → approve/reject. Minimum $20; UPI/bank (India) or PayPal. If the admin doesn't act within 7 days, an automatic check approves it when the records match (the payout itself is sent by hand until a free payout method is set up)
- [ ] 26. Converting earnings to tokens at the same price buyers pay (no bonus)
- [ ] 27. Badges: Bronze (no spending), Silver ≥ $5, Gold ≥ $25, Diamond ≥ $100, spent in the last 30 days; Gold +5% tokens, Diamond +10% and shown first in Discover. ⭐ Star = admin-given only
- [ ] 28. Reports & bans: after 3 reports from different users the person is hidden from those reporters (not from everyone) and the admin is notified, showing the person's badge. The ban button shows the badge first; the admin can also block someone only from certain users instead of banning them
- [ ] 29. Selfie at sign-up (live front camera, random pose): the account is approved straight away; the admin reviews later and can send a warning ("upload a correct selfie or the account is banned automatically in 2 days") or ban. No paid face-match service
- [ ] 31. Email verification (Firebase, free) + phone OTP (task 15). Only ONE admin account: the admin role is given by a script to one email, and the app never grants it from sign-up
- [ ] 32. Automated support while the admin is offline (even for a week): a free FAQ auto-reply bot (payments, withdraw, verification, ban), automatic tickets, and "you'll get a reply within 7 days"
- [ ] 33. Notifications (with task 12): phone push first (Firebase Cloud Messaging, free) when the user allows it; email only as a fallback when push is off or not allowed. The user chooses in Notifications settings: email **immediately for each** message/gift/call, **once per person** (the first message from each sender until they open the app), or off; separate switches for messages, gifts, voice/video calls. Respects quiet hours (own time zone), no message text in emails, verified email only, unsubscribe link. Email via a free service (Brevo free plan, no card). Sending needs the free server (task 30)
- [ ] 34. Empty Discover (no women online): show recently active women ("Active 2h ago"), widen distance/age automatically with a note, and a "Notify me when someone comes online" button. No same-gender profiles in Discover (a "Friends" tab maybe later)
- [ ] 35. Boys earn too: a boy earns 10% of what girls spend on him (same ledger, withdraw checks and rules as girls)
- [x] 37. (DONE 2026-12-03: browser + phone tested, BUG-034 fixed, run 14 22/22) **PAUSED 2026-12-03 mid-build (user leaving; feature-builder stopped while rewriting listDiscover in local-api.ts). Half-done, uncommitted since checkpoint 71c5175. On resume: `git diff --stat`, then start feature-builder: "finish task 37 from the half-done changes, make it compile and pass, then continue"; then e2e-tester.** Radius search (approved 2026-12-03, build NOW, before publishing)** → feature-builder. Discover radius picker: 2/5/10/25/50/100 km · My country · Worldwide; online first, then recently active. Location asked once with a reason; store only a rounded ~1 km area (geohash), never the exact spot; others see "X km away" rounded (never below "under 2 km") + city, no map pin; women can hide distance (city only) and "don't show me to people within 2 km"; location updated only while the app is open. Free: Firestore geohash queries (Spark), offline city list, no paid maps. Worldwide + travel mode from Silver up (nearby to "My country" free for everyone). Few people nearby → offer "Widen to 25 km?". Works in local mode and backend-on; e2e + rules tests.
- [ ] 36. (REPLACED by task 43, don't build; was: ideas.md idea 6 may replace it with a paid VIP Star; wait for the decision) (after publishing; replaces the Star part of task 17) ⭐ Star = "Featured profile: verified identity and highly rated" (gold badge, shown first in Discover; real users can earn it later). The Privacy policy / Terms page has a section on all badges (Bronze/Silver/Gold/Diamond/Star). It says plainly: "⭐ Star profiles have no chat limit, and chats with Star profiles don't earn" (no extra text on the payment page). Wording must not make Star or other users feel lesser
- [ ] 30. (When moving the server code, also: grant foundingMemberCredits once to anyone with a foundingMembers/{uid} row (phone-only grant now); the 500 limit lives in both economy.ts and firestore.rules; write a `purchaseIssues/{id}` row when a replayed purchase is refused, and return `purchaseToken` in each retryMyPurchases result instead of matching by position.) **No paid Firebase (Blaze).** Move the server code in `functions/` to a free host, choice in questions.md. BLOCKED on that answer

### Before publishing (user request 2026-12-03)
- [x] 47. (DONE 2026-12-03, run 15: 23/23 ×4, backend 23/23, rules OK) "Forgot password?" on the login screen: Firebase sendPasswordResetEmail (free), clear success/error messages, no hint whether the email exists; works in local mode (shows a note) and backend-on; e2e test. Phone-OTP reset waits for task 15 (SMS needs Blaze). Start AFTER the task 37 phone test finishes.

- [x] 48. (built 2026-12-03: R8 on, mapping in the .aab, bundle 4.3→2.7 MB, reconcile on resume; vc13 at release\RadiusMeet-2.0.0-vc13.aab; minified build NOT yet run on a device: smoke-test it through the internal track before production) (next release, user 2026-12-03) Turn on R8/minify for release + upload the mapping.txt deobfuscation file with the bundle (Play warning, not blocking). Test billing/Capacitor plugins still work after minify (keep rules).
- [ ] 49. (next release) Radius refinements (questions.md answers 2026-12-03): default 20 km; choices 2/5/10/20/50/100 km · My country · Worldwide (Silver+); "Search around": my current location (auto, rounded, updated while the app is open) OR my home area (a city/area the user enters, for travellers/renters); while few users exist, first search starts wide (My country) and the user narrows it; "Allow location" card shown once to everyone (even with a known city); keep the 50-city list, add cities on request; keep the OpenStreetMap small-town lookup.
- [ ] 50. (next release) Idea 11 part 1: label sample profiles "Demo profile" (no paid chat/calls/gifts, hidden when real people are nearby) + "You're one of the first members in <city>" message + Founding member badge and free credits for the first 500 users.
- [ ] 51. (later) Idea 11 rest: recently active + auto-widen (task 34), "Notify me when someone joins nearby", invite reward with task 46, and the clearly labelled "RadiusMeet Buddy 🤖 AI companion · not a real person" (own badge, free, scripted replies).

- [ ] 52. (next release, with task 43) Monthly Play subscriptions (idea 12, approved 2026-12-03): Gold Monthly ~$19.99 (India ~₹599): 250 credits/month + Gold badge while subscribed; Diamond Monthly ~$49.99 (India ~₹1,499): 700 credits/month + Diamond badge + first in Discover; Star VIP $499/month (task 43). Auto-renew, cancel any time in Play; subscription credits count as spending (10% earnings); checked by the free server like packs. The user creates them in Play Console → Subscriptions (base plan "monthly"). Wording (user 2026-12-03): on every subscribe screen, before paying, state clearly: "Renews every month. Cancel any time in Google Play; cancelling stops the next month's payment. The current month is already paid and is not refunded; your benefits stay until the month ends." Same text in the Terms / Privacy policy / Fair use page (task 38) and the in-app Help/FAQ.

### Approved ideas, batch 6 (ideas.md, 2026-12-03) → feature-builder, ALL AFTER PUBLISHING (user: bug fix + publish first)
- [ ] 38. (after publishing) Terms of Service + Privacy policy + "Fair use & rules" page. Legal protection (user 2026-12-03), using enforceable wording only: users are responsible for their own meetings/calls/chats, RadiusMeet is not liable for what users do to each other (meet in public, report); limitation of liability (at most what the user paid in the last 3 months); moderation/ban decisions by RadiusMeet are final inside the app; "if you don't agree, don't buy or use the app" shown before the first purchase; disputes under Indian law, courts of the owner's city, arbitration first; a grievance officer contact + 15-day reply (required by India IT Rules 2021). User (2026-12-03): no lawyer/CA. Use this clause: "By using RadiusMeet or buying any pack or subscription, you agree that all decisions by RadiusMeet (bans, refunds, moderation, disputes between users) are final. RadiusMeet is not responsible for any damage, harm, injury, or loss of money or property caused by other users, during chats, calls or meetings. You meet and talk to people at your own risk. If you don't agree, don't buy or use the app." Required "I agree" tick at sign-up and before the first purchase, stored with date + terms version. Do NOT claim "we don't take part in legal complaints" (not valid under the Consumer Protection Act and makes the app look shady). "Fair use & rules" page (idea 4, as recommended). Refunds: deduct the submission fee and the withdrawal/payment fee, tell the user plainly the refund can't be more than that, and if the fees are more than the refund, no refund is paid (shown before they ask)
- [ ] 39. (after publishing) Automatic selfie check (idea 1, as suggested): free on-device live poses + face match + risk score; admin sees only risky ones. An extra layer on top of phone + email OTP
- [ ] 40. (after publishing) "Who viewed my profile" + Silver notification perks (idea 2, as recommended: women opt in to group alerts, "Spend $5 this month to unlock Silver", no subscription)
- [ ] 41. (after publishing) Contact sharing allowed with a one-time safety tip, women's "hide numbers from new chats", spam flagging only (idea 3)
- [ ] 42. (after publishing) Owner love, free parts first (idea 5): founder message, welcome message, milestones, "Suggest a feature" + "You asked, we built it"; monthly/festival gifts later
- [ ] 43. (after publishing) Owner uses a normal Bronze profile; ⭐ Star = Play VIP subscription from $99/month; women earn from Star chats; 1 report hides the Star user from the reporter for good (idea 6). REPLACES task 36 and the Star part of task 17
- [ ] 44. (after publishing) Bad-word filter `####` (idea 7): English + Hindi/Hinglish, admin word list, receiver "Show hidden words", repeat-abuse warning, no auto-ban, names/bios too
- [ ] 45. (after publishing, after task 37) Meet-place invite (idea 9, user's version): one person sends a public meeting place for a small minimum fee (amount: questions.md); the other person agrees or declines; it's noted properly in the chat with "agree or decline at your own risk"; safety extras from the idea (public places only, share plan with a friend, SOS); free OpenStreetMap
- [ ] 46. (after publishing, first growth feature) Share profile link + QR code (idea 10): random-code link, share sheet, QR save/scan; app installed → opens the profile; not installed → Play Store, then opens the profile after install + sign-up (Play Install Referrer); women off by default, reset link, no distance/age/contacts

### After each batch → e2e-tester
- [x] 9. Full e2e run after tasks 1–5, then again after 6–8
- [ ] 9b. BLOCKED: needs JDK 21 (see questions.md). Then re-run. After tasks 1–5 (approved by the user): real-phone test. Build the APK, install it with adb on the connected Redmi Note 8 Pro (SDK at D:\Andriod\Sdk), then test chat, gifts, wallet, admin, layout and camera/mic permissions, with screenshots and logcat. Can't be tested this way: two-phone calls and real Play purchases.
- [x] 10. Main session: put the user's setup steps (Blaze plan, service account, Play API, TURN, deploy, Android changes) into `questions.md`

## Decisions (answered by the user, 2026-12-02; removed from questions.md / ideas.md)
- Voice calls: yes, but paid, so bad people can't target girls easily → 3 connect / 10 per min.
- Real calls via Firebase signaling: OK. Tell the user, as a new question, anything they must set up.
- Backend (Firebase Functions, Blaze): yes. Setup steps for the user go in new questions.
- Chat paywall: off for now, on before launch, and the limits must be tested.
- Admin via Firebase custom claims, personal emails removed: OK.
- Play purchases: track every payment; if a payment arrived but credits failed, re-check and grant (don't let it refund). Refund only if really necessary.
- Connect fee: refund when nobody answers, keep it when the caller cancels.
- Ideas approved: daily login reward, call rating, report/block.
- Phone test: yes, but only after the fixer finishes tasks 1–5.

## Decisions (technical, made by the main session)
- Received gifts are always shown unlocked to the receiver.
- The Firebase emulator is added as a dev dependency for rules tests.
- Nonbinary users get the men's limits (10 free messages/day, gifts always paid).
- The daily reset uses the phone's midnight for now; when the server counts messages, use one fixed time zone (stops clock cheating).
- "Busy"/"Away" status is shown alongside the Online badge (it doesn't hide it).

## Decisions (batch 2)
- Admin new-user alert: yes, plus a stats dashboard.
- Notifications: users in different countries → quiet hours and "online" alerts use each user's own phone time zone. User status (busy / looking to chat): yes.
- Admin two profiles: yes, plus offline handling (reply later, ignore list, ticket suggestion).
- Daily reset of free messages: yes. Boys must buy special gifts; girls get a few free gifts.
- Selfie: the admin must NOT be busy with approvals; wants an automatic face match. Phone OTP: yes.
- Target audience: women looking for long-term friendship / marriage.
- Admin unlimited chat → a public "Star profile" badge; also wants Silver/Gold/Diamond spender badges.
- Earnings: a girl earns a share of what a boy spends on her (e.g. $10 gift → $1); withdraw at a threshold (e.g. $50) to bank/PayPal; she can convert earnings to tokens.

## Decisions (batch 3, 2026-12-02)
- The user does NOT want any paid accounts for now: no Firebase Blaze, no AWS. Use free tiers only.
- Admin role comes from the Firebase login email (custom claim), for one admin account only. Email verification + phone OTP for everyone.
- Earnings: a girl earns 10% of what boys spend on her (the user worries about platform + payout fees). Payouts are checked against the recorded spending.
- Withdraw: wait for the admin (next week/month if busy); automated if the admin stays offline.
- Earnings → tokens at the same price buyers pay.
- Girls can buy tokens too.
- Gift tokens: OK if it gets girls interested.
- Reports: don't auto-ban high spenders; hide from the reporters, notify the admin with the badge. Ban button: yes, showing the badge.
- Selfie: take it, approve the account, the admin reviews later with a 2-day auto-ban warning.
- Badges: add Bronze for non-spenders.
- Star: the policy pages should describe all profile types; keep Star looking important to girls (follow-up question).
- Support: needs automation for when the admin is away for a week.
- Men ↔ women only.

## Decisions (ideas, 2026-12-02)
- Email notifications: the user picks immediate / once per person / off, per type; push notifications on the phone are preferred, email is only the fallback. Not hourly batches.
- Empty Discover: as suggested (recently active women, wider search, notify-me button).

## Decisions (batch 5, 2026-12-03)
- Star profile: "do as you feel right; Star profiles and users should not feel bad about each other" → the Featured-profile suggestion (task 36).
- Star disclosure (user, 2026-12-03): the policy page, together with the other badges, states that Star users have no chat limit and that nobody earns from chats with Star users.
- Pricing: the user thinks 40 tokens for $4.99 (~₹450) is too expensive for India → follow-up Q2 (per-country Play prices).
- JDK 21 installed; git checkpoint 5390912.
- Radius search (ideas.md idea 8) APPROVED as suggested; build now, before publishing (task 37).

## Decisions (batch 4, 2026-12-02)
- No website version is planned. **If one is ever built, advise the user again about PayPal checkout on the website** (PayPal webhook → server adds tokens after the user logs in on the site).
- Boys earn too (10% of what girls spend on them). The user says it's fine because the app earns on every purchase.
- Earnings are 10% of the platform's share (after Google's 15%). The user suggested a visible 2–5% "taxes and fees" line; advised against it (misleading); waiting on questions.md Q2.
- Payouts are never sent automatically (hacker risk). PayPal Payouts API details come from the user later (in Tasks for you).
- Star profile: settled in batch 5 (task 36).

## Decisions (ideas batch 6, 2026-12-03)
- Ideas 1, 2, 3, 5, 6, 7: approved as recommended (tasks 39–44). Selfie check is an extra layer; free is OK.
- Idea 4 approved + refunds deduct submission and withdrawal fees, never pay more than that, and no refund if the fees are higher (task 38).
- Idea 9 changed by the user: one person sends a meeting place for a minimum fee, the other agrees/declines at their own risk, noted in the chat (task 45).
- Idea 10 (profile link + QR, install-then-open-profile): approved (task 46).

## Decisions (questions, 2026-12-03)
- India prices approved: ₹149 / ₹349 / ₹749 (40 / 120 / 300 tokens), other countries $4.99 / $9.99 / $19.99; set in Play Console (user task). Earnings use the amount actually paid.
- Payments: Play products pay into the user's bank. The user wants the real fees (Google fee, taxes, payout fees) shown → follow-up Q1 (where). Q3 → follow-up Q2 (UPI: refunds go through Google; payouts by hand at launch).

- Fees (2026-12-03): buy screen shows only the Play price; earnings/withdraw screens + Fair use page show the real breakdown (Google 15% + GST, platform share, 10%, payout fee). Part of tasks 38 / earnings screens (after publishing).
- Payouts: by hand from the user's UPI app via "Ready to pay" at launch; PayPal only abroad; Razorpay/Cashfree later with a registered business. Refunds go through Google Play.
- Meet invite fee: 10 credits (task 45). Star: user says it's for the owner + VIPs paying ~$500, unlimited until reported → follow-up questions.md Q1 (conflicts with idea 6: owner Bronze, $99).

## Decisions (2026-12-03, evening)
- Star: $499/month VIP through Play (rare); the owner's personal profile is Star, shown exactly like a paying VIP (no admin label, no earnings from chats with it); 1 report hides a Star user from the reporter, more reports limit the account. Meet invites 10 credits, refunded if declined/unanswered in 48 h; Gold/Diamond 2 free/month. (tasks 43, 45, 14)
- Radius: default 20 km, current location or home area, start wide while the app is new, location card for everyone (task 49).
- Idea 11 approved as recommended: demo labels + founding member before the next publish (task 50), the rest later incl. a labelled AI Buddy (task 51). No disguised bots or fake counts.

## Agents now
- **2026-12-03, resumed (bugs-only plan, step 1–2):** typecheck passes. e2e-tester DONE: 16/19 pass (3 stale tests), rules 31/31, batch 3 mostly done; BUG-018 to 021 logged. Decided: hide half-built parts (Gift tokens to members, daily reward + pack bonus with the backend on) until the free server; task 34 waits until after publishing. bug-fixer DONE BUG-018 to 021 (19/19 e2e, rules + typecheck pass). e2e-tester re-check DONE (run 5): 19/19 + rules 31/31, no new bugs, nothing half-built visible. (a) backend-on browser check DONE: degrades cleanly; found 2 issues → BUG-022 + BUG-023 FIXED (20/20). BUG-024 FIXED (21/21; refused payments stay tracked as needsReview, admin "Payments needing review"). re-check DONE (run 6): 21/21 + rules 31/31; one outdated test in backend-on mode → BUG-025 FIXED + `npm run e2e:backend` added (backend-on 21/21). The chatsync failure on 8080 = the STALE dev server (passes on fresh 8082), not a bug; run local tests with E2E_BASE_URL=http://127.0.0.1:8082 until 8080 is restarted (the user's OK is needed). re-check DONE (run 7): local 21/21, backend-on 21/21, rules 31/31, no open bugs. STEP 1–3 of the bugs-only plan DONE in the browser. 2026-12-03: JDK 21 INSTALLED (C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot), checkpoint commit 5390912 DONE. phone test 9b run 8: APK builds; install BLOCKED (Play-signed app already on phone, INSTALL_FAILED_UPDATE_INCOMPATIBLE). User OK'd the uninstall; phone run 9 DONE: BUG-026 (billing not wired, sandbox gives free credits, CRITICAL), BUG-027 (no camera/mic permission, sign-up blocked, CRITICAL), BUG-028, BUG-029. bug-fixer DONE 026-029 (Java BillingBridge + billing 7.1.1, camera/mic perms, no_media refund, resync after email verify, portrait). e2e:backend 21/21, rules pass, :8082 19/21 (chatsync fails there even on old code). run 10: 026/028/029 PASS on phone, 027 prompt appears (real camera untested: MIUI blocks adb taps → user task in questions.md). fresh server 21/21, backend 21/21, rules 31/31. New BUG-030/031/032 → bug-fixer DONE (21/21 fresh server, backend 21/21, rules 31/31, APK builds). run 11: 030/031/032 PASS on phone + browser (21/21, backend 21/21, rules 31/31). BUG-033 (test tool, LOW) FIXED: full e2e 3× in a row 21/21 + backend 21/21. NO OPEN BUGS. Checkpoint commit 71c5175 (2026-12-03, user leaving). ideas.md has 7 ideas with recommendations waiting for the user's Decision. Next: real camera/mic on the phone (needs the user: MIUI 'USB debugging (Security settings)' or tapping Allow), then firebase login → deploy rules → admin → TURN → backend-on release build → Internal testing. NOTE for release: the APK so far was built with the backend OFF; the Play upload must be built with VITE_RADIUSMEET_BACKEND=on (check before Internal testing). Phone app data is test data now: clear it before the user's own testing. Decided: e2e runner starts its own fresh server (BUG-032). Still waiting: OK to restart 8080, then `firebase login` for the free setup; (b) phone test (WAITING on the user's OK for JDK 21); (c) git checkpoint commit on v2 (WAITING on the user's OK), then the free setup + Internal testing. (Earlier: full run + rules tests + a DONE / HALF-DONE / NOT STARTED check of each paused batch task, on a fresh dev server (other port). Nothing is committed since the `v2` commit (76 files changed).
- **bug-fixer**: STOPPED (session pause) mid batch 3. See the PAUSED note at the top.
- **Dev servers:** the one on 8080 (pid 14172) serves stale code and needs a restart; a spare one on 8081 can be stopped. The fixer was denied permission to stop them, so we're waiting for the user to OK it.
- **e2e-tester**: FINISHED run 3: 13/13 PASS, BUG-013 to BUG-016 logged. Phone test not run (APK build needs JDK 21; only JDK 17 is installed).
- If interrupted: check "Fixed" in `test.md` to see how far the fixer got, set the matching tasks to `[x]`, then re-run bug-fixer from the next open task.

## File ownership (agents must not overlap)
- e2e-tester: tests only; writes only new bugs + "Last run" in `test.md`.
- bug-fixer: app code, `scripts/e2e/`, config, the "Fixed" section of `test.md`. Reads this queue; doesn't edit it.
- main session: `work_done.md`, `questions.md`, `ideas.md`, this file (ticks tasks from the agents' reports).
- Only one code-editing agent at a time.

## Setup
1. Start the app: `npm run dev` (http://127.0.0.1:8080)
2. Run the tests: `node scripts/e2e/run-e2e.mjs` → `screenshots/e2e/report.json`

## Key files
- Logic: `src/lib/local-api.ts`, `src/lib/local-store.ts`, `src/lib/economy.ts`, `src/lib/billing.ts`
- Screens: `src/routes/*.tsx` (chat `chats.$id.tsx`, call `call.$id.tsx`, wallet `wallet.tsx`, admin `admin.tsx`)

## History
- 2026-12-02: BUG-017 fixed: member chats/gifts sync through Firestore (17/17 suites). Needs `firebase deploy --only firestore:rules`.
- 2026-12-02: fixer fixed BUG-013 to 016, built report/block + call rating. 16/16 suites pass.
- 2026-12-02: fixer finished tasks 1–5: voice calls, refunds, paywall switch, Firebase backend code, WebRTC. Not deployed; setup steps are in questions.md.
- 2026-12-02: tester + E2E suite built; runs 1 and 2 done (BUG-001 to BUG-011 logged).
- 2026-12-02: fixer fixed BUG-005, 009, 010, 008b. User answered all questions and approved 3 ideas.
- 2026-12-03 (user): bug fixes + publishing come first; only task 37 (radius search) is finished before publishing. Every other new feature (batch 6 and the rest of the queue) waits until the app is published.
- Upload key (user, 2026-12-03): use D:\Andriod\backup\keystore\mqfy.jks (alias key1, PKCS12, SHA-1 B8:CC:C1:DD:E6:FC:72:93:A6:49:AC:73:97:B5:CB:BD:E4:D0:E5:54); password in Pass.txt next to it. At release: signing config reads a git-ignored key.properties pointing there; never copy the key or password into the repo. User says it works for all their apps; verify against Play Console's upload certificate SHA-1.
- Two accounts (user, 2026-12-03): the admin account (Support) + the owner's personal account with the Star badge, as in task 14 (+ Star, task 43 / questions.md Q1). Build AFTER publishing. Until then: admin email stays admin; the user can sign up a second email as a normal profile.
- Admin automation goal (user, 2026-12-03): the app must run itself and settle disputes inside the app; admin decisions final. Covered by tasks 32 (auto support), 28 (reports/bans; add automatic limit/ban for repeat offenders), auto credit refunds for failed calls/gifts, 25 (payout checks; admin only presses Pay), 38 (terms clause + stored "I agree"), plus an automatic audit log of reports, bans, payments and agreements. Don't promise that legal action is forbidden.
- Offender rule (user, 2026-12-03, replaces "automatic ban" in the automation note above): a report only blocks the two people from each other (fight ends), no ban. Only when 10 different users report the same person (or repeat complaints) → automatic temporary limit (e.g. can't start new chats/calls for a few days; existing chats still work), the admin is notified with their badge. High spenders are treated the same. Applies to task 28 / 43 (Star). Admin can still ban by hand.
- Limit details (user, 2026-12-03): limit lasts 3 days. The limited user is told clearly: "Your account is limited for 3 days because 10 users reported you. You can keep chatting with people you already talk to; you can't start new chats or calls until <date>." Ends automatically.
- Repeat limits (user, 2026-12-04): each new round of 10 reports → a longer limit (3 → 7 → 14 → 30 days), shown with a warning: "More reports can lead to your account being blocked." Never block automatically (warn only); the paying user keeps buying and chatting with existing contacts. Admin can still ban by hand (e.g. threats or harm).
- Permanent block (user, 2026-12-04): the admin can permanently block a user from the admin panel: signed out everywhere, can't log in again, hidden from everyone, and blocked from making a new account with the same email/phone (and device where possible). Shown with their badge and spend before confirming. Message: "Your account has been permanently blocked for breaking RadiusMeet's rules." Unused credits rule goes in the terms (task 38).
- Blocked users' credits (user, 2026-12-04): on a permanent block, unused credits are forfeited (not refunded) as a penalty for breaking the rules. State it in the terms (task 38), in the block confirmation and in the user's block message. Google Play can still refund a purchase on its own; that's outside the app.
