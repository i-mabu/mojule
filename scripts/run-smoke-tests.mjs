// 🧪 スモークテスト実行ランナー
// 一時データディレクトリでサーバーを起動し、test/ 配下の
// スモーク・契約・セキュリティテストをまとめて実行する。
// テストデータは必ず一時ディレクトリに隔離し、開発用 data/ を汚さない。

import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, openSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
if (!existsSync(tsxCli))
  throw new Error("tsx が見つかりません。先に pnpm install を実行してください。");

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
const baseUrl = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-smoke-data-"));
const serverLogPath = path.join(dataDir, "server.log");
const serverLogFd = openSync(serverLogPath, "a");

const server = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  cwd: root,
  detached: process.platform !== "win32",
  stdio: ["ignore", serverLogFd, serverLogFd],
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: "test",
    MOJULE_LLM_ENABLED: "false",
    MOJULE_MAIL_ENABLED: "false",
    MOJULE_FETCH_ALLOWED_HOSTS: "",
    MOJULE_MARKETPLACE_CATALOG_URL: "",
    MOJULE_NOTIFY_WEBHOOK_URL: "",
    RECIPES_FILE: path.join(dataDir, "recipes.json"),
    RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
    JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
    AUTH_FILE: path.join(dataDir, "auth.json"),
    WEBHOOK_TRIGGERS_FILE: path.join(dataDir, "triggers.json"),
    SCHEDULES_FILE: path.join(dataDir, "schedules.json"),
    AUDIT_LOG_FILE: path.join(dataDir, "audit.json"),
    MOJULE_SCHEDULE_TICK_MS: "250",
    MOJULE_RUN_RETENTION_MAX: "",
    MOJULE_RUN_RETENTION_DAYS: "",
    MOJULE_JOB_RETENTION_MAX: "",
    MOJULE_JOB_RETENTION_DAYS: "",
    MOJULE_SESSION_TTL_DAYS: "",
    MOJULE_LOGIN_MAX_FAILURES: "",
    MOJULE_LOGIN_LOCKOUT_MINUTES: "",
    MOJULE_LOGIN_FAILURE_WINDOW_MINUTES: "",
    MOJULE_RUN_TIMEOUT_MS: "",
  },
});

