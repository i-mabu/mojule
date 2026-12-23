// 🧪 スモークテスト
// 起動中のサーバーに対して主要 API の正常系と代表的な異常系を通し、
// 応答の形（契約）が崩れていないことを確認する。

import assert from "node:assert/strict";
import { describe, it } from "node:test";

const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210";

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
const summarizeRecipe = {
  id: "summarize-flow",
  name: "Summarize flow",
  description: "要約の確認用レシピ",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "sum", moduleId: "text.summarize" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

describe("smoke", () => {
  it("デモモードの /api/ask が契約どおりの形で答える", async () => {
    const { status, body } = await api("/api/ask", {
      method: "POST",
      body: JSON.stringify({ message: "mojuleagentとは何ですか" }),
    });
    assert.equal(status, 200);
    assert.equal(body.mode, "demo");
    assert.ok(body.answer.includes("mojuleagentとは何ですか"));
    assert.equal(typeof body.runId, "string");
    assert.ok(Array.isArray(body.steps));
  });

  it("実行履歴の詳細にステップの入出力が含まれる", async () => {
    const list = await api("/api/runs");
    assert.equal(list.status, 200);
    assert.ok(list.body.runs.length > 0);
    const detail = await api(`/api/runs/${list.body.runs[0].id}`);
    assert.equal(detail.status, 200);
    const step = detail.body.run.result.steps[0];
    assert.ok(step.input && typeof step.input === "object");
    assert.ok(step.output && typeof step.output === "object");
  });

  it("/api/modules がレジストリ順のモジュールと標準レシピを返す", async () => {
    const { status, body } = await api("/api/modules");
    assert.equal(status, 200);
    assert.deepEqual(
      body.modules.map((module) => module.id),
      [
        "input.message",
        "text.context",
        "ai.respond",
        "output.markdown",
        "text.summarize",
        "text.keyword-extract",
        "knowledge.glossary",
        "control.branch",
        "knowledge.fetch",
      ],
    );
    assert.equal(body.recipe.nodes.length, 3);
  });

  it("空の実行リクエストは INVALID_REQUEST で拒否される", async () => {
    const { status, body } = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "" }),
    });
    assert.equal(status, 400);
    assert.equal(body.error.code, "INVALID_REQUEST");
    assert.equal(typeof body.requestId, "string");
  });

  it("マーケットプレイス検索が該当モジュールを先頭に返す", async () => {
    const { status, body } = await api("/api/marketplace?q=context");
    assert.equal(status, 200);
    assert.equal(body.modules[0].id, "text.context");
    assert.equal(body.modules[0].license, "MIT");
    assert.equal(body.modules[0].source, "bundled");
    assert.equal(body.modules[0].available, true);
    assert.equal(body.catalog.external, "disabled");
  });

  it("要約レシピが先頭の文から始まる結果を返す", async () => {
    const { status, body } = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({
        message: "first sentence. second sentence. third sentence.",
        recipe: summarizeRecipe,
      }),
    });
    assert.equal(status, 200);
    assert.ok(body.output.markdown.startsWith("first sentence"));
  });

  it("レシピの保存・一覧・実行・削除ができる", async () => {
    const recipe = {
      id: "smoke-recipe",
      name: "Smoke recipe",
      description: "スモークテスト用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "respond", moduleId: "ai.respond" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const saved = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(saved.status, 201);
    const list = await api("/api/recipes");
    assert.ok(list.body.recipes.some((item) => item.id === "smoke-recipe"));
    const run = await api("/api/recipes/smoke-recipe/run", {
      method: "POST",
      body: JSON.stringify({ message: "保存したレシピを実行" }),
    });
    assert.equal(run.status, 200);
    assert.equal(typeof run.body.runId, "string");
    const removed = await api("/api/recipes/smoke-recipe", {
      method: "DELETE",
    });
    assert.equal(removed.status, 204);
    const missing = await api("/api/recipes/smoke-recipe");
    assert.equal(missing.status, 404);
  });

  it("接続検証で不足ポートが 422 と issue で返る", async () => {
    const { status, body } = await api("/api/recipes/validate", {
      method: "POST",
      body: JSON.stringify({
        id: "broken-flow",
        name: "Broken flow",
        description: "接続不足の確認用",
        nodes: [
          { id: "out", moduleId: "output.markdown" },
          { id: "respond", moduleId: "ai.respond" },
        ],
      }),
    });
    assert.equal(status, 422);
    assert.equal(body.valid, false);
    assert.ok(
      body.issues.some((issue) => /missing input port/.test(issue)),
    );
  });

  it("非同期ジョブが完了し result.runId を持つ", async () => {
    const created = await api("/api/jobs", {
      method: "POST",
      body: JSON.stringify({ message: "ジョブで実行する" }),
    });
    assert.equal(created.status, 202);
    const id = created.body.job.id;
    let job = created.body.job;
    for (let attempt = 0; attempt < 50 && job.status !== "completed"; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const current = await api(`/api/jobs/${id}`);
      job = current.body.job;
    }
    assert.equal(job.status, "completed");
    assert.equal(typeof job.result.runId, "string");
  });

  it("登録するとオーナーとしてワークスペースへ入り、ログアウトできる", async () => {
    const response = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "smoke-owner@example.com",
        password: "password123",
        name: "Smoke Owner",
      }),
    });
    assert.equal(response.status, 201);
    const cookie = sessionCookie(response);
    const workspace = await api("/api/workspace", { headers: { cookie } });
    assert.equal(workspace.status, 200);
    assert.equal(workspace.body.user.role, "owner");
    const logout = await api("/api/auth/logout", {
      method: "POST",
      headers: { cookie },
    });
    assert.equal(logout.status, 204);
  });

  it("招待を受けるとメンバーになり、ロールを変更できる", async () => {
    const ownerResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "invite-owner@example.com",
        password: "password123",
        name: "Invite Owner",
      }),
    });
    const ownerCookie = sessionCookie(ownerResponse);
    const invitation = await api("/api/workspace/invitations", {
      method: "POST",
      headers: { cookie: ownerCookie },
      body: JSON.stringify({
        email: "invited@example.com",
        name: "Invited Member",
        role: "editor",
      }),
    });
    assert.equal(invitation.status, 201);
    assert.equal(typeof invitation.body.invitation.token, "string");
    // 📧 既定はメール配信無効で、外部へ送信しない。
    assert.equal(invitation.body.mail.status, "disabled");
    const accepted = await api("/api/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({
        token: invitation.body.invitation.token,
        password: "password456",
      }),
    });
    assert.equal(accepted.status, 201);
    const memberId = accepted.body.user.id;
    const updated = await api(`/api/workspace/members/${memberId}`, {
      method: "PATCH",
      headers: { cookie: ownerCookie },
      body: JSON.stringify({ role: "viewer" }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.member.role, "viewer");
  });

  it("API キーを発行すると Bearer で使え、失効すると拒否される", async () => {
    const ownerResponse = await fetch(`${base}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "apikey-owner@example.com",
        password: "password123",
        name: "ApiKey Owner",
      }),
    });
    const ownerCookie = sessionCookie(ownerResponse);
    const created = await api("/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie: ownerCookie },
      body: JSON.stringify({ name: "smoke key" }),
    });
    assert.equal(created.status, 201);
    assert.match(created.body.token, /^mj_/);
    const authorized = await api("/api/workspace", {
      headers: { authorization: `Bearer ${created.body.token}` },
    });
    assert.equal(authorized.status, 200);
    const revoked = await api(
      `/api/workspace/api-keys/${created.body.key.id}`,
      { method: "DELETE", headers: { cookie: ownerCookie } },
    );
    assert.equal(revoked.status, 200);
    const rejected = await api("/api/workspace", {
      headers: { authorization: `Bearer ${created.body.token}` },
    });
    assert.equal(rejected.status, 401);
  });

  it("壊れた JSON は 400 INVALID_REQUEST になる", async () => {
    const response = await fetch(`${base}/api/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not-json",
    });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error.code, "INVALID_REQUEST");
  });

  it("未知モジュールを含むレシピは 400 INVALID_RECIPE になる", async () => {
    const { status, body } = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({
        message: "x",
        recipe: {
          id: "bad-module",
          name: "Bad module",
          description: "未知モジュールの確認用",
          nodes: [{ id: "n1", moduleId: "nope.module" }],
        },
      }),
    });
    assert.equal(status, 400);
    assert.equal(body.error.code, "INVALID_RECIPE");
  });

  it("未知の /api ルートは JSON の 404 NOT_FOUND になる", async () => {
    const { status, body } = await api("/api/does-not-exist");
    assert.equal(status, 404);
    assert.equal(body.error.code, "NOT_FOUND");
    assert.equal(typeof body.requestId, "string");
  });

  it("不正なレシピ ID の保存は 400 INVALID_RECIPE になる", async () => {
    const { status, body } = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify({
        id: "Bad ID!",
        name: "Bad id",
        nodes: [{ id: "in", moduleId: "input.message" }],
      }),
    });
    assert.equal(status, 400);
    assert.equal(body.error.code, "INVALID_RECIPE");
  });

  it("要約は句読点を保って先頭 2 文に切り詰める", async () => {
    const { status, body } = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({
        message: "first sentence. second sentence. third sentence.",
        recipe: summarizeRecipe,
      }),
    });
    assert.equal(status, 200);
    assert.equal(body.output.markdown, "first sentence. second sentence.");
  });

  it("条件分岐が真/偽で後段へ流すテキストを切り替える", async () => {
    const recipe = {
      id: "branch-flow",
      name: "Branch flow",
      description: "条件分岐の確認用レシピ",
      nodes: [
        { id: "in", moduleId: "input.message" },
        {
          id: "branch",
          moduleId: "control.branch",
          config: {
            operator: "contains",
            value: "質問",
            whenTrue: "質問です: {text}",
            whenFalse: "通常です: {text}",
          },
        },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const matched = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "これは質問です", recipe }),
    });
    assert.equal(matched.status, 200);
    assert.equal(matched.body.output.markdown, "質問です: これは質問です");
    const branchStep = matched.body.steps.find(
      (step) => step.moduleId === "control.branch",
    );
    assert.equal(branchStep.output.branch, "true");
    assert.equal(branchStep.output.matched, true);
    const unmatched = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "ただの文です", recipe }),
    });
    assert.equal(unmatched.status, 200);
    assert.equal(unmatched.body.output.markdown, "通常です: ただの文です");
  });

  it("条件分岐の不正な演算子は検証で弾かれる", async () => {
    const { status, body } = await api("/api/recipes/validate", {
      method: "POST",
      body: JSON.stringify({
        id: "bad-branch",
        name: "Bad branch",
        description: "不正な演算子の確認用",
        nodes: [
          { id: "in", moduleId: "input.message" },
          {
            id: "branch",
            moduleId: "control.branch",
            config: { operator: "nope", value: "x" },
          },
        ],
      }),
    });
    assert.equal(status, 422);
    assert.ok(body.issues.some((issue) => /branch operator/.test(issue)));
  });

  it("マーケットプレイスで条件分岐が検索できる", async () => {
    const { status, body } = await api("/api/marketplace?q=branch");
    assert.equal(status, 200);
    assert.equal(body.modules[0].id, "control.branch");
    assert.equal(body.modules[0].category, "control");
  });

  it("実行履歴をキーワード・成否・期間で検索できる", async () => {
    await api("/api/run", {
      method: "POST",
      body: JSON.stringify({ message: "検索対象のユニークな文です" }),
    });
    const found = await api(
      `/api/runs?q=${encodeURIComponent("ユニークな文")}`,
    );
    assert.equal(found.status, 200);
    assert.ok(found.body.total >= 1);
    assert.ok(
      found.body.runs.every((run) => run.message.includes("ユニークな文")),
    );
    const failed = await api("/api/runs?status=failed");
    assert.ok(failed.body.runs.every((run) => run.status === "failed"));
    const future = await api(
      `/api/runs?from=${encodeURIComponent("2999-01-01T00:00:00Z")}`,
    );
    assert.equal(future.body.total, 0);
    const invalid = await api("/api/runs?status=nope");
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "INVALID_QUERY");
    const unknown = await api("/api/runs?bogus=1");
    assert.equal(unknown.status, 400);
  });

  it("失敗した実行も履歴に残り、集計とエクスポートに反映される", async () => {
    const bad = await api("/api/run", {
      method: "POST",
      body: JSON.stringify({
        message: "=数式として解釈させない",
        recipe: {
          id: "failing-flow",
          name: "Failing flow",
          description: "失敗記録の確認用",
          nodes: [{ id: "n1", moduleId: "nope.module" }],
        },
      }),
    });
    assert.equal(bad.status, 400);
    const failed = await api("/api/runs?status=failed&recipeId=failing-flow");
    assert.equal(failed.status, 200);
    assert.ok(failed.body.total >= 1);
    assert.match(failed.body.runs[0].error, /nope\.module/);

    const stats = await api("/api/runs/stats?recipeId=failing-flow");
    assert.equal(stats.status, 200);
    assert.equal(stats.body.stats[0].recipeId, "failing-flow");
    assert.ok(stats.body.stats[0].failed >= 1);
    assert.equal(stats.body.stats[0].successRate, 0);
    assert.ok(stats.body.totals.failed >= 1);

    const json = await fetch(
      `${base}/api/runs/export?format=json&recipeId=failing-flow`,
    );
    assert.equal(json.status, 200);
    assert.match(
      json.headers.get("content-disposition"),
      /attachment; filename="mojule-runs-\d{8}\.json"/,
    );
    const exported = await json.json();
    assert.ok(exported.total >= 1);
    assert.ok(
      exported.runs.every((run) => run.recipeId === "failing-flow"),
    );

    const csv = await fetch(
      `${base}/api/runs/export?format=csv&recipeId=failing-flow`,
    );
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("content-type"), /text\/csv/);
    const text = await csv.text();
    assert.ok(text.startsWith("id,createdAt,recipeId,recipeVersion,status,mode,"));
    // 📌 数式インジェクション対策で先頭の = にはクォートが付く。
    assert.ok(text.includes(`"'=数式として解釈させない"`));
  });

  it("OpenAPI 契約とドキュメントページが取得できる", async () => {
    const spec = await api("/api/openapi.json");
    assert.equal(spec.status, 200);
    assert.equal(spec.body.openapi, "3.1.0");
    assert.equal(spec.body.info.version, "1.50.0");
    const health = await api("/api/health");
    assert.equal(health.body.version, "1.50.0");
    assert.equal(health.body.fetch, "disabled");
    assert.equal(health.body.marketplaceExternal, "disabled");
    assert.equal(health.body.notify, "disabled");
    assert.equal(health.body.notifyEvents, "failed");
    assert.equal(typeof health.body.schedulesEnabled, "number");
    assert.ok(spec.body.paths["/api/jobs/{id}/events"]);
    const docs = await fetch(`${base}/api/docs`);
    assert.equal(docs.status, 200);
    assert.ok((await docs.text()).includes("mojuleagent API"));
  });
});
