// ♿ アクセシビリティのテスト
// ランドマーク・見出し・名前・状態通知・対比・フォーカスなど、
// 画面側だけで完結する改善を静的に固定する。
// 実際のキー操作とフォーカス移動は E2E（test/e2e.mjs）で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(path.join(root, "client/src/App.tsx"), "utf8");
const i18n = readFileSync(path.join(root, "client/src/i18n.ts"), "utf8");
const index = readFileSync(path.join(root, "client/index.html"), "utf8");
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

describe("accessibility", () => {
  it("本文へスキップでき、ランドマークと見出しで移動できる", () => {
    assert.match(app, /className="skip-link" href="#main-content"/);
    assert.match(app, /<main id="main-content" tabIndex=\{-1\}>/);
    assert.ok(
      app.indexOf("</main>") < app.indexOf("<footer>"),
      "フッターは main の外に置く",
    );
    assert.match(style, /\.skip-link:focus-visible \{\s*transform: none;/);
    assert.match(style, /@media print \{[\s\S]*\.skip-link,/);

    // 📌 見出し ID は重複せず、aria-labelledby の参照先がすべて存在する。
    const ids = [...app.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length, "ID が重複している");
    const labelledBy = [
      ...app.matchAll(/aria-labelledby="([^"]+)"/g),
    ].map((match) => match[1]);
    assert.ok(labelledBy.length >= 15, "名前付き領域が十分にあること");
    for (const id of labelledBy)
      assert.ok(ids.includes(id), `参照先の見出しが無い: ${id}`);
    assert.equal((app.match(/<h1\b/g) || []).length, 1);
    assert.ok((app.match(/<h2\b/g) || []).length >= 16);
    assert.match(index, /<html lang="ja">/);
    assert.match(index, /name="description"/);
    assert.ok(!/user-scalable\s*=\s*no/.test(index));
  });

  it("入力欄と繰り返しボタンに区別できる名前がある", () => {
    // 📌 すべての入力欄・選択欄・テキストエリアは、aria-label か
    // label と結び付く id のどちらかを持つ（スコープのチェックボックスは
    // label で包まれている）。
    for (const match of app.matchAll(/<(input|select|textarea)\b[\s\S]*?>/g)) {
      const tag = match[0];
      assert.ok(
        tag.includes("aria-label=") ||
          tag.includes("id=") ||
          tag.includes('type="checkbox"'),
        `名前の無い入力欄: ${tag.slice(0, 160)}`,
      );
    }
    for (const key of [
      "{moduleId}を追加",
      "{moduleId}をレシピに追加",
      "{moduleId}を上へ移動",
      "{moduleId}を下へ移動",
      "{moduleId}を削除",
      "実行履歴をJSONで書き出し",
      "実行履歴をCSVで書き出し",
      "本文へスキップ",
      "表示設定",
      "ジョブの進捗",
    ]) {
      assert.ok(app.includes(`t("${key}"`), `画面で使われていない: ${key}`);
      assert.ok(i18n.includes(`"${key}":`), `英語辞書に無い: ${key}`);
    }
    assert.match(app, /autoComplete="current-password"/);
    assert.match(app, /autoComplete="new-password"/);
    assert.match(app, /autoComplete="one-time-code"/);
    assert.ok((app.match(/type="search"/g) || []).length >= 3);
  });

  it("結果・エラー・状態変化が支援技術へ伝わる", () => {
    assert.match(app, /className="error" role="alert"/);
    assert.match(app, /className="answer" aria-live="polite"/);
    assert.match(app, /aria-busy=\{loading\}/);
    assert.match(app, /aria-describedby="shortcut-description"/);
    assert.match(app, /id="shortcut-description"/);
    assert.match(app, /<progress[\s\S]*?aria-label=\{t\("ジョブの進捗"\)\}/);
    assert.ok(
      (app.match(/role="status"/g) || []).length >= 10,
      "状態メッセージに role=status があること",
    );
    // 📌 装飾だけの記号は読み上げから外す。
    assert.ok((app.match(/aria-hidden="true"/g) || []).length >= 4);
  });

  it("補助文字とフォーカスの対比が両テーマで保たれる", () => {
    const textPairs = [
      ["--muted-soft", "--bg"],
      ["--muted-soft", "--surface"],
      ["--muted-soft", "--surface-muted"],
      ["--muted-brand", "--bg"],
      ["--section-count", "--surface"],
      ["--accent-text", "--bg"],
      ["--accent-text", "--surface"],
      ["--eyebrow", "--bg"],
      ["--answer-muted", "--answer-bg"],
      ["--answer-muted", "--answer-step-bg"],
    ];
    for (const [name, palette] of [
      ["ライト", light],
      ["ダーク", dark],
    ]) {
      for (const [foreground, background] of textPairs) {
        const ratio = contrast(palette.get(foreground), palette.get(background));
        assert.ok(
          ratio >= 4.5,
          `${name}: ${foreground} / ${background} の対比 ${ratio.toFixed(2)}`,
        );
      }
      for (const background of ["--bg", "--surface", "--panel-dark"]) {
        const ratio = contrast(palette.get("--focus"), palette.get(background));
        assert.ok(
          ratio >= 3,
          `${name}: --focus / ${background} の対比 ${ratio.toFixed(2)}`,
        );
      }
    }
    assert.match(style, /:focus-visible \{\s*outline: 3px solid var\(--focus\);/);
    assert.match(style, /::placeholder \{\s*color: var\(--muted-soft\);/);
  });

  it("動き・強制カラー・操作対象の大きさに配慮する", () => {
    assert.match(style, /@media \(prefers-reduced-motion: reduce\)/);
    assert.match(style, /transition: none !important;/);
    assert.match(style, /animation: none !important;/);
    assert.match(style, /@media \(forced-colors: active\)/);
    assert.match(style, /outline-color: Highlight;/);
    // 📌 小さな記号ボタンと追加ボタンは押しやすい大きさにする。
    assert.match(style, /\.editor-node button \{[^}]*width: 36px;[^}]*height: 36px;/);
    assert.match(style, /\.module-actions button \{[^}]*min-height: 36px;/);
    // 📌 長い ID や結果で横にはみ出さない。
    assert.match(style, /\.answer p \{[^}]*overflow-wrap: anywhere;/);
    assert.match(style, /\.recipe-tools input \{[^}]*min-width: 0;/);
  });
});
