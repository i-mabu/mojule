// 📜 実行履歴の絞り込み画面のテスト
// 既存 API の条件を画面から使えること、期間プリセット・クリア・
// 逆転した条件の案内・追加表示が組み込まれていることを固定する。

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
const source = read("client/src/run-history.ts");
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  activeRunHistoryFilterCount,
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryPageSize,
  runHistoryParams,
  runHistoryPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

describe("run history filters", () => {
  it("既存 API のレシピ・版・所要時間・ページング条件へ変換する", () => {
    const params = runHistoryParams(
      {
        ...emptyRunHistoryFilters,
        query: "  hello  ",
        recipeId: "flow-1",
        status: "failed",
        recipeVersion: "3",
        minDurationMs: "100",
        maxDurationMs: "500",
        order: "oldest",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 100 },
    );
    assert.equal(params.get("q"), "hello");
    assert.equal(params.get("recipeId"), "flow-1");
    assert.equal(params.get("status"), "failed");
    assert.equal(params.get("recipeVersion"), "3");
    assert.equal(params.get("minDurationMs"), "100");
    assert.equal(params.get("maxDurationMs"), "500");
    assert.equal(params.get("order"), "oldest");
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "100");
    assert.ok(params.get("from").endsWith("Z"));
    assert.ok(params.get("to").endsWith("Z"));
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(runHistoryPageSize, 8);
  });

  it("期間プリセットと有効な条件数を数える", () => {
    const now = new Date(2026, 0, 31, 12, 0, 0);
    assert.deepEqual(runHistoryPeriodRange("today", now), {
      from: "2026-01-31",
      to: "2026-01-31",
    });
    assert.deepEqual(runHistoryPeriodRange("last7", now), {
      from: "2026-01-25",
      to: "2026-01-31",
    });
    assert.deepEqual(runHistoryPeriodRange("last30", now), {
      from: "2026-01-02",
      to: "2026-01-31",
    });
    assert.deepEqual(runHistoryPeriodRange("all", now), { from: "", to: "" });
    assert.equal(activeRunHistoryFilterCount(emptyRunHistoryFilters), 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        query: "x",
        order: "oldest",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
      3,
    );
  });

  it("逆転した期間・所要時間は送る前に知らせる", () => {
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minDurationMs: "500",
        maxDurationMs: "100",
      }),
      "duration",
    );
    assert.equal(runHistoryFilterError(emptyRunHistoryFilters), null);
    assert.match(app, /開始日は終了日以前にしてください/);
    assert.match(app, /所要時間の下限は上限以下にしてください/);
  });

  it("条件変更の自動反映・クリア・件数・追加表示を画面へ組み込む", () => {
    assert.match(app, /useDebouncedValue\(runFilters, 300\)/);
    assert.match(app, /refreshHistory\(debouncedRunFilters\)/);
    assert.match(app, /レシピで絞り込み/);
    assert.match(app, /期間プリセット/);
    assert.match(app, /条件をクリア/);
    assert.match(app, /setRunFilters\(emptyRunHistoryFilters\)/);
    assert.match(app, /runHistoryTotal/);
    assert.match(app, /さらに表示/);
    assert.match(app, /offset: runHistory\.length/);
    assert.match(app, /条件に合う実行履歴はありません/);
    assert.match(i18n, /Clear filters/);
    assert.match(i18n, /Show more/);
    assert.match(i18n, /No runs match the filters/);
  });
});
