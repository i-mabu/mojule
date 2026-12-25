// 📋 スケジュール一覧の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピのスケジュールだけを検索・集計・並び替えする。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";
import type { RecipeSchedule, ScheduleStatus } from "./schedules";

export type ScheduleLastStatusFilter = ScheduleStatus | "none";

export interface ScheduleListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: "all" | "id" | "name" | "message" | "status" | "error" | "state";
  enabled?: boolean;
  lastStatus?: ScheduleLastStatusFilter;
  // 🚫 除外する最終結果（この結果を除く）。
  excludeLastStatus?: ScheduleLastStatusFilter;
  // ⚠️ エラーの有無。
  hasError?: boolean;
  // ⏰ 期限の状態。有効なものだけが対象で、無効なものはどちらでもない。
  dueState?: "overdue" | "upcoming";
  // 🚫 除外する期限状態（無効なものは残る）。
  excludeDueState?: "overdue" | "upcoming";
  // ⏱️ 間隔の帯。1 時間以内／1 日以内／1 日超。
  intervalBand?: "hourly" | "daily" | "weekly";
  excludeIntervalBand?: "hourly" | "daily" | "weekly";
  // 🏃 最終実行の記録の有無。
  hasLastRun?: boolean;
  // 📅 登録年（UTC）とその除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  minNameLength?: number;
  maxNameLength?: number;
  minMessageLength?: number;
  maxMessageLength?: number;
  // 🔀 有効状態×期限状態の複合区分とその除外。
  lifecycle?: "enabled-overdue" | "enabled-upcoming" | "disabled";
  excludeLifecycle?: "enabled-overdue" | "enabled-upcoming" | "disabled";
  // 📅 更新年・最終実行年（UTC）とその除外。最終実行の記録が無いものは
  // 最終実行年の対象外で、除外年では残る。
  updatedYear?: number;
  excludeUpdatedYear?: number;
  lastRunYear?: number;
  excludeLastRunYear?: number;
  // ✏️ 登録後に変更された記録（更新日時が登録日時と違う）の有無。
  edited?: boolean;
  // ⚠️ エラー文の文字数範囲。エラーが無いものは 0 文字として数える。
  minErrorLength?: number;
  maxErrorLength?: number;
  // 🧩 状態区分（有効状態×エラーの有無）とその除外。
  category?:
    | "enabled-no-error"
    | "enabled-error"
    | "disabled-no-error"
    | "disabled-error";
  excludeCategory?:
    | "enabled-no-error"
    | "enabled-error"
    | "disabled-no-error"
    | "disabled-error";
  // 🗓️ 登録・更新・最終実行・次回年月（UTC、YYYY-MM）とその除外。
  // 最終実行の記録が無いものは最終実行年月の対象外で、除外では残る。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  updatedMonth?: string;
  excludeUpdatedMonth?: string;
  lastRunMonth?: string;
  excludeLastRunMonth?: string;
  nextMonth?: string;
  excludeNextMonth?: string;
  // 🔤 ID の文字数範囲。
  minIdLength?: number;
  maxIdLength?: number;
  // 🧩 状態区分（有効状態×エラーの有無×最終実行の記録の有無）とその除外。
  stateCategory?: ScheduleStateCategory;
  excludeStateCategory?: ScheduleStateCategory;
  // 🗓️ 登録・更新・最終実行・次回曜日（UTC、0=日曜）とその除外。
  // 最終実行の記録が無いものは最終実行曜日の対象外で、除外では残る。
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  updatedWeekday?: number;
  excludeUpdatedWeekday?: number;
  lastRunWeekday?: number;
  excludeLastRunWeekday?: number;
  nextWeekday?: number;
  excludeNextWeekday?: number;
  // 🗓️ 登録・更新・最終実行・次回日（UTC、1〜31）とその除外。
  createdDay?: number;
  excludeCreatedDay?: number;
  updatedDay?: number;
  excludeUpdatedDay?: number;
  lastRunDay?: number;
  excludeLastRunDay?: number;
  nextDay?: number;
  excludeNextDay?: number;
  // 🔤 合計・最長項目（名前・入力・エラー・ID）とレシピ ID の文字数範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
  // 🧩 詳細区分（有効状態×エラーの有無×最終実行の記録の有無×変更記録の有無）とその除外。
  detailCategory?: ScheduleDetailCategory;
  excludeDetailCategory?: ScheduleDetailCategory;
  // 🕐 登録・更新・最終実行・次回時（UTC、0〜23）とその除外。
  // 最終実行の記録が無いものは最終実行時の対象外で、除外では残る。
  createdHour?: number;
  excludeCreatedHour?: number;
  updatedHour?: number;
  excludeUpdatedHour?: number;
  lastRunHour?: number;
  excludeLastRunHour?: number;
  nextHour?: number;
  excludeNextHour?: number;
  // 🔤 合計（名前・入力・エラー・ID・レシピ ID）と
  // 最短項目（名前・入力・ID・レシピ ID）の文字数範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
  // spaced は入力に空白を含む、compact は含まない。
  extendedCategory?: ScheduleExtendedCategory;
  excludeExtendedCategory?: ScheduleExtendedCategory;
  // 🕒 登録・更新・最終実行・次回分（UTC、0〜59）とその除外。
  // 最終実行の記録が無いものは最終実行分の対象外で、除外では残る。
  createdMinute?: number;
  excludeCreatedMinute?: number;
  updatedMinute?: number;
  excludeUpdatedMinute?: number;
  lastRunMinute?: number;
  excludeLastRunMinute?: number;
  nextMinute?: number;
  excludeNextMinute?: number;
  // 🔤 名前・入力・ID・レシピ ID の最長と最短の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
  // name-spaced は名前に空白を含む、name-compact は含まない。
  fullCategory?: ScheduleFullCategory;
  excludeFullCategory?: ScheduleFullCategory;
  // 🕒 登録・更新・最終実行・次回秒（UTC、0〜59）とその除外。
  // 最終実行の記録が無いものは最終実行秒の対象外で、除外では残る。
  createdSecond?: number;
  excludeCreatedSecond?: number;
  updatedSecond?: number;
  excludeUpdatedSecond?: number;
  lastRunSecond?: number;
  excludeLastRunSecond?: number;
  nextSecond?: number;
  excludeNextSecond?: number;
  // 🔤 中央値項目（名前・入力・ID の真ん中）の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 入力の単語数（空白区切り）の範囲。
  minMessageWords?: number;
  maxMessageWords?: number;
  sort?:
    | "registered"
    | "name-asc"
    | "name-desc"
    | "interval-asc"
    | "interval-desc"
    | "next-asc"
    | "next-desc"
    | "last-run-desc"
    | "last-run-asc"
    | "created-desc"
    | "created-asc"
    | "enabled"
    | "relevance"
    | "updated-desc"
    | "updated-asc"
    | "message-asc"
    | "message-desc"
    | "disabled"
    | "overdue-first"
    | "name-length-asc"
    | "name-length-desc"
    | "message-length-asc"
    | "message-length-desc"
    | "lifecycle"
    | "lifecycle-desc"
    | "id-asc"
    | "id-desc"
    | "error-length-asc"
    | "error-length-desc"
    | "edited-first"
    | "unedited-first"
    | "category"
    | "category-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "updated-month-asc"
    | "updated-month-desc"
    | "last-run-month-asc"
    | "last-run-month-desc"
    | "next-month-asc"
    | "next-month-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "state-category"
    | "state-category-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "updated-weekday-asc"
    | "updated-weekday-desc"
    | "last-run-weekday-asc"
    | "last-run-weekday-desc"
    | "next-weekday-asc"
    | "next-weekday-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "updated-day-asc"
    | "updated-day-desc"
    | "last-run-day-asc"
    | "last-run-day-desc"
    | "next-day-asc"
    | "next-day-desc"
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
    | "updated-hour-asc"
    | "updated-hour-desc"
    | "last-run-hour-asc"
    | "last-run-hour-desc"
    | "next-hour-asc"
    | "next-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "updated-minute-asc"
    | "updated-minute-desc"
    | "last-run-minute-asc"
    | "last-run-minute-desc"
    | "next-minute-asc"
    | "next-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "updated-second-asc"
    | "updated-second-desc"
    | "last-run-second-asc"
    | "last-run-second-desc"
    | "next-second-asc"
    | "next-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "message-words-asc"
    | "message-words-desc";
  minIntervalMinutes?: number;
  maxIntervalMinutes?: number;
  nextFrom?: string;
  nextTo?: string;
  lastRunFrom?: string;
  lastRunTo?: string;
  createdFrom?: string;
  createdTo?: string;
  updatedFrom?: string;
  updatedTo?: string;
  limit?: number;
  offset?: number;
}

