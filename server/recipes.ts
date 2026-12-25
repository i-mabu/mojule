// 📖 レシピの保存ストア
// 保存先は RECIPES_FILE（既定: data/recipes.json）。
// 一覧はお気に入り（ピン留め）を先に、その中では更新日時の新しい順。
// お気に入りはワークスペース共有で、版履歴には含めない整理用の印。
// 保存は作成日時を引き継ぐ更新として扱う。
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
  // 📌 お気に入り（ピン留め）。ワークスペース共有で、個人ごとではない。
  // レシピ自体がワークスペース共有で所有者が無いこと、認証なし運用でも
  // 使えることから共有とし、変更は保存と同じ owner / editor のみ。
  pinned: boolean;
  pinnedAt?: string;
};
type StoredRecord = StoredRecipe & { history: RecipeVersion[] };
// 🧓 版履歴を持たない旧レコード。version / history が無いものは
// 現在の内容を第 1 版として扱い、次の保存から履歴が積み上がる。
type LegacyRecord = Recipe & {
  createdAt: string;
  updatedAt: string;
  version?: number;
  history?: RecipeVersion[];
  // 📌 ピン留めを持たない旧レコードは未ピンとして扱う。
  pinned?: boolean;
  pinnedAt?: string;
};
const store = createJsonStore<LegacyRecord[]>(filePath, () => []);

