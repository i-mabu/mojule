// 📏 表示密度切替のテスト
// 既定値（標準＝従来の余白）と保存先、密度ごとの余白の大小を
// 静的に固定する。実際の切替操作は E2E（test/e2e.mjs）で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { readAppSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readAppSource(root);
const main = readFileSync(path.join(root, "client/src/main.tsx"), "utf8");
const density = readFileSync(
  path.join(root, "client/src/density.ts"),
  "utf8",
);
const style = readFileSync(path.join(root, "client/src/style.css"), "utf8");

// 📖 CSS 変数ブロックを取り出す。
function variables(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = style.match(new RegExp(`${escaped} \\{([^}]*)\\}`));
  assert.ok(block, `変数ブロックが無い: ${selector}`);
  return new Map(
    [...block[1].matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [
      match[1],
      match[2].trim(),
    ]),
  );
}
const standard = variables(":root");
const spacious = variables(':root[data-density="spacious"]');
const compact = variables(':root[data-density="compact"]');

// 🔢 "24px" や "10px 12px" の先頭の数値を取り出す。
function pixels(value) {
  const match = value.match(/^([\d.]+)px/);
  assert.ok(match, `px 値でない: ${value}`);
  return Number(match[1]);
}

describe("density", () => {
  it("既定は標準で、選択はブラウザにだけ保存する", () => {
    assert.match(density, /densityStorageKey = "mojule\.density"/);
    assert.match(density, /stored === "spacious" \|\| stored === "compact"/);
    assert.match(density, /: "standard";/);
    assert.match(app, /useState<Density>\(initialDensity\)/);
    assert.match(app, /localStorage\.setItem\(densityStorageKey, density\)/);
    assert.match(main, /applyDensity\(initialDensity\(\)\)/);
    assert.match(
      density,
      /document\.documentElement\.dataset\.density = density/,
    );
    // 📌 API 契約は変えないため、表示密度をサーバーへ送らない。
    assert.ok(!density.includes("fetch("));
    // 📌 ショートカットはゆったり → 標準 → コンパクトの巡回。
    assert.match(density, /density === "spacious"\) return "standard"/);
    assert.match(density, /density === "standard"\) return "compact"/);
  });

  it("標準は従来の余白で、ゆったり／コンパクトは全変数を上書きする", () => {
    // 📌 標準の値は従来の固定値そのまま（既存表示を壊さない）。
    assert.equal(standard.get("--shell-padding-top"), "28px");
    assert.equal(standard.get("--hero-padding-top"), "90px");
    assert.equal(standard.get("--panel-padding"), "24px");
    assert.equal(standard.get("--panel-gap"), "24px");
    assert.equal(standard.get("--card-padding"), "16px");
    const names = [...standard.keys()].filter((name) =>
      spacious.has(name),
    );
    assert.ok(names.length >= 15, "密度変数が十分にあること");
    for (const name of names) {
      assert.ok(compact.has(name), `コンパクトに定義が無い変数: ${name}`);
      // 📌 ゆったりは標準より広く、コンパクトは標準より詰める。
      assert.ok(
        pixels(spacious.get(name)) > pixels(standard.get(name)),
        `ゆったりで広がらない: ${name}`,
      );
      assert.ok(
        pixels(compact.get(name)) < pixels(standard.get(name)),
        `コンパクトで詰まらない: ${name}`,
      );
    }
    // 📌 密度変数は実際にレイアウトで使われている。
    for (const name of names)
      assert.ok(
        style.includes(`var(${name})`),
        `使われていない密度変数: ${name}`,
      );
  });
});
