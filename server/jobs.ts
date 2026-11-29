// ==========================================
// 📋 非同期ジョブキュー
// ==========================================
// 単一プロセス向けのインメモリキュー。同時実行は最大 2 件、
// 保持は最大 100 件（終了済みから古い順に間引く）。
// 進捗は購読者へ SSE で配信する。公開表現ではレシピ本体を伏せる。

import { randomUUID } from "node:crypto";
import type { Recipe, RecipeResult } from "../shared/module";

export type JobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";
export type JobError = {
  code: "CANCELLED" | "INVALID_RECIPE" | "UPSTREAM_ERROR";
  message: string;
};
export type JobProgress = {
  percent: number;
  stage:
    | "queued"
    | "running"
    | "recording"
    | "completed"
    | "failed"
    | "cancelled";
  message: string;
};
export type JobRecord = {
  id: string;
  recipe: Recipe;
  message: string;
  status: JobStatus;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  progress: JobProgress;
  result?: RecipeResult & { runId?: string; createdAt?: string };
  error?: JobError;
  cancelRequested?: boolean;
};
type Runner = (
  recipe: Recipe,
  message: string,
  progress?: (value: JobProgress) => void,
  signal?: AbortSignal,
) => Promise<RecipeResult & { runId?: string; createdAt?: string }>;
type Listener = (job: JobRecord) => void;

const store = new Map<string, JobRecord>();
const controllers = new Map<string, AbortController>();
const listeners = new Map<string, Set<Listener>>();
const pending: Array<{ job: JobRecord; runner: Runner }> = [];
const MAX_JOBS = 100;
const MAX_CONCURRENT = 2;
let active = 0;

function emit(job: JobRecord) {
  listeners.get(job.id)?.forEach((listener) => listener(job));
}
function update(job: JobRecord, patch: Partial<JobRecord>) {
  Object.assign(job, patch);
  emit(job);
}
function trim() {
  while (store.size > MAX_JOBS) {
    // 🧹 実行中・待機中を消すと結果の取得もキャンセルもできなくなるため、
    // 終了済みだけを古い順に消す。終了済みが無ければ上限超過のまま保持する。
    const oldest = [...store.values()]
      .filter(
        (job) =>
          job.status === "completed" ||
          job.status === "failed" ||
          job.status === "cancelled",
      )
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    if (!oldest) break;
    store.delete(oldest.id);
    listeners.delete(oldest.id);
  }
}
function snapshot(job: JobRecord) {
  const { recipe: _recipe, ...publicJob } = job;
  const position =
    job.status === "queued"
      ? pending.findIndex((item) => item.job.id === job.id) + 1
      : 0;
  return { ...publicJob, queuePosition: position || undefined };
}
// ⚠️ レシピ起因の失敗と上流起因の失敗を、メッセージの接頭辞で分類する。
function classify(error: unknown): JobError {
  const message =
    error instanceof Error ? error.message : "ジョブ実行に失敗しました";
  return message.startsWith("Invalid recipe") ||
    message.startsWith("Unknown module")
    ? { code: "INVALID_RECIPE", message }
    : { code: "UPSTREAM_ERROR", message };
}
async function start(job: JobRecord, runner: Runner) {
  if (job.status === "cancelled") return;
  const controller = new AbortController();
  controllers.set(job.id, controller);
  update(job, {
    status: "running",
    startedAt: new Date().toISOString(),
    progress: {
      percent: 10,
      stage: "running",
      message: "レシピを実行しています",
    },
  });
  try {
    const result = await runner(
      job.recipe,
      job.message,
      (progress) => update(job, { progress }),
      controller.signal,
    );
    if (job.cancelRequested)
      update(job, {
        status: "cancelled",
        error: {
          code: "CANCELLED",
          message: "キャンセル要求を受け付けました。",
        },
        progress: {
          percent: 100,
          stage: "cancelled",
          message: "キャンセルされました",
        },
      });
    else
      update(job, {
        result,
        status: "completed",
        progress: { percent: 100, stage: "completed", message: "完了しました" },
      });
  } catch (error) {
    update(job, {
      status: job.cancelRequested ? "cancelled" : "failed",
      error: job.cancelRequested
        ? { code: "CANCELLED", message: "キャンセルされました。" }
        : classify(error),
      progress: {
        percent: 100,
        stage: job.cancelRequested ? "cancelled" : "failed",
        message: job.cancelRequested ? "キャンセルされました" : "失敗しました",
      },
    });
  }
  controllers.delete(job.id);
  update(job, { finishedAt: new Date().toISOString() });
}
function pump() {
  while (active < MAX_CONCURRENT && pending.length) {
    const item = pending.shift()!;
    if (item.job.status === "cancelled") continue;
    active += 1;
    void start(item.job, item.runner).finally(() => {
      active -= 1;
      pump();
    });
  }
}

export const jobs = {
  enqueue(recipe: Recipe, message: string, runner: Runner) {
    const job: JobRecord = {
      id: randomUUID(),
      recipe,
      message,
      status: "queued",
      createdAt: new Date().toISOString(),
      progress: { percent: 0, stage: "queued", message: "実行待ちです" },
    };
    store.set(job.id, job);
    pending.push({ job, runner });
    trim();
    emit(job);
    queueMicrotask(pump);
    return snapshot(job);
  },
  get(id: string) {
    const job = store.get(id);
    return job ? snapshot(job) : null;
  },
  cancel(id: string) {
    const job = store.get(id);
    if (!job) return null;
    if (job.status === "queued" || job.status === "running") {
      job.cancelRequested = true;
      if (job.status === "queued")
        update(job, {
          status: "cancelled",
          error: { code: "CANCELLED", message: "キャンセルされました。" },
          progress: {
            percent: 100,
            stage: "cancelled",
            message: "キャンセルされました",
          },
          finishedAt: new Date().toISOString(),
        });
      else {
        // ⏹️ 実行中は AbortSignal で LLM 呼び出し等を実際に中断する。
        controllers.get(id)?.abort();
        emit(job);
      }
    }
    return snapshot(job);
  },
  retry(id: string, runner: Runner) {
    const job = store.get(id);
    // 📋 再実行は終了済みジョブだけが対象。実行中・待機中を再投入すると
    // 同じレシピが二重に実行され、履歴も二重に残る。
    if (!job) return null;
    if (job.status === "queued" || job.status === "running") return null;
    return jobs.enqueue(job.recipe, job.message, runner);
  },
  subscribe(id: string, listener: Listener) {
    const set = listeners.get(id) || new Set<Listener>();
    set.add(listener);
    listeners.set(id, set);
    const job = store.get(id);
    if (job) listener(job);
    return () => {
      set.delete(listener);
      if (!set.size) listeners.delete(id);
    };
  },
  list() {
    return [...store.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(snapshot);
  },
};
