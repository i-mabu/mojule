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
  // 🧩 複合区分（必須入力の有無×JSON ポートの有無）と除外。
  profile: string;
  excludeProfile: string;
  minIdLength: string;
  maxIdLength: string;
  minLongestPortNameLength: string;
  maxLongestPortNameLength: string;
  minOptionalInputs: string;
  maxOptionalInputs: string;
  minTextPorts: string;
  maxTextPorts: string;
  minJsonPorts: string;
  maxJsonPorts: string;
  // 🧩 入出力の形区分と除外。
  shape: string;
  excludeShape: string;
  minTotalPortNameLength: string;
  maxTotalPortNameLength: string;
  minTotalPortDescriptionLength: string;
  maxTotalPortDescriptionLength: string;
  minLongestPortDescriptionLength: string;
  maxLongestPortDescriptionLength: string;
  // 🧩 詳細区分と除外、名前・説明・ID の合計／最長項目の文字数範囲。
  detailCategory: string;
  excludeDetailCategory: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  // 🧩 拡張区分と除外、ID区分数と除外、最短項目の文字数範囲。
  extendedCategory: string;
  excludeExtendedCategory: string;
  idSegments: string;
  excludeIdSegments: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 全区分と除外、IDの最初／最後の区分の文字数と除外、文字数差の範囲。
  fullCategory: string;
  excludeFullCategory: string;
  idFirstSegmentLength: string;
  excludeIdFirstSegmentLength: string;
  idLastSegmentLength: string;
  excludeIdLastSegmentLength: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 完全区分と除外、カテゴリ・版の文字数と除外、中央値項目と単語数の範囲。
  completeCategory: string;
  excludeCompleteCategory: string;
  categoryLength: string;
  excludeCategoryLength: string;
  versionLength: string;
  excludeVersionLength: string;
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  minDescriptionWords: string;
  maxDescriptionWords: string;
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
  // 🧩 複合区分（出所×追加可否）と除外。
  profile: string;
  excludeProfile: string;
  minIdLength: string;
  maxIdLength: string;
  minAuthorLength: string;
  maxAuthorLength: string;
  minLongestTagLength: string;
  maxLongestTagLength: string;
  minOptionalInputs: string;
  maxOptionalInputs: string;
  minTextPorts: string;
  maxTextPorts: string;
  minJsonPorts: string;
  maxJsonPorts: string;
  // 🧩 入出力の形区分と除外。
  shape: string;
  excludeShape: string;
  minTotalPortNameLength: string;
  maxTotalPortNameLength: string;
  minTotalPortDescriptionLength: string;
  maxTotalPortDescriptionLength: string;
  minLongestPortDescriptionLength: string;
  maxLongestPortDescriptionLength: string;
  // 🧩 詳細区分と除外、名前・説明・ID の合計／最長項目の文字数範囲。
  detailCategory: string;
  excludeDetailCategory: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  // 🧩 拡張区分と除外、ID区分数と除外、最短項目の文字数範囲。
  extendedCategory: string;
  excludeExtendedCategory: string;
  idSegments: string;
  excludeIdSegments: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 全区分と除外、IDの最初／最後の区分の文字数と除外、文字数差の範囲。
  fullCategory: string;
  excludeFullCategory: string;
  idFirstSegmentLength: string;
  excludeIdFirstSegmentLength: string;
  idLastSegmentLength: string;
  excludeIdLastSegmentLength: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 完全区分と除外、カテゴリ・版の文字数と除外、中央値項目と単語数の範囲。
  completeCategory: string;
  excludeCompleteCategory: string;
  categoryLength: string;
  excludeCategoryLength: string;
  versionLength: string;
  excludeVersionLength: string;
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  minDescriptionWords: string;
  maxDescriptionWords: string;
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
  profile: "",
  excludeProfile: "",
  minIdLength: "",
  maxIdLength: "",
  minLongestPortNameLength: "",
  maxLongestPortNameLength: "",
  minOptionalInputs: "",
  maxOptionalInputs: "",
  minTextPorts: "",
  maxTextPorts: "",
  minJsonPorts: "",
  maxJsonPorts: "",
  shape: "",
  excludeShape: "",
  minTotalPortNameLength: "",
  maxTotalPortNameLength: "",
  minTotalPortDescriptionLength: "",
  maxTotalPortDescriptionLength: "",
  minLongestPortDescriptionLength: "",
  maxLongestPortDescriptionLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  idSegments: "",
  excludeIdSegments: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  idFirstSegmentLength: "",
  excludeIdFirstSegmentLength: "",
  idLastSegmentLength: "",
  excludeIdLastSegmentLength: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  categoryLength: "",
  excludeCategoryLength: "",
  versionLength: "",
  excludeVersionLength: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  minDescriptionWords: "",
  maxDescriptionWords: "",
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
  profile: "",
  excludeProfile: "",
  minIdLength: "",
  maxIdLength: "",
  minAuthorLength: "",
  maxAuthorLength: "",
  minLongestTagLength: "",
  maxLongestTagLength: "",
  minOptionalInputs: "",
  maxOptionalInputs: "",
  minTextPorts: "",
  maxTextPorts: "",
  minJsonPorts: "",
  maxJsonPorts: "",
  shape: "",
  excludeShape: "",
  minTotalPortNameLength: "",
  maxTotalPortNameLength: "",
  minTotalPortDescriptionLength: "",
  maxTotalPortDescriptionLength: "",
  minLongestPortDescriptionLength: "",
  maxLongestPortDescriptionLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  idSegments: "",
  excludeIdSegments: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  idFirstSegmentLength: "",
  excludeIdFirstSegmentLength: "",
  idLastSegmentLength: "",
  excludeIdLastSegmentLength: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  categoryLength: "",
  excludeCategoryLength: "",
  versionLength: "",
  excludeVersionLength: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  minDescriptionWords: "",
  maxDescriptionWords: "",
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
    filters.profile,
    filters.excludeProfile,
    filters.minIdLength,
    filters.maxIdLength,
    filters.minLongestPortNameLength,
    filters.maxLongestPortNameLength,
    filters.minOptionalInputs,
    filters.maxOptionalInputs,
    filters.minTextPorts,
    filters.maxTextPorts,
    filters.minJsonPorts,
    filters.maxJsonPorts,
    filters.shape,
    filters.excludeShape,
    filters.minTotalPortNameLength,
    filters.maxTotalPortNameLength,
    filters.minTotalPortDescriptionLength,
    filters.maxTotalPortDescriptionLength,
    filters.minLongestPortDescriptionLength,
    filters.maxLongestPortDescriptionLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.minTotalLength,
    filters.maxTotalLength,
    filters.minLongestLength,
    filters.maxLongestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.idSegments,
    filters.excludeIdSegments,
    filters.minShortestLength,
    filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.idFirstSegmentLength,
    filters.excludeIdFirstSegmentLength,
    filters.idLastSegmentLength,
    filters.excludeIdLastSegmentLength,
    filters.minLengthSpread,
    filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.categoryLength,
    filters.excludeCategoryLength,
    filters.versionLength,
    filters.excludeVersionLength,
    filters.minMedianLength,
    filters.maxMedianLength,
    filters.minNameWords,
    filters.maxNameWords,
    filters.minDescriptionWords,
    filters.maxDescriptionWords,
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
    filters.profile,
    filters.excludeProfile,
    filters.minIdLength,
    filters.maxIdLength,
    filters.minAuthorLength,
    filters.maxAuthorLength,
    filters.minLongestTagLength,
    filters.maxLongestTagLength,
    filters.minOptionalInputs,
    filters.maxOptionalInputs,
    filters.minTextPorts,
    filters.maxTextPorts,
    filters.minJsonPorts,
    filters.maxJsonPorts,
    filters.shape,
    filters.excludeShape,
    filters.minTotalPortNameLength,
    filters.maxTotalPortNameLength,
    filters.minTotalPortDescriptionLength,
    filters.maxTotalPortDescriptionLength,
    filters.minLongestPortDescriptionLength,
    filters.maxLongestPortDescriptionLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.minTotalLength,
    filters.maxTotalLength,
    filters.minLongestLength,
    filters.maxLongestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.idSegments,
    filters.excludeIdSegments,
    filters.minShortestLength,
    filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.idFirstSegmentLength,
    filters.excludeIdFirstSegmentLength,
    filters.idLastSegmentLength,
    filters.excludeIdLastSegmentLength,
    filters.minLengthSpread,
    filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.categoryLength,
    filters.excludeCategoryLength,
    filters.versionLength,
    filters.excludeVersionLength,
    filters.minMedianLength,
    filters.maxMedianLength,
    filters.minNameWords,
    filters.maxNameWords,
    filters.minDescriptionWords,
    filters.maxDescriptionWords,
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

