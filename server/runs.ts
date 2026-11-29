// ==========================================
// 📜 実行履歴の保存ストア
// ==========================================
// 保存先は RUN_HISTORY_FILE（既定: data/runs.json）。
// 保持は最新 100 件まで。詳細には各ステップの入出力を含む。

import { randomUUID } from "node:crypto";
import path from "node:path";
import type { RecipeResult } from "../shared/module";
import { createJsonStore } from "./store";

const filePath =
  process.env.RUN_HISTORY_FILE || path.resolve(process.cwd(), "data/runs.json");
const MAX_RUNS = 100;

export type RunRecord = {
  id: string;
  recipeId: string;
  message: string;
  createdAt: string;
  result: RecipeResult;
};
const store = createJsonStore<RunRecord[]>(filePath, () => []);

export const runs = {
  list: async (recipeId?: string) => {
    const records = await store.read();
    return records
      .filter((record) => !recipeId || record.recipeId === recipeId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, MAX_RUNS);
  },
  get: async (id: string) =>
    (await store.read()).find((record) => record.id === id) || null,
  create: (recipeId: string, message: string, result: RecipeResult) =>
    store.serialized(async () => {
      const records = await store.read();
      const record: RunRecord = {
        id: randomUUID(),
        recipeId,
        message,
        createdAt: new Date().toISOString(),
        result,
      };
      await store.write([record, ...records].slice(0, MAX_RUNS));
      return record;
    }),
};
