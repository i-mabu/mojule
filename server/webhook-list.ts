// 🪝 Webhook トリガー一覧の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピのトリガーだけを検索・集計・並び替えする。
// トークンの秘密値は公開形に含まれないため、ここでも扱わない。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";
import type { WebhookTrigger } from "./triggers";

export type WebhookStatusFilter = "active" | "revoked";
export type WebhookUsageFilter = "used" | "unused";
// 🔀 状態と利用有無を組み合わせた区分。
export type WebhookLifecycleFilter =
  | "active-used"
  | "active-unused"
  | "revoked-used"
  | "revoked-unused";

export interface WebhookListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: "all" | "name" | "prefix" | "id" | "status" | "usage";
  status?: WebhookStatusFilter;
  // 🚫 除外する状態（この状態を除く）。
  excludeStatus?: WebhookStatusFilter;
  usage?: WebhookUsageFilter;
  // 🚫 除外する利用有無（この利用有無を除く）。
  excludeUsage?: WebhookUsageFilter;
  // 🔀 状態×利用有無の複合区分とその除外。
  lifecycle?: WebhookLifecycleFilter;
  excludeLifecycle?: WebhookLifecycleFilter;
  // 🗓️ 発行年（UTC）とその除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  // 🔤 名前の文字数（コードポイント数）の範囲。
  minNameLength?: number;
  maxNameLength?: number;
  // 🗓️ 最終利用年（UTC）とその除外。未利用は年の対象外。
  lastUsedYear?: number;
  excludeLastUsedYear?: number;
  // 🗓️ 失効年（UTC）とその除外。未失効は年の対象外。
  revokedYear?: number;
  excludeRevokedYear?: number;
  // 🔤 公開接頭辞の文字数（コードポイント数）の範囲。
  minPrefixLength?: number;
  maxPrefixLength?: number;
  // ⏳ 有効期間（発行から失効までの日数）の範囲。未失効は対象外。
  minLifetimeDays?: number;
  maxLifetimeDays?: number;
  // 🗓️ 発行・最終利用・失効年月（UTC、YYYY-MM）とその除外。
  // 最終利用・失効の記録が無いものは年月の対象外で、除外では残る。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  lastUsedMonth?: string;
  excludeLastUsedMonth?: string;
  revokedMonth?: string;
  excludeRevokedMonth?: string;
  // 🔤 ID の文字数（コードポイント数）の範囲。
  minIdLength?: number;
  maxIdLength?: number;
  // 🧩 状態区分（状態×利用有無×同名の有無）とその除外。
  // 同名は同じレシピ内に同じ名前のトリガーが他にもあること。
  stateCategory?: WebhookStateCategory;
  excludeStateCategory?: WebhookStateCategory;
  // 🗓️ 発行・最終利用・失効曜日（UTC、0=日曜）とその除外。
  // 最終利用・失効の記録が無いものは曜日の対象外で、除外では残る。
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  lastUsedWeekday?: number;
  excludeLastUsedWeekday?: number;
  revokedWeekday?: number;
  excludeRevokedWeekday?: number;
  // 🗓️ 発行・最終利用・失効日（UTC、1〜31）とその除外。
  createdDay?: number;
  excludeCreatedDay?: number;
  lastUsedDay?: number;
  excludeLastUsedDay?: number;
  revokedDay?: number;
  excludeRevokedDay?: number;
  // 🔤 合計・最長項目（名前・公開接頭辞・ID）とレシピ ID の文字数範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
  // 🧩 詳細区分（状態×利用有無×同名の有無×同接頭辞の有無）とその除外。
  // 同接頭辞は同じレシピ内に同じ公開接頭辞のトリガーが他にもあること。
  detailCategory?: WebhookDetailCategory;
  excludeDetailCategory?: WebhookDetailCategory;
  // 🕐 発行・最終利用・失効時（UTC、0〜23）とその除外。
  // 最終利用・失効の記録が無いものは時の対象外で、除外では残る。
  createdHour?: number;
  excludeCreatedHour?: number;
  lastUsedHour?: number;
  excludeLastUsedHour?: number;
  revokedHour?: number;
  excludeRevokedHour?: number;
  // 🔤 合計（名前・公開接頭辞・ID・レシピ ID）と最短項目の文字数範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）とその除外。
  extendedCategory?: WebhookExtendedCategory;
  excludeExtendedCategory?: WebhookExtendedCategory;
  // 🕐 発行・最終利用・失効分（UTC、0〜59）とその除外。
  // 最終利用・失効の記録が無いものは分の対象外で、除外では残る。
  createdMinute?: number;
  excludeCreatedMinute?: number;
  lastUsedMinute?: number;
  excludeLastUsedMinute?: number;
  revokedMinute?: number;
  excludeRevokedMinute?: number;
  // 🔤 文字数差（名前・公開接頭辞・ID・レシピ ID の最長−最短）の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×公開接頭辞の数字の有無）と除外全区分。
  // prefix-digit は公開接頭辞に数字を含む、prefix-nodigit は含まない。
  fullCategory?: WebhookFullCategory;
  excludeFullCategory?: WebhookFullCategory;
  // 🕒 発行・最終利用・失効秒（UTC、0〜59）とその除外。
  // 最終利用・失効の記録が無いものは秒の対象外で、除外では残る。
  createdSecond?: number;
  excludeCreatedSecond?: number;
  lastUsedSecond?: number;
  excludeLastUsedSecond?: number;
  revokedSecond?: number;
  excludeRevokedSecond?: number;
  // 🔤 中央値項目（名前・公開接頭辞・ID の真ん中）の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords?: number;
  maxNameWords?: number;
  sort?:
    | "registered"
    | "name-asc"
    | "name-desc"
    | "created-desc"
    | "created-asc"
    | "last-used-desc"
    | "last-used-asc"
    | "status"
    | "relevance"
    | "prefix-asc"
    | "prefix-desc"
    | "revoked-first"
    | "used-first"
    | "unused-first"
    | "name-length-asc"
    | "name-length-desc"
    | "id-asc"
    | "id-desc"
    | "lifecycle"
    | "revoked-desc"
    | "revoked-asc"
    | "lifecycle-desc"
    | "prefix-length-asc"
    | "prefix-length-desc"
    | "lifetime-asc"
    | "lifetime-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "last-used-month-asc"
    | "last-used-month-desc"
    | "revoked-month-asc"
    | "revoked-month-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "state-category"
    | "state-category-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "last-used-weekday-asc"
    | "last-used-weekday-desc"
    | "revoked-weekday-asc"
    | "revoked-weekday-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "last-used-day-asc"
    | "last-used-day-desc"
    | "revoked-day-asc"
    | "revoked-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "recipe-id-length-asc"
    | "recipe-id-length-desc"
    | "detail-category"
    | "detail-category-desc"
    | "created-hour-asc"
    | "created-hour-desc"
    | "last-used-hour-asc"
    | "last-used-hour-desc"
    | "revoked-hour-asc"
    | "revoked-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "last-used-minute-asc"
    | "last-used-minute-desc"
    | "revoked-minute-asc"
    | "revoked-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "last-used-second-asc"
    | "last-used-second-desc"
    | "revoked-second-asc"
    | "revoked-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc";
  createdFrom?: string;
  createdTo?: string;
  lastUsedFrom?: string;
  lastUsedTo?: string;
  revokedFrom?: string;
  revokedTo?: string;
  limit?: number;
  offset?: number;
}

