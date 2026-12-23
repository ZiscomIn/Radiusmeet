# Work Done: RadiusMeet

New features only, mainly the ones you approved in `ideas.md` or `questions.md`.
- `[x]` = built and tested · `[ ]` = approved, not built yet
- Not here: bugs (`test.md`), ideas still under discussion (`ideas.md`), features the app already had before.

## Calls
- [x] Voice calls (paid): 3 credits to connect, 10/min
- [x] Connect fee refunded when nobody answers; "Cancelled" vs "No answer" in the chat
- [x] Real video/voice calls between two phones, with an accept/decline screen (needs the setup steps; not yet tried on two phones)
- [x] Call rating: 1–5 stars after a call; the admin sees low ratings

## Chat & safety
- [x] Report/block on every chat and call screen; reports go to the admin panel
- [x] User status: Available / Looking to chat / Busy / Away
- [x] Real online status (online people shown first)
- [x] Daily free messages: girls 50, boys 10 (on when the paywall switch is on); boys always pay for gifts; girls get 3 free gifts a day
- [x] Men ↔ women only (no woman↔woman or man↔man)
- [x] Reports → hidden from the reporters + admin notified with badge; ban button shows badge; block-from-certain-users
- [x] Radius search: 2 km … 100 km, my country, worldwide (private rounded location; worldwide/travel from Silver)
- [ ] Empty Discover: recently active women, wider search, "notify me when someone comes online"
- [ ] "Looking for" field (Marriage / Long-term friendship / Chat) + notification preferences (own time zone)
- [ ] Push notifications on the phone + email fallback (immediate / once per person / off, per type)

## Money
- [x] Girls can buy and spend tokens; a girl never pays to reply to a paying boy
- [ ] "Gift tokens" between phones (works on one device; hidden for real members until the free server)
- [x] Earnings (on the phone; server check comes later): girls earn 10% of what boys spend on them, boys earn 10% of what girls spend on them
- [x] Withdraw: breakdown for the admin, min $20, UPI/bank/PayPal, never sent automatically
- [x] Convert earnings to tokens at the buyer price
- [ ] Daily login reward (works without the backend; hidden in the live build until the free server): 2 credits/day for men, +5 for a 7-day streak
- [x] Badges: Bronze / Silver / Gold / Diamond + ⭐ Star (pack bonus only without the backend for now)
- [ ] ⭐ Star as a "Featured profile" (verified + highly rated; real users can earn it later)

## Sign-up & verification
- [x] "Forgot password?" on login (reset link by email)
- [ ] Phone number verification (SMS code)
- [x] Email verification; only one admin account
- [x] Selfie at sign-up; the admin reviews later, with a 2-day warning before auto-ban

## Admin
- [ ] New-user alerts + stats dashboard (joined today / 30 days / total, active today, men/women, revenue)
- [ ] Two admin profiles (Support + personal) with a quick switch; offline support handling
- [x] Automated support (FAQ bot, auto tickets) when the admin is away

