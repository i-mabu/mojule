// 📋 監査ログの絞り込み画面のテスト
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
const source = read("client/src/audit-log.ts");
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  activeAuditLogFilterCount,
  auditLogActions,
  auditLogFilterError,
  auditLogPageSize,
  auditLogParams,
  auditLogPeriodRange,
  emptyAuditLogFilters,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

describe("audit log filters", () => {
  it("既存 API の操作・対象・ページング条件へ変換する", () => {
    const params = auditLogParams(
      {
        ...emptyAuditLogFilters,
        query: "  cleanup  ",
        actionGroup: "api_key",
        action: "api_key.revoked",
        actor: " owner ",
        actorRole: "owner",
        target: " key-1 ",
        order: "oldest",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 100 },
    );
    assert.equal(params.get("q"), "cleanup");
    assert.equal(params.get("actionGroup"), "api_key");
    assert.equal(params.get("action"), "api_key.revoked");
    assert.equal(params.get("actor"), "owner");
    assert.equal(params.get("actorRole"), "owner");
    assert.equal(params.get("target"), "key-1");
    assert.equal(params.get("order"), "oldest");
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "100");
    assert.ok(params.get("from").endsWith("Z"));
    assert.ok(params.get("to").endsWith("Z"));
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(auditLogPageSize, 20);
    assert.equal(auditLogActions.length, 27);
    assert.ok(auditLogActions.includes("auth.login_locked"));
  });

  it("期間プリセットと有効な条件数を数える", () => {
    const now = new Date(2026, 0, 31, 12, 0, 0);
    assert.deepEqual(auditLogPeriodRange("today", now), {
      from: "2026-01-31",
      to: "2026-01-31",
    });
    assert.deepEqual(auditLogPeriodRange("last7", now), {
      from: "2026-01-25",
      to: "2026-01-31",
    });
    assert.deepEqual(auditLogPeriodRange("last30", now), {
      from: "2026-01-02",
      to: "2026-01-31",
    });
    assert.deepEqual(auditLogPeriodRange("all", now), { from: "", to: "" });
    assert.equal(activeAuditLogFilterCount(emptyAuditLogFilters), 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        query: "x",
        action: "recipe.deleted",
        order: "oldest",
        from: "2026-01-01",
        to: "2026-01-31",
      }),
      4,
    );
  });

  it("逆転した期間は送る前に知らせる", () => {
    assert.equal(
      auditLogFilterError({
        ...emptyAuditLogFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
    assert.equal(auditLogFilterError(emptyAuditLogFilters), null);
    assert.match(app, /開始日は終了日以前にしてください/);
  });

  it("初回取得後の自動反映・クリア・件数・追加表示を画面へ組み込む", () => {
    assert.match(app, /useDebouncedValue\(auditFilters, 300\)/);
    assert.match(app, /if \(!auditLoaded\) return;/);
    assert.match(app, /void refreshAuditLog\(debouncedAuditFilters\)/);
    assert.match(app, /監査ログの操作種別/);
    assert.match(app, /監査ログの対象検索/);
    assert.match(app, /監査ログの期間プリセット/);
    assert.match(app, /setAuditFilters\(emptyAuditLogFilters\)/);
    assert.match(app, /auditTotal/);
    assert.match(app, /offset: auditEntries\.length/);
    assert.match(app, /条件に合う監査ログはありません/);
    assert.match(i18n, /Audit log action/);
    assert.match(i18n, /No audit log entries match the filters/);
  });
});
