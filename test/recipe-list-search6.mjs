// 📚 レシピ一覧の検索拡充6のテスト
// 詳細区分・作成／更新日・合計／最長項目（名前・説明・ID）文字数の
// 範囲と新しい並び順、条件変換・画面接続を固定する。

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

describe("recipe list search 6", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      detailCategory: "pinned-set-described",
      excludeDetailCategory: "unpinned-default-undescribed",
      createdDay: "24",
      excludeCreatedDay: "1",
      updatedDay: "24",
      excludeUpdatedDay: "2",
      minTotalLength: "20",
      maxTotalLength: "60",
      minLongestLength: "10",
      maxLongestLength: "30",
      sort: "detail-category",
    });
    assert.equal(params.get("detailCategory"), "pinned-set-described");
    assert.equal(
      params.get("excludeDetailCategory"),
      "unpinned-default-undescribed",
    );
    assert.equal(params.get("createdDay"), "24");
    assert.equal(params.get("excludeCreatedDay"), "1");
    assert.equal(params.get("updatedDay"), "24");
    assert.equal(params.get("excludeUpdatedDay"), "2");
    assert.equal(params.get("minTotalLength"), "20");
    assert.equal(params.get("maxTotalLength"), "60");
    assert.equal(params.get("minLongestLength"), "10");
    assert.equal(params.get("maxLongestLength"), "30");
    assert.equal(params.get("sort"), "detail-category");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        detailCategory: "pinned-set-described",
        createdDay: "24",
        updatedDay: "24",
        minTotalLength: "20",
        minLongestLength: "10",
      }),
      5,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        detailCategory: "pinned-set-described",
        excludeDetailCategory: "pinned-set-described",
      }),
      "detail-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        detailCategory: "pinned-set-described",
        unpinnedOnly: true,
      }),
      "detail-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        detailCategory: "pinned-set-described",
        category: "pinned-default",
      }),
      "detail-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        detailCategory: "pinned-set-undescribed",
        lifecycle: "pinned-described",
      }),
      "detail-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        detailCategory: "unpinned-unlimited-undescribed",
        hasDescription: "true",
      }),
      "detail-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdDay: "24",
        excludeCreatedDay: "24",
      }),
      "day",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdDay: "31",
        createdMonth: "2",
      }),
      "day",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedDay: "31",
        updatedYearMonth: "2026-02",
      }),
      "day",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minTotalLength: "60",
        maxTotalLength: "20",
      }),
      "total-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minNameLength: "20",
        maxTotalLength: "10",
      }),
      "total-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minLongestLength: "30",
        maxLongestLength: "10",
      }),
      "longest-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minLongestLength: "50",
        maxTotalLength: "40",
      }),
      "longest-length",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの詳細区分で絞り込み/);
    assert.match(app, /レシピの除外詳細区分で絞り込み/);
    assert.match(app, /レシピの作成日で絞り込み/);
    assert.match(app, /レシピの除外更新日で絞り込み/);
    assert.match(app, /レシピの最小合計文字数/);
    assert.match(app, /レシピの最小最長項目文字数/);
    assert.match(app, /value="detail-category"/);
    assert.match(app, /value="created-day-asc"/);
    assert.match(app, /value="updated-day-desc"/);
    assert.match(app, /value="total-length-asc"/);
    assert.match(app, /value="longest-length-desc"/);
    assert.match(i18n, /Filter recipes by detail category/);
    assert.match(i18n, /Filter recipes by created day/);
    assert.match(i18n, /Recipe detail category order/);
  });

  it("API で詳細区分・日・合計／最長文字数と並び順を使える", async () => {
    const alpha = {
      id: "search125-a",
      name: "Search125 A",
      description: "described",
      tags: ["search125"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search125-b",
      name: "Search125 B",
      description: "",
      tags: ["search125"],
      timeoutMs: 0,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search125-c",
      name: "Search125 C",
      description: "also described here",
      tags: ["search125"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search125-d",
      name: "Search125 D",
      description: "",
      tags: ["search125"],
      nodes: [
        { id: "in", moduleId: "input.message" },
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
    for (const id of ["search125-a", "search125-d"])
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
    const scoped = (params) => query({ q: "search125", ...params });
    const now = new Date();
    const day = String(now.getUTCDate());

    // 📌 詳細区分とその除外。
    assert.deepEqual(
      ids((await scoped({ detailCategory: "pinned-set-described" })).body),
      ["search125-a"],
    );
    assert.deepEqual(
      ids(
        (await scoped({ detailCategory: "pinned-default-undescribed" }))
          .body,
      ),
      ["search125-d"],
    );
    assert.deepEqual(
      ids(
        (await scoped({ detailCategory: "unpinned-unlimited-undescribed" }))
          .body,
      ),
      ["search125-b"],
    );
    assert.deepEqual(
      ids(
        (await scoped({ detailCategory: "unpinned-default-described" }))
          .body,
      ),
      ["search125-c"],
    );
    assert.equal(
      ids(
        (await scoped({ excludeDetailCategory: "pinned-set-described" }))
          .body,
      ).length,
      3,
    );
    // 🗓️ 作成日・更新日とその除外（UTC）。
    assert.equal(ids((await scoped({ createdDay: day })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeCreatedDay: day })).body).length,
      0,
    );
    assert.equal(ids((await scoped({ updatedDay: day })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeUpdatedDay: day })).body).length,
      0,
    );
    // 🔤 合計（名前・説明・ID）・最長項目の文字数範囲。
    // 合計は a=31 / b=22 / c=41 / d=22、最長は a=11 / b=11 / c=19 / d=11。
    assert.deepEqual(
      ids((await scoped({ minTotalLength: "31" })).body).sort(),
      ["search125-a", "search125-c"],
    );
    assert.deepEqual(
      ids((await scoped({ maxTotalLength: "22" })).body).sort(),
      ["search125-b", "search125-d"],
    );
    assert.deepEqual(
      ids((await scoped({ minLongestLength: "19" })).body),
      ["search125-c"],
    );
    assert.deepEqual(
      ids((await scoped({ maxLongestLength: "11" })).body).sort(),
      ["search125-a", "search125-b", "search125-d"],
    );
    // ↕️ 詳細区分・日・合計／最長文字数の並び。
    assert.deepEqual(ids((await scoped({ sort: "detail-category" })).body), [
      "search125-a",
      "search125-d",
      "search125-b",
      "search125-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "detail-category-desc" })).body),
      ["search125-c", "search125-b", "search125-d", "search125-a"],
    );
    assert.deepEqual(ids((await scoped({ sort: "created-day-asc" })).body), [
      "search125-a",
      "search125-b",
      "search125-c",
      "search125-d",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "updated-day-desc" })).body), [
      "search125-a",
      "search125-b",
      "search125-c",
      "search125-d",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "total-length-asc" })).body), [
      "search125-b",
      "search125-d",
      "search125-a",
      "search125-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "total-length-desc" })).body),
      ["search125-c", "search125-a", "search125-b", "search125-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "longest-length-asc" })).body),
      ["search125-a", "search125-b", "search125-d", "search125-c"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "longest-length-desc" })).body),
      ["search125-c", "search125-a", "search125-b", "search125-d"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    for (const value of [
      "pinned-set-described",
      "pinned-default-undescribed",
      "unpinned-unlimited-undescribed",
      "unpinned-default-described",
    ])
      assert.ok(
        counted.body.counts.detailCategories.some(
          (entry) => entry.value === value && entry.count >= 1,
        ),
        value,
      );
    assert.equal(counted.body.counts.detailCategories.length, 12);
    assert.ok(
      counted.body.counts.days.created.some(
        (entry) => entry.day === Number(day) && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.days.updated.some(
        (entry) => entry.day === Number(day) && entry.count >= 4,
      ),
    );
    // 📄 OpenAPI に新しい条件が載る。
    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/recipes"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "detailCategory",
      "excludeDetailCategory",
      "createdDay",
      "excludeUpdatedDay",
      "minTotalLength",
      "maxLongestLength",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/recipes"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("detail-category"));
    assert.ok(sortEnum.includes("longest-length-desc"));

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          detailCategory: "pinned-set-described",
          excludeDetailCategory: "pinned-set-described",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          detailCategory: "pinned-set-described",
          pinned: "false",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          detailCategory: "pinned-set-described",
          category: "pinned-default",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          detailCategory: "pinned-set-undescribed",
          lifecycle: "pinned-described",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          detailCategory: "unpinned-unlimited-undescribed",
          hasDescription: "true",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ createdDay: day, excludeCreatedDay: day })).status,
      400,
    );
    assert.equal(
      (await scoped({ createdDay: "31", createdMonth: "2" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          updatedDay: "31",
          updatedYearMonth: "2026-02",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minTotalLength: "60", maxTotalLength: "20" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minNameLength: "20", maxTotalLength: "10" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minTotalLength: "100",
          maxNameLength: "11",
          maxDescriptionLength: "19",
          maxIdLength: "11",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minLongestLength: "30", maxLongestLength: "10" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minNameLength: "20", maxLongestLength: "10" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minLongestLength: "50", maxTotalLength: "40" }))
        .status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
