// 📄 レシピ複製のテスト
// 新しい ID・第 1 版で始まること、タグを引き継ぐこと、版履歴・
// Webhook トリガー・スケジュールを引き継がないこと、名前と ID が
// 一意化されることを固定する。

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
function recipe(id, name) {
  return {
    id,
    name,
    description: "複製テスト用",
    tags: ["複製", "copy-test"],
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "respond", moduleId: "ai.respond" },
      { id: "out", moduleId: "output.markdown" },
    ],
  };
}

describe("レシピの複製", () => {
  it("新しい ID・第 1 版で複製され、タグと内容を引き継ぐ", async () => {
    const created = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("duplicate-source", "Duplicate source")),
    });
    assert.equal(created.status, 201);
    // 🕘 元を第 2 版まで進め、版履歴を引き継がないことを確かめる。
    const updated = await api("/api/recipes/duplicate-source", {
      method: "PUT",
      body: JSON.stringify(recipe("duplicate-source", "Duplicate source")),
    });
    assert.equal(updated.body.recipe.version, 2);

    const duplicated = await api("/api/recipes/duplicate-source/duplicate", {
      method: "POST",
      body: "{}",
    });
    assert.equal(duplicated.status, 201);
    const copy = duplicated.body.recipe;
    assert.equal(copy.id, "duplicate-source-copy");
    assert.equal(copy.name, "Duplicate source のコピー");
    assert.equal(copy.version, 1);
    assert.equal(copy.description, "複製テスト用");
    assert.deepEqual(copy.tags, ["複製", "copy-test"]);
    assert.deepEqual(copy.nodes, created.body.recipe.nodes);
    assert.equal(copy.history, undefined);

    const history = await api(`/api/recipes/${copy.id}/versions`);
    assert.equal(history.body.currentVersion, 1);
    assert.deepEqual(
      history.body.versions.map((entry) => entry.version),
      [1],
    );
    assert.equal(history.body.versions[0].recipe.id, copy.id);
  });

  it("トリガーとスケジュールは引き継がない", async () => {
    const trigger = await api("/api/recipes/duplicate-source/triggers", {
      method: "POST",
      body: JSON.stringify({ name: "複製テスト" }),
    });
    assert.equal(trigger.status, 201);
    const schedule = await api("/api/recipes/duplicate-source/schedules", {
      method: "POST",
      body: JSON.stringify({
        name: "複製テスト",
        message: "複製テスト定期実行",
        intervalMinutes: 60,
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
    assert.equal(schedule.status, 201);

    const copyTriggers = await api(
      "/api/recipes/duplicate-source-copy/triggers",
    );
    assert.equal(copyTriggers.status, 200);
    assert.deepEqual(copyTriggers.body.triggers, []);
    const copySchedules = await api(
      "/api/recipes/duplicate-source-copy/schedules",
    );
    assert.equal(copySchedules.status, 200);
    assert.deepEqual(copySchedules.body.schedules, []);
  });

  it("繰り返し複製しても ID と名前が一意化される", async () => {
    const second = await api("/api/recipes/duplicate-source/duplicate", {
      method: "POST",
      body: "{}",
    });
    assert.equal(second.status, 201);
    assert.equal(second.body.recipe.id, "duplicate-source-copy-2");
    assert.equal(second.body.recipe.name, "Duplicate source のコピー 2");
  });

  it("名前を指定でき、複製先の変更は元に影響しない", async () => {
    const named = await api("/api/recipes/duplicate-source/duplicate", {
      method: "POST",
      body: JSON.stringify({ name: "名前つき複製" }),
    });
    assert.equal(named.status, 201);
    assert.equal(named.body.recipe.name, "名前つき複製");

    const changed = await api(`/api/recipes/${named.body.recipe.id}`, {
      method: "PUT",
      body: JSON.stringify({
        ...recipe(named.body.recipe.id, "名前つき複製 v2"),
        tags: [],
      }),
    });
    assert.equal(changed.status, 200);
    const source = await api("/api/recipes/duplicate-source");
    assert.equal(source.body.recipe.name, "Duplicate source");
    assert.deepEqual(source.body.recipe.tags, ["複製", "copy-test"]);
  });

  it("存在しないレシピは 404、不正な名前は 400", async () => {
    const missing = await api("/api/recipes/duplicate-missing/duplicate", {
      method: "POST",
      body: "{}",
    });
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "RECIPE_NOT_FOUND");

    const invalid = await api("/api/recipes/duplicate-source/duplicate", {
      method: "POST",
      body: JSON.stringify({ name: "  " }),
    });
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/recipes/duplicate-source/duplicate", {
      method: "POST",
      body: JSON.stringify({ id: "hijack" }),
    });
    assert.equal(unknown.status, 400);
  });
});
