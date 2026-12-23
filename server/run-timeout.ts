// ⏱️ レシピ実行のタイムアウト
// 優先順位はレシピ個別指定（timeoutMs）＞ 環境変数の既定
// （MOJULE_RUN_TIMEOUT_MS）＞ 無制限。どちらも 0 は無制限で、
// レシピ側の 0 は環境変数の既定を打ち消す明示指定として扱う。
// 未指定・未設定では従来どおり全体の上限は無い（LLM・外部取得
// それぞれの個別タイムアウトだけが効く）。

// 📌 設定できる範囲。レシピ側の検証（shared/validation.ts）とそろえる。
export const RUN_TIMEOUT_MIN_MS = 100;
export const RUN_TIMEOUT_MAX_MS = 3_600_000;

// ⚠️ 不正な環境変数は黙って無制限へ戻さず起動時に止める
// （保持ポリシー等の既存設定と同じ流儀）。
function timeoutEnv(): number {
  const raw = process.env.MOJULE_RUN_TIMEOUT_MS;
  if (raw === undefined || raw.trim() === "") return 0;
  const value = Number(raw);
  if (
    !Number.isInteger(value) ||
    (value !== 0 &&
      (value < RUN_TIMEOUT_MIN_MS || value > RUN_TIMEOUT_MAX_MS))
  )
    throw new Error(
      `MOJULE_RUN_TIMEOUT_MS must be 0 or an integer between ${RUN_TIMEOUT_MIN_MS} and ${RUN_TIMEOUT_MAX_MS}`,
    );
  return value;
}

// 💚 ヘルスチェック表示用のサーバー既定（0 は無制限）。
export const runTimeoutDefaultMs = timeoutEnv();

// ⏱️ 実際に適用するタイムアウト。レシピ指定があればそれを、
// 無ければサーバー既定を使う。
export function effectiveRunTimeoutMs(recipeTimeoutMs?: number): number {
  return recipeTimeoutMs !== undefined
    ? recipeTimeoutMs
    : runTimeoutDefaultMs;
}

// ⏱️ タイムアウトによる中断。手動キャンセルと区別できるよう
// 専用の型とコードを持ち、履歴・ジョブ・通知・HTTP 応答で使う。
export class RunTimeoutError extends Error {
  readonly code = "TIMEOUT" as const;
  constructor(readonly timeoutMs: number) {
    super(`実行がタイムアウトしました（${timeoutMs} ミリ秒）`);
    this.name = "RunTimeoutError";
  }
}

// ▶️ タイムアウトと外部キャンセル（ジョブのキャンセル等）を
// 1 つの AbortSignal にまとめて実行する。期限を過ぎたら信号で
// LLM・外部取得などの待ちを中断し、信号を見ない処理が残って
// いても結果は待たずにタイムアウトとして返す（遅れて終わった
// 結果は捨てる）。手動キャンセルはそのまま伝播し、従来どおり
// 履歴には残らない扱いを呼び出し側で続ける。
export async function executeWithRunTimeout<T>(
  timeoutMs: number,
  externalSignal: AbortSignal | undefined,
  run: (signal: AbortSignal | undefined) => Promise<T>,
): Promise<T> {
  if (timeoutMs <= 0) return run(externalSignal);
  const controller = new AbortController();
  const timeoutError = new RunTimeoutError(timeoutMs);
  const forwardAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal?.aborted) forwardAbort();
  else
    externalSignal?.addEventListener("abort", forwardAbort, { once: true });
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort(timeoutError);
      reject(timeoutError);
    }, timeoutMs);
    // ⏳ タイマーだけでプロセスを生かし続けない。
    timer.unref?.();
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
    externalSignal?.removeEventListener("abort", forwardAbort);
  }
}
