// 📋 ジョブ一覧の絞り込み
// 認可は呼び出し側で済ませ、ここでは公開形のジョブだけを
// 検索・集計・並び替えする。レシピ本体は公開形に含めない。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";
import type { JobError, JobStatus } from "./jobs";
import type { RunActor, RunActorKind } from "./runs";

export interface JobListItem {
  id: string;
  recipeId: string;
  recipeName: string;
  message: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  progress: { percent: number; stage: string; message: string };
  actor?: RunActor;
  error?: JobError;
  cancelRequested?: boolean;
}

export interface JobListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: "all" | "id" | "message" | "recipe" | "status" | "error" | "actor" | "progress";
  status?: JobStatus;
  // 🚫 除外状態（この状態を除く）。
  excludeStatus?: JobStatus;
  // ⚠️ エラーの有無。
  hasError?: boolean;
  // 📖 レシピ ID の完全一致。
  recipeId?: string;
  // ⏱️ 所要時間の範囲（ミリ秒）。不明なジョブは範囲指定時に除く。
  minDurationMs?: number;
  maxDurationMs?: number;
  errorCode?: JobError["code"];
  // 🚫 除外エラー種別・除外実行者・除外レシピ。
  excludeErrorCode?: JobError["code"];
  actorKind?: RunActorKind;
  excludeActorKind?: RunActorKind;
  excludeRecipeId?: string;
  // 📍 進捗段階とその除外、進捗率の範囲。
  stage?: string;
  excludeStage?: string;
  minProgress?: number;
  maxProgress?: number;
  // ⏳ 投入から開始までの待ち時間の範囲（ミリ秒）。
  minWaitMs?: number;
  maxWaitMs?: number;
  // 🔄 実行中（待機・実行）／終了済みの区別とキャンセル要求の有無。
  lifecycle?: "active" | "finished";
  cancelRequested?: boolean;
  // 📅 投入年（UTC）とその除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  // 👥 実行者のロールとその除外。記録が無いジョブは対象外。
  actorRole?: string;
  excludeActorRole?: string;
  // 🔤 入力・レシピ名の文字数範囲（コードポイント数）。
  minMessageLength?: number;
  maxMessageLength?: number;
  minRecipeNameLength?: number;
  maxRecipeNameLength?: number;
  // 🏃 開始・終了の記録の有無。
  hasStarted?: boolean;
  hasFinished?: boolean;
  // 🧩 複合区分（実行中／終了済み×エラーの有無）と除外複合区分。
  category?: JobCategory;
  excludeCategory?: JobCategory;
  // 🗓️ 投入・開始・終了年月（UTC、YYYY-MM）とその除外。記録なしは対象外。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  startedMonth?: string;
  excludeStartedMonth?: string;
  finishedMonth?: string;
  excludeFinishedMonth?: string;
  // 🔤 ID・エラーメッセージ・進捗メッセージの文字数範囲（コードポイント数）。
  // エラーが無いジョブは 0 文字として数える。
  minIdLength?: number;
  maxIdLength?: number;
  minErrorLength?: number;
  maxErrorLength?: number;
  minProgressMessageLength?: number;
  maxProgressMessageLength?: number;
  // 🧩 状態区分（実行中／終了済み×エラーの有無×キャンセル要求）と除外状態区分。
  stateCategory?: JobStateCategory;
  excludeStateCategory?: JobStateCategory;
  // 🗓️ 投入・開始・終了曜日（UTC、0=日曜）とその除外。記録なしは対象外。
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  startedWeekday?: number;
  excludeStartedWeekday?: number;
  finishedWeekday?: number;
  excludeFinishedWeekday?: number;
  // 🗓️ 投入・開始・終了日（UTC、1〜31）とその除外。記録なしは対象外。
  createdDay?: number;
  excludeCreatedDay?: number;
  startedDay?: number;
  excludeStartedDay?: number;
  finishedDay?: number;
  excludeFinishedDay?: number;
  // 🔤 合計・最長項目（入力・レシピ名・進捗／エラーメッセージ）・
  // レシピ ID の文字数範囲（コードポイント数）。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
  // 🧩 詳細区分（実行中／終了済み×エラー×キャンセル要求×実行者記録）と除外詳細区分。
  detailCategory?: JobDetailCategory;
  excludeDetailCategory?: JobDetailCategory;
  // 🕒 投入・開始・終了時（UTC、0〜23）とその除外。記録なしは対象外。
  createdHour?: number;
  excludeCreatedHour?: number;
  startedHour?: number;
  excludeStartedHour?: number;
  finishedHour?: number;
  excludeFinishedHour?: number;
  // 🔤 合計（入力・レシピ名・ID・レシピ ID）・最短項目の文字数範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
  // spaced は入力に空白を含む、compact は含まない。
  extendedCategory?: JobExtendedCategory;
  excludeExtendedCategory?: JobExtendedCategory;
  // 🕒 投入・開始・終了分（UTC、0〜59）とその除外。記録なしは対象外。
  createdMinute?: number;
  excludeCreatedMinute?: number;
  startedMinute?: number;
  excludeStartedMinute?: number;
  finishedMinute?: number;
  excludeFinishedMinute?: number;
  // 🔤 入力・レシピ名・ID・レシピ ID の最長と最短の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×レシピ名の空白の有無）と除外全区分。
  // recipe-spaced はレシピ名に空白を含む、recipe-compact は含まない。
  fullCategory?: JobFullCategory;
  excludeFullCategory?: JobFullCategory;
  // 🕒 投入・開始・終了秒（UTC、0〜59）とその除外。記録なしは対象外。
  createdSecond?: number;
  excludeCreatedSecond?: number;
  startedSecond?: number;
  excludeStartedSecond?: number;
  finishedSecond?: number;
  excludeFinishedSecond?: number;
  // 🔤 中央値項目（入力・レシピ名・IDの真ん中）の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 入力の単語数（空白区切り）の範囲。
  minMessageWords?: number;
  maxMessageWords?: number;
  sort?:
    | "created-desc"
    | "created-asc"
    | "finished-desc"
    | "finished-asc"
    | "status"
    | "duration-desc"
    | "duration-asc"
    | "relevance"
    | "recipe-asc"
    | "recipe-desc"
    | "progress-desc"
    | "progress-asc"
    | "started-desc"
    | "started-asc"
    | "wait-desc"
    | "wait-asc"
    | "message-asc"
    | "message-desc"
    | "stage"
    | "message-length-asc"
    | "message-length-desc"
    | "recipe-name-length-asc"
    | "recipe-name-length-desc"
    | "id-asc"
    | "id-desc"
    | "active-first"
    | "finished-first"
    | "error-first"
    | "no-error-first"
    | "category"
    | "category-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "started-month-asc"
    | "started-month-desc"
    | "finished-month-asc"
    | "finished-month-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "error-length-asc"
    | "error-length-desc"
    | "progress-message-length-asc"
    | "progress-message-length-desc"
    | "state-category"
    | "state-category-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "started-weekday-asc"
    | "started-weekday-desc"
    | "finished-weekday-asc"
    | "finished-weekday-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "started-day-asc"
    | "started-day-desc"
    | "finished-day-asc"
    | "finished-day-desc"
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
    | "started-hour-asc"
    | "started-hour-desc"
    | "finished-hour-asc"
    | "finished-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "started-minute-asc"
    | "started-minute-desc"
    | "finished-minute-asc"
    | "finished-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "started-second-asc"
    | "started-second-desc"
    | "finished-second-asc"
    | "finished-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "message-words-asc"
    | "message-words-desc";
  createdFrom?: string;
  createdTo?: string;
  startedFrom?: string;
  startedTo?: string;
  finishedFrom?: string;
  finishedTo?: string;
  limit?: number;
  offset?: number;
}

const statuses: JobStatus[] = [
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
];
const errorCodes: Array<JobError["code"]> = [
  "CANCELLED",
  "INVALID_RECIPE",
  "UPSTREAM_ERROR",
  "TIMEOUT",
  "CONCURRENCY_LIMIT",
];
const stages = [
  "queued",
  "running",
  "recording",
  "completed",
  "failed",
  "cancelled",
];
const stageOrder: Record<string, number> = Object.fromEntries(
  stages.map((stage, index) => [stage, index]),
);
const actorKinds: RunActorKind[] = [
  "member",
  "api_key",
  "webhook",
  "schedule",
  "anonymous",
  "unknown",
];
// 📌 状態順は対応が要るものから並べる。
const statusOrder: Record<JobStatus, number> = {
  running: 0,
  queued: 1,
  failed: 2,
  completed: 3,
  cancelled: 4,
};

