// ⚡ 表示速度のテスト
// 事前圧縮・長期キャッシュ・検索デバウンスを
// 静的に固定する。実際の配信ヘッダーは E2E で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { readAppSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const vite = read("vite.config.ts");
const server = read("server/index.ts");
const app = readAppSource(root);

describe("performance", () => {
  it("静的アセットをビルド時に gzip / Brotli へ事前圧縮する", () => {
    assert.match(vite, /precompressAssets/);
    assert.match(vite, /gzipSync\(source, \{ level: 9 \}\)/);
    assert.match(vite, /brotliCompressSync/);
    assert.match(vite, /modulePreload: \{ polyfill: false \}/);
  });

  it("ハッシュ付きアセットは長期キャッシュし index は毎回確認させる", () => {
    assert.match(
      server,
      /Cache-Control", "public, max-age=31536000, immutable"/,
    );
    assert.match(server, /Cache-Control", "no-cache"/);
    assert.match(server, /Content-Encoding/);
    assert.match(server, /Vary", "Accept-Encoding"/);
    // 📌 圧縮配信は静的アセットだけに限る（API / SSE は触らない）。
    assert.match(server, /req\.path\.startsWith\("\/assets\/"\)/);
    assert.ok(!server.includes('maxAge: "1h"'));
  });

  it("検索入力はデバウンスしてから再取得する", () => {
    assert.match(app, /function useDebouncedValue/);
    assert.match(app, /useDebouncedValue\(marketFilters, 200\)/);
    assert.match(app, /useDebouncedValue\(moduleFilters, 200\)/);
    assert.match(app, /useDebouncedValue\(recipeFilters, 200\)/);
    assert.match(app, /\[debouncedMarketFilters, connectionRefresh\]/);
    assert.match(app, /\[debouncedRecipeFilters, connectionRefresh\]/);
  });
});