const statuses: WebhookStatusFilter[] = ["active", "revoked"];
const usages: WebhookUsageFilter[] = ["used", "unused"];
const lifecycles: WebhookLifecycleFilter[] = [
  "active-used",
  "active-unused",
  "revoked-used",
  "revoked-unused",
];

function statusOf(trigger: WebhookTrigger): WebhookStatusFilter {
  return trigger.revokedAt ? "revoked" : "active";
}

function usageOf(trigger: WebhookTrigger): WebhookUsageFilter {
  return trigger.lastUsedAt ? "used" : "unused";
}

function lifecycleOf(trigger: WebhookTrigger): WebhookLifecycleFilter {
  return `${statusOf(trigger)}-${usageOf(trigger)}` as WebhookLifecycleFilter;
}

// 🗓️ 発行年は UTC の年で数える。
function createdYearOf(trigger: WebhookTrigger): number {
  return new Date(trigger.createdAt).getUTCFullYear();
}

// 🔤 名前の文字数はコードポイント数で数える。
function nameLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.name].length;
}

// 🗓️ 最終利用年・失効年は UTC の年で数え、記録が無ければ対象外にする。
function lastUsedYearOf(trigger: WebhookTrigger): number | undefined {
  return trigger.lastUsedAt
    ? new Date(trigger.lastUsedAt).getUTCFullYear()
    : undefined;
}

function revokedYearOf(trigger: WebhookTrigger): number | undefined {
  return trigger.revokedAt
    ? new Date(trigger.revokedAt).getUTCFullYear()
    : undefined;
}

// 🔤 公開接頭辞の文字数はコードポイント数で数える。
function prefixLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.prefix].length;
}

// ⏳ 有効期間は発行から失効までの日数。未失効は対象外にする。
function lifetimeDaysOf(trigger: WebhookTrigger): number | undefined {
  if (!trigger.revokedAt) return undefined;
  return (
    (new Date(trigger.revokedAt).getTime() -
      new Date(trigger.createdAt).getTime()) /
    86400000
  );
}

// 🗓️ 年月（UTC、YYYY-MM）。記録が無いものは undefined。
function monthOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🗓️ 年月の集計。記録が無いもの（最終利用年月など）は数えない。
function monthCounts(values: Array<string | undefined>) {
  const months = values
    .map((value) => monthOf(value))
    .filter((value): value is string => Boolean(value));
  return [...new Set(months)]
    .sort((left, right) => right.localeCompare(left))
    .map((month) => ({
      month,
      count: months.filter((candidate) => candidate === month).length,
    }));
}

// 🔤 ID の文字数はコードポイント数で数える。
function idLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.id].length;
}


// 🧩 状態区分（状態×利用有無×同名の有無）。
// 有効・利用あり・同名ありを先頭に置く。
export type WebhookStateCategory =
  | "active-used-shared"
  | "active-used-solo"
  | "active-unused-shared"
  | "active-unused-solo"
  | "revoked-used-shared"
  | "revoked-used-solo"
  | "revoked-unused-shared"
  | "revoked-unused-solo";

const stateCategories = [
  "active-used-shared",
  "active-used-solo",
  "active-unused-shared",
  "active-unused-solo",
  "revoked-used-shared",
  "revoked-used-solo",
  "revoked-unused-shared",
  "revoked-unused-solo",
] as const;

function stateCategoryOf(
  trigger: WebhookTrigger,
  nameCounts: Map<string, number>,
): (typeof stateCategories)[number] {
  const shared = (nameCounts.get(trigger.name) || 0) > 1 ? "shared" : "solo";
  return `${lifecycleOf(trigger)}-${shared}` as (typeof stateCategories)[number];
}

// 🧩 詳細区分（状態×利用有無×同名の有無×同接頭辞の有無）。
// 有効・利用あり・同名あり・同接頭辞ありを先頭に置く。
export type WebhookDetailCategory =
  | "active-used-name-shared-prefix-shared"
  | "active-used-name-shared-prefix-solo"
  | "active-used-name-solo-prefix-shared"
  | "active-used-name-solo-prefix-solo"
  | "active-unused-name-shared-prefix-shared"
  | "active-unused-name-shared-prefix-solo"
  | "active-unused-name-solo-prefix-shared"
  | "active-unused-name-solo-prefix-solo"
  | "revoked-used-name-shared-prefix-shared"
  | "revoked-used-name-shared-prefix-solo"
  | "revoked-used-name-solo-prefix-shared"
  | "revoked-used-name-solo-prefix-solo"
  | "revoked-unused-name-shared-prefix-shared"
  | "revoked-unused-name-shared-prefix-solo"
  | "revoked-unused-name-solo-prefix-shared"
  | "revoked-unused-name-solo-prefix-solo";