function durationMs(job: JobListItem): number | null {
  if (!job.startedAt || !job.finishedAt) return null;
  const duration = Date.parse(job.finishedAt) - Date.parse(job.startedAt);
  return Number.isNaN(duration) ? null : duration;
}

function waitMs(job: JobListItem): number | null {
  if (!job.startedAt) return null;
  const wait = Date.parse(job.startedAt) - Date.parse(job.createdAt);
  return Number.isNaN(wait) ? null : wait;
}

// 📅 投入年は UTC の年で数える。不正な日時は対象外にする。
function createdYearOf(job: JobListItem): number | null {
  const year = new Date(job.createdAt).getUTCFullYear();
  return Number.isNaN(year) ? null : year;
}

// 🔤 文字数はコードポイント数で数える。
function textLength(value: string): number {
  return [...value].length;
}

function lifecycleOf(job: JobListItem): "active" | "finished" {
  return job.status === "queued" || job.status === "running"
    ? "active"
    : "finished";
}

// 🧩 複合区分（実行中／終了済み×エラーの有無）。
// 実行中・エラーなしを先頭に置く。
export type JobCategory =
  | "active-no-error"
  | "active-error"
  | "finished-no-error"
  | "finished-error";

const categoryOrder: Record<JobCategory, number> = {
  "active-no-error": 0,
  "active-error": 1,
  "finished-no-error": 2,
  "finished-error": 3,
};

function categoryOf(job: JobListItem): JobCategory {
  return `${lifecycleOf(job)}-${job.error ? "error" : "no-error"}` as JobCategory;
}

// 🧩 状態区分（実行中／終了済み×エラーの有無×キャンセル要求の有無）。
// 実行中・エラーなし・キャンセル要求なしを先頭に置く。
export type JobStateCategory =
  | "active-no-error-no-cancel"
  | "active-no-error-cancel-requested"
  | "active-error-no-cancel"
  | "active-error-cancel-requested"
  | "finished-no-error-no-cancel"
  | "finished-no-error-cancel-requested"
  | "finished-error-no-cancel"
  | "finished-error-cancel-requested";

const stateCategoryOrder: Record<JobStateCategory, number> = {
  "active-no-error-no-cancel": 0,
  "active-no-error-cancel-requested": 1,
  "active-error-no-cancel": 2,
  "active-error-cancel-requested": 3,
  "finished-no-error-no-cancel": 4,
  "finished-no-error-cancel-requested": 5,
  "finished-error-no-cancel": 6,
  "finished-error-cancel-requested": 7,
};

function stateCategoryOf(job: JobListItem): JobStateCategory {
  return `${categoryOf(job)}-${job.cancelRequested ? "cancel-requested" : "no-cancel"}` as JobStateCategory;
}

// 🧩 詳細区分（状態区分×実行者記録の有無）。
// 実行中・エラーなし・キャンセル要求なし・実行者記録ありを先頭に置く。
export type JobDetailCategory =
  | "active-no-error-no-cancel-actor"
  | "active-no-error-no-cancel-no-actor"
  | "active-no-error-cancel-requested-actor"
  | "active-no-error-cancel-requested-no-actor"
  | "active-error-no-cancel-actor"
  | "active-error-no-cancel-no-actor"
  | "active-error-cancel-requested-actor"
  | "active-error-cancel-requested-no-actor"
  | "finished-no-error-no-cancel-actor"
  | "finished-no-error-no-cancel-no-actor"
  | "finished-no-error-cancel-requested-actor"
  | "finished-no-error-cancel-requested-no-actor"
  | "finished-error-no-cancel-actor"
  | "finished-error-no-cancel-no-actor"
  | "finished-error-cancel-requested-actor"
  | "finished-error-cancel-requested-no-actor";

const detailCategoryOrder: Record<JobDetailCategory, number> = {
  "active-no-error-no-cancel-actor": 0,
  "active-no-error-no-cancel-no-actor": 1,
  "active-no-error-cancel-requested-actor": 2,
  "active-no-error-cancel-requested-no-actor": 3,
  "active-error-no-cancel-actor": 4,
  "active-error-no-cancel-no-actor": 5,
  "active-error-cancel-requested-actor": 6,
  "active-error-cancel-requested-no-actor": 7,
  "finished-no-error-no-cancel-actor": 8,
  "finished-no-error-no-cancel-no-actor": 9,
  "finished-no-error-cancel-requested-actor": 10,
  "finished-no-error-cancel-requested-no-actor": 11,
  "finished-error-no-cancel-actor": 12,
  "finished-error-no-cancel-no-actor": 13,
  "finished-error-cancel-requested-actor": 14,
  "finished-error-cancel-requested-no-actor": 15,
};

function detailCategoryOf(job: JobListItem): JobDetailCategory {
  return `${stateCategoryOf(job)}-${job.actor ? "actor" : "no-actor"}` as JobDetailCategory;
}

// 🧩 拡張区分（詳細区分×入力の空白の有無）。
// 詳細区分の順に入力の空白あり（spaced）を空白なし（compact）より先に置く。
export type JobExtendedCategory = "active-no-error-no-cancel-actor-spaced" | "active-no-error-no-cancel-actor-compact" | "active-no-error-no-cancel-no-actor-spaced" | "active-no-error-no-cancel-no-actor-compact" | "active-no-error-cancel-requested-actor-spaced" | "active-no-error-cancel-requested-actor-compact" | "active-no-error-cancel-requested-no-actor-spaced" | "active-no-error-cancel-requested-no-actor-compact" | "active-error-no-cancel-actor-spaced" | "active-error-no-cancel-actor-compact" | "active-error-no-cancel-no-actor-spaced" | "active-error-no-cancel-no-actor-compact" | "active-error-cancel-requested-actor-spaced" | "active-error-cancel-requested-actor-compact" | "active-error-cancel-requested-no-actor-spaced" | "active-error-cancel-requested-no-actor-compact" | "finished-no-error-no-cancel-actor-spaced" | "finished-no-error-no-cancel-actor-compact" | "finished-no-error-no-cancel-no-actor-spaced" | "finished-no-error-no-cancel-no-actor-compact" | "finished-no-error-cancel-requested-actor-spaced" | "finished-no-error-cancel-requested-actor-compact" | "finished-no-error-cancel-requested-no-actor-spaced" | "finished-no-error-cancel-requested-no-actor-compact" | "finished-error-no-cancel-actor-spaced" | "finished-error-no-cancel-actor-compact" | "finished-error-no-cancel-no-actor-spaced" | "finished-error-no-cancel-no-actor-compact" | "finished-error-cancel-requested-actor-spaced" | "finished-error-cancel-requested-actor-compact" | "finished-error-cancel-requested-no-actor-spaced" | "finished-error-cancel-requested-no-actor-compact";

const extendedCategoryOrder: Record<JobExtendedCategory, number> =
  Object.fromEntries(
    ["active-no-error-no-cancel-actor-spaced", "active-no-error-no-cancel-actor-compact", "active-no-error-no-cancel-no-actor-spaced", "active-no-error-no-cancel-no-actor-compact", "active-no-error-cancel-requested-actor-spaced", "active-no-error-cancel-requested-actor-compact", "active-no-error-cancel-requested-no-actor-spaced", "active-no-error-cancel-requested-no-actor-compact", "active-error-no-cancel-actor-spaced", "active-error-no-cancel-actor-compact", "active-error-no-cancel-no-actor-spaced", "active-error-no-cancel-no-actor-compact", "active-error-cancel-requested-actor-spaced", "active-error-cancel-requested-actor-compact", "active-error-cancel-requested-no-actor-spaced", "active-error-cancel-requested-no-actor-compact", "finished-no-error-no-cancel-actor-spaced", "finished-no-error-no-cancel-actor-compact", "finished-no-error-no-cancel-no-actor-spaced", "finished-no-error-no-cancel-no-actor-compact", "finished-no-error-cancel-requested-actor-spaced", "finished-no-error-cancel-requested-actor-compact", "finished-no-error-cancel-requested-no-actor-spaced", "finished-no-error-cancel-requested-no-actor-compact", "finished-error-no-cancel-actor-spaced", "finished-error-no-cancel-actor-compact", "finished-error-no-cancel-no-actor-spaced", "finished-error-no-cancel-no-actor-compact", "finished-error-cancel-requested-actor-spaced", "finished-error-cancel-requested-actor-compact", "finished-error-cancel-requested-no-actor-spaced", "finished-error-cancel-requested-no-actor-compact"].map((category, index) => [category, index]),
  ) as Record<JobExtendedCategory, number>;

