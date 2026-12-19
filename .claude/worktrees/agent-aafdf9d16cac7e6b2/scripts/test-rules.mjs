#!/usr/bin/env node
/**
 * `npm run test:rules`: start the Firestore emulator (firebase-tools, dev dependency) and run
 * scripts/rules/firestore-rules.spec.mjs against firestore.rules. Needs Java 11+.
 * Java is found from JAVA_HOME, then PATH, then common install folders (Windows).
 * Project id "demo-radiusmeet": the emulator never talks to the real Firebase project.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const isWin = process.platform === "win32";
const javaExe = isWin ? "java.exe" : "java";

function javaWorks(bin) {
  const r = spawnSync(bin, ["-version"], { encoding: "utf8" });
  return r.status === 0 ? `${r.stderr}${r.stdout}`.split("\n")[0] : null;
}

function findJavaHome() {
  if (process.env.JAVA_HOME && fs.existsSync(path.join(process.env.JAVA_HOME, "bin", javaExe))) {
    return process.env.JAVA_HOME;
  }
  if (javaWorks("java")) return null; // already on PATH
  const roots = isWin
    ? ["D:/Java", "C:/Java", "C:/Program Files/Java", "C:/Program Files/Eclipse Adoptium", "C:/Program Files/Microsoft"]
    : ["/usr/lib/jvm", "/Library/Java/JavaVirtualMachines"];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const dirs = fs.readdirSync(root).filter((d) => /jdk|jre|openjdk/i.test(d)).sort().reverse();
    for (const d of dirs) {
      for (const home of [path.join(root, d), path.join(root, d, "Contents", "Home")]) {
        if (fs.existsSync(path.join(home, "bin", javaExe))) return home;
      }
    }
  }
  return undefined;
}

const env = { ...process.env };
const home = findJavaHome();
if (home === undefined) {
  console.error("Java 11+ not found. Install a JDK (e.g. Temurin 17) or set JAVA_HOME, then re-run npm run test:rules.");
  process.exit(1);
}
if (home) {
  env.JAVA_HOME = home;
  // Windows names it "Path"; keep the one existing key.
  const key = Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  env[key] = `${path.join(home, "bin")}${path.delimiter}${env[key] ?? ""}`;
}
console.log(`Java: ${javaWorks(home ? path.join(home, "bin", javaExe) : "java")}`);

// Run firebase-tools' entry with this node (no shell: the project path may contain spaces).
const firebaseJs = path.resolve("node_modules", "firebase-tools", "lib", "bin", "firebase.js");
const inner = `node --test scripts/rules/firestore-rules.spec.mjs`;
const r = spawnSync(
  process.execPath,
  [firebaseJs, "emulators:exec", "--only", "firestore", "--project", "demo-radiusmeet", inner],
  { stdio: "inherit", env },
);
process.exit(r.status ?? 1);
