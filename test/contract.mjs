// 📜 契約テスト
// OpenAPI ドキュメントの構造（$ref 解決・タグ・セキュリティ方式）を検証し、
// 文書化された全オペレーションに実リクエストのプローブがあることを保証する。
// あわせて AUTH_REQUIRED=true の別サーバーで認証ゲートと RBAC を固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210";

async function api(pathname, options = {}, baseUrl = base) {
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
function sessionCookie(headers) {
  const cookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}
async function fetchSpec() {
  const response = await fetch(`${base}/api/openapi.json`);
  assert.equal(response.status, 200);
  return response.json();
}
function resolveRef(spec, ref) {
  assert.ok(ref.startsWith("#/"), `$ref は内部参照であること: ${ref}`);
  let node = spec;
  for (const part of ref.slice(2).split("/")) {
    node = node?.[part];
    assert.ok(node !== undefined, `$ref が解決できること: ${ref}`);
  }
  return node;
}
function collectRefs(node, refs = []) {
  if (Array.isArray(node)) node.forEach((item) => collectRefs(item, refs));
  else if (node && typeof node === "object")
    for (const [key, value] of Object.entries(node)) {
      if (key === "$ref") refs.push(value);
      else collectRefs(value, refs);
    }
  return refs;
}

describe("OpenAPI ドキュメント構造", () => {
  it("すべての $ref が components 配下へ解決できる", async () => {
    const spec = await fetchSpec();
    const refs = collectRefs(spec);
    assert.ok(refs.length > 0);
    for (const ref of refs) {
      assert.ok(
        ref.startsWith("#/components/"),
        `$ref は #/components 配下であること: ${ref}`,
      );
      resolveRef(spec, ref);
    }
  });

  it("全オペレーションが responses・既知タグ・既知セキュリティ方式を持つ", async () => {
    const spec = await fetchSpec();
    const tagNames = new Set((spec.tags || []).map((tag) => tag.name));
    const schemeNames = new Set(
      Object.keys(spec.components?.securitySchemes || {}),
    );
    for (const [pathName, methods] of Object.entries(spec.paths))
      for (const [method, operation] of Object.entries(methods)) {
        assert.ok(
          operation.responses && Object.keys(operation.responses).length > 0,
          `${method} ${pathName} に responses があること`,
        );
        for (const status of Object.keys(operation.responses))
          assert.match(status, /^\d{3}$/);
        for (const tag of operation.tags || [])
          assert.ok(tagNames.has(tag), `既知タグであること: ${tag}`);
        for (const requirement of operation.security || [])
          for (const scheme of Object.keys(requirement))
            assert.ok(
              schemeNames.has(scheme),
              `既知のセキュリティ方式であること: ${scheme}`,
            );
      }
  });
});

// 🔎 オペレーション・プローブ
// 文書化されたオペレーションと 1 対 1 に対応させる。
// どちらか片方だけ増えると最後のテストで失敗する。
const ctx = {};
const contractRecipe = {
  id: "contract-recipe",
  name: "Contract recipe",
  description: "契約テスト用",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};
async function waitForJob(id) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { body } = await api(`/api/jobs/${id}`);
    if (!["queued", "running"].includes(body.job.status)) return body.job;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("ジョブが完了しませんでした");
}
const probes = {
  "get /api/health": async () => (await api("/api/health")).status,
  "post /api/auth/register": async () =>
    (await api("/api/auth/register", { method: "POST", body: "{}" })).status,
  "post /api/auth/login": async () =>
    (await api("/api/auth/login", { method: "POST", body: "{}" })).status,
  "post /api/auth/logout": async () =>
    (await api("/api/auth/logout", { method: "POST" })).status,
  "post /api/auth/accept-invite": async () =>
    (await api("/api/auth/accept-invite", { method: "POST", body: "{}" }))
      .status,
  "get /api/auth/me": async () => (await api("/api/auth/me")).status,
  "get /api/auth/sessions": async () =>
    (await api("/api/auth/sessions")).status,
  "post /api/auth/sessions/revoke-others": async () =>
    (await api("/api/auth/sessions/revoke-others", { method: "POST" }))
      .status,
  "delete /api/auth/sessions/{id}": async () =>
    (await api("/api/auth/sessions/some-session", { method: "DELETE" }))
      .status,
  "post /api/auth/password": async () =>
    (await api("/api/auth/password", { method: "POST", body: "{}" })).status,
  "get /api/auth/totp": async () => (await api("/api/auth/totp")).status,
  "post /api/auth/totp/setup": async () =>
    (await api("/api/auth/totp/setup", { method: "POST", body: "{}" }))
      .status,
  "post /api/auth/totp/enable": async () =>
    (await api("/api/auth/totp/enable", { method: "POST", body: "{}" }))
      .status,
  "post /api/auth/totp/disable": async () =>
    (await api("/api/auth/totp/disable", { method: "POST", body: "{}" }))
      .status,
  "post /api/auth/totp/recovery-codes": async () =>
    (await api("/api/auth/totp/recovery-codes", { method: "POST", body: "{}" }))
      .status,
  "get /api/workspace": async () => (await api("/api/workspace")).status,
  "get /api/workspace/members": async () =>
    (await api("/api/workspace/members")).status,
  "get /api/workspace/invitations": async () =>
    (await api("/api/workspace/invitations")).status,
  "post /api/workspace/invitations": async () =>
    (await api("/api/workspace/invitations", { method: "POST", body: "{}" }))
      .status,
  "patch /api/workspace/members/{id}": async () =>
    (
      await api("/api/workspace/members/someone", {
        method: "PATCH",
        body: "{}",
      })
    ).status,
  "delete /api/workspace/members/{id}": async () =>
    (await api("/api/workspace/members/someone", { method: "DELETE" })).status,
  "get /api/workspace/api-keys": async () =>
    (await api("/api/workspace/api-keys")).status,
  "post /api/workspace/api-keys": async () =>
    (await api("/api/workspace/api-keys", { method: "POST", body: "{}" }))
      .status,
  "delete /api/workspace/api-keys/{id}": async () =>
    (await api("/api/workspace/api-keys/some-key", { method: "DELETE" }))
      .status,
  "get /api/workspace/audit-log": async () =>
    (await api("/api/workspace/audit-log")).status,
  "get /api/workspace/usage": async () =>
    (await api("/api/workspace/usage")).status,
  "get /api/workspace/backup": async () =>
    (await api("/api/workspace/backup")).status,
  "post /api/workspace/restore": async () =>
    (await api("/api/workspace/restore", { method: "POST", body: "{}" }))
      .status,
  "get /api/modules": async () => (await api("/api/modules")).status,
  "get /api/marketplace": async () => (await api("/api/marketplace")).status,
  "post /api/recipes/validate": async () =>
    (
      await api("/api/recipes/validate", {
        method: "POST",
        body: JSON.stringify(contractRecipe),
      })
    ).status,
  "get /api/recipes": async () => (await api("/api/recipes")).status,
  "post /api/recipes": async () => {
    const result = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(contractRecipe),
    });
    ctx.recipeId = result.body.recipe?.id;
    return result.status;
  },
  "get /api/recipes/{id}": async () =>
    (await api(`/api/recipes/${ctx.recipeId}`)).status,
  "put /api/recipes/{id}": async () =>
    (
      await api(`/api/recipes/${ctx.recipeId}`, {
        method: "PUT",
        body: JSON.stringify({ ...contractRecipe, name: "Contract recipe v2" }),
      })
    ).status,
  "get /api/recipes/{id}/triggers": async () =>
    (await api(`/api/recipes/${ctx.recipeId}/triggers`)).status,
  "post /api/recipes/{id}/triggers": async () => {
    const result = await api(`/api/recipes/${ctx.recipeId}/triggers`, {
      method: "POST",
      body: JSON.stringify({ name: "契約テスト" }),
    });
    ctx.triggerId = result.body.trigger?.id;
    ctx.triggerToken = result.body.token;
    return result.status;
  },
  "post /api/webhooks/{id}/run": async () =>
    (
      await api(`/api/webhooks/${ctx.triggerId}/run`, {
        method: "POST",
        headers: { authorization: `Bearer ${ctx.triggerToken}` },
        body: JSON.stringify({ message: "契約テスト Webhook" }),
      })
    ).status,
  "delete /api/recipes/{id}/triggers/{triggerId}": async () =>
    (
      await api(
        `/api/recipes/${ctx.recipeId}/triggers/${ctx.triggerId}`,
        { method: "DELETE" },
      )
    ).status,
  "get /api/recipes/{id}/schedules": async () =>
    (await api(`/api/recipes/${ctx.recipeId}/schedules`)).status,
  "post /api/recipes/{id}/schedules": async () => {
    const result = await api(`/api/recipes/${ctx.recipeId}/schedules`, {
      method: "POST",
      body: JSON.stringify({
        name: "契約テスト",
        message: "契約テスト定期実行",
        intervalMinutes: 60,
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
    ctx.scheduleId = result.body.schedule?.id;
    return result.status;
  },
  "patch /api/recipes/{id}/schedules/{scheduleId}": async () =>
    (
      await api(
        `/api/recipes/${ctx.recipeId}/schedules/${ctx.scheduleId}`,
        { method: "PATCH", body: JSON.stringify({ enabled: false }) },
      )
    ).status,
  "delete /api/recipes/{id}/schedules/{scheduleId}": async () =>
    (
      await api(
        `/api/recipes/${ctx.recipeId}/schedules/${ctx.scheduleId}`,
        { method: "DELETE" },
      )
    ).status,
  "get /api/recipes/{id}/versions": async () =>
    (await api(`/api/recipes/${ctx.recipeId}/versions`)).status,
  "post /api/recipes/{id}/versions/{version}/restore": async () =>
    (
      await api(`/api/recipes/${ctx.recipeId}/versions/1/restore`, {
        method: "POST",
      })
    ).status,
  "post /api/recipes/{id}/duplicate": async () =>
    (
      await api(`/api/recipes/${ctx.recipeId}/duplicate`, {
        method: "POST",
        body: "{}",
      })
    ).status,
  "put /api/recipes/{id}/pin": async () =>
    (
      await api(`/api/recipes/${ctx.recipeId}/pin`, {
        method: "PUT",
        body: JSON.stringify({ pinned: true }),
      })
    ).status,
  "get /api/recipes/{id}/export": async () => {
    const result = await api(`/api/recipes/${ctx.recipeId}/export`);
    ctx.recipeExport = result.body;
    return result.status;
  },
  "post /api/recipes/import": async () =>
    (
      await api("/api/recipes/import", {
        method: "POST",
        body: JSON.stringify(ctx.recipeExport),
      })
    ).status,
  "post /api/recipes/{id}/run": async () =>
    (
      await api(`/api/recipes/${ctx.recipeId}/run`, {
        method: "POST",
        body: JSON.stringify({ message: "契約テスト実行" }),
      })
    ).status,
  "delete /api/recipes/{id}": async () =>
    (await api(`/api/recipes/${ctx.recipeId}`, { method: "DELETE" })).status,
  "get /api/runs": async () => (await api("/api/runs")).status,
  "get /api/runs/stats": async () => (await api("/api/runs/stats")).status,
  "get /api/runs/export": async () =>
    (await api("/api/runs/export?format=csv")).status,
  "get /api/runs/{id}": async () => (await api("/api/runs/missing-run")).status,
  "post /api/run": async () =>
    (
      await api("/api/run", {
        method: "POST",
        body: JSON.stringify({ message: "契約テスト" }),
      })
    ).status,
  "post /api/ask": async () =>
    (
      await api("/api/ask", {
        method: "POST",
        body: JSON.stringify({ message: "契約テスト" }),
      })
    ).status,
  "get /api/jobs": async () => (await api("/api/jobs")).status,
  "post /api/jobs": async () => {
    const result = await api("/api/jobs", {
      method: "POST",
      body: JSON.stringify({ message: "契約テストジョブ" }),
    });
    ctx.jobId = result.body.job?.id;
    return result.status;
  },
  "get /api/jobs/{id}": async () => {
    const job = await waitForJob(ctx.jobId);
    return job ? 200 : 0;
  },
  "get /api/jobs/{id}/events": async () => {
    const controller = new AbortController();
    const response = await fetch(`${base}/api/jobs/${ctx.jobId}/events`, {
      signal: controller.signal,
    });
    const reader = response.body.getReader();
    const { value } = await reader.read();
    const firstChunk = new TextDecoder().decode(value);
    controller.abort();
    assert.match(firstChunk, /^data: /);
    return response.status;
  },
  "post /api/jobs/{id}/cancel": async () =>
    (await api(`/api/jobs/${ctx.jobId}/cancel`, { method: "POST" })).status,
  "post /api/jobs/{id}/retry": async () =>
    (await api(`/api/jobs/${ctx.jobId}/retry`, { method: "POST" })).status,
};
const expectedStatuses = {
  "get /api/health": 200,
  "post /api/auth/register": 400,
  "post /api/auth/login": 400,
  "post /api/auth/logout": 204,
  "post /api/auth/accept-invite": 400,
  "get /api/auth/me": 200,
  "get /api/auth/sessions": 401,
  "post /api/auth/sessions/revoke-others": 401,
  "delete /api/auth/sessions/{id}": 401,
  "post /api/auth/password": 401,
  "get /api/auth/totp": 401,
  "post /api/auth/totp/setup": 401,
  "post /api/auth/totp/enable": 401,
  "post /api/auth/totp/disable": 401,
  "post /api/auth/totp/recovery-codes": 401,
  "get /api/workspace": 401,
  "get /api/workspace/members": 401,
  "get /api/workspace/invitations": 401,
  "post /api/workspace/invitations": 401,
  "patch /api/workspace/members/{id}": 401,
  "delete /api/workspace/members/{id}": 401,
  "get /api/workspace/api-keys": 401,
  "post /api/workspace/api-keys": 401,
  "delete /api/workspace/api-keys/{id}": 401,
  "get /api/workspace/audit-log": 401,
  "get /api/workspace/usage": 401,
  "get /api/workspace/backup": 401,
  "post /api/workspace/restore": 401,
  "get /api/modules": 200,
  "get /api/marketplace": 200,
  "post /api/recipes/validate": 200,
  "get /api/recipes": 200,
  "post /api/recipes": 201,
  "get /api/recipes/{id}": 200,
  "put /api/recipes/{id}": 200,
  "get /api/recipes/{id}/triggers": 200,
  "post /api/recipes/{id}/triggers": 201,
  "post /api/webhooks/{id}/run": 200,
  "delete /api/recipes/{id}/triggers/{triggerId}": 200,
  "get /api/recipes/{id}/schedules": 200,
  "post /api/recipes/{id}/schedules": 201,
  "patch /api/recipes/{id}/schedules/{scheduleId}": 200,
  "delete /api/recipes/{id}/schedules/{scheduleId}": 200,
  "get /api/recipes/{id}/versions": 200,
  "post /api/recipes/{id}/versions/{version}/restore": 200,
  "post /api/recipes/{id}/duplicate": 201,
  "put /api/recipes/{id}/pin": 200,
  "get /api/recipes/{id}/export": 200,
  "post /api/recipes/import": 201,
  "post /api/recipes/{id}/run": 200,
  "delete /api/recipes/{id}": 204,
  "get /api/runs": 200,
  "get /api/runs/stats": 200,
  "get /api/runs/export": 200,
  "get /api/runs/{id}": 404,
  "post /api/run": 200,
  "post /api/ask": 200,
  "get /api/jobs": 200,
  "post /api/jobs": 202,
  "get /api/jobs/{id}": 200,
  "get /api/jobs/{id}/events": 200,
  "post /api/jobs/{id}/cancel": 200,
  "post /api/jobs/{id}/retry": 202,
};

describe("オペレーション・プローブ", () => {
  it("文書化された全オペレーションにプローブがあり、期待ステータスを返す", async () => {
    const spec = await fetchSpec();
    const documented = Object.entries(spec.paths).flatMap(([pathName, methods]) =>
      Object.keys(methods).map((method) => `${method} ${pathName}`),
    );
    assert.deepEqual(
      Object.keys(probes).sort(),
      documented.sort(),
      "プローブと文書化オペレーションの集合が一致すること",
    );
    // 📌 プローブは依存順に宣言されているため、宣言順のまま実行する。
    for (const [key, probe] of Object.entries(probes)) {
      const status = await probe();
      assert.equal(status, expectedStatuses[key], `${key} のステータス`);
    }
  });
});

describe("エラー封筒と成功応答の形", () => {
  it("エラーは code/message を持ち requestId がヘッダーと一致する", async () => {
    const run = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "" }),
    });
    assert.equal(run.status, 400);
    assert.equal(run.body.error.code, "INVALID_REQUEST");
    assert.equal(typeof run.body.error.message, "string");
    assert.equal(run.body.requestId, run.headers.get("x-request-id"));
    const workspace = await api("/api/workspace");
    assert.equal(workspace.status, 401);
    assert.equal(workspace.body.error.code, "AUTH_REQUIRED");
  });

  it("成功応答が契約どおりのフィールドを持つ", async () => {
    const health = await api("/api/health");
    assert.equal(health.body.status, "ok");
    assert.equal(health.body.service, "mojuleagent");
    const modules = await api("/api/modules");
    for (const module of modules.body.modules) {
      assert.equal(typeof module.id, "string");
      assert.equal(typeof module.name, "string");
      assert.equal(typeof module.version, "string");
      assert.ok(Array.isArray(module.inputs));
      assert.ok(Array.isArray(module.outputs));
    }
    const known = new Set(modules.body.modules.map((module) => module.id));
    for (const node of modules.body.recipe.nodes)
      assert.ok(known.has(node.moduleId), "標準レシピは既知モジュールのみ使う");
    const marketplace = await api("/api/marketplace");
    for (const module of marketplace.body.modules) {
      assert.equal(typeof module.author, "string");
      assert.equal(typeof module.license, "string");
      assert.ok(Array.isArray(module.tags));
      assert.ok(["bundled", "external"].includes(module.source));
      assert.equal(typeof module.available, "boolean");
    }
    assert.ok(
      ["disabled", "ok", "failed"].includes(marketplace.body.catalog.external),
    );
    const ask = await api("/api/ask", {
      method: "POST",
      body: JSON.stringify({ message: "形の確認" }),
    });
    assert.equal(ask.status, 200);
    assert.equal(typeof ask.body.answer, "string");
    assert.equal(typeof ask.body.steps[0].moduleId, "string");
    assert.equal(typeof ask.body.steps[0].durationMs, "number");
  });

  it("/api/run にレート制限ヘッダーが付く", async () => {
    const { status, headers } = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "ヘッダー確認" }),
    });
    assert.equal(status, 200);
    assert.equal(headers.get("x-ratelimit-limit"), "60");
    assert.match(headers.get("x-ratelimit-remaining") || "", /^\d+$/);
  });

  it("未知モジュールの検証は 422、ノード ID 重複の保存は 400 になる", async () => {
    const unknown = await api("/api/recipes/validate", {
      method: "POST",
      body: JSON.stringify({
        id: "unknown-module",
        name: "Unknown module",
        description: "未知モジュールの確認用",
        nodes: [{ id: "n1", moduleId: "nope.module" }],
      }),
    });
    assert.equal(unknown.status, 422);
    assert.ok(
      unknown.body.issues.some((issue) => /unknown module/.test(issue)),
    );
    const duplicated = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify({
        id: "dup-nodes",
        name: "Dup nodes",
        description: "ノード ID 重複の確認用",
        nodes: [
          { id: "same", moduleId: "input.message" },
          { id: "same", moduleId: "ai.respond" },
        ],
      }),
    });
    assert.equal(duplicated.status, 400);
    assert.equal(duplicated.body.error.code, "INVALID_RECIPE");
  });
});

