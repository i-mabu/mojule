// 💾 下書き自動保存のテスト
// 保存・復元・検証と、画面接続（状態表示・破棄・基準の更新）を固定する。
// 実際の再読み込みでの復元は E2E（test/e2e.mjs）でも確認する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { readAppSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const app = readAppSource(root);
const source = readFileSync(path.join(root, "client/src/draft.ts"), "utf8");
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  clearDraft,
  draftStorageKey,
  loadDraft,
  parseDraft,
  parseDraftState,
  sameDraftState,
  saveDraft,
  serializeDraft,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const baseState = {
  nodes: [{ id: "input-1", moduleId: "input.message" }],
  recipeName: "My first recipe",
  recipeTags: "",
  recipeTimeoutSeconds: "",
  context: "背景",
  branchValue: "質問",
  branchWhenTrue: "{text}",
  branchWhenFalse: "{text}",
  fetchUrl: "https://example.com/data.txt",
};
const draftState = {
  ...baseState,
  nodes: [
    { id: "input-1", moduleId: "input.message" },
    {
      id: "text.context-1",
      moduleId: "text.context",
      config: { context: "下書きの背景" },
    },
  ],
  recipeName: "下書きレシピ",
};

// 🧪 localStorage の代わりになるメモリ内ストレージ。
function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

describe("recipe draft", () => {
  it("下書きをブラウザ内へ保存し、基準状態と一緒に復元できる", () => {
    const storage = memoryStorage();
    assert.deepEqual(loadDraft(storage), { status: "none" });

    const savedAt = saveDraft(
      storage,
      baseState,
      draftState,
      new Date("2026-12-23T09:00:00.000Z"),
    );
    assert.equal(savedAt, "2026-12-23T09:00:00.000Z");
    assert.ok(storage.values.has(draftStorageKey));

    const loaded = loadDraft(storage);
    assert.equal(loaded.status, "restored");
    assert.equal(loaded.draft.savedAt, savedAt);
    assert.deepEqual(loaded.draft.baseState, baseState);
    assert.deepEqual(loaded.draft.state, draftState);
    assert.equal(sameDraftState(loaded.draft.state, draftState), true);
    assert.equal(sameDraftState(loaded.draft.state, baseState), false);

    assert.equal(clearDraft(storage), true);
    assert.deepEqual(loadDraft(storage), { status: "none" });
  });

  it("壊れた・形の違う・未保存の編集が無い下書きは復元しない", () => {
    assert.deepEqual(parseDraft(null), { status: "none" });
    assert.deepEqual(parseDraft("{"), { status: "invalid" });
    assert.deepEqual(parseDraft(JSON.stringify({ version: 2 })), {
      status: "invalid",
    });
    // 📌 基準状態と同じ下書きは未保存の編集が無いため復元しない。
    assert.deepEqual(
      parseDraft(serializeDraft(baseState, baseState)),
      { status: "invalid" },
    );
    const brokenState = { ...draftState, nodes: [{ id: "x" }] };
    assert.equal(parseDraftState(brokenState), null);
    assert.deepEqual(
      parseDraft(serializeDraft(baseState, brokenState)),
      { status: "invalid" },
    );
    const duplicateNodes = {
      ...draftState,
      nodes: [draftState.nodes[0], draftState.nodes[0]],
    };
    assert.equal(parseDraftState(duplicateNodes), null);
    // 📌 余分な項目は落として受け付ける（将来の項目追加に備える）。
    const withExtra = parseDraftState({ ...draftState, future: "x" });
    assert.deepEqual(withExtra, draftState);
  });

  it("保存領域が使えない場合は復元・保存できないことを返す", () => {
    const unavailable = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };
    assert.deepEqual(loadDraft(unavailable), { status: "unavailable" });
    assert.equal(saveDraft(unavailable, baseState, draftState), null);
    assert.equal(clearDraft(unavailable), false);
  });

  it("画面に状態表示と破棄があり、保存・読み込みで基準を更新する", () => {
    assert.match(app, /className="draft-status"/);
    assert.match(app, /ブラウザ内の下書きを復元しました/);
    assert.match(app, /下書きを自動保存しました/);
    assert.match(app, /未保存の下書きはありません/);
    assert.match(app, /onClick=\{discardDraft\}/);
    assert.match(app, /setDraftBaseState\(savingState\)/);
    assert.match(app, /setDraftBaseState\(loadedState\)/);
    assert.match(app, /pagehide/);
    // 📌 下書きはサーバーへ送らない（draft.ts に通信が無い）。
    assert.ok(!source.includes("fetch("));
    assert.ok(source.includes("localStorage"));
  });
});
