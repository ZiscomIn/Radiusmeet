#!/usr/bin/env node
// Runs the full e2e suite against a backend-on dev server on :8083 (VITE_RADIUSMEET_BACKEND=on),
// then stops only that server. Extra args are passed to run-e2e.mjs (e.g. --only payment).
import { spawn, spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const PORT = 8083;
const BASE = `http://127.0.0.1:${PORT}`;
const bin = path.join(root, "node_modules", ".bin");
const env = { ...process.env, VITE_RADIUSMEET_BACKEND: "on", PATH: bin + path.delimiter + process.env.PATH };

const server = spawn(process.execPath, [path.join(root, "scripts/with-app-env.mjs"), "vite", "dev", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"],
  { cwd: root, env, stdio: ["ignore", "inherit", "inherit"] });
const stop = () => {
  if (server.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  else server.kill("SIGTERM");
};
process.on("SIGINT", () => { stop(); process.exit(130); });

let up = false;
for (let i = 0; i < 120 && !up && server.exitCode === null; i++) {
  try { up = (await fetch(BASE + "/")).status < 500; } catch {}
  if (!up) await new Promise((r) => setTimeout(r, 1000));
}
if (!up) { console.error("backend-on dev server did not start on " + BASE); stop(); process.exit(1); }

const run = spawnSync(process.execPath, [path.join(root, "scripts/e2e/run-e2e.mjs"), ...process.argv.slice(2)],
  { cwd: root, env: { ...env, E2E_BASE_URL: BASE }, stdio: "inherit" });
stop();
process.exit(run.status ?? 1);
