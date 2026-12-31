// 🧩 モジュール一覧の絞り込みのテスト
// 条件変換・画面接続と、API の新しい絞り込み・並び順・集計を固定する。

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
const source = read("client/src/module-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeMarketplaceListFilterCount,
  activeModuleListFilterCount,
  emptyMarketplaceListFilters,
  emptyModuleListFilters,
  marketplaceListParams,
  moduleListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210";
async function api(pathname) {
  const response = await fetch(`${base}${pathname}`);
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body };
}

describe("module list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = moduleListParams({
      ...emptyModuleListFilters,
      query: "  summarize  ",
      category: "transform",
      sort: "name-asc",
      inRecipeOnly: true,
    });
    assert.equal(params.get("q"), "summarize");
    assert.equal(params.get("category"), "transform");
    assert.equal(params.get("sort"), "name-asc");
    // 📌 「編集中だけ」は画面側で重ねるため API へ送らない。
    assert.equal(params.has("inRecipeOnly"), false);
    assert.equal(moduleListParams(emptyModuleListFilters).toString(), "");

    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      query: " context ",
      category: "knowledge",
      tags: ["core", "llm"],
      source: "bundled",
      available: "true",
      sort: "id-asc",
    });
    assert.equal(market.get("q"), "context");
    assert.equal(market.get("category"), "knowledge");
    assert.deepEqual(market.getAll("tag"), ["core", "llm"]);
    assert.equal(market.get("source"), "bundled");
    assert.equal(market.get("available"), "true");
    assert.equal(market.get("sort"), "id-asc");
    assert.equal(
      marketplaceListParams(emptyMarketplaceListFilters).toString(),
      "",
    );
  });

  it("有効な条件数を数える", () => {
    assert.equal(activeModuleListFilterCount(emptyModuleListFilters), 0);
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        query: "x",
        category: "input",
        inRecipeOnly: true,
        sort: "id-asc",
      }),
      4,
    );
    assert.equal(
      activeMarketplaceListFilterCount(emptyMarketplaceListFilters),
      0,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        tags: ["core", "llm"],
        source: "external",
        available: "false",
      }),
      3,
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "モジュール検索",
      "カテゴリで絞り込み",
      "編集中のモジュールだけ表示",
      "モジュールの並び順",
      "出所で絞り込み",
      "追加可否で絞り込み",
      "条件に合うモジュールはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("moduleListParams(debouncedModuleFilters)"));
    assert.ok(app.includes("marketplaceListParams(debouncedMarketFilters)"));
  });

  it("モジュール一覧 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api("/api/modules");
    assert.equal(all.status, 200);
    assert.equal(all.body.total, all.body.modules.length);
    assert.equal(all.body.totalAll, all.body.modules.length);
    assert.ok(all.body.categories.length > 0);
    assert.equal(
      all.body.categories.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    // 📌 条件なしは従来どおりレジストリ登録順。
    assert.equal(all.body.modules[0].id, "input.message");

    const byCategory = await api("/api/modules?category=transform");
    assert.equal(byCategory.status, 200);
    assert.ok(byCategory.body.modules.length > 0);
    assert.ok(
      byCategory.body.modules.every((item) => item.category === "transform"),
    );
    assert.equal(byCategory.body.totalAll, all.body.totalAll);
    // 📌 集計は絞り込み前の全件分で、選択肢が消えない。
    assert.deepEqual(byCategory.body.categories, all.body.categories);

    const byKeyword = await api("/api/modules?q=summarize");
    assert.deepEqual(
      byKeyword.body.modules.map((item) => item.id),
      ["text.summarize"],
    );

    const sorted = await api("/api/modules?sort=id-asc");
    const ids = sorted.body.modules.map((item) => item.id);
    assert.deepEqual(ids, [...ids].sort());

    const invalid = await api("/api/modules?category=nope");
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/modules?bogus=1");
    assert.equal(unknown.status, 400);
  });

  it("マーケットプレイス API が絞り込み・並び順・集計を返す", async () => {
    const all = await api("/api/marketplace");
    assert.equal(all.status, 200);
    assert.equal(all.body.total, all.body.modules.length);
    assert.equal(all.body.totalAll, all.body.modules.length);
    assert.ok(all.body.categories.length > 0);
    assert.ok(all.body.tags.length > 0);

    const byTag = await api("/api/marketplace?tag=core&tag=llm");
    assert.equal(byTag.status, 200);
    assert.ok(byTag.body.modules.length > 0);
    assert.ok(
      byTag.body.modules.every(
        (item) => item.tags.includes("core") && item.tags.includes("llm"),
      ),
    );
    assert.equal(byTag.body.totalAll, all.body.totalAll);
    assert.deepEqual(byTag.body.tags, all.body.tags);

    const bundled = await api("/api/marketplace?source=bundled&available=true");
    assert.ok(
      bundled.body.modules.every(
        (item) => item.source === "bundled" && item.available === true,
      ),
    );

    const sorted = await api("/api/marketplace?sort=id-asc");
    const ids = sorted.body.modules.map((item) => item.id);
    assert.deepEqual(ids, [...ids].sort());

    const invalid = await api("/api/marketplace?source=nope");
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/marketplace?bogus=1");
    assert.equal(unknown.status, 400);
  });
});
