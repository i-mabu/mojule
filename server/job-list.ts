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
    | "progress-message-length-desc";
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
      default:
        return right.createdAt.localeCompare(left.createdAt);
    }
  });
  // 🗓️ 年月（UTC）の集計。記録なし・読めない日時は含めない。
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
  };
}