function stopServer() {
  try {
    if (process.platform === "win32") server.kill("SIGKILL");
    else process.kill(-server.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
}

async function waitForHealth() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    // 💀 サーバーが先に落ちていたら、待ち続けずログを出して失敗させる。
    if (server.exitCode !== null) {
      const log = readFileSync(serverLogPath, "utf8").slice(-2000);
      throw new Error(`サーバーが起動前に終了しました (exit ${server.exitCode}):\n${log}`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const log = readFileSync(serverLogPath, "utf8").slice(-2000);
  throw new Error(`サーバーが起動しませんでした:\n${log}`);
}

try {
  await waitForHealth();
  execFileSync(
    process.execPath,
    [
      "--test",
      "test/smoke.mjs",
      "test/contract.mjs",
      "test/security.mjs",
      "test/mail.mjs",
      "test/llm.mjs",
      "test/fetch.mjs",
      "test/marketplace.mjs",
      "test/webhook.mjs",
      "test/schedule.mjs",
      "test/versions.mjs",
      "test/notify.mjs",
      "test/backup.mjs",
      "test/audit.mjs",
      "test/tags.mjs",
      "test/duplicate.mjs",
      "test/pin.mjs",
      "test/recipe-transfer.mjs",
      "test/retention.mjs",
      "test/job-retention.mjs",
      "test/api-key-scopes.mjs",
      "test/api-key-rate-limit.mjs",
      "test/sessions.mjs",
      "test/login-lockout.mjs",
      "test/totp.mjs",
      "test/usage.mjs",
      "test/run-timeout.mjs",
      "test/run-concurrency.mjs",
      "test/search.mjs",
      "test/i18n.mjs",
      "test/theme.mjs",
      "test/density.mjs",
      "test/shortcuts.mjs",
      "test/editor-history.mjs",
      "test/draft.mjs",
      "test/print.mjs",
      "test/accessibility.mjs",
      "test/performance.mjs",
      "test/offline.mjs",
      "test/pwa.mjs",
      "test/notifications.mjs",
      "test/run-history-filters.mjs",
      "test/audit-log-filters.mjs",
      "test/recipe-list-filters.mjs",
      "test/module-list-filters.mjs",
      "test/member-list-filters.mjs",
      "test/api-key-list-filters.mjs",
      "test/invitation-list-filters.mjs",
      "test/job-list-filters.mjs",
      "test/schedule-list-filters.mjs",
      "test/webhook-list-filters.mjs",
      "test/usage-list-filters.mjs",
      "test/version-list-filters.mjs",
      "test/version-list-search.mjs",
      "test/run-history-search.mjs",
      "test/run-history-search2.mjs",
      "test/run-history-search3.mjs",
      "test/run-history-search4.mjs",
      "test/run-history-search5.mjs",
      "test/run-history-search6.mjs",
      "test/run-history-search7.mjs",
      "test/run-history-search8.mjs",
      "test/run-history-search9.mjs",
      "test/audit-log-search.mjs",
      "test/audit-log-search2.mjs",
      "test/audit-log-search3.mjs",
      "test/audit-log-search4.mjs",
      "test/audit-log-search5.mjs",
      "test/audit-log-search6.mjs",
      "test/audit-log-search7.mjs",
      "test/audit-log-search8.mjs",
      "test/audit-log-search9.mjs",
      "test/recipe-list-search.mjs",
      "test/recipe-list-search2.mjs",
      "test/recipe-list-search3.mjs",
      "test/recipe-list-search4.mjs",
      "test/recipe-list-search5.mjs",
      "test/recipe-list-search6.mjs",
      "test/recipe-list-search7.mjs",
      "test/recipe-list-search8.mjs",
      "test/recipe-list-search9.mjs",
      "test/module-list-search.mjs",
      "test/module-list-search2.mjs",
      "test/module-list-search3.mjs",
      "test/module-list-search4.mjs",
      "test/module-list-search5.mjs",
      "test/module-list-search6.mjs",
      "test/module-list-search7.mjs",
      "test/module-list-search8.mjs",
      "test/module-list-search9.mjs",
      "test/member-list-search.mjs",
      "test/member-list-search2.mjs",
      "test/member-list-search3.mjs",
      "test/member-list-search4.mjs",
      "test/member-list-search5.mjs",
      "test/member-list-search6.mjs",
      "test/member-list-search7.mjs",
      "test/member-list-search8.mjs",
      "test/member-list-search9.mjs",
      "test/api-key-list-search.mjs",
      "test/api-key-list-search2.mjs",
      "test/api-key-list-search3.mjs",
      "test/api-key-list-search4.mjs",
      "test/api-key-list-search5.mjs",
      "test/api-key-list-search6.mjs",
      "test/api-key-list-search7.mjs",
      "test/api-key-list-search8.mjs",
      "test/api-key-list-search9.mjs",
      "test/invitation-list-search.mjs",
      "test/invitation-list-search2.mjs",
      "test/invitation-list-search3.mjs",
      "test/invitation-list-search4.mjs",
      "test/invitation-list-search5.mjs",
      "test/invitation-list-search6.mjs",
      "test/invitation-list-search7.mjs",
      "test/invitation-list-search8.mjs",
      "test/invitation-list-search9.mjs",
      "test/job-list-search.mjs",
      "test/job-list-search2.mjs",
      "test/job-list-search3.mjs",
      "test/job-list-search4.mjs",
      "test/job-list-search5.mjs",
      "test/job-list-search6.mjs",
      "test/job-list-search7.mjs",
      "test/job-list-search8.mjs",
      "test/schedule-list-search.mjs",
      "test/schedule-list-search2.mjs",
      "test/schedule-list-search3.mjs",
      "test/schedule-list-search4.mjs",
      "test/schedule-list-search5.mjs",
      "test/schedule-list-search6.mjs",
      "test/schedule-list-search7.mjs",
      "test/schedule-list-search8.mjs",
      "test/webhook-list-search.mjs",
      "test/webhook-list-search2.mjs",
      "test/webhook-list-search3.mjs",
      "test/webhook-list-search4.mjs",
      "test/webhook-list-search5.mjs",
      "test/webhook-list-search6.mjs",
      "test/webhook-list-search7.mjs",
      "test/webhook-list-search8.mjs",
      "test/usage-list-search.mjs",
      "test/usage-list-search2.mjs",
      "test/usage-list-search3.mjs",
      "test/usage-list-search4.mjs",
      "test/usage-list-search5.mjs",
      "test/usage-list-search6.mjs",
      "test/usage-list-search7.mjs",
      "test/usage-list-search8.mjs",
      "test/version-list-search2.mjs",
      "test/version-list-search3.mjs",
      "test/version-list-search4.mjs",
      "test/version-list-search5.mjs",
      "test/version-list-search6.mjs",
      "test/version-list-search7.mjs",
      "test/version-list-search8.mjs",
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, SMOKE_BASE_URL: baseUrl },
    },
  );
} finally {
  stopServer();
}