// 🔐 AUTH_REQUIRED=true の認証ゲート
// 過去に /api/run と /api/ask が未認証で実行できてしまった問題の再発防止として、
// 認証必須モードを別サーバーで起動し、ゲートと RBAC をここに固定する。
describe("AUTH_REQUIRED モード", () => {
  const AUTH_PORT = 3001;
  const authBase = `http://127.0.0.1:${AUTH_PORT}`;
  let serverProcess;
  let ownerCookie;
  let ownerId;

  before(async () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-auth-data-"));
    serverProcess = spawn(
      process.execPath,
      [path.join(root, "node_modules", "tsx", "dist", "cli.mjs"), "server/index.ts"],
      {
        cwd: root,
        detached: process.platform !== "win32",
        stdio: "ignore",
        env: {
          ...process.env,
          PORT: String(AUTH_PORT),
          NODE_ENV: "test",
          AUTH_REQUIRED: "true",
          MOJULE_LLM_ENABLED: "false",
          RECIPES_FILE: path.join(dataDir, "recipes.json"),
          RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
          JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
          AUTH_FILE: path.join(dataDir, "auth.json"),
          WEBHOOK_TRIGGERS_FILE: path.join(dataDir, "triggers.json"),
          SCHEDULES_FILE: path.join(dataDir, "schedules.json"),
        },
      },
    );
    for (let attempt = 0; attempt < 120; attempt += 1) {
      try {
        const response = await fetch(`${authBase}/api/health`);
        if (response.ok) return;
      } catch {
        // 🌐 ⏳ 起動途中は接続できないのが正常。
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("AUTH_REQUIRED サーバーが起動しませんでした");
  });
  after(() => {
    try {
      if (process.platform === "win32") serverProcess.kill("SIGKILL");
      else process.kill(-serverProcess.pid, "SIGKILL");
    } catch {
      // 🧹 既に終了している場合は何もしない。
    }
  });

  async function registerUser(email, name) {
    const response = await fetch(`${authBase}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "password123", name }),
    });
    assert.equal(response.status, 201);
    const body = await response.json();
    return { cookie: sessionCookie(response.headers), user: body.user };
  }
  async function inviteAndAccept(cookie, email, name, role) {
    const invitation = await api(
      "/api/workspace/invitations",
      {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ email, name, role }),
      },
      authBase,
    );
    assert.equal(invitation.status, 201);
    const accepted = await api(
      "/api/auth/accept-invite",
      {
        method: "POST",
        body: JSON.stringify({
          token: invitation.body.invitation.token,
          password: "password123",
        }),
      },
      authBase,
    );
    assert.equal(accepted.status, 201);
    return accepted.body.user;
  }

  it("未認証ではレシピ・履歴・ジョブへアクセスできない", async () => {
    for (const pathname of [
      "/api/recipes",
      "/api/recipes/rbac-recipe/versions",
      "/api/runs",
      "/api/runs/stats",
      "/api/runs/export",
      "/api/jobs",
      "/api/workspace/backup",
      "/api/workspace/audit-log",
      "/api/workspace/usage",
      "/api/recipes/rbac-recipe/export",
    ]) {
      const result = await api(pathname, {}, authBase);
      assert.equal(result.status, 401, pathname);
      assert.equal(result.body.error.code, "AUTH_REQUIRED");
    }
    const create = await api(
      "/api/recipes",
      {
        method: "POST",
        body: JSON.stringify({
          id: "unauthenticated",
          name: "Nope",
          nodes: [{ id: "in", moduleId: "input.message" }],
        }),
      },
      authBase,
    );
    assert.equal(create.status, 401);
  });

  it("未認証の /api/run と /api/ask は 401 で拒否され、履歴も残らない", async () => {
    for (const pathname of ["/api/run", "/api/ask"]) {
      const result = await api(
        pathname,
        { method: "POST", body: JSON.stringify({ message: "未認証実行" }) },
        authBase,
      );
      assert.equal(result.status, 401, pathname);
      assert.equal(result.body.error.code, "AUTH_REQUIRED");
    }
    // 📌 拒否された実行が履歴に書き込まれていないことまで確認する。
    // ゲートを通過扱いにして実行だけ止める実装だと、ここで履歴が残ってしまう。
    const owner = await registerUser(
      "gate-owner@example.com",
      "Workspace Owner",
    );
    ownerCookie = owner.cookie;
    ownerId = owner.user.id;
    const history = await api(
      "/api/runs",
      { headers: { cookie: ownerCookie } },
      authBase,
    );
    assert.equal(history.status, 200);
    assert.deepEqual(history.body.runs, []);
  });

  it("RBAC: editor は保存できるが削除できず、viewer は読み取りのみ", async () => {
    const recipe = {
      id: "rbac-recipe",
      name: "RBAC recipe",
      description: "RBAC 確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "respond", moduleId: "ai.respond" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const saved = await api(
      "/api/recipes",
      {
        method: "POST",
        headers: { cookie: ownerCookie },
        body: JSON.stringify(recipe),
      },
      authBase,
    );
    assert.equal(saved.status, 201);

    await inviteAndAccept(
      ownerCookie,
      "editor@example.com",
      "Editor Member",
      "editor",
    );
    // 🔑 メンバー本人の資格情報でログインし直してセッションを得る。
    const editorResponse = await fetch(`${authBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "editor@example.com",
        password: "password123",
      }),
    });
    const editorCookie = sessionCookie(editorResponse.headers);
    const editorSaved = await api(
      "/api/recipes",
      {
        method: "POST",
        headers: { cookie: editorCookie },
        body: JSON.stringify({ ...recipe, id: "editor-recipe" }),
      },
      authBase,
    );
    assert.equal(editorSaved.status, 201);
    // 🕘 復元は保存と同じく editor 以上。editor は復元できる。
    const editorRestore = await api(
      "/api/recipes/rbac-recipe/versions/1/restore",
      { method: "POST", headers: { cookie: editorCookie } },
      authBase,
    );
    assert.equal(editorRestore.status, 200);
    assert.equal(editorRestore.body.recipe.version, 2);
    const editorDelete = await api(
      "/api/recipes/rbac-recipe",
      { method: "DELETE", headers: { cookie: editorCookie } },
      authBase,
    );
    assert.equal(editorDelete.status, 403);
    assert.equal(editorDelete.body.error.code, "FORBIDDEN");

    await inviteAndAccept(
      ownerCookie,
      "viewer@example.com",
      "Viewer Member",
      "viewer",
    );
    const viewerResponse = await fetch(`${authBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "viewer@example.com",
        password: "password123",
      }),
    });
    const viewerCookie = sessionCookie(viewerResponse.headers);
    const viewerList = await api(
      "/api/recipes",
      { headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(viewerList.status, 200);
    const viewerCreate = await api(
      "/api/recipes",
      {
        method: "POST",
        headers: { cookie: viewerCookie },
        body: JSON.stringify({ ...recipe, id: "viewer-recipe" }),
      },
      authBase,
    );
    assert.equal(viewerCreate.status, 403);
    // 🕘 版履歴の閲覧は viewer も可、復元は不可。
    const viewerVersions = await api(
      "/api/recipes/rbac-recipe/versions",
      { headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(viewerVersions.status, 200);
    assert.equal(viewerVersions.body.currentVersion, 2);
    const viewerRestore = await api(
      "/api/recipes/rbac-recipe/versions/1/restore",
      { method: "POST", headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(viewerRestore.status, 403);
    assert.equal(viewerRestore.body.error.code, "FORBIDDEN");
    const viewerRuns = await api(
      "/api/runs",
      { headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(viewerRuns.status, 200);
    // 📤 書き出しは閲覧と同じく viewer も可、取り込みは保存と同じく不可。
    const viewerExport = await api(
      "/api/recipes/rbac-recipe/export",
      { headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(viewerExport.status, 200);
    assert.equal(viewerExport.body.kind, "mojule.recipe");
    const viewerImport = await api(
      "/api/recipes/import",
      {
        method: "POST",
        headers: { cookie: viewerCookie },
        body: JSON.stringify(viewerExport.body),
      },
      authBase,
    );
    assert.equal(viewerImport.status, 403);
    assert.equal(viewerImport.body.error.code, "FORBIDDEN");
  });

  it("オーナー自身のロール変更は拒否され、ロールは変わらない", async () => {
    const demote = await api(
      `/api/workspace/members/${ownerId}`,
      {
        method: "PATCH",
        headers: { cookie: ownerCookie },
        body: JSON.stringify({ role: "viewer" }),
      },
      authBase,
    );
    assert.equal(demote.status, 400);
    assert.equal(demote.body.error.code, "OWNER_ROLE_CANNOT_CHANGE");
    const members = await api(
      "/api/workspace/members",
      { headers: { cookie: ownerCookie } },
      authBase,
    );
    const owner = members.body.members.find((member) => member.id === ownerId);
    assert.equal(owner.role, "owner");
  });

  it("招待メンバーのワークスペース名は保存済みの実名で返る", async () => {
    const viewerResponse = await fetch(`${authBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "viewer@example.com",
        password: "password123",
      }),
    });
    const viewerCookie = sessionCookie(viewerResponse.headers);
    const workspace = await api(
      "/api/workspace",
      { headers: { cookie: viewerCookie } },
      authBase,
    );
    assert.equal(workspace.status, 200);
    assert.equal(workspace.body.workspace.name, "Workspace Owner workspace");
  });

  it("Webhook トリガーは owner のみ発行でき、実行はトークンで認可される", async () => {
    // 🚫 未認証では管理系に触れない（/api/recipes 配下のゲート）。
    const unauthenticated = await api(
      "/api/recipes/rbac-recipe/triggers",
      { method: "POST", body: JSON.stringify({ name: "未認証" }) },
      authBase,
    );
    assert.equal(unauthenticated.status, 401);
    // 🚫 viewer は発行できない（資格情報の発行は owner のみ）。
    const viewerResponse = await fetch(`${authBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "viewer@example.com",
        password: "password123",
      }),
    });
    const viewerCookie = sessionCookie(viewerResponse.headers);
    const viewerIssue = await api(
      "/api/recipes/rbac-recipe/triggers",
      {
        method: "POST",
        headers: { cookie: viewerCookie },
        body: JSON.stringify({ name: "viewer 発行" }),
      },
      authBase,
    );
    assert.equal(viewerIssue.status, 403);
    // ✅ owner は発行でき、ログインなしでもトークンだけで実行できる。
    const issued = await api(
      "/api/recipes/rbac-recipe/triggers",
      {
        method: "POST",
        headers: { cookie: ownerCookie },
        body: JSON.stringify({ name: "外部連携" }),
      },
      authBase,
    );
    assert.equal(issued.status, 201);
    const run = await api(
      issued.body.path,
      {
        method: "POST",
        headers: { authorization: `Bearer ${issued.body.token}` },
        body: JSON.stringify({ message: "トークン実行" }),
      },
      authBase,
    );
    assert.equal(run.status, 200);
    const noToken = await api(
      issued.body.path,
      { method: "POST", body: JSON.stringify({ message: "無認証" }) },
      authBase,
    );
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.error.code, "TRIGGER_UNAUTHORIZED");
  });

  it("定期実行スケジュールは owner のみ管理できる", async () => {
    const body = JSON.stringify({
      name: "RBAC 確認",
      message: "定期実行",
      intervalMinutes: 60,
      enabled: false,
    });
    // 🚫 未認証では管理系に触れない（/api/recipes 配下のゲート）。
    const unauthenticated = await api(
      "/api/recipes/rbac-recipe/schedules",
      { method: "POST", body },
      authBase,
    );
    assert.equal(unauthenticated.status, 401);
    // 🚫 viewer は登録できない（勝手な定期実行の防止）。
    const viewerResponse = await fetch(`${authBase}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "viewer@example.com",
        password: "password123",
      }),
    });
    const viewerCookie = sessionCookie(viewerResponse.headers);
    const viewerCreate = await api(
      "/api/recipes/rbac-recipe/schedules",
      { method: "POST", headers: { cookie: viewerCookie }, body },
      authBase,
    );
    assert.equal(viewerCreate.status, 403);
    // ✅ owner は登録・一覧・削除できる。
    const created = await api(
      "/api/recipes/rbac-recipe/schedules",
      { method: "POST", headers: { cookie: ownerCookie }, body },
      authBase,
    );
    assert.equal(created.status, 201);
    const listed = await api(
      "/api/recipes/rbac-recipe/schedules",
      { headers: { cookie: ownerCookie } },
      authBase,
    );
    assert.equal(listed.status, 200);
    assert.equal(listed.body.schedules.length, 1);
    const deleted = await api(
      `/api/recipes/rbac-recipe/schedules/${created.body.schedule.id}`,
      { method: "DELETE", headers: { cookie: ownerCookie } },
      authBase,
    );
    assert.equal(deleted.status, 200);
  });

  it("API キーはハッシュのみ保存され、Bearer で使えて失効できる", async () => {
    const created = await api(
      "/api/workspace/api-keys",
      {
        method: "POST",
        headers: { cookie: ownerCookie },
        body: JSON.stringify({ name: "ci key" }),
      },
      authBase,
    );
    assert.equal(created.status, 201);
    assert.match(created.body.token, /^mj_/);
    assert.equal(created.body.key.token, undefined);
    const authorized = await api(
      "/api/workspace",
      { headers: { authorization: `Bearer ${created.body.token}` } },
      authBase,
    );
    assert.equal(authorized.status, 200);
    const revoked = await api(
      `/api/workspace/api-keys/${created.body.key.id}`,
      { method: "DELETE", headers: { cookie: ownerCookie } },
      authBase,
    );
    assert.equal(revoked.status, 200);
    const rejected = await api(
      "/api/workspace",
      { headers: { authorization: `Bearer ${created.body.token}` } },
      authBase,
    );
    assert.equal(rejected.status, 401);
  });
});