## Approved ideas, batch 6 (2026-codex 12-03)
- [x] "Fair use & rules" page, with the refund rules (fees deducted, no refund if fees are higher)
- [x] Terms of Service + Privacy policy pages, "I agree" at sign-up and before the first purchase
- [ ] Automatic selfie check (free, on the phone; admin sees only risky ones)
- [ ] "Who viewed my profile" + Silver notification perks
- [ ] Contact sharing with a safety tip; women can hide numbers from new chats; spam flagging
- [ ] Founder/welcome messages, milestones, "Suggest a feature" / "You asked, we built it"
- [ ] ⭐ Star as a paid VIP subscription; the owner uses a normal Bronze profile
- [x] Bad-word filter (####)
- [ ] Meet-place invite (small fee; the other person agrees or declines)
- [x] Share profile link + QR code (install first, then opens the profile)

## Approved 2026-12-03 (evening)
- [x] Radius: default 20 km, search around current location or home area, start wide while the app is new
- [x] "Demo profile" labels + Founding member badge and welcome for the first 500 users
- [ ] Labelled "RadiusMeet Buddy 🤖" AI companion (later)
- [ ] ⭐ Star VIP at $499/month; the owner's profile is Star
- [ ] Monthly subscriptions: Gold Monthly, Diamond Monthly, Star VIP
- [x] Smaller app (R8) + purchases re-checked when the app reopens
- [x] Admin withdraw check: per-request breakdown from the server ledger with a mismatch warning
- [ ] 3D gifts from your models (rose, heart, ring, crown, lion, giant diamond…), bought with credits
- [x] 2-player games (tic-tac-toe, snakes and ladders, checkers, ludo, chess; 2D, task 54)
- [ ] Free games with opponent photo and free emoji reactions; typed chat uses credits
- [ ] App Check + anti-tamper: only the genuine Play app can use the database
- [ ] White rose gift (friendship) beside the red rose
- [ ] Upgrade abilities per badge; free accounts get limited games with strangers, tokens for more
- [ ] WhatsApp-like chat: free with direct contacts (phone/email), ticks, typing, replies, reactions, voice notes
- [ ] Invite to a game from inside a chat (some games token-only)
- [ ] Game invite share link (install → sign up → straight into the game)
- [ ] Social-media game challenge link with a waiting line
- [ ] Photos/videos sent phone to phone, not stored on the server
- [ ] "Report a problem / suggest" button on key pages
- [ ] Terms: may be updated any time; small "Terms updated" note
- [ ] "Meet new people" switch; Chats split into Contacts / New people tabs with their own badges; block contacts
- [ ] "About" line, separate public card with chat goals, step-in flow for Meet new people, fully hidden when off
- [ ] Automatic search area based on how many people are active nearby
- [ ] Game chat unlock + 1 free reply for each paid message
- [ ] Photo safety: no adult photos, one approved public photo, others only for contacts
- [ ] Under-18 accounts with parent consent (contacts only)
- [ ] Admin: clearer "check by hand" note on withdraw requests
- [ ] Safety tips for women: stay inside the app, block/report one tap away
- [ ] Nudity check on every shared photo/video, on the phone (blur, report, strikes)
- [x] Release 1: tic-tac-toe in any chat (f758875)
- [x] Release 1: four free 3D gifts (rose, heart balloon, ring, crown), 5 free a day, 3D popup (99f8cc9, 17db5e9)
- [ ] Release 1: women earn only from paid credits (not free ones)
- [ ] Release 1: smart share links (open app or Play Store) on Cloudflare Pages
- [ ] Release 1: "Stay safe" card (earnings line only for women in discoverable mode)
- [ ] After Release 1: server charges gifts and paid messages
- [x] Release 1: legal contact = Grievance Officer + in-app "Report a problem"; credit packs hidden while paywall is off (af44386)
- [x] Release 1: tap name/photo in chat to see their profile (area + distance only) (86e3ad5)
- [x] Release 1: main photo must show a real face; extra photos locked; adult photo check (62a8944)
- [ ] Release 1: chat screen toolbar (emoji, gift, game, balance) + open-chat tabs with new-message pulse
- [x] Terms: dispute/courts section removed (1d5f85f)
- [x] Sign-in works after a password reset; plain error messages; show/hide password (5203974)
- [x] Credit pack prices in local currency (₹ in India) (a2091c1, 5203974)
- [ ] Release 1: private mute per person with timer
- [ ] Release 1: app lock (fingerprint/face/PIN)
- [ ] Release 1: admin switch between admin and personal profile
- [ ] After Release 1: profile visibility choices + optional marriage details and partner preferences
- [x] Approximate location only (precise location removed for Play policy); game invite line in chat (5eb1807)
- [x] Stay signed in after restarting the app; a new install loads the saved profile (9c41752)
- [x] Free 3D gifts in demo chats too (695289d)
- [ ] Release 1: 3D tic-tac-toe board
- [ ] After Release 1: 3D chess, ludo, checkers, snakes & ladders
- [ ] Release 1: message and game-move sounds, vibrate, sound settings
- [ ] Release 1: admin can gift tokens with a note to the user
- [ ] Release 1: anyone who receives paid tokens earns 10% (not only women)
- [ ] Release 1: built-in bad-word list for many languages (no admin upkeep)
- [ ] Release 1: Play Store listing in 10 more languages
- [ ] First update: app in Hindi + 10 languages
- [x] Chat scrolls to newest message; setup needs only 1 photo (ae94a18)
- [ ] After publish: Light / Dark / System theme in Settings
- [x] 3–5 photos, extras hidden until revealed; message/game sounds + vibrate; privacy policy updated (c5285e5)
- [x] Release 1: delete my account in the app (Play requirement) (498cf46)
- [x] Location works on Android with approximate permission only (58f57e2)
- [ ] After publish: share hidden photos one by one in a chat
- [x] Meet: swipeable profile cards with arrows; 10 demo profiles while members are few (c21334c)
- [ ] After publish: optional chat hours on the profile card
- [x] Light/Dark/System themes, framed glass cards with 3D tilt, brighter buttons, rotating badges (9988d55)
- [x] Design polish: 3D badge models, glass buttons, lifted glass cards, warm light theme, tap-to-hide photos, sentence case (06c1dc3, e5224d4)
- [x] Change main photo with "Set as main"; add and delete photos on the You page
- [x] Free contacts: add by phone/email, free contact chats; "Meet new people" switch, new accounts start contacts-only (5be332c)
- [x] About line, chat goals, stranger card with age range only, gentle Meet new people invite after 3 days (84a28f8)
- [ ] Demo profiles show a mix of 3D badges (approved 2026-12-06)
- [ ] Find friends from phone contacts, voice notes, view-once photos, chat themes (task 58 step 2, approved)
- [ ] Invite phone contacts to RadiusMeet, WhatsApp-style (task 58 step 3, approved)
- [ ] 3D gifts at 1 token, token balance at top of chat (approved 2026-12-06)
- [ ] Early low token prices everywhere + 500 bonus welcome tokens (approved 2026-12-06)

- [x] WhatsApp-style home: free contact chats first, invite in the top menu, the stranger world only while Discoverable is on (task 108, approved 2026-12-06)
- [x] "Free chat" banner in Add a contact + "Find new people" tab name (with task 108, approved 2026-12-06)
- [ ] Free board games inside contact chats too (task 54, approved 2026-12-06)
- [ ] "How to play" rules guide in every game (task 54, approved 2026-12-06)
- [x] Home tab badges (Personal Chats / Explore) + "Discoverable" renamed "Find friends" (2026-12-08)
- [x] Free emoji reactions in all 5 games, shown over the board to both players (task 55, 2026-12-09)
- [x] WhatsApp-style Home page (task 110, approved 2026-12-10)
- [x] Invite someone not on RadiusMeet via share sheet (task 111, approved 2026-12-10)
- [ ] WhatsApp/Telegram-style chat screen, menus and "Personal Chats" tab (task 112, approved 2026-12-10)
- [x] 3D ludo with box-by-box walk (task 54b, approved 2026-12-10, ships in vc20)
- [x] Find-me-by-number/email ON by default (task 113, approved 2026-12-10)
- [ ] Contact details masked as *** in stranger chats (task 114, approved 2026-12-10)
- [ ] Bad words masked with warning in all chats (task 115, approved 2026-12-10)
- [x] Chats tab = contacts only, Wallet tab hidden when empty, 30 welcome tokens on first Explore Mode ON (vc20)
- [x] 10 free messages a day with unknown people, then tokens; contacts free; games never charged (vc20)
- [x] Light mode default + Dark mode switch (vc20)

## Personal welcome and Android notifications (vc21, 17-18 December 2026)

- [x] Added a personal welcome card to Home (Contacts). Eligible members can choose **Add friend & message** to open a free chat with Indrjeet or **No thanks** to dismiss it. No message is sent automatically. Explore Mode can stay off.
- [x] Added owner controls under **You > Personal welcome** to link the signed-in profile, show or hide the invitation and choose its audience. Support messages stay in Admin.
- [x] Added alerts for friend requests, accepted requests (including welcome connections) and messages from contacts. Unread counts remain visible when alerts are off.
- [x] Added **You > Friends and messages** on Android with **Always, even when closed**, **Only while the app is open** (default) and **Off**. Always requests permission and retries device registration if needed. Background alerts omit names and message text.

**Verification:** Welcome and contact rules passed emulator tests. Notification routing and registration retries passed simulations. The debug app launched on a Redmi Note 8 Pro and Firebase initialized.

**Pending live check:** Confirm the updated notification Worker is serving production traffic. With Always enabled and Android notifications allowed, send a message from a second contact while the receiving phone is locked and the app is in the background. Delivery and lock-screen privacy have not yet been verified on a real device.

See [implementation and test notes](chatgpt_changes.md).

## Google Play submission (19 December 2026)

- [x] Submitted RadiusMeet 2.0.0 (version code 21) to Google Play Console.

**Status:** In review, as reported by the owner. Approval and rollout are pending.

## Personal Chats and Explore (22 December 2026)

- [x] Added **Move to free chat** to the admin's personal profile. When someone starts a paid conversation, only the admin in that conversation can move it to Personal Chats for both people. Messages, gifts and audio and video calls become free for that pair. History stays intact, no announcement is sent and private contact details stay private. The updated Firestore rules still need publishing.
- [x] Renamed the Home tabs to **Personal Chats** and **Explore**. Updated the welcome, Explore Mode instructions, settings and privacy pages. Personal Chats stays available when Explore Mode is off.
- [x] Renamed **Find friends** (previously **Discoverable**) to **Explore Mode**. The Home switch shows or hides Explore. Turning it off makes you appear offline to people in Explore and leaves Personal Chats available.

## Signature 3D welcome gift (23 December 2026)

- [x] Added the illuminated welcome gate exclusively for the owner's linked chat profile. Preserved all original lettering, including the signature on the back. Recipients can replay the gift in chat. It stays out of the gift shop.
- [x] Verified the model, thumbnail and playback code in the signed 2.0.1 (version code 23) bundle and on the Redmi Note 8 Pro.

**Pending activation** — Automatic delivery to new friends passed a local simulation. The notification Worker still needs activation and a live two-account test.
