// 🧩 モジュール一覧の検索拡充のテスト
// 条件変換・画面接続と、API の複数語・引用句・除外語・検索対象・
// 除外カテゴリ／タグ・ポート条件・作者・関連度順・集計を固定する。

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

describe("module list search", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = moduleListParams({
      ...emptyModuleListFilters,
      query: ' text -summarize ',
      match: "port",
      excludeCategory: "transform",
      portType: "json",
      hasRequiredInput: "true",
      minPorts: "2",
      maxPorts: "4",
      sort: "relevance",
    });
    assert.equal(params.get("q"), "text -summarize");
    assert.equal(params.get("match"), "port");
    assert.equal(params.get("excludeCategory"), "transform");
    assert.equal(params.get("portType"), "json");
    assert.equal(params.get("hasRequiredInput"), "true");
    assert.equal(params.get("minPorts"), "2");
    assert.equal(params.get("maxPorts"), "4");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(moduleListParams(emptyModuleListFilters).toString(), "");

    const market = marketplaceListParams({
      ...emptyMarketplaceListFilters,
      query: '"ユーザー入力"',
      match: "tag",
      excludeCategory: "input",
      excludeTags: ["core", "llm"],
      author: "mojuleagent",
      hasTags: "true",
      sort: "tags-desc",
    });
    assert.equal(market.get("q"), '"ユーザー入力"');
    assert.equal(market.get("match"), "tag");
    assert.equal(market.get("excludeCategory"), "input");
    assert.deepEqual(market.getAll("excludeTag"), ["core", "llm"]);
    assert.equal(market.get("author"), "mojuleagent");
    assert.equal(market.get("hasTags"), "true");
    assert.equal(market.get("sort"), "tags-desc");
    assert.equal(
      marketplaceListParams(emptyMarketplaceListFilters).toString(),
      "",
    );
  });

  it("有効な条件数と逆転したポート範囲を判定する", () => {
    assert.equal(
      activeModuleListFilterCount({
        ...emptyModuleListFilters,
        match: "port",
        excludeCategory: "input",
        portType: "json",
        minPorts: "2",
      }),
      4,
    );
    assert.equal(
      activeMarketplaceListFilterCount({
        ...emptyMarketplaceListFilters,
        match: "author",
        excludeTags: ["core"],
        author: "mojuleagent",
        hasTags: "false",
      }),
      4,
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minPorts: "5",
        maxPorts: "2",
      }),
      "ports",
    );
    assert.equal(
      moduleListFilterError({
        ...emptyModuleListFilters,
        minPorts: "2",
        maxPorts: "5",
      }),
      null,
    );
    assert.equal(moduleListFilterError(emptyModuleListFilters), null);
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "モジュール検索の対象",
      "カテゴリだけ",
      "ポートだけ",
      "除外カテゴリで絞り込み",
      "除外カテゴリなし",
      "ポート型で絞り込み",
      "ポート型すべて",
      "必須入力ポートの有無",
      "必須入力あり",
      "必須入力なし",
      "モジュールの最小ポート数",
      "モジュールの最大ポート数",
      "IDの降順",
      "ポートの少ない順",
      "ポートの多い順",
      "最小ポート数は最大ポート数以下にしてください。",
      "マーケットプレイス検索の対象",
      "作者だけ",
      "作者で絞り込み",
      "作者すべて",
      "作者の昇順",
      "作者の降順",
      "タグの少ない順",
      "タグの多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    // 📌 レシピの除外タグは SAVED RECIPES パネル側にある。
    const savedPanel = app.indexOf("SAVED RECIPES");
    const excludeTag = app.indexOf('aria-label={t("除外タグで絞り込み")}');
    assert.ok(excludeTag > savedPanel, "recipe excludeTag placement");
  });

  it("モジュール一覧 API が複数語・除外語・検索対象で絞り込む", async () => {
    const multi = await api(
      `/api/modules?q=${encodeURIComponent("text 要約")}`,
    );
    assert.deepEqual(ids(multi.body), ["text.summarize"]);

    const excluded = await api(
      `/api/modules?q=${encodeURIComponent("text -summarize")}&match=id`,
    );
    assert.deepEqual(ids(excluded.body), [
      "text.context",
      "text.keyword-extract",
    ]);

    const quoted = await api(
      `/api/modules?q=${encodeURIComponent('"ユーザー入力"')}`,
    );
    assert.deepEqual(ids(quoted.body), ["input.message"]);

    const byPort = await api("/api/modules?q=answer&match=port");
    assert.deepEqual(ids(byPort.body), ["ai.respond", "output.markdown"]);
    const byName = await api("/api/modules?q=answer&match=name");
    assert.deepEqual(ids(byName.body), []);
  });

  it("モジュール一覧 API が除外カテゴリ・ポート条件・集計を返す", async () => {
    const all = await api("/api/modules");
    assert.equal(all.body.counts.portTypes.json, 3);
    assert.equal(all.body.counts.requiredInput.with, all.body.totalAll);
    assert.equal(all.body.counts.requiredInput.without, 0);

    const excluded = await api("/api/modules?excludeCategory=transform");
    assert.ok(
      excluded.body.modules.every((item) => item.category !== "transform"),
    );
    assert.equal(excluded.body.totalAll, all.body.totalAll);
    assert.deepEqual(excluded.body.counts, all.body.counts);

    const jsonPorts = await api("/api/modules?portType=json");
    assert.deepEqual(ids(jsonPorts.body), [
      "ai.respond",
      "control.branch",
      "knowledge.fetch",
    ]);

    const manyPorts = await api("/api/modules?minPorts=4");
    assert.deepEqual(ids(manyPorts.body), ids(jsonPorts.body));
    const fewPorts = await api("/api/modules?maxPorts=2");
    assert.equal(fewPorts.body.total, all.body.totalAll - 3);

    const required = await api("/api/modules?hasRequiredInput=false");
    assert.equal(required.body.total, 0);

    const relevance = await api(
      `/api/modules?q=${encodeURIComponent("要約")}&sort=relevance`,
    );
    assert.equal(relevance.body.modules[0].id, "text.summarize");

    const portsDesc = await api("/api/modules?sort=ports-desc");
    const counts = portsDesc.body.modules.map(
      (item) => item.inputs.length + item.outputs.length,
    );
    assert.deepEqual(counts, [...counts].sort((a, b) => b - a));

    const idDesc = await api("/api/modules?sort=id-desc");
    assert.deepEqual(ids(idDesc.body), [...ids(idDesc.body)].sort().reverse());

    for (const pathname of [
      "/api/modules?minPorts=5&maxPorts=2",
      "/api/modules?match=nope",
      "/api/modules?portType=nope",
      "/api/modules?excludeCategory=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });

  it("マーケットプレイス API が複数語・除外・作者・集計を返す", async () => {
    const all = await api("/api/marketplace");
    assert.ok(all.body.authors.length > 0);
    assert.equal(
      all.body.authors.reduce((sum, entry) => sum + entry.count, 0),
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.source.bundled + all.body.counts.source.external,
      all.body.totalAll,
    );
    assert.equal(
      all.body.counts.tags.with + all.body.counts.tags.without,
      all.body.totalAll,
    );

    const multi = await api(
      `/api/marketplace?q=${encodeURIComponent("text 要約")}`,
    );
    assert.deepEqual(ids(multi.body), ["text.summarize"]);

    const excludedTag = await api("/api/marketplace?excludeTag=core");
    assert.ok(
      excludedTag.body.modules.every((item) => !item.tags.includes("core")),
    );
    assert.equal(excludedTag.body.totalAll, all.body.totalAll);
    assert.deepEqual(excludedTag.body.authors, all.body.authors);
    assert.deepEqual(excludedTag.body.counts, all.body.counts);

    const excludedCategory = await api(
      "/api/marketplace?excludeCategory=transform",
    );
    assert.ok(
      excludedCategory.body.modules.every(
        (item) => item.category !== "transform",
      ),
    );

    const byTag = await api("/api/marketplace?q=llm&match=tag");
    assert.deepEqual(ids(byTag.body), ["ai.respond"]);
    const byName = await api("/api/marketplace?q=llm&match=name");
    assert.deepEqual(ids(byName.body), []);

    const byAuthor = await api("/api/marketplace?author=mojuleagent");
    assert.ok(byAuthor.body.modules.length > 0);
    assert.ok(
      byAuthor.body.modules.every((item) => item.author === "mojuleagent"),
    );
    const noAuthor = await api("/api/marketplace?author=nobody");
    assert.equal(noAuthor.body.total, 0);

    const hasTags = await api("/api/marketplace?hasTags=false");
    assert.ok(hasTags.body.modules.every((item) => item.tags.length === 0));

    const relevance = await api(
      `/api/marketplace?q=${encodeURIComponent("要約")}&sort=relevance`,
    );
    assert.equal(relevance.body.modules[0].id, "text.summarize");

    const tagsDesc = await api("/api/marketplace?sort=tags-desc");
    const tagCounts = tagsDesc.body.modules.map((item) => item.tags.length);
    assert.deepEqual(tagCounts, [...tagCounts].sort((a, b) => b - a));

    for (const pathname of [
      "/api/marketplace?match=nope",
      "/api/marketplace?hasTags=nope",
      "/api/marketplace?excludeCategory=nope",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
