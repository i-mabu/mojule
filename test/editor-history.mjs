// ↩️ レシピ編集の取り消し・やり直しのテスト
// 履歴の記録・まとめ・上限と、画面接続（ボタン・編集欄の印）を固定する。
// 実際のキー操作は E2E（test/e2e.mjs）でも確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { readAppSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readAppSource(root);
const source = readFileSync(
  path.join(root, "client/src/editor-history.ts"),
  "utf8",
);
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  createEditorHistory,
  recordEditorHistory,
  redoEditorHistory,
  undoEditorHistory,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

describe("editor history", () => {
  it("編集を取り消し・やり直しでき、新しい編集でやり直し先を捨てる", () => {
    let history = createEditorHistory({ name: "a", nodes: [1] });
    history = recordEditorHistory(history, { name: "b", nodes: [1] });
    history = recordEditorHistory(history, { name: "b", nodes: [1, 2] });
    assert.equal(history.past.length, 2);

    history = undoEditorHistory(history);
    assert.deepEqual(history.present, { name: "b", nodes: [1] });
    history = undoEditorHistory(history);
    assert.deepEqual(history.present, { name: "a", nodes: [1] });
    assert.equal(undoEditorHistory(history), history);

    history = redoEditorHistory(history);
    assert.deepEqual(history.present, { name: "b", nodes: [1] });
    history = recordEditorHistory(history, { name: "c", nodes: [1] });
    assert.equal(history.future.length, 0);
    assert.equal(redoEditorHistory(history), history);
  });

  it("同じ入力欄への連続入力はまとめ、間隔や欄が変われば分ける", () => {
    let history = createEditorHistory("a");
    history = recordEditorHistory(history, "ab", {
      coalesceKey: "recipeName",
      now: 1000,
    });
    history = recordEditorHistory(history, "abc", {
      coalesceKey: "recipeName",
      now: 1500,
    });
    assert.equal(history.past.length, 1);
    assert.equal(undoEditorHistory(history).present, "a");

    history = recordEditorHistory(history, "abcd", {
      coalesceKey: "recipeName",
      now: 3000,
    });
    assert.equal(history.past.length, 2);
    history = recordEditorHistory(history, "abcd!", {
      coalesceKey: "recipeTags",
      now: 3100,
    });
    assert.equal(history.past.length, 3);
  });

  it("過去の保持件数に上限があり、古いものから捨てる", () => {
    let history = createEditorHistory(0);
    for (let value = 1; value <= 5; value += 1)
      history = recordEditorHistory(history, value, { limit: 3 });
    assert.deepEqual(history.past, [2, 3, 4]);
    assert.equal(history.present, 5);
  });

  it("画面にボタンと編集欄の印があり、API へ履歴を送らない", () => {
    assert.match(app, /aria-keyshortcuts="Control\+Z Meta\+Z"/);
    assert.match(app, /disabled=\{editorHistory\.past\.length === 0\}/);
    assert.match(app, /disabled=\{editorHistory\.future\.length === 0\}/);
    assert.match(app, /data-recipe-editor="true"/);
    assert.ok(!source.includes("fetch("));
    assert.ok(!source.includes("localStorage"));
  });
});
