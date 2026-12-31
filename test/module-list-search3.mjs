// 🧩 モジュール一覧の検索拡充3のテスト
// 条件変換・画面接続と、API の版・入出力ポート型・必須入力数・
// 文字数範囲、除外出所・対応付けの有無、並び順・集計を固定する。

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

describe("module list search 3", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = moduleListParams({
      ...emptyModuleListFilters,
      version: "1.0.0",
      excludeVersion: "2.0.0",
      inputPortType: "text",
      excludeInputPortType: "json",
      outputPortType: "json",
      excludeOutputPortType: "text",
      minRequiredInputs: "1",
      maxRequiredInputs: "2",
      minNameLength: "2",
      maxNameLength: "9",
      minDescriptionLength: "5",
      maxDescriptionLength: "40",
      sort: "required-first",
    });
    for (const [key, value] of Object.entries({
      version: "1.0.0",
      excludeVersion: "2.0.0",
      inputPortType: "text",
      excludeInputPortType: "json",
      outputPortType: "json",
      excludeOutputPortType: "text",
      minRequiredInputs: "1",
      maxRequiredInputs: "2",
      minNameLength: "2",
      maxNameLength: "9",
      minDescriptionLength: "5",
      maxDescriptionLength: "40",
      sort: "required-first",
    }))
      assert.equal(params.get(key), value, key);

    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      version: "1.0.0",
      excludeVersion: "2.0.0",
      excludeSource: "external",
      hasModuleId: "true",
      hasRequiredInput: "false",
      minInputs: "1",
      maxInputs: "2",
      minOutputs: "1",
      maxOutputs: "3",
      minRequiredInputs: "0",
      maxRequiredInputs: "1",
      minNameLength: "2",
      maxNameLength: "9",
      minDescriptionLength: "5",
      maxDescriptionLength: "40",
      sort: "linked-first",
    });
    for (const [key, value] of Object.entries({
      version: "1.0.0",
      excludeVersion: "2.0.0",
      excludeSource: "external",
      hasModuleId: "true",
      hasRequiredInput: "false",
      minInputs: "1",
      maxInputs: "2",
      minOutputs: "1",
      maxOutputs: "3",
      minRequiredInputs: "0",
      maxRequiredInputs: "1",
      minNameLength: "2",
      maxNameLength: "9",
      minDescriptionLength: "5",
      maxDescriptionLength: "40",
      sort: "linked-first",
    }))
      assert.equal(market.get(key), value, key);
  });

  it("有効な条件数と逆転・重なりを判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        version: "1.0.0",
        inputPortType: "text",
        minRequiredInputs: "1",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        excludeSource: "external",
        hasModuleId: "true",
        minOutputs: "1",
      }),
      3,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minRequiredInputs: "3",
        maxRequiredInputs: "1",
      }),
      "ports",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        version: "1.0.0",
        excludeVersion: "1.0.0",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        hasRequiredInput: "false",
        minRequiredInputs: "1",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        minNameLength: "9",
        maxNameLength: "2",
      }),
      "ports",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        source: "bundled",
        excludeSource: "bundled",
      }),
      "overlap",
    );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "版で絞り込み",
      "版すべて",
      "除外版で絞り込み",
      "除外版なし",
      "入力ポート型で絞り込み",
      "除外入力ポート型なし",
      "出力ポート型で絞り込み",
      "除外出力ポート型なし",
      "モジュールの最小必須入力数",
      "モジュールの名前の最小文字数",
      "モジュールの説明の最大文字数",
      "必須入力の少ない順",
      "必須入力ありを優先",
      "除外出所で絞り込み",
      "除外出所なし",
      "対応モジュールの有無",
      "対応モジュールあり",
      "マーケットプレイスの最小入力ポート数",
      "マーケットプレイスの最大出力ポート数",
      "マーケットプレイスの最小必須入力数",
      "マーケットプレイスの名前の最小文字数",
      "マーケットプレイスの説明の最大文字数",
      "レシピに追加できるものを優先",
      "同梱を優先",
      "対応モジュールありを優先",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が版・入出力ポート型・必須入力数・文字数で絞り込む", async () => {
    const all = await api("/api/modules");
    assert.ok(all.body.versions.length > 0);
    assert.equal(
      all.body.versions.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    assert.equal(all.body.counts.inputPortTypes.text, all.body.totalAll);
    assert.equal(all.body.counts.inputPortTypes.json, 0);
    assert.ok(all.body.counts.outputPortTypes.json > 0);

    const version = await api("/api/modules?version=1.0.0");
    assert.equal(version.body.total, all.body.totalAll);
    assert.deepEqual(version.body.versions, all.body.versions);
    const excluded = await api("/api/modules?excludeVersion=1.0.0");
    assert.equal(excluded.body.total, 0);

    const jsonOutput = await api("/api/modules?outputPortType=json");
    assert.ok(
      jsonOutput.body.modules.every((item) =>
        item.outputs.some((port) => port.type === "json"),
      ),
    );
    assert.equal(jsonOutput.body.total, all.body.counts.outputPortTypes.json);
    const noJsonOutput = await api("/api/modules?excludeOutputPortType=json");
    assert.equal(
      jsonOutput.body.total + noJsonOutput.body.total,
      all.body.totalAll,
    );
    const jsonInput = await api("/api/modules?inputPortType=json");
    assert.equal(jsonInput.body.total, 0);

    const required = await api(
      "/api/modules?minRequiredInputs=1&maxRequiredInputs=1",
    );
    assert.ok(
      required.body.modules.every(
        (item) =>
          item.inputs.filter((port) => port.required).length === 1,
      ),
    );
    const shortName = await api("/api/modules?maxNameLength=4");
    assert.ok(
      shortName.body.modules.every((item) => [...item.name].length <= 4),
    );
    const longDescription = await api("/api/modules?minDescriptionLength=20");
    assert.ok(
      longDescription.body.modules.every(
        (item) => [...item.description].length >= 20,
      ),
    );

    const nameLength = await api("/api/modules?sort=name-length-asc");
    const lengths = nameLength.body.modules.map(
      (item) => [...item.name].length,
    );
    assert.deepEqual(lengths, [...lengths].sort((a, b) => a - b));
    const requiredFirst = await api("/api/modules?sort=required-first");
    const flags = requiredFirst.body.modules.map((item) =>
      item.inputs.some((port) => port.required) ? 0 : 1,
    );
    assert.deepEqual(flags, [...flags].sort((a, b) => a - b));

    for (const pathname of [
      "/api/modules?minRequiredInputs=3&maxRequiredInputs=1",
      "/api/modules?minNameLength=9&maxNameLength=2",
      "/api/modules?version=1.0.0&excludeVersion=1.0.0",
      "/api/modules?inputPortType=text&excludeInputPortType=text",
      "/api/modules?outputPortType=json&excludeOutputPortType=json",
      "/api/modules?hasRequiredInput=false&minRequiredInputs=1",
      "/api/modules?hasRequiredInput=true&maxRequiredInputs=0",
      "/api/modules?inputPortType=nope",
      "/api/modules?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が版・除外出所・対応付け・範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    assert.ok(all.body.versions.length > 0);
    assert.equal(
      all.body.versions.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.linked.with + all.body.counts.linked.without,
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.requiredInput.with +
        all.body.counts.requiredInput.without,
      all.body.totalAll,
    );

    const version = await api("/api/marketplace?version=1.0.0");
    assert.ok(version.body.modules.every((item) => item.version === "1.0.0"));
    assert.deepEqual(version.body.versions, all.body.versions);
    const excluded = await api("/api/marketplace?excludeVersion=1.0.0");
    assert.ok(excluded.body.modules.every((item) => item.version !== "1.0.0"));

    const bundled = await api("/api/marketplace?excludeSource=external");
    assert.ok(bundled.body.modules.every((item) => item.source === "bundled"));
    const linked = await api("/api/marketplace?hasModuleId=true");
    assert.ok(linked.body.modules.every((item) => item.moduleId));
    assert.equal(linked.body.total, all.body.counts.linked.with);
    const unlinked = await api("/api/marketplace?hasModuleId=false");
    assert.equal(linked.body.total + unlinked.body.total, all.body.totalAll);

    const manyOutputs = await api("/api/marketplace?minOutputs=3");
    assert.ok(
      manyOutputs.body.modules.every((item) => item.outputs.length >= 3),
    );
    const required = await api("/api/marketplace?hasRequiredInput=true");
    assert.ok(
      required.body.modules.every((item) =>
        item.inputs.some((port) => port.required),
      ),
    );
    const shortName = await api("/api/marketplace?maxNameLength=6");
    assert.ok(
      shortName.body.modules.every((item) => [...item.name].length <= 6),
    );

    const inputsDesc = await api("/api/marketplace?sort=inputs-desc");
    const inputCounts = inputsDesc.body.modules.map(
      (item) => item.inputs.length,
    );
    assert.deepEqual(inputCounts, [...inputCounts].sort((a, b) => b - a));
    const availableFirst = await api("/api/marketplace?sort=available-first");
    const flags = availableFirst.body.modules.map((item) =>
      item.available ? 0 : 1,
    );
    assert.deepEqual(flags, [...flags].sort((a, b) => a - b));

    for (const pathname of [
      "/api/marketplace?minInputs=3&maxInputs=1",
      "/api/marketplace?minDescriptionLength=40&maxDescriptionLength=5",
      "/api/marketplace?version=1.0.0&excludeVersion=1.0.0",
      "/api/marketplace?source=bundled&excludeSource=bundled",
      "/api/marketplace?hasRequiredInput=false&minRequiredInputs=1",
      "/api/marketplace?hasRequiredInput=true&maxRequiredInputs=0",
      "/api/marketplace?excludeSource=nope",
      "/api/marketplace?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
