// ==========================================
// ⚙️ Vite ビルド設定
// ==========================================
// クライアントのルートは client/ に置き、本番成果物は
// dist/public へ出す（サーバーが静的配信する場所と一致させる）。

import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  root: path.resolve(process.cwd(), "client"),
  build: {
    outDir: path.resolve(process.cwd(), "dist/public"),
    emptyOutDir: true,
  },
});
