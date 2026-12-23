// 🧩 モジュール一覧の絞り込み条件
// 画面の入力をモジュール一覧 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。
// レジストリ（登録済みモジュール）とマーケットプレイス
// （同梱＋外部カタログ）で条件の形をそろえる。

export interface ModuleListFilters {
  query: string;
  category: string;
  sort: string;
  // 📌 レシピ編集中のモジュールだけに絞る（画面側だけで判定する）。
  inRecipeOnly: boolean;
}

export interface MarketplaceListFilters {
  query: string;
  category: string;
  tags: string[];
  source: string;
  available: string;
  sort: string;
}

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyModuleListFilters: ModuleListFilters = {
  query: "",
  category: "",
  sort: "registry",
  inRecipeOnly: false,
};

export const emptyMarketplaceListFilters: MarketplaceListFilters = {
  query: "",
  category: "",
  tags: [],
  source: "",
  available: "",
  sort: "catalog",
};

// 🔎 有効な条件の数。並び順だけの変更は絞り込みではない。
export function activeModuleListFilterCount(
  filters: ModuleListFilters,
): number {
  return [
    filters.query.trim(),
    filters.category,
    filters.inRecipeOnly ? "in-recipe" : "",
    filters.sort === "registry" ? "" : filters.sort,
  ].filter(Boolean).length;
}

export function activeMarketplaceListFilterCount(
  filters: MarketplaceListFilters,
): number {
  return [
    filters.query.trim(),
    filters.category,
    filters.tags.length > 0 ? "tags" : "",
    filters.source,
    filters.available,
    filters.sort === "catalog" ? "" : filters.sort,
  ].filter(Boolean).length;
}

// 📤 モジュール一覧 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。編集中だけの条件は画面側で扱う。
export function moduleListParams(
  filters: ModuleListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.category) params.set("category", filters.category);
  if (filters.sort !== "registry") params.set("sort", filters.sort);
  return params;
}

// 📤 マーケットプレイス API のクエリへ変換する。
export function marketplaceListParams(
  filters: MarketplaceListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.category) params.set("category", filters.category);
  for (const tag of filters.tags) params.append("tag", tag);
  if (filters.source) params.set("source", filters.source);
  if (filters.available) params.set("available", filters.available);
  if (filters.sort !== "catalog") params.set("sort", filters.sort);
  return params;
}
