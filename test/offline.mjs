// 📡 オフライン表示のテスト
// 状態遷移と health 確認、画面接続（通知・再試行・復帰後の再取得）を固定する。
// 実際の切断・復帰表示は E2E（test/e2e.mjs）でも確認する。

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
const style = read("client/src/style.css");
const i18n = readI18nSource(root);
const source = read("client/src/connection.ts");
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  checkServerConnection,
  initialConnectionState,
  nextConnectionState,
  recoveredNoticeMs,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

describe("offline display", () => {
  it("起動時はブラウザの申告で決め、通常表示へ通信を足さない", () => {
    assert.equal(initialConnectionState(true), "online");
    assert.equal(initialConnectionState(false), "offline");
    assert.ok(recoveredNoticeMs > 0);
  });

  it("切断・確認・復帰・通知終了の状態遷移がそろう", () => {
    assert.equal(nextConnectionState("online", "browser-offline"), "offline");
    assert.equal(nextConnectionState("offline", "retry"), "checking");
    assert.equal(nextConnectionState("checking", "retry"), "checking");
    assert.equal(nextConnectionState("checking", "health-ok"), "recovered");
    assert.equal(nextConnectionState("checking", "health-failed"), "offline");
    assert.equal(nextConnectionState("offline", "browser-online"), "checking");
    assert.equal(
      nextConnectionState("recovered", "recovered-expired"),
      "online",
    );
    assert.equal(nextConnectionState("online", "health-ok"), "online");
  });

  it("復帰確認は既存の health だけを使い、失敗を例外にしない", async () => {
    const calls = [];
    const ok = await checkServerConnection(async (url, options) => {
      calls.push([url, options]);
      return { ok: true };
    });
    assert.equal(ok, true);
    assert.equal(calls[0][0], "/api/health");
    assert.equal(calls[0][1].cache, "no-store");
    assert.equal(
      await checkServerConnection(async () => ({ ok: false })),
      false,
    );
    assert.equal(
      await checkServerConnection(async () => {
        throw new Error("offline");
      }),
      false,
    );
  });

  it("画面は切断通知・再試行・復帰後の再取得を持つ", () => {
    assert.match(app, /addEventListener\("offline"/);
    assert.match(app, /addEventListener\("online"/);
    assert.match(app, /connection-banner/);
    assert.match(app, /接続が切れています/);
    assert.match(app, /編集と下書きの自動保存は続けられます/);
    assert.match(app, /再試行/);
    assert.match(app, /接続が戻りました/);
    assert.match(app, /setConnectionRefresh/);
    assert.match(app, /\[debouncedModuleFilters, connectionRefresh\]/);
    assert.match(app, /role=\{connection === "offline" \? "alert" : "status"\}/);
  });

  it("通知はテーマ変数で描き、印刷には出さず、英語表示にも追随する", () => {
    assert.match(style, /\.connection-banner \{/);
    assert.match(style, /background: var\(--connection-bg\)/);
    assert.match(style, /\.connection-recovered \{/);
    const print = style.slice(style.indexOf("@media print"));
    assert.match(print, /\.connection-banner,/);
    assert.match(i18n, /You are offline/);
    assert.match(i18n, /Connection restored/);
    assert.match(i18n, /"再試行": "Retry"/);
  });
});
