// 🏷️ レシピのタグ付けと検索のテスト
// 保存時の正規化（空白除去・重複排除）・上限検証・一覧の絞り込み・
// タグ集計・版履歴への保持を固定する。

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
function recipe(id, name, tags) {
  return {
    id,
    name,
    description: "タグテスト用",
    ...(tags === undefined ? {} : { tags }),
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "respond", moduleId: "ai.respond" },
      { id: "out", moduleId: "output.markdown" },
    ],
  };
}

describe("レシピのタグ付けと検索", () => {
  it("タグは正規化されて保存され、省略時は空になる", async () => {
    const created = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("tag-recipe-a", "Tag recipe A", [" 日常 ", "daily", "DAILY"]),
      ),
    });
    assert.equal(created.status, 201);
    assert.deepEqual(created.body.recipe.tags, ["日常", "daily"]);

    const plain = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("tag-recipe-b", "Tag recipe B")),
    });
    assert.equal(plain.status, 201);
    assert.deepEqual(plain.body.recipe.tags, []);

    const other = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("tag-recipe-c", "Weekly digest", ["daily", "週次"]),
      ),
    });
    assert.equal(other.status, 201);
  });

  it("タグの件数・文字数上限を超えると拒否される", async () => {
    const tooMany = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe(
          "tag-recipe-many",
          "Too many",
          Array.from({ length: 11 }, (_, index) => `tag-${index}`),
        ),
      ),
    });
    assert.equal(tooMany.status, 400);

    const tooLong = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("tag-recipe-long", "Too long", ["あ".repeat(41)]),
      ),
    });
    assert.equal(tooLong.status, 400);
  });

  it("一覧をタグ・キーワードで絞り込め、タグ集計が返る", async () => {
    const byTag = await api("/api/recipes?tag=daily");
    assert.equal(byTag.status, 200);
    assert.deepEqual(
      byTag.body.recipes.map((item) => item.id).sort(),
      ["tag-recipe-a", "tag-recipe-c"],
    );
    assert.equal(byTag.body.total, 2);
    // 🏷️ 集計は絞り込み前の全件から数える。
    const daily = byTag.body.tags.find((entry) => entry.tag === "daily");
    assert.equal(daily.count, 2);

    const both = await api("/api/recipes?tag=daily,週次");
    assert.deepEqual(
      both.body.recipes.map((item) => item.id),
      ["tag-recipe-c"],
    );

    const byKeyword = await api(
      `/api/recipes?q=${encodeURIComponent("weekly")}`,
    );
    assert.deepEqual(
      byKeyword.body.recipes.map((item) => item.id),
      ["tag-recipe-c"],
    );

    const invalid = await api("/api/recipes?unknown=1");
    assert.equal(invalid.status, 400);
  });

  it("タグは版履歴に残り、復元でも戻る", async () => {
    const updated = await api("/api/recipes/tag-recipe-a", {
      method: "PUT",
      body: JSON.stringify(recipe("tag-recipe-a", "Tag recipe A2", ["仕事"])),
    });
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.body.recipe.tags, ["仕事"]);

    const history = await api("/api/recipes/tag-recipe-a/versions");
    assert.equal(history.status, 200);
    assert.deepEqual(history.body.versions[0].recipe.tags, ["仕事"]);
    assert.deepEqual(history.body.versions[1].recipe.tags, ["日常", "daily"]);

    const restored = await api(
      "/api/recipes/tag-recipe-a/versions/1/restore",
      { method: "POST" },
    );
    assert.equal(restored.status, 200);
    assert.deepEqual(restored.body.recipe.tags, ["日常", "daily"]);
  });
});
