# Questions & tasks for you

Things only you can do or decide. Tick them off (`[x]`) when done, or write your answer under the item.

## Tasks for you

### To publish: do these in order (tick `[x]` when done)
1. [x] (rules published by hand in the Firebase console, 2026-12-03; CLI login still needed later for the server) **Firebase login:** in Claude Code type `! firebase login` and sign in with the Google account that owns the Firebase project. Then tell me; I deploy the security rules (free Spark plan). Without them, chats between real members show "Not delivered".
2. [x] (done 2026-12-03: admin already set for your email; you reset the password and signed in) **Make yourself admin:** sign up in the app with your admin email. Then Firebase console → Project settings → Service accounts → "Generate new private key". Save the file outside the project folder (never in git) and tell me its path; I run the `set-admin` script.
3. [x] (done 2026-12-03: saved in .env.local, git-ignored) **TURN server (calls on mobile data):** make a free account at metered.ca (no card), create a TURN app, and send me the URL, username and password privately (not in these files).
4. [ ] (AFTER the Internal testing upload: Play needs a build with the BILLING permission first) **Play Console → Monetize → In-app products:** create 3 managed products with these exact IDs:
   `radiusmeet_credits_starter` (40 credits, $4.99), `radiusmeet_credits_plus` (120, $9.99), `radiusmeet_credits_night` (300, $19.99).
5. [ ] **Play Console → each product → Prices:** India ₹149 / ₹349 / ₹749; other countries stay $4.99 / $9.99 / $19.99.
6. [x] (already set for the whole account) **Play Console → Settings → License testing:** add your Gmail, so test purchases are free.
7. [ ] **Google Cloud:** enable the **Google Play Android Developer API** (free) and give the server's service account access in Play Console → Users and permissions.
8. [ ] **Phone:** on the Redmi, Settings → Additional settings → Developer options → turn on **"USB debugging (Security settings)"** (needs a Mi account sign-in). Or tap Allow on the camera/mic dialog when the tester asks.
9. [ ] **OK the release steps** (tell me "go"): I commit the work, build the release version with the backend on, and clear the test data on your phone.
10. [ ] **Upload to Internal testing** in Play Console (I give you the file and the steps). Play Billing only works on an app installed from Play.
11. [ ] **Check by hand on two phones:** chat, send a gift, voice + video call on Wi-Fi and on mobile data, buy a pack, cancel a purchase.
12. [ ] **Publish** (Play Console → Production). I help with the store listing and privacy form if you want.

### Later (not needed to publish)
- [ ] (optional, 2 min) Firebase console → Authentication → **Templates** → Password reset: set the sender name to "RadiusMeet" and edit the text if you like (free).
- [ ] **PayPal API details:** a PayPal Business account (free), then Client ID + Secret from developer.paypal.com, for payouts abroad. Send them privately; never paste them into these files.
- [ ] Free **Brevo** account (brevo.com, no card, 300 emails/day) for email notifications.

## Questions (please answer)
Only questions still waiting on you are here. Answered ones move to `resume_notes.md` as tasks.
Write your answer after **Answer:**.

1. **Star: your profile and the price (from your answer on the meet-place fee).** You said Star is for you and for VIP members who pay about $500, unlimited until reported. Earlier (idea 6) we decided: you use a normal Bronze profile, and Star costs $99/month to start.
   - **Suggestion:** Star = VIP at **$499/month** (your price) through Play, unlimited chat/calls/meet invites, limited after reports (1 report = hidden from that person; more reports = limited account, as decided). **Your own profile: Star too**, but shown exactly like a paying VIP (no "admin" label, no earnings from chats with you), so nobody sees it as an owner perk. Meet invites: 10 credits for everyone else, refunded if declined or unanswered in 48 h; Gold/Diamond 2 free a month. OK?
   - **Answer:**

2. **Radius search: city list for travel mode.** Travel mode and offline city names use a built-in list of about 50 big cities. Make it bigger?
   - **Suggestion:** start with these 50 and add cities when users ask.
   - **Answer:**

3. **Radius search: when to ask for location.** Right now it's asked on Discover (with the reason) and there's an optional button in Setup. Also ask on first launch?
   - **Suggestion:** no, keep it on Discover only, where the reason makes sense.
   - **Answer:**

4. **Radius search: small towns.** If no listed city is within 80 km, Setup asks free OpenStreetMap for the town name, sending only the rounded ~1 km point. Keep it, or never send anything off the phone?
   - **Suggestion:** keep it; it only sees the rounded point and helps small towns show a real name.
   - **Answer:**

5. **Radius search: location card for everyone.** The "Allow location" card only shows for people whose typed city isn't in the built-in list. Show it once to everyone?
   - **Suggestion:** yes, once for everyone: the middle of a typed city can be far from where someone really is, and the saved spot is still only a rounded ~1 km area.
   - **Answer:**
