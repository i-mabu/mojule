// 📜 実行履歴の保存ストア
// 保存先は RUN_HISTORY_FILE（既定: data/runs.json）。
// 保持は既定で最新 100 件まで・期間は無制限。件数上限
// （MOJULE_RUN_RETENTION_MAX）と保持日数（MOJULE_RUN_RETENTION_DAYS）は
// 環境変数で変えられ、どちらも 0 で無効化できる。整理は記録時・
// 復元時・起動時に行い、消えた件数はメタファイルとログに残す。
// 詳細には各ステップの入出力を含む。検索・集計・エクスポートは
// 同じ絞り込み条件を共有する。

import { randomUUID } from "node:crypto";
import path from "node:path";
import type { RecipeResult } from "../shared/module";
import { createJsonStore } from "./store";

const filePath =
  process.env.RUN_HISTORY_FILE || path.resolve(process.cwd(), "data/runs.json");

// 🧹 保持ポリシー。不正な値は黙って既定へ戻さず起動時に止める
// （設定ミスで履歴が消え続ける／増え続ける事態に気付けるように）。
function retentionEnv(name: string, fallback: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > max)
    throw new Error(`${name} must be an integer between 0 and ${max}`);
  return value;
}
// 📌 件数上限の上限はバックアップ復元の履歴件数上限（1000 件）にそろえる。
export const runRetention = {
  maxRuns: retentionEnv("MOJULE_RUN_RETENTION_MAX", 100, 1000),
  retentionDays: retentionEnv("MOJULE_RUN_RETENTION_DAYS", 0, 3650),
};
// 📄 一覧の既定ページ件数。保持上限を上げても応答が際限なく大きく
// ならないよう固定し、limit 指定（最大 1000 件）で広げられる。
const DEFAULT_LIST_LIMIT = 100;

// 📌 成否はレコードに持つ。status の無い旧レコードは、
// 成功した実行だけを保存していた頃のものなので success として扱う。
export type RunStatus = "success" | "failed";
export type RunRecord = {
  id: string;
  recipeId: string;
  message: string;
  createdAt: string;
  status?: RunStatus;
  error?: string;
  // 🪝 起動経路。Webhook トリガー・定期実行経由の実行だけ source と
  // 対応する ID を残し、通常実行（旧レコード含む）は付けない。
  source?: "webhook" | "schedule";
  triggerId?: string;
  scheduleId?: string;
  // 🕘 保存済みレシピの実行では、実行時点の版を残す。
  // 未保存レシピの実行と旧レコードには付けない。
  recipeVersion?: number;
  result: RecipeResult;
};