const detailCategories = [
  "active-used-name-shared-prefix-shared",
  "active-used-name-shared-prefix-solo",
  "active-used-name-solo-prefix-shared",
  "active-used-name-solo-prefix-solo",
  "active-unused-name-shared-prefix-shared",
  "active-unused-name-shared-prefix-solo",
  "active-unused-name-solo-prefix-shared",
  "active-unused-name-solo-prefix-solo",
  "revoked-used-name-shared-prefix-shared",
  "revoked-used-name-shared-prefix-solo",
  "revoked-used-name-solo-prefix-shared",
  "revoked-used-name-solo-prefix-solo",
  "revoked-unused-name-shared-prefix-shared",
  "revoked-unused-name-shared-prefix-solo",
  "revoked-unused-name-solo-prefix-shared",
  "revoked-unused-name-solo-prefix-solo",
] as const;

function detailCategoryOf(
  trigger: WebhookTrigger,
  nameCounts: Map<string, number>,
  prefixCounts: Map<string, number>,
): (typeof detailCategories)[number] {
  const nameShared = (nameCounts.get(trigger.name) || 0) > 1 ? "shared" : "solo";
  const prefixShared =
    (prefixCounts.get(trigger.prefix) || 0) > 1 ? "shared" : "solo";
  return `${lifecycleOf(trigger)}-name-${nameShared}-prefix-${prefixShared}` as (typeof detailCategories)[number];
}

// 🧩 拡張区分（詳細区分×名前の空白の有無）。
// 詳細区分ごとに名前の空白ありを先に置く。
export type WebhookExtendedCategory =
  `${WebhookDetailCategory}-${"spaced" | "compact"}`;

const extendedCategories = ["active-used-name-shared-prefix-shared-spaced", "active-used-name-shared-prefix-shared-compact", "active-used-name-shared-prefix-solo-spaced", "active-used-name-shared-prefix-solo-compact", "active-used-name-solo-prefix-shared-spaced", "active-used-name-solo-prefix-shared-compact", "active-used-name-solo-prefix-solo-spaced", "active-used-name-solo-prefix-solo-compact", "active-unused-name-shared-prefix-shared-spaced", "active-unused-name-shared-prefix-shared-compact", "active-unused-name-shared-prefix-solo-spaced", "active-unused-name-shared-prefix-solo-compact", "active-unused-name-solo-prefix-shared-spaced", "active-unused-name-solo-prefix-shared-compact", "active-unused-name-solo-prefix-solo-spaced", "active-unused-name-solo-prefix-solo-compact", "revoked-used-name-shared-prefix-shared-spaced", "revoked-used-name-shared-prefix-shared-compact", "revoked-used-name-shared-prefix-solo-spaced", "revoked-used-name-shared-prefix-solo-compact", "revoked-used-name-solo-prefix-shared-spaced", "revoked-used-name-solo-prefix-shared-compact", "revoked-used-name-solo-prefix-solo-spaced", "revoked-used-name-solo-prefix-solo-compact", "revoked-unused-name-shared-prefix-shared-spaced", "revoked-unused-name-shared-prefix-shared-compact", "revoked-unused-name-shared-prefix-solo-spaced", "revoked-unused-name-shared-prefix-solo-compact", "revoked-unused-name-solo-prefix-shared-spaced", "revoked-unused-name-solo-prefix-shared-compact", "revoked-unused-name-solo-prefix-solo-spaced", "revoked-unused-name-solo-prefix-solo-compact"] as const;

function extendedCategoryOf(
  trigger: WebhookTrigger,
  nameCounts: Map<string, number>,
  prefixCounts: Map<string, number>,
): (typeof extendedCategories)[number] {
  return `${detailCategoryOf(trigger, nameCounts, prefixCounts)}-${
    /\s/.test(trigger.name) ? "spaced" : "compact"
  }` as (typeof extendedCategories)[number];
}

// 🧩 全区分（拡張区分×公開接頭辞の数字の有無）。
// 拡張区分の順に数字あり（prefix-digit）を数字なし（prefix-nodigit）より先に置く。
export type WebhookFullCategory =
  `${WebhookExtendedCategory}-${"prefix-digit" | "prefix-nodigit"}`;

const fullCategories = ["active-used-name-shared-prefix-shared-spaced-prefix-digit", "active-used-name-shared-prefix-shared-spaced-prefix-nodigit", "active-used-name-shared-prefix-shared-compact-prefix-digit", "active-used-name-shared-prefix-shared-compact-prefix-nodigit", "active-used-name-shared-prefix-solo-spaced-prefix-digit", "active-used-name-shared-prefix-solo-spaced-prefix-nodigit", "active-used-name-shared-prefix-solo-compact-prefix-digit", "active-used-name-shared-prefix-solo-compact-prefix-nodigit", "active-used-name-solo-prefix-shared-spaced-prefix-digit", "active-used-name-solo-prefix-shared-spaced-prefix-nodigit", "active-used-name-solo-prefix-shared-compact-prefix-digit", "active-used-name-solo-prefix-shared-compact-prefix-nodigit", "active-used-name-solo-prefix-solo-spaced-prefix-digit", "active-used-name-solo-prefix-solo-spaced-prefix-nodigit", "active-used-name-solo-prefix-solo-compact-prefix-digit", "active-used-name-solo-prefix-solo-compact-prefix-nodigit", "active-unused-name-shared-prefix-shared-spaced-prefix-digit", "active-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "active-unused-name-shared-prefix-shared-compact-prefix-digit", "active-unused-name-shared-prefix-shared-compact-prefix-nodigit", "active-unused-name-shared-prefix-solo-spaced-prefix-digit", "active-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "active-unused-name-shared-prefix-solo-compact-prefix-digit", "active-unused-name-shared-prefix-solo-compact-prefix-nodigit", "active-unused-name-solo-prefix-shared-spaced-prefix-digit", "active-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "active-unused-name-solo-prefix-shared-compact-prefix-digit", "active-unused-name-solo-prefix-shared-compact-prefix-nodigit", "active-unused-name-solo-prefix-solo-spaced-prefix-digit", "active-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "active-unused-name-solo-prefix-solo-compact-prefix-digit", "active-unused-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-used-name-shared-prefix-shared-spaced-prefix-digit", "revoked-used-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-shared-compact-prefix-digit", "revoked-used-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-used-name-shared-prefix-solo-spaced-prefix-digit", "revoked-used-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-solo-compact-prefix-digit", "revoked-used-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-used-name-solo-prefix-shared-spaced-prefix-digit", "revoked-used-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-shared-compact-prefix-digit", "revoked-used-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-used-name-solo-prefix-solo-spaced-prefix-digit", "revoked-used-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-solo-compact-prefix-digit", "revoked-used-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-digit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-compact-prefix-digit", "revoked-unused-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-digit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-compact-prefix-digit", "revoked-unused-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-digit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-compact-prefix-digit", "revoked-unused-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-compact-prefix-digit", "revoked-unused-name-solo-prefix-solo-compact-prefix-nodigit"] as const;

