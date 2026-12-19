/**
 * Task 38: Terms of Service, Privacy policy and "Fair use & rules".
 * One source for the in-app pages (/terms, /privacy, /fair-use) and the static copies in
 * hosting/ (scripts/legal-pages.mjs). Keep this file free of imports so the script can load it.
 *
 * OWNER: replace every "[OWNER TO FILL: ...]" value in OWNER_DETAILS before publishing, then run
 * `npm run legal:pages` to refresh hosting/terms, hosting/privacy and hosting/fair-use.
 * Changing the meaning of the Terms? Bump TERMS_VERSION: everyone is asked to agree again.
 */

export const TERMS_VERSION = "2026-12-04";

export const OWNER_DETAILS = {
  grievanceName: "[OWNER TO FILL: grievance officer full name]",
  grievanceEmail: "[OWNER TO FILL: grievance email address]",
  grievanceAddress: "[OWNER TO FILL: postal address in India]",
  city: "[OWNER TO FILL: your city]",
} as const;

/** True while any owner detail is still a placeholder (shown as a warning to the admin). */
export function ownerDetailsMissing(): boolean {
  return Object.values(OWNER_DETAILS).some((v) => v.startsWith("[OWNER TO FILL"));
}

/** The user's own clause (2026-12-03), shown at sign-up and before the first purchase. */
export const AGREEMENT_CLAUSE =
  "By using RadiusMeet or buying any pack or subscription, you agree that all decisions by RadiusMeet (bans, refunds, moderation, disputes between users) are final. RadiusMeet is not responsible for any damage, harm, injury, or loss of money or property caused by other users, during chats, calls or meetings. You meet and talk to people at your own risk. If you don't agree, don't buy or use the app.";

/** Task 52 wording: shown before paying for a subscription and repeated here. */
export const SUBSCRIPTION_TERMS =
  "Renews every month. Cancel any time in Google Play; cancelling stops the next month's payment. The current month is already paid and is not refunded; your benefits stay until the month ends.";

export const REFUND_RULE =
  "Refund requests: we deduct the submission fee and the withdrawal/payment fee from any refund. A refund can never be more than what you paid minus those fees. If the fees are more than the refund, no refund is paid. Google Play can also refund a purchase under its own policy; that is decided by Google, outside the app.";

export const BLOCKED_CREDITS_RULE =
  "If your account is permanently blocked for breaking these rules, your unused credits are forfeited (not refunded) as a penalty.";

export type LegalSection = { h: string; p: string[] };
export type LegalDoc = { id: "terms" | "privacy" | "fair-use"; title: string; sections: LegalSection[] };

const g = OWNER_DETAILS;
const grievance: LegalSection = {
  h: "Grievance officer",
  p: [
    "Under the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021, you can contact our grievance officer about any complaint, including content or accounts you want removed:",
    `Name: ${g.grievanceName}. Email: ${g.grievanceEmail}. Address: ${g.grievanceAddress}.`,
    "We acknowledge a complaint within 24 hours and resolve it within 15 days. You can also use Support or Report inside the app.",
  ],
};

