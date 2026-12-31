// 🧩 モジュール一覧の検索拡充9のテスト
// 条件変換・画面接続と、API の完全区分・カテゴリ／版の文字数・
// 中央値項目・名前／説明の単語数、並び順・集計を固定する。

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
const completeOf = (extendedOf) => (item) =>
  `${extendedOf(item)}-${/\s/.test(item.name) ? "spaced" : "compact"}-description-${
    /\s/.test(item.description) ? "spaced" : "compact"
  }`;
const moduleCompleteOf = completeOf(moduleExtendedOf);
const marketplaceCompleteOf = completeOf(marketplaceExtendedOf);
const textLength = (value) => [...value].length;
const categoryLength = (item) => textLength(item.category);
const versionLength = (item) => textLength(item.version);
const medianLength = (item) =>
  [item.name, item.description, item.id]
    .map(textLength)
    .sort((a, b) => a - b)[1];
const wordCount = (value) =>
  value.trim() === "" ? 0 : value.trim().split(/\s+/).length;
const nameWords = (item) => wordCount(item.name);
const descriptionWords = (item) => wordCount(item.description);

describe("module list search 9", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const moduleValues = {
      completeCategory:
        "required-json-text-described-spaced-description-spaced",
      excludeCompleteCategory:
        "optional-nojson-notext-plain-compact-description-compact",
      categoryLength: "9",
      excludeCategoryLength: "5",
      versionLength: "5",
      excludeVersionLength: "3",
      minMedianLength: "1",
      maxMedianLength: "30",
      minNameWords: "1",
      maxNameWords: "3",
      minDescriptionWords: "1",
      maxDescriptionWords: "5",
      sort: "complete-category",
    };
    const params = moduleListParams({
      ...emptyModuleListFilters,
      ...moduleValues,
    });
    for (const [key, value] of Object.entries(moduleValues))
      assert.equal(params.get(key), value, key);
    const marketValues = {
      completeCategory:
        "bundled-available-tagged-linked-spaced-description-spaced",
      excludeCompleteCategory:
        "external-unavailable-untagged-unlinked-compact-description-compact",
      categoryLength: "9",
      excludeCategoryLength: "5",
      versionLength: "5",
      excludeVersionLength: "3",
      minMedianLength: "1",
      maxMedianLength: "30",
      minNameWords: "1",
      maxNameWords: "3",
      minDescriptionWords: "1",
      maxDescriptionWords: "5",
      sort: "description-words-desc",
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
        completeCategory:
          "required-json-text-described-spaced-description-spaced",
        categoryLength: "9",
        versionLength: "5",
        minMedianLength: "1",
        minNameWords: "1",
        minDescriptionWords: "1",
      }),
      6,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        completeCategory:
          "bundled-available-tagged-linked-spaced-description-spaced",
        excludeVersionLength: "3",
      }),
      2,
    );
    for (const filters of [
      {
        completeCategory:
          "required-json-text-described-spaced-description-spaced",
        excludeCompleteCategory:
          "required-json-text-described-spaced-description-spaced",
      },
      {
        completeCategory:
          "required-json-text-described-spaced-description-spaced",
        fullCategory: "required-json-text-described-compact",
      },
      {
        completeCategory:
          "required-json-text-plain-compact-description-spaced",
      },
      {
        completeCategory:
          "required-json-text-described-compact-description-compact",
        minDescriptionWords: "2",
      },
      {
        fullCategory: "required-json-text-described-compact",
        excludeCompleteCategory:
          "required-json-text-described-compact-description-compact",
        maxDescriptionLength: "0",
      },
      { category: "input", categoryLength: "9" },
      { category: "input", excludeCategoryLength: "5" },
      { categoryLength: "9", excludeCategoryLength: "9" },
      { version: "1.0.0", versionLength: "3" },
      { version: "1.0.0", excludeVersionLength: "5" },
      { versionLength: "5", excludeVersionLength: "5" },
      { minMedianLength: "30", maxMedianLength: "1" },
      { minMedianLength: "20", maxLongestLength: "10" },
      { minMedianLength: "10", maxTotalLength: "19" },
      { minNameWords: "3", maxNameWords: "1" },
      { maxNameWords: "0" },
      { minNameWords: "3", maxNameLength: "4" },
      { minDescriptionWords: "2", maxDescriptionLength: "2" },
      { maxDescriptionWords: "0", minDescriptionLength: "1" },
    ])
      assert.equal(
        moduleListFilterError({ ...emptyModuleListFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    for (const filters of [
      {
        completeCategory:
          "bundled-available-tagged-linked-spaced-description-spaced",
        hasModuleId: "false",
      },
      {
        completeCategory:
          "external-available-tagged-linked-compact-description-compact",
        source: "bundled",
      },
      { categoryLength: "9", excludeCategoryLength: "9" },
      { minMedianLength: "20", maxTotalLength: "10" },
      { maxDescriptionWords: "0", minDescriptionLength: "1" },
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
      "モジュールの完全区分で絞り込み",
      "モジュール完全区分すべて",
      "モジュールの除外完全区分で絞り込み",
      "モジュール除外完全区分なし",
      "説明空白あり",
      "説明空白なし",
      "モジュールのカテゴリの文字数で絞り込み",
      "モジュールの除外版の文字数で絞り込み",
      "モジュールの最小中央値項目文字数",
      "モジュールの名前の単語数下限",
      "モジュールの説明の単語数下限",
      "モジュール完全区分順",
      "モジュール完全区分逆順",
      "マーケットプレイスの完全区分で絞り込み",
      "マーケットプレイス完全区分すべて",
      "マーケットプレイスの除外完全区分で絞り込み",
      "マーケットプレイスのカテゴリの文字数で絞り込み",
      "マーケットプレイスの除外版の文字数で絞り込み",
      "マーケットプレイスの最小中央値項目文字数",
      "マーケットプレイスの名前の単語数下限",
      "マーケットプレイスの説明の単語数下限",
      "マーケットプレイス完全区分順",
      "マーケットプレイス完全区分逆順",
      "カテゴリの短い順",
      "カテゴリの長い順",
      "版の短い順",
      "版の長い順",
      "中央値項目の短い順",
      "中央値項目の長い順",
      "名前の単語数の少ない順",
      "名前の単語数の多い順",
      "説明の単語数の少ない順",
      "説明の単語数の多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が完全区分・文字数・中央値・単語数で絞り込む", async () => {
    const all = await api("/api/modules");
    const complete = all.body.counts.completeCategories;
    assert.equal(complete.length, 64);
    assert.equal(
      complete.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    for (const field of ["categoryLengths", "versionLengths"])
      assert.equal(
        all.body.counts[field].reduce(
          (sum, entry) => sum + entry.count,
          0,
        ),
        all.body.totalAll,
        field,
      );
    // 🔐 秘密値や説明本文は集計に含めない。
    assert.ok(!JSON.stringify(all.body).includes("secret"));
    assert.ok(!JSON.stringify(all.body).includes("password"));
    assert.ok(
      !JSON.stringify(all.body.counts).includes(
        all.body.modules[0].description,
      ),
    );

    const pickedValue = complete.find((entry) => entry.count > 0).value;
    const picked = await api(`/api/modules?completeCategory=${pickedValue}`);
    assert.equal(
      picked.body.total,
      complete.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every(
        (item) => moduleCompleteOf(item) === pickedValue,
      ),
    );
    assert.deepEqual(picked.body.counts.completeCategories, complete);
    const excluded = await api(
      `/api/modules?excludeCompleteCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const category = all.body.counts.categoryLengths[0];
    const byCategory = await api(
      `/api/modules?categoryLength=${category.length}`,
    );
    assert.equal(byCategory.body.total, category.count);
    assert.ok(
      byCategory.body.modules.every(
        (item) => categoryLength(item) === category.length,
      ),
    );
    const version = all.body.counts.versionLengths[0];
    const byVersion = await api(
      `/api/modules?excludeVersionLength=${version.length}`,
    );
    assert.equal(byVersion.body.total, all.body.totalAll - version.count);
    assert.ok(
      byVersion.body.modules.every(
        (item) => versionLength(item) !== version.length,
      ),
    );
    const median = await api("/api/modules?minMedianLength=1");
    assert.ok(median.body.modules.every((item) => medianLength(item) >= 1));
    const nameWord = await api("/api/modules?maxNameWords=10000");
    assert.equal(nameWord.body.total, all.body.totalAll);
    const descriptionWord = await api("/api/modules?minDescriptionWords=1");
    assert.ok(
      descriptionWord.body.modules.every(
        (item) => descriptionWords(item) >= 1,
      ),
    );

    const order = complete.map((entry) => entry.value);
    const completeOrder = await api("/api/modules?sort=complete-category");
    const ranks = completeOrder.body.modules.map((item) =>
      order.indexOf(moduleCompleteOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const completeDesc = await api(
      "/api/modules?sort=complete-category-desc",
    );
    const descRanks = completeDesc.body.modules.map((item) =>
      order.indexOf(moduleCompleteOf(item)),
    );
    assert.deepEqual(descRanks, [...descRanks].sort((a, b) => b - a));
    for (const [sort, measure, direction] of [
      ["category-length-asc", categoryLength, 1],
      ["category-length-desc", categoryLength, -1],
      ["version-length-asc", versionLength, 1],
      ["version-length-desc", versionLength, -1],
      ["median-length-asc", medianLength, 1],
      ["median-length-desc", medianLength, -1],
      ["name-words-asc", nameWords, 1],
      ["name-words-desc", nameWords, -1],
      ["description-words-asc", descriptionWords, 1],
      ["description-words-desc", descriptionWords, -1],
    ]) {
      const sorted = await api(`/api/modules?sort=${sort}`);
      const values = sorted.body.modules.map(measure);
      assert.deepEqual(
        values,
        [...values].sort((a, b) => direction * (a - b)),
        sort,
      );
    }

    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/modules"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "completeCategory",
      "excludeCompleteCategory",
      "categoryLength",
      "excludeCategoryLength",
      "versionLength",
      "excludeVersionLength",
      "minMedianLength",
      "maxMedianLength",
      "minNameWords",
      "maxNameWords",
      "minDescriptionWords",
      "maxDescriptionWords",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/modules"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("complete-category"));
    assert.ok(sortEnum.includes("description-words-desc"));

    for (const pathname of [
      "/api/modules?completeCategory=required-json-text-described-spaced-description-spaced&excludeCompleteCategory=required-json-text-described-spaced-description-spaced",
      "/api/modules?completeCategory=required-json-text-described-spaced-description-spaced&fullCategory=required-json-text-described-compact",
      "/api/modules?completeCategory=required-json-text-plain-compact-description-spaced",
      "/api/modules?completeCategory=required-json-text-described-compact-description-compact&minDescriptionWords=2",
      "/api/modules?category=input&categoryLength=9",
      "/api/modules?categoryLength=9&excludeCategoryLength=9",
      "/api/modules?version=1.0.0&excludeVersionLength=5",
      "/api/modules?minMedianLength=30&maxMedianLength=1",
      "/api/modules?minMedianLength=20&maxLongestLength=10",
      "/api/modules?maxNameWords=0",
      "/api/modules?minNameWords=3&maxNameLength=4",
      "/api/modules?maxDescriptionWords=0&minDescriptionLength=1",
      "/api/modules?completeCategory=nope",
      "/api/modules?sort=nope",
      "/api/modules?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が完全区分・文字数・中央値・単語数・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const complete = all.body.counts.completeCategories;
    assert.equal(complete.length, 64);
    assert.equal(
      complete.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    for (const field of ["categoryLengths", "versionLengths"])
      assert.equal(
        all.body.counts[field].reduce(
          (sum, entry) => sum + entry.count,
          0,
        ),
        all.body.totalAll,
        field,
      );
    assert.ok(!JSON.stringify(all.body).includes("secret"));
    assert.ok(!JSON.stringify(all.body).includes("password"));
    assert.ok(
      !JSON.stringify(all.body.counts).includes(
        all.body.modules[0].description,
      ),
    );

    const pickedValue = complete.find((entry) => entry.count > 0).value;
    const picked = await api(
      `/api/marketplace?completeCategory=${pickedValue}`,
    );
    assert.equal(
      picked.body.total,
      complete.find((entry) => entry.value === pickedValue).count,
    );
    assert.ok(
      picked.body.modules.every(
        (item) => marketplaceCompleteOf(item) === pickedValue,
      ),
    );
    assert.deepEqual(picked.body.counts.completeCategories, complete);
    const excluded = await api(
      `/api/marketplace?excludeCompleteCategory=${pickedValue}`,
    );
    assert.equal(picked.body.total + excluded.body.total, all.body.totalAll);

    const category = all.body.counts.categoryLengths[0];
    const byCategory = await api(
      `/api/marketplace?excludeCategoryLength=${category.length}`,
    );
    assert.equal(byCategory.body.total, all.body.totalAll - category.count);
    const version = all.body.counts.versionLengths[0];
    const byVersion = await api(
      `/api/marketplace?versionLength=${version.length}`,
    );
    assert.equal(byVersion.body.total, version.count);
    const median = await api("/api/marketplace?maxMedianLength=10000");
    assert.equal(median.body.total, all.body.totalAll);
    const words = await api(
      "/api/marketplace?minNameWords=1&minDescriptionWords=1",
    );
    assert.ok(
      words.body.modules.every(
        (item) => nameWords(item) >= 1 && descriptionWords(item) >= 1,
      ),
    );

    const order = complete.map((entry) => entry.value);
    const completeOrder = await api(
      "/api/marketplace?sort=complete-category-desc",
    );
    const ranks = completeOrder.body.modules.map((item) =>
      order.indexOf(marketplaceCompleteOf(item)),
    );
    assert.deepEqual(ranks, [...ranks].sort((a, b) => b - a));
    for (const [sort, measure, direction] of [
      ["category-length-desc", categoryLength, -1],
      ["version-length-asc", versionLength, 1],
      ["median-length-asc", medianLength, 1],
      ["name-words-desc", nameWords, -1],
      ["description-words-asc", descriptionWords, 1],
    ]) {
      const sorted = await api(`/api/marketplace?sort=${sort}`);
      const values = sorted.body.modules.map(measure);
      assert.deepEqual(
        values,
        [...values].sort((a, b) => direction * (a - b)),
        sort,
      );
    }

    const spec = await api("/api/openapi.json");
    const parameters = spec.body.paths["/api/marketplace"].get.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "completeCategory",
      "excludeCompleteCategory",
      "categoryLength",
      "excludeVersionLength",
      "minMedianLength",
      "maxDescriptionWords",
    ])
      assert.ok(parameters.includes(name), name);
    const sortEnum = spec.body.paths["/api/marketplace"].get.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    assert.ok(sortEnum.includes("complete-category"));
    assert.ok(sortEnum.includes("description-words-desc"));

    for (const pathname of [
      "/api/marketplace?completeCategory=bundled-available-tagged-linked-spaced-description-spaced&hasModuleId=false",
      "/api/marketplace?completeCategory=external-available-tagged-linked-compact-description-compact&source=bundled",
      "/api/marketplace?categoryLength=9&excludeCategoryLength=9",
      "/api/marketplace?minMedianLength=20&maxTotalLength=10",
      "/api/marketplace?maxDescriptionWords=0&minDescriptionLength=1",
      "/api/marketplace?completeCategory=nope",
      "/api/marketplace?sort=nope",
      "/api/marketplace?unknown=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
