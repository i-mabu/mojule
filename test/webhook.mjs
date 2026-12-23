// 🪝 Webhook トリガーテスト
// 発行・一覧・失効と、トークンによる実行・拒否・履歴記録を固定する。
// 実接続はせず、スモークサーバー（デモモード）だけを使う。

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
  return { status: response.status, body };
}

const recipe = {
  id: "webhook-recipe",
  name: "Webhook recipe",
  description: "Webhook トリガーテスト用",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

describe("Webhook トリガー", () => {
  it("発行・実行・履歴・失効が一通り動く", async () => {
    const saved = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(saved.status, 201);

    const issued = await api(`/api/recipes/${recipe.id}/triggers`, {
      method: "POST",
      body: JSON.stringify({ name: "外部連携" }),
    });
    assert.equal(issued.status, 201);
    assert.match(issued.body.token, /^wh_/);
    assert.equal(issued.body.path, `/api/webhooks/${issued.body.trigger.id}/run`);
    const { token } = issued.body;
    const triggerId = issued.body.trigger.id;

    // 📋 一覧には生トークンもハッシュも含まれない。
    const listed = await api(`/api/recipes/${recipe.id}/triggers`);
    assert.equal(listed.status, 200);
    assert.equal(listed.body.triggers.length, 1);
    assert.equal(listed.body.triggers[0].token, undefined);
    assert.equal(listed.body.triggers[0].tokenHash, undefined);
    assert.ok(!JSON.stringify(listed.body).includes(token));

    // ▶️ { message } 形式で実行できる。
    const run = await api(issued.body.path, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: "Webhook からの質問" }),
    });
    assert.equal(run.status, 200);
    assert.ok(run.body.runId);

    // 📨 message の無い任意 JSON はペイロード全体が入力になる。
    const payloadRun = await api(issued.body.path, {
      method: "POST",
      headers: { "x-mojule-trigger-token": token },
      body: JSON.stringify({ event: "push", count: 3 }),
    });
    assert.equal(payloadRun.status, 200);

    // 📜 履歴にトリガー経由であることが残る。
    const history = await api(`/api/runs?recipeId=${recipe.id}`);
    const webhookRuns = history.body.runs.filter(
      (record) => record.source === "webhook",
    );
    assert.equal(webhookRuns.length, 2);
    assert.ok(webhookRuns.every((record) => record.triggerId === triggerId));
    assert.ok(
      webhookRuns.some((record) => record.message.includes('"event":"push"')),
    );

    // 🚫 失効後は同じトークンで実行できない。
    const revoked = await api(
      `/api/recipes/${recipe.id}/triggers/${triggerId}`,
      { method: "DELETE" },
    );
    assert.equal(revoked.status, 200);
    assert.ok(revoked.body.trigger.revokedAt);
    const afterRevoke = await api(issued.body.path, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: "失効後" }),
    });
    assert.equal(afterRevoke.status, 401);
    assert.equal(afterRevoke.body.error.code, "TRIGGER_UNAUTHORIZED");
  });

  it("トークンなし・誤り・未知 ID は同じ 401 で拒否される", async () => {
    const issued = await api(`/api/recipes/${recipe.id}/triggers`, {
      method: "POST",
      body: JSON.stringify({ name: "拒否確認" }),
    });
    assert.equal(issued.status, 201);
    for (const [pathname, headers] of [
      [issued.body.path, {}],
      [issued.body.path, { authorization: "Bearer wh_wrong-token" }],
      [
        "/api/webhooks/unknown-trigger/run",
        { authorization: `Bearer ${issued.body.token}` },
      ],
    ]) {
      const result = await api(pathname, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: "拒否されるはず" }),
      });
      assert.equal(result.status, 401, pathname);
      assert.equal(result.body.error.code, "TRIGGER_UNAUTHORIZED");
    }
    // 🧹 後片付けとして失効しておく。
    await api(
      `/api/recipes/${recipe.id}/triggers/${issued.body.trigger.id}`,
      { method: "DELETE" },
    );
  });

  it("空ボディと上限超過は 400、存在しないレシピへの発行は 404", async () => {
    const issued = await api(`/api/recipes/${recipe.id}/triggers`, {
      method: "POST",
      body: JSON.stringify({ name: "入力確認" }),
    });
    const headers = { authorization: `Bearer ${issued.body.token}` };
    const empty = await api(issued.body.path, {
      method: "POST",
      headers,
      body: JSON.stringify({}),
    });
    assert.equal(empty.status, 400);
    const oversized = await api(issued.body.path, {
      method: "POST",
      headers,
      body: JSON.stringify({ message: "あ".repeat(12001) }),
    });
    assert.equal(oversized.status, 400);
    const missing = await api("/api/recipes/no-such-recipe/triggers", {
      method: "POST",
      body: JSON.stringify({ name: "宛先なし" }),
    });
    assert.equal(missing.status, 404);
    await api(
      `/api/recipes/${recipe.id}/triggers/${issued.body.trigger.id}`,
      { method: "DELETE" },
    );
  });

  it("レシピ削除でトリガーも消え、作り直しても旧トークンは使えない", async () => {
    const issued = await api(`/api/recipes/${recipe.id}/triggers`, {
      method: "POST",
      body: JSON.stringify({ name: "削除確認" }),
    });
    assert.equal(issued.status, 201);
    const deleted = await api(`/api/recipes/${recipe.id}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 204);
    const recreated = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(recreated.status, 201);
    const listed = await api(`/api/recipes/${recipe.id}/triggers`);
    assert.equal(listed.body.triggers.length, 0);
    const run = await api(issued.body.path, {
      method: "POST",
      headers: { authorization: `Bearer ${issued.body.token}` },
      body: JSON.stringify({ message: "復活しないはず" }),
    });
    assert.equal(run.status, 401);
  });
});
