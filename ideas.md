# Ideas
For discussion only. Nothing here gets built until you approve it.
Only ideas still waiting on your decision are here. Approved ones move to `work_done.md` and the task queue in `resume_notes.md`; follow-up questions from your answers move to `questions.md`.
Format: idea, my suggestion, my recommendation, then your decision.
To approve, write **approved** (or your changes) after **Decision:**.

## 1. Automatic selfie check: the admin only sees risky ones
**Idea (yours):** the system checks each sign-up selfie by itself. Only risky ones go to the admin; the rest are approved automatically.

- **Suggestion (free, no paid face service, works on the phone):**
  1. **Live check:** the app asks for 2 random poses (e.g. "turn your head left", then "smile"). Free face detection on the phone (Google ML Kit / MediaPipe) confirms the poses happened live. This stops people holding up a photo or using a picture from the gallery.
  2. **Face match:** the phone compares the selfie face with the profile photos (free on-device face model) and gives a match score.
  3. **Risk score** from: the match score, the live check passing, more than one face or no face, the same face already on another account, a new phone or number, and reports.
     - **Low risk:** approved automatically, with a "Verified" badge.
     - **Medium:** "please try again" (up to 3 tries), then it goes to the admin.
     - **High risk** (no live face, face doesn't match the photos, face already used by another account): goes to the admin queue, and the account stays limited (can't chat) until you decide.
  4. The admin queue shows only the risky ones, with the reason ("face doesn't match the photos"), side-by-side images and Approve / Ask again / Ban buttons. The 2-day warning stays as approved before.
  5. The selfie is kept private (only you can see it), never shown on the profile.

  Limits: a free on-device check is less accurate than paid services. It can't reliably tell gender, and a very good fake can get through. Phone OTP (one account per number) and reports cover most of the rest. If fakes become a problem later, a paid face-match service can be added.
- **My recommendation:** approve. Free, on the phone; you only review risky selfies.
- **Decision:**

## 2. "Who viewed my profile" + special notifications as a Silver perk
**Idea (yours):** show users who looked at their profile and notify them. Give special notifications to Silver users, so people want to reach Silver.