function fullCategoryOf(
  trigger: WebhookTrigger,
  nameCounts: Map<string, number>,
  prefixCounts: Map<string, number>,
): (typeof fullCategories)[number] {
  return `${extendedCategoryOf(trigger, nameCounts, prefixCounts)}-prefix-${
    /[0-9]/.test(trigger.prefix) ? "digit" : "nodigit"
  }` as (typeof fullCategories)[number];
}

// 🕒 秒（UTC、0〜59）。記録なし・読めなければ undefined。
function utcSecond(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCSeconds();
}

function secondCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const second = utcSecond(value);
    if (second !== undefined)
      counts.set(second, (counts.get(second) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([second, count]) => ({ second, count }));
}

// 🔤 中央値項目（名前・公開接頭辞・ID の真ん中）の文字数。
function medianLength(trigger: WebhookTrigger): number {
  return [...textLengths(trigger)].sort((left, right) => left - right)[1];
}

// 🔤 名前の単語数。空白区切りで数え、空白だけは 0。
function nameWords(trigger: WebhookTrigger): number {
  const trimmed = trigger.name.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

// 🕐 時（UTC、0〜23）。記録なし・読めなければ undefined。
function utcHour(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

function hourCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const hour = utcHour(value);
    if (hour !== undefined) counts.set(hour, (counts.get(hour) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([hour, count]) => ({ hour, count }));
}

// 🕐 分（UTC、0〜59）。記録なし・読めなければ undefined。
function utcMinute(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

function minuteCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const minute = utcMinute(value);
    if (minute !== undefined) counts.set(minute, (counts.get(minute) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([minute, count]) => ({ minute, count }));
}

// 🗓️ 曜日（UTC、0=日曜）と日（UTC、1〜31）。
// 記録なし・読めなければ undefined。
function utcWeekday(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDay();
}

function utcDay(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDate();
}

// 🗓️ 曜日・日の集計。記録なし・読めない日時は含めない。
function weekdayCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const weekday = utcWeekday(value);
    if (weekday !== undefined)
      counts.set(weekday, (counts.get(weekday) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([weekday, count]) => ({ weekday, count }));
}

function dayCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const day = utcDay(value);
    if (day !== undefined) counts.set(day, (counts.get(day) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([day, count]) => ({ day, count }));
}

// 🔤 合計・最長項目の文字数（名前・公開接頭辞・ID、コードポイント数）。
function textLengths(trigger: WebhookTrigger): number[] {
  return [
    nameLengthOf(trigger),
    prefixLengthOf(trigger),
    idLengthOf(trigger),
  ];
}

function totalLength(trigger: WebhookTrigger): number {
  return textLengths(trigger).reduce((sum, length) => sum + length, 0);
}

function longestLength(trigger: WebhookTrigger): number {
  return Math.max(...textLengths(trigger));
}

function recipeIdLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.recipeId].length;
}

// 🔤 合計（レシピ ID を含む）と最短項目の文字数。
function combinedLength(trigger: WebhookTrigger): number {
  return totalLength(trigger) + recipeIdLengthOf(trigger);
}

function shortestLength(trigger: WebhookTrigger): number {
  return Math.min(...textLengths(trigger), recipeIdLengthOf(trigger));
}

// 🔤 文字数差（名前・公開接頭辞・ID・レシピ ID の最長−最短）。
function lengthSpread(trigger: WebhookTrigger): number {
  return (
    Math.max(...textLengths(trigger), recipeIdLengthOf(trigger)) -
    shortestLength(trigger)
  );
}

function compareMonth(
  left: WebhookTrigger,
  right: WebhookTrigger,
  pick: (trigger: WebhookTrigger) => string | undefined,
  descending: boolean,
): number {
  // 🕒 記録が無いトリガーは向きによらず後ろへ置く。
  const leftMonth = monthOf(pick(left));
  const rightMonth = monthOf(pick(right));
  if (!leftMonth && !rightMonth)
    return left.createdAt.localeCompare(right.createdAt);
  if (!leftMonth) return 1;
  if (!rightMonth) return -1;
  return (
    (descending
      ? rightMonth.localeCompare(leftMonth)
      : leftMonth.localeCompare(rightMonth)) ||
    left.createdAt.localeCompare(right.createdAt)
  );
}

function compareLifetime(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未失効のトリガーは向きによらず後ろへ置く。
  const leftDays = lifetimeDaysOf(left);
  const rightDays = lifetimeDaysOf(right);
  if (leftDays === undefined && rightDays === undefined)
    return left.createdAt.localeCompare(right.createdAt);
  if (leftDays === undefined) return 1;
  if (rightDays === undefined) return -1;
  return (
    (descending ? rightDays - leftDays : leftDays - rightDays) ||
    left.createdAt.localeCompare(right.createdAt)
  );
}

function compareRevoked(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未失効のトリガーは向きによらず後ろへ置く。
  if (!left.revokedAt && !right.revokedAt)
    return left.createdAt.localeCompare(right.createdAt);
  if (!left.revokedAt) return 1;
  if (!right.revokedAt) return -1;
  return descending
    ? right.revokedAt.localeCompare(left.revokedAt)
    : left.revokedAt.localeCompare(right.revokedAt);
}

function compareLastUsed(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未利用のトリガーは向きによらず後ろへ置く。
  if (!left.lastUsedAt && !right.lastUsedAt)
    return left.createdAt.localeCompare(right.createdAt);
  if (!left.lastUsedAt) return 1;
  if (!right.lastUsedAt) return -1;
  return descending
    ? right.lastUsedAt.localeCompare(left.lastUsedAt)
    : left.lastUsedAt.localeCompare(right.lastUsedAt);
}

// 🔎 キーワード対象の項目。match で種類を絞れるよう kind を付ける。
// 公開接頭辞だけが対象で、秘密値は含めない。
function webhookKeywordFields(trigger: WebhookTrigger): KeywordField[] {
  const fields: Array<[string, string]> = [
    ["id", trigger.id],
    ["id", trigger.recipeId],
    ["name", trigger.name],
    ["prefix", trigger.prefix],
    ["status", statusOf(trigger)],
    ["usage", usageOf(trigger)],
  ];
  return fields.map(([kind, value]) => ({ kind, value: value.toLowerCase() }));
}

// ⭐ 関連度は名前・公開接頭辞・ID・状態・利用有無の順に重く数える。
const relevanceWeights: Record<string, number> = {
  name: 40,
  prefix: 35,
  id: 30,
  status: 25,
  usage: 20,
};

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として
// ID・レシピ ID・名前・公開接頭辞・状態・利用有無へ照合する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchWebhooks(
  triggers: WebhookTrigger[],
  query: WebhookListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  // 🧩 同名の判定は絞り込み前の全件（同じレシピ内）から数える。
  const nameCounts = new Map<string, number>();
  const prefixCounts = new Map<string, number>();
  for (const trigger of triggers) {
    nameCounts.set(trigger.name, (nameCounts.get(trigger.name) || 0) + 1);
    prefixCounts.set(
      trigger.prefix,
      (prefixCounts.get(trigger.prefix) || 0) + 1,
    );
  }
  const filtered = triggers.filter((trigger) => {
    if (terms.length > 0) {
      const fields = webhookKeywordFields(trigger).filter(
        (field) =>
          !query.match || query.match === "all" || field.kind === query.match,
      );
      if (!keywordTermsMatch(fields, terms)) return false;
    }
    if (query.status && statusOf(trigger) !== query.status) return false;
    if (query.excludeStatus && statusOf(trigger) === query.excludeStatus)
      return false;
    if (query.usage && usageOf(trigger) !== query.usage) return false;
    if (query.excludeUsage && usageOf(trigger) === query.excludeUsage)
      return false;
    if (query.lifecycle && lifecycleOf(trigger) !== query.lifecycle)
      return false;
    if (
      query.excludeLifecycle &&
      lifecycleOf(trigger) === query.excludeLifecycle
    )
      return false;
    if (
      query.createdYear !== undefined &&
      createdYearOf(trigger) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYearOf(trigger) === query.excludeCreatedYear
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      nameLengthOf(trigger) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      nameLengthOf(trigger) > query.maxNameLength
    )
      return false;
    if (
      query.lastUsedYear !== undefined &&
      lastUsedYearOf(trigger) !== query.lastUsedYear
    )
      return false;
    if (
      query.excludeLastUsedYear !== undefined &&
      lastUsedYearOf(trigger) === query.excludeLastUsedYear
    )
      return false;
    if (
      query.revokedYear !== undefined &&
      revokedYearOf(trigger) !== query.revokedYear
    )
      return false;
    if (
      query.excludeRevokedYear !== undefined &&
      revokedYearOf(trigger) === query.excludeRevokedYear
    )
      return false;
    if (
      query.minPrefixLength !== undefined &&
      prefixLengthOf(trigger) < query.minPrefixLength
    )
      return false;
    if (
      query.maxPrefixLength !== undefined &&
      prefixLengthOf(trigger) > query.maxPrefixLength
    )
      return false;
    if (
      query.minLifetimeDays !== undefined &&
      (lifetimeDaysOf(trigger) === undefined ||
        lifetimeDaysOf(trigger)! < query.minLifetimeDays)
    )
      return false;
    if (
      query.maxLifetimeDays !== undefined &&
      (lifetimeDaysOf(trigger) === undefined ||
        lifetimeDaysOf(trigger)! > query.maxLifetimeDays)
    )
      return false;
    const createdMonth = monthOf(trigger.createdAt);
    if (query.createdMonth && createdMonth !== query.createdMonth)
      return false;
    if (
      query.excludeCreatedMonth &&
      createdMonth === query.excludeCreatedMonth
    )
      return false;
    const lastUsedMonth = monthOf(trigger.lastUsedAt);
    if (query.lastUsedMonth && lastUsedMonth !== query.lastUsedMonth)
      return false;
    if (
      query.excludeLastUsedMonth &&
      lastUsedMonth === query.excludeLastUsedMonth
    )
      return false;
    const revokedMonth = monthOf(trigger.revokedAt);
    if (query.revokedMonth && revokedMonth !== query.revokedMonth)
      return false;
    if (
      query.excludeRevokedMonth &&
      revokedMonth === query.excludeRevokedMonth
    )
      return false;
    if (
      query.minIdLength !== undefined &&
      idLengthOf(trigger) < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      idLengthOf(trigger) > query.maxIdLength
    )
      return false;
    if (
      query.stateCategory &&
      stateCategoryOf(trigger, nameCounts) !== query.stateCategory
    )
      return false;
    if (
      query.excludeStateCategory &&
      stateCategoryOf(trigger, nameCounts) === query.excludeStateCategory
    )
      return false;
    // 🗓️ 記録なし・読めない日時は曜日・日条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [trigger.createdAt, query.createdWeekday, query.excludeCreatedWeekday],
      [trigger.lastUsedAt, query.lastUsedWeekday, query.excludeLastUsedWeekday],
      [trigger.revokedAt, query.revokedWeekday, query.excludeRevokedWeekday],
    ] as const) {
      if (wanted !== undefined && utcWeekday(value) !== wanted) return false;
      if (excluded !== undefined && utcWeekday(value) === excluded)
        return false;
    }
    for (const [value, wanted, excluded] of [
      [trigger.createdAt, query.createdDay, query.excludeCreatedDay],
      [trigger.lastUsedAt, query.lastUsedDay, query.excludeLastUsedDay],
      [trigger.revokedAt, query.revokedDay, query.excludeRevokedDay],
    ] as const) {
      if (wanted !== undefined && utcDay(value) !== wanted) return false;
      if (excluded !== undefined && utcDay(value) === excluded) return false;
    }
    if (
      query.minTotalLength !== undefined &&
      totalLength(trigger) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(trigger) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(trigger) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(trigger) > query.maxLongestLength
    )
      return false;
    if (
      query.minRecipeIdLength !== undefined &&
      recipeIdLengthOf(trigger) < query.minRecipeIdLength
    )
      return false;
    if (
      query.maxRecipeIdLength !== undefined &&
      recipeIdLengthOf(trigger) > query.maxRecipeIdLength
    )
      return false;
    if (
      query.detailCategory &&
      detailCategoryOf(trigger, nameCounts, prefixCounts) !==
        query.detailCategory
    )
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategoryOf(trigger, nameCounts, prefixCounts) ===
        query.excludeDetailCategory
    )
      return false;
    // 🕐 記録なし・読めない日時は時条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [trigger.createdAt, query.createdHour, query.excludeCreatedHour],
      [trigger.lastUsedAt, query.lastUsedHour, query.excludeLastUsedHour],
      [trigger.revokedAt, query.revokedHour, query.excludeRevokedHour],
    ] as const) {
      if (wanted !== undefined && utcHour(value) !== wanted) return false;
      if (excluded !== undefined && utcHour(value) === excluded) return false;
    }
    if (
      query.minCombinedLength !== undefined &&
      combinedLength(trigger) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      combinedLength(trigger) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(trigger) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(trigger) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategoryOf(trigger, nameCounts, prefixCounts) !==
        query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategoryOf(trigger, nameCounts, prefixCounts) ===
        query.excludeExtendedCategory
    )
      return false;
    // 🕐 記録なし・読めない日時は分条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [trigger.createdAt, query.createdMinute, query.excludeCreatedMinute],
      [trigger.lastUsedAt, query.lastUsedMinute, query.excludeLastUsedMinute],
      [trigger.revokedAt, query.revokedMinute, query.excludeRevokedMinute],
    ] as const) {
      if (wanted !== undefined && utcMinute(value) !== wanted) return false;
      if (excluded !== undefined && utcMinute(value) === excluded)
        return false;
    }
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(trigger) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(trigger) > query.maxLengthSpread
    )
      return false;
    if (
      query.fullCategory &&
      fullCategoryOf(trigger, nameCounts, prefixCounts) !== query.fullCategory
    )
      return false;
    if (
      query.excludeFullCategory &&
      fullCategoryOf(trigger, nameCounts, prefixCounts) ===
        query.excludeFullCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は秒条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [trigger.createdAt, query.createdSecond, query.excludeCreatedSecond],
      [trigger.lastUsedAt, query.lastUsedSecond, query.excludeLastUsedSecond],
      [trigger.revokedAt, query.revokedSecond, query.excludeRevokedSecond],
    ] as const) {
      if (wanted !== undefined && utcSecond(value) !== wanted) return false;
      if (excluded !== undefined && utcSecond(value) === excluded)
        return false;
    }
    if (
      query.minMedianLength !== undefined &&
      medianLength(trigger) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(trigger) > query.maxMedianLength
    )
      return false;
    if (
      query.minNameWords !== undefined &&
      nameWords(trigger) < query.minNameWords
    )
      return false;
    if (
      query.maxNameWords !== undefined &&
      nameWords(trigger) > query.maxNameWords
    )
      return false;
    if (query.createdFrom && trigger.createdAt < query.createdFrom)
      return false;
    if (query.createdTo && trigger.createdAt > query.createdTo) return false;
    if (
      query.lastUsedFrom &&
      (!trigger.lastUsedAt || trigger.lastUsedAt < query.lastUsedFrom)
    )
      return false;
    if (
      query.lastUsedTo &&
      (!trigger.lastUsedAt || trigger.lastUsedAt > query.lastUsedTo)
    )
      return false;
    if (
      query.revokedFrom &&
      (!trigger.revokedAt || trigger.revokedAt < query.revokedFrom)
    )
      return false;
    if (
      query.revokedTo &&
      (!trigger.revokedAt || trigger.revokedAt > query.revokedTo)
    )
      return false;
    return true;
  });
  // 📌 既定は従来どおり発行順。元の並びを壊さずに並べ替える。
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "name-asc":
        return left.name.localeCompare(right.name, "ja");
      case "name-desc":
        return right.name.localeCompare(left.name, "ja");
      case "created-desc":
        return right.createdAt.localeCompare(left.createdAt);
      case "created-asc":
        return left.createdAt.localeCompare(right.createdAt);
      case "last-used-desc":
        return compareLastUsed(left, right, true);
      case "last-used-asc":
        return compareLastUsed(left, right, false);
      case "status":
        return (
          Number(Boolean(left.revokedAt)) - Number(Boolean(right.revokedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "relevance":
        return (
          keywordRelevanceScore(
            webhookKeywordFields(right),
            terms,
            relevanceWeights,
          ) -
            keywordRelevanceScore(
              webhookKeywordFields(left),
              terms,
              relevanceWeights,
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-asc":
        return left.prefix.localeCompare(right.prefix);
      case "prefix-desc":
        return right.prefix.localeCompare(left.prefix);
      case "revoked-first":
        return (
          Number(Boolean(right.revokedAt)) - Number(Boolean(left.revokedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "used-first":
        return (
          Number(Boolean(right.lastUsedAt)) -
            Number(Boolean(left.lastUsedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "unused-first":
        return (
          Number(Boolean(left.lastUsedAt)) -
            Number(Boolean(right.lastUsedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-length-asc":
        return (
          nameLengthOf(left) - nameLengthOf(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-length-desc":
        return (
          nameLengthOf(right) - nameLengthOf(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "id-asc":
        return left.id.localeCompare(right.id);
      case "id-desc":
        return right.id.localeCompare(left.id);
      case "lifecycle":
        // 🔀 有効・利用あり → 有効・未利用 → 失効・利用あり → 失効・未利用。
        return (
          lifecycles.indexOf(lifecycleOf(left)) -
            lifecycles.indexOf(lifecycleOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "revoked-desc":
        return compareRevoked(left, right, true);
      case "revoked-asc":
        return compareRevoked(left, right, false);
      case "lifecycle-desc":
        // 🔀 失効・未利用 → 失効・利用あり → 有効・未利用 → 有効・利用あり。
        return (
          lifecycles.indexOf(lifecycleOf(right)) -
            lifecycles.indexOf(lifecycleOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-length-asc":
        return (
          prefixLengthOf(left) - prefixLengthOf(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-length-desc":
        return (
          prefixLengthOf(right) - prefixLengthOf(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "lifetime-asc":
        return compareLifetime(left, right, false);
      case "lifetime-desc":
        return compareLifetime(left, right, true);
      case "created-month-asc":
        return compareMonth(left, right, (trigger) => trigger.createdAt, false);
      case "created-month-desc":
        return compareMonth(left, right, (trigger) => trigger.createdAt, true);
      case "last-used-month-asc":
        return compareMonth(left, right, (trigger) => trigger.lastUsedAt, false);
      case "last-used-month-desc":
        return compareMonth(left, right, (trigger) => trigger.lastUsedAt, true);
      case "revoked-month-asc":
        return compareMonth(left, right, (trigger) => trigger.revokedAt, false);
      case "revoked-month-desc":
        return compareMonth(left, right, (trigger) => trigger.revokedAt, true);
      case "id-length-asc":
        return (
          idLengthOf(left) - idLengthOf(right) ||
          left.id.localeCompare(right.id)
        );
      case "id-length-desc":
        return (
          idLengthOf(right) - idLengthOf(left) ||
          left.id.localeCompare(right.id)
        );
      case "state-category":
        return (
          stateCategories.indexOf(stateCategoryOf(left, nameCounts)) -
            stateCategories.indexOf(stateCategoryOf(right, nameCounts)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "state-category-desc":
        return (
          stateCategories.indexOf(stateCategoryOf(right, nameCounts)) -
            stateCategories.indexOf(stateCategoryOf(left, nameCounts)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-weekday-asc":
      case "created-weekday-desc":
      case "last-used-weekday-asc":
      case "last-used-weekday-desc":
      case "revoked-weekday-asc":
      case "revoked-weekday-desc":
      case "created-day-asc":
      case "created-day-desc":
      case "last-used-day-asc":
      case "last-used-day-desc":
      case "revoked-day-asc":
      case "revoked-day-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const pick = (trigger: WebhookTrigger) => {
          const value = query.sort?.startsWith("created")
            ? trigger.createdAt
            : query.sort?.startsWith("last-used")
              ? trigger.lastUsedAt
              : trigger.revokedAt;
          return query.sort?.includes("weekday")
            ? utcWeekday(value)
            : utcDay(value);
        };
        const leftValue = pick(left);
        const rightValue = pick(right);
        if (leftValue === undefined && rightValue === undefined)
          return left.createdAt.localeCompare(right.createdAt);
        if (leftValue === undefined) return 1;
        if (rightValue === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftValue - rightValue
            : rightValue - leftValue) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      }
      case "total-length-asc":
        return (
          totalLength(left) - totalLength(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "total-length-desc":
        return (
          totalLength(right) - totalLength(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "longest-length-asc":
        return (
          longestLength(left) - longestLength(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "longest-length-desc":
        return (
          longestLength(right) - longestLength(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "recipe-id-length-asc":
        return (
          recipeIdLengthOf(left) - recipeIdLengthOf(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "recipe-id-length-desc":
        return (
          recipeIdLengthOf(right) - recipeIdLengthOf(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "detail-category":
        return (
          detailCategories.indexOf(
            detailCategoryOf(left, nameCounts, prefixCounts),
          ) -
            detailCategories.indexOf(
              detailCategoryOf(right, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "detail-category-desc":
        return (
          detailCategories.indexOf(
            detailCategoryOf(right, nameCounts, prefixCounts),
          ) -
            detailCategories.indexOf(
              detailCategoryOf(left, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "created-hour-asc":
      case "created-hour-desc":
      case "last-used-hour-asc":
      case "last-used-hour-desc":
      case "revoked-hour-asc":
      case "revoked-hour-desc": {
        // 🕐 記録なしは向きによらず後ろへ置く。
        const pick = (trigger: WebhookTrigger) =>
          utcHour(
            query.sort?.startsWith("created")
              ? trigger.createdAt
              : query.sort?.startsWith("last-used")
                ? trigger.lastUsedAt
                : trigger.revokedAt,
          );
        const leftHour = pick(left);
        const rightHour = pick(right);
        if (leftHour === undefined && rightHour === undefined)
          return left.createdAt.localeCompare(right.createdAt);
        if (leftHour === undefined) return 1;
        if (rightHour === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftHour - rightHour
            : rightHour - leftHour) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      }
      case "combined-length-asc":
        return (
          combinedLength(left) - combinedLength(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "combined-length-desc":
        return (
          combinedLength(right) - combinedLength(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "shortest-length-asc":
        return (
          shortestLength(left) - shortestLength(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "shortest-length-desc":
        return (
          shortestLength(right) - shortestLength(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "extended-category":
        return (
          extendedCategories.indexOf(
            extendedCategoryOf(left, nameCounts, prefixCounts),
          ) -
            extendedCategories.indexOf(
              extendedCategoryOf(right, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "extended-category-desc":
        return (
          extendedCategories.indexOf(
            extendedCategoryOf(right, nameCounts, prefixCounts),
          ) -
            extendedCategories.indexOf(
              extendedCategoryOf(left, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "created-minute-asc":
      case "created-minute-desc":
      case "last-used-minute-asc":
      case "last-used-minute-desc":
      case "revoked-minute-asc":
      case "revoked-minute-desc": {
        // 🕐 記録なしは向きによらず後ろへ置く。
        const pick = (trigger: WebhookTrigger) =>
          utcMinute(
            query.sort?.startsWith("created")
              ? trigger.createdAt
              : query.sort?.startsWith("last-used")
                ? trigger.lastUsedAt
                : trigger.revokedAt,
          );
        const leftMinute = pick(left);
        const rightMinute = pick(right);
        if (leftMinute === undefined && rightMinute === undefined)
          return left.createdAt.localeCompare(right.createdAt);
        if (leftMinute === undefined) return 1;
        if (rightMinute === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftMinute - rightMinute
            : rightMinute - leftMinute) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      }
      case "length-spread-asc":
        return (
          lengthSpread(left) - lengthSpread(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "length-spread-desc":
        return (
          lengthSpread(right) - lengthSpread(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "full-category":
        return (
          fullCategories.indexOf(
            fullCategoryOf(left, nameCounts, prefixCounts),
          ) -
            fullCategories.indexOf(
              fullCategoryOf(right, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "full-category-desc":
        return (
          fullCategories.indexOf(
            fullCategoryOf(right, nameCounts, prefixCounts),
          ) -
            fullCategories.indexOf(
              fullCategoryOf(left, nameCounts, prefixCounts),
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "created-second-asc":
      case "created-second-desc":
      case "last-used-second-asc":
      case "last-used-second-desc":
      case "revoked-second-asc":
      case "revoked-second-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (trigger: WebhookTrigger) =>
          utcSecond(
            query.sort?.startsWith("created")
              ? trigger.createdAt
              : query.sort?.startsWith("last-used")
                ? trigger.lastUsedAt
                : trigger.revokedAt,
          );
        const leftValue = pick(left);
        const rightValue = pick(right);
        if (leftValue === undefined && rightValue === undefined)
          return left.createdAt.localeCompare(right.createdAt);
        if (leftValue === undefined) return 1;
        if (rightValue === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftValue - rightValue
            : rightValue - leftValue) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      }
      case "median-length-asc":
        return (
          medianLength(left) - medianLength(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "median-length-desc":
        return (
          medianLength(right) - medianLength(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-words-asc":
        return (
          nameWords(left) - nameWords(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-words-desc":
        return (
          nameWords(right) - nameWords(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      default:
        return 0;
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  return {
    triggers: page,
    total: filtered.length,
    totalAll: triggers.length,
    statuses: statuses.map((status) => ({
      status,
      count: triggers.filter((trigger) => statusOf(trigger) === status)
        .length,
    })),
    usages: usages.map((usage) => ({
      usage,
      count: triggers.filter((trigger) => usageOf(trigger) === usage).length,
    })),
    lifecycles: lifecycles.map((lifecycle) => ({
      lifecycle,
      count: triggers.filter(
        (trigger) => lifecycleOf(trigger) === lifecycle,
      ).length,
    })),
    years: [...new Set(triggers.map(createdYearOf))]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter((trigger) => createdYearOf(trigger) === year)
          .length,
      })),
    lastUsedYears: [
      ...new Set(
        triggers
          .map(lastUsedYearOf)
          .filter((year): year is number => year !== undefined),
      ),
    ]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter(
          (trigger) => lastUsedYearOf(trigger) === year,
        ).length,
      })),
    revokedYears: [
      ...new Set(
        triggers
          .map(revokedYearOf)
          .filter((year): year is number => year !== undefined),
      ),
    ]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter((trigger) => revokedYearOf(trigger) === year)
          .length,
      })),
    createdMonths: monthCounts(
      triggers.map((trigger) => trigger.createdAt),
    ),
    lastUsedMonths: monthCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedMonths: monthCounts(triggers.map((trigger) => trigger.revokedAt)),
    stateCategories: stateCategories.map((stateCategory) => ({
      stateCategory,
      count: triggers.filter(
        (trigger) => stateCategoryOf(trigger, nameCounts) === stateCategory,
      ).length,
    })),
    createdWeekdays: weekdayCounts(
      triggers.map((trigger) => trigger.createdAt),
    ),
    lastUsedWeekdays: weekdayCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedWeekdays: weekdayCounts(
      triggers.map((trigger) => trigger.revokedAt),
    ),
    createdDays: dayCounts(triggers.map((trigger) => trigger.createdAt)),
    lastUsedDays: dayCounts(triggers.map((trigger) => trigger.lastUsedAt)),
    revokedDays: dayCounts(triggers.map((trigger) => trigger.revokedAt)),
    detailCategories: detailCategories.map((detailCategory) => ({
      detailCategory,
      count: triggers.filter(
        (trigger) =>
          detailCategoryOf(trigger, nameCounts, prefixCounts) ===
          detailCategory,
      ).length,
    })),
    createdHours: hourCounts(triggers.map((trigger) => trigger.createdAt)),
    lastUsedHours: hourCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedHours: hourCounts(triggers.map((trigger) => trigger.revokedAt)),
    extendedCategories: extendedCategories.map((extendedCategory) => ({
      extendedCategory,
      count: triggers.filter(
        (trigger) =>
          extendedCategoryOf(trigger, nameCounts, prefixCounts) ===
          extendedCategory,
      ).length,
    })),
    createdMinutes: minuteCounts(triggers.map((trigger) => trigger.createdAt)),
    lastUsedMinutes: minuteCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedMinutes: minuteCounts(triggers.map((trigger) => trigger.revokedAt)),
    fullCategories: fullCategories.map((fullCategory) => ({
      fullCategory,
      count: triggers.filter(
        (trigger) =>
          fullCategoryOf(trigger, nameCounts, prefixCounts) === fullCategory,
      ).length,
    })),
    createdSeconds: secondCounts(
      triggers.map((trigger) => trigger.createdAt),
    ),
    lastUsedSeconds: secondCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedSeconds: secondCounts(triggers.map((trigger) => trigger.revokedAt)),
  };
}
