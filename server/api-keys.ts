// 🔑 APIキー一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形のキーだけを検索・集計・並び替えする。秘密値は扱わない。

import type { ApiKeyScope } from "./auth";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

export interface ApiKeyListItem {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  rateLimitPerMinute: number | null;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export type ApiKeyListMatch = "all" | "name" | "prefix" | "id" | "scope";

// 🔀 状態（有効／失効済み）と利用有無の組み合わせ。
export type ApiKeyLifecycle =
  | "active-used"
  | "active-unused"
  | "revoked-used"
  | "revoked-unused";

// 🛡️ 権限区分。持つスコープの中で最も強いものを区分にする。
export type ApiKeyAccess = "admin" | "write" | "run" | "read";

// 🧩 状態（有効／失効済み）とレート制限有無の複合区分。
export type ApiKeyCategory =
  | "active-limited"
  | "active-unlimited"
  | "revoked-limited"
  | "revoked-unlimited";

// 🧭 状態区分。権限区分（最も強いスコープ）と利用有無の組み合わせ。
export type ApiKeyStateCategory =
  | "admin-used"
  | "admin-unused"
  | "write-used"
  | "write-unused"
  | "run-used"
  | "run-unused"
  | "read-used"
  | "read-unused";

export const API_KEY_LIFECYCLES: ApiKeyLifecycle[] = [
  "active-used",
  "active-unused",
  "revoked-used",
  "revoked-unused",
];
export const API_KEY_ACCESSES: ApiKeyAccess[] = [
  "admin",
  "write",
  "run",
  "read",
];
export const API_KEY_CATEGORIES: ApiKeyCategory[] = [
  "active-limited",
  "active-unlimited",
  "revoked-limited",
  "revoked-unlimited",
];
// 🧭 詳細区分。状態と権限区分とレート制限有無の組み合わせ。
export type ApiKeyDetailCategory =
  "active-admin-limited" |
  "active-admin-unlimited" |
  "active-write-limited" |
  "active-write-unlimited" |
  "active-run-limited" |
  "active-run-unlimited" |
  "active-read-limited" |
  "active-read-unlimited" |
  "revoked-admin-limited" |
  "revoked-admin-unlimited" |
  "revoked-write-limited" |
  "revoked-write-unlimited" |
  "revoked-run-limited" |
  "revoked-run-unlimited" |
  "revoked-read-limited" |
  "revoked-read-unlimited";

export const API_KEY_DETAIL_CATEGORIES: ApiKeyDetailCategory[] = [
  "active-admin-limited",
  "active-admin-unlimited",
  "active-write-limited",
  "active-write-unlimited",
  "active-run-limited",
  "active-run-unlimited",
  "active-read-limited",
  "active-read-unlimited",
  "revoked-admin-limited",
  "revoked-admin-unlimited",
  "revoked-write-limited",
  "revoked-write-unlimited",
  "revoked-run-limited",
  "revoked-run-unlimited",
  "revoked-read-limited",
  "revoked-read-unlimited",
];

// 🧩 拡張区分。詳細区分と利用有無の組み合わせ（32区分）。
export type ApiKeyExtendedCategory = `${ApiKeyDetailCategory}-${"used" | "unused"}`;

export const API_KEY_EXTENDED_CATEGORIES: ApiKeyExtendedCategory[] =
  API_KEY_DETAIL_CATEGORIES.flatMap((detail) => [
    `${detail}-used` as ApiKeyExtendedCategory,
    `${detail}-unused` as ApiKeyExtendedCategory,
  ]);

// 🧩 全区分。拡張区分と名前の空白の有無の組み合わせ（64区分）。
export type ApiKeyFullCategory = `${ApiKeyExtendedCategory}-${"spaced" | "compact"}`;

export const API_KEY_FULL_CATEGORIES: ApiKeyFullCategory[] =
  API_KEY_EXTENDED_CATEGORIES.flatMap((extended) => [
    `${extended}-spaced` as ApiKeyFullCategory,
    `${extended}-compact` as ApiKeyFullCategory,
  ]);

// 🧩 完全区分。全区分と接頭辞の数字の有無の組み合わせ（128区分）。
export type ApiKeyCompleteCategory =
  `${ApiKeyFullCategory}-prefix-${"digit" | "nodigit"}`;

export const API_KEY_COMPLETE_CATEGORIES: ApiKeyCompleteCategory[] =
  API_KEY_FULL_CATEGORIES.flatMap((full) => [
    `${full}-prefix-digit` as ApiKeyCompleteCategory,
    `${full}-prefix-nodigit` as ApiKeyCompleteCategory,
  ]);

export const API_KEY_STATE_CATEGORIES: ApiKeyStateCategory[] = [
  "admin-used",
  "admin-unused",
  "write-used",
  "write-unused",
  "run-used",
  "run-unused",
  "read-used",
  "read-unused",
];

export interface ApiKeyListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: ApiKeyListMatch;
  scope?: ApiKeyScope;
  // 🚫 除外スコープ（このスコープを持つキーを除く）。
  excludeScope?: ApiKeyScope;
  status?: "active" | "revoked";
  rateLimit?: "limited" | "unlimited";
  // ⏱️ レート制限の値の範囲。制限なしのキーは範囲指定時に除く。
  minRateLimit?: number;
  maxRateLimit?: number;
  // 🕒 最終利用の有無と期間。未使用のキーは期間指定時に除く。
  hasLastUsed?: boolean;
  lastUsedFrom?: string;
  lastUsedTo?: string;
  // 🗓️ 発行年（UTC）の完全一致と除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  // 🔑 スコープ数の範囲。
  minScopes?: number;
  maxScopes?: number;
  // 🔤 名前の文字数（コードポイント数）の範囲。
  minNameLength?: number;
  maxNameLength?: number;
  // 🚫 失効期間。未失効のキーは期間指定時に除く。
  revokedFrom?: string;
  revokedTo?: string;
  // 🔀 状態×利用有無の複合区分と除外複合区分。
  lifecycle?: ApiKeyLifecycle;
  excludeLifecycle?: ApiKeyLifecycle;
  // 🛡️ 権限区分（持つ最も強いスコープ）と除外権限区分。
  access?: ApiKeyAccess;
  excludeAccess?: ApiKeyAccess;
  // 🗓️ 最終利用年・失効年（UTC）とその除外。記録が無いキーは対象外。
  lastUsedYear?: number;
  excludeLastUsedYear?: number;
  revokedYear?: number;
  excludeRevokedYear?: number;
  // 🧩 状態×レート制限有無の複合区分と除外複合区分。
  category?: ApiKeyCategory;
  excludeCategory?: ApiKeyCategory;
  // 🗓️ 発行年月・最終利用年月・失効年月（UTC、YYYY-MM）とその除外。
  // 記録が無いキーは年月指定時に除く。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  lastUsedMonth?: string;
  excludeLastUsedMonth?: string;
  revokedMonth?: string;
  excludeRevokedMonth?: string;
  // 🔤 接頭辞とIDの文字数（コードポイント数）の範囲。
  minPrefixLength?: number;
  maxPrefixLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  // 🧭 状態区分（権限区分×利用有無）と除外状態区分。
  stateCategory?: ApiKeyStateCategory;
  excludeStateCategory?: ApiKeyStateCategory;
  // 🗓️ 発行曜日・発行日（UTC）とその除外。読めない日時は対象外。
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  createdDay?: number;
  excludeCreatedDay?: number;
  // 🔤 名前と接頭辞の合計／最長項目（名前・接頭辞・ID）／
  // スコープ名合計の文字数（コードポイント数）の範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minScopeLength?: number;
  maxScopeLength?: number;
  // 🧭 詳細区分（状態×権限区分×レート制限有無）と除外詳細区分。
  detailCategory?: ApiKeyDetailCategory;
  excludeDetailCategory?: ApiKeyDetailCategory;
  // 🗓️ 発行時（UTC、0〜23）とその除外。読めない日時は対象外。
  createdHour?: number;
  excludeCreatedHour?: number;
  // 🔤 名前・接頭辞・IDの合計／最短項目の文字数の範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×利用有無）と除外拡張区分。
  extendedCategory?: ApiKeyExtendedCategory;
  excludeExtendedCategory?: ApiKeyExtendedCategory;
  // 🗓️ 発行分（UTC、0〜59）とその除外。読めない日時は対象外。
  createdMinute?: number;
  excludeCreatedMinute?: number;
  // 🔤 最長項目と最短項目の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
  fullCategory?: ApiKeyFullCategory;
  excludeFullCategory?: ApiKeyFullCategory;
  // 🗓️ 発行秒（UTC、0〜59）とその除外。読めない日時は対象外。
  createdSecond?: number;
  excludeCreatedSecond?: number;
  // 🔤 名前・接頭辞・IDの中央値項目の文字数の範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords?: number;
  maxNameWords?: number;
  // 🧩 完全区分（全区分×接頭辞の数字の有無）と除外完全区分。
  completeCategory?: ApiKeyCompleteCategory;
  excludeCompleteCategory?: ApiKeyCompleteCategory;
  // 🗓️ 発行ミリ秒（UTC、0〜999）とその除外。読めない日時は対象外。
  createdMillisecond?: number;
  excludeCreatedMillisecond?: number;
  // 🔤 接頭辞の末尾区画の文字数とその除外。
  prefixSuffixLength?: number;
  excludePrefixSuffixLength?: number;
  // 🔤 接頭辞の区分数、名前と接頭辞の単語数、名前の最長単語の文字数の範囲。
  minPrefixSegments?: number;
  maxPrefixSegments?: number;
  minCombinedWords?: number;
  maxCombinedWords?: number;
  minNameLongestWordLength?: number;
  maxNameLongestWordLength?: number;
  sort?:
    | "created-asc"
    | "created-desc"
    | "relevance"
    | "name-asc"
    | "name-desc"
    | "last-used-desc"
    | "last-used-asc"
    | "rate-limit-asc"
    | "rate-limit-desc"
    | "scopes-asc"
    | "scopes-desc"
    | "prefix-asc"
    | "prefix-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "revoked-first"
    | "active-first"
    | "id-asc"
    | "id-desc"
    | "revoked-desc"
    | "revoked-asc"
    | "lifecycle"
    | "access-desc"
    | "access-asc"
    | "lifecycle-desc"
    | "category"
    | "category-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "prefix-length-asc"
    | "prefix-length-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "state-category"
    | "state-category-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "scope-length-asc"
    | "scope-length-desc"
    | "detail-category"
    | "detail-category-desc"
    | "created-hour-asc"
    | "created-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc"
    | "complete-category"
    | "complete-category-desc"
    | "created-millisecond-asc"
    | "created-millisecond-desc"
    | "prefix-suffix-length-asc"
    | "prefix-suffix-length-desc"
    | "prefix-segments-asc"
    | "prefix-segments-desc"
    | "combined-words-asc"
    | "combined-words-desc"
    | "name-longest-word-asc"
    | "name-longest-word-desc";
  createdFrom?: string;
  createdTo?: string;
  limit?: number;
  offset?: number;
}

