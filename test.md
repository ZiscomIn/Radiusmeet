# Test results & bug list

The tester agent (`.claude/agents/e2e-tester.md`) adds new bugs at the **top** of the "Open bugs" list.
The fixer handles them from the top down, then moves each fixed bug to "Fixed" with the date.

**How to run:** `npm run dev`, then `node scripts/e2e/run-e2e.mjs` (report: `screenshots/e2e/report.json`)

## Last run: 2026-12-10 (run 64, vc20 pre-release, uncommitted work; e2e:backend run by a second tester)
| Area | Result | Notes |
|---|---|---|
| e2e full | 38/41 PASS | all game suites incl. 3D ludo, paywall, contacts, discoverable, theme, payment, video, audio pass |
| e2e chatsync | FAIL (outdated test) | 2/2 runs; receiver row now 'New message — unlock to read' (paywall ON for unknown people), test expects '🎁 Gift' (run-e2e.mjs:772) |
| e2e earnings | FAIL (outdated test) | 2/2 runs; welcome bonus is now 30 (30 -> 29 is right), test expects 500 (run-e2e.mjs:2740) |
| e2e demo | FAIL (outdated test) | 2/2 runs; waits for the gift button, which demo chats hide while the paywall is on (intended) |
| e2e:backend | 38/41, then 3/3 PASS alone | chatsync, earnings, demo failed in the full backend run (parallel with the other tester) but all passed when re-run alone; flaky under load, no new bug |
| typecheck | PASS | tsc clean |
| test:rules | PASS | 92/92 |

## Previous run: 2026-12-10 (run 63, scoped: finished parts while builder works on 110b-d; Home list/bottom bar NOT tested)
| Area | Result | Notes |
|---|---|---|
| e2e tictactoe, snakes, checkers, chess | PASS | 4/4 (earlier checkers/chess failures from the accidental full run not reproduced) |
| e2e ludo | WARN (flaky) | 1/3 PASS; test race -> BUG-082 |
| e2e theme, contacts (task 113), safety | PASS | light default + Dark switch; find-me ON default, OFF sticks, old accounts ON |
| e2e discoverable | FAIL (expected) | only the new task 110d check (fresh OFF user 0 tokens, got 20); 110d not built yet |
| e2e chat, gifts, video, audio | PASS | 4/4 |
| task 111 Play link | PASS (code check) | URL id app.radiusmeet.android = applicationId; UI in chats.index.tsx not run (being edited) |
| test:rules | PASS | all passed |

## Previous run: 2026-12-10 (run 62, task 54b 3D ludo verify, uncommitted)
| Area | Result | Notes |
|---|---|---|
| e2e local ludo, snakes, chess, checkers, tictactoe, ui | PASS | 6/6 (ludo: 3D first, 2D fallback when ludo.glb fails, one-box walk 3D+2D, pawn tap, emoji bar) |
| e2e:backend (all 41) | WARN (snakes flaky) | 40/41 first run: snakes `page.evaluate: Cannot read properties of undefined (reading 'map')`; snakes reruns: PASS, then FAIL `3D board expected first` -> BUG-081; ludo PASS with backend |
| test:rules | PASS | all passed |

## Previous run: 2026-12-09 (run 61, BUG-080 verify at 441ce0a)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc clean |
| e2e local snakes, chess, checkers, ludo, tictactoe, chat, safety | PASS | 7/7 (snakes incl. failed roll/pass save: die back, retry text, fresh countdown) |
| e2e:backend game suites | PASS (1 flake) | 4/5 first run (chess waitForFunction 8 s timeout), chess rerun PASS |
| test:rules | PASS | 92/92 |

## Previous run: 2026-12-09 (run 60, FULL release vc19 up to e1f4cc1)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc clean |
| e2e local (all 41 suites) | PASS | 41/41 (snakes, chess, gifts3d, ui incl.) |
| e2e:backend | PASS | 41/41 first run, no flakes |
| test:rules | PASS | 92/92 (incl. vc19 snakes ladder extra turn / timeout pass) |

