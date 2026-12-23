#!/usr/bin/env node
/**
 * RadiusMeet end-to-end tester.
 *
 * Without E2E_BASE_URL it starts its own fresh dev server on a free port (stopped after) in a real
 * Chromium with a FAKE camera + microphone, so video/audio calls can be exercised.
 *
 *   node scripts/e2e/run-e2e.mjs                 # all suites
 *   node scripts/e2e/run-e2e.mjs --only chat,payment
 *   E2E_BASE_URL=http://127.0.0.1:8080 E2E_HEADED=1 node scripts/e2e/run-e2e.mjs
 *
 * Suites: contacts, discoverable, presence, photos, privacy, dailyfree, walletsync, chatsync, auth, profile, discover, radius, chat, paywall, gifts, gifts3d, demo, founding, share, video, audio, webrtc, payment, paymentSignedOut, paymentReview, earnings, admin, deleteaccount, legal, wordfilter, ui
 * Output: console summary + screenshots/e2e/report.json + screenshots on failure.
 *
 * Safety: tests only touch this browser profile's localStorage (fresh per run). Profiles are
 * created with saveLocalProfile directly, so nothing is pushed to Firebase even if configured.
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";

// No E2E_BASE_URL: start our own fresh dev server on a free port and stop only that one (BUG-032).
let ownServer = null;
function stopOwnServer() {
  if (!ownServer || ownServer.exitCode !== null) return;
  if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(ownServer.pid), "/T", "/F"], { stdio: "ignore" });
  else ownServer.kill("SIGTERM");
}
async function startOwnServer() {
  const port = await new Promise((res, rej) => {
    const s = net.createServer();
    s.once("error", rej);
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => res(p)); });
  });
  const root = path.resolve(import.meta.dirname, "../..");
  const bin = path.join(root, "node_modules", ".bin");
  const url = `http://127.0.0.1:${port}`;
  ownServer = spawn(process.execPath, [path.join(root, "scripts/with-app-env.mjs"), "vite", "dev", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: root, env: { ...process.env, PATH: bin + path.delimiter + process.env.PATH }, stdio: ["ignore", "pipe", "inherit"] });
  ownServer.stdout.on("data", (d) => { if (process.env.E2E_SERVER_LOG) process.stdout.write(d); });
  process.on("exit", stopOwnServer);
  process.on("SIGINT", () => { stopOwnServer(); process.exit(130); });
  // BUG-033: Vite can answer once then restart (dep optimizing); need 3 good checks in a row or a 200 on /login.
  let good = 0;
  for (let i = 0; i < 120 && ownServer.exitCode === null; i++) {
    let ok = false, ready = false;
    try {
      const r = await fetch(url + "/login");
      ok = r.status < 500; ready = r.status === 200 && good >= 1;
    } catch {}
    good = ok ? good + 1 : 0;
    if (ready || good >= 3) { console.log(`e2e: own dev server on ${url}`); return url; }
    await new Promise((r) => setTimeout(r, 1000));
  }
  stopOwnServer();
  console.error("e2e: dev server did not start on " + url);
  process.exit(1);
}
const BASE = (process.env.E2E_BASE_URL || (await startOwnServer())).replace(/\/$/, "");
const OUT = path.resolve("screenshots/e2e");
fs.mkdirSync(OUT, { recursive: true });
const onlyArg = process.argv.find((a) => a.startsWith("--only"));
const ONLY = onlyArg
  ? (onlyArg.includes("=") ? onlyArg.split("=")[1] : process.argv[process.argv.indexOf(onlyArg) + 1])
      .split(",")
      .map((s) => s.trim())
  : null;

const results = [];
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ---------- helpers that run inside the page (Vite serves /src modules) ----------
async function inApp(page, fn, arg) {
  // BUG-046: a Vite reload can destroy the context; wait for the reload and retry (3 tries).
  for (let i = 0; ; i++) {
    try {
      return await inAppOnce(page, fn, arg);
    } catch (e) {
      if (i >= 2 || !/Execution context was destroyed|Failed to fetch dynamically imported module/.test(String(e?.message))) throw e;
      await page.waitForLoadState("load").catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
    }
  }
}

async function inAppOnce(page, fn, arg) {
  return page.evaluate(
    async ({ src, arg }) => {
      const api = await import("/src/lib/local-api.ts");
      const store = await import("/src/lib/local-store.ts");
      const economy = await import("/src/lib/economy.ts");
      const billing = await import("/src/lib/billing.ts");
      // eslint-disable-next-line no-new-func
      const f = new Function("ctx", `return (${src})(ctx);`);
      return f({ api, store, economy, billing, arg });
    },
    { src: fn.toString(), arg },
  );
}

async function freshUser(page, { email, gender = "man", seeking = "everyone", admin = false } = {}) {
  return inApp(
    page,
    async ({ store, arg }) => {
      const r = await store.localSignUp(arg.email, "test1234");
      if (!r.ok) await store.localSignIn(arg.email, "test1234");
      store.saveLocalProfile({
        displayName: arg.email.split("@")[0],
        age: 27,
        gender: arg.gender,
        seeking: arg.seeking,
        bio: "E2E test user",
        photoData: arg.pixel,
        photos: [arg.pixel, arg.pixel, arg.pixel],
        email: arg.email,
        phone: "+10000000000",
        hobbies: [],
        smoke: "no",
        drink: "no",
        area: "Testville",
        lat: null,
        lng: null,
        searchRadiusKm: 50,
        isAdmin: arg.admin,
      });
      return store.getSessionUserId();
    },
    { email, gender, seeking, admin, pixel: PIXEL },
  );
}

// Demo (sample) profiles disappear from Discover once real people are around (task 50), so take
// one straight from the list, of the opposite gender.
async function openSampleChat(page) {
  return inApp(page, async ({ api, store }) => {
    const want = store.getProfile()?.gender === "woman" ? "man" : "woman";
    const peer = api.DUMMY_PROFILES.find((p) => p.gender === want);
    const r = await api.openChat({ data: { peerId: peer.id, peerKind: "sample" } });
    return { conversationId: r.conversationId, peer };
  });
}

// A chat with a real member (unknown to this device, so it stays local without Firebase).
// Paid features (paid texts, unlocks, gifts, calls) are tested here: demo profiles are free only.
async function openMemberChat(page, tag = "m") {
  return inApp(page, async ({ api, arg }) => {
    const peerId = `${arg}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const r = await api.openChat({ data: { peerId, peerKind: "user" } });
    return { conversationId: r.conversationId, peerId };
  }, tag);
}

// Task 55: free emoji bar under any game board: pops for me, the demo bot reacts back, rate-limited, free.
async function checkReactions(page) {
  await page.getByTestId("game-react-bar").waitFor({ timeout: 10000 });
  const tokens = await inApp(page, async ({ store }) => store.getWallet().credits);
  await page.getByTestId("game-react-9").click();
  await page.locator("[data-testid=game-react-pop][data-by=me][data-emoji='🔥']").first().waitFor({ timeout: 3000 });
  assert(await page.getByTestId("game-react-bar").getAttribute("data-cooling") === "1", "reactions must be rate-limited");
  assert(await page.getByTestId("game-react-0").isDisabled(), "emoji buttons disabled while cooling down");
  await page.locator("[data-testid=game-react-pop][data-by=peer]").first().waitFor({ timeout: 5000 });
  await page.waitForFunction(() => document.querySelector("[data-testid=game-react-bar]")?.dataset.cooling === "0", null, { timeout: 5000 });
  assert(await inApp(page, async ({ store }) => store.getWallet().credits) === tokens, "reactions must be free");
}

// Task 54: shared UI flow for a board game against a demo bot + two same-device accounts.
// playTurn() makes one move for me (the board must be on my turn).
async function boardGameUi(page, kind, playTurn, afterReload) {
  await freshUser(page, { email: `bg${kind}@t.io` });
  const { conversationId, peer } = await openSampleChat(page);
  await page.goto(`${BASE}/chats/${conversationId}`);
  await page.getByTestId("game-start").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector("[data-testid=game-start]")?.disabled, null, { timeout: 10000 });
  await page.getByTestId("game-start").click();
  await page.getByTestId(`game-help-${kind}`).click();
  await page.getByTestId("game-rules").waitFor({ timeout: 5000 });
  assert((await page.getByTestId("game-rules").innerText()).length > 100, "How to play text missing");
  await page.getByTestId("game-rules-close").click();
  await page.getByTestId(`game-pick-${kind}`).click();
  await page.getByText("🎮 invited you to play").first().waitFor({ timeout: 10000 });
  const boardSel = page.getByTestId("bg-board");
  await boardSel.waitFor({ timeout: 10000 });
  assert(await boardSel.getAttribute("data-kind") === kind, "wrong game opened");
  { const nm = await page.getByTestId("bg-peer-name").innerText(); assert(nm.includes(peer.display_name), `board should show the opponent (${nm})`); }
  assert(await page.getByPlaceholder("Message").isVisible(), "chat strip must stay visible under the board");
  // How to play can be opened during the game.
  await page.getByTestId("bg-help").click();
  await page.getByTestId("game-rules").waitFor({ timeout: 5000 });
  await page.getByTestId("game-rules-close").click();
  await checkReactions(page);
  const turnIsMine = () => page.waitForFunction(() => {
    const b = document.querySelector("[data-testid=bg-board]");
    return !b || b.dataset.status !== "playing" || b.dataset.turn === "me";
  }, null, { timeout: 30000 });
  const movesNow = () => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0);
  // A few turns: my move, then the bot answers.
  for (let i = 0; i < 3; i++) {
    await turnIsMine();
    if (await boardSel.getAttribute("data-status") !== "playing") break;
    const before = await movesNow();
    await playTurn(i);
    await page.waitForFunction((b) => (Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0) > b, before, { timeout: 20000 });
  }
  const saved = await movesNow();
  assert(saved >= 3, `moves should be played and saved (${saved})`);
  await page.reload();
  await boardSel.waitFor({ timeout: 15000 });
  assert(await movesNow() >= saved, "game not kept after a reload");
  if (afterReload) await afterReload({ boardSel, turnIsMine, movesNow });
  await page.screenshot({ path: path.join(OUT, `boardgame-${kind}.png`) });
  // Contact game: no limit, a friendly reminder after 3 days.
  const age = async (contact) => page.evaluate(([c]) => {
    const all = JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}");
    const id = Object.keys(all)[0];
    all[id] = { ...all[id], contact: c, lastMoveAt: Date.now() - 3 * 24 * 3600_000 - 60_000 };
    localStorage.setItem("radiusmeet.boardgames.v1", JSON.stringify(all));
  }, [contact]);
  if ((await boardSel.getAttribute("data-status")) === "playing") {
    await turnIsMine();
    await age(true);
    await page.reload();
    await page.getByTestId("bg-reminder").waitFor({ timeout: 15000 });
    assert(await boardSel.getAttribute("data-status") === "playing", "contact game must not end after 3 days");
    // Stranger game: 3 days without a move -> draw.
    await age(false);
    await page.reload();
    await page.waitForFunction(() => document.querySelector("[data-testid=bg-board]")?.dataset.status === "draw", null, { timeout: 15000 });
    assert(/3 days/.test(await page.getByTestId("bg-status").innerText()), "draw reason should be shown");
  }
  // Rematch, then give up (the bot wins), then close deletes the game.
  await page.getByTestId("bg-rematch").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=bg-board]")?.dataset.status === "playing", null, { timeout: 10000 });
  assert(await movesNow() === 0, "rematch should start a fresh board");
  await page.getByTestId("bg-resign").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=bg-board]")?.dataset.status === "won", null, { timeout: 5000 });
  assert(/wins/.test(await page.getByTestId("bg-status").innerText()), "giving up: the other player wins");
  const tokens = await inApp(page, async ({ store }) => store.getWallet().credits);
  await page.getByTestId("bg-close").click();
  await boardSel.waitFor({ state: "detached", timeout: 5000 });
  assert(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}")).length) === 0, "closing must delete the game and its moves");
  assert(await inApp(page, async ({ store }) => store.getWallet().credits) === tokens, "games must not change tokens");

  // Two accounts on one device: A invites, B sees the card (with How to play) and accepts.
  const A = await freshUser(page, { email: `bg${kind}a@t.io` });
  const B = await freshUser(page, { email: `bg${kind}b@t.io`, gender: "woman" });
  await inApp(page, async ({ store, arg }) => { store.localSignOut(); await store.localSignIn(arg, "test1234"); }, `bg${kind}a@t.io`);
  const convA = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, B);
  await page.goto(`${BASE}/chats/${convA}`);
  await page.getByTestId("game-start").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector("[data-testid=game-start]")?.disabled, null, { timeout: 10000 });
  await page.getByTestId("game-start").click();
  await page.getByTestId(`game-pick-${kind}`).click();
  await page.getByTestId("bg-waiting").waitFor({ timeout: 5000 });
  await inApp(page, async ({ store, arg }) => { store.localSignOut(); await store.localSignIn(arg, "test1234"); }, `bg${kind}b@t.io`);
  const convB = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, A);
  await page.goto(`${BASE}/chats/${convB}`);
  await page.getByTestId("bg-invite").waitFor({ timeout: 15000 });
  assert(await page.getByTestId("bg-invite").getAttribute("data-kind") === kind, "invite card shows the game");
  await page.getByTestId("bg-invite-help").click();
  await page.getByTestId("game-rules").waitFor({ timeout: 5000 });
  await page.getByTestId("game-rules-close").click();
  await page.getByTestId("bg-accept").click();
  await boardSel.waitFor({ timeout: 5000 });
  assert(await boardSel.getAttribute("data-turn") === "peer", "the inviter moves first");
}

// ---------- suites ----------
const suites = {

  // Task 7d + 13: real online status from lastActiveAt, and the user status picker.
  async presence(page) {
    const A = await freshUser(page, { email: "presA@t.io", gender: "woman" });
    const B = await freshUser(page, { email: "presB@t.io" });
    const r = await inApp(page, async ({ api, store, arg }) => {
      const pres = await import("/src/lib/presence.ts");
      const out = {};
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      raw.profiles[arg.A].lastActiveAt = Date.now() - pres.PRESENCE.onlineWindowMs - 1000;
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      const d1 = await api.listDiscover();
      out.staleA = d1.people.find((p) => p.id === arg.A);
      // A's heartbeat 1 min ago -> online
      raw.profiles[arg.A].lastActiveAt = Date.now() - 60_000;
      raw.profiles[arg.A].status = "looking";
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      const d2 = await api.listDiscover();
      out.freshA = d2.people.find((p) => p.id === arg.A);
      out.firstIsOnline = d2.people[0]?.online;
      const { conversationId } = await api.openChat({ data: { peerId: arg.A, peerKind: "user" } });
      out.chatPeer = (await api.getChat({ data: { conversationId } })).peer;
      out.inbox = (await api.listInbox()).conversations.find((c) => c.id === conversationId);
      // My own heartbeat + status
      await api.heartbeatPresence();
      out.myLast = store.getProfile().lastActiveAt;
      out.bad = await api.setMyStatus({ data: { status: "nope" } });
      out.set = await api.setMyStatus({ data: { status: "busy" } });
      out.me = (await api.getMe()).profile.status;
      // A profile edit must keep status + lastActiveAt
      const p = store.getProfile();
      store.saveLocalProfile({ ...p, bio: "edited" });
      out.afterEdit = store.getProfile().status;
      out.helpers = [
        pres.isOnlineAt(Date.now() - 1000),
        pres.isOnlineAt(Date.now() - pres.PRESENCE.onlineWindowMs - 1),
        pres.isOnlineAt(undefined),
      ];
      return out;
    }, { A, B });
    assert(r.staleA && r.staleA.online === false, "member with an old lastActiveAt should be offline");
    assert(r.freshA && r.freshA.online === true, "member active 1 min ago should be online");
    assert(r.freshA.status === "looking", "Discover should carry the member's status");
    assert(r.firstIsOnline === true, "online people should come first in Discover");
    assert(r.chatPeer.online === true && r.chatPeer.status === "looking", "chat header should show member online + status");
    assert(r.inbox && r.inbox.peer_online === true, "inbox should show member online");
    assert(Math.abs(Date.now() - r.myLast) < 60_000, "heartbeat should set my lastActiveAt");
    assert(!r.bad.ok && r.set.ok && r.me === "busy", "setMyStatus validation / save failed");
    assert(r.afterEdit === "busy", "editing the profile dropped the status");
    assert(r.helpers.join() === "true,false,false", "isOnlineAt window wrong");

    // UI: status picker on the profile page, status chip in Discover
    await page.goto(`${BASE}/me`);
    await page.getByTestId("status-picker").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Looking to chat" }).click();
    await page.locator('[data-status="looking"][aria-pressed="true"]').waitFor({ timeout: 10000 });
    assert((await inApp(page, async ({ store }) => store.getProfile().status)) === "looking", "picker did not save status");
    await freshUser(page, { email: "presA@t.io", gender: "woman" });
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("discover-status").first().waitFor({ timeout: 15000 });
    const chip = await page.getByTestId("discover-status").first().innerText();
    assert(/looking to chat|available|busy|away/i.test(chip), `Discover status chip wrong (got "${chip}")`);
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("request.resource.data.lastActiveAt is int"), "rules: lastActiveAt must be an int");
    assert(rules.includes("['available', 'looking', 'busy', 'away']"), "rules: status must be one of the 4 values");
  },

  // Task 16: free messages reset daily (women 50 / men 10, all chats together) with the paywall ON;
  // unlimited with it OFF. Gifts (task 106): free with the paywall OFF, everyone pays with it ON.
  async freechat(page) {
    await freshUser(page, { email: "freechat@t.io", gender: "man" });
    const result = await inApp(page, async ({ api, store }) => {
      const row = { lastBody: "hello", lastAt: new Date().toISOString(), unread: 1 };
      const id = store.applyRemoteConversation("peer-one", row);
      const other = store.applyRemoteConversation("peer-two", row);
      store.applyRemoteConversation("peer-one", { ...row, freeChat: true });
      const before = store.getWallet().credits;
      const left = store.freeSendsLeft();
      for (let i = 0; i < 25; i++) {
        if (!(await api.sendMessage({ data: { conversationId: id, body: "hello " + i } })).ok) throw Error("send failed");
      }
      const inbox = (await api.listInbox()).conversations;
      return {
        free: inbox.find(c => c.id === id).contact,
        other: inbox.find(c => c.id === other).contact,
        private: !store.isContactConversation(id),
        unchanged: before === store.getWallet().credits && left === store.freeSendsLeft(),
      };
    });
    assert(result.free && !result.other && result.private && result.unchanged, JSON.stringify(result));
  },
  async dailyfree(page) {
    const run = async (email, gender) => {
      await freshUser(page, { email, gender });
      return inApp(page, async ({ api, store, economy }) => {
        const E = economy.ECONOMY;
        const limit = economy.freeMessagesPerDayFor(store.getProfile().gender);
        const convs = [];
        for (let i = 0; i < 3; i++) {
          const peerId = `df-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;
          convs.push((await api.openChat({ data: { peerId, peerKind: "user" } })).conversationId);
        }
        // Task 107: the welcome bonus is given on the first getMe after sign-up.
        await api.getMe();
        const w0 = store.getWallet();
        const out = { limit, paywall: economy.isChatPaywallEnabled(), bonus0: w0.bonusCredits, me: (await api.getMe()).wallet };
        let ok = 0;
        for (let i = 0; i < limit; i++) {
          if ((await api.sendMessage({ data: { conversationId: convs[i % convs.length], body: "d" + i } })).ok) ok++;
        }
        out.ok = ok;
        out.leftAfter = store.freeSendsLeft();
        out.over = await api.sendMessage({ data: { conversationId: convs[0], body: "over" } });
        out.chatWallet = (await api.getChat({ data: { conversationId: convs[1] } })).wallet;
        // Next day: move today's messages to yesterday -> the free count is back.
        const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
        const y = new Date(Date.now() - 86_400_000).toISOString();
        for (const m of raw.messages) if (convs.includes(m.conversationId)) m.createdAt = y;
        localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
        out.leftNextDay = store.freeSendsLeft();
        out.nextDay = await api.sendMessage({ data: { conversationId: convs[0], body: "new day" } });
        // Gifts
        const gid = economy.GIFT_PRESETS[0].id;
        const credits0 = store.getWallet().credits;
        out.gifts = [];
        for (let i = 0; i < 2; i++) {
          out.gifts.push(await api.sendGift({ data: { conversationId: convs[2], giftId: gid } }));
        }
        out.giftSpent = credits0 - store.getWallet().credits;
        return out;
      });
    };
    const E = await inApp(page, async ({ economy }) => ({ ...economy.ECONOMY, flag: economy.CHAT_PAYWALL_ENABLED, packs: economy.TOKEN_PACKS_ENABLED, packsOn: economy.isTokenPacksEnabled() }));
    // Task 110e: the chat paywall is ON; token packs stay hidden until task 30.
    assert(E.flag, "task 110e: the chat paywall switch must be ON");
    assert(!E.packs && !E.packsOn, "task 110e: token packs must stay hidden (TOKEN_PACKS_ENABLED off)");
    // Task 107: low early prices, always on: 10 free messages a day for everyone, then 1 token each;
    // regular gifts 1 token. New accounts start with the welcome bonus tokens.
    for (const [email, gender] of [["dfM@t.io", "man"], ["dfW@t.io", "woman"]]) {
      const r = await run(email, gender);
      const want = E.freeMessagesPerDayMen;
      assert(r.limit === want && E.freeMessagesPerDayWomen === want, `${gender}: ${want} free messages a day expected, got ${r.limit}`);
      assert(r.ok === want, `${gender}: all ${want} free messages should send (sent ${r.ok})`);
      assert(r.bonus0 === E.welcomeBonusCredits && r.me.bonus_credits === E.welcomeBonusCredits, `${gender}: ${E.welcomeBonusCredits} welcome bonus tokens expected (got ${r.bonus0})`);
      assert(r.leftAfter === 0, `${gender}: free messages left should be 0 after the daily quota`);
      assert(r.over.ok, `${gender}: message after the quota should be paid from the welcome bonus`);
      assert(r.chatWallet.free_sends_left === 0 && r.chatWallet.free_sends_per_day === want, `${gender}: other chats should share the same daily count`);
      assert(r.leftNextDay === want && r.nextDay.ok, `${gender}: free messages should reset the next day (left ${r.leftNextDay})`);
      assert(r.gifts.every((g) => g.ok && !g.free), `${gender}: regular gifts must be paid`);
      assert(r.giftSpent === 2 * E.sendGiftCredits && E.sendGiftCredits === 1, `${gender}: gift spend wrong (${r.giftSpent})`);
    }
    // With 0 tokens a message after the quota hits the paywall.
    await freshUser(page, { email: "dfZero@t.io", gender: "man" });
    const zero = await inApp(page, async ({ api, store }) => {
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      const w = raw.wallets[store.getSessionUserId()];
      w.credits = 0; w.bonusCredits = 0;
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      const { conversationId } = await api.openChat({ data: { peerId: `dfz-${Date.now()}`, peerKind: "user" } });
      await api.sendGameInviteLine({ data: { conversationId } });
      const freeAfterInvite = store.freeSendsLeft() === store.freeMessagesPerDay();
      for (let i = 0; i < store.freeMessagesPerDay(); i++) await api.sendMessage({ data: { conversationId, body: "z" + i } });
      const over = await api.sendMessage({ data: { conversationId, body: "over" } });
      // Task 110e (legal): games never touch tokens or free messages. Full game vs an unknown member
      // with the paywall ON, 0 tokens and 0 free messages left.
      const me = store.getSessionUserId();
      const peer = store.getConversation(conversationId).peerId;
      const out = { over, invites: [], freeAfterInvite, conversationId };
      for (let i = 0; i < 3; i++) out.invites.push((await api.sendGameInviteLine({ data: { conversationId } })).ok);
      const t = await import("/src/lib/tictactoe.ts");
      const gid = t.gameIdFor(me, peer);
      await t.localGameStore.transact(gid, () => ({ ...t.newInvite(me, peer), status: "playing" }));
      for (const [u, c] of [[me, 0], [peer, 3], [me, 1], [peer, 4], [me, 2]]) {
        await t.localGameStore.transact(gid, (g) => { const n = t.applyMove(g, u, c); return typeof n === "string" ? undefined : n; });
      }
      out.ttt = JSON.parse(localStorage.getItem("radiusmeet.games.v1"))[gid]?.status;
      await t.localGameStore.remove(gid);
      const bg = await import("/src/lib/boardgames/index.ts");
      const def = bg.gameDef("snakes");
      const bid = bg.gameIdFor(me, peer);
      await bg.localBoardStore.transact(bid, () => ({ ...bg.newInvite(def, me, peer, false), status: "playing" }));
      for (let i = 0; i < 6; i++) {
        await bg.localBoardStore.transact(bid, (g) => {
          const n = bg.applyBoardMove(def, g, g.turn, { roll: bg.rollDie() });
          return typeof n === "string" ? undefined : n;
        });
      }
      await bg.localBoardStore.transact(bid, (g) => bg.resign(g, me) ?? g);
      out.snakes = JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1"))[bid]?.status;
      await bg.localBoardStore.transact(bid, () => null);
      const gr = await import("/src/lib/game-reactions.ts");
      await gr.localReactionStore.send([me, peer].sort().join("_"), me, "👍");
      const w2 = store.getWallet();
      out.credits = w2.credits; out.freeLeft = store.freeSendsLeft(); out.hasPlan = w2.hasPlan;
      out.stillPaywall = await api.sendMessage({ data: { conversationId, body: "after game" } });
      return out;
    });
    assert(!zero.over.ok && zero.over.reason === "paywall", "0 tokens: message after the daily quota should hit the paywall");
    assert(zero.freeAfterInvite, "a game invite line must not use a free message");
    assert(zero.invites.every(Boolean), "game invites must work with the paywall on, 0 tokens and 0 free messages");
    assert(zero.ttt === "won" && zero.snakes === "won", `games must play to the end with 0 tokens (ttt ${zero.ttt}, snakes ${zero.snakes})`);
    assert(zero.credits === 0 && zero.freeLeft === 0, `games must not touch tokens or free messages (credits ${zero.credits}, free ${zero.freeLeft})`);
    assert(!zero.stillPaywall.ok, "invite lines must not have used free messages or given tokens");
    // Task 110e: out of free messages and tokens, packs hidden: the banner, no "Buy Starter" link.
    await page.goto(`${BASE}/chats/${zero.conversationId}`);
    const banner = page.getByTestId("free-used-up");
    await banner.waitFor({ timeout: 15000 });
    const bt = await banner.innerText();
    assert(bt.includes("Today's free messages are used up (10 a day, back at midnight)") && !/Starter/.test(bt), `used-up banner wrong: ${bt}`);
    await page.getByPlaceholder(/Message/).fill("one more");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await page.waitForTimeout(800);
    assert(page.url().includes("/chats/"), "out of tokens with packs hidden: must stay in the chat, not go to the wallet");
  },

  // BUG-037: the wallet is mirrored to Firestore (here an in-memory server in the test process,
  // shared by two browser contexts = two phones). Buy -> clear storage -> sign in -> balance back;
  // two phones spending at once don't fork; offline changes are pushed later; never below 0.
  async walletsync(page) {
    const server = { docs: {}, rows: {}, puts: 0 };
    const browser = page.context().browser();
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page2 = await ctx2.newPage();
    for (const c of [page.context(), ctx2]) {
      await c.exposeFunction("__wsGet", (uid) => server.docs[uid] ?? null);
      await c.exposeFunction("__wsPut", (uid, expect, d, rows) => {
        const cur = server.docs[uid];
        if ((cur?.version ?? 0) !== expect || d.version !== expect + 1) return false;
        const r = (server.rows[uid] ??= {});
        if (rows.some((x) => r[x.id])) return "row-exists";
        const v = rows.find((x) => x.id === `v${d.version}`);
        if (!v || v.data.credits !== d.credits - (cur?.credits ?? 0) || d.credits < 0) return "bad";
        // Like firestore.rules: more creditsPurchased needs a new p_ row (BUG-039: p_legacy_ only on create).
        if (d.creditsPurchased > (cur?.creditsPurchased ?? 0)) {
          const legacy = rows.some((x) => x.id.startsWith("p_legacy_"));
          if (legacy && cur) return "legacy-on-update";
          if (legacy) {
            const lp = !d.lastPurchase?.startsWith("p_legacy_") && rows.find((x) => x.id === d.lastPurchase);
            const lr = rows.find((x) => x.id.startsWith("p_legacy_"));
            if (lr.data.credits !== d.creditsPurchased - (lp ? lp.data.credits : 0)) return "legacy-mismatch";
          }
          if (!legacy && !(d.lastPurchase?.startsWith("p_") && rows.some((x) => x.id === d.lastPurchase))) return "no-purchase-row";
          // BUG-041: the rise equals the lastPurchase row's credits.
          const lpRow = !legacy && rows.find((x) => x.id === d.lastPurchase);
          if (lpRow && lpRow.data.credits !== d.creditsPurchased - (cur?.creditsPurchased ?? 0)) return "purchase-mismatch";
        }
        for (const x of rows) r[x.id] = x.data;
        server.docs[uid] = d;
        server.puts++;
        return true;
      });
    }
    await page2.goto(`${BASE}/login`);
    await page2.waitForLoadState("networkidle").catch(() => {});
    const install = async (p) => inApp(p, async ({ api }) => {
      window.__wsUid = "uidW";
      api.__setWalletRemoteImpl({
        myUid: async () => window.__wsUid,
        async commit(uid, plan) {
          if (window.__wsOffline) throw new Error("offline");
          for (let i = 0; i < 8; i++) {
            const cur = await window.__wsGet(uid);
            const { write, rows } = plan(cur);
            if (!write) return cur;
            const ok = await window.__wsPut(uid, cur?.version ?? 0, write, rows);
            if (ok === true) return write;
            if (ok !== false) throw new Error("server refused: " + ok);
          }
          throw new Error("conflict");
        },
      });
    });
    const W = (p) => inApp(p, async ({ store }) => store.getWallet().credits);
    const sync = (p, pull = true) => inApp(p, async ({ api, arg }) => api.syncWalletNow({ pull: arg }), pull);
    try {
      await install(page);
      await freshUser(page, { email: "ws@t.io" });
      const bought = await inApp(page, async ({ api, store }) => {
        await api.noteWalletPurchase({ token: "tok/ws1", productId: "starter", credits: 100 });
        store.addCredits(100);
        await api.syncWalletNow();
        return { credits: store.getWallet().credits, row: api.purchaseRowId("tok/ws1") };
      });
      assert(bought.credits === 100, `bought ${bought.credits}`);
      assert(server.docs.uidW?.credits === 100 && server.docs.uidW.creditsPurchased === 100, `server ${JSON.stringify(server.docs.uidW)}`);
      assert(server.rows.uidW[bought.row]?.type === "purchase", "purchase ledger row keyed by the token");
      const rowsAfterBuy = Object.keys(server.rows.uidW).length;

      // Clear all app data, sign in again (new local account slot): the server copy comes back.
      const back = await inApp(page, async ({ store }) => { localStorage.clear(); return store.getWallet().credits; });
      assert(back === 0, "storage cleared");
      await install(page);
      await freshUser(page, { email: "ws@t.io" });
      assert(await sync(page), "sync after sign-in");
      assert((await W(page)) === 100, `balance after clear + sign in: ${await W(page)}`);
      assert(Object.keys(server.rows.uidW).length === rowsAfterBuy, "fresh device must not re-record the purchase");

      // BUG-038: fresh device (cleared data), remote offline so the pull fails, buy, back online:
      // the purchase is added on top of the server copy, one p_ row, consumed only after commit.
      await inApp(page, async () => { localStorage.clear(); });
      await install(page);
      await inApp(page, async () => { window.__wsOffline = true; });
      await freshUser(page, { email: "ws@t.io" });
      const fb = await inApp(page, async ({ api, store }) => {
        window.__consumed = [];
        window.RadiusMeetBilling = { ...(window.RadiusMeetBilling ?? {}), consume: async (t) => { window.__consumed.push(t); } };
        const pulled = await api.syncWalletNow({ pull: true });
        await api.noteWalletPurchase({ token: "tok/ws2", productId: "starter", credits: 50 });
        store.addCredits(50);
        const offlineOk = await api.syncWalletNow();
        const consumedOffline = window.__consumed.length;
        window.__wsOffline = false;
        const onlineOk = await api.syncWalletNow();
        await new Promise((r) => setTimeout(r, 50));
        return { pulled, offlineOk, consumedOffline, onlineOk, consumed: window.__consumed, credits: store.getWallet().credits, row: api.purchaseRowId("tok/ws2") };
      });
      assert(!fb.pulled && !fb.offlineOk, `offline sync must not report success ${JSON.stringify(fb)}`);
      assert(fb.consumedOffline === 0, "must not consume before the p_ row is committed");
      assert(fb.onlineOk && fb.credits === 150, `fresh-device purchase kept: ${JSON.stringify(fb)}`);
      assert(server.docs.uidW.credits === 150 && server.docs.uidW.creditsPurchased === 150, `server ${JSON.stringify(server.docs.uidW)}`);
      assert(Object.keys(server.rows.uidW).filter((k) => k === fb.row).length === 1 && server.rows.uidW[fb.row].credits === 50, "one p_ row");
      assert(fb.consumed.length === 1 && fb.consumed[0] === "tok/ws2", `consumed once after commit: ${fb.consumed}`);
      await inApp(page, async ({ store }) => store.spendCredits(50));
      assert(await sync(page), "sync back to 100");
      assert(server.docs.uidW.credits === 100, `server back to 100: ${server.docs.uidW.credits}`);

      // BUG-041: two purchases pending at once land one per version, each rise == its row.
      const two = await inApp(page, async ({ api, store }) => {
        window.__wsOffline = true;
        window.__consumed = [];
        await api.noteWalletPurchase({ token: "tok/ws3", productId: "starter", credits: 30 });
        store.addCredits(30);
        await api.noteWalletPurchase({ token: "tok/ws4", productId: "starter", credits: 20 });
        store.addCredits(20);
        await api.syncWalletNow();
        window.__wsOffline = false;
        const ok = await api.syncWalletNow();
        await new Promise((r) => setTimeout(r, 50));
        const s = store.getWalletSyncSnapshot().vals;
        return { ok, credits: s.credits, purchased: s.creditsPurchased, consumed: window.__consumed, r3: api.purchaseRowId("tok/ws3"), r4: api.purchaseRowId("tok/ws4") };
      });
      assert(two.ok && two.credits === 150 && two.purchased === 200, `two pending purchases ${JSON.stringify(two)}`);
      assert(server.docs.uidW.credits === 150 && server.docs.uidW.creditsPurchased === 200, `server after two ${JSON.stringify(server.docs.uidW)}`);
      const r3 = server.rows.uidW[two.r3], r4 = server.rows.uidW[two.r4];
      assert(r3?.credits === 30 && r4?.credits === 20 && r3.version !== r4.version, `one purchase per version ${JSON.stringify({ r3, r4 })}`);
      assert(two.consumed.length === 2, `both consumed after commit: ${two.consumed}`);
      await inApp(page, async ({ store }) => store.spendCredits(50));
      assert(await sync(page), "sync back to 100 after two");
      assert(server.docs.uidW.credits === 100, `server back to 100: ${server.docs.uidW.credits}`);

      // Phone 2 signs in to the same account.
      await install(page2);
      await freshUser(page2, { email: "ws@t.io" });
      assert(await sync(page2), "phone 2 sync");
      assert((await W(page2)) === 100, `phone 2 balance ${await W(page2)}`);

      // Both spend before either syncs: 10 on phone 1, 20 on phone 2 -> 70 everywhere.
      const spend = (p, n) => inApp(p, async ({ store, arg }) => store.spendCredits(arg).ok, n);
      await inApp(page, async () => { window.__wsOffline = true; });
      await inApp(page2, async () => { window.__wsOffline = true; });
      assert((await spend(page, 10)) && (await spend(page2, 20)), "spends");
      await inApp(page, async () => { window.__wsOffline = false; });
      await inApp(page2, async () => { window.__wsOffline = false; });
      assert((await sync(page)) && (await sync(page2)) && (await sync(page)), "sync after offline");
      assert(server.docs.uidW.credits === 70, `server after two phones: ${server.docs.uidW.credits}`);
      assert((await W(page)) === 70 && (await W(page2)) === 70, `phones ${await W(page)} / ${await W(page2)}`);

      // Both spend everything offline: the server stays at 0, never negative.
      await inApp(page, async () => { window.__wsOffline = true; });
      await inApp(page2, async () => { window.__wsOffline = true; });
      assert((await spend(page, 70)) && (await spend(page2, 70)), "spend all");
      await inApp(page, async () => { window.__wsOffline = false; });
      await inApp(page2, async () => { window.__wsOffline = false; });
      await sync(page); await sync(page2); await sync(page);
      assert(server.docs.uidW.credits === 0 && (await W(page)) === 0 && (await W(page2)) === 0, `never negative: ${server.docs.uidW.credits}`);
      for (const [id, row] of Object.entries(server.rows.uidW)) {
        if (id.startsWith("v")) assert(row.type === "delta" && `v${row.version}` === id, `ledger row ${id}`);
      }

      // Earnings from another phone's spend (Firestore spendLedger) are not counted twice.
      const earn = await inApp(page, async ({ store }) => {
        const before = store.getWalletSyncSnapshot().vals.earningsBase;
        store.applyRemoteEarning({ id: "sp-x", spenderUid: "uidM", kind: "gift", tokens: 50, share: 5, createdAt: Date.now() });
        const s = store.getWalletSyncSnapshot();
        return { before, base: s.vals.earningsBase, earnings: s.earnings };
      });
      assert(earn.base === earn.before && earn.earnings === earn.before + 5, `earnings split ${JSON.stringify(earn)}`);

      // BUG-039: account with credits bought before the mirror existed (no p_ rows here): first
      // sync creates the wallet with one p_legacy_<uid> row, and it is never written again.
      await inApp(page, async () => { localStorage.clear(); window.__wsUid = "uidL"; });
      await install(page);
      await inApp(page, async () => { window.__wsUid = "uidL"; });
      await freshUser(page, { email: "legacy@t.io" });
      const lg = await inApp(page, async ({ api, store }) => {
        store.addCredits(40);
        const first = await api.syncWalletNow();
        store.spendCredits(5);
        const second = await api.syncWalletNow();
        return { first, second, credits: store.getWallet().credits };
      });
      assert(lg.first && lg.second, `pre-mirror account first sync ${JSON.stringify(lg)}`);
      assert(server.docs.uidL?.creditsPurchased === 40 && server.docs.uidL.credits === lg.credits, `legacy server ${JSON.stringify(server.docs.uidL)}`);
      assert(server.rows.uidL.p_legacy_uidL?.credits === 40 && server.rows.uidL.p_legacy_uidL.version === 1, `legacy row ${JSON.stringify(server.rows.uidL)}`);
      assert(Object.keys(server.rows.uidL).filter((k) => k.startsWith("p_")).length === 1, "one legacy row only");
      await inApp(page, async () => { window.__wsUid = "uidW"; });

      // Not signed in to Firebase: nothing is sent.
      const puts = server.puts;
      await inApp(page, async ({ store }) => { window.__wsUid = null; store.addCredits(5); });
      assert(!(await sync(page)), "no sync when signed out of Firebase");
      assert(server.puts === puts, "signed-out change must stay local");
    } finally {
      for (const p of [page, page2]) await inApp(p, async ({ api }) => api.__setWalletRemoteImpl(null)).catch(() => {});
      await ctx2.close();
    }
  },

  // BUG-017: real-member chat goes through the Firestore layer (here an in-memory mock with the
  // same interface), reaches the other account, shows gifts to the receiver, tracks unread.
  // Firestore rules can't run without the emulator (not installed), so they are checked statically.
  async chatsync(page) {
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    const conv = rules.slice(rules.indexOf("Real chat between members (BUG-017)"));
    for (const [needle, why] of [
      ["request.auth.uid in resource.data.members", "read must be members only"],
      ["request.resource.data.senderUid == request.auth.uid", "sender must be the signed-in user"],
      ["blocks/$(m[0])/blocked/$(m[1])", "must refuse when blocked (one way)"],
      ["blocks/$(m[1])/blocked/$(m[0])", "must refuse when blocked (other way)"],
      ["request.resource.data.body.size() <= 2000", "message size cap"],
      ["allow update, delete: if false;", "messages must not be editable"],
      ["convId == d.members[0] + '_' + d.members[1]", "conversation id must be the sorted pair"],
    ]) assert(conv.includes(needle), `firestore.rules: ${why}`);

    const A = await freshUser(page, { email: "sa@t.io" });
    const B = await freshUser(page, { email: "sb@t.io", gender: "woman" });
    const r = await inApp(
      page,
      async ({ store, api, arg }) => {
        // Same module instance local-api uses (a direct import can be a 2nd copy after HMR).
        const rc = api;
        // In-memory "Firestore" shared by both accounts; `who` = uid of the signed-in device.
        const fsm = { convs: {}, msgs: {}, inboxW: [], msgW: [], sends: 0, who: null };
        const uidOf = { [arg.A]: "uidA", [arg.B]: "uidB" };
        const fire = () => {
          for (const w of fsm.inboxW) {
            w.cb(Object.values(fsm.convs).filter((c) => c.members.includes(w.me)).map((c) => ({
              peerUid: c.members.find((m) => m !== w.me), lastBody: c.lastBody,
              lastAt: new Date(c.lastAt).toISOString(), unread: c.unread[w.me] ?? 0,
            })));
          }
          for (const w of fsm.msgW) w.cb((fsm.msgs[w.id] ?? []).slice());
        };
        let seq = 0;
        rc.__setRemoteChatImpl({
          myUid: async () => fsm.who,
          newMessageId: () => `m${++seq}`,
          async send(me, peer, m) {
            fsm.sends++;
            const id = rc.conversationIdFor(me, peer);
            const c = (fsm.convs[id] ??= { members: [me, peer].sort(), unread: {} });
            c.lastBody = m.kind === "gift" ? "🎁 Gift" : m.body; c.lastAt = Date.now();
            c.unread[peer] = (c.unread[peer] ?? 0) + 1; c.unread[me] = 0;
            (fsm.msgs[id] ??= []).push({ remoteId: m.id, senderUid: me, body: m.body, kind: m.kind, payload: m.payload, createdAt: new Date().toISOString() });
            fire();
          },
          async markRead(me, peer) { const c = fsm.convs[rc.conversationIdFor(me, peer)]; if (c) c.unread[me] = 0; },
          watchInbox(me, cb) { const w = { me, cb }; fsm.inboxW.push(w); fire(); return () => fsm.inboxW.splice(fsm.inboxW.indexOf(w), 1); },
          watchMessages(me, peer, cb) { const w = { id: rc.conversationIdFor(me, peer), cb }; fsm.msgW.push(w); fire(); return () => fsm.msgW.splice(fsm.msgW.indexOf(w), 1); },
        });
        const out = {};
        try {
          // Phone 1: A (uidA) writes to member uidB and sends a gift.
          await store.localSignIn("sa@t.io", "test1234"); fsm.who = uidOf[arg.A];
          store.addCredits(50);
          const open = await api.openChat({ data: { peerId: "uidB", peerKind: "user" } });
          out.send = await api.sendMessage({ data: { conversationId: open.conversationId, body: "hi from A" } });
          out.gift = await api.sendGift({ data: { conversationId: open.conversationId, giftId: arg.giftId } });
          out.aMsgs = store.getMessages(open.conversationId);
          out.remoteSends = fsm.sends;
          // Sample peers never touch Firestore.
          const sp = api.DUMMY_PROFILES.find((p) => p.gender === "woman");
          const so = await api.openChat({ data: { peerId: sp.id, peerKind: "sample" } });
          await api.sendMessage({ data: { conversationId: so.conversationId, body: "sample hi" } });
          out.sendsAfterSample = fsm.sends;

          // Phone 2: B (uidB) gets it through the inbox + chat listeners.
          store.localSignOut();
          await store.localSignIn("sb@t.io", "test1234"); fsm.who = uidOf[arg.B];
          let changed = 0;
          const stopInbox = api.watchRemoteInbox(() => changed++);
          await new Promise((res) => setTimeout(res, 50));
          const inbox = await api.listInbox();
          out.bInbox = inbox.conversations.map((c) => ({ peer: c.peer_id, unread: c.unread, last: c.last_body, online: c.peer_online }));
          const bConv = inbox.conversations.find((c) => c.peer_id === "uidA");
          const stopChat = api.watchRemoteChat(bConv.id, () => changed++);
          await new Promise((res) => setTimeout(res, 50));
          const chat = await api.getChat({ data: { conversationId: bConv.id } });
          out.bMsgs = chat.messages.map((m) => ({ sender: m.sender, kind: m.kind, body: m.body, locked: m.locked }));
          out.bUnreadAfter = (await api.listInbox()).conversations.find((c) => c.id === bConv.id).unread;
          out.remoteUnreadB = fsm.convs["uidA_uidB"].unread.uidB;
          // Echo of own message is not duplicated.
          await api.sendMessage({ data: { conversationId: bConv.id, body: "hi back" } });
          out.bMineCount = store.getMessages(bConv.id).filter((m) => m.body === "hi back").length;
          out.changed = changed;
          stopChat(); stopInbox();
        } finally {
          rc.__setRemoteChatImpl(null);
        }
        return out;
      },
      { A, B, giftId: (await inApp(page, async ({ economy }) => economy.GIFT_PRESETS[0].id)) },
    );
    assert(r.send.ok && r.gift.ok, `send/gift failed ${JSON.stringify([r.send, r.gift])}`);
    assert(r.remoteSends === 2, `member message + gift should go to Firestore (got ${r.remoteSends})`);
    assert(r.aMsgs.every((m) => m.remoteId), "sent messages should carry the Firestore id");
    assert(r.sendsAfterSample === 2, "sample chat must stay local");
    const row = r.bInbox.find((c) => c.peer === "uidA");
    assert(row && row.unread === 2 && row.last === "New message — unlock to read", `receiver inbox wrong ${JSON.stringify(r.bInbox)}`);
    assert(row.online === false, "member with no recent lastActiveAt must show offline (task 7d), not faked online");
    assert(r.bMsgs.length === 2 && r.bMsgs.every((m) => m.sender === "peer"), `receiver messages wrong ${JSON.stringify(r.bMsgs)}`);
    assert(r.bMsgs.some((m) => m.kind === "gift" && !m.locked), "gift must show for the receiver");
    assert(r.bUnreadAfter === 0 && r.remoteUnreadB === 0, "opening the chat should mark it read");
    assert(r.bMineCount === 1, "own message duplicated by listener echo");
  },
  async auth(page) {
    const r = await inApp(page, async ({ store }) => {
      const out = {};
      out.badPw = await store.localSignUp("x@t.io", "12");
      out.signup = await store.localSignUp("auth@t.io", "test1234");
      out.dup = await store.localSignUp("auth@t.io", "test1234");
      store.localSignOut();
      out.afterOut = store.getSessionUserId();
      out.wrong = await store.localSignIn("auth@t.io", "nope");
      out.right = await store.localSignIn("auth@t.io", "test1234");
      out.session = store.getSessionUserId();
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      out.stored = raw.accounts["auth@t.io"];
      // Legacy plain-text account must still sign in and be migrated.
      raw.accounts["legacy@t.io"] = { userId: "legacy-uid", email: "legacy@t.io", password: "oldpass1" };
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      store.localSignOut();
      out.legacyWrong = await store.localSignIn("legacy@t.io", "nope");
      out.legacy = await store.localSignIn("legacy@t.io", "oldpass1");
      out.legacyStored = JSON.parse(localStorage.getItem("radiusmeet.local.v2")).accounts["legacy@t.io"];
      store.localSignOut();
      out.legacyAgain = await store.localSignIn("legacy@t.io", "oldpass1");
      // BUG-052: password reset online -> device copy adopts the new password (email case/space ignored).
      store.localSignOut();
      out.adopt = await store.localAdoptPassword(" Auth@T.io ", "newpass99");
      out.adoptSession = store.getSessionUserId();
      store.localSignOut();
      out.adoptOld = await store.localSignIn("auth@t.io", "test1234");
      out.adoptNew = await store.localSignIn("auth@t.io", "newpass99");
      out.adoptMissing = await store.localAdoptPassword("nobody@t.io", "x1234");
      return out;
    });
    assert(r.adopt && r.adoptSession && !r.adoptOld.ok && r.adoptNew.ok && !r.adoptMissing, "BUG-052: adopt new password after reset failed");
    const fe = await inApp(page, async ({ api }) => [
      api.friendlyAuthError({ code: "auth/invalid-credential", message: "Firebase: Error (auth/invalid-credential)." }, "x"),
      api.friendlyAuthError({ code: "auth/too-many-requests" }, "x"),
      api.friendlyAuthError({ code: "auth/network-request-failed" }, "x"),
      api.friendlyAuthError(new Error("Firebase: Error (auth/odd-thing)."), "fallback"),
    ]);
    assert(/^Wrong email or password/.test(fe[0]) && /Too many tries/.test(fe[1]) && /No internet/.test(fe[2]) && fe[3] === "fallback", `BUG-052: friendly auth errors wrong: ${JSON.stringify(fe)}`);
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.local.v2"); });
    await page.goto(`${BASE}/login`);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const pw = page.getByTestId("login-password");
    await pw.fill("secret12");
    assert((await pw.getAttribute("type")) === "password", "password should start hidden");
    await page.getByTestId("password-toggle").click();
    assert((await pw.getAttribute("type")) === "text", "BUG-052: eye icon should show the password");
    await page.getByTestId("password-toggle").click();
    assert((await pw.getAttribute("type")) === "password", "BUG-052: eye icon should hide the password again");
    assert(!r.badPw.ok, "short password should be rejected");
    assert(r.signup.ok, "sign up failed");
    assert(!r.dup.ok, "duplicate sign up should fail");
    assert(r.afterOut === null, "sign out did not clear session");
    assert(!r.wrong.ok, "wrong password accepted");
    assert(r.right.ok && r.session, "sign in failed");
    assert(!("password" in r.stored) && /^[0-9a-f]{64}$/.test(r.stored.passwordHash) && r.stored.salt, "password not stored as salted hash");
    assert(!r.legacyWrong.ok, "legacy account accepted wrong password");
    assert(r.legacy.ok, "legacy plain-text account could not sign in");
    assert(!("password" in r.legacyStored) && r.legacyStored.passwordHash, "legacy account not migrated to hash");
    assert(r.legacyAgain.ok, "migrated legacy account could not sign in again");

    // BUG-054: a reload (app restart) keeps the session and the profile; no sign-in, no setup.
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.local.v2"); });
    await freshUser(page, { email: "persist@t.io" });
    await page.goto(`${BASE}/me`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.reload();
    await page.waitForTimeout(2500);
    assert(!/\/(login|setup)/.test(new URL(page.url()).pathname), `BUG-054: reload lost the session (${page.url()})`);
    assert(await inApp(page, async ({ store }) => Boolean(store.getSessionUserId())), "BUG-054: session gone after reload");

    // BUG-054: signing in on a fresh device with an existing cloud profile restores it (setup skipped).
    const rs = await inApp(page, async ({ api, store, arg }) => {
      localStorage.removeItem("radiusmeet.local.v2");
      await store.localSignUp("cloud@t.io", "test1234");
      const before = store.getProfile();
      const cloud = {
        userId: "cloud-uid", displayName: "Cloudy", age: 30, gender: "man", seeking: "women", bio: "from cloud",
        photoData: arg, area: "Cloudtown", lat: null, lng: null, searchRadiusKm: 40, geohash: "ttnfv2", country: "IN",
        hobbies: ["music"], smoke: "no", drink: "weird", updatedAt: Date.now(),
      };
      const ok = await api.restoreProfileFromCloud("cloud-uid", "cloud@t.io", async () => cloud, async () => ({ email: "cloud@t.io", phone: "+15550000" }));
      const again = await api.restoreProfileFromCloud("cloud-uid", "cloud@t.io", async () => ({ ...cloud, displayName: "Other" }), async () => null);
      const none = await (async () => {
        localStorage.removeItem("radiusmeet.local.v2");
        await store.localSignUp("new@t.io", "test1234");
        return api.restoreProfileFromCloud("x", "new@t.io", async () => null, async () => null);
      })();
      const newProfile = store.getProfile();
      return { before, ok, again, none, newProfile };
    }, PIXEL);
    assert(!rs.before && rs.ok && !rs.again && !rs.none && !rs.newProfile, `BUG-054: cloud profile restore wrong: ${JSON.stringify({ ...rs, before: !!rs.before })}`);
    const rs2 = await inApp(page, async ({ api, store, arg }) => {
      localStorage.removeItem("radiusmeet.local.v2");
      await store.localSignUp("cloud@t.io", "test1234");
      await api.restoreProfileFromCloud("cloud-uid", "cloud@t.io", async () => ({
        userId: "cloud-uid", displayName: "Cloudy", age: 30, gender: "man", seeking: "women", bio: "", photoData: arg,
        area: "Cloudtown", lat: null, lng: null, searchRadiusKm: 40, updatedAt: 1,
      }), async () => ({ email: "cloud@t.io", phone: "+15550000" }));
      const me = await api.getMe();
      return { name: me.profile?.display_name, phone: me.profile?.phone, drink: me.profile?.drink };
    }, PIXEL);
    assert(rs2.name === "Cloudy" && rs2.phone === "+15550000" && rs2.drink === "prefer_not", `BUG-054: restored profile wrong: ${JSON.stringify(rs2)}`);
    await page.goto(`${BASE}/discover`);
    await page.waitForTimeout(2500);
    assert(!/\/(login|setup)/.test(new URL(page.url()).pathname), `BUG-054: restored account sent to ${page.url()}`);
  },

  async profile(page) {
    await inApp(page, async ({ store }) => await store.localSignUp("prof@t.io", "test1234"));
    const r = await inApp(
      page,
      async ({ api, arg }) => {
        const base = {
          displayName: "Prof", age: 25, gender: "man", seeking: "women", bio: "", photoData: null,
          email: "prof@t.io", phone: "+1", hobbies: [], smoke: "no", drink: "no",
          area: "Testville", lat: null, lng: null, searchRadiusKm: 30,
        };
        let tooFew = null;
        try { await api.saveProfile({ data: { ...base, photos: [arg] } }); } catch (e) { tooFew = e.message; }
        let noPhone = null;
        try { await api.saveProfile({ data: { ...base, phone: "", photos: [arg, arg, arg] } }); } catch (e) { noPhone = e.message; }
        return { tooFew, noPhone };
      },
      PIXEL,
    );
    assert(/3 photos/.test(r.tooFew || ""), "profile with <3 photos should be rejected (Task 84b)");
    assert(/phone/i.test(r.noPhone || ""), "profile without phone should be rejected");
    await freshUser(page, { email: "prof@t.io", gender: "man", seeking: "women" });
    const me = await inApp(page, async ({ api }) => api.getMe());
    assert(me.profile && me.profile.photos.length === 3, "profile not saved");

    // Task 105: the public card never carries the exact age, birth date or area name; a private
    // About goes only to the contact card; restore merges the contact card back.
    const pc = await inApp(page, async ({ api, store }) => {
      const m = await import("/src/lib/public-card.ts");
      const full = { userId: "u", displayName: "N", age: 31, birthDate: "1995-01-01", area: "Kasauli", bio: "secret", aboutPublic: false, goals: ["Games"] };
      const hidden = m.splitPublicCard(full);
      const shown = m.splitPublicCard({ ...full, aboutPublic: true });
      const ranges = m.AGE_RANGES.filter(Boolean).every((r) => m.ageRange(m.ageFromRange(r)) === r);
      localStorage.removeItem("radiusmeet.local.v2");
      await store.localSignUp("card@t.io", "test1234");
      await api.restoreProfileFromCloud("card-uid", "card@t.io", async () => ({
        userId: "card-uid", displayName: "Carded", ageRange: "30–34", gender: "man", seeking: "women", photoData: null,
        aboutPublic: false, lat: null, lng: null, searchRadiusKm: 40, updatedAt: 1,
      }), async () => ({ email: "card@t.io", phone: "+1555" }), async () => ({ age: 33, area: "Solan", bio: "my secret" }));
      const withCard = store.getProfile();
      localStorage.removeItem("radiusmeet.local.v2");
      await store.localSignUp("card2@t.io", "test1234");
      await api.restoreProfileFromCloud("card2", "card2@t.io", async () => ({
        userId: "card2", displayName: "NoCard", ageRange: "30–34", gender: "man", seeking: "women", photoData: null,
        lat: null, lng: null, searchRadiusKm: 40, updatedAt: 1,
      }), async () => null);
      const noCard = store.getProfile();
      return {
        hiddenKeys: Object.keys(hidden.publicFields).sort(), hiddenBio: hidden.publicFields.bio, range: hidden.publicFields.ageRange,
        card: hidden.card, shownBio: shown.publicFields.bio, ranges,
        withCard: withCard && { age: withCard.age, area: withCard.area, bio: withCard.bio },
        noCardAge: noCard?.age,
      };
    });
    assert(!pc.hiddenKeys.some((k) => ["age", "area", "birthDate"].includes(k)), `task 105: private keys on the public card: ${pc.hiddenKeys}`);
    assert(pc.hiddenBio === null && pc.shownBio === "secret" && pc.range === "30–34", `task 105: public card wrong: ${JSON.stringify(pc)}`);
    assert(pc.card.age === 31 && pc.card.area === "Kasauli" && pc.card.bio === "secret", `task 105: contact card wrong: ${JSON.stringify(pc.card)}`);
    assert(pc.ranges, "task 105: ageFromRange does not round-trip");
    assert(pc.withCard?.age === 33 && pc.withCard.area === "Solan" && pc.withCard.bio === "my secret", `task 105: restore ignored the contact card: ${JSON.stringify(pc.withCard)}`);
    assert(pc.noCardAge === 30, `task 105: restore without a card should use the range floor: ${pc.noCardAge}`);
  },

  // Task 84: main photo needs a face, adult check on every photo (stubbed models here), borderline
  // held for admin review, up to 4 extra photos locked unless the owner allows a person.
  async photos(page) {
    // Pure thresholds of the on-device verdict.
    const v = await inApp(page, async () => {
      const pc = await import("/src/lib/photo-check.ts");
      const s = (o) => ({ porn: 0, hentai: 0, sexy: 0, drawing: 0, faceScore: 0.95, faceArea: 0.1, ...o });
      return {
        adult: pc.verdictFromScores(s({ porn: 0.9 }), false),
        border: pc.verdictFromScores(s({ porn: 0.4 }), false),
        sexy: pc.verdictFromScores(s({ sexy: 0.7 }), true),
        noFace: pc.verdictFromScores(s({ faceScore: 0.2 }), true),
        tiny: pc.verdictFromScores(s({ faceArea: 0.005 }), true),
        cartoon: pc.verdictFromScores(s({ drawing: 0.8 }), true),
        extraNoFace: pc.verdictFromScores(s({ faceScore: 0 }), false),
        clean: pc.verdictFromScores(s({}), true),
      };
    });
    assert(!v.adult.ok && v.adult.reason === "adult", "clear adult must be refused");
    assert(v.border.ok && v.border.review && v.sexy.ok && v.sexy.review, "borderline must go to admin review");
    assert(!v.noFace.ok && /clear photo of yourself/.test(v.noFace.message) && !v.tiny.ok && !v.cartoon.ok, "main photo without a real face must be refused");
    assert(v.extraNoFace.ok && !v.extraNoFace.review, "extra photos don't need a face");
    assert(v.clean.ok && !v.clean.review, "clean face photo should pass");

    // Real models: a flat colour has no face -> refused, or (model can't load) let through to review.
    const real = await inApp(page, async () => {
      const pc = await import("/src/lib/photo-check.ts");
      const c = document.createElement("canvas");
      c.width = c.height = 224;
      const x = c.getContext("2d");
      x.fillStyle = "#3a7"; x.fillRect(0, 0, 224, 224);
      const t0 = Date.now();
      const r = await pc.checkPhoto(c.toDataURL("image/jpeg"), { needFace: true });
      return { ...r, ms: Date.now() - t0 };
    });
    console.log("photos: real on-device check:", JSON.stringify(real));
    assert((!real.ok && ["no-face", "drawing"].includes(real.reason)) || (real.ok && real.review && real.reason === "unavailable"),
      "real model check on a blank image: " + JSON.stringify(real));

    // Stub the models from here on: red = adult, orange = borderline, blue = no face, else ok.
    const stub = () => {
      window.__rmPhotoCheck = async (dataUrl, needFace) => {
        const img = new Image();
        img.src = dataUrl;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = c.height = 8;
        const x = c.getContext("2d");
        x.drawImage(img, 0, 0, 8, 8);
        const [r, g, b] = x.getImageData(4, 4, 1, 1).data;
        if (r > 200 && g < 60 && b < 60) return { ok: false, review: false, reason: "adult", message: "This photo can't be used: adult content isn't allowed." };
        if (r > 200 && g > 100 && g < 190 && b < 60) return { ok: true, review: true, reason: "borderline" };
        if (needFace && b > 200 && r < 60) return { ok: false, review: false, reason: "no-face", message: "Please use a clear photo of yourself" };
        return { ok: true, review: false };
      };
    };
    await page.addInitScript(stub);
    const img = async (color) => {
      const b64 = await page.evaluate((c) => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 64;
        const x = cv.getContext("2d");
        x.fillStyle = c; x.fillRect(0, 0, 64, 64);
        return cv.toDataURL("image/png").split(",")[1];
      }, color);
      return { name: `${color.slice(1)}.png`, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
    };

    // Setup UI: main photo checks.
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignUp("photoui@t.io", "test1234"); });
    // Backend mode: the gate may redirect mid-load (ERR_ABORTED); the setup page still opens.
    await page.goto(`${BASE}/setup`).catch(() => {});
    await page.waitForLoadState("networkidle").catch(() => {});
    if (!/\/setup/.test(page.url())) await page.goto(`${BASE}/setup`).catch(() => {});
    await page.getByTestId("photo-rules").waitFor({ timeout: 15000 });
    const input = page.getByTestId("photo-input");
    const errText = () => page.locator("p.text-primary").innerText().catch(() => "");
    await input.setInputFiles(await img("#0000ff"));
    await page.waitForFunction(() => /clear photo of yourself/.test(document.body.innerText), null, { timeout: 10000 });
    assert(await page.getByTestId("setup-photo").count() === 0, "a main photo without a face must not be added");
    await input.setInputFiles(await img("#ff0000"));
    await page.waitForFunction(() => /adult content/.test(document.body.innerText), null, { timeout: 10000 });
    assert(await page.getByTestId("setup-photo").count() === 0, "an adult photo must not be added");
    await input.setInputFiles(await img("#22aa55"));
    await page.getByTestId("setup-photo").first().waitFor({ timeout: 10000 });
    await input.setInputFiles(await img("#0000ff")); // extras need no face
    await page.waitForFunction(() => document.querySelectorAll("[data-testid=setup-photo]").length === 2, null, { timeout: 10000 });
    await input.setInputFiles(await img("#ff8c00")); // borderline -> held
    await page.getByTestId("photo-pending").waitFor({ timeout: 10000 });
    await input.setInputFiles(await img("#ff0000")); // adult extra refused too
    await page.waitForFunction(() => /adult content/.test(document.body.innerText), null, { timeout: 10000 });
    assert(await page.getByTestId("setup-photo").count() === 3, "adult extra photo must be refused");
    assert(/Extra/.test(await page.getByTestId("setup-photo").nth(1).innerText()), "extras should be labelled locked");
    void errText;

    // Data: owner B (woman) with main + 2 extras, one extra held for review.
    const ids = await inApp(page, async ({ api, store, arg }) => {
      const mk = (c) => { const cv = document.createElement("canvas"); cv.width = cv.height = 16; const x = cv.getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 16, 16); return cv.toDataURL("image/png"); };
      const main = mk("#123456"), x1 = mk("#654321"), x2 = mk("#ff8c00");
      const base = { age: 26, seeking: "men", bio: "", photoData: null, phone: "+1", hobbies: [], smoke: "no", drink: "no", area: "Testville", lat: null, lng: null, searchRadiusKm: 50 };
      store.localSignOut();
      await store.localSignUp("phb@t.io", "test1234");
      await api.saveProfile({ data: { ...base, displayName: "Phb", gender: "woman", email: "phb@t.io", photos: [main, x1, x2], pendingPhotos: [store.photoId(x2)] } }); await api.setDiscoverable({ data: { on: true } }); // task 66: new accounts start Contacts-only
      const B = store.getSessionUserId();
      // C: main photo held for review.
      store.localSignOut();
      await store.localSignUp("phc@t.io", "test1234");
      await api.saveProfile({ data: { ...base, displayName: "Phc", gender: "woman", email: "phc@t.io", photos: [x2, main, x1], pendingPhotos: [store.photoId(x2)] } }); await api.setDiscoverable({ data: { on: true } }); // task 66: new accounts start Contacts-only
      const C = store.getSessionUserId();
      store.localSignOut();
      await store.localSignUp("pha@t.io", "test1234");
      await api.saveProfile({ data: { ...base, displayName: "Pha", gender: "man", seeking: "women", email: "pha@t.io", photos: [main, main, main] } }); await api.setDiscoverable({ data: { on: true } }); // task 66: new accounts start Contacts-only
      const A = store.getSessionUserId();
      return { A, B, C, main, x1, x2 };
    });
    // Discover: only the main photo, and nothing while it waits for review.
    const disc = await inApp(page, async ({ api, arg }) => {
      const d = await api.listDiscover();
      const b = d.people.find((p) => p.id === arg.B), c = d.people.find((p) => p.id === arg.C);
      return { b: b?.photo, c: c?.photo, hasB: !!b, hasC: !!c, keys: b ? Object.keys(b) : [] };
    }, ids);
    assert(disc.hasB && disc.b === ids.main, "Discover should show B's main photo");
    assert(!disc.keys.includes("photos") && !disc.keys.includes("extras"), "Discover must not carry extra photos");
    assert(disc.hasC && disc.c == null, "a main photo held for review must not be shown to others");

    // A opens a chat with B: extras locked.
    const convA = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, ids.B);
    const locked = await inApp(page, async ({ api, arg }) => (await api.getChatPeerProfile({ data: { conversationId: arg } })).extras.length, convA);
    assert(locked === 0, "extra photos must be locked by default");
    // B allows A in their chat (UI toggle in the profile sheet).
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("phb@t.io", "test1234"); });
    const convB = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, ids.A);
    await page.goto(`${BASE}/chats/${convB}`);
    await page.getByTestId("chat-header-profile").click();
    const toggle = page.getByTestId("share-extras-toggle");
    await toggle.waitFor({ timeout: 10000 });
    assert(/Let them see/.test(await toggle.innerText()), "toggle should start locked");
    await toggle.click();
    await page.waitForFunction(() => /visible to them/.test(document.querySelector("[data-testid=share-extras-toggle]")?.textContent || ""), null, { timeout: 10000 });
    // A now sees B's approved extra only (the held one stays hidden).
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("pha@t.io", "test1234"); });
    await page.goto(`${BASE}/chats/${convA}`);
    await page.getByTestId("chat-header-profile").click();
    await page.getByTestId("peer-photo-count").waitFor({ timeout: 10000 });
    assert((await page.getByTestId("peer-photo-count").innerText()).trim() === "1 / 2", "viewer should see main + only the approved extra photo");
    // Admin approves the held extra and C's held main photo; queue empties.
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    await page.goto(`${BASE}/admin`);
    const rows = page.getByTestId("photo-review-row");
    await rows.first().waitFor({ timeout: 15000 });
    const n0 = await rows.count();
    assert(n0 >= 2, `admin queue should list the held photos (${n0})`);
    for (let i = 0; i < n0; i++) {
      await rows.first().getByTestId("photo-approve").click();
      await page.waitForFunction((n) => document.querySelectorAll("[data-testid=photo-review-row]").length === n, n0 - i - 1, { timeout: 10000 });
    }
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("pha@t.io", "test1234"); });
    const after = await inApp(page, async ({ api, arg }) => {
      const d = await api.listDiscover();
      return {
        extras: (await api.getChatPeerProfile({ data: { conversationId: arg.convA } })).extras.length,
        c: d.people.find((p) => p.id === arg.C)?.photo ?? null,
      };
    }, { ...ids, convA });
    assert(after.extras === 2, `approved extra should now be visible (${after.extras})`);
    assert(after.c === ids.x2, "approved main photo should be shown in Discover");
    // B locks again -> A sees nothing; a third account never sees them.
    await inApp(page, async ({ api, store, arg }) => {
      store.localSignOut(); await store.localSignIn("phb@t.io", "test1234");
      await api.setExtraPhotosAccess({ data: { conversationId: arg, allow: false } });
    }, convB);
    const relocked = await inApp(page, async ({ api, store, arg }) => {
      store.localSignOut(); await store.localSignIn("pha@t.io", "test1234");
      return (await api.getChatPeerProfile({ data: { conversationId: arg } })).extras.length;
    }, convA);
    assert(relocked === 0, "locking again must hide the extra photos");
    // Task 99b: tap an extra photo on the You page to show / hide it for everyone (main can't be hidden).
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("phb@t.io", "test1234"); });
    await page.goto(`${BASE}/me`);
    const tiles = page.getByTestId("me-photo");
    await tiles.first().waitFor({ timeout: 15000 });
    assert(!(await page.getByTestId("extras-public").count()), "the old 'Show my other photos' switch must be gone");
    assert((await tiles.first().getAttribute("data-hidden")) === "0" && (await tiles.first().isDisabled()), "main photo must stay visible and not be hideable");
    const nTiles = await tiles.count();
    assert(nTiles >= 3, `expected main + 2 extras on the You page (${nTiles})`);
    assert((await page.getByTestId("me-photo-hidden").count()) === nTiles - 1, "extra photos should start hidden");
    const tapAll = async (want) => {
      for (let k = 1; k < nTiles; k++) {
        await tiles.nth(k).click();
        await page.waitForFunction(([k, w]) => document.querySelectorAll("[data-testid=me-photo]")[k]?.getAttribute("data-hidden") === w, [k, want], { timeout: 10000 });
      }
    };
    await tapAll("0");
    assert(!(await page.getByTestId("me-photo-hidden").count()), "tapping should remove the Hidden tag");
    const pubSeen = await inApp(page, async ({ api, store, arg }) => {
      store.localSignOut(); await store.localSignIn("pha@t.io", "test1234");
      return (await api.getChatPeerProfile({ data: { conversationId: arg } })).extras.length;
    }, convA);
    assert(pubSeen === 2, `shown extras should be visible to everyone (${pubSeen})`);
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("phb@t.io", "test1234"); });
    await page.goto(`${BASE}/me`);
    await tiles.first().waitFor({ timeout: 15000 });
    await tapAll("1");
    await page.screenshot({ path: path.join(OUT, "me_photos_hidden.png") });
    const pubOff = await inApp(page, async ({ api, store, arg }) => {
      store.localSignOut(); await store.localSignIn("pha@t.io", "test1234");
      return (await api.getChatPeerProfile({ data: { conversationId: arg } })).extras.length;
    }, convA);
    assert(pubOff === 0, "hiding the photos again must hide them from others");
    // Task 104: manage photos on the You page (add / Set as main / delete; min 3, max 5).
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("phb@t.io", "test1234"); });
    await page.goto(`${BASE}/me`);
    await tiles.first().waitFor({ timeout: 15000 });
    const nOf = () => page.getByTestId("me-photo").count();
    const waitN = (n) => page.waitForFunction((n) => document.querySelectorAll("[data-testid=me-photo]").length === n, n, { timeout: 15000 });
    const pmsg = (re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector("[data-testid=me-photo-msg]")?.textContent || ""), re.source, { timeout: 15000 });
    assert((await nOf()) === 3, "phb should start with 3 photos");
    assert((await page.locator("[data-testid=me-photo-cell]").first().getByTestId("me-photo-delete").count()) === 0, "main photo must have no delete button");
    await page.getByTestId("me-photo-delete").first().click();
    await pmsg(/at least 3 photos/);
    assert((await nOf()) === 3, "delete must be refused at 3 photos");
    const meInput = page.getByTestId("me-photo-input");
    await meInput.setInputFiles(await img("#ff0000"));
    await pmsg(/adult content/);
    assert((await nOf()) === 3, "an adult photo must not be added on the You page");
    await meInput.setInputFiles(await img("#0000ff"));
    await waitN(4);
    assert((await tiles.nth(3).getAttribute("data-hidden")) === "1", "a new extra photo starts hidden");
    await meInput.setInputFiles(await img("#22aa55"));
    await waitN(5);
    assert((await page.getByTestId("me-photo-add").count()) === 0, "no Add tile at 5 photos");
    // Blue (no face) can't become main.
    const oldMainId = await tiles.first().getAttribute("data-photo-id");
    await page.locator("[data-testid=me-photo-cell]").nth(3).getByTestId("me-photo-main").click();
    await pmsg(/clear photo of yourself/);
    await page.waitForFunction((id) => document.querySelector("[data-testid=me-photo]")?.getAttribute("data-photo-id") === id, oldMainId, { timeout: 5000 });
    assert((await tiles.first().getAttribute("data-photo-id")) === oldMainId, "main must roll back after a failed face check");
    // Green becomes main; the old main becomes a hidden extra.
    const greenId = await tiles.nth(4).getAttribute("data-photo-id");
    const t0 = Date.now();
    await page.locator("[data-testid=me-photo-cell]").nth(4).getByTestId("me-photo-main").click();
    await page.waitForFunction((id) => document.querySelector("[data-testid=me-photo]")?.getAttribute("data-photo-id") === id, greenId, { timeout: 15000 });
    // BUG-079: the tapped photo shows as main at once (optimistic), not after the check + sync.
    assert(Date.now() - t0 < 800, `set as main should show within ~500 ms (took ${Date.now() - t0} ms)`);
    await page.waitForFunction(() => /Main photo/.test(document.querySelector("[data-testid=me-photo-main-badge]")?.textContent || ""), null, { timeout: 15000 });
    assert((await tiles.nth(1).getAttribute("data-photo-id")) === oldMainId && (await tiles.nth(1).getAttribute("data-hidden")) === "1", "old main should be the first extra, hidden");
    const discMain = await inApp(page, async ({ api, store, arg }) => {
      const mine = store.getProfile().photos[0];
      store.localSignOut(); await store.localSignIn("pha@t.io", "test1234");
      const d = await api.listDiscover();
      const r = { mine, seen: d.people.find((x) => x.id === arg)?.photo ?? null };
      store.localSignOut(); await store.localSignIn("phb@t.io", "test1234");
      return r;
    }, ids.B);
    assert(discMain.seen === discMain.mine, "Discover should show the new main photo");
    // Delete with confirm (Keep cancels), back to 4 then 3.
    await page.goto(`${BASE}/me`);
    await tiles.first().waitFor({ timeout: 15000 });
    const cell = (k) => page.locator("[data-testid=me-photo-cell]").nth(k);
    await cell(3).getByTestId("me-photo-delete").click();
    await page.getByTestId("me-photo-delete-no").click();
    assert((await nOf()) === 5, "Keep must cancel the delete");
    await cell(3).getByTestId("me-photo-delete").click();
    await page.getByTestId("me-photo-delete-yes").click();
    await waitN(4);
    await cell(3).getByTestId("me-photo-delete").click();
    await page.getByTestId("me-photo-delete-yes").click();
    await waitN(3);
    await page.screenshot({ path: path.join(OUT, "me_photos_manage.png") });
    // Reject: a held photo is removed.
    const rej = await inApp(page, async ({ api, store, arg }) => {
      const id = store.photoId(arg.x1);
      store.localSignOut(); await store.localSignIn("phc@t.io", "test1234");
      const me = store.getProfile();
      store.saveLocalProfile({ ...me, pendingPhotos: [id] });
      const q = await api.getPhotoReviewQueue();
      const row = q.find((r) => r.photoId === id);
      await api.adminReviewPhotoAction({ data: { key: row.key, action: "reject" } });
      return { left: store.getProfile().photos.length, has: store.getProfile().photos.includes(arg.x1) };
    }, ids);
    assert(rej.left === 2 && !rej.has, "rejected photo should be removed");
    // Task 66 step 2: deleting a photo that is still in review also drops it from the admin queue.
    const delQ = await inApp(page, async ({ api, store, arg }) => {
      const r0 = await store.localSignUp("phd@t.io", "test1234");
      if (!r0.ok) await store.localSignIn("phd@t.io", "test1234");
      const photos = ["#a", "#b", "#c", "#d"].map((t) => arg.main + t);
      const extra = photos[3];
      const me = { displayName: "Phd", age: 26, gender: "woman", seeking: "men", bio: "", photoData: null, photos, email: "phd@t.io", phone: "+1", hobbies: [], smoke: "no", drink: "no", area: "T", lat: null, lng: null, searchRadiusKm: 50 };
      store.saveLocalProfile({ ...me, pendingPhotos: [store.photoId(extra)] });
      const id = store.photoId(extra);
      const before = (await api.getPhotoReviewQueue()).some((x) => x.photoId === id);
      await api.deleteMyPhoto({ data: { id } });
      const after = (await api.getPhotoReviewQueue()).some((x) => x.photoId === id);
      return { before, after, n: store.getProfile().photos.length };
    }, ids);
    assert(delQ.before && !delQ.after && delQ.n === 3, `deleted held photo must leave the review queue: ${JSON.stringify(delQ)}`);
    // Too many photos refused.
    const tooMany = await inApp(page, async ({ api, arg }) => {
      try {
        await api.saveProfile({ data: { displayName: "X", age: 25, gender: "woman", seeking: "men", bio: "", photoData: null, email: "phc@t.io", phone: "+1", hobbies: [], smoke: "no", drink: "no", area: "T", lat: null, lng: null, searchRadiusKm: 50, photos: [1, 2, 3, 4, 5, 6].map(() => arg) } });
        return null;
      } catch (e) { return e.message; }
    }, ids.main);
    assert(/Maximum 5/.test(tooMany || ""), "more than 5 photos must be refused");
  },

  // BUG-043/044: isAdmin never written to Firestore; email/phone only in profiles/{uid}/private/info.
  async privacy(page) {
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    const prof = rules.slice(rules.indexOf("match /profiles/{userId}"), rules.indexOf("match /wallets/{userId}"));
    for (const [needle, why] of [
      ["!request.resource.data.keys().hasAny(['email', 'phone'])", "public profile must refuse email/phone"],
      ["request.resource.data.isAdmin == false || isAdmin()", "isAdmin true only with the claim"],
      ["match /private/{docId}", "owner-only private subdoc"],
      ["allow read: if isMe(userId) || isAdmin();", "private info readable by owner/admin only"],
    ]) assert(prof.includes(needle), `firestore.rules: ${why}`);
    const fbSrc = fs.readFileSync(path.resolve("src/lib/firebase.ts"), "utf8");
    assert(fbSrc.includes("isAdmin: deleteField(), email: deleteField(), phone: deleteField()"), "public cleanup fields missing");
    const apiSrc = fs.readFileSync(path.resolve("src/lib/local-api.ts"), "utf8");
    const up = apiSrc.slice(apiSrc.indexOf("async function uploadProfileToFirebase"), apiSrc.indexOf("export async function resyncAfterEmailVerified"));
    const body = up.split("} as any")[0];
    assert(!body.includes("isAdmin:") && !body.includes("email: local") && !body.includes("phone: local"), "profile upload still writes isAdmin/email/phone publicly");
    const r = await inApp(page, async () => {
      const fb = await import("/src/lib/firebase.ts");
      return Object.keys(fb.publicCleanup()).sort();
    });
    assert(JSON.stringify(r) === '["age","area","birthDate","email","isAdmin","phone"]', "cleanup keys: " + JSON.stringify(r));
    // Local-mode admin (no Firebase user) still works.
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    const adm = await inApp(page, async ({ api }) => (await api.getMe()).profile?.is_admin);
    assert(adm === true, "local-mode admin lost admin");
  },

  async discover(page) {
    await freshUser(page, { email: "disc@t.io", seeking: "women" });
    const d = await inApp(page, async ({ api }) => api.listDiscover());
    assert(d.people.length > 0, "discover feed empty");
    assert(d.people.every((p) => p.gender === "woman"), "seeking=women filter leaks other genders");
    const firstOffline = d.people.findIndex((p) => !p.online);
    if (firstOffline >= 0) assert(d.people.slice(firstOffline).every((p) => !p.online), "online people not sorted first");
  },

  // Task 37: radius search. Rounded ~1 km areas only, rounded distances, women's privacy options,
  // Worldwide + travel mode from Silver up, "Widen to 50 km?", men <-> women only.
  // Task 49: 20 km choice, first search starts wide (My country), old 25 km snaps to 20,
  // "Search around" home area (typed city) vs current location, location card for everyone.
  async radius(page) {
    const place = async (email, gender, lat, lng, prefs = {}) => {
      await freshUser(page, { email, gender, seeking: gender === "man" ? "women" : "men" });
      return inApp(page, async ({ store, arg }) => {
        const geo = await import("/src/lib/geo.ts");
        store.setLocalLocationPrefs({ geohash: geo.encodeGeohash(arg.lat, arg.lng), country: arg.country, area: arg.area, ...arg.prefs });
        return store.getSessionUserId();
      }, { lat, lng, prefs, country: lat > 40 ? "GB" : "IN", area: lat > 40 ? "London" : lat < 20 ? "Mumbai" : "Delhi" });
    };
    const ids = {
      w1: await place("rw1@t.io", "woman", 28.615, 77.21, { hideNearby: true }), // ~0.5 km, hides from <2 km
      w2: await place("rw2@t.io", "woman", 28.68, 77.21, { hideDistance: true }), // ~8 km, city only
      w5: await place("rw5@t.io", "woman", 28.655, 77.21), // ~5 km
      w3: await place("rw3@t.io", "woman", 19.08, 72.88), // Mumbai
      w4: await place("rw4@t.io", "woman", 51.51, -0.13), // London
      m1: await place("rm1@t.io", "man", 28.611, 77.211), // a man next door: never shown to a man
    };
    await place("rme@t.io", "man", 28.61, 77.21);
    const r = await inApp(page, async ({ api, store, arg }) => {
      const ids = arg;
      const at = async (radius) => {
        const d = await api.listDiscover({ data: { radius } });
        return { radius: d.radius, ids: d.people.map((p) => p.id), people: d.people, suggestWiden: d.suggestWiden, n: d.people.length };
      };
      localStorage.removeItem("radiusmeet.discoverRadius.v1");
      const first = await at(undefined);
      localStorage.setItem("radiusmeet.discoverRadius.v1", "25");
      const old25 = await at(undefined);
      const r20 = await at(20);
      const r10 = await at(10), r2 = await at(2), country = await at("country");
      // Search around: home area (typed city from the 50-city list), then back to current.
      const homeEmpty = await api.setSearchAround({ data: { from: "home", homeArea: "  " } });
      const home = await api.setSearchAround({ data: { from: "home", homeArea: "mumbai" } });
      const home10 = await at(10);
      const homeSettings = api.getLocationSettings();
      const back = await api.setSearchAround({ data: { from: "current" } });
      const back10 = await at(10);
      const backHash = store.getProfile().geohash;
      const worldLocked = api.setDiscoverRadius({ data: { radius: "world" } });
      const worldAsFree = await at("world");
      const travelLocked = await api.setLocationSettings({ data: { travelCity: "London" } });
      const menHide = await api.setLocationSettings({ data: { hideDistance: true, hideNearby: true } });
      const meP = store.getProfile();
      store.setLocalAdminFlag?.(true);
      const p = store.getProfile();
      if (!p.isAdmin) store.saveLocalProfile({ ...p, isAdmin: true });
      const world = await at("world");
      const travel = await api.setLocationSettings({ data: { travelCity: "London" } });
      const travel10 = await at(10);
      await api.setLocationSettings({ data: { travelCity: null } });
      // Exact coordinates are dropped on save.
      store.saveLocalProfile({ ...store.getProfile(), lat: 28.613912, lng: 77.209023 });
      const saved = store.getProfile();
      const raw = localStorage.getItem(Object.keys(localStorage).find((k) => localStorage.getItem(k)?.includes(saved.userId) && localStorage.getItem(k)?.includes("geohash")) ?? "") ?? "";
      return {
        first, old25, r20, homeEmpty, home, home10, homeSettings, back, back10, backHash,
        r10, r2, country, worldLocked, worldAsFree, travelLocked, menHide, menStored: [meP.hideDistance, meP.hideNearby],
        world, travel, travel10, savedLat: saved.lat, savedHash: saved.geohash, rawHasExact: raw.includes("28.613912"), ids,
      };
    }, ids);
    const lbl = (res, id) => res.people.find((p) => p.id === id);
    assert(r.first.radius === "country" && r.first.ids.includes(r.ids.w3), `first search should start wide (My country): ${r.first.radius}`);
    assert(r.old25.radius === 20, `old saved 25 km should snap to 20: ${r.old25.radius}`);
    assert(r.r20.radius === 20 && r.r20.ids.includes(r.ids.w5) && !r.r20.ids.includes(r.ids.w3), "20 km choice wrong");
    assert(!r.homeEmpty.ok, "empty home area should be refused");
    assert(r.home.ok && r.home.homeArea === "Mumbai", `home area lookup failed: ${JSON.stringify(r.home)}`);
    assert(r.home10.ids.includes(r.ids.w3) && !r.home10.ids.includes(r.ids.w5), "home area search should be around Mumbai");
    assert(r.homeSettings.searchFrom === "home" && r.homeSettings.homeArea === "Mumbai", "home area not saved");
    assert(r.back.ok && r.back10.ids.includes(r.ids.w5) && !r.back10.ids.includes(r.ids.w3) && /^ttnf/.test(r.backHash || ""), `switching back to current location wrong: ${r.backHash}`);
    assert(!r.r10.ids.includes(r.ids.w1), "a woman hiding from people within 2 km was shown");
    assert(r.r10.ids.includes(r.ids.w2) && lbl(r.r10, r.ids.w2).distanceLabel == null, "hide distance: should show city only");
    assert(lbl(r.r10, r.ids.w2).area === "Delhi", "city should still be shown when distance is hidden");
    assert(r.r10.ids.includes(r.ids.w5) && /^About [4-6] km away$/.test(lbl(r.r10, r.ids.w5).distanceLabel), `rounded distance wrong: ${lbl(r.r10, r.ids.w5)?.distanceLabel}`);
    assert(!r.r10.ids.includes(r.ids.w3) && !r.r10.ids.includes(r.ids.w4), "10 km should not include other cities");
    assert(!r.r10.ids.includes(r.ids.m1) && r.r10.people.every((p) => p.gender === "woman"), "men <-> women only broken");
    assert(r.r10.people.every((p) => p.distanceLabel == null || /^(Under 2 km away|About \d+ km away)$/.test(p.distanceLabel)), "distance label not rounded");
    assert(r.r10.people.every((p) => p.distanceKm == null || p.distanceKm <= 10), "someone beyond 10 km in a 10 km search");
    assert(!r.r2.ids.includes(r.ids.w5), "2 km search includes someone ~5 km away");
    assert(r.r2.suggestWiden === (r.r2.people.filter((p) => !p.demo).length < 5), "Widen to 50 km offer wrong");
    assert(r.country.ids.includes(r.ids.w3) && !r.country.ids.includes(r.ids.w4), "My country scope wrong");
    assert(!r.worldLocked.ok && r.worldAsFree.radius === "country", "Worldwide should need Silver");
    assert(!r.travelLocked.ok, "travel mode should need Silver");
    assert(r.menStored.join() === "false,false", "hide options should be women only");
    assert(r.world.radius === "world" && r.world.ids.includes(r.ids.w4), "Worldwide (Silver+) should include London");
    assert(r.travel.ok && r.travel10.ids.includes(r.ids.w4) && !r.travel10.ids.includes(r.ids.w5), "travel mode should search around London");
    assert(r.savedLat === null && /^[0-9b-hjkmnp-z]{6}$/.test(r.savedHash) && !r.rawHasExact, "exact coordinates were stored");

    // UI: radius picker + widen offer
    await page.evaluate(() => localStorage.removeItem("radiusmeet.locationConsent.v1"));
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("radius-picker").waitFor({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    // Task 49: the "Allow location" card is shown once to everyone, even with a known area.
    await page.getByTestId("location-ask").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Not now" }).click();
    await page.getByTestId("location-ask").waitFor({ state: "detached", timeout: 10000 });
    await page.reload();
    await page.getByTestId("radius-picker").waitFor({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    assert(!(await page.getByTestId("location-ask").isVisible().catch(() => false)), "location card shown twice");
    assert((await page.locator('[data-radius="20"]').count()) === 1 && (await page.locator('[data-radius="25"]').count()) === 0, "radius choices should have 20 km, not 25");
    // The first click can land before hydration: retry until the choice is shown as picked.
    for (let k = 0; k < 10; k++) {
      await page.locator('[data-radius="2"]').click();
      if (await page.locator('[data-radius="2"][aria-pressed="true"]').waitFor({ timeout: 1500 }).then(() => true, () => false)) break;
    }
    await page.locator('[data-radius="2"][aria-pressed="true"]').waitFor({ timeout: 10000 });
    if (await page.getByTestId("widen-offer").isVisible().catch(() => false)) {
      await page.getByRole("button", { name: /Widen to 50 km/ }).click();
      await page.locator('[data-radius="50"][aria-pressed="true"]').waitFor({ timeout: 10000 });
    }
    const dist = await page.getByTestId("discover-distance").allInnerTexts();
    assert(dist.every((t) => !/\d\.\d/.test(t)), "UI shows an exact distance");

    // UI: ask once, with a reason; Allow stores only the rounded area.
    await page.context().grantPermissions(["geolocation"]);
    await page.context().setGeolocation({ latitude: 12.9716, longitude: 77.5946 });
    await freshUser(page, { email: "rask@t.io", gender: "woman", seeking: "men" });
    await page.evaluate(() => localStorage.removeItem("radiusmeet.locationConsent.v1"));
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("location-ask").waitFor({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.getByTestId("location-ask").locator("summary", { hasText: "Why?" }).click();
    assert(/rounded ~1 km/.test(await page.getByTestId("location-ask").textContent()), "location ask has no reason");
    await page.getByRole("button", { name: "Allow location" }).click();
    await page.getByTestId("location-ask").waitFor({ state: "detached", timeout: 15000 });
    const after = await inApp(page, async ({ store }) => {
      const p = store.getProfile();
      return { lat: p.lat, hash: p.geohash, country: p.country, consent: localStorage.getItem("radiusmeet.locationConsent.v1") };
    });
    assert(after.lat === null && /^tdr1/.test(after.hash || "") && after.country === "IN" && after.consent === "granted", `allow location wrong: ${JSON.stringify(after)}`);
    // Women's privacy toggles on the profile page.
    await page.goto(`${BASE}/me`);
    await page.getByTestId("hide-distance").check();
    await page.waitForFunction(async () => {
      const s = await import("/src/lib/local-store.ts");
      return s.getProfile()?.hideDistance === true;
    }, null, { timeout: 10000 });
    // Task 49: "Search around" my home area from the profile page.
    await page.getByTestId("home-area").fill("Pune");
    await page.getByTestId("home-area-save").click();
    await page.waitForFunction(async () => {
      const s = await import("/src/lib/local-store.ts");
      const p = s.getProfile();
      return p?.searchFrom === "home" && p?.homeArea === "Pune";
    }, null, { timeout: 10000 });
    await page.locator('[data-testid="search-around-home"]:checked').waitFor({ timeout: 10000 });
    await page.getByTestId("search-around-current").click();
    await page.waitForFunction(async () => {
      const s = await import("/src/lib/local-store.ts");
      return s.getProfile()?.searchFrom === "current";
    }, null, { timeout: 10000 });
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("locationOk()"), "rules: profile location check missing");
  },

  async chat(page) {
    await freshUser(page, { email: "chat@t.io" });
    const { conversationId } = await openSampleChat(page);
    const r = await inApp(
      page,
      async ({ api, arg }) => {
        const again = await api.openChat({ data: { peerId: (await api.getChat({ data: { conversationId: arg } })).peerId, peerKind: "sample" } });
        const sent = await api.sendMessage({ data: { conversationId: arg, body: "  hello e2e  " } });
        const reply = await api.deliverSampleReply({ data: { conversationId: arg } });
        const chat = await api.getChat({ data: { conversationId: arg } });
        const inbox = await api.listInbox();
        return { sameConv: again.conversationId === arg, sent, reply, chat, inbox };
      },
      conversationId,
    );
    assert(r.sameConv, "re-opening chat created a duplicate conversation");
    assert(r.sent.ok && r.sent.willReply, "sendMessage failed");
    assert(r.reply.ok, "sample reply not delivered");
    const bodies = r.chat.messages.map((m) => m.body);
    assert(bodies.includes("hello e2e"), "sent message missing / not trimmed");
    assert(r.chat.messages.some((m) => m.sender === "peer" && !m.locked), "peer reply missing or locked");
    assert(r.inbox.conversations.some((c) => c.id === conversationId), "conversation not in inbox");

    // UI: type + send in the real chat screen
    await page.goto(`${BASE}/chats/${conversationId}`);
    const input = page.getByPlaceholder("Message");
    await input.waitFor({ timeout: 15000 });
    await input.fill("ui message e2e");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText("ui message e2e").waitFor({ timeout: 10000 });
    // Task 94: my own message plays no sound; Settings has Sound / Vibrate (default on, saved on the phone).
    { const fb = await page.evaluate(() => (window.__rmFeedback || []).filter((x) => x.kind === "message").length);
      assert(fb === 0, `my own message must not play a sound (${fb})`); }
    const fbLogic = await page.evaluate(async () => {
      const s = await import("/src/lib/sounds.ts");
      window.__rmFeedback = [];
      s.playFeedback("message");
      const on = window.__rmFeedback[0];
      s.setSoundOn(false); s.setVibrateOn(false);
      s.playFeedback("message");
      const off = window.__rmFeedback[1];
      s.setSoundOn(true); s.setVibrateOn(true);
      return { on, off };
    });
    assert(fbLogic.on.sound && fbLogic.on.vibrate && !fbLogic.off.sound && !fbLogic.off.vibrate, `sound settings ${JSON.stringify(fbLogic)}`);
    await page.goto(`${BASE}/me`);
    const snd = page.getByTestId("sound-on");
    await snd.waitFor({ timeout: 15000 });
    assert(await snd.isChecked() && await page.getByTestId("vibrate-on").isChecked(), "Sound and Vibrate should default on");
    // Task 108: new people notify "badge only" by default; the phone-push switch waits for the server.
    assert(await page.getByTestId("stranger-notify-badge").isChecked(), "stranger notifications default to badge only");
    await page.getByTestId("stranger-notify-loud").check();
    assert(await page.evaluate(() => localStorage.getItem("rm_stranger_notify")) === "loud", "loud setting saved");
    await page.getByTestId("stranger-notify-badge").check();
    assert(await page.getByTestId("phone-notify").count() === 0, "phone notifications hidden until push is ready");
    await snd.uncheck();
    assert(await page.evaluate(() => localStorage.getItem("rm_sound_on")) === "0", "Sound off not saved");
    await snd.check();
  },

  // Task 76: tic-tac-toe in a chat. Demo bot game through the UI (invite, accept, play to the end,
  // auto-save across a reload, close deletes it) + two same-device accounts (invite card, Accept).
  async tictactoe(page) {
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("match /games/{gameId}") && rules.includes("ttMove()"), "firestore.rules: games rules missing");
    const logic = await page.evaluate(async () => {
      const t = await import("/src/lib/tictactoe.ts");
      let g = { ...t.newInvite("a", "b"), status: "playing" };
      const wrongTurn = t.applyMove(g, "b", 0);
      g = t.applyMove(g, "a", 0);
      const taken = t.applyMove(g, "b", 0);
      for (const [u, c] of [["b", 3], ["a", 1], ["b", 4], ["a", 2]]) g = t.applyMove(g, u, c);
      return { wrongTurn, taken, status: g.status, winner: g.winner, expired: t.isExpired({ ...g, status: "invited", invitedAt: Date.now() - t.INVITE_TTL_MS }) };
    });
    assert(logic.wrongTurn === "not_your_turn" && logic.taken === "bad_cell", `move checks ${JSON.stringify(logic)}`);
    assert(logic.status === "won" && logic.winner === "a" && logic.expired, `win/expiry ${JSON.stringify(logic)}`);

    // Demo profile: the bot accepts and plays.
    await freshUser(page, { email: "ttt@t.io" });
    const { conversationId, peer } = await openSampleChat(page);
    await page.goto(`${BASE}/chats/${conversationId}`);
    await page.getByTestId("game-start").waitFor({ timeout: 15000 });
    await page.waitForFunction(() => !document.querySelector("[data-testid=game-start]")?.disabled, null, { timeout: 10000 });
    const freeBefore = await inApp(page, async ({ api, arg }) => (await api.getChat({ data: { conversationId: arg } })).wallet.free_sends_left, conversationId);
    await page.getByTestId("game-start").click();
    await page.getByTestId("game-pick-ttt").click();
    await page.getByText("🎮 invited you to play").first().waitFor({ timeout: 10000 });
    { const freeAfter = await inApp(page, async ({ api, arg }) => (await api.getChat({ data: { conversationId: arg } })).wallet.free_sends_left, conversationId);
      assert(freeAfter === freeBefore, `invite chat line must be free (${freeBefore} -> ${freeAfter})`); }
    await page.getByTestId("game-board").waitFor({ timeout: 10000 });
    { const nm = await page.getByTestId("game-peer-name").innerText(); assert(nm.includes(peer.display_name), `board should show the opponent name (${nm})`); }
    assert(await page.getByPlaceholder("Message").isVisible(), "chat strip must stay visible under the board");
    await checkReactions(page);
    // First move, then reload: the game is kept.
    await page.getByTestId("game-cell-0").click();
    await page.waitForFunction(() => document.querySelector("[data-testid=game-cell-0]")?.dataset.mark === "X", null, { timeout: 5000 });
    await page.waitForFunction(() => [...document.querySelectorAll("[data-testid^=game-cell-]")].filter((b) => b.dataset.mark === "O").length === 1, null, { timeout: 5000 });
    // Task 94: the opponent's move plays the sound once; my own move does not.
    { const fb = await page.evaluate(() => (window.__rmFeedback || []).filter((x) => x.kind === "move").length);
      assert(fb === 1, `opponent move should play one sound, my move none (${fb})`); }
    await page.reload();
    await page.getByTestId("game-board").waitFor({ timeout: 15000 });
    assert(await page.getByTestId("game-cell-0").getAttribute("data-mark") === "X", "game not kept after leaving and returning");
    assert(await page.getByTestId("game-peer-status").getAttribute("data-state") === "playing", "opponent status should be playing");
    for (let i = 0; i < 10; i++) {
      const st = await page.getByTestId("game-board").getAttribute("data-status");
      if (st !== "playing") break;
      const free = page.locator("[data-testid^=game-cell-]:not([disabled])");
      if (await free.count()) await free.first().click();
      await page.waitForTimeout(1200);
    }
    const end = await page.getByTestId("game-board").getAttribute("data-status");
    assert(end === "won" || end === "draw", `game should end (status ${end})`);
    await page.screenshot({ path: path.join(OUT, "tictactoe-end.png") });
    // Rematch: the bot accepts again; then Quit deletes the game.
    await page.getByTestId("game-rematch").click();
    await page.waitForFunction(() => document.querySelector("[data-testid=game-board]")?.dataset.status === "playing"
      && [...document.querySelectorAll("[data-testid^=game-cell-]")].every((b) => !b.dataset.mark), null, { timeout: 10000 });
    // BUG-055: a rematch posts the free invite line again.
    await page.waitForFunction(() => [...document.querySelectorAll("p,div,span")].filter((e) => e.childElementCount === 0 && e.textContent?.trim() === "🎮 invited you to play").length >= 2, null, { timeout: 10000 })
      .catch(async () => {
        const n = await inApp(page, async ({ api, arg }) => (await api.getChat({ data: { conversationId: arg } })).messages.filter((m) => m.body === "🎮 invited you to play").length, conversationId);
        assert(n >= 2, `BUG-055: rematch should post the invite line again (${n} lines)`);
      });
    await page.getByTestId("game-quit").click();
    await page.getByTestId("game-board").waitFor({ state: "detached", timeout: 5000 });
    const left = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("radiusmeet.games.v1") || "{}")).length);
    assert(left === 0, "ending the game must delete it and its moves");

    // Two accounts on one device: A invites, B sees the card and accepts.
    const A = await freshUser(page, { email: "ttta@t.io" });
    const B = await freshUser(page, { email: "tttb@t.io", gender: "woman" });
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("ttta@t.io", "test1234"); });
    const convA = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, B);
    await page.goto(`${BASE}/chats/${convA}`);
    await page.getByTestId("game-start").waitFor({ timeout: 15000 });
    await page.waitForFunction(() => !document.querySelector("[data-testid=game-start]")?.disabled, null, { timeout: 10000 });
    await page.getByTestId("game-start").click();
    await page.getByTestId("game-pick-ttt").click();
    await page.getByTestId("game-waiting").waitFor({ timeout: 5000 });
    await inApp(page, async ({ store }) => { store.localSignOut(); await store.localSignIn("tttb@t.io", "test1234"); });
    const convB = await inApp(page, async ({ api, arg }) => (await api.openChat({ data: { peerId: arg, peerKind: "user" } })).conversationId, A);
    await page.goto(`${BASE}/chats/${convB}`);
    await page.getByTestId("game-invite").waitFor({ timeout: 15000 });
    assert(/Expires in \d+:\d\d/.test(await page.getByTestId("game-invite").innerText()), "invite should show the 10 min countdown");
    await page.getByTestId("game-accept").click();
    await page.getByTestId("game-board").waitFor({ timeout: 5000 });
    assert(/turn/.test(await page.getByTestId("game-status").innerText()) && await page.getByTestId("game-cell-4").isDisabled(), "inviter moves first; B must wait");
    await page.screenshot({ path: path.join(OUT, "tictactoe-accept.png") });
  },

  // Task 54: board games. Logic checks, then a demo-bot game through the UI (picker, How to play,
  // moves, saved across a reload, 3-day rules, give up, rematch, quit deletes it) and two accounts.
  async snakes(page) {
    const logic = await page.evaluate(async () => {
      const c = await import("/src/lib/boardgames/core.ts");
      const { snakes } = await import("/src/lib/boardgames/snakes.ts");
      let g = { ...c.newInvite(snakes, "a", "b", false), status: "playing" };
      const wrongTurn = c.applyBoardMove(snakes, g, "b", { roll: 3 });
      const badRoll = c.applyBoardMove(snakes, g, "a", { roll: 7 });
      const ladder = c.applyBoardMove(snakes, g, "a", { roll: 1 }); // 1 -> 38
      const six = c.applyBoardMove(snakes, g, "a", { roll: 6 }); // extra turn
      const near = { ...g, state: JSON.stringify({ pos: [97, 0], last: null }) };
      const over = c.applyBoardMove(snakes, near, "a", { roll: 5 });
      const win = c.applyBoardMove(snakes, near, "a", { roll: 3 });
      const snake = c.applyBoardMove(snakes, { ...g, state: JSON.stringify({ pos: [14, 0], last: null }) }, "a", { roll: 2 });
      const plain = c.applyBoardMove(snakes, g, "a", { roll: 2 });
      const pass = c.applyBoardMove(snakes, { ...g, state: JSON.stringify({ pos: [14, 0], last: null }) }, "a", { pass: true });
      const passWrong = c.applyBoardMove(snakes, g, "b", { pass: true });
      return { plainTurn: plain.turn, pass: [JSON.parse(pass.state).pos[0], pass.turn, JSON.parse(pass.state).last.pass, pass.moves], passWrong,
        rules: snakes.rules.join(" "), wrongTurn, badRoll, ladder: JSON.parse(ladder.state).pos[0], ladderTurn: ladder.turn, sixTurn: six.turn,
        over: JSON.parse(over.state).pos[0], win: [win.status, win.winner], snake: JSON.parse(snake.state).pos[0],
        stale: c.isStale({ ...g, lastMoveAt: Date.now() - c.MOVE_LIMIT_MS }), draw: c.timeoutDraw({ ...g, lastMoveAt: 0 })?.status,
        contactDraw: c.timeoutDraw({ ...g, contact: true, lastMoveAt: 0 }) ?? null };
    });
    assert(logic.wrongTurn === "not_your_turn" && logic.badRoll === "bad_roll", `snakes checks ${JSON.stringify(logic)}`);
    assert(logic.ladder === 38 && logic.ladderTurn === "a" && logic.sixTurn === "a" && logic.plainTurn === "b", `ladder / six ${JSON.stringify(logic)}`);
    assert(logic.over === 97 && logic.win[0] === "won" && logic.win[1] === "a" && logic.snake === 6, `exact 100 / snake ${JSON.stringify(logic)}`);
    assert(logic.stale && logic.draw === "draw" && logic.contactDraw === null, `3-day rule ${JSON.stringify(logic)}`);
    assert(logic.pass.join() === "14,b,true,1" && logic.passWrong === "not_your_turn", `timeout pass ${JSON.stringify(logic)}`);
    assert(/ladder/i.test(logic.rules) && /8 seconds/.test(logic.rules), "How to play: ladder extra roll + 8 s die");
    // 54b: 3D board first; every move walks box by box (both pieces, mine and the bot's), then slides.
    const walkCheck = async (turnIsMine, movesNow, label) => {
      await turnIsMine();
      if ((await page.getByTestId("bg-board").getAttribute("data-status")) !== "playing") return;
      await page.evaluate(() => {
        const el = document.querySelector("[data-testid=snakes-board]");
        window.__snSeq = [el.dataset.shown];
        window.__snObs?.disconnect();
        window.__snObs = new MutationObserver(() => {
          const v = el.dataset.shown;
          if (v !== window.__snSeq.at(-1)) window.__snSeq.push(v);
        });
        window.__snObs.observe(el, { attributes: true, attributeFilter: ["data-shown"] });
      });
      const before = await movesNow();
      await page.getByTestId("snakes-roll").click({ timeout: 20000 });
      await page.waitForFunction((b) => (Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0) > b, before, { timeout: 8000 });
      await page.waitForTimeout(300);
      await page.waitForFunction(() => document.querySelector("[data-testid=snakes-board]")?.dataset.busy === "0", null, { timeout: 30000 });
      const r = await page.evaluate(async () => {
        const { LADDERS, SNAKES } = await import("/src/lib/boardgames/snakes.ts");
        const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
        const seq = window.__snSeq.map((s) => s.split(",").map(Number));
        const bad = [];
        for (let i = 1; i < seq.length; i++) for (const w of [0, 1]) {
          const a = seq[i - 1][w], b = seq[i][w];
          if (a !== b && b !== a + 1 && LADDERS[a] !== b && SNAKES[a] !== b) bad.push([a, b]);
        }
        return { seq: window.__snSeq, bad, pos: JSON.parse(g.state).pos.join(","), shown: document.querySelector("[data-testid=snakes-board]").dataset.shown };
      });
      assert(r.bad.length === 0, `${label}: pieces must walk one box at a time ${JSON.stringify(r)}`);
      assert(r.shown === r.pos, `${label}: shown squares differ from the game ${JSON.stringify(r)}`);
      return r;
    };
    await boardGameUi(page, "snakes", async () => {
      await page.getByTestId("snakes-roll").click({ timeout: 20000 });
    }, async ({ turnIsMine, movesNow }) => {
      assert(await page.getByTestId("snakes-3d").count() === 1 && await page.getByTestId("snakes-2d").count() === 0, "3D board expected first");
      await page.locator("[data-testid=sn3d-host][data-loaded='1']").waitFor({ timeout: 30000 });
      const r3 = await walkCheck(turnIsMine, movesNow, "3D");
      if (r3) {
        await page.waitForFunction(() => document.querySelector("[data-testid=sn3d-host]")?.dataset.animating === "0", null, { timeout: 8000 });
        const d = await page.evaluate(() => document.querySelector("[data-testid=sn3d-host]").__drawn());
        assert(d === r3.pos, `3D pawns not on their squares: drawn ${d}, game ${r3.pos}`);
      }
      await page.screenshot({ path: path.join(OUT, "boardgame-snakes-3d.png") });
      fs.mkdirSync(path.resolve("assets-src/screens/games3d"), { recursive: true });
      await page.getByTestId("snakes-3d").screenshot({ path: path.resolve("assets-src/screens/games3d/snakes-3d-app.png") });
      // Manual switch to 2D: same box-by-box walk.
      await page.getByTestId("snakes-view").click();
      await page.getByTestId("snakes-2d").waitFor({ timeout: 5000 });
      await walkCheck(turnIsMine, movesNow, "2D");
      // BUG-080: a failed save shows the die again with a message and a fresh countdown.
      await turnIsMine();
      if ((await page.getByTestId("bg-board").getAttribute("data-status")) === "playing") {
        await page.getByTestId("snakes-roll").waitFor({ timeout: 30000 });
        const before = await movesNow();
        await page.evaluate(() => { window.__rmFailBoardWrite = 1; });
        await page.getByTestId("snakes-roll").click({ timeout: 20000 });
        await page.getByTestId("snakes-roll-error").waitFor({ timeout: 5000 });
        const left = Number(await page.getByTestId("snakes-roll").getAttribute("data-left"));
        assert(left >= 7, `countdown should restart after a failed roll (${left})`);
        assert((await movesNow()) === before, "failed roll must not count as a move");
        await page.getByTestId("snakes-roll").click({ timeout: 5000 });
        await page.waitForFunction((b) => (Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0) > b, before, { timeout: 8000 });
        await page.waitForFunction(() => document.querySelector("[data-testid=snakes-board]")?.dataset.busy === "0", null, { timeout: 30000 });
      }
      // 3D fails (model can't load) -> 2D fallback by itself.
      await page.route("**/games3d/snakes.glb", (r) => r.abort());
      await page.reload();
      await page.getByTestId("snakes-2d").waitFor({ timeout: 30000 });
      assert(await page.getByTestId("snakes-3d").count() === 0, "2D fallback expected when the 3D model fails");
      await page.unroute("**/games3d/snakes.glb");
      // vc19: big die with an 8 s ring; not tapped -> the turn passes to the bot.
      await turnIsMine();
      if ((await page.getByTestId("bg-board").getAttribute("data-status")) === "playing") {
        await page.getByTestId("snakes-roll").waitFor({ timeout: 30000 });
        const left = Number(await page.getByTestId("snakes-roll").getAttribute("data-left"));
        assert(left >= 1 && left <= 8, `countdown should show 8..1 s (${left})`);
        const before = await movesNow();
        await page.waitForFunction((b) => {
          const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
          return g && g.moves > b && JSON.parse(g.state).last?.pass === true;
        }, before, { timeout: 15000 });
        await page.getByTestId("snakes-passed").waitFor({ timeout: 10000 }).catch(() => {});
      }
    });
  },

  async checkers(page) {
    const logic = await page.evaluate(async () => {
      const c = await import("/src/lib/boardgames/core.ts");
      const k = await import("/src/lib/boardgames/checkers.ts");
      const def = k.checkers;
      let g = { ...c.newInvite(def, "a", "b", false), status: "playing" };
      const first = k.legalCheckers(def.init(), 0).length;
      const back = c.applyBoardMove(def, g, "a", { from: 40, to: 49 }); // backwards onto a piece
      const ok = c.applyBoardMove(def, g, "a", { from: 40, to: 33 });
      // Forced capture + double jump: a man at 44, foes at 35 and 19 -> must jump 44->26, then 26->12.
      const B = (pieces) => { const a = Array(64).fill("."); for (const [i, p] of pieces) a[i] = p; return a.join(""); };
      const s1 = { b: B([[44, "a"], [35, "z"], [19, "z"], [1, "z"], [62, "a"]]), jump: -1, quiet: 0, last: null };
      const forced = k.legalCheckers(s1, 0);
      let g2 = { ...g, state: JSON.stringify(s1) };
      const step = c.applyBoardMove(def, g2, "a", { from: 62, to: 53 });
      g2 = c.applyBoardMove(def, g2, "a", { from: 44, to: 26 });
      const again = g2.turn;
      g2 = c.applyBoardMove(def, g2, "a", { from: 26, to: 12 });
      const after = JSON.parse(g2.state);
      // Promotion + win: the last foe piece is taken.
      const s3 = { b: B([[10, "a"], [55, "z"]]), jump: -1, quiet: 0, last: null };
      const prom = c.applyBoardMove(def, { ...g, state: JSON.stringify(s3) }, "a", { from: 10, to: 3 });
      const s4 = { b: B([[19, "A"], [10, "z"]]), jump: -1, quiet: 0, last: null };
      const win = c.applyBoardMove(def, { ...g, state: JSON.stringify(s4) }, "a", { from: 19, to: 1 });
      return { first, back, okTurn: ok.turn, forced: forced.map((m) => m.to), step, again, after: [after.b[12], after.b[35], after.b[19], g2.turn],
        prom: JSON.parse(prom.state).b[3], win: [win.status, win.winner] };
    });
    assert(logic.first === 7 && logic.back === "illegal" && logic.okTurn === "b", `checkers basics ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.forced) === "[26]" && logic.step === "illegal" && logic.again === "a", `forced capture ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.after) === JSON.stringify(["a", ".", ".", "b"]), `double jump ${JSON.stringify(logic)}`);
    assert(logic.prom === "A" && logic.win[0] === "won" && logic.win[1] === "a", `king / win ${JSON.stringify(logic)}`);
    await boardGameUi(page, "checkers", async () => {
      const sel = page.locator("[data-testid^=ck-][data-movable]").first();
      await sel.click();
      await page.locator("[data-testid^=ck-][data-target]").first().click();
    });
  },

  async ludo(page) {
    const logic = await page.evaluate(async () => {
      const c = await import("/src/lib/boardgames/core.ts");
      const { ludo } = await import("/src/lib/boardgames/ludo.ts");
      const g = { ...c.newInvite(ludo, "a", "b", false), status: "playing" };
      const st = (s) => ({ ...g, state: JSON.stringify(s) });
      const S = (t0, t1, extra = {}) => ({ t: [t0, t1], roll: 0, sixes: 0, last: null, ...extra });
      const pickFirst = c.applyBoardMove(ludo, g, "a", { token: 0 });
      const noSix = c.applyBoardMove(ludo, g, "a", { roll: 4 }); // all in the yard: pass
      const six = c.applyBoardMove(ludo, g, "a", { roll: 6 });
      const out = c.applyBoardMove(ludo, six, "a", { token: 2 });
      // Capture: red piece at 3 rolls 2 -> square 5; yellow piece at progress 31 = square 5.
      const cut = c.applyBoardMove(ludo, st(S([3, -1, -1, -1], [31, -1, -1, -1], { roll: 2 })), "a", { token: 0 });
      // Safe square 8: no capture (yellow at progress 34 = square 8).
      const safe = c.applyBoardMove(ludo, st(S([6, -1, -1, -1], [34, -1, -1, -1], { roll: 2 })), "a", { token: 0 });
      const overshoot = c.applyBoardMove(ludo, st(S([54, -1, -1, -1], [-1, -1, -1, -1], { roll: 5 })), "a", { token: 0 });
      const win = c.applyBoardMove(ludo, st(S([54, 56, 56, 56], [-1, -1, -1, -1], { roll: 2 })), "a", { token: 0 });
      const third = c.applyBoardMove(ludo, st(S([5, -1, -1, -1], [-1, -1, -1, -1], { sixes: 2 })), "a", { roll: 6 });
      return { pickFirst, noSixTurn: noSix.turn, sixTurn: six.turn, out: [JSON.parse(out.state).t[0][2], out.turn],
        cut: [JSON.parse(cut.state).t[1][0], cut.turn], safe: [JSON.parse(safe.state).t[1][0], safe.turn],
        overshoot, win: [win.status, win.winner], third: [JSON.parse(third.state).roll, third.turn] };
    });
    assert(logic.pickFirst === "roll_first" && logic.noSixTurn === "b" && logic.sixTurn === "a", `ludo roll ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.out) === JSON.stringify([0, "a"]), `six brings a piece out + roll again ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.cut) === JSON.stringify([-1, "a"]) && JSON.stringify(logic.safe) === JSON.stringify([34, "b"]), `capture / safe ${JSON.stringify(logic)}`);
    assert(logic.overshoot === "illegal" && logic.win[0] === "won" && logic.win[1] === "a", `exact home / win ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.third) === JSON.stringify([0, "b"]), `three sixes lose the turn ${JSON.stringify(logic)}`);
    // 54b: picking a piece works on the 3D board (tap the pawn) and on the 2D grid.
    const ludoPick = async () => {
      await page.waitForFunction(() => document.querySelector("[data-testid=ludo-board]")?.dataset.busy === "0", null, { timeout: 30000 });
      if (await page.getByTestId("ludo-roll").count()) return page.getByTestId("ludo-roll").click({ timeout: 10000 });
      if (await page.getByTestId("ludo-3d").count()) {
        const i = await page.evaluate(async () => {
          const { movableTokens } = await import("/src/lib/boardgames/ludo.ts");
          const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
          const side = g.players.indexOf(g.turn);
          return [side, movableTokens(JSON.parse(g.state), side)[0]];
        });
        await page.locator("[data-testid=lu3d-host][data-loaded='1']").waitFor({ timeout: 30000 });
        const pt = await page.evaluate(([w, k]) => document.querySelector("[data-testid=lu3d-host]").__pawnPoint(w, k), i);
        return page.mouse.click(pt.x, pt.y);
      }
      return page.locator("[data-testid^=ludo-token-][data-movable]").first().click();
    };
    // 54b: every move walks one box at a time (mine and the bot's), never straight to the target.
    const ludoWalk = async (turnIsMine, movesNow, label) => {
      await turnIsMine();
      if ((await page.getByTestId("bg-board").getAttribute("data-status")) !== "playing") return null;
      // put one piece of each side on the track so a move is always possible
      await page.evaluate(() => {
        const all = JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}");
        const id = Object.keys(all)[0];
        const g = all[id];
        const side = g.players.indexOf(g.turn);
        const t = [[-1, -1, -1, -1], [-1, -1, -1, -1]];
        t[side] = [10, -1, -1, -1];
        t[1 - side] = [3, -1, -1, -1];
        all[id] = { ...g, state: JSON.stringify({ t, roll: 0, sixes: 0, last: null }) };
        localStorage.setItem("radiusmeet.boardgames.v1", JSON.stringify(all));
      });
      await page.reload();
      await page.getByTestId("ludo-board").waitFor({ timeout: 15000 });
      if (label === "2D" && (await page.getByTestId("ludo-3d").count())) await page.getByTestId("ludo-view").click();
      await page.evaluate(() => {
        const el = document.querySelector("[data-testid=ludo-board]");
        window.__luSeq = [el.dataset.shown];
        window.__luObs?.disconnect();
        window.__luObs = new MutationObserver(() => {
          const v = el.dataset.shown;
          if (v !== window.__luSeq.at(-1)) window.__luSeq.push(v);
        });
        window.__luObs.observe(el, { attributes: true, attributeFilter: ["data-shown"] });
      });
      await turnIsMine();
      const before = await movesNow();
      await ludoPick(); // roll
      await page.getByTestId("ludo-pick").waitFor({ timeout: 10000 });
      await ludoPick(); // piece
      await page.waitForFunction((b) => (Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0) >= b + 2, before, { timeout: 30000 });
      await page.waitForTimeout(400);
      await page.waitForFunction(() => document.querySelector("[data-testid=ludo-board]")?.dataset.busy === "0", null, { timeout: 30000 });
      const r = await page.evaluate(() => {
        const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
        const seq = window.__luSeq.map((s) => s.split("|").map((x) => x.split(",").map(Number)));
        const bad = [];
        let hops = 0;
        for (let i = 1; i < seq.length; i++) for (const w of [0, 1]) for (let k = 0; k < 4; k++) {
          const a = seq[i - 1][w][k], b = seq[i][w][k];
          if (a === b) continue;
          if (b === a + 1) hops++;
          else if (!(a === -1 && b === 0) && b !== -1) bad.push([w, k, a, b]);
        }
        const st = JSON.parse(g.state);
        return { seq: window.__luSeq, bad, hops, pos: st.t.map((x) => x.join(",")).join("|"), shown: document.querySelector("[data-testid=ludo-board]").dataset.shown };
      });
      assert(r.bad.length === 0, `${label}: ludo pieces must walk one box at a time ${JSON.stringify(r)}`);
      assert(r.hops >= 1, `${label}: no box-by-box walk seen ${JSON.stringify(r)}`);
      assert(r.shown === r.pos, `${label}: shown squares differ from the game ${JSON.stringify(r)}`);
      return r;
    };
    await boardGameUi(page, "ludo", async () => {
      await ludoPick();
    }, async ({ turnIsMine, movesNow }) => {
      assert(await page.getByTestId("ludo-3d").count() === 1 && await page.getByTestId("ludo-2d").count() === 0, "3D ludo board expected first");
      await page.locator("[data-testid=lu3d-host][data-loaded='1']").waitFor({ timeout: 30000 });
      const r3 = await ludoWalk(turnIsMine, movesNow, "3D");
      if (r3) {
        // BUG-082: the demo bot keeps playing, so compare the drawn pawns with the CURRENT game state, read inside the wait
        const curLudo = () => {
          const h = document.querySelector("[data-testid=lu3d-host]");
          const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
          const pos = g ? JSON.parse(g.state).t.map((x) => x.join(",")).join("|") : "";
          return { d: h?.__drawn?.(), pos };
        };
        await page.waitForFunction(`(${curLudo})().d === (${curLudo})().pos`, null, { timeout: 15000 }).catch(() => {});
        const { d, pos } = await page.evaluate(`(${curLudo})()`);
        assert(d === pos, `3D ludo pawns not on their squares: drawn ${d}, game ${pos}`);
      }
      await page.screenshot({ path: path.join(OUT, "boardgame-ludo-3d.png") });
      fs.mkdirSync(path.resolve("assets-src/screens/games3d"), { recursive: true });
      await page.getByTestId("ludo-3d").screenshot({ path: path.resolve("assets-src/screens/games3d/ludo-3d-app.png") });
      // Manual switch to 2D: same box-by-box walk.
      await ludoWalk(turnIsMine, movesNow, "2D");
      // 3D fails (model can't load) -> 2D fallback by itself.
      await page.route("**/games3d/ludo.glb", (r) => r.abort());
      await page.reload();
      await page.getByTestId("ludo-2d").waitFor({ timeout: 30000 });
      assert(await page.getByTestId("ludo-3d").count() === 0, "2D fallback expected when the 3D ludo model fails");
      await page.unroute("**/games3d/ludo.glb");
    });
  },

  async chess(page) {
    const logic = await page.evaluate(async () => {
      const c = await import("/src/lib/boardgames/core.ts");
      const { chess, legalChess } = await import("/src/lib/boardgames/chess.ts");
      const sq = (n) => (8 - Number(n[1])) * 8 + (n.charCodeAt(0) - 97);
      const g0 = { ...c.newInvite(chess, "a", "b", false), status: "playing" };
      const play = (g, list) => {
        for (const [i, mv] of list.entries()) {
          const [f, t, promo] = mv.split("-");
          const r = c.applyBoardMove(chess, g, i % 2 === 0 ? g.turn : g.turn, { from: sq(f), to: sq(t), promo });
          if (typeof r === "string") return `${mv}: ${r}`;
          g = r;
        }
        return g;
      };
      const S = (b, extra = {}) => ({ ...g0, state: JSON.stringify({ b, c: "", ep: -1, half: 0, last: null, check: false, ...extra }) });
      const B = (pieces) => { const a = Array(64).fill("."); for (const [n, p] of pieces) a[sq(n)] = p; return a.join(""); };
      const first = legalChess(chess.init(), 0).length;
      const wrongTurn = c.applyBoardMove(chess, g0, "b", { from: sq("e7"), to: sq("e5") });
      const bad = c.applyBoardMove(chess, g0, "a", { from: sq("e2"), to: sq("e5") });
      const mate = play(g0, ["f2-f3", "e7-e5", "g2-g4", "d8-h4"]);
      // Castling both ways, not through check.
      const cs = S(B([["e1", "K"], ["h1", "R"], ["a1", "R"], ["e8", "k"]]), { c: "KQ" });
      const oo = c.applyBoardMove(chess, cs, "a", { from: sq("e1"), to: sq("g1") });
      const blocked = c.applyBoardMove(chess, S(B([["e1", "K"], ["h1", "R"], ["e8", "k"], ["f8", "r"]]), { c: "K" }), "a", { from: sq("e1"), to: sq("g1") });
      // En passant.
      const ep = play(S(B([["e1", "K"], ["e8", "k"], ["e5", "P"], ["d7", "p"]]), {}), ["e1-e2", "d7-d5", "e5-d6"]);
      // Promotion to a knight; pinned piece can't move; stalemate.
      const pr = c.applyBoardMove(chess, S(B([["e1", "K"], ["e8", "k"], ["a7", "P"]])), "a", { from: sq("a7"), to: sq("a8"), promo: "n" });
      const pin = c.applyBoardMove(chess, S(B([["e1", "K"], ["e2", "B"], ["e8", "r"], ["a8", "k"]])), "a", { from: sq("e2"), to: sq("d3") });
      const stale = c.applyBoardMove(chess, S(B([["a8", "k"], ["c6", "K"], ["b5", "Q"]])), "a", { from: sq("b5"), to: sq("b6") });
      const bare = c.applyBoardMove(chess, S(B([["a8", "k"], ["e4", "K"], ["e5", "p"]])), "a", { from: sq("e4"), to: sq("e5") });
      return { first, wrongTurn, bad, mate: typeof mate === "string" ? mate : [mate.status, mate.winner],
        oo: [JSON.parse(oo.state).b[sq("g1")], JSON.parse(oo.state).b[sq("f1")]], blocked,
        ep: typeof ep === "string" ? ep : JSON.parse(ep.state).b[sq("d5")],
        pr: JSON.parse(pr.state).b[sq("a8")], pin, stale: stale.status, bare: bare.status };
    });
    assert(logic.first === 20 && logic.wrongTurn === "not_your_turn" && logic.bad === "illegal", `chess basics ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.mate) === JSON.stringify(["won", "b"]), `fool's mate ${JSON.stringify(logic)}`);
    assert(JSON.stringify(logic.oo) === JSON.stringify(["K", "R"]) && logic.blocked === "illegal", `castling ${JSON.stringify(logic)}`);
    assert(logic.ep === "." && logic.pr === "N" && logic.pin === "illegal", `en passant / promotion / pin ${JSON.stringify(logic)}`);
    assert(logic.stale === "draw" && logic.bare === "draw", `stalemate / bare kings ${JSON.stringify(logic)}`);
    await boardGameUi(page, "chess", async () => {
      // 54b-fix: 3D is always first; these quick turns use the 2D grid (manual 2D/3D switch).
      if (await page.getByTestId("ch-3d").count()) await page.getByTestId("ch-view").click();
      await page.locator("[data-testid^=ch-][data-movable]").first().click();
      await page.locator("[data-testid^=ch-][data-target]").first().click();
      if (await page.getByTestId("ch-promo").count()) await page.getByTestId("ch-promo-q").click();
    }, async ({ boardSel, turnIsMine, movesNow }) => {
      // 54b-fix: 3D opens first on every device (even software WebGL); no saved 2D choice after a reload.
      assert(await page.getByTestId("ch-3d").count() === 1 && await page.getByTestId("ch-0").count() === 0, "3D board expected first");
      await page.locator("[data-testid=ch3d-host][data-loaded='1']").waitFor({ timeout: 30000 });
      if ((await boardSel.getAttribute("data-status")) === "playing") {
        await turnIsMine();
        const mv = await page.evaluate(async () => {
          const { legalChess } = await import("/src/lib/boardgames/chess.ts");
          const g = Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0];
          const st = JSON.parse(g.state);
          const side = g.players.indexOf(g.turn) === 0 ? 0 : 1;
          const all = [0, 1].flatMap((sd) => legalChess(st, sd).map((m) => ({ ...m, sd })));
          const pick = all.find((m) => !m.promo && st.b[m.to] === "." && m.sd === side) || all.find((m) => !m.promo && st.b[m.to] === ".");
          return pick;
        });
        assert(mv, "no legal chess move found for the 3D tap test");
        const before = await movesNow();
        const tapSq = async (sq) => {
          const pt = await page.evaluate((q) => document.querySelector("[data-testid=ch3d-host]").__sqPoint(q), sq);
          await page.mouse.click(pt.x, pt.y);
        };
        await tapSq(mv.from);
        await tapSq(mv.to);
        await page.waitForFunction((b) => (Object.values(JSON.parse(localStorage.getItem("radiusmeet.boardgames.v1") || "{}"))[0]?.moves ?? 0) > b, before, { timeout: 8000 });
        // the move lands in storage a moment before the scene picks it up: wait for the drawn pieces too
        await page.waitForFunction(() => { const h = document.querySelector("[data-testid=ch3d-host]"); return h?.dataset.animating === "0" && h.__drawn() === h.dataset.board; }, null, { timeout: 8000 }).catch(() => {});
      }
      // Every drawn piece sits on its own square, no leftovers (e.g. a captured piece that never sank).
      {
        const d = await page.evaluate(() => {
          const h = document.querySelector("[data-testid=ch3d-host]");
          return { drawn: h.__drawn(), board: h.dataset.board };
        });
        assert(d.drawn === d.board, `3D pieces differ from the board: ${JSON.stringify(d)}`);
      }
      await page.screenshot({ path: path.join(OUT, "boardgame-chess-3d.png") });
      // Colour rule: a1 dark, h1 light (light square at each player's bottom-right) in 2D.
      await page.getByTestId("ch-view").click();
      await page.getByTestId("ch-0").waitFor({ timeout: 5000 });
      {
        const bg = (sq) => page.getByTestId(`ch-${sq}`).evaluate((e) => getComputedStyle(e).backgroundColor);
        const [a1, h1, a8, d1, d8] = await Promise.all([56, 63, 0, 59, 3].map(bg));
        const lum = (c) => c.match(/\d+/g).slice(0, 3).reduce((a, b) => a + +b, 0);
        assert(lum(h1) > lum(a1) && a8 === h1 && d1 === h1 && d8 === a1, `square colours wrong ${JSON.stringify({ a1, h1, a8, d1, d8 })}`);
      }
      // 3D fails (model can't load) -> 2D fallback by itself.
      await page.route("**/games3d/chess.glb", (r) => r.abort());
      await page.reload();
      await page.getByTestId("ch-0").waitFor({ timeout: 30000 });
      assert(await page.getByTestId("ch-3d").count() === 0, "2D fallback expected when the 3D model fails");
      await page.unroute("**/games3d/chess.glb");
    });
  },

  async paywall(page) {
    // Default mode: switch is OFF, text chat is free and unlimited.
    await freshUser(page, { email: "pwoff@t.io" });
    const off = await inApp(page, async ({ api, store, economy }) => {
      const peer = api.DUMMY_PROFILES.find((p) => p.gender === "woman");
      const { conversationId: c } = await api.openChat({ data: { peerId: peer.id, peerKind: "sample" } });
      const before = store.getWallet().credits;
      let allOk = true;
      for (let i = 0; i < economy.ECONOMY.freeMessagesPerDayMen + 3; i++) {
        const r = await api.sendMessage({ data: { conversationId: c, body: "m" + i } });
        allOk = allOk && r.ok;
      }
      for (let i = 0; i < economy.ECONOMY.freeReadsPerChat + 2; i++) await api.deliverSampleReply({ data: { conversationId: c } });
      const chat = await api.getChat({ data: { conversationId: c } });
      return {
        flag: economy.CHAT_PAYWALL_ENABLED, enabled: economy.isChatPaywallEnabled(), allOk,
        spent: before - store.getWallet().credits, locked: chat.messages.filter((m) => m.locked).length,
        canOpen: store.canOpenNewChat().ok, sendsLeft: store.freeSendsLeft(c), perDay: store.freeMessagesPerDay(),
      };
    });
    if (!off.flag) {
      assert(!off.enabled, "paywall should be off by default");
      assert(off.allOk && off.spent === 0, "texts should be free with paywall off");
      assert(off.locked === 0, "peer replies should not be locked with paywall off");
      // Task 107: demo chats are free and don't use the daily free messages; no chat-count limit.
      assert(off.canOpen && off.sendsLeft === off.perDay, "no chat limit with paywall off; demo texts don't use the daily free count");
    }

    // Paywall ON (runtime override, same code path as CHAT_PAYWALL_ENABLED = true).
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    await freshUser(page, { email: "pwon@t.io" });
    const on = await inApp(page, async ({ api, store, economy }) => {
      const E = economy.ECONOMY;
      const out = { E, enabled: economy.isChatPaywallEnabled() };
      // Real members (paid features never apply to demo profiles, task 50).
      const tag = `pw-${Date.now()}`;
      const { conversationId: c } = await api.openChat({ data: { peerId: tag + "-a", peerKind: "user" } });
      // free sends: daily, counted across ALL chats (task 16) -> split them over two chats
      const { conversationId: c2 } = await api.openChat({ data: { peerId: tag + "-b", peerKind: "user" } });
      // The member's replies arrive like Firestore messages: locked once the free reads are used.
      const peerSays = (conv, body) => store.appendMessage(conv, { sender: "peer", body, kind: "text", locked: !store.nextPeerReplyShouldBeFree(conv) });
      out.freeResults = [];
      for (let i = 0; i < E.freeMessagesPerDayMen; i++) {
        const r = await api.sendMessage({ data: { conversationId: i % 2 ? c2 : c, body: "f" + i } });
        out.freeResults.push(r.ok);
      }
      out.sendsLeftAfterFree = store.freeSendsLeft(c);
      // over quota with 0 credits -> paywall
      out.broke = await api.sendMessage({ data: { conversationId: c, body: "nope" } });
      // peer replies: first freeReadsPerChat free, then locked
      for (let i = 0; i < E.freeReadsPerChat + 2; i++) peerSays(c, "reply " + i);
      const chat = await api.getChat({ data: { conversationId: c } });
      const peerTexts = chat.messages.filter((m) => m.sender === "peer" && m.kind === "text");
      out.freePeer = peerTexts.filter((m) => !m.locked).length;
      out.lockedPeer = peerTexts.filter((m) => m.locked).length;
      out.chatPaywallFlag = chat.wallet.chat_paywall;
      // locked text without a plan cannot be read for free
      const lockedMsg = peerTexts.find((m) => m.locked);
      out.unlockNoPlan = lockedMsg ? await api.unlockChatMessage({ data: { messageId: lockedMsg.id } }) : null;
      // inbox teaser (no plan yet)
      const inbox = await api.listInbox();
      out.teaser = inbox.conversations.find((x) => x.id === c);
      // max free chats without a plan
      out.convCountBefore = store.listConversations().length;
      for (let i = 0; i < E.freeChatsOnSignup + 5 && store.canOpenNewChat().ok; i++) {
        await api.openChat({ data: { peerId: "d-limit-" + i, peerKind: "user" } });
      }
      out.convCount = store.listConversations().length;
      out.canOpen = store.canOpenNewChat();
      out.overLimit = await api.openChat({ data: { peerId: "d-limit-test", peerKind: "user" } });
      // Demo profiles are always free: no chat limit, free texts, nothing locked (task 50).
      const demo = api.DUMMY_PROFILES.find((p) => p.gender === "woman" && !store.listConversations().some((x) => x.peerId === p.id));
      out.demoOpen = await api.openChat({ data: { peerId: demo.id, peerKind: "sample" } });
      if (out.demoOpen.ok) {
        const dc = out.demoOpen.conversationId;
        out.demoSend = await api.sendMessage({ data: { conversationId: dc, body: "demo hi" } });
        for (let i = 0; i < E.freeReadsPerChat + 2; i++) await api.deliverSampleReply({ data: { conversationId: dc } });
        out.demoLocked = (await api.getChat({ data: { conversationId: dc } })).messages.filter((m) => m.locked).length;
      }
      // with credits -> charged per message (any purchase also gives a plan, so do this last)
      store.addCredits(10);
      const b = store.getWallet().credits;
      out.paid = await api.sendMessage({ data: { conversationId: c, body: "paid1" } });
      out.paidCost = b - store.getWallet().credits;
      out.canOpenWithPlan = store.canOpenNewChat().ok;
      localStorage.removeItem("radiusmeet.chatPaywall");
      out.offAgain = economy.isChatPaywallEnabled();
      return out;
    });
    assert(on.enabled, "paywall override did not turn it on");
    assert(on.freeResults.length === on.E.freeMessagesPerDayMen && on.freeResults.every(Boolean), "free sends should succeed");
    assert(on.sendsLeftAfterFree === 0, "free sends left should be 0 after the free quota");
    assert(!on.broke.ok && on.broke.reason === "paywall", "send past free quota with 0 credits should hit paywall");
    assert(on.paid.ok && on.paidCost === on.E.sendMessageCredits, `paid send should cost ${on.E.sendMessageCredits}, cost ${on.paidCost}`);
    assert(on.freePeer === on.E.freeReadsPerChat && on.lockedPeer === 2, `first ${on.E.freeReadsPerChat} peer replies free, rest locked (free ${on.freePeer}, locked ${on.lockedPeer})`);
    assert(on.chatPaywallFlag === true, "getChat should report chat_paywall");
    assert(on.unlockNoPlan && !on.unlockNoPlan.ok, "locked text should not unlock for free without a plan");
    assert(on.teaser && on.teaser.locked_preview, "inbox should show locked teaser with paywall on");
    assert(on.convCount === Math.max(on.convCountBefore, on.E.freeChatsOnSignup), `chat limit should stop at ${on.E.freeChatsOnSignup} chats, got ${on.convCount}`);
    assert(!on.canOpen.ok && on.canOpen.reason === "chat_limit", "canOpenNewChat should block past free chat limit");
    assert(!on.overLimit.ok && on.overLimit.reason === "chat_limit", "openChat should hit chat_limit");
    assert(on.canOpenWithPlan, "a plan should lift the chat limit");
    assert(on.demoOpen.ok, "demo profiles must not count toward / be blocked by the chat limit");
    assert(on.demoSend.ok, "texting a demo profile must be free even after the daily free messages");
    assert(on.demoLocked === 0, "demo profile replies must never be locked");
    if (!off.flag) assert(!on.offAgain, "removing override should turn paywall off again");
  },

  // Task 106: regular gifts are free while the paywall is off; with it on they cost sendGiftCredits.
  async gifts(page) {
    await freshUser(page, { email: "gift@t.io" });
    const { conversationId } = await openMemberChat(page, "gift");
    // Task 107: regular gifts cost ECONOMY.sendGiftCredits (1) with the paywall off too.
    const off = await inApp(page, async ({ api, store, economy, arg }) => {
      store.addCredits(5);
      const c0 = store.getWallet().credits;
      const g = await api.sendGift({ data: { conversationId: arg, giftId: economy.GIFT_PRESETS[0].id } });
      return { g, spent: c0 - store.getWallet().credits, cost: economy.ECONOMY.sendGiftCredits };
    }, conversationId);
    assert(off.g.ok && !off.g.free && off.spent === off.cost && off.cost === 1, `paywall off: regular gift must cost 1 (spent ${off.spent})`);
    await page.goto(`${BASE}/chats/${conversationId}`);
    await page.getByTestId("price-note").waitFor({ timeout: 15000 });
    assert(/Early prices, will change when token packs launch/.test(await page.getByTestId("price-note").innerText()), "chat early-prices note missing");
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    try {
      const r = await inApp(
        page,
        async ({ api, store, economy, arg }) => {
          const gid = economy.GIFT_PRESETS[0].id;
          store.addCredits(-store.getWallet().credits);
          const broke = await api.sendGift({ data: { conversationId: arg, giftId: gid } });
          store.addCredits(20);
          const before = store.getWallet().credits;
          const ok = await api.sendGift({ data: { conversationId: arg, giftId: gid } });
          const after = store.getWallet().credits;
          const unknown = await api.sendGift({ data: { conversationId: arg, giftId: "nope" } });
          return { broke, ok, spent: before - after, cost: economy.ECONOMY.sendGiftCredits, unknown };
        },
        conversationId,
      );
      assert(!r.broke.ok && r.broke.reason === "tokens" && /Not enough tokens/.test(r.broke.message), "gift with 0 credits should say Not enough tokens");
      assert(r.ok.ok && r.spent === r.cost, `gift should cost ${r.cost}, spent ${r.spent}`);
      assert(!r.unknown.ok, "unknown gift accepted");
    } finally {
      await page.evaluate(() => localStorage.removeItem("radiusmeet.chatPaywall"));
    }
  },

  // Task 77 step B + task 106: four 3D gifts in chat. They always cost tokens (rose + balloon 1,
  // ring + crown 2), paywall on or off; "Not enough tokens" when short. Picker, history, 3D popup.
  async gifts3d(page) {
    await freshUser(page, { email: "g3d@t.io", gender: "woman" });
    const { conversationId } = await openMemberChat(page, "g3d");
    const r = await inApp(page, async ({ api, store, economy, arg }) => {
      const ids = economy.GIFT_3D_PRESETS.map((g) => g.id);
      store.addCredits(-store.getWallet().credits);
      const broke = await api.sendGift({ data: { conversationId: arg, giftId: "rose-bouquet" } });
      store.addCredits(6);
      const sends = [];
      const spent = [];
      for (const id of ids) {
        const b = store.getWallet().credits;
        sends.push(await api.sendGift({ data: { conversationId: arg, giftId: id } }));
        spent.push(b - store.getWallet().credits);
      }
      const short = await api.sendGift({ data: { conversationId: arg, giftId: "royal-crown" } });
      const chat = await api.getChat({ data: { conversationId: arg } });
      return { ids, broke, sends, spent, short, left: store.getWallet().credits, w: chat.wallet,
        hist: chat.messages.filter((m) => m.kind === "gift").map((m) => m.payload) };
    }, conversationId);
    assert(r.ids.join() === "rose-bouquet,heart-balloon,diamond-ring,royal-crown", "the four 3D gifts");
    assert(!r.broke.ok && r.broke.reason === "tokens" && /Not enough tokens/.test(r.broke.message), "3D gift with 0 tokens should say Not enough tokens");
    assert(r.sends.every((x) => x.ok && !x.free) && r.spent.join() === "1,1,2,2", `3D gift prices wrong: ${r.spent.join()}`);
    assert(!r.short.ok && r.short.reason === "tokens" && r.left === 0, "short of tokens should refuse the gift");
    assert(r.w.free_3d_gifts === false, "3D gifts must not be free in a member chat");
    assert(r.hist.length === 4 && r.hist[0] === "rose-bouquet", "3D gifts should be in the chat history");

    // Paywall ON: same per-gift price.
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    try {
      await freshUser(page, { email: "g3dOn@t.io" });
      const c2 = (await openMemberChat(page, "g3don")).conversationId;
      const on = await inApp(page, async ({ api, store, economy, arg }) => {
        store.addCredits(20);
        const b = store.getWallet().credits;
        const paid = await api.sendGift({ data: { conversationId: arg, giftId: "royal-crown" } });
        return { paid, spent: b - store.getWallet().credits, cost: economy.GIFT_3D_PRICES["royal-crown"] };
      }, c2);
      assert(on.paid.ok && on.spent === on.cost, `paywall on: 3D gift should cost ${on.cost}, spent ${on.spent}`);
    } finally {
      await page.evaluate(() => localStorage.removeItem("radiusmeet.chatPaywall"));
    }

    // UI: "Not enough tokens" note with 0 tokens, prices on the picker, token chip in the header.
    await freshUser(page, { email: "g3dBroke@t.io", gender: "woman" }); // no daily reward for women
    const c4 = (await openMemberChat(page, "g3dbroke")).conversationId;
    await inApp(page, async ({ store }) => store.addCredits(-store.getWallet().credits));
    await page.goto(`${BASE}/chats/${c4}`);
    await page.getByTestId("chat-token-chip").waitFor({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await inApp(page, async ({ store }) => store.addCredits(-store.getWallet().credits)); // founding credits etc.
    await page.reload();
    await page.getByTestId("chat-token-chip").waitFor({ timeout: 15000 });
    await page.waitForTimeout(500);
    { const chip = (await page.getByTestId("chat-token-chip").innerText()).trim(); const w = await inApp(page, async ({ store }) => store.getWallet().credits); assert(w === 0 && chip.endsWith(" 0"), `token chip should show 0: chip "${chip}", wallet ${w}`); }
    await page.getByRole("button", { name: "🎁" }).click();
    await page.getByTestId("gift3d-picker").waitFor({ timeout: 15000 });
    assert((await page.getByTestId("gift3d-price-rose-bouquet").innerText()) === "1 token", "rose price label");
    assert((await page.getByTestId("gift3d-price-royal-crown").innerText()) === "2 tokens", "crown price label");
    await page.getByTestId("gift3d-pick-rose-bouquet").click();
    await page.getByTestId("gift3d-note").getByText(/Not enough tokens/).waitFor({ timeout: 10000 });
    assert(/\/chats\//.test(page.url()), "Not enough tokens must not jump to the wallet");

    // UI: picker with 4 thumbnails, send one, history entry + popup; incoming gift pops up.
    await freshUser(page, { email: "g3dUi@t.io" });
    const c3 = (await openMemberChat(page, "g3dui")).conversationId;
    await inApp(page, async ({ store }) => store.addCredits(10));
    await page.goto(`${BASE}/chats/${c3}`);
    await page.getByRole("button", { name: "🎁" }).click();
    await page.getByTestId("gift3d-picker").waitFor({ timeout: 15000 });
    assert((await page.locator('[data-testid^="gift3d-pick-"] img').count()) === 4, "picker should show 4 3D gift thumbnails");
    await page.getByTestId("gift3d-pick-diamond-ring").click();
    await page.locator('[data-testid="gift3d-message"][data-gift="diamond-ring"]').waitFor({ timeout: 15000 });
    await page.locator('[data-testid="gift3d-popup"][data-gift="diamond-ring"]').waitFor({ timeout: 15000 });
    // BUG-058: chat opens at the newest message and scrolls to the bottom after sending.
    await inApp(page, async ({ api, arg }) => { for (let i = 0; i < 25; i++) await api.sendMessage({ data: { conversationId: arg, body: "fill " + i } }); }, c3);
    await page.reload();
    const list = page.getByTestId("chat-list");
    await list.waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    const gap = () => list.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight);
    assert((await gap()) < 40, "chat should open scrolled to the newest message");
    await list.evaluate((el) => { el.scrollTop = 0; el.dispatchEvent(new Event("scroll")); });
    await page.getByPlaceholder(/Message/).fill("scroll check");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText("scroll check").last().waitFor({ timeout: 10000 });
    await page.waitForTimeout(800);
    assert((await gap()) < 40, "chat should scroll to the bottom after sending");
    await page.locator('[data-testid="gift3d-popup"]').waitFor({ state: "detached", timeout: 40000 });
    // Incoming gift from the peer (as the Firestore listener would add it) -> popup for the receiver.
    await inApp(page, async ({ store, arg }) => {
      store.appendMessage(arg, { sender: "peer", body: "👑 Royal crown", kind: "gift", payload: "royal-crown", locked: false });
    }, c3);
    // Sending a text refreshes the chat (same as the live listener's invalidate).
    await page.getByPlaceholder(/Message/).fill("thanks");
    await page.getByPlaceholder(/Message/).press("Enter");
    await page.locator('[data-testid="gift3d-popup"][data-gift="royal-crown"]').waitFor({ timeout: 20000 });
    await page.screenshot({ path: path.join(OUT, "gift3d-chat.png") });
    // Task 77 D: the popup stays until closed (no ~3 s auto-close), then the x closes it.
    await page.waitForTimeout(4000);
    assert(await page.locator('[data-testid="gift3d-popup"][data-gift="royal-crown"]').isVisible(), "gift popup should stay open until closed");
    await page.getByTestId("gift3d-close").click();
    await page.locator('[data-testid="gift3d-popup"]').waitFor({ state: "detached", timeout: 5000 });
    assert((await page.getByTestId("gift3d-message").count()) === 2, "both gifts should be in the chat history");
    // Reopening the chat must not replay old gifts.
    await page.reload();
    await page.getByTestId("gift3d-message").first().waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    assert((await page.getByTestId("gift3d-popup").count()) === 0, "old gifts must not pop up again on reopen");
  },

  async video(page) {
    await freshUser(page, { email: "video@t.io" });
    const { conversationId } = await openMemberChat(page, "video");
    // Task 106: while the paywall is off calls are free (no connect fee, no per-minute charge).
    const free = await inApp(page, async ({ api, store, economy, arg }) => {
      // Task 107: no connect fee, per-minute price with the paywall off; need a minute's tokens.
      const broke0 = await api.startVideo({ data: { conversationId: arg } });
      store.addCredits(10);
      const c0 = store.getWallet().credits;
      const start = await api.startVideo({ data: { conversationId: arg } });
      const tick = await api.tickVideoMinute(arg);
      await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 3, creditsUsed: 0, outcome: "cancelled" } });
      return { broke0, start, tick, spent: c0 - store.getWallet().credits, E: economy.ECONOMY };
    }, conversationId);
    assert(!free.broke0.ok && free.broke0.reason === "paywall", "video with 0 tokens should hit the paywall");
    assert(free.start.ok && free.start.creditsCharged === 0 && free.tick.ok && free.tick.creditsCharged === 2 && free.spent === 2 && free.E.videoCreditsPerMinute === 2, `video: no connect fee, 2 tokens/min (spent ${free.spent})`);
    // The paid checks below run with the paywall switched on.
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    try {
    const r = await inApp(
      page,
      async ({ api, store, economy, arg }) => {
        store.addCredits(-store.getWallet().credits);
        const broke = await api.startVideo({ data: { conversationId: arg } });
        store.addCredits(40);
        const b = store.getWallet().credits;
        const start = await api.startVideo({ data: { conversationId: arg } });
        const afterStart = store.getWallet().credits;
        const tick = await api.tickVideoMinute();
        const afterTick = store.getWallet().credits;
        const end = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 75, creditsUsed: 20, peerName: "X", practice: false } });
        // Q7: no answer refunds the connect fee (once); caller cancel keeps it.
        const w0 = store.getWallet().credits;
        await api.startVideo({ data: { conversationId: arg } });
        const noAns = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 30, creditsUsed: 5, outcome: "no_answer" } });
        const w1 = store.getWallet().credits;
        const noAnsAgain = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 30, creditsUsed: 5, outcome: "no_answer" } });
        const w2 = store.getWallet().credits;
        await api.startVideo({ data: { conversationId: arg } });
        const cancel = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 4, creditsUsed: 5, outcome: "cancelled" } });
        const w3 = store.getWallet().credits;
        return { broke, start, startCost: b - afterStart, tick, tickCost: afterStart - afterTick, end, E: economy.ECONOMY,
          noAns, noAnsNet: w0 - w1, doubleRefund: w2 - w1, cancel, cancelNet: w2 - w3 };
      },
      conversationId,
    );
    assert(!r.broke.ok && r.broke.reason === "paywall", "video with 0 credits should hit paywall");
    assert(r.start.ok && r.startCost === r.E.videoCallStartCredits, "video connect fee wrong");
    assert(r.tick.ok && r.tickCost === r.E.videoCreditsPerMinute, "per-minute video charge wrong");
    assert(/1 min 15 sec/.test(r.end.body), "call summary message wrong: " + r.end.body);
    assert(r.noAnsNet === 0 && /No answer/.test(r.noAns.body) && (r.E.videoCallStartCredits === 0 || /refunded/.test(r.noAns.body)), "no-answer call should refund connect fee: " + r.noAns.body);
    assert(r.doubleRefund === 0, "connect fee refunded twice");
    assert(r.cancelNet === r.E.videoCallStartCredits && /^📹 Cancelled/.test(r.cancel.body), "cancelled call should keep fee and say Cancelled: " + r.cancel.body);

    // UI: call screen opens camera (fake device) and Cancel returns to chat
    await page.goto(`${BASE}/call/${conversationId}`);
    await page.getByText(/Calling|Ringing/).first().waitFor({ timeout: 15000 });
    await page
      .waitForFunction(() => {
        const v = document.querySelector("video");
        return !!(v && v.srcObject && v.srcObject.getVideoTracks().length);
      }, null, { timeout: 15000 })
      .catch(() => {});
    const media = await page.evaluate(() => {
      const v = document.querySelector("video");
      const s = v && v.srcObject;
      return {
        hasVideo: !!v,
        videoTracks: s ? s.getVideoTracks().length : 0,
        audioTracks: s ? s.getAudioTracks().length : 0,
        cameraError: document.body.innerText.includes("Camera needs") ,
      };
    });
    assert(media.hasVideo && media.videoTracks > 0, "local camera preview not attached");
    assert(media.audioTracks > 0, "microphone track missing from call stream");
    await inApp(page, async ({ api, arg }) => api.startVideo({ data: { conversationId: arg } }), conversationId);
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForURL(/\/chats\//, { timeout: 15000 });
    await page.getByText(/Cancelled/).first().waitFor({ timeout: 10000 });
    const last = await inApp(page, async ({ api, arg }) => {
      const c = await api.getChat({ data: { conversationId: arg } });
      return c.messages.filter((m) => /Cancelled|No answer/.test(m.body)).map((m) => m.body);
    }, conversationId);
    assert(last.length === 5 && /^📹 Cancelled with /.test(last[4]), "UI Cancel should post 'Cancelled': " + last.join(" | "));
    } finally {
      await page.evaluate(() => localStorage.removeItem("radiusmeet.chatPaywall"));
    }
  },

  async audio(page) {
    await freshUser(page, { email: "audio@t.io" });
    const { conversationId } = await openMemberChat(page, "audio");
    // Task 106: while the paywall is off calls are free (no connect fee, no per-minute charge).
    const free = await inApp(page, async ({ api, store, economy, arg }) => {
      // Task 107: no connect fee, per-minute price with the paywall off; need a minute's tokens.
      const broke0 = await api.startAudio({ data: { conversationId: arg } });
      store.addCredits(10);
      const c0 = store.getWallet().credits;
      const start = await api.startAudio({ data: { conversationId: arg } });
      const tick = await api.tickAudioMinute(arg);
      await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 3, creditsUsed: 0, outcome: "cancelled", kind: "audio" } });
      return { broke0, start, tick, spent: c0 - store.getWallet().credits, E: economy.ECONOMY };
    }, conversationId);
    assert(!free.broke0.ok && free.broke0.reason === "paywall", "voice call with 0 tokens should hit the paywall");
    assert(free.start.ok && free.start.creditsCharged === 0 && free.tick.ok && free.tick.creditsCharged === 1 && free.spent === 1 && free.E.audioCreditsPerMinute === 1, `voice: no connect fee, 1 token/min (spent ${free.spent})`);
    // The paid checks below run with the paywall switched on.
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    try {
    const r = await inApp(
      page,
      async ({ api, store, economy, arg }) => {
        store.addCredits(-store.getWallet().credits);
        const broke = await api.startAudio({ data: { conversationId: arg } });
        store.addCredits(40);
        const b = store.getWallet().credits;
        const start = await api.startAudio({ data: { conversationId: arg } });
        const afterStart = store.getWallet().credits;
        const tick = await api.tickAudioMinute();
        const afterTick = store.getWallet().credits;
        const end = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 65, creditsUsed: 13, outcome: "ended", kind: "audio" } });
        const w0 = store.getWallet().credits;
        await api.startAudio({ data: { conversationId: arg } });
        const noAns = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 30, creditsUsed: 3, outcome: "no_answer", kind: "audio" } });
        const w1 = store.getWallet().credits;
        await api.startAudio({ data: { conversationId: arg } });
        const cancel = await api.endVideoCall({ data: { conversationId: arg, durationSeconds: 3, creditsUsed: 3, outcome: "cancelled", kind: "audio" } });
        const w2 = store.getWallet().credits;
        return { broke, start, startCost: b - afterStart, tick, tickCost: afterStart - afterTick, end,
          noAns, noAnsNet: w0 - w1, cancel, cancelNet: w1 - w2, E: economy.ECONOMY };
      },
      conversationId,
    );
    assert(r.E.audioCreditsPerMinute > 0, "voice calls must be paid");
    assert(!r.broke.ok && r.broke.reason === "paywall", "voice call with 0 credits should hit paywall");
    assert(r.start.ok && r.start.kind === "audio" && r.startCost === r.E.audioCallStartCredits, "voice connect fee wrong");
    assert(r.tick.ok && r.tickCost === r.E.audioCreditsPerMinute, "per-minute voice charge wrong");
    assert(/^📞 Voice call ended/.test(r.end.body) && /1 min 05 sec/.test(r.end.body), "voice summary wrong: " + r.end.body);
    assert(r.noAnsNet === 0 && (r.E.audioCallStartCredits === 0 || /refunded/.test(r.noAns.body)), "voice no-answer should refund: " + r.noAns.body);
    assert(r.cancelNet === r.E.audioCallStartCredits && /^📞 Cancelled/.test(r.cancel.body), "voice cancel should keep fee: " + r.cancel.body);

    // UI: Voice button in chat charges the fee and opens a mic-only call screen.
    await page.goto(`${BASE}/chats/${conversationId}`);
    // BUG-021: the daily login reward lands with the first getMe after load; wait for it first.
    await page.getByRole("button", { name: "Voice call" }).waitFor({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await inApp(page, async ({ api }) => api.getMe());
    const before = await inApp(page, async ({ store }) => store.getWallet().credits);
    await page.getByRole("button", { name: "Voice call" }).click();
    await page.waitForURL(/\/call\/.*mode=audio/, { timeout: 15000 });
    await page.getByText(/Voice calling/).first().waitFor({ timeout: 15000 });
    await page.getByText(/mic on/).waitFor({ timeout: 15000 });
    const ui = await page.evaluate(() => ({ videos: document.querySelectorAll("video").length }));
    const after = await inApp(page, async ({ store }) => store.getWallet().credits);
    assert(ui.videos === 0, "voice call should not show a camera preview");
    assert(before - after === r.E.audioCallStartCredits, "Voice button did not charge the connect fee");
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForURL(/\/chats\//, { timeout: 15000 });
    await page.getByText(/📞 Cancelled/).first().waitFor({ timeout: 10000 });
    } finally {
      await page.evaluate(() => localStorage.removeItem("radiusmeet.chatPaywall"));
    }
  },

  async webrtc(page) {
    // Real calls use WebRTC with Firestore signaling. Without two signed-in Firebase users we
    // check the ICE config and run a local offer/answer loopback with the fake camera + mic.
    await page.goto(`${BASE}/login`);
    const r = await page.evaluate(async () => {
      const rtc = await import("/src/lib/webrtc.ts");
      const ice = rtc.iceServers();
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const a = new RTCPeerConnection({ iceServers: [] });
      const b = new RTCPeerConnection({ iceServers: [] });
      a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate);
      b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate);
      const got = new Promise((res) => {
        const kinds = new Set();
        b.ontrack = (e) => { kinds.add(e.track.kind); if (kinds.size === 2) res([...kinds].sort()); };
        setTimeout(() => res([...kinds].sort()), 8000);
      });
      stream.getTracks().forEach((t) => a.addTrack(t, stream));
      const offer = await a.createOffer();
      await a.setLocalDescription(offer);
      await b.setRemoteDescription(offer);
      const answer = await b.createAnswer();
      await b.setLocalDescription(answer);
      await a.setRemoteDescription(answer);
      const kinds = await got;
      const connected = await new Promise((res) => {
        const ok = () => ["connected", "completed"].includes(b.iceConnectionState);
        if (ok()) return res(true);
        b.oniceconnectionstatechange = () => ok() && res(true);
        setTimeout(() => res(ok()), 8000);
      });
      a.close(); b.close(); stream.getTracks().forEach((t) => t.stop());
      return { hasStun: ice.some((s) => [].concat(s.urls).some((u) => u.startsWith("stun:"))), kinds, connected };
    });
    assert(r.hasStun, "ICE servers must include STUN");
    assert(r.kinds.join(",") === "audio,video", "remote side did not receive audio + video tracks: " + r.kinds);
    assert(r.connected, "WebRTC loopback did not connect");
  },

  async payment(page) {
    await freshUser(page, { email: "pay@t.io" });
    const r = await inApp(page, async ({ api, store, billing }) => {
      const out = { packs: [] };
      for (const p of billing.CREDIT_PACKS) {
        const before = store.getWallet().credits;
        const res = await api.purchaseCredits({ data: { packId: p.id } });
        out.packs.push({ id: p.id, ok: res.ok, source: res.source, granted: store.getWallet().credits - before, expected: p.credits });
      }
      out.unknown = await api.purchaseCredits({ data: { packId: "bogus" } });
      out.wallet = store.getWallet();
      // native Play bridge: success + cancel paths
      const backend = await import("/src/lib/backend.ts");
      out.backend = backend.isBackendConfigured() && !(await backend.isBackendActive());
      window.RadiusMeetBilling = { purchase: async (pid) => ({ purchaseToken: "tok-" + pid, productId: pid }) };
      out.native = await api.purchaseCredits({ data: { packId: "starter" } });
      // BUG-007: the app consumes the token only AFTER the credits were granted.
      const consumed = [];
      window.RadiusMeetBilling = {
        purchase: async (pid) => ({ purchaseToken: "tok2-" + pid, productId: pid }),
        consume: async (tok) => { consumed.push({ tok, credits: store.getWallet().credits }); },
      };
      const bc = store.getWallet().credits;
      out.native2 = await api.purchaseCredits({ data: { packId: "plus" } });
      out.consumed = consumed;
      out.consumeBefore = bc;
      window.RadiusMeetBilling = { purchase: async () => { throw new Error("User cancelled"); } };
      const b = store.getWallet().credits;
      out.cancel = await api.purchaseCredits({ data: { packId: "starter" } });
      out.cancelDelta = store.getWallet().credits - b;
      delete window.RadiusMeetBilling;
      return out;
    });
    for (const p of r.packs) assert(p.ok && p.granted === p.expected, `pack ${p.id} granted ${p.granted}, expected ${p.expected}`);
    assert(!r.unknown.ok, "unknown pack accepted");
    assert(r.wallet.hasPlan, "buying credits should set hasPlan");
    assert(!r.cancel.ok && r.cancel.reason === "cancelled" && r.cancelDelta === 0, "cancelled Play purchase must not grant credits");
    if (r.backend) {
      // BUG-025: backend on, no Firebase session -> native purchases stay pending, unconsumed (BUG-022).
      assert(!r.native.ok && r.native.reason === "pending", "signed-out native purchase must be pending");
      assert(!r.native2.ok && r.native2.reason === "pending" && r.consumed.length === 0, "signed-out Play purchase must not be consumed");
    } else {
    assert(r.native.ok && r.native.source === "play" && r.native.purchaseToken, "native Play purchase path failed");
    assert(r.native2.ok && r.consumed.length === 1 && r.consumed[0].tok === "tok2-radiusmeet_credits_plus", "Play purchase was not consumed");
    assert(r.consumed[0].credits === r.consumeBefore + 120, "purchase consumed before credits were granted");
    }

    // Packs are hidden while the paywall is off (task 74 batch); the paywall override shows them.
    await page.goto(`${BASE}/wallet`);
    await page.getByTestId("packs-hidden").waitFor();
    // Task 107: early-prices note in the wallet.
    assert(/Early prices, will change when token packs launch/.test(await page.getByTestId("early-prices-note").innerText()), "wallet early-prices note missing");
    assert((await page.getByRole("button", { name: /^[$₹]\d/ }).count()) === 0, "credit packs shown while the paywall is off");
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    // UI: wallet sandbox checkout
    await page.goto(`${BASE}/wallet`);
    const before = await inApp(page, async ({ store }) => store.getWallet().credits);
    await page.getByRole("button", { name: /^[$₹]\d/ }).first().click();
    if (await page.getByTestId("purchase-agree-box").count()) await page.getByTestId("purchase-agree-box").check(); // task 38
    await page.getByRole("button", { name: /Add tokens \(sandbox\)/ }).click();
    await page.waitForTimeout(1000);
    const after = await inApp(page, async ({ store }) => store.getWallet().credits);
    assert(after > before, "wallet UI purchase did not add credits");
  },

  async paymentSignedOut(page) {
    // BUG-022: backend on + not signed in to Firebase -> never grant locally; keep the purchase
    // queued and unconsumed. BUG-023: login wording matches the mode. (Mocked Play bridge.)
    await freshUser(page, { email: "payout@t.io" });
    const r = await inApp(page, async ({ api, store }) => {
      const backend = await import("/src/lib/backend.ts");
      const fb = await import("/src/lib/firebase.ts");
      const out = { configured: backend.isBackendConfigured(), firebase: fb.isFirebaseConfigured() };
      if (!out.configured) return out;
      await fb.getFirebaseAuth()?.signOut?.();
      out.active = await backend.isBackendActive();
      const consumed = [];
      window.RadiusMeetBilling = {
        purchase: async (pid) => ({ purchaseToken: "tok-out-" + pid, productId: pid }),
        consume: async (tok) => { consumed.push(tok); },
      };
      const before = store.getWallet().credits;
      out.res = await api.purchaseCredits({ data: { packId: "starter" } });
      out.delta = store.getWallet().credits - before;
      out.consumed = consumed;
      out.pending = backend.readPendingPurchases().map((p) => p.purchaseToken);
      delete window.RadiusMeetBilling;
      return out;
    });
    await inApp(page, async ({ store }) => store.localSignOut());
    await page.goto(`${BASE}/login`);
    await page.getByText("RadiusMeet").first().waitFor();
    const body = await page.locator("body").innerText();
    if (r.firebase) assert(!/stays on this phone only/i.test(body), "login says 'phone only' while Firebase is configured");
    else assert(!/Firebase is configured/i.test(body), "login says Firebase is configured in local mode");
    if (!r.configured) return; // backend-off server: purchase part only runs on a backend-on server
    assert(!r.active, "test expects a signed-out Firebase session");
    assert(!r.res.ok && r.res.reason === "pending" && /sign in/i.test(r.res.message), "signed-out purchase must be pending + ask to sign in");
    assert(r.delta === 0, `signed-out purchase granted ${r.delta} credits locally`);
    assert(r.consumed.length === 0, "signed-out purchase was consumed");
    assert(r.pending.includes("tok-out-radiusmeet_credits_starter"), "signed-out purchase not kept in the pending queue");
  },

  async forgotPassword(page) {
    // Task 47: "Forgot password?" on login. Firebase calls are mocked (no real email is sent).
    await page.goto(`${BASE}/login`);
    await page.getByText("RadiusMeet").first().waitFor();
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.pwReset.lastAt"); });
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByTestId("forgot-open").click();
    await page.getByTestId("forgot-panel").waitFor();
    if (await page.getByTestId("forgot-local-note").count()) {
      assert(/online account/i.test(await page.getByTestId("forgot-local-note").innerText()), "local note wrong");
      return;
    }
    let calls = 0;
    let reply = { status: 400, body: { error: { code: 400, message: "EMAIL_NOT_FOUND" } } };
    await page.route(/identitytoolkit\.googleapis\.com\/.*sendOobCode/, async (route) => {
      calls++;
      if (reply === "offline") return route.abort("internetdisconnected");
      await route.fulfill({ status: reply.status, contentType: "application/json", body: JSON.stringify(reply.body) });
    });
    const send = page.getByTestId("forgot-send");
    const msg = async () => { await page.getByTestId("forgot-msg").waitFor(); return page.getByTestId("forgot-msg").innerText(); };
    const NEUTRAL = /If an account exists for this email, we've sent a reset link/;
    // invalid email: caught before any network call
    await page.getByTestId("forgot-email").fill("not-an-email");
    await send.click();
    assert(/valid email/i.test(await msg()) && calls === 0, "invalid email not caught");
    // offline
    reply = "offline";
    await page.getByTestId("forgot-email").fill("someone@t.io");
    await send.click();
    await page.waitForFunction(() => /offline/i.test(document.querySelector('[data-testid="forgot-msg"]')?.textContent || ""), null, { timeout: 10000 });
    // too many requests
    reply = { status: 400, body: { error: { code: 400, message: "TOO_MANY_ATTEMPTS_TRY_LATER" } } };
    await send.click();
    await page.waitForFunction(() => /too many/i.test(document.querySelector('[data-testid="forgot-msg"]')?.textContent || ""), null, { timeout: 10000 });
    assert(await send.isDisabled(), "cooldown not applied after too-many-requests");
    // unknown email -> neutral message (no hint) + cooldown
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.pwReset.lastAt"); });
    reply = { status: 400, body: { error: { code: 400, message: "EMAIL_NOT_FOUND" } } };
    const r1 = await inApp(page, async () => {
      const api = await import("/src/lib/local-api.ts");
      return api.requestPasswordReset("nobody@t.io");
    });
    assert(r1.ok && NEUTRAL.test(r1.message), "unknown email should get the neutral message: " + JSON.stringify(r1));
    // known email -> exactly the same message
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.pwReset.lastAt"); });
    reply = { status: 200, body: { email: "someone@t.io" } };
    const r2 = await inApp(page, async () => (await import("/src/lib/local-api.ts")).requestPasswordReset("someone@t.io"));
    assert(r2.ok && r2.message === r1.message, "known and unknown emails must get the same message");
    const r3 = await inApp(page, async () => (await import("/src/lib/local-api.ts")).requestPasswordReset("someone@t.io"));
    assert(!r3.ok && /wait \d+ s/.test(r3.error), "cooldown should block a second request: " + JSON.stringify(r3));
    // UI path: success message + countdown button
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.pwReset.lastAt"); });
    await page.reload();
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByTestId("forgot-open").click();
    await page.getByTestId("forgot-email").fill("someone@t.io");
    await page.getByTestId("forgot-send").click();
    assert(NEUTRAL.test(await msg()), "UI did not show the neutral message");
    assert(/Send again in \d+ s/.test(await page.getByTestId("forgot-send").innerText()), "UI cooldown countdown missing");
    await page.unroute(/identitytoolkit/);
    await page.evaluate(() => { localStorage.removeItem("radiusmeet.pwReset.lastAt"); });
  },

  async paymentReview(page) {
    // BUG-024: a refused purchase is never dropped: kept as needsReview, retried <= once/day,
    // never consumed unless granted, shown to the admin. (Mocked Play bridge + mocked server.)
    await freshUser(page, { email: "payrev@t.io", admin: true });
    const r = await inApp(page, async ({ api, store }) => {
      const backend = await import("/src/lib/backend.ts");
      localStorage.removeItem("radiusmeet.pendingPurchases.v1");
      const consumed = [];
      window.RadiusMeetBilling = {
        purchase: async () => { throw new Error("x"); },
        consume: async (tok) => { consumed.push(tok); },
        listUnconsumed: async () => [{ productId: "radiusmeet_credits_plus", purchaseToken: "tok-native-bad" }],
      };
      backend.addPendingPurchase({ productId: "radiusmeet_credits_starter", purchaseToken: "tok-denied" });
      backend.addPendingPurchase({ productId: "radiusmeet_credits_starter", purchaseToken: "tok-ok" });
      const sent = [];
      const send = async (q) => {
        sent.push(q.map((x) => x.purchaseToken));
        return { wallet: store.getWallet(), results: q.map((x) => ({ productId: x.productId, status: x.purchaseToken === "tok-ok" ? "granted" : x.purchaseToken === "tok-denied" ? "permission-denied" : "invalid-argument" })) };
      };
      const t0 = Date.now();
      await api.retryPendingPurchasesWith(send, t0);
      const after1 = backend.readPendingPurchases();
      await api.retryPendingPurchasesWith(send, t0 + 60_000); // same day: no retry
      await api.retryPendingPurchasesWith(send, t0 + 25 * 3600_000); // next day: retried once
      const after3 = backend.readPendingPurchases();
      // Task 48: foreground reconcile is throttled (30 s)
      let fg = 0;
      const f1 = api.onAppForegroundWith(() => { fg++; }, t0 + 1e9);
      const f2 = api.onAppForegroundWith(() => { fg++; }, t0 + 1e9 + 5_000);
      const f3 = api.onAppForegroundWith(() => { fg++; }, t0 + 1e9 + 31_000);
      await new Promise((res) => setTimeout(res, 20));
      window.__fg = { f1, f2, f3, fg };
      const dash = await api.getAdminDashboard();
      delete window.RadiusMeetBilling;
      return { sent, consumed, after1, after3, fg: window.__fg, review: dash.ok ? dash.paymentsNeedingReview : null };
    });
    assert(r.fg.f1 && !r.fg.f2 && r.fg.f3 && r.fg.fg === 2, "foreground purchase reconcile not throttled correctly: " + JSON.stringify(r.fg));
    assert(r.consumed.length === 1 && r.consumed[0] === "tok-ok", "only granted purchases may be consumed: " + r.consumed);
    const toks = r.after1.map((p) => p.purchaseToken).sort().join(",");
    assert(toks === "tok-denied,tok-native-bad", "refused purchases must stay queued: " + toks);
    assert(r.after1.every((p) => p.needsReview && p.reviewError && p.reviewAt), "refused purchases not marked needsReview");
    assert(r.sent.length === 2, `needsReview purchases retried ${r.sent.length - 1} times in a day window (expected 1 retry next day)`);
    assert(r.after3.length === 2 && r.after3.every((p) => p.needsReview), "needsReview purchases lost after retry");
    assert(r.review && r.review.some((p) => p.id === "tok-denied" && /permission-denied/.test(p.error)), "admin does not see payments needing review");
    await page.goto(`${BASE}/admin`);
    await page.getByText(/Payments needing review \(2\)/).waitFor({ timeout: 15000 });
  },

  async earnings(page) {
    // BUG-020: task 25 = payout method required, $20 minimum, 7-day auto-approve, per-spender breakdown.
    await freshUser(page, { email: "woman@t.io", gender: "woman" });
    const r = await inApp(page, async ({ api, store, economy }) => {
      const B = economy.BATCH3;
      const upi = { method: "upi", upiId: "e2e@upi" };
      const welcome = store.getWallet().credits;
      const early = await api.requestWithdraw(upi);
      // Just under $20 must still be refused.
      const minTokens = Math.ceil(B.withdrawMinUsd / B.tokenUsd);
      store.addEarnings(minTokens - 2);
      const under = await api.requestWithdraw(upi);
      // Earnings that come from real spends (so the 7-day auto-check can match the records).
      const me = store.getProfile().userId;
      const KEY = "radiusmeet.local.v2";
      const raw = JSON.parse(localStorage.getItem(KEY));
      raw.earningsLedger[me] = [];
      raw.spendLedger = raw.spendLedger || [];
      const now = Date.now();
      const spends = [
        { id: "sp-a", spenderId: "man-a", tokens: 2000, share: 200, kind: "gift_tokens" },
        { id: "sp-b", spenderId: "man-b", tokens: 1010, share: 101, kind: "video" },
      ];
      for (const sp of spends) {
        raw.spendLedger.push({ ...sp, receiverId: me, receiverKind: "user", conversationId: "c-" + sp.id, at: now });
        raw.earningsLedger[me].push({ amount: sp.share, at: now, reason: sp.kind, spendId: sp.id, fromId: sp.spenderId });
      }
      localStorage.setItem(KEY, JSON.stringify(raw));
      const noMethod = await api.requestWithdraw();
      const badUpi = await api.requestWithdraw({ method: "upi", upiId: "nope" });
      const ok = await api.requestWithdraw(upi);
      const dup = await api.requestWithdraw(upi);
      const req = JSON.parse(localStorage.getItem(KEY)).withdrawRequests[0];
      const tooSoon = store.autoCheckWithdraws(now + B.withdrawAutoApproveMs - 60000);
      const moved = store.autoCheckWithdraws(now + B.withdrawAutoApproveMs + 60000);
      const after = JSON.parse(localStorage.getItem(KEY)).withdrawRequests[0];
      return { welcome, early, under, noMethod, badUpi, ok, dup, req, tooSoon, moved, after, E: economy.ECONOMY, B };
    });
    assert(r.welcome === 0 && r.E.womanWelcomeCredits === undefined, "task 106: women get no extra welcome credits: " + r.welcome);
    assert(!r.early.ok, "withdraw with no earnings should fail");
    assert(!r.under.ok && /Minimum withdraw is \$20/.test(r.under.message), "withdraw under $20 should fail: " + r.under.message);
    assert(!r.noMethod.ok && /Choose how you want to be paid/.test(r.noMethod.message), "withdraw without payout method should fail");
    assert(!r.badUpi.ok, "invalid UPI ID accepted");
    assert(r.ok.ok, "withdraw at threshold failed: " + r.ok.message);
    assert(!r.dup.ok, "duplicate pending withdraw allowed");
    assert(r.req.payout?.method === "upi" && r.req.amountUsd >= r.B.withdrawMinUsd, "withdraw request missing payout/amount");
    assert(r.tooSoon === 0, "auto-approve fired before 7 days");
    assert(r.moved === 1 && r.after.status === "approved" && r.after.autoApproved, "7-day auto-approve did not approve matching records");

    // Task 107: welcome bonus tokens are spent first and never count toward her earnings.
    const herId = await freshUser(page, { email: "bonusW@t.io", gender: "woman" });
    await freshUser(page, { email: "bonusM@t.io", gender: "man" });
    const b = await inApp(page, async ({ api, store, economy, arg }) => {
      await api.getMe();
      const w0 = store.getWallet();
      const { conversationId } = await api.openChat({ data: { peerId: arg, peerKind: "user" } });
      const gid = economy.GIFT_PRESETS[0].id;
      const g1 = await api.sendGift({ data: { conversationId, giftId: gid } });
      const e1 = store.listSpendLedger()[0];
      const w1 = store.getWallet();
      // Bonus used up: the next spend is paid and earns her share.
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      raw.wallets[store.getSessionUserId()].bonusCredits = 0;
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      const g2 = await api.sendGift({ data: { conversationId, giftId: gid } });
      const e2 = store.listSpendLedger()[0];
      return { w0, g1, e1, w1, g2, e2, herEarn: store.getWallet(arg).earnings, share: economy.BATCH3.earningsShare, bonus: economy.ECONOMY.welcomeBonusCredits };
    }, herId);
    assert(b.w0.bonusCredits === b.bonus && b.g1.ok && b.w1.bonusCredits === b.bonus - 1, `bonus should be spent first (${b.w0.bonusCredits} -> ${b.w1.bonusCredits})`);
    assert(b.e1.share === 0, "a spend from bonus tokens must not earn anything: " + b.e1.share);
    assert(b.g2.ok && b.e2.share === b.share && b.herEarn === b.share, `paid spend should earn her share (${b.e2.share}, total ${b.herEarn})`);
  },

  async admin(page) {
    await freshUser(page, { email: "woman2@t.io", gender: "woman" });
    await inApp(page, async ({ api, store, economy }) => {
      // Earnings without matching spend records: the 7-day auto-check must leave it for the admin.
      store.addEarnings(Math.ceil(economy.BATCH3.withdrawMinUsd / economy.BATCH3.tokenUsd) + 1);
      const w = await api.requestWithdraw({ method: "paypal", email: "woman2@t.io" });
      if (!w.ok) throw new Error("admin suite: withdraw request failed: " + w.message);
      await api.contactSupport({ data: { body: "help e2e" } });
    });
    const denied = await inApp(page, async ({ api }) => api.getAdminDashboard());
    assert(!denied.ok, "non-admin can open admin dashboard!");
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    const r = await inApp(page, async ({ api, store, economy }) => {
      const dash = await api.getAdminDashboard();
      const req = dash.withdrawRequests[0];
      const breakdown = req?.breakdown;
      const autoMoved = store.autoCheckWithdraws(Date.now() + economy.BATCH3.withdrawAutoApproveMs + 60000);
      const checked = (await api.getAdminDashboard()).withdrawRequests[0];
      const before = store.getWallet(req.userId).credits;
      const fulfil = await api.adminSetWithdraw({ data: { requestId: req.id, status: "credits_rewarded" } });
      const again = await api.adminSetWithdraw({ data: { requestId: req.id, status: "paid" } });
      const after = store.getWallet(req.userId).credits;
      const grant = await api.adminGrantCredits({ data: { email: "woman2@t.io", amount: 10 } });
      const neg = await api.adminGrantCredits({ data: { email: "woman2@t.io", amount: -999999 } });
      const reply = await api.adminReplySupport({ data: { body: "hi", toEmail: "woman2@t.io" } });
      const freeVideo = await api.startVideo({ data: { conversationId: "x" } });
      const freeVoice = await api.startAudio({ data: { conversationId: "x" } });
      return { dash, req, breakdown, autoMoved, checked, fulfil, again, reward: after - before, grant, neg, reply, freeVideo, freeVoice };
    });
    assert(r.dash.ok && r.dash.supportMessages.length > 0, "admin dashboard missing support messages");
    assert(r.req && r.req.payout?.method === "paypal", "admin should see the payout method");
    assert(Array.isArray(r.breakdown) && r.breakdown.length === 1 && r.breakdown[0].share > 0, "admin breakdown missing: " + JSON.stringify(r.breakdown));
    assert(r.autoMoved === 0 && r.checked.status === "pending" && /don't match/.test(r.checked.fulfillNote || ""), "auto-check should leave unmatched records for the admin");
    assert(r.fulfil.ok && r.reward > 0, "credit reward not granted");
    assert(!r.again.ok, "withdraw request handled twice");
    assert(r.grant.ok && !r.neg.ok, "admin grant credits checks failed");
    assert(r.reply.ok, "admin support reply failed");
    assert(r.freeVideo.ok && r.freeVideo.creditsCharged === 0, "admin video should be free");
    assert(r.freeVoice.ok && r.freeVoice.creditsCharged === 0, "admin voice call should be free");
  },

  async isolation(page) {
    // BUG-013: chats belong to one account; BUG-014: unlock counts as spent; BUG-015: incoming call skips the chat limit.
    await page.evaluate(() => {
      // An old ownerless chat from before the fix must be adopted by whoever is signed in.
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2") || "{}");
      raw.conversations = [{ id: "legacy-conv", peerId: "legacy-peer", peerKind: "sample", lastBody: "", lastAt: new Date().toISOString() }];
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
    });
    await freshUser(page, { email: "isoA@t.io" });
    const a = await inApp(page, async ({ api, store }) => {
      const legacy = store.listConversations().map((c) => c.id);
      const peer = api.DUMMY_PROFILES.find((p) => p.gender === "woman");
      const { conversationId } = await api.openChat({ data: { peerId: peer.id, peerKind: "sample" } });
      return { legacy, conversationId, peerId: peer.id };
    });
    assert(a.legacy.includes("legacy-conv"), "ownerless chat was not adopted by the signed-in account");
    await freshUser(page, { email: "isoB@t.io" });
    const b = await inApp(page, async ({ api, store, arg }) => {
      const list = store.listConversations().map((c) => c.id);
      const { conversationId } = await api.openChat({ data: { peerId: arg.peerId, peerKind: "sample" } });
      return { list, conversationId, other: store.getConversation(arg.conversationId) };
    }, a);
    assert(b.list.length === 0, "account B sees account A's chats");
    assert(b.conversationId !== a.conversationId, "account B reused account A's chat with the same peer");
    assert(b.other === null, "account B can open account A's conversation");

    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    await freshUser(page, { email: "isoC@t.io" });
    const c = await inApp(page, async ({ api, store, economy }) => {
      const E = economy.ECONOMY;
      const out = {};
      const { conversationId: conv } = await api.openChat({ data: { peerId: "iso-member-" + Date.now(), peerKind: "user" } });
      for (let i = 0; i < E.freeReadsPerChat + 1; i++) {
        store.appendMessage(conv, { sender: "peer", body: "r" + i, kind: "text", locked: !store.nextPeerReplyShouldBeFree(conv) });
      }
      const locked = (await api.getChat({ data: { conversationId: conv } })).messages.find((m) => m.locked);
      store.addCredits(100);
      const before = store.getWallet().creditsSpent;
      out.unlock = await api.unlockChatMessage({ data: { messageId: locked.id } });
      out.spentDelta = store.getWallet().creditsSpent - before;
      out.cost = E.unlockMessageCredits;
      return out;
    });
    assert(c.unlock.ok, "unlock with plan + credits failed");
    assert(c.spentDelta === c.cost, `unlock should add ${c.cost} to creditsSpent, added ${c.spentDelta}`);
    await freshUser(page, { email: "isoD@t.io" });
    const dd = await inApp(page, async ({ api, store, economy }) => {
      for (let i = 0; i < economy.ECONOMY.freeChatsOnSignup + 2 && store.canOpenNewChat().ok; i++) {
        await api.openChat({ data: { peerId: "iso-limit-" + i, peerKind: "user" } });
      }
      const blocked = await api.openChat({ data: { peerId: "caller-uid", peerKind: "user" } });
      const accepted = await api.openChat({ data: { peerId: "caller-uid", peerKind: "user", incomingCall: true } });
      localStorage.removeItem("radiusmeet.chatPaywall");
      return { blocked, accepted };
    });
    assert(!dd.blocked.ok, "chat limit should block a normal new chat");
    assert(dd.accepted.ok, "accepting an incoming call was blocked by the free chat limit");
  },

  async safety(page) {
    // Task 6: report / block. Blocked = no messages, calls or gifts (either way); reports reach admin.
    await freshUser(page, { email: "safeA@t.io" });
    const { conversationId } = await openSampleChat(page);
    const r = await inApp(page, async ({ api, store, economy, arg }) => {
      store.addCredits(100);
      const out = {};
      out.block = await api.blockPeer({ data: { conversationId: arg, blocked: true } });
      out.state = await api.getSafetyState({ data: { conversationId: arg } });
      const before = store.getWallet().credits;
      out.msg = await api.sendMessage({ data: { conversationId: arg, body: "hi" } });
      out.gift = await api.sendGift({ data: { conversationId: arg, giftId: economy.GIFT_PRESETS[0].id } });
      out.video = await api.startVideo({ data: { conversationId: arg } });
      out.voice = await api.startAudio({ data: { conversationId: arg } });
      out.charged = before - store.getWallet().credits;
      await api.blockPeer({ data: { conversationId: arg, blocked: false } });
      out.msgAfter = await api.sendMessage({ data: { conversationId: arg, body: "hi again" } });
      out.badReason = await api.reportPeer({ data: { conversationId: arg, reason: "nope", context: "chat" } });
      out.report = await api.reportPeer({ data: { conversationId: arg, reason: "spam", details: "  sells stuff  ", context: "call" } });
      return out;
    }, conversationId);
    assert(r.block.ok && r.state.blocked && r.state.blockedByMe, "block did not stick");
    for (const k of ["msg", "gift", "video", "voice"]) assert(!r[k].ok && r[k].reason === "blocked", `${k} to a blocked person should fail with reason blocked`);
    assert(r.charged === 0, "blocked actions must not charge credits");
    assert(r.msgAfter.ok, "unblock did not restore messaging");
    assert(!r.badReason.ok && r.report.ok, "report validation failed");

    // Same-device member: B blocks A, so A can't message / call B either.
    const aId = await inApp(page, async ({ store }) => store.getSessionUserId());
    const bId = await freshUser(page, { email: "safeB@t.io", gender: "woman" });
    await inApp(page, async ({ api, arg }) => {
      const { conversationId } = await api.openChat({ data: { peerId: arg, peerKind: "user" } });
      await api.blockPeer({ data: { conversationId, blocked: true } });
    }, aId);
    await freshUser(page, { email: "safeA@t.io" });
    const rev = await inApp(page, async ({ api, store, arg }) => {
      store.addCredits(50);
      const { conversationId } = await api.openChat({ data: { peerId: arg, peerKind: "user" } });
      return {
        conversationId,
        state: await api.getSafetyState({ data: { conversationId } }),
        msg: await api.sendMessage({ data: { conversationId, body: "hey" } }),
        call: await api.startAudio({ data: { conversationId } }),
      };
    }, bId);
    assert(rev.state.blocked && !rev.state.blockedByMe, "blocked-by-peer not detected");
    assert(!rev.msg.ok && !rev.call.ok, "a blocked person could still message / call");
    // Follow-up to task 55: blocked = no game and no in-game reactions (local store matches the rules).
    const gr = await inApp(page, async ({ store, arg }) => {
      const m = await import("/src/lib/game-reactions.ts");
      const me = store.getSessionUserId();
      const err = await m.localReactionStore.send([me, arg].sort().join("_"), me, "😊").then(() => "", (e) => String(e?.message));
      return { err, first: m.REACTION_EMOJIS.slice(0, 2) };
    }, bId);
    assert(gr.err === "blocked", "a blocked person could still send a game reaction: " + gr.err);
    assert(gr.first.join("") === "😊🙂", "smiles should come first in the emoji bar");
    await page.goto(`${BASE}/chats/${rev.conversationId}`);
    await page.getByTestId("blocked-banner").waitFor({ timeout: 15000 });
    assert(await page.getByTestId("game-start").isDisabled(), "a blocked person could still open a game");

    // UI: report + block from the chat screen.
    await page.goto(`${BASE}/chats/${conversationId}`);
    await page.getByPlaceholder("Message").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Report or block" }).click();
    await page.getByLabel("Report reason").selectOption("harassment");
    await page.getByPlaceholder("What happened? (optional)").fill("ui report e2e");
    await page.getByRole("button", { name: "Send report" }).click();
    await page.getByTestId("safety-done").waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByTestId("blocked-banner").waitFor({ timeout: 10000 });
    assert(await page.getByRole("button", { name: "Send" }).isDisabled(), "Send should be disabled when blocked");
    // Call screen has the button too.
    await page.goto(`${BASE}/call/${rev.conversationId}?mode=audio`);
    await page.getByRole("button", { name: "Report or block" }).waitFor({ timeout: 15000 });

    // Admin sees the reports and can resolve one.
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    const adm = await inApp(page, async ({ api }) => {
      const d = await api.getAdminDashboard();
      const ui = d.reports.find((x) => x.details === "ui report e2e");
      const res = await api.adminSetReportStatus({ data: { reportId: ui.id, status: "resolved" } });
      const d2 = await api.getAdminDashboard();
      return { reports: d.reports, res, status: d2.reports.find((x) => x.id === ui.id).status };
    });
    assert(adm.reports.some((x) => x.reason === "spam" && x.details === "sells stuff" && x.context === "call"), "API report missing in admin");
    assert(adm.reports.some((x) => x.reason === "harassment" && x.context === "chat"), "UI report missing in admin");
    assert(adm.res.ok && adm.status === "resolved", "admin could not resolve a report");
    await page.goto(`${BASE}/admin`);
    await page.getByTestId("admin-reports").getByText("ui report e2e").waitFor({ timeout: 15000 });
  },

  async rating(page) {
    // Task 7: 1-5 star call rating; admin sees low ratings.
    await freshUser(page, { email: "rate@t.io" });
    const { conversationId } = await openSampleChat(page);
    const r = await inApp(page, async ({ api, arg }) => ({
      zero: await api.rateCall({ data: { conversationId: arg, stars: 0, kind: "video", durationSeconds: 60 } }),
      six: await api.rateCall({ data: { conversationId: arg, stars: 6, kind: "video", durationSeconds: 60 } }),
      low: await api.rateCall({ data: { conversationId: arg, stars: 1, comment: "rude e2e", kind: "audio", durationSeconds: 125 } }),
      high: await api.rateCall({ data: { conversationId: arg, stars: 5, kind: "video", durationSeconds: 300 } }),
    }), conversationId);
    assert(!r.zero.ok && !r.six.ok, "stars outside 1-5 should be rejected");
    assert(r.low.ok && r.high.ok, "valid ratings rejected");
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    const d = await inApp(page, async ({ api }) => api.getAdminDashboard());
    assert(d.lowRatings.some((x) => x.stars === 1 && x.comment === "rude e2e" && x.kind === "audio"), "1-star rating missing from low ratings");
    assert(d.lowRatings.every((x) => x.stars <= 2), "low ratings list includes good ratings");
    assert(d.ratingSummary.count >= 2, "rating summary count wrong");
    await page.goto(`${BASE}/admin`);
    await page.getByTestId("admin-low-ratings").getByText("rude e2e").waitFor({ timeout: 15000 });
  },

  // Task 50: demo profiles are labelled, free only (no paid chat, unlocks, calls or gifts, no
  // earnings), never shown as online, and hidden once a real person is in the search.
  async demo(page) {
    await freshUser(page, { email: "demoM@t.io", seeking: "women" });
    const r = await inApp(page, async ({ api, store, economy }) => {
      const out = {};
      const d = await api.listDiscover();
      out.allDemo = d.people.length > 0 && d.people.every((p) => p.kind === "sample" && p.demo === true && p.online === false && p.status == null);
      out.counts = [d.onlineCount, d.offlineCount, d.demoCount];
      const peer = d.people[0];
      const { conversationId: c } = await api.openChat({ data: { peerId: peer.id, peerKind: "sample" } });
      out.c = c;
      store.addCredits(100);
      const before = store.getWallet();
      out.gift = await api.sendGift({ data: { conversationId: c, giftId: economy.GIFT_PRESETS[0].id } });
      out.video = await api.startVideo({ data: { conversationId: c } });
      out.voice = await api.startAudio({ data: { conversationId: c } });
      out.tick = await api.tickVideoMinute(c);
      out.tokens = await api.sendGiftTokens({ data: { conversationId: c, tokens: 10 } });
      out.direct = store.spendCredits(5, { reason: "gift", conversationId: c, kind: "gift" });
      // Paywall ON: texting a demo profile still costs nothing, replies are never locked.
      localStorage.setItem("radiusmeet.chatPaywall", "1");
      out.sends = [];
      for (let i = 0; i < economy.ECONOMY.freeMessagesPerDayMen + 3; i++) out.sends.push((await api.sendMessage({ data: { conversationId: c, body: "x" + i } })).ok);
      for (let i = 0; i < economy.ECONOMY.freeReadsPerChat + 2; i++) await api.deliverSampleReply({ data: { conversationId: c } });
      const chat = await api.getChat({ data: { conversationId: c } });
      out.locked = chat.messages.filter((m) => m.locked).length;
      out.usedToday = store.countMySendsToday("text");
      localStorage.removeItem("radiusmeet.chatPaywall");
      out.chatPeer = chat.peer;
      out.chatDemo = chat.wallet.demo;
      const after = store.getWallet();
      out.spent = before.credits - after.credits;
      out.spentTotal = (after.creditsSpent ?? 0) - (before.creditsSpent ?? 0);
      out.ledger = store.listSpendLedger().filter((e) => e.conversationId === c).length;
      out.inbox = (await api.listInbox()).conversations.find((x) => x.id === c);
      return out;
    });
    assert(r.allDemo, "Discover with nobody around should show only demo profiles, never online");
    assert(r.counts[0] === 0 && r.counts[1] === 0 && r.counts[2] > 0, `demo profiles must not be counted as people: ${r.counts}`);
    for (const k of ["gift", "video", "voice", "tick"]) assert(!r[k].ok && r[k].reason === "demo", `${k} with a demo profile must be refused (got ${JSON.stringify(r[k])})`);
    assert(!r.tokens.ok && !r.direct.ok, "gift tokens / direct spend on a demo profile must be refused");
    assert(r.sends.every(Boolean), "texting a demo profile should always be free");
    assert(r.usedToday === 0, "demo chats must not use up the daily free messages");
    assert(r.locked === 0, "demo replies must never be locked");
    assert(r.spent === 0 && r.spentTotal === 0 && r.ledger === 0, `no credits may be spent / earned on a demo profile (spent ${r.spent}, ledger ${r.ledger})`);
    assert(r.chatPeer.sample && r.chatPeer.online === false && r.chatDemo === true, "chat should mark the demo profile and not show it online");
    assert(r.inbox && r.inbox.peer_demo === true && r.inbox.peer_online === false, "inbox should label the demo profile");

    // UI: labels on the Discover card, chat header and inbox; no call / gift buttons; call screen refuses.
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("demo-label").first().waitFor({ timeout: 15000 });
    assert(/Demo profile/i.test(await page.getByTestId("demo-label").first().innerText()), "Discover card label wrong");
    await page.getByTestId("demo-note").waitFor({ timeout: 5000 });
    // BUG-057: demo note mentions free 3D gifts.
    assert(/3D gifts are free/i.test(await page.getByTestId("demo-note").first().innerText()), "demo note should say 3D gifts are free");
    await page.getByTestId("demo-only").waitFor({ timeout: 5000 });
    await page.goto(`${BASE}/chats/${r.c}`);
    await page.getByTestId("chat-demo-label").waitFor({ timeout: 15000 });
    // Task 83: tapping the header opens the profile sheet (area + approx distance, never an address).
    await page.getByTestId("chat-header-profile").click();
    const sheet = page.getByTestId("peer-profile-sheet");
    await sheet.waitFor({ timeout: 10000 });
    await sheet.getByTestId("peer-profile-name").waitFor({ timeout: 10000 });
    await sheet.getByTestId("peer-profile-share").waitFor({ timeout: 5000 });
    assert(await sheet.getByRole("button", { name: /Report|Block/ }).count() > 0, "profile sheet has no Report/Block button");
    const sheetText = await sheet.innerText();
    assert(!/\blat\b|\blng\b|geohash|\d+\.\d{3,}/i.test(sheetText), "profile sheet leaks exact location: " + sheetText);
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.waitFor({ state: "detached", timeout: 5000 });
    assert(await page.getByRole("button", { name: "Voice call" }).count() === 0, "Voice call button shown for a demo profile");
    assert(await page.getByRole("button", { name: "Video" }).count() === 0, "Video button shown for a demo profile");
    // vc20: demo chats hide the gift button while the paywall is on.
    assert(await page.getByRole("button", { name: "🎁" }).count() === 0, "gift button shown in a demo chat while the paywall is on");
    await page.getByTestId("demo-chat-note").waitFor({ timeout: 5000 });
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("chats-tab-find").click(); // task 108: home opens on Contacts
    await page.getByTestId("inbox-demo-label").first().waitFor({ timeout: 15000 });
    await page.goto(`${BASE}/call/${r.c}`);
    await page.getByTestId("call-demo-blocked").waitFor({ timeout: 15000 });
    assert(await page.locator("video").count() === 0, "call screen started the camera for a demo profile");

    // A real person in the search: demo profiles are hidden.
    const w = await freshUser(page, { email: "demoW@t.io", gender: "woman", seeking: "men" });
    await freshUser(page, { email: "demoM@t.io", seeking: "women" });
    const h = await inApp(page, async ({ api }) => {
      const d = await api.listDiscover();
      return { ids: d.people.map((p) => p.id), samples: d.people.filter((p) => p.kind === "sample").length, demoCount: d.demoCount };
    });
    assert(h.ids.includes(w), "the real member should be in Discover");
    // Task 101: few real members -> they come first, then demo profiles fill up to ~10.
    assert(h.ids[0] === w, "the real member should be listed before demo profiles");
    assert(h.samples === h.demoCount && h.ids.length >= 8 && h.ids.length <= 12, `few members: demos should fill to ~10 (got ${h.ids.length})`);
    // Task 101: 8-12 varied demos inside a 20 km radius; swipe / arrows / counter.
    await freshUser(page, { email: "demoS@t.io", seeking: "women" });
    const r20 = await inApp(page, async ({ api }) => {
      api.setDiscoverRadius({ data: { radius: 20 } });
      const d = await api.listDiscover({ data: { radius: 20 } });
      return { n: d.people.length, demos: d.people.filter((p) => p.demo).length, kms: d.people.filter((p) => p.demo).map((p) => p.distanceKm), names: new Set(d.people.map((p) => p.name)).size };
    });
    // BUG-077: demo count scales with radius (20 km fills to 8 profiles, 2 km to 3).
    assert(r20.n === 8 && r20.demos >= 6 && r20.kms.every((k) => k <= 20) && r20.names === r20.n, `20 km should show 8 varied profiles: ${JSON.stringify(r20)}`);
    const r2 = await inApp(page, async ({ api }) => {
      const d = await api.listDiscover({ data: { radius: 2 } });
      return { n: d.people.length, kms: d.people.filter((p) => p.demo).map((p) => p.distanceKm) };
    });
    assert(r2.n <= 3 && r2.kms.length >= 1 && r2.kms.every((k) => k <= 2), `2 km should show 2-3 profiles inside 2 km: ${JSON.stringify(r2)}`);
    await inApp(page, async ({ api }) => api.setDiscoverRadius({ data: { radius: 20 } }));
    assert(r20.kms.every((k) => k != null && k <= 20), `demos must sit inside the radius: ${r20.kms}`);
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("discover-counter").waitFor({ timeout: 15000 });
    const counter = () => page.getByTestId("discover-counter").innerText();
    assert(/^1 \/ \d+$/.test((await counter()).trim()), `counter wrong: ${await counter()}`);
    await page.getByTestId("discover-next").click();
    assert((await counter()).trim().startsWith("2 /"), "next arrow should move to card 2");
    await page.getByTestId("discover-prev").click();
    assert((await counter()).trim().startsWith("1 /"), "prev arrow should move back to card 1");
    const box = await page.getByTestId("discover-swipe").boundingBox();
    await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    assert((await counter()).trim().startsWith("2 /"), "swiping left should move to the next card");
  },

  // Task 50: one-time welcome, Founding member badge and free credits for the first members
  // (per device in local mode; the Firestore counter is covered by the rules tests).
  async founding(page) {
    const E = await inApp(page, async ({ economy }) => economy.ECONOMY);
    assert(E.foundingMemberLimit === 500 && E.foundingMemberCredits > 0, "founding settings missing in economy.ts");
    await freshUser(page, { email: "fA@t.io", gender: "woman", seeking: "men" });
    const a = await inApp(page, async ({ api, store }) => {
      const m1 = await api.getMe();
      const m2 = await api.getMe();
      const out = { n: m1.profile.founding_member, welcome: m1.founding_welcome, credits: m2.wallet.credits, bonus: m2.wallet.bonus_credits, again: m2.founding_welcome };
      api.dismissFoundingWelcome();
      out.afterDismiss = (await api.getMe()).founding_welcome;
      store.saveLocalProfile({ ...store.getProfile(), bio: "edited" });
      out.afterEdit = (await api.getMe()).profile.founding_member;
      out.badge = (await api.getMe()).profile.badge;
      return out;
    });
    assert(a.n === 1, `first member should be #1, got ${a.n}`);
    assert(a.welcome && a.welcome.city === "Testville" && a.welcome.credits === E.foundingMemberCredits, `welcome wrong: ${JSON.stringify(a.welcome)}`);
    // Task 107: plus the one-time welcome bonus (not doubled on the second getMe).
    assert(a.credits === E.foundingMemberCredits + E.welcomeBonusCredits && a.bonus === E.welcomeBonusCredits, `founding + welcome credits wrong / given twice: ${a.credits} (bonus ${a.bonus})`);
    assert(a.again, "welcome should stay until it's dismissed");
    assert(a.afterDismiss === null, "welcome should show only once");
    assert(a.afterEdit === 1, "profile edit lost the founding place");
    assert(a.badge, "spender badge should still be there next to Founding member");

    await freshUser(page, { email: "fB@t.io", gender: "man", seeking: "women" });
    const b = await inApp(page, async ({ api }) => (await api.getMe()).profile.founding_member);
    assert(b === 2, `second member should be #2, got ${b}`);
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    const adm = await inApp(page, async ({ api }) => (await api.getMe()).profile.founding_member);
    assert(adm == null, "the admin must not take a founding place");

    // All places taken on this device: no badge, no credits, no welcome.
    await page.evaluate((limit) => {
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      for (let i = 0; i < limit; i++) raw.founding["filler-" + i] = { n: i + 3, city: "", welcomeSeen: true, source: "device" };
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
    }, E.foundingMemberLimit);
    await freshUser(page, { email: "fLate@t.io", gender: "woman", seeking: "men" });
    const late = await inApp(page, async ({ api }) => {
      const m = await api.getMe();
      return { n: m.profile.founding_member, welcome: m.founding_welcome, credits: m.wallet.credits };
    });
    assert(late.n == null && late.welcome == null && late.credits === E.welcomeBonusCredits, `member past the limit got founding perks: ${JSON.stringify(late)}`);

    // UI: welcome on Discover (once), badge on the profile next to the spender badge.
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      for (const k of Object.keys(raw.founding)) if (k.startsWith("filler-")) delete raw.founding[k];
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
    });
    await freshUser(page, { email: "fUi@t.io", gender: "man", seeking: "women" });
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("founding-welcome").waitFor({ timeout: 15000 });
    const txt = await page.getByTestId("founding-welcome").innerText();
    assert(/You're one of the first members in Testville 🎉/.test(txt), `welcome text wrong: ${txt}`);
    // The first click can land before hydration: retry until the card goes.
    for (let k = 0; k < 10; k++) {
      await page.getByRole("button", { name: "Thanks!" }).click().catch(() => {});
      if (await page.getByTestId("founding-welcome").waitFor({ state: "detached", timeout: 1500 }).then(() => true, () => false)) break;
    }
    await page.getByTestId("founding-welcome").waitFor({ state: "detached", timeout: 5000 });
    await page.reload();
    await page.getByTestId("radius-picker").waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    assert(await page.getByTestId("founding-welcome").count() === 0, "welcome came back after it was dismissed");
    await page.goto(`${BASE}/me`);
    await page.getByTestId("founding-badge").waitFor({ timeout: 15000 });
    await page.getByTestId("my-badge").waitFor({ timeout: 5000 });
    // Another member sees the badge on the Discover card.
    await freshUser(page, { email: "fA@t.io", gender: "woman", seeking: "men" });
    const seen = await inApp(page, async ({ api }) => (await api.listDiscover()).people.filter((p) => p.founding).length);
    assert(seen >= 1, "founding members should carry the badge in Discover");
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("match /foundingMembers/{uid}") && rules.includes("match /meta/founding"), "rules: founding counter missing");
  },

  // Task 46: share profile link + QR (women off by default, reset, scan, open after sign-in / install).
  async share(page) {
    page.on("dialog", (d) => d.accept());
    const parsed = await page.evaluate(async () => {
      const s = await import("/src/lib/share-link.ts");
      return [
        s.parseShareCode("https://radiusmeet.web.app/p/AbCdEf2345"),
        s.parseShareCode("radiusmeet://p/AbCdEf2345"),
        s.parseShareCode("utm_source=x&share%3DAbCdEf2345"),
        s.parseShareCode("https://example.com/p/short"),
        s.playStoreUrlFor("AbCdEf2345"),
      ];
    });
    assert(parsed[0] === "AbCdEf2345" && parsed[1] === "AbCdEf2345" && parsed[2] === "AbCdEf2345" && parsed[3] === null, `parseShareCode: ${parsed}`);
    assert(parsed[4].includes("id=app.radiusmeet.android") && parsed[4].includes("referrer=share%3DAbCdEf2345"), `Play URL: ${parsed[4]}`);

    // A woman: sharing is off until she turns it on.
    await freshUser(page, { email: "shareW@t.io", gender: "woman", seeking: "men" });
    await page.goto(`${BASE}/me`);
    await page.getByTestId("share-profile").waitFor({ timeout: 15000 });
    assert(!(await page.getByTestId("share-toggle").isChecked()), "women's sharing should be off by default");
    assert(await page.getByTestId("share-url").count() === 0, "no link while sharing is off");

    // A man: on by default, random 10-char code (not his user id).
    const manId = await freshUser(page, { email: "shareM@t.io", gender: "man", seeking: "women" });
    await page.goto(`${BASE}/me`);
    await page.getByTestId("share-url").waitFor({ timeout: 15000 });
    const url1 = (await page.getByTestId("share-url").innerText()).trim();
    const code1 = url1.match(/\/p\/([A-Za-z0-9]{10})$/)?.[1];
    assert(code1 && !url1.includes(manId), `bad share link: ${url1}`);

    // QR: shown, and scanning the saved image opens the profile (own link here).
    await page.getByRole("button", { name: "QR code", exact: true }).click();
    await page.getByTestId("share-qr").waitFor({ timeout: 10000 });
    const qrSrc = await page.getByTestId("share-qr").getAttribute("src");
    const qrFile = path.join(OUT, "share-qr.png");
    fs.writeFileSync(qrFile, Buffer.from(qrSrc.split(",")[1], "base64"));
    await page.getByTestId("scan-file").setInputFiles(qrFile);
    await page.waitForURL(new RegExp(`/p/${code1}$`), { timeout: 15000 });
    await page.getByTestId("shared-is-me").waitFor({ timeout: 15000 });

    // The woman opens his link: name/bio only, no age, area, distance or contacts; Say hi opens a chat.
    await freshUser(page, { email: "shareW@t.io", gender: "woman", seeking: "men" });
    await page.goto(`${BASE}/p/${code1}`);
    await page.getByTestId("shared-profile").waitFor({ timeout: 15000 });
    assert((await page.getByTestId("shared-name").innerText()).trim() === "shareM", "shared profile name");
    const card = await page.getByTestId("shared-profile").innerText();
    for (const bad of ["27", "Testville", "+10000000000", "shareM@t.io", "km"]) {
      assert(!card.includes(bad), `shared profile reveals "${bad}"`);
    }
    await page.getByRole("button", { name: "Say hi", exact: true }).click();
    await page.waitForURL(/\/chats\/[^/]+$/, { timeout: 15000 });

    // Another man can't chat (men <-> women only).
    await freshUser(page, { email: "shareM2@t.io", gender: "man", seeking: "women" });
    await page.goto(`${BASE}/p/${code1}`);
    await page.getByRole("button", { name: "Say hi", exact: true }).click();
    await page.getByTestId("shared-error").waitFor({ timeout: 10000 });

    // He resets the link: the old one stops working, the new one works.
    await freshUser(page, { email: "shareM@t.io", gender: "man", seeking: "women" });
    await page.goto(`${BASE}/me`);
    await page.getByTestId("share-url").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Reset link" }).click();
    await page.waitForFunction((old) => {
      const t = document.querySelector('[data-testid="share-url"]')?.textContent ?? "";
      return t && !t.includes(old);
    }, code1, { timeout: 10000 });
    const code2 = (await page.getByTestId("share-url").innerText()).trim().match(/\/p\/([A-Za-z0-9]{10})$/)?.[1];
    assert(code2 && code2 !== code1, "reset should make a new code");
    await page.goto(`${BASE}/p/${code1}`);
    await page.getByTestId("shared-missing").waitFor({ timeout: 15000 });

    // Opened while signed out: kept through sign-in, then the profile opens.
    await inApp(page, async ({ store }) => store.localSignOut());
    await page.goto(`${BASE}/p/${code2}`);
    await page.waitForURL(/\/login/, { timeout: 15000 });
    await freshUser(page, { email: "shareW@t.io", gender: "woman", seeking: "men" });
    await page.goto(`${BASE}/discover`);
    await page.waitForURL(new RegExp(`/p/${code2}$`), { timeout: 15000 }).catch(() => {
      throw new Error("pending link did not open after sign-in");
    });
    await page.getByTestId("shared-profile").waitFor({ timeout: 15000 });
    // Shown once: Discover stays on Discover afterwards.
    await page.goto(`${BASE}/discover`);
    await page.waitForTimeout(1500);
    assert(page.url().endsWith("/discover"), "pending link opened twice");

    // After a Play install: the Android bridge hands over the install-referrer code once.
    await page.addInitScript((c) => {
      if (sessionStorage.getItem("e2eReferrerUsed")) return;
      window.RadiusMeetShareNative = {
        takeLaunchCode: () => "",
        takeReferrerCode: () => { sessionStorage.setItem("e2eReferrerUsed", "1"); return c; },
      };
    }, code2);
    await page.goto(`${BASE}/me`);
    await page.waitForURL(new RegExp(`/p/${code2}$`), { timeout: 15000 });
    // BUG-049: /p clears the pending code only once the profile has loaded; wait for that,
    // or the next sign-in's /me gets redirected to /p again (share-toggle never appears).
    await page.waitForFunction(() => !localStorage.getItem("rm_pending_share_code"), null, { timeout: 15000 });

    // Sharing off: the link stops working.
    await freshUser(page, { email: "shareM@t.io", gender: "man", seeking: "women" });
    await page.goto(`${BASE}/me`);
    await page.getByTestId("share-url").waitFor({ timeout: 15000 });
    await page.waitForFunction(() => {
      const t = document.querySelector('[data-testid="share-toggle"]');
      return t && !t.disabled && t.checked;
    }, null, { timeout: 15000 });
    await page.getByTestId("share-toggle").uncheck({ timeout: 15000 });
    await page.getByTestId("share-url").waitFor({ state: "detached", timeout: 10000 });
    await page.goto(`${BASE}/p/${code2}`);
    await page.getByTestId("shared-missing").waitFor({ timeout: 15000 });

    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("match /shareLinks/{code}") && rules.includes("shareCodeOk()"), "rules: shareLinks missing");
    const manifest = fs.readFileSync(path.resolve("android/app/src/main/AndroidManifest.xml"), "utf8");
    assert(manifest.includes('android:scheme="radiusmeet"') && manifest.includes('android:pathPrefix="/p/"'), "manifest: share link intent filters missing");
  },

  async deleteaccount(page) {
    // Task 100: You -> Settings -> Delete my account (password confirm, local data removed, admin row).
    const userId = await freshUser(page, { email: "deleteme@t.io", gender: "man" });
    await inApp(page, async ({ api }) => { await api.contactSupport({ data: { body: "bye e2e" } }); });
    await page.goto(`${BASE}/me`);
    await page.getByTestId("delete-account").click();
    const box = page.getByTestId("delete-confirm");
    await box.waitFor();
    const txt = await box.innerText();
    for (const t of ["profile, photos", "1 year", "30 days", "without your name"]) assert(txt.includes(t), `confirm screen missing: ${t}`);
    await page.getByTestId("delete-password").fill("wrongpass");
    await page.getByTestId("delete-confirm-btn").click();
    await page.getByTestId("delete-error").waitFor();
    assert(/wrong password/i.test(await page.getByTestId("delete-error").innerText()), "wrong password not refused");
    assert(await inApp(page, async ({ store }) => store.getSessionUserId()) === userId, "wrong password signed the user out");
    await page.getByTestId("delete-password").fill("test1234");
    await page.getByTestId("delete-confirm-btn").click();
    await page.waitForURL((u) => /\/login/.test(u.pathname), { timeout: 15000 });
    const after = await inApp(page, async ({ store, arg }) => {
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2") || "{}");
      const signIn = await store.localSignIn("deleteme@t.io", "test1234");
      return {
        session: store.getSessionUserId(),
        account: Boolean(raw.accounts?.["deleteme@t.io"]),
        profile: Boolean(raw.profiles?.[arg]),
        wallet: Boolean(raw.wallets?.[arg]),
        support: (raw.supportMessages ?? []).some((m) => m.userId === arg),
        row: (raw.deletions ?? []).find((d) => d.userId === arg) ?? null,
        signIn: signIn.ok,
      };
    }, userId);
    assert(!after.session && !after.account && !after.profile && !after.wallet && !after.support, `account data left: ${JSON.stringify(after)}`);
    assert(!after.signIn, "deleted account can still sign in");
    assert(after.row && after.row.source === "device", "no admin Deletions row");
    // Admin sees the row.
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    await page.goto(`${BASE}/admin`);
    const rows = page.getByTestId("admin-deletions").getByTestId("deletion-row");
    await rows.first().waitFor({ timeout: 15000 });
    assert((await page.getByTestId("admin-deletions").innerText()).includes(userId), "admin Deletions list misses the user");
    // Privacy policy mentions the in-app button; the Play web page exists.
    await page.goto(`${BASE}/privacy`);
    const priv = await page.getByTestId("legal-privacy").innerText();
    for (const t of ["Delete my account", "within 30 days", "(1 year)"]) assert(priv.includes(t), `privacy page missing: ${t}`);
    const web = fs.readFileSync(path.join(import.meta.dirname, "../../hosting/delete-account/index.html"), "utf8");
    assert(web.includes("Delete my account") && web.includes("Report a problem"), "hosting/delete-account page incomplete");
  },

  async legal(page) {
    // Task 38: Terms / Privacy / Fair use pages, "I agree" at sign-up and before the first purchase.
    const CLAUSE = "If you don't agree, don't buy or use the app.";
    const SUB = "The current month is already paid and is not refunded";
    await page.goto(`${BASE}/login`);
    await page.getByTestId("signup-agree").waitFor();
    const submit = page.getByRole("button", { name: /^Create on this phone$/ });
    assert(await submit.isDisabled(), "sign-up button enabled without the I agree tick");
    await page.getByTestId("legal-links").getByRole("link", { name: "Terms of Service" }).click();
    await page.getByTestId("legal-terms").waitFor({ timeout: 15000 });
    const terms = await page.getByTestId("legal-terms").innerText();
    for (const t of [CLAUSE, SUB, "Grievance officer", "within 15 days", "last 3 months", "forfeited", "Grievance Officer, RadiusMeet", "Report a problem"])
      assert(terms.includes(t), `terms page missing: ${t}`);
    for (const t of ["OWNER TO FILL", "Email:", "seated in [", "Arbitration", "courts of India"])
      assert(!terms.includes(t), `terms page still has: ${t}`);
    assert(!/don't take part in legal complaints/i.test(terms), "terms must not claim no legal complaints");
    await page.goto(`${BASE}/privacy`);
    const priv = await page.getByTestId("legal-privacy").innerText();
    for (const t of ["Firestore", "about 1 km", "OpenStreetMap", "Google Play Billing", "mirrored to Firestore", "Chats and calls", "Grievance officer", "metered.ca", "Play Install Referrer", "deleted when the game is closed", "No photo is uploaded", "Show my other photos", "within 30 days", "CSAE", "18 or over"])
      assert(priv.includes(t), `privacy page missing: ${t}`);
    await page.goto(`${BASE}/fair-use`);
    const fair = await page.getByTestId("legal-fair-use").innerText();
    for (const t of [SUB, "submission fee", "no refund is paid", "15%", "10% of the platform's share", "forfeited"])
      assert(fair.includes(t), `fair use page missing: ${t}`);

    // Sign-up through the UI (local mode only: never create a real Firebase account).
    const firebase = await inApp(page, async ({ api }) => api.isFirebaseConfigured());
    if (!firebase) {
      await page.goto(`${BASE}/login`);
      await page.getByLabel("Email").fill("legal-signup@t.io");
      await page.getByLabel("Password").fill("test1234");
      await page.getByTestId("signup-agree-box").check();
      await submit.click();
      await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 15000 });
      const rec = await inApp(page, async ({ store }) => {
        const all = JSON.parse(localStorage.getItem("radiusmeet.agreements.v1") || "{}");
        return all[store.getSessionUserId()]?.signup ?? null;
      });
      const { TERMS_VERSION } = await page.evaluate(() => import("/src/lib/legal-content.ts"));
      assert(rec && rec.version === TERMS_VERSION && rec.at > 0, "sign-up agreement not stored with date + version");
      await inApp(page, async ({ store }) => store.localSignOut());
    }

    // First purchase: clause + tick required; later purchases show one line.
    await freshUser(page, { email: "legal-buy@t.io" });
    await page.evaluate(() => localStorage.setItem("radiusmeet.chatPaywall", "1"));
    await page.goto(`${BASE}/wallet`);
    await page.getByRole("button", { name: /^[$₹]\d/ }).first().click();
    await page.getByTestId("purchase-agree").waitFor();
    assert((await page.getByTestId("purchase-agree").innerText()).includes(CLAUSE), "purchase notice missing the clause");
    const buyBtn = page.getByRole("button", { name: /Add tokens \(sandbox\)|Buy with Play|Purchases unavailable/ });
    assert(await buyBtn.isDisabled(), "buy enabled before I agree");
    await page.getByTestId("purchase-agree-box").check();
    assert(!(await buyBtn.isDisabled()), "buy still disabled after I agree");
    await buyBtn.click();
    await page.waitForTimeout(800);
    const rec2 = await inApp(page, async ({ store }) => JSON.parse(localStorage.getItem("radiusmeet.agreements.v1") || "{}")[store.getSessionUserId()]?.purchase ?? null);
    assert(rec2 && rec2.at > 0, "purchase agreement not stored");
    await page.goto(`${BASE}/wallet`);
    await page.getByRole("button", { name: /^[$₹]\d/ }).first().click();
    await page.getByTestId("purchase-terms-line").waitFor();
    assert((await page.getByTestId("purchase-agree").count()) === 0, "agreement asked again on the second purchase");

    // Reachable from the You page; hosting copies in sync; rules have the audit log.
    await page.goto(`${BASE}/me`);
    assert((await page.getByTestId("legal-owner-missing").count()) === 0, "admin fill-details warning still shown");
    await page.getByTestId("legal-links").getByRole("link", { name: "Fair use & rules" }).click();
    await page.getByTestId("legal-fair-use").waitFor({ timeout: 15000 });
    const chk = spawnSync(process.execPath, ["--experimental-strip-types", path.resolve("scripts/legal-pages.mjs"), "--check"], { encoding: "utf8" });
    assert(chk.status === 0, `hosting legal pages out of date: ${chk.stderr}`);
    for (const f of ["terms", "privacy", "fair-use"]) assert(fs.readFileSync(path.resolve(`hosting/${f}/index.html`), "utf8").includes("Grievance officer"), `hosting/${f} missing grievance`);
    { const wp = fs.readFileSync(path.resolve("hosting/privacy/wordpress.html"), "utf8");
      assert(!/<(html|nav|body|a )/i.test(wp) && wp.includes("Child safety"), "hosting/privacy/wordpress.html should be the policy body only"); }
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("match /agreements/{userId}/events/{eventId}"), "rules: agreements missing");
  },


  // Task 44: bad-word filter. Display-only ####, stored text unchanged, reveal, pre-send warning,
  // repeat-abuse warning (no ban), names/bios, admin word list, rules.
  async wordfilter(page) {
    await freshUser(page, { email: "wf@t.io" });
    const unit = await inApp(page, async () => {
      const wf = await import("/src/lib/word-filter/index.ts");
      const m = (t) => wf.maskText(t).text;
      return {
        en: m("you are a fucking idiot"), leet: m("sh1t man, B1TCH!"), repeat: m("fuuuuck"),
        hi: m("chutiya hai tu"), hi2: m("bhenchod kya kar raha"), deva: m("तू चूतिया है"),
        clean: m("Hello, I like cocktails and the class at 5 and ganda khana, chhuti kab hai?"),
        num: m("call me at 5pm, 1 2 3"),
      };
    });
    assert(unit.en === "you are a #### idiot", `english: ${unit.en}`);
    assert(unit.leet === "#### man, ####!", `leetspeak: ${unit.leet}`);
    assert(unit.repeat === "####", `repeated letters: ${unit.repeat}`);
    assert(unit.hi === "#### hai tu" && unit.hi2 === "#### kya kar raha", `hinglish: ${unit.hi} / ${unit.hi2}`);
    assert(unit.deva === "तू #### है", `devanagari: ${unit.deva}`);
    assert(!unit.clean.includes("#"), `false positive: ${unit.clean}`);
    assert(!unit.num.includes("#"), `numbers masked: ${unit.num}`);

    // Receiver: incoming message hidden, original stored, reveal per message.
    const { conversationId } = await openMemberChat(page, "wf");
    const stored = await inApp(page, async ({ store, arg }) => {
      store.appendMessage(arg, { sender: "them", body: "you bitch, hello" });
      return store.getMessages(arg).at(-1).body;
    }, conversationId);
    assert(stored === "you bitch, hello", "stored text changed");
    await page.goto(`${BASE}/chats/${conversationId}`);
    await page.getByTestId("masked-message").waitFor({ timeout: 15000 });
    assert((await page.getByTestId("masked-message").innerText()).includes("you ####, hello"), "incoming word not hidden");
    await page.getByRole("button", { name: "Show hidden words" }).click();
    await page.getByText("you bitch, hello").waitFor();

    // Sender: warning before sending, then repeat-abuse warning after 3 (no ban: can still send).
    const input = page.getByPlaceholder(/^Message/);
    for (let i = 1; i <= 3; i++) {
      await input.fill(`shit ${i}`);
      await page.getByRole("button", { name: "Send" }).click();
      await page.getByTestId("bad-word-warning").waitFor();
      if (i === 1) {
        await page.getByRole("button", { name: "Edit message" }).click();
        assert((await page.getByTestId("bad-word-warning").count()) === 0, "warning not closed");
        await page.getByRole("button", { name: "Send" }).click();
        await page.getByTestId("bad-word-warning").waitFor();
      }
      await page.getByRole("button", { name: "Send anyway" }).click();
      await page.getByText(`shit ${i}`).waitFor();
    }
    await page.getByTestId("abuse-warning").waitFor();
    await input.fill("hello clean");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText("hello clean").waitFor();
    const sent = await inApp(page, async ({ store, arg }) => store.getMessages(arg).filter((x) => x.sender === "me").map((x) => x.body), conversationId);
    assert(sent.includes("shit 3") && sent.includes("hello clean"), `sent text changed or blocked: ${sent}`);

    // Names and bios on a shared profile / discover go through the same mask.
    const nb = await inApp(page, async () => {
      const wf = await import("/src/lib/word-filter/index.ts");
      return [wf.maskName("Gandu Raj"), wf.maskText("I am no randi, just fun").text];
    });
    assert(nb[0] === "#### Raj" && nb[1] === "I am no ####, just fun", `names/bios: ${nb}`);
    const files = ["src/routes/discover.tsx", "src/routes/p.$code.tsx", "src/routes/chats.index.tsx", "src/routes/chats.$id.tsx"];
    for (const f of files) assert(fs.readFileSync(path.resolve(f), "utf8").includes("maskName("), `${f} does not mask names`);

    // Admin word list: add a word and allow a built-in one (saved on this device without a backend).
    await freshUser(page, { email: "admin@radiusmeet.app", admin: true });
    await page.goto(`${BASE}/admin`);
    await page.getByTestId("admin-word-list").waitFor({ timeout: 15000 });
    await page.getByTestId("word-add").fill("zorbleflux");
    await page.getByTestId("word-allow").fill("harami");
    await page.getByRole("button", { name: "Save word list" }).click();
    await page.getByTestId("word-list-note").waitFor();
    const after = await inApp(page, async () => {
      const wf = await import("/src/lib/word-filter/index.ts");
      return [wf.maskText("zorbleflux!").text, wf.maskText("harami").text, wf.maskText("fuck").text];
    });
    assert(after[0] === "####!" && after[1] === "harami" && after[2] === "####", `admin list: ${after}`);
    const rules = fs.readFileSync(path.resolve("firestore.rules"), "utf8");
    assert(rules.includes("match /config/badWords"), "rules: config/badWords missing");
  },


  // Task 99: Dark / Light / System themes (saved on the phone), framed Discover card, animated badge coin.
  async theme(page, ctx) {
    await freshUser(page, { email: "themeW@t.io", gender: "woman" }); // an early (founding) member -> badge coin
    await freshUser(page, { email: "theme@t.io", seeking: "women" });
    const bad = [];
    page.on("response", (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
    const DESIGN = path.resolve("screenshots/design/v2");
    fs.mkdirSync(DESIGN, { recursive: true });
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.goto(`${BASE}/me`);
    await page.getByTestId("theme-dark-switch").waitFor({ timeout: 20000 });
    // Task 110: light is the default; Settings "Dark mode" switch turns the dark theme on (saved per device).
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === "light", "default theme should be light");
    assert(await page.getByTestId("theme-dark-switch").isChecked() === false, "Dark mode switch off by default");
    const lightBg = await bg();
    await page.getByTestId("theme-dark-switch").check();
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark", "dark theme not applied");
    const darkBg = await bg();
    assert(darkBg !== lightBg && /253, 244, 234/.test(lightBg), `light background wrong: ${darkBg} -> ${lightBg}`);
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark", "dark mode not saved across reload");
    assert(await page.getByTestId("theme-dark-switch").isChecked(), "switch shows ON after reload");
    await page.getByTestId("theme-dark-switch").uncheck();
    assert((await page.evaluate(() => document.documentElement.dataset.theme)) === "light", "switch off = light");
    // Task 110: the Home chat list sits on white in light mode.
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("contacts-tab").waitFor({ timeout: 20000 });
    assert(/255, 255, 255/.test(await page.evaluate(() => getComputedStyle(document.querySelector(".home-white")).backgroundColor)), "light Home list is white");
    // Design screenshots in both themes
    const conv = await inApp(page, async ({ api }) => {
      const d = await api.listDiscover();
      const { conversationId } = await api.openChat({ data: { peerId: d.people[0].id, peerKind: d.people[0].kind === "user" ? "user" : "sample" } });
      await api.sendMessage?.({ data: { conversationId, body: "Hi there!" } }).catch?.(() => {});
      return conversationId;
    }).catch(() => null);
    for (const theme of ["dark", "light"]) {
      await page.evaluate((t) => localStorage.setItem("rm_theme", t), theme);
      for (const r of ["/discover", conv ? `/chats/${conv}` : "/chats", "/wallet", "/me"]) {
        await page.goto(`${BASE}${r}`);
        await page.waitForLoadState("networkidle").catch(() => {});
        await page.waitForTimeout(900);
        assert((await page.evaluate(() => document.documentElement.dataset.theme)) === theme, `${r} not in ${theme}`);
        const name = r.startsWith("/chats/") ? "chat" : r.slice(1);
        await page.screenshot({ path: path.join(DESIGN, `after_${name}_${theme}.png`) });
        if (r.startsWith("/chats/")) {
          // Task 99b: profile sheet with full photos (no cut-off strips)
          const head = page.getByTestId("chat-header-profile");
          if (await head.count()) {
            await head.click();
            await page.getByTestId("peer-profile-sheet").waitFor({ timeout: 10000 });
            await page.waitForTimeout(500);
            await page.screenshot({ path: path.join(DESIGN, `after_profile_${theme}.png`) });
            await page.keyboard.press("Escape").catch(() => {});
            await page.mouse.click(5, 5);
          }
        }
      }
    }
    // Framed card + badge coin (when the shown person has a badge)
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("discover-card").waitFor({ timeout: 20000 });
    assert(await page.getByTestId("discover-card").evaluate((el) => el.classList.contains("card-frame")), "Discover card is not framed");
    // glass 3D tilt follows the finger
    const box = await page.getByTestId("discover-card").boundingBox();
    await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2);
    await page.waitForTimeout(150);
    const tilt = await page.getByTestId("discover-card").evaluate((el) => ({ on: el.classList.contains("card-tilt-on"), tx: Number(el.style.getPropertyValue("--tx")) }));
    assert(tilt.on && tilt.tx > 0.3, `card tilt did not follow the pointer: ${JSON.stringify(tilt)}`);
    for (let i = 0; i < 12 && !(await page.getByTestId("badge-coin").count()); i++) {
      const next = page.getByRole("button", { name: /next/i }).first();
      if (!(await next.count())) break;
      await next.click().catch(() => {});
      await page.waitForTimeout(250);
    }
    assert(await page.getByTestId("badge-coin").count(), "no badge coin on any Discover card");
    {
      const kind = await page.getByTestId("badge-coin").getAttribute("data-badge");
      const ok = await page.evaluate(async (k) => (await fetch(`/badges/${k}.webp`)).ok, kind);
      assert(ok, `badge image /badges/${kind}.webp missing`);
      await page.getByTestId("badge-coin").click();
      await page.getByTestId("badge-coin-view").waitFor({ timeout: 5000 });
      await page.screenshot({ path: path.join(DESIGN, "after_badge_view_light.png") });
      await page.getByTestId("badge-coin-view").click();
      assert(!(await page.getByTestId("badge-coin-view").count()), "badge view did not close");
    }
    const imgs = await page.evaluate(async () => Promise.all(["bronze", "silver", "gold", "diamond", "star", "founding"].map(async (k) => (await fetch(`/badges/${k}.webp`)).ok)));
    assert(imgs.every(Boolean), `badge WebP files missing: ${imgs}`);
    assert(ctx.errors.length === 0, `console errors: ${ctx.errors.join(" | ")} ${bad.join(" | ")}`);
  },

  // Task 58 step 1: contacts by exact email / phone (findable switch, off by default), request ->
  // accept / decline, max 20 searches a day, free contact chat (any gender, no credits, no earnings).
  async contacts(page) {
    const A = await freshUser(page, { email: "conA@t.io", gender: "woman" });
    const B = await freshUser(page, { email: "conB@t.io", gender: "woman" });
    const C = await freshUser(page, { email: "conC@t.io", gender: "man" });
    const r = await inApp(page, async ({ api, store, economy, arg }) => {
      const out = {};
      const raw = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      raw.profiles[arg.A].phone = "+1 (555) 010-1111";
      raw.profiles[arg.B].phone = "+15550102222";
      raw.profiles[arg.C].phone = "+15550103333";
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw));
      const as = (email) => store.localSignIn(email, "test1234");
      // Task 113: "can find me" is ON by default; A turns it off, then the choice sticks.
      await as("conA@t.io");
      await api.getMe(); // test users skip saveProfile; getMe applies the ON-by-default migration
      out.defaultFindable = (await api.getContacts()).findable;
      await api.setFindable({ data: { on: false } });
      await api.getMe();
      out.offSticks = (await api.getContacts()).findable === false && store.getProfile().findableChosen === true;
      await as("conB@t.io");
      out.notFindable = await api.addContact({ data: { query: "conA@t.io" } });
      out.badQuery = await api.addContact({ data: { query: "hello" } });
      // Task 113 migration: an older account whose switch was never set gets it ON.
      const raw2 = JSON.parse(localStorage.getItem("radiusmeet.local.v2"));
      raw2.profiles[arg.C].findable = false;
      delete raw2.profiles[arg.C].findableChosen;
      localStorage.setItem("radiusmeet.local.v2", JSON.stringify(raw2));
      await as("conC@t.io");
      await api.getMe();
      out.migrated = store.getProfile().findable === true;
      await as("conA@t.io");
      await api.setFindable({ data: { on: true } });
      await as("conB@t.io");
      out.sent = await api.addContact({ data: { query: "  CONA@t.io " } });
      out.dup = await api.addContact({ data: { query: "conA@t.io" } });
      out.bOutgoing = (await api.getContacts()).outgoing.length;
      out.contactBeforeAccept = store.isContactWith(arg.A);
      await as("conA@t.io");
      const ca = await api.getContacts();
      out.incoming = ca.incoming.map((x) => x.name);
      out.accept = await api.respondContact({ data: { id: ca.incoming[0].id, accept: true } });
      out.contacts = (await api.getContacts()).contacts.map((x) => x.peerId);
      // Woman <-> woman: contacts chat with any gender; free even with the paywall on and Meet new people off.
      await api.setDiscoverable({ data: { on: false } });
      const open = await api.openContactChat({ data: { peerId: arg.B } });
      const c = open.conversationId;
      out.open = open.ok;
      localStorage.setItem("radiusmeet.chatPaywall", "1");
      const before = store.getWallet();
      out.sends = [];
      for (let i = 0; i < economy.ECONOMY.freeMessagesPerDayWomen + 5; i++) out.sends.push((await api.sendMessage({ data: { conversationId: c, body: "hi " + i } })).ok);
      out.gift = await api.sendGift({ data: { conversationId: c, giftId: economy.GIFT_PRESETS[0].id } });
      out.video = await api.startVideo({ data: { conversationId: c } });
      out.tick = await api.tickVideoMinute(c);
      out.usedToday = store.countMySendsToday("text");
      const chat = await api.getChat({ data: { conversationId: c } });
      out.chatContact = chat.wallet.contact;
      out.chatPaywall = chat.wallet.chat_paywall;
      localStorage.removeItem("radiusmeet.chatPaywall");
      const after = store.getWallet();
      out.spent = before.credits - after.credits;
      out.ledger = store.listSpendLedger().filter((e) => e.conversationId === c).length;
      out.inboxContact = (await api.listInbox()).conversations.find((x) => x.id === c)?.contact;
      await api.setDiscoverable({ data: { on: true } });
      // C asks A by phone, written another way; A declines.
      await as("conC@t.io");
      out.byPhone = await api.addContact({ data: { query: "15550101111" } });
      await as("conA@t.io");
      const inc = (await api.getContacts()).incoming;
      out.cIncoming = inc.length;
      out.decline = await api.respondContact({ data: { id: inc[0].id, accept: false } });
      out.cIsContact = store.isContactWith(arg.C);
      await as("conC@t.io");
      out.cOutgoing = (await api.getContacts()).outgoing.map((x) => x.status);
      out.cOpen = await api.openContactChat({ data: { peerId: arg.A } });
      // 20 searches a day (C used 1): 19 more, then refused.
      out.quota = [];
      for (let i = 0; i < 22; i++) out.quota.push((await api.addContact({ data: { query: `nobody${i}@t.io` } })).reason);
      out.left = (await api.getContacts()).searchesLeft;
      // Switch off again: nobody finds A.
      await as("conA@t.io");
      await api.setFindable({ data: { on: false } });
      out.hiddenAgain = store.findLocalByContact("conA@t.io") === null;
      return out;
    }, { A, B, C });
    assert(!r.notFindable.ok && r.notFindable.reason === "not_found", "people with the switch off must not be found");
    assert(!r.badQuery.ok && r.badQuery.reason === "invalid", "only an exact email / phone may be searched");
    assert(r.defaultFindable === true, "task 113: \"can find me\" must be ON by default");
    assert(r.offSticks, "task 113: a user who turned \"can find me\" off stays off");
    assert(r.migrated, "task 113: an old account with the switch never set gets it ON");
    assert(r.sent.ok, `request should be sent: ${JSON.stringify(r.sent)}`);
    assert(!r.dup.ok && r.dup.reason === "exists", "a second request should be refused");
    assert(r.bOutgoing === 1 && r.contactBeforeAccept === false, "pending request is not a contact yet");
    assert(r.incoming.length === 1 && r.incoming[0] === "conB", `A should see B's request: ${r.incoming}`);
    assert(r.accept.ok && r.contacts.includes(B), "accepted request should make them contacts");
    assert(r.open && r.chatContact === true && r.chatPaywall === false && r.inboxContact === true, "contact chat should be marked free");
    assert(r.sends.every(Boolean) && r.usedToday === 0, "contact chat: unlimited free messages, not counted in the daily free ones");
    assert(r.gift.ok && r.video.ok && r.video.creditsCharged === 0 && r.tick.ok && r.tick.creditsCharged === 0, `gifts / calls with a contact are free: ${JSON.stringify([r.gift, r.video, r.tick])}`);
    assert(r.spent === 0 && r.ledger === 0, `no credits spent or earned in a contact chat (spent ${r.spent}, ledger ${r.ledger})`);
    assert(r.byPhone.ok && r.cIncoming === 1, "search by phone digits should work");
    assert(r.decline.ok && r.cIsContact === false && !r.cOpen.ok, "declined request: not contacts");
    assert(r.cOutgoing.length === 1, "sender keeps the request in Requests sent");
    assert(r.quota.slice(0, 19).every((x) => x === "not_found") && r.quota[19] === "limit" && r.quota[21] === "limit" && r.left === 0, `20 searches a day: ${r.quota}`);
    assert(r.hiddenAgain, "switch off should hide again");

    // UI: B's Contacts tab lists A; the chat shows it's a free contact chat; searching shows a message.
    await inApp(page, async ({ store }) => store.localSignIn("conB@t.io", "test1234"));
    await page.goto(`${BASE}/chats`);
    assert((await page.getByTestId("chats-tab-contacts").innerText()).trim() === "Personal Chats", "first Home tab is called Personal Chats");
    assert((await page.getByTestId("chats-tab-find").innerText()).trim().startsWith("Explore"), "second Home tab is called Explore");
    await page.getByTestId("chats-tab-contacts").click();
    await page.getByTestId("contact-row").first().waitFor({ timeout: 15000 });
    // Task 108b: unread contact activity shows as a number on the Contacts tab (hidden while that tab is open).
    await inApp(page, async ({ api, store, arg }) => {
      const o = await api.openContactChat({ data: { peerId: arg } });
      store.setLocalUnread(o.conversationId, 3);
      return o;
    }, A).then((o) => assert(o.ok, `open contact chat: ${JSON.stringify(o)}`));
    await page.reload();
    await page.getByTestId("chats-tab-find").click();
    await page.getByTestId("tab-badge-contacts").waitFor({ timeout: 10000 });
    assert(await page.getByTestId("home-fab").count() === 0, "Explore hides the add-contact button");
    assert((await page.getByTestId("tab-badge-contacts").innerText()).trim() === "3", "task 108b: Contacts tab badge counts contact activity");
    assert(await page.getByTestId("tab-badge-find").count() === 0, "task 108b: contact activity doesn't badge Explore");
    await page.getByTestId("chats-tab-contacts").click();
    assert(await page.getByTestId("home-fab").isVisible(), "Personal Chats shows the add-contact button");
    assert(await page.getByTestId("tab-badge-contacts").count() === 0, "task 108b: badge clears on the open tab");
    // Task 110: WhatsApp-style home: RadiusMeet title, Search, chips, one list, Admin/Sign out in the menu.
    assert((await page.getByTestId("home-title").innerText()).trim() === "RadiusMeet", "task 110: RadiusMeet title on the home");
    assert(await page.getByRole("button", { name: "Sign out", exact: true }).count() === 0, "task 110: no Sign out button in the home title bar");
    for (const c of ["all", "unread"]) await page.getByTestId(`home-chip-${c}`).waitFor({ timeout: 5000 });
    assert(await page.getByTestId("home-chip-nearby").count() === 0 && await page.getByTestId("home-chip-contacts").count() === 0, "task 110b: no Contacts / Nearby chips");
    assert(await page.getByTestId("home-row").count() === 0, "task 110b: Chats tab shows no chats with new people");
    await page.getByTestId("home-row-unread").first().waitFor({ timeout: 5000 });
    await page.getByTestId("home-chip-unread").click();
    assert(await page.getByTestId("contact-row").count() >= 1, "task 110: Unread chip keeps the unread contact chat");
    await page.getByTestId("home-chip-all").click();
    await page.getByTestId("home-search").fill("zzzz-nobody");
    await page.getByTestId("home-no-match").waitFor({ timeout: 5000 });
    assert(await page.getByTestId("contact-row").count() === 0, "task 110: search filters by name");
    await page.getByTestId("home-search").fill("conA");
    await page.getByTestId("contact-row").first().waitFor({ timeout: 5000 });
    await page.getByTestId("home-search").fill("");
    await page.screenshot({ path: path.join(OUT, "home-wa.png") });
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await page.getByTestId("chats-menu").click();
    assert(!/km/i.test(await page.getByRole("menu").innerText()), "no radius option on the home menu");
    assert(await page.getByTestId("menu-sign-out").count() === 1, "task 110: Sign out lives in the ⋮ menu");
    await page.getByTestId("menu-invite").click();
    await page.getByTestId("invite-note").waitFor({ timeout: 5000 });
    assert(/RadiusMeet|copied/i.test(await page.getByTestId("invite-note").innerText()), "invite people gives a share text");
    // Task 110: the round + opens the Add a contact sheet ("Free chat" card above Send request).
    await page.getByTestId("home-fab").click();
    await page.getByTestId("add-contact-sheet").waitFor({ timeout: 5000 });
    assert(/Free chat: contacts you add here chat with you for free, no tokens\./.test(await page.getByTestId("free-chat-card").innerText()), "Free chat card in Add a contact");
    const cardY = (await page.getByTestId("free-chat-card").boundingBox()).y;
    assert(cardY < (await page.getByTestId("contact-add").boundingBox()).y, "Free chat card sits above Send request");
    await page.getByTestId("contact-query").fill("nobody@t.io");
    await page.getByTestId("contact-add").click();
    await page.getByTestId("contact-msg").waitFor({ timeout: 10000 });
    assert(/No one found/.test(await page.getByTestId("contact-msg").innerText()), "not-found message expected");
    // Task 111: no match = "Not on RadiusMeet yet? Invite them" with the Play Store link.
    await page.getByTestId("contact-invite").click();
    await page.getByTestId("contact-invite-note").waitFor({ timeout: 5000 });
    const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
    const inviteNote = await page.getByTestId("contact-invite-note").innerText();
    assert(/play\.google\.com\/store\/apps\/details\?id=app\.radiusmeet\.android/.test(clip + inviteNote), `task 111: invite carries the Play Store link: ${clip} | ${inviteNote}`);
    await page.screenshot({ path: path.join(OUT, "home-wa-add.png") });
    assert(await page.getByTestId("findable-switch").isChecked() === true, "task 113: B's switch is ON by default");
    assert(/On by default\. Only an exact number or email finds you; turn off anytime\./.test(await page.getByTestId("add-contact-sheet").innerText().catch(async () => await page.locator("body").innerText())), "task 113: findable helper text");
    await page.getByTestId("add-contact-close").click();
    await page.getByTestId("contact-row").first().click();
    await page.waitForURL(/\/chats\/[^/]+$/, { timeout: 10000 });
    await page.getByTestId("chat-contact-label").waitFor({ timeout: 10000 });
    assert(await page.getByTestId("contact-chat-note").count() === 1, "contact chat note expected");
    await page.screenshot({ path: path.join(OUT, "contacts-chat.png") });
  },

  // Task 66: "Meet new people" switch. Old accounts stay on; new accounts start Contacts-only
  // (no Discover tab, hidden from others, stranger + demo chats paused); the enter flow turns it on.
  async discoverable(page) {
    const W = await freshUser(page, { email: "disW@t.io", gender: "woman" });
    const r = await inApp(page, async ({ api, store, arg }) => {
      const out = {};
      out.oldOn = (await api.getMe()).profile.discoverable === true && store.getProfile().discoverable === true;
      // W opens a demo chat while on (used below).
      const peer = api.DUMMY_PROFILES.find((p) => p.gender === "man");
      out.demoConv = (await api.openChat({ data: { peerId: peer.id, peerKind: "sample" } })).conversationId;
      // Task 108: a NEW account is Discoverable by default ("Find new friends nearby?" ON).
      store.localSignOut();
      await store.localSignUp("disD@t.io", "test1234");
      await api.saveProfile({ data: { displayName: "Dflt", age: 30, gender: "man", seeking: "women", bio: "Hi", photoData: null, photos: [arg.px, arg.px, arg.px], email: "disD@t.io", phone: "+15550109998", hobbies: [], smoke: "no", drink: "no", area: "Testville", lat: null, lng: null, searchRadiusKm: 50, rulesAccepted: true } });
      out.defaultOn = (await api.getMe()).profile.discoverable === true;
      out.rulesSaved = (await api.getMe()).profile.rules_accepted === true; // vc19: setup rules step
      // Editing the profile later keeps the user's own setting.
      await api.setDiscoverable({ data: { on: false } });
      await api.saveProfile({ data: { displayName: "Dflt", age: 30, gender: "man", seeking: "women", bio: "Hi 2", photoData: null, photos: [arg.px, arg.px, arg.px], email: "disD@t.io", phone: "+15550109998", hobbies: [], smoke: "no", drink: "no", area: "Testville", lat: null, lng: null, searchRadiusKm: 50, findNewFriends: true } });
      out.editKeeps = (await api.getMe()).profile.discoverable === false;
      store.localSignOut();
      await store.localSignUp("disN@t.io", "test1234");
      await api.saveProfile({ data: { displayName: "Newbie", age: 30, gender: "man", seeking: "women", bio: "Hi", photoData: null, photos: [arg.px, arg.px, arg.px], email: "disN@t.io", phone: "+15550109999", hobbies: [], smoke: "no", drink: "no", area: "Testville", lat: null, lng: null, searchRadiusKm: 50, findNewFriends: false } });
      out.N = store.getSessionUserId();
      const me = (await api.getMe()).profile;
      out.newOff = me.discoverable === false && me.findable === true;
      out.newNoRules = me.rules_accepted === false;
      const d = await api.listDiscover();
      out.newDiscover = { hidden: d.hidden, n: d.people.length };
      const oc = await api.openChat({ data: { peerId: arg.W, peerKind: "user" } });
      out.conv = oc.conversationId;
      out.sendOff = await api.sendMessage({ data: { conversationId: oc.conversationId, body: "hi" } });
      out.safety = await api.getSafetyState({ data: { conversationId: oc.conversationId } });
      out.callOff = await api.startAudio({ data: { conversationId: oc.conversationId } });
      await store.localSignIn("disW@t.io", "test1234");
      out.wSeesN = (await api.listDiscover()).people.some((p) => p.id === out.N);
      return out;
    }, { W, px: PIXEL });
    assert(r.oldOn, "an account from before the switch must stay in Meet new people");
    assert(r.defaultOn, "task 108: a new account must be Discoverable by default");
    assert(r.rulesSaved && r.newNoRules, "vc19: the setup 18+ / rules confirm is stored only when given");
    assert(r.editKeeps, "task 108: editing the profile keeps the user's Discoverable setting");
    assert(r.newOff, "\"Find new friends nearby?\" OFF at setup = Contacts-only, \"can find me\" ON (task 113)");
    assert(r.newDiscover.hidden === true && r.newDiscover.n === 0, "Discover (and demo profiles) hidden while off");
    assert(!r.sendOff.ok && r.sendOff.reason === "paused" && r.safety.paused === true, `stranger chat must be paused while off: ${JSON.stringify(r.sendOff)}`);
    assert(!r.callOff.ok && r.callOff.reason === "paused", "no calls while off");
    assert(!r.wSeesN, "others must not see a Contacts-only account in Discover");

    // UI as the new account: no Meet tab, /discover goes to Chats, enter flow turns it on.
    await inApp(page, async ({ store }) => store.localSignIn("disN@t.io", "test1234"));
    await page.goto(`${BASE}/`);
    await page.waitForURL(/\/chats\/?$/, { timeout: 15000 });
    await page.getByTestId("contacts-tab").waitFor({ timeout: 15000 });
    await page.goto(`${BASE}/discover`);
    await page.waitForURL(/\/chats/, { timeout: 15000 });
    await page.getByTestId("bottom-tabs").waitFor();
    assert(!/Find\n|Find$/m.test(await page.getByTestId("bottom-tabs").innerText()), "no Find tab while Discoverable is off");
    // Task 110c: no Wallet tab while OFF with no tokens / earnings; /wallet still opens.
    // Task 110d: no welcome bonus while Explore Mode is OFF, so a fresh free-only user is empty.
    const w110c = await inApp(page, async ({ api }) => (await api.getMe()).wallet);
    assert(w110c.credits === 0 && w110c.earnings <= 0 && (w110c.eligible_earnings ?? 0) <= 0, `task 110d: fresh OFF user has 0 tokens (${JSON.stringify(w110c)})`);
    assert(await page.getByTestId("bottom-tab-wallet").count() === 0, "task 110c: no Wallet tab while OFF and empty");
    assert(/Home[\s\S]*You/.test(await page.getByTestId("bottom-tabs").innerText()), "task 110c: bar shows Home | You");
    await page.goto(`${BASE}/wallet`);
    await page.locator(".wallet-balance").waitFor({ timeout: 15000 });
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("contacts-tab").waitFor({ timeout: 15000 });
    assert(await page.getByTestId("discoverable-button").getAttribute("aria-checked") === "false", "Discoverable button shows OFF");
    assert(await page.getByRole("switch", { name: "Explore Mode", checked: false }).isVisible(), "Home shows the Explore Mode switch");
    assert(!/Discoverable/.test(await page.locator("body").innerText()), "task 108c: no Discoverable wording on the home");
    const body = await page.locator("body").innerText();
    assert(!/stranger/i.test(body), "no \"strangers\" wording");
    // Task 66 step 2: no share link on the You page while OFF.
    await page.goto(`${BASE}/me`);
    await page.getByTestId("me-public-card").waitFor({ timeout: 15000 });
    assert(await page.getByTestId("share-profile").count() === 0, "share link hidden while Meet new people is OFF");
    // One gentle invite card after 3 days of use (only while OFF), dismissed = never again.
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("contacts-tab").waitFor();
    assert(await page.getByTestId("chats-tab-contacts").count() === 0, "task 110: no tabs while Explore Mode is OFF");
    assert(await page.getByTestId("home-chip-nearby").count() === 0 && await page.getByTestId("home-chip-contacts").count() === 0, "task 110b: no Contacts / Nearby chips");
    await page.waitForTimeout(500);
    assert(await page.getByTestId("meet-invite").count() === 0, "no invite card before 3 days");
    await page.evaluate((uid) => localStorage.setItem(`rm.firstUse.${uid}`, String(Date.now() - 4 * 86400000)), r.N);
    await page.reload();
    await page.getByTestId("meet-invite").waitFor({ timeout: 15000 });
    await page.getByTestId("meet-invite-dismiss").click();
    await page.reload();
    await page.getByTestId("contacts-tab").waitFor();
    await page.waitForTimeout(800);
    assert(await page.getByTestId("meet-invite").count() === 0, "invite card is not repeated after dismiss");
    // vc19: heading "Home"; the Explore tab is hidden while Explore Mode is OFF.
    assert((await page.locator("h1").first().innerText()).trim() === "RadiusMeet", "task 110: home title is RadiusMeet");
    assert(await page.getByTestId("chats-tab-find").count() === 0, "no Explore tab while Explore Mode is off");
    assert(await page.getByTestId("tab-badge-find").count() === 0, "no Explore badge while Explore Mode is off");
    await page.getByTestId("discoverable-button").click();
    await page.getByTestId("meet-flow").waitFor();
    await page.getByTestId("meet-next").click();
    await page.getByTestId("rules-step").waitFor();
    const rulesTxt = await page.getByTestId("rules-step").innerText();
    assert(/I'm 18 or older/.test(rulesTxt) && /kind and respectful to everyone/.test(rulesTxt), "positive 18+ / rules wording");
    assert(!/harassment|nudity|scam|banned/i.test(rulesTxt), `no list of bad behaviours up front: ${rulesTxt}`);
    assert(/fair-use/.test(await page.getByTestId("rules-link").getAttribute("href")), "full Community rules behind a link");
    assert(await page.getByTestId("meet-next").isDisabled(), "18+ and rules must be ticked first");
    await page.getByTestId("meet-adult").check();
    await page.getByTestId("meet-rules").check();
    await page.getByTestId("meet-next").click();
    await page.getByTestId("meet-card-preview").waitFor();
    const prev = await page.getByTestId("meet-card-preview").innerText();
    assert(/Newbie/.test(prev), "public card built from the profile");
    assert(/30–34/.test(prev) && !/30(?!–)/.test(prev), `public card shows an age range, never the exact age: ${prev}`);
    // About: 140 chars max, bad words refused, presets; up to 3 goals; About hidden from new people.
    await page.getByTestId("about-input").fill("x".repeat(200));
    assert((await page.getByTestId("about-input").inputValue()).length === 140, "About is capped at 140 characters");
    await page.getByTestId("about-input").fill("hello fucker");
    await page.getByTestId("meet-next").click();
    await page.getByTestId("card-msg").waitFor();
    assert(/rude/i.test(await page.getByTestId("card-msg").innerText()), "bad words refused in About");
    await page.getByTestId("about-preset").first().click();
    const chips = page.getByTestId("goal-chip");
    for (const k of [0, 2, 3]) await chips.nth(k).click();
    assert(await chips.nth(4).isDisabled(), "only 3 chat goals");
    await page.getByTestId("about-public").uncheck();
    await page.getByTestId("meet-next").click();
    await page.getByTestId("meet-turn-on").waitFor();
    assert(/You get 30 welcome tokens to chat with new people/.test(await page.getByTestId("meet-welcome-tokens").innerText()), "task 110d: welcome tokens line on the turn-on step");
    const card = await inApp(page, async ({ api }) => (await api.getMe()).profile);
    assert(card.goals.join("|") === "Friendship|Games|Dating" && card.about_public === false && /👋/.test(card.bio), `public card saved: ${JSON.stringify({ g: card.goals, a: card.about_public, b: card.bio })}`);
    await page.screenshot({ path: path.join(OUT, "meet-flow-safety.png") });
    await page.getByTestId("meet-turn-on").click();
    await page.waitForFunction(() => document.querySelector("[data-testid=discoverable-button]")?.getAttribute("aria-checked") === "true", null, { timeout: 15000 });
    assert(await page.getByTestId("chats-tab-find").getAttribute("aria-selected") === "true", "turning on opens Explore");
    assert(!/Find/.test(await page.getByTestId("bottom-tabs").innerText()), "still no bottom Find tab when Discoverable is ON");
    await page.getByTestId("bottom-tab-wallet").waitFor({ timeout: 10000 }); // task 110c: Wallet back when ON
    // Task 110d: +30 (and the 20 founding tokens for a founding member) once on the first turn-on; OFF then ON again gives no second bonus.
    const bonus110d = await inApp(page, async ({ api, store }) => {
      const first = (await api.getMe()).wallet;
      await api.setDiscoverable({ data: { on: false } });
      await api.setDiscoverable({ data: { on: true } });
      const again = (await api.getMe()).wallet;
      return { first: first.credits, bonus: first.bonus_credits, again: again.credits, founding: (await api.getMe()).profile.founding_member, fGranted: store.getWallet().foundingBonusGranted === true };
    });
    assert(bonus110d.bonus === 30 && bonus110d.again === bonus110d.first && (bonus110d.founding == null || (bonus110d.fGranted && bonus110d.first >= 50)), `task 110d: 30 welcome tokens once on first turn-on: ${JSON.stringify(bonus110d)}`);
    const on = await inApp(page, async ({ api, store, arg }) => {
      const out = { me: (await api.getMe()).profile.discoverable };
      out.send = (await api.sendMessage({ data: { conversationId: arg.conv, body: "hello" } })).ok;
      await store.localSignIn("disW@t.io", "test1234");
      out.wSeesN = (await api.listDiscover()).people.some((p) => p.id === arg.N);
      await store.localSignIn("disN@t.io", "test1234");
      return out;
    }, r);
    assert(on.me === true && on.send && on.wSeesN, `on: chat works and others see me: ${JSON.stringify(on)}`);
    // What W (a stranger) sees of N: age range, goals, no About (not allowed), no exact age; goal filter.
    const seen = await inApp(page, async ({ api, store, arg }) => {
      await store.localSignIn("disW@t.io", "test1234");
      const n = (await api.listDiscover()).people.find((p) => p.id === arg.N);
      const games = (await api.listDiscover({ data: { goals: ["Games"] } })).people;
      const marriage = (await api.listDiscover({ data: { goals: ["Marriage"] } })).people;
      const peer = await api.getChatPeerProfile({ data: { conversationId: (await api.openChat({ data: { peerId: arg.N, peerKind: "user" } })).conversationId } });
      await store.localSignIn("disN@t.io", "test1234");
      return {
        n: n && { ageRange: n.ageRange, bio: n.bio, goals: n.goals },
        gamesHasN: games.some((p) => p.id === arg.N), gamesOk: games.every((p) => p.goals.includes("Games")),
        marriageHasN: marriage.some((p) => p.id === arg.N),
        peer: peer && { age: peer.age, range: peer.age_range, bio: peer.bio, area: peer.area, goals: peer.goals },
      };
    }, r);
    assert(seen.n?.ageRange === "30–34" && seen.n.bio === "" && seen.n.goals.length === 3, `stranger's Discover card: ${JSON.stringify(seen.n)}`);
    assert(seen.gamesHasN && seen.gamesOk && !seen.marriageHasN, `goal filter: ${JSON.stringify(seen)}`);
    assert(seen.peer && seen.peer.age == null && seen.peer.range === "30–34" && seen.peer.bio === "" && !seen.peer.area && seen.peer.goals.length === 3, `stranger's chat profile: ${JSON.stringify(seen.peer)}`);
    await page.goto(`${BASE}/discover`);
    await page.getByTestId("goal-filter").waitFor({ timeout: 15000 });

    // Leave from the Chats menu, then come back (one step on return).
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("chats-menu").click();
    await page.getByTestId("menu-leave-meet").click();
    await page.getByTestId("meet-leave-confirm").click();
    await page.waitForFunction(() => !document.querySelector("[data-testid=meet-leave]"), null, { timeout: 10000 });
    const left = await inApp(page, async ({ api, store, arg }) => {
      const out = { me: (await api.getMe()).profile.discoverable };
      out.send = (await api.sendMessage({ data: { conversationId: arg.conv, body: "again" } })).reason;
      await store.localSignIn("disW@t.io", "test1234");
      out.wSeesN = (await api.listDiscover()).people.some((p) => p.id === arg.N);
      // W is still on but N left: W's side is paused too; demo chats need W to be on (she is).
      const wConv = (await api.openChat({ data: { peerId: arg.N, peerKind: "user" } })).conversationId;
      out.wSend = await api.sendMessage({ data: { conversationId: wConv, body: "x" } });
      out.wChat = (await api.getChat({ data: { conversationId: wConv } }));
      out.wChat = { away: out.wChat.away, online: out.wChat.peer.online };
      out.wCall = (await api.startAudio({ data: { conversationId: wConv } })).reason;
      await api.setDiscoverable({ data: { on: false } });
      out.demoSend = (await api.sendMessage({ data: { conversationId: arg.demoConv, body: "x" } })).reason;
      await api.setDiscoverable({ data: { on: true } });
      await store.localSignIn("disN@t.io", "test1234");
      return out;
    }, r);
    assert(left.me === false && left.send === "paused" && !left.wSeesN, `leave: hidden + paused: ${JSON.stringify(left)}`);
    assert(left.wSend.ok && left.wSend.away && left.wSend.awayMessage === "Away, will see your message later", `task 108: strangers can still message someone who is away: ${JSON.stringify(left.wSend)}`);
    assert(left.wChat.away === true && left.wChat.online === false, `away = shown offline: ${JSON.stringify(left.wChat)}`);
    assert(left.wCall === "away", "no ringing someone who is away");
    assert(left.demoSend === "paused", "demo profiles only inside Meet new people");
    await inApp(page, async ({ store, arg }) => store.setLocalUnread(arg.conv, 2), r);
    await page.goto(`${BASE}/chats`);
    await page.getByTestId("chats-menu").click();
    await page.getByTestId("menu-enter-meet").click();
    await page.getByTestId("meet-flow").waitFor();
    assert(await page.getByTestId("meet-step").count() === 0, "intro is not repeated on return");
    await page.getByTestId("meet-turn-on").click();
    await page.getByTestId("come-back-line").waitFor({ timeout: 15000 });
    assert(/^2 new messages from new people$/.test((await page.getByTestId("come-back-line").innerText()).trim()), "one line on coming back");

    // Task 108: on the home (contacts) screen stranger activity is only a badge on the Discoverable button.
    await page.getByTestId("chats-tab-contacts").click();
    await page.getByTestId("tab-badge-find").waitFor({ timeout: 10000 });
    assert(await page.getByTestId("home-row").count() === 0, "task 110b: chats with new people stay out of the Chats tab");
    assert((await page.getByTestId("tab-badge-find").innerText()).trim() === "2", "task 108b: Explore tab badge counts stranger messages");
    assert(await page.getByTestId("tab-badge-contacts").count() === 0, "task 108b: stranger messages don't badge the Contacts tab");
    const quiet = await page.evaluate(async () => {
      const w = await import("/src/lib/stranger-world.ts");
      const home = w.strangerAlertsLoud(true, "/chats");
      w.setStrangerNotify("loud");
      w.setHomeTab("find");
      const loudFind = w.strangerAlertsLoud(true, "/chats");
      const loudOff = w.strangerAlertsLoud(false, "/discover");
      w.setStrangerNotify("badge");
      const badgeFind = w.strangerAlertsLoud(true, "/discover");
      w.setHomeTab("contacts");
      return { home, loudFind, loudOff, badgeFind };
    });
    assert(!quiet.home && quiet.loudFind && !quiet.loudOff && !quiet.badgeFind, `stranger alert rules: ${JSON.stringify(quiet)}`);
    await page.getByTestId("tab-badge-find").click();
    assert(await page.getByTestId("chats-tab-find").getAttribute("aria-selected") === "true", "tapping the badge opens Explore");
    assert(await page.getByTestId("tab-badge-find").count() === 0, "task 108b: badge clears on the open tab");
    await page.getByTestId("chats-tab-contacts").click();
    // Turning Discoverable OFF from the button hides the badge.
    await page.getByTestId("discoverable-button").click();
    await page.getByTestId("meet-leave-confirm").click();
    await page.waitForFunction(() => document.querySelector("[data-testid=discoverable-button]")?.getAttribute("aria-checked") === "false", null, { timeout: 15000 });
    assert(await page.getByTestId("tab-badge-find").count() === 0, "OFF hides the Explore badge");
    assert(await page.getByTestId("chats-tab-find").count() === 0, "vc19: OFF hides the Explore tab");

    // Tokens to someone who is away are charged only once they can read it (back ON).
    const pay = await inApp(page, async ({ api, store, arg }) => {
      await store.localSignIn("disW@t.io", "test1234");
      await api.setDiscoverable({ data: { on: false } });
      await store.localSignIn("disN@t.io", "test1234");
      await api.setDiscoverable({ data: { on: true } });
      await api.getMe();
      const before = store.getWallet().credits;
      let last = null;
      for (let i = 0; i < 12; i++) last = await api.sendMessage({ data: { conversationId: arg.conv, body: "m" + i } });
      const out = { before, afterSend: store.getWallet().credits, pending: store.pendingChargeTokens(), last };
      await store.localSignIn("disW@t.io", "test1234");
      await api.setDiscoverable({ data: { on: true } });
      await store.localSignIn("disN@t.io", "test1234");
      await api.getChat({ data: { conversationId: arg.conv } });
      out.afterRead = store.getWallet().credits;
      out.pendingAfter = store.pendingChargeTokens();
      return out;
    }, r);
    assert(pay.last.ok && pay.last.away && pay.afterSend === pay.before && pay.pending > 0, `no tokens while away: ${JSON.stringify(pay)}`);
    assert(pay.afterRead === pay.before - pay.pending && pay.pendingAfter === 0, `charged once back: ${JSON.stringify(pay)}`);
  },

  async ui(page, ctx) {
    await freshUser(page, { email: "ui@t.io" });
    const routes = ["/discover", "/chats", "/wallet", "/me"];
    for (const r of routes) {
      ctx.errors.length = 0;
      await page.goto(`${BASE}${r}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(800);
      // A fresh server can still be compiling the route: give it time to paint.
      await page.waitForFunction(() => document.body.innerText.trim().length > 20, null, { timeout: 15000 }).catch(() => {});
      const text = (await page.locator("body").innerText()).trim();
      await page.screenshot({ path: path.join(OUT, `route${r.replace(/\//g, "_")}.png`) });
      assert(text.length > 20, `${r} rendered blank`);
      assert(!/Lighting the room/.test(text) || text.length > 60, `${r} stuck on loading screen`);
      assert(ctx.errors.length === 0, `${r} console errors: ${ctx.errors.join(" | ")}`);
    }
    await inApp(page, async ({ store }) => store.localSignOut());
    await page.goto(`${BASE}/discover`);
    await page.waitForURL(/\/login/, { timeout: 10000 });
  },
};

// ---------- runner ----------
const browser = await chromium.launch({
  headless: !process.env.E2E_HEADED,
  args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
});
try {
  let probe = null; // BUG-033: retry for ~15 s
  for (let i = 0; i < 15 && !probe; i++) {
    probe = await fetch(BASE).catch(() => null);
    if (!probe) await new Promise((r) => setTimeout(r, 1000));
  }
  if (!probe) throw new Error(`App not reachable at ${BASE}. Start it with: npm run dev`);

  for (const [name, fn] of Object.entries(suites)) {
    if (ONLY && !ONLY.includes(name)) continue;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["camera", "microphone"] });
    const page = await context.newPage();
    const ctx = { errors: [] };
    page.on("pageerror", (e) => ctx.errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && ctx.errors.push(m.text()));
    await page.goto(`${BASE}/login`);
    await page.waitForLoadState("networkidle").catch(() => {});
    const t0 = Date.now();
    try {
      const extra = await fn(page, ctx);
      results.push({ suite: name, status: extra?.warning ? "warn" : "pass", ms: Date.now() - t0, note: extra?.warning });
    } catch (e) {
      const shot = path.join(OUT, `FAIL_${name}.png`);
      await page.screenshot({ path: shot }).catch(() => {});
      if (process.env.E2E_STACK) console.log(e.stack);
      results.push({ suite: name, status: "fail", ms: Date.now() - t0, error: e.message, screenshot: shot });
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const icon = { pass: "PASS", fail: "FAIL", warn: "WARN" };
for (const r of results) console.log(`${icon[r.status]}  ${r.suite.padEnd(9)} ${r.ms}ms ${r.error || r.note || ""}`);
const failed = results.filter((r) => r.status === "fail").length;
console.log(`\n${results.length - failed}/${results.length} suites passed`);
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
process.exit(failed ? 1 : 0);
