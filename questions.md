# Questions & tasks for you

Two parts: **A. Questions** (write your answer after **Answer:**) and **B. Tasks for you** (things only you can do; tick `[x]` when done).
Answered items are moved to `resume_notes.md` and removed from here.
Tip: close this file in your editor before Claude updates it, or reload it after, so nothing gets overwritten.

---

# A. Questions (please answer)
## 1. Setting your admin mark without any script (optional)
- **Suggestion:** Not needed: once you've downloaded the key (B1), Claude runs a tiny script, no Firebase login. (Alternative: a one-time "make first admin" button on the payment server, locked to your email, that stops working once an admin exists. Only if you prefer no key on this PC.)
- **Answer:** 

---

## Task 108: gifts to someone who is away (2026-12-08)
Text to an away person is charged only when they come back; gifts are charged at once. Charge gifts later too?
- **Suggestion:** Yes, once the server is live (task 30).
- **Answer:** 

## Games: "How to play" in Hindi? (2026-12-08)
- **Suggestion:** Yes, together with the task 80 Hindi work.
- **Answer:** 

## Games: server checks every move / rolls dice? (2026-12-08)
Today moves are checked in the app only; a modded app could cheat, but nothing can be won.
- **Suggestion:** Not now; later with the task 30 server.
- **Answer:** 

## Star VIP price (2026-12-09)
Notes disagree: task 43 says Star from $99/month, task 52 says $499/month.
- **Suggestion:** $99/month (India about ₹2,999); raise later if demand is high.
- **Answer:** 

## "Find me by number/email": remove the switch? (2026-12-10)
It is ON for everyone by default now. The switch sits in Home > "+" (Add a contact) sheet, so a newbie may turn it off by accident.
- **Suggestion:** Like WhatsApp: always on, and move the switch out of the "+" sheet into You > Privacy ("Let people with my number/email find me"), for the few who want to hide. Removing it completely is possible but some users (e.g. women avoiding someone) need a way out. After the vc20 publish.
- **Answer:**

# B. Tasks for you

