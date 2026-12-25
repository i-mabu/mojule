// 🕘 レシピのバージョン履歴の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピの版だけを検索・集計・並び替えする。保存データは変えない。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
} from "./keyword-search";
import type { KeywordField } from "./keyword-search";
import type { RecipeVersion } from "./recipes";

export type VersionSourceFilter = "save" | "restore";
export type VersionStateFilter = "current" | "past";
export type VersionTimeoutFilter = "default" | "unlimited" | "limited";
// 🧭 複合区分は現在／過去と種別（通常保存／復元）の組み合わせ。
export type VersionLifecycleFilter =
  | "current-save"
  | "current-restore"
  | "past-save"
  | "past-restore";
// 🧭 状態区分は現在／過去とタイムアウト設定の組み合わせ。
export type VersionCategoryFilter =
  | "current-default"
  | "current-unlimited"
  | "current-limited"
  | "past-default"
  | "past-unlimited"
  | "past-limited";
// 🧭 詳細状態区分は現在／過去と種別とタイムアウト設定の組み合わせ。
export type VersionDetailCategoryFilter =
  | "current-save-default"
  | "current-save-unlimited"
  | "current-save-limited"
  | "current-restore-default"
  | "current-restore-unlimited"
  | "current-restore-limited"
  | "past-save-default"
  | "past-save-unlimited"
  | "past-save-limited"
  | "past-restore-default"
  | "past-restore-unlimited"
  | "past-restore-limited";
// 🧭 拡張区分は詳細状態区分と説明の有無の組み合わせ。
export type VersionExtendedCategoryFilter =
  | "current-save-default-described"
  | "current-save-default-plain"
  | "current-save-unlimited-described"
  | "current-save-unlimited-plain"
  | "current-save-limited-described"
  | "current-save-limited-plain"
  | "current-restore-default-described"
  | "current-restore-default-plain"
  | "current-restore-unlimited-described"
  | "current-restore-unlimited-plain"
  | "current-restore-limited-described"
  | "current-restore-limited-plain"
  | "past-save-default-described"
  | "past-save-default-plain"
  | "past-save-unlimited-described"
  | "past-save-unlimited-plain"
  | "past-save-limited-described"
  | "past-save-limited-plain"
  | "past-restore-default-described"
  | "past-restore-default-plain"
  | "past-restore-unlimited-described"
  | "past-restore-unlimited-plain"
  | "past-restore-limited-described"
  | "past-restore-limited-plain";
// 🧭 全区分は拡張区分と名前の空白の有無の組み合わせ。
export type VersionFullCategoryFilter =
  `${VersionExtendedCategoryFilter}-${"spaced" | "compact"}`;
// 🧭 完全区分は全区分とタグの有無の組み合わせ。
export type VersionCompleteCategoryFilter =
  `${VersionFullCategoryFilter}-${"tagged" | "untagged"}`;
export type VersionMatchFilter =
  | "all"
  | "version"
  | "name"
  | "description"
  | "tag"
  | "module"
  | "source"
  | "state"
  | "restored"
  | "config";

export interface VersionListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべてを対象にする。
  match?: VersionMatchFilter;
  source?: VersionSourceFilter;
  excludeSource?: VersionSourceFilter;
  state?: VersionStateFilter;
  excludeState?: VersionStateFilter;
  moduleId?: string;
  excludeModuleId?: string;
  tag?: string;
  excludeTag?: string;
  hasDescription?: boolean;
  hasTags?: boolean;
  timeout?: VersionTimeoutFilter;
  excludeTimeout?: VersionTimeoutFilter;
  savedYear?: number;
  excludeSavedYear?: number;
  lifecycle?: VersionLifecycleFilter;
  excludeLifecycle?: VersionLifecycleFilter;
  savedMonth?: number;
  excludeSavedMonth?: number;
  minRestoredFrom?: number;
  maxRestoredFrom?: number;
  minConfigNodes?: number;
  maxConfigNodes?: number;
  minTagLength?: number;
  maxTagLength?: number;
  category?: VersionCategoryFilter;
  excludeCategory?: VersionCategoryFilter;
  savedYearMonth?: string;
  excludeSavedYearMonth?: string;
  minModuleIdLength?: number;
  maxModuleIdLength?: number;
  minConfigLength?: number;
  maxConfigLength?: number;
  detailCategory?: VersionDetailCategoryFilter;
  excludeDetailCategory?: VersionDetailCategoryFilter;
  savedWeekday?: number;
  excludeSavedWeekday?: number;
  savedDay?: number;
  excludeSavedDay?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  extendedCategory?: VersionExtendedCategoryFilter;
  excludeExtendedCategory?: VersionExtendedCategoryFilter;
  savedHour?: number;
  excludeSavedHour?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  fullCategory?: VersionFullCategoryFilter;
  excludeFullCategory?: VersionFullCategoryFilter;
  savedMinute?: number;
  excludeSavedMinute?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  completeCategory?: VersionCompleteCategoryFilter;
  excludeCompleteCategory?: VersionCompleteCategoryFilter;
  savedSecond?: number;
  excludeSavedSecond?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minNameWords?: number;
  maxNameWords?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
  minTags?: number;
  maxTags?: number;
  minModules?: number;
  maxModules?: number;
  minTimeoutMs?: number;
  maxTimeoutMs?: number;
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  sort?:
    | "relevance"
    | "version-desc"
    | "version-asc"
    | "saved-desc"
    | "saved-asc"
    | "name-asc"
    | "name-desc"
    | "steps-asc"
    | "steps-desc"
    | "current"
    | "tags-asc"
    | "tags-desc"
    | "timeout-asc"
    | "timeout-desc"
    | "modules-asc"
    | "modules-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "description-length-asc"
    | "description-length-desc"
    | "restored-first"
    | "past-first"
    | "lifecycle"
    | "lifecycle-desc"
    | "saved-month-asc"
    | "saved-month-desc"
    | "restored-from-asc"
    | "restored-from-desc"
    | "config-nodes-asc"
    | "config-nodes-desc"
    | "tag-length-asc"
    | "tag-length-desc"
    | "category"
    | "category-desc"
    | "saved-year-month-asc"
    | "saved-year-month-desc"
    | "module-id-length-asc"
    | "module-id-length-desc"
    | "config-length-asc"
    | "config-length-desc"
    | "detail-category"
    | "detail-category-desc"
    | "saved-weekday-asc"
    | "saved-weekday-desc"
    | "saved-day-asc"
    | "saved-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "saved-hour-asc"
    | "saved-hour-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "full-category"
    | "full-category-desc"
    | "saved-minute-asc"
    | "saved-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "complete-category"
    | "complete-category-desc"
    | "saved-second-asc"
    | "saved-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc"
    | "description-words-asc"
    | "description-words-desc";
  savedFrom?: string;
  savedTo?: string;
  minVersion?: number;
  maxVersion?: number;
  minSteps?: number;
  maxSteps?: number;
  limit?: number;
  offset?: number;
}

