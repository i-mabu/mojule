// 📚 レシピ一覧の検索拡充のテスト
// 複数語・除外・引用句・検索対象・除外タグ・作成期間・版範囲・
// 説明の有無・関連度順と、条件変換・画面接続を固定する。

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
    tags: ["search65"],
    nodes: [
      { id: "in", moduleId: "input.message" },
      { id: "out", moduleId: "output.markdown" },
    ],
    ...extra,
  };
}
const ids = (body) => body.recipes.map((item) => item.id);

describe("recipe list search", () => {
  it("新しい条件を API のクエリへ変換する", () => {
    const params = recipeListParams({
      ...emptyRecipeListFilters,
      query: "alpha -beta",
      match: "config",
      excludeTags: ["archive"],
      createdFrom: "2026-01-02",
      createdTo: "2026-01-03",
      minVersion: "2",
      maxVersion: "5",
      hasDescription: "true",
      sort: "relevance",
    });
    assert.equal(params.get("q"), "alpha -beta");
    assert.equal(params.get("match"), "config");
    assert.deepEqual(params.getAll("excludeTag"), ["archive"]);
    assert.ok(params.get("createdFrom").endsWith("Z"));
    assert.ok(params.get("createdTo").endsWith("Z"));
    assert.equal(params.get("minVersion"), "2");
    assert.equal(params.get("maxVersion"), "5");
    assert.equal(params.get("hasDescription"), "true");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(
      activeRecipeListFilterCount({
        ...emptyRecipeListFilters,
        match: "name",
        excludeTags: ["archive"],
        createdFrom: "2026-01-01",
        minVersion: "2",
        hasDescription: "false",
      }),
      5,
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        createdFrom: "2026-01-03",
        createdTo: "2026-01-02",
      }),
      "created-period",
    );
    assert.equal(
      recipeListFilterError({
        ...emptyRecipeListFilters,
        minVersion: "5",
        maxVersion: "2",
      }),
      "version",
    );
  });

  it("検索対象・除外タグ・作成期間・版・説明の部品を画面へ組み込む", () => {
    assert.match(app, /レシピ検索の対象/);
    assert.match(app, /除外タグで絞り込み/);
    assert.match(app, /作成期間のプリセット/);
    assert.match(app, /レシピの最小版/);
    assert.match(app, /説明の有無/);
    assert.match(app, /関連度の高い順/);
    assert.match(app, /recipeCounts/);
    assert.match(i18n, /Search everywhere/);
    assert.match(i18n, /Most relevant/);
    assert.match(i18n, /Filter by excluded tag/);
  });

  it("API で複数語・除外・引用句・対象・関連度を使える", async () => {
    const alpha = recipe("search65-alpha", "Search65 Alpha Report", {
      description: "regular summary",
      tags: ["search65", "search65-daily"],
      nodes: [
        { id: "in", moduleId: "input.message" },
        {
          id: "branch",
          moduleId: "control.branch",
          config: {
            operator: "contains",
            value: "urgent keyword",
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
            recipe("search65-beta", "Search65 Beta", {
              tags: ["search65", "archive"],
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
            recipe("search65-gamma", "Gamma search65", {
              description: "alpha notes",
            }),
          ),
        })
      ).status,
      201,
    );
    // 🕘 alpha だけ版を進めて版範囲・版順を確認できるようにする。
    assert.equal(
      (await api("/api/recipes", { method: "POST", body: JSON.stringify(alpha) }))
        .status,
      201,
    );

    const query = (params) =>
      api(`/api/recipes?${new URLSearchParams(params).toString()}`);

    // 🔎 空白区切りはすべて含むもの、引用句はそのままの並び。
    assert.deepEqual(ids((await query({ q: "alpha report" })).body), [
      "search65-alpha",
    ]);
    assert.deepEqual(ids((await query({ q: '"alpha report"' })).body), [
      "search65-alpha",
    ]);
    assert.equal((await query({ q: '"report alpha"' })).body.total, 0);
    // 🚫 -語は除外する。
    assert.deepEqual(
      ids((await query({ q: "search65 -beta" })).body).sort(),
      ["search65-alpha", "search65-gamma"],
    );
    // 🎯 検索対象を絞れる。ノード設定の文字列も対象になる。
    assert.deepEqual(ids((await query({ q: "alpha", match: "name" })).body), [
      "search65-alpha",
    ]);
    assert.deepEqual(
      ids((await query({ q: "alpha", match: "description" })).body),
      ["search65-gamma"],
    );
    assert.deepEqual(
      ids((await query({ q: "urgent", match: "config" })).body),
      ["search65-alpha"],
    );
    assert.deepEqual(ids((await query({ q: "urgent" })).body), [
      "search65-alpha",
    ]);
    assert.deepEqual(ids((await query({ q: "search65-daily", match: "tag" })).body), [
      "search65-alpha",
    ]);
    // 🏷️ 除外タグ・説明の有無・版範囲。
    assert.deepEqual(
      ids((await query({ q: "search65", excludeTag: "archive" })).body).sort(),
      ["search65-alpha", "search65-gamma"],
    );
    assert.deepEqual(
      ids((await query({ q: "search65", hasDescription: "false" })).body),
      ["search65-beta"],
    );
    assert.deepEqual(
      ids((await query({ q: "search65", minVersion: "2" })).body),
      ["search65-alpha"],
    );
    // ⭐ 関連度は名前の一致を説明の一致より先に置く。
    assert.deepEqual(
      ids((await query({ q: "alpha", sort: "relevance" })).body),
      ["search65-alpha", "search65-gamma"],
    );
    assert.equal(
      ids((await query({ q: "search65", sort: "version-desc" })).body)[0],
      "search65-alpha",
    );
    assert.equal(
      ids((await query({ q: "search65", sort: "created-asc" })).body)[0],
      "search65-alpha",
    );
    // 🗓️ 作成期間は未来だけを指定すると該当なしになる。
    assert.equal(
      (
        await query({
          q: "search65",
          createdFrom: "2999-01-01T00:00:00.000Z",
        })
      ).body.total,
      0,
    );
    // 🔢 件数集計は絞り込み前の全件から数える。
    const counted = await query({ q: "search65" });
    assert.ok(counted.body.counts.withDescription >= 2);
    assert.ok(counted.body.counts.withoutDescription >= 1);
    assert.ok(counted.body.counts.timeout.default >= 3);
    assert.ok(counted.body.totalAll >= counted.body.total);

    // ⚠️ 不正な対象・逆転した範囲は 400。
    assert.equal((await query({ match: "everything" })).status, 400);
    assert.equal(
      (
        await query({
          createdFrom: "2026-01-03T00:00:00.000Z",
          createdTo: "2026-01-02T00:00:00.000Z",
        })
      ).status,
      400,
    );
    assert.equal(
      (await query({ minVersion: "5", maxVersion: "2" })).status,
      400,
    );
  });
});
