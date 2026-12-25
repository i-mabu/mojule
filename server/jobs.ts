// 📋 非同期ジョブキューと終了済みジョブの履歴
// 単一プロセス向けのインメモリキュー。同時実行は最大 2 件。
// 終了済み（完了・失敗・キャンセル）ジョブは JOB_HISTORY_FILE
// （既定: data/jobs.json）へ保存し、再起動後も一覧・取得・再実行で
// 確認できる。保持は既定で終了済み最新 100 件まで・期間は無制限。
// 件数上限（MOJULE_JOB_RETENTION_MAX）と保持日数
// （MOJULE_JOB_RETENTION_DAYS）は環境変数で変えられ、どちらも 0 で
// 無効化できる。整理は投入時・終了時・起動時に行い、実行中・待機中は
// 消さない。消えた件数はメタファイルとログに残す。
// 進捗は購読者へ SSE で配信する。公開表現ではレシピ本体を伏せる。

import { randomUUID } from "node:crypto";
import path from "node:path";
import type { Recipe, RecipeResult } from "../shared/module";
import type { RunActor } from "./runs";
import { createJsonStore } from "./store";
import { RunTimeoutError } from "./run-timeout";
import { RunConcurrencyLimitError } from "./run-concurrency";
import { searchJobs } from "./job-list";
import type { JobListQuery } from "./job-list";

export type JobStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";
export type JobError = {
  code:
    | "CANCELLED"
    | "INVALID_RECIPE"
    | "UPSTREAM_ERROR"
    | "TIMEOUT"
    | "CONCURRENCY_LIMIT";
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
  // 📊 投入した実行者（識別情報のみ）。実行履歴の集計へ引き継ぐ。
  actor?: RunActor;
  error?: JobError;
  cancelRequested?: boolean;
};
type Runner = (
  recipe: Recipe,
  message: string,
  progress?: (value: JobProgress) => void,
  signal?: AbortSignal,
  origin?: undefined,
  actor?: RunActor,
) => Promise<RecipeResult & { runId?: string; createdAt?: string }>;
type Listener = (job: JobRecord) => void;

// 🧹 保持ポリシー。不正な値は黙って既定へ戻さず起動時に止める
// （実行履歴の保持上限と同じ流儀）。
function retentionEnv(name: string, fallback: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > max)
    throw new Error(`${name} must be an integer between 0 and ${max}`);
  return value;
}
export const jobRetention = {
  maxJobs: retentionEnv("MOJULE_JOB_RETENTION_MAX", 100, 1000),
  retentionDays: retentionEnv("MOJULE_JOB_RETENTION_DAYS", 0, 3650),
};

const filePath =
  process.env.JOB_HISTORY_FILE || path.resolve(process.cwd(), "data/jobs.json");
const historyStore = createJsonStore<JobRecord[]>(filePath, () => []);

// 🧾 整理の記録。履歴本体とは別ファイルに、最後の整理と累計の
// 削除件数だけを残す（入力・出力などの中身は含めない）。
export type JobPruneSummary = {
  at: string;
  removed: number;
  removedByAge: number;
  removedByCount: number;
  kept: number;
};
type JobRetentionMeta = {
  totalPruned: number;
  lastPrune: JobPruneSummary | null;
};
const metaStore = createJsonStore<JobRetentionMeta>(
  `${filePath}.meta.json`,
  () => ({ totalPruned: 0, lastPrune: null }),
);
let retentionMeta: JobRetentionMeta = { totalPruned: 0, lastPrune: null };

const store = new Map<string, JobRecord>();
// 🔢 同じミリ秒に投入・終了したジョブ同士でも新しい順が決まるよう、
// 投入順の連番を内部だけで持つ（応答・保存データには出さない）。
const sequence = new Map<string, number>();
let nextSequence = 0;
const controllers = new Map<string, AbortController>();
const listeners = new Map<string, Set<Listener>>();
const pending: Array<{ job: JobRecord; runner: Runner }> = [];
const MAX_CONCURRENT = 2;
let active = 0;

