# Questions & tasks for you

Things only you can do or decide. Tick them off (`[x]`) when done, or write your answer under the item.

## Tasks for you
- [ ] **PayPal API details (later, when you're ready):** a PayPal Business account (free), then Client ID + Secret from developer.paypal.com. Used to send payouts to girls abroad. Send them to me privately; never paste them into these files.
- [ ] **Play Console → Monetize → In-app products:** create 3 managed products with these exact IDs:
  `radiusmeet_credits_starter` (40 credits, $4.99), `radiusmeet_credits_plus` (120, $9.99), `radiusmeet_credits_night` (300, $19.99).
- [ ] **Play Console → License testing:** add your Gmail as a license tester, so you can make test purchases without being charged.
- [ ] Upload a build to the **Internal testing** track. Play Billing only works on an app installed from Play.
- [ ] On a real phone, check by hand: buy a pack, cancel a purchase, and a video call between 2 phones.

### Phone testing
- [ ] On the Redmi: Settings → Additional settings → Developer options → turn on **"USB debugging (Security settings)"** (MIUI asks you to sign in to a Mi account). This lets the tester tap buttons and Allow/Deny camera permission by itself. Otherwise, tap Allow on the camera dialog when the tester asks.

### Setup (free only)
- [ ] On this PC: `firebase login` (free). Then I deploy the security rules for you (the free Spark plan allows it). Without them, chats between real members show "Not delivered".
- [ ] Make yourself admin: sign up in the app with your admin email, then download a service-account key (Firebase → Project settings → Service accounts; keep it private, never in git) and I run the `set-admin` script.
- [ ] TURN server for calls on mobile data: free metered.ca account (no card). Send me the URL, username and password.
- [ ] Free **Brevo** account (brevo.com, no card, 300 emails/day) for email notifications. Later.
- [ ] Google Cloud: enable the **Google Play Android Developer API** (free) and give the server's service account access in Play Console → Users and permissions.

## Questions (please answer)
Only questions still waiting on you are here. Answered ones move to `resume_notes.md` as tasks.
Write your answer after **Answer:**.

1. **How does your other game take payments for free?** Most likely one of these:
   (a) it adds the coins **on the phone** right after Google Play says "paid", with no server check. That's free, but a hacker can fake purchases and give themselves coins;
   (b) it uses a free service like **RevenueCat** (free up to $2,500/month of revenue), which checks Play purchases for you, or Play's own "store page" in a game engine (Unity IAP etc.).
   - **Suggestion:** tell me the folder of the other game on this PC (or its name/engine) and I'll check exactly how it works and copy the free approach. For RadiusMeet I'd still check purchases somewhere, because tokens here are worth real money (girls withdraw them). The cheapest safe option is the free **Cloudflare Workers** plan (no card), which also keeps hackers from faking earnings.
   - **Answer:**

2. **Pack prices in India:** you said 40 tokens for $4.99 (about ₹450) is too much. Google Play lets you set a **separate price for each country**, so India can be cheaper without changing other countries.
   - **Suggestion:** India: 40 tokens ₹149, 120 tokens ₹349, 300 tokens ₹749. Other countries stay $4.99 / $9.99 / $19.99. Same tokens everywhere, only the price differs. No fake fee line; Google adds GST itself. Girls' 10% is worked out from what was actually paid (after Google's 15%), so earnings stay fair. OK, or do you want other ₹ prices?
   - **Answer:**

3. **Paying girls in India:** PayPal **doesn't allow payments between two Indian PayPal accounts** (it stopped domestic payments in India in 2021). So PayPal works only for girls in other countries.
   - **Suggestion:** for India, pay by **UPI** by hand from your phone using the "Ready to pay" list (free, instant); add an automatic UPI payout service later (Razorpay/Cashfree Payouts need a business KYC). PayPal Payouts for girls abroad. Safety against hackers: money is **never sent automatically**. Auto-approval only moves a request into "Ready to pay", and you press Pay. Each payout also needs a verified phone and email, a payout account that can't be changed within 7 days of a withdraw, and records that match.
   - **Answer:**
