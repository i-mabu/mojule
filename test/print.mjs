// 🖨️ 印刷向け表示のテスト
// 印刷用スタイルが @media print の中だけにあり、画面表示を変えないことと、
// 白地・操作部品なし・1 カラム・改ページ制御を静的に固定する。
// 実際の印刷メディアでの見え方は E2E（test/e2e.mjs）で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const style = readFileSync(path.join(root, "client/src/style.css"), "utf8");

// 📖 @media print ブロックを取り出す（波括弧の対応を数える）。
function printBlock() {
  const start = style.indexOf("@media print {");
  assert.ok(start >= 0, "@media print が無い");
  let depth = 0;
  for (let index = start; index < style.length; index += 1) {
    if (style[index] === "{") depth += 1;
    if (style[index] === "}") {
      depth -= 1;
      if (depth === 0) return style.slice(start, index + 1);
    }
  }
  assert.fail("@media print が閉じていない");
}
const print = printBlock();
const screen = style.replace(print, "");

describe("print", () => {
  it("印刷用スタイルは印刷時だけに適用され、画面表示は変えない", () => {
    // 📌 印刷ブロックは 1 つだけで、画面側に印刷専用指定を残さない。
    assert.equal(style.match(/@media print/g).length, 1);
    assert.ok(!screen.includes("break-inside"));
    // 📌 @page は印刷専用の指定で、余白だけを決める。
    assert.match(style, /@page \{\s*margin: 14mm;\s*\}/);
  });

  it("テーマ・密度によらず白地に黒文字で余白を詰める", () => {
    // 📌 ダーク・ゆったり／コンパクトでも印刷用パレットが勝つ。
    assert.match(print, /:root\[data-theme="dark"\]/);
    assert.match(print, /:root\[data-density="spacious"\]/);
    assert.match(print, /:root\[data-density="compact"\]/);
    assert.match(print, /color-scheme: light;/);
    assert.match(print, /--bg: #fff;/);
    assert.match(print, /--text: #000;/);
    assert.match(print, /--panel-dark: #fff;/);
    assert.match(print, /--panel-dark-text: #000;/);
    assert.match(print, /--panel-padding: 14px;/);
    assert.match(print, /box-shadow: none;/);
  });

  it("操作部品を隠し、入力内容と本文は残す", () => {
    for (const selector of [
      ".display-switches",
      ".shortcut-backdrop",
      ".history-tools",
      ".runner-actions",
      ".draft-status",
      ".export-link",
      "button",
      "select",
    ])
      assert.ok(print.includes(selector), `隠す指定が無い: ${selector}`);
    assert.match(print, /display: none !important;/);
    // 📌 入力欄自体は隠さず、中身が切れない形にする。
    assert.ok(!/input,\s*textarea \{\s*display: none/.test(print));
    assert.match(print, /textarea \{[^}]*overflow: visible;/);
  });

  it("1 カラムにし、見出しとカードの分断を避ける", () => {
    assert.match(
      print,
      /\.hero,\s*\.workspace,\s*\.history-grid,\s*\.saved-grid,\s*\.marketplace-grid \{\s*grid-template-columns: 1fr;/,
    );
    assert.match(print, /break-after: avoid;/);
    assert.match(print, /break-inside: avoid;/);
    assert.match(print, /\.shell \{\s*width: auto;/);
    assert.match(print, /h1 \{[^}]*font-size: 30pt;/);
  });
});
