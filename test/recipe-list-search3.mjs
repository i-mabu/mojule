// 📚 レシピ一覧の検索拡充3のテスト
// 作成年／更新年・名前／説明文字数・最新版の由来・モジュール再利用・
// 履歴件数の範囲と新しい並び順、条件変換・画面接続を固定する。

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

describe("recipe list search 3", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      createdYear: "2026",
      excludeCreatedYear: "2025",
      updatedYear: "2026",
      excludeUpdatedYear: "2024",
      minNameLength: "3",
      maxNameLength: "20",
      minDescriptionLength: "1",
      maxDescriptionLength: "100",
      lastSource: "restore",
      excludeLastSource: "save",
      reusesModule: "true",
      minHistory: "2",
      maxHistory: "5",
      sort: "history-desc",
    });
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("updatedYear"), "2026");
    assert.equal(params.get("excludeUpdatedYear"), "2024");
    assert.equal(params.get("minNameLength"), "3");
    assert.equal(params.get("maxNameLength"), "20");
    assert.equal(params.get("minDescriptionLength"), "1");
    assert.equal(params.get("maxDescriptionLength"), "100");
    assert.equal(params.get("lastSource"), "restore");
    assert.equal(params.get("excludeLastSource"), "save");
    assert.equal(params.get("reusesModule"), "true");
    assert.equal(params.get("minHistory"), "2");
    assert.equal(params.get("maxHistory"), "5");
    assert.equal(params.get("sort"), "history-desc");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        createdYear: "2026",
        minNameLength: "3",
        lastSource: "restore",
        reusesModule: "true",
        minHistory: "2",
      }),
      5,
    );
    // ⚠️ 逆転・重なり・矛盾は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minNameLength: "20",
        maxNameLength: "3",
      }),
      "name-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minDescriptionLength: "100",
        maxDescriptionLength: "1",
      }),
      "description-length",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minHistory: "5",
        maxHistory: "2",
      }),
      "history",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdYear: "2026",
        excludeCreatedYear: "2026",
      }),
      "year",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        updatedYear: "2026",
        excludeUpdatedYear: "2026",
      }),
      "year",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        lastSource: "save",
        excludeLastSource: "save",
      }),
      "last-source",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        hasDescription: "false",
        minDescriptionLength: "1",
      }),
      "has-description",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        hasDescription: "true",
        maxDescriptionLength: "0",
      }),
      "has-description",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /レシピの作成年で絞り込み/);
    assert.match(app, /レシピの除外更新年で絞り込み/);
    assert.match(app, /レシピの最小名前文字数/);
    assert.match(app, /レシピの最小説明文字数/);
    assert.match(app, /レシピの最新版の由来で絞り込み/);
    assert.match(app, /レシピのモジュール再利用で絞り込み/);
    assert.match(app, /レシピの最小履歴件数/);
    assert.match(app, /value="name-length-asc"/);
    assert.match(app, /value="history-desc"/);
    assert.match(app, /value="pinned-at-desc"/);
    assert.match(app, /value="unpinned-first"/);
    // 🚫 レシピ一覧では使えない並び順の選択肢は残さない。
    const section = app.slice(
      app.indexOf('id="saved-recipes-title"'),
      app.indexOf('id="saved-recipes-title"') + 20000,
    );
    assert.doesNotMatch(section, /value="ports-asc"/);
    assert.doesNotMatch(section, /value="license-asc"/);
    assert.doesNotMatch(section, /value="restored-first"/);
    assert.match(i18n, /Filter recipes by created year/);
    assert.match(i18n, /Filter recipes by module reuse/);
    assert.match(i18n, /Non-favorites first/);
  });

  it("API で年・文字数・由来・再利用・履歴と並び順を使える", async () => {
    const alpha = {
      id: "search89-a",
      name: "Search89 A",
      description: "short",
      tags: ["search89"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "ctx1", moduleId: "text.context" },
        { id: "ctx2", moduleId: "text.context" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const beta = {
      id: "search89-bb",
      name: "Search89 Longer Name",
      description: "",
      tags: ["search89"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    const gamma = {
      id: "search89-ccc",
      name: "Search89 Mid",
      description: "a longer description",
      tags: ["search89"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "ctx", moduleId: "text.context" },
        { id: "out", moduleId: "output.markdown" },
      ],
    };
    for (const recipe of [alpha, beta, gamma])
      assert.equal(
        (
          await api("/api/recipes", {
            method: "POST",
            body: JSON.stringify(recipe),
          })
        ).status,
        201,
      );
    // 🕘 alpha は更新後に第 1 版へ復元し、履歴 3 件・最新版は復元にする。
    assert.equal(
      (
        await api("/api/recipes/search89-a", {
          method: "PUT",
          body: JSON.stringify(alpha),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await api("/api/recipes/search89-a/versions/1/restore", {
          method: "POST",
          body: "{}",
        })
      ).status,
      200,
    );
    // 🕘 gamma は更新だけして履歴 2 件・最新版は通常保存にする。
    assert.equal(
      (
        await api("/api/recipes/search89-ccc", {
          method: "PUT",
          body: JSON.stringify(gamma),
        })
      ).status,
      200,
    );
    // 📌 beta だけお気に入りにする。
    assert.equal(
      (
        await api("/api/recipes/search89-bb/pin", {
          method: "PUT",
          body: JSON.stringify({ pinned: true }),
        })
      ).status,
      200,
    );

    const query = (params) =>
      api(`/api/recipes?${new URLSearchParams(params).toString()}`);
    const scoped = (params) => query({ q: "search89", ...params });
    const year = String(new Date().getUTCFullYear());

    // 🗓️ 作成年・更新年とその除外（UTC の年）。
    assert.equal(ids((await scoped({ createdYear: year })).body).length, 3);
    assert.equal(
      ids((await scoped({ excludeCreatedYear: year })).body).length,
      0,
    );
    assert.equal(ids((await scoped({ updatedYear: year })).body).length, 3);
    assert.equal(
      ids((await scoped({ excludeUpdatedYear: year })).body).length,
      0,
    );
    // 🔤 名前・説明の文字数範囲。
    assert.deepEqual(
      ids((await scoped({ minNameLength: "12" })).body).sort(),
      ["search89-bb", "search89-ccc"],
    );
    assert.deepEqual(ids((await scoped({ maxNameLength: "10" })).body), [
      "search89-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ minDescriptionLength: "6" })).body),
      ["search89-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ maxDescriptionLength: "5" })).body).sort(),
      ["search89-a", "search89-bb"],
    );
    // 🕘 最新版の由来とその除外。
    assert.deepEqual(ids((await scoped({ lastSource: "restore" })).body), [
      "search89-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ lastSource: "save" })).body).sort(),
      ["search89-bb", "search89-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ excludeLastSource: "restore" })).body).sort(),
      ["search89-bb", "search89-ccc"],
    );
    // 🧩 同じモジュールの再利用。
    assert.deepEqual(ids((await scoped({ reusesModule: "true" })).body), [
      "search89-a",
    ]);
    assert.deepEqual(
      ids((await scoped({ reusesModule: "false" })).body).sort(),
      ["search89-bb", "search89-ccc"],
    );
    // 🕘 履歴件数の範囲。
    assert.deepEqual(ids((await scoped({ minHistory: "2" })).body).sort(), [
      "search89-a",
      "search89-ccc",
    ]);
    assert.deepEqual(ids((await scoped({ maxHistory: "1" })).body), [
      "search89-bb",
    ]);
    // ↕️ 文字数・ID・履歴・ピン留め日時・お気に入りでないもの優先の並び。
    assert.deepEqual(ids((await scoped({ sort: "name-length-asc" })).body), [
      "search89-a",
      "search89-ccc",
      "search89-bb",
    ]);
    assert.deepEqual(
      ids((await scoped({ sort: "name-length-desc" })).body),
      ["search89-bb", "search89-ccc", "search89-a"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "description-length-asc" })).body),
      ["search89-bb", "search89-a", "search89-ccc"],
    );
    assert.deepEqual(
      ids((await scoped({ sort: "description-length-desc" })).body),
      ["search89-ccc", "search89-a", "search89-bb"],
    );
    assert.deepEqual(ids((await scoped({ sort: "id-asc" })).body), [
      "search89-a",
      "search89-bb",
      "search89-ccc",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "id-desc" })).body), [
      "search89-ccc",
      "search89-bb",
      "search89-a",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "history-desc" })).body), [
      "search89-a",
      "search89-ccc",
      "search89-bb",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "history-asc" })).body), [
      "search89-bb",
      "search89-ccc",
      "search89-a",
    ]);
    // 📌 ピン留め日時が無いものは後ろ（同点は名前順）。
    assert.deepEqual(ids((await scoped({ sort: "pinned-at-desc" })).body), [
      "search89-bb",
      "search89-a",
      "search89-ccc",
    ]);
    const unpinnedFirst = ids(
      (await scoped({ sort: "unpinned-first" })).body,
    );
    assert.equal(unpinnedFirst[unpinnedFirst.length - 1], "search89-bb");
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    assert.ok(
      counted.body.counts.years.created.some(
        (entry) => entry.year === Number(year) && entry.count >= 3,
      ),
    );
    assert.ok(
      counted.body.counts.years.updated.some(
        (entry) => entry.year === Number(year) && entry.count >= 3,
      ),
    );
    assert.ok(counted.body.counts.lastSource.restore >= 1);
    assert.ok(counted.body.counts.lastSource.save >= 2);
    assert.ok(counted.body.counts.moduleReuse.reused >= 1);
    assert.ok(counted.body.counts.moduleReuse.single >= 2);

    // ⚠️ 逆転・重なり・矛盾・未知パラメータは 400。
    assert.equal(
      (await scoped({ minNameLength: "20", maxNameLength: "3" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          minDescriptionLength: "100",
          maxDescriptionLength: "1",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ minHistory: "5", maxHistory: "2" })).status,
      400,
    );
    assert.equal(
      (await scoped({ createdYear: year, excludeCreatedYear: year })).status,
      400,
    );
    assert.equal(
      (await scoped({ updatedYear: year, excludeUpdatedYear: year })).status,
      400,
    );
    assert.equal(
      (await scoped({ lastSource: "save", excludeLastSource: "save" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ hasDescription: "false", minDescriptionLength: "1" }))
        .status,
      400,
    );
    assert.equal(
      (await scoped({ hasDescription: "true", maxDescriptionLength: "0" }))
        .status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