function snapshotOf(record: LegacyRecord): Recipe {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    // 🏷️ タグを持たない旧レコードは空タグとして扱う。
    tags: record.tags || [],
    // ⏱️ タイムアウト指定は版履歴のスナップショットにも残す。
    ...(record.timeoutMs !== undefined
      ? { timeoutMs: record.timeoutMs }
      : {}),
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
    pinned: record.pinned === true,
    ...(record.pinned === true && record.pinnedAt
      ? { pinnedAt: record.pinnedAt }
      : {}),
    history,
  };
}
function publicRecipe(record: StoredRecord): StoredRecipe {
  const { history: _history, ...rest } = record;
  return rest;
}
// 📄 派生先 ID は「元の ID-接尾辞」から始め、衝突したら連番を足す。
// ID の上限（120 文字）に収まるよう元 ID 側を切り詰める。
function uniqueSuffixedId(
  sourceId: string,
  taken: Set<string>,
  baseSuffix: string,
): string {
  for (let attempt = 1; ; attempt += 1) {
    const suffix = attempt === 1 ? baseSuffix : `${baseSuffix}-${attempt}`;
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

// 📌 並び順はお気に入り優先、その中では更新日時の新しい順。
function byPinnedThenUpdated(a: StoredRecord, b: StoredRecord): number {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return b.updatedAt.localeCompare(a.updatedAt);
}

// ↕️ 一覧の並び順。既定以外はお気に入りを優先せず、その軸だけで並べる。
export type RecipeListSort =
  | "pinned"
  | "relevance"
  | "updated-desc"
  | "updated-asc"
  | "created-desc"
  | "created-asc"
  | "name-asc"
  | "name-desc"
  | "steps-asc"
  | "steps-desc"
  | "version-desc"
  | "version-asc"
  | "tags-asc"
  | "tags-desc"
  | "modules-asc"
  | "modules-desc"
  | "timeout-asc"
  | "timeout-desc"
  | "name-length-asc"
  | "name-length-desc"
  | "description-length-asc"
  | "description-length-desc"
  | "id-asc"
  | "id-desc"
  | "history-asc"
  | "history-desc"
  | "pinned-at-desc"
  | "pinned-at-asc"
  | "unpinned-first"
  | "lifecycle"
  | "lifecycle-desc"
  | "id-length-asc"
  | "id-length-desc"
  | "longest-tag-asc"
  | "longest-tag-desc"
  | "config-nodes-asc"
  | "config-nodes-desc"
  | "restore-count-asc"
  | "restore-count-desc"
  | "category"
  | "category-desc"
  | "created-year-month-asc"
  | "created-year-month-desc"
  | "updated-year-month-asc"
  | "updated-year-month-desc"
  | "created-weekday-asc"
  | "created-weekday-desc"
  | "updated-weekday-asc"
  | "updated-weekday-desc"
  | "longest-module-id-asc"
  | "longest-module-id-desc"
  | "total-tag-length-asc"
  | "total-tag-length-desc"
  | "config-length-asc"
  | "config-length-desc"
  | "detail-category"
  | "detail-category-desc"
  | "created-day-asc"
  | "created-day-desc"
  | "updated-day-asc"
  | "updated-day-desc"
  | "total-length-asc"
  | "total-length-desc"
  | "longest-length-asc"
  | "longest-length-desc"
  | "extended-category"
  | "extended-category-desc"
  | "created-hour-asc"
  | "created-hour-desc"
  | "updated-hour-asc"
  | "updated-hour-desc"
  | "shortest-length-asc"
  | "shortest-length-desc"
  | "full-category"
  | "full-category-desc"
  | "created-minute-asc"
  | "created-minute-desc"
  | "updated-minute-asc"
  | "updated-minute-desc"
  | "length-spread-asc"
  | "length-spread-desc"
  | "complete-category"
  | "complete-category-desc"
  | "created-second-asc"
  | "created-second-desc"
  | "updated-second-asc"
  | "updated-second-desc"
  | "median-length-asc"
  | "median-length-desc"
  | "name-words-asc"
  | "name-words-desc"
  | "description-words-asc"
  | "description-words-desc";
// 🔎 キーワードの対象。all はノード設定の文字列まで含む。
export type RecipeListMatch =
  | "all"
  | "name"
  | "description"
  | "tag"
  | "module"
  | "id"
  | "config";
// 🧩 使用モジュールの種類数（同じモジュールの複数ノードは 1 種類）。
function moduleKindCount(recipe: StoredRecord): number {
  return new Set(recipe.nodes.map((node) => node.moduleId)).size;
}
// 🔤 文字数はコードポイント数で数える（絵文字などを 1 文字とする）。
function textLength(value: string): number {
  return [...value].length;
}
// 🗓️ 作成・更新年は UTC の年で数える。
function utcYear(value: string): number {
  return new Date(value).getUTCFullYear();
}
// 🕘 最新版の由来。履歴の最後の版が現在の版に対応する。
function lastSource(recipe: StoredRecord): "save" | "restore" {
  return recipe.history[recipe.history.length - 1]?.source || "save";
}
// 📌 複合区分はお気に入り×説明の有無。順序はお気に入り・説明ありを先にする。
export type RecipeLifecycle =
  | "pinned-described"
  | "pinned-undescribed"
  | "unpinned-described"
  | "unpinned-undescribed";
const lifecycleOrder: RecipeLifecycle[] = [
  "pinned-described",
  "pinned-undescribed",
  "unpinned-described",
  "unpinned-undescribed",
];
function lifecycleOf(recipe: StoredRecord): RecipeLifecycle {
  return `${recipe.pinned ? "pinned" : "unpinned"}-${
    recipe.description.trim().length > 0 ? "described" : "undescribed"
  }` as RecipeLifecycle;
}
// 🗓️ 作成・更新月は UTC の月で数える。
function utcMonth(value: string): number {
  return new Date(value).getUTCMonth() + 1;
}
// 🏷️ 最も長いタグの文字数。タグが無ければ 0 とする。
function longestTagLength(recipe: StoredRecord): number {
  return Math.max(
    0,
    ...(recipe.tags || []).map((tag) => textLength(tag)),
  );
}
// ⚙️ 空でない設定を持つノード数。
function configNodeCount(recipe: StoredRecord): number {
  return recipe.nodes.filter(
    (node) => node.config && Object.keys(node.config).length > 0,
  ).length;
}
// 🕘 保持している履歴の中で復元で生まれた版の件数。
function restoreCount(recipe: StoredRecord): number {
  return recipe.history.filter((entry) => entry.source === "restore").length;
}
// 📌 状態区分はお気に入り×タイムアウト設定。順序はお気に入り・
// 指定ありを先にし、無制限、サーバー既定の順に並べる。
export type RecipeCategory =
  | "pinned-set"
  | "pinned-unlimited"
  | "pinned-default"
  | "unpinned-set"
  | "unpinned-unlimited"
  | "unpinned-default";
const categoryOrder: RecipeCategory[] = [
  "pinned-set",
  "pinned-unlimited",
  "pinned-default",
  "unpinned-set",
  "unpinned-unlimited",
  "unpinned-default",
];
function timeoutKind(recipe: StoredRecord): "set" | "unlimited" | "default" {
  return recipe.timeoutMs === undefined
    ? "default"
    : recipe.timeoutMs === 0
      ? "unlimited"
      : "set";
}
function categoryOf(recipe: StoredRecord): RecipeCategory {
  return `${recipe.pinned ? "pinned" : "unpinned"}-${timeoutKind(recipe)}` as RecipeCategory;
}
// 🗓️ 作成・更新年月は UTC の年月（YYYY-MM）で数える。
function utcYearMonth(value: string): string {
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
// 🗓️ 作成・更新曜日は UTC の曜日（日曜 0〜土曜 6）で数える。
function utcWeekday(value: string): number {
  return new Date(value).getUTCDay();
}
// 🧩 最も長い使用モジュール ID の文字数。ノードが無ければ 0 とする。
function longestModuleIdLength(recipe: StoredRecord): number {
  return Math.max(
    0,
    ...recipe.nodes.map((node) => textLength(node.moduleId)),
  );
}
// 🏷️ タグ文字数の合計。タグが無ければ 0 とする。
function totalTagLength(recipe: StoredRecord): number {
  return (recipe.tags || []).reduce(
    (sum, tag) => sum + textLength(tag),
    0,
  );
}
// ⚙️ ノード設定の文字列（キーと値）の文字数の合計。
function configLength(recipe: StoredRecord): number {
  const strings: string[] = [];
  for (const node of recipe.nodes) configStrings(node.config, 0, strings);
  return strings.reduce((sum, value) => sum + textLength(value), 0);
}
// 📌 詳細区分はお気に入り×タイムアウト設定×説明の有無。
// 順序はお気に入り・指定あり・説明ありを先に並べる。
export type RecipeDetailCategory =
  | "pinned-set-described"
  | "pinned-set-undescribed"
  | "pinned-unlimited-described"
  | "pinned-unlimited-undescribed"
  | "pinned-default-described"
  | "pinned-default-undescribed"
  | "unpinned-set-described"
  | "unpinned-set-undescribed"
  | "unpinned-unlimited-described"
  | "unpinned-unlimited-undescribed"
  | "unpinned-default-described"
  | "unpinned-default-undescribed";
const detailCategoryOrder: RecipeDetailCategory[] = [
  "pinned-set-described",
  "pinned-set-undescribed",
  "pinned-unlimited-described",
  "pinned-unlimited-undescribed",
  "pinned-default-described",
  "pinned-default-undescribed",
  "unpinned-set-described",
  "unpinned-set-undescribed",
  "unpinned-unlimited-described",
  "unpinned-unlimited-undescribed",
  "unpinned-default-described",
  "unpinned-default-undescribed",
];
function detailCategoryOf(recipe: StoredRecord): RecipeDetailCategory {
  return `${categoryOf(recipe)}-${
    recipe.description.trim().length > 0 ? "described" : "undescribed"
  }` as RecipeDetailCategory;
}
// 🗓️ 作成・更新日は UTC の日で数える。
function utcDay(value: string): number {
  return new Date(value).getUTCDate();
}
// 🔢 合計・最長項目は名前・説明・ID の文字数から数える。
function itemLengths(recipe: StoredRecord): number[] {
  return [
    textLength(recipe.name),
    textLength(recipe.description),
    textLength(recipe.id),
  ];
}
function totalLength(recipe: StoredRecord): number {
  return itemLengths(recipe).reduce((sum, length) => sum + length, 0);
}
function longestLength(recipe: StoredRecord): number {
  return Math.max(...itemLengths(recipe));
}
// 📌 拡張区分は詳細区分×タグの有無。順序は詳細区分の順に
// タグありを先に並べる。
export type RecipeExtendedCategory =
  | "pinned-set-described-tagged"
  | "pinned-set-described-untagged"
  | "pinned-set-undescribed-tagged"
  | "pinned-set-undescribed-untagged"
  | "pinned-unlimited-described-tagged"
  | "pinned-unlimited-described-untagged"
  | "pinned-unlimited-undescribed-tagged"
  | "pinned-unlimited-undescribed-untagged"
  | "pinned-default-described-tagged"
  | "pinned-default-described-untagged"
  | "pinned-default-undescribed-tagged"
  | "pinned-default-undescribed-untagged"
  | "unpinned-set-described-tagged"
  | "unpinned-set-described-untagged"
  | "unpinned-set-undescribed-tagged"
  | "unpinned-set-undescribed-untagged"
  | "unpinned-unlimited-described-tagged"
  | "unpinned-unlimited-described-untagged"
  | "unpinned-unlimited-undescribed-tagged"
  | "unpinned-unlimited-undescribed-untagged"
  | "unpinned-default-described-tagged"
  | "unpinned-default-described-untagged"
  | "unpinned-default-undescribed-tagged"
  | "unpinned-default-undescribed-untagged";
const extendedCategoryOrder: RecipeExtendedCategory[] = [
  "pinned-set-described-tagged",
  "pinned-set-described-untagged",
  "pinned-set-undescribed-tagged",
  "pinned-set-undescribed-untagged",
  "pinned-unlimited-described-tagged",
  "pinned-unlimited-described-untagged",
  "pinned-unlimited-undescribed-tagged",
  "pinned-unlimited-undescribed-untagged",
  "pinned-default-described-tagged",
  "pinned-default-described-untagged",
  "pinned-default-undescribed-tagged",
  "pinned-default-undescribed-untagged",
  "unpinned-set-described-tagged",
  "unpinned-set-described-untagged",
  "unpinned-set-undescribed-tagged",
  "unpinned-set-undescribed-untagged",
  "unpinned-unlimited-described-tagged",
  "unpinned-unlimited-described-untagged",
  "unpinned-unlimited-undescribed-tagged",
  "unpinned-unlimited-undescribed-untagged",
  "unpinned-default-described-tagged",
  "unpinned-default-described-untagged",
  "unpinned-default-undescribed-tagged",
  "unpinned-default-undescribed-untagged",
];
function extendedCategoryOf(recipe: StoredRecord): RecipeExtendedCategory {
  return `${detailCategoryOf(recipe)}-${
    (recipe.tags || []).length > 0 ? "tagged" : "untagged"
  }` as RecipeExtendedCategory;
}
// 🗓️ 作成・更新時は UTC の時で数える。
function utcHour(value: string): number {
  return new Date(value).getUTCHours();
}
// 🔢 最短項目は名前・説明・ID のうち最短（説明なしは 0 文字）。
function shortestLength(recipe: StoredRecord): number {
  return Math.min(...itemLengths(recipe));
}
// 📌 全区分は拡張区分×名前の空白の有無。順序は拡張区分の順に
// 空白あり（spaced）を先に並べる。
export type RecipeFullCategory =
  | "pinned-set-described-tagged-spaced"
  | "pinned-set-described-tagged-compact"
  | "pinned-set-described-untagged-spaced"
  | "pinned-set-described-untagged-compact"
  | "pinned-set-undescribed-tagged-spaced"
  | "pinned-set-undescribed-tagged-compact"
  | "pinned-set-undescribed-untagged-spaced"
  | "pinned-set-undescribed-untagged-compact"
  | "pinned-unlimited-described-tagged-spaced"
  | "pinned-unlimited-described-tagged-compact"
  | "pinned-unlimited-described-untagged-spaced"
  | "pinned-unlimited-described-untagged-compact"
  | "pinned-unlimited-undescribed-tagged-spaced"
  | "pinned-unlimited-undescribed-tagged-compact"
  | "pinned-unlimited-undescribed-untagged-spaced"
  | "pinned-unlimited-undescribed-untagged-compact"
  | "pinned-default-described-tagged-spaced"
  | "pinned-default-described-tagged-compact"
  | "pinned-default-described-untagged-spaced"
  | "pinned-default-described-untagged-compact"
  | "pinned-default-undescribed-tagged-spaced"
  | "pinned-default-undescribed-tagged-compact"
  | "pinned-default-undescribed-untagged-spaced"
  | "pinned-default-undescribed-untagged-compact"
  | "unpinned-set-described-tagged-spaced"
  | "unpinned-set-described-tagged-compact"
  | "unpinned-set-described-untagged-spaced"
  | "unpinned-set-described-untagged-compact"
  | "unpinned-set-undescribed-tagged-spaced"
  | "unpinned-set-undescribed-tagged-compact"
  | "unpinned-set-undescribed-untagged-spaced"
  | "unpinned-set-undescribed-untagged-compact"
  | "unpinned-unlimited-described-tagged-spaced"
  | "unpinned-unlimited-described-tagged-compact"
  | "unpinned-unlimited-described-untagged-spaced"
  | "unpinned-unlimited-described-untagged-compact"
  | "unpinned-unlimited-undescribed-tagged-spaced"
  | "unpinned-unlimited-undescribed-tagged-compact"
  | "unpinned-unlimited-undescribed-untagged-spaced"
  | "unpinned-unlimited-undescribed-untagged-compact"
  | "unpinned-default-described-tagged-spaced"
  | "unpinned-default-described-tagged-compact"
  | "unpinned-default-described-untagged-spaced"
  | "unpinned-default-described-untagged-compact"
  | "unpinned-default-undescribed-tagged-spaced"
  | "unpinned-default-undescribed-tagged-compact"
  | "unpinned-default-undescribed-untagged-spaced"
  | "unpinned-default-undescribed-untagged-compact";
const fullCategoryOrder: RecipeFullCategory[] = [
  "pinned-set-described-tagged-spaced",
  "pinned-set-described-tagged-compact",
  "pinned-set-described-untagged-spaced",
  "pinned-set-described-untagged-compact",
  "pinned-set-undescribed-tagged-spaced",
  "pinned-set-undescribed-tagged-compact",
  "pinned-set-undescribed-untagged-spaced",
  "pinned-set-undescribed-untagged-compact",
  "pinned-unlimited-described-tagged-spaced",
  "pinned-unlimited-described-tagged-compact",
  "pinned-unlimited-described-untagged-spaced",
  "pinned-unlimited-described-untagged-compact",
  "pinned-unlimited-undescribed-tagged-spaced",
  "pinned-unlimited-undescribed-tagged-compact",
  "pinned-unlimited-undescribed-untagged-spaced",
  "pinned-unlimited-undescribed-untagged-compact",
  "pinned-default-described-tagged-spaced",
  "pinned-default-described-tagged-compact",
  "pinned-default-described-untagged-spaced",
  "pinned-default-described-untagged-compact",
  "pinned-default-undescribed-tagged-spaced",
  "pinned-default-undescribed-tagged-compact",
  "pinned-default-undescribed-untagged-spaced",
  "pinned-default-undescribed-untagged-compact",
  "unpinned-set-described-tagged-spaced",
  "unpinned-set-described-tagged-compact",
  "unpinned-set-described-untagged-spaced",
  "unpinned-set-described-untagged-compact",
  "unpinned-set-undescribed-tagged-spaced",
  "unpinned-set-undescribed-tagged-compact",
  "unpinned-set-undescribed-untagged-spaced",
  "unpinned-set-undescribed-untagged-compact",
  "unpinned-unlimited-described-tagged-spaced",
  "unpinned-unlimited-described-tagged-compact",
  "unpinned-unlimited-described-untagged-spaced",
  "unpinned-unlimited-described-untagged-compact",
  "unpinned-unlimited-undescribed-tagged-spaced",
  "unpinned-unlimited-undescribed-tagged-compact",
  "unpinned-unlimited-undescribed-untagged-spaced",
  "unpinned-unlimited-undescribed-untagged-compact",
  "unpinned-default-described-tagged-spaced",
  "unpinned-default-described-tagged-compact",
  "unpinned-default-described-untagged-spaced",
  "unpinned-default-described-untagged-compact",
  "unpinned-default-undescribed-tagged-spaced",
  "unpinned-default-undescribed-tagged-compact",
  "unpinned-default-undescribed-untagged-spaced",
  "unpinned-default-undescribed-untagged-compact",
];
function fullCategoryOf(recipe: StoredRecord): RecipeFullCategory {
  return `${extendedCategoryOf(recipe)}-${
    /\s/.test(recipe.name) ? "spaced" : "compact"
  }` as RecipeFullCategory;
}
// 🗓️ 作成・更新分は UTC の分で数える。
function utcMinute(value: string): number {
  return new Date(value).getUTCMinutes();
}
// 🔢 文字数差は名前・説明・ID の最長と最短の差。
function lengthSpread(recipe: StoredRecord): number {
  return longestLength(recipe) - shortestLength(recipe);
}
// 📌 完全区分は全区分×説明の空白の有無。順序は全区分の順に
// 説明に空白あり（description-spaced）を先に並べる。説明そのものは
// 集計へ含めない。
export type RecipeCompleteCategory =
  | `${RecipeFullCategory}-description-spaced`
  | `${RecipeFullCategory}-description-compact`;
const completeCategoryOrder: RecipeCompleteCategory[] =
  fullCategoryOrder.flatMap((full) =>
    (["description-spaced", "description-compact"] as const).map(
      (spacing) => `${full}-${spacing}` as RecipeCompleteCategory,
    ),
  );
function completeCategoryOf(recipe: StoredRecord): RecipeCompleteCategory {
  return `${fullCategoryOf(recipe)}-${
    /\s/.test(recipe.description)
      ? "description-spaced"
      : "description-compact"
  }` as RecipeCompleteCategory;
}
// 🗓️ 作成・更新秒は UTC の秒で数える。
function utcSecond(value: string): number {
  return new Date(value).getUTCSeconds();
}
// 🔢 中央値項目は名前・説明・ID の真ん中の文字数（説明なしは 0 文字）。
function medianLength(recipe: StoredRecord): number {
  return [...itemLengths(recipe)].sort((a, b) => a - b)[1];
}
// 🔤 単語数は空白区切りで数える（空白だけは 0）。
function wordsOf(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}
function nameWords(recipe: StoredRecord): number {
  return wordsOf(recipe.name);
}
function descriptionWords(recipe: StoredRecord): number {
  return wordsOf(recipe.description);
}
function recipeComparator(
  sort: RecipeListSort = "pinned",
): (a: StoredRecord, b: StoredRecord) => number {
  const tie = (a: StoredRecord, b: StoredRecord) =>
    a.name.localeCompare(b.name) || a.id.localeCompare(b.id);
  switch (sort) {
    case "updated-desc":
      return (a, b) => b.updatedAt.localeCompare(a.updatedAt) || tie(a, b);
    case "updated-asc":
      return (a, b) => a.updatedAt.localeCompare(b.updatedAt) || tie(a, b);
    case "name-asc":
      return tie;
    case "name-desc":
      return (a, b) =>
        b.name.localeCompare(a.name) || a.id.localeCompare(b.id);
    case "steps-asc":
      return (a, b) => a.nodes.length - b.nodes.length || tie(a, b);
    case "steps-desc":
      return (a, b) => b.nodes.length - a.nodes.length || tie(a, b);
    case "created-desc":
      return (a, b) => b.createdAt.localeCompare(a.createdAt) || tie(a, b);
    case "created-asc":
      return (a, b) => a.createdAt.localeCompare(b.createdAt) || tie(a, b);
    case "version-desc":
      return (a, b) => b.version - a.version || tie(a, b);
    case "version-asc":
      return (a, b) => a.version - b.version || tie(a, b);
    case "tags-asc":
      return (a, b) => (a.tags || []).length - (b.tags || []).length || tie(a, b);
    case "tags-desc":
      return (a, b) => (b.tags || []).length - (a.tags || []).length || tie(a, b);
    case "modules-asc":
      return (a, b) => moduleKindCount(a) - moduleKindCount(b) || tie(a, b);
    case "modules-desc":
      return (a, b) => moduleKindCount(b) - moduleKindCount(a) || tie(a, b);
    case "timeout-asc":
    case "timeout-desc":
      return (a, b) => {
        // ⏱️ 未指定（サーバー既定）は値の並びでは後ろへ置く。
        if (a.timeoutMs === undefined || b.timeoutMs === undefined)
          return (
            Number(a.timeoutMs === undefined) -
              Number(b.timeoutMs === undefined) || tie(a, b)
          );
        return (
          (sort === "timeout-asc"
            ? a.timeoutMs - b.timeoutMs
            : b.timeoutMs - a.timeoutMs) || tie(a, b)
        );
      };
    case "name-length-asc":
      return (a, b) => textLength(a.name) - textLength(b.name) || tie(a, b);
    case "name-length-desc":
      return (a, b) => textLength(b.name) - textLength(a.name) || tie(a, b);
    case "description-length-asc":
      return (a, b) =>
        textLength(a.description) - textLength(b.description) || tie(a, b);
    case "description-length-desc":
      return (a, b) =>
        textLength(b.description) - textLength(a.description) || tie(a, b);
    case "id-asc":
      return (a, b) => a.id.localeCompare(b.id);
    case "id-desc":
      return (a, b) => b.id.localeCompare(a.id);
    case "history-asc":
      return (a, b) => a.history.length - b.history.length || tie(a, b);
    case "history-desc":
      return (a, b) => b.history.length - a.history.length || tie(a, b);
    case "pinned-at-desc":
    case "pinned-at-asc":
      return (a, b) => {
        // 📌 ピン留め日時が無いものは値の並びでは後ろへ置く。
        if (!a.pinnedAt || !b.pinnedAt)
          return Number(!a.pinnedAt) - Number(!b.pinnedAt) || tie(a, b);
        return (
          (sort === "pinned-at-desc"
            ? b.pinnedAt.localeCompare(a.pinnedAt)
            : a.pinnedAt.localeCompare(b.pinnedAt)) || tie(a, b)
        );
      };
    case "unpinned-first":
      return (a, b) =>
        Number(a.pinned) - Number(b.pinned) ||
        b.updatedAt.localeCompare(a.updatedAt) ||
        tie(a, b);
    case "lifecycle":
    case "lifecycle-desc":
      return (a, b) => {
        const diff =
          lifecycleOrder.indexOf(lifecycleOf(a)) -
          lifecycleOrder.indexOf(lifecycleOf(b));
        return (sort === "lifecycle" ? diff : -diff) || tie(a, b);
      };
    case "id-length-asc":
      return (a, b) => textLength(a.id) - textLength(b.id) || tie(a, b);
    case "id-length-desc":
      return (a, b) => textLength(b.id) - textLength(a.id) || tie(a, b);
    case "longest-tag-asc":
      return (a, b) =>
        longestTagLength(a) - longestTagLength(b) || tie(a, b);
    case "longest-tag-desc":
      return (a, b) =>
        longestTagLength(b) - longestTagLength(a) || tie(a, b);
    case "config-nodes-asc":
      return (a, b) => configNodeCount(a) - configNodeCount(b) || tie(a, b);
    case "config-nodes-desc":
      return (a, b) => configNodeCount(b) - configNodeCount(a) || tie(a, b);
    case "restore-count-asc":
      return (a, b) => restoreCount(a) - restoreCount(b) || tie(a, b);
    case "restore-count-desc":
      return (a, b) => restoreCount(b) - restoreCount(a) || tie(a, b);
    case "category":
    case "category-desc":
      return (a, b) => {
        const diff =
          categoryOrder.indexOf(categoryOf(a)) -
          categoryOrder.indexOf(categoryOf(b));
        return (sort === "category" ? diff : -diff) || tie(a, b);
      };
    case "created-year-month-asc":
      return (a, b) =>
        utcYearMonth(a.createdAt).localeCompare(utcYearMonth(b.createdAt)) ||
        tie(a, b);
    case "created-year-month-desc":
      return (a, b) =>
        utcYearMonth(b.createdAt).localeCompare(utcYearMonth(a.createdAt)) ||
        tie(a, b);
    case "updated-year-month-asc":
      return (a, b) =>
        utcYearMonth(a.updatedAt).localeCompare(utcYearMonth(b.updatedAt)) ||
        tie(a, b);
    case "updated-year-month-desc":
      return (a, b) =>
        utcYearMonth(b.updatedAt).localeCompare(utcYearMonth(a.updatedAt)) ||
        tie(a, b);
    case "created-weekday-asc":
      return (a, b) =>
        utcWeekday(a.createdAt) - utcWeekday(b.createdAt) || tie(a, b);
    case "created-weekday-desc":
      return (a, b) =>
        utcWeekday(b.createdAt) - utcWeekday(a.createdAt) || tie(a, b);
    case "updated-weekday-asc":
      return (a, b) =>
        utcWeekday(a.updatedAt) - utcWeekday(b.updatedAt) || tie(a, b);
    case "updated-weekday-desc":
      return (a, b) =>
        utcWeekday(b.updatedAt) - utcWeekday(a.updatedAt) || tie(a, b);
    case "longest-module-id-asc":
      return (a, b) =>
        longestModuleIdLength(a) - longestModuleIdLength(b) || tie(a, b);
    case "longest-module-id-desc":
      return (a, b) =>
        longestModuleIdLength(b) - longestModuleIdLength(a) || tie(a, b);
    case "total-tag-length-asc":
      return (a, b) => totalTagLength(a) - totalTagLength(b) || tie(a, b);
    case "total-tag-length-desc":
      return (a, b) => totalTagLength(b) - totalTagLength(a) || tie(a, b);
    case "config-length-asc":
      return (a, b) => configLength(a) - configLength(b) || tie(a, b);
    case "config-length-desc":
      return (a, b) => configLength(b) - configLength(a) || tie(a, b);
    case "detail-category":
    case "detail-category-desc": {
      const diff = (a: StoredRecord, b: StoredRecord) =>
        detailCategoryOrder.indexOf(detailCategoryOf(a)) -
        detailCategoryOrder.indexOf(detailCategoryOf(b));
      return (a, b) =>
        (sort === "detail-category" ? diff(a, b) : -diff(a, b)) || tie(a, b);
    }
    case "created-day-asc":
      return (a, b) => utcDay(a.createdAt) - utcDay(b.createdAt) || tie(a, b);
    case "created-day-desc":
      return (a, b) => utcDay(b.createdAt) - utcDay(a.createdAt) || tie(a, b);
    case "updated-day-asc":
      return (a, b) => utcDay(a.updatedAt) - utcDay(b.updatedAt) || tie(a, b);
    case "updated-day-desc":
      return (a, b) => utcDay(b.updatedAt) - utcDay(a.updatedAt) || tie(a, b);
    case "total-length-asc":
      return (a, b) => totalLength(a) - totalLength(b) || tie(a, b);
    case "total-length-desc":
      return (a, b) => totalLength(b) - totalLength(a) || tie(a, b);
    case "longest-length-asc":
      return (a, b) => longestLength(a) - longestLength(b) || tie(a, b);
    case "longest-length-desc":
      return (a, b) => longestLength(b) - longestLength(a) || tie(a, b);
    case "extended-category":
    case "extended-category-desc": {
      const diff = (a: StoredRecord, b: StoredRecord) =>
        extendedCategoryOrder.indexOf(extendedCategoryOf(a)) -
        extendedCategoryOrder.indexOf(extendedCategoryOf(b));
      return (a, b) =>
        (sort === "extended-category" ? diff(a, b) : -diff(a, b)) ||
        tie(a, b);
    }
    case "created-hour-asc":
      return (a, b) => utcHour(a.createdAt) - utcHour(b.createdAt) || tie(a, b);
    case "created-hour-desc":
      return (a, b) => utcHour(b.createdAt) - utcHour(a.createdAt) || tie(a, b);
    case "updated-hour-asc":
      return (a, b) => utcHour(a.updatedAt) - utcHour(b.updatedAt) || tie(a, b);
    case "updated-hour-desc":
      return (a, b) => utcHour(b.updatedAt) - utcHour(a.updatedAt) || tie(a, b);
    case "shortest-length-asc":
      return (a, b) => shortestLength(a) - shortestLength(b) || tie(a, b);
    case "shortest-length-desc":
      return (a, b) => shortestLength(b) - shortestLength(a) || tie(a, b);
    case "full-category":
    case "full-category-desc": {
      const diff = (a: StoredRecord, b: StoredRecord) =>
        fullCategoryOrder.indexOf(fullCategoryOf(a)) -
        fullCategoryOrder.indexOf(fullCategoryOf(b));
      return (a, b) =>
        (sort === "full-category" ? diff(a, b) : -diff(a, b)) || tie(a, b);
    }
    case "created-minute-asc":
      return (a, b) =>
        utcMinute(a.createdAt) - utcMinute(b.createdAt) || tie(a, b);
    case "created-minute-desc":
      return (a, b) =>
        utcMinute(b.createdAt) - utcMinute(a.createdAt) || tie(a, b);
    case "updated-minute-asc":
      return (a, b) =>
        utcMinute(a.updatedAt) - utcMinute(b.updatedAt) || tie(a, b);
    case "updated-minute-desc":
      return (a, b) =>
        utcMinute(b.updatedAt) - utcMinute(a.updatedAt) || tie(a, b);
    case "length-spread-asc":
      return (a, b) => lengthSpread(a) - lengthSpread(b) || tie(a, b);
    case "length-spread-desc":
      return (a, b) => lengthSpread(b) - lengthSpread(a) || tie(a, b);
    case "complete-category":
    case "complete-category-desc": {
      const diff = (a: StoredRecord, b: StoredRecord) =>
        completeCategoryOrder.indexOf(completeCategoryOf(a)) -
        completeCategoryOrder.indexOf(completeCategoryOf(b));
      return (a, b) =>
        (sort === "complete-category" ? diff(a, b) : -diff(a, b)) ||
        tie(a, b);
    }
    case "created-second-asc":
      return (a, b) =>
        utcSecond(a.createdAt) - utcSecond(b.createdAt) || tie(a, b);
    case "created-second-desc":
      return (a, b) =>
        utcSecond(b.createdAt) - utcSecond(a.createdAt) || tie(a, b);
    case "updated-second-asc":
      return (a, b) =>
        utcSecond(a.updatedAt) - utcSecond(b.updatedAt) || tie(a, b);
    case "updated-second-desc":
      return (a, b) =>
        utcSecond(b.updatedAt) - utcSecond(a.updatedAt) || tie(a, b);
    case "median-length-asc":
      return (a, b) => medianLength(a) - medianLength(b) || tie(a, b);
    case "median-length-desc":
      return (a, b) => medianLength(b) - medianLength(a) || tie(a, b);
    case "name-words-asc":
      return (a, b) => nameWords(a) - nameWords(b) || tie(a, b);
    case "name-words-desc":
      return (a, b) => nameWords(b) - nameWords(a) || tie(a, b);
    case "description-words-asc":
      return (a, b) => descriptionWords(a) - descriptionWords(b) || tie(a, b);
    case "description-words-desc":
      return (a, b) => descriptionWords(b) - descriptionWords(a) || tie(a, b);
    default:
      return byPinnedThenUpdated;
  }
}

// 🔎 キーワードは空白区切りの複数語（すべて含むもの）として扱い、
// "引用符" で囲んだ部分はそのままの並び、-語 は除外として扱う。
type KeywordTerm = { text: string; negated: boolean };
function parseKeywordTerms(q: string | undefined): KeywordTerm[] {
  if (!q) return [];
  const terms: KeywordTerm[] = [];
  for (const match of q.matchAll(/-?"([^"]+)"|-?\S+/g)) {
    const raw = match[0];
    const negated = raw.startsWith("-");
    const text = (match[1] ?? raw.slice(negated ? 1 : 0)).trim().toLowerCase();
    if (text) terms.push({ text, negated });
  }
  return terms;
}
// ⚙️ ノード設定の中の文字列（キーと値）を検索対象に集める。
// 深さと件数に上限を置き、巨大な設定でも検索が重くならないようにする。
function configStrings(value: unknown, depth: number, out: string[]): void {
  if (out.length >= 200 || depth > 4) return;
  if (typeof value === "string") out.push(value);
  else if (typeof value === "number" || typeof value === "boolean")
    out.push(String(value));
  else if (Array.isArray(value))
    for (const item of value) configStrings(item, depth + 1, out);
  else if (value && typeof value === "object")
    for (const [key, item] of Object.entries(value)) {
      out.push(key);
      configStrings(item, depth + 1, out);
    }
}
type SearchField = { kind: RecipeListMatch; value: string };
function searchFields(
  recipe: StoredRecord,
  match: RecipeListMatch,
): SearchField[] {
  const config: string[] = [];
  for (const node of recipe.nodes) {
    config.push(node.id);
    configStrings(node.config, 0, config);
  }
  const all: SearchField[] = [
    { kind: "id", value: recipe.id.toLowerCase() },
    { kind: "name", value: recipe.name.toLowerCase() },
    { kind: "description", value: recipe.description.toLowerCase() },
    ...(recipe.tags || []).map((tag) => ({
      kind: "tag" as const,
      value: tag.toLowerCase(),
    })),
    ...recipe.nodes.map((node) => ({
      kind: "module" as const,
      value: node.moduleId.toLowerCase(),
    })),
    ...config.map((value) => ({
      kind: "config" as const,
      value: value.toLowerCase(),
    })),
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}
function termMatches(fields: SearchField[], term: string): boolean {
  return fields.some((field) => field.value.includes(term));
}
// ⭐ 関連度は名前・タグなど目立つ場所の一致を重く数える。
function relevanceScore(fields: SearchField[], terms: KeywordTerm[]): number {
  let score = 0;
  for (const term of terms) {
    if (term.negated) continue;
    for (const field of fields) {
      if (!field.value.includes(term.text)) continue;
      const exact = field.value === term.text;
      const prefix = field.value.startsWith(term.text);
      score +=
        field.kind === "name"
          ? exact
            ? 100
            : prefix
              ? 60
              : 40
          : field.kind === "id"
            ? exact
              ? 50
              : 25
            : field.kind === "tag"
              ? exact
                ? 35
                : 20
              : field.kind === "module"
                ? exact
                  ? 20
                  : 10
                : field.kind === "description"
                  ? 15
                  : 5;
    }
  }
  return score;
}

export const recipes = {
  list: async () =>
    (await store.read()).map(normalize).sort(byPinnedThenUpdated).map(publicRecipe),
  // 🏷️ キーワード・タグで絞り込む。タグ集計は絞り込み前の全件から数え、
  // 画面のタグ一覧が絞り込みで消えないようにする。
  search: async (
    filter: {
      q?: string;
      tags?: string[];
      pinned?: boolean;
      moduleId?: string;
      excludeModuleId?: string;
      sort?: RecipeListSort;
      updatedFrom?: string;
      updatedTo?: string;
      minSteps?: number;
      maxSteps?: number;
      hasTags?: boolean;
      timeout?: "set" | "unlimited" | "default";
      match?: RecipeListMatch;
      excludeTags?: string[];
      createdFrom?: string;
      createdTo?: string;
      minVersion?: number;
      maxVersion?: number;
      hasDescription?: boolean;
      minTags?: number;
      maxTags?: number;
      minModules?: number;
      maxModules?: number;
      minTimeoutMs?: number;
      maxTimeoutMs?: number;
      createdYear?: number;
      excludeCreatedYear?: number;
      updatedYear?: number;
      excludeUpdatedYear?: number;
      minNameLength?: number;
      maxNameLength?: number;
      minDescriptionLength?: number;
      maxDescriptionLength?: number;
      lastSource?: "save" | "restore";
      excludeLastSource?: "save" | "restore";
      reusesModule?: boolean;
      minHistory?: number;
      maxHistory?: number;
      lifecycle?: RecipeLifecycle;
      excludeLifecycle?: RecipeLifecycle;
      createdMonth?: number;
      excludeCreatedMonth?: number;
      updatedMonth?: number;
      excludeUpdatedMonth?: number;
      minIdLength?: number;
      maxIdLength?: number;
      minLongestTagLength?: number;
      maxLongestTagLength?: number;
      minConfigNodes?: number;
      maxConfigNodes?: number;
      minRestoreCount?: number;
      maxRestoreCount?: number;
      category?: RecipeCategory;
      excludeCategory?: RecipeCategory;
      createdYearMonth?: string;
      excludeCreatedYearMonth?: string;
      updatedYearMonth?: string;
      excludeUpdatedYearMonth?: string;
      createdWeekday?: number;
      excludeCreatedWeekday?: number;
      updatedWeekday?: number;
      excludeUpdatedWeekday?: number;
      minLongestModuleIdLength?: number;
      maxLongestModuleIdLength?: number;
      minTotalTagLength?: number;
      maxTotalTagLength?: number;
      minConfigLength?: number;
      maxConfigLength?: number;
      detailCategory?: RecipeDetailCategory;
      excludeDetailCategory?: RecipeDetailCategory;
      createdDay?: number;
      excludeCreatedDay?: number;
      updatedDay?: number;
      excludeUpdatedDay?: number;
      minTotalLength?: number;
      maxTotalLength?: number;
      minLongestLength?: number;
      maxLongestLength?: number;
      extendedCategory?: RecipeExtendedCategory;
      excludeExtendedCategory?: RecipeExtendedCategory;
      createdHour?: number;
      excludeCreatedHour?: number;
      updatedHour?: number;
      excludeUpdatedHour?: number;
      minShortestLength?: number;
      maxShortestLength?: number;
      fullCategory?: RecipeFullCategory;
      excludeFullCategory?: RecipeFullCategory;
      createdMinute?: number;
      excludeCreatedMinute?: number;
      updatedMinute?: number;
      excludeUpdatedMinute?: number;
      minLengthSpread?: number;
      maxLengthSpread?: number;
      completeCategory?: RecipeCompleteCategory;
      excludeCompleteCategory?: RecipeCompleteCategory;
      createdSecond?: number;
      excludeCreatedSecond?: number;
      updatedSecond?: number;
      excludeUpdatedSecond?: number;
      minMedianLength?: number;
      maxMedianLength?: number;
      minNameWords?: number;
      maxNameWords?: number;
      minDescriptionWords?: number;
      maxDescriptionWords?: number;
    } = {},
  ) => {
    const all = (await store.read()).map(normalize);
    const counts = new Map<string, { tag: string; count: number }>();
    const moduleCounts = new Map<string, number>();
    for (const recipe of all) {
      for (const tag of recipe.tags || []) {
        const key = tag.toLowerCase();
        const entry = counts.get(key) || { tag, count: 0 };
        entry.count += 1;
        counts.set(key, entry);
      }
      // 🧩 使用モジュール集計はレシピ単位で数える（同じモジュールの
      // 複数ノードは 1 件）。絞り込み前の全件から数える。
      for (const moduleId of new Set(recipe.nodes.map((node) => node.moduleId)))
        moduleCounts.set(moduleId, (moduleCounts.get(moduleId) || 0) + 1);
    }
    const terms = parseKeywordTerms(filter.q);
    const match = filter.match || "all";
    const wanted = (filter.tags || []).map((tag) => tag.toLowerCase());
    const excluded = (filter.excludeTags || []).map((tag) =>
      tag.toLowerCase(),
    );
    const matched = all
      .filter((recipe) => {
        if (filter.pinned !== undefined && recipe.pinned !== filter.pinned)
          return false;
        const tags = (recipe.tags || []).map((tag) => tag.toLowerCase());
        if (!wanted.every((tag) => tags.includes(tag))) return false;
        if (excluded.some((tag) => tags.includes(tag))) return false;
        if (filter.createdFrom && recipe.createdAt < filter.createdFrom)
          return false;
        if (filter.createdTo && recipe.createdAt > filter.createdTo)
          return false;
        if (
          filter.minVersion !== undefined &&
          recipe.version < filter.minVersion
        )
          return false;
        if (
          filter.maxVersion !== undefined &&
          recipe.version > filter.maxVersion
        )
          return false;
        if (
          filter.hasDescription !== undefined &&
          recipe.description.trim().length > 0 !== filter.hasDescription
        )
          return false;
        if (
          filter.moduleId &&
          !recipe.nodes.some((node) => node.moduleId === filter.moduleId)
        )
          return false;
        if (
          filter.excludeModuleId &&
          recipe.nodes.some((node) => node.moduleId === filter.excludeModuleId)
        )
          return false;
        if (
          filter.minTags !== undefined &&
          (recipe.tags || []).length < filter.minTags
        )
          return false;
        if (
          filter.maxTags !== undefined &&
          (recipe.tags || []).length > filter.maxTags
        )
          return false;
        if (
          filter.minModules !== undefined &&
          moduleKindCount(recipe) < filter.minModules
        )
          return false;
        if (
          filter.maxModules !== undefined &&
          moduleKindCount(recipe) > filter.maxModules
        )
          return false;
        // ⏱️ タイムアウト値の範囲は指定があるものだけが対象。
        if (
          filter.minTimeoutMs !== undefined &&
          (recipe.timeoutMs === undefined ||
            recipe.timeoutMs < filter.minTimeoutMs)
        )
          return false;
        if (
          filter.maxTimeoutMs !== undefined &&
          (recipe.timeoutMs === undefined ||
            recipe.timeoutMs > filter.maxTimeoutMs)
        )
          return false;
        if (filter.updatedFrom && recipe.updatedAt < filter.updatedFrom)
          return false;
        if (filter.updatedTo && recipe.updatedAt > filter.updatedTo)
          return false;
        if (
          filter.minSteps !== undefined &&
          recipe.nodes.length < filter.minSteps
        )
          return false;
        if (
          filter.maxSteps !== undefined &&
          recipe.nodes.length > filter.maxSteps
        )
          return false;
        if (
          filter.hasTags !== undefined &&
          (recipe.tags || []).length > 0 !== filter.hasTags
        )
          return false;
        if (filter.timeout === "set" && !(recipe.timeoutMs && recipe.timeoutMs > 0))
          return false;
        if (filter.timeout === "unlimited" && recipe.timeoutMs !== 0)
          return false;
        if (filter.timeout === "default" && recipe.timeoutMs !== undefined)
          return false;
        if (
          filter.createdYear !== undefined &&
          utcYear(recipe.createdAt) !== filter.createdYear
        )
          return false;
        if (
          filter.excludeCreatedYear !== undefined &&
          utcYear(recipe.createdAt) === filter.excludeCreatedYear
        )
          return false;
        if (
          filter.updatedYear !== undefined &&
          utcYear(recipe.updatedAt) !== filter.updatedYear
        )
          return false;
        if (
          filter.excludeUpdatedYear !== undefined &&
          utcYear(recipe.updatedAt) === filter.excludeUpdatedYear
        )
          return false;
        if (
          filter.minNameLength !== undefined &&
          textLength(recipe.name) < filter.minNameLength
        )
          return false;
        if (
          filter.maxNameLength !== undefined &&
          textLength(recipe.name) > filter.maxNameLength
        )
          return false;
        if (
          filter.minDescriptionLength !== undefined &&
          textLength(recipe.description) < filter.minDescriptionLength
        )
          return false;
        if (
          filter.maxDescriptionLength !== undefined &&
          textLength(recipe.description) > filter.maxDescriptionLength
        )
          return false;
        if (
          filter.lastSource !== undefined &&
          lastSource(recipe) !== filter.lastSource
        )
          return false;
        if (
          filter.excludeLastSource !== undefined &&
          lastSource(recipe) === filter.excludeLastSource
        )
          return false;
        // 🧩 同じモジュールを複数ノードで使うレシピかどうか。
        if (
          filter.reusesModule !== undefined &&
          recipe.nodes.length > moduleKindCount(recipe) !==
            filter.reusesModule
        )
          return false;
        if (
          filter.minHistory !== undefined &&
          recipe.history.length < filter.minHistory
        )
          return false;
        if (
          filter.maxHistory !== undefined &&
          recipe.history.length > filter.maxHistory
        )
          return false;
        if (
          filter.lifecycle !== undefined &&
          lifecycleOf(recipe) !== filter.lifecycle
        )
          return false;
        if (
          filter.excludeLifecycle !== undefined &&
          lifecycleOf(recipe) === filter.excludeLifecycle
        )
          return false;
        if (
          filter.createdMonth !== undefined &&
          utcMonth(recipe.createdAt) !== filter.createdMonth
        )
          return false;
        if (
          filter.excludeCreatedMonth !== undefined &&
          utcMonth(recipe.createdAt) === filter.excludeCreatedMonth
        )
          return false;
        if (
          filter.updatedMonth !== undefined &&
          utcMonth(recipe.updatedAt) !== filter.updatedMonth
        )
          return false;
        if (
          filter.excludeUpdatedMonth !== undefined &&
          utcMonth(recipe.updatedAt) === filter.excludeUpdatedMonth
        )
          return false;
        if (
          filter.minIdLength !== undefined &&
          textLength(recipe.id) < filter.minIdLength
        )
          return false;
        if (
          filter.maxIdLength !== undefined &&
          textLength(recipe.id) > filter.maxIdLength
        )
          return false;
        if (
          filter.minLongestTagLength !== undefined &&
          longestTagLength(recipe) < filter.minLongestTagLength
        )
          return false;
        if (
          filter.maxLongestTagLength !== undefined &&
          longestTagLength(recipe) > filter.maxLongestTagLength
        )
          return false;
        if (
          filter.minConfigNodes !== undefined &&
          configNodeCount(recipe) < filter.minConfigNodes
        )
          return false;
        if (
          filter.maxConfigNodes !== undefined &&
          configNodeCount(recipe) > filter.maxConfigNodes
        )
          return false;
        if (
          filter.minRestoreCount !== undefined &&
          restoreCount(recipe) < filter.minRestoreCount
        )
          return false;
        if (
          filter.maxRestoreCount !== undefined &&
          restoreCount(recipe) > filter.maxRestoreCount
        )
          return false;
        if (
          filter.category !== undefined &&
          categoryOf(recipe) !== filter.category
        )
          return false;
        if (
          filter.excludeCategory !== undefined &&
          categoryOf(recipe) === filter.excludeCategory
        )
          return false;
        if (
          filter.createdYearMonth !== undefined &&
          utcYearMonth(recipe.createdAt) !== filter.createdYearMonth
        )
          return false;
        if (
          filter.excludeCreatedYearMonth !== undefined &&
          utcYearMonth(recipe.createdAt) === filter.excludeCreatedYearMonth
        )
          return false;
        if (
          filter.updatedYearMonth !== undefined &&
          utcYearMonth(recipe.updatedAt) !== filter.updatedYearMonth
        )
          return false;
        if (
          filter.excludeUpdatedYearMonth !== undefined &&
          utcYearMonth(recipe.updatedAt) === filter.excludeUpdatedYearMonth
        )
          return false;
        if (
          filter.createdWeekday !== undefined &&
          utcWeekday(recipe.createdAt) !== filter.createdWeekday
        )
          return false;
        if (
          filter.excludeCreatedWeekday !== undefined &&
          utcWeekday(recipe.createdAt) === filter.excludeCreatedWeekday
        )
          return false;
        if (
          filter.updatedWeekday !== undefined &&
          utcWeekday(recipe.updatedAt) !== filter.updatedWeekday
        )
          return false;
        if (
          filter.excludeUpdatedWeekday !== undefined &&
          utcWeekday(recipe.updatedAt) === filter.excludeUpdatedWeekday
        )
          return false;
        if (
          filter.minLongestModuleIdLength !== undefined &&
          longestModuleIdLength(recipe) < filter.minLongestModuleIdLength
        )
          return false;
        if (
          filter.maxLongestModuleIdLength !== undefined &&
          longestModuleIdLength(recipe) > filter.maxLongestModuleIdLength
        )
          return false;
        if (
          filter.minTotalTagLength !== undefined &&
          totalTagLength(recipe) < filter.minTotalTagLength
        )
          return false;
        if (
          filter.maxTotalTagLength !== undefined &&
          totalTagLength(recipe) > filter.maxTotalTagLength
        )
          return false;
        if (
          filter.minConfigLength !== undefined &&
          configLength(recipe) < filter.minConfigLength
        )
          return false;
        if (
          filter.maxConfigLength !== undefined &&
          configLength(recipe) > filter.maxConfigLength
        )
          return false;
        if (
          filter.detailCategory !== undefined &&
          detailCategoryOf(recipe) !== filter.detailCategory
        )
          return false;
        if (
          filter.excludeDetailCategory !== undefined &&
          detailCategoryOf(recipe) === filter.excludeDetailCategory
        )
          return false;
        if (
          filter.createdDay !== undefined &&
          utcDay(recipe.createdAt) !== filter.createdDay
        )
          return false;
        if (
          filter.excludeCreatedDay !== undefined &&
          utcDay(recipe.createdAt) === filter.excludeCreatedDay
        )
          return false;
        if (
          filter.updatedDay !== undefined &&
          utcDay(recipe.updatedAt) !== filter.updatedDay
        )
          return false;
        if (
          filter.excludeUpdatedDay !== undefined &&
          utcDay(recipe.updatedAt) === filter.excludeUpdatedDay
        )
          return false;
        if (
          filter.minTotalLength !== undefined &&
          totalLength(recipe) < filter.minTotalLength
        )
          return false;
        if (
          filter.maxTotalLength !== undefined &&
          totalLength(recipe) > filter.maxTotalLength
        )
          return false;
        if (
          filter.minLongestLength !== undefined &&
          longestLength(recipe) < filter.minLongestLength
        )
          return false;
        if (
          filter.maxLongestLength !== undefined &&
          longestLength(recipe) > filter.maxLongestLength
        )
          return false;
        if (
          filter.extendedCategory !== undefined &&
          extendedCategoryOf(recipe) !== filter.extendedCategory
        )
          return false;
        if (
          filter.excludeExtendedCategory !== undefined &&
          extendedCategoryOf(recipe) === filter.excludeExtendedCategory
        )
          return false;
        if (
          filter.createdHour !== undefined &&
          utcHour(recipe.createdAt) !== filter.createdHour
        )
          return false;
        if (
          filter.excludeCreatedHour !== undefined &&
          utcHour(recipe.createdAt) === filter.excludeCreatedHour
        )
          return false;
        if (
          filter.updatedHour !== undefined &&
          utcHour(recipe.updatedAt) !== filter.updatedHour
        )
          return false;
        if (
          filter.excludeUpdatedHour !== undefined &&
          utcHour(recipe.updatedAt) === filter.excludeUpdatedHour
        )
          return false;
        if (
          filter.minShortestLength !== undefined &&
          shortestLength(recipe) < filter.minShortestLength
        )
          return false;
        if (
          filter.maxShortestLength !== undefined &&
          shortestLength(recipe) > filter.maxShortestLength
        )
          return false;
        if (
          filter.fullCategory !== undefined &&
          fullCategoryOf(recipe) !== filter.fullCategory
        )
          return false;
        if (
          filter.excludeFullCategory !== undefined &&
          fullCategoryOf(recipe) === filter.excludeFullCategory
        )
          return false;
        if (
          filter.createdMinute !== undefined &&
          utcMinute(recipe.createdAt) !== filter.createdMinute
        )
          return false;
        if (
          filter.excludeCreatedMinute !== undefined &&
          utcMinute(recipe.createdAt) === filter.excludeCreatedMinute
        )
          return false;
        if (
          filter.updatedMinute !== undefined &&
          utcMinute(recipe.updatedAt) !== filter.updatedMinute
        )
          return false;
        if (
          filter.excludeUpdatedMinute !== undefined &&
          utcMinute(recipe.updatedAt) === filter.excludeUpdatedMinute
        )
          return false;
        if (
          filter.minLengthSpread !== undefined &&
          lengthSpread(recipe) < filter.minLengthSpread
        )
          return false;
        if (
          filter.maxLengthSpread !== undefined &&
          lengthSpread(recipe) > filter.maxLengthSpread
        )
          return false;
        if (
          filter.completeCategory !== undefined &&
          completeCategoryOf(recipe) !== filter.completeCategory
        )
          return false;
        if (
          filter.excludeCompleteCategory !== undefined &&
          completeCategoryOf(recipe) === filter.excludeCompleteCategory
        )
          return false;
        if (
          filter.createdSecond !== undefined &&
          utcSecond(recipe.createdAt) !== filter.createdSecond
        )
          return false;
        if (
          filter.excludeCreatedSecond !== undefined &&
          utcSecond(recipe.createdAt) === filter.excludeCreatedSecond
        )
          return false;
        if (
          filter.updatedSecond !== undefined &&
          utcSecond(recipe.updatedAt) !== filter.updatedSecond
        )
          return false;
        if (
          filter.excludeUpdatedSecond !== undefined &&
          utcSecond(recipe.updatedAt) === filter.excludeUpdatedSecond
        )
          return false;
        if (
          filter.minMedianLength !== undefined &&
          medianLength(recipe) < filter.minMedianLength
        )
          return false;
        if (
          filter.maxMedianLength !== undefined &&
          medianLength(recipe) > filter.maxMedianLength
        )
          return false;
        if (
          filter.minNameWords !== undefined &&
          nameWords(recipe) < filter.minNameWords
        )
          return false;
        if (
          filter.maxNameWords !== undefined &&
          nameWords(recipe) > filter.maxNameWords
        )
          return false;
        if (
          filter.minDescriptionWords !== undefined &&
          descriptionWords(recipe) < filter.minDescriptionWords
        )
          return false;
        if (
          filter.maxDescriptionWords !== undefined &&
          descriptionWords(recipe) > filter.maxDescriptionWords
        )
          return false;
        if (terms.length === 0) return true;
        const fields = searchFields(recipe, match);
        return terms.every((term) =>
          term.negated
            ? !termMatches(fields, term.text)
            : termMatches(fields, term.text),
        );
      })
      .sort(
        filter.sort === "relevance"
          ? (a, b) =>
              relevanceScore(searchFields(b, match), terms) -
                relevanceScore(searchFields(a, match), terms) ||
              byPinnedThenUpdated(a, b) ||
              a.id.localeCompare(b.id)
          : recipeComparator(filter.sort),
      );
    // 🗓️ 年集計は絞り込み前の全件から数え、新しい年から並べる。
    const yearCounts = (pick: (recipe: StoredRecord) => string) => {
      const byYear = new Map<number, number>();
      for (const recipe of all) {
        const year = utcYear(pick(recipe));
        byYear.set(year, (byYear.get(year) || 0) + 1);
      }
      return [...byYear.entries()]
        .map(([year, count]) => ({ year, count }))
        .sort((a, b) => b.year - a.year);
    };
    // 🗓️ 月集計も絞り込み前の全件から数え、1 月から並べる。
    const monthCounts = (pick: (recipe: StoredRecord) => string) => {
      const byMonth = new Map<number, number>();
      for (const recipe of all) {
        const month = utcMonth(pick(recipe));
        byMonth.set(month, (byMonth.get(month) || 0) + 1);
      }
      return [...byMonth.entries()]
        .map(([month, count]) => ({ month, count }))
        .sort((a, b) => a.month - b.month);
    };
    // 🗓️ 年月・曜日集計も絞り込み前の全件から数える。
    const yearMonthCounts = (pick: (recipe: StoredRecord) => string) => {
      const byYearMonth = new Map<string, number>();
      for (const recipe of all) {
        const yearMonth = utcYearMonth(pick(recipe));
        byYearMonth.set(yearMonth, (byYearMonth.get(yearMonth) || 0) + 1);
      }
      return [...byYearMonth.entries()]
        .map(([yearMonth, count]) => ({ yearMonth, count }))
        .sort((a, b) => b.yearMonth.localeCompare(a.yearMonth));
    };
    const weekdayCounts = (pick: (recipe: StoredRecord) => string) => {
      const byWeekday = new Map<number, number>();
      for (const recipe of all) {
        const weekday = utcWeekday(pick(recipe));
        byWeekday.set(weekday, (byWeekday.get(weekday) || 0) + 1);
      }
      return [...byWeekday.entries()]
        .map(([weekday, count]) => ({ weekday, count }))
        .sort((a, b) => a.weekday - b.weekday);
    };
    // 🗓️ 日集計も絞り込み前の全件から数える。
    // 🗓️ 時集計も絞り込み前の全件から数える。
    const hourCounts = (pick: (recipe: StoredRecord) => string) => {
      const byHour = new Map<number, number>();
      for (const recipe of all) {
        const hour = utcHour(pick(recipe));
        byHour.set(hour, (byHour.get(hour) || 0) + 1);
      }
      return [...byHour.entries()]
        .map(([hour, count]) => ({ hour, count }))
        .sort((a, b) => a.hour - b.hour);
    };
    // 🗓️ 分集計も絞り込み前の全件から数える。
    const minuteCounts = (pick: (recipe: StoredRecord) => string) => {
      const byMinute = new Map<number, number>();
      for (const recipe of all) {
        const minute = utcMinute(pick(recipe));
        byMinute.set(minute, (byMinute.get(minute) || 0) + 1);
      }
      return [...byMinute.entries()]
        .map(([minute, count]) => ({ minute, count }))
        .sort((a, b) => a.minute - b.minute);
    };
    // 🗓️ 秒集計も絞り込み前の全件から数える。
    const secondCounts = (pick: (recipe: StoredRecord) => string) => {
      const bySecond = new Map<number, number>();
      for (const recipe of all) {
        const second = utcSecond(pick(recipe));
        bySecond.set(second, (bySecond.get(second) || 0) + 1);
      }
      return [...bySecond.entries()]
        .map(([second, count]) => ({ second, count }))
        .sort((a, b) => a.second - b.second);
    };
    const dayCounts = (pick: (recipe: StoredRecord) => string) => {
      const byDay = new Map<number, number>();
      for (const recipe of all) {
        const day = utcDay(pick(recipe));
        byDay.set(day, (byDay.get(day) || 0) + 1);
      }
      return [...byDay.entries()]
        .map(([day, count]) => ({ day, count }))
        .sort((a, b) => a.day - b.day);
    };
    return {
      recipes: matched.map(publicRecipe),
      total: matched.length,
      // 📚 全件数は絞り込み前の件数（表示件数／該当総数の案内用）。
      totalAll: all.length,
      // 📌 お気に入り件数は絞り込み前の全件から数える（タグ集計と同じ扱い）。
      pinnedCount: all.filter((recipe) => recipe.pinned).length,
      // 🔢 選択肢の件数は絞り込み前の全件から数える。
      counts: {
        pinned: all.filter((recipe) => recipe.pinned).length,
        unpinned: all.filter((recipe) => !recipe.pinned).length,
        withTags: all.filter((recipe) => (recipe.tags || []).length > 0)
          .length,
        withoutTags: all.filter((recipe) => (recipe.tags || []).length === 0)
          .length,
        withDescription: all.filter(
          (recipe) => recipe.description.trim().length > 0,
        ).length,
        withoutDescription: all.filter(
          (recipe) => recipe.description.trim().length === 0,
        ).length,
        timeout: {
          set: all.filter(
            (recipe) => recipe.timeoutMs !== undefined && recipe.timeoutMs > 0,
          ).length,
          unlimited: all.filter((recipe) => recipe.timeoutMs === 0).length,
          default: all.filter((recipe) => recipe.timeoutMs === undefined)
            .length,
        },
        years: {
          created: yearCounts((recipe) => recipe.createdAt),
          updated: yearCounts((recipe) => recipe.updatedAt),
        },
        lastSource: {
          save: all.filter((recipe) => lastSource(recipe) === "save").length,
          restore: all.filter((recipe) => lastSource(recipe) === "restore")
            .length,
        },
        moduleReuse: {
          reused: all.filter(
            (recipe) => recipe.nodes.length > moduleKindCount(recipe),
          ).length,
          single: all.filter(
            (recipe) => recipe.nodes.length <= moduleKindCount(recipe),
          ).length,
        },
        lifecycles: {
          pinnedDescribed: all.filter(
            (recipe) => lifecycleOf(recipe) === "pinned-described",
          ).length,
          pinnedUndescribed: all.filter(
            (recipe) => lifecycleOf(recipe) === "pinned-undescribed",
          ).length,
          unpinnedDescribed: all.filter(
            (recipe) => lifecycleOf(recipe) === "unpinned-described",
          ).length,
          unpinnedUndescribed: all.filter(
            (recipe) => lifecycleOf(recipe) === "unpinned-undescribed",
          ).length,
        },
        months: {
          created: monthCounts((recipe) => recipe.createdAt),
          updated: monthCounts((recipe) => recipe.updatedAt),
        },
        categories: {
          pinnedSet: all.filter(
            (recipe) => categoryOf(recipe) === "pinned-set",
          ).length,
          pinnedUnlimited: all.filter(
            (recipe) => categoryOf(recipe) === "pinned-unlimited",
          ).length,
          pinnedDefault: all.filter(
            (recipe) => categoryOf(recipe) === "pinned-default",
          ).length,
          unpinnedSet: all.filter(
            (recipe) => categoryOf(recipe) === "unpinned-set",
          ).length,
          unpinnedUnlimited: all.filter(
            (recipe) => categoryOf(recipe) === "unpinned-unlimited",
          ).length,
          unpinnedDefault: all.filter(
            (recipe) => categoryOf(recipe) === "unpinned-default",
          ).length,
        },
        yearMonths: {
          created: yearMonthCounts((recipe) => recipe.createdAt),
          updated: yearMonthCounts((recipe) => recipe.updatedAt),
        },
        weekdays: {
          created: weekdayCounts((recipe) => recipe.createdAt),
          updated: weekdayCounts((recipe) => recipe.updatedAt),
        },
        detailCategories: detailCategoryOrder.map((value) => ({
          value,
          count: all.filter(
            (recipe) => detailCategoryOf(recipe) === value,
          ).length,
        })),
        days: {
          created: dayCounts((recipe) => recipe.createdAt),
          updated: dayCounts((recipe) => recipe.updatedAt),
        },
        extendedCategories: extendedCategoryOrder.map((value) => ({
          value,
          count: all.filter(
            (recipe) => extendedCategoryOf(recipe) === value,
          ).length,
        })),
        hours: {
          created: hourCounts((recipe) => recipe.createdAt),
          updated: hourCounts((recipe) => recipe.updatedAt),
        },
        fullCategories: fullCategoryOrder.map((value) => ({
          value,
          count: all.filter((recipe) => fullCategoryOf(recipe) === value)
            .length,
        })),
        minutes: {
          created: minuteCounts((recipe) => recipe.createdAt),
          updated: minuteCounts((recipe) => recipe.updatedAt),
        },
        completeCategories: completeCategoryOrder.map((value) => ({
          value,
          count: all.filter(
            (recipe) => completeCategoryOf(recipe) === value,
          ).length,
        })),
        seconds: {
          created: secondCounts((recipe) => recipe.createdAt),
          updated: secondCounts((recipe) => recipe.updatedAt),
        },
      },
      tags: [...counts.values()].sort(
        (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
      ),
      modules: [...moduleCounts.entries()]
        .map(([moduleId, count]) => ({ moduleId, count }))
        .sort(
          (a, b) => b.count - a.count || a.moduleId.localeCompare(b.moduleId),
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
        // 📌 保存でピンは外れない（整理用の印で内容ではないため）。
        pinned: existing?.pinned || false,
        ...(existing?.pinned && existing.pinnedAt
          ? { pinnedAt: existing.pinnedAt }
          : {}),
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
        // 📌 復元でもピンは現在の状態を保つ（版履歴に含めないため）。
        pinned: existing.pinned,
        ...(existing.pinned && existing.pinnedAt
          ? { pinnedAt: existing.pinnedAt }
          : {}),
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
        id: uniqueSuffixedId(source.id, new Set(all.map((item) => item.id)), "-copy"),
        name: uniqueCopyName(
          source.name,
          requestedName,
          new Set(all.map((item) => item.name)),
        ),
        description: source.description,
        tags: [...(source.tags || [])],
        // ⏱️ タイムアウトは内容の一部として複製先へ引き継ぐ。
        ...(source.timeoutMs !== undefined
          ? { timeoutMs: source.timeoutMs }
          : {}),
        // 🧬 ノード設定を共有参照にしないよう深く写す。
        nodes: structuredClone(source.nodes),
      };
      const stored: StoredRecord = {
        ...copy,
        createdAt: now,
        updatedAt: now,
        version: 1,
        // 📌 複製先は未ピンから始める（お気に入り一覧を増やさない）。
        pinned: false,
        history: [
          { version: 1, savedAt: now, source: "save" as const, recipe: copy },
        ],
      };
      await store.write([...all, stored]);
      return publicRecipe(stored);
    }),
  // 📌 お気に入りの付け外し。内容の変更ではないため版も更新日時も
  // 進めない（並び順だけが変わる）。レシピが無ければ null。
  setPinned: (id: string, pinned: boolean) =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const existing = all.find((item) => item.id === id);
      if (!existing) return null;
      const { pinnedAt: _pinnedAt, ...rest } = existing;
      const stored: StoredRecord = {
        ...rest,
        pinned,
        ...(pinned
          ? { pinnedAt: existing.pinnedAt || new Date().toISOString() }
          : {}),
      };
      await store.write(all.map((item) => (item.id === id ? stored : item)));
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
  // 📤 単体書き出し用に版履歴ごと 1 件を返す。無ければ null。
  exportOne: async (id: string): Promise<StoredRecord | null> => {
    const record = (await store.read()).find((recipe) => recipe.id === id);
    return record ? normalize(record) : null;
  },
  // 📥 単体取り込み。検証済みレコードだけを受け取り、ID が空いていれば
  // そのまま、衝突したら上書きせず「元の ID-import」へ改名して取り込む
  // （共有ファイルを同じワークスペースへ戻しても既存を壊さないため）。
  // 版・版履歴・タグ・お気に入り・日時は書き出し時点のまま保ち、
  // 改名時は版履歴内のレシピ ID も新しい ID へそろえる。
  importOne: (record: StoredRecord) =>
    store.serialized(async () => {
      const all = (await store.read()).map(normalize);
      const taken = new Set(all.map((item) => item.id));
      const renamed = taken.has(record.id);
      const id = renamed
        ? uniqueSuffixedId(record.id, taken, "-import")
        : record.id;
      const stored: StoredRecord = {
        ...structuredClone(record),
        id,
        history: record.history.map((entry) => ({
          ...structuredClone(entry),
          recipe: { ...structuredClone(entry.recipe), id },
        })),
      };
      await store.write([...all, stored]);
      return { recipe: publicRecipe(stored), sourceId: record.id, renamed };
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
