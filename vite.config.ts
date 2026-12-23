// ⚙️ Vite ビルド設定
// クライアントのルートは client/ に置き、本番成果物は
// dist/public へ出す（サーバーが静的配信する場所と一致させる）。

import react from "@vitejs/plugin-react";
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

export default defineConfig({
  plugins: [react(), precompressAssets()],
  root: path.resolve(process.cwd(), "client"),
  build: {
    outDir: path.resolve(process.cwd(), "dist/public"),
    emptyOutDir: true,
    modulePreload: { polyfill: false },
  },
});
