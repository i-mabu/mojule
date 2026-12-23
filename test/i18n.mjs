// 🌐 表示言語切替のテスト
// 辞書の網羅性と既定値（日本語）を静的に固定する。実際の切替操作は
// E2E（test/e2e.mjs）で確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(path.join(root, "client/src/App.tsx"), "utf8");
const i18n = readFileSync(path.join(root, "client/src/i18n.ts"), "utf8");
const japanese = /[\u3040-\u30ff\u4e00-\u9fff]/;

// 📖 辞書のキーと英語文を取り出す。
const entries = [...i18n.matchAll(/^\s+"((?:[^"\\]|\\.)*)":\s*\n?\s*"((?:[^"\\]|\\.)*)",/gm)].map(
  (match) => [match[1], match[2]],
);
const dictionary = new Map(entries);

describe("i18n", () => {
  it("画面の文言はすべて英語辞書にある", () => {
    const keys = new Set(
      [...app.matchAll(/(?<![\w.])t\(\s*"([^"]+)"/g)].map(
        (match) => match[1],
      ),
    );
    assert.ok(keys.size > 200, "文言キーが十分にあること");
    for (const key of keys)
      assert.ok(dictionary.has(key), `辞書に無い文言: ${key}`);
  });

  it("辞書の英語文に日本語が残らず、差し込み名が一致する", () => {
    assert.ok(entries.length > 200, "辞書の項目が十分にあること");
    for (const [key, value] of entries) {
      assert.ok(!japanese.test(value), `英語文に日本語: ${key}`);
      const placeholders = (text) =>
        [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
      assert.deepEqual(
        placeholders(value),
        placeholders(key),
        `差し込み名の不一致: ${key}`,
      );
    }
  });

  it("辞書を通らない日本語の画面文言が残っていない", () => {
    // 📌 スコープ名・フォールバックカタログは表示時に t(変数) を通し、
    // 言語名「日本語」はどちらの表示でも原文のままにする。
    const allowed = new Set([
      "読み取り（read）",
      "実行（run、読み取り含む）",
      "書き込み（write、読み取り含む）",
      "管理（admin、全権）",
      "入力",
      "ユーザーの指示を受け取る",
      "知識",
      "背景コンテキストを追加する",
      "推論",
      "LLMまたはデモエンジンで回答する",
      "出力",
      "結果を表示用テキストにする",
    ]);
    const withoutComments = app
      .split("\n")
      .filter((line) => !line.trim().startsWith("//"))
      .join("\n")
      .replace(/(?<![\w.])t\(\s*"[^"]+"/g, "t(")
      // 📌 通知文は完了時点の言語で訳すため translate を直接通す。
      .replace(/translate\(localeRef\.current,\s*"[^"]+"/g, "translate(");
    for (const match of withoutComments.matchAll(/"([^"\n]+)"/g)) {
      if (japanese.test(match[1]))
        assert.ok(allowed.has(match[1]), `辞書を通らない文言: ${match[1]}`);
    }
    for (const match of withoutComments.matchAll(/>([^<>{}\n]+)</g)) {
      const text = match[1].trim();
      if (japanese.test(text))
        assert.equal(text, "日本語", `辞書を通らない表示文: ${text}`);
    }
  });

  it("既定は日本語で、選択はブラウザにだけ保存する", () => {
    assert.match(i18n, /localeStorageKey = "mojule\.locale"/);
    assert.match(i18n, /getItem\(localeStorageKey\) === "en"/);
    assert.match(i18n, /: "ja";/);
    assert.match(app, /useState<Locale>\(initialLocale\)/);
    assert.match(app, /localStorage\.setItem\(localeStorageKey, locale\)/);
    assert.match(app, /document\.documentElement\.lang = locale/);
    // 📌 API 契約は変えないため、言語をサーバーへ送らない。
    assert.ok(!app.includes("Accept-Language"));
  });
});
