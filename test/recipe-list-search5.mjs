// 📚 レシピ一覧の検索拡充5のテスト
// 状態区分・作成／更新年月・作成／更新曜日・最長モジュールID／
// タグ合計／設定文字数の範囲と新しい並び順、条件変換・画面接続を固定する。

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

describe("recipe list search 5", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      category: "pinned-set",
      excludeCategory: "unpinned-default",
      createdYearMonth: "2026-12",
      excludeCreatedYearMonth: "2026-01",
      updatedYearMonth: "2026-12",
      excludeUpdatedYearMonth: "2026-02",
      createdWeekday: "4",
      excludeCreatedWeekday: "0",
      updatedWeekday: "4",
      excludeUpdatedWeekday: "6",
      minLongestModuleIdLength: "10",
      maxLongestModuleIdLength: "20",
      minTotalTagLength: "1",
      maxTotalTagLength: "30",
      minConfigLength: "1",
      maxConfigLength: "50",
      sort: "category",
    });
    assert.equal(params.get("category"), "pinned-set");
    assert.equal(params.get("excludeCategory"), "unpinned-default");
    assert.equal(params.get("createdYearMonth"), "2026-12");
    assert.equal(params.get("excludeCreatedYearMonth"), "2026-01");
    assert.equal(params.get("updatedYearMonth"), "2026-12");
    assert.equal(params.get("excludeUpdatedYearMonth"), "2026-02");
    assert.equal(params.get("createdWeekday"), "4");
    assert.equal(params.get("excludeCreatedWeekday"), "0");
    assert.equal(params.get("updatedWeekday"), "4");
    assert.equal(params.get("excludeUpdatedWeekday"), "6");
    assert.equal(params.get("minLongestModuleIdLength"), "10");
    assert.equal(params.get("maxLongestModuleIdLength"), "20");
    assert.equal(params.get("minTotalTagLength"), "1");
    assert.equal(params.get("maxTotalTagLength"), "30");
    assert.equal(params.get("minConfigLength"), "1");
    assert.equal(params.get("maxConfigLength"), "50");
    assert.equal(params.get("sort"), "category");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        category: "pinned-set",
        createdYearMonth: "2026-12",
        createdWeekday: "4",
        minTotalTagLength: "1",
        minConfigLength: "1",
      }),
      5,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        category: "pinned-set",
        excludeCategory: "pinned-set",
      }),
      "category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        category: "pinned-set",
        unpinnedOnly: true,
      }),
      "category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        category: "unpinned-unlimited",
        timeout: "set",
      }),
      "category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        category: "pinned-default",
        minTimeoutSec: "1",
      }),
      "category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdYearMonth: "2026-12",
        excludeCreatedYearMonth: "2026-12",
      }),
      "year-month",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdYearMonth: "2026-12",
        createdYear: "2025",
      }),
      "year-month",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedYearMonth: "2026-12",
        excludeUpdatedMonth: "12",
      }),
      "year-month",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdWeekday: "4",
        excludeCreatedWeekday: "4",
      }),
      "weekday",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minLongestModuleIdLength: "20",
        maxLongestModuleIdLength: "10",
      }),
      "longest-module-id-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        moduleId: "output.markdown",
        maxLongestModuleIdLength: "10",
      }),
      "longest-module-id-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        hasTags: "false",
        minTotalTagLength: "1",
      }),
      "total-tag-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        maxConfigNodes: "0",
        minConfigLength: "1",
      }),
      "config-length",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの状態区分で絞り込み/);
    assert.match(app, /レシピの除外状態区分で絞り込み/);
    assert.match(app, /レシピの作成年月で絞り込み/);
    assert.match(app, /レシピの除外更新年月で絞り込み/);
    assert.match(app, /レシピの作成曜日で絞り込み/);
    assert.match(app, /レシピの除外更新曜日で絞り込み/);
    assert.match(app, /レシピの最小最長モジュールID文字数/);
    assert.match(app, /レシピの最小タグ合計文字数/);
    assert.match(app, /レシピの最小設定文字数/);
    assert.match(app, /value="category"/);
    assert.match(app, /value="created-year-month-asc"/);
    assert.match(app, /value="updated-weekday-desc"/);
    assert.match(app, /value="longest-module-id-asc"/);
    assert.match(app, /value="total-tag-length-desc"/);
    assert.match(app, /value="config-length-asc"/);
    assert.match(i18n, /Filter recipes by category/);
    assert.match(i18n, /Filter recipes by created year-month/);
    assert.match(i18n, /Recipe category order/);
  });

  it("API で状態区分・年月・曜日・文字数と並び順を使える", async () => {
    const alpha = {
      id: "search113-a",
      name: "Search113 A",
      description: "described",
      tags: ["search113", "x"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message", config: { prompt: "a" } },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search113-b",
      name: "Search113 B",
      description: "",
      tags: ["search113", "longer-tag"],
      timeoutMs: 0,
      nodes: [
        { id: "in", moduleId: "input.message", config: { prompt: "b" } },
        { id: "ai", moduleId: "ai.respond", config: { tone: "calm" } },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search113-c",
      name: "Search113 C",
      description: "also described",
      tags: ["s113"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search113-d",
      name: "Search113 D",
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
    for (const id of ["search113-a", "search113-d"])
      assert.equal(
        (
          await api(`/api/recipes/${id}/pin`, {
            method: "PUT",
            body: JSON.stringify({ pinned: true }),
          })
        ).status,
        200,
      );

    const query = (params) =>
      api(`/api/recipes?${new URLSearchParams(params).toString()}`);
    const scoped = (params) => query({ q: "search113", ...params });
    const now = new Date();
    const yearMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const weekday = String(now.getUTCDay());

    // 📌 状態区分とその除外。
    assert.deepEqual(ids((await scoped({ category: "pinned-set" })).body), [
      "search113-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ category: "pinned-default" })).body),
      ["search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ category: "unpinned-unlimited" })).body),
      ["search113-b"],
    );
    assert.deepEqual(
      ids((await scoped({ category: "unpinned-default" })).body),
      ["search113-c"],
    );
    assert.equal(
      ids((await scoped({ excludeCategory: "pinned-set" })).body).length,
      3,
    );
    // 🗓️ 作成年月・更新年月・作成曜日・更新曜日とその除外（UTC）。
    assert.equal(
      ids((await scoped({ createdYearMonth: yearMonth })).body).length,
      4,
    );
    assert.equal(
      ids((await scoped({ excludeCreatedYearMonth: yearMonth })).body)
        .length,
      0,
    );
    assert.equal(
      ids((await scoped({ updatedYearMonth: yearMonth })).body).length,
      4,
    );
    assert.equal(
      ids((await scoped({ excludeUpdatedYearMonth: yearMonth })).body)
        .length,
      0,
    );
    assert.equal(
      ids((await scoped({ createdWeekday: weekday })).body).length,
      4,
    );
    assert.equal(
      ids((await scoped({ excludeCreatedWeekday: weekday })).body).length,
      0,
    );
    assert.equal(
      ids((await scoped({ updatedWeekday: weekday })).body).length,
      4,
    );
    assert.equal(
      ids((await scoped({ excludeUpdatedWeekday: weekday })).body).length,
      0,
    );
    // 🔤 最長モジュールID・タグ合計・設定の文字数範囲。
    assert.equal(
      ids((await scoped({ minLongestModuleIdLength: "15" })).body).length,
      4,
    );
    assert.equal(
      ids((await scoped({ maxLongestModuleIdLength: "14" })).body).length,
      0,
    );
    assert.deepEqual(
      ids((await scoped({ minTotalTagLength: "10" })).body).sort(),
      ["search113-a", "search113-b"],
    );
    assert.deepEqual(
      ids((await scoped({ maxTotalTagLength: "4" })).body).sort(),
      ["search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ minConfigLength: "15" })).body).sort(),
      ["search113-b", "search113-d"],
    );
    assert.deepEqual(ids((await scoped({ maxConfigLength: "0" })).body), [
      "search113-c",
    ]);
    // ↕️ 状態区分・年月・曜日・文字数の並び。
    assert.deepEqual(ids((await scoped({ sort: "category" })).body), [
      "search113-a",
      "search113-d",
      "search113-b",
      "search113-c",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "category-desc" })).body), [
      "search113-c",
      "search113-b",
      "search113-d",
      "search113-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "created-year-month-asc" })).body),
      ["search113-a", "search113-b", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "updated-year-month-desc" })).body),
      ["search113-a", "search113-b", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "created-weekday-asc" })).body),
      ["search113-a", "search113-b", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "updated-weekday-desc" })).body),
      ["search113-a", "search113-b", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "longest-module-id-asc" })).body),
      ["search113-a", "search113-b", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "total-tag-length-asc" })).body),
      ["search113-d", "search113-c", "search113-a", "search113-b"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "total-tag-length-desc" })).body),
      ["search113-b", "search113-a", "search113-c", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "config-length-asc" })).body),
      ["search113-c", "search113-a", "search113-b", "search113-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "config-length-desc" })).body),
      ["search113-d", "search113-b", "search113-a", "search113-c"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    assert.ok(counted.body.counts.categories.pinnedSet >= 1);
    assert.ok(counted.body.counts.categories.pinnedDefault >= 1);
    assert.ok(counted.body.counts.categories.unpinnedUnlimited >= 1);
    assert.ok(counted.body.counts.categories.unpinnedDefault >= 1);
    assert.ok(
      counted.body.counts.yearMonths.created.some(
        (entry) => entry.yearMonth === yearMonth && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.yearMonths.updated.some(
        (entry) => entry.yearMonth === yearMonth && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.weekdays.created.some(
        (entry) => entry.weekday === Number(weekday) && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.weekdays.updated.some(
        (entry) => entry.weekday === Number(weekday) && entry.count >= 4,
      ),
    );
    // 📄 OpenAPI に新しい条件が載る。
    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/recipes"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "category",
      "excludeCategory",
      "createdYearMonth",
      "excludeUpdatedYearMonth",
      "createdWeekday",
      "excludeUpdatedWeekday",
      "minLongestModuleIdLength",
      "maxTotalTagLength",
      "minConfigLength",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/recipes"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("category"));
    assert.ok(sortEnum.includes("config-length-desc"));

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          category: "pinned-set",
          excludeCategory: "pinned-set",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ category: "pinned-set", pinned: "false" })).status,
      400,
    );
    assert.equal(
      (await scoped({ category: "unpinned-unlimited", timeout: "set" }))
        .status,
      400,
    );
    assert.equal(
      (
        await scoped({
          category: "pinned-default",
          minTimeoutMs: "1000",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          createdYearMonth: yearMonth,
          excludeCreatedYearMonth: yearMonth,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          createdYearMonth: yearMonth,
          createdYear: String(now.getUTCFullYear() - 1),
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          updatedYearMonth: yearMonth,
          excludeUpdatedMonth: String(now.getUTCMonth() + 1),
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          createdWeekday: weekday,
          excludeCreatedWeekday: weekday,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minLongestModuleIdLength: "20",
          maxLongestModuleIdLength: "10",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          moduleId: "output.markdown",
          maxLongestModuleIdLength: "10",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minTotalTagLength: "30", maxTotalTagLength: "1" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ hasTags: "false", minTotalTagLength: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minConfigLength: "50", maxConfigLength: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ maxConfigNodes: "0", minConfigLength: "1" })).status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
