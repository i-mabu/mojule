// 🚦 レシピ実行の同時実行数の上限
// 同期・ジョブ・Webhook・定期実行の全経路を共通経路で数え、
// 既定で同時に 4 件まで実行する。超過分は FIFO で待機し
// （既定 20 件まで）、待機枠も埋まっていたら拒否する。
// MOJULE_RUN_CONCURRENCY=0 で上限自体を無効化でき、
// MOJULE_RUN_QUEUE_MAX=0 では待たずに即拒否する。
// 待機中は実行タイムアウトを数え始めない（枠を取ってから数える）。
// 手動キャンセルは待機中でも効き、枠を消費しない。

// 📌 設定できる範囲。不正な値は黙って既定へ戻さず起動時に止める
// （タイムアウト・保持ポリシー等の既存設定と同じ流儀）。
function concurrencyEnv(name: string, fallback: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > max)
    throw new Error(`${name} must be an integer between 0 and ${max}`);
  return value;
}
export const runConcurrencyLimit = concurrencyEnv(
  "MOJULE_RUN_CONCURRENCY",
  4,
  100,
);
export const runQueueMax = concurrencyEnv("MOJULE_RUN_QUEUE_MAX", 20, 1000);

// 🚦 待機枠まで埋まっていて実行を受け付けられなかった。
// 同期実行では 429、ジョブでは failed、履歴では失敗として残す。
export class RunConcurrencyLimitError extends Error {
  readonly code = "CONCURRENCY_LIMIT" as const;
  constructor(
    readonly limit: number,
    readonly queueMax: number,
  ) {
    super(
      `同時実行数の上限に達しています（同時 ${limit} 件・待機 ${queueMax} 件まで）`,
    );
    this.name = "RunConcurrencyLimitError";
  }
}

type Waiter = {
  resolve: () => void;
  reject: (error: unknown) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
};
let active = 0;
const waiters: Waiter[] = [];

// 💚 ヘルスチェック表示用の現在の実行・待機数。
export function runConcurrencyStatus() {
  return {
    limit: runConcurrencyLimit,
    queueMax: runQueueMax,
    active,
    queued: waiters.length,
  };
}

function grantNext() {
  while (
    runConcurrencyLimit > 0 &&
    active < runConcurrencyLimit &&
    waiters.length
  ) {
    const waiter = waiters.shift()!;
    if (waiter.signal && waiter.onAbort)
      waiter.signal.removeEventListener("abort", waiter.onAbort);
    if (waiter.signal?.aborted) {
      waiter.reject(waiter.signal.reason ?? new Error("Job cancelled"));
      continue;
    }
    active += 1;
    waiter.resolve();
  }
}

// ▶️ 枠を取ってから実行し、終わったら次の待機者へ渡す。
// onWait は待機に入ったときだけ呼ばれ、ジョブ進捗の表示に使う。
export async function executeWithRunConcurrency<T>(
  signal: AbortSignal | undefined,
  onWait: (() => void) | undefined,
  run: () => Promise<T>,
): Promise<T> {
  if (runConcurrencyLimit <= 0) return run();
  if (signal?.aborted) throw signal.reason ?? new Error("Job cancelled");
  if (active < runConcurrencyLimit && waiters.length === 0) {
    active += 1;
  } else {
    if (waiters.length >= runQueueMax)
      throw new RunConcurrencyLimitError(runConcurrencyLimit, runQueueMax);
    onWait?.();
    await new Promise<void>((resolve, reject) => {
      const waiter: Waiter = { resolve, reject, signal };
      if (signal) {
        waiter.onAbort = () => {
          const index = waiters.indexOf(waiter);
          if (index >= 0) waiters.splice(index, 1);
          reject(signal.reason ?? new Error("Job cancelled"));
        };
        signal.addEventListener("abort", waiter.onAbort, { once: true });
      }
      waiters.push(waiter);
    });
  }
  try {
    return await run();
  } finally {
    active -= 1;
    grantNext();
  }
}
