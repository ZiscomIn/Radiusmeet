# Ideas
For discussion only. Nothing here gets built until you approve it.
Only ideas still waiting on your decision are here. Approved ones move to `work_done.md` and the task queue in `resume_notes.md`; follow-up questions from your answers move to `questions.md`.
Format: idea, my suggestion, my recommendation, then your decision.
To approve, write **approved** (or your changes) after **Decision:**.


## Idea 48: Win a game = 1 token; free reply for the receiver (2026-12-10)
From your chat message.
- **Suggestion:** (1) Winning a game against an unknown person gives +1 token (max 3 a day, none for replaying the same person within 1 hour, bots excluded) so friends can't farm tokens. Legal guard (India Online Gaming Act 2025 bans real-money games): games stay free with NO entry fee or bet; the win token is a BONUS token (not bought, never counts for earnings or withdrawal, not giftable). (2) When someone messages you, your first reply to them is free (doesn't count against your 10 a day and costs no token), so nobody is stuck unable to answer. Build right after the vc20 publish.
- **Recommendation:** Approve both.
- **Decision:**

## Idea 46: Search new people by gender and distance (2026-12-10)
From your chat message: when Find friends is ON, let users filter new people by gender within a chosen radius.
- **Facts:** The distance filter already exists on the Find new people tab (km choices, "in my country", "worldwide"). Gender: today the app only lets strangers of the OPPOSITE gender chat (same-gender chats are blocked, which the women-earn model relies on), so the list already shows only the other gender.
- **Suggestion:** Put the filters in one clear "Filters" button at the top of the Find new people tab: Distance (km slider/choices), Gender, Age range, Online now, Has verified photo. Gender: either keep it opposite-only (then the gender filter is not needed), or allow same-gender friendships as "Friends only" (free chat, no earnings, no paid calls). Build after the vc20 release.
- **Recommendation:** Approve the Filters button with distance + age + online + verified now; for gender, keep opposite-only unless you want same-gender "friends only" chats (say which).
- **Decision:**

## Idea 45: Ludo extras: knock out the other player + trap boxes (2026-12-10, after the vc20 release)
From your chat message.
- **Facts:** Knocking out already works: landing on the other player's piece sends it back to its house (except on star/safe boxes).
- **Suggestion:** (1) Make the knock-out clearer: a short "hit" animation and the sound/emoji pop. (2) Add 2-3 red "trap" boxes on the track (fixed spots, shown with a skull/hole mark): a piece that stops on one goes back to its house; star boxes stay safe. Turn traps on/off when starting the game ("Classic" / "With traps"), so normal players are not surprised. Build after the vc20 release.
- **Recommendation:** Approve both, with traps as an optional mode.
- **Decision:**

## Idea 42: Verify phone numbers with an OTP code (2026-12-05)
From your chat message. Today sign-up asks for a phone number (kept private) but does not verify it.
- **Facts:** Firebase phone OTP on the free Spark plan allows only about 10 SMS a day; more needs the paid Blaze plan (SMS cost per message, India ~₹0.5–1 each). A free alternative is verifying the email (Firebase email-link, free, unlimited).
- **Suggestion:** After publish: (1) free email verification for everyone now; (2) phone OTP later with the payment server, when there's revenue — or WhatsApp-style "verify by missed call" services if cheaper. Until then the phone number stays required and private, marked "not verified".
- **Recommendation:** After publish: email verification first (free), phone OTP when you move to a paid plan.
- **Decision:**

## Idea 44: Make the app feel like a game (2026-12-05)
From your chat message.
- **Suggestion (pick any):**
  1. **Levels + XP:** points for being a good member (daily open, kind chats, games played, gifts sent, profile complete, verified selfie); a glowing level ring around the profile photo (Lv 1–50). Never for spending alone, so free users can level up too.
  2. **Daily streak + reward chest:** open the app daily → flame counter 🔥 and a small chest animation with a free reward (free 3D gift, theme, board skin); builds on the planned daily reward (task 8).
  3. **Achievements:** collectible 3D badges ("First game won", "10 kind chats", "Gift giver", "Explorer 50 km") shown on the profile, unlocked with a short celebration animation + sound.
  4. **Juicy feedback:** confetti/sparkles on match, win, gift sent; bouncy buttons; card swipe with tilt and a soft sound; rewards popping up in 3D.
  5. **Weekly quests:** 3 small goals a week ("Play 3 games", "Send a 3D gift", "Complete your profile") → reward.
  6. **Leaderboards (careful):** only friendly ones (games won this week among your contacts), never "most popular woman" (safety).
- **Recommendation:** After the design update: start with 1 + 2 + 4 (biggest effect, small work), then 3 and 5. Skip public popularity rankings.
- **Decision:**

