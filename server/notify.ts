// 🔔 実行結果の Webhook 通知
// 既定は無効（外部接続なし）。MOJULE_NOTIFY_WEBHOOK_URL を
// 明示した場合だけ、実行の成否を JSON で POST する。
// 対象は既定で失敗のみ。MOJULE_NOTIFY_EVENTS=all で成功も送る。
// 送信はベストエフォートで、失敗しても実行結果や応答は壊さない。
// 本文に入力メッセージ・出力・秘密情報は含めない。

import { createHmac } from "node:crypto";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { resolvePublicAddresses } from "./fetch";
import type { RunRecord } from "./runs";

// 📌 通知先 URL。設定ミス（不正な URL・認証情報入り・http/https 以外）は
// 黙って無効化せず起動時に止め、届かないまま気づけない状態を防ぐ。
function parseNotifyUrl(raw: string | undefined): URL | null {
  if (!raw?.trim()) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("MOJULE_NOTIFY_WEBHOOK_URL must be a valid URL");
  }
  if (!["http:", "https:"].includes(url.protocol))
    throw new Error("MOJULE_NOTIFY_WEBHOOK_URL must use http or https");
  if (url.username || url.password)
    throw new Error("MOJULE_NOTIFY_WEBHOOK_URL must not contain credentials");
  return url;
}

const notifyUrl = parseNotifyUrl(process.env.MOJULE_NOTIFY_WEBHOOK_URL);

// 📌 通知対象。failed（既定）は失敗のみ、all は成功も含む。
const notifyEventsRaw = process.env.MOJULE_NOTIFY_EVENTS || "failed";
if (!["failed", "all"].includes(notifyEventsRaw))
  throw new Error("MOJULE_NOTIFY_EVENTS must be failed or all");
export const notifyEvents = notifyEventsRaw as "failed" | "all";

// ⚠️ プライベートアドレスと非標準ポートの許可は開発・テスト専用。
// 本番で有効化すると SSRF 対策が大きく弱まるため、既定は無効。
const allowPrivate = process.env.MOJULE_NOTIFY_ALLOW_PRIVATE === "true";

function boundedEnv(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return value;
}

const timeoutMs = boundedEnv("MOJULE_NOTIFY_TIMEOUT_MS", 10_000, 1000, 30_000);
// 🔐 署名用シークレット（任意）。設定時は本文の HMAC-SHA256 を
// x-mojule-signature ヘッダーへ付け、受信側で改ざんを検証できる。
const webhookSecret = process.env.MOJULE_NOTIFY_WEBHOOK_SECRET || "";

// 💚 ヘルスチェック表示用。通知先 URL 自体は出さない。
export const notifyEnabled = notifyUrl !== null;

// 📨 通知本文。入力・出力は含めず、履歴で追える識別子と成否だけを送る。
export type RunNotification = {
  event: "run.failed" | "run.succeeded";
  runId: string;
  recipeId: string;
  recipeVersion?: number;
  status: "success" | "failed";
  source: "manual" | "webhook" | "schedule";
  triggerId?: string;
  scheduleId?: string;
  mode: "demo" | "llm";
  error?: string;
  // ⏱️ タイムアウト失敗の識別（通常の失敗には付かない）。
  errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  createdAt: string;
};

function buildNotification(record: RunRecord): RunNotification {
  const status = record.status === "failed" ? "failed" : "success";
  return {
    event: status === "failed" ? "run.failed" : "run.succeeded",
    runId: record.id,
    recipeId: record.recipeId,
    ...(record.recipeVersion ? { recipeVersion: record.recipeVersion } : {}),
    status,
    source: record.source || "manual",
    ...(record.triggerId ? { triggerId: record.triggerId } : {}),
    ...(record.scheduleId ? { scheduleId: record.scheduleId } : {}),
    mode: record.result?.mode === "llm" ? "llm" : "demo",
    // 💡 エラー文は先頭 500 文字まで。秘密情報は含めない前提の文面だが、
    // 長大な文面で通知先を圧迫しないよう切り詰める。
    ...(record.error ? { error: record.error.slice(0, 500) } : {}),
    ...(record.errorCode ? { errorCode: record.errorCode } : {}),
    createdAt: record.createdAt,
  };
}

// 📤 1 回分の POST。接続先は検証済みアドレスに固定し、
// Host ヘッダーと TLS の SNI / 証明書検証は元のホスト名で行う。
// リダイレクトは追わない（3xx は送信失敗として扱う）。
async function postNotification(
  url: URL,
  body: string,
  event: string,
): Promise<void> {
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  // 🔒 標準ポート以外は、開発・テスト用の明示許可がある場合だけ通す。
  const defaultPort = url.protocol === "https:" ? "443" : "80";
  if (url.port && url.port !== defaultPort && !allowPrivate)
    throw new Error("通知先ポートが許可されていません");
  const addresses = await resolvePublicAddresses(hostname, {
    allowPrivate,
    subject: "通知先",
  });
  const isHttps = url.protocol === "https:";
  const transport = isHttps ? https : http;
  await new Promise<void>((resolve, reject) => {
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port ? Number(url.port) : isHttps ? 443 : 80,
        path: `${url.pathname}${url.search}`,
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body),
          "user-agent": "mojuleagent run-notification",
          "x-mojule-event": event,
          ...(webhookSecret
            ? {
                "x-mojule-signature": `sha256=${createHmac(
                  "sha256",
                  webhookSecret,
                )
                  .update(body)
                  .digest("hex")}`,
              }
            : {}),
        },
        // 🔒 検証済みアドレスだけを返し、再解決によるすり替えを防ぐ。
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, addresses);
          else callback(null, addresses[0].address, addresses[0].family);
        },
        servername: isHttps && !isIP(url.hostname) ? url.hostname : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      },
      (response) => {
        const status = response.statusCode ?? 0;
        // 📥 応答本文は読まずに捨てる（内容をログや履歴へ残さない）。
        response.resume();
        if (status >= 200 && status < 300) resolve();
        else reject(new Error(`通知先が HTTP ${status} を返しました`));
      },
    );
    request.on("error", () => reject(new Error("通知の送信に失敗しました")));
    request.end(body);
  });
}

// 🔔 実行記録を通知する。無効時・対象外の成否では何もしない。
// 送信失敗は握りつぶしてログにだけ残し、呼び出し側へは投げない。
export async function notifyRun(record: RunRecord): Promise<void> {
  if (!notifyUrl) return;
  const notification = buildNotification(record);
  if (notifyEvents === "failed" && notification.status !== "failed") return;
  try {
    await postNotification(
      notifyUrl,
      JSON.stringify(notification),
      notification.event,
    );
  } catch (error) {
    // 💡 URL のクエリやシークレットはログへ出さない。
    console.error(
      `実行通知の送信に失敗しました（${notification.event}）: ${
        error instanceof Error ? error.message : "不明なエラー"
      }`,
    );
  }
}
