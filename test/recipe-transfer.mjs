// 📤 レシピ単体の書き出し／取り込みのテスト
// 版履歴・タグ・お気に入りが保たれること、トリガー・スケジュールと
// 秘密情報が含まれないこと、ID 衝突時に上書きせず改名されること、
// 不正形式が拒否されることを固定する。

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
  return { status: response.status, body, headers: response.headers, text };
}
const recipe = {
  id: "transfer-recipe",
  name: "Transfer recipe",
  description: "単体書き出しテスト用",
  tags: ["transfer", "共有"],
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

describe("レシピ単体の書き出し／取り込み", () => {
  const ctx = {};

  it("書き出しに版履歴・タグ・お気に入りが含まれ、秘密情報は含まれない", async () => {
    const saved = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(saved.status, 201);
    const updated = await api("/api/recipes/transfer-recipe", {
      method: "PUT",
      body: JSON.stringify({ ...recipe, name: "Transfer recipe v2" }),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.recipe.version, 2);
    const pinned = await api("/api/recipes/transfer-recipe/pin", {
      method: "PUT",
      body: JSON.stringify({ pinned: true }),
    });
    assert.equal(pinned.status, 200);
    // 🔐 トリガーとスケジュールを付けておき、書き出しへ混入しないことを確認する。
    const trigger = await api("/api/recipes/transfer-recipe/triggers", {
      method: "POST",
      body: JSON.stringify({ name: "書き出し確認" }),
    });
    assert.equal(trigger.status, 201);
    ctx.triggerToken = trigger.body.token;
    const schedule = await api("/api/recipes/transfer-recipe/schedules", {
      method: "POST",
      body: JSON.stringify({
        name: "書き出し確認",
        message: "定期実行",
        intervalMinutes: 60,
        enabled: false,
      }),
    });
    assert.equal(schedule.status, 201);

    const exported = await api("/api/recipes/transfer-recipe/export");
    assert.equal(exported.status, 200);
    assert.match(
      exported.headers.get("content-disposition") || "",
      /mojule-recipe-transfer-recipe\.json/,
    );
    assert.equal(exported.body.schemaVersion, 1);
    assert.equal(exported.body.kind, "mojule.recipe");
    assert.equal(exported.body.recipe.id, "transfer-recipe");
    assert.equal(exported.body.recipe.version, 2);
    assert.deepEqual(exported.body.recipe.tags, ["transfer", "共有"]);
    assert.equal(exported.body.recipe.pinned, true);
    assert.equal(exported.body.recipe.history.length, 2);
    assert.deepEqual(exported.body.excluded, ["webhookTriggers", "schedules"]);
    for (const secret of [ctx.triggerToken, "tokenHash", "passwordHash"])
      assert.ok(!exported.text.includes(secret), `含まれないこと: ${secret}`);
    ctx.exported = exported.body;

    const missing = await api("/api/recipes/missing-recipe/export");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "RECIPE_NOT_FOUND");
  });

  it("ID 衝突時は上書きせず新しい ID で取り込まれ、履歴の ID もそろう", async () => {
    const imported = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(ctx.exported),
    });
    assert.equal(imported.status, 201);
    assert.equal(imported.body.sourceId, "transfer-recipe");
    assert.equal(imported.body.renamed, true);
    assert.equal(imported.body.recipe.id, "transfer-recipe-import");
    assert.equal(imported.body.recipe.version, 2);
    assert.equal(imported.body.recipe.pinned, true);
    assert.deepEqual(imported.body.recipe.tags, ["transfer", "共有"]);

    // 📌 元レシピは上書きされていない。
    const original = await api("/api/recipes/transfer-recipe");
    assert.equal(original.body.recipe.name, "Transfer recipe v2");
    assert.equal(original.body.recipe.version, 2);
    // 🕘 版履歴も新しい ID で引き継がれる。
    const versions = await api(
      "/api/recipes/transfer-recipe-import/versions",
    );
    assert.equal(versions.status, 200);
    assert.equal(versions.body.currentVersion, 2);
    assert.equal(versions.body.versions.length, 2);
    for (const entry of versions.body.versions)
      assert.equal(entry.recipe.id, "transfer-recipe-import");
    // 🪝 トリガーとスケジュールは取り込み先へ付かない。
    const triggers = await api(
      "/api/recipes/transfer-recipe-import/triggers",
    );
    assert.deepEqual(triggers.body.triggers, []);
    const schedules = await api(
      "/api/recipes/transfer-recipe-import/schedules",
    );
    assert.deepEqual(schedules.body.schedules, []);

    // 📌 繰り返し取り込んでも連番で一意化される。
    const again = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(ctx.exported),
    });
    assert.equal(again.status, 201);
    assert.equal(again.body.recipe.id, "transfer-recipe-import-2");
  });

  it("ID が空いていれば元の ID・版のまま取り込まれる", async () => {
    const fresh = structuredClone(ctx.exported);
    fresh.recipe.id = "transfer-fresh";
    for (const entry of fresh.recipe.history)
      entry.recipe.id = "transfer-fresh";
    const imported = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(fresh),
    });
    assert.equal(imported.status, 201);
    assert.equal(imported.body.renamed, false);
    assert.equal(imported.body.recipe.id, "transfer-fresh");
    assert.equal(imported.body.recipe.version, 2);
  });

  it("不正な形式・未知フィールド・履歴の不整合は 400、接続不正は 422 になる", async () => {
    const wrongKind = structuredClone(ctx.exported);
    wrongKind.kind = "mojule.workspace";
    const rejectedKind = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(wrongKind),
    });
    assert.equal(rejectedKind.status, 400);
    assert.equal(rejectedKind.body.error.code, "INVALID_RECIPE_EXPORT");

    const withSecret = structuredClone(ctx.exported);
    withSecret.recipe.tokenHash = "should-not-import";
    const rejectedSecret = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(withSecret),
    });
    assert.equal(rejectedSecret.status, 400);

    const mismatchedHistory = structuredClone(ctx.exported);
    mismatchedHistory.recipe.history[0].recipe.id = "other-recipe";
    const rejectedHistory = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(mismatchedHistory),
    });
    assert.equal(rejectedHistory.status, 400);

    const broken = structuredClone(ctx.exported);
    broken.recipe.id = "transfer-broken";
    broken.recipe.nodes = [{ id: "n1", moduleId: "nope.module" }];
    broken.recipe.history = [];
    const rejectedConnections = await api("/api/recipes/import", {
      method: "POST",
      body: JSON.stringify(broken),
    });
    assert.equal(rejectedConnections.status, 422);
    assert.equal(
      rejectedConnections.body.error.code,
      "INVALID_RECIPE_CONNECTIONS",
    );
    const notSaved = await api("/api/recipes/transfer-broken");
    assert.equal(notSaved.status, 404);
  });
});