## Idea 45: Reports with chat evidence and admin actions (2026-12-05)
From your chat message. Today: admin page → "Reports (N open)" lists reports with only Mark resolved / Reopen; no chat evidence, no actions.
- **Suggestion:**
  - **Evidence attached automatically:** when someone reports from a chat, the last 50 messages of THAT chat (both sides, with times) are attached to the report. No screenshot needed (screenshots can be faked; the copy from the server can't). Optional extra: the reporter can add up to 3 screenshots and a note.
  - **Admin reads only reported chats**, never other chats. The policy already says reports are reviewed; add "the reported conversation is shared with the admin". Each admin view is logged.
  - **Report screen in admin:** reason, evidence, both profiles, past reports/warnings of both, bad-word hits; actions: Dismiss, Warn (message to the user), Hide photo, Mute 24 h / 7 days, Ban; also act on the reporter if the report was false or they were the abusive one. Decision + reason saved; both sides get a short neutral notice.
  - Repeat-offender counter: 3 warnings → auto 7-day mute; admin can ban anytime.
- **Recommendation:** Do it soon after the design update (safety matters for women users); privacy policy line added in the same task.
- **Decision:**


## Game entry tokens, winner takes both (user, 2026-12-06)
Each player pays tokens to start a game, and the winner gets both stakes. You also note there are really two kinds of tokens: ones that can turn into real money (bought tokens, which women earn from) and ones that can't (free welcome, daily and win tokens).
- **Suggestion:** Yes, but ONLY with the non-cashable kind. Have two balances: **Coins** (bought, can count toward earnings) and **Bonus tokens** (free, never cash). Game stakes use Bonus tokens only, e.g. 1 each and the winner gets 2; a draw refunds both. Never let bought or cashable tokens be won or lost in a game: winning something worth real money in a game of skill or chance counts as real-money gaming, which Google Play restricts and India banned in 2025 (Online Gaming Act). That could get the app removed. Spending order: Bonus first, then Coins. Build it with the payment system (task 30), when the two balances are needed anyway.
- **Answer:**



## Admin list of new contacts, most active first (user, 2026-12-08)
The admin panel would show newly added contacts (who added whom, when), sorted with the most active people on top.
- **Suggestion:** Yes, but show **counts, not private details**. List each user who added contacts recently with: how many contacts they added (last 7 days), how active they are (messages/days active), and flags (many adds in a short time, many declined requests, reports). Sort by activity, with a filter for "suspicious" (spam-like adds). Don't show who the contacts are or their emails/phones by default; contact chats are promised as private and free, and the privacy policy would need a change. The admin can open one user's contact list only when that user has been reported. Build it with the admin stats dashboard (task 11).
- **Answer:**


## Same-gender friends: "Who can find and message me" (user, 2026-12-08)
Some women want to chat only with women, not unknown men; some men want only male friends (e.g. married). Today the app is men ↔ women only for strangers (task 20, pending), the profile says "Man looking for woman", and same-gender chat is planned only through the paid "Game chat" unlock (task 70, nobody earns). Earnings were made gender-neutral (task 78). Contacts (invited people) can already chat freely with anyone.
- **Suggestion:** Replace task 20's hard block with a **"Find friends: show me"** choice in Find friends settings: **Women / Men / Everyone** (one choice, can change any time), plus **"Who can message me"**: same choice. Matching is two-way: you only see people who would also accept you (a woman who picks "Women only" never appears to men and men can't message her). Default: opposite gender, as now. Money (updated after the user's note, 2026-12-08): **same-gender stranger chat uses the SAME price rules as all chat** (10 free messages a day, then tokens; calls, gifts and photos priced the same), so it works normally and nobody gets an unlimited free ride. Earnings follow the gender-neutral rule already approved (task 78), but **only for selfie-verified accounts**, so a fake account can't earn. Games free as planned. Opposite-gender chat keeps today's price list and earnings. Safety: same block/report/word filter; women-only users get a small "Women only" shield on their card so others know. This replaces task 20 and makes task 70 ("Game chat" unlock) unnecessary.
- **Answer:**
- **Fake women accounts (user, 2026-12-08):** a man could make a woman's account to get free chat with women. **Suggestion: "Verified women only" safe mode.** A woman who picks "Women only" can also turn on "Only verified women can message me". Getting the **Verified woman** badge needs a live selfie with a random pose (task 29 selfie, already planned) checked by the admin (first by the on-phone face check, then admin review in the admin panel) before it unlocks same-gender chat with women. Until verified, a new "woman" account can't message women-only users and appears only to people who chose "Everyone". Extra guards: gender is LOCKED after setup (users can't change it; a real mistake at sign-up is fixed only by the admin via Report a problem, after a selfie check); reports of "this is a man" put the account on hold for admin review; one account per phone number (task 15) stops making many fake accounts. With paid chat and earnings only for verified accounts, a fake account gains nothing.

## End-to-end encrypted chats (2026-12-14)
Today chats are stored readable in Firestore (owner/admin could read them). Idea: real end-to-end encryption, so only the two phones can read messages.
- **Suggestion:** Each phone makes a key pair (only the public key is uploaded); messages are locked on the sender's phone, unlocked on the receiver's. Reports send the reported messages to the admin. Key backup with a PIN for new phones. Word filter and phone/email masking (114/115) run on the phone before locking. After it ships: a small banner in each chat ("Messages are end-to-end encrypted. No one outside this chat, not even RadiusMeet, can read them.") and an update to the privacy policy and Play Data safety form. About 1 to 2 days; place after task 30.
- **Answer:**