function extendedCategoryOf(job: JobListItem): JobExtendedCategory {
  return `${detailCategoryOf(job)}-${
    /\s/.test(job.message) ? "spaced" : "compact"
  }` as JobExtendedCategory;
}

// 🧩 全区分（拡張区分×レシピ名の空白の有無）。
// 拡張区分の順にレシピ名の空白あり（recipe-spaced）を
// 空白なし（recipe-compact）より先に置く。
export type JobFullCategory = "active-no-error-no-cancel-actor-spaced-recipe-spaced" | "active-no-error-no-cancel-actor-spaced-recipe-compact" | "active-no-error-no-cancel-actor-compact-recipe-spaced" | "active-no-error-no-cancel-actor-compact-recipe-compact" | "active-no-error-no-cancel-no-actor-spaced-recipe-spaced" | "active-no-error-no-cancel-no-actor-spaced-recipe-compact" | "active-no-error-no-cancel-no-actor-compact-recipe-spaced" | "active-no-error-no-cancel-no-actor-compact-recipe-compact" | "active-no-error-cancel-requested-actor-spaced-recipe-spaced" | "active-no-error-cancel-requested-actor-spaced-recipe-compact" | "active-no-error-cancel-requested-actor-compact-recipe-spaced" | "active-no-error-cancel-requested-actor-compact-recipe-compact" | "active-no-error-cancel-requested-no-actor-spaced-recipe-spaced" | "active-no-error-cancel-requested-no-actor-spaced-recipe-compact" | "active-no-error-cancel-requested-no-actor-compact-recipe-spaced" | "active-no-error-cancel-requested-no-actor-compact-recipe-compact" | "active-error-no-cancel-actor-spaced-recipe-spaced" | "active-error-no-cancel-actor-spaced-recipe-compact" | "active-error-no-cancel-actor-compact-recipe-spaced" | "active-error-no-cancel-actor-compact-recipe-compact" | "active-error-no-cancel-no-actor-spaced-recipe-spaced" | "active-error-no-cancel-no-actor-spaced-recipe-compact" | "active-error-no-cancel-no-actor-compact-recipe-spaced" | "active-error-no-cancel-no-actor-compact-recipe-compact" | "active-error-cancel-requested-actor-spaced-recipe-spaced" | "active-error-cancel-requested-actor-spaced-recipe-compact" | "active-error-cancel-requested-actor-compact-recipe-spaced" | "active-error-cancel-requested-actor-compact-recipe-compact" | "active-error-cancel-requested-no-actor-spaced-recipe-spaced" | "active-error-cancel-requested-no-actor-spaced-recipe-compact" | "active-error-cancel-requested-no-actor-compact-recipe-spaced" | "active-error-cancel-requested-no-actor-compact-recipe-compact" | "finished-no-error-no-cancel-actor-spaced-recipe-spaced" | "finished-no-error-no-cancel-actor-spaced-recipe-compact" | "finished-no-error-no-cancel-actor-compact-recipe-spaced" | "finished-no-error-no-cancel-actor-compact-recipe-compact" | "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced" | "finished-no-error-no-cancel-no-actor-spaced-recipe-compact" | "finished-no-error-no-cancel-no-actor-compact-recipe-spaced" | "finished-no-error-no-cancel-no-actor-compact-recipe-compact" | "finished-no-error-cancel-requested-actor-spaced-recipe-spaced" | "finished-no-error-cancel-requested-actor-spaced-recipe-compact" | "finished-no-error-cancel-requested-actor-compact-recipe-spaced" | "finished-no-error-cancel-requested-actor-compact-recipe-compact" | "finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced" | "finished-no-error-cancel-requested-no-actor-spaced-recipe-compact" | "finished-no-error-cancel-requested-no-actor-compact-recipe-spaced" | "finished-no-error-cancel-requested-no-actor-compact-recipe-compact" | "finished-error-no-cancel-actor-spaced-recipe-spaced" | "finished-error-no-cancel-actor-spaced-recipe-compact" | "finished-error-no-cancel-actor-compact-recipe-spaced" | "finished-error-no-cancel-actor-compact-recipe-compact" | "finished-error-no-cancel-no-actor-spaced-recipe-spaced" | "finished-error-no-cancel-no-actor-spaced-recipe-compact" | "finished-error-no-cancel-no-actor-compact-recipe-spaced" | "finished-error-no-cancel-no-actor-compact-recipe-compact" | "finished-error-cancel-requested-actor-spaced-recipe-spaced" | "finished-error-cancel-requested-actor-spaced-recipe-compact" | "finished-error-cancel-requested-actor-compact-recipe-spaced" | "finished-error-cancel-requested-actor-compact-recipe-compact" | "finished-error-cancel-requested-no-actor-spaced-recipe-spaced" | "finished-error-cancel-requested-no-actor-spaced-recipe-compact" | "finished-error-cancel-requested-no-actor-compact-recipe-spaced" | "finished-error-cancel-requested-no-actor-compact-recipe-compact";

const fullCategoryOrder: Record<JobFullCategory, number> =
  Object.fromEntries(
    ["active-no-error-no-cancel-actor-spaced-recipe-spaced", "active-no-error-no-cancel-actor-spaced-recipe-compact", "active-no-error-no-cancel-actor-compact-recipe-spaced", "active-no-error-no-cancel-actor-compact-recipe-compact", "active-no-error-no-cancel-no-actor-spaced-recipe-spaced", "active-no-error-no-cancel-no-actor-spaced-recipe-compact", "active-no-error-no-cancel-no-actor-compact-recipe-spaced", "active-no-error-no-cancel-no-actor-compact-recipe-compact", "active-no-error-cancel-requested-actor-spaced-recipe-spaced", "active-no-error-cancel-requested-actor-spaced-recipe-compact", "active-no-error-cancel-requested-actor-compact-recipe-spaced", "active-no-error-cancel-requested-actor-compact-recipe-compact", "active-no-error-cancel-requested-no-actor-spaced-recipe-spaced", "active-no-error-cancel-requested-no-actor-spaced-recipe-compact", "active-no-error-cancel-requested-no-actor-compact-recipe-spaced", "active-no-error-cancel-requested-no-actor-compact-recipe-compact", "active-error-no-cancel-actor-spaced-recipe-spaced", "active-error-no-cancel-actor-spaced-recipe-compact", "active-error-no-cancel-actor-compact-recipe-spaced", "active-error-no-cancel-actor-compact-recipe-compact", "active-error-no-cancel-no-actor-spaced-recipe-spaced", "active-error-no-cancel-no-actor-spaced-recipe-compact", "active-error-no-cancel-no-actor-compact-recipe-spaced", "active-error-no-cancel-no-actor-compact-recipe-compact", "active-error-cancel-requested-actor-spaced-recipe-spaced", "active-error-cancel-requested-actor-spaced-recipe-compact", "active-error-cancel-requested-actor-compact-recipe-spaced", "active-error-cancel-requested-actor-compact-recipe-compact", "active-error-cancel-requested-no-actor-spaced-recipe-spaced", "active-error-cancel-requested-no-actor-spaced-recipe-compact", "active-error-cancel-requested-no-actor-compact-recipe-spaced", "active-error-cancel-requested-no-actor-compact-recipe-compact", "finished-no-error-no-cancel-actor-spaced-recipe-spaced", "finished-no-error-no-cancel-actor-spaced-recipe-compact", "finished-no-error-no-cancel-actor-compact-recipe-spaced", "finished-no-error-no-cancel-actor-compact-recipe-compact", "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", "finished-no-error-no-cancel-no-actor-spaced-recipe-compact", "finished-no-error-no-cancel-no-actor-compact-recipe-spaced", "finished-no-error-no-cancel-no-actor-compact-recipe-compact", "finished-no-error-cancel-requested-actor-spaced-recipe-spaced", "finished-no-error-cancel-requested-actor-spaced-recipe-compact", "finished-no-error-cancel-requested-actor-compact-recipe-spaced", "finished-no-error-cancel-requested-actor-compact-recipe-compact", "finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced", "finished-no-error-cancel-requested-no-actor-spaced-recipe-compact", "finished-no-error-cancel-requested-no-actor-compact-recipe-spaced", "finished-no-error-cancel-requested-no-actor-compact-recipe-compact", "finished-error-no-cancel-actor-spaced-recipe-spaced", "finished-error-no-cancel-actor-spaced-recipe-compact", "finished-error-no-cancel-actor-compact-recipe-spaced", "finished-error-no-cancel-actor-compact-recipe-compact", "finished-error-no-cancel-no-actor-spaced-recipe-spaced", "finished-error-no-cancel-no-actor-spaced-recipe-compact", "finished-error-no-cancel-no-actor-compact-recipe-spaced", "finished-error-no-cancel-no-actor-compact-recipe-compact", "finished-error-cancel-requested-actor-spaced-recipe-spaced", "finished-error-cancel-requested-actor-spaced-recipe-compact", "finished-error-cancel-requested-actor-compact-recipe-spaced", "finished-error-cancel-requested-actor-compact-recipe-compact", "finished-error-cancel-requested-no-actor-spaced-recipe-spaced", "finished-error-cancel-requested-no-actor-spaced-recipe-compact", "finished-error-cancel-requested-no-actor-compact-recipe-spaced", "finished-error-cancel-requested-no-actor-compact-recipe-compact"].map((category, index) => [category, index]),
  ) as Record<JobFullCategory, number>;

