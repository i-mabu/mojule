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
  // 🚫 除外ポート型（"" / text / json）。
  excludePortType: string;
  // 📌 必須入力ポートの有無（"" / true / false）。
  hasRequiredInput: string;
  // 🏷️ 版の完全一致と除外版。
  version: string;
  excludeVersion: string;
  // 🔌 入力／出力ポート型と除外（"" / text / json）。
  inputPortType: string;
  excludeInputPortType: string;
  outputPortType: string;
  excludeOutputPortType: string;
  minRequiredInputs: string;
  maxRequiredInputs: string;
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minPorts: string;
  maxPorts: string;
  minInputs: string;
  maxInputs: string;
  minOutputs: string;
  maxOutputs: string;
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
  excludeAuthor: string;
  license: string;
  excludeLicense: string;
  // 🏷️ タグの有無（"" / true / false）。
  hasTags: string;
  // 🏷️ 版の完全一致と除外版。
  version: string;
  excludeVersion: string;
  // 🚫 除外出所（"" / bundled / external）。
  excludeSource: string;
  // 🔗 対応モジュールへの対応付けの有無（"" / true / false）。
  hasModuleId: string;
  // 📌 必須入力ポートの有無（"" / true / false）。
  hasRequiredInput: string;
  minInputs: string;
  maxInputs: string;
  minOutputs: string;
  maxOutputs: string;
  minRequiredInputs: string;
  maxRequiredInputs: string;
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minTags: string;
  maxTags: string;
  minPorts: string;
  maxPorts: string;
  sort: string;
}

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyModuleListFilters: ModuleListFilters = {
  query: "",
  match: "all",
  category: "",
  excludeCategory: "",
  portType: "",
  excludePortType: "",
  hasRequiredInput: "",
  version: "",
  excludeVersion: "",
  inputPortType: "",
  excludeInputPortType: "",
  outputPortType: "",
  excludeOutputPortType: "",
  minRequiredInputs: "",
  maxRequiredInputs: "",
  minNameLength: "",
  maxNameLength: "",
  minDescriptionLength: "",
  maxDescriptionLength: "",
  minPorts: "",
  maxPorts: "",
  minInputs: "",
  maxInputs: "",
  minOutputs: "",
  maxOutputs: "",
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
  excludeAuthor: "",
  license: "",
  excludeLicense: "",
  hasTags: "",
  version: "",
  excludeVersion: "",
  excludeSource: "",
  hasModuleId: "",
  hasRequiredInput: "",
  minInputs: "",
  maxInputs: "",
  minOutputs: "",
  maxOutputs: "",
  minRequiredInputs: "",
  maxRequiredInputs: "",
  minNameLength: "",
  maxNameLength: "",
  minDescriptionLength: "",
  maxDescriptionLength: "",
  minTags: "",
  maxTags: "",
  minPorts: "",
  maxPorts: "",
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
    filters.excludePortType,
    filters.hasRequiredInput,
    filters.version,
    filters.excludeVersion,
    filters.inputPortType,
    filters.excludeInputPortType,
    filters.outputPortType,
    filters.excludeOutputPortType,
    filters.minRequiredInputs,
    filters.maxRequiredInputs,
    filters.minNameLength,
    filters.maxNameLength,
    filters.minDescriptionLength,
    filters.maxDescriptionLength,
    filters.minPorts,
    filters.maxPorts,
    filters.minInputs,
    filters.maxInputs,
    filters.minOutputs,
    filters.maxOutputs,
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
    filters.excludeAuthor,
    filters.license,
    filters.excludeLicense,
    filters.hasTags,
    filters.version,
    filters.excludeVersion,
    filters.excludeSource,
    filters.hasModuleId,
    filters.hasRequiredInput,
    filters.minInputs,
    filters.maxInputs,
    filters.minOutputs,
    filters.maxOutputs,
    filters.minRequiredInputs,
    filters.maxRequiredInputs,
    filters.minNameLength,
    filters.maxNameLength,
    filters.minDescriptionLength,
    filters.maxDescriptionLength,
    filters.minTags,
    filters.maxTags,
    filters.minPorts,
    filters.maxPorts,
    filters.sort === "catalog" ? "" : filters.sort,
  ].filter(Boolean).length;
}