const sources: VersionSourceFilter[] = ["save", "restore"];
const states: VersionStateFilter[] = ["current", "past"];
const timeouts: VersionTimeoutFilter[] = ["default", "unlimited", "limited"];
const categories: VersionCategoryFilter[] = [
  "current-default",
  "current-unlimited",
  "current-limited",
  "past-default",
  "past-unlimited",
  "past-limited",
];
const detailCategories: VersionDetailCategoryFilter[] = [
  "current-save-default",
  "current-save-unlimited",
  "current-save-limited",
  "current-restore-default",
  "current-restore-unlimited",
  "current-restore-limited",
  "past-save-default",
  "past-save-unlimited",
  "past-save-limited",
  "past-restore-default",
  "past-restore-unlimited",
  "past-restore-limited",
];
const extendedCategories: VersionExtendedCategoryFilter[] =
  detailCategories.flatMap((detailCategory) => [
    `${detailCategory}-described` as VersionExtendedCategoryFilter,
    `${detailCategory}-plain` as VersionExtendedCategoryFilter,
  ]);
const fullCategories: VersionFullCategoryFilter[] =
  extendedCategories.flatMap((extendedCategory) => [
    `${extendedCategory}-spaced` as VersionFullCategoryFilter,
    `${extendedCategory}-compact` as VersionFullCategoryFilter,
  ]);
const completeCategories: VersionCompleteCategoryFilter[] =
  fullCategories.flatMap((fullCategory) => [
    `${fullCategory}-tagged` as VersionCompleteCategoryFilter,
    `${fullCategory}-untagged` as VersionCompleteCategoryFilter,
  ]);
const lifecycles: VersionLifecycleFilter[] = [
  "current-save",
  "current-restore",
  "past-save",
  "past-restore",
];

function stateOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionStateFilter {
  return entry.version === currentVersion ? "current" : "past";
}

// 🗓️ 保存年は UTC の年で数える。
function savedYearOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCFullYear();
}

// 🗓️ 保存月は UTC の月（1〜12）で数える。
function savedMonthOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCMonth() + 1;
}

function lifecycleOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionLifecycleFilter {
  return `${stateOf(entry, currentVersion)}-${entry.source}` as VersionLifecycleFilter;
}

// ⚙️ 設定を持つノード数。空の設定は数えない。
function configNodesOf(entry: RecipeVersion): number {
  return entry.recipe.nodes.filter(
    (node) => node.config && Object.keys(node.config).length > 0,
  ).length;
}

// 🏷️ 最も長いタグの文字数。タグが無ければ 0 とする。
function longestTagLengthOf(entry: RecipeVersion): number {
  return Math.max(
    0,
    ...(entry.recipe.tags || []).map((tag) => codePointLength(tag)),
  );
}

// 🧩 使用モジュール数は種類数で数える（同じモジュールの複数ノードは 1 件）。
function moduleKindsOf(entry: RecipeVersion): number {
  return new Set(entry.recipe.nodes.map((node) => node.moduleId)).size;
}

// 🔤 文字数はコードポイント数で数える。
function codePointLength(value: string): number {
  return [...value].length;
}

function timeoutOf(entry: RecipeVersion): VersionTimeoutFilter {
  if (entry.recipe.timeoutMs === undefined) return "default";
  return entry.recipe.timeoutMs === 0 ? "unlimited" : "limited";
}

function categoryOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionCategoryFilter {
  return `${stateOf(entry, currentVersion)}-${timeoutOf(entry)}` as VersionCategoryFilter;
}

