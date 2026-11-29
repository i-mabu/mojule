// ==========================================
// ✅ 一括検証
// ==========================================
// 型チェック → スモーク/契約/セキュリティテスト → ビルド →
// 成果物の存在確認 → E2E の順に、CI と同じ内容をローカルで通す。

import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pnpmOptions = {
  cwd: root,
  stdio: "inherit",
  shell: process.platform === "win32",
};

execFileSync("pnpm", ["check"], pnpmOptions);
execFileSync("pnpm", ["test"], pnpmOptions);
execFileSync("pnpm", ["build"], pnpmOptions);
for (const artifact of [
  path.join(root, "dist", "index.js"),
  path.join(root, "dist", "public", "index.html"),
]) {
  if (!existsSync(artifact))
    throw new Error(`ビルド成果物が見つかりません: ${artifact}`);
}
execFileSync("pnpm", ["test:e2e"], pnpmOptions);
console.log("verify: すべての検証が完了しました");