// 🔎 絞り込み条件。検証は shared/validation.ts のスキーマ側で行う。
export type RunFilter = {
  q?: string;
  recipeId?: string;
  status?: RunStatus;
  mode?: "demo" | "llm";
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

export type RecipeRunStats = {
  recipeId: string;
  total: number;
  success: number;
  failed: number;
  successRate: number;
  lastRunAt: string;
  averageDurationMs: number;
  modes: { demo: number; llm: number };
};

const store = createJsonStore<RunRecord[]>(filePath, () => []);

// 🧾 整理の記録。履歴本体とは別ファイルに、最後の整理と累計の
// 削除件数だけを残す（入力・出力などの中身は含めない）。
export type RunPruneSummary = {
  at: string;
  removed: number;
  removedByAge: number;
  removedByCount: number;
  kept: number;
};
type RunRetentionMeta = {
  totalPruned: number;
  lastPrune: RunPruneSummary | null;
};
const metaStore = createJsonStore<RunRetentionMeta>(
  `${filePath}.meta.json`,
  () => ({ totalPruned: 0, lastPrune: null }),
);

// 🧹 保持ポリシーの適用。期間切れを先に落とし、次に新しい順で
// 件数上限に収める。日時として読めない旧レコードは消さない。
function pruneRecords(records: RunRecord[], now = Date.now()) {
  const sorted = [...records].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  let removedByAge = 0;
  let kept = sorted;
  if (runRetention.retentionDays > 0) {
    const cutoff = now - runRetention.retentionDays * 24 * 60 * 60 * 1000;
    kept = sorted.filter((record) => {
      const created = Date.parse(record.createdAt);
      const expired = !Number.isNaN(created) && created < cutoff;
      if (expired) removedByAge += 1;
      return !expired;
    });
  }
  let removedByCount = 0;
  if (runRetention.maxRuns > 0 && kept.length > runRetention.maxRuns) {
    removedByCount = kept.length - runRetention.maxRuns;
    kept = kept.slice(0, runRetention.maxRuns);
  }
  return { kept, removedByAge, removedByCount };
}

// 🧾 整理で消えたことが分かるよう、メタファイルとサーバーログへ残す。
// 記録の失敗で本来の実行・復元を失敗させない（ベストエフォート）。
async function recordPrune(
  removedByAge: number,
  removedByCount: number,
  kept: number,
) {
  const removed = removedByAge + removedByCount;
  if (removed === 0) return;
  const summary: RunPruneSummary = {
    at: new Date().toISOString(),
    removed,
    removedByAge,
    removedByCount,
    kept,
  };
  console.info(
    `run history pruned: removed ${removed} (age ${removedByAge}, limit ${removedByCount}), kept ${kept}`,
  );
  try {
    const meta = await metaStore.read();
    await metaStore.write({
      totalPruned: (meta.totalPruned || 0) + removed,
      lastPrune: summary,
    });
  } catch (error) {
    console.error("run retention meta write failed:", error);
  }
}

function statusOf(record: RunRecord): RunStatus {
  return record.status === "failed" ? "failed" : "success";
}
function durationMsOf(record: RunRecord) {
  return (record.result?.steps || []).reduce(
    (sum, step) => sum + (step.durationMs || 0),
    0,
  );
}
// 🔎 キーワードは入力・レシピ ID・出力・エラー文を対象にする。
function matchesQuery(record: RunRecord, q: string) {
  const needle = q.toLowerCase();
  const output = Object.values(record.result?.output || {})
    .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
    .join(" ");
  return [record.message, record.recipeId, record.error || "", output]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}
function applyFilter(records: RunRecord[], filter: RunFilter) {
  return records
    .filter((record) => !filter.recipeId || record.recipeId === filter.recipeId)
    .filter((record) => !filter.status || statusOf(record) === filter.status)
    .filter((record) => !filter.mode || record.result?.mode === filter.mode)
    .filter((record) => !filter.from || record.createdAt >= filter.from)
    .filter((record) => !filter.to || record.createdAt <= filter.to)
    .filter((record) => !filter.q || matchesQuery(record, filter.q))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((record) => ({ ...record, status: statusOf(record) }));
}

// 🧹 現在の保持ポリシーと、整理の累計・最後の整理の記録。
async function retentionInfo() {
  let meta: RunRetentionMeta = { totalPruned: 0, lastPrune: null };
  try {
    meta = await metaStore.read();
  } catch {
    // 🧾 メタが読めなくても履歴の閲覧自体は止めない。
  }
  return {
    maxRuns: runRetention.maxRuns,
    retentionDays: runRetention.retentionDays,
    totalPruned: meta.totalPruned || 0,
    lastPrune: meta.lastPrune ?? null,
  };
}

export const runs = {
  list: async (filter: RunFilter = {}) => {
    const filtered = applyFilter(await store.read(), filter);
    const offset = filter.offset || 0;
    const limit = filter.limit || DEFAULT_LIST_LIMIT;
    return {
      runs: filtered.slice(offset, offset + limit),
      total: filtered.length,
      limit,
      offset,
      // 🧹 現在の保持ポリシーと整理の記録。画面表示にも使う。
      retention: await retentionInfo(),
    };
  },
  // 📤 エクスポートはページングせず、絞り込みに一致する全件を返す。
  export: async (filter: RunFilter = {}) =>
    applyFilter(await store.read(), filter),
  // 📊 レシピ単位の集計。絞り込み条件を反映したうえで数える。
  stats: async (filter: RunFilter = {}) => {
    const filtered = applyFilter(await store.read(), filter);
    const byRecipe = new Map<string, RecipeRunStats & { duration: number }>();
    for (const record of filtered) {
      const entry =
        byRecipe.get(record.recipeId) ||
        {
          recipeId: record.recipeId,
          total: 0,
          success: 0,
          failed: 0,
          successRate: 0,
          lastRunAt: record.createdAt,
          averageDurationMs: 0,
          modes: { demo: 0, llm: 0 },
          duration: 0,
        };
      entry.total += 1;
      entry[record.status] += 1;
      if (record.result?.mode === "llm") entry.modes.llm += 1;
      else entry.modes.demo += 1;
      entry.duration += durationMsOf(record);
      if (record.createdAt > entry.lastRunAt)
        entry.lastRunAt = record.createdAt;
      byRecipe.set(record.recipeId, entry);
    }
    const stats = [...byRecipe.values()]
      .map(({ duration, ...entry }) => ({
        ...entry,
        successRate: entry.total ? entry.success / entry.total : 0,
        averageDurationMs: entry.total
          ? Math.round(duration / entry.total)
          : 0,
      }))
      .sort((a, b) => b.total - a.total || a.recipeId.localeCompare(b.recipeId));
    return {
      stats,
      totals: {
        total: filtered.length,
        success: filtered.filter((r) => r.status === "success").length,
        failed: filtered.filter((r) => r.status === "failed").length,
      },
    };
  },
  get: async (id: string) => {
    const record = (await store.read()).find((item) => item.id === id);
    return record ? { ...record, status: statusOf(record) } : null;
  },
  create: (
    recipeId: string,
    message: string,
    result: RecipeResult,
    outcome: {
      status?: RunStatus;
      error?: string;
      source?: "webhook" | "schedule";
      triggerId?: string;
      scheduleId?: string;
      recipeVersion?: number;
    } = {},
  ) =>
    store.serialized(async () => {
      const records = await store.read();
      const record: RunRecord = {
        id: randomUUID(),
        recipeId,
        message,
        createdAt: new Date().toISOString(),
        status: outcome.status || "success",
        ...(outcome.error ? { error: outcome.error } : {}),
        ...(outcome.source ? { source: outcome.source } : {}),
        ...(outcome.triggerId ? { triggerId: outcome.triggerId } : {}),
        ...(outcome.scheduleId ? { scheduleId: outcome.scheduleId } : {}),
        ...(outcome.recipeVersion
          ? { recipeVersion: outcome.recipeVersion }
          : {}),
        result,
      };
      const pruned = pruneRecords([record, ...records]);
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      return record;
    }),
  // 💾 バックアップ復元用の一括取り込み。検証済みレコードだけを受け取り、
  // 保持ポリシー（件数・期間）は通常の記録と同じく守る。
  importMany: (
    records: RunRecord[],
    mode: "skip" | "overwrite",
  ): Promise<{ imported: number; overwritten: number; skipped: number }> =>
    store.serialized(async () => {
      const all = await store.read();
      const byId = new Map(all.map((item) => [item.id, item]));
      let imported = 0;
      let overwritten = 0;
      let skipped = 0;
      for (const record of records) {
        if (byId.has(record.id)) {
          if (mode === "skip") {
            skipped += 1;
            continue;
          }
          overwritten += 1;
        } else imported += 1;
        byId.set(record.id, { ...record, status: statusOf(record) });
      }
      const pruned = pruneRecords([...byId.values()]);
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      return { imported, overwritten, skipped };
    }),
  retention: retentionInfo,
  // 🧹 起動時の整理。ポリシーを変えて再起動した場合や、停止中に
  // 期間切れになった分を、次回の実行を待たずに片付ける。
  prune: (): Promise<RunPruneSummary | null> =>
    store.serialized(async () => {
      const records = await store.read();
      const pruned = pruneRecords(records);
      const removed = pruned.removedByAge + pruned.removedByCount;
      if (removed === 0) return null;
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      const meta = await metaStore.read().catch(() => null);
      return meta?.lastPrune ?? null;
    }),
};

// 📤 CSV 変換。表計算ソフトの数式として解釈されないよう、
// 先頭が = + - @ やタブのセルにはシングルクォートを付ける。
function csvCell(value: unknown) {
  let text =
    value === null || value === undefined
      ? ""
      : typeof value === "string"
        ? value
        : JSON.stringify(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function runsToCsv(records: RunRecord[]) {
  const header = [
    "id",
    "createdAt",
    "recipeId",
    "recipeVersion",
    "status",
    "mode",
    "message",
    "output",
    "error",
    "durationMs",
    "steps",
    "source",
  ];
  const rows = records.map((record) =>
    [
      record.id,
      record.createdAt,
      record.recipeId,
      record.recipeVersion ?? "",
      statusOf(record),
      record.result?.mode || "",
      record.message,
      record.result?.output?.markdown ?? record.result?.output ?? "",
      record.error || "",
      durationMsOf(record),
      record.result?.steps?.length || 0,
      record.source || "",
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}
