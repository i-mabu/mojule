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
  actorKind?: RunActorKind;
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
    | "progress-asc";
  createdFrom?: string;
  createdTo?: string;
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
    if (query.minDurationMs !== undefined || query.maxDurationMs !== undefined) {
      const duration = durationMs(job);
      if (duration === null) return false;
      if (query.minDurationMs !== undefined && duration < query.minDurationMs)
        return false;
      if (query.maxDurationMs !== undefined && duration > query.maxDurationMs)
        return false;
    }
    if (query.errorCode && job.error?.code !== query.errorCode) return false;
    // 👥 実行者が記録されていない旧ジョブは unknown として扱う。
    if (query.actorKind && (job.actor?.kind || "unknown") !== query.actorKind)
      return false;
    if (query.createdFrom && job.createdAt < query.createdFrom) return false;
    if (query.createdTo && job.createdAt > query.createdTo) return false;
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
      default:
        return right.createdAt.localeCompare(left.createdAt);
    }
  });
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
  };
}
