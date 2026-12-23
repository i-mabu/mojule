// 📚 レシピ一覧の絞り込み条件
// 画面の入力をレシピ一覧 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。

export interface RecipeListFilters {
  query: string;
  tags: string[];
  pinnedOnly: boolean;
  moduleId: string;
  sort: string;
  updatedFrom: string;
  updatedTo: string;
  minSteps: string;
  maxSteps: string;
  hasTags: string;
  timeout: string;
}

export type RecipeListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyRecipeListFilters: RecipeListFilters = {
  query: "",
  tags: [],
  pinnedOnly: false,
  moduleId: "",
  sort: "pinned",
  updatedFrom: "",
  updatedTo: "",
  minSteps: "",
  maxSteps: "",
  hasTags: "",
  timeout: "",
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
    filters.tags.length > 0 ? "tags" : "",
    filters.pinnedOnly ? "pinned" : "",
    filters.moduleId,
    filters.sort === "pinned" ? "" : filters.sort,
    filters.updatedFrom || filters.updatedTo,
    filters.minSteps,
    filters.maxSteps,
    filters.hasTags,
    filters.timeout,
  ].filter(Boolean).length;
}

// 📌 並び順だけの変更は絞り込みではない（全件取得として扱う）。
export function hasRecipeListFilters(filters: RecipeListFilters): boolean {
  return activeRecipeListFilterCount({ ...filters, sort: "pinned" }) > 0;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function recipeListFilterError(
  filters: RecipeListFilters,
): "period" | "steps" | null {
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
  return null;
}

// 📤 レシピ一覧 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function recipeListParams(
  filters: RecipeListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  for (const tag of filters.tags) params.append("tag", tag);
  if (filters.pinnedOnly) params.set("pinned", "true");
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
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
  return params;
}
