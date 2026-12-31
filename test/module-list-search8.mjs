// 🧩 モジュール一覧の検索拡充8のテスト
// 条件変換・画面接続と、API の全区分・ID最初／最後の区分の文字数・
// 文字数差範囲、並び順・集計を固定する。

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
const fullOf = (extendedOf) => (item) =>
  `${extendedOf(item)}-${/\s/.test(item.name) ? "spaced" : "compact"}`;
const moduleFullOf = fullOf(moduleExtendedOf);
const marketplaceFullOf = fullOf(marketplaceExtendedOf);
const firstSegmentLength = (item) => [...(item.id.split(".")[0] ?? "")].length;
const lastSegmentLength = (item) =>
  [...(item.id.split(".").at(-1) ?? "")].length;
const lengthSpread = (item) => {
  const lengths = [item.name, item.description, item.id].map(
    (value) => [...value].length,
  );
  return Math.max(...lengths) - Math.min(...lengths);
};

describe("module list search 8", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const moduleValues = {
      fullCategory: "required-json-text-described-spaced",
      excludeFullCategory: "optional-nojson-notext-plain-compact",
      idFirstSegmentLength: "2",
      excludeIdFirstSegmentLength: "3",
      idLastSegmentLength: "4",
      excludeIdLastSegmentLength: "5",
      minLengthSpread: "1",
      maxLengthSpread: "30",
      sort: "full-category",
    };
    const params = moduleListParams({
      ...emptyModuleListFilters,
      ...moduleValues,
    });
    for (const [key, value] of Object.entries(moduleValues))
      assert.equal(params.get(key), value, key);
    const marketValues = {
      fullCategory: "bundled-available-tagged-linked-spaced",
      excludeFullCategory: "external-unavailable-untagged-unlinked-compact",
      idFirstSegmentLength: "2",
      excludeIdFirstSegmentLength: "3",
      idLastSegmentLength: "4",
      excludeIdLastSegmentLength: "5",
      minLengthSpread: "1",
      maxLengthSpread: "30",
      sort: "length-spread-desc",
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
        fullCategory: "required-json-text-described-spaced",
        idFirstSegmentLength: "2",
        minLengthSpread: "1",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        fullCategory: "bundled-available-tagged-linked-spaced",
        excludeIdLastSegmentLength: "3",
      }),
      2,
    );
    for (const filters of [
      {
        fullCategory: "required-json-text-described-spaced",
        excludeFullCategory: "required-json-text-described-spaced",
      },
      {
        fullCategory: "required-json-text-described-spaced",
        extendedCategory: "optional-json-text-described",
      },
      {
        fullCategory: "required-json-text-plain-compact",
        minDescriptionLength: "1",
      },
      {
        fullCategory: "required-json-text-described-spaced",
        maxNameLength: "0",
      },
      {
        excludeFullCategory: "required-json-text-described-compact",
        extendedCategory: "required-json-text-described",
        maxNameLength: "0",
      },
      { idFirstSegmentLength: "2", excludeIdFirstSegmentLength: "2" },
      { idLastSegmentLength: "2", excludeIdLastSegmentLength: "2" },
      {
        idSegments: "1",
        idFirstSegmentLength: "2",
        idLastSegmentLength: "3",
      },
      { idFirstSegmentLength: "5", idLastSegmentLength: "5", maxIdLength: "10" },
      { idSegments: "1", idFirstSegmentLength: "2", minIdLength: "3" },
      { minLengthSpread: "30", maxLengthSpread: "10" },
      { minLengthSpread: "20", maxLongestLength: "10" },
      { maxLengthSpread: "1", minNameLength: "20", maxDescriptionLength: "10" },
    ])
      assert.equal(
        moduleListFilterError({ ...emptyModuleListFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    for (const filters of [
      {
        fullCategory: "bundled-available-tagged-linked-spaced",
        hasModuleId: "false",
      },
      {
        fullCategory: "external-available-tagged-linked-compact",
        source: "bundled",
      },
      { idFirstSegmentLength: "2", excludeIdFirstSegmentLength: "2" },
      { minLengthSpread: "20", maxTotalLength: "10" },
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
      "モジュールの全区分で絞り込み",
      "モジュール全区分すべて",
      "モジュールの除外全区分で絞り込み",
      "モジュール除外全区分なし",
      "名前空白あり",
      "名前空白なし",
      "モジュールのID最初の区分の文字数で絞り込み",
      "モジュールの除外ID最後の区分の文字数で絞り込み",
      "モジュールの最小文字数差",
      "モジュールの最大文字数差",
      "モジュール全区分順",
      "モジュール全区分逆順",
      "マーケットプレイスの全区分で絞り込み",
      "マーケットプレイス全区分すべて",
      "マーケットプレイスの除外全区分で絞り込み",
      "マーケットプレイスのID最初の区分の文字数で絞り込み",
      "マーケットプレイスの除外ID最後の区分の文字数で絞り込み",
      "マーケットプレイスの最小文字数差",
      "マーケットプレイスの最大文字数差",
      "マーケットプレイス全区分順",
      "マーケットプレイス全区分逆順",
      "マーケットプレイス拡張区分順",
      "ID最初の区分の短い順",
      "ID最初の区分の長い順",
      "ID最後の区分の短い順",
      "ID最後の区分の長い順",
      "文字数差の小さい順",
      "文字数差の大きい順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が全区分・区分文字数・文字数差で絞り込む", async () => {
    const all = await api("/api/modules");
    const full = all.body.counts.fullCategories;
    assert.equal(full.length, 32);
    assert.equal(
      full.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    for (const which of ["first", "last"])
      assert.equal(
        all.body.counts.idSegmentLengths[which].reduce(
          (sum, entry) => sum + entry.count,
          0,
        ),
        all.body.totalAll,
      );
    // 🔐 秘密値は一覧応答にも集計にも含めない。
    assert.ok(!JSON.stringify(all.body).includes("secret"));
    assert.ok(!JSON.stringify(all.body).includes("password"));

    const pickedValue = full.find((entry) => entry.count > 0).value;
    const picked = await api(`/api/modules?fullCategory=${pickedValue}`);
    assert.equal(
      picked.body.total,
      full.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every((item) => moduleFullOf(item) === pickedValue),
    );
    assert.deepEqual(picked.body.counts.fullCategories, full);
    const excluded = await api(
      `/api/modules?excludeFullCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const first = all.body.counts.idSegmentLengths.first[0];
    const byFirst = await api(
      `/api/modules?idFirstSegmentLength=${first.length}`,
    );
    assert.equal(byFirst.body.total, first.count);
    assert.ok(
      byFirst.body.modules.every(
        (item) => firstSegmentLength(item) === first.length,
      ),
    );
    const last = all.body.counts.idSegmentLengths.last[0];
    const byLast = await api(
      `/api/modules?excludeIdLastSegmentLength=${last.length}`,
    );
    assert.equal(byLast.body.total, all.body.totalAll - last.count);
    assert.ok(
      byLast.body.modules.every(
        (item) => lastSegmentLength(item) !== last.length,
      ),
    );
    const spread = await api("/api/modules?minLengthSpread=1");
    assert.ok(spread.body.modules.every((item) => lengthSpread(item) >= 1));

    const order = full.map((entry) => entry.value);
    const fullOrder = await api("/api/modules?sort=full-category");
    const ranks = fullOrder.body.modules.map((item) =>
      order.indexOf(moduleFullOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const fullDesc = await api("/api/modules?sort=full-category-desc");
    const descRanks = fullDesc.body.modules.map((item) =>
      order.indexOf(moduleFullOf(item)),
    );
    assert.deepEqual(descRanks, [...descRanks].sort((a, b) => b - a));
    for (const [sort, measure, direction] of [
      ["id-first-segment-length-asc", firstSegmentLength, 1],
      ["id-first-segment-length-desc", firstSegmentLength, -1],
      ["id-last-segment-length-asc", lastSegmentLength, 1],
      ["id-last-segment-length-desc", lastSegmentLength, -1],
      ["length-spread-asc", lengthSpread, 1],
      ["length-spread-desc", lengthSpread, -1],
    ]) {
      const sorted = await api(`/api/modules?sort=${sort}`);
      const values = sorted.body.modules.map(measure);
      assert.deepEqual(
        values,
        [...values].sort((a, b) => direction * (a - b)),
        sort,
      );
    }

    for (const pathname of [
      "/api/modules?fullCategory=required-json-text-described-spaced&excludeFullCategory=required-json-text-described-spaced",
      "/api/modules?fullCategory=required-json-text-described-spaced&extendedCategory=optional-json-text-described",
      "/api/modules?fullCategory=required-json-text-plain-compact&minDescriptionLength=1",
      "/api/modules?fullCategory=required-json-text-described-spaced&maxNameLength=0",
      "/api/modules?idFirstSegmentLength=2&excludeIdFirstSegmentLength=2",
      "/api/modules?idSegments=1&idFirstSegmentLength=2&idLastSegmentLength=3",
      "/api/modules?idFirstSegmentLength=5&idLastSegmentLength=5&maxIdLength=10",
      "/api/modules?idFirstSegmentLength=0",
      "/api/modules?minLengthSpread=30&maxLengthSpread=10",
      "/api/modules?minLengthSpread=20&maxLongestLength=10",
      "/api/modules?fullCategory=nope",
      "/api/modules?sort=nope",
      "/api/modules?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が全区分・区分文字数・文字数差・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const full = all.body.counts.fullCategories;
    assert.equal(full.length, 32);
    assert.equal(
      full.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    for (const which of ["first", "last"])
      assert.equal(
        all.body.counts.idSegmentLengths[which].reduce(
          (sum, entry) => sum + entry.count,
          0,
        ),
        all.body.totalAll,
      );
    assert.ok(!JSON.stringify(all.body).includes("secret"));
    assert.ok(!JSON.stringify(all.body).includes("password"));

    const pickedValue = full.find((entry) => entry.count > 0).value;
    const picked = await api(`/api/marketplace?fullCategory=${pickedValue}`);
    assert.equal(
      picked.body.total,
      full.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every(
        (item) => marketplaceFullOf(item) === pickedValue,
      ),
    );
    assert.deepEqual(picked.body.counts.fullCategories, full);
    const excluded = await api(
      `/api/marketplace?excludeFullCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const first = all.body.counts.idSegmentLengths.first[0];
    const byFirst = await api(
      `/api/marketplace?idFirstSegmentLength=${first.length}`,
    );
    assert.equal(byFirst.body.total, first.count);
    const spread = await api("/api/marketplace?maxLengthSpread=10000");
    assert.equal(spread.body.total, all.body.totalAll);

    const order = full.map((entry) => entry.value);
    const fullOrder = await api("/api/marketplace?sort=full-category-desc");
    const ranks = fullOrder.body.modules.map((item) =>
      order.indexOf(marketplaceFullOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
    for (const [sort, measure, direction] of [
      ["id-first-segment-length-desc", firstSegmentLength, -1],
      ["id-last-segment-length-asc", lastSegmentLength, 1],
      ["length-spread-asc", lengthSpread, 1],
      ["length-spread-desc", lengthSpread, -1],
    ]) {
      const sorted = await api(`/api/marketplace?sort=${sort}`);
      const values = sorted.body.modules.map(measure);
      assert.deepEqual(
        values,
        [...values].sort((a, b) => direction * (a - b)),
        sort,
      );
    }

    for (const pathname of [
      "/api/marketplace?fullCategory=bundled-available-tagged-linked-spaced&hasModuleId=false",
      "/api/marketplace?fullCategory=external-available-tagged-linked-compact&source=bundled",
      "/api/marketplace?idLastSegmentLength=2&excludeIdLastSegmentLength=2",
      "/api/marketplace?minLengthSpread=20&maxTotalLength=10",
      "/api/marketplace?fullCategory=nope",
      "/api/marketplace?sort=nope",
      "/api/marketplace?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
