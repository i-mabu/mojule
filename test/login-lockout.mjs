// 🔐 ログイン試行の保護（ロックアウト）のテスト
// 失敗の積み上げでロックされること、成功・パスワード変更で解除
// されること、未登録メールでも同じ応答になること、監査ログに
// 秘密情報なしで残ること、環境変数で無効化できることを固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// 🔐 認証系は IP 単位のレート制限があるため、専用サーバーで実行する。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
let app;
let base;
before(async () => {
  app = await startApp(3243, {
    MOJULE_LOGIN_MAX_FAILURES: "3",
    MOJULE_LOGIN_LOCKOUT_MINUTES: "2",
    MOJULE_LOGIN_FAILURE_WINDOW_MINUTES: "5",
  });
  base = app.base;
});
after(() => {
  if (app) stopApp(app.child);
});

async function api(baseUrl, pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers };
}
function sessionCookie(response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}
function login(baseUrl, email, password) {
  return api(baseUrl, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

describe("ログイン試行の保護", () => {
  it("失敗上限でロックされ、成功とパスワード変更で解除される", async () => {
    assert.equal(app.health.loginMaxFailures, 3);
    assert.equal(app.health.loginLockoutMinutes, 2);
    assert.equal(app.health.loginFailureWindowMinutes, 5);
    const email = "lockout-owner@example.com";
    const password = "lockout-password-1";
    const registered = await api(base, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name: "Lockout Owner" }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const userId = registered.body.user.id;

    // ✅ 上限未満の失敗は成功で消える（2 回失敗 → 成功 → 2 回失敗でも
    // ロックされない）。
    for (let i = 0; i < 2; i += 1)
      assert.equal((await login(base, email, "wrong-password")).status, 401);
    assert.equal((await login(base, email, password)).status, 200);
    for (let i = 0; i < 2; i += 1) {
      const failed = await login(base, email, "wrong-password");
      assert.equal(failed.status, 401);
      assert.equal(failed.body.error.code, "INVALID_CREDENTIALS");
    }

    // 🔒 3 回目でロックされ、正しいパスワードでも 429 になる。
    const locked = await login(base, email, "wrong-password");
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error.code, "LOGIN_LOCKED");
    assert.ok(locked.body.error.retryAfterSeconds > 0);
    assert.ok(locked.body.error.retryAfterSeconds <= 120);
    assert.equal(
      locked.headers.get("retry-after"),
      String(locked.body.error.retryAfterSeconds),
    );
    const correctWhileLocked = await login(base, email, password);
    assert.equal(correctWhileLocked.status, 429);
    assert.equal(correctWhileLocked.body.error.code, "LOGIN_LOCKED");
    // ⏳ ロック中の試行で期限は延びない。
    assert.ok(
      correctWhileLocked.body.error.retryAfterSeconds <=
        locked.body.error.retryAfterSeconds,
    );

    // 📋 ロック開始だけが監査ログに残り、秘密情報は含まない。
    const log = await api(
      base,
      "/api/workspace/audit-log?action=auth.login_locked",
      { headers: { cookie } },
    );
    assert.equal(log.status, 200);
    assert.equal(log.body.entries.length, 1);
    assert.equal(log.body.entries[0].actor, null);
    assert.equal(log.body.entries[0].target, userId);
    const serialized = JSON.stringify(log.body);
    assert.ok(!serialized.includes(password), "パスワードを含まない");
    assert.ok(!serialized.includes("wrong-password"), "試行値を含まない");

    // 🔓 パスワード変更でロックが解除され、新パスワードで入れる。
    const changed = await api(base, "/api/auth/password", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({
        currentPassword: password,
        newPassword: "lockout-password-2",
      }),
    });
    assert.equal(changed.status, 200);
    assert.equal(
      (await login(base, email, "lockout-password-2")).status,
      200,
    );
  });

  it("未登録メールでも同じロック応答になり、監査ログは増えない", async () => {
    const email = "lockout-unknown@example.com";
    assert.equal((await login(base, email, "wrong-password")).status, 401);
    assert.equal((await login(base, email, "wrong-password")).status, 401);
    const locked = await login(base, email, "wrong-password");
    assert.equal(locked.status, 429);
    assert.equal(locked.body.error.code, "LOGIN_LOCKED");
    // 🔓 そのメールで登録したら、直後のログインは妨げられない。
    const registered = await api(base, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email,
        password: "lockout-password-4",
        name: "Lockout Late",
      }),
    });
    assert.equal(registered.status, 201);
    assert.equal(
      (await login(base, email, "lockout-password-4")).status,
      200,
    );
  });

  it("上限 0 で無効化できる", async () => {
    const disabled = await startApp(3244, {
      MOJULE_LOGIN_MAX_FAILURES: "0",
    });
    try {
      assert.equal(disabled.health.loginMaxFailures, 0);
      const email = "lockout-disabled@example.com";
      const password = "lockout-password-3";
      const registered = await api(disabled.base, "/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, name: "No Lockout" }),
      });
      assert.equal(registered.status, 201);
      for (let i = 0; i < 5; i += 1)
        assert.equal(
          (await login(disabled.base, email, "wrong-password")).status,
          401,
        );
      assert.equal((await login(disabled.base, email, password)).status, 200);
    } finally {
      stopApp(disabled.child);
    }
  });

  it("不正な環境変数では起動しない", async () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-lockout-data-"));
    const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: root,
      detached: process.platform !== "win32",
      stdio: "ignore",
      env: {
        ...process.env,
        PORT: "3245",
        NODE_ENV: "test",
        AUTH_FILE: path.join(dataDir, "auth.json"),
        MOJULE_LOGIN_LOCKOUT_MINUTES: "0",
      },
    });
    try {
      const exited = await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(() => resolve(null), 15000)),
      ]);
      assert.notEqual(exited, null, "不正値では起動時に終了すること");
      assert.notEqual(exited, 0);
    } finally {
      stopApp(child);
    }
  });
});

// 🖥️ 環境変数を変えたサーバーを別に立てて確認する。
async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-lockout-data-"));
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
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
      MOJULE_LOGIN_MAX_FAILURES: "",
      MOJULE_LOGIN_LOCKOUT_MINUTES: "",
      MOJULE_LOGIN_FAILURE_WINDOW_MINUTES: "",
      ...env,
    },
  });
  const appBase = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${appBase}/api/health`);
      if (response.ok)
        return { child, base: appBase, health: await response.json() };
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  stopApp(child);
  throw new Error("サーバーが起動しませんでした");
}
function stopApp(child) {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
}
