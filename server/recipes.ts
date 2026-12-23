// 📖 レシピの保存ストア
// 保存先は RECIPES_FILE（既定: data/recipes.json）。
// 一覧は更新日時の新しい順。保存は作成日時を引き継ぐ更新として扱う。
// 🕘 保存のたびに版（version）を 1 つ進め、その時点の内容を履歴へ残す。
// 履歴はレシピ本体と同じファイルに埋め込み、書き込みを原子的に保つ。
// 保持は直近 20 版までで、古い版から捨てる。復元は過去の版の内容を
// 新しい版として保存し直す操作で、履歴自体は消さない。

import path from "node:path";
import type { Recipe } from "../shared/module";
import { createJsonStore } from "./store";

const filePath =
  process.env.RECIPES_FILE || path.resolve(process.cwd(), "data/recipes.json");

// 🕘 レシピ 1 件あたりに保持する版の上限（現在の版を含む）。
export const MAX_RECIPE_VERSIONS = 20;

export type RecipeVersion = {
  version: number;
  savedAt: string;
  // 📌 復元で生まれた版は source と復元元を残し、通常保存と区別する。
  source: "save" | "restore";
  restoredFromVersion?: number;
  recipe: Recipe;
};

// 📖 一覧・取得・保存の応答に含める形。履歴本体は含めず現在の版だけ返す
// （一覧が版の数だけ膨らまないようにするため）。
export type StoredRecipe = Recipe & {
  createdAt: string;
  updatedAt: string;
  version: number;
};
type StoredRecord = StoredRecipe & { history: RecipeVersion[] };
// 🧓 版履歴を持たない旧レコード。version / history が無いものは
// 現在の内容を第 1 版として扱い、次の保存から履歴が積み上がる。
type LegacyRecord = Recipe & {
  createdAt: string;
  updatedAt: string;
  version?: number;
  history?: RecipeVersion[];
};
const store = createJsonStore<LegacyRecord[]>(filePath, () => []);