// ⚠️ 逆転した範囲と条件・除外の重なりは送信前に画面で知らせる。
function rangeReversed(min: string, max: string): boolean {
  return (
    min !== "" &&
    max !== "" &&
    Number.isFinite(Number(min)) &&
    Number.isFinite(Number(max)) &&
    Number(min) > Number(max)
  );
}

export function moduleListFilterError(
  filters: ModuleListFilters,
): "ports" | "inputs" | "outputs" | "overlap" | null {
  if (rangeReversed(filters.minPorts, filters.maxPorts)) return "ports";
  if (rangeReversed(filters.minInputs, filters.maxInputs)) return "inputs";
  if (rangeReversed(filters.minOutputs, filters.maxOutputs))
    return "outputs";
  if (
    rangeReversed(filters.minRequiredInputs, filters.maxRequiredInputs) ||
    rangeReversed(filters.minNameLength, filters.maxNameLength) ||
    rangeReversed(
      filters.minDescriptionLength,
      filters.maxDescriptionLength,
    )
  )
    return "ports";
  if (
    (filters.category &&
      filters.excludeCategory &&
      filters.category === filters.excludeCategory) ||
    (filters.portType &&
      filters.excludePortType &&
      filters.portType === filters.excludePortType) ||
    (filters.version &&
      filters.excludeVersion &&
      filters.version === filters.excludeVersion) ||
    (filters.inputPortType &&
      filters.excludeInputPortType &&
      filters.inputPortType === filters.excludeInputPortType) ||
    (filters.outputPortType &&
      filters.excludeOutputPortType &&
      filters.outputPortType === filters.excludeOutputPortType) ||
    (filters.hasRequiredInput === "false" &&
      Number(filters.minRequiredInputs || 0) > 0) ||
    (filters.hasRequiredInput === "true" &&
      filters.maxRequiredInputs === "0")
  )
    return "overlap";
  return null;
}

