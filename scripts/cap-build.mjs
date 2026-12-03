// BUG-016: build the web app, give Capacitor an index.html, then sync Android.
// Usage: npm run cap:build
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const run = (cmd) => execSync(cmd, { stdio: "inherit" });
const webDir = path.resolve("dist/client");

run("npm run build");
const shell = path.join(webDir, "_shell.html");
if (!fs.existsSync(shell)) throw new Error(`${shell} not found after build`);
fs.copyFileSync(shell, path.join(webDir, "index.html"));
console.log("cap:build: copied _shell.html -> index.html");
run("npx cap sync android");
