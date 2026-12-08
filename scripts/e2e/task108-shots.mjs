// Task 108 screenshots: home, Discoverable off/on, Add-contact "Free chat" card.
// Usage: E2E_BASE_URL=http://127.0.0.1:8090 node scripts/e2e/task108-shots.mjs before|after
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const TAG = process.argv[2] || "after";
const OUT = path.resolve("assets-src/screens/task108");
fs.mkdirSync(OUT, { recursive: true });
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
page.setDefaultTimeout(120000);
const shot = async (name) => {
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, `${TAG}_${name}.png`) });
};
const setDisc = (on) =>
  page.evaluate(async (on) => {
    const api = await import("/src/lib/local-api.ts");
    await api.setDiscoverable({ data: { on } });
  }, on);
await page.goto(`${BASE}/login`);
await page.evaluate(async ({ pixel }) => {
  const store = await import("/src/lib/local-store.ts");
  const r = await store.localSignUp("shots108@t.io", "test1234");
  if (!r.ok) await store.localSignIn("shots108@t.io", "test1234");
  store.saveLocalProfile({
    displayName: "Asha", age: 27, gender: "woman", seeking: "men", bio: "Hi", photoData: pixel,
    photos: [pixel, pixel, pixel], email: "shots108@t.io", phone: "+10000000000", hobbies: [], smoke: "no", drink: "no",
    area: "Testville", lat: null, lng: null, searchRadiusKm: 50, discoverable: true,
  });
}, { pixel: PIXEL });
await setDisc(true);
await page.goto(`${BASE}/chats`);
await page.getByTestId("chats-tab-contacts").waitFor({ timeout: 120000 });
await shot("home");
await setDisc(false);
await page.reload();
await page.getByTestId("chats-tab-contacts").waitFor({ timeout: 120000 });
const tab2 = page.locator("[data-testid=chats-tab-find], [data-testid=chats-tab-meet]").first();
await tab2.click();
await shot("discoverable_off");
await setDisc(true);
await page.reload();
await page.locator("[data-testid=chats-tab-find], [data-testid=chats-tab-meet]").first().click();
await shot("discoverable_on");
await page.getByTestId("chats-tab-contacts").click();
await page.getByTestId("contact-query").scrollIntoViewIfNeeded();
await shot("add_contact");
await browser.close();
console.log("saved to", OUT);