// 🗓️ 保存年月は UTC の年月（YYYY-MM）で数える。
function savedYearMonthOf(entry: RecipeVersion): string {
  const date = new Date(entry.savedAt);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🧩 最も長い使用モジュールIDの文字数。ノードが無ければ 0 とする。
function longestModuleIdLengthOf(entry: RecipeVersion): number {
  return Math.max(
    0,
    ...entry.recipe.nodes.map((node) => codePointLength(node.moduleId)),
  );
}

// ⚙️ ノード設定の文字列だけを深さ・件数に上限を付けて集める。
function configStrings(value: unknown, depth: number, out: string[]): void {
  if (out.length >= 100 || depth > 4) return;
  if (typeof value === "string") {
    if (value) out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) configStrings(item, depth + 1, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value))
      configStrings(item, depth + 1, out);
  }
}

// ⚙️ ノード設定の文字列の合計文字数。キーワード検索と同じ上限で集める。
function configLengthOf(entry: RecipeVersion): number {
  const config: string[] = [];
  for (const node of entry.recipe.nodes) configStrings(node.config, 0, config);
  return config.reduce((sum, value) => sum + codePointLength(value), 0);
}

function detailCategoryOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionDetailCategoryFilter {
  return `${stateOf(entry, currentVersion)}-${entry.source}-${timeoutOf(entry)}` as VersionDetailCategoryFilter;
}

// 🗓️ 保存曜日・保存日は UTC（曜日は 0=日曜）で数える。
function savedWeekdayOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCDay();
}
function savedDayOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCDate();
}

// 🔤 合計・最長項目は名前・説明・タグ・使用モジュールID（種類ごと）・
// ノード設定の文字列を対象にする。
function lengthItemsOf(entry: RecipeVersion): string[] {
  const config: string[] = [];
  for (const node of entry.recipe.nodes) configStrings(node.config, 0, config);
  return [
    entry.recipe.name,
    entry.recipe.description,
    ...(entry.recipe.tags || []),
    ...new Set(entry.recipe.nodes.map((node) => node.moduleId)),
    ...config,
  ];
}
function totalLengthOf(entry: RecipeVersion): number {
  return lengthItemsOf(entry).reduce(
    (sum, value) => sum + codePointLength(value),
    0,
  );
}
function shortestLengthOf(entry: RecipeVersion): number {
  return Math.min(
    ...lengthItemsOf(entry).map((value) => codePointLength(value)),
  );
}

function extendedCategoryOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionExtendedCategoryFilter {
  const described = Boolean(entry.recipe.description.trim());
  return `${detailCategoryOf(entry, currentVersion)}-${described ? "described" : "plain"}` as VersionExtendedCategoryFilter;
}

// 🗓️ 保存時は UTC の時（0〜23）で数える。
function savedHourOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCHours();
}

function fullCategoryOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionFullCategoryFilter {
  const spaced = /\s/.test(entry.recipe.name);
  return `${extendedCategoryOf(entry, currentVersion)}-${spaced ? "spaced" : "compact"}` as VersionFullCategoryFilter;
}

// 🗓️ 保存分は UTC の分（0〜59）で数える。
function savedMinuteOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCMinutes();
}

// 🔤 文字数差は最長項目と最短項目の差とする。
function lengthSpreadOf(entry: RecipeVersion): number {
  return longestLengthOf(entry) - shortestLengthOf(entry);
}

function completeCategoryOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionCompleteCategoryFilter {
  const tagged = Boolean((entry.recipe.tags || []).length);
  return `${fullCategoryOf(entry, currentVersion)}-${tagged ? "tagged" : "untagged"}` as VersionCompleteCategoryFilter;
}

// 🗓️ 保存秒は UTC の秒（0〜59）で数える。
function savedSecondOf(entry: RecipeVersion): number {
  return new Date(entry.savedAt).getUTCSeconds();
}

// 🔤 中央値項目は合計・最長・最短と同じ項目群の真ん中（下側中央値）の文字数。
function medianLengthOf(entry: RecipeVersion): number {
  const lengths = lengthItemsOf(entry)
    .map((value) => codePointLength(value))
    .sort((a, b) => a - b);
  return lengths[Math.floor((lengths.length - 1) / 2)];
}

