// 🪪 セッション管理（有効期限・失効）のテスト
// 自分のセッション一覧・失効、パスワード変更時の他セッション失効、
// API キーでは管理できないこと、環境変数での期限変更を固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// 🔐 認証系は IP 単位のレート制限があるため、共有サーバーではなく
// 専用サーバーで実行し、他のテストファイルと枠を取り合わない。
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
let app;
let base;
before(async () => {
  app = await startApp(3242, {});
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
async function register(baseUrl, email, password) {
  const registered = await api(baseUrl, "/api/auth/register", {
    method: "POST",
    headers: { "user-agent": "session-test-agent" },
    body: JSON.stringify({ email, password, name: "Session Owner" }),
  });
  assert.equal(registered.status, 201);
  return { cookie: sessionCookie(registered), headers: registered.headers };
}
async function login(baseUrl, email, password) {
  const loggedIn = await api(baseUrl, "/api/auth/login", {
    method: "POST",
    headers: { "user-agent": "session-test-agent-2" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(loggedIn.status, 200);
  return sessionCookie(loggedIn);
}

describe("セッション管理", () => {
  it("一覧・個別失効・他セッション失効ができ、秘密情報を含まない", async () => {
    const email = "session-owner@example.com";
    const password = "session-password-1";
    const { cookie: first } = await register(base, email, password);
    const second = await login(base, email, password);
    const third = await login(base, email, password);

    // 📋 一覧は自分の有効なセッションだけ。現在の印と期限が付き、
    // トークンやダイジェストは含まれない。
    const listed = await api(base, "/api/auth/sessions", {
      headers: { cookie: first },
    });
    assert.equal(listed.status, 200);
    assert.equal(listed.body.sessionTtlDays, 7);
    assert.equal(listed.body.sessions.length, 3);
    assert.equal(
      listed.body.sessions.filter((session) => session.current).length,
      1,
    );
    for (const session of listed.body.sessions) {
      assert.ok(session.id);
      assert.ok(session.createdAt);
      assert.ok(session.expiresAt > session.createdAt);
      assert.equal(session.tokenHash, undefined);
    }
    assert.ok(
      listed.body.sessions.some(
        (session) => session.userAgent === "session-test-agent",
      ),
    );
    const other = listed.body.sessions.find((session) => !session.current);

    // 🚪 個別失効したセッションでは認証できなくなる。
    const revoked = await api(base, `/api/auth/sessions/${other.id}`, {
      method: "DELETE",
      headers: { cookie: first },
    });
    assert.equal(revoked.status, 200);
    assert.equal(revoked.body.current, false);
    const meAfter = await api(base, "/api/auth/me", {
      headers: { cookie: second },
    });
    const meThird = await api(base, "/api/auth/me", {
      headers: { cookie: third },
    });
    // 📌 失効したのは second / third のどちらか一方だけ。
    assert.equal(
      [meAfter.body.user, meThird.body.user].filter(Boolean).length,
      1,
    );
    // 🔁 失効済み ID の再失効と未知 ID は 404。
    assert.equal(
      (
        await api(base, `/api/auth/sessions/${other.id}`, {
          method: "DELETE",
          headers: { cookie: first },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await api(base, "/api/auth/sessions/no-such-session", {
          method: "DELETE",
          headers: { cookie: first },
        })
      ).status,
      404,
    );

    // 🚪 他のセッションをすべて失効すると現在だけが残る。
    const revokeOthers = await api(base, "/api/auth/sessions/revoke-others", {
      method: "POST",
      headers: { cookie: first },
    });
    assert.equal(revokeOthers.status, 200);
    assert.equal(revokeOthers.body.revoked, 1);
    const relisted = await api(base, "/api/auth/sessions", {
      headers: { cookie: first },
    });
    assert.equal(relisted.body.sessions.length, 1);
    assert.equal(relisted.body.sessions[0].current, true);

    // 🔐 未認証では一覧も失効もできない。
    assert.equal((await api(base, "/api/auth/sessions")).status, 401);
    assert.equal(
      (
        await api(base, "/api/auth/sessions/revoke-others", {
          method: "POST",
        })
      ).status,
      401,
    );
  });

  it("他人のセッションは見えず失効もできない", async () => {
    const mine = await register(
      base,
      "session-mine@example.com",
      "session-password-2",
    );
    const theirs = await register(
      base,
      "session-theirs@example.com",
      "session-password-3",
    );
    const theirList = await api(base, "/api/auth/sessions", {
      headers: { cookie: theirs.cookie },
    });
    assert.equal(theirList.body.sessions.length, 1);
    const attempt = await api(
      base,
      `/api/auth/sessions/${theirList.body.sessions[0].id}`,
      { method: "DELETE", headers: { cookie: mine.cookie } },
    );
    assert.equal(attempt.status, 404);
    const stillValid = await api(base, "/api/auth/me", {
      headers: { cookie: theirs.cookie },
    });
    assert.ok(stillValid.body.user);
  });

  it("パスワード変更で他セッションが失効し、旧パスワードは使えない", async () => {
    const email = "session-password@example.com";
    const { cookie: first } = await register(base, email, "old-password-1");
    const second = await login(base, email, "old-password-1");

    // 🔑 現在のパスワードが違う・同じパスワード・短すぎる場合は拒否。
    const wrong = await api(base, "/api/auth/password", {
      method: "POST",
      headers: { cookie: first },
      body: JSON.stringify({
        currentPassword: "wrong-password",
        newPassword: "new-password-1",
      }),
    });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, "INVALID_CREDENTIALS");
    const unchanged = await api(base, "/api/auth/password", {
      method: "POST",
      headers: { cookie: first },
      body: JSON.stringify({
        currentPassword: "old-password-1",
        newPassword: "old-password-1",
      }),
    });
    assert.equal(unchanged.status, 400);
    assert.equal(unchanged.body.error.code, "PASSWORD_UNCHANGED");
    const tooShort = await api(base, "/api/auth/password", {
      method: "POST",
      headers: { cookie: first },
      body: JSON.stringify({
        currentPassword: "old-password-1",
        newPassword: "short",
      }),
    });
    assert.equal(tooShort.status, 400);

    const changed = await api(base, "/api/auth/password", {
      method: "POST",
      headers: { cookie: first },
      body: JSON.stringify({
        currentPassword: "old-password-1",
        newPassword: "new-password-1",
      }),
    });
    assert.equal(changed.status, 200);
    assert.equal(changed.body.revokedSessions, 1);
    // 📌 現在のセッションは残り、他は失効する。
    assert.ok(
      (await api(base, "/api/auth/me", { headers: { cookie: first } })).body
        .user,
    );
    assert.equal(
      (await api(base, "/api/auth/me", { headers: { cookie: second } })).body
        .user,
      null,
    );
    // 🔐 旧パスワードではログインできず、新パスワードではできる。
    assert.equal(
      (
        await api(base, "/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password: "old-password-1" }),
        })
      ).status,
      401,
    );
    await login(base, email, "new-password-1");
  });

  it("API キーではセッション管理とパスワード変更ができない", async () => {
    const { cookie } = await register(
      base,
      "session-apikey@example.com",
      "session-password-4",
    );
    const created = await api(base, "/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({ name: "session scope key" }),
    });
    assert.equal(created.status, 201);
    const bearer = { authorization: `Bearer ${created.body.token}` };
    assert.equal(
      (await api(base, "/api/auth/sessions", { headers: bearer })).status,
      401,
    );
    assert.equal(
      (
        await api(base, "/api/auth/password", {
          method: "POST",
          headers: bearer,
          body: JSON.stringify({
            currentPassword: "session-password-4",
            newPassword: "session-password-5",
          }),
        })
      ).status,
      401,
    );
  });

  it("現在のセッションの失効で Cookie が消える", async () => {
    const { cookie } = await register(
      base,
      "session-current@example.com",
      "session-password-6",
    );
    const listed = await api(base, "/api/auth/sessions", {
      headers: { cookie },
    });
    const current = listed.body.sessions.find((session) => session.current);
    const revoked = await api(base, `/api/auth/sessions/${current.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    assert.equal(revoked.status, 200);
    assert.equal(revoked.body.current, true);
    const setCookie = revoked.headers.get("set-cookie") || "";
    assert.match(setCookie, /mojule_session=;/);
    assert.match(setCookie, /Max-Age=0/);
    assert.equal(
      (await api(base, "/api/auth/me", { headers: { cookie } })).body.user,
      null,
    );
  });
});

// 🕐 環境変数で期限を変えたサーバーを別に立てて確認する。
async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-session-data-"));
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
      MOJULE_SESSION_TTL_DAYS: "",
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

describe("セッションの有効期限設定", () => {
  it("MOJULE_SESSION_TTL_DAYS が Cookie と期限へ反映される", async () => {
    const app = await startApp(3240, { MOJULE_SESSION_TTL_DAYS: "1" });
    try {
      assert.equal(app.health.sessionTtlDays, 1);
      const { cookie, headers } = await register(
        app.base,
        "session-ttl@example.com",
        "session-password-7",
      );
      assert.match(headers.get("set-cookie") || "", /Max-Age=86400/);
      const listed = await api(app.base, "/api/auth/sessions", {
        headers: { cookie },
      });
      assert.equal(listed.body.sessionTtlDays, 1);
      const session = listed.body.sessions[0];
      const lifetimeMs =
        new Date(session.expiresAt).getTime() -
        new Date(session.createdAt).getTime();
      assert.equal(lifetimeMs, 24 * 60 * 60 * 1000);
    } finally {
      stopApp(app.child);
    }
  });

  it("不正な MOJULE_SESSION_TTL_DAYS では起動しない", async () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-session-data-"));
    const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: root,
      detached: process.platform !== "win32",
      stdio: "ignore",
      env: {
        ...process.env,
        PORT: "3241",
        NODE_ENV: "test",
        AUTH_FILE: path.join(dataDir, "auth.json"),
        MOJULE_SESSION_TTL_DAYS: "0",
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
