// ==========================================
// 🔐 セキュリティ回帰テスト
// ==========================================
// 過去に auth.json（認証データ）が Docker イメージへ混入し得た問題の
// 再発防止として、ignore 設定と Dockerfile の不変条件を静的に固定する。
// 実行時の認証ゲート自体は contract.mjs の AUTH_REQUIRED テストが担う。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function ignoreLines(file) {
  return readFileSync(path.join(root, file), "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}
// 📌 data ディレクトリを覆う行かどうか（data/・data・**data/** 等の表記ゆれを許容）。
function coversDataDir(lines) {
  return lines.some((line) =>
    /^(\*\*\/)?data(\/|\/\*\*|\*\*)?$/.test(line),
  );
}
function coversEnvFile(lines) {
  return lines.some((line) => line === ".env" || line === ".env.*");
}

describe("セキュリティ回帰", () => {
  it(".dockerignore が data/ と .env をイメージから除外する", () => {
    const lines = ignoreLines(".dockerignore");
    assert.ok(
      coversDataDir(lines),
      "data/ が .dockerignore に含まれること（auth.json の混入防止）",
    );
    assert.ok(coversEnvFile(lines), ".env が .dockerignore に含まれること");
  });

  it(".gitignore が data/ と .env をリポジトリから除外する", () => {
    const lines = ignoreLines(".gitignore");
    assert.ok(coversDataDir(lines), "data/ が .gitignore に含まれること");
    assert.ok(coversEnvFile(lines), ".env が .gitignore に含まれること");
  });

  it("Dockerfile は非 root で実行し、data を明示コピーしない", () => {
    const dockerfile = readFileSync(path.join(root, "Dockerfile"), "utf8");
    assert.match(dockerfile, /^\s*USER node\s*$/m);
    assert.ok(
      !/^\s*COPY\s+.*\bdata\b/m.test(dockerfile),
      "Dockerfile が data ディレクトリをコピーしないこと",
    );
  });
});
