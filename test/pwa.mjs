// 📱 ホーム画面追加のテスト
// マニフェスト・アイコン・Service Worker の方針を固定する。
// 実際の配信ヘッダーと登録は E2E で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { readAppSource, readI18nSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const manifest = JSON.parse(read("client/public/manifest.webmanifest"));
const indexHtml = read("client/index.html");
const sw = read("client/public/sw.js");
const vite = read("vite.config.ts");
const server = read("server/index.ts");
const app = readAppSource(root);
const main = read("client/src/main.tsx");
const pwa = read("client/src/pwa.ts");
const i18n = readI18nSource(root);

// 🖼️ PNG の IHDR から幅・高さを読む。
function pngSize(file) {
  const bytes = readFileSync(path.join(root, file));
  assert.equal(bytes.toString("ascii", 1, 4), "PNG");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

describe("pwa", () => {
  it("マニフェストが standalone 表示と必要なアイコンを持つ", () => {
    assert.equal(manifest.name, "mojuleagent");
    assert.equal(manifest.short_name, "mojule");
    assert.equal(manifest.start_url, "/");
    assert.equal(manifest.scope, "/");
    assert.equal(manifest.display, "standalone");
    const sizes = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose}`);
    assert.ok(sizes.includes("192x192:any"));
    assert.ok(sizes.includes("512x512:any"));
    assert.ok(sizes.includes("512x512:maskable"));
    assert.deepEqual(pngSize("client/public/icons/icon-192.png"), [192, 192]);
    assert.deepEqual(pngSize("client/public/icons/icon-512.png"), [512, 512]);
    assert.deepEqual(pngSize("client/public/icons/icon-maskable-512.png"), [
      512, 512,
    ]);
    assert.deepEqual(pngSize("client/public/icons/apple-touch-icon.png"), [
      180, 180,
    ]);
  });

  it("HTML 入口がマニフェストとアイコンを参照する", () => {
    assert.match(indexHtml, /rel="manifest" href="\/manifest\.webmanifest"/);
    assert.match(indexHtml, /rel="apple-touch-icon"/);
    assert.match(indexHtml, /apple-mobile-web-app-capable/);
    assert.match(indexHtml, /mobile-web-app-capable/);
  });

  it("Service Worker はオンライン時にネットワークを優先し API を保存しない", () => {
    assert.match(sw, /request\.mode === "navigate"/);
    assert.match(sw, /networkFirst\(request, "\/index\.html"\)/);
    assert.match(sw, /url\.pathname\.startsWith\("\/api\/"\)/);
    assert.match(sw, /url\.pathname\.startsWith\("\/assets\/"\)/);
    assert.match(sw, /cacheFirst\(request\)/);
    assert.match(sw, /startsWith\("mojule-shell-"\)/);
    assert.match(sw, /caches\.delete\(name\)/);
    assert.match(sw, /skipWaiting/);
    assert.match(sw, /clients\.claim/);
  });

  it("ビルド時に版と内容ハッシュ入りのキャッシュ名を埋める", () => {
    assert.match(vite, /generateServiceWorker/);
    assert.match(vite, /mojule-shell-\$\{version\}-\$\{digest\}/);
    assert.match(vite, /createHash\("sha256"\)/);
  });

  it("配信はマニフェストの型と Service Worker の毎回確認を保つ", () => {
    assert.match(server, /application\/manifest\+json/);
    assert.match(server, /Service-Worker-Allowed", "\/"/);
  });

  it("登録は本番のみで、追加ボタンは提案できる場合だけ出る", () => {
    assert.match(pwa, /import\.meta\.env\.PROD/);
    assert.match(pwa, /serviceWorker\.register\("\/sw\.js"/);
    assert.match(main, /registerServiceWorker\(\)/);
    assert.match(app, /beforeinstallprompt/);
    assert.match(app, /appinstalled/);
    assert.match(app, /isStandaloneDisplay/);
    assert.match(app, /ホーム画面に追加/);
    assert.match(i18n, /"ホーム画面に追加": "Add to Home Screen"/);
  });
});