// 🔤 単語数は空白区切りで数える（空白だけは 0）。
function wordsOf(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function longestLengthOf(entry: RecipeVersion): number {
  return Math.max(
    0,
    ...lengthItemsOf(entry).map((value) => codePointLength(value)),
  );
}

// 🔎 キーワードは複数語・引用句・除外語として解釈し、match で
// 版番号・名前・説明・タグ・使用モジュール・種別・現在／過去・
// 復元元・ノード設定へ対象を絞れる。集計と全件数は絞り込み前の
// 全件から数え、選択肢を消さない。
export function searchVersions(
  versions: RecipeVersion[],
  currentVersion: number,
  query: VersionListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  const wantedTag = query.tag?.toLowerCase();
  const excludedTag = query.excludeTag?.toLowerCase();
  const fieldsOf = (entry: RecipeVersion): KeywordField[] => {
    const recipe = entry.recipe;
    const config: string[] = [];
    for (const node of recipe.nodes) configStrings(node.config, 0, config);
    const fields: KeywordField[] = [
      { kind: "version", value: String(entry.version) },
      { kind: "version", value: `v${entry.version}` },
      { kind: "name", value: recipe.name.toLowerCase() },
      { kind: "description", value: recipe.description.toLowerCase() },
      ...(recipe.tags || []).map((tag) => ({
        kind: "tag",
        value: tag.toLowerCase(),
      })),
      ...recipe.nodes.map((node) => ({
        kind: "module",
        value: node.moduleId.toLowerCase(),
      })),
      { kind: "source", value: entry.source },
      { kind: "state", value: stateOf(entry, currentVersion) },
      ...(entry.restoredFromVersion
        ? [
            { kind: "restored", value: String(entry.restoredFromVersion) },
            { kind: "restored", value: `v${entry.restoredFromVersion}` },
          ]
        : []),
      ...config.map((value) => ({ kind: "config", value: value.toLowerCase() })),
      // 📌 レシピ ID は対象選択に無いが、すべて検索では従来どおり拾う。
      { kind: "id", value: recipe.id.toLowerCase() },
    ];
    return !query.match || query.match === "all"
      ? fields
      : fields.filter((field) => field.kind === query.match);
  };
  const relevanceWeights = {
    version: 40,
    name: 35,
    tag: 30,
    module: 25,
    description: 20,
    restored: 15,
    source: 10,
    state: 10,
    config: 5,
    id: 5,
  };
  const relevanceOf = (entry: RecipeVersion) =>
    keywordRelevanceScore(fieldsOf(entry), terms, relevanceWeights);
  const filtered = versions.filter((entry) => {
    const recipe = entry.recipe;
    if (terms.length && !keywordTermsMatch(fieldsOf(entry), terms))
      return false;
    if (query.source && entry.source !== query.source) return false;
    if (query.excludeSource && entry.source === query.excludeSource)
      return false;
    if (query.state && stateOf(entry, currentVersion) !== query.state)
      return false;
    if (
      query.excludeState &&
      stateOf(entry, currentVersion) === query.excludeState
    )
      return false;
    if (
      query.moduleId &&
      !recipe.nodes.some((node) => node.moduleId === query.moduleId)
    )
      return false;
    if (
      query.excludeModuleId &&
      recipe.nodes.some((node) => node.moduleId === query.excludeModuleId)
    )
      return false;
    if (
      wantedTag &&
      !(recipe.tags || []).some((tag) => tag.toLowerCase() === wantedTag)
    )
      return false;
    if (
      excludedTag &&
      (recipe.tags || []).some((tag) => tag.toLowerCase() === excludedTag)
    )
      return false;
    if (
      query.hasDescription !== undefined &&
      Boolean(recipe.description.trim()) !== query.hasDescription
    )
      return false;
    if (
      query.hasTags !== undefined &&
      Boolean((recipe.tags || []).length) !== query.hasTags
    )
      return false;
    if (query.timeout && timeoutOf(entry) !== query.timeout) return false;
    if (query.excludeTimeout && timeoutOf(entry) === query.excludeTimeout)
      return false;
    if (
      query.savedYear !== undefined &&
      savedYearOf(entry) !== query.savedYear
    )
      return false;
    if (
      query.excludeSavedYear !== undefined &&
      savedYearOf(entry) === query.excludeSavedYear
    )
      return false;
    if (
      query.lifecycle &&
      lifecycleOf(entry, currentVersion) !== query.lifecycle
    )
      return false;
    if (
      query.excludeLifecycle &&
      lifecycleOf(entry, currentVersion) === query.excludeLifecycle
    )
      return false;
    if (
      query.savedMonth !== undefined &&
      savedMonthOf(entry) !== query.savedMonth
    )
      return false;
    if (
      query.excludeSavedMonth !== undefined &&
      savedMonthOf(entry) === query.excludeSavedMonth
    )
      return false;
    // ↩️ 復元元の範囲は復元で生まれた版だけを対象にする。
    if (
      query.minRestoredFrom !== undefined &&
      (entry.restoredFromVersion === undefined ||
        entry.restoredFromVersion < query.minRestoredFrom)
    )
      return false;
    if (
      query.maxRestoredFrom !== undefined &&
      (entry.restoredFromVersion === undefined ||
        entry.restoredFromVersion > query.maxRestoredFrom)
    )
      return false;
    if (
      query.minConfigNodes !== undefined &&
      configNodesOf(entry) < query.minConfigNodes
    )
      return false;
    if (
      query.maxConfigNodes !== undefined &&
      configNodesOf(entry) > query.maxConfigNodes
    )
      return false;
    if (
      query.minTagLength !== undefined &&
      longestTagLengthOf(entry) < query.minTagLength
    )
      return false;
    if (
      query.maxTagLength !== undefined &&
      longestTagLengthOf(entry) > query.maxTagLength
    )
      return false;
    if (
      query.minModules !== undefined &&
      moduleKindsOf(entry) < query.minModules
    )
      return false;
    if (
      query.maxModules !== undefined &&
      moduleKindsOf(entry) > query.maxModules
    )
      return false;
    // ⏱️ タイムアウト値の範囲は未指定（サーバー既定）を対象外にする。
    if (
      query.minTimeoutMs !== undefined &&
      (recipe.timeoutMs === undefined || recipe.timeoutMs < query.minTimeoutMs)
    )
      return false;
    if (
      query.maxTimeoutMs !== undefined &&
      (recipe.timeoutMs === undefined || recipe.timeoutMs > query.maxTimeoutMs)
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      codePointLength(recipe.name) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      codePointLength(recipe.name) > query.maxNameLength
    )
      return false;
    if (
      query.minDescriptionLength !== undefined &&
      codePointLength(recipe.description) < query.minDescriptionLength
    )
      return false;
    if (
      query.maxDescriptionLength !== undefined &&
      codePointLength(recipe.description) > query.maxDescriptionLength
    )
      return false;
    if (
      query.minTags !== undefined &&
      (recipe.tags || []).length < query.minTags
    )
      return false;
    if (
      query.maxTags !== undefined &&
      (recipe.tags || []).length > query.maxTags
    )
      return false;
    if (
      query.category &&
      categoryOf(entry, currentVersion) !== query.category
    )
      return false;
    if (
      query.excludeCategory &&
      categoryOf(entry, currentVersion) === query.excludeCategory
    )
      return false;
    if (
      query.savedYearMonth &&
      savedYearMonthOf(entry) !== query.savedYearMonth
    )
      return false;
    if (
      query.excludeSavedYearMonth &&
      savedYearMonthOf(entry) === query.excludeSavedYearMonth
    )
      return false;
    if (
      query.minModuleIdLength !== undefined &&
      longestModuleIdLengthOf(entry) < query.minModuleIdLength
    )
      return false;
    if (
      query.maxModuleIdLength !== undefined &&
      longestModuleIdLengthOf(entry) > query.maxModuleIdLength
    )
      return false;
    if (
      query.minConfigLength !== undefined &&
      configLengthOf(entry) < query.minConfigLength
    )
      return false;
    if (
      query.maxConfigLength !== undefined &&
      configLengthOf(entry) > query.maxConfigLength
    )
      return false;
    if (
      query.detailCategory &&
      detailCategoryOf(entry, currentVersion) !== query.detailCategory
    )
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategoryOf(entry, currentVersion) === query.excludeDetailCategory
    )
      return false;
    if (
      query.savedWeekday !== undefined &&
      savedWeekdayOf(entry) !== query.savedWeekday
    )
      return false;
    if (
      query.excludeSavedWeekday !== undefined &&
      savedWeekdayOf(entry) === query.excludeSavedWeekday
    )
      return false;
    if (query.savedDay !== undefined && savedDayOf(entry) !== query.savedDay)
      return false;
    if (
      query.excludeSavedDay !== undefined &&
      savedDayOf(entry) === query.excludeSavedDay
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      totalLengthOf(entry) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLengthOf(entry) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLengthOf(entry) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLengthOf(entry) > query.maxLongestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategoryOf(entry, currentVersion) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategoryOf(entry, currentVersion) ===
        query.excludeExtendedCategory
    )
      return false;
    if (query.savedHour !== undefined && savedHourOf(entry) !== query.savedHour)
      return false;
    if (
      query.excludeSavedHour !== undefined &&
      savedHourOf(entry) === query.excludeSavedHour
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLengthOf(entry) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLengthOf(entry) > query.maxShortestLength
    )
      return false;
    if (
      query.fullCategory &&
      fullCategoryOf(entry, currentVersion) !== query.fullCategory
    )
      return false;
    if (
      query.excludeFullCategory &&
      fullCategoryOf(entry, currentVersion) === query.excludeFullCategory
    )
      return false;
    if (
      query.savedMinute !== undefined &&
      savedMinuteOf(entry) !== query.savedMinute
    )
      return false;
    if (
      query.excludeSavedMinute !== undefined &&
      savedMinuteOf(entry) === query.excludeSavedMinute
    )
      return false;
    if (
      query.minLengthSpread !== undefined &&
      lengthSpreadOf(entry) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpreadOf(entry) > query.maxLengthSpread
    )
      return false;
    if (
      query.completeCategory &&
      completeCategoryOf(entry, currentVersion) !== query.completeCategory
    )
      return false;
    if (
      query.excludeCompleteCategory &&
      completeCategoryOf(entry, currentVersion) ===
        query.excludeCompleteCategory
    )
      return false;
    if (
      query.savedSecond !== undefined &&
      savedSecondOf(entry) !== query.savedSecond
    )
      return false;
    if (
      query.excludeSavedSecond !== undefined &&
      savedSecondOf(entry) === query.excludeSavedSecond
    )
      return false;
    if (
      query.minMedianLength !== undefined &&
      medianLengthOf(entry) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLengthOf(entry) > query.maxMedianLength
    )
      return false;
    if (
      query.minNameWords !== undefined &&
      wordsOf(recipe.name) < query.minNameWords
    )
      return false;
    if (
      query.maxNameWords !== undefined &&
      wordsOf(recipe.name) > query.maxNameWords
    )
      return false;
    if (
      query.minDescriptionWords !== undefined &&
      wordsOf(recipe.description) < query.minDescriptionWords
    )
      return false;
    if (
      query.maxDescriptionWords !== undefined &&
      wordsOf(recipe.description) > query.maxDescriptionWords
    )
      return false;
    if (query.savedFrom && entry.savedAt < query.savedFrom) return false;
    if (query.savedTo && entry.savedAt > query.savedTo) return false;
    if (query.minVersion !== undefined && entry.version < query.minVersion)
      return false;
    if (query.maxVersion !== undefined && entry.version > query.maxVersion)
      return false;
    if (query.minSteps !== undefined && recipe.nodes.length < query.minSteps)
      return false;
    if (query.maxSteps !== undefined && recipe.nodes.length > query.maxSteps)
      return false;
    return true;
  });
  // 📌 既定は従来どおり版の新しい順。元の並びを壊さずに並べ替える。
  const tie = (left: RecipeVersion, right: RecipeVersion) =>
    right.version - left.version;
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "relevance":
        return relevanceOf(right) - relevanceOf(left) || tie(left, right);
      case "version-asc":
        return left.version - right.version;
      case "saved-desc":
        return right.savedAt.localeCompare(left.savedAt) || tie(left, right);
      case "saved-asc":
        return left.savedAt.localeCompare(right.savedAt) || tie(left, right);
      case "name-asc":
        return (
          left.recipe.name.localeCompare(right.recipe.name, "ja") ||
          tie(left, right)
        );
      case "name-desc":
        return (
          right.recipe.name.localeCompare(left.recipe.name, "ja") ||
          tie(left, right)
        );
      case "steps-asc":
        return (
          left.recipe.nodes.length - right.recipe.nodes.length ||
          tie(left, right)
        );
      case "steps-desc":
        return (
          right.recipe.nodes.length - left.recipe.nodes.length ||
          tie(left, right)
        );
      case "current":
        return (
          Number(stateOf(left, currentVersion) !== "current") -
            Number(stateOf(right, currentVersion) !== "current") ||
          tie(left, right)
        );
      case "tags-asc":
        return (
          (left.recipe.tags || []).length -
            (right.recipe.tags || []).length || tie(left, right)
        );
      case "tags-desc":
        return (
          (right.recipe.tags || []).length -
            (left.recipe.tags || []).length || tie(left, right)
        );
      case "timeout-asc":
      case "timeout-desc": {
        // ⏱️ 未指定（サーバー既定）は値の並びでは後ろへ置く。
        const leftTimeout = left.recipe.timeoutMs;
        const rightTimeout = right.recipe.timeoutMs;
        if (leftTimeout === undefined || rightTimeout === undefined)
          return (
            Number(leftTimeout === undefined) -
              Number(rightTimeout === undefined) || tie(left, right)
          );
        return (
          (query.sort === "timeout-asc"
            ? leftTimeout - rightTimeout
            : rightTimeout - leftTimeout) || tie(left, right)
        );
      }
      case "modules-asc":
        return moduleKindsOf(left) - moduleKindsOf(right) || tie(left, right);
      case "modules-desc":
        return moduleKindsOf(right) - moduleKindsOf(left) || tie(left, right);
      case "name-length-asc":
        return (
          codePointLength(left.recipe.name) -
            codePointLength(right.recipe.name) || tie(left, right)
        );
      case "name-length-desc":
        return (
          codePointLength(right.recipe.name) -
            codePointLength(left.recipe.name) || tie(left, right)
        );
      case "description-length-asc":
        return (
          codePointLength(left.recipe.description) -
            codePointLength(right.recipe.description) || tie(left, right)
        );
      case "description-length-desc":
        return (
          codePointLength(right.recipe.description) -
            codePointLength(left.recipe.description) || tie(left, right)
        );
      case "restored-first":
        return (
          Number(left.source !== "restore") -
            Number(right.source !== "restore") || tie(left, right)
        );
      case "past-first":
        return (
          Number(stateOf(left, currentVersion) !== "past") -
            Number(stateOf(right, currentVersion) !== "past") ||
          tie(left, right)
        );
      case "lifecycle":
      case "lifecycle-desc": {
        const order = (entry: RecipeVersion) =>
          lifecycles.indexOf(lifecycleOf(entry, currentVersion));
        return (
          (query.sort === "lifecycle"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-month-asc":
        return savedMonthOf(left) - savedMonthOf(right) || tie(left, right);
      case "saved-month-desc":
        return savedMonthOf(right) - savedMonthOf(left) || tie(left, right);
      case "restored-from-asc":
      case "restored-from-desc": {
        // ↩️ 復元元が無い版は向きによらず後ろへ置く。
        const leftFrom = left.restoredFromVersion;
        const rightFrom = right.restoredFromVersion;
        if (leftFrom === undefined || rightFrom === undefined)
          return (
            Number(leftFrom === undefined) -
              Number(rightFrom === undefined) || tie(left, right)
          );
        return (
          (query.sort === "restored-from-asc"
            ? leftFrom - rightFrom
            : rightFrom - leftFrom) || tie(left, right)
        );
      }
      case "config-nodes-asc":
        return configNodesOf(left) - configNodesOf(right) || tie(left, right);
      case "config-nodes-desc":
        return configNodesOf(right) - configNodesOf(left) || tie(left, right);
      case "tag-length-asc":
        return (
          longestTagLengthOf(left) - longestTagLengthOf(right) ||
          tie(left, right)
        );
      case "tag-length-desc":
        return (
          longestTagLengthOf(right) - longestTagLengthOf(left) ||
          tie(left, right)
        );
      case "category":
      case "category-desc": {
        const order = (entry: RecipeVersion) =>
          categories.indexOf(categoryOf(entry, currentVersion));
        return (
          (query.sort === "category"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-year-month-asc":
        return (
          savedYearMonthOf(left).localeCompare(savedYearMonthOf(right)) ||
          tie(left, right)
        );
      case "saved-year-month-desc":
        return (
          savedYearMonthOf(right).localeCompare(savedYearMonthOf(left)) ||
          tie(left, right)
        );
      case "module-id-length-asc":
        return (
          longestModuleIdLengthOf(left) - longestModuleIdLengthOf(right) ||
          tie(left, right)
        );
      case "module-id-length-desc":
        return (
          longestModuleIdLengthOf(right) - longestModuleIdLengthOf(left) ||
          tie(left, right)
        );
      case "config-length-asc":
        return configLengthOf(left) - configLengthOf(right) || tie(left, right);
      case "config-length-desc":
        return configLengthOf(right) - configLengthOf(left) || tie(left, right);
      case "detail-category":
      case "detail-category-desc": {
        const order = (entry: RecipeVersion) =>
          detailCategories.indexOf(detailCategoryOf(entry, currentVersion));
        return (
          (query.sort === "detail-category"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-weekday-asc":
        return savedWeekdayOf(left) - savedWeekdayOf(right) || tie(left, right);
      case "saved-weekday-desc":
        return savedWeekdayOf(right) - savedWeekdayOf(left) || tie(left, right);
      case "saved-day-asc":
        return savedDayOf(left) - savedDayOf(right) || tie(left, right);
      case "saved-day-desc":
        return savedDayOf(right) - savedDayOf(left) || tie(left, right);
      case "total-length-asc":
        return totalLengthOf(left) - totalLengthOf(right) || tie(left, right);
      case "total-length-desc":
        return totalLengthOf(right) - totalLengthOf(left) || tie(left, right);
      case "longest-length-asc":
        return longestLengthOf(left) - longestLengthOf(right) || tie(left, right);
      case "longest-length-desc":
        return longestLengthOf(right) - longestLengthOf(left) || tie(left, right);
      case "extended-category":
      case "extended-category-desc": {
        const order = (entry: RecipeVersion) =>
          extendedCategories.indexOf(
            extendedCategoryOf(entry, currentVersion),
          );
        return (
          (query.sort === "extended-category"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-hour-asc":
        return savedHourOf(left) - savedHourOf(right) || tie(left, right);
      case "saved-hour-desc":
        return savedHourOf(right) - savedHourOf(left) || tie(left, right);
      case "shortest-length-asc":
        return shortestLengthOf(left) - shortestLengthOf(right) || tie(left, right);
      case "shortest-length-desc":
        return shortestLengthOf(right) - shortestLengthOf(left) || tie(left, right);
      case "full-category":
      case "full-category-desc": {
        const order = (entry: RecipeVersion) =>
          fullCategories.indexOf(fullCategoryOf(entry, currentVersion));
        return (
          (query.sort === "full-category"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-minute-asc":
        return savedMinuteOf(left) - savedMinuteOf(right) || tie(left, right);
      case "saved-minute-desc":
        return savedMinuteOf(right) - savedMinuteOf(left) || tie(left, right);
      case "length-spread-asc":
        return lengthSpreadOf(left) - lengthSpreadOf(right) || tie(left, right);
      case "length-spread-desc":
        return lengthSpreadOf(right) - lengthSpreadOf(left) || tie(left, right);
      case "complete-category":
      case "complete-category-desc": {
        const order = (entry: RecipeVersion) =>
          completeCategories.indexOf(
            completeCategoryOf(entry, currentVersion),
          );
        return (
          (query.sort === "complete-category"
            ? order(left) - order(right)
            : order(right) - order(left)) || tie(left, right)
        );
      }
      case "saved-second-asc":
        return savedSecondOf(left) - savedSecondOf(right) || tie(left, right);
      case "saved-second-desc":
        return savedSecondOf(right) - savedSecondOf(left) || tie(left, right);
      case "median-length-asc":
        return medianLengthOf(left) - medianLengthOf(right) || tie(left, right);
      case "median-length-desc":
        return medianLengthOf(right) - medianLengthOf(left) || tie(left, right);
      case "name-words-asc":
        return wordsOf(left.recipe.name) - wordsOf(right.recipe.name) || tie(left, right);
      case "name-words-desc":
        return wordsOf(right.recipe.name) - wordsOf(left.recipe.name) || tie(left, right);
      case "description-words-asc":
        return (
          wordsOf(left.recipe.description) -
            wordsOf(right.recipe.description) || tie(left, right)
        );
      case "description-words-desc":
        return (
          wordsOf(right.recipe.description) -
            wordsOf(left.recipe.description) || tie(left, right)
        );
      default:
        return tie(left, right);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  // 🧩 使用モジュール集計は版単位で数える（同じモジュールの
  // 複数ノードは 1 件）。タグ集計も絞り込み前の全件から数える。
  const yearCounts = new Map<number, number>();
  const monthCounts = new Map<number, number>();
  const yearMonthCounts = new Map<string, number>();
  const weekdayCounts = new Map<number, number>();
  const dayCounts = new Map<number, number>();
  const hourCounts = new Map<number, number>();
  const minuteCounts = new Map<number, number>();
  const secondCounts = new Map<number, number>();
  for (const entry of versions) {
    const year = savedYearOf(entry);
    yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    const month = savedMonthOf(entry);
    monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
    const yearMonth = savedYearMonthOf(entry);
    yearMonthCounts.set(yearMonth, (yearMonthCounts.get(yearMonth) || 0) + 1);
    const weekday = savedWeekdayOf(entry);
    weekdayCounts.set(weekday, (weekdayCounts.get(weekday) || 0) + 1);
    const day = savedDayOf(entry);
    dayCounts.set(day, (dayCounts.get(day) || 0) + 1);
    const hour = savedHourOf(entry);
    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    const minute = savedMinuteOf(entry);
    minuteCounts.set(minute, (minuteCounts.get(minute) || 0) + 1);
    const second = savedSecondOf(entry);
    secondCounts.set(second, (secondCounts.get(second) || 0) + 1);
  }
  const moduleCounts = new Map<string, number>();
  const tagCounts = new Map<string, { tag: string; count: number }>();
  for (const entry of versions) {
    for (const moduleId of new Set(
      entry.recipe.nodes.map((node) => node.moduleId),
    ))
      moduleCounts.set(moduleId, (moduleCounts.get(moduleId) || 0) + 1);
    for (const tag of entry.recipe.tags || []) {
      const key = tag.toLowerCase();
      const count = tagCounts.get(key) || { tag, count: 0 };
      count.count += 1;
      tagCounts.set(key, count);
    }
  }
  return {
    versions: page,
    total: filtered.length,
    totalAll: versions.length,
    sources: sources.map((source) => ({
      source,
      count: versions.filter((entry) => entry.source === source).length,
    })),
    states: states.map((state) => ({
      state,
      count: versions.filter(
        (entry) => stateOf(entry, currentVersion) === state,
      ).length,
    })),
    modules: [...moduleCounts.entries()]
      .map(([moduleId, count]) => ({ moduleId, count }))
      .sort(
        (a, b) => b.count - a.count || a.moduleId.localeCompare(b.moduleId),
      ),
    tags: [...tagCounts.values()].sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
    ),
    descriptions: [true, false].map((hasDescription) => ({
      hasDescription,
      count: versions.filter(
        (entry) =>
          Boolean(entry.recipe.description.trim()) === hasDescription,
      ).length,
    })),
    tagPresence: [true, false].map((hasTags) => ({
      hasTags,
      count: versions.filter(
        (entry) => Boolean((entry.recipe.tags || []).length) === hasTags,
      ).length,
    })),
    timeouts: timeouts.map((timeout) => ({
      timeout,
      count: versions.filter((entry) => timeoutOf(entry) === timeout).length,
    })),
    years: [...yearCounts.entries()]
      .map(([year, count]) => ({ year, count }))
      .sort((a, b) => b.year - a.year),
    lifecycles: lifecycles.map((lifecycle) => ({
      lifecycle,
      count: versions.filter(
        (entry) => lifecycleOf(entry, currentVersion) === lifecycle,
      ).length,
    })),
    months: [...monthCounts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month - b.month),
    categories: categories.map((category) => ({
      category,
      count: versions.filter(
        (entry) => categoryOf(entry, currentVersion) === category,
      ).length,
    })),
    savedYearMonths: [...yearMonthCounts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((a, b) => a.month.localeCompare(b.month)),
    detailCategories: detailCategories.map((detailCategory) => ({
      detailCategory,
      count: versions.filter(
        (entry) =>
          detailCategoryOf(entry, currentVersion) === detailCategory,
      ).length,
    })),
    savedWeekdays: [...weekdayCounts.entries()]
      .map(([weekday, count]) => ({ weekday, count }))
      .sort((a, b) => a.weekday - b.weekday),
    savedDays: [...dayCounts.entries()]
      .map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day - b.day),
    extendedCategories: extendedCategories.map((extendedCategory) => ({
      extendedCategory,
      count: versions.filter(
        (entry) =>
          extendedCategoryOf(entry, currentVersion) === extendedCategory,
      ).length,
    })),
    savedHours: [...hourCounts.entries()]
      .map(([hour, count]) => ({ hour, count }))
      .sort((a, b) => a.hour - b.hour),
    fullCategories: fullCategories.map((fullCategory) => ({
      fullCategory,
      count: versions.filter(
        (entry) => fullCategoryOf(entry, currentVersion) === fullCategory,
      ).length,
    })),
    savedMinutes: [...minuteCounts.entries()]
      .map(([minute, count]) => ({ minute, count }))
      .sort((a, b) => a.minute - b.minute),
    completeCategories: completeCategories.map((completeCategory) => ({
      completeCategory,
      count: versions.filter(
        (entry) =>
          completeCategoryOf(entry, currentVersion) === completeCategory,
      ).length,
    })),
    savedSeconds: [...secondCounts.entries()]
      .map(([second, count]) => ({ second, count }))
      .sort((a, b) => a.second - b.second),
  };
}