const lastStatuses: ScheduleLastStatusFilter[] = [
  "success",
  "failed",
  "skipped",
  "none",
];

function compareLastRun(
  left: RecipeSchedule,
  right: RecipeSchedule,
  descending: boolean,
): number {
  // 🕒 未実行のスケジュールは向きによらず後ろへ置く。
  if (!left.lastRunAt && !right.lastRunAt)
    return left.createdAt.localeCompare(right.createdAt);
  if (!left.lastRunAt) return 1;
  if (!right.lastRunAt) return -1;
  return descending
    ? right.lastRunAt.localeCompare(left.lastRunAt)
    : left.lastRunAt.localeCompare(right.lastRunAt);
}

// ⏰ 期限の状態。有効で次回が過ぎていれば期限切れ、先なら今後。
function dueStateOf(
  schedule: RecipeSchedule,
  now: number,
): "overdue" | "upcoming" | null {
  if (!schedule.enabled) return null;
  return Date.parse(schedule.nextRunAt) <= now ? "overdue" : "upcoming";
}

// ⏱️ 間隔の帯。1 時間以内／1 日以内（1 時間超）／1 日超。
function intervalBandOf(
  schedule: RecipeSchedule,
): "hourly" | "daily" | "weekly" {
  if (schedule.intervalMinutes <= 60) return "hourly";
  if (schedule.intervalMinutes <= 1440) return "daily";
  return "weekly";
}

const intervalBands = ["hourly", "daily", "weekly"] as const;

const lifecycles = [
  "enabled-overdue",
  "enabled-upcoming",
  "disabled",
] as const;

// 🔀 複合区分。有効で期限切れ／有効で今後実行／無効の 3 区分。
function lifecycleOf(
  schedule: RecipeSchedule,
  now: number,
): (typeof lifecycles)[number] {
  if (!schedule.enabled) return "disabled";
  return dueStateOf(schedule, now) === "overdue"
    ? "enabled-overdue"
    : "enabled-upcoming";
}

const categories = [
  "enabled-no-error",
  "enabled-error",
  "disabled-no-error",
  "disabled-error",
] as const;

// 🧩 状態区分。有効・エラーなし→有効・エラーあり→
// 無効・エラーなし→無効・エラーありの順。
function categoryOf(schedule: RecipeSchedule): (typeof categories)[number] {
  const state = schedule.enabled ? "enabled" : "disabled";
  return `${state}-${schedule.lastError ? "error" : "no-error"}` as (typeof categories)[number];
}

// 🧩 状態区分（有効状態×エラーの有無×最終実行の記録の有無）。
// 有効・エラーなし・記録ありを先頭に置く。
export type ScheduleStateCategory =
  | "enabled-no-error-run"
  | "enabled-no-error-no-run"
  | "enabled-error-run"
  | "enabled-error-no-run"
  | "disabled-no-error-run"
  | "disabled-no-error-no-run"
  | "disabled-error-run"
  | "disabled-error-no-run";

const stateCategories = [
  "enabled-no-error-run",
  "enabled-no-error-no-run",
  "enabled-error-run",
  "enabled-error-no-run",
  "disabled-no-error-run",
  "disabled-no-error-no-run",
  "disabled-error-run",
  "disabled-error-no-run",
] as const;

function stateCategoryOf(
  schedule: RecipeSchedule,
): (typeof stateCategories)[number] {
  return `${categoryOf(schedule)}-${schedule.lastRunAt ? "run" : "no-run"}` as (typeof stateCategories)[number];
}

// 🧩 詳細区分（有効状態×エラーの有無×最終実行の記録の有無×変更記録の有無）。
// 有効・エラーなし・記録あり・変更記録ありを先頭に置く。
export type ScheduleDetailCategory =
  | "enabled-no-error-run-edited"
  | "enabled-no-error-run-unedited"
  | "enabled-no-error-no-run-edited"
  | "enabled-no-error-no-run-unedited"
  | "enabled-error-run-edited"
  | "enabled-error-run-unedited"
  | "enabled-error-no-run-edited"
  | "enabled-error-no-run-unedited"
  | "disabled-no-error-run-edited"
  | "disabled-no-error-run-unedited"
  | "disabled-no-error-no-run-edited"
  | "disabled-no-error-no-run-unedited"
  | "disabled-error-run-edited"
  | "disabled-error-run-unedited"
  | "disabled-error-no-run-edited"
  | "disabled-error-no-run-unedited";

const detailCategories = [
  "enabled-no-error-run-edited",
  "enabled-no-error-run-unedited",
  "enabled-no-error-no-run-edited",
  "enabled-no-error-no-run-unedited",
  "enabled-error-run-edited",
  "enabled-error-run-unedited",
  "enabled-error-no-run-edited",
  "enabled-error-no-run-unedited",
  "disabled-no-error-run-edited",
  "disabled-no-error-run-unedited",
  "disabled-no-error-no-run-edited",
  "disabled-no-error-no-run-unedited",
  "disabled-error-run-edited",
  "disabled-error-run-unedited",
  "disabled-error-no-run-edited",
  "disabled-error-no-run-unedited",
] as const;

