// 📋 スケジュール一覧の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピのスケジュールだけを検索・集計・並び替えする。

import type { RecipeSchedule, ScheduleStatus } from "./schedules";

export type ScheduleLastStatusFilter = ScheduleStatus | "none";

export interface ScheduleListQuery {
  q?: string;
  enabled?: boolean;
  lastStatus?: ScheduleLastStatusFilter;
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
    | "enabled";
  minIntervalMinutes?: number;
  maxIntervalMinutes?: number;
  nextFrom?: string;
  nextTo?: string;
  lastRunFrom?: string;
  lastRunTo?: string;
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

// 🔎 キーワードは ID・名前・入力・レシピ ID・最終結果・エラーへの
// 部分一致。集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchSchedules(
  schedules: RecipeSchedule[],
  query: ScheduleListQuery,
) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = schedules.filter((schedule) => {
    if (
      keyword &&
      ![
        schedule.id,
        schedule.recipeId,
        schedule.name,
        schedule.message,
        schedule.lastStatus || "none",
        schedule.lastError || "",
        schedule.enabled ? "enabled" : "disabled",
      ].some((value) => value.toLowerCase().includes(keyword))
    )
      return false;
    if (query.enabled !== undefined && schedule.enabled !== query.enabled)
      return false;
    if (
      query.lastStatus &&
      (schedule.lastStatus || "none") !== query.lastStatus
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
  };
}
