// 🧩 モジュール一覧の検索拡充4のテスト
// 条件変換・画面接続と、API の複合区分・ID／最長ポート名／作者／
// 最長タグ文字数・任意入力・text／json ポート数範囲、並び順・集計を固定する。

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

describe("module list search 4", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = moduleListParams({
      ...emptyModuleListFilters,
      profile: "required-json",
      excludeProfile: "optional-text",
      minIdLength: "5",
      maxIdLength: "20",
      minLongestPortNameLength: "4",
      maxLongestPortNameLength: "9",
      minOptionalInputs: "0",
      maxOptionalInputs: "1",
      minTextPorts: "1",
      maxTextPorts: "4",
      minJsonPorts: "1",
      maxJsonPorts: "2",
      sort: "profile",
    });
    for (const [key, value] of Object.entries({
      profile: "required-json",
      excludeProfile: "optional-text",
      minIdLength: "5",
      maxIdLength: "20",
      minLongestPortNameLength: "4",
      maxLongestPortNameLength: "9",
      minOptionalInputs: "0",
      maxOptionalInputs: "1",
      minTextPorts: "1",
      maxTextPorts: "4",
      minJsonPorts: "1",
      maxJsonPorts: "2",
      sort: "profile",
    }))
      assert.equal(params.get(key), value, key);

    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      profile: "bundled-available",
      excludeProfile: "external-unavailable",
      minIdLength: "5",
      maxIdLength: "20",
      minAuthorLength: "3",
      maxAuthorLength: "12",
      minLongestTagLength: "4",
      maxLongestTagLength: "10",
      minOptionalInputs: "0",
      maxOptionalInputs: "1",
      minTextPorts: "1",
      maxTextPorts: "4",
      minJsonPorts: "0",
      maxJsonPorts: "2",
      sort: "profile-desc",
    });
    for (const [key, value] of Object.entries({
      profile: "bundled-available",
      excludeProfile: "external-unavailable",
      minIdLength: "5",
      maxIdLength: "20",
      minAuthorLength: "3",
      maxAuthorLength: "12",
      minLongestTagLength: "4",
      maxLongestTagLength: "10",
      minOptionalInputs: "0",
      maxOptionalInputs: "1",
      minTextPorts: "1",
      maxTextPorts: "4",
      minJsonPorts: "0",
      maxJsonPorts: "2",
      sort: "profile-desc",
    }))
      assert.equal(market.get(key), value, key);
  });

  it("有効な条件数と逆転・重なりを判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        profile: "required-json",
        minIdLength: "5",
        minJsonPorts: "1",
      }),
      3,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        profile: "bundled-available",
        minAuthorLength: "3",
        minLongestTagLength: "4",
      }),
      3,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minIdLength: "20",
        maxIdLength: "5",
      }),
      "ports",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        profile: "required-json",
        excludeProfile: "required-json",
      }),
      "overlap",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        profile: "required-text",
        portType: "json",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        minLongestTagLength: "10",
        maxLongestTagLength: "4",
      }),
      "ports",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        profile: "bundled-available",
        source: "external",
      }),
      "overlap",
    );
    assert.equal(
      marketplaceListFilterError({
        ...emptyMarketplaceListFilters,
        profile: "external-unavailable",
        available: "true",
      }),
      "overlap",
    );
    assert.equal(marketplaceListFilterError(emptyMarketplaceListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "モジュールの複合区分で絞り込み",
      "モジュール複合区分すべて",
      "モジュールの除外複合区分で絞り込み",
      "必須入力あり・JSONポートあり",
      "必須入力なし・JSONポートなし",
      "モジュールのIDの最小文字数",
      "モジュールの最長ポート名の最大文字数",
      "モジュールの最小任意入力数",
      "モジュールの最大textポート数",
      "モジュールの最小jsonポート数",
      "モジュール複合区分順",
      "最長ポート名の短い順",
      "任意入力の少ない順",
      "jsonポートの多い順",
      "マーケットプレイスの複合区分で絞り込み",
      "マーケットプレイス複合区分すべて",
      "同梱・追加できるもの",
      "外部・メタデータのみ",
      "マーケットプレイスのIDの最小文字数",
      "マーケットプレイスの作者の最大文字数",
      "マーケットプレイスの最長タグの最小文字数",
      "マーケットプレイスの最小任意入力数",
      "マーケットプレイスの最大jsonポート数",
      "マーケットプレイス複合区分順",
      "作者の短い順",
      "最長タグの長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("モジュール一覧 API が複合区分・文字数・ポート数範囲で絞り込む", async () => {
    const all = await api("/api/modules");
    const profiles = all.body.counts.profiles;
    assert.equal(
      profiles.requiredJson +
        profiles.requiredText +
        profiles.optionalJson +
        profiles.optionalText,
      all.body.totalAll,
    );

    const requiredJson = await api("/api/modules?profile=required-json");
    assert.equal(requiredJson.body.total, profiles.requiredJson);
    assert.ok(
      requiredJson.body.modules.every(
        (item) =>
          item.inputs.some((port) => port.required) &&
          [...item.inputs, ...item.outputs].some(
            (port) => port.type === "json",
          ),
      ),
    );
    assert.deepEqual(requiredJson.body.counts.profiles, profiles);
    const excluded = await api("/api/modules?excludeProfile=required-json");
    assert.equal(
      requiredJson.body.total + excluded.body.total,
      all.body.totalAll,
    );

    const longId = await api("/api/modules?minIdLength=15");
    assert.ok(
      longId.body.modules.every((item) => [...item.id].length >= 15),
    );
    const jsonPorts = await api("/api/modules?minJsonPorts=1");
    assert.ok(
      jsonPorts.body.modules.every(
        (item) =>
          [...item.inputs, ...item.outputs].filter(
            (port) => port.type === "json",
          ).length >= 1,
      ),
    );
    const noOptional = await api("/api/modules?maxOptionalInputs=0");
    assert.ok(
      noOptional.body.modules.every((item) =>
        item.inputs.every((port) => port.required),
      ),
    );
    const longestPort = await api(
      "/api/modules?minLongestPortNameLength=8",
    );
    assert.ok(
      longestPort.body.modules.every(
        (item) =>
          Math.max(
            ...[...item.inputs, ...item.outputs].map(
              (port) => [...port.name].length,
            ),
          ) >= 8,
      ),
    );

    const profileOrder = await api("/api/modules?sort=profile");
    const rank = (item) =>
      item.inputs.some((port) => port.required)
        ? [...item.inputs, ...item.outputs].some(
            (port) => port.type === "json",
          )
          ? 0
          : 1
        : [...item.inputs, ...item.outputs].some(
              (port) => port.type === "json",
            )
          ? 2
          : 3;
    const ranks = profileOrder.body.modules.map(rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const idLength = await api("/api/modules?sort=id-length-asc");
    const lengths = idLength.body.modules.map((item) => [...item.id].length);
    assert.deepEqual(lengths, [...lengths].sort((a, b) => a - b));

    for (const pathname of [
      "/api/modules?minIdLength=20&maxIdLength=5",
      "/api/modules?minJsonPorts=3&maxJsonPorts=1",
      "/api/modules?profile=required-json&excludeProfile=required-json",
      "/api/modules?profile=required-text&portType=json",
      "/api/modules?profile=optional-json&hasRequiredInput=true",
      "/api/modules?excludePortType=json&minJsonPorts=1",
      "/api/modules?profile=nope",
      "/api/modules?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が複合区分・文字数・ポート数範囲・集計を返す", async () => {
    const all = await api("/api/marketplace");
    const profiles = all.body.counts.profiles;
    assert.equal(
      profiles.bundledAvailable +
        profiles.bundledUnavailable +
        profiles.externalAvailable +
        profiles.externalUnavailable,
      all.body.totalAll,
    );

    const bundledAvailable = await api(
      "/api/marketplace?profile=bundled-available",
    );
    assert.equal(bundledAvailable.body.total, profiles.bundledAvailable);
    assert.ok(
      bundledAvailable.body.modules.every(
        (item) => item.source === "bundled" && item.available,
      ),
    );
    assert.deepEqual(bundledAvailable.body.counts.profiles, profiles);
    const excluded = await api(
      "/api/marketplace?excludeProfile=bundled-available",
    );
    assert.equal(
      bundledAvailable.body.total + excluded.body.total,
      all.body.totalAll,
    );

    const longTag = await api("/api/marketplace?minLongestTagLength=8");
    assert.ok(
      longTag.body.modules.every(
        (item) =>
          Math.max(0, ...item.tags.map((tag) => [...tag].length)) >= 8,
      ),
    );
    const author = await api("/api/marketplace?minAuthorLength=5");
    assert.ok(
      author.body.modules.every((item) => [...item.author].length >= 5),
    );
    const textPorts = await api("/api/marketplace?minTextPorts=2");
    assert.ok(
      textPorts.body.modules.every(
        (item) =>
          [...item.inputs, ...item.outputs].filter(
            (port) => port.type === "text",
          ).length >= 2,
      ),
    );

    const profileOrder = await api("/api/marketplace?sort=profile");
    const rank = (item) =>
      item.source === "bundled"
        ? item.available
          ? 0
          : 1
        : item.available
          ? 2
          : 3;
    const ranks = profileOrder.body.modules.map(rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
    const tagOrder = await api("/api/marketplace?sort=longest-tag-desc");
    const tagLengths = tagOrder.body.modules.map((item) =>
      Math.max(0, ...item.tags.map((tag) => [...tag].length)),
    );
    assert.deepEqual(tagLengths, [...tagLengths].sort((a, b) => b - a));

    for (const pathname of [
      "/api/marketplace?minAuthorLength=12&maxAuthorLength=3",
      "/api/marketplace?minTextPorts=4&maxTextPorts=1",
      "/api/marketplace?profile=bundled-available&excludeProfile=bundled-available",
      "/api/marketplace?profile=bundled-available&source=external",
      "/api/marketplace?profile=external-unavailable&available=true",
      "/api/marketplace?hasTags=false&minLongestTagLength=1",
      "/api/marketplace?profile=nope",
      "/api/marketplace?sort=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
