// 📊 利用状況の集計テスト
// メンバー別・API キー別に実行が帰属すること、owner のみ閲覧
// できること、期間で絞り込めること、秘密情報が記録・応答に
// 含まれないことを固定する。認証系レート制限を他テストと
// 共有しないよう専用サーバーを立て、導入前の旧履歴
// （帰属なし・Webhook 経由）も仕込んで集計を確認する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3260;
const base = `http://127.0.0.1:${PORT}`;
let child;

function legacyRun(id, extra) {
  return {
    id,
    recipeId: "legacy-flow",
    message: "旧履歴の実行",
    createdAt: new Date().toISOString(),
    status: "success",
    ...extra,
    result: { output: { markdown: "ok" }, steps: [], mode: "demo" },
  };
}

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-data-"));
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      legacyRun("legacy-unknown", {}),
      legacyRun("legacy-webhook", {
        source: "webhook",
        triggerId: "legacy-trigger",
      }),
    ]),
    "utf8",
  );
  child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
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
    },
  });
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
});
after(() => {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
});

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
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
  return { status: response.status, body, headers: response.headers, text };
}
function sessionCookie(headers) {
  const cookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}
async function runAs(headers, message) {
  const result = await api("/api/run", {
    method: "POST",
    headers,
    body: JSON.stringify({ message }),
  });
  assert.equal(result.status, 200, message);
  return result;
}

