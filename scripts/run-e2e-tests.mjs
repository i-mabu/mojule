// 🌐 E2E テスト実行ランナー
// 本番ビルドのサーバーとヘッドレス Chrome を起動し、CDP 経由で
// 実際の画面操作を検証する。Chromium が無い環境ではスキップして
// 正常終了する（CI では Chrome を用意して実行する）。

import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, openSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// 🔌 固定ポートは並行実行や残留プロセスと衝突して不安定になるため、空きポートを取る。
async function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}
const PORT = await freePort();
const CDP_PORT = await freePort();
const baseUrl = `http://127.0.0.1:${PORT}`;

function resolveChrome() {
  const candidates = [
    process.env.CHROMIUM_BINARY,
    process.env.JARVIS_CHROMIUM_BINARY,
  ].filter(Boolean);
  for (const candidate of candidates)
    if (existsSync(candidate)) return candidate;
  for (const name of [
    "chromium",
    "chromium-browser",
    "google-chrome",
    "google-chrome-stable",
  ]) {
    const found = spawnSync(
      process.platform === "win32" ? "where" : "which",
      [name],
      { encoding: "utf8" },
    );
    if (found.status === 0 && found.stdout.trim())
      return found.stdout.trim().split("\n")[0];
  }
  return null;
}

const chromeBinary = resolveChrome();
if (!chromeBinary) {
  // 🚨 CI では Chrome を用意する前提なので、見つからなければ黙って
  // スキップせず失敗させる（E2E が回っていないのに緑になるのを防ぐ）。
  if (process.env.CI) {
    console.error(
      "CI なのに Chromium が見つかりません。E2E テストを実行できないため失敗します。",
    );
    process.exit(1);
  }
  console.log(
    "Chromium が見つからないため E2E テストをスキップします（CHROMIUM_BINARY で指定可能）。",
  );
  process.exit(0);
}

if (!existsSync(path.join(root, "dist", "index.js"))) {
  execFileSync("pnpm", ["build"], { cwd: root, stdio: "inherit" });
}

const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-e2e-data-"));
const profileDir = mkdtempSync(path.join(tmpdir(), "mojule-e2e-profile-"));
const chromeLogPath = path.join(dataDir, "chrome.log");
const chromeLogFd = openSync(chromeLogPath, "a");
const serverLogPath = path.join(dataDir, "server.log");
const serverLogFd = openSync(serverLogPath, "a");

const server = spawn(process.execPath, [path.join(root, "dist", "index.js")], {
  cwd: root,
  detached: process.platform !== "win32",
  stdio: ["ignore", serverLogFd, serverLogFd],
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: "production",
    MOJULE_LLM_ENABLED: "false",
    MOJULE_MAIL_ENABLED: "false",
    MOJULE_FETCH_ALLOWED_HOSTS: "",
    MOJULE_MARKETPLACE_CATALOG_URL: "",
    MOJULE_NOTIFY_WEBHOOK_URL: "",
    RECIPES_FILE: path.join(dataDir, "recipes.json"),
    RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
    JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
    AUTH_FILE: path.join(dataDir, "auth.json"),
  },
});
const chrome = spawn(
  chromeBinary,
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-extensions",
    "--no-first-run",
    "--remote-debugging-address=127.0.0.1",
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${profileDir}`,
    "about:blank",
  ],
  {
    detached: process.platform !== "win32",
    stdio: ["ignore", "ignore", chromeLogFd],
  },
);

function stop(child) {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
}

async function waitFor(url, attempts) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`起動を確認できませんでした: ${url}`);
}

try {
  try {
    await waitFor(`${baseUrl}/api/health`, 120);
  } catch (error) {
    const log = readFileSync(serverLogPath, "utf8").slice(-2000);
    console.error(`サーバーの起動ログ:\n${log}`);
    throw error;
  }
  try {
    await waitFor(`http://127.0.0.1:${CDP_PORT}/json/version`, 240);
  } catch (error) {
    const log = readFileSync(chromeLogPath, "utf8").slice(-2000);
    console.error(`Chrome の起動ログ:\n${log}`);
    throw error;
  }
  // 🌐 Node 20 では CDP 接続に使う WebSocket クライアントが
  // 実験的フラグなしでは有効にならない（Node 22 以降は標準有効）。
  const nodeMajor = Number(process.versions.node.split(".")[0]);
  const testArgs = [
    ...(nodeMajor < 22 ? ["--experimental-websocket"] : []),
    "--test",
    "test/e2e.mjs",
  ];
  execFileSync(process.execPath, testArgs, {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      E2E_BASE_URL: baseUrl,
      E2E_CDP_PORT: String(CDP_PORT),
    },
  });
} finally {
  stop(chrome);
  stop(server);
}
