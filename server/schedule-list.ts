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
    | "message-length-desc";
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
    years: [
      ...new Set(
        schedules.map((schedule) =>
          new Date(schedule.createdAt).getUTCFullYear(),
        ),
      ),
    ]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: schedules.filter(
          (schedule) =>
            new Date(schedule.createdAt).getUTCFullYear() === year,
        ).length,
      })),
  };
}
