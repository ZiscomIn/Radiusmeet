// Task 110/111 screenshots: WhatsApp-style home + Add a contact sheet, light and dark.
// Usage: E2E_BASE_URL=http://127.0.0.1:8095 node scripts/e2e/home-wa-shots.mjs
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const OUT = path.resolve("assets-src/screens/home-wa");
fs.mkdirSync(OUT, { recursive: true });
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
await page.goto(`${BASE}/login`);
await page.evaluate(async ({ pixel }) => {
  const store = await import("/src/lib/local-store.ts");
  const api = await import("/src/lib/local-api.ts");
  const r = await store.localSignUp("shotswa@t.io", "test1234");
  if (!r.ok) await store.localSignIn("shotswa@t.io", "test1234");
  await api.saveProfile({ data: {
    displayName: "Asha", age: 27, gender: "woman", seeking: "men", bio: "Hi", photoData: null,
    photos: [pixel, pixel, pixel], email: "shotswa@t.io", phone: "+10000000001", hobbies: [], smoke: "no", drink: "no",
    area: "Testville", lat: null, lng: null, searchRadiusKm: 50, discoverable: true, rulesAccepted: true,
  } });
  await api.setDiscoverable({ data: { on: true } });
  const lines = ["Dinner soon?", "Ha, see you there", "Good morning!", "Let's play chess later"];
  for (const [i, p] of api.DUMMY_PROFILES.filter((d) => d.gender === "man").slice(0, 4).entries()) {
    const o = await api.openChat({ data: { peerId: p.id, peerKind: "sample" } });
    await api.sendMessage({ data: { conversationId: o.conversationId, body: lines[i] } });
    if (i % 2 === 1) store.setLocalUnread(o.conversationId, i + 1);
  }
}, { pixel: PIXEL });
for (const theme of ["light", "dark"]) {
  await page.evaluate((t) => localStorage.setItem("rm_theme", t), theme);
  await page.goto(`${BASE}/chats`);
  await page.getByTestId("contacts-tab").waitFor();
  const tab = page.getByTestId("chats-tab-contacts");
  if (await tab.count()) await tab.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, `home_${theme}.png`) });
  await page.getByTestId("home-fab").click();
  await page.getByTestId("contact-query").fill("nobody@example.com");
  await page.getByTestId("contact-add").click();
  await page.getByTestId("contact-invite").waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `add_contact_${theme}.png`) });
}
await browser.close();
console.log("saved to", OUT);
