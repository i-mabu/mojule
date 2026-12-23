// 📚 レシピ一覧の絞り込み条件
// 画面の入力をレシピ一覧 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。

export interface RecipeListFilters {
  query: string;
  match: string;
  tags: string[];
  excludeTags: string[];
  pinnedOnly: boolean;
  unpinnedOnly: boolean;
  moduleId: string;
  excludeModuleId: string;
  sort: string;
  updatedFrom: string;
  updatedTo: string;
  minSteps: string;
  maxSteps: string;
  hasTags: string;
  timeout: string;
  createdFrom: string;
  createdTo: string;
  minVersion: string;
  maxVersion: string;
  hasDescription: string;
  minTags: string;
  maxTags: string;
  minModules: string;
  maxModules: string;
  minTimeoutSec: string;
  maxTimeoutSec: string;
}

export type RecipeListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyRecipeListFilters: RecipeListFilters = {
  query: "",
  match: "all",
  tags: [],
  excludeTags: [],
  pinnedOnly: false,
  unpinnedOnly: false,
  moduleId: "",
  excludeModuleId: "",
  sort: "pinned",
  updatedFrom: "",
  updatedTo: "",
  minSteps: "",
  maxSteps: "",
  hasTags: "",
  timeout: "",
  createdFrom: "",
  createdTo: "",
  minVersion: "",
  maxVersion: "",
  hasDescription: "",
  minTags: "",
  maxTags: "",
  minModules: "",
  maxModules: "",
  minTimeoutSec: "",
  maxTimeoutSec: "",
};

// 📄 画面で一度に広げる件数。
export const recipeListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う更新期間を日付欄へ入れる。終了日は常に今日にする。
export function recipeListPeriodRange(
  period: RecipeListPeriod,
  now = new Date(),
): { updatedFrom: string; updatedTo: string } {
  if (period === "all") return { updatedFrom: "", updatedTo: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { updatedFrom: dateInputValue(from), updatedTo: dateInputValue(now) };
}

// 🔎 有効な条件の数。タグはまとめて 1 件、期間もまとめて 1 件と数える。
export function activeRecipeListFilterCount(
  filters: RecipeListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.tags.length > 0 ? "tags" : "",
    filters.excludeTags.length > 0 ? "excludeTags" : "",
    filters.pinnedOnly ? "pinned" : "",
    filters.unpinnedOnly ? "unpinned" : "",
    filters.moduleId,
    filters.excludeModuleId,
    filters.sort === "pinned" ? "" : filters.sort,
    filters.updatedFrom || filters.updatedTo,
    filters.minSteps,
    filters.maxSteps,
    filters.hasTags,
    filters.timeout,
    filters.createdFrom || filters.createdTo,
    filters.minVersion,
    filters.maxVersion,
    filters.hasDescription,
    filters.minTags,
    filters.maxTags,
    filters.minModules,
    filters.maxModules,
    filters.minTimeoutSec,
    filters.maxTimeoutSec,
  ].filter(Boolean).length;
}