## Previous run: 2026-12-09 (run 55, scoped: BUG-079 fix bf822df verify)
| Area | Result | Notes |
|---|---|---|
| Set as main timing (backend-on, real face check, test account) | PASS | main + "Saving…" shows in 110-350 ms every tap; never-checked photo confirms in 17-30 s on 1st tap (cold models), ~1.0-1.4 s later; already-checked photo ~0.2-0.4 s, no "Saving…" |
| e2e normal (auth, profile, photos, privacy, discover, discoverable) | PASS | 6/6 (photos covers setup first photo, hide/unhide, Discover main only, hidden privacy, rollback) |
| e2e backend-on (same suites) | PASS | 6/6 |
| Redmi | WARN | not used (no test account on device; user's real account left alone) |

## Previous run: 2026-12-09 (run 54, scoped: "Set as main" speed on You page, uncommitted tree)
| Area | Result | Notes |
|---|---|---|
| Set as main timing (backend-on, real face check) | FAIL | 1st tap >30 s, then ~1.0-1.2 s; no feedback on the button -> BUG-079 |
| e2e normal (profile, photos, privacy, discover) | PASS | 4/4 |
| e2e backend-on (same suites) | PASS | 4/4 |
| Redmi via adb | WARN | adb connected, app open; did not tap on the user's real account |

## Previous run: 2026-12-08 (run 53, full: tasks 54a-d games + 108 home fix at f86cdea)
| Area | Result | Notes |
|---|---|---|
| e2e normal (all suites) | PASS | 41/41 incl. snakes, checkers, ludo, chess, tictactoe, contacts, discoverable, chat, ui |
| e2e backend-on | PASS | 41/41 |
| test:rules | PASS | pass 89, fail 0 |

## Previous run: 2026-12-08 (run 52, full: task 108 at 3e5e9f0)
| Area | Result | Notes |
|---|---|---|
| e2e normal (all suites) | PASS | 37/37 incl. contacts, discoverable, chat, gifts, video, audio, games, ui |
| e2e backend-on | NOT RUN | killed by system low-memory reaper mid-run; rerun needed |
| test:rules | PASS | all pass, exit 0 |

## Previous run: 2026-12-05 (run 47, visual design review after tasks 99/99b at e5224d4)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc 0 |
| theme, ui, discover, chat | PASS | 4/4, run one at a time |
| visual review (dark + light, 390x844) | WARN | 14 VISUAL bugs logged (BUG-063..076); screenshots/review/ |
| full e2e, e2e:backend, test:rules | SKIPPED | not in scope |

## Previous run: 2026-12-05 (run 46, scoped: task 101 + BUG-061/062 at c21334c)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc 0 |
| discover, demo, radius, chat, ui | PASS | 5/5; demo-chat-note after 3D gift did not flake this run |
| full e2e, e2e:backend, test:rules, phone install | SKIPPED | scope narrowed by coordinator |

## Previous run: 2026-12-05 (run 45, FULL pre-release, tasks 84b/94/92/100 at 498cf46)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc 0 |
| full e2e | FAIL | 33/34; gifts3d fails every run (BUG-060, test bug) |
| e2e:backend | FAIL | 33/34; same gifts3d test bug |
| test:rules | PASS | 65/0 |
| photos 84b, sounds 94, privacy/legal 92, deleteaccount 100 | PASS | photos, chat, tictactoe, legal, deleteaccount suites; hosting privacy + delete-account pages present |
| profile sync log "Missing or insufficient permissions" | WARN | BUG-059 |

## Previous run: 2026-12-05 (run 44, BUG-057/058 + 1 main photo ae94a18)
| Area | Result | Notes |
|---|---|---|
| typecheck | PASS | tsc 0 |
| e2e auth,profile,photos,discover,chat,demo | PASS | 6/6 |
| e2e auth,profile rerun (flake check) | PASS | 2/2, no flake reproduced |
| demo card copy (BUG-057), chat scroll (BUG-058), 1 main photo | PASS | covered by demo, chat, photos suites |

## Previous run: 2026-12-05 (run 41, Task 91 coarse location + invite line 5eb1807)
| Area | Result | Notes |
|---|---|---|
| Manifest / geo | PASS | only ACCESS_COARSE_LOCATION; geo.ts enableHighAccuracy:false |
| radius, discover, tictactoe, chat, chatsync, payment | PASS | 6/6 one at a time; invite line free (free count unchanged); peer side not locked/not counted (code, local-store.ts:1462-1468; no 2-user e2e) |
| typecheck | PASS | tsc 0 |
| invite line on rematch / re-invite | WARN | BUG-055 |

## Previous run: 2026-12-05 (run 40, Task 76 tic-tac-toe f758875)
| Area | Result | Notes |
|---|---|---|
| tictactoe + chat, gifts3d, safety, demo, ui | PASS | 6/6 |
| e2e:backend | PASS | 32/32 |
| test:rules | PASS | exit 0 |
| typecheck | PASS | tsc 0 |

## Previous run: 2026-12-05 (run 34, FULL, task 77 step C vivid 3D gifts 308e541)
| Area | Result | Notes |
|---|---|---|
| 3D gifts (task 77C): 3D loads not stuck on thumb, turntable, glow, free 5/day limit, popup | PASS | gifts3d passes alone (37s); in full run failed once: popup still visible after 20s wait under low memory (BUG-051, test timing) |
| linked: chat, gifts, wallet/payment, earnings, all others | PASS | run-e2e 30/31 (only gifts3d flake) |
| typecheck | PASS | tsc 0 (needed --max-old-space-size) |
| e2e:backend | NOT RUN | PC out of memory (V8 Zone OOM, ~1.8 GB commit free, Android Studio open) |
| Redmi debug APK | NOT RUN | cap:build OOM in vite build; phone connected but no new APK |

## Older run: 2026-12-05 (run 33, FULL, task 77 step B 3D gifts in chat 17db5e9)
| Area | Result | Notes |
|---|---|---|
| 3D gifts in chat (task 77B) | PASS | gifts3d: 4 thumbs, 5 free/day paywall off, 6th refused with clear msg, 8 credits paywall on, women's free gifts untouched, popup sender+receiver, no replay on reopen |
| tap-to-replay, /gift-demo prod redirect | PASS (code review) | onClick replay on history entry; route redirects when !DEV; not e2e-covered |
| linked: gifts, wallet/payment, chat, earnings, all others | PASS | run-e2e 31/31 |
| typecheck / e2e:backend / test:rules | PASS | tsc 0; backend-on 31/31; rules exit 0 |

## Previous run: 2026-12-05 (run 32, task 74 grievance officer + packs hidden af44386)
| Area | Result | Notes |
|---|---|---|
| legal pages (task 74) | PASS | hosting/privacy, terms, fair-use show "Grievance Officer, RadiusMeet"; no mailto/email/phone; legal suite PASS |
| wallet packs behind paywall switch | PASS | packs-hidden when off, credit-packs + purchase flow when on (payment, paymentReview PASS) |
| linked: You page Report a problem, sign-up agreement, admin, ui | PASS | run-e2e 30/30 |
| typecheck / e2e:backend / test:rules | PASS | tsc 0; backend-on 30/30; rules exit 0 |

## Previous run: 2026-12-04 (run 29, BUG-045 fix + rules/backend-on hardening 976bb3b)
| Area | Result | Notes |
|---|---|---|
| legal-pages --check (BUG-045) | PASS | "legal pages up to date", exit 0; CRLF stripped before compare; `.gitattributes` hosting/** text eol=lf |
| backend-on free port | WARN | picks 8083 or next free (chose 8084 once when 8083 busy); dev server failed to start 2 of 4 attempts (BUG-048) |
| rules private/info limits | PASS | in test:rules (email <=320, phone <=30, updatedAt int/timestamp) |
| agreements `at` +-5 min | WARN | rules tests pass; on a phone clock >5 min off the audit row is refused and silently dropped (BUG-047); sign-up/purchase do NOT break |
| legal, auth/setup, wallet/payment, privacy, profile | PASS | all pass in full e2e and backend-on |
| ui suite repeat (5 runs) | FAIL 1/5 | 4 PASS, 1 FAIL "Execution context was destroyed", blank screenshot (BUG-046) |
| full e2e (29 suites) | PASS | 29/29 |
| e2e:backend | WARN | 28/29 (forgotPassword timeout, passed 1/1 on rerun); 2 earlier attempts: server did not start |
| test:rules | PASS | 53/53 |
| typecheck | PASS | tsc clean |
| phone | SKIP | not requested |

## Previous run: 2026-12-04 (run 27, Task 46 share profile link + QR, commit cc2f546)
| Area | Result | Notes |
|---|---|---|
| share link / QR / reset / sharing off (e2e share suite) | PASS | both runs; resolveShareCode requires profile.shareCode == code and not banned, so reset or off links show "Link not found" |
| shareLinks rules review | PASS | get only (no list, codes can't be enumerated); create only with uid == own uid, 10-char code, keys uid/createdAt; no update, so someone else's code can't be taken over; delete only own |
| profile shareCode rule | PASS | shareCode must be unchanged/null or a code whose shareLinks doc (getAfter) has uid == this profile; pointing at another user's code refused. Rules test "task 46" passes |
| linked: profile/me, chat start (men<->women, same_gender refused), discover, setup/sign-in (pending link kept through login), admin | PASS | both runs |
| privacy: profiles readable by any signed-in user incl. email/phone | FAIL | BUG-044 (pre-existing) |
| phone | SKIP | not requested |
| full e2e (27 suites) | PASS | 27/27 |
| e2e:backend | PASS | 27/27 (first attempt 24/27 during a network outage, ERR_INTERNET_DISCONNECTED; rerun clean) |
| test:rules | PASS | 47/47 |
| typecheck | PASS | tsc clean |

## Phone check: 2026-12-04 (run 26, live rules published, Redmi cipzvgfa49g6wgoj, commit 524d26a, read-only via CDP + Firestore REST)
| check | result | note |
|---|---|---|
| live rules are the new ones | PASS | wallets/{uid} created 03:22Z with version 1 + ledger p_legacy_{uid} (40 credits), only possible under BUG-039+ rules |
| wallet sync | PASS | wallet doc present (credits 48, creditsPurchased 40, version 1) |
| presence / area sync (profiles update) | FAIL | BUG-043: stored profile has isAdmin true, token has no admin claim |

## Previous run: 2026-12-04 (run 25, Task 49 radius refinements, commit 524d26a, Redmi cipzvgfa49g6wgoj debug APK)

| Area | Result | Notes |
|---|---|---|
| radius choices 2/5/10/20/50/100/My country/Worldwide | PASS | browser + phone chips correct; snapRadius(25)=20, (35)=20, (75)=50, empty=20; saved "25" reads back as 20 |
| first search starts "My country" | PASS | new user with no saved radius gets radius "country" |
| Worldwide paywall (non-Silver) | PASS | api returns "country"; chip labelled "Worldwide (Silver)" |
| home area: city list (Pune) | PASS | e2e radius suite |
| home area: OpenStreetMap small town (Kasauli) | PASS | browser and phone WebView: geohash ttqxz3, country IN, Discover "Around Kasauli (home area)"; bogus place and blank give clear errors; double-tap Use keeps one consistent state |
| switch back to current location | PASS | area/geohash restored from kept current values; phone account restored to current + 50 km after test |
| location card once for everyone | PASS | shows with consent unset even with a known city (browser + phone), hidden once decided |
| setup radius picker | WARN | BUG-042: setup choice no longer used by Discover |
| linked: discover, profile/me, presence, demo, founding, ui, chat, paywall | PASS | both runs |
| full e2e (26 suites) | PASS | 26/26 (radius suite ~95 s, slow but passing) |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 44/44 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 24, BUG-041 re-check: purchase rise == lastPurchase row credits, one purchase per version)

| Area | Result | Notes |
|---|---|---|
| BUG-041 rules + wallet-sync review | PASS | rise tied to getAfter(lastPurchase).credits; legacy create uses first purchase only, later ones held back and re-added locally; landed-commit retry recomputes held amounts; consume still only for committed batch ids. No new loophole found (p_ row credits remain client-chosen, known design limit) |
| linked: walletsync, payment, paymentReview, earnings, admin, founding, dailyfree, gifts | PASS | both runs |
| phone (Redmi) | SKIP | not requested; rules not deployed |
| full e2e (26 suites) | PASS | 26/26 |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 44/44 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 23, BUG-040 re-check: legacy row bound to creditsPurchased on create)

| Area | Result | Notes |
|---|---|---|
| BUG-040 rules review | WARN | create with p_legacy_ now needs legacy credits == creditsPurchased - lastPurchase p_ row credits (rules tests mismatched refused / matching accepted, pass); fixer's gap confirmed as BUG-041 (low) |
| linked: walletsync, payment, paymentReview, earnings, admin, founding, dailyfree, gifts | PASS | both runs |
| phone (Redmi) | SKIP | not requested; rules not deployed |
| full e2e (26 suites) | PASS | 26/26 |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 43/43 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 22, BUG-039 re-check: p_legacy_ row on wallet create)

| Area | Result | Notes |
|---|---|---|
| BUG-039 rules review | WARN | legacy row refused on update, for other uid, when wallet exists, version!=1, and as lastPurchase on update (all tested, pass); loophole BUG-040: creditsPurchased on create not tied to legacy row credits (low, stats only) |
| BUG-039 walletsync / rules test | PASS | walletsync both runs; rules test "BUG-039 ... never on update" passes |
| linked: payment, paymentReview, earnings, admin, founding, dailyfree, gifts, walletsync | PASS | both runs |
| phone (Redmi) | SKIP | rules not deployed to live project; phone still denied until user deploys firestore.rules |
| full e2e (26 suites) | PASS | 26/26 |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 43/43 (first attempt hit port 8085 busy right after e2e:backend; retry clean) |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 21, BUG-038 re-check + admin withdraw ledger check + Redmi smoke)
Browser + emulator + mock Firestore, plus debug APK from v2 (5300d52) on Redmi Note 8 Pro cipzvgfa49g6wgoj. No real purchases.
| Area | Result | Notes |
|---|---|---|
| BUG-038 walletsync (fresh device, offline buy, back online) | PASS | both runs; code review: p_ rows written in same txn, consume only via committed-listener, returns false until every p_ row lands |
| admin withdraw ledger check | WARN | no automated test; code review only. Rules allow admin read of spendLedger. Same-device / sample-peer earnings are never written to spendLedger, so those requests show a false "Mismatch" |
| linked: payment, paymentReview, walletsync, earnings, admin, gifts, founding, dailyfree, video/audio/webrtc | PASS | both runs |
| phone smoke (Redmi) | FAIL | launches, signed in, Wallet shows 48 credits, no crash/JS errors; but BUG-039: wallet mirror create permission-denied, retried forever |
| full e2e (26 suites) | PASS | 26/26 |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 42/42 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 20, BUG-037 wallet mirror re-check)
Browser + emulator + mock Firestore only; nothing installed on the phone. Real two-phone Firestore sync not proven.
| Area | Result | Notes |
|---|---|---|
| BUG-037 walletsync suite | PASS | two phones don't fork, offline pushed later, clamp at 0, fresh device adopts server, token recorded once |
| code review (money) | FAIL | BUG-038: purchase made before the first successful sync on a fresh device is wiped by "server wins" |
| rules (emulator) | PASS | other user's wallet, version skip, wrong delta, reused token, creditsPurchased w/o p_ row, ledger update/delete all refused; credits/earningsBase still client-trusted (known interim, task 30) |
| linked: payment, paymentReview, earnings, gifts, video/audio/webrtc, founding, admin, dailyfree | PASS | both runs |
| full e2e (26 suites) | PASS | 26/26 |
| e2e:backend | PASS | 26/26 |
| test:rules | PASS | 42/42 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 19, BUG-036 re-check + wallet sync audit)
Browser + emulator only; nothing installed on the phone.
| Area | Result | Notes |
|---|---|---|
| BUG-036 | PASS | creditsGranted set in same transaction as grant; 2nd claim returns grantCredits false; rules: owner only, false/missing -> true once, never back, no other keys |
| linked: founding, payment, paymentReview, earnings, admin | PASS | all pass in both runs |
| wallet sync audit | FAIL | BUG-037: wallet/earnings live only in localStorage, lost on clear data / reinstall / new phone |
| full e2e (25 suites) | PASS | 25/25 |
| e2e:backend | PASS | 25/25 |
| test:rules | PASS | exit 0 |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-04 (run 18, Task 50: demo profile labels/free-only + Founding member)
Browser + emulator only; nothing installed on the phone. Real Firestore counter under concurrency on production not proven.
| Area | Result | Notes |
|---|---|---|
| demo suite | PASS | labels, never online, gifts/calls/gift tokens refused "demo", no spend/earnings rows, /call/<demo> blocked, auto-hide |
| founding suite | PASS | 20 credits once, welcome card once, chip, admins/banned skipped |
| break-it (code review) | PASS | recordFounding returns early on 2nd call + wallet.foundingBonusGranted; rules: counter +1 only with own new row, <=500, foundingMember true needs foundingMembers/{uid} |
| full e2e (25 suites) | PASS | 25/25 |
| e2e:backend | PASS | 25/25 |
| test:rules | PASS | all pass |
| typecheck | PASS | tsc clean |

## Previous run: 2026-12-03 (run 15, task 47 Forgot password)
Browser only, Firebase reset endpoint mocked (no real emails sent).
| Area | Result | Notes |
|---|---|---|
| forgotPassword suite | PASS | 4/4 runs; unknown email gets same neutral message as known; cooldown, invalid email, offline covered |
| no email-exists leak | PASS | code review: auth/user-not-found mapped to the neutral success message; no other message names the account |
| linked: auth, login/sign-up, verify email, setup, admin | PASS | auth/profile/admin suites pass in all runs |
| full e2e x3 (23 suites) | PASS | 23/23 each time; radius flake ("Worldwide should need Silver") did not recur |
| e2e:backend | PASS | 23/23 |
| test:rules | PASS | exit 0 |
| typecheck (tsc --noEmit) | PASS | |

## Previous run: 2026-12-03 (run 14, BUG-034 re-check, Redmi cipzvgfa49g6wgoj, fixed debug APK + full e2e)
Driven over WebView DevTools (adb forward). No device screenshots (user on the phone).
| Area | Result | Notes |
|---|---|---|
| location ask card | PASS | reset consent; needed an unlisted area (Koramangala is a known city, so the card stays hidden) |
| Android location permission prompt | PASS | BUG-034 fixed: tapped Allow location, user granted within ~5 s; FINE+COARSE granted=true (USER_SET), consent "granted", card gone |
| stored profile after GPS | PASS | geohash "ttqwbd" (6 chars), lat/lng null, country IN |
| no decimal coords in storage | PASS | localStorage/sessionStorage regex scan clean; IndexedDB only firebase-heartbeat-database, firebaseLocalStorageDb |
| Discover distances | PASS | "About 40 km away" (rounded). Only sample cards nearby; their km is synthetic per id, so real member-to-member distance not proven on device |
| full e2e (22 suites) | PASS | all pass incl. webrtc (1031 ms); fixer's flake did not recur |

## Previous run: 2026-12-03 (run 13, task 37 Radius search, Redmi phone cipzvgfa49g6wgoj, debug APK)
Driven over WebView DevTools (adb forward). MIUI blocks adb taps and permission grants. No device screenshots taken because the user was using the phone.
| Area | Result | Notes |
|---|---|---|
| build: cap:build + assembleDebug + install | PASS | |
| Discover radius picker (2..100 km, My country) | PASS | header text and aria-pressed update |
| Worldwide locked for non-Silver | PASS | "(Silver)" label, msg "Worldwide unlocks at the Silver badge.", radius unchanged |
| location ask card | PASS | shown only when there is no geohash (a known typed city hides it); "Not now" saves declined |
| Android location permission prompt | FAIL | BUG-034: no prompt, "Timeout expired", falls back to city |
| "X km away" / city on cards | PASS | sample cards show "About 30 km away" / "Under 2 km away" + city |
| woman hide options (/me) | PASS | hide distance saved; man then sees her city with no distance; travel mode select disabled for Bronze |
| no exact lat/lng in storage | PASS | localStorage/sessionStorage: no decimal coords, profiles lat/lng null; cookies empty; IndexedDB only firebase dbs. GPS path never ran (BUG-034) |
| smoke: chat send, profile, wallet | PASS | |
| logcat | WARN | React #418 hydration error at start; Firestore permission-denied (expected after a local session switch, not a bug) |

## Open bugs (newest first)
- [ ] **BUG-081** (LOW, found 2026-12-10, run 62) Snakes e2e suite flaky with backend on (`npm run e2e:backend`): failed 2 of 3 runs, each time with a different error. Full run: `page.evaluate: TypeError: Cannot read properties of undefined (reading 'map')`. Snakes-only rerun: PASS. Second snakes-only rerun: `3D board expected first` (`scripts/e2e/run-e2e.mjs:1617`, `snakes-3d` count 0, probably checked before the 3D board mounted, or the 3D board fell back to 2D under backend load). The local run passes. Fix: wait for `snakes-3d` / game state before asserting, and check whether the 3D board falls back to 2D on a slow load (an app bug if it does).
- [ ] **BUG-042** (LOW, found 2026-12-04, run 25) Setup "Search radius" picker is now a dead control. `src/routes/setup.tsx:37,379` still lets the user pick 2-100 km (saved as `searchRadiusKm`), but `listDiscover` (`src/lib/local-api.ts` ~line 1048) now uses `readRadiusChoice() ?? firstSearchRadius()` and no longer falls back to `snapRadius(me.searchRadiusKm)`, so a new user who picks 5 km in setup opens Discover on "My country". Fix: either remove/hide the setup picker while START_WIDE_WHILE_FEW_USERS is on, or seed the Discover radius from the setup choice (decision for the user).







## Fixed
- [x] **vc20 test updates** (2026-12-10, test-only, not app bugs) `scripts/e2e/run-e2e.mjs`: chatsync expects "New message — unlock to read" for an unknown sender (paywall on); earnings bonus check uses `economy.ECONOMY.welcomeBonusCredits` (30 -> 29) instead of 500; demo asserts the 🎁 button is hidden in demo chats while the paywall is on. `--only chatsync,earnings,demo` 3/3 PASS.
- [x] **BUG-082** (fixed 2026-12-10) Ludo e2e flaky: the 3D pawn check now re-reads the current game state inside the wait and compares with it (not the stale `r3.pos`); bot-move waits raised (move wait 8 s -> 20 s, my-turn and ludo walk waits 15 s -> 30 s) in `scripts/e2e/run-e2e.mjs`. Test-only; `--only ludo` 3/3 PASS.
- [x] **BUG-080** (fixed 2026-12-09) Snakes die hidden after a failed save: board-game writes now resolve true/false (`board-games.tsx` act), the big die awaits the roll/timeout-pass save and on failure shows again with "Couldn't roll, tap again" and a fresh 8 s countdown; other boards keep their controls (no local hide). e2e snakes simulates a failed save.
- [x] **BUG-079** (fixed 2026-12-09) Set as main is instant: the tile shows as main (badge "Saving…") at once and rolls back with the message on error; photos that already passed the face check (current main, checked set-as-main, first added photo) skip the model check (`rm_face_ok_photos`); photo models preload when the You page opens; e2e asserts main shows <800 ms.
- [x] **BUG-078** (fixed 2026-12-06) Royal crown GLB rebuilt: material now double-sided and gentler simplify (the old simplify had opened holes/flipped faces in the thin filigree); colours/gloss and meshopt+WebP compression kept; crown uses gentler simplify (error 0.0003) so the mesh stays closed, 444 KB; 4-angle renders whole (assets-src/3d/compare/royal-crown_bug078_*.png).
- [x] **BUG-077** (fixed 2026-12-05) Demo count now scales with radius (2 km 3, 5 km 4, 10 km 6, 20 km 8, 50 km+ 10), placed inside the radius; radius e2e opens "Why?" before checking the reason.
- [x] **BUG-076** (fixed 2026-12-05) Distance chips get a right-edge fade mask (`.chip-scroll`) and hidden scrollbar.
- [x] **BUG-075** (fixed 2026-12-05) Legal pages: glass "← Back" button + RadiusMeet brand, sections as cards, version shown once (dropped from the first Terms sentence).
- [x] **BUG-074** (fixed 2026-12-05) Admin: "← You" glass back chip; grant buttons in one 3-column row; all admin sections are cards.
- [x] **BUG-073** (fixed 2026-12-05) Setup intro is one iconised line + "Why?" details; Discover location ask is one line with buttons + "Why?".
- [x] **BUG-072** (fixed 2026-12-05) Chats list rows have avatars, empty/short list shows a floating illustration + "Find people"/"Discover nearby" button; empty chat shows "Say hi" state with Hi + 3D gift buttons; login has soft animated glow orbs.
- [x] **BUG-071** (fixed 2026-12-05) Message box is an auto-growing textarea (max ~4 lines, Enter sends, Shift+Enter new line); accent focus ring for inputs.
- [x] **BUG-070** (fixed 2026-12-05) Wallet: glowing balance card first, one "not on sale" notice, "credits" everywhere, icon cost grid from ECONOMY. Video numbers did not conflict (5 to start, 10s free, 15/min): now one line.
- [x] **BUG-069** (fixed 2026-12-05) You page: status and share chips in 2x2 grids; Edit profile, Open admin, Delete my account are glass buttons.
- [x] **BUG-068** (fixed 2026-12-05) Gift picker: header with glass Cancel, legacy chips in one scrolling row, same tinted bg for all 3D thumbnails.
- [x] **BUG-067** (fixed 2026-12-05) Offline chip uses dark bg/white text; light-theme badge gets a drop-shadow outline.
- [x] **BUG-066** (fixed 2026-12-05) Discover card hides the portrait initial (`Portrait hideInitial`); glossy sheen masked to the top half (no left seam).
- [x] **BUG-065** (fixed 2026-12-05) Chat header and Chats list hide ", age" when age is 0/unknown; list rows get avatars.
- [x] **BUG-064** (fixed 2026-12-05) Tic-tac-toe board uses `grid-rows-3` and full-height cells (equal square rows); Quit is a glass button.
- [x] **BUG-063** (fixed 2026-12-05) Discover card shorter (h-64, max 38dvh, 2-line bio, compact banner) so the arrows/dots stay above the bottom nav.
- [x] **BUG-062** (HIGH, fixed 2026-12-05) Redmi coarse-only WebView geolocation timed out: new native CoarseLocationBridge (LocationManager NETWORK/PASSIVE last-known, else a 15 s NETWORK update; COARSE only, asked at runtime); geo.ts uses it first on Android, then navigator.geolocation. Verified on Redmi: fix in 13 ms, Discover "Around Mohali".
- [x] **BUG-061** (HIGH, fixed 2026-12-05) "User denied geolocation" on the Redmi: MainActivity now sets a BridgeWebChromeClient whose geolocation prompt needs only ACCESS_COARSE_LOCATION (FINE not re-added). Verified on Redmi: no denied error; Android receives the fused request (but no fix arrived within 90 s, see report).
- [x] **BUG-060** (fixed 2026-12-05) e2e gifts3d scroll step now passes `c3` instead of undefined `r.c`.
- [x] **BUG-059** (fixed 2026-12-05) `saveProfile` sync and Firebase discover now require `getFirebaseCurrentUser()` (`src/lib/local-api.ts`).
- [x] **BUG-058** (MEDIUM, fixed 2026-12-05) Chat now scrolls to the newest message on open, after sending, and on arrival when near the bottom (`src/routes/chats.$id.tsx`); e2e demo suite.
- [x] **BUG-057** (LOW, fixed 2026-12-05) Demo card now says "chat and 3D gifts are free, no calls or paid gifts" (`src/routes/discover.tsx:276`); e2e demo suite.
- [x] **BUG-056** (fixed 2026-12-05) 🎁 shown in demo chats (paywall off): free 3D gifts send + popup; classic/token gifts stay hidden and sendGift still refuses paid gifts for demo.
- [x] **BUG-055** (fixed 2026-12-05) GameInviteCard/GameBoard take an `onInvite` callback; chats.$id.tsx passes `inviteToGame` (invite + free line) to 🎮, "Invite again" and Rematch; e2e tictactoe checks the rematch line.
- [x] **BUG-054** (fixed 2026-12-05) firebase.ts uses `initializeAuth` with indexedDB + localStorage persistence (no popup resolver, which stalls in the Android WebView); getMe rebuilds a missing local profile from Firestore (`restoreProfileFromCloud` in local-api.ts) so setup is skipped when a cloud profile exists; e2e auth checks reload keeps session + cloud restore.
- [x] **BUG-053** (fixed 2026-12-05) `getChatPeerProfile` (src/lib/local-api.ts) falls back to the peer's public Firestore profile (area, rounded geohash ~distance, foundingMember) when no local profile; hideDistance/hideNearby still applied; no rules change.
- [x] **BUG-052** (fixed 2026-12-05) Login/sign-up show plain messages, never raw Firebase codes (`friendlyAuthError` in local-api.ts); eye icon shows/hides the password (login.tsx). Sign-in after a reset failed because the device copy kept the old password hash: now `localAdoptPassword` (local-store.ts) stores the new one once Firebase accepts it; email trimmed + lowercased.
- [x] **BUG-050b** (fixed 2026-12-05) Android BillingBridge.java caches Play `formattedPrice` for the 3 packs after connect and exposes `pricesJson()`; billing.ts maps it to `RadiusMeetBilling.prices` so the wallet shows real Play prices (Java not compiled here).
- [x] **BUG-051** (fixed 2026-12-05) gifts3d popup detach waits raised 20s -> 40s (run-e2e.mjs:1081/1091).
- [x] **BUG-050** (fixed 2026-12-05) wallet pack prices via formatPackPrice (billing.ts): Play bridge localized price (RadiusMeetBilling.prices) if exposed, else Rs 149/349/749 (₹) for India (timezone/locale), else $; e2e price regex accepts $ or ₹. me.tsx badge/earnings stay USD (ledger is USD).
- [x] **BUG-049** (fixed 2026-12-04) `src/components/share-profile.tsx` toggle mutation cancels in-flight `my-share` fetches (onMutate) and refetches on settle, box disabled while the query is fetching, so a stale getMyShare can no longer flip it back to checked; `scripts/e2e/run-e2e.mjs` "Sharing off" waits for share-url and an enabled, checked toggle before uncheck, and the referrer step waits until /p has cleared `rm_pending_share_code` (root cause of the flake: the next sign-in's /me was redirected to /p, so share-toggle never appeared).
- [x] **BUG-048** (fixed 2026-12-04) `scripts/e2e/backend-on.mjs` logs Vite exit code/signal, uses its own cache dir (VITE_CACHE_DIR=node_modules/.vite-e2e-backend, no race with the :8080 optimiser), needs 3 good /login checks in a row (BUG-033 style), pre-warms the app modules, retries the start once.
- [x] **BUG-047** (fixed 2026-12-04) `src/lib/legal.ts` writes `at: serverTimestamp()` plus unchecked `clientAt` (device ms) and logs a console warning on failure; `firestore.rules` requires `at == request.time`, `clientAt` optional int; rules spec updated (54/54).
- [x] **BUG-046** (fixed 2026-12-04) `scripts/e2e/run-e2e.mjs` inApp retries up to 3 times (also on "Failed to fetch dynamically imported module"), waiting for load/networkidle; `vite.config.ts` `optimizeDeps.entries: src/**/*.{ts,tsx}` so all deps are optimised at startup (no mid-run reload); `cacheDir` from VITE_CACHE_DIR.
- [x] **BUG-045** (fixed 2026-12-04) `scripts/legal-pages.mjs` --check strips CRLF to LF before comparing; new `.gitattributes` `hosting/** text eol=lf` (index was already LF, only the 3 working copies re-checked out as LF). Same commit: `scripts/e2e/backend-on.mjs` picks a free port from 8083 (E2E_BACKEND_PORT fails clearly if busy); rules: private/info email <= 320, phone <= 30, updatedAt int/timestamp; agreements `at` within 5 min of request.time (rules tests added).
- [x] **BUG-044** (HIGH privacy, fixed 2026-12-04) email/phone moved to owner-only `profiles/{uid}/private/info` (rules: owner + admin read/write, only email/phone/updatedAt); `firestore.rules` profile owner writes refuse `email`/`phone` keys; `firebase.ts` saveFirebaseProfile strips them and writes the private doc in the same batch; every public profile write (setup, presence, status, area, founding, share link) sends deleteField for isAdmin/email/phone so old docs are cleaned; heartbeat copies contact details to the private doc once per session; functions read phone from the private doc (fallback to old inline value). Rules tests + e2e `privacy` suite. Rules not deployed.
- [x] **BUG-043** (HIGH, fixed 2026-12-04) The client never writes `isAdmin`; with a Firebase user, admin comes only from the ID token claim (`getAdminClaim` in getMe), legacy email admin only for local-only accounts (e2e still works); the deleteField cleanup removes the stored `isAdmin: true` on the next profile/presence write. Rules tests (removal allowed, true refused without claim). `functions/scripts/set-admin.mjs` takes `--key <path>` (read only, never stored).
- [x] **BUG-041** (LOW, fixed 2026-12-04) `firestore.rules` walletOk new-purchase branch requires the lastPurchase row credits == creditsPurchased - oldPurchased; `wallet-sync.ts` commits one pending purchase per version (later ones held back from creditsPurchased locally and committed next round; legacy create covers only the first); mirrored in the e2e mock; rules test (inflated refused / exact accepted on create and update) and walletsync case with two pending purchases. Rules not deployed.
- [x] **BUG-040** (LOW, fixed 2026-12-04) `firestore.rules` walletOk: a wallet create with `p_legacy_<uid>` needs legacy row credits == creditsPurchased minus the lastPurchase p_ row credits (the plain new-purchase branch no longer applies to such creates); `wallet-sync.ts` legacy amount now covers earlier pending purchases in the same create; mirrored in the e2e mock; rules tests for mismatched (refused) and matching (accepted) creates. Rules not deployed.
- [x] **BUG-039** (HIGH, fixed 2026-12-04, needs phone check) `src/lib/wallet-sync.ts` first create with no server copy writes a one-off `p_legacy_<uid>` purchase row for creditsPurchased not covered by pending p_ rows; `firestore.rules` accepts creditsPurchased on wallet create only with that row, the row only as version 1 before the wallet exists and only for the own uid, and an update may never point lastPurchase at a p_legacy_ id. Rules not deployed to the live project.
- [x] **BUG-038** (HIGH, fixed 2026-12-04) `src/lib/wallet-sync.ts` syncOnce: with no base but pending purchases, the purchases are added on top of the server copy (credits/creditsPurchased += credits, hasPlan) in the same transaction with their p_ rows; sync reports success only when every pending purchase has its p_ row. Play purchases tracked by wallet sync are consumed by a committed-listener only after their p_ row lands (`local-api.ts` purchaseCredits; untracked ones still consume after grant). New e2e case in `walletsync` (fresh device, remote offline, buy, back online).
- [x] **BUG-037** (HIGH, fixed 2026-12-04, client-trusted interim until task 30) Wallet mirrored to Firestore when signed in to Firebase (Functions backend off): new `src/lib/wallet-sync.ts` writes `wallets/{uid}` (credits, freeTexts, earningsBase, spent, purchased, hasPlan, woman/founding flags, daily day+streak, earnings claims, earnings/withdrawable info, version) + append-only `wallets/{uid}/ledger` (`v{n}` delta row per change, `p_<purchaseToken>` per purchase) on every store write (debounced), as a delta on top of the server copy in a transaction (two phones don't fork, credits clamp at 0); fresh device / cleared data adopts the server copy (getMe pulls it before founding/daily); offline changes are pushed on retry/online. Earnings from other phones stay in the Firestore spendLedger (not double counted). `local-store.ts`: write listener, `getWalletSyncSnapshot`/`applyWalletSync`; `purchaseCredits` records the token before granting and syncs before consume. Rules: owner only, version+1 with matching ledger delta, creditsPurchased up only with a new purchase row (token once), ledger create-only, admin reads; 3 rules tests. New e2e `walletsync`. Purchases consumed before this fix can't be restored automatically.
- [x] **BUG-036** (LOW, fixed 2026-12-04) Founding member 20 credits could be granted again after clearing app data / reinstalling while signed in (only the device wallet flag `foundingBonusGranted` remembered it; wallets do not sync from the server). Now `foundingMembers/{uid}.creditsGranted` is set in the same transaction as the grant (`firebase.ts` claimFirebaseFoundingPlace returns `{ n, grantCredits }`; older rows without the flag get it set once); `recordFounding` (`local-store.ts`) only adds credits when `grantCredits`. Rules: created with creditsGranted true or absent; owner may update only that key, missing/false to true, never back. New rules test. Local mode stays per device.
- [x] **BUG-035** (HIGH, blocks Play upload, fixed 2026-12-03) Play Console rejected vc11: Play Billing Library 7.1.1 < required 8.0.0. `android/app/build.gradle` now uses billing 8.3.0 (versionCode 12); `BillingBridge.java` reads `QueryProductDetailsResult.getProductDetailsList()` and enables `enableAutoServiceReconnection()` (already used queryPurchasesAsync + PendingPurchasesParams). Manifest adds optional uses-feature for camera.autofocus/camera.any/location.gps/location.network/screen.portrait (portrait lock implied a required portrait screen). Signed `release/RadiusMeet-2.0.0-vc12.aab`.
- [x] **BUG-034** (HIGH, fixed 2026-12-03, needs phone check) `android/app/src/main/AndroidManifest.xml` declares ACCESS_COARSE_LOCATION + ACCESS_FINE_LOCATION (foreground only, location feature optional); Capacitor's BridgeWebChromeClient.onGeolocationPermissionsShowPrompt asks for both at runtime (user can pick "Approximate" on Android 12+) and grants the WebView. Rebuilt and installed on the phone.
- [x] **BUG-033** (LOW, test-only, fixed 2026-12-03) `scripts/e2e/run-e2e.mjs`: `startOwnServer` polls `/login` and needs 3 good checks in a row (or a 200 after a good check) before use; the pre-suite reachability check retries for ~15 s.
- [x] **BUG-032** (LOW, test-only, fixed 2026-12-03) `src/lib/local-api.ts` re-exports `__setRemoteChatImpl`/`conversationIdFor`; `chatsync` uses them via `api` (same module instance as the app). `scripts/e2e/run-e2e.mjs` without `E2E_BASE_URL` starts its own fresh dev server on a free port and stops only that one; `ui` suite waits up to 15 s for a route to paint.
- [x] **BUG-031** (LOW, fixed 2026-12-03) `VerifyEmailScreen` (`src/components/app-gate.tsx`) has a Sign out button (`signOutAll` -> /login, testid `verify-email-signout`).
- [x] **BUG-030** (MEDIUM, fixed 2026-12-03) `src/routes/wallet.tsx`: purchase errors show inside the confirm sheet; raw Play errors become "This pack isn't available right now, try again later."; cancelled stays quiet; pending/unavailable keep our own wording. Video terms now say the connect fee is refunded if nobody answers or the video never connects.
- [x] **BUG-029** (LOW, fixed 2026-12-03) `android:screenOrientation="portrait"` on MainActivity (`android/app/src/main/AndroidManifest.xml`).
- [x] **BUG-028** (MEDIUM, fixed 2026-12-03) `src/routes/chats.$id.tsx` `send.onSuccess`: the sample auto-reply (wait, typing, deliver) runs in a detached async task, so `send.isPending` ends once the message is saved and Send unlocks right away.
- [x] **BUG-027** (CRITICAL, fixed 2026-12-03, needs phone check) Manifest adds CAMERA, RECORD_AUDIO, MODIFY_AUDIO_SETTINGS (+ optional camera/mic features); Capacitor's BridgeWebChromeClient.onPermissionRequest then asks at runtime and grants the WebView. In the app, selfie/call errors say "Allow ... in app settings (Settings → Apps → RadiusMeet → Permissions)" (`isNativeApp()`). If the call screen gets no media stream, the call ends with new outcome `no_media`, which refunds the connect fee (`endVideoCall`, `src/lib/local-api.ts`; `src/routes/call.$id.tsx`). Also: "I verified my email" now refreshes the ID token and re-uploads the profile + selfie to Firestore (`resyncAfterEmailVerified`).
- [x] **BUG-026** (CRITICAL, fixed 2026-12-03, needs phone check) Play Billing wired: `android/app/src/main/java/app/radiusmeet/android/BillingBridge.java` (Java port of the .kt, Capacitor plugin registered in MainActivity before the WebView loads, exposes `RadiusMeetBillingNative`), `com.android.billingclient:billing:7.1.1` in `android/app/build.gradle`; `src/lib/billing.ts` builds the Promise wrapper `window.RadiusMeetBilling` from it. In a native (Capacitor) build without the bridge, `purchasePack` returns `unavailable` "Purchases unavailable" and the wallet disables the buy button; no sandbox grant. `assembleDebug` builds.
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
