// 📚 レシピ一覧の検索拡充7のテスト
// 拡張区分・作成／更新時・最短項目（名前・説明・ID）文字数の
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

describe("recipe list search 7", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      extendedCategory: "pinned-set-described-tagged",
      excludeExtendedCategory: "unpinned-default-undescribed-untagged",
      createdHour: "9",
      excludeCreatedHour: "0",
      updatedHour: "9",
      excludeUpdatedHour: "1",
      minShortestLength: "1",
      maxShortestLength: "10",
      sort: "extended-category",
    });
    assert.equal(
      params.get("extendedCategory"),
      "pinned-set-described-tagged",
    );
    assert.equal(
      params.get("excludeExtendedCategory"),
      "unpinned-default-undescribed-untagged",
    );
    assert.equal(params.get("createdHour"), "9");
    assert.equal(params.get("excludeCreatedHour"), "0");
    assert.equal(params.get("updatedHour"), "9");
    assert.equal(params.get("excludeUpdatedHour"), "1");
    assert.equal(params.get("minShortestLength"), "1");
    assert.equal(params.get("maxShortestLength"), "10");
    assert.equal(params.get("sort"), "extended-category");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        extendedCategory: "pinned-set-described-tagged",
        createdHour: "9",
        updatedHour: "9",
        minShortestLength: "1",
      }),
      4,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        extendedCategory: "pinned-set-described-tagged",
        excludeExtendedCategory: "pinned-set-described-tagged",
      }),
      "extended-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        extendedCategory: "pinned-set-described-tagged",
        detailCategory: "pinned-default-described",
      }),
      "extended-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        extendedCategory: "pinned-set-described-untagged",
        tags: ["x"],
      }),
      "extended-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        extendedCategory: "unpinned-unlimited-undescribed-untagged",
        hasTags: "true",
      }),
      "extended-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        pinnedOnly: true,
        timeout: "set",
        hasDescription: "true",
        hasTags: "true",
        excludeExtendedCategory: "pinned-set-described-tagged",
      }),
      "extended-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdHour: "9",
        excludeCreatedHour: "9",
      }),
      "hour",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedHour: "9",
        excludeUpdatedHour: "9",
      }),
      "hour",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minShortestLength: "10",
        maxShortestLength: "1",
      }),
      "shortest-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minShortestLength: "10",
        maxDescriptionLength: "9",
      }),
      "shortest-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minShortestLength: "5",
        hasDescription: "false",
      }),
      "shortest-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minShortestLength: "10",
        maxTotalLength: "29",
      }),
      "shortest-length",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの拡張区分で絞り込み/);
    assert.match(app, /レシピの除外拡張区分で絞り込み/);
    assert.match(app, /レシピの作成時で絞り込み/);
    assert.match(app, /レシピの除外更新時で絞り込み/);
    assert.match(app, /レシピの最小最短項目文字数/);
    assert.match(app, /value="extended-category"/);
    assert.match(app, /value="created-hour-asc"/);
    assert.match(app, /value="updated-hour-desc"/);
    assert.match(app, /value="shortest-length-asc"/);
    assert.match(i18n, /Filter recipes by extended category/);
    assert.match(i18n, /Filter recipes by created hour/);
    assert.match(i18n, /Recipe extended category order/);
  });

  it("API で拡張区分・時・最短文字数と並び順を使える", async () => {
    const alpha = {
      id: "search137-a",
      name: "Search137 A",
      description: "described",
      tags: ["search137"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search137-b",
      name: "Search137 B",
      description: "",
      tags: [],
      timeoutMs: 0,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search137-c",
      name: "Search137 C",
      description: "also described here",
      tags: ["search137"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search137-d",
      name: "Search137 D",
      description: "",
      tags: [],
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
    for (const id of ["search137-a", "search137-d"])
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
    const scoped = (params) => query({ q: "search137", ...params });
    const hour = String(new Date().getUTCHours());

    // 📌 拡張区分とその除外。
    assert.deepEqual(
      ids(
        (await scoped({ extendedCategory: "pinned-set-described-tagged" }))
          .body,
      ),
      ["search137-a"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            extendedCategory: "pinned-default-undescribed-untagged",
          })
        ).body,
      ),
      ["search137-d"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            extendedCategory: "unpinned-unlimited-undescribed-untagged",
          })
        ).body,
      ),
      ["search137-b"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            extendedCategory: "unpinned-default-described-tagged",
          })
        ).body,
      ),
      ["search137-c"],
    );
    assert.equal(
      ids(
        (
          await scoped({
            excludeExtendedCategory: "pinned-set-described-tagged",
          })
        ).body,
      ).length,
      3,
    );
    // 🗓️ 作成時・更新時とその除外（UTC）。
    assert.equal(ids((await scoped({ createdHour: hour })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeCreatedHour: hour })).body).length,
      0,
    );
    assert.equal(ids((await scoped({ updatedHour: hour })).body).length, 4);
    assert.equal(
      ids((await scoped({ excludeUpdatedHour: hour })).body).length,
      0,
    );
    // 🔤 最短項目（名前・説明・ID）の文字数範囲。
    // 最短は a=9 / b=0 / c=11 / d=0（説明なしは 0 文字）。
    assert.deepEqual(
      ids((await scoped({ minShortestLength: "9" })).body).sort(),
      ["search137-a", "search137-c"],
    );
    assert.deepEqual(
      ids((await scoped({ maxShortestLength: "0" })).body).sort(),
      ["search137-b", "search137-d"],
    );
    // ↕️ 拡張区分・時・最短文字数の並び。
    assert.deepEqual(ids((await scoped({ sort: "extended-category" })).body), [
      "search137-a",
      "search137-d",
      "search137-b",
      "search137-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "extended-category-desc" })).body),
      ["search137-c", "search137-b", "search137-d", "search137-a"],
    );
    assert.deepEqual(ids((await scoped({ sort: "created-hour-asc" })).body), [
      "search137-a",
      "search137-b",
      "search137-c",
      "search137-d",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "updated-hour-desc" })).body), [
      "search137-a",
      "search137-b",
      "search137-c",
      "search137-d",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "shortest-length-asc" })).body),
      ["search137-b", "search137-d", "search137-a", "search137-c"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "shortest-length-desc" })).body),
      ["search137-c", "search137-a", "search137-b", "search137-d"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    for (const value of [
      "pinned-set-described-tagged",
      "pinned-default-undescribed-untagged",
      "unpinned-unlimited-undescribed-untagged",
      "unpinned-default-described-tagged",
    ])
      assert.ok(
        counted.body.counts.extendedCategories.some(
          (entry) => entry.value === value && entry.count >= 1,
        ),
        value,
      );
    assert.equal(counted.body.counts.extendedCategories.length, 24);
    assert.ok(
      counted.body.counts.hours.created.some(
        (entry) => entry.hour === Number(hour) && entry.count >= 4,
      ),
    );
    assert.ok(
      counted.body.counts.hours.updated.some(
        (entry) => entry.hour === Number(hour) && entry.count >= 4,
      ),
    );
    // 📄 OpenAPI に新しい条件が載る。
    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/recipes"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "extendedCategory",
      "excludeExtendedCategory",
      "createdHour",
      "excludeUpdatedHour",
      "minShortestLength",
      "maxShortestLength",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/recipes"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("extended-category"));
    assert.ok(sortEnum.includes("shortest-length-desc"));

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          extendedCategory: "pinned-set-described-tagged",
          excludeExtendedCategory: "pinned-set-described-tagged",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          extendedCategory: "pinned-set-described-tagged",
          detailCategory: "pinned-default-described",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          extendedCategory: "pinned-set-described-untagged",
          tag: "search137",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          extendedCategory: "unpinned-unlimited-undescribed-untagged",
          hasTags: "true",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          pinned: "true",
          timeout: "set",
          hasDescription: "true",
          hasTags: "true",
          excludeExtendedCategory: "pinned-set-described-tagged",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ createdHour: hour, excludeCreatedHour: hour })).status,
      400,
    );
    assert.equal(
      (await scoped({ updatedHour: hour, excludeUpdatedHour: hour })).status,
      400,
    );
    assert.equal(
      (await scoped({ minShortestLength: "10", maxShortestLength: "1" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minShortestLength: "10", maxDescriptionLength: "9" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minShortestLength: "5", hasDescription: "false" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minShortestLength: "10", maxTotalLength: "29" }))
        .status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
