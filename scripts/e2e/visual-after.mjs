// Visual review helper: after-screenshots of the screens touched by BUG-063..076 (dark + light, 390x844).
// Usage: node scripts/e2e/visual-after.mjs   (dev server on http://127.0.0.1:8080)
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
const OUT = path.resolve("screenshots/review/after");
fs.mkdirSync(OUT, { recursive: true });
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const browser = await chromium.launch();
for (const theme of ["dark", "light"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const shot = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, `${name}_${theme}.png`) });
  };
  await page.goto(`${BASE}/login`);
  await page.evaluate((t) => localStorage.setItem("rm_theme", t), theme);
  await page.reload();
  await shot("login");
  await page.goto(`${BASE}/terms`);
  await shot("terms");
  await page.evaluate(
    async ({ pixel, email }) => {
      const store = await import("/src/lib/local-store.ts");
      const r = await store.localSignUp(email, "test1234");
      if (!r.ok) await store.localSignIn(email, "test1234");
      store.saveLocalProfile({
        displayName: "Visual", age: 27, gender: "man", seeking: "everyone", bio: "Visual review", photoData: pixel,
        photos: [pixel, pixel, pixel], email, phone: "+10000000000", hobbies: [], smoke: "no", drink: "no",
        area: "Testville", lat: null, lng: null, searchRadiusKm: 50, isAdmin: true,
      });
    },
    { pixel: PIXEL, email: `visual-${theme}@t.io` },
  );
  await page.goto(`${BASE}/chats`);
  await shot("chats_empty");
  await page.goto(`${BASE}/discover`);
  await page.getByTestId("discover-card").waitFor({ timeout: 20000 });
  await shot("discover");
  await page.getByTestId("discover-next").click().catch(() => {});
  await shot("discover_next");
  await page.getByRole("button", { name: "Say hi" }).click();
  await page.waitForURL(/\/chats\//);
  await shot("chat_empty");
  await page.getByTestId("gift-open").click();
  await shot("chat_gift_picker");
  await page.getByRole("button", { name: "Cancel" }).first().click();
  await page.getByPlaceholder(/Message/).fill("This is a long message to check that the message box grows over a few lines instead of scrolling sideways and cutting off the start.");
  await shot("chat_typing");
  await page.getByTestId("game-start").click().catch(() => {});
  await page.getByTestId("game-cell-4").waitFor({ timeout: 8000 }).catch(() => {});
  await shot("chat_game");
  await page.goto(`${BASE}/chats`);
  await shot("chats_list");
  await page.goto(`${BASE}/wallet`);
  await shot("wallet");
  await page.goto(`${BASE}/me`);
  await shot("me");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot("me_bottom");
  await page.goto(`${BASE}/admin`);
  await shot("admin");
  await page.goto(`${BASE}/setup`);
  await shot("setup");
  await ctx.close();
}
await browser.close();
console.log("saved to", OUT);
