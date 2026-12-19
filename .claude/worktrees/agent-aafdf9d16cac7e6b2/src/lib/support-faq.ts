/**
 * Task 32: free, rule-based support auto-reply (no AI service). Matches keywords in the user's
 * message and answers with the FAQ, plus "you'll get a reply within 7 days" so nobody waits in
 * silence while the admin is away.
 */
import { BATCH3 } from "@/lib/economy";

export const SUPPORT_REPLY_DAYS = 7;

type Topic = "payments" | "withdraw" | "verification" | "ban" | "other";

const FAQ: Array<{ topic: Topic; words: RegExp; answer: string }> = [
  {
    topic: "withdraw",
    words: /\b(withdraw\w*|payout|pay ?out|earning\w*|upi|paypal|bank|cash ?out|convert)\b/i,
    answer:
      `Withdraw: you earn ${Math.round(BATCH3.earningsShare * 100)}% of what men spend on you. The minimum withdraw is $${BATCH3.withdrawMinUsd}, paid by UPI, bank transfer (India) or PayPal. ` +
      "The admin checks each request against your records; if there is no answer within 7 days it is checked automatically and moved to the payment list. You can also turn earnings into tokens on the You page.",
  },
  {
    topic: "payments",
    words: /\b(pay\w*|purchas\w*|buy\w*|bought|token\w*|credit\w*|charged|refund\w*|google play|money)\b/i,
    answer:
      "Payments: tokens are bought through Google Play in the Android app. If you paid but the tokens did not arrive, keep the app open on Wi-Fi: the purchase is re-checked automatically and the tokens are added. Refunds for Play purchases go through Google Play. The refund rules (fees deducted) are on the Fair use & rules page, linked on the You page.",
  },
  {
    topic: "verification",
    words: /\b(verif\w*|selfie|email|otp|code|confirm\w*|photo|camera)\b/i,
    answer:
      "Verification: confirm your email with the link we sent (check spam), and take the live selfie with the front camera, following the pose shown. If you got a selfie warning, take a new selfie on the You page within 2 days.",
  },
  {
    topic: "ban",
    words: /\b(ban\w*|block\w*|report\w*|suspend\w*|hidden|disabled)\b/i,
    answer:
      "Bans and blocks: accounts are banned for breaking the rules or for not uploading a correct selfie after a warning. If you think this was a mistake, reply here with your account email and the admin will review it.",
  },
];

export function faqAutoReply(body: string): { topic: Topic; reply: string; short: string } {
  const hit = FAQ.find((f) => f.words.test(body));
  const wait = `A person will reply within ${SUPPORT_REPLY_DAYS} days.`;
  if (!hit) {
    return {
      topic: "other",
      reply: `Thanks, we got your message and opened a ticket. ${wait}`,
      short: wait,
    };
  }
  return { topic: hit.topic, reply: `${hit.answer}\n\n${wait}`, short: `Auto-answer sent (${hit.topic}). ${wait}` };
}