function detailCategoryOf(
  schedule: RecipeSchedule,
): (typeof detailCategories)[number] {
  return `${stateCategoryOf(schedule)}-${isEdited(schedule) ? "edited" : "unedited"}` as (typeof detailCategories)[number];
}

// 🧩 拡張区分（詳細区分×入力の空白の有無）。
// 詳細区分の順に入力の空白あり（spaced）を空白なし（compact）より先に置く。
export type ScheduleExtendedCategory = "enabled-no-error-run-edited-spaced" | "enabled-no-error-run-edited-compact" | "enabled-no-error-run-unedited-spaced" | "enabled-no-error-run-unedited-compact" | "enabled-no-error-no-run-edited-spaced" | "enabled-no-error-no-run-edited-compact" | "enabled-no-error-no-run-unedited-spaced" | "enabled-no-error-no-run-unedited-compact" | "enabled-error-run-edited-spaced" | "enabled-error-run-edited-compact" | "enabled-error-run-unedited-spaced" | "enabled-error-run-unedited-compact" | "enabled-error-no-run-edited-spaced" | "enabled-error-no-run-edited-compact" | "enabled-error-no-run-unedited-spaced" | "enabled-error-no-run-unedited-compact" | "disabled-no-error-run-edited-spaced" | "disabled-no-error-run-edited-compact" | "disabled-no-error-run-unedited-spaced" | "disabled-no-error-run-unedited-compact" | "disabled-no-error-no-run-edited-spaced" | "disabled-no-error-no-run-edited-compact" | "disabled-no-error-no-run-unedited-spaced" | "disabled-no-error-no-run-unedited-compact" | "disabled-error-run-edited-spaced" | "disabled-error-run-edited-compact" | "disabled-error-run-unedited-spaced" | "disabled-error-run-unedited-compact" | "disabled-error-no-run-edited-spaced" | "disabled-error-no-run-edited-compact" | "disabled-error-no-run-unedited-spaced" | "disabled-error-no-run-unedited-compact";

const extendedCategories = ["enabled-no-error-run-edited-spaced", "enabled-no-error-run-edited-compact", "enabled-no-error-run-unedited-spaced", "enabled-no-error-run-unedited-compact", "enabled-no-error-no-run-edited-spaced", "enabled-no-error-no-run-edited-compact", "enabled-no-error-no-run-unedited-spaced", "enabled-no-error-no-run-unedited-compact", "enabled-error-run-edited-spaced", "enabled-error-run-edited-compact", "enabled-error-run-unedited-spaced", "enabled-error-run-unedited-compact", "enabled-error-no-run-edited-spaced", "enabled-error-no-run-edited-compact", "enabled-error-no-run-unedited-spaced", "enabled-error-no-run-unedited-compact", "disabled-no-error-run-edited-spaced", "disabled-no-error-run-edited-compact", "disabled-no-error-run-unedited-spaced", "disabled-no-error-run-unedited-compact", "disabled-no-error-no-run-edited-spaced", "disabled-no-error-no-run-edited-compact", "disabled-no-error-no-run-unedited-spaced", "disabled-no-error-no-run-unedited-compact", "disabled-error-run-edited-spaced", "disabled-error-run-edited-compact", "disabled-error-run-unedited-spaced", "disabled-error-run-unedited-compact", "disabled-error-no-run-edited-spaced", "disabled-error-no-run-edited-compact", "disabled-error-no-run-unedited-spaced", "disabled-error-no-run-unedited-compact"] as const;

function extendedCategoryOf(
  schedule: RecipeSchedule,
): (typeof extendedCategories)[number] {
  return `${detailCategoryOf(schedule)}-${/\s/.test(schedule.message) ? "spaced" : "compact"}` as (typeof extendedCategories)[number];
}

// 🧩 全区分（拡張区分×名前の空白の有無）。
// 拡張区分の順に名前の空白あり（name-spaced）を空白なし（name-compact）より先に置く。
export type ScheduleFullCategory = "enabled-no-error-run-edited-spaced-name-spaced" | "enabled-no-error-run-edited-spaced-name-compact" | "enabled-no-error-run-edited-compact-name-spaced" | "enabled-no-error-run-edited-compact-name-compact" | "enabled-no-error-run-unedited-spaced-name-spaced" | "enabled-no-error-run-unedited-spaced-name-compact" | "enabled-no-error-run-unedited-compact-name-spaced" | "enabled-no-error-run-unedited-compact-name-compact" | "enabled-no-error-no-run-edited-spaced-name-spaced" | "enabled-no-error-no-run-edited-spaced-name-compact" | "enabled-no-error-no-run-edited-compact-name-spaced" | "enabled-no-error-no-run-edited-compact-name-compact" | "enabled-no-error-no-run-unedited-spaced-name-spaced" | "enabled-no-error-no-run-unedited-spaced-name-compact" | "enabled-no-error-no-run-unedited-compact-name-spaced" | "enabled-no-error-no-run-unedited-compact-name-compact" | "enabled-error-run-edited-spaced-name-spaced" | "enabled-error-run-edited-spaced-name-compact" | "enabled-error-run-edited-compact-name-spaced" | "enabled-error-run-edited-compact-name-compact" | "enabled-error-run-unedited-spaced-name-spaced" | "enabled-error-run-unedited-spaced-name-compact" | "enabled-error-run-unedited-compact-name-spaced" | "enabled-error-run-unedited-compact-name-compact" | "enabled-error-no-run-edited-spaced-name-spaced" | "enabled-error-no-run-edited-spaced-name-compact" | "enabled-error-no-run-edited-compact-name-spaced" | "enabled-error-no-run-edited-compact-name-compact" | "enabled-error-no-run-unedited-spaced-name-spaced" | "enabled-error-no-run-unedited-spaced-name-compact" | "enabled-error-no-run-unedited-compact-name-spaced" | "enabled-error-no-run-unedited-compact-name-compact" | "disabled-no-error-run-edited-spaced-name-spaced" | "disabled-no-error-run-edited-spaced-name-compact" | "disabled-no-error-run-edited-compact-name-spaced" | "disabled-no-error-run-edited-compact-name-compact" | "disabled-no-error-run-unedited-spaced-name-spaced" | "disabled-no-error-run-unedited-spaced-name-compact" | "disabled-no-error-run-unedited-compact-name-spaced" | "disabled-no-error-run-unedited-compact-name-compact" | "disabled-no-error-no-run-edited-spaced-name-spaced" | "disabled-no-error-no-run-edited-spaced-name-compact" | "disabled-no-error-no-run-edited-compact-name-spaced" | "disabled-no-error-no-run-edited-compact-name-compact" | "disabled-no-error-no-run-unedited-spaced-name-spaced" | "disabled-no-error-no-run-unedited-spaced-name-compact" | "disabled-no-error-no-run-unedited-compact-name-spaced" | "disabled-no-error-no-run-unedited-compact-name-compact" | "disabled-error-run-edited-spaced-name-spaced" | "disabled-error-run-edited-spaced-name-compact" | "disabled-error-run-edited-compact-name-spaced" | "disabled-error-run-edited-compact-name-compact" | "disabled-error-run-unedited-spaced-name-spaced" | "disabled-error-run-unedited-spaced-name-compact" | "disabled-error-run-unedited-compact-name-spaced" | "disabled-error-run-unedited-compact-name-compact" | "disabled-error-no-run-edited-spaced-name-spaced" | "disabled-error-no-run-edited-spaced-name-compact" | "disabled-error-no-run-edited-compact-name-spaced" | "disabled-error-no-run-edited-compact-name-compact" | "disabled-error-no-run-unedited-spaced-name-spaced" | "disabled-error-no-run-unedited-spaced-name-compact" | "disabled-error-no-run-unedited-compact-name-spaced" | "disabled-error-no-run-unedited-compact-name-compact";

