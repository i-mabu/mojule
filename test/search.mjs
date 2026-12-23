// 🔎 履歴・監査ログ検索のテスト
// 実行者・起動経路・エラー種別・期間などで絞り込めること、
// 集計・エクスポートにも同じ条件が効くこと、監査ログの権限と
// ワークスペース境界を壊さないことを固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3262;
const base = `http://127.0.0.1:${PORT}`;
let child;

function run(id, createdAt, extra = {}) {
  return {
    id,
    recipeId: "search-flow",
    message: `${id} message`,
    createdAt,
    status: "success",
    ...extra,
    result: {
      output: { markdown: `${id} output` },
      steps: [{ moduleId: "ai.respond", durationMs: extra.durationMs || 10 }],
      mode: "demo",
    },
  };
}

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-search-data-"));
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      run("run-member", "2026-01-01T00:00:00.000Z", {
        recipeVersion: 2,
        durationMs: 100,
        actor: {
          kind: "member",
          id: "member-1",
          name: "Search Member",
          role: "editor",
        },
      }),
      run("run-key", "2026-01-02T00:00:00.000Z", {
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        recipeVersion: 3,
        durationMs: 500,
        actor: {
          kind: "api_key",
          id: "key-1",
          name: "Search Key",
          prefix: "mk_search",
        },
      }),
      run("run-schedule", "2026-01-03T00:00:00.000Z", {
        source: "schedule",
        scheduleId: "schedule-1",
        durationMs: 50,
        actor: { kind: "schedule", id: "schedule-1", name: "Nightly" },
      }),
      run("run-legacy", "2026-01-04T00:00:00.000Z", { durationMs: 5 }),
    ]),
    "utf8",
  );
  writeFileSync(
    path.join(dataDir, "audit.json"),
    JSON.stringify([
      {
        id: "audit-local",
        createdAt: "2026-01-01T00:00:00.000Z",
        action: "recipe.deleted",
        actor: null,
        workspaceId: null,
        target: "old-recipe",
        detail: "local cleanup",
      },
      {
        id: "audit-owner",
        createdAt: "2026-01-02T00:00:00.000Z",
        action: "api_key.created",
        actor: { id: "owner-1", name: "Search Owner", role: "owner" },
        workspaceId: null,
        target: "key-1",
        detail: "Search Key",
      },
      {
        id: "audit-editor",
        createdAt: "2026-01-03T00:00:00.000Z",
        action: "member.role_changed",
        actor: { id: "editor-1", name: "Search Editor", role: "editor" },
        workspaceId: null,
        target: "member-1",
        detail: "viewer to editor",
      },
      {
        id: "audit-other",
        createdAt: "2026-01-04T00:00:00.000Z",
        action: "backup.exported",
        actor: { id: "other-1", name: "Other Owner", role: "owner" },
        workspaceId: "other-workspace",
        target: "other-workspace",
      },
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
const ids = (items) => items.map((item) => item.id);

describe("履歴・監査ログの検索", () => {
  const ctx = {};

  it("実行履歴を実行者・経路・エラー・版・所要時間で絞り込める", async () => {
    const cases = [
      ["/api/runs?actorKind=api_key", ["run-key"]],
      ["/api/runs?actorId=member-1", ["run-member"]],
      ["/api/runs?actor=mk_search", ["run-key"]],
      ["/api/runs?actor=search%20member", ["run-member"]],
      ["/api/runs?source=schedule", ["run-schedule"]],
      ["/api/runs?source=direct&order=oldest", ["run-member", "run-key", "run-legacy"]],
      ["/api/runs?errorCode=TIMEOUT", ["run-key"]],
      ["/api/runs?recipeVersion=2", ["run-member"]],
      ["/api/runs?minDurationMs=100&maxDurationMs=500&order=oldest", ["run-member", "run-key"]],
      ["/api/runs?q=Search%20Key", ["run-key"]],
      ["/api/runs?actorKind=unknown", ["run-legacy"]],
      [
        "/api/runs?from=2026-01-02T00%3A00%3A00.000Z&to=2026-01-03T00%3A00%3A00.000Z&order=oldest",
        ["run-key", "run-schedule"],
      ],
    ];
    for (const [pathname, expected] of cases) {
      const result = await api(pathname);
      assert.equal(result.status, 200, pathname);
      assert.deepEqual(ids(result.body.runs), expected, pathname);
      assert.equal(result.body.total, expected.length, pathname);
    }

    const stats = await api("/api/runs/stats?actorKind=api_key");
    assert.equal(stats.status, 200);
    assert.deepEqual(stats.body.totals, { total: 1, success: 0, failed: 1 });
    const exported = await api(
      "/api/runs/export?format=json&source=schedule",
    );
    assert.equal(exported.status, 200);
    assert.deepEqual(ids(exported.body.runs), ["run-schedule"]);

    for (const pathname of [
      "/api/runs?actorKind=nope",
      "/api/runs?source=nope",
      "/api/runs?errorCode=OTHER",
      "/api/runs?minDurationMs=10&maxDurationMs=1",
      "/api/runs?from=2026-01-03T00%3A00%3A00.000Z&to=2026-01-02T00%3A00%3A00.000Z",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("監査ログをキーワード・分類・操作者・対象・期間で絞り込める", async () => {
    const unauthenticated = await api("/api/workspace/audit-log?q=Search");
    assert.equal(unauthenticated.status, 401);

    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "search-owner@example.com",
        password: "search-password-1",
        name: "Search Owner",
      }),
    });
    assert.equal(registered.status, 201);
    ctx.ownerCookie = sessionCookie(registered.headers);
    const headers = { cookie: ctx.ownerCookie };

    const cases = [
      ["/api/workspace/audit-log?q=local%20cleanup", ["audit-local"]],
      ["/api/workspace/audit-log?actionGroup=api_key", ["audit-owner"]],
      ["/api/workspace/audit-log?actorId=editor-1", ["audit-editor"]],
      ["/api/workspace/audit-log?actor=search%20editor", ["audit-editor"]],
      ["/api/workspace/audit-log?actorRole=local", ["audit-local"]],
      ["/api/workspace/audit-log?target=member", ["audit-editor"]],
      [
        "/api/workspace/audit-log?from=2026-01-02T00%3A00%3A00.000Z&to=2026-01-03T00%3A00%3A00.000Z&order=oldest",
        ["audit-owner", "audit-editor"],
      ],
    ];
    for (const [pathname, expected] of cases) {
      const result = await api(pathname, { headers });
      assert.equal(result.status, 200, pathname);
      assert.deepEqual(ids(result.body.entries), expected, pathname);
      assert.equal(result.body.total, expected.length, pathname);
      assert.equal(result.body.limit, 100, pathname);
      assert.equal(result.body.offset, 0, pathname);
    }

    const all = await api("/api/workspace/audit-log?order=oldest", {
      headers,
    });
    assert.equal(all.status, 200);
    assert.deepEqual(ids(all.body.entries), [
      "audit-local",
      "audit-owner",
      "audit-editor",
    ]);

    for (const pathname of [
      "/api/workspace/audit-log?actionGroup=nope",
      "/api/workspace/audit-log?actorRole=admin",
      "/api/workspace/audit-log?from=2026-01-03T00%3A00%3A00.000Z&to=2026-01-02T00%3A00%3A00.000Z",
      "/api/workspace/audit-log?bogus=1",
    ]) {
      const invalid = await api(pathname, { headers });
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
