// 🧩 モジュール一覧の検索拡充2のテスト
// 条件変換・画面接続と、API の除外ポート型・入力／出力ポート数、
// 除外作者・ライセンス・タグ数／ポート数範囲・並び順・集計を固定する。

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
const ids = (body) => body.modules.map((item) => item.id);

describe("module list search 2", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = moduleListParams({
      ...emptyModuleListFilters,
      excludePortType: "json",
      minInputs: "1",
      maxInputs: "2",
      minOutputs: "2",
      maxOutputs: "3",
      sort: "outputs-desc",
    });
    assert.equal(params.get("excludePortType"), "json");
    assert.equal(params.get("minInputs"), "1");
    assert.equal(params.get("maxInputs"), "2");
    assert.equal(params.get("minOutputs"), "2");
    assert.equal(params.get("maxOutputs"), "3");
    assert.equal(params.get("sort"), "outputs-desc");

    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      excludeAuthor: "nobody",
      license: "MIT",
      excludeLicense: "Apache-2.0",
      minTags: "2",
      maxTags: "4",
      minPorts: "2",
      maxPorts: "5",
      sort: "license-asc",
    });
    assert.equal(market.get("excludeAuthor"), "nobody");
    assert.equal(market.get("license"), "MIT");
    assert.equal(market.get("excludeLicense"), "Apache-2.0");
    assert.equal(market.get("minTags"), "2");
    assert.equal(market.get("maxTags"), "4");
    assert.equal(market.get("minPorts"), "2");
    assert.equal(market.get("maxPorts"), "5");
    assert.equal(market.get("sort"), "license-asc");
  });

  it("有効な条件数と逆転・重なりを判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        excludePortType: "json",
        minInputs: "1",
        maxOutputs: "3",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        excludeAuthor: "nobody",
        license: "MIT",
        minTags: "2",
      }),
      3,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minInputs: "3",
        maxInputs: "1",
      }),
      "inputs",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        portType: "json",
        excludePortType: "json",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        minPorts: "5",
        maxPorts: "2",
      }),
      "ports",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        tags: ["core"],
        excludeTags: ["CORE"],
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        hasTags: "true",
        maxTags: "0",
      }),
      "overlap",
    );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "除外ポート型で絞り込み",
      "除外ポート型なし",
      "モジュールの最小入力ポート数",
      "モジュールの最大出力ポート数",
      "入力ポートの少ない順",
      "出力ポートの多い順",
      "カテゴリ逆順",
      "除外作者で絞り込み",
      "除外作者なし",
      "ライセンスで絞り込み",
      "ライセンスすべて",
      "除外ライセンスで絞り込み",
      "除外ライセンスなし",
      "マーケットプレイスの最小タグ数",
      "マーケットプレイスの最大ポート数",
      "ライセンスの昇順",
      "ライセンスの降順",
      "最小の数は最大の数以下にしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が除外ポート型・入力／出力数で絞り込む", async () => {
    const all = await api("/api/modules");
    const noJson = await api("/api/modules?excludePortType=json");
    assert.equal(noJson.body.total, all.body.totalAll - 3);
    assert.ok(
      noJson.body.modules.every((item) =>
        [...item.inputs, ...item.outputs].every(
          (port) => port.type !== "json",
        ),
      ),
    );
    assert.deepEqual(noJson.body.counts, all.body.counts);

    const manyOutputs = await api("/api/modules?minOutputs=3");
    assert.deepEqual(ids(manyOutputs.body), [
      "ai.respond",
      "control.branch",
      "knowledge.fetch",
    ]);
    const oneOutput = await api("/api/modules?maxOutputs=1");
    assert.equal(oneOutput.body.total, all.body.totalAll - 3);
    const inputs = await api("/api/modules?minInputs=1&maxInputs=1");
    assert.equal(inputs.body.total, all.body.totalAll);

    const outputsDesc = await api("/api/modules?sort=outputs-desc");
    const outputCounts = outputsDesc.body.modules.map(
      (item) => item.outputs.length,
    );
    assert.deepEqual(outputCounts, [...outputCounts].sort((a, b) => b - a));

    const categoryDesc = await api("/api/modules?sort=category-desc");
    const categories = categoryDesc.body.modules.map((item) => item.category);
    assert.deepEqual(categories, [...categories].sort().reverse());

    for (const pathname of [
      "/api/modules?minInputs=3&maxInputs=1",
      "/api/modules?minOutputs=3&maxOutputs=1",
      "/api/modules?portType=json&excludePortType=json",
      "/api/modules?category=input&excludeCategory=input",
      "/api/modules?excludePortType=nope",
      "/api/modules?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が除外作者・ライセンス・範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    assert.ok(all.body.licenses.length > 0);
    assert.equal(
      all.body.licenses.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );

    const mit = await api("/api/marketplace?license=MIT");
    assert.ok(mit.body.modules.every((item) => item.license === "MIT"));
    assert.deepEqual(mit.body.licenses, all.body.licenses);
    assert.equal(mit.body.totalAll, all.body.totalAll);

    const noMit = await api("/api/marketplace?excludeLicense=MIT");
    assert.ok(noMit.body.modules.every((item) => item.license !== "MIT"));

    const excludedAuthor = await api(
      "/api/marketplace?excludeAuthor=mojuleagent",
    );
    assert.ok(
      excludedAuthor.body.modules.every(
        (item) => item.author !== "mojuleagent",
      ),
    );

    const manyTags = await api("/api/marketplace?minTags=3");
    assert.ok(manyTags.body.modules.every((item) => item.tags.length >= 3));
    const fewTags = await api("/api/marketplace?maxTags=2");
    assert.ok(fewTags.body.modules.every((item) => item.tags.length <= 2));
    assert.equal(manyTags.body.total + fewTags.body.total, all.body.totalAll);

    const manyPorts = await api("/api/marketplace?minPorts=4");
    assert.ok(
      manyPorts.body.modules.every(
        (item) => item.inputs.length + item.outputs.length >= 4,
      ),
    );

    const portsDesc = await api("/api/marketplace?sort=ports-desc");
    const portCounts = portsDesc.body.modules.map(
      (item) => item.inputs.length + item.outputs.length,
    );
    assert.deepEqual(portCounts, [...portCounts].sort((a, b) => b - a));

    const licenseAsc = await api("/api/marketplace?sort=license-asc");
    const licenses = licenseAsc.body.modules.map((item) => item.license);
    assert.deepEqual(licenses, [...licenses].sort());

    for (const pathname of [
      "/api/marketplace?minTags=4&maxTags=1",
      "/api/marketplace?minPorts=5&maxPorts=2",
      "/api/marketplace?author=mojuleagent&excludeAuthor=mojuleagent",
      "/api/marketplace?license=MIT&excludeLicense=MIT",
      "/api/marketplace?tag=core&excludeTag=core",
      "/api/marketplace?hasTags=true&maxTags=0",
      "/api/marketplace?hasTags=false&minTags=1",
      "/api/marketplace?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
