// 🧩 モジュール一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の拡張区分・ID区分数・最短項目文字数範囲、
// 並び順・集計を固定する。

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
  marketplaceListFilterError,
  marketplaceListParams,
  moduleListFilterError,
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

const moduleExtendedOf = (item) =>
  `${item.inputs.some((port) => port.required) ? "required" : "optional"}-${
    [...item.inputs, ...item.outputs].some((port) => port.type === "json")
      ? "json"
      : "nojson"
  }-${
    [...item.inputs, ...item.outputs].some((port) => port.type === "text")
      ? "text"
      : "notext"
  }-${item.description ? "described" : "plain"}`;
const marketplaceExtendedOf = (item) =>
  `${item.source}-${item.available ? "available" : "unavailable"}-${
    item.tags.length > 0 ? "tagged" : "untagged"
  }-${item.moduleId ? "linked" : "unlinked"}`;
const shortestLength = (item) =>
  Math.min(
    [...item.name].length,
    [...item.description].length,
    [...item.id].length,
  );

describe("module list search 7", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const moduleValues = {
      extendedCategory: "required-json-text-described",
      excludeExtendedCategory: "optional-nojson-notext-plain",
      idSegments: "2",
      excludeIdSegments: "3",
      minShortestLength: "1",
      maxShortestLength: "30",
      sort: "extended-category",
    };
    const params = moduleListParams({
      ...emptyModuleListFilters,
      ...moduleValues,
    });
    for (const [key, value] of Object.entries(moduleValues))
      assert.equal(params.get(key), value, key);
    const marketValues = {
      extendedCategory: "bundled-available-tagged-linked",
      excludeExtendedCategory: "external-unavailable-untagged-unlinked",
      idSegments: "2",
      excludeIdSegments: "3",
      minShortestLength: "1",
      maxShortestLength: "30",
      sort: "shortest-length-desc",
    };
    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      ...marketValues,
    });
    for (const [key, value] of Object.entries(marketValues))
      assert.equal(market.get(key), value, key);
  });

  it("有効な条件数と矛盾を判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        extendedCategory: "required-json-text-described",
        idSegments: "2",
        minShortestLength: "1",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        extendedCategory: "bundled-available-tagged-linked",
        excludeIdSegments: "3",
      }),
      2,
    );
    for (const filters of [
      { extendedCategory: "required-json-text-plain", minDescriptionLength: "1" },
      { extendedCategory: "required-json-text-described", maxDescriptionLength: "0" },
      { extendedCategory: "required-json-text-described", detailCategory: "optional-json-text" },
      { extendedCategory: "required-json-text-described", excludeExtendedCategory: "required-json-text-described" },
      { idSegments: "2", excludeIdSegments: "2" },
      { idSegments: "3", maxIdLength: "4" },
      { minShortestLength: "30", maxShortestLength: "10" },
      { minShortestLength: "20", maxNameLength: "10" },
    ])
      assert.equal(
        moduleListFilterError({ ...emptyModuleListFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    for (const filters of [
      { extendedCategory: "bundled-available-tagged-linked", hasModuleId: "false" },
      { extendedCategory: "bundled-available-tagged-unlinked", hasModuleId: "true" },
      { extendedCategory: "external-available-tagged-linked", source: "bundled" },
      { idSegments: "2", excludeIdSegments: "2" },
      { minShortestLength: "20", maxLongestLength: "10" },
    ])
      assert.equal(
        marketplaceListFilterError({
          ...emptyMarketplaceListFilters,
          ...filters,
        }),
        "overlap",
        JSON.stringify(filters),
      );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
    assert.equal(moduleListFilterError(emptyModuleListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "モジュールの拡張区分で絞り込み",
      "モジュール拡張区分すべて",
      "モジュールの除外拡張区分で絞り込み",
      "必須入力あり・JSONあり・textあり・説明あり",
      "必須入力なし・JSONなし・textなし・説明なし",
      "モジュールのID区分数で絞り込み",
      "モジュールの除外ID区分数で絞り込み",
      "モジュールの最小最短項目文字数",
      "モジュールの最大最短項目文字数",
      "モジュール拡張区分順",
      "モジュール拡張区分逆順",
      "マーケットプレイスの拡張区分で絞り込み",
      "マーケットプレイス拡張区分すべて",
      "マーケットプレイスの除外拡張区分で絞り込み",
      "同梱・追加できる・タグあり・対応付けあり",
      "外部・メタデータのみ・タグなし・対応付けなし",
      "マーケットプレイスのID区分数で絞り込み",
      "マーケットプレイスの最小最短項目文字数",
      "マーケットプレイス拡張区分順",
      "マーケットプレイス拡張区分逆順",
      "ID区分数の少ない順",
      "ID区分数の多い順",
      "最短項目の短い順",
      "最短項目の長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が拡張区分・ID区分数・最短項目範囲で絞り込む", async () => {
    const all = await api("/api/modules");
    const extended = all.body.counts.extendedCategories;
    assert.equal(extended.length, 16);
    assert.equal(
      extended.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.idSegments.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );

    const pickedValue = extended.find((entry) => entry.count > 0).value;
    const picked = await api(
      `/api/modules?extendedCategory=${pickedValue}`,
    );
    assert.equal(
      picked.body.total,
      extended.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every(
        (item) => moduleExtendedOf(item) === pickedValue,
      ),
    );
    assert.deepEqual(picked.body.counts.extendedCategories, extended);
    const excluded = await api(
      `/api/modules?excludeExtendedCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const segments = all.body.counts.idSegments[0].segments;
    const bySegments = await api(`/api/modules?idSegments=${segments}`);
    assert.equal(bySegments.body.total, all.body.counts.idSegments[0].count);
    assert.ok(
      bySegments.body.modules.every(
        (item) => item.id.split(".").length === segments,
      ),
    );
    const shortest = await api("/api/modules?minShortestLength=1");
    assert.ok(
      shortest.body.modules.every((item) => shortestLength(item) >= 1),
    );

    const order = extended.map((entry) => entry.value);
    const extendedOrder = await api("/api/modules?sort=extended-category");
    const ranks = extendedOrder.body.modules.map((item) =>
      order.indexOf(moduleExtendedOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const segmentOrder = await api("/api/modules?sort=id-segments-desc");
    const segmentCounts = segmentOrder.body.modules.map(
      (item) => item.id.split(".").length,
    );
    assert.deepEqual(segmentCounts, [...segmentCounts].sort((a, b) => b - a));
    const shortestOrder = await api("/api/modules?sort=shortest-length-asc");
    const shortests = shortestOrder.body.modules.map(shortestLength);
    assert.deepEqual(shortests, [...shortests].sort((a, b) => a - b));

    for (const pathname of [
      "/api/modules?extendedCategory=required-json-text-plain&minDescriptionLength=1",
      "/api/modules?extendedCategory=required-json-text-described&maxDescriptionLength=0",
      "/api/modules?extendedCategory=required-json-text-described&detailCategory=optional-json-text",
      "/api/modules?extendedCategory=required-json-text-described&excludeExtendedCategory=required-json-text-described",
      "/api/modules?idSegments=2&excludeIdSegments=2",
      "/api/modules?idSegments=3&maxIdLength=4",
      "/api/modules?idSegments=0",
      "/api/modules?minShortestLength=30&maxShortestLength=10",
      "/api/modules?minShortestLength=20&maxNameLength=10",
      "/api/modules?extendedCategory=nope",
      "/api/modules?sort=nope",
      "/api/modules?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が拡張区分・ID区分数・最短項目範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const extended = all.body.counts.extendedCategories;
    assert.equal(extended.length, 16);
    assert.equal(
      extended.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.idSegments.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );

    const pickedValue = extended.find((entry) => entry.count > 0).value;
    const picked = await api(
      `/api/marketplace?extendedCategory=${pickedValue}`,
    );
    assert.equal(
      picked.body.total,
      extended.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every(
        (item) => marketplaceExtendedOf(item) === pickedValue,
      ),
    );
    assert.deepEqual(picked.body.counts.extendedCategories, extended);
    const excluded = await api(
      `/api/marketplace?excludeExtendedCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const segments = all.body.counts.idSegments[0].segments;
    const bySegments = await api(`/api/marketplace?idSegments=${segments}`);
    assert.equal(bySegments.body.total, all.body.counts.idSegments[0].count);
    const shortest = await api("/api/marketplace?maxShortestLength=10");
    assert.ok(
      shortest.body.modules.every((item) => shortestLength(item) <= 10),
    );

    const order = extended.map((entry) => entry.value);
    const extendedOrder = await api(
      "/api/marketplace?sort=extended-category-desc",
    );
    const ranks = extendedOrder.body.modules.map((item) =>
      order.indexOf(marketplaceExtendedOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
    const segmentOrder = await api("/api/marketplace?sort=id-segments-asc");
    const segmentCounts = segmentOrder.body.modules.map(
      (item) => item.id.split(".").length,
    );
    assert.deepEqual(segmentCounts, [...segmentCounts].sort((a, b) => a - b));
    const shortestOrder = await api(
      "/api/marketplace?sort=shortest-length-desc",
    );
    const shortests = shortestOrder.body.modules.map(shortestLength);
    assert.deepEqual(shortests, [...shortests].sort((a, b) => b - a));

    for (const pathname of [
      "/api/marketplace?extendedCategory=bundled-available-tagged-linked&hasModuleId=false",
      "/api/marketplace?extendedCategory=bundled-available-tagged-unlinked&hasModuleId=true",
      "/api/marketplace?extendedCategory=external-available-tagged-linked&source=bundled",
      "/api/marketplace?extendedCategory=bundled-available-tagged-linked&excludeExtendedCategory=bundled-available-tagged-linked",
      "/api/marketplace?idSegments=2&excludeIdSegments=2",
      "/api/marketplace?idSegments=11",
      "/api/marketplace?minShortestLength=20&maxLongestLength=10",
      "/api/marketplace?extendedCategory=nope",
      "/api/marketplace?sort=nope",
      "/api/marketplace?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