// 📌 並び順だけの変更は絞り込みではない（全件取得として扱う）。
export function hasRecipeListFilters(filters: RecipeListFilters): boolean {
  return activeRecipeListFilterCount({ ...filters, sort: "pinned" }) > 0;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function recipeListFilterError(
  filters: RecipeListFilters,
):
  | "period"
  | "steps"
  | "created-period"
  | "version"
  | "tags"
  | "modules"
  | "timeout-range"
  | "module"
  | "tag"
  | "pinned"
  | "has-tags"
  | "timeout-setting"
  | null {
  if (
    filters.updatedFrom &&
    filters.updatedTo &&
    filters.updatedFrom > filters.updatedTo
  )
    return "period";
  const min = Number(filters.minSteps);
  const max = Number(filters.maxSteps);
  if (
    filters.minSteps !== "" &&
    filters.maxSteps !== "" &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "steps";
  if (
    filters.createdFrom &&
    filters.createdTo &&
    filters.createdFrom > filters.createdTo
  )
    return "created-period";
  const minVersion = Number(filters.minVersion);
  const maxVersion = Number(filters.maxVersion);
  if (
    filters.minVersion !== "" &&
    filters.maxVersion !== "" &&
    Number.isFinite(minVersion) &&
    Number.isFinite(maxVersion) &&
    minVersion > maxVersion
  )
    return "version";
  // 🚫 使用モジュールと除外モジュール、タグと除外タグの重なりは矛盾する。
  if (filters.moduleId && filters.moduleId === filters.excludeModuleId)
    return "module";
  const excludedTags = new Set(
    filters.excludeTags.map((tag) => tag.toLowerCase()),
  );
  if (filters.tags.some((tag) => excludedTags.has(tag.toLowerCase())))
    return "tag";
  if (filters.pinnedOnly && filters.unpinnedOnly) return "pinned";
  const rangeError = (minText: string, maxText: string) => {
    const minValue = Number(minText);
    const maxValue = Number(maxText);
    return (
      minText !== "" &&
      maxText !== "" &&
      Number.isFinite(minValue) &&
      Number.isFinite(maxValue) &&
      minValue > maxValue
    );
  };
  if (rangeError(filters.minTags, filters.maxTags)) return "tags";
  if (rangeError(filters.minModules, filters.maxModules)) return "modules";
  if (rangeError(filters.minTimeoutSec, filters.maxTimeoutSec))
    return "timeout-range";
  // 🏷️ タグなしとタグ要求、タグありとタグ数 0 は矛盾する。
  if (
    (filters.hasTags === "false" &&
      (filters.tags.length > 0 || Number(filters.minTags) > 0)) ||
    (filters.hasTags === "true" && filters.maxTags === "0")
  )
    return "has-tags";
  // ⏱️ 無制限・サーバー既定とタイムアウト値の範囲は矛盾する。
  if (
    (filters.timeout === "unlimited" || filters.timeout === "default") &&
    (filters.minTimeoutSec !== "" || filters.maxTimeoutSec !== "")
  )
    return "timeout-setting";
  return null;
}

// 📤 レシピ一覧 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function recipeListParams(
  filters: RecipeListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  for (const tag of filters.tags) params.append("tag", tag);
  for (const tag of filters.excludeTags) params.append("excludeTag", tag);
  if (filters.pinnedOnly) params.set("pinned", "true");
  else if (filters.unpinnedOnly) params.set("pinned", "false");
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
  if (filters.excludeModuleId)
    params.set("excludeModuleId", filters.excludeModuleId);
  if (filters.sort !== "pinned") params.set("sort", filters.sort);
  if (filters.updatedFrom)
    params.set(
      "updatedFrom",
      new Date(`${filters.updatedFrom}T00:00:00`).toISOString(),
    );
  if (filters.updatedTo)
    params.set(
      "updatedTo",
      new Date(`${filters.updatedTo}T23:59:59`).toISOString(),
    );
  if (filters.minSteps) params.set("minSteps", filters.minSteps);
  if (filters.maxSteps) params.set("maxSteps", filters.maxSteps);
  if (filters.hasTags) params.set("hasTags", filters.hasTags);
  if (filters.timeout) params.set("timeout", filters.timeout);
  if (filters.createdFrom)
    params.set(
      "createdFrom",
      new Date(`${filters.createdFrom}T00:00:00`).toISOString(),
    );
  if (filters.createdTo)
    params.set(
      "createdTo",
      new Date(`${filters.createdTo}T23:59:59`).toISOString(),
    );
  if (filters.minVersion) params.set("minVersion", filters.minVersion);
  if (filters.maxVersion) params.set("maxVersion", filters.maxVersion);
  if (filters.hasDescription)
    params.set("hasDescription", filters.hasDescription);
  if (filters.minTags) params.set("minTags", filters.minTags);
  if (filters.maxTags) params.set("maxTags", filters.maxTags);
  if (filters.minModules) params.set("minModules", filters.minModules);
  if (filters.maxModules) params.set("maxModules", filters.maxModules);
  // ⏱️ 画面では秒、API ではミリ秒で受ける。
  if (filters.minTimeoutSec)
    params.set(
      "minTimeoutMs",
      String(Math.round(Number(filters.minTimeoutSec) * 1000)),
    );
  if (filters.maxTimeoutSec)
    params.set(
      "maxTimeoutMs",
      String(Math.round(Number(filters.maxTimeoutSec) * 1000)),
    );
  return params;
}