- [ ] **B17. Upload vc20:** Play Console → upload `D:\chat app\RadiusMeet-app\release\RadiusMeet-2.0.0-vc20.aab`, release notes in `D:\chat app\RadiusMeet-app\release\release-notes-vc20.txt`. SAME DAY publish the new rules: open https://console.firebase.google.com/project/radiusmeet/firestore/rules , paste the whole `D:\chat app\RadiusMeet-app\firestore.rules`, click Publish.
elease\RadiusMeet-2.0.0-vc20.aab`, release notes in `release
elease-notes-vc20.txt`. SAME DAY publish the new rules: open https://console.firebase.google.com/project/radiusmeet/firestore/rules , paste the whole `D:\chat app\RadiusMeet-appirestore.rules`, click Publish.
- [ ] **B15.** ONLY when the whole project is complete (not every release): Claude keeps `D:\chat app\RadiusMeet-app\hosting\privacy\wordpress.html` up to date. Open it in the browser, Ctrl+A, Ctrl+C, paste into the WordPress privacy page, Update.
- [ ] **B14.** Delete the stray folder `C:\assets-src` (made by mistake during the 3D chess build; not needed).

- [ ] **B7d.** Needed for vc19 (games + emoji rules). Open https://console.firebase.google.com/project/radiusmeet/firestore/rules , delete all text, paste all of `D:\chat app\RadiusMeet-app\firestore.rules`, click Publish.

### Waiting now
**Website only, no Firebase command-line login** (it made your PC slow). Your Firebase jobs are just: **B7** paste the rules on the website (when they change) and **B1** download one key file (once; also reused by the payment server). All on the free plan.
adiusmeet-firebase-adminsdk-fbsvc-6ba434b9db.json; waiting on Q2 email) **B1. Secure admin mark (BUG-043, needed now):** your profile marks itself admin, but the new rules trust only Firebase's own admin mark, so your phone's online status and area are refused.
  1. Firebase Console → project radiusmeet → ⚙ Project settings → Service accounts → "Generate new private key".
  2. Save the file OUTSIDE the project folder (e.g. `D:\Andriod\backup\radiusmeet-admin.json`). Never share or commit it.
  3. Write the path here; Claude runs a small one-off script with it (plain Node, light, no Firebase login; the key is not copied into the project). Then sign out and back in on the phone.
  - The same key file is used later by the free Cloudflare server (task 30) as its Firebase access; keep it outside the project.
  - Path:
- [ ] **B2. Share-link fingerprints (task 46, before the next release):** Play Console → Test and release → App integrity → copy the "App signing key certificate" SHA-256 and the "Upload key certificate" SHA-256 and paste them here.
  - SHA-256 values:
- [ ] **B4. Google Play service-account key (for question 7):**
  1. Play Console → Setup → API access → link/create a Google Cloud project → create a service account → Keys → Add key → JSON.
  2. In Google Cloud, enable the **Google Play Android Developer API** (free).
  3. Play Console → Users and permissions → invite the service account's email → "View financial data" + "Manage orders and subscriptions".
  4. Save the JSON outside the project folder and write the path here.
  - Path:

### Before publishing
- [ ] **B12. Play: Location permissions declaration (deadline Jan 28, 2027). WAIT: don't submit the precise-location form; the next build removes precise location (task 91), then only approximate location remains.** Play Console → App content → Location permissions → Start. Answers:
  - Uses location in the background? **No** (only while the app is open).
  - Purpose / core feature: "RadiusMeet shows people within a radius the user chooses. The app reads the phone's location only while it is open, rounds it to an approximate area (about 1–5 km, geohash), and shows other users only the area name and a rough distance, never the exact location."
  - Video: if asked, a 30-second screen recording: open app → allow location → Discover shows nearby people with "~3 km". (Claude can make it from the phone with adb screenrecord.)
- [ ] **B13. Play: Content rating questionnaire. (Already rated 18+ on Nov 4, 2026; an unfinished new questionnaire is "In progress": finish it with these answers so the new chat games/gifts are covered.)** Play Console → App content → Content ratings → Start. Category: **Social / Communication**. Answers: users can chat and share photos with each other → **Yes**; shares the user's location with others → **Yes (approximate)**; in-app purchases / digital goods → **Yes**; violence, sexual content, gambling, drugs → **No**; app is for **18+ only**. Expected result: Mature 17+ / PEGI 18 / IARC 18+.
- [ ] **B5.** Play Console → each credit product → Prices: India ₹149 / ₹349 / ₹749; other countries $4.99 / $9.99 / $19.99.
- [ ] **B6.** Redmi: Settings → Additional settings → Developer options → **"USB debugging (Security settings)"** on (needs a Mi account), so the tester can tap on the phone.
- [ ] (WordPress page updated by the user 2026-12-05 with the current policy; copy again after task 92) **B7b.** Privacy policy URL = https://ziscom.in/radius-meet-privacy-policy/ (user, 2026-12-05). CHECKED: that page is from Nov 4 and is OUT OF DATE (lists your email as contact, no selfie check, no earnings/withdrawals, no grievance officer / in-app Report a problem, GPS wording). WAIT for task 92 (privacy policy update for all Release-1 features), then replace the page text in WordPress with the app's current policy: open hosting/privacy/index.html in the project folder in a browser, copy all text, paste into the WordPress page, Update. Then put the URL in Play Console → App content → Privacy policy.
- [ ] **B8.** OK the release steps (write "go"): Claude builds the release version.
- [ ] **B9.** Upload to Internal testing in Play Console (Claude gives the file and steps).
- [ ] **B10.** Check by hand on two phones: chat, gift, voice + video call on Wi-Fi and mobile data, buy a pack, cancel a purchase.
- [ ] **B11.** Publish (Play Console → Production).

### Later (not needed to publish)
- [ ] Firebase Console → Authentication → Templates → Password reset: sender name "RadiusMeet" (optional, free).
- [ ] PayPal Business account (free) + Client ID/Secret from developer.paypal.com for payouts abroad. Send privately, never in these files.
- [ ] Free Brevo account (brevo.com, 300 emails/day) for email notifications.

### Done
- [x] B1. Firebase admin key saved outside the project (2026-12-05); Claude runs the admin-mark script.
- [x] B3. Free Cloudflare account created (2026-12-04), radiusmeet.workers.dev.
- [x] B7. Rules published (2026-12-05).
- [x] Rules published by hand (2026-12-03 and 2026-12-04). Admin email set. TURN server saved. 3 Play products created. License testing set.


## Badges and earnings in rupees? (2026-12-05)
Pack prices now show ₹ in India. Badge levels (Silver $5+, Gold $25+…) and women's earnings still show $. Show rupees too?
- **Suggestion:** Keep $ inside (payouts are counted in $) and show "(~₹X)" next to it for Indian users, using a rate the admin can edit.
- **Answer:**

## Free daily tokens and game-win tokens? (2026-12-06)
You want a small daily gift of tokens, or tokens earned by winning games.
- **Suggestion:** Both, kept small so bought tokens keep their value: 2 free tokens for opening the app each day (only if you have fewer than 10), +1 token per game win, max 3 a day from wins, and no tokens for playing the same person again within 1 hour (stops cheating with a friend). Free tokens never count for women's earnings. Give only after payments are live? No: start now with task 106, since 3D gifts are the only thing that costs tokens.
- **Answer:**

- [ ] **B16. Deep links (radiusmeet.web.app):** assetlinks.json now has your 3 SHA-256 keys (committed). Last step, only you can do it: put the hosting folder online. Run `! npx firebase login` once, then `! npx firebase deploy --only hosting` (free, about 1 minute). Then click "Recheck" on the Play deep links page.