describe("利用状況の集計", () => {
  const ctx = {};

  it("未認証では閲覧できない", async () => {
    const result = await api("/api/workspace/usage");
    assert.equal(result.status, 401);
  });

  it("メンバー・API キー・未ログインの実行が分かれて集計される", async () => {
    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "usage-owner@example.com",
        password: "usage-owner-password",
        name: "Usage Owner",
      }),
    });
    assert.equal(registered.status, 201);
    ctx.ownerCookie = sessionCookie(registered.headers);
    ctx.ownerId = registered.body.user.id;

    const invitation = await api("/api/workspace/invitations", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({
        email: "usage-editor@example.com",
        name: "Usage Editor",
        role: "editor",
      }),
    });
    assert.equal(invitation.status, 201);
    const accepted = await api("/api/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({
        token: invitation.body.invitation.token,
        password: "usage-editor-password",
      }),
    });
    assert.equal(accepted.status, 201);
    ctx.editorCookie = sessionCookie(accepted.headers);
    ctx.editorId = accepted.body.user.id;

    const created = await api("/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ name: "集計テストキー", scopes: ["run"] }),
    });
    assert.equal(created.status, 201);
    ctx.apiKeyId = created.body.key.id;
    ctx.apiKeyToken = created.body.token;

    // ▶️ owner 1 回、editor 1 回、API キー 1 回、未ログイン 1 回。
    await runAs({ cookie: ctx.ownerCookie }, "利用状況 owner 実行");
    await runAs({ cookie: ctx.editorCookie }, "利用状況 editor 実行");
    await runAs(
      { authorization: `Bearer ${ctx.apiKeyToken}` },
      "利用状況 APIキー実行",
    );
    await runAs({}, "利用状況 未ログイン実行");

    // ▶️ ジョブ経由の owner 実行もメンバーへ帰属する。
    const job = await api("/api/jobs", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ message: "利用状況 ジョブ実行" }),
    });
    assert.equal(job.status, 202);
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const current = await api(`/api/jobs/${job.body.job.id}`, {
        headers: { cookie: ctx.ownerCookie },
      });
      if (current.body.job.status === "completed") break;
      assert.notEqual(current.body.job.status, "failed");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    // ⚠️ editor の失敗実行もメンバーへ帰属し、失敗として数える。
    const failed = await api("/api/run", {
      method: "POST",
      headers: { cookie: ctx.editorCookie },
      body: JSON.stringify({
        message: "利用状況 editor 失敗",
        recipe: {
          id: "usage-failing-flow",
          name: "Usage failing flow",
          description: "利用状況の失敗記録確認用",
          nodes: [{ id: "n1", moduleId: "nope.module" }],
        },
      }),
    });
    assert.equal(failed.status, 400);

    const usage = await api("/api/workspace/usage", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(usage.status, 200);
    const summary = usage.body.usage;
    const owner = summary.members.find((entry) => entry.userId === ctx.ownerId);
    assert.ok(owner, "owner がメンバー集計に含まれること");
    assert.equal(owner.name, "Usage Owner");
    assert.equal(owner.role, "owner");
    assert.equal(owner.total, 2);
    assert.equal(owner.success, 2);
    const editor = summary.members.find(
      (entry) => entry.userId === ctx.editorId,
    );
    assert.ok(editor, "editor がメンバー集計に含まれること");
    assert.equal(editor.total, 2);
    assert.equal(editor.success, 1);
    assert.equal(editor.failed, 1);
    assert.equal(editor.successRate, 0.5);
    const key = summary.apiKeys.find((entry) => entry.apiKeyId === ctx.apiKeyId);
    assert.ok(key, "API キーが集計に含まれること");
    assert.equal(key.name, "集計テストキー");
    assert.equal(key.total, 1);
    assert.ok(key.prefix, "公開接頭辞が含まれること");
    // 📊 未ログイン実行と旧履歴（帰属不明・Webhook 経由）は
    // 帰属なしへ内訳つきで分かれる。
    assert.equal(summary.unattributed.total, 3);
    assert.deepEqual(
      Object.fromEntries(
        summary.unattributed.byKind.map((entry) => [entry.kind, entry.total]),
      ),
      { anonymous: 1, unknown: 1, webhook: 1 },
    );
    assert.equal(summary.totals.total, 8);
    assert.equal(summary.totals.success, 7);
    assert.equal(summary.totals.failed, 1);
    // 🔐 生の API キーは応答に含まれない。
    assert.ok(!usage.text.includes(ctx.apiKeyToken));

    // 📜 履歴側にも識別情報だけが残り、生のキーは残らない。
    const history = await api(
      `/api/runs?q=${encodeURIComponent("利用状況 APIキー実行")}`,
      { headers: { cookie: ctx.ownerCookie } },
    );
    assert.equal(history.status, 200);
    assert.equal(history.body.runs[0].actor.kind, "api_key");
    assert.equal(history.body.runs[0].actor.id, ctx.apiKeyId);
    assert.ok(!history.text.includes(ctx.apiKeyToken));
  });

  it("owner 以外と run スコープのキーでは閲覧できない", async () => {
    const editor = await api("/api/workspace/usage", {
      headers: { cookie: ctx.editorCookie },
    });
    assert.equal(editor.status, 403);
    const key = await api("/api/workspace/usage", {
      headers: { authorization: `Bearer ${ctx.apiKeyToken}` },
    });
    assert.equal(key.status, 403);
    assert.equal(key.body.error.code, "API_KEY_SCOPE_FORBIDDEN");
  });

  it("期間で絞り込め、不正な条件は 400 になる", async () => {
    const future = new Date(Date.now() + 60_000).toISOString();
    const empty = await api(
      `/api/workspace/usage?from=${encodeURIComponent(future)}`,
      { headers: { cookie: ctx.ownerCookie } },
    );
    assert.equal(empty.status, 200);
    assert.equal(empty.body.usage.totals.total, 0);
    assert.deepEqual(empty.body.usage.members, []);
    assert.equal(empty.body.usage.period.from, future);
    assert.equal(empty.body.usage.period.to, null);

    const unknown = await api("/api/workspace/usage?bogus=1", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(unknown.status, 400);
    const reversed = await api(
      `/api/workspace/usage?from=${encodeURIComponent(future)}&to=${encodeURIComponent(new Date().toISOString())}`,
      { headers: { cookie: ctx.ownerCookie } },
    );
    assert.equal(reversed.status, 400);
  });
});