function fullCategoryOf(job: JobListItem): JobFullCategory {
  return `${extendedCategoryOf(job)}-recipe-${
    /\s/.test(job.recipeName) ? "spaced" : "compact"
  }` as JobFullCategory;
}

// 🗓️ 曜日（UTC、0=日曜）と日（UTC、1〜31）。
// 記録なし・読めなければ undefined。
function utcWeekday(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDay();
}

// 🕒 分（UTC、0〜59）。記録なし・読めなければ undefined。
function utcMinute(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

// 🕒 秒（UTC、0〜59）。記録なし・読めなければ undefined。
function utcSecond(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCSeconds();
}

// 🕒 時（UTC、0〜23）。記録なし・読めなければ undefined。
function utcHour(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

function utcDay(value?: string): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDate();
}

// 🔤 合計・最長項目の文字数。エラーが無いジョブは 0 文字として数える。
function textLengths(job: JobListItem): number[] {
  return [
    textLength(job.message),
    textLength(job.recipeName),
    textLength(job.progress.message),
    errorLength(job),
  ];
}

function totalLength(job: JobListItem): number {
  return textLengths(job).reduce((sum, length) => sum + length, 0);
}

function longestLength(job: JobListItem): number {
  return Math.max(...textLengths(job));
}

// 🔤 合計（ID含む）・最短項目の文字数。常にある項目だけを数える。
function combinedLengths(job: JobListItem): number[] {
  return [
    textLength(job.message),
    textLength(job.recipeName),
    textLength(job.id),
    textLength(job.recipeId),
  ];
}

function combinedLength(job: JobListItem): number {
  return combinedLengths(job).reduce((sum, length) => sum + length, 0);
}

function shortestLength(job: JobListItem): number {
  return Math.min(...combinedLengths(job));
}

// 🔤 入力・レシピ名・ID・レシピ ID の最長と最短の文字数差。
function lengthSpread(job: JobListItem): number {
  const lengths = combinedLengths(job);
  return Math.max(...lengths) - Math.min(...lengths);
}

// 🔤 入力・レシピ名・IDのうち中央値項目の文字数。
function medianLength(job: JobListItem): number {
  return [
    textLength(job.message),
    textLength(job.recipeName),
    textLength(job.id),
  ].sort((left, right) => left - right)[1];
}

// 🔤 入力の単語数（空白区切り。空白だけ・空文字は 0）。
function messageWords(job: JobListItem): number {
  const message = job.message.trim();
  return message ? message.split(/\s+/).length : 0;
}

// 🗓️ 年月（UTC、YYYY-MM）。記録なし・読めなければ undefined。
function yearMonth(value?: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🔤 エラーメッセージの文字数。エラーが無ければ 0。
function errorLength(job: JobListItem): number {
  return job.error ? textLength(job.error.message) : 0;
}

function compareStarted(
  left: JobListItem,
  right: JobListItem,
  descending: boolean,
): number {
  // 🕒 開始していないジョブは向きによらず後ろへ置く。
  if (!left.startedAt && !right.startedAt)
    return right.createdAt.localeCompare(left.createdAt);
  if (!left.startedAt) return 1;
  if (!right.startedAt) return -1;
  return descending
    ? right.startedAt.localeCompare(left.startedAt)
    : left.startedAt.localeCompare(right.startedAt);
}

function compareWait(
  left: JobListItem,
  right: JobListItem,
  descending: boolean,
): number {
  // ⏳ 待ち時間が分からないジョブは向きによらず後ろへ置く。
  const leftWait = waitMs(left);
  const rightWait = waitMs(right);
  if (leftWait === null && rightWait === null)
    return right.createdAt.localeCompare(left.createdAt);
  if (leftWait === null) return 1;
  if (rightWait === null) return -1;
  return descending ? rightWait - leftWait : leftWait - rightWait;
}

function compareFinished(
  left: JobListItem,
  right: JobListItem,
  descending: boolean,
): number {
  // 🕒 終了していないジョブは向きによらず後ろへ置く。
  if (!left.finishedAt && !right.finishedAt)
    return right.createdAt.localeCompare(left.createdAt);
  if (!left.finishedAt) return 1;
  if (!right.finishedAt) return -1;
  return descending
    ? right.finishedAt.localeCompare(left.finishedAt)
    : left.finishedAt.localeCompare(right.finishedAt);
}

function compareDuration(
  left: JobListItem,
  right: JobListItem,
  descending: boolean,
): number {
  // ⏱️ 所要時間が分からないジョブは向きによらず後ろへ置く。
  const leftDuration = durationMs(left);
  const rightDuration = durationMs(right);
  if (leftDuration === null && rightDuration === null)
    return right.createdAt.localeCompare(left.createdAt);
  if (leftDuration === null) return 1;
  if (rightDuration === null) return -1;
  return descending
    ? rightDuration - leftDuration
    : leftDuration - rightDuration;
}

// 🔎 キーワード対象の項目。match で種類を絞れるよう kind を付ける。
function jobKeywordFields(job: JobListItem): KeywordField[] {
  const fields: Array<[string, string]> = [
    ["id", job.id],
    ["message", job.message],
    ["recipe", job.recipeId],
    ["recipe", job.recipeName],
    ["status", job.status],
    ["error", job.error?.code || ""],
    ["error", job.error?.message || ""],
    ["actor", job.actor?.kind || ""],
    ["actor", job.actor?.id || ""],
    ["actor", job.actor?.name || ""],
    ["actor", job.actor?.prefix || ""],
    ["actor", job.actor?.role || ""],
    ["progress", job.progress.stage],
    ["progress", job.progress.message],
  ];
  return fields.map(([kind, value]) => ({ kind, value: value.toLowerCase() }));
}

// ⭐ 関連度はレシピ・ID・入力・状態・エラー・実行者・進捗の順に重く数える。
const relevanceWeights: Record<string, number> = {
  recipe: 40,
  id: 35,
  message: 30,
  status: 25,
  error: 20,
  actor: 15,
  progress: 10,
};

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として
// ID・入力・レシピ・状態・エラー・実行者・進捗へ照合する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchJobs<T extends JobListItem>(
  jobs: T[],
  query: JobListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  const filtered = jobs.filter((job) => {
    if (terms.length > 0) {
      const fields = jobKeywordFields(job).filter(
        (field) =>
          !query.match || query.match === "all" || field.kind === query.match,
      );
      if (!keywordTermsMatch(fields, terms)) return false;
    }
    if (query.status && job.status !== query.status) return false;
    if (query.excludeStatus && job.status === query.excludeStatus)
      return false;
    if (query.hasError !== undefined && Boolean(job.error) !== query.hasError)
      return false;
    if (query.recipeId && job.recipeId !== query.recipeId) return false;
    if (query.excludeRecipeId && job.recipeId === query.excludeRecipeId)
      return false;
    if (query.stage && job.progress.stage !== query.stage) return false;
    if (query.excludeStage && job.progress.stage === query.excludeStage)
      return false;
    if (
      query.minProgress !== undefined &&
      job.progress.percent < query.minProgress
    )
      return false;
    if (
      query.maxProgress !== undefined &&
      job.progress.percent > query.maxProgress
    )
      return false;
    if (query.minWaitMs !== undefined || query.maxWaitMs !== undefined) {
      const wait = waitMs(job);
      if (wait === null) return false;
      if (query.minWaitMs !== undefined && wait < query.minWaitMs)
        return false;
      if (query.maxWaitMs !== undefined && wait > query.maxWaitMs)
        return false;
    }
    if (query.lifecycle && lifecycleOf(job) !== query.lifecycle)
      return false;
    if (
      query.cancelRequested !== undefined &&
      Boolean(job.cancelRequested) !== query.cancelRequested
    )
      return false;
    if (
      query.createdYear !== undefined &&
      createdYearOf(job) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYearOf(job) === query.excludeCreatedYear
    )
      return false;
    // 👥 ロールの記録が無いジョブはロール条件の対象外で、除外では残る。
    if (query.actorRole && job.actor?.role !== query.actorRole) return false;
    if (query.excludeActorRole && job.actor?.role === query.excludeActorRole)
      return false;
    if (
      query.minMessageLength !== undefined &&
      textLength(job.message) < query.minMessageLength
    )
      return false;
    if (
      query.maxMessageLength !== undefined &&
      textLength(job.message) > query.maxMessageLength
    )
      return false;
    if (
      query.minRecipeNameLength !== undefined &&
      textLength(job.recipeName) < query.minRecipeNameLength
    )
      return false;
    if (
      query.maxRecipeNameLength !== undefined &&
      textLength(job.recipeName) > query.maxRecipeNameLength
    )
      return false;
    if (
      query.hasStarted !== undefined &&
      Boolean(job.startedAt) !== query.hasStarted
    )
      return false;
    if (
      query.hasFinished !== undefined &&
      Boolean(job.finishedAt) !== query.hasFinished
    )
      return false;
    if (query.minDurationMs !== undefined || query.maxDurationMs !== undefined) {
      const duration = durationMs(job);
      if (duration === null) return false;
      if (query.minDurationMs !== undefined && duration < query.minDurationMs)
        return false;
      if (query.maxDurationMs !== undefined && duration > query.maxDurationMs)
        return false;
    }
    if (query.errorCode && job.error?.code !== query.errorCode) return false;
    if (query.excludeErrorCode && job.error?.code === query.excludeErrorCode)
      return false;
    // 👥 実行者が記録されていない旧ジョブは unknown として扱う。
    if (query.actorKind && (job.actor?.kind || "unknown") !== query.actorKind)
      return false;
    if (
      query.excludeActorKind &&
      (job.actor?.kind || "unknown") === query.excludeActorKind
    )
      return false;
    if (query.category && categoryOf(job) !== query.category) return false;
    if (query.excludeCategory && categoryOf(job) === query.excludeCategory)
      return false;
    if (query.createdMonth && yearMonth(job.createdAt) !== query.createdMonth)
      return false;
    if (
      query.excludeCreatedMonth &&
      yearMonth(job.createdAt) === query.excludeCreatedMonth
    )
      return false;
    if (query.startedMonth && yearMonth(job.startedAt) !== query.startedMonth)
      return false;
    if (
      query.excludeStartedMonth &&
      yearMonth(job.startedAt) === query.excludeStartedMonth
    )
      return false;
    if (
      query.finishedMonth &&
      yearMonth(job.finishedAt) !== query.finishedMonth
    )
      return false;
    if (
      query.excludeFinishedMonth &&
      yearMonth(job.finishedAt) === query.excludeFinishedMonth
    )
      return false;
    if (
      query.minIdLength !== undefined &&
      textLength(job.id) < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      textLength(job.id) > query.maxIdLength
    )
      return false;
    if (
      query.minErrorLength !== undefined &&
      errorLength(job) < query.minErrorLength
    )
      return false;
    if (
      query.maxErrorLength !== undefined &&
      errorLength(job) > query.maxErrorLength
    )
      return false;
    if (
      query.minProgressMessageLength !== undefined &&
      textLength(job.progress.message) < query.minProgressMessageLength
    )
      return false;
    if (
      query.maxProgressMessageLength !== undefined &&
      textLength(job.progress.message) > query.maxProgressMessageLength
    )
      return false;
    if (query.stateCategory && stateCategoryOf(job) !== query.stateCategory)
      return false;
    if (
      query.excludeStateCategory &&
      stateCategoryOf(job) === query.excludeStateCategory
    )
      return false;
    // 🗓️ 記録なし・読めない日時は曜日・日条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [job.createdAt, query.createdWeekday, query.excludeCreatedWeekday],
      [job.startedAt, query.startedWeekday, query.excludeStartedWeekday],
      [job.finishedAt, query.finishedWeekday, query.excludeFinishedWeekday],
    ] as const) {
      if (wanted !== undefined && utcWeekday(value) !== wanted) return false;
      if (excluded !== undefined && utcWeekday(value) === excluded)
        return false;
    }
    for (const [value, wanted, excluded] of [
      [job.createdAt, query.createdDay, query.excludeCreatedDay],
      [job.startedAt, query.startedDay, query.excludeStartedDay],
      [job.finishedAt, query.finishedDay, query.excludeFinishedDay],
    ] as const) {
      if (wanted !== undefined && utcDay(value) !== wanted) return false;
      if (excluded !== undefined && utcDay(value) === excluded) return false;
    }
    if (
      query.minTotalLength !== undefined &&
      totalLength(job) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(job) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(job) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(job) > query.maxLongestLength
    )
      return false;
    if (
      query.minRecipeIdLength !== undefined &&
      textLength(job.recipeId) < query.minRecipeIdLength
    )
      return false;
    if (
      query.maxRecipeIdLength !== undefined &&
      textLength(job.recipeId) > query.maxRecipeIdLength
    )
      return false;
    if (query.detailCategory && detailCategoryOf(job) !== query.detailCategory)
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategoryOf(job) === query.excludeDetailCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は時条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [job.createdAt, query.createdHour, query.excludeCreatedHour],
      [job.startedAt, query.startedHour, query.excludeStartedHour],
      [job.finishedAt, query.finishedHour, query.excludeFinishedHour],
    ] as const) {
      if (wanted !== undefined && utcHour(value) !== wanted) return false;
      if (excluded !== undefined && utcHour(value) === excluded)
        return false;
    }
    if (
      query.minCombinedLength !== undefined &&
      combinedLength(job) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      combinedLength(job) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(job) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(job) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategoryOf(job) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategoryOf(job) === query.excludeExtendedCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は分条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [job.createdAt, query.createdMinute, query.excludeCreatedMinute],
      [job.startedAt, query.startedMinute, query.excludeStartedMinute],
      [job.finishedAt, query.finishedMinute, query.excludeFinishedMinute],
    ] as const) {
      if (wanted !== undefined && utcMinute(value) !== wanted) return false;
      if (excluded !== undefined && utcMinute(value) === excluded)
        return false;
    }
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(job) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(job) > query.maxLengthSpread
    )
      return false;
    if (query.fullCategory && fullCategoryOf(job) !== query.fullCategory)
      return false;
    if (
      query.excludeFullCategory &&
      fullCategoryOf(job) === query.excludeFullCategory
    )
      return false;
    // 🕒 記録なし・読めない日時は秒条件の対象外で、除外では残る。
    for (const [value, wanted, excluded] of [
      [job.createdAt, query.createdSecond, query.excludeCreatedSecond],
      [job.startedAt, query.startedSecond, query.excludeStartedSecond],
      [job.finishedAt, query.finishedSecond, query.excludeFinishedSecond],
    ] as const) {
      if (wanted !== undefined && utcSecond(value) !== wanted) return false;
      if (excluded !== undefined && utcSecond(value) === excluded)
        return false;
    }
    if (
      query.minMedianLength !== undefined &&
      medianLength(job) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(job) > query.maxMedianLength
    )
      return false;
    if (
      query.minMessageWords !== undefined &&
      messageWords(job) < query.minMessageWords
    )
      return false;
    if (
      query.maxMessageWords !== undefined &&
      messageWords(job) > query.maxMessageWords
    )
      return false;
    if (query.createdFrom && job.createdAt < query.createdFrom) return false;
    if (query.createdTo && job.createdAt > query.createdTo) return false;
    if (
      query.startedFrom &&
      (!job.startedAt || job.startedAt < query.startedFrom)
    )
      return false;
    if (query.startedTo && (!job.startedAt || job.startedAt > query.startedTo))
      return false;
    if (
      query.finishedFrom &&
      (!job.finishedAt || job.finishedAt < query.finishedFrom)
    )
      return false;
    if (
      query.finishedTo &&
      (!job.finishedAt || job.finishedAt > query.finishedTo)
    )
      return false;
    return true;
  });
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "created-asc":
        return left.createdAt.localeCompare(right.createdAt);
      case "finished-desc":
        return compareFinished(left, right, true);
      case "finished-asc":
        return compareFinished(left, right, false);
      case "status":
        return (
          statusOrder[left.status] - statusOrder[right.status] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "duration-desc":
        return compareDuration(left, right, true);
      case "duration-asc":
        return compareDuration(left, right, false);
      case "relevance":
        return (
          keywordRelevanceScore(jobKeywordFields(right), terms, relevanceWeights) -
            keywordRelevanceScore(jobKeywordFields(left), terms, relevanceWeights) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-asc":
        return (
          left.recipeName.localeCompare(right.recipeName) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-desc":
        return (
          right.recipeName.localeCompare(left.recipeName) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "progress-desc":
        return (
          right.progress.percent - left.progress.percent ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "progress-asc":
        return (
          left.progress.percent - right.progress.percent ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "started-desc":
        return compareStarted(left, right, true);
      case "started-asc":
        return compareStarted(left, right, false);
      case "wait-desc":
        return compareWait(left, right, true);
      case "wait-asc":
        return compareWait(left, right, false);
      case "message-asc":
        return (
          left.message.localeCompare(right.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "message-desc":
        return (
          right.message.localeCompare(left.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "stage":
        return (
          (stageOrder[left.progress.stage] ?? stages.length) -
            (stageOrder[right.progress.stage] ?? stages.length) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "message-length-asc":
        return (
          textLength(left.message) - textLength(right.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "message-length-desc":
        return (
          textLength(right.message) - textLength(left.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-name-length-asc":
        return (
          textLength(left.recipeName) - textLength(right.recipeName) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-name-length-desc":
        return (
          textLength(right.recipeName) - textLength(left.recipeName) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "id-asc":
        return left.id.localeCompare(right.id);
      case "id-desc":
        return right.id.localeCompare(left.id);
      case "active-first":
        return (
          (lifecycleOf(left) === "active" ? 0 : 1) -
            (lifecycleOf(right) === "active" ? 0 : 1) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "finished-first":
        return (
          (lifecycleOf(left) === "finished" ? 0 : 1) -
            (lifecycleOf(right) === "finished" ? 0 : 1) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "error-first":
        return (
          (left.error ? 0 : 1) - (right.error ? 0 : 1) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "no-error-first":
        return (
          (left.error ? 1 : 0) - (right.error ? 1 : 0) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "category":
        return (
          categoryOrder[categoryOf(left)] - categoryOrder[categoryOf(right)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "category-desc":
        return (
          categoryOrder[categoryOf(right)] - categoryOrder[categoryOf(left)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "created-month-asc":
      case "created-month-desc":
      case "started-month-asc":
      case "started-month-desc":
      case "finished-month-asc":
      case "finished-month-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const pick = (job: JobListItem) =>
          yearMonth(
            query.sort?.startsWith("created")
              ? job.createdAt
              : query.sort?.startsWith("started")
                ? job.startedAt
                : job.finishedAt,
          );
        const leftMonth = pick(left);
        const rightMonth = pick(right);
        if (!leftMonth && !rightMonth)
          return right.createdAt.localeCompare(left.createdAt);
        if (!leftMonth) return 1;
        if (!rightMonth) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftMonth.localeCompare(rightMonth)
            : rightMonth.localeCompare(leftMonth)) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      }
      case "id-length-asc":
        return (
          textLength(left.id) - textLength(right.id) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "id-length-desc":
        return (
          textLength(right.id) - textLength(left.id) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "error-length-asc":
        return (
          errorLength(left) - errorLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "error-length-desc":
        return (
          errorLength(right) - errorLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "progress-message-length-asc":
        return (
          textLength(left.progress.message) -
            textLength(right.progress.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "progress-message-length-desc":
        return (
          textLength(right.progress.message) -
            textLength(left.progress.message) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "state-category":
        return (
          stateCategoryOrder[stateCategoryOf(left)] -
            stateCategoryOrder[stateCategoryOf(right)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "state-category-desc":
        return (
          stateCategoryOrder[stateCategoryOf(right)] -
            stateCategoryOrder[stateCategoryOf(left)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "created-weekday-asc":
      case "created-weekday-desc":
      case "started-weekday-asc":
      case "started-weekday-desc":
      case "finished-weekday-asc":
      case "finished-weekday-desc":
      case "created-day-asc":
      case "created-day-desc":
      case "started-day-asc":
      case "started-day-desc":
      case "finished-day-asc":
      case "finished-day-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const pick = (job: JobListItem) => {
          const value = query.sort?.startsWith("created")
            ? job.createdAt
            : query.sort?.startsWith("started")
              ? job.startedAt
              : job.finishedAt;
          return query.sort?.includes("weekday")
            ? utcWeekday(value)
            : utcDay(value);
        };
        const leftValue = pick(left);
        const rightValue = pick(right);
        if (leftValue === undefined && rightValue === undefined)
          return right.createdAt.localeCompare(left.createdAt);
        if (leftValue === undefined) return 1;
        if (rightValue === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftValue - rightValue
            : rightValue - leftValue) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      }
      case "total-length-asc":
        return (
          totalLength(left) - totalLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "total-length-desc":
        return (
          totalLength(right) - totalLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "longest-length-asc":
        return (
          longestLength(left) - longestLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "longest-length-desc":
        return (
          longestLength(right) - longestLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-id-length-asc":
        return (
          textLength(left.recipeId) - textLength(right.recipeId) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "recipe-id-length-desc":
        return (
          textLength(right.recipeId) - textLength(left.recipeId) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "detail-category":
        return (
          detailCategoryOrder[detailCategoryOf(left)] -
            detailCategoryOrder[detailCategoryOf(right)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "detail-category-desc":
        return (
          detailCategoryOrder[detailCategoryOf(right)] -
            detailCategoryOrder[detailCategoryOf(left)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "created-hour-asc":
      case "created-hour-desc":
      case "started-hour-asc":
      case "started-hour-desc":
      case "finished-hour-asc":
      case "finished-hour-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (job: JobListItem) =>
          utcHour(
            query.sort?.startsWith("created")
              ? job.createdAt
              : query.sort?.startsWith("started")
                ? job.startedAt
                : job.finishedAt,
          );
        const leftHour = pick(left);
        const rightHour = pick(right);
        if (leftHour === undefined && rightHour === undefined)
          return right.createdAt.localeCompare(left.createdAt);
        if (leftHour === undefined) return 1;
        if (rightHour === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftHour - rightHour
            : rightHour - leftHour) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      }
      case "combined-length-asc":
        return (
          combinedLength(left) - combinedLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "combined-length-desc":
        return (
          combinedLength(right) - combinedLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "shortest-length-asc":
        return (
          shortestLength(left) - shortestLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "shortest-length-desc":
        return (
          shortestLength(right) - shortestLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "extended-category":
        return (
          extendedCategoryOrder[extendedCategoryOf(left)] -
            extendedCategoryOrder[extendedCategoryOf(right)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "extended-category-desc":
        return (
          extendedCategoryOrder[extendedCategoryOf(right)] -
            extendedCategoryOrder[extendedCategoryOf(left)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "created-minute-asc":
      case "created-minute-desc":
      case "started-minute-asc":
      case "started-minute-desc":
      case "finished-minute-asc":
      case "finished-minute-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (job: JobListItem) =>
          utcMinute(
            query.sort?.startsWith("created")
              ? job.createdAt
              : query.sort?.startsWith("started")
                ? job.startedAt
                : job.finishedAt,
          );
        const leftMinute = pick(left);
        const rightMinute = pick(right);
        if (leftMinute === undefined && rightMinute === undefined)
          return right.createdAt.localeCompare(left.createdAt);
        if (leftMinute === undefined) return 1;
        if (rightMinute === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftMinute - rightMinute
            : rightMinute - leftMinute) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      }
      case "length-spread-asc":
        return (
          lengthSpread(left) - lengthSpread(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "length-spread-desc":
        return (
          lengthSpread(right) - lengthSpread(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "full-category":
        return (
          fullCategoryOrder[fullCategoryOf(left)] -
            fullCategoryOrder[fullCategoryOf(right)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "full-category-desc":
        return (
          fullCategoryOrder[fullCategoryOf(right)] -
            fullCategoryOrder[fullCategoryOf(left)] ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "created-second-asc":
      case "created-second-desc":
      case "started-second-asc":
      case "started-second-desc":
      case "finished-second-asc":
      case "finished-second-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const pick = (job: JobListItem) =>
          utcSecond(
            query.sort?.startsWith("created")
              ? job.createdAt
              : query.sort?.startsWith("started")
                ? job.startedAt
                : job.finishedAt,
          );
        const leftSecond = pick(left);
        const rightSecond = pick(right);
        if (leftSecond === undefined && rightSecond === undefined)
          return right.createdAt.localeCompare(left.createdAt);
        if (leftSecond === undefined) return 1;
        if (rightSecond === undefined) return -1;
        return (
          (query.sort.endsWith("asc")
            ? leftSecond - rightSecond
            : rightSecond - leftSecond) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      }
      case "median-length-asc":
        return (
          medianLength(left) - medianLength(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "median-length-desc":
        return (
          medianLength(right) - medianLength(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "message-words-asc":
        return (
          messageWords(left) - messageWords(right) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      case "message-words-desc":
        return (
          messageWords(right) - messageWords(left) ||
          right.createdAt.localeCompare(left.createdAt)
        );
      default:
        return right.createdAt.localeCompare(left.createdAt);
    }
  });
  // 🗓️ 年月（UTC）の集計。記録なし・読めない日時は含めない。
  // 🗓️ 曜日・日（UTC）の集計。記録なし・読めない日時は含めない。
  const weekdayCounts = (values: Array<string | undefined>) => {
    const counts = new Map<number, number>();
    for (const value of values) {
      const weekday = utcWeekday(value);
      if (weekday !== undefined)
        counts.set(weekday, (counts.get(weekday) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([left], [right]) => left - right)
      .map(([weekday, count]) => ({ weekday, count }));
  };
  const dayCounts = (values: Array<string | undefined>) => {
    const counts = new Map<number, number>();
    for (const value of values) {
      const day = utcDay(value);
      if (day !== undefined) counts.set(day, (counts.get(day) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([left], [right]) => left - right)
      .map(([day, count]) => ({ day, count }));
  };
  const minuteCounts = (values: Array<string | undefined>) => {
    const counts = new Map<number, number>();
    for (const value of values) {
      const minute = utcMinute(value);
      if (minute !== undefined)
        counts.set(minute, (counts.get(minute) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([left], [right]) => left - right)
      .map(([minute, count]) => ({ minute, count }));
  };
  const secondCounts = (values: Array<string | undefined>) => {
    const counts = new Map<number, number>();
    for (const value of values) {
      const second = utcSecond(value);
      if (second !== undefined)
        counts.set(second, (counts.get(second) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([left], [right]) => left - right)
      .map(([second, count]) => ({ second, count }));
  };
  const hourCounts = (values: Array<string | undefined>) => {
    const counts = new Map<number, number>();
    for (const value of values) {
      const hour = utcHour(value);
      if (hour !== undefined) counts.set(hour, (counts.get(hour) || 0) + 1);
    }
    return [...counts.entries()]
      .sort(([left], [right]) => left - right)
      .map(([hour, count]) => ({ hour, count }));
  };
  const monthCounts = (values: Array<string | undefined>) => {
    const counts = new Map<string, number>();
    for (const month of values)
      if (month) counts.set(month, (counts.get(month) || 0) + 1);
    return [...counts.entries()]
      .sort(([left], [right]) => right.localeCompare(left))
      .map(([month, count]) => ({ month, count }));
  };
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  return {
    jobs: page,
    total: filtered.length,
    totalAll: jobs.length,
    statuses: statuses.map((status) => ({
      status,
      count: jobs.filter((job) => job.status === status).length,
    })),
    errorCodes: errorCodes.map((errorCode) => ({
      errorCode,
      count: jobs.filter((job) => job.error?.code === errorCode).length,
    })),
    actorKinds: actorKinds.map((actorKind) => ({
      actorKind,
      count: jobs.filter(
        (job) => (job.actor?.kind || "unknown") === actorKind,
      ).length,
    })),
    // 📖 レシピの選択肢は絞り込み前の全件から数える。
    recipes: [...new Map(jobs.map((job) => [job.recipeId, job])).values()]
      .map((job) => ({
        recipeId: job.recipeId,
        recipeName: job.recipeName,
        count: jobs.filter((entry) => entry.recipeId === job.recipeId).length,
      }))
      .sort(
        (left, right) =>
          right.count - left.count ||
          left.recipeName.localeCompare(right.recipeName),
      ),
    errorPresence: [true, false].map((hasError) => ({
      hasError,
      count: jobs.filter((job) => Boolean(job.error) === hasError).length,
    })),
    stages: stages.map((stage) => ({
      stage,
      count: jobs.filter((job) => job.progress.stage === stage).length,
    })),
    lifecycles: (["active", "finished"] as const).map((lifecycle) => ({
      lifecycle,
      count: jobs.filter((job) => lifecycleOf(job) === lifecycle).length,
    })),
    cancelRequests: [true, false].map((cancelRequested) => ({
      cancelRequested,
      count: jobs.filter(
        (job) => Boolean(job.cancelRequested) === cancelRequested,
      ).length,
    })),
    // 📅 投入年の選択肢は絞り込み前の全件から数える。
    years: [...new Set(jobs.map(createdYearOf))]
      .filter((year): year is number => year !== null)
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: jobs.filter((job) => createdYearOf(job) === year).length,
      })),
    // 👥 ロールの選択肢は記録があるジョブだけから数える。
    actorRoles: [
      ...new Set(
        jobs
          .map((job) => job.actor?.role)
          .filter((role): role is string => Boolean(role)),
      ),
    ]
      .sort((left, right) => left.localeCompare(right))
      .map((role) => ({
        role,
        count: jobs.filter((job) => job.actor?.role === role).length,
      })),
    startedPresence: [true, false].map((hasStarted) => ({
      hasStarted,
      count: jobs.filter((job) => Boolean(job.startedAt) === hasStarted)
        .length,
    })),
    finishedPresence: [true, false].map((hasFinished) => ({
      hasFinished,
      count: jobs.filter((job) => Boolean(job.finishedAt) === hasFinished)
        .length,
    })),
    // 🧩 複合区分（実行中／終了済み×エラーの有無）の集計。
    categories: (
      [
        "active-no-error",
        "active-error",
        "finished-no-error",
        "finished-error",
      ] as const
    ).map((category) => ({
      category,
      count: jobs.filter((job) => categoryOf(job) === category).length,
    })),
    // 🗓️ 投入・開始・終了年月（UTC）の集計。
    createdMonths: monthCounts(jobs.map((job) => yearMonth(job.createdAt))),
    startedMonths: monthCounts(jobs.map((job) => yearMonth(job.startedAt))),
    finishedMonths: monthCounts(
      jobs.map((job) => yearMonth(job.finishedAt)),
    ),
    // 🧩 状態区分（実行中／終了済み×エラーの有無×キャンセル要求）の集計。
    stateCategories: (
      [
        "active-no-error-no-cancel",
        "active-no-error-cancel-requested",
        "active-error-no-cancel",
        "active-error-cancel-requested",
        "finished-no-error-no-cancel",
        "finished-no-error-cancel-requested",
        "finished-error-no-cancel",
        "finished-error-cancel-requested",
      ] as const
    ).map((stateCategory) => ({
      stateCategory,
      count: jobs.filter((job) => stateCategoryOf(job) === stateCategory)
        .length,
    })),
    // 🗓️ 投入・開始・終了曜日／日（UTC）の集計。
    createdWeekdays: weekdayCounts(jobs.map((job) => job.createdAt)),
    startedWeekdays: weekdayCounts(jobs.map((job) => job.startedAt)),
    finishedWeekdays: weekdayCounts(jobs.map((job) => job.finishedAt)),
    createdDays: dayCounts(jobs.map((job) => job.createdAt)),
    startedDays: dayCounts(jobs.map((job) => job.startedAt)),
    finishedDays: dayCounts(jobs.map((job) => job.finishedAt)),
    // 🧩 詳細区分（状態区分×実行者記録）の集計。
    detailCategories: (
      [
        "active-no-error-no-cancel-actor",
        "active-no-error-no-cancel-no-actor",
        "active-no-error-cancel-requested-actor",
        "active-no-error-cancel-requested-no-actor",
        "active-error-no-cancel-actor",
        "active-error-no-cancel-no-actor",
        "active-error-cancel-requested-actor",
        "active-error-cancel-requested-no-actor",
        "finished-no-error-no-cancel-actor",
        "finished-no-error-no-cancel-no-actor",
        "finished-no-error-cancel-requested-actor",
        "finished-no-error-cancel-requested-no-actor",
        "finished-error-no-cancel-actor",
        "finished-error-no-cancel-no-actor",
        "finished-error-cancel-requested-actor",
        "finished-error-cancel-requested-no-actor",
      ] as const
    ).map((detailCategory) => ({
      detailCategory,
      count: jobs.filter((job) => detailCategoryOf(job) === detailCategory)
        .length,
    })),
    // 🕒 投入・開始・終了時（UTC）の集計。
    createdHours: hourCounts(jobs.map((job) => job.createdAt)),
    startedHours: hourCounts(jobs.map((job) => job.startedAt)),
    finishedHours: hourCounts(jobs.map((job) => job.finishedAt)),
    // 🧩 拡張区分（詳細区分×入力の空白の有無）の集計。
    extendedCategories: (["active-no-error-no-cancel-actor-spaced", "active-no-error-no-cancel-actor-compact", "active-no-error-no-cancel-no-actor-spaced", "active-no-error-no-cancel-no-actor-compact", "active-no-error-cancel-requested-actor-spaced", "active-no-error-cancel-requested-actor-compact", "active-no-error-cancel-requested-no-actor-spaced", "active-no-error-cancel-requested-no-actor-compact", "active-error-no-cancel-actor-spaced", "active-error-no-cancel-actor-compact", "active-error-no-cancel-no-actor-spaced", "active-error-no-cancel-no-actor-compact", "active-error-cancel-requested-actor-spaced", "active-error-cancel-requested-actor-compact", "active-error-cancel-requested-no-actor-spaced", "active-error-cancel-requested-no-actor-compact", "finished-no-error-no-cancel-actor-spaced", "finished-no-error-no-cancel-actor-compact", "finished-no-error-no-cancel-no-actor-spaced", "finished-no-error-no-cancel-no-actor-compact", "finished-no-error-cancel-requested-actor-spaced", "finished-no-error-cancel-requested-actor-compact", "finished-no-error-cancel-requested-no-actor-spaced", "finished-no-error-cancel-requested-no-actor-compact", "finished-error-no-cancel-actor-spaced", "finished-error-no-cancel-actor-compact", "finished-error-no-cancel-no-actor-spaced", "finished-error-no-cancel-no-actor-compact", "finished-error-cancel-requested-actor-spaced", "finished-error-cancel-requested-actor-compact", "finished-error-cancel-requested-no-actor-spaced", "finished-error-cancel-requested-no-actor-compact"] as const).map(
      (extendedCategory) => ({
        extendedCategory,
        count: jobs.filter(
          (job) => extendedCategoryOf(job) === extendedCategory,
        ).length,
      }),
    ),
    // 🕒 投入・開始・終了分（UTC）の集計。
    createdMinutes: minuteCounts(jobs.map((job) => job.createdAt)),
    startedMinutes: minuteCounts(jobs.map((job) => job.startedAt)),
    finishedMinutes: minuteCounts(jobs.map((job) => job.finishedAt)),
    // 🧩 全区分（拡張区分×レシピ名の空白の有無）の集計。
    fullCategories: (["active-no-error-no-cancel-actor-spaced-recipe-spaced", "active-no-error-no-cancel-actor-spaced-recipe-compact", "active-no-error-no-cancel-actor-compact-recipe-spaced", "active-no-error-no-cancel-actor-compact-recipe-compact", "active-no-error-no-cancel-no-actor-spaced-recipe-spaced", "active-no-error-no-cancel-no-actor-spaced-recipe-compact", "active-no-error-no-cancel-no-actor-compact-recipe-spaced", "active-no-error-no-cancel-no-actor-compact-recipe-compact", "active-no-error-cancel-requested-actor-spaced-recipe-spaced", "active-no-error-cancel-requested-actor-spaced-recipe-compact", "active-no-error-cancel-requested-actor-compact-recipe-spaced", "active-no-error-cancel-requested-actor-compact-recipe-compact", "active-no-error-cancel-requested-no-actor-spaced-recipe-spaced", "active-no-error-cancel-requested-no-actor-spaced-recipe-compact", "active-no-error-cancel-requested-no-actor-compact-recipe-spaced", "active-no-error-cancel-requested-no-actor-compact-recipe-compact", "active-error-no-cancel-actor-spaced-recipe-spaced", "active-error-no-cancel-actor-spaced-recipe-compact", "active-error-no-cancel-actor-compact-recipe-spaced", "active-error-no-cancel-actor-compact-recipe-compact", "active-error-no-cancel-no-actor-spaced-recipe-spaced", "active-error-no-cancel-no-actor-spaced-recipe-compact", "active-error-no-cancel-no-actor-compact-recipe-spaced", "active-error-no-cancel-no-actor-compact-recipe-compact", "active-error-cancel-requested-actor-spaced-recipe-spaced", "active-error-cancel-requested-actor-spaced-recipe-compact", "active-error-cancel-requested-actor-compact-recipe-spaced", "active-error-cancel-requested-actor-compact-recipe-compact", "active-error-cancel-requested-no-actor-spaced-recipe-spaced", "active-error-cancel-requested-no-actor-spaced-recipe-compact", "active-error-cancel-requested-no-actor-compact-recipe-spaced", "active-error-cancel-requested-no-actor-compact-recipe-compact", "finished-no-error-no-cancel-actor-spaced-recipe-spaced", "finished-no-error-no-cancel-actor-spaced-recipe-compact", "finished-no-error-no-cancel-actor-compact-recipe-spaced", "finished-no-error-no-cancel-actor-compact-recipe-compact", "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", "finished-no-error-no-cancel-no-actor-spaced-recipe-compact", "finished-no-error-no-cancel-no-actor-compact-recipe-spaced", "finished-no-error-no-cancel-no-actor-compact-recipe-compact", "finished-no-error-cancel-requested-actor-spaced-recipe-spaced", "finished-no-error-cancel-requested-actor-spaced-recipe-compact", "finished-no-error-cancel-requested-actor-compact-recipe-spaced", "finished-no-error-cancel-requested-actor-compact-recipe-compact", "finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced", "finished-no-error-cancel-requested-no-actor-spaced-recipe-compact", "finished-no-error-cancel-requested-no-actor-compact-recipe-spaced", "finished-no-error-cancel-requested-no-actor-compact-recipe-compact", "finished-error-no-cancel-actor-spaced-recipe-spaced", "finished-error-no-cancel-actor-spaced-recipe-compact", "finished-error-no-cancel-actor-compact-recipe-spaced", "finished-error-no-cancel-actor-compact-recipe-compact", "finished-error-no-cancel-no-actor-spaced-recipe-spaced", "finished-error-no-cancel-no-actor-spaced-recipe-compact", "finished-error-no-cancel-no-actor-compact-recipe-spaced", "finished-error-no-cancel-no-actor-compact-recipe-compact", "finished-error-cancel-requested-actor-spaced-recipe-spaced", "finished-error-cancel-requested-actor-spaced-recipe-compact", "finished-error-cancel-requested-actor-compact-recipe-spaced", "finished-error-cancel-requested-actor-compact-recipe-compact", "finished-error-cancel-requested-no-actor-spaced-recipe-spaced", "finished-error-cancel-requested-no-actor-spaced-recipe-compact", "finished-error-cancel-requested-no-actor-compact-recipe-spaced", "finished-error-cancel-requested-no-actor-compact-recipe-compact"] as const).map((category) => ({
      category,
      count: jobs.filter((job) => fullCategoryOf(job) === category).length,
    })),
    // 🕒 投入・開始・終了秒（UTC）の集計。
    createdSeconds: secondCounts(jobs.map((job) => job.createdAt)),
    startedSeconds: secondCounts(jobs.map((job) => job.startedAt)),
    finishedSeconds: secondCounts(jobs.map((job) => job.finishedAt)),
  };
}