function snapshotOf(record: LegacyRecord): Recipe {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    // 🏷️ タグを持たない旧レコードは空タグとして扱う。
    tags: record.tags || [],
    nodes: record.nodes,
  };
}
function normalize(record: LegacyRecord): StoredRecord {
  const version =
    Number.isInteger(record.version) && (record.version as number) >= 1
      ? (record.version as number)
      : 1;
  const history =
    record.history && record.history.length > 0
      ? record.history
      : [
          {
            version,
            savedAt: record.updatedAt,
            source: "save" as const,
            recipe: snapshotOf(record),
          },
        ];
  return {
    ...snapshotOf(record),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    version,
    history,
  };
}
function publicRecipe(record: StoredRecord): StoredRecipe {
  const { history: _history, ...rest } = record;
  return rest;
}
// 📄 複製先 ID は「元の ID-copy」から始め、衝突したら連番を足す。
// ID の上限（120 文字）に収まるよう元 ID 側を切り詰める。
function uniqueCopyId(sourceId: string, taken: Set<string>): string {
  for (let attempt = 1; ; attempt += 1) {
    const suffix = attempt === 1 ? "-copy" : `-copy-${attempt}`;
    const candidate = `${sourceId.slice(0, 120 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}
// 📄 複製名は指定がなければ「元の名前 のコピー」。既存名と重なる場合は
// 連番を足し、名前の上限（160 文字）に収める。
function uniqueCopyName(
  sourceName: string,
  requested: string | undefined,
  taken: Set<string>,
): string {
  const base = requested || `${sourceName} のコピー`;
  for (let attempt = 1; ; attempt += 1) {
    const suffix = attempt === 1 ? "" : ` ${attempt}`;
    const candidate = `${base.slice(0, 160 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
}

export const recipes = {
  list: async () =>
    (await store.read())
      .map(normalize)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(publicRecipe),
  // 🏷️ キーワード・タグで絞り込む。タグ集計は絞り込み前の全件から数え、
  // 画面のタグ一覧が絞り込みで消えないようにする。
  search: async (filter: { q?: string; tags?: string[] } = {}) => {
    const all = (await store.read())
      .map(normalize)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const counts = new Map<string, { tag: string; count: number }>();
    for (const recipe of all)
      for (const tag of recipe.tags || []) {
        const key = tag.toLowerCase();
        const entry = counts.get(key) || { tag, count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
    const keyword = filter.q?.toLowerCase();
    const wanted = (filter.tags || []).map((tag) => tag.toLowerCase());
    const matched = all.filter((recipe) => {
      const tags = (recipe.tags || []).map((tag) => tag.toLowerCase());
      if (!wanted.every((tag) => tags.includes(tag))) return false;
      if (!keyword) return true;
      return [recipe.id, recipe.name, recipe.description, ...(recipe.tags || [])]
        .join("\n")
        .toLowerCase()
        .includes(keyword);
    });
    return {
      recipes: matched.map(publicRecipe),
      total: matched.length,
      tags: [...counts.values()].sort(
        (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
      ),
    };
  },
  get: async (id: string) => {
    const record = (await store.read()).find((recipe) => recipe.id === id);
    return record ? publicRecipe(normalize(record)) : null;
  },
  // 🕘 版履歴を新しい順に返す。レシピが無ければ null。
  versions: async (id: string) => {
    const record = (await store.read()).find((recipe) => recipe.id === id);
    if (!record) return null;
    const normalized = normalize(record);
    return {
      recipeId: normalized.id,
      currentVersion: normalized.version,
      versions: [...normalized.history].sort((a, b) => b.version - a.version),
    };
  },
  save: (
    recipe: Recipe,
    origin: {
      source?: "save" | "restore";
      restoredFromVersion?: number;
    } = {},
  ) =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const now = new Date().toISOString();
      const existing = all.find((item) => item.id === recipe.id);
      const version = existing ? existing.version + 1 : 1;
      const entry: RecipeVersion = {
        version,
        savedAt: now,
        source: origin.source || "save",
        ...(origin.restoredFromVersion
          ? { restoredFromVersion: origin.restoredFromVersion }
          : {}),
        recipe,
      };
      const stored: StoredRecord = {
        ...recipe,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        version,
        // 🧹 上限を超えた分は古い版から捨てる（現在の版は必ず残る）。
        history: [...(existing?.history || []), entry].slice(
          -MAX_RECIPE_VERSIONS,
        ),
      };
      const next = existing
        ? all.map((item) => (item.id === recipe.id ? stored : item))
        : [...all, stored];
      await store.write(next);
      return publicRecipe(stored);
    }),
  // 🕘 過去の版へ復元する。内容は新しい版として記録され、履歴は消えない。
  // レシピが無ければ "recipe-not-found"、版が無ければ（上限で捨てられた
  // 場合を含む）"version-not-found" を返す。
  restore: (id: string, version: number) =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const existing = all.find((item) => item.id === id);
      if (!existing) return "recipe-not-found" as const;
      const target = existing.history.find(
        (entry) => entry.version === version,
      );
      if (!target) return "version-not-found" as const;
      const now = new Date().toISOString();
      const nextVersion = existing.version + 1;
      const stored: StoredRecord = {
        ...target.recipe,
        createdAt: existing.createdAt,
        updatedAt: now,
        version: nextVersion,
        history: [
          ...existing.history,
          {
            version: nextVersion,
            savedAt: now,
            source: "restore" as const,
            restoredFromVersion: version,
            recipe: target.recipe,
          },
        ].slice(-MAX_RECIPE_VERSIONS),
      };
      await store.write(all.map((item) => (item.id === id ? stored : item)));
      return publicRecipe(stored);
    }),
  // 📄 レシピを複製する。新しい ID・第 1 版から始まり、版履歴は
  // 引き継がない。タグ・説明・ノードは引き継ぐ。Webhook トリガーと
  // スケジュールは別ストアでレシピ ID に紐付くため、複製先には
  // 付かない（旧トークン・旧スケジュールの意図しない複製防止）。
  // レシピが無ければ null。
  duplicate: (id: string, requestedName?: string) =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const source = all.find((item) => item.id === id);
      if (!source) return null;
      const now = new Date().toISOString();
      const copy: Recipe = {
        id: uniqueCopyId(source.id, new Set(all.map((item) => item.id))),
        name: uniqueCopyName(
          source.name,
          requestedName,
          new Set(all.map((item) => item.name)),
        ),
        description: source.description,
        tags: [...(source.tags || [])],
        // 🧬 ノード設定を共有参照にしないよう深く写す。
        nodes: structuredClone(source.nodes),
      };
      const stored: StoredRecord = {
        ...copy,
        createdAt: now,
        updatedAt: now,
        version: 1,
        history: [
          { version: 1, savedAt: now, source: "save" as const, recipe: copy },
        ],
      };
      await store.write([...all, stored]);
      return publicRecipe(stored);
    }),
  delete: (id: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const next = all.filter((recipe) => recipe.id !== id);
      if (next.length === all.length) return false;
      await store.write(next);
      return true;
    }),
  // 💾 バックアップ用に版履歴ごと全件を返す（通常の一覧とは別経路）。
  exportAll: async (): Promise<StoredRecord[]> =>
    (await store.read()).map(normalize),
  // 💾 バックアップ復元用の一括取り込み。検証済みレコードだけを受け取り、
  // 既存 ID との衝突は mode で決める（skip: 既存を残す / overwrite: 置き換える）。
  importMany: (
    records: StoredRecord[],
    mode: "skip" | "overwrite",
  ): Promise<{ imported: number; overwritten: number; skipped: number }> =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const byId = new Map(all.map((item) => [item.id, item]));
      let imported = 0;
      let overwritten = 0;
      let skipped = 0;
      for (const record of records) {
        if (byId.has(record.id)) {
          if (mode === "skip") {
            skipped += 1;
            continue;
          }
          overwritten += 1;
        } else imported += 1;
        byId.set(record.id, record);
      }
      await store.write([...byId.values()]);
      return { imported, overwritten, skipped };
    }),
};

export type BackupRecipeRecord = StoredRecord;
