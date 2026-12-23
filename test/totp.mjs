// 🔐 二要素認証（TOTP）のテスト
// 任意有効化で既存ログインを壊さないこと、秘密鍵とリカバリー
// コードが発行時以外に現れないこと、再送防止、リカバリーコードの
// 1 回限り、無効化・再発行、API キーで管理できないことを固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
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
  app = await startApp(3246, {});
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
function login(baseUrl, email, password, totpCode) {
  return api(baseUrl, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email,
      password,
      ...(totpCode ? { totpCode } : {}),
    }),
  });
}
// 🔢 認証アプリの代わりに RFC 6238 のコードを計算する。
// offset は期間カウンタのずれ（再送防止を避けて次の期間を使う）。
function totpCode(secret, offset = 0) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of secret) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const counter = Math.floor(Date.now() / 30000) + offset;
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", Buffer.from(bytes))
    .update(message)
    .digest();
  const start = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[start] & 0x7f) << 24) |
    ((digest[start + 1] & 0xff) << 16) |
    ((digest[start + 2] & 0xff) << 8) |
    (digest[start + 3] & 0xff);
  return String(binary % 1000000).padStart(6, "0");
}

// 🚫 前後期間のどのコードとも一致しない誤りコード。
function wrongCode(secret) {
  const valid = new Set([-1, 0, 1, 2, 3].map((offset) => totpCode(secret, offset)));
  return ["000000", "111111", "222222", "333333"].find(
    (code) => !valid.has(code),
  );
}