export function marketplaceListFilterError(
  filters: MarketplaceListFilters,
): "tags" | "ports" | "overlap" | null {
  if (rangeReversed(filters.minTags, filters.maxTags)) return "tags";
  if (rangeReversed(filters.minPorts, filters.maxPorts)) return "ports";
  if (
    rangeReversed(filters.minInputs, filters.maxInputs) ||
    rangeReversed(filters.minOutputs, filters.maxOutputs) ||
    rangeReversed(filters.minRequiredInputs, filters.maxRequiredInputs) ||
    rangeReversed(filters.minNameLength, filters.maxNameLength) ||
    rangeReversed(
      filters.minDescriptionLength,
      filters.maxDescriptionLength,
    )
  )
    return "ports";
  const excluded = new Set(
    filters.excludeTags.map((tag) => tag.toLowerCase()),
  );
  if (
    (filters.category &&
      filters.excludeCategory &&
      filters.category === filters.excludeCategory) ||
    (filters.author &&
      filters.excludeAuthor &&
      filters.author === filters.excludeAuthor) ||
    (filters.license &&
      filters.excludeLicense &&
      filters.license === filters.excludeLicense) ||
    filters.tags.some((tag) => excluded.has(tag.toLowerCase())) ||
    (filters.hasTags === "false" &&
      (filters.tags.length > 0 || Number(filters.minTags || 0) > 0)) ||
    (filters.hasTags === "true" && filters.maxTags === "0") ||
    (filters.version &&
      filters.excludeVersion &&
      filters.version === filters.excludeVersion) ||
    (filters.source &&
      filters.excludeSource &&
      filters.source === filters.excludeSource) ||
    (filters.hasRequiredInput === "false" &&
      Number(filters.minRequiredInputs || 0) > 0) ||
    (filters.hasRequiredInput === "true" &&
      filters.maxRequiredInputs === "0")
  )
    return "overlap";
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
  if (filters.excludePortType)
    params.set("excludePortType", filters.excludePortType);
  if (filters.hasRequiredInput)
    params.set("hasRequiredInput", filters.hasRequiredInput);
  if (filters.version) params.set("version", filters.version);
  if (filters.excludeVersion)
    params.set("excludeVersion", filters.excludeVersion);
  if (filters.inputPortType)
    params.set("inputPortType", filters.inputPortType);
  if (filters.excludeInputPortType)
    params.set("excludeInputPortType", filters.excludeInputPortType);
  if (filters.outputPortType)
    params.set("outputPortType", filters.outputPortType);
  if (filters.excludeOutputPortType)
    params.set("excludeOutputPortType", filters.excludeOutputPortType);
  if (filters.minRequiredInputs !== "")
    params.set("minRequiredInputs", filters.minRequiredInputs);
  if (filters.maxRequiredInputs !== "")
    params.set("maxRequiredInputs", filters.maxRequiredInputs);
  if (filters.minNameLength !== "")
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength !== "")
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.minDescriptionLength !== "")
    params.set("minDescriptionLength", filters.minDescriptionLength);
  if (filters.maxDescriptionLength !== "")
    params.set("maxDescriptionLength", filters.maxDescriptionLength);
  if (filters.minPorts !== "") params.set("minPorts", filters.minPorts);
  if (filters.maxPorts !== "") params.set("maxPorts", filters.maxPorts);
  if (filters.minInputs !== "") params.set("minInputs", filters.minInputs);
  if (filters.maxInputs !== "") params.set("maxInputs", filters.maxInputs);
  if (filters.minOutputs !== "")
    params.set("minOutputs", filters.minOutputs);
  if (filters.maxOutputs !== "")
    params.set("maxOutputs", filters.maxOutputs);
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
  if (filters.excludeAuthor)
    params.set("excludeAuthor", filters.excludeAuthor);
  if (filters.license) params.set("license", filters.license);
  if (filters.excludeLicense)
    params.set("excludeLicense", filters.excludeLicense);
  if (filters.hasTags) params.set("hasTags", filters.hasTags);
  if (filters.version) params.set("version", filters.version);
  if (filters.excludeVersion)
    params.set("excludeVersion", filters.excludeVersion);
  if (filters.excludeSource)
    params.set("excludeSource", filters.excludeSource);
  if (filters.hasModuleId) params.set("hasModuleId", filters.hasModuleId);
  if (filters.hasRequiredInput)
    params.set("hasRequiredInput", filters.hasRequiredInput);
  if (filters.minInputs !== "") params.set("minInputs", filters.minInputs);
  if (filters.maxInputs !== "") params.set("maxInputs", filters.maxInputs);
  if (filters.minOutputs !== "")
    params.set("minOutputs", filters.minOutputs);
  if (filters.maxOutputs !== "")
    params.set("maxOutputs", filters.maxOutputs);
  if (filters.minRequiredInputs !== "")
    params.set("minRequiredInputs", filters.minRequiredInputs);
  if (filters.maxRequiredInputs !== "")
    params.set("maxRequiredInputs", filters.maxRequiredInputs);
  if (filters.minNameLength !== "")
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength !== "")
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.minDescriptionLength !== "")
    params.set("minDescriptionLength", filters.minDescriptionLength);
  if (filters.maxDescriptionLength !== "")
    params.set("maxDescriptionLength", filters.maxDescriptionLength);
  if (filters.minTags !== "") params.set("minTags", filters.minTags);
  if (filters.maxTags !== "") params.set("maxTags", filters.maxTags);
  if (filters.minPorts !== "") params.set("minPorts", filters.minPorts);
  if (filters.maxPorts !== "") params.set("maxPorts", filters.maxPorts);
  if (filters.sort !== "catalog") params.set("sort", filters.sort);
  return params;
}
