// 🕘 レシピのバージョン履歴と復元のテスト
// 保存のたびに版が進むこと、復元が新しい版として記録されること、
// 保持上限で古い版が捨てられること、実行履歴に版が残ることを固定する。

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
    description: "版履歴テスト用",
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "respond", moduleId: "ai.respond" },
      { id: "out", moduleId: "output.markdown" },
    ],
  };
}

describe("レシピのバージョン履歴", () => {
  it("保存のたびに版が進み、履歴が新しい順に返る", async () => {
    const created = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("version-recipe", "Version recipe")),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.recipe.version, 1);
    assert.equal(created.body.recipe.history, undefined);

    const updated = await api("/api/recipes/version-recipe", {
      method: "PUT",
      body: JSON.stringify(recipe("version-recipe", "Version recipe v2")),
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.recipe.version, 2);

    const history = await api("/api/recipes/version-recipe/versions");
    assert.equal(history.status, 200);
    assert.equal(history.body.recipeId, "version-recipe");
    assert.equal(history.body.currentVersion, 2);
    assert.deepEqual(
      history.body.versions.map((entry) => entry.version),
      [2, 1],
    );
    assert.equal(history.body.versions[0].source, "save");
    assert.equal(history.body.versions[0].recipe.name, "Version recipe v2");
    assert.equal(history.body.versions[1].recipe.name, "Version recipe");
  });

  it("復元は新しい版として記録され、履歴は消えない", async () => {
    const restored = await api(
      "/api/recipes/version-recipe/versions/1/restore",
      { method: "POST" },
    );
    assert.equal(restored.status, 200);
    assert.equal(restored.body.recipe.version, 3);
    assert.equal(restored.body.recipe.name, "Version recipe");

    const history = await api("/api/recipes/version-recipe/versions");
    assert.equal(history.body.currentVersion, 3);
    assert.deepEqual(
      history.body.versions.map((entry) => entry.version),
      [3, 2, 1],
    );
    assert.equal(history.body.versions[0].source, "restore");
    assert.equal(history.body.versions[0].restoredFromVersion, 1);
    // 📌 復元前の版（v2）も履歴に残っていること。
    assert.equal(history.body.versions[1].recipe.name, "Version recipe v2");
  });

  it("保存済みレシピの実行は履歴に版が残る", async () => {
    const run = await api("/api/recipes/version-recipe/run", {
      method: "POST",
      body: JSON.stringify({ message: "版履歴テスト実行" }),
    });
    assert.equal(run.status, 200);
    assert.equal(run.body.recipeVersion, 3);

    const history = await api("/api/runs?recipeId=version-recipe");
    assert.equal(history.status, 200);
    assert.equal(history.body.runs[0].recipeVersion, 3);

    const csv = await fetch(
      `${base}/api/runs/export?format=csv&recipeId=version-recipe`,
    );
    const text = await csv.text();
    assert.match(text.split("\r\n")[0], /recipeVersion/);
    assert.match(text, /"version-recipe","3"/);
  });

  it("保持上限を超えた古い版は捨てられ、復元は 404 になる", async () => {
    await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("version-cap-recipe", "Cap recipe")),
    });
    for (let index = 2; index <= 25; index += 1) {
      const saved = await api("/api/recipes/version-cap-recipe", {
        method: "PUT",
        body: JSON.stringify(
          recipe("version-cap-recipe", `Cap recipe v${index}`),
        ),
      });
      assert.equal(saved.body.recipe.version, index);
    }
    const history = await api("/api/recipes/version-cap-recipe/versions");
    assert.equal(history.body.currentVersion, 25);
    assert.equal(history.body.versions.length, 20);
    assert.equal(history.body.versions[0].version, 25);
    assert.equal(history.body.versions.at(-1).version, 6);

    const pruned = await api(
      "/api/recipes/version-cap-recipe/versions/1/restore",
      { method: "POST" },
    );
    assert.equal(pruned.status, 404);
    assert.equal(pruned.body.error.code, "RECIPE_VERSION_NOT_FOUND");
  });

  it("存在しないレシピ・不正な版番号はエラーになる", async () => {
    const missing = await api("/api/recipes/missing-recipe/versions");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "RECIPE_NOT_FOUND");

    const missingRestore = await api(
      "/api/recipes/missing-recipe/versions/1/restore",
      { method: "POST" },
    );
    assert.equal(missingRestore.status, 404);
    assert.equal(missingRestore.body.error.code, "RECIPE_NOT_FOUND");

    for (const version of ["0", "-1", "abc", "1.5"]) {
      const invalid = await api(
        `/api/recipes/version-recipe/versions/${version}/restore`,
        { method: "POST" },
      );
      assert.equal(invalid.status, 400, version);
    }
  });
});
