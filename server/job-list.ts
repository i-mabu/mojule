// 📋 ジョブ一覧の絞り込み
// 認可は呼び出し側で済ませ、ここでは公開形のジョブだけを
// 検索・集計・並び替えする。レシピ本体は公開形に含めない。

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
  status?: JobStatus;
  errorCode?: JobError["code"];
  actorKind?: RunActorKind;
  sort?:
    | "created-desc"
    | "created-asc"
    | "finished-desc"
    | "finished-asc"
    | "status"
    | "duration-desc"
    | "duration-asc";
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

// 🔎 キーワードは ID・入力・レシピ・状態・エラー・実行者・進捗への
// 部分一致。集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchJobs<T extends JobListItem>(
  jobs: T[],
  query: JobListQuery,
) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = jobs.filter((job) => {
    if (
      keyword &&
      ![
        job.id,
        job.message,
        job.recipeId,
        job.recipeName,
        job.status,
        job.error?.code || "",
        job.error?.message || "",
        job.actor?.kind || "",
        job.actor?.id || "",
        job.actor?.name || "",
        job.actor?.prefix || "",
        job.actor?.role || "",
        job.progress.stage,
        job.progress.message,
      ].some((value) => value.toLowerCase().includes(keyword))
    )
      return false;
    if (query.status && job.status !== query.status) return false;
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
  };
}