// 🗓️ 発行年（UTC）。読めない日時は undefined にする。
function createdYear(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCFullYear();
}

// 🗓️ 日時の年（UTC）。記録が無い・読めない場合は undefined にする。
function yearOf(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCFullYear();
}

// 🗓️ 日時の年月（UTC、YYYY-MM）。記録が無い・読めない場合は undefined。
function monthOf(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🧩 状態×レート制限有無の複合区分。
function categoryOf(key: ApiKeyListItem): ApiKeyCategory {
  const status = key.revokedAt ? "revoked" : "active";
  const limit = key.rateLimitPerMinute === null ? "unlimited" : "limited";
  return `${status}-${limit}` as ApiKeyCategory;
}

// 🔀 状態×利用有無の複合区分。
function lifecycleOf(key: ApiKeyListItem): ApiKeyLifecycle {
  if (key.revokedAt) return key.lastUsedAt ? "revoked-used" : "revoked-unused";
  return key.lastUsedAt ? "active-used" : "active-unused";
}

// 🛡️ 権限区分。admin は全スコープとして扱われている前提で、
// 持つスコープの中で最も強いものを返す。
function accessOf(key: ApiKeyListItem): ApiKeyAccess {
  for (const access of API_KEY_ACCESSES)
    if (key.scopes.includes(access)) return access;
  return "read";
}

// 🔤 名前の文字数。絵文字なども 1 文字として数える。
function nameLength(key: ApiKeyListItem): number {
  return [...key.name].length;
}

// 🧭 状態区分。権限区分と利用有無の組み合わせ。
function stateCategoryOf(key: ApiKeyListItem): ApiKeyStateCategory {
  return `${accessOf(key)}-${key.lastUsedAt ? "used" : "unused"}` as ApiKeyStateCategory;
}

// 🗓️ 発行曜日（UTC、0=日曜）。読めない日時は undefined にする。
function createdWeekday(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDay();
}

// 🗓️ 発行日（UTC、1〜31）。読めない日時は undefined にする。
function createdDay(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDate();
}

// 🔤 名前と接頭辞の合計文字数。
function totalLength(key: ApiKeyListItem): number {
  return nameLength(key) + [...key.prefix].length;
}

// 🔤 名前・接頭辞・ID のうち最長の文字数。
function longestLength(key: ApiKeyListItem): number {
  return Math.max(nameLength(key), [...key.prefix].length, [...key.id].length);
}

// 🧭 詳細区分。状態→権限区分→レート制限有無の順で組み立てる。
function detailCategoryOf(key: ApiKeyListItem): ApiKeyDetailCategory {
  const status = key.revokedAt ? "revoked" : "active";
  const limit = key.rateLimitPerMinute === null ? "unlimited" : "limited";
  return `${status}-${accessOf(key)}-${limit}` as ApiKeyDetailCategory;
}

// 🗓️ 発行時（UTC、0〜23）。読めない日時は undefined にする。
function createdHour(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

// 🔤 名前・接頭辞・ID の合計文字数。
function combinedLength(key: ApiKeyListItem): number {
  return totalLength(key) + [...key.id].length;
}

// 🔤 名前・接頭辞・ID のうち最短の文字数。
function shortestLength(key: ApiKeyListItem): number {
  return Math.min(nameLength(key), [...key.prefix].length, [...key.id].length);
}

// 🧩 拡張区分。詳細区分の順に利用ありを先に置く。
function extendedCategoryOf(key: ApiKeyListItem): ApiKeyExtendedCategory {
  return `${detailCategoryOf(key)}-${key.lastUsedAt ? "used" : "unused"}` as ApiKeyExtendedCategory;
}

// 🗓️ 発行分（UTC、0〜59）。読めない日時は undefined にする。
function createdMinute(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

// 🔤 最長項目と最短項目の文字数差（コードポイント数）。
function lengthSpread(key: ApiKeyListItem): number {
  return longestLength(key) - shortestLength(key);
}

// 🧩 全区分。拡張区分の順に名前の空白ありを先に置く。
function fullCategoryOf(key: ApiKeyListItem): ApiKeyFullCategory {
  return `${extendedCategoryOf(key)}-${/\s/.test(key.name) ? "spaced" : "compact"}` as ApiKeyFullCategory;
}

// 🗓️ 発行秒（UTC、0〜59）。読めない日時は undefined にする。
function createdSecond(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCSeconds();
}

// 🔤 名前・接頭辞・ID の真ん中の文字数。
function medianLength(key: ApiKeyListItem): number {
  const lengths = [nameLength(key), [...key.prefix].length, [...key.id].length].sort(
    (left, right) => left - right,
  );
  return lengths[1];
}

// 🔤 名前の単語数。空白区切りで数え、空の名前は 0 とする。
function nameWords(key: ApiKeyListItem): number {
  const trimmed = key.name.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

// 🧩 完全区分。全区分の順に接頭辞の数字ありを先に置く。
function completeCategoryOf(key: ApiKeyListItem): ApiKeyCompleteCategory {
  return `${fullCategoryOf(key)}-prefix-${/\d/.test(key.prefix) ? "digit" : "nodigit"}` as ApiKeyCompleteCategory;
}

// 🗓️ 発行ミリ秒（UTC、0〜999）。読めない日時は undefined にする。
function createdMillisecond(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMilliseconds();
}

// 🔤 接頭辞の区画。アンダースコア・ドット・ハイフン・プラスで区切る。
function prefixSegments(key: ApiKeyListItem): string[] {
  return key.prefix.split(/[_.\-+]+/).filter(Boolean);
}

// 🔤 接頭辞の末尾区画の文字数。区画が無いときは 0 とする。
function prefixSuffixLength(key: ApiKeyListItem): number {
  const segments = prefixSegments(key);
  return segments.length ? [...segments[segments.length - 1]].length : 0;
}

// 🔤 名前の単語数と接頭辞の区分数の合計。
function combinedWords(key: ApiKeyListItem): number {
  return nameWords(key) + prefixSegments(key).length;
}

// 🔤 名前の最長単語の文字数。空の名前は 0 とする。
function nameLongestWordLength(key: ApiKeyListItem): number {
  const trimmed = key.name.trim();
  return trimmed
    ? Math.max(...trimmed.split(/\s+/).map((word) => [...word].length))
    : 0;
}

// 🔤 スコープ名の合計文字数。スコープなしは 0 文字。
function scopeLength(key: ApiKeyListItem): number {
  return key.scopes.reduce((sum, scope) => sum + [...scope].length, 0);
}

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "ja", { sensitivity: "base" });
}

// 🔎 キーワード対象の項目を集める。スコープは 1 件ずつ数える。
function apiKeySearchFields(
  key: ApiKeyListItem,
  match: ApiKeyListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "name", value: key.name.toLowerCase() },
    { kind: "prefix", value: key.prefix.toLowerCase() },
    { kind: "id", value: key.id.toLowerCase() },
    ...key.scopes.map((scope) => ({
      kind: "scope",
      value: scope.toLowerCase(),
    })),
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchApiKeys(keys: ApiKeyListItem[], query: ApiKeyListQuery) {
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const filtered = keys.filter((key) => {
    if (query.scope && !key.scopes.includes(query.scope)) return false;
    if (query.excludeScope && key.scopes.includes(query.excludeScope))
      return false;
    if (query.status === "active" && key.revokedAt) return false;
    if (query.status === "revoked" && !key.revokedAt) return false;
    if (query.rateLimit === "limited" && key.rateLimitPerMinute === null)
      return false;
    if (query.rateLimit === "unlimited" && key.rateLimitPerMinute !== null)
      return false;
    if (
      query.minRateLimit !== undefined &&
      (key.rateLimitPerMinute === null ||
        key.rateLimitPerMinute < query.minRateLimit)
    )
      return false;
    if (
      query.maxRateLimit !== undefined &&
      (key.rateLimitPerMinute === null ||
        key.rateLimitPerMinute > query.maxRateLimit)
    )
      return false;
    if (query.hasLastUsed === true && !key.lastUsedAt) return false;
    if (query.hasLastUsed === false && key.lastUsedAt) return false;
    if (
      query.lastUsedFrom &&
      (!key.lastUsedAt || key.lastUsedAt < query.lastUsedFrom)
    )
      return false;
    if (
      query.lastUsedTo &&
      (!key.lastUsedAt || key.lastUsedAt > query.lastUsedTo)
    )
      return false;
    if (
      query.createdYear !== undefined &&
      createdYear(key) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYear(key) === query.excludeCreatedYear
    )
      return false;
    if (query.minScopes !== undefined && key.scopes.length < query.minScopes)
      return false;
    if (query.maxScopes !== undefined && key.scopes.length > query.maxScopes)
      return false;
    if (
      query.minNameLength !== undefined &&
      nameLength(key) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      nameLength(key) > query.maxNameLength
    )
      return false;
    if (
      query.revokedFrom &&
      (!key.revokedAt || key.revokedAt < query.revokedFrom)
    )
      return false;
    if (query.revokedTo && (!key.revokedAt || key.revokedAt > query.revokedTo))
      return false;
    if (query.lifecycle && lifecycleOf(key) !== query.lifecycle) return false;
    if (
      query.excludeLifecycle &&
      lifecycleOf(key) === query.excludeLifecycle
    )
      return false;
    if (query.access && accessOf(key) !== query.access) return false;
    if (query.excludeAccess && accessOf(key) === query.excludeAccess)
      return false;
    if (
      query.lastUsedYear !== undefined &&
      yearOf(key.lastUsedAt) !== query.lastUsedYear
    )
      return false;
    if (
      query.excludeLastUsedYear !== undefined &&
      yearOf(key.lastUsedAt) === query.excludeLastUsedYear
    )
      return false;
    if (
      query.revokedYear !== undefined &&
      yearOf(key.revokedAt) !== query.revokedYear
    )
      return false;
    if (
      query.excludeRevokedYear !== undefined &&
      yearOf(key.revokedAt) === query.excludeRevokedYear
    )
      return false;
    if (query.category && categoryOf(key) !== query.category) return false;
    if (query.excludeCategory && categoryOf(key) === query.excludeCategory)
      return false;
    if (
      query.createdMonth &&
      monthOf(key.createdAt) !== query.createdMonth
    )
      return false;
    if (
      query.excludeCreatedMonth &&
      monthOf(key.createdAt) === query.excludeCreatedMonth
    )
      return false;
    if (
      query.lastUsedMonth &&
      monthOf(key.lastUsedAt) !== query.lastUsedMonth
    )
      return false;
    if (
      query.excludeLastUsedMonth &&
      monthOf(key.lastUsedAt) === query.excludeLastUsedMonth
    )
      return false;
    if (query.revokedMonth && monthOf(key.revokedAt) !== query.revokedMonth)
      return false;
    if (
      query.excludeRevokedMonth &&
      monthOf(key.revokedAt) === query.excludeRevokedMonth
    )
      return false;
    if (
      query.minPrefixLength !== undefined &&
      [...key.prefix].length < query.minPrefixLength
    )
      return false;
    if (
      query.maxPrefixLength !== undefined &&
      [...key.prefix].length > query.maxPrefixLength
    )
      return false;
    if (
      query.minIdLength !== undefined &&
      [...key.id].length < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      [...key.id].length > query.maxIdLength
    )
      return false;
    if (
      query.stateCategory &&
      stateCategoryOf(key) !== query.stateCategory
    )
      return false;
    if (
      query.excludeStateCategory &&
      stateCategoryOf(key) === query.excludeStateCategory
    )
      return false;
    if (
      query.createdWeekday !== undefined &&
      createdWeekday(key) !== query.createdWeekday
    )
      return false;
    if (
      query.excludeCreatedWeekday !== undefined &&
      createdWeekday(key) === query.excludeCreatedWeekday
    )
      return false;
    if (
      query.createdDay !== undefined &&
      createdDay(key) !== query.createdDay
    )
      return false;
    if (
      query.excludeCreatedDay !== undefined &&
      createdDay(key) === query.excludeCreatedDay
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      totalLength(key) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(key) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(key) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(key) > query.maxLongestLength
    )
      return false;
    if (
      query.minScopeLength !== undefined &&
      scopeLength(key) < query.minScopeLength
    )
      return false;
    if (
      query.maxScopeLength !== undefined &&
      scopeLength(key) > query.maxScopeLength
    )
      return false;
    if (
      query.detailCategory &&
      detailCategoryOf(key) !== query.detailCategory
    )
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategoryOf(key) === query.excludeDetailCategory
    )
      return false;
    if (
      query.createdHour !== undefined &&
      createdHour(key) !== query.createdHour
    )
      return false;
    if (
      query.excludeCreatedHour !== undefined &&
      createdHour(key) === query.excludeCreatedHour
    )
      return false;
    if (
      query.minCombinedLength !== undefined &&
      combinedLength(key) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      combinedLength(key) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(key) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(key) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategoryOf(key) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategoryOf(key) === query.excludeExtendedCategory
    )
      return false;
    if (
      query.createdMinute !== undefined &&
      createdMinute(key) !== query.createdMinute
    )
      return false;
    if (
      query.excludeCreatedMinute !== undefined &&
      createdMinute(key) === query.excludeCreatedMinute
    )
      return false;
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(key) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(key) > query.maxLengthSpread
    )
      return false;
    if (query.fullCategory && fullCategoryOf(key) !== query.fullCategory)
      return false;
    if (
      query.excludeFullCategory &&
      fullCategoryOf(key) === query.excludeFullCategory
    )
      return false;
    if (
      query.createdSecond !== undefined &&
      createdSecond(key) !== query.createdSecond
    )
      return false;
    if (
      query.excludeCreatedSecond !== undefined &&
      createdSecond(key) === query.excludeCreatedSecond
    )
      return false;
    if (
      query.minMedianLength !== undefined &&
      medianLength(key) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(key) > query.maxMedianLength
    )
      return false;
    if (query.minNameWords !== undefined && nameWords(key) < query.minNameWords)
      return false;
    if (query.maxNameWords !== undefined && nameWords(key) > query.maxNameWords)
      return false;
    if (
      query.completeCategory &&
      completeCategoryOf(key) !== query.completeCategory
    )
      return false;
    if (
      query.excludeCompleteCategory &&
      completeCategoryOf(key) === query.excludeCompleteCategory
    )
      return false;
    if (
      query.createdMillisecond !== undefined &&
      createdMillisecond(key) !== query.createdMillisecond
    )
      return false;
    if (
      query.excludeCreatedMillisecond !== undefined &&
      createdMillisecond(key) === query.excludeCreatedMillisecond
    )
      return false;
    if (
      query.prefixSuffixLength !== undefined &&
      prefixSuffixLength(key) !== query.prefixSuffixLength
    )
      return false;
    if (
      query.excludePrefixSuffixLength !== undefined &&
      prefixSuffixLength(key) === query.excludePrefixSuffixLength
    )
      return false;
    if (
      query.minPrefixSegments !== undefined &&
      prefixSegments(key).length < query.minPrefixSegments
    )
      return false;
    if (
      query.maxPrefixSegments !== undefined &&
      prefixSegments(key).length > query.maxPrefixSegments
    )
      return false;
    if (
      query.minCombinedWords !== undefined &&
      combinedWords(key) < query.minCombinedWords
    )
      return false;
    if (
      query.maxCombinedWords !== undefined &&
      combinedWords(key) > query.maxCombinedWords
    )
      return false;
    if (
      query.minNameLongestWordLength !== undefined &&
      nameLongestWordLength(key) < query.minNameLongestWordLength
    )
      return false;
    if (
      query.maxNameLongestWordLength !== undefined &&
      nameLongestWordLength(key) > query.maxNameLongestWordLength
    )
      return false;
    if (query.createdFrom && key.createdAt < query.createdFrom) return false;
    if (query.createdTo && key.createdAt > query.createdTo) return false;
    if (terms.length === 0) return true;
    return keywordTermsMatch(apiKeySearchFields(key, match), terms);
  });
  // ↕️ 同点は発行の古い順・名前順で安定させる。
  // 関連度順は名前・接頭辞・スコープ・ID の順に一致を重く数える。
  const byCreated = (left: ApiKeyListItem, right: ApiKeyListItem) =>
    left.createdAt.localeCompare(right.createdAt) ||
    compareText(left.name, right.name) ||
    left.id.localeCompare(right.id);
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "created-desc":
        return (
          right.createdAt.localeCompare(left.createdAt) ||
          compareText(left.name, right.name) ||
          left.id.localeCompare(right.id)
        );
      case "relevance": {
        const weights = { name: 40, prefix: 30, scope: 20, id: 10 };
        return (
          keywordRelevanceScore(apiKeySearchFields(right, match), terms, weights) -
            keywordRelevanceScore(apiKeySearchFields(left, match), terms, weights) ||
          byCreated(left, right)
        );
      }
      case "name-asc":
        return compareText(left.name, right.name) || byCreated(left, right);
      case "name-desc":
        return compareText(right.name, left.name) || byCreated(left, right);
      case "last-used-desc":
      case "last-used-asc": {
        // 🕒 未使用のキーは向きによらず後ろへ置く。
        if (!left.lastUsedAt && !right.lastUsedAt) return byCreated(left, right);
        if (!left.lastUsedAt) return 1;
        if (!right.lastUsedAt) return -1;
        return (
          (query.sort === "last-used-desc"
            ? right.lastUsedAt.localeCompare(left.lastUsedAt)
            : left.lastUsedAt.localeCompare(right.lastUsedAt)) ||
          byCreated(left, right)
        );
      }
      case "rate-limit-asc":
      case "rate-limit-desc": {
        // ⏱️ 制限なしのキーは向きによらず後ろへ置く。
        if (left.rateLimitPerMinute === null && right.rateLimitPerMinute === null)
          return byCreated(left, right);
        if (left.rateLimitPerMinute === null) return 1;
        if (right.rateLimitPerMinute === null) return -1;
        return (
          (query.sort === "rate-limit-asc"
            ? left.rateLimitPerMinute - right.rateLimitPerMinute
            : right.rateLimitPerMinute - left.rateLimitPerMinute) ||
          byCreated(left, right)
        );
      }
      case "scopes-asc":
        return left.scopes.length - right.scopes.length || byCreated(left, right);
      case "scopes-desc":
        return right.scopes.length - left.scopes.length || byCreated(left, right);
      case "prefix-asc":
        return compareText(left.prefix, right.prefix) || byCreated(left, right);
      case "prefix-desc":
        return compareText(right.prefix, left.prefix) || byCreated(left, right);
      case "name-length-asc":
        return nameLength(left) - nameLength(right) || byCreated(left, right);
      case "name-length-desc":
        return nameLength(right) - nameLength(left) || byCreated(left, right);
      case "revoked-first":
      case "active-first": {
        // 🚫 失効済み／有効の優先。同状態は発行の古い順で安定させる。
        const rank = (key: ApiKeyListItem) =>
          query.sort === "revoked-first"
            ? key.revokedAt
              ? 0
              : 1
            : key.revokedAt
              ? 1
              : 0;
        return rank(left) - rank(right) || byCreated(left, right);
      }
      case "id-asc":
        return left.id.localeCompare(right.id) || byCreated(left, right);
      case "id-desc":
        return right.id.localeCompare(left.id) || byCreated(left, right);
      case "revoked-desc":
      case "revoked-asc": {
        // 🚫 未失効のキーは向きによらず後ろへ置く。
        if (!left.revokedAt && !right.revokedAt) return byCreated(left, right);
        if (!left.revokedAt) return 1;
        if (!right.revokedAt) return -1;
        return (
          (query.sort === "revoked-desc"
            ? right.revokedAt.localeCompare(left.revokedAt)
            : left.revokedAt.localeCompare(right.revokedAt)) ||
          byCreated(left, right)
        );
      }
      case "lifecycle":
        // 🔀 有効・利用あり → 有効・未使用 → 失効済み・利用あり →
        // 失効済み・未使用の順。
        return (
          API_KEY_LIFECYCLES.indexOf(lifecycleOf(left)) -
            API_KEY_LIFECYCLES.indexOf(lifecycleOf(right)) ||
          byCreated(left, right)
        );
      case "access-desc":
      case "access-asc": {
        // 🛡️ 権限の強い順／弱い順。同区分は発行の古い順。
        const rank = (key: ApiKeyListItem) =>
          API_KEY_ACCESSES.indexOf(accessOf(key));
        return (
          (query.sort === "access-desc"
            ? rank(left) - rank(right)
            : rank(right) - rank(left)) || byCreated(left, right)
        );
      }
      case "lifecycle-desc":
        return (
          API_KEY_LIFECYCLES.indexOf(lifecycleOf(right)) -
            API_KEY_LIFECYCLES.indexOf(lifecycleOf(left)) ||
          byCreated(left, right)
        );
      case "category":
        // 🧩 有効・制限あり → 有効・制限なし → 失効済み・制限あり →
        // 失効済み・制限なしの順。
        return (
          API_KEY_CATEGORIES.indexOf(categoryOf(left)) -
            API_KEY_CATEGORIES.indexOf(categoryOf(right)) ||
          byCreated(left, right)
        );
      case "category-desc":
        return (
          API_KEY_CATEGORIES.indexOf(categoryOf(right)) -
            API_KEY_CATEGORIES.indexOf(categoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-month-asc":
        return (
          (monthOf(left.createdAt) ?? "9999-99").localeCompare(
            monthOf(right.createdAt) ?? "9999-99",
          ) || byCreated(left, right)
        );
      case "created-month-desc":
        return (
          (monthOf(right.createdAt) ?? "").localeCompare(
            monthOf(left.createdAt) ?? "",
          ) || byCreated(left, right)
        );
      case "prefix-length-asc":
        return (
          [...left.prefix].length - [...right.prefix].length ||
          byCreated(left, right)
        );
      case "prefix-length-desc":
        return (
          [...right.prefix].length - [...left.prefix].length ||
          byCreated(left, right)
        );
      case "id-length-asc":
        return [...left.id].length - [...right.id].length || byCreated(left, right);
      case "id-length-desc":
        return [...right.id].length - [...left.id].length || byCreated(left, right);
      case "state-category":
        // 🧭 管理者・利用あり → 管理者・未使用 → 書き込み・利用あり →
        // 書き込み・未使用 → 実行・利用あり → 実行・未使用 →
        // 読み取り・利用あり → 読み取り・未使用の順。
        return (
          API_KEY_STATE_CATEGORIES.indexOf(stateCategoryOf(left)) -
            API_KEY_STATE_CATEGORIES.indexOf(stateCategoryOf(right)) ||
          byCreated(left, right)
        );
      case "state-category-desc":
        return (
          API_KEY_STATE_CATEGORIES.indexOf(stateCategoryOf(right)) -
            API_KEY_STATE_CATEGORIES.indexOf(stateCategoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-weekday-asc":
      case "created-weekday-desc": {
        // 🗓️ 日時が読めないキーは向きによらず後ろへ置く。
        const leftWeekday = createdWeekday(left);
        const rightWeekday = createdWeekday(right);
        if (leftWeekday === undefined && rightWeekday === undefined)
          return byCreated(left, right);
        if (leftWeekday === undefined) return 1;
        if (rightWeekday === undefined) return -1;
        return (
          (query.sort === "created-weekday-asc"
            ? leftWeekday - rightWeekday
            : rightWeekday - leftWeekday) || byCreated(left, right)
        );
      }
      case "created-day-asc":
      case "created-day-desc": {
        const leftDay = createdDay(left);
        const rightDay = createdDay(right);
        if (leftDay === undefined && rightDay === undefined)
          return byCreated(left, right);
        if (leftDay === undefined) return 1;
        if (rightDay === undefined) return -1;
        return (
          (query.sort === "created-day-asc"
            ? leftDay - rightDay
            : rightDay - leftDay) || byCreated(left, right)
        );
      }
      case "total-length-asc":
        return totalLength(left) - totalLength(right) || byCreated(left, right);
      case "total-length-desc":
        return totalLength(right) - totalLength(left) || byCreated(left, right);
      case "longest-length-asc":
        return (
          longestLength(left) - longestLength(right) || byCreated(left, right)
        );
      case "longest-length-desc":
        return (
          longestLength(right) - longestLength(left) || byCreated(left, right)
        );
      case "scope-length-asc":
        return scopeLength(left) - scopeLength(right) || byCreated(left, right);
      case "scope-length-desc":
        return scopeLength(right) - scopeLength(left) || byCreated(left, right);
      case "detail-category":
        // 🧭 有効・管理者・制限ありを先に、状態→権限区分→
        // レート制限有無の順。
        return (
          API_KEY_DETAIL_CATEGORIES.indexOf(detailCategoryOf(left)) -
            API_KEY_DETAIL_CATEGORIES.indexOf(detailCategoryOf(right)) ||
          byCreated(left, right)
        );
      case "detail-category-desc":
        return (
          API_KEY_DETAIL_CATEGORIES.indexOf(detailCategoryOf(right)) -
            API_KEY_DETAIL_CATEGORIES.indexOf(detailCategoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-hour-asc":
      case "created-hour-desc": {
        // 🗓️ 日時が読めないキーは向きによらず後ろへ置く。
        const leftHour = createdHour(left);
        const rightHour = createdHour(right);
        if (leftHour === undefined && rightHour === undefined)
          return byCreated(left, right);
        if (leftHour === undefined) return 1;
        if (rightHour === undefined) return -1;
        return (
          (query.sort === "created-hour-asc"
            ? leftHour - rightHour
            : rightHour - leftHour) || byCreated(left, right)
        );
      }
      case "combined-length-asc":
        return (
          combinedLength(left) - combinedLength(right) ||
          byCreated(left, right)
        );
      case "combined-length-desc":
        return (
          combinedLength(right) - combinedLength(left) ||
          byCreated(left, right)
        );
      case "shortest-length-asc":
        return (
          shortestLength(left) - shortestLength(right) ||
          byCreated(left, right)
        );
      case "shortest-length-desc":
        return (
          shortestLength(right) - shortestLength(left) ||
          byCreated(left, right)
        );
      case "extended-category":
        // 🧩 詳細区分の順に利用ありを先に置く。
        return (
          API_KEY_EXTENDED_CATEGORIES.indexOf(extendedCategoryOf(left)) -
            API_KEY_EXTENDED_CATEGORIES.indexOf(extendedCategoryOf(right)) ||
          byCreated(left, right)
        );
      case "extended-category-desc":
        return (
          API_KEY_EXTENDED_CATEGORIES.indexOf(extendedCategoryOf(right)) -
            API_KEY_EXTENDED_CATEGORIES.indexOf(extendedCategoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-minute-asc":
      case "created-minute-desc": {
        // 🗓️ 日時が読めないキーは向きによらず後ろへ置く。
        const leftMinute = createdMinute(left);
        const rightMinute = createdMinute(right);
        if (leftMinute === undefined && rightMinute === undefined)
          return byCreated(left, right);
        if (leftMinute === undefined) return 1;
        if (rightMinute === undefined) return -1;
        return (
          (query.sort === "created-minute-asc"
            ? leftMinute - rightMinute
            : rightMinute - leftMinute) || byCreated(left, right)
        );
      }
      case "length-spread-asc":
        return lengthSpread(left) - lengthSpread(right) || byCreated(left, right);
      case "length-spread-desc":
        return lengthSpread(right) - lengthSpread(left) || byCreated(left, right);
      case "full-category":
        // 🧩 拡張区分の順に名前の空白ありを先に置く。
        return (
          API_KEY_FULL_CATEGORIES.indexOf(fullCategoryOf(left)) -
            API_KEY_FULL_CATEGORIES.indexOf(fullCategoryOf(right)) ||
          byCreated(left, right)
        );
      case "full-category-desc":
        return (
          API_KEY_FULL_CATEGORIES.indexOf(fullCategoryOf(right)) -
            API_KEY_FULL_CATEGORIES.indexOf(fullCategoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-second-asc":
      case "created-second-desc": {
        // 🗓️ 日時が読めないキーは向きによらず後ろへ置く。
        const leftSecond = createdSecond(left);
        const rightSecond = createdSecond(right);
        if (leftSecond === undefined && rightSecond === undefined)
          return byCreated(left, right);
        if (leftSecond === undefined) return 1;
        if (rightSecond === undefined) return -1;
        return (
          (query.sort === "created-second-asc"
            ? leftSecond - rightSecond
            : rightSecond - leftSecond) || byCreated(left, right)
        );
      }
      case "median-length-asc":
        return medianLength(left) - medianLength(right) || byCreated(left, right);
      case "median-length-desc":
        return medianLength(right) - medianLength(left) || byCreated(left, right);
      case "name-words-asc":
        return nameWords(left) - nameWords(right) || byCreated(left, right);
      case "name-words-desc":
        return nameWords(right) - nameWords(left) || byCreated(left, right);
      case "complete-category":
        // 🧩 全区分の順に接頭辞の数字ありを先に置く。
        return (
          API_KEY_COMPLETE_CATEGORIES.indexOf(completeCategoryOf(left)) -
            API_KEY_COMPLETE_CATEGORIES.indexOf(completeCategoryOf(right)) ||
          byCreated(left, right)
        );
      case "complete-category-desc":
        return (
          API_KEY_COMPLETE_CATEGORIES.indexOf(completeCategoryOf(right)) -
            API_KEY_COMPLETE_CATEGORIES.indexOf(completeCategoryOf(left)) ||
          byCreated(left, right)
        );
      case "created-millisecond-asc":
      case "created-millisecond-desc": {
        // 🗓️ 日時が読めないキーは向きによらず後ろへ置く。
        const leftMillisecond = createdMillisecond(left);
        const rightMillisecond = createdMillisecond(right);
        if (leftMillisecond === undefined && rightMillisecond === undefined)
          return byCreated(left, right);
        if (leftMillisecond === undefined) return 1;
        if (rightMillisecond === undefined) return -1;
        return (
          (query.sort === "created-millisecond-asc"
            ? leftMillisecond - rightMillisecond
            : rightMillisecond - leftMillisecond) || byCreated(left, right)
        );
      }
      case "prefix-suffix-length-asc":
        return (
          prefixSuffixLength(left) - prefixSuffixLength(right) ||
          byCreated(left, right)
        );
      case "prefix-suffix-length-desc":
        return (
          prefixSuffixLength(right) - prefixSuffixLength(left) ||
          byCreated(left, right)
        );
      case "prefix-segments-asc":
        return (
          prefixSegments(left).length - prefixSegments(right).length ||
          byCreated(left, right)
        );
      case "prefix-segments-desc":
        return (
          prefixSegments(right).length - prefixSegments(left).length ||
          byCreated(left, right)
        );
      case "combined-words-asc":
        return combinedWords(left) - combinedWords(right) || byCreated(left, right);
      case "combined-words-desc":
        return combinedWords(right) - combinedWords(left) || byCreated(left, right);
      case "name-longest-word-asc":
        return (
          nameLongestWordLength(left) - nameLongestWordLength(right) ||
          byCreated(left, right)
        );
      case "name-longest-word-desc":
        return (
          nameLongestWordLength(right) - nameLongestWordLength(left) ||
          byCreated(left, right)
        );
      default:
        return byCreated(left, right);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  const yearCounts = new Map<number, number>();
  const lastUsedYearCounts = new Map<number, number>();
  const revokedYearCounts = new Map<number, number>();
  for (const key of keys) {
    const year = createdYear(key);
    if (year !== undefined) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    const lastUsedYear = yearOf(key.lastUsedAt);
    if (lastUsedYear !== undefined)
      lastUsedYearCounts.set(
        lastUsedYear,
        (lastUsedYearCounts.get(lastUsedYear) || 0) + 1,
      );
    const revokedYear = yearOf(key.revokedAt);
    if (revokedYear !== undefined)
      revokedYearCounts.set(
        revokedYear,
        (revokedYearCounts.get(revokedYear) || 0) + 1,
      );
  }
  const createdMonthCounts = new Map<string, number>();
  const lastUsedMonthCounts = new Map<string, number>();
  const revokedMonthCounts = new Map<string, number>();
  for (const key of keys) {
    const created = monthOf(key.createdAt);
    if (created)
      createdMonthCounts.set(created, (createdMonthCounts.get(created) || 0) + 1);
    const lastUsed = monthOf(key.lastUsedAt);
    if (lastUsed)
      lastUsedMonthCounts.set(
        lastUsed,
        (lastUsedMonthCounts.get(lastUsed) || 0) + 1,
      );
    const revoked = monthOf(key.revokedAt);
    if (revoked)
      revokedMonthCounts.set(revoked, (revokedMonthCounts.get(revoked) || 0) + 1);
  }
  const toMonthCounts = (counts: Map<string, number>) =>
    [...counts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((left, right) => right.month.localeCompare(left.month));
  const toYearCounts = (counts: Map<number, number>) =>
    [...counts.entries()]
      .map(([year, count]) => ({ year, count }))
      .sort((left, right) => right.year - left.year);
  return {
    keys: page,
    total: filtered.length,
    totalAll: keys.length,
    scopes: (["read", "run", "write", "admin"] as const).map((scope) => ({
      scope,
      count: keys.filter((key) => key.scopes.includes(scope)).length,
    })),
    statuses: (["active", "revoked"] as const).map((status) => ({
      status,
      count: keys.filter((key) =>
        status === "active" ? !key.revokedAt : Boolean(key.revokedAt),
      ).length,
    })),
    rateLimits: (["limited", "unlimited"] as const).map((rateLimit) => ({
      rateLimit,
      count: keys.filter((key) =>
        rateLimit === "limited"
          ? key.rateLimitPerMinute !== null
          : key.rateLimitPerMinute === null,
      ).length,
    })),
    usages: (["used", "unused"] as const).map((usage) => ({
      usage,
      count: keys.filter((key) =>
        usage === "used" ? Boolean(key.lastUsedAt) : !key.lastUsedAt,
      ).length,
    })),
    years: toYearCounts(yearCounts),
    lifecycles: API_KEY_LIFECYCLES.map((lifecycle) => ({
      lifecycle,
      count: keys.filter((key) => lifecycleOf(key) === lifecycle).length,
    })),
    accesses: API_KEY_ACCESSES.map((access) => ({
      access,
      count: keys.filter((key) => accessOf(key) === access).length,
    })),
    lastUsedYears: toYearCounts(lastUsedYearCounts),
    revokedYears: toYearCounts(revokedYearCounts),
    categories: API_KEY_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => categoryOf(key) === category).length,
    })),
    createdMonths: toMonthCounts(createdMonthCounts),
    lastUsedMonths: toMonthCounts(lastUsedMonthCounts),
    revokedMonths: toMonthCounts(revokedMonthCounts),
    stateCategories: API_KEY_STATE_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => stateCategoryOf(key) === category).length,
    })),
    createdWeekdays: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
      weekday,
      count: keys.filter((key) => createdWeekday(key) === weekday).length,
    })),
    createdDays: [...new Set(keys.map(createdDay).filter((day) => day !== undefined))]
      .sort((left, right) => left - right)
      .map((day) => ({
        day,
        count: keys.filter((key) => createdDay(key) === day).length,
      })),
    detailCategories: API_KEY_DETAIL_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => detailCategoryOf(key) === category).length,
    })),
    createdHours: [
      ...new Set(keys.map(createdHour).filter((hour) => hour !== undefined)),
    ]
      .sort((left, right) => left - right)
      .map((hour) => ({
        hour,
        count: keys.filter((key) => createdHour(key) === hour).length,
      })),
    extendedCategories: API_KEY_EXTENDED_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => extendedCategoryOf(key) === category)
        .length,
    })),
    createdMinutes: [
      ...new Set(keys.map(createdMinute).filter((minute) => minute !== undefined)),
    ]
      .sort((left, right) => left - right)
      .map((minute) => ({
        minute,
        count: keys.filter((key) => createdMinute(key) === minute).length,
      })),
    fullCategories: API_KEY_FULL_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => fullCategoryOf(key) === category).length,
    })),
    createdSeconds: [
      ...new Set(keys.map(createdSecond).filter((second) => second !== undefined)),
    ]
      .sort((left, right) => left - right)
      .map((second) => ({
        second,
        count: keys.filter((key) => createdSecond(key) === second).length,
      })),
    completeCategories: API_KEY_COMPLETE_CATEGORIES.map((category) => ({
      category,
      count: keys.filter((key) => completeCategoryOf(key) === category).length,
    })),
    createdMilliseconds: [
      ...new Set(
        keys
          .map(createdMillisecond)
          .filter((millisecond) => millisecond !== undefined),
      ),
    ]
      .sort((left, right) => left - right)
      .map((millisecond) => ({
        millisecond,
        count: keys.filter(
          (key) => createdMillisecond(key) === millisecond,
        ).length,
      })),
    prefixSuffixLengths: [
      ...new Set(keys.map(prefixSuffixLength)),
    ]
      .sort((left, right) => left - right)
      .map((length) => ({
        prefixSuffixLength: length,
        count: keys.filter((key) => prefixSuffixLength(key) === length).length,
      })),
  };
}
