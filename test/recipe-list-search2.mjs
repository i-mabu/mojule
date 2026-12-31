// 📚 レシピ一覧の検索拡充2のテスト
// 除外モジュール・お気に入りでないもの・タグ数／使用モジュール数／
// タイムアウト値の範囲・新しい並び順と、条件変換・画面接続を固定する。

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
function recipe(id, name, extra = {}) {
  return {
    id,
    name,
    description: "",
    tags: ["search77"],
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "out", moduleId: "output.markdown" },
    ],
    ...extra,
  };
}
const ids = (body) => body.recipes.map((item) => item.id);

describe("recipe list search 2", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      unpinnedOnly: true,
      excludeModuleId: "control.branch",
      minTags: "1",
      maxTags: "3",
      minModules: "2",
      maxModules: "4",
      minTimeoutSec: "5",
      maxTimeoutSec: "30",
      sort: "timeout-asc",
    });
    assert.equal(params.get("pinned"), "false");
    assert.equal(params.get("excludeModuleId"), "control.branch");
    assert.equal(params.get("minTags"), "1");
    assert.equal(params.get("maxTags"), "3");
    assert.equal(params.get("minModules"), "2");
    assert.equal(params.get("maxModules"), "4");
    // ⏱️ 画面の秒は API のミリ秒へ変換する。
    assert.equal(params.get("minTimeoutMs"), "5000");
    assert.equal(params.get("maxTimeoutMs"), "30000");
    assert.equal(params.get("sort"), "timeout-asc");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        unpinnedOnly: true,
        excludeModuleId: "control.branch",
        minTags: "1",
        minModules: "2",
        minTimeoutSec: "5",
      }),
      5,
    );
    // ⚠️ 重なり・逆転・矛盾は送信前に分かる。
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        moduleId: "control.branch",
        excludeModuleId: "control.branch",
      }),
      "module",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        tags: ["Daily"],
        excludeTags: ["daily"],
      }),
      "tag",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        pinnedOnly: true,
        unpinnedOnly: true,
      }),
      "pinned",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minTags: "3",
        maxTags: "1",
      }),
      "tags",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minModules: "4",
        maxModules: "2",
      }),
      "modules",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minTimeoutSec: "30",
        maxTimeoutSec: "5",
      }),
      "timeout-range",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        hasTags: "false",
        minTags: "1",
      }),
      "has-tags",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        timeout: "default",
        minTimeoutSec: "5",
      }),
      "timeout-setting",
    );
  });

  it("新しい条件の部品を画面へ組み込む", () => {
    assert.match(app, /お気に入りでないものだけ表示/);
    assert.match(app, /除外モジュールで絞り込み/);
    assert.match(app, /レシピの最小タグ数/);
    assert.match(app, /レシピの最小使用モジュール数/);
    assert.match(app, /レシピの最小タイムアウト秒/);
    assert.match(app, /使用モジュールの少ない順/);
    assert.match(app, /タイムアウトの短い順/);
    // 🗓️ 既存 API の作成日時・版順も画面から選べる。
    assert.match(app, /value="created-desc"/);
    assert.match(app, /value="version-desc"/);
    assert.match(i18n, /Non-favorites only/);
    assert.match(i18n, /Filter by excluded module/);
    assert.match(i18n, /Fewest modules used/);
  });

  it("API で除外モジュール・範囲・並び順を使える", async () => {
    const alpha = recipe("search77-alpha", "Search77 Alpha", {
      tags: ["search77", "search77-daily", "search77-report"],
      timeoutMs: 5000,
      nodes: [
        { id: "in", moduleId: "input.message" },
        {
          id: "branch",
          moduleId: "control.branch",
          config: {
            operator: "contains",
            value: "urgent",
            whenTrue: "yes {text}",
            whenFalse: "no {text}",
          },
        },
        { id: "out", moduleId: "output.markdown" },
      ],
    });
    assert.equal(
      (await api("/api/recipes", { method: "POST", body: JSON.stringify(alpha) }))
        .status,
      201,
    );
    assert.equal(
      (
        await api("/api/recipes", {
          method: "POST",
          body: JSON.stringify(
            recipe("search77-beta", "Search77 Beta", {
              tags: ["search77"],
              timeoutMs: 30000,
            }),
          ),
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await api("/api/recipes", {
          method: "POST",
          body: JSON.stringify(
            recipe("search77-gamma", "Search77 Gamma", { tags: [] }),
          ),
        })
      ).status,
      201,
    );
    // 📌 alpha だけお気に入りにする。
    assert.equal(
      (
        await api("/api/recipes/search77-alpha/pin", {
          method: "PUT",
          body: JSON.stringify({ pinned: true }),
        })
      ).status,
      200,
    );

    const query = (params) =>
      api(`/api/recipes?${new URLSearchParams(params).toString()}`);
    const scoped = (params) => query({ q: "search77", ...params });

    // 🚫 除外モジュールとお気に入りでないもの。
    assert.deepEqual(
      ids((await scoped({ excludeModuleId: "control.branch" })).body).sort(),
      ["search77-beta", "search77-gamma"],
    );
    assert.deepEqual(ids((await scoped({ pinned: "false" })).body).sort(), [
      "search77-beta",
      "search77-gamma",
    ]);
    // 🏷️ タグ数・使用モジュール種類数の範囲。
    assert.deepEqual(ids((await scoped({ minTags: "2" })).body), [
      "search77-alpha",
    ]);
    assert.deepEqual(ids((await scoped({ maxTags: "0" })).body), [
      "search77-gamma",
    ]);
    assert.deepEqual(ids((await scoped({ minModules: "3" })).body), [
      "search77-alpha",
    ]);
    assert.deepEqual(ids((await scoped({ maxModules: "2" })).body).sort(), [
      "search77-beta",
      "search77-gamma",
    ]);
    // ⏱️ タイムアウト値の範囲は未指定を除く。
    assert.deepEqual(ids((await scoped({ maxTimeoutMs: "10000" })).body), [
      "search77-alpha",
    ]);
    assert.deepEqual(ids((await scoped({ minTimeoutMs: "10000" })).body), [
      "search77-beta",
    ]);
    // ↕️ タグ数・モジュール数・タイムアウト順（未指定は後ろ）。
    assert.deepEqual(ids((await scoped({ sort: "tags-desc" })).body), [
      "search77-alpha",
      "search77-beta",
      "search77-gamma",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "modules-asc" })).body), [
      "search77-beta",
      "search77-gamma",
      "search77-alpha",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "timeout-asc" })).body), [
      "search77-alpha",
      "search77-beta",
      "search77-gamma",
    ]);
    assert.deepEqual(ids((await scoped({ sort: "timeout-desc" })).body), [
      "search77-beta",
      "search77-alpha",
      "search77-gamma",
    ]);
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await scoped({});
    assert.ok(counted.body.counts.pinned >= 1);
    assert.ok(counted.body.counts.unpinned >= 2);
    assert.ok(
      counted.body.modules.some(
        (entry) => entry.moduleId === "control.branch" && entry.count >= 1,
      ),
    );

    // ⚠️ 逆転・重なり・矛盾・未知パラメータは 400。
    assert.equal((await scoped({ minTags: "3", maxTags: "1" })).status, 400);
    assert.equal(
      (await scoped({ minModules: "4", maxModules: "2" })).status,
      400,
    );
    assert.equal(
      (await scoped({ minTimeoutMs: "30000", maxTimeoutMs: "5000" })).status,
      400,
    );
    assert.equal(
      (
        await scoped({
          moduleId: "control.branch",
          excludeModuleId: "control.branch",
        })
      ).status,
      400,
    );
    assert.equal(
      (await scoped({ tag: "search77", excludeTag: "SEARCH77" })).status,
      400,
    );
    assert.equal(
      (await scoped({ hasTags: "false", minTags: "1" })).status,
      400,
    );
    assert.equal(
      (await scoped({ timeout: "default", minTimeoutMs: "5000" })).status,
      400,
    );
    assert.equal((await scoped({ unknown: "1" })).status, 400);
  });
});