export const TERMS: LegalDoc = {
  id: "terms",
  title: "Terms of Service",
  sections: [
    {
      h: "Agreement",
      p: [
        `Version ${TERMS_VERSION}. These terms apply to everyone who uses RadiusMeet.`,
        AGREEMENT_CLAUSE,
        "You must be 18 or older. You are responsible for your account and for everything you post, send or say on chats and calls.",
      ],
    },
    {
      h: "Meeting people",
      p: [
        "Users are responsible for their own chats, calls and meetings. RadiusMeet does not check who people are beyond the in-app selfie check and cannot control what users do to each other.",
        "Meet only in public places, tell a friend where you are going, never send money to people you met in the app, and report anyone who makes you feel unsafe. In an emergency call 112.",
      ],
    },
    {
      h: "Credits, packs and subscriptions",
      p: [
        "Credits are bought through Google Play and can only be used inside RadiusMeet. They are not money, can't be exchanged for cash (except a woman's earnings under the Fair use & rules page) and can't be moved to another account.",
        `Monthly subscriptions: ${SUBSCRIPTION_TERMS}`,
        REFUND_RULE,
        BLOCKED_CREDITS_RULE,
      ],
    },
    {
      h: "Moderation",
      p: [
        "RadiusMeet may hide content, limit, ban or permanently block accounts that break the Fair use & rules page. Decisions by RadiusMeet on bans, refunds, moderation and disputes between users are final inside the app. This does not take away any right you have under Indian law.",
      ],
    },
    {
      h: "Limitation of liability",
      p: [
        "As far as the law allows, RadiusMeet is not liable for anything other users do, say or send, online or in person, or for indirect losses. If RadiusMeet is found liable for anything, the total is limited to the amount you paid to RadiusMeet in the last 3 months.",
        "The app is provided as it is; it may sometimes be unavailable, and features may change.",
      ],
    },
    {
      h: "Disputes",
      p: [
        "These terms are governed by the laws of India. Please contact Support or the grievance officer first. A dispute that can't be settled that way goes to arbitration under the Arbitration and Conciliation Act, 1996, with one arbitrator, in English, seated in " +
          `${g.city}. Subject to that, the courts of ${g.city} have jurisdiction.`,
      ],
    },
    grievance,
    {
      h: "Changes",
      p: [
        "If we change these terms in a meaningful way, the version above changes and the app asks you to agree again. If you don't agree, stop using the app.",
      ],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  id: "privacy",
  title: "Privacy policy",
  sections: [
    {
      h: "What we store",
      p: [
        "Account: your email address and password login, handled by Google Firebase Authentication (we never see your password).",
        "Profile (Google Firebase Firestore, readable by signed-in RadiusMeet users): name, age, gender, who you are looking for, bio, profile photos, hobbies, smoking/drinking choices, status, badges, when you were last active, and your area.",
        "Location: only a rounded area of about 1 km (a 6-character geohash cell) and your country are stored. Your exact position is used on your phone to work out that area and then dropped; it is never stored or shown. Distances to other people are shown rounded, and women can hide their distance.",
        "Area names: to turn your typed area or the rounded cell centre into a place name, the app asks OpenStreetMap's free Nominatim service. That request contains the area text or the rounded point, not your account.",
        "Wallet: your credit balance, earnings and a history of credit changes are kept on your phone and mirrored to Firestore so they are restored when you sign in again.",
        "Chats and calls: messages, photos and gifts you send are stored in Firestore for the two people in the chat. Voice and video calls go directly between the two phones (WebRTC); when a direct link isn't possible, an encrypted relay (TURN) server passes the call through without recording it. Call ratings and reports are stored for moderation.",
        "Selfie check: the live selfie you take at sign-up is visible only to you and the RadiusMeet admin, to stop fake profiles.",
        "Purchases: payments are handled by Google Play Billing. We receive the order ID, product and purchase token, never your card or UPI details.",
        "Agreements: when you tick \"I agree\", we store the date and the terms version.",
      ],
    },
    {
      h: "Why we use it",
      p: [
        "To show you to people nearby and them to you, to run chats, calls and credits, to prevent fraud and abuse, to answer support, and to meet legal duties. We don't sell your data and we don't show third-party ads.",
      ],
    },
    {
      h: "Who can see it",
      p: [
        "Other signed-in users see your profile and rounded area (not your email or phone). The admin can see reports, selfies and payment records to moderate the app. Our providers (Google Firebase, Google Play, OpenStreetMap Nominatim, the call relay service) process data only to run their part of the app.",
      ],
    },
    {
      h: "Your choices",
      p: [
        "You can edit your profile and area any time, hide your distance (women), block and report people, and ask us to delete your account and data through Support or the grievance officer. Some records (payments, reports, bans, agreements) may be kept as long as the law requires or to prevent abuse.",
      ],
    },
    grievance,
  ],
};

export const FAIR_USE: LegalDoc = {
  id: "fair-use",
  title: "Fair use & rules",
  sections: [
    {
      h: "Be real and respectful",
      p: [
        "One account per person, 18+, with your own real photos and a real selfie. RadiusMeet connects men and women.",
        "No harassment, threats, hate, nudity or sexual content, spam, scams, asking for money, selling, or sharing someone's private details. No under-18s, ever.",
        "Report anyone who breaks these rules. Reports and repeat offences can lead to hidden profiles, limits, bans or a permanent block, decided by RadiusMeet; these decisions are final inside the app.",
      ],
    },
    {
      h: "Credits and fees",
      p: [
        "The buy screen shows the Google Play price only. Of every purchase, Google Play keeps its service fee (15%) plus taxes such as GST; the rest is the platform's share.",
        "Women earn 10% of the platform's share of the credits men spend with them. Withdrawals are paid by hand (UPI in India, PayPal abroad) above the minimum shown on the earnings screen; any payout/transfer fee is deducted and shown before you confirm.",
        `Subscriptions: ${SUBSCRIPTION_TERMS}`,
        REFUND_RULE,
        BLOCKED_CREDITS_RULE,
      ],
    },
    {
      h: "Safety",
      p: [
        "You meet and talk to people at your own risk. Meet in public, keep chats in the app until you trust someone, never send money, and report problems. In an emergency call 112.",
      ],
    },
    grievance,
  ],
};

export const LEGAL_DOCS = { terms: TERMS, privacy: PRIVACY, "fair-use": FAIR_USE } as const;
