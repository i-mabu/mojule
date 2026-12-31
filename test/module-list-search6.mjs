// 🧩 モジュール一覧の検索拡充6のテスト
// 条件変換・画面接続と、API の詳細区分・合計／最長項目文字数範囲、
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

const moduleDetailOf = (item) =>
  `${item.inputs.some((port) => port.required) ? "required" : "optional"}-${
    [...item.inputs, ...item.outputs].some((port) => port.type === "json")
      ? "json"
      : "nojson"
  }-${
    [...item.inputs, ...item.outputs].some((port) => port.type === "text")
      ? "text"
      : "notext"
  }`;
const marketplaceDetailOf = (item) =>
  `${item.source}-${item.available ? "available" : "unavailable"}-${
    item.tags.length > 0 ? "tagged" : "untagged"
  }`;
const totalLength = (item) =>
  [...item.name].length + [...item.description].length + [...item.id].length;
const longestLength = (item) =>
  Math.max(
    [...item.name].length,
    [...item.description].length,
    [...item.id].length,
  );

describe("module list search 6", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const moduleValues = {
      detailCategory: "required-json-text",
      excludeDetailCategory: "optional-nojson-notext",
      minTotalLength: "20",
      maxTotalLength: "200",
      minLongestLength: "10",
      maxLongestLength: "100",
      sort: "detail-category",
    };
    const params = moduleListParams({
      ...emptyModuleListFilters,
      ...moduleValues,
    });
    for (const [key, value] of Object.entries(moduleValues))
      assert.equal(params.get(key), value, key);
    const marketValues = {
      detailCategory: "bundled-available-tagged",
      excludeDetailCategory: "external-unavailable-untagged",
      minTotalLength: "20",
      maxTotalLength: "200",
      minLongestLength: "10",
      maxLongestLength: "100",
      sort: "total-length-desc",
    };
    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      ...marketValues,
    });
    for (const [key, value] of Object.entries(marketValues))
      assert.equal(market.get(key), value, key);
  });

  it("有効な条件数と逆転・重なりを判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        detailCategory: "required-json-text",
        minTotalLength: "20",
        minLongestLength: "10",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        detailCategory: "bundled-available-tagged",
        maxTotalLength: "200",
      }),
      2,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minTotalLength: "200",
        maxTotalLength: "20",
      }),
      "ports",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        detailCategory: "required-json-text",
        excludeDetailCategory: "required-json-text",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        detailCategory: "required-json-text",
        hasRequiredInput: "false",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        detailCategory: "optional-nojson-text",
        profile: "optional-json",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        detailCategory: "optional-nojson-notext",
        minPorts: "1",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minNameLength: "50",
        maxTotalLength: "40",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        detailCategory: "bundled-available-untagged",
        hasTags: "true",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        detailCategory: "external-available-tagged",
        source: "bundled",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        minLongestLength: "50",
        maxTotalLength: "40",
      }),
      "overlap",
    );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
    assert.equal(moduleListFilterError(emptyModuleListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "モジュールの詳細区分で絞り込み",
      "モジュール詳細区分すべて",
      "モジュールの除外詳細区分で絞り込み",
      "必須入力あり・JSONあり・textあり",
      "必須入力なし・JSONなし・textなし",
      "モジュールの最小合計文字数",
      "モジュールの最大最長項目文字数",
      "モジュール詳細区分順",
      "モジュール詳細区分逆順",
      "マーケットプレイスの詳細区分で絞り込み",
      "マーケットプレイス詳細区分すべて",
      "マーケットプレイスの除外詳細区分で絞り込み",
      "同梱・追加できる・タグあり",
      "外部・メタデータのみ・タグなし",
      "マーケットプレイスの最小合計文字数",
      "マーケットプレイスの最大最長項目文字数",
      "マーケットプレイス詳細区分順",
      "マーケットプレイス詳細区分逆順",
      "合計の短い順",
      "最長項目の長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が詳細区分・合計・最長項目範囲で絞り込む", async () => {
    const all = await api("/api/modules");
    const details = all.body.counts.detailCategories;
    assert.equal(
      Object.values(details).reduce((sum, count) => sum + count, 0),
      all.body.totalAll,
    );

    const picked = await api(
      "/api/modules?detailCategory=required-json-text",
    );
    assert.equal(picked.body.total, details.requiredJsonText);
    assert.ok(
      picked.body.modules.every(
        (item) => moduleDetailOf(item) === "required-json-text",
      ),
    );
    assert.deepEqual(picked.body.counts.detailCategories, details);
    const excluded = await api(
      "/api/modules?excludeDetailCategory=required-json-text",
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const total = await api("/api/modules?minTotalLength=60");
    assert.ok(total.body.modules.every((item) => totalLength(item) >= 60));
    const longest = await api("/api/modules?maxLongestLength=40");
    assert.ok(
      longest.body.modules.every((item) => longestLength(item) <= 40),
    );

    const detailOrder = await api("/api/modules?sort=detail-category");
    const order = [
      "required-json-text",
      "required-json-notext",
      "required-nojson-text",
      "required-nojson-notext",
      "optional-json-text",
      "optional-json-notext",
      "optional-nojson-text",
      "optional-nojson-notext",
    ];
    const ranks = detailOrder.body.modules.map((item) =>
      order.indexOf(moduleDetailOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const totalOrder = await api("/api/modules?sort=total-length-desc");
    const totals = totalOrder.body.modules.map(totalLength);
    assert.deepEqual(totals, [...totals].sort((a, b) => b - a));
    const longestOrder = await api("/api/modules?sort=longest-length-asc");
    const longests = longestOrder.body.modules.map(longestLength);
    assert.deepEqual(longests, [...longests].sort((a, b) => a - b));

    for (const pathname of [
      "/api/modules?minTotalLength=200&maxTotalLength=20",
      "/api/modules?detailCategory=required-json-text&excludeDetailCategory=required-json-text",
      "/api/modules?detailCategory=required-json-text&hasRequiredInput=false",
      "/api/modules?detailCategory=optional-nojson-text&profile=optional-json",
      "/api/modules?detailCategory=optional-nojson-notext&minPorts=1",
      "/api/modules?detailCategory=required-nojson-notext&portType=text",
      "/api/modules?minNameLength=50&maxTotalLength=40",
      "/api/modules?minTotalLength=100&maxLongestLength=30",
      "/api/modules?detailCategory=nope",
      "/api/modules?sort=nope",
      "/api/modules?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が詳細区分・合計・最長項目範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const details = all.body.counts.detailCategories;
    assert.equal(
      Object.values(details).reduce((sum, count) => sum + count, 0),
      all.body.totalAll,
    );

    const picked = await api(
      "/api/marketplace?detailCategory=bundled-available-tagged",
    );
    assert.equal(picked.body.total, details.bundledAvailableTagged);
    assert.ok(
      picked.body.modules.every(
        (item) => marketplaceDetailOf(item) === "bundled-available-tagged",
      ),
    );
    assert.deepEqual(picked.body.counts.detailCategories, details);
    const excluded = await api(
      "/api/marketplace?excludeDetailCategory=bundled-available-tagged",
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const total = await api("/api/marketplace?maxTotalLength=80");
    assert.ok(total.body.modules.every((item) => totalLength(item) <= 80));
    const longest = await api("/api/marketplace?minLongestLength=20");
    assert.ok(
      longest.body.modules.every((item) => longestLength(item) >= 20),
    );

    const detailOrder = await api(
      "/api/marketplace?sort=detail-category-desc",
    );
    const order = [
      "bundled-available-tagged",
      "bundled-available-untagged",
      "bundled-unavailable-tagged",
      "bundled-unavailable-untagged",
      "external-available-tagged",
      "external-available-untagged",
      "external-unavailable-tagged",
      "external-unavailable-untagged",
    ];
    const ranks = detailOrder.body.modules.map((item) =>
      order.indexOf(marketplaceDetailOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
    const totalOrder = await api("/api/marketplace?sort=total-length-asc");
    const totals = totalOrder.body.modules.map(totalLength);
    assert.deepEqual(totals, [...totals].sort((a, b) => a - b));

    for (const pathname of [
      "/api/marketplace?minLongestLength=100&maxLongestLength=10",
      "/api/marketplace?detailCategory=bundled-available-tagged&excludeDetailCategory=bundled-available-tagged",
      "/api/marketplace?detailCategory=bundled-available-untagged&hasTags=true",
      "/api/marketplace?detailCategory=external-available-tagged&source=bundled",
      "/api/marketplace?detailCategory=bundled-unavailable-tagged&profile=bundled-available",
      "/api/marketplace?minDescriptionLength=90&maxLongestLength=40",
      "/api/marketplace?detailCategory=nope",
      "/api/marketplace?sort=nope",
      "/api/marketplace?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
