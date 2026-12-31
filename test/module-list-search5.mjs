// 🧩 モジュール一覧の検索拡充5のテスト
// 条件変換・画面接続と、API の入出力の形区分・ポート名／説明合計・
// 最長ポート説明文字数範囲、並び順・集計を固定する。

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

const shapeOf = (item) => {
  const bucket = (count) =>
    count === 0 ? "none" : count === 1 ? "single" : "multi";
  return `${bucket(item.inputs.length)}-${bucket(item.outputs.length)}`;
};
const totalLength = (item, key) =>
  [...item.inputs, ...item.outputs].reduce(
    (sum, port) => sum + [...port[key]].length,
    0,
  );
const longestDescription = (item) =>
  Math.max(
    0,
    ...[...item.inputs, ...item.outputs].map(
      (port) => [...port.description].length,
    ),
  );

describe("module list search 5", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const values = {
      shape: "single-multi",
      excludeShape: "none-none",
      minTotalPortNameLength: "5",
      maxTotalPortNameLength: "40",
      minTotalPortDescriptionLength: "10",
      maxTotalPortDescriptionLength: "100",
      minLongestPortDescriptionLength: "3",
      maxLongestPortDescriptionLength: "30",
      sort: "shape",
    };
    const params = moduleListParams({ ...emptyModuleListFilters, ...values });
    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      ...values,
      sort: "shape-desc",
    });
    for (const [key, value] of Object.entries(values)) {
      assert.equal(params.get(key), value, key);
      assert.equal(
        market.get(key),
        key === "sort" ? "shape-desc" : value,
        key,
      );
    }
  });

  it("有効な条件数と逆転・重なりを判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        shape: "single-multi",
        minTotalPortNameLength: "5",
        minLongestPortDescriptionLength: "3",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        shape: "single-multi",
        minTotalPortDescriptionLength: "10",
      }),
      2,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minTotalPortNameLength: "40",
        maxTotalPortNameLength: "5",
      }),
      "ports",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        shape: "single-single",
        excludeShape: "single-single",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        shape: "none-single",
        hasRequiredInput: "true",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        shape: "multi-multi",
        maxPorts: "3",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        minLongestPortDescriptionLength: "30",
        maxTotalPortDescriptionLength: "10",
      }),
      "overlap",
    );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "モジュールの入出力の形区分で絞り込み",
      "モジュール入出力の形区分すべて",
      "モジュールの除外入出力の形区分で絞り込み",
      "入力複数・出力複数",
      "入力単一・出力単一",
      "入力なし・出力なし",
      "モジュールのポート名合計の最小文字数",
      "モジュールのポート説明合計の最大文字数",
      "モジュールの最長ポート説明の最小文字数",
      "入出力の形区分順",
      "ポート名合計の短い順",
      "ポート説明合計の長い順",
      "最長ポート説明の短い順",
      "マーケットプレイスの入出力の形区分で絞り込み",
      "マーケットプレイス入出力の形区分すべて",
      "マーケットプレイスの除外入出力の形区分で絞り込み",
      "マーケットプレイスのポート名合計の最小文字数",
      "マーケットプレイスの最長ポート説明の最大文字数",
      "入出力の形区分逆順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が形区分・合計・最長説明範囲で絞り込む", async () => {
    const all = await api("/api/modules");
    const shapes = all.body.counts.shapes;
    assert.equal(
      Object.values(shapes).reduce((sum, count) => sum + count, 0),
      all.body.totalAll,
    );

    const singleMulti = await api("/api/modules?shape=single-multi");
    assert.equal(singleMulti.body.total, shapes.singleMulti);
    assert.ok(
      singleMulti.body.modules.every(
        (item) => shapeOf(item) === "single-multi",
      ),
    );
    assert.deepEqual(singleMulti.body.counts.shapes, shapes);
    const excluded = await api("/api/modules?excludeShape=single-multi");
    assert.equal(singleMulti.body.total + excluded.body.total, all.body.totalAll);

    const totalName = await api("/api/modules?minTotalPortNameLength=10");
    assert.ok(
      totalName.body.modules.every(
        (item) => totalLength(item, "name") >= 10,
      ),
    );
    const totalDescription = await api(
      "/api/modules?maxTotalPortDescriptionLength=20",
    );
    assert.ok(
      totalDescription.body.modules.every(
        (item) => totalLength(item, "description") <= 20,
      ),
    );
    const longest = await api(
      "/api/modules?minLongestPortDescriptionLength=5",
    );
    assert.ok(
      longest.body.modules.every((item) => longestDescription(item) >= 5),
    );

    const shapeOrder = await api("/api/modules?sort=shape");
    const order = [
      "multi-multi",
      "multi-single",
      "multi-none",
      "single-multi",
      "single-single",
      "single-none",
      "none-multi",
      "none-single",
      "none-none",
    ];
    const ranks = shapeOrder.body.modules.map((item) =>
      order.indexOf(shapeOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const totalOrder = await api("/api/modules?sort=total-port-name-desc");
    const totals = totalOrder.body.modules.map((item) =>
      totalLength(item, "name"),
    );
    assert.deepEqual(totals, [...totals].sort((a, b) => b - a));

    for (const pathname of [
      "/api/modules?minTotalPortNameLength=40&maxTotalPortNameLength=5",
      "/api/modules?shape=single-single&excludeShape=single-single",
      "/api/modules?shape=none-single&hasRequiredInput=true",
      "/api/modules?shape=multi-multi&maxPorts=3",
      "/api/modules?shape=single-single&minPorts=3",
      "/api/modules?minLongestPortDescriptionLength=30&maxTotalPortDescriptionLength=10",
      "/api/modules?shape=nope",
      "/api/modules?sort=nope",
      "/api/modules?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が形区分・合計・最長説明範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const shapes = all.body.counts.shapes;
    assert.equal(
      Object.values(shapes).reduce((sum, count) => sum + count, 0),
      all.body.totalAll,
    );

    const singleSingle = await api("/api/marketplace?shape=single-single");
    assert.equal(singleSingle.body.total, shapes.singleSingle);
    assert.ok(
      singleSingle.body.modules.every(
        (item) => shapeOf(item) === "single-single",
      ),
    );
    assert.deepEqual(singleSingle.body.counts.shapes, shapes);
    const excluded = await api("/api/marketplace?excludeShape=single-single");
    assert.equal(
      singleSingle.body.total + excluded.body.total,
      all.body.totalAll,
    );

    const totalName = await api(
      "/api/marketplace?minTotalPortNameLength=10",
    );
    assert.ok(
      totalName.body.modules.every(
        (item) => totalLength(item, "name") >= 10,
      ),
    );
    const longest = await api(
      "/api/marketplace?maxLongestPortDescriptionLength=20",
    );
    assert.ok(
      longest.body.modules.every((item) => longestDescription(item) <= 20),
    );

    const shapeOrder = await api("/api/marketplace?sort=shape-desc");
    const order = [
      "multi-multi",
      "multi-single",
      "multi-none",
      "single-multi",
      "single-single",
      "single-none",
      "none-multi",
      "none-single",
      "none-none",
    ];
    const ranks = shapeOrder.body.modules.map((item) =>
      order.indexOf(shapeOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
    const descriptionOrder = await api(
      "/api/marketplace?sort=total-port-description-asc",
    );
    const totals = descriptionOrder.body.modules.map((item) =>
      totalLength(item, "description"),
    );
    assert.deepEqual(totals, [...totals].sort((a, b) => a - b));

    for (const pathname of [
      "/api/marketplace?minTotalPortDescriptionLength=100&maxTotalPortDescriptionLength=10",
      "/api/marketplace?shape=single-multi&excludeShape=single-multi",
      "/api/marketplace?shape=none-multi&minRequiredInputs=1",
      "/api/marketplace?shape=multi-single&maxInputs=1",
      "/api/marketplace?maxPorts=0&minTotalPortNameLength=1",
      "/api/marketplace?shape=nope",
      "/api/marketplace?sort=nope",
      "/api/marketplace?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