// 🧩 入出力の形区分と入力／出力／ポート総数などの条件の矛盾を判定する。
function shapeFilterConflicts(filters: {
  shape: string;
  minInputs: string;
  maxInputs: string;
  minOutputs: string;
  maxOutputs: string;
  minPorts: string;
  maxPorts: string;
  minRequiredInputs: string;
  minOptionalInputs: string;
  hasRequiredInput: string;
  inputPortType?: string;
  outputPortType?: string;
  minTotalPortNameLength: string;
  minTotalPortDescriptionLength: string;
  minLongestPortDescriptionLength: string;
}): boolean {
  if (!filters.shape) return false;
  const [input, output] = filters.shape.split("-");
  const bucket = (kind: string, min: string, max: string) =>
    (kind === "none" && Number(min || 0) > 0) ||
    (kind === "single" && (Number(min || 0) > 1 || max === "0")) ||
    (kind === "multi" && max !== "" && Number(max) < 2);
  const minTotal =
    (input === "multi" ? 2 : input === "single" ? 1 : 0) +
    (output === "multi" ? 2 : output === "single" ? 1 : 0);
  const maxTotal =
    input === "multi" || output === "multi"
      ? undefined
      : (input === "single" ? 1 : 0) + (output === "single" ? 1 : 0);
  return (
    bucket(input, filters.minInputs, filters.maxInputs) ||
    bucket(output, filters.minOutputs, filters.maxOutputs) ||
    (filters.maxPorts !== "" && Number(filters.maxPorts) < minTotal) ||
    (maxTotal !== undefined && Number(filters.minPorts || 0) > maxTotal) ||
    (input === "none" &&
      (Number(filters.minRequiredInputs || 0) > 0 ||
        Number(filters.minOptionalInputs || 0) > 0 ||
        filters.hasRequiredInput === "true" ||
        Boolean(filters.inputPortType))) ||
    (input === "single" &&
      (Number(filters.minRequiredInputs || 0) > 1 ||
        Number(filters.minOptionalInputs || 0) > 1)) ||
    (output === "none" && Boolean(filters.outputPortType)) ||
    (filters.shape === "none-none" &&
      (Number(filters.minTotalPortNameLength || 0) > 0 ||
        Number(filters.minTotalPortDescriptionLength || 0) > 0 ||
        Number(filters.minLongestPortDescriptionLength || 0) > 0))
  );
}