describe("二要素認証（TOTP）", () => {
  it("有効化・ログイン・リカバリー・無効化まで一通り動く", async () => {
    const email = "totp-owner@example.com";
    const password = "totp-password-1";
    const registered = await api(base, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name: "Totp Owner" }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const auth = { cookie };

    // 📋 未有効化の状態と、従来どおりのログイン。
    const statusBefore = await api(base, "/api/auth/totp", { headers: auth });
    assert.equal(statusBefore.status, 200);
    assert.deepEqual(statusBefore.body, {
      enabled: false,
      enabledAt: null,
      recoveryCodesRemaining: 0,
      setupPending: false,
    });
    // 🔐 設定開始はパスワード確認が要り、秘密鍵はこの応答だけ。
    const setup = await api(base, "/api/auth/totp/setup", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ password }),
    });
    assert.equal(setup.status, 200);
    const secret = setup.body.secret;
    assert.match(secret, /^[A-Z2-7]{32}$/);
    assert.ok(setup.body.otpauthUri.startsWith("otpauth://totp/"));
    assert.ok(setup.body.otpauthUri.includes(secret));
    const statusPending = await api(base, "/api/auth/totp", { headers: auth });
    assert.equal(statusPending.body.setupPending, true);
    assert.ok(!JSON.stringify(statusPending.body).includes(secret));
    // ⏳ 有効化前はログインに影響しない。
    assert.equal((await login(base, email, password)).status, 200);

    // ✅ 誤ったコードでは有効化できず、正しいコードで有効化できる。
    const wrongEnable = await api(base, "/api/auth/totp/enable", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ code: wrongCode(secret) }),
    });
    assert.equal(wrongEnable.status, 401);
    assert.equal(wrongEnable.body.error.code, "INVALID_TOTP_CODE");
    const enableCode = totpCode(secret);
    const enabled = await api(base, "/api/auth/totp/enable", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ code: enableCode }),
    });
    assert.equal(enabled.status, 200);
    assert.equal(enabled.body.enabled, true);
    assert.equal(enabled.body.recoveryCodes.length, 10);
    const recoveryCodes = enabled.body.recoveryCodes;
    const statusAfter = await api(base, "/api/auth/totp", { headers: auth });
    assert.equal(statusAfter.body.enabled, true);
    assert.equal(statusAfter.body.recoveryCodesRemaining, 10);
    assert.ok(!JSON.stringify(statusAfter.body).includes(secret));

    // 🔐 コード未入力は TOTP_REQUIRED（失敗として数えない）、
    // 誤りは 401、正しいコードでログインできる。
    const required = await login(base, email, password);
    assert.equal(required.status, 401);
    assert.equal(required.body.error.code, "TOTP_REQUIRED");
    const wrong = await login(base, email, password, wrongCode(secret));
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error.code, "INVALID_CREDENTIALS");
    // 🔁 有効化に使ったコードの再送は拒否される。
    assert.equal(
      (await login(base, email, password, enableCode)).status,
      401,
    );
    const loginCode = totpCode(secret, 1);
    assert.equal((await login(base, email, password, loginCode)).status, 200);
    // 🔁 同じコードの再送も拒否される。
    assert.equal(
      (await login(base, email, password, loginCode)).status,
      401,
    );

    // 🛟 リカバリーコードは 1 回だけ使える。
    assert.equal(
      (await login(base, email, password, recoveryCodes[0])).status,
      200,
    );
    assert.equal(
      (await login(base, email, password, recoveryCodes[0])).status,
      401,
    );
    const statusRecovery = await api(base, "/api/auth/totp", {
      headers: auth,
    });
    assert.equal(statusRecovery.body.recoveryCodesRemaining, 9);

    // 🛟 再発行すると古いコードは無効になり、新しいコードが返る。
    const regenerated = await api(base, "/api/auth/totp/recovery-codes", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({ password, code: recoveryCodes[1] }),
    });
    assert.equal(regenerated.status, 200);
    assert.equal(regenerated.body.recoveryCodes.length, 10);
    assert.equal(
      (await login(base, email, password, recoveryCodes[2])).status,
      401,
    );

    // 📋 監査ログに有効化・リカバリー使用・再発行が残り、
    // 秘密鍵やリカバリーコードは含まれない。
    const auditLog = await api(base, "/api/workspace/audit-log?limit=100", {
      headers: auth,
    });
    assert.equal(auditLog.status, 200);
    const actions = auditLog.body.entries.map((entry) => entry.action);
    assert.ok(actions.includes("member.totp_enabled"));
    assert.ok(actions.includes("member.totp_recovery_used"));
    assert.ok(actions.includes("member.totp_recovery_regenerated"));
    const auditText = JSON.stringify(auditLog.body);
    assert.ok(!auditText.includes(secret));
    for (const code of [...recoveryCodes, ...regenerated.body.recoveryCodes])
      assert.ok(!auditText.includes(code));

    // 🔐 無効化はパスワードとコードの両方が要る。
    assert.equal(
      (
        await api(base, "/api/auth/totp/disable", {
          method: "POST",
          headers: auth,
          body: JSON.stringify({ password: "wrong-password", code: regenerated.body.recoveryCodes[1] }),
        })
      ).status,
      401,
    );
    const disabled = await api(base, "/api/auth/totp/disable", {
      method: "POST",
      headers: auth,
      body: JSON.stringify({
        password,
        code: regenerated.body.recoveryCodes[0],
      }),
    });
    assert.equal(disabled.status, 200);
    assert.equal(disabled.body.enabled, false);
    // ✅ 無効化後はパスワードだけでログインできる。
    assert.equal((await login(base, email, password)).status, 200);
    const statusDisabled = await api(base, "/api/auth/totp", {
      headers: auth,
    });
    assert.equal(statusDisabled.body.enabled, false);
  });

  it("API キーでは二要素認証を管理できない", async () => {
    const email = "totp-key@example.com";
    const password = "totp-password-2";
    const registered = await api(base, "/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, name: "Totp Key" }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const created = await api(base, "/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie },
      body: JSON.stringify({ name: "totp-test" }),
    });
    assert.equal(created.status, 201);
    const bearer = { authorization: `Bearer ${created.body.token}` };
    assert.equal(
      (await api(base, "/api/auth/totp", { headers: bearer })).status,
      401,
    );
    assert.equal(
      (
        await api(base, "/api/auth/totp/setup", {
          method: "POST",
          headers: bearer,
          body: JSON.stringify({ password }),
        })
      ).status,
      401,
    );
    // 👤 本人の応答にも秘密情報は含まれない。
    const me = await api(base, "/api/auth/me", { headers: { cookie } });
    assert.equal(me.body.user.totp, undefined);
    assert.equal(me.body.user.pendingTotp, undefined);
  });
});

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-totp-data-"));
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
