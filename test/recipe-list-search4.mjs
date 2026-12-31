// 📚 レシピ一覧の検索拡充4のテスト
// 複合区分・作成／更新月・ID／最長タグ文字数・設定ノード数・
// 復元回数の範囲と新しい並び順、条件変換・画面接続を固定する。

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
  recipeListFilterError,
  recipeListParams,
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
const ids = (body) => body.recipes.map((item) => item.id);

describe("recipe list search 4", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      lifecycle: "pinned-described",
      excludeLifecycle: "unpinned-undescribed",
      createdMonth: "12",
      excludeCreatedMonth: "1",
      updatedMonth: "12",
      excludeUpdatedMonth: "2",
      minIdLength: "3",
      maxIdLength: "20",
      minLongestTagLength: "1",
      maxLongestTagLength: "10",
      minConfigNodes: "1",
      maxConfigNodes: "3",
      minRestoreCount: "1",
      maxRestoreCount: "5",
      sort: "lifecycle",
    });
    assert.equal(params.get("lifecycle"), "pinned-described");
    assert.equal(params.get("excludeLifecycle"), "unpinned-undescribed");
    assert.equal(params.get("createdMonth"), "12");
    assert.equal(params.get("excludeCreatedMonth"), "1");
    assert.equal(params.get("updatedMonth"), "12");
    assert.equal(params.get("excludeUpdatedMonth"), "2");
    assert.equal(params.get("minIdLength"), "3");
    assert.equal(params.get("maxIdLength"), "20");
    assert.equal(params.get("minLongestTagLength"), "1");
    assert.equal(params.get("maxLongestTagLength"), "10");
    assert.equal(params.get("minConfigNodes"), "1");
    assert.equal(params.get("maxConfigNodes"), "3");
    assert.equal(params.get("minRestoreCount"), "1");
    assert.equal(params.get("maxRestoreCount"), "5");
    assert.equal(params.get("sort"), "lifecycle");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        lifecycle: "pinned-described",
        createdMonth: "12",
        minIdLength: "3",
        minConfigNodes: "1",
        minRestoreCount: "1",
      }),
      5,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        lifecycle: "pinned-described",
        excludeLifecycle: "pinned-described",
      }),
      "lifecycle",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        lifecycle: "pinned-described",
        unpinnedOnly: true,
      }),
      "lifecycle",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        lifecycle: "unpinned-undescribed",
        hasDescription: "true",
      }),
      "lifecycle",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdMonth: "12",
        excludeCreatedMonth: "12",
      }),
      "month",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minIdLength: "20",
        maxIdLength: "3",
      }),
      "id-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        hasTags: "false",
        minLongestTagLength: "1",
      }),
      "longest-tag-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minConfigNodes: "3",
        maxConfigNodes: "1",
      }),
      "config-nodes",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        lastSource: "restore",
        maxRestoreCount: "0",
      }),
      "restore-count",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minRestoreCount: "3",
        maxHistory: "2",
      }),
      "restore-count",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの複合区分で絞り込み/);
    assert.match(app, /レシピの除外複合区分で絞り込み/);
    assert.match(app, /レシピの作成月で絞り込み/);
    assert.match(app, /レシピの除外更新月で絞り込み/);
    assert.match(app, /レシピの最小ID文字数/);
    assert.match(app, /レシピの最小最長タグ文字数/);
    assert.match(app, /レシピの最小設定ノード数/);
    assert.match(app, /レシピの最小復元回数/);
    assert.match(app, /value="lifecycle"/);
    assert.match(app, /value="id-length-asc"/);
    assert.match(app, /value="longest-tag-desc"/);
    assert.match(app, /value="config-nodes-asc"/);
    assert.match(app, /value="restore-count-desc"/);
    assert.match(i18n, /Filter recipes by lifecycle/);
    assert.match(i18n, /Filter recipes by created month/);
    assert.match(i18n, /Recipe lifecycle order/);
  });

  it("API で複合区分・月・文字数・設定ノード・復元回数と並び順を使える", async () => {
    const alpha = {
      id: "search101-a",
      name: "Search101 A",
      description: "described",
      tags: ["search101", "x"],
      nodes: [
        { id: "in", moduleId: "input.message", config: { prompt: "a" } },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search101-bb",
      name: "Search101 B",
      description: "",
      tags: ["search101", "longer-tag"],
      nodes: [
        { id: "in", moduleId: "input.message", config: { prompt: "b" } },
        { id: "ai", moduleId: "ai.respond", config: { tone: "calm" } },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search101-ccc",
      name: "Search101 C",
      description: "also described",
      tags: ["s101"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search101-dddd",
      name: "Search101 D",
      description: "",
      tags: [],
      nodes: [
        { id: "in", moduleId: "input.message", config: { prompt: "d" } },
        { id: "ctx", moduleId: "text.context", config: { context: "d" } },
        { id: "ai", moduleId: "ai.respond", config: { tone: "warm" } },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    for (const recipe of [alpha, beta, gamma, delta])
      assert.equal(
        (
          await api("/api/recipes", {
            method: "POST",
            body: JSON.stringify(recipe),
          })
        ).status,
        201,
      );
    // 📌 alpha と delta だけお気に入りにする。
    for (const id of ["search101-a", "search101-dddd"])
      assert.equal(
        (
          await api(`/api/recipes/${id}/pin`, {
            method: "PUT",
            body: JSON.stringify({ pinned: true }),
          })
        ).status,
        200,
      );
    // 🕘 alpha は復元 1 回、gamma は復元 2 回にする。
    assert.equal(
      (
        await api("/api/recipes/search101-a", {
          method: "PUT",
          body: JSON.stringify(alpha),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await api("/api/recipes/search101-a/versions/1/restore", {
          method: "POST",
          body: "{}",
        })
      ).status,
      200,
    );
    for (let round = 0; round < 2; round += 1) {
      assert.equal(
        (
          await api("/api/recipes/search101-ccc", {
            method: "PUT",
            body: JSON.stringify(gamma),
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await api("/api/recipes/search101-ccc/versions/1/restore", {
            method: "POST",
            body: "{}",
          })
        ).status,
        200,
      );
    }

    const query = (params) =>
      api(`/api/recipes?${new URLSearchParams(params).toString()}`);
    const scoped = (params) => query({ q: "search101", ...params });
    const month = String(new Date().getUTCMonth() + 1);

    // 📌 複合区分とその除外。
    assert.deepEqual(
      ids((await scoped({ lifecycle: "pinned-described" })).body),
      ["search101-a"],
    );
    assert.deepEqual(
      ids((await scoped({ lifecycle: "pinned-undescribed" })).body),
      ["search101-dddd"],
    );
    assert.deepEqual(
      ids((await scoped({ lifecycle: "unpinned-described" })).body),
      ["search101-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ lifecycle: "unpinned-undescribed" })).body),
      ["search101-bb"],
    );
    assert.equal(
      ids((await scoped({ excludeLifecycle: "pinned-described" })).body)
        .length,
      3,
    );
    // 🗓️ 作成月・更新月とその除外（UTC の月）。
    assert.equal(ids((await scoped({ createdMonth: month })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeCreatedMonth: month })).body).length,
      0,
    );
    assert.equal(ids((await scoped({ updatedMonth: month })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeUpdatedMonth: month })).body).length,
      0,
    );
    // 🔤 ID・最長タグの文字数範囲（タグなしは 0）。
    assert.deepEqual(
      ids((await scoped({ minIdLength: "13" })).body).sort(),
      ["search101-ccc", "search101-dddd"],
    );
    assert.deepEqual(ids((await scoped({ maxIdLength: "11" })).body), [
      "search101-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ minLongestTagLength: "10" })).body),
      ["search101-bb"],
    );
    assert.deepEqual(
      ids((await scoped({ maxLongestTagLength: "4" })).body).sort(),
      ["search101-ccc", "search101-dddd"],
    );
    // ⚙️ 設定ノード数・復元回数の範囲。
    assert.deepEqual(
      ids((await scoped({ minConfigNodes: "2" })).body).sort(),
      ["search101-bb", "search101-dddd"],
    );
    assert.deepEqual(
      ids((await scoped({ maxConfigNodes: "0" })).body),
      ["search101-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ minRestoreCount: "1" })).body).sort(),
      ["search101-a", "search101-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ maxRestoreCount: "0" })).body).sort(),
      ["search101-bb", "search101-dddd"],
    );
    // ↕️ 複合区分・ID文字数・最長タグ・設定ノード・復元回数の並び。
    assert.deepEqual(ids((await scoped({ sort: "lifecycle" })).body), [
      "search101-a",
      "search101-dddd",
      "search101-ccc",
      "search101-bb",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "lifecycle-desc" })).body), [
      "search101-bb",
      "search101-ccc",
      "search101-dddd",
      "search101-a",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "id-length-asc" })).body), [
      "search101-a",
      "search101-bb",
      "search101-ccc",
      "search101-dddd",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "id-length-desc" })).body), [
      "search101-dddd",
      "search101-ccc",
      "search101-bb",
      "search101-a",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "longest-tag-asc" })).body), [
      "search101-dddd",
      "search101-ccc",
      "search101-a",
      "search101-bb",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "longest-tag-desc" })).body),
      ["search101-bb", "search101-a", "search101-ccc", "search101-dddd"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "config-nodes-asc" })).body),
      ["search101-ccc", "search101-a", "search101-bb", "search101-dddd"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "config-nodes-desc" })).body),
      ["search101-dddd", "search101-bb", "search101-a", "search101-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "restore-count-desc" })).body),
      ["search101-ccc", "search101-a", "search101-bb", "search101-dddd"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "restore-count-asc" })).body),
      ["search101-bb", "search101-dddd", "search101-a", "search101-ccc"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    assert.ok(counted.body.counts.lifecycles.pinnedDescribed >= 1);
    assert.ok(counted.body.counts.lifecycles.pinnedUndescribed >= 1);
    assert.ok(counted.body.counts.lifecycles.unpinnedDescribed >= 1);
    assert.ok(counted.body.counts.lifecycles.unpinnedUndescribed >= 1);
    assert.ok(
      counted.body.counts.months.created.some(
        (entry) => entry.month === Number(month) && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.months.updated.some(
        (entry) => entry.month === Number(month) && entry.count >= 4,
      ),
    );

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          lifecycle: "pinned-described",
          excludeLifecycle: "pinned-described",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ lifecycle: "pinned-described", pinned: "false" }))
        .status,
      400,
    );
    assert.equal(
      (
        await scoped({
          lifecycle: "unpinned-undescribed",
          hasDescription: "true",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ createdMonth: month, excludeCreatedMonth: month }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ updatedMonth: month, excludeUpdatedMonth: month }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minIdLength: "20", maxIdLength: "3" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minLongestTagLength: "10",
          maxLongestTagLength: "1",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ hasTags: "false", minLongestTagLength: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minConfigNodes: "3", maxConfigNodes: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minRestoreCount: "5", maxRestoreCount: "2" })).status,
      400,
    );
    assert.equal(
      (await scoped({ lastSource: "restore", maxRestoreCount: "0" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minRestoreCount: "3", maxHistory: "2" })).status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
