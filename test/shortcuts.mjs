// ⌨️ キーボードショートカットのテスト
// 入力中を邪魔しない判定と、一覧表示・画面接続を固定する。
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
  path.join(root, "client/src/shortcuts.ts"),
  "utf8",
);
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const { isEditableTarget, isRecipeEditorTarget, shortcutAction } =
  await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

// 📌 既定では修飾キーなし・本文フォーカスとしてイベントを作る。
function event(overrides = {}) {
  return {
    key: "",
    code: "",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    target: { tagName: "BODY" },
    ...overrides,
  };
}
const input = { tagName: "TEXTAREA" };

describe("shortcuts", () => {
  it("一覧・実行・保存・移動・切替を判定する", () => {
    assert.equal(shortcutAction(event({ key: "?", shiftKey: true })), "toggle-help");
    assert.equal(
      shortcutAction(event({ key: "/", ctrlKey: true })),
      "toggle-help",
    );
    assert.equal(shortcutAction(event({ key: "Escape" })), "close-help");
    assert.equal(
      shortcutAction(event({ key: "Enter", metaKey: true })),
      "run",
    );
    assert.equal(
      shortcutAction(
        event({ key: "Enter", ctrlKey: true, shiftKey: true }),
      ),
      "run-background",
    );
    assert.equal(shortcutAction(event({ key: "s", ctrlKey: true })), "save");
    assert.equal(
      shortcutAction(event({ key: "z", ctrlKey: true })),
      "undo-recipe",
    );
    assert.equal(
      shortcutAction(event({ key: "Z", metaKey: true, shiftKey: true })),
      "redo-recipe",
    );
    assert.equal(
      shortcutAction(event({ key: "y", ctrlKey: true })),
      "redo-recipe",
    );
    assert.equal(
      shortcutAction(event({ key: "µ", code: "KeyM", altKey: true })),
      "focus-message",
    );
    assert.equal(
      shortcutAction(event({ code: "KeyR", altKey: true })),
      "focus-recipe-search",
    );
    assert.equal(shortcutAction(event({ key: "/" })), "focus-history-search");
    assert.equal(
      shortcutAction(event({ code: "KeyH", altKey: true })),
      "focus-history-search",
    );
    assert.equal(
      shortcutAction(event({ code: "KeyT", altKey: true })),
      "toggle-theme",
    );
    assert.equal(
      shortcutAction(event({ code: "KeyL", altKey: true })),
      "toggle-locale",
    );
    assert.equal(
      shortcutAction(event({ code: "KeyD", altKey: true })),
      "cycle-density",
    );
  });

  it("入力中は通常入力を優先し、実行・保存だけを受け付ける", () => {
    for (const candidate of [
      event({ key: "?", shiftKey: true, target: input }),
      event({ key: "/", target: input }),
      event({ code: "KeyM", altKey: true, target: input }),
      event({ code: "KeyT", altKey: true, target: { tagName: "SELECT" } }),
      event({ code: "KeyD", altKey: true, target: input }),
      event({
        code: "KeyL",
        altKey: true,
        target: { isContentEditable: true },
      }),
    ])
      assert.equal(shortcutAction(candidate), null);
    assert.equal(
      shortcutAction(event({ key: "Enter", ctrlKey: true, target: input })),
      "run",
    );
    assert.equal(
      shortcutAction(event({ key: "s", metaKey: true, target: input })),
      "save",
    );
    // ↩️ レシピ編集欄以外では標準の取り消しを横取りしない。
    assert.equal(
      shortcutAction(event({ key: "z", ctrlKey: true, target: input })),
      null,
    );
    const editorInput = {
      tagName: "INPUT",
      closest: (selector) =>
        selector.includes("data-recipe-editor") ? {} : null,
    };
    assert.equal(isRecipeEditorTarget(editorInput), true);
    assert.equal(
      shortcutAction(event({ key: "z", ctrlKey: true, target: editorInput })),
      "undo-recipe",
    );
    assert.equal(
      shortcutAction(
        event({ key: "Z", ctrlKey: true, shiftKey: true, target: editorInput }),
      ),
      "redo-recipe",
    );
    assert.equal(isEditableTarget({ tagName: "input" }), true);
    assert.equal(isEditableTarget({ tagName: "BUTTON" }), false);
  });

  it("変換中・長押し・対象外の修飾キーは横取りしない", () => {
    assert.equal(
      shortcutAction(event({ key: "Enter", ctrlKey: true, isComposing: true })),
      null,
    );
    assert.equal(
      shortcutAction(event({ key: "s", ctrlKey: true, repeat: true })),
      null,
    );
    assert.equal(
      shortcutAction(event({ key: "s", ctrlKey: true, altKey: true })),
      null,
    );
    assert.equal(
      shortcutAction(event({ code: "KeyM", altKey: true, shiftKey: true })),
      null,
    );
    assert.equal(shortcutAction(event({ key: "a" })), null);
  });

  it("一覧を画面から開け、API 契約を変えない", () => {
    assert.match(app, /className="shortcut-button"/);
    assert.match(app, /role="dialog"/);
    assert.match(app, /aria-modal="true"/);
    assert.match(app, /shortcutRows\.map/);
    assert.match(app, /id="history-search"/);
    assert.match(app, /id="recipe-search"/);
    assert.ok(!source.includes("fetch("));
  });
});
