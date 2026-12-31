// 🎨 テーマ切替のテスト
// 既定値（ライト）と保存先、CSS 変数の網羅性・対比を静的に固定する。
// 実際の切替操作は E2E（test/e2e.mjs）で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { readAppSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readAppSource(root);
const main = readFileSync(path.join(root, "client/src/main.tsx"), "utf8");
const theme = readFileSync(path.join(root, "client/src/theme.ts"), "utf8");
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
const light = variables(":root");
const dark = new Map([...light, ...variables(':root[data-theme="dark"]')]);

// 🔆 16 進色の相対輝度と対比を求める。
function luminance(hex) {
  const value = hex.replace("#", "");
  const expanded =
    value.length === 3
      ? [...value].map((character) => character + character).join("")
      : value;
  const channels = [0, 2, 4].map((index) => {
    const channel = Number.parseInt(expanded.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort(
    (a, b) => b - a,
  );
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe("theme", () => {
  it("既定はライトで、選択はブラウザにだけ保存する", () => {
    assert.match(theme, /themeStorageKey = "mojule\.theme"/);
    assert.match(theme, /getItem\(themeStorageKey\) === "dark"/);
    assert.match(theme, /: "light";/);
    assert.match(app, /useState<Theme>\(initialTheme\)/);
    assert.match(app, /localStorage\.setItem\(themeStorageKey, theme\)/);
    assert.match(main, /applyTheme\(initialTheme\(\)\)/);
    assert.match(theme, /document\.documentElement\.dataset\.theme = theme/);
    assert.match(theme, /document\.documentElement\.style\.colorScheme = theme/);
    // 📌 API 契約は変えないため、テーマをサーバーへ送らない。
    assert.ok(!theme.includes("fetch("));
  });

  it("使う CSS 変数はすべて定義され、色は変数ブロックの外に残らない", () => {
    const used = new Set(
      [...style.matchAll(/var\((--[\w-]+)\)/g)].map((match) => match[1]),
    );
    assert.ok(used.size > 20, "テーマ変数が十分にあること");
    for (const name of used)
      assert.ok(light.has(name), `ライトに定義が無い変数: ${name}`);
    const withoutVariables = style
      .replace(/:root \{[^}]*\}/, "")
      .replace(/:root\[data-theme="dark"\] \{[^}]*\}/, "")
      // 📌 印刷用パレットも変数ブロックとして扱う（決定 35）。
      .replace(/:root,\s*:root\[data-theme="dark"\],[\s\S]*?\{[^}]*\}/, "");
    assert.ok(
      !/#[0-9a-fA-F]{3,6}\b/.test(withoutVariables),
      "変数ブロックの外に固定色が残っている",
    );
    // 📌 ダークは背景・面・文字・境界を実際に切り替える。
    for (const name of ["--bg", "--surface", "--text", "--border"])
      assert.notEqual(dark.get(name), light.get(name), `ダークで不変: ${name}`);
  });

  it("主要な文字と背景の対比が両テーマで保たれる", () => {
    // 📌 補助文字は従来のライト配色の対比を下回らないことを基準にする。
    const pairs = [
      ["--text", "--bg", 4.5],
      ["--text", "--surface", 4.5],
      ["--muted", "--surface", 4.5],
      ["--muted-soft", "--surface-muted", 3.5],
      ["--accent-text", "--surface", 4.5],
      ["--accent-ink", "--accent", 4.5],
      ["--panel-dark-text", "--panel-dark", 4.5],
      ["--panel-dark-muted", "--panel-dark", 4.5],
      ["--answer-text", "--answer-bg", 4.5],
      ["--answer-muted", "--answer-bg", 3.5],
    ];
    for (const [name, palette] of [
      ["ライト", light],
      ["ダーク", dark],
    ]) {
      for (const [foreground, background, minimum] of pairs) {
        const ratio = contrast(palette.get(foreground), palette.get(background));
        assert.ok(
          ratio >= minimum,
          `${name}: ${foreground} / ${background} の対比 ${ratio.toFixed(2)}`,
        );
      }
    }
  });
});
