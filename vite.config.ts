// ⚙️ Vite ビルド設定
// クライアントのルートは client/ に置き、本番成果物は
// dist/public へ出す（サーバーが静的配信する場所と一致させる）。

import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { defineConfig, type Plugin } from "vite";

// 🗜️ 静的アセットの事前圧縮
// 配信時に毎回圧縮せず、ビルド時に gzip / Brotli 版を並べて置く。
// サーバーは Accept-Encoding に応じて小さい方をそのまま返す。
function precompressAssets(): Plugin {
  return {
    name: "mojule-precompress-assets",
    apply: "build",
    closeBundle() {
      const outDir = path.resolve(process.cwd(), "dist/public");
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const full = path.join(dir, entry.name);
          return entry.isDirectory() ? walk(full) : [full];
        });
      for (const file of walk(outDir)) {
        if (!/\.(?:js|css|html|svg|json)$/.test(file)) continue;
        if (statSync(file).size < 1024) continue;
        const source = readFileSync(file);
        writeFileSync(`${file}.gz`, gzipSync(source, { level: 9 }));
        writeFileSync(
          `${file}.br`,
          brotliCompressSync(source, {
            params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
          }),
        );
      }
    },
  };
}

// 📱 Service Worker の生成
// client/public/sw.js の雛形へ、版と内容ハッシュから決まるキャッシュ名と
// 実際のプリキャッシュ一覧を埋める。版やアセットが変わればキャッシュ名も
// 変わり、古い控えは有効化時に消えるため、古い画面が残らない。
function generateServiceWorker(): Plugin {
  return {
    name: "mojule-generate-service-worker",
    apply: "build",
    closeBundle() {
      const outDir = path.resolve(process.cwd(), "dist/public");
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const full = path.join(dir, entry.name);
          return entry.isDirectory() ? walk(full) : [full];
        });
      const urls = walk(outDir)
        .map((file) => `/${path.relative(outDir, file).split(path.sep).join("/")}`)
        .filter(
          (url) =>
            url !== "/sw.js" && !url.endsWith(".gz") && !url.endsWith(".br"),
        )
        .sort();
      const precache = ["/", ...urls];
      const version = JSON.parse(
        readFileSync(path.resolve(process.cwd(), "package.json"), "utf8"),
      ).version as string;
      const digest = createHash("sha256")
        .update(precache.join("\n"))
        .update(readFileSync(path.join(outDir, "index.html")))
        .digest("hex")
        .slice(0, 12);
      const swPath = path.join(outDir, "sw.js");
      const source = readFileSync(swPath, "utf8")
        .replace("__CACHE_NAME__", `mojule-shell-${version}-${digest}`)
        .replace("__PRECACHE_URLS__", JSON.stringify(precache));
      if (source.includes("__CACHE_NAME__") || source.includes("__PRECACHE_URLS__"))
        throw new Error("Service Worker の雛形置換に失敗しました");
      writeFileSync(swPath, source);
    },
  };
}

export default defineConfig({
  plugins: [react(), generateServiceWorker(), precompressAssets()],
  root: path.resolve(process.cwd(), "client"),
  build: {
    outDir: path.resolve(process.cwd(), "dist/public"),
    emptyOutDir: true,
    modulePreload: { polyfill: false },
  },
});