function isFinished(job: JobRecord) {
  return (
    job.status === "completed" ||
    job.status === "failed" ||
    job.status === "cancelled"
  );
}
function finishedTime(job: JobRecord) {
  return job.finishedAt || job.createdAt;
}
// 🕒 終了の新しい順。時刻はミリ秒までしか無く同刻があり得るため、
// 同刻は投入時刻、最後は投入順の連番で決め、整理で古い方を残さない。
function compareFinishedDesc(a: JobRecord, b: JobRecord) {
  return (
    finishedTime(b).localeCompare(finishedTime(a)) ||
    b.createdAt.localeCompare(a.createdAt) ||
    (sequence.get(b.id) || 0) - (sequence.get(a.id) || 0)
  );
}
function emit(job: JobRecord) {
  listeners.get(job.id)?.forEach((listener) => listener(job));
}
function update(job: JobRecord, patch: Partial<JobRecord>) {
  Object.assign(job, patch);
  emit(job);
}

// 🧹 保持ポリシーの適用。終了済みだけを対象に、期間切れを先に落とし、
// 次に新しい順で件数上限に収める。実行中・待機中は上限超過でも消さない
// （消すと結果の取得もキャンセルもできなくなるため）。日時として
// 読めないレコードは期間では消さない。消した件数を返す。
function prune() {
  const finished = [...store.values()]
    .filter(isFinished)
    .sort(compareFinishedDesc);
  let removedByAge = 0;
  let kept = finished;
  if (jobRetention.retentionDays > 0) {
    const cutoff =
      Date.now() - jobRetention.retentionDays * 24 * 60 * 60 * 1000;
    kept = finished.filter((job) => {
      const finishedAt = Date.parse(finishedTime(job));
      const expired = !Number.isNaN(finishedAt) && finishedAt < cutoff;
      if (expired) removedByAge += 1;
      return !expired;
    });
  }
  let removedByCount = 0;
  if (jobRetention.maxJobs > 0 && kept.length > jobRetention.maxJobs) {
    removedByCount = kept.length - jobRetention.maxJobs;
    kept = kept.slice(0, jobRetention.maxJobs);
  }
  const keptIds = new Set(kept.map((job) => job.id));
  for (const job of finished)
    if (!keptIds.has(job.id)) {
      store.delete(job.id);
      sequence.delete(job.id);
      listeners.delete(job.id);
    }
  return { removedByAge, removedByCount, kept: kept.length };
}