const fullCategories = ["enabled-no-error-run-edited-spaced-name-spaced", "enabled-no-error-run-edited-spaced-name-compact", "enabled-no-error-run-edited-compact-name-spaced", "enabled-no-error-run-edited-compact-name-compact", "enabled-no-error-run-unedited-spaced-name-spaced", "enabled-no-error-run-unedited-spaced-name-compact", "enabled-no-error-run-unedited-compact-name-spaced", "enabled-no-error-run-unedited-compact-name-compact", "enabled-no-error-no-run-edited-spaced-name-spaced", "enabled-no-error-no-run-edited-spaced-name-compact", "enabled-no-error-no-run-edited-compact-name-spaced", "enabled-no-error-no-run-edited-compact-name-compact", "enabled-no-error-no-run-unedited-spaced-name-spaced", "enabled-no-error-no-run-unedited-spaced-name-compact", "enabled-no-error-no-run-unedited-compact-name-spaced", "enabled-no-error-no-run-unedited-compact-name-compact", "enabled-error-run-edited-spaced-name-spaced", "enabled-error-run-edited-spaced-name-compact", "enabled-error-run-edited-compact-name-spaced", "enabled-error-run-edited-compact-name-compact", "enabled-error-run-unedited-spaced-name-spaced", "enabled-error-run-unedited-spaced-name-compact", "enabled-error-run-unedited-compact-name-spaced", "enabled-error-run-unedited-compact-name-compact", "enabled-error-no-run-edited-spaced-name-spaced", "enabled-error-no-run-edited-spaced-name-compact", "enabled-error-no-run-edited-compact-name-spaced", "enabled-error-no-run-edited-compact-name-compact", "enabled-error-no-run-unedited-spaced-name-spaced", "enabled-error-no-run-unedited-spaced-name-compact", "enabled-error-no-run-unedited-compact-name-spaced", "enabled-error-no-run-unedited-compact-name-compact", "disabled-no-error-run-edited-spaced-name-spaced", "disabled-no-error-run-edited-spaced-name-compact", "disabled-no-error-run-edited-compact-name-spaced", "disabled-no-error-run-edited-compact-name-compact", "disabled-no-error-run-unedited-spaced-name-spaced", "disabled-no-error-run-unedited-spaced-name-compact", "disabled-no-error-run-unedited-compact-name-spaced", "disabled-no-error-run-unedited-compact-name-compact", "disabled-no-error-no-run-edited-spaced-name-spaced", "disabled-no-error-no-run-edited-spaced-name-compact", "disabled-no-error-no-run-edited-compact-name-spaced", "disabled-no-error-no-run-edited-compact-name-compact", "disabled-no-error-no-run-unedited-spaced-name-spaced", "disabled-no-error-no-run-unedited-spaced-name-compact", "disabled-no-error-no-run-unedited-compact-name-spaced", "disabled-no-error-no-run-unedited-compact-name-compact", "disabled-error-run-edited-spaced-name-spaced", "disabled-error-run-edited-spaced-name-compact", "disabled-error-run-edited-compact-name-spaced", "disabled-error-run-edited-compact-name-compact", "disabled-error-run-unedited-spaced-name-spaced", "disabled-error-run-unedited-spaced-name-compact", "disabled-error-run-unedited-compact-name-spaced", "disabled-error-run-unedited-compact-name-compact", "disabled-error-no-run-edited-spaced-name-spaced", "disabled-error-no-run-edited-spaced-name-compact", "disabled-error-no-run-edited-compact-name-spaced", "disabled-error-no-run-edited-compact-name-compact", "disabled-error-no-run-unedited-spaced-name-spaced", "disabled-error-no-run-unedited-spaced-name-compact", "disabled-error-no-run-unedited-compact-name-spaced", "disabled-error-no-run-unedited-compact-name-compact"] as const;

