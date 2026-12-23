// 📌 レシピのお気に入り（ピン留め）のテスト
// ワークスペース共有の印として、一覧で先に並ぶこと、絞り込みできる
// こと、版・更新日時が進まないこと、保存・復元で保たれ複製では
// 引き継がないことを固定する。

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
    description: "ピン留めテスト用",
    tags: ["pin-test"],
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "respond", moduleId: "ai.respond" },
      { id: "out", moduleId: "output.markdown" },
    ],
  };
}
async function pin(id, pinned) {
  return api(`/api/recipes/${id}/pin`, {
    method: "PUT",
    body: JSON.stringify({ pinned }),
  });
}

describe("レシピのお気に入り（ピン留め）", () => {
  it("付け外しでき、版・更新日時は進まない", async () => {
    const created = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("pin-target", "Pin target")),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.recipe.pinned, false);

    const pinned = await pin("pin-target", true);
    assert.equal(pinned.status, 200);
    assert.equal(pinned.body.recipe.pinned, true);
    assert.ok(pinned.body.recipe.pinnedAt);
    assert.equal(pinned.body.recipe.version, created.body.recipe.version);
    assert.equal(pinned.body.recipe.updatedAt, created.body.recipe.updatedAt);

    // 📌 明示指定なので同じ値を繰り返しても状態は変わらない。
    const again = await pin("pin-target", true);
    assert.equal(again.body.recipe.pinnedAt, pinned.body.recipe.pinnedAt);

    const unpinned = await pin("pin-target", false);
    assert.equal(unpinned.body.recipe.pinned, false);
    assert.equal(unpinned.body.recipe.pinnedAt, undefined);
  });

  it("一覧ではお気に入りが先に並び、絞り込める", async () => {
    await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("pin-older", "Pin older")),
    });
    await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe("pin-newer", "Pin newer")),
    });
    await pin("pin-older", true);

    const list = await api("/api/recipes?tag=pin-test");
    const ids = list.body.recipes.map((entry) => entry.id);
    assert.ok(ids.indexOf("pin-older") < ids.indexOf("pin-newer"));
    assert.ok(list.body.pinnedCount >= 1);

    const only = await api("/api/recipes?pinned=true&tag=pin-test");
    assert.deepEqual(
      only.body.recipes.map((entry) => entry.id),
      ["pin-older"],
    );
    const rest = await api("/api/recipes?pinned=false&tag=pin-test");
    assert.ok(!rest.body.recipes.some((entry) => entry.id === "pin-older"));

    const invalid = await api("/api/recipes?pinned=yes");
    assert.equal(invalid.status, 400);
  });

  it("保存・復元で保たれ、複製では引き継がない", async () => {
    const saved = await api("/api/recipes/pin-older", {
      method: "PUT",
      body: JSON.stringify(recipe("pin-older", "Pin older v2")),
    });
    assert.equal(saved.body.recipe.pinned, true);
    assert.equal(saved.body.recipe.version, 2);

    const restored = await api("/api/recipes/pin-older/versions/1/restore", {
      method: "POST",
    });
    assert.equal(restored.body.recipe.pinned, true);

    const duplicated = await api("/api/recipes/pin-older/duplicate", {
      method: "POST",
      body: "{}",
    });
    assert.equal(duplicated.status, 201);
    assert.equal(duplicated.body.recipe.pinned, false);
  });

  it("存在しないレシピは 404、不正なボディは 400", async () => {
    const missing = await pin("pin-missing", true);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "RECIPE_NOT_FOUND");

    const invalid = await api("/api/recipes/pin-older/pin", {
      method: "PUT",
      body: JSON.stringify({ pinned: "yes" }),
    });
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/recipes/pin-older/pin", {
      method: "PUT",
      body: JSON.stringify({ pinned: true, name: "hijack" }),
    });
    assert.equal(unknown.status, 400);
  });
});
