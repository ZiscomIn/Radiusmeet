#!/usr/bin/env node
// Runs the full e2e suite against a backend-on dev server on a free port, 8083 or next (VITE_RADIUSMEET_BACKEND=on),
// then stops only that server. Extra args are passed to run-e2e.mjs (e.g. --only payment).
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";
import net from "node:net";

const root = path.resolve(import.meta.dirname, "../..");
// Free port: E2E_BACKEND_PORT if set (fails clearly if busy), else 8083 or the next free one,
// so a stale server on the port is never tested by mistake.
const portFree = (p) => new Promise((res) => {
  const s = net.createServer().once("error", () => res(false)).once("listening", () => s.close(() => res(true)));
  s.listen(p, "127.0.0.1");
});
let PORT = Number(process.env.E2E_BACKEND_PORT || 0);
if (PORT) {
  if (!(await portFree(PORT))) { console.error(`port ${PORT} is busy (stale server?); stop it or pick another E2E_BACKEND_PORT`); process.exit(1); }
} else {
  for (PORT = 8083; PORT < 8183 && !(await portFree(PORT)); PORT++);
  if (PORT >= 8183) { console.error("no free port in 8083-8182"); process.exit(1); }
}
console.log(`backend-on dev server on :${PORT}`);
const BASE = `http://127.0.0.1:${PORT}`;
const bin = path.join(root, "node_modules", ".bin");
const env = { ...process.env, VITE_RADIUSMEET_BACKEND: "on", PATH: bin + path.delimiter + process.env.PATH };

// BUG-048: own Vite cache dir (no race with the :8080 dev server's optimiser), log why Vite
// exits, 3 good checks in a row (BUG-033), pre-warm the app modules, retry the start once.
env.VITE_CACHE_DIR = path.join("node_modules", ".vite-e2e-backend");
let server = null;
const stop = () => {
  if (!server || server.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill("SIGTERM");
};
process.on("SIGINT", () => { stop(); process.exit(130); });

async function start() {
  server = spawn(process.execPath, [path.join(root, "scripts/with-app-env.mjs"), "vite", "dev", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
    { cwd: root, env, stdio: ["ignore", "inherit", "inherit"] });
  server.on("exit", (code, signal) => console.error(`backend-on vite exited: code=${code} signal=${signal}`));
  let good = 0;
  for (let i = 0; i < 120 && good < 3 && server.exitCode === null; i++) {
    let ok = false;
    try { ok = (await fetch(BASE + "/login")).status < 500; } catch (e) { if (i % 10 === 9) console.error("backend-on waiting:", e?.cause?.code || e?.message); }
    good = ok ? good + 1 : 0;
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (good < 3) return false;
  for (const m of ["/src/lib/local-api.ts", "/src/lib/local-store.ts", "/src/lib/economy.ts", "/src/lib/billing.ts"]) {
    try { await fetch(BASE + m); } catch {}
  }
  await new Promise((r) => setTimeout(r, 2000));
  return server.exitCode === null;
}

let up = await start();
if (!up) { console.error("backend-on dev server not ready, retrying once"); stop(); await new Promise((r) => setTimeout(r, 2000)); up = await start(); }
if (!up) { console.error("backend-on dev server did not start on " + BASE); stop(); process.exit(1); }

const run = spawnSync(process.execPath, [path.join(root, "scripts/e2e/run-e2e.mjs"), ...process.argv.slice(2)],
  { cwd: root, env: { ...env, E2E_BASE_URL: BASE }, stdio: "inherit" });
stop();
process.exit(run.status ?? 1);