// 🔤 名前・説明・ID の合計／最長項目と個別の文字数範囲の矛盾を判定する。
function totalLongestFilterConflicts(filters: {
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minIdLength: string;
  maxIdLength: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
}): boolean {
  const num = (value: string) => (value === "" ? undefined : Number(value));
  const mins = [
    num(filters.minNameLength),
    num(filters.minDescriptionLength),
    num(filters.minIdLength),
  ];
  const maxes = [
    num(filters.maxNameLength),
    num(filters.maxDescriptionLength),
    num(filters.maxIdLength),
  ];
  const minTotal = num(filters.minTotalLength);
  const maxTotal = num(filters.maxTotalLength);
  const minLongest = num(filters.minLongestLength);
  const maxLongest = num(filters.maxLongestLength);
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const allMaxes = maxes.every((value) => value !== undefined);
  return (
    (maxTotal !== undefined && sumMins > maxTotal) ||
    (minTotal !== undefined &&
      allMaxes &&
      minTotal > maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (maxLongest !== undefined &&
      mins.some((value) => value !== undefined && value > maxLongest)) ||
    (minLongest !== undefined &&
      allMaxes &&
      minLongest > Math.max(...maxes.map((v) => v ?? 0))) ||
    (minLongest !== undefined &&
      maxTotal !== undefined &&
      minLongest > maxTotal) ||
    (minTotal !== undefined &&
      maxLongest !== undefined &&
      minTotal > maxLongest * 3)
  );
}

// 🧩 モジュールの詳細区分と必須入力・複合区分・ポート型・ポート数の矛盾。
function moduleDetailFilterConflicts(
  filters: ModuleListFilters,
): boolean {
  if (!filters.detailCategory) return false;
  const [required, json, text] = filters.detailCategory.split("-");
  const profile = filters.profile ? filters.profile.split("-") : undefined;
  const present = (json === "json" ? 1 : 0) + (text === "text" ? 1 : 0);
  return (
    filters.detailCategory === filters.excludeDetailCategory ||
    (required === "required" &&
      (filters.hasRequiredInput === "false" ||
        filters.maxRequiredInputs === "0")) ||
    (required === "optional" &&
      (filters.hasRequiredInput === "true" ||
        Number(filters.minRequiredInputs || 0) > 0)) ||
    (profile !== undefined &&
      (profile[0] !== required ||
        (profile[1] === "json" && json !== "json") ||
        (profile[1] === "text" && json === "json"))) ||
    (json === "json" &&
      (filters.excludePortType === "json" ||
        filters.maxJsonPorts === "0")) ||
    (json === "nojson" &&
      (filters.portType === "json" ||
        Number(filters.minJsonPorts || 0) > 0 ||
        filters.inputPortType === "json" ||
        filters.outputPortType === "json")) ||
    (text === "text" &&
      (filters.excludePortType === "text" ||
        filters.maxTextPorts === "0")) ||
    (text === "notext" &&
      (filters.portType === "text" ||
        Number(filters.minTextPorts || 0) > 0 ||
        filters.inputPortType === "text" ||
        filters.outputPortType === "text")) ||
    (filters.maxPorts !== "" && Number(filters.maxPorts) < present) ||
    (present === 0 &&
      (Number(filters.minPorts || 0) > 0 ||
        Number(filters.minInputs || 0) > 0 ||
        Number(filters.minOutputs || 0) > 0 ||
        Boolean(filters.portType) ||
        Boolean(filters.inputPortType) ||
        Boolean(filters.outputPortType) ||
        Number(filters.minTotalPortNameLength || 0) > 0 ||
        Number(filters.minTotalPortDescriptionLength || 0) > 0 ||
        Number(filters.minLongestPortDescriptionLength || 0) > 0)) ||
    (filters.shape === "none-none" && present > 0) ||
    (filters.shape.startsWith("none-") && required === "required")
  );
}

// 🧩 マーケットプレイスの詳細区分と出所・追加可否・複合区分・タグの矛盾。
function marketplaceDetailFilterConflicts(
  filters: MarketplaceListFilters,
): boolean {
  if (!filters.detailCategory) return false;
  const [source, available, tagged] = filters.detailCategory.split("-");
  const profile = filters.profile ? filters.profile.split("-") : undefined;
  return (
    filters.detailCategory === filters.excludeDetailCategory ||
    (Boolean(filters.source) && filters.source !== source) ||
    filters.excludeSource === source ||
    (Boolean(filters.available) &&
      filters.available !==
        (available === "available" ? "true" : "false")) ||
    (profile !== undefined &&
      (profile[0] !== source || profile[1] !== available)) ||
    (tagged === "tagged" &&
      (filters.hasTags === "false" ||
        filters.maxTags === "0" ||
        filters.maxLongestTagLength === "0")) ||
    (tagged === "untagged" &&
      (filters.hasTags === "true" ||
        Number(filters.minTags || 0) > 0 ||
        filters.tags.length > 0 ||
        Number(filters.minLongestTagLength || 0) > 0))
  );
}


// 🔤 最短項目と個別・合計・最長の文字数範囲の矛盾を判定する。
function shortestLengthFilterConflicts(filters: {
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minIdLength: string;
  maxIdLength: string;
  maxTotalLength: string;
  maxLongestLength: string;
  minShortestLength: string;
  maxShortestLength: string;
}): boolean {
  const num = (value: string) => (value === "" ? undefined : Number(value));
  const mins = [num(filters.minNameLength), num(filters.minDescriptionLength), num(filters.minIdLength)];
  const maxes = [num(filters.maxNameLength), num(filters.maxDescriptionLength), num(filters.maxIdLength)];
  const minShortest = num(filters.minShortestLength);
  const maxShortest = num(filters.maxShortestLength);
  return (
    rangeReversed(filters.minShortestLength, filters.maxShortestLength) ||
    (maxShortest !== undefined &&
      mins.every((value) => value !== undefined) &&
      Math.min(...mins.map((value) => value ?? 0)) > maxShortest) ||
    (minShortest !== undefined &&
      maxes.some((value) => value !== undefined && minShortest > value)) ||
    (minShortest !== undefined &&
      filters.maxTotalLength !== "" &&
      minShortest * 3 > Number(filters.maxTotalLength)) ||
    (minShortest !== undefined &&
      filters.maxLongestLength !== "" &&
      minShortest > Number(filters.maxLongestLength))
  );
}
function idSegmentsFilterConflicts(filters: {
  idSegments: string;
  excludeIdSegments: string;
  maxIdLength: string;
}): boolean {
  return (
    (filters.idSegments !== "" &&
      filters.idSegments === filters.excludeIdSegments) ||
    (filters.idSegments !== "" &&
      filters.maxIdLength !== "" &&
      Number(filters.maxIdLength) < Number(filters.idSegments) * 2 - 1)
  );
}
// 🧩 モジュールの拡張区分と詳細区分・説明の有無の矛盾。
function moduleExtendedFilterConflicts(filters: ModuleListFilters): boolean {
  const excluded = filters.excludeExtendedCategory;
  const excludedDetail = excluded.replace(/-(described|plain)$/, "");
  if (
    excluded &&
    filters.detailCategory === excludedDetail &&
    (excluded.endsWith("-described")
      ? Number(filters.minDescriptionLength || 0) > 0
      : filters.maxDescriptionLength === "0")
  )
    return true;
  if (!filters.extendedCategory) return false;
  const detail = filters.extendedCategory.replace(/-(described|plain)$/, "");
  const described = filters.extendedCategory.endsWith("-described");
  return (
    filters.extendedCategory === filters.excludeExtendedCategory ||
    (filters.detailCategory !== "" && filters.detailCategory !== detail) ||
    filters.excludeDetailCategory === detail ||
    moduleDetailFilterConflicts({ ...filters, detailCategory: detail }) ||
    (described &&
      (filters.maxDescriptionLength === "0" ||
        filters.maxDescriptionWords === "0")) ||
    (!described &&
      (Number(filters.minDescriptionLength || 0) > 0 ||
        Number(filters.minShortestLength || 0) > 0 ||
        Number(filters.minDescriptionWords || 0) > 0))
  );
}
// 🧩 マーケットプレイスの拡張区分と詳細区分・対応付けの有無の矛盾。
function marketplaceExtendedFilterConflicts(
  filters: MarketplaceListFilters,
): boolean {
  const excluded = filters.excludeExtendedCategory;
  const excludedDetail = excluded.replace(/-(linked|unlinked)$/, "");
  if (
    excluded &&
    filters.detailCategory === excludedDetail &&
    filters.hasModuleId !== "" &&
    (filters.hasModuleId === "true") === excluded.endsWith("-linked")
  )
    return true;
  if (!filters.extendedCategory) return false;
  const detail = filters.extendedCategory.replace(/-(linked|unlinked)$/, "");
  const linked = filters.extendedCategory.endsWith("-linked");
  return (
    filters.extendedCategory === filters.excludeExtendedCategory ||
    (filters.detailCategory !== "" && filters.detailCategory !== detail) ||
    filters.excludeDetailCategory === detail ||
    marketplaceDetailFilterConflicts({ ...filters, detailCategory: detail }) ||
    (filters.hasModuleId !== "" &&
      (filters.hasModuleId === "true") !== linked)
  );
}

// 🔤 文字数差（最長−最短）と個別・合計・最長・最短の矛盾を判定する。
function lengthSpreadFilterConflicts(filters: {
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minIdLength: string;
  maxIdLength: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  minLengthSpread: string;
  maxLengthSpread: string;
}): boolean {
  const num = (value: string) => (value === "" ? undefined : Number(value));
  const mins = [num(filters.minNameLength), num(filters.minDescriptionLength), num(filters.minIdLength)];
  const maxes = [num(filters.maxNameLength), num(filters.maxDescriptionLength), num(filters.maxIdLength)];
  const minSpread = num(filters.minLengthSpread);
  const maxSpread = num(filters.maxLengthSpread);
  const minTotal = num(filters.minTotalLength);
  const maxTotal = num(filters.maxTotalLength);
  const minLongest = num(filters.minLongestLength);
  const maxLongest = num(filters.maxLongestLength);
  const minShortest = num(filters.minShortestLength);
  const maxShortest = num(filters.maxShortestLength);
  return (
    rangeReversed(filters.minLengthSpread, filters.maxLengthSpread) ||
    (minSpread !== undefined &&
      maxLongest !== undefined &&
      minSpread > maxLongest) ||
    (minSpread !== undefined &&
      maxTotal !== undefined &&
      minSpread > maxTotal) ||
    (minSpread !== undefined &&
      maxes.every((value) => value !== undefined) &&
      minSpread > Math.max(...maxes.map((v) => v ?? 0))) ||
    (minSpread !== undefined &&
      maxLongest !== undefined &&
      minShortest !== undefined &&
      minSpread > maxLongest - minShortest) ||
    (minSpread !== undefined &&
      maxTotal !== undefined &&
      minShortest !== undefined &&
      minSpread + minShortest * 3 > maxTotal) ||
    (minSpread !== undefined &&
      maxLongest !== undefined &&
      minTotal !== undefined &&
      minSpread + minTotal > maxLongest * 3) ||
    (maxSpread !== undefined &&
      minLongest !== undefined &&
      maxShortest !== undefined &&
      maxSpread < minLongest - maxShortest) ||
    (maxSpread !== undefined &&
      mins.some(
        (min, index) =>
          min !== undefined &&
          maxes.some(
            (max, other) =>
              index !== other && max !== undefined && min - max > maxSpread,
          ),
      )) ||
    (maxSpread !== undefined &&
      minTotal !== undefined &&
      maxShortest !== undefined &&
      maxSpread * 2 + maxShortest * 3 < minTotal) ||
    (maxSpread !== undefined &&
      minLongest !== undefined &&
      maxTotal !== undefined &&
      maxSpread * 2 + maxTotal < minLongest * 3)
  );
}
// 🔢 IDの最初／最後の区分の文字数と区分数・ID文字数の矛盾を判定する。
function idSegmentLengthFilterConflicts(filters: {
  idSegments: string;
  minIdLength: string;
  maxIdLength: string;
  idFirstSegmentLength: string;
  excludeIdFirstSegmentLength: string;
  idLastSegmentLength: string;
  excludeIdLastSegmentLength: string;
}): boolean {
  const num = (value: string) => (value === "" ? undefined : Number(value));
  const first = num(filters.idFirstSegmentLength);
  const last = num(filters.idLastSegmentLength);
  const segments = num(filters.idSegments);
  const single = segments === 1;
  const minIdFromSegments =
    first !== undefined && last !== undefined
      ? single
        ? first
        : first + last + 1 + Math.max(0, (segments ?? 2) - 2) * 2
      : first !== undefined || last !== undefined
        ? (first ?? last ?? 0) + Math.max(0, (segments ?? 1) - 1) * 2
        : undefined;
  const maxId = num(filters.maxIdLength);
  const minId = num(filters.minIdLength);
  return (
    (first !== undefined &&
      filters.idFirstSegmentLength === filters.excludeIdFirstSegmentLength) ||
    (last !== undefined &&
      filters.idLastSegmentLength === filters.excludeIdLastSegmentLength) ||
    (single && first !== undefined && last !== undefined && first !== last) ||
    (single &&
      first !== undefined &&
      filters.idFirstSegmentLength === filters.excludeIdLastSegmentLength) ||
    (single &&
      last !== undefined &&
      filters.idLastSegmentLength === filters.excludeIdFirstSegmentLength) ||
    (maxId !== undefined &&
      minIdFromSegments !== undefined &&
      maxId < minIdFromSegments) ||
    (single && first !== undefined && minId !== undefined && minId > first) ||
    (single && last !== undefined && minId !== undefined && minId > last)
  );
}
// 🧩 全区分（拡張区分×名前の空白の有無）と既存条件の矛盾を判定する。
function moduleFullFilterConflicts(filters: ModuleListFilters): boolean {
  const excluded = filters.excludeFullCategory;
  const excludedExtended = excluded.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    filters.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    filters.maxNameLength === "0"
  )
    return true;
  if (!filters.fullCategory) return false;
  const extended = filters.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = filters.fullCategory.endsWith("-spaced");
  return (
    filters.fullCategory === filters.excludeFullCategory ||
    (filters.extendedCategory !== "" &&
      filters.extendedCategory !== extended) ||
    moduleExtendedFilterConflicts({
      ...filters,
      extendedCategory: extended,
    }) ||
    (spaced && filters.maxNameLength === "0") ||
    (!spaced && Number(filters.minNameWords || 0) >= 2)
  );
}
function marketplaceFullFilterConflicts(
  filters: MarketplaceListFilters,
): boolean {
  const excluded = filters.excludeFullCategory;
  const excludedExtended = excluded.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    filters.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    filters.maxNameLength === "0"
  )
    return true;
  if (!filters.fullCategory) return false;
  const extended = filters.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = filters.fullCategory.endsWith("-spaced");
  return (
    filters.fullCategory === filters.excludeFullCategory ||
    (filters.extendedCategory !== "" &&
      filters.extendedCategory !== extended) ||
    marketplaceExtendedFilterConflicts({
      ...filters,
      extendedCategory: extended,
    }) ||
    (spaced && filters.maxNameLength === "0") ||
    (!spaced && Number(filters.minNameWords || 0) >= 2)
  );
}

