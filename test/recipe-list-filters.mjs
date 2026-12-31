// 📚 レシピ一覧の絞り込みのテスト
// 条件変換・期間プリセット・逆転判定・画面接続と、
// API の新しい絞り込み・並び順・集計を固定する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { readAppSource, readI18nSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const app = readAppSource(root);
const i18n = readI18nSource(root);
const source = read("client/src/recipe-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeRecipeListFilterCount,
  emptyRecipeListFilters,
  hasRecipeListFilters,
  recipeListFilterError,
  recipeListPageSize,
  recipeListParams,
  recipeListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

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
function recipe(id, name, extra = {}) {
  return {
    id,
    name,
    description: "一覧絞り込みテスト用",
    tags: [],
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "out", moduleId: "output.markdown" },
    ],
    ...extra,
  };
}

describe("recipe list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      query: "  hello  ",
      tags: ["daily", "週次"],
      pinnedOnly: true,
      moduleId: "ai.respond",
      sort: "name-asc",
      updatedFrom: "2026-01-02",
      updatedTo: "2026-01-03",
      minSteps: "2",
      maxSteps: "5",
      hasTags: "true",
      timeout: "set",
    });
    assert.equal(params.get("q"), "hello");
    assert.deepEqual(params.getAll("tag"), ["daily", "週次"]);
    assert.equal(params.get("pinned"), "true");
    assert.equal(params.get("moduleId"), "ai.respond");
    assert.equal(params.get("sort"), "name-asc");
    assert.ok(params.get("updatedFrom").endsWith("Z"));
    assert.ok(params.get("updatedTo").endsWith("Z"));
    assert.equal(params.get("minSteps"), "2");
    assert.equal(params.get("maxSteps"), "5");
    assert.equal(params.get("hasTags"), "true");
    assert.equal(params.get("timeout"), "set");
    assert.equal(recipeListParams(emptyRecipeListFilters).size, 0);
    assert.equal(recipeListPageSize, 8);
  });

  it("期間プリセットと有効な条件数を数える", () => {
    const now = new Date(2026, 0, 31, 12, 0, 0);
    assert.deepEqual(recipeListPeriodRange("today", now), {
      updatedFrom: "2026-01-31",
      updatedTo: "2026-01-31",
    });
    assert.deepEqual(recipeListPeriodRange("last7", now), {
      updatedFrom: "2026-01-25",
      updatedTo: "2026-01-31",
    });
    assert.deepEqual(recipeListPeriodRange("all", now), {
      updatedFrom: "",
      updatedTo: "",
    });
    assert.equal(activeRecipeListFilterCount(emptyRecipeListFilters), 0);
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        query: "x",
        tags: ["a", "b"],
        sort: "name-asc",
        updatedFrom: "2026-01-01",
        updatedTo: "2026-01-31",
      }),
      4,
    );
    // 📌 並び順だけでは絞り込みにならない。
    assert.equal(
      hasRecipeListFilters({ ...emptyRecipeListFilters, sort: "name-asc" }),
      false,
    );
    assert.equal(
      hasRecipeListFilters({ ...emptyRecipeListFilters, query: "x" }),
      true,
    );
  });

  it("逆転した期間・ステップ数は送る前に知らせる", () => {
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedFrom: "2026-01-03",
        updatedTo: "2026-01-02",
      }),
      "period",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minSteps: "5",
        maxSteps: "2",
      }),
      "steps",
    );
    assert.equal(recipeListFilterError(emptyRecipeListFilters), null);
    assert.match(app, /更新開始日は更新終了日以前にしてください/);
    assert.match(app, /ステップ数の下限は上限以下にしてください/);
  });

  it("条件変更の自動反映・クリア・件数・追加表示を画面へ組み込む", () => {
    assert.match(app, /useDebouncedValue\(recipeFilters, 200\)/);
    assert.match(app, /使用モジュールで絞り込み/);
    assert.match(app, /レシピの並び順/);
    assert.match(app, /更新期間プリセット/);
    assert.match(app, /setRecipeFilters\(emptyRecipeListFilters\)/);
    assert.match(app, /recipeTotalAll/);
    assert.match(app, /recipeVisible < savedRecipes\.length/);
    assert.match(app, /条件に合うレシピはありません/);
    assert.match(i18n, /Filter by module used/);
    assert.match(i18n, /Favorites first/);
  });

  it("API でモジュール・ステップ・タグ有無・タイムアウト・並び順を使える", async () => {
    const small = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("list-filter-small", "List filter B", { tags: ["一覧"] }),
      ),
    });
    assert.equal(small.status, 201);
    const large = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("list-filter-large", "List filter A", {
          timeoutMs: 5000,
          nodes: [
            { id: "in", moduleId: "input.message" },
            { id: "respond", moduleId: "ai.respond" },
            { id: "out", moduleId: "output.markdown" },
          ],
        }),
      ),
    });
    assert.equal(large.status, 201);
    const unlimited = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(
        recipe("list-filter-unlimited", "List filter C", { timeoutMs: 0 }),
      ),
    });
    assert.equal(unlimited.status, 201);

    const byModule = await api("/api/recipes?moduleId=ai.respond&q=list-filter");
    assert.equal(byModule.status, 200);
    assert.deepEqual(
      byModule.body.recipes.map((item) => item.id),
      ["list-filter-large"],
    );
    // 🧩 モジュール集計と全件数は絞り込み前の全件から数える。
    const respond = byModule.body.modules.find(
      (entry) => entry.moduleId === "ai.respond",
    );
    assert.ok(respond.count >= 1);
    assert.ok(byModule.body.totalAll >= byModule.body.total);

    const bySteps = await api("/api/recipes?minSteps=3&q=list-filter");
    assert.deepEqual(
      bySteps.body.recipes.map((item) => item.id),
      ["list-filter-large"],
    );
    const byName = await api("/api/recipes?sort=name-asc&q=list-filter");
    assert.deepEqual(
      byName.body.recipes.map((item) => item.id),
      ["list-filter-large", "list-filter-small", "list-filter-unlimited"],
    );
    const tagged = await api(
      `/api/recipes?hasTags=true&q=list-filter`,
    );
    assert.deepEqual(
      tagged.body.recipes.map((item) => item.id),
      ["list-filter-small"],
    );
    const timeoutSet = await api("/api/recipes?timeout=set&q=list-filter");
    assert.deepEqual(
      timeoutSet.body.recipes.map((item) => item.id),
      ["list-filter-large"],
    );
    const timeoutUnlimited = await api(
      "/api/recipes?timeout=unlimited&q=list-filter",
    );
    assert.deepEqual(
      timeoutUnlimited.body.recipes.map((item) => item.id),
      ["list-filter-unlimited"],
    );
    const timeoutDefault = await api(
      "/api/recipes?timeout=default&q=list-filter",
    );
    assert.deepEqual(
      timeoutDefault.body.recipes.map((item) => item.id),
      ["list-filter-small"],
    );

    // 🗓️ 更新期間は未来だけを指定すると該当なしになる。
    const future = await api(
      "/api/recipes?updatedFrom=2999-01-01T00:00:00.000Z&q=list-filter",
    );
    assert.equal(future.body.total, 0);

    // ⚠️ 逆転した範囲と未知の並び順は 400。
    assert.equal(
      (await api("/api/recipes?minSteps=5&maxSteps=2")).status,
      400,
    );
    assert.equal(
      (
        await api(
          "/api/recipes?updatedFrom=2026-01-03T00:00:00.000Z&updatedTo=2026-01-02T00:00:00.000Z",
        )
      ).status,
      400,
    );
    assert.equal((await api("/api/recipes?sort=random")).status, 400);
  });
});