function fullCategoryOf(
  schedule: RecipeSchedule,
): (typeof fullCategories)[number] {
  return `${extendedCategoryOf(schedule)}-name-${/\s/.test(schedule.name) ? "spaced" : "compact"}` as (typeof fullCategories)[number];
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

// 🔤 中央値項目（名前・入力・ID の真ん中）の文字数。
function medianLength(schedule: RecipeSchedule): number {
  return [
    textLength(schedule.name),
    textLength(schedule.message),
    textLength(schedule.id),
  ].sort((left, right) => left - right)[1];
}

// 🔤 入力の単語数。空白区切りで数え、空白だけは 0。
function messageWords(schedule: RecipeSchedule): number {
  const trimmed = schedule.message.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

// 🕐 時（UTC、0〜23）。記録なし・読めなければ undefined。
function utcHour(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

// 🕒 分（UTC、0〜59）。記録なし・読めなければ undefined。
function utcMinute(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

function minuteCounts(values: Array<string | undefined>) {
  const counts = new Map<number, number>();
  for (const value of values) {
    const minute = utcMinute(value);
    if (minute !== undefined)
      counts.set(minute, (counts.get(minute) || 0) + 1);
  }
  return [...counts.entries()]
    .sort(([left], [right]) => left - right)
    .map(([minute, count]) => ({ minute, count }));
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

// 🔤 合計・最長項目の文字数。エラーが無いものは 0 文字として数える。
function textLengths(schedule: RecipeSchedule): number[] {
  return [
    textLength(schedule.name),
    textLength(schedule.message),
    textLength(schedule.lastError || ""),
    textLength(schedule.id),
  ];
}

function totalLength(schedule: RecipeSchedule): number {
  return textLengths(schedule).reduce((sum, length) => sum + length, 0);
}

function longestLength(schedule: RecipeSchedule): number {
  return Math.max(...textLengths(schedule));
}

// 🔤 合計（レシピ ID を含む）と最短項目の文字数。
// 最短項目はエラー（無いものは 0 文字）を除いて数える。
function combinedLength(schedule: RecipeSchedule): number {
  return totalLength(schedule) + textLength(schedule.recipeId);
}

function shortestLength(schedule: RecipeSchedule): number {
  return Math.min(
    textLength(schedule.name),
    textLength(schedule.message),
    textLength(schedule.id),
    textLength(schedule.recipeId),
  );
}

// 🔤 名前・入力・ID・レシピ ID の最長と最短の文字数差。
function lengthSpread(schedule: RecipeSchedule): number {
  const lengths = [
    textLength(schedule.name),
    textLength(schedule.message),
    textLength(schedule.id),
    textLength(schedule.recipeId),
  ];
  return Math.max(...lengths) - Math.min(...lengths);
}

// 🗓️ 年月（UTC、YYYY-MM）。記録が無いものは undefined。
function monthOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🗓️ 年月の集計。記録が無いもの（最終実行年月など）は数えない。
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

// ✏️ 登録後に変更された記録かどうか。実行結果の記録でも更新日時は
// 進むため、登録日時との違いそのものを変更記録として数える。
function isEdited(schedule: RecipeSchedule): boolean {
  return schedule.updatedAt !== schedule.createdAt;
}

// 📅 年の集計。記録が無いもの（最終実行年など）は数えない。
function yearCounts(values: Array<string | undefined>) {
  const years = values
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getUTCFullYear());
  return [...new Set(years)]
    .sort((left, right) => right - left)
    .map((year) => ({
      year,
      count: years.filter((candidate) => candidate === year).length,
    }));
}

// 🔤 文字数はコードポイント数で数える。
function textLength(value: string): number {
  return [...value].length;
}

// 🔎 キーワード対象の項目。match で種類を絞れるよう kind を付ける。
function scheduleKeywordFields(schedule: RecipeSchedule): KeywordField[] {
  const fields: Array<[string, string]> = [
    ["id", schedule.id],
    ["id", schedule.recipeId],
    ["name", schedule.name],
    ["message", schedule.message],
    ["status", schedule.lastStatus || "none"],
    ["error", schedule.lastError || ""],
    ["state", schedule.enabled ? "enabled" : "disabled"],
  ];
  return fields.map(([kind, value]) => ({ kind, value: value.toLowerCase() }));
}

// ⭐ 関連度は名前・ID・入力・最終結果・エラー・有効状態の順に重く数える。
const relevanceWeights: Record<string, number> = {
  name: 40,
  id: 35,
  message: 30,
  status: 25,
  error: 20,
  state: 15,
};

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として
// ID・名前・入力・レシピ ID・最終結果・エラー・有効状態へ照合する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchSchedules(
  schedules: RecipeSchedule[],
  query: ScheduleListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  const now = Date.now();
  const filtered = schedules.filter((schedule) => {
    if (terms.length > 0) {
      const fields = scheduleKeywordFields(schedule).filter(
        (field) =>
          !query.match || query.match === "all" || field.kind === query.match,
      );
      if (!keywordTermsMatch(fields, terms)) return false;
    }
    if (query.enabled !== undefined && schedule.enabled !== query.enabled)
      return false;
    if (
      query.lastStatus &&
      (schedule.lastStatus || "none") !== query.lastStatus
    )
      return false;
    if (
      query.excludeLastStatus &&
      (schedule.lastStatus || "none") === query.excludeLastStatus
    )
      return false;
    if (
      query.hasError !== undefined &&
      Boolean(schedule.lastError) !== query.hasError
    )
      return false;
    if (query.dueState && dueStateOf(schedule, now) !== query.dueState)
      return false;
    if (
      query.excludeDueState &&
      dueStateOf(schedule, now) === query.excludeDueState
    )
      return false;
    if (query.intervalBand && intervalBandOf(schedule) !== query.intervalBand)
      return false;
    if (
      query.excludeIntervalBand &&
      intervalBandOf(schedule) === query.excludeIntervalBand
    )
      return false;
    if (
      query.hasLastRun !== undefined &&
      Boolean(schedule.lastRunAt) !== query.hasLastRun
    )
      return false;
    const createdYear = new Date(schedule.createdAt).getUTCFullYear();
    if (query.createdYear !== undefined && createdYear !== query.createdYear)
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYear === query.excludeCreatedYear
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      textLength(schedule.name) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      textLength(schedule.name) > query.maxNameLength
    )
      return false;
    if (
      query.minMessageLength !== undefined &&
      textLength(schedule.message) < query.minMessageLength
    )
      return false;
    if (
      query.maxMessageLength !== undefined &&
      textLength(schedule.message) > query.maxMessageLength
    )
      return false;
    if (query.lifecycle && lifecycleOf(schedule, now) !== query.lifecycle)
      return false;
    if (
      query.excludeLifecycle &&
      lifecycleOf(schedule, now) === query.excludeLifecycle
    )
      return false;
    const updatedYear = new Date(schedule.updatedAt).getUTCFullYear();
    if (query.updatedYear !== undefined && updatedYear !== query.updatedYear)
      return false;
    if (
      query.excludeUpdatedYear !== undefined &&
      updatedYear === query.excludeUpdatedYear
    )
      return false;
    const lastRunYear = schedule.lastRunAt
      ? new Date(schedule.lastRunAt).getUTCFullYear()
      : undefined;
    if (query.lastRunYear !== undefined && lastRunYear !== query.lastRunYear)
      return false;
    if (
      query.excludeLastRunYear !== undefined &&
      lastRunYear === query.excludeLastRunYear
    )
      return false;
    if (query.edited !== undefined && isEdited(schedule) !== query.edited)
      return false;
    if (
      query.minErrorLength !== undefined &&
      textLength(schedule.lastError || "") < query.minErrorLength
    )
      return false;
    if (
      query.maxErrorLength !== undefined &&
      textLength(schedule.lastError || "") > query.maxErrorLength
    )
      return false;
    if (query.category && categoryOf(schedule) !== query.category)
      return false;
    if (
      query.excludeCategory &&
      categoryOf(schedule) === query.excludeCategory
    )
      return false;
    const createdMonth = monthOf(schedule.createdAt);
    if (query.createdMonth && createdMonth !== query.createdMonth)
      return false;
    if (
      query.excludeCreatedMonth &&
      createdMonth === query.excludeCreatedMonth
    )
      return false;
    const updatedMonth = monthOf(schedule.updatedAt);
    if (query.updatedMonth && updatedMonth !== query.updatedMonth)
      return false;
    if (
      query.excludeUpdatedMonth &&
      updatedMonth === query.excludeUpdatedMonth
    )
      return false;
    const lastRunMonth = monthOf(schedule.lastRunAt);
    if (query.lastRunMonth && lastRunMonth !== query.lastRunMonth)
      return false;
    if (
      query.excludeLastRunMonth &&
      lastRunMonth === query.excludeLastRunMonth
    )
      return false;
    const nextMonth = monthOf(schedule.nextRunAt);
    if (query.nextMonth && nextMonth !== query.nextMonth) return false;
    if (query.excludeNextMonth && nextMonth === query.excludeNextMonth)
      return false;
    if (
      query.minIdLength !== undefined &&
      textLength(schedule.id) < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      textLength(schedule.id) > query.maxIdLength
    )
      return false;
    if (query.stateCategory && stateCategoryOf(schedule) !== query.stateCategory)
      return false;
    if (
      query.excludeStateCategory &&
      stateCategoryOf(schedule) === query.excludeStateCategory
    )
      return false;
    // 🗓️ 記録なし・読めない日時は曜日・日条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [schedule.createdAt, query.createdWeekday, query.excludeCreatedWeekday],
      [schedule.updatedAt, query.updatedWeekday, query.excludeUpdatedWeekday],
      [schedule.lastRunAt, query.lastRunWeekday, query.excludeLastRunWeekday],
      [schedule.nextRunAt, query.nextWeekday, query.excludeNextWeekday],
    ] as const) {
      if (wanted !== undefined && utcWeekday(value) !== wanted) return false;
      if (excluded !== undefined && utcWeekday(value) === excluded)
        return false;
    }
    for (const [value, wanted, excluded] of [
      [schedule.createdAt, query.createdDay, query.excludeCreatedDay],
      [schedule.updatedAt, query.updatedDay, query.excludeUpdatedDay],
      [schedule.lastRunAt, query.lastRunDay, query.excludeLastRunDay],
      [schedule.nextRunAt, query.nextDay, query.excludeNextDay],
    ] as const) {
      if (wanted !== undefined && utcDay(value) !== wanted) return false;
      if (excluded !== undefined && utcDay(value) === excluded) return false;
    }
    if (
      query.minTotalLength !== undefined &&
      totalLength(schedule) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(schedule) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(schedule) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(schedule) > query.maxLongestLength
    )
      return false;
    if (
      query.minRecipeIdLength !== undefined &&
      textLength(schedule.recipeId) < query.minRecipeIdLength
    )
      return false;
    if (
      query.maxRecipeIdLength !== undefined &&
      textLength(schedule.recipeId) > query.maxRecipeIdLength
    )
      return false;
    if (
      query.detailCategory &&
      detailCategoryOf(schedule) !== query.detailCategory
    )
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategoryOf(schedule) === query.excludeDetailCategory
    )
      return false;
    // 🕐 記録なし・読めない日時は時条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [schedule.createdAt, query.createdHour, query.excludeCreatedHour],
      [schedule.updatedAt, query.updatedHour, query.excludeUpdatedHour],
      [schedule.lastRunAt, query.lastRunHour, query.excludeLastRunHour],
      [schedule.nextRunAt, query.nextHour, query.excludeNextHour],
    ] as const) {
      if (wanted !== undefined && utcHour(value) !== wanted) return false;
      if (excluded !== undefined && utcHour(value) === excluded) return false;
    }
    if (
      query.minCombinedLength !== undefined &&
      combinedLength(schedule) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      combinedLength(schedule) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(schedule) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(schedule) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategoryOf(schedule) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategoryOf(schedule) === query.excludeExtendedCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は分条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [schedule.createdAt, query.createdMinute, query.excludeCreatedMinute],
      [schedule.updatedAt, query.updatedMinute, query.excludeUpdatedMinute],
      [schedule.lastRunAt, query.lastRunMinute, query.excludeLastRunMinute],
      [schedule.nextRunAt, query.nextMinute, query.excludeNextMinute],
    ] as const) {
      if (wanted !== undefined && utcMinute(value) !== wanted) return false;
      if (excluded !== undefined && utcMinute(value) === excluded)
        return false;
    }
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(schedule) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(schedule) > query.maxLengthSpread
    )
      return false;
    if (query.fullCategory && fullCategoryOf(schedule) !== query.fullCategory)
      return false;
    if (
      query.excludeFullCategory &&
      fullCategoryOf(schedule) === query.excludeFullCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は秒条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [schedule.createdAt, query.createdSecond, query.excludeCreatedSecond],
      [schedule.updatedAt, query.updatedSecond, query.excludeUpdatedSecond],
      [schedule.lastRunAt, query.lastRunSecond, query.excludeLastRunSecond],
      [schedule.nextRunAt, query.nextSecond, query.excludeNextSecond],
    ] as const) {
      if (wanted !== undefined && utcSecond(value) !== wanted) return false;
      if (excluded !== undefined && utcSecond(value) === excluded)
        return false;
    }
    if (
      query.minMedianLength !== undefined &&
      medianLength(schedule) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(schedule) > query.maxMedianLength
    )
      return false;
    if (
      query.minMessageWords !== undefined &&
      messageWords(schedule) < query.minMessageWords
    )
      return false;
    if (
      query.maxMessageWords !== undefined &&
      messageWords(schedule) > query.maxMessageWords
    )
      return false;
    if (
      query.minIntervalMinutes !== undefined &&
      schedule.intervalMinutes < query.minIntervalMinutes
    )
      return false;
    if (
      query.maxIntervalMinutes !== undefined &&
      schedule.intervalMinutes > query.maxIntervalMinutes
    )
      return false;
    if (query.nextFrom && schedule.nextRunAt < query.nextFrom) return false;
    if (query.nextTo && schedule.nextRunAt > query.nextTo) return false;
    if (
      query.lastRunFrom &&
      (!schedule.lastRunAt || schedule.lastRunAt < query.lastRunFrom)
    )
      return false;
    if (
      query.lastRunTo &&
      (!schedule.lastRunAt || schedule.lastRunAt > query.lastRunTo)
    )
      return false;
    if (query.createdFrom && schedule.createdAt < query.createdFrom)
      return false;
    if (query.createdTo && schedule.createdAt > query.createdTo) return false;
    if (query.updatedFrom && schedule.updatedAt < query.updatedFrom)
      return false;
    if (query.updatedTo && schedule.updatedAt > query.updatedTo) return false;
    return true;
  });
  // 📌 既定は従来どおり登録順。元の並びを壊さずに並べ替える。
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "name-asc":
        return left.name.localeCompare(right.name, "ja");
      case "name-desc":
        return right.name.localeCompare(left.name, "ja");
      case "interval-asc":
        return (
          left.intervalMinutes - right.intervalMinutes ||
          left.name.localeCompare(right.name, "ja")
        );
      case "interval-desc":
        return (
          right.intervalMinutes - left.intervalMinutes ||
          left.name.localeCompare(right.name, "ja")
        );
      case "next-asc":
        return left.nextRunAt.localeCompare(right.nextRunAt);
      case "next-desc":
        return right.nextRunAt.localeCompare(left.nextRunAt);
      case "last-run-desc":
        return compareLastRun(left, right, true);
      case "last-run-asc":
        return compareLastRun(left, right, false);
      case "created-desc":
        return right.createdAt.localeCompare(left.createdAt);
      case "created-asc":
        return left.createdAt.localeCompare(right.createdAt);
      case "enabled":
        return (
          Number(right.enabled) - Number(left.enabled) ||
          left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "relevance":
        return (
          keywordRelevanceScore(
            scheduleKeywordFields(right),
            terms,
            relevanceWeights,
          ) -
            keywordRelevanceScore(
              scheduleKeywordFields(left),
              terms,
              relevanceWeights,
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "updated-desc":
        return right.updatedAt.localeCompare(left.updatedAt);
      case "updated-asc":
        return left.updatedAt.localeCompare(right.updatedAt);
      case "message-asc":
        return left.message.localeCompare(right.message, "ja");
      case "message-desc":
        return right.message.localeCompare(left.message, "ja");
      case "disabled":
        return (
          Number(left.enabled) - Number(right.enabled) ||
          left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "overdue-first": {
        // ⏰ 期限切れ → 今後実行 → 無効の順。同点は次回の近い順。
        const rank = (schedule: RecipeSchedule) => {
          const state = dueStateOf(schedule, now);
          return state === "overdue" ? 0 : state === "upcoming" ? 1 : 2;
        };
        return (
          rank(left) - rank(right) ||
          left.nextRunAt.localeCompare(right.nextRunAt)
        );
      }
      case "name-length-asc":
        return (
          textLength(left.name) - textLength(right.name) ||
          left.name.localeCompare(right.name, "ja")
        );
      case "name-length-desc":
        return (
          textLength(right.name) - textLength(left.name) ||
          left.name.localeCompare(right.name, "ja")
        );
      case "message-length-asc":
        return (
          textLength(left.message) - textLength(right.message) ||
          left.message.localeCompare(right.message, "ja")
        );
      case "message-length-desc":
        return (
          textLength(right.message) - textLength(left.message) ||
          left.message.localeCompare(right.message, "ja")
        );
      case "lifecycle":
        // 🔀 有効・期限切れ → 有効・今後実行 → 無効。同点は次回の近い順。
        return (
          lifecycles.indexOf(lifecycleOf(left, now)) -
            lifecycles.indexOf(lifecycleOf(right, now)) ||
          left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "lifecycle-desc":
        return (
          lifecycles.indexOf(lifecycleOf(right, now)) -
            lifecycles.indexOf(lifecycleOf(left, now)) ||
          left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "id-asc":
        return left.id.localeCompare(right.id);
      case "id-desc":
        return right.id.localeCompare(left.id);
      case "error-length-asc":
        return (
          textLength(left.lastError || "") -
            textLength(right.lastError || "") ||
          left.name.localeCompare(right.name, "ja")
        );
      case "error-length-desc":
        return (
          textLength(right.lastError || "") -
            textLength(left.lastError || "") ||
          left.name.localeCompare(right.name, "ja")
        );
      case "edited-first":
        return (
          Number(isEdited(right)) - Number(isEdited(left)) ||
          right.updatedAt.localeCompare(left.updatedAt)
        );
      case "unedited-first":
        return (
          Number(isEdited(left)) - Number(isEdited(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "category":
        return (
          categories.indexOf(categoryOf(left)) -
            categories.indexOf(categoryOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "category-desc":
        return (
          categories.indexOf(categoryOf(right)) -
            categories.indexOf(categoryOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-month-asc":
        return (
          (monthOf(left.createdAt) || "").localeCompare(
            monthOf(right.createdAt) || "",
          ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "created-month-desc":
        return (
          (monthOf(right.createdAt) || "").localeCompare(
            monthOf(left.createdAt) || "",
          ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "updated-month-asc":
        return (
          (monthOf(left.updatedAt) || "").localeCompare(
            monthOf(right.updatedAt) || "",
          ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "updated-month-desc":
        return (
          (monthOf(right.updatedAt) || "").localeCompare(
            monthOf(left.updatedAt) || "",
          ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "last-run-month-asc":
      case "last-run-month-desc": {
        // 🕒 最終実行の記録が無いものは向きによらず後ろへ置く。
        const leftMonth = monthOf(left.lastRunAt);
        const rightMonth = monthOf(right.lastRunAt);
        if (!leftMonth && !rightMonth)
          return left.createdAt.localeCompare(right.createdAt);
        if (!leftMonth) return 1;
        if (!rightMonth) return -1;
        return (
          (query.sort === "last-run-month-asc"
            ? leftMonth.localeCompare(rightMonth)
            : rightMonth.localeCompare(leftMonth)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      }
      case "next-month-asc":
        return (
          (monthOf(left.nextRunAt) || "").localeCompare(
            monthOf(right.nextRunAt) || "",
          ) || left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "next-month-desc":
        return (
          (monthOf(right.nextRunAt) || "").localeCompare(
            monthOf(left.nextRunAt) || "",
          ) || left.nextRunAt.localeCompare(right.nextRunAt)
        );
      case "id-length-asc":
        return (
          textLength(left.id) - textLength(right.id) ||
          left.id.localeCompare(right.id)
        );
      case "id-length-desc":
        return (
          textLength(right.id) - textLength(left.id) ||
          left.id.localeCompare(right.id)
        );
      case "state-category":
        return (
          stateCategories.indexOf(stateCategoryOf(left)) -
            stateCategories.indexOf(stateCategoryOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "state-category-desc":
        return (
          stateCategories.indexOf(stateCategoryOf(right)) -
            stateCategories.indexOf(stateCategoryOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-weekday-asc":
      case "created-weekday-desc":
      case "updated-weekday-asc":
      case "updated-weekday-desc":
      case "last-run-weekday-asc":
      case "last-run-weekday-desc":
      case "next-weekday-asc":
      case "next-weekday-desc":
      case "created-day-asc":
      case "created-day-desc":
      case "updated-day-asc":
      case "updated-day-desc":
      case "last-run-day-asc":
      case "last-run-day-desc":
      case "next-day-asc":
      case "next-day-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const pick = (schedule: RecipeSchedule) => {
          const value = query.sort?.startsWith("created")
            ? schedule.createdAt
            : query.sort?.startsWith("updated")
              ? schedule.updatedAt
              : query.sort?.startsWith("last-run")
                ? schedule.lastRunAt
                : schedule.nextRunAt;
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
          textLength(left.recipeId) - textLength(right.recipeId) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "recipe-id-length-desc":
        return (
          textLength(right.recipeId) - textLength(left.recipeId) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "detail-category":
        return (
          detailCategories.indexOf(detailCategoryOf(left)) -
            detailCategories.indexOf(detailCategoryOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "detail-category-desc":
        return (
          detailCategories.indexOf(detailCategoryOf(right)) -
            detailCategories.indexOf(detailCategoryOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-hour-asc":
      case "created-hour-desc":
      case "updated-hour-asc":
      case "updated-hour-desc":
      case "last-run-hour-asc":
      case "last-run-hour-desc":
      case "next-hour-asc":
      case "next-hour-desc": {
        // 🕐 記録なしは向きによらず後ろへ置く。
        const pick = (schedule: RecipeSchedule) =>
          utcHour(
            query.sort?.startsWith("created")
              ? schedule.createdAt
              : query.sort?.startsWith("updated")
                ? schedule.updatedAt
                : query.sort?.startsWith("last-run")
                  ? schedule.lastRunAt
                  : schedule.nextRunAt,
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
          extendedCategories.indexOf(extendedCategoryOf(left)) -
            extendedCategories.indexOf(extendedCategoryOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "extended-category-desc":
        return (
          extendedCategories.indexOf(extendedCategoryOf(right)) -
            extendedCategories.indexOf(extendedCategoryOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-minute-asc":
      case "created-minute-desc":
      case "updated-minute-asc":
      case "updated-minute-desc":
      case "last-run-minute-asc":
      case "last-run-minute-desc":
      case "next-minute-asc":
      case "next-minute-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (schedule: RecipeSchedule) =>
          utcMinute(
            query.sort?.startsWith("created")
              ? schedule.createdAt
              : query.sort?.startsWith("updated")
                ? schedule.updatedAt
                : query.sort?.startsWith("last-run")
                  ? schedule.lastRunAt
                  : schedule.nextRunAt,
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
          fullCategories.indexOf(fullCategoryOf(left)) -
            fullCategories.indexOf(fullCategoryOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "full-category-desc":
        return (
          fullCategories.indexOf(fullCategoryOf(right)) -
            fullCategories.indexOf(fullCategoryOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "created-second-asc":
      case "created-second-desc":
      case "updated-second-asc":
      case "updated-second-desc":
      case "last-run-second-asc":
      case "last-run-second-desc":
      case "next-second-asc":
      case "next-second-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (schedule: RecipeSchedule) =>
          utcSecond(
            query.sort?.startsWith("created")
              ? schedule.createdAt
              : query.sort?.startsWith("updated")
                ? schedule.updatedAt
                : query.sort?.startsWith("last-run")
                  ? schedule.lastRunAt
                  : schedule.nextRunAt,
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
      case "message-words-asc":
        return (
          messageWords(left) - messageWords(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "message-words-desc":
        return (
          messageWords(right) - messageWords(left) ||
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
    schedules: page,
    total: filtered.length,
    totalAll: schedules.length,
    enabledStates: [true, false].map((enabled) => ({
      enabled,
      count: schedules.filter((schedule) => schedule.enabled === enabled)
        .length,
    })),
    lastStatuses: lastStatuses.map((status) => ({
      status,
      count: schedules.filter(
        (schedule) => (schedule.lastStatus || "none") === status,
      ).length,
    })),
    errorPresence: [true, false].map((hasError) => ({
      hasError,
      count: schedules.filter(
        (schedule) => Boolean(schedule.lastError) === hasError,
      ).length,
    })),
    dueStates: (["overdue", "upcoming"] as const).map((dueState) => ({
      dueState,
      count: schedules.filter(
        (schedule) => dueStateOf(schedule, now) === dueState,
      ).length,
    })),
    intervalBands: intervalBands.map((band) => ({
      band,
      count: schedules.filter((schedule) => intervalBandOf(schedule) === band)
        .length,
    })),
    runPresence: [true, false].map((hasLastRun) => ({
      hasLastRun,
      count: schedules.filter(
        (schedule) => Boolean(schedule.lastRunAt) === hasLastRun,
      ).length,
    })),
    years: yearCounts(schedules.map((schedule) => schedule.createdAt)),
    lifecycles: lifecycles.map((lifecycle) => ({
      lifecycle,
      count: schedules.filter(
        (schedule) => lifecycleOf(schedule, now) === lifecycle,
      ).length,
    })),
    updatedYears: yearCounts(schedules.map((schedule) => schedule.updatedAt)),
    lastRunYears: yearCounts(schedules.map((schedule) => schedule.lastRunAt)),
    editedPresence: [true, false].map((edited) => ({
      edited,
      count: schedules.filter((schedule) => isEdited(schedule) === edited)
        .length,
    })),
    categories: categories.map((category) => ({
      category,
      count: schedules.filter(
        (schedule) => categoryOf(schedule) === category,
      ).length,
    })),
    createdMonths: monthCounts(
      schedules.map((schedule) => schedule.createdAt),
    ),
    updatedMonths: monthCounts(
      schedules.map((schedule) => schedule.updatedAt),
    ),
    lastRunMonths: monthCounts(
      schedules.map((schedule) => schedule.lastRunAt),
    ),
    nextMonths: monthCounts(schedules.map((schedule) => schedule.nextRunAt)),
    stateCategories: stateCategories.map((stateCategory) => ({
      stateCategory,
      count: schedules.filter(
        (schedule) => stateCategoryOf(schedule) === stateCategory,
      ).length,
    })),
    createdWeekdays: weekdayCounts(
      schedules.map((schedule) => schedule.createdAt),
    ),
    updatedWeekdays: weekdayCounts(
      schedules.map((schedule) => schedule.updatedAt),
    ),
    lastRunWeekdays: weekdayCounts(
      schedules.map((schedule) => schedule.lastRunAt),
    ),
    nextWeekdays: weekdayCounts(
      schedules.map((schedule) => schedule.nextRunAt),
    ),
    createdDays: dayCounts(schedules.map((schedule) => schedule.createdAt)),
    updatedDays: dayCounts(schedules.map((schedule) => schedule.updatedAt)),
    lastRunDays: dayCounts(schedules.map((schedule) => schedule.lastRunAt)),
    nextDays: dayCounts(schedules.map((schedule) => schedule.nextRunAt)),
    detailCategories: detailCategories.map((detailCategory) => ({
      detailCategory,
      count: schedules.filter(
        (schedule) => detailCategoryOf(schedule) === detailCategory,
      ).length,
    })),
    createdHours: hourCounts(schedules.map((schedule) => schedule.createdAt)),
    updatedHours: hourCounts(schedules.map((schedule) => schedule.updatedAt)),
    lastRunHours: hourCounts(
      schedules.map((schedule) => schedule.lastRunAt),
    ),
    nextHours: hourCounts(schedules.map((schedule) => schedule.nextRunAt)),
    extendedCategories: extendedCategories.map((extendedCategory) => ({
      extendedCategory,
      count: schedules.filter(
        (schedule) => extendedCategoryOf(schedule) === extendedCategory,
      ).length,
    })),
    createdMinutes: minuteCounts(
      schedules.map((schedule) => schedule.createdAt),
    ),
    updatedMinutes: minuteCounts(
      schedules.map((schedule) => schedule.updatedAt),
    ),
    lastRunMinutes: minuteCounts(
      schedules.map((schedule) => schedule.lastRunAt),
    ),
    nextMinutes: minuteCounts(schedules.map((schedule) => schedule.nextRunAt)),
    fullCategories: fullCategories.map((fullCategory) => ({
      fullCategory,
      count: schedules.filter(
        (schedule) => fullCategoryOf(schedule) === fullCategory,
      ).length,
    })),
    createdSeconds: secondCounts(
      schedules.map((schedule) => schedule.createdAt),
    ),
    updatedSeconds: secondCounts(
      schedules.map((schedule) => schedule.updatedAt),
    ),
    lastRunSeconds: secondCounts(
      schedules.map((schedule) => schedule.lastRunAt),
    ),
    nextSeconds: secondCounts(schedules.map((schedule) => schedule.nextRunAt)),
  };
}