// 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾を判定する。
function medianLengthFilterConflicts(filters: {
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minIdLength: string;
  maxIdLength: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  minMedianLength: string;
  maxMedianLength: string;
}): boolean {
  const num = (value: string) => (value === "" ? undefined : Number(value));
  const mins = [num(filters.minNameLength), num(filters.minDescriptionLength), num(filters.minIdLength)];
  const maxes = [num(filters.maxNameLength), num(filters.maxDescriptionLength), num(filters.maxIdLength)];
  const minMedian = num(filters.minMedianLength);
  const maxMedian = num(filters.maxMedianLength);
  return (
    rangeReversed(filters.minMedianLength, filters.maxMedianLength) ||
    (minMedian !== undefined &&
      filters.maxLongestLength !== "" &&
      minMedian > Number(filters.maxLongestLength)) ||
    (maxMedian !== undefined &&
      filters.minShortestLength !== "" &&
      maxMedian < Number(filters.minShortestLength)) ||
    (minMedian !== undefined &&
      filters.maxTotalLength !== "" &&
      minMedian * 2 > Number(filters.maxTotalLength)) ||
    (maxMedian !== undefined &&
      filters.minTotalLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minTotalLength) >
        maxMedian * 2 + Number(filters.maxLongestLength)) ||
    (minMedian !== undefined &&
      maxes.filter((value) => value !== undefined && value < minMedian)
        .length >= 2) ||
    (maxMedian !== undefined &&
      mins.filter((value) => value !== undefined && value > maxMedian)
        .length >= 2) ||
    (filters.maxLengthSpread !== "" &&
      minMedian !== undefined &&
      filters.maxShortestLength !== "" &&
      Number(filters.maxLengthSpread) <
        minMedian - Number(filters.maxShortestLength)) ||
    (maxMedian !== undefined &&
      filters.maxLengthSpread !== "" &&
      filters.minLongestLength !== "" &&
      maxMedian + Number(filters.maxLengthSpread) <
        Number(filters.minLongestLength))
  );
}
// 🔤 名前・説明の単語数と文字数の矛盾を判定する。
function wordCountFilterConflicts(filters: {
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  minNameWords: string;
  maxNameWords: string;
  minDescriptionWords: string;
  maxDescriptionWords: string;
}): boolean {
  return (
    rangeReversed(filters.minNameWords, filters.maxNameWords) ||
    rangeReversed(filters.minDescriptionWords, filters.maxDescriptionWords) ||
    filters.maxNameWords === "0" ||
    (Number(filters.minNameWords || 0) > 0 &&
      filters.maxNameLength !== "" &&
      Number(filters.maxNameLength) <
        2 * Number(filters.minNameWords) - 1) ||
    (Number(filters.minDescriptionWords || 0) > 0 &&
      filters.maxDescriptionLength !== "" &&
      Number(filters.maxDescriptionLength) <
        2 * Number(filters.minDescriptionWords) - 1) ||
    (filters.maxDescriptionWords === "0" &&
      Number(filters.minDescriptionLength || 0) > 0)
  );
}
// 🔢 カテゴリ・版の文字数と完全一致・除外の矛盾を判定する。
function categoryVersionLengthFilterConflicts(filters: {
  category: string;
  excludeCategory: string;
  version: string;
  excludeVersion: string;
  categoryLength: string;
  excludeCategoryLength: string;
  versionLength: string;
  excludeVersionLength: string;
}): boolean {
  const length = (value: string) => [...value].length;
  return (
    (filters.categoryLength !== "" &&
      filters.categoryLength === filters.excludeCategoryLength) ||
    (filters.versionLength !== "" &&
      filters.versionLength === filters.excludeVersionLength) ||
    (Boolean(filters.category) &&
      filters.categoryLength !== "" &&
      length(filters.category) !== Number(filters.categoryLength)) ||
    (Boolean(filters.category) &&
      filters.excludeCategoryLength !== "" &&
      length(filters.category) === Number(filters.excludeCategoryLength)) ||
    (Boolean(filters.excludeCategory) &&
      filters.categoryLength !== "" &&
      length(filters.excludeCategory) === Number(filters.categoryLength) &&
      // 💡 同じ文字数の別カテゴリが残る場合は矛盾ではない。
      ["input", "knowledge", "reasoning", "transform", "control", "output"].filter(
        (category) => length(category) === Number(filters.categoryLength),
      ).length === 1) ||
    (Boolean(filters.version) &&
      filters.versionLength !== "" &&
      length(filters.version) !== Number(filters.versionLength)) ||
    (Boolean(filters.version) &&
      filters.excludeVersionLength !== "" &&
      length(filters.version) === Number(filters.excludeVersionLength))
  );
}
// 🧩 完全区分（全区分×説明の空白の有無）と既存条件の矛盾を判定する。
function moduleCompleteFilterConflicts(filters: ModuleListFilters): boolean {
  const excluded = filters.excludeCompleteCategory;
  const excludedFull = excluded.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    filters.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    (excludedFull.includes("-plain-") ||
      filters.maxDescriptionLength === "0")
  )
    return true;
  if (!filters.completeCategory) return false;
  const full = filters.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = filters.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    filters.completeCategory === filters.excludeCompleteCategory ||
    (filters.fullCategory !== "" && filters.fullCategory !== full) ||
    filters.excludeFullCategory === full ||
    moduleFullFilterConflicts({ ...filters, fullCategory: full }) ||
    (descriptionSpaced &&
      (full.includes("-plain-") || filters.maxDescriptionLength === "0")) ||
    (!descriptionSpaced && Number(filters.minDescriptionWords || 0) >= 2)
  );
}
function marketplaceCompleteFilterConflicts(
  filters: MarketplaceListFilters,
): boolean {
  const excluded = filters.excludeCompleteCategory;
  const excludedFull = excluded.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    filters.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    filters.maxDescriptionLength === "0"
  )
    return true;
  if (!filters.completeCategory) return false;
  const full = filters.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = filters.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    filters.completeCategory === filters.excludeCompleteCategory ||
    (filters.fullCategory !== "" && filters.fullCategory !== full) ||
    filters.excludeFullCategory === full ||
    marketplaceFullFilterConflicts({ ...filters, fullCategory: full }) ||
    (descriptionSpaced && filters.maxDescriptionLength === "0") ||
    (!descriptionSpaced && Number(filters.minDescriptionWords || 0) >= 2)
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
    ) ||
    rangeReversed(filters.minIdLength, filters.maxIdLength) ||
    rangeReversed(
      filters.minLongestPortNameLength,
      filters.maxLongestPortNameLength,
    ) ||
    rangeReversed(filters.minOptionalInputs, filters.maxOptionalInputs) ||
    rangeReversed(filters.minTextPorts, filters.maxTextPorts) ||
    rangeReversed(filters.minJsonPorts, filters.maxJsonPorts) ||
    rangeReversed(
      filters.minTotalPortNameLength,
      filters.maxTotalPortNameLength,
    ) ||
    rangeReversed(
      filters.minTotalPortDescriptionLength,
      filters.maxTotalPortDescriptionLength,
    ) ||
    rangeReversed(
      filters.minLongestPortDescriptionLength,
      filters.maxLongestPortDescriptionLength,
    ) ||
    rangeReversed(filters.minTotalLength, filters.maxTotalLength) ||
    rangeReversed(filters.minLongestLength, filters.maxLongestLength)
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
      filters.maxRequiredInputs === "0") ||
    (filters.profile &&
      filters.excludeProfile &&
      filters.profile === filters.excludeProfile) ||
    (filters.profile.startsWith("required-") &&
      filters.hasRequiredInput === "false") ||
    (filters.profile.startsWith("optional-") &&
      filters.hasRequiredInput === "true") ||
    (filters.profile.endsWith("-json") &&
      (filters.excludePortType === "json" ||
        filters.maxJsonPorts === "0")) ||
    (filters.profile.endsWith("-text") &&
      (filters.portType === "json" ||
        Number(filters.minJsonPorts || 0) > 0)) ||
    moduleDetailFilterConflicts(filters) ||
    moduleExtendedFilterConflicts(filters) ||
    moduleFullFilterConflicts(filters) ||
    moduleCompleteFilterConflicts(filters) ||
    categoryVersionLengthFilterConflicts(filters) ||
    medianLengthFilterConflicts(filters) ||
    wordCountFilterConflicts(filters) ||
    idSegmentsFilterConflicts(filters) ||
    idSegmentLengthFilterConflicts(filters) ||
    shortestLengthFilterConflicts(filters) ||
    lengthSpreadFilterConflicts(filters) ||
    totalLongestFilterConflicts(filters) ||
    (filters.portType === "text" && filters.maxTextPorts === "0") ||
    (filters.portType === "json" && filters.maxJsonPorts === "0") ||
    (filters.excludePortType === "text" &&
      Number(filters.minTextPorts || 0) > 0) ||
    (filters.excludePortType === "json" &&
      Number(filters.minJsonPorts || 0) > 0) ||
    (filters.minOptionalInputs !== "" &&
      filters.maxInputs !== "" &&
      Number(filters.minOptionalInputs) > Number(filters.maxInputs)) ||
    (filters.shape && filters.shape === filters.excludeShape) ||
    shapeFilterConflicts(filters) ||
    (filters.maxPorts === "0" &&
      (Number(filters.minTotalPortNameLength || 0) > 0 ||
        Number(filters.minTotalPortDescriptionLength || 0) > 0 ||
        Number(filters.minLongestPortDescriptionLength || 0) > 0)) ||
    (filters.minLongestPortDescriptionLength !== "" &&
      filters.maxTotalPortDescriptionLength !== "" &&
      Number(filters.minLongestPortDescriptionLength) >
        Number(filters.maxTotalPortDescriptionLength)) ||
    ("minLongestPortNameLength" in filters &&
      typeof filters.minLongestPortNameLength === "string" &&
      filters.minLongestPortNameLength !== "" &&
      filters.maxTotalPortNameLength !== "" &&
      Number(filters.minLongestPortNameLength) >
        Number(filters.maxTotalPortNameLength))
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
    ) ||
    rangeReversed(filters.minIdLength, filters.maxIdLength) ||
    rangeReversed(filters.minAuthorLength, filters.maxAuthorLength) ||
    rangeReversed(
      filters.minLongestTagLength,
      filters.maxLongestTagLength,
    ) ||
    rangeReversed(filters.minOptionalInputs, filters.maxOptionalInputs) ||
    rangeReversed(filters.minTextPorts, filters.maxTextPorts) ||
    rangeReversed(filters.minJsonPorts, filters.maxJsonPorts) ||
    rangeReversed(
      filters.minTotalPortNameLength,
      filters.maxTotalPortNameLength,
    ) ||
    rangeReversed(
      filters.minTotalPortDescriptionLength,
      filters.maxTotalPortDescriptionLength,
    ) ||
    rangeReversed(
      filters.minLongestPortDescriptionLength,
      filters.maxLongestPortDescriptionLength,
    ) ||
    rangeReversed(filters.minTotalLength, filters.maxTotalLength) ||
    rangeReversed(filters.minLongestLength, filters.maxLongestLength)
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
      filters.maxRequiredInputs === "0") ||
    (filters.profile &&
      filters.excludeProfile &&
      filters.profile === filters.excludeProfile) ||
    (filters.profile.startsWith("bundled-") &&
      (filters.source === "external" ||
        filters.excludeSource === "bundled")) ||
    (filters.profile.startsWith("external-") &&
      (filters.source === "bundled" ||
        filters.excludeSource === "external")) ||
    (filters.profile.endsWith("-available") &&
      !filters.profile.endsWith("-unavailable") &&
      filters.available === "false") ||
    (filters.profile.endsWith("-unavailable") &&
      filters.available === "true") ||
    marketplaceDetailFilterConflicts(filters) ||
    marketplaceExtendedFilterConflicts(filters) ||
    marketplaceFullFilterConflicts(filters) ||
    marketplaceCompleteFilterConflicts(filters) ||
    categoryVersionLengthFilterConflicts(filters) ||
    medianLengthFilterConflicts(filters) ||
    wordCountFilterConflicts(filters) ||
    idSegmentsFilterConflicts(filters) ||
    idSegmentLengthFilterConflicts(filters) ||
    shortestLengthFilterConflicts(filters) ||
    lengthSpreadFilterConflicts(filters) ||
    totalLongestFilterConflicts(filters) ||
    (filters.hasTags === "false" &&
      Number(filters.minLongestTagLength || 0) > 0) ||
    (filters.hasTags === "true" &&
      filters.maxLongestTagLength === "0") ||
    (filters.minOptionalInputs !== "" &&
      filters.maxInputs !== "" &&
      Number(filters.minOptionalInputs) > Number(filters.maxInputs)) ||
    (filters.shape && filters.shape === filters.excludeShape) ||
    shapeFilterConflicts(filters) ||
    (filters.maxPorts === "0" &&
      (Number(filters.minTotalPortNameLength || 0) > 0 ||
        Number(filters.minTotalPortDescriptionLength || 0) > 0 ||
        Number(filters.minLongestPortDescriptionLength || 0) > 0)) ||
    (filters.minLongestPortDescriptionLength !== "" &&
      filters.maxTotalPortDescriptionLength !== "" &&
      Number(filters.minLongestPortDescriptionLength) >
        Number(filters.maxTotalPortDescriptionLength)) ||
    ("minLongestPortNameLength" in filters &&
      typeof filters.minLongestPortNameLength === "string" &&
      filters.minLongestPortNameLength !== "" &&
      filters.maxTotalPortNameLength !== "" &&
      Number(filters.minLongestPortNameLength) >
        Number(filters.maxTotalPortNameLength))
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
  if (filters.profile) params.set("profile", filters.profile);
  if (filters.excludeProfile)
    params.set("excludeProfile", filters.excludeProfile);
  if (filters.minIdLength !== "")
    params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength !== "")
    params.set("maxIdLength", filters.maxIdLength);
  if (filters.minLongestPortNameLength !== "")
    params.set("minLongestPortNameLength", filters.minLongestPortNameLength);
  if (filters.maxLongestPortNameLength !== "")
    params.set("maxLongestPortNameLength", filters.maxLongestPortNameLength);
  if (filters.minOptionalInputs !== "")
    params.set("minOptionalInputs", filters.minOptionalInputs);
  if (filters.maxOptionalInputs !== "")
    params.set("maxOptionalInputs", filters.maxOptionalInputs);
  if (filters.minTextPorts !== "")
    params.set("minTextPorts", filters.minTextPorts);
  if (filters.maxTextPorts !== "")
    params.set("maxTextPorts", filters.maxTextPorts);
  if (filters.minJsonPorts !== "")
    params.set("minJsonPorts", filters.minJsonPorts);
  if (filters.maxJsonPorts !== "")
    params.set("maxJsonPorts", filters.maxJsonPorts);
  if (filters.shape) params.set("shape", filters.shape);
  if (filters.excludeShape) params.set("excludeShape", filters.excludeShape);
  if (filters.minTotalPortNameLength !== "")
    params.set("minTotalPortNameLength", filters.minTotalPortNameLength);
  if (filters.maxTotalPortNameLength !== "")
    params.set("maxTotalPortNameLength", filters.maxTotalPortNameLength);
  if (filters.minTotalPortDescriptionLength !== "")
    params.set(
      "minTotalPortDescriptionLength",
      filters.minTotalPortDescriptionLength,
    );
  if (filters.maxTotalPortDescriptionLength !== "")
    params.set(
      "maxTotalPortDescriptionLength",
      filters.maxTotalPortDescriptionLength,
    );
  if (filters.minLongestPortDescriptionLength !== "")
    params.set(
      "minLongestPortDescriptionLength",
      filters.minLongestPortDescriptionLength,
    );
  if (filters.maxLongestPortDescriptionLength !== "")
    params.set(
      "maxLongestPortDescriptionLength",
      filters.maxLongestPortDescriptionLength,
    );
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.minTotalLength !== "")
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength !== "")
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength !== "")
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength !== "")
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.idSegments) params.set("idSegments", filters.idSegments);
  if (filters.excludeIdSegments)
    params.set("excludeIdSegments", filters.excludeIdSegments);
  if (filters.minShortestLength !== "")
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength !== "")
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory)
    params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.idFirstSegmentLength)
    params.set("idFirstSegmentLength", filters.idFirstSegmentLength);
  if (filters.excludeIdFirstSegmentLength)
    params.set(
      "excludeIdFirstSegmentLength",
      filters.excludeIdFirstSegmentLength,
    );
  if (filters.idLastSegmentLength)
    params.set("idLastSegmentLength", filters.idLastSegmentLength);
  if (filters.excludeIdLastSegmentLength)
    params.set(
      "excludeIdLastSegmentLength",
      filters.excludeIdLastSegmentLength,
    );
  if (filters.minLengthSpread !== "")
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread !== "")
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory)
    params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory)
    params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.categoryLength)
    params.set("categoryLength", filters.categoryLength);
  if (filters.excludeCategoryLength)
    params.set("excludeCategoryLength", filters.excludeCategoryLength);
  if (filters.versionLength)
    params.set("versionLength", filters.versionLength);
  if (filters.excludeVersionLength)
    params.set("excludeVersionLength", filters.excludeVersionLength);
  if (filters.minMedianLength !== "")
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength !== "")
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords !== "")
    params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords !== "")
    params.set("maxNameWords", filters.maxNameWords);
  if (filters.minDescriptionWords !== "")
    params.set("minDescriptionWords", filters.minDescriptionWords);
  if (filters.maxDescriptionWords !== "")
    params.set("maxDescriptionWords", filters.maxDescriptionWords);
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
  if (filters.profile) params.set("profile", filters.profile);
  if (filters.excludeProfile)
    params.set("excludeProfile", filters.excludeProfile);
  if (filters.minIdLength !== "")
    params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength !== "")
    params.set("maxIdLength", filters.maxIdLength);
  if (filters.minAuthorLength !== "")
    params.set("minAuthorLength", filters.minAuthorLength);
  if (filters.maxAuthorLength !== "")
    params.set("maxAuthorLength", filters.maxAuthorLength);
  if (filters.minLongestTagLength !== "")
    params.set("minLongestTagLength", filters.minLongestTagLength);
  if (filters.maxLongestTagLength !== "")
    params.set("maxLongestTagLength", filters.maxLongestTagLength);
  if (filters.minOptionalInputs !== "")
    params.set("minOptionalInputs", filters.minOptionalInputs);
  if (filters.maxOptionalInputs !== "")
    params.set("maxOptionalInputs", filters.maxOptionalInputs);
  if (filters.minTextPorts !== "")
    params.set("minTextPorts", filters.minTextPorts);
  if (filters.maxTextPorts !== "")
    params.set("maxTextPorts", filters.maxTextPorts);
  if (filters.minJsonPorts !== "")
    params.set("minJsonPorts", filters.minJsonPorts);
  if (filters.maxJsonPorts !== "")
    params.set("maxJsonPorts", filters.maxJsonPorts);
  if (filters.shape) params.set("shape", filters.shape);
  if (filters.excludeShape) params.set("excludeShape", filters.excludeShape);
  if (filters.minTotalPortNameLength !== "")
    params.set("minTotalPortNameLength", filters.minTotalPortNameLength);
  if (filters.maxTotalPortNameLength !== "")
    params.set("maxTotalPortNameLength", filters.maxTotalPortNameLength);
  if (filters.minTotalPortDescriptionLength !== "")
    params.set(
      "minTotalPortDescriptionLength",
      filters.minTotalPortDescriptionLength,
    );
  if (filters.maxTotalPortDescriptionLength !== "")
    params.set(
      "maxTotalPortDescriptionLength",
      filters.maxTotalPortDescriptionLength,
    );
  if (filters.minLongestPortDescriptionLength !== "")
    params.set(
      "minLongestPortDescriptionLength",
      filters.minLongestPortDescriptionLength,
    );
  if (filters.maxLongestPortDescriptionLength !== "")
    params.set(
      "maxLongestPortDescriptionLength",
      filters.maxLongestPortDescriptionLength,
    );
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.minTotalLength !== "")
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength !== "")
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength !== "")
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength !== "")
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.idSegments) params.set("idSegments", filters.idSegments);
  if (filters.excludeIdSegments)
    params.set("excludeIdSegments", filters.excludeIdSegments);
  if (filters.minShortestLength !== "")
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength !== "")
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory)
    params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.idFirstSegmentLength)
    params.set("idFirstSegmentLength", filters.idFirstSegmentLength);
  if (filters.excludeIdFirstSegmentLength)
    params.set(
      "excludeIdFirstSegmentLength",
      filters.excludeIdFirstSegmentLength,
    );
  if (filters.idLastSegmentLength)
    params.set("idLastSegmentLength", filters.idLastSegmentLength);
  if (filters.excludeIdLastSegmentLength)
    params.set(
      "excludeIdLastSegmentLength",
      filters.excludeIdLastSegmentLength,
    );
  if (filters.minLengthSpread !== "")
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread !== "")
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory)
    params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory)
    params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.categoryLength)
    params.set("categoryLength", filters.categoryLength);
  if (filters.excludeCategoryLength)
    params.set("excludeCategoryLength", filters.excludeCategoryLength);
  if (filters.versionLength)
    params.set("versionLength", filters.versionLength);
  if (filters.excludeVersionLength)
    params.set("excludeVersionLength", filters.excludeVersionLength);
  if (filters.minMedianLength !== "")
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength !== "")
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords !== "")
    params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords !== "")
    params.set("maxNameWords", filters.maxNameWords);
  if (filters.minDescriptionWords !== "")
    params.set("minDescriptionWords", filters.minDescriptionWords);
  if (filters.maxDescriptionWords !== "")
    params.set("maxDescriptionWords", filters.maxDescriptionWords);
  if (filters.sort !== "catalog") params.set("sort", filters.sort);
  return params;
}
