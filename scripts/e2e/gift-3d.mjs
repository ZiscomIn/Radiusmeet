/**
 * Task 77 step A: e2e for the 3D gift assets + lazy viewer (/gift-demo).
 *   node scripts/e2e/gift-3d.mjs                      (starts its own dev server on a free port)
 *   E2E_BASE_URL=http://127.0.0.1:8080 node scripts/e2e/gift-3d.mjs
 * Checks: each gift's .glb/.webp is served and small; the popup renders a WebGL canvas with
 * non-blank pixels; three.js is not loaded before the popup opens; popup closes after its duration.
 * Screenshots: screenshots/e2e/gift3d-<id>.png
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";

const root = path.resolve(import.meta.dirname, "../..");
const shots = path.join(root, "screenshots/e2e");
fs.mkdirSync(shots, { recursive: true });
const GIFTS = ["rose-bouquet", "heart-balloon", "diamond-ring", "royal-crown"];

let server = null;
let base = process.env.E2E_BASE_URL;
if (!base) {
  const port = await new Promise((res, rej) => {
    const s = net.createServer(); s.on("error", rej);
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [path.join(root, "scripts/with-app-env.mjs"), "vite", "dev", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: root, stdio: "ignore", env: { ...process.env, PATH: `${path.join(root, "node_modules/.bin")}${path.delimiter}${process.env.PATH}`, VITE_CACHE_DIR: "node_modules/.vite-gift3d" } });
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(base)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
}

let failed = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"} ${m}`); if (!c) failed++; };

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const id of GIFTS) {
    const glb = await fetch(`${base}/gifts/${id}.glb`);
    const buf = Buffer.from(await glb.arrayBuffer());
    ok(glb.ok && buf.subarray(0, 4).toString() === "glTF" && buf.length < 450_000, `${id}.glb served as GLB (${buf.length} B)`);
    const thumb = await fetch(`${base}/gifts/${id}.webp`);
    const tb = Buffer.from(await thumb.arrayBuffer());
    ok(thumb.ok && tb.subarray(8, 12).toString() === "WEBP" && tb.length < 60_000, `${id}.webp served (${tb.length} B)`);
  }

  const page = await browser.newPage({ viewport: { width: 400, height: 760 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const scripts = [];
  page.on("request", (r) => { if (r.resourceType() === "script") scripts.push(r.url()); });
  await page.goto(`${base}/gift-demo?ms=30000`, { waitUntil: "networkidle", timeout: 120_000 });
  await page.getByTestId("gift-demo-rose-bouquet").waitFor({ timeout: 60_000 });
  ok(!scripts.some((u) => /gift-3d-scene|\/three[/@.]|three\.module/.test(u)), "three.js not loaded before a gift is shown");

  // Warm-up: the first popup compiles the three.js chunk on the dev server and can pass the 5 s
  // fallback (thumbnail shown instead: correct behaviour, but then no canvas to check).
  await page.getByTestId("gift-demo-royal-crown").click();
  await page.getByTestId("gift3d-popup").waitFor({ timeout: 10_000 });
  // Cold start (chunk compiling): the thumbnail may show first, but the 3D model must still replace it.
  const coldLoaded = await page.waitForFunction(() => document.querySelector("[data-testid=gift3d-host]")?.getAttribute("data-loaded") === "1", null, { timeout: 25_000 }).then(() => true, () => false);
  ok(coldLoaded, "cold first popup still switches from thumbnail to the 3D model");
  await page.getByTestId("gift3d-popup").waitFor({ state: "detached", timeout: 60_000 }).catch(() => {});
  ok(await page.getByTestId("gift3d-popup").count() === 0, "warm-up popup closed");

  for (const id of GIFTS) {
    const t0 = Date.now(); await page.getByTestId(`gift-demo-${id}`).click();
    await page.getByTestId("gift3d-popup").waitFor({ timeout: 10_000 });
    const loaded = await page.waitForFunction(() => document.querySelector("[data-testid=gift3d-host]")?.getAttribute("data-loaded") === "1", null, { timeout: 30_000 }).then(() => true, () => false);
    ok(loaded, `${id}: model loaded in popup`);
    const op = await page.evaluate(() => { const e = document.querySelector("[data-testid=gift3d-popup]"); return e ? Number(getComputedStyle(e).opacity) : 0; });
    ok(op > 0.5, `${id}: popup visible mid-show (opacity ${op}, t=${Date.now()-t0}ms, n=${await page.locator("[data-testid=gift3d-popup]").count()})`);
    // turntable + vivid colours, sampled right after load (swiftshader renders only a few fps)
    const snap = () => page.evaluate(() => {
      const c = document.querySelector("[data-testid=gift3d-canvas]");
      if (!c) return null;
      const t = document.createElement("canvas"); t.width = 32; t.height = 32;
      const g = t.getContext("2d"); g.drawImage(c, 0, 0, 32, 32);
      const d = g.getImageData(0, 0, 32, 32).data; let sat = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); sat += mx ? (mx - mn) / mx : 0; n++; }
      return { px: Array.from(d).join(","), sat: n ? sat / n : 0 };
    });
    const s1 = await snap(); await page.waitForTimeout(1200); const s2 = await snap();
    let diff = 0;
    if (s1 && s2) { const a = s1.px.split(","), b = s2.px.split(","); for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]); }
    ok(diff > 1000, `${id}: model turns on a turntable (pixel diff ${diff})`);
    const sat = Math.max(s1?.sat ?? 0, s2?.sat ?? 0); // first sample may still be mid pop-in
    ok(sat > 0.3, `${id}: rendered colours are vivid (mean saturation ${sat.toFixed(2)})`);
    let lit = 0;
    for (let tries = 0; tries < 8 && lit <= 200; tries++) {
    await page.waitForTimeout(500);
    lit = await page.evaluate(() => {
      const c = document.querySelector("[data-testid=gift3d-canvas]");
      if (!c) return document.querySelector("[data-testid=gift3d-fallback]") ? -1 : -2;
      const t = document.createElement("canvas"); t.width = 64; t.height = 64;
      const g = t.getContext("2d"); g.drawImage(c, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data; let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    });
    }
    ok(lit > 200, `${id}: canvas has drawn pixels (${lit}/4096)`);
    ok(!(await page.getByTestId("gift3d-fallback").isVisible().catch(() => false)), `${id}: thumbnail hidden once the 3D model shows`);
    await page.screenshot({ path: path.join(shots, `gift3d-${id}.png`) });
    const gone = await page.getByTestId("gift3d-popup").waitFor({ state: "detached", timeout: 60_000 }).then(() => true, () => false);
    ok(gone, `${id}: popup closes after its duration`);
  }
  ok(scripts.some((u) => /gift-3d-scene/.test(u)), "viewer chunk loaded lazily on demand");
  ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
} finally {
  await browser.close();
  server?.kill();
}
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
