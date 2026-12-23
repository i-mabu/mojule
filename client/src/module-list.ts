// 🧩 モジュール一覧の絞り込み条件
// 画面の入力をモジュール一覧 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。
// レジストリ（登録済みモジュール）とマーケットプレイス
// （同梱＋外部カタログ）で条件の形をそろえる。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface ModuleListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / description / id / category / port）。
  match: string;
  category: string;
  excludeCategory: string;
  // 🔌 ポート型（"" / text / json）。
  portType: string;
  // 📌 必須入力ポートの有無（"" / true / false）。
  hasRequiredInput: string;
  minPorts: string;
  maxPorts: string;
  sort: string;
  // 📌 レシピ編集中のモジュールだけに絞る（画面側だけで判定する）。
  inRecipeOnly: boolean;
}

export interface MarketplaceListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / description / id / category / tag / author）。
  match: string;
  category: string;
  excludeCategory: string;
  tags: string[];
  excludeTags: string[];
  source: string;
  available: string;
  author: string;
  // 🏷️ タグの有無（"" / true / false）。
  hasTags: string;
  sort: string;
}

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyModuleListFilters: ModuleListFilters = {
  query: "",
  match: "all",
  category: "",
  excludeCategory: "",
  portType: "",
  hasRequiredInput: "",
  minPorts: "",
  maxPorts: "",
  sort: "registry",
  inRecipeOnly: false,
};

export const emptyMarketplaceListFilters: MarketplaceListFilters = {
  query: "",
  match: "all",
  category: "",
  excludeCategory: "",
  tags: [],
  excludeTags: [],
  source: "",
  available: "",
  author: "",
  hasTags: "",
  sort: "catalog",
};

// 🔎 有効な条件の数。並び順だけの変更は絞り込みではない。
export function activeModuleListFilterCount(
  filters: ModuleListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.category,
    filters.excludeCategory,
    filters.portType,
    filters.hasRequiredInput,
    filters.minPorts,
    filters.maxPorts,
    filters.inRecipeOnly ? "in-recipe" : "",
    filters.sort === "registry" ? "" : filters.sort,
  ].filter(Boolean).length;
}

export function activeMarketplaceListFilterCount(
  filters: MarketplaceListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.category,
    filters.excludeCategory,
    filters.tags.length > 0 ? "tags" : "",
    filters.excludeTags.length > 0 ? "excludeTags" : "",
    filters.source,
    filters.available,
    filters.author,
    filters.hasTags,
    filters.sort === "catalog" ? "" : filters.sort,
  ].filter(Boolean).length;
}

// ⚠️ 逆転したポート総数の範囲は送信前に画面で知らせる。
export function moduleListFilterError(
  filters: ModuleListFilters,
): "ports" | null {
  const min = Number(filters.minPorts);
  const max = Number(filters.maxPorts);
  if (
    filters.minPorts !== "" &&
    filters.maxPorts !== "" &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "ports";
  return null;
}

// 📤 モジュール一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。編集中だけの条件は画面側で扱う。
export function moduleListParams(
  filters: ModuleListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.portType) params.set("portType", filters.portType);
  if (filters.hasRequiredInput)
    params.set("hasRequiredInput", filters.hasRequiredInput);
  if (filters.minPorts !== "") params.set("minPorts", filters.minPorts);
  if (filters.maxPorts !== "") params.set("maxPorts", filters.maxPorts);
  if (filters.sort !== "registry") params.set("sort", filters.sort);
  return params;
}

// 📤 マーケットプレイス API のクエリへ変換する。
export function marketplaceListParams(
  filters: MarketplaceListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  for (const tag of filters.tags) params.append("tag", tag);
  for (const tag of filters.excludeTags) params.append("excludeTag", tag);
  if (filters.source) params.set("source", filters.source);
  if (filters.available) params.set("available", filters.available);
  if (filters.author) params.set("author", filters.author);
  if (filters.hasTags) params.set("hasTags", filters.hasTags);
  if (filters.sort !== "catalog") params.set("sort", filters.sort);
  return params;
}
