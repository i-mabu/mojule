// ==========================================
// 📖 レシピの保存ストア
// ==========================================
// 保存先は RECIPES_FILE（既定: data/recipes.json）。
// 一覧は更新日時の新しい順。保存は作成日時を引き継ぐ更新として扱う。

import path from "node:path";
import type { Recipe } from "../shared/module";
import { createJsonStore } from "./store";

const filePath =
  process.env.RECIPES_FILE || path.resolve(process.cwd(), "data/recipes.json");

type StoredRecipe = Recipe & { createdAt: string; updatedAt: string };
const store = createJsonStore<StoredRecipe[]>(filePath, () => []);

export const recipes = {
  list: async () =>
    (await store.read()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    ),
  get: async (id: string) =>
    (await store.read()).find((recipe) => recipe.id === id) || null,
  save: (recipe: Recipe) =>
    store.serialized(async () => {
      const all = await store.read();
      const now = new Date().toISOString();
      const existing = all.find((item) => item.id === recipe.id);
      const stored: StoredRecipe = {
        ...recipe,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const next = existing
        ? all.map((item) => (item.id === recipe.id ? stored : item))
        : [...all, stored];
      await store.write(next);
      return stored;
    }),
  delete: (id: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const next = all.filter((recipe) => recipe.id !== id);
      if (next.length === all.length) return false;
      await store.write(next);
      return true;
    }),
};
