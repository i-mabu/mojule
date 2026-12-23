// 🤖 LLM アダプター
// OpenAI 互換 API への接続と、キー未設定時のローカルデモ応答を切り替える。
// 接続は明示的なオプトイン（MOJULE_LLM_ENABLED=true）に限る。
// キーが環境にあるだけでは外部へ送信しない。
// 主モデルが失敗したら、設定された予備モデル／予備接続先へ順に切り替える。

import "dotenv/config";

// 📌 接続先 1 件分。API キーはここから外へ出さない。
type LlmTarget = { baseUrl: string; apiKey: string; model: string };

const optedIn = process.env.MOJULE_LLM_ENABLED === "true";
const apiKey = optedIn ? process.env.OPENAI_API_KEY || "" : "";

// 🔎 ベース URL は起動時に検証し、http/https 以外を早期に弾く。
function normalizeBaseUrl(value: string, envName: string): string {
  const trimmed = value.replace(/\/$/, "");
  const parsed = new URL(trimmed);
  if (!["http:", "https:"].includes(parsed.protocol))
    throw new Error(`${envName} must use http or https`);
  return trimmed;
}

const baseUrl = normalizeBaseUrl(
  process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  "OPENAI_BASE_URL",
);
const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

// 🛟 予備の接続先を組み立てる。同じ接続先・同じモデルの重複は除く。
function buildTargets(): LlmTarget[] {
  if (!apiKey) return [];
  const targets: LlmTarget[] = [{ baseUrl, apiKey, model }];
  // 💡 同じ接続先の予備モデル（カンマ区切り）。
  for (const fallbackModel of (process.env.MOJULE_LLM_FALLBACK_MODELS || "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)) {
    targets.push({ baseUrl, apiKey, model: fallbackModel });
  }
  // 💡 別プロバイダへの切り替え用。キー・モデル未指定時は主設定を引き継ぐ。
  const fallbackBaseUrl = process.env.MOJULE_LLM_FALLBACK_BASE_URL;
  if (fallbackBaseUrl) {
    targets.push({
      baseUrl: normalizeBaseUrl(
        fallbackBaseUrl,
        "MOJULE_LLM_FALLBACK_BASE_URL",
      ),
      apiKey: optedIn
        ? process.env.MOJULE_LLM_FALLBACK_API_KEY || apiKey
        : "",
      model: process.env.MOJULE_LLM_FALLBACK_MODEL || model,
    });
  }
  const seen = new Set<string>();
  return targets.filter((target) => {
    const key = `${target.baseUrl}\n${target.model}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const targets = buildTargets();

// 📌 実際に LLM へ接続できるかどうかは「オプトイン済みかつキーあり」で決まる。
// ヘルスチェックの表示はこちらを使う（フラグだけでは誤表示になる）。
export const llmEnabled = targets.length > 0;
// 🏷️ ヘルスチェック表示用。モデル名は秘密ではないが、キーは出さない。
export const llmModel = llmEnabled ? model : null;
export const llmFallbackCount = Math.max(0, targets.length - 1);

// 📤 接続先 1 件への問い合わせ。失敗は例外で知らせる（応答本文は含めない）。
async function requestAnswer(
  target: LlmTarget,
  message: string,
  signal?: AbortSignal,
): Promise<string> {
  // 💡 ⏱️ 30 秒の上限と、呼び出し側（ジョブのキャンセル等）の中断シグナルを併用する。
  const signals = [AbortSignal.timeout(30_000)];
  if (signal) signals.push(signal);
  const response = await fetch(`${target.baseUrl}/chat/completions`, {
    signal: AbortSignal.any(signals),
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${target.apiKey}`,
    },
    body: JSON.stringify({
      model: target.model,
      messages: [
        { role: "system", content: "明確で役立つ日本語で回答してください。" },
        { role: "user", content: message },
      ],
    }),
  });
  if (!response.ok) throw new Error(`LLM request failed: ${response.status}`);
  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLMから空の回答が返りました");
  return content;
}

export async function answer(
  message: string,
  signal?: AbortSignal,
): Promise<{
  answer: string;
  mode: "demo" | "llm";
  model: string | null;
  fallback: boolean;
  attempts: number;
}> {
  if (!targets.length)
    return {
      mode: "demo",
      model: null,
      fallback: false,
      attempts: 0,
      answer: `デモモードです。MOJULE_LLM_ENABLED=trueとOPENAI_API_KEYを設定するとLLMへ接続します。\n\n入力：${message}`,
    };
  let lastError: Error | undefined;
  for (const [index, target] of targets.entries()) {
    try {
      const content = await requestAnswer(target, message, signal);
      return {
        mode: "llm",
        answer: content,
        model: target.model,
        fallback: index > 0,
        attempts: index + 1,
      };
    } catch (error) {
      // 🛑 呼び出し側のキャンセルは失敗ではないので、予備へ切り替えずそのまま返す。
      if (signal?.aborted) throw error;
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  // 🚨 全接続先が失敗。キーや応答本文は含めず、試行数と最後の状態だけ知らせる。
  throw new Error(
    `LLMへの接続に失敗しました（${targets.length}件の接続先を試行）: ${lastError?.message || "不明なエラー"}`,
  );
}
