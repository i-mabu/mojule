// 📚 レシピ一覧の検索拡充8のテスト
// 全区分・作成／更新分・名前・説明・ID の最長と最短の文字数差の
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

describe("recipe list search 8", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      fullCategory: "pinned-set-described-tagged-spaced",
      excludeFullCategory: "unpinned-default-undescribed-untagged-compact",
      createdMinute: "9",
      excludeCreatedMinute: "0",
      updatedMinute: "9",
      excludeUpdatedMinute: "1",
      minLengthSpread: "1",
      maxLengthSpread: "10",
      sort: "full-category",
    });
    assert.equal(
      params.get("fullCategory"),
      "pinned-set-described-tagged-spaced",
    );
    assert.equal(
      params.get("excludeFullCategory"),
      "unpinned-default-undescribed-untagged-compact",
    );
    assert.equal(params.get("createdMinute"), "9");
    assert.equal(params.get("excludeCreatedMinute"), "0");
    assert.equal(params.get("updatedMinute"), "9");
    assert.equal(params.get("excludeUpdatedMinute"), "1");
    assert.equal(params.get("minLengthSpread"), "1");
    assert.equal(params.get("maxLengthSpread"), "10");
    assert.equal(params.get("sort"), "full-category");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-tagged-spaced",
        createdMinute: "9",
        updatedMinute: "9",
        minLengthSpread: "1",
      }),
      4,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-tagged-spaced",
        excludeFullCategory: "pinned-set-described-tagged-spaced",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-tagged-spaced",
        extendedCategory: "pinned-default-described-tagged",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-untagged-spaced",
        tags: ["x"],
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "unpinned-unlimited-undescribed-untagged-compact",
        hasTags: "true",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-tagged-spaced",
        maxNameLength: "0",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        pinnedOnly: true,
        timeout: "set",
        hasDescription: "true",
        hasTags: "true",
        maxNameLength: "0",
        excludeFullCategory: "pinned-set-described-tagged-compact",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdMinute: "9",
        excludeCreatedMinute: "9",
      }),
      "minute",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedMinute: "9",
        excludeUpdatedMinute: "9",
      }),
      "minute",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minLengthSpread: "10",
        maxLengthSpread: "1",
      }),
      "length-spread",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minDescriptionLength: "20",
        maxNameLength: "5",
        maxLengthSpread: "10",
      }),
      "length-spread",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minLengthSpread: "10",
        minShortestLength: "5",
        maxLongestLength: "14",
      }),
      "length-spread",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの全区分で絞り込み/);
    assert.match(app, /レシピの除外全区分で絞り込み/);
    assert.match(app, /レシピの作成分で絞り込み/);
    assert.match(app, /レシピの除外更新分で絞り込み/);
    assert.match(app, /レシピの最小文字数差/);
    assert.match(app, /value="full-category"/);
    assert.match(app, /value="created-minute-asc"/);
    assert.match(app, /value="updated-minute-desc"/);
    assert.match(app, /value="length-spread-asc"/);
    assert.match(i18n, /Filter recipes by full category/);
    assert.match(i18n, /Filter recipes by created minute/);
    assert.match(i18n, /Recipe full category order/);
  });

  it("API で全区分・分・文字数差と並び順を使える", async () => {
    const alpha = {
      id: "search150-a",
      name: "Search150 A",
      description: "described",
      tags: ["search150"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search150-b",
      name: "Search150B",
      description: "",
      tags: [],
      timeoutMs: 0,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search150-c",
      name: "Search150 C",
      description: "also described here",
      tags: ["search150"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search150-d",
      name: "Search150D",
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
    for (const id of ["search150-a", "search150-d"])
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
    const scoped = (params) => query({ q: "search150", ...params });

    // 📌 全区分とその除外。
    assert.deepEqual(
      ids(
        (
          await scoped({
            fullCategory: "pinned-set-described-tagged-spaced",
          })
        ).body,
      ),
      ["search150-a"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            fullCategory: "pinned-default-undescribed-untagged-compact",
          })
        ).body,
      ),
      ["search150-d"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            fullCategory: "unpinned-unlimited-undescribed-untagged-compact",
          })
        ).body,
      ),
      ["search150-b"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            fullCategory: "unpinned-default-described-tagged-spaced",
          })
        ).body,
      ),
      ["search150-c"],
    );
    assert.equal(
      ids(
        (
          await scoped({
            excludeFullCategory: "pinned-set-described-tagged-spaced",
          })
        ).body,
      ).length,
      3,
    );
    // 🗓️ 作成分・更新分とその除外（UTC）。分の境界をまたいでも
    // 壊れないよう、alpha の記録から分を取る。
    const listed = (await scoped({})).body;
    const alphaRecord = listed.recipes.find(
      (item) => item.id === "search150-a",
    );
    const createdMinute = String(
      new Date(alphaRecord.createdAt).getUTCMinutes(),
    );
    const updatedMinute = String(
      new Date(alphaRecord.updatedAt).getUTCMinutes(),
    );
    assert.ok(
      ids((await scoped({ createdMinute })).body).includes("search150-a"),
    );
    assert.ok(
      !ids((await scoped({ excludeCreatedMinute: createdMinute })).body).includes(
        "search150-a",
      ),
    );
    assert.ok(
      ids((await scoped({ updatedMinute })).body).includes("search150-a"),
    );
    assert.ok(
      !ids((await scoped({ excludeUpdatedMinute: updatedMinute })).body).includes(
        "search150-a",
      ),
    );
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    // 文字数差は a=2 / b=11 / c=8 / d=11（説明なしは 0 文字）。
    assert.deepEqual(
      ids((await scoped({ maxLengthSpread: "8" })).body).sort(),
      ["search150-a", "search150-c"],
    );
    assert.deepEqual(
      ids((await scoped({ minLengthSpread: "11" })).body).sort(),
      ["search150-b", "search150-d"],
    );
    // ↕️ 全区分・分・文字数差の並び。
    assert.deepEqual(ids((await scoped({ sort: "full-category" })).body), [
      "search150-a",
      "search150-d",
      "search150-b",
      "search150-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "full-category-desc" })).body),
      ["search150-c", "search150-b", "search150-d", "search150-a"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "created-minute-asc" })).body).sort(),
      ["search150-a", "search150-b", "search150-c", "search150-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "updated-minute-desc" })).body).sort(),
      ["search150-a", "search150-b", "search150-c", "search150-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "length-spread-asc" })).body),
      ["search150-a", "search150-c", "search150-b", "search150-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "length-spread-desc" })).body),
      ["search150-b", "search150-d", "search150-c", "search150-a"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    for (const value of [
      "pinned-set-described-tagged-spaced",
      "pinned-default-undescribed-untagged-compact",
      "unpinned-unlimited-undescribed-untagged-compact",
      "unpinned-default-described-tagged-spaced",
    ])
      assert.ok(
        counted.body.counts.fullCategories.some(
          (entry) => entry.value === value && entry.count >= 1,
        ),
        value,
      );
    assert.equal(counted.body.counts.fullCategories.length, 48);
    assert.ok(
      counted.body.counts.minutes.created.some(
        (entry) => entry.minute === Number(createdMinute) && entry.count >= 1,
      ),
    );
    assert.ok(
      counted.body.counts.minutes.updated.some(
        (entry) => entry.minute === Number(updatedMinute) && entry.count >= 1,
      ),
    );
    // 🔐 秘密値は一覧応答にも集計にも含めない。
    assert.ok(!JSON.stringify(counted.body).includes("secret"));
    // 📄 OpenAPI に新しい条件が載る。
    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/recipes"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "fullCategory",
      "excludeFullCategory",
      "createdMinute",
      "excludeUpdatedMinute",
      "minLengthSpread",
      "maxLengthSpread",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/recipes"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("full-category"));
    assert.ok(sortEnum.includes("length-spread-desc"));

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          fullCategory: "pinned-set-described-tagged-spaced",
          excludeFullCategory: "pinned-set-described-tagged-spaced",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          fullCategory: "pinned-set-described-tagged-spaced",
          extendedCategory: "pinned-default-described-tagged",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          fullCategory: "pinned-set-described-untagged-spaced",
          tag: "search150",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          fullCategory: "unpinned-unlimited-undescribed-untagged-compact",
          hasTags: "true",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          fullCategory: "pinned-set-described-tagged-spaced",
          maxNameLength: "0",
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
          maxNameLength: "0",
          excludeFullCategory: "pinned-set-described-tagged-compact",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          createdMinute,
          excludeCreatedMinute: createdMinute,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          updatedMinute,
          excludeUpdatedMinute: updatedMinute,
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minLengthSpread: "10", maxLengthSpread: "1" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minDescriptionLength: "20",
          maxNameLength: "5",
          maxLengthSpread: "10",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minLengthSpread: "10",
          minShortestLength: "5",
          maxLongestLength: "14",
        })
      ).status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