// 💾 終了済みジョブの保存と整理の記録。書き込みは直列化し、失敗しても
// ジョブの実行・応答は壊さない（ベストエフォート、ログにだけ残す）。
function persist(removedByAge = 0, removedByCount = 0, kept = 0) {
  const removed = removedByAge + removedByCount;
  const finished = [...store.values()]
    .filter(isFinished)
    .sort(compareFinishedDesc);
  void historyStore
    .serialized(async () => {
      await historyStore.write(finished);
      if (removed === 0) return;
      const summary: JobPruneSummary = {
        at: new Date().toISOString(),
        removed,
        removedByAge,
        removedByCount,
        kept,
      };
      retentionMeta = {
        totalPruned: (retentionMeta.totalPruned || 0) + removed,
        lastPrune: summary,
      };
      console.info(
        `job history pruned: removed ${removed} (age ${removedByAge}, limit ${removedByCount}), kept ${kept}`,
      );
      await metaStore.write(retentionMeta);
    })
    .catch((error) => {
      console.error("job history write failed:", error);
    });
}
// 🧹 整理してから保存する。投入時・終了時・起動時の共通経路。
function pruneAndPersist() {
  const result = prune();
  persist(result.removedByAge, result.removedByCount, result.kept);
}
function snapshot(job: JobRecord) {
  const { recipe, ...publicJob } = job;
  const position =
    job.status === "queued"
      ? pending.findIndex((item) => item.job.id === job.id) + 1
      : 0;
  // 📋 レシピ本体は伏せたまま、検索・表示用の ID と名前だけを足す。
  return {
    ...publicJob,
    recipeId: recipe.id,
    recipeName: recipe.name,
    queuePosition: position || undefined,
  };
}
// ⚠️ レシピ起因の失敗と上流起因の失敗を、メッセージの接頭辞で分類する。
function classify(error: unknown): JobError {
  // ⏱️ タイムアウトは失敗として残し、手動キャンセルと区別する。
  if (error instanceof RunTimeoutError)
    return { code: "TIMEOUT", message: error.message };
  // 🚦 同時実行数の上限超過も失敗として残し、キャンセルと区別する。
  if (error instanceof RunConcurrencyLimitError)
    return { code: "CONCURRENCY_LIMIT", message: error.message };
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
      undefined,
      job.actor,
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
        message: job.cancelRequested
          ? "キャンセルされました"
          : error instanceof RunTimeoutError
            ? "タイムアウトしました"
            : error instanceof RunConcurrencyLimitError
              ? "同時実行数の上限に達しました"
              : "失敗しました",
      },
    });
  }
  controllers.delete(job.id);
  update(job, { finishedAt: new Date().toISOString() });
  // 💾 完了・失敗・キャンセルのいずれも、後から確認できるよう保存する。
  pruneAndPersist();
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
  // 💾 起動時の読み込み。保存済みの終了済みジョブを戻し、保持ポリシーを
  // 適用する。壊れた・形の違うレコードは取り込まない。読み込みの失敗で
  // サーバー自体は止めず、呼び出し側でログに残す。
  async init() {
    const [records, meta] = await Promise.all([
      historyStore.read(),
      metaStore.read().catch(() => retentionMeta),
    ]);
    retentionMeta = {
      totalPruned: meta.totalPruned || 0,
      lastPrune: meta.lastPrune ?? null,
    };
    // 💾 保存ファイルは終了の新しい順。古い順に取り込んで連番を振り、
    // 同刻でもファイル上の新しい方が新しい扱いになるようにする。
    const loaded = (Array.isArray(records) ? records : []).filter(
      (record, index, all) =>
        record &&
        typeof record.id === "string" &&
        record.recipe &&
        isFinished(record) &&
        // 🧹 同じIDが重なっていたら新しい方（先に現れる方）を残す。
        all.findIndex((other) => other?.id === record.id) === index,
    );
    for (const record of [...loaded].reverse()) {
      if (store.has(record.id)) continue;
      sequence.set(record.id, ++nextSequence);
      store.set(record.id, record);
    }
    pruneAndPersist();
  },
  enqueue(recipe: Recipe, message: string, runner: Runner, actor?: RunActor) {
    const job: JobRecord = {
      id: randomUUID(),
      recipe,
      message,
      ...(actor ? { actor } : {}),
      status: "queued",
      createdAt: new Date().toISOString(),
      progress: { percent: 0, stage: "queued", message: "実行待ちです" },
    };
    sequence.set(job.id, ++nextSequence);
    store.set(job.id, job);
    pending.push({ job, runner });
    pruneAndPersist();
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
      if (job.status === "queued") {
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
        // 💾 待機中のキャンセルも履歴に残す。
        pruneAndPersist();
      } else {
        // 💡 ⏹️ 実行中は AbortSignal で LLM 呼び出し等を実際に中断する。
        controllers.get(id)?.abort();
        emit(job);
      }
    }
    return snapshot(job);
  },
  // 📊 再実行は再実行を依頼した実行者へ帰属させる。
  retry(id: string, runner: Runner, actor?: RunActor) {
    const job = store.get(id);
    // 📋 再実行は終了済みジョブだけが対象。実行中・待機中を再投入すると
    // 同じレシピが二重に実行され、履歴も二重に残る。
    if (!job) return null;
    if (job.status === "queued" || job.status === "running") return null;
    return jobs.enqueue(job.recipe, job.message, runner, actor);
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
  // 🔎 絞り込み・集計・並び替えは job-list.ts に集約する。
  // 条件なしは従来どおり投入の新しい順で全件を返す。
  list(query: JobListQuery = {}) {
    // 🔢 投入の新しい順を入力順にし、同刻の並び替えでも安定させる。
    return searchJobs([...store.values()].reverse().map(snapshot), query);
  },
  // 🧹 現在の保持ポリシーと、整理の累計・最後の整理の記録。
  retention() {
    return {
      maxJobs: jobRetention.maxJobs,
      retentionDays: jobRetention.retentionDays,
      totalPruned: retentionMeta.totalPruned || 0,
      lastPrune: retentionMeta.lastPrune ?? null,
    };
  },
};
