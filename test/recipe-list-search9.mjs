// 📚 レシピ一覧の検索拡充9のテスト
// 完全区分・作成／更新秒・名前・説明・ID の中央値項目の文字数と
// 名前・説明の単語数の範囲、新しい並び順、条件変換・画面接続を固定する。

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

describe("recipe list search 9", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      completeCategory:
        "pinned-set-described-tagged-spaced-description-spaced",
      excludeCompleteCategory:
        "unpinned-default-undescribed-untagged-compact-description-compact",
      createdSecond: "9",
      excludeCreatedSecond: "0",
      updatedSecond: "9",
      excludeUpdatedSecond: "1",
      minMedianLength: "1",
      maxMedianLength: "10",
      minNameWords: "1",
      maxNameWords: "3",
      minDescriptionWords: "1",
      maxDescriptionWords: "5",
      sort: "complete-category",
    });
    assert.equal(
      params.get("completeCategory"),
      "pinned-set-described-tagged-spaced-description-spaced",
    );
    assert.equal(
      params.get("excludeCompleteCategory"),
      "unpinned-default-undescribed-untagged-compact-description-compact",
    );
    assert.equal(params.get("createdSecond"), "9");
    assert.equal(params.get("excludeCreatedSecond"), "0");
    assert.equal(params.get("updatedSecond"), "9");
    assert.equal(params.get("excludeUpdatedSecond"), "1");
    assert.equal(params.get("minMedianLength"), "1");
    assert.equal(params.get("maxMedianLength"), "10");
    assert.equal(params.get("minNameWords"), "1");
    assert.equal(params.get("maxNameWords"), "3");
    assert.equal(params.get("minDescriptionWords"), "1");
    assert.equal(params.get("maxDescriptionWords"), "5");
    assert.equal(params.get("sort"), "complete-category");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-described-tagged-spaced-description-spaced",
        createdSecond: "9",
        updatedSecond: "9",
        minMedianLength: "1",
        minNameWords: "1",
        minDescriptionWords: "1",
      }),
      6,
    );
    // ⚠️ 重なり・矛盾・逆転は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-described-tagged-spaced-description-spaced",
        excludeCompleteCategory:
          "pinned-set-described-tagged-spaced-description-spaced",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-described-tagged-spaced-description-spaced",
        fullCategory: "pinned-default-described-tagged-spaced",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-undescribed-tagged-spaced-description-spaced",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-described-tagged-spaced-description-spaced",
        maxDescriptionWords: "1",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        completeCategory:
          "pinned-set-described-tagged-spaced-description-compact",
        minDescriptionWords: "2",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        pinnedOnly: true,
        timeout: "set",
        hasDescription: "true",
        hasTags: "true",
        maxNameLength: "0",
        maxDescriptionWords: "1",
        excludeCompleteCategory:
          "pinned-set-described-tagged-compact-description-compact",
      }),
      "complete-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        fullCategory: "pinned-set-described-tagged-spaced",
        maxNameWords: "1",
      }),
      "full-category",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdSecond: "9",
        excludeCreatedSecond: "9",
      }),
      "second",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedSecond: "9",
        excludeUpdatedSecond: "9",
      }),
      "second",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minMedianLength: "10",
        maxMedianLength: "1",
      }),
      "median-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minMedianLength: "20",
        maxLongestLength: "14",
      }),
      "median-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minNameWords: "3",
        maxNameWords: "1",
      }),
      "name-words",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        maxNameWords: "0",
      }),
      "name-words",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minDescriptionWords: "2",
        hasDescription: "false",
      }),
      "description-words",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        maxDescriptionWords: "0",
        hasDescription: "true",
      }),
      "description-words",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの完全区分で絞り込み/);
    assert.match(app, /レシピの除外完全区分で絞り込み/);
    assert.match(app, /レシピの作成秒で絞り込み/);
    assert.match(app, /レシピの除外更新秒で絞り込み/);
    assert.match(app, /レシピの最小中央値項目文字数/);
    assert.match(app, /レシピの名前の単語数下限/);
    assert.match(app, /レシピの説明の単語数下限/);
    assert.match(app, /value="complete-category"/);
    assert.match(app, /value="created-second-asc"/);
    assert.match(app, /value="updated-second-desc"/);
    assert.match(app, /value="median-length-asc"/);
    assert.match(app, /value="name-words-asc"/);
    assert.match(app, /value="description-words-desc"/);
    assert.match(i18n, /Filter recipes by complete category/);
    assert.match(i18n, /Filter recipes by created second/);
    assert.match(i18n, /Recipe complete category order/);
  });

  it("API で完全区分・秒・中央値項目・単語数と並び順を使える", async () => {
    const alpha = {
      id: "search165-a",
      name: "Search165 A",
      description: "two words here",
      tags: ["search165"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search165-b",
      name: "Search165B",
      description: "",
      tags: [],
      timeoutMs: 0,
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search165-c",
      name: "Search165 C",
      description: "single",
      tags: ["search165"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const delta = {
      id: "search165-d",
      name: "Search165D",
      description: "also two",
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
    for (const id of ["search165-a", "search165-d"])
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
    const scoped = (params) => query({ q: "search165", ...params });

    // 📌 完全区分とその除外。
    assert.deepEqual(
      ids(
        (
          await scoped({
            completeCategory:
              "pinned-set-described-tagged-spaced-description-spaced",
          })
        ).body,
      ),
      ["search165-a"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            completeCategory:
              "pinned-default-described-untagged-compact-description-spaced",
          })
        ).body,
      ),
      ["search165-d"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            completeCategory:
              "unpinned-unlimited-undescribed-untagged-compact-description-compact",
          })
        ).body,
      ),
      ["search165-b"],
    );
    assert.deepEqual(
      ids(
        (
          await scoped({
            completeCategory:
              "unpinned-default-described-tagged-spaced-description-compact",
          })
        ).body,
      ),
      ["search165-c"],
    );
    assert.equal(
      ids(
        (
          await scoped({
            excludeCompleteCategory:
              "pinned-set-described-tagged-spaced-description-spaced",
          })
        ).body,
      ).length,
      3,
    );
    // 🗓️ 作成秒・更新秒とその除外（UTC）。秒の境界をまたいでも
    // 壊れないよう、alpha の記録から秒を取る。
    const listed = (await scoped({})).body;
    const alphaRecord = listed.recipes.find(
      (item) => item.id === "search165-a",
    );
    const createdSecond = String(
      new Date(alphaRecord.createdAt).getUTCSeconds(),
    );
    const updatedSecond = String(
      new Date(alphaRecord.updatedAt).getUTCSeconds(),
    );
    assert.ok(
      ids((await scoped({ createdSecond })).body).includes("search165-a"),
    );
    assert.ok(
      !ids(
        (await scoped({ excludeCreatedSecond: createdSecond })).body,
      ).includes("search165-a"),
    );
    assert.ok(
      ids((await scoped({ updatedSecond })).body).includes("search165-a"),
    );
    assert.ok(
      !ids(
        (await scoped({ excludeUpdatedSecond: updatedSecond })).body,
      ).includes("search165-a"),
    );
    // 🔤 名前・説明・ID の中央値項目の文字数範囲。
    // 中央値項目は a=11 / b=10 / c=11 / d=10（説明なしは 0 文字）。
    assert.deepEqual(
      ids((await scoped({ minMedianLength: "11" })).body).sort(),
      ["search165-a", "search165-c"],
    );
    assert.deepEqual(
      ids((await scoped({ maxMedianLength: "10" })).body).sort(),
      ["search165-b", "search165-d"],
    );
    // 🔤 名前・説明の単語数の範囲（説明なしは 0）。
    assert.deepEqual(
      ids((await scoped({ minNameWords: "2" })).body).sort(),
      ["search165-a", "search165-c"],
    );
    assert.deepEqual(
      ids((await scoped({ maxNameWords: "1" })).body).sort(),
      ["search165-b", "search165-d"],
    );
    assert.deepEqual(
      ids((await scoped({ minDescriptionWords: "2" })).body).sort(),
      ["search165-a", "search165-d"],
    );
    assert.deepEqual(
      ids((await scoped({ maxDescriptionWords: "1" })).body).sort(),
      ["search165-b", "search165-c"],
    );
    assert.deepEqual(
      ids((await scoped({ minDescriptionWords: "3" })).body),
      ["search165-a"],
    );
    // ↕️ 完全区分・秒・中央値項目・単語数の並び。
    assert.deepEqual(ids((await scoped({ sort: "complete-category" })).body), [
      "search165-a",
      "search165-d",
      "search165-b",
      "search165-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "complete-category-desc" })).body),
      ["search165-c", "search165-b", "search165-d", "search165-a"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "created-second-asc" })).body).sort(),
      ["search165-a", "search165-b", "search165-c", "search165-d"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "updated-second-desc" })).body).sort(),
      ["search165-a", "search165-b", "search165-c", "search165-d"],
    );
    assert.deepEqual(ids((await scoped({ sort: "median-length-asc" })).body), [
      "search165-b",
      "search165-d",
      "search165-a",
      "search165-c",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "median-length-desc" })).body),
      ["search165-a", "search165-c", "search165-b", "search165-d"],
    );
    assert.deepEqual(ids((await scoped({ sort: "name-words-asc" })).body), [
      "search165-b",
      "search165-d",
      "search165-a",
      "search165-c",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "name-words-desc" })).body), [
      "search165-a",
      "search165-c",
      "search165-b",
      "search165-d",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "description-words-asc" })).body),
      ["search165-b", "search165-c", "search165-d", "search165-a"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "description-words-desc" })).body),
      ["search165-a", "search165-d", "search165-c", "search165-b"],
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    for (const value of [
      "pinned-set-described-tagged-spaced-description-spaced",
      "pinned-default-described-untagged-compact-description-spaced",
      "unpinned-unlimited-undescribed-untagged-compact-description-compact",
      "unpinned-default-described-tagged-spaced-description-compact",
    ])
      assert.ok(
        counted.body.counts.completeCategories.some(
          (entry) => entry.value === value && entry.count >= 1,
        ),
        value,
      );
    assert.equal(counted.body.counts.completeCategories.length, 96);
    assert.ok(
      counted.body.counts.seconds.created.some(
        (entry) => entry.second === Number(createdSecond) && entry.count >= 1,
      ),
    );
    assert.ok(
      counted.body.counts.seconds.updated.some(
        (entry) => entry.second === Number(updatedSecond) && entry.count >= 1,
      ),
    );
    // 🔐 秘密値や説明本文は集計に含めない。
    assert.ok(!JSON.stringify(counted.body.counts).includes("secret"));
    assert.ok(!JSON.stringify(counted.body.counts).includes("two words here"));
    assert.ok(!JSON.stringify(counted.body).includes("secret"));
    // 📄 OpenAPI に新しい条件が載る。
    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/recipes"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "completeCategory",
      "excludeCompleteCategory",
      "createdSecond",
      "excludeUpdatedSecond",
      "minMedianLength",
      "maxMedianLength",
      "minNameWords",
      "maxNameWords",
      "minDescriptionWords",
      "maxDescriptionWords",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/recipes"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("complete-category"));
    assert.ok(sortEnum.includes("description-words-desc"));

    // ⚠️ 重なり・矛盾・逆転・未知パラメータは 400。
    assert.equal(
      (
        await scoped({
          completeCategory:
            "pinned-set-described-tagged-spaced-description-spaced",
          excludeCompleteCategory:
            "pinned-set-described-tagged-spaced-description-spaced",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          completeCategory:
            "pinned-set-described-tagged-spaced-description-spaced",
          fullCategory: "pinned-default-described-tagged-spaced",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          completeCategory:
            "pinned-set-undescribed-tagged-spaced-description-spaced",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          completeCategory:
            "pinned-set-described-tagged-spaced-description-spaced",
          maxDescriptionWords: "1",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          completeCategory:
            "pinned-set-described-tagged-spaced-description-compact",
          minDescriptionWords: "2",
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
          maxDescriptionWords: "1",
          excludeCompleteCategory:
            "pinned-set-described-tagged-compact-description-compact",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          fullCategory: "pinned-set-described-tagged-spaced",
          maxNameWords: "1",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          createdSecond,
          excludeCreatedSecond: createdSecond,
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          updatedSecond,
          excludeUpdatedSecond: updatedSecond,
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minMedianLength: "10", maxMedianLength: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minMedianLength: "20", maxLongestLength: "14" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ minMedianLength: "10", maxTotalLength: "19" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minNameWords: "3", maxNameWords: "1" })).status,
      400,
    );
    assert.equal((await scoped({ maxNameWords: "0" })).status, 400);
    assert.equal(
      (await scoped({ minNameWords: "3", maxNameLength: "4" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minDescriptionWords: "2",
          hasDescription: "false",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          maxDescriptionWords: "0",
          hasDescription: "true",
        })
      ).status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