- **Suggestion:**
  1. **Profile visits list** ("Who viewed you"): everyone sees the **number** of visits ("5 people viewed you today"). Who they were:
     - **Bronze (free):** blurred photos, with the latest visitor shown clearly once a day as a taste;
     - **Silver and above:** the full list with names and photos, and the time (only "today / yesterday", never exact location).
  2. **Notifications for everyone:** a new message, gift, missed call, or a match from the "Looking for" preferences (task 12).
  3. **Special notifications from Silver up:**
     - "Someone viewed your profile" (live, with who it was);
     - "A woman/man you chatted with or favourited is online now";
     - "A new profile matching your 'Looking for' joined near your age range".
     
     Gold/Diamond also get **"See first"**: they're told before others about new profiles.
  4. **Privacy and safety:**
     - each user can turn on **"Browse privately"** (visits aren't recorded). Free for women, so they never feel watched; for men it's a Gold perk;
     - women can turn off "notify others when I'm online" (default off, as approved);
     - blocked or reported users never appear in the list, and the list never shows someone's location;
     - limit: at most 5 special alerts a day (as in task 12).
  5. **"Matching person online" alerts for Silver (your addition):** e.g. a Silver man gets "A woman looking for **marriage** is online now" when one matches what he set in "Looking for".
     - **Safety first:** a woman is only included if **she has turned it on** ("Let serious members know when I'm online", off by default, as approved). Otherwise men could track when a particular woman is online, which feels unsafe and would push women away. Women leaving would hurt the app more than the extra Silver sales help.
     - **Group alerts are safer and still make men want Silver:** "3 women looking for marriage are online now · see them". He has to open Discover to see who. A named alert ("Priya is online") only goes out if she has chatted with him before or favourited him.
     - Women who turn it on can be shown as **"Open to chat now"**, so they get more attention, which is a reason for them to turn it on.
     - The 5-alerts-a-day limit applies; never an exact location.
     - The same works the other way: a Silver woman can get alerts for men looking for marriage.
  6. **How "Silver" works:** right now badges come from money spent in the last 30 days (Silver ≥ $5), not a package you buy. Simplest: say "Spend $5 this month to unlock Silver alerts" on the wallet page, so buying any pack unlocks it. A separate monthly "Silver plan" subscription could come later, but Play subscriptions need more setup.
- **My recommendation:** approve, with women-opt-in group alerts and "Spend $5 this month to unlock Silver" (no separate subscription for now).
- **Decision:**

## 3. Contact sharing in chat: allowed, with care (updated after your note)
**Idea (yours, updated):** don't block phone numbers or emails, since that can irritate users. Keep people in the app by making it worth staying, not by forcing them.

- **Suggestion:**
  1. **Allowed, with a gentle safety tip:** when someone types a number or email, show once: "Sharing your number? Only share with people you trust. In RadiusMeet your number stays private and calls are protected." Then it sends normally.
  2. **Women's safety:** a woman can turn on "Don't let new chats send me phone numbers" (her choice). Then a number from someone she hasn't chatted with much is hidden until she taps "Show".
  3. **Scam protection only:** an account that pastes the same number or link to many people in a short time is flagged to the admin (spam), not normal users.
  4. **Reasons to stay instead of rules:** women earn here (the strongest point); privacy ("your number is never shown"); cheaper calls with regular chat partners or a short free daily "hello" call; chat streak rewards; verified profiles, "Looking for: marriage" matching, badges and gifts.
  5. A couple who leaves to get married is a success story: ask them (optionally) for a testimonial.
- **My recommendation:** approve: sharing allowed with a one-time safety tip, women's "hide numbers from new chats" option, spam flagging only.
- **Decision:**

## 4. Fair rules for everyone, so users like the app (and the owner)
**Idea (yours):** everyone has the right to talk. Free users shouldn't feel locked out or hurt, and nobody should blame the owner. The rules must be clear and fair.

- **Suggestion:** "Free to be here, pay for extras". Paying gives more and faster, never basic dignity or safety.
  1. **Always free for everyone:**
     - sign-up, profile and Discover;
     - replying to anyone who messages you;
     - the daily free messages (girls 50, boys 10);
     - block/report, and all safety tools;
     - support, and a clear reason when something is refused.
  2. **Paid extras are bonuses, not walls:**
     - Silver alerts, "who viewed you" and badges only add things; free users never get worse service;
     - no "pay to unlock" on safety or on basic messages someone sent you;
     - never show free users as lesser (no "poor" labels; Bronze is a normal, neutral badge).
  3. **One clear "Fair use & rules" page** in the app (also in the Terms), written simply:
     - what's free and what's paid;
     - how badges, Star, earnings and refunds work;
     - what gets someone warned or banned;
     - how to appeal.
     
     The same wording is in the Play Store listing, so nobody feels tricked.
  4. **Fair handling:**
     - a warning before any ban (except clear scams or abuse), and every ban says why;
     - a simple **appeal** button;
     - automatic refunds when something fails (calls already do this);
     - no hidden fees, and prices are shown before paying.
  5. **Friendly owner touch:** a short "Message from the founder" on the About page (why you built it, safety first); polite wording in every limit message ("You've used today's free messages; they refresh tomorrow, or get more credits") instead of harsh walls.
  6. **Listen:** a "Suggest a feature" button. You see the most-asked ideas in the admin panel.
- **My recommendation:** approve. It's the base for every other rule; the "Fair use & rules" page should be ready before publishing.
- **Decision:**

## 5. Users love the owner who gave them this opportunity
**Idea (yours):** users should feel grateful to and fond of the app owner for giving them this chance to meet people and to earn.

- **Suggestion:** love comes from being **seen, helped and thanked**, not from asking for it. Show you care through small, real things:
  1. **A personal face (optional):**
     - a short "Message from the founder" on the About page: why you built RadiusMeet, and a promise ("Safety first, fair rules, real people");
     - a first-day welcome message from you in each new user's inbox (sent automatically, friendly, not salesy).
  2. **Celebrate users:**
     - "Thank you" milestones: first chat, 7-day streak, first earnings, first withdraw ("Congratulations on your first payout!");
     - a monthly small thank-you gift for active and kind users (good ratings, no reports): a few free credits or a free gift;
     - a festival greeting with a small free gift (Diwali, Eid, Christmas, New Year, based on the user's country).
  3. **Women's opportunity, told kindly:** a "My earnings journey" page showing what she has earned so far, and success stories (with permission): "RadiusMeet helped me pay my college fees". It's real proof of what the app gave her.
  4. **Couples' stories:** an optional "We met on RadiusMeet" page for couples who found friendship or marriage, with their permission.
  5. **Listen and reply:**
     - "Suggest a feature" (idea 4); when you build one, notify the people who asked ("You asked, we built it");
     - a monthly short "What's new" note from you.
  6. **Fair and generous moments:** refunds without arguing, an extra free day of messages after downtime ("Sorry for the trouble yesterday, here are 10 free messages").

  **What not to do:** no fake reviews, no forcing ratings in return for credits (Play forbids it), no self-praise like "thank the owner" pop-ups. A gentle "Enjoying RadiusMeet? Rate us" after a happy moment (like a good call) is allowed.
- **My recommendation:** approve the free parts first (founder message, welcome message, milestones, "You asked, we built it"); monthly/festival gifts later once there's income.
- **Decision:**

## 6. Star becomes a paid VIP subscription; the owner uses a normal profile
**Idea (yours):** remove Star from your own profile and chat as a normal Bronze user, to enjoy it like everyone else. Make ⭐ Star a high-access **paid** badge: chat, call and video anyone free of per-use cost, for a high price (e.g. $500) renewed monthly. Star users must not disturb others: reports should protect people. You're unsure whether to ban a high-paying Star user or just keep them away from the person who reported them.

- **Suggestion:**
  1. **You as a normal user:** yes, a good idea. Your personal profile is plain Bronze and pays like anyone (admin powers stay only in the admin panel, never visible in chat). Nobody can say the owner chats for free. This replaces the "hidden admin perk" and Star task 36.
  2. **Star = "VIP" monthly subscription through Google Play:** e.g. ₹/$ price you choose (the $500 idea; I'd suggest starting lower, like **$99/month**, and raising it if people buy). Google keeps 15%. It renews monthly and can be cancelled any time (Play rule).
     - **Includes:** unlimited messages, voice and video calls, all Silver/Gold alerts, shown first in Discover, gold ⭐ badge.
     - **Fair-use limit** so it can't be used to spam: e.g. at most 30 *new* people a day (existing chats unlimited).
  3. **Women still earn from Star users** (otherwise they would ignore Star users). Each Star subscription puts a share into the earnings of the women he actually chats or calls with, worked out by time/messages. This changes the earlier rule "chats with Star don't earn"; the policy page says how it works.
  4. **Reports never punish the person who reported.** Punishing reporters would make women afraid to report and is unfair. Instead, money buys access, never immunity:
     - **1 report** from someone: the Star user is **immediately and permanently hidden from that person and can't contact them again** (your "show as offline to him" idea, applied to the reporter's protection). The reporter stays fully normal.
     - **3 reports from different people within 30 days:** Star features are paused and the admin reviews (not an instant ban, because they pay a lot and reports can be unfair).
     - **Clear abuse** (threats, sexual harassment, scams, minors): banned, same as anyone. Refund of the unused part of the month as Play allows.
     - Every step is written on the "Fair use & rules" page (idea 4), so nobody can blame you: "Star gives access, not special treatment."
  5. **Why this is fair:** everyone can still say no. Women can turn on "Only chat with people I've replied to", which works against Star users too.
- **My recommendation:** approve: you use a normal Bronze profile; Star = Play VIP subscription starting at $99/month; women earn from Star chats; reports protect the reporter, never punish them.
- **Decision:**

## 7. Hide bad words in chat (#####)
**Idea (yours):** when someone uses bad words in chat, show them as `#####`.

- **Suggestion:** yes. It's free, done on the phone (and checked again on the server later), and keeps chats friendly without blocking people.
  1. **Word list:** English plus **Hindi/Hinglish** and common spellings tricks (`f*ck`, `f u c k`, numbers for letters). You can add words from the admin panel.
  2. **How it looks:** the bad word becomes `####`, the rest of the message is sent normally. The sender sees a small note once: "Some words were hidden to keep chats friendly."
  3. **Receiver's choice:** each user can turn on "Show hidden words" in settings (off by default), for adults who don't mind.
  4. **Repeat abuse:** someone who hits the filter many times a day (e.g. 10+) gets a polite warning; sexual or threatening messages to someone who didn't reply also show the receiver a "Report" button straight away. No automatic ban from the filter alone (it can make mistakes).
  5. Profile names and bios use the same filter, so bad words can't be shown on profiles.
  6. Written on the "Fair use & rules" page (idea 4).
- **My recommendation:** approve. Free and simple; English + Hindi/Hinglish list, receiver can choose to show words.
- **Decision:**
