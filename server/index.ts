// 🚀 API サーバー
// Express アプリの組み立てと全ルートの定義。
// 認証・RBAC・入力検証・レート制限はすべてここを信頼境界とし、
// UI 側の制御には依存しない。
// エラー応答は { error: { code, message }, requestId } の封筒で統一する。

import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import helmet from "helmet";
import { z } from "zod";
import { createServer } from "node:http";
import path from "node:path";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import {
  defaultRecipe,
  executeRecipe,
  searchModules,
  validateRecipe,
} from "./modules";
import {
  marketplaceExternalEnabled,
  searchMarketplace,
} from "./marketplace";
import {
  acceptInvitationSchema,
  auditQuerySchema,
  apiKeyListQuerySchema,
  apiKeySchema,
  backupRestoreQuerySchema,
  invitationListQuerySchema,
  invitationSchema,
  jobListQuerySchema,
  loginSchema,
  marketplaceListQuerySchema,
  memberListQuerySchema,
  moduleListQuerySchema,
  passwordChangeSchema,
  recipeDuplicateSchema,
  recipeIdSchema,
  recipeListQuerySchema,
  recipePinSchema,
  recipeSaveSchema,
  recipeVersionSchema,
  registerSchema,
  roleUpdateSchema,
  runExportQuerySchema,
  runQuerySchema,
  runRequestSchema,
  scheduleCreateSchema,
  scheduleListQuerySchema,
  sessionIdSchema,
  scheduleUpdateSchema,
  totpConfirmSchema,
  totpEnableSchema,
  totpSetupSchema,
  triggerCreateSchema,
  usageQuerySchema,
  versionListQuerySchema,
  webhookListQuerySchema,
} from "../shared/validation";
import type { Recipe } from "../shared/module";
import { recipes } from "./recipes";
import { triggers } from "./triggers";
import {
  schedules,
  startScheduleRunner,
  stopScheduleRunner,
} from "./schedules";
import { runRetention, runs, runsToCsv, type RunActor } from "./runs";
import { jobRetention, jobs, type JobProgress, type JobRecord } from "./jobs";
import {
  auth,
  loginLockout,
  LoginLockedError,
  TotpRequiredError,
  sessionTtlDays,
  type ApiKeyScope,
  type User,
} from "./auth";
import { openapiDocument } from "./openapi";
import { searchMembers } from "./members";
import { searchApiKeys } from "./api-keys";
import { searchInvitations } from "./invitations";
import { searchSchedules } from "./schedule-list";
import { searchWebhooks } from "./webhook-list";
import { searchVersions } from "./version-list";
import { llmEnabled, llmFallbackCount, llmModel } from "./llm";
import { mailEnabled, sendInvitationMail } from "./mail";
import { fetchAllowedHostCount, fetchEnabled } from "./fetch";
import { notifyEnabled, notifyEvents, notifyRun } from "./notify";
import {
  effectiveRunTimeoutMs,
  executeWithRunTimeout,
  RunTimeoutError,
  runTimeoutDefaultMs,
} from "./run-timeout";
import {
  executeWithRunConcurrency,
  RunConcurrencyLimitError,
  runConcurrencyStatus,
} from "./run-concurrency";
import { audit, type AuditAction } from "./audit";
import {
  BACKUP_MAX_BYTES,
  createRecipeExport,
  createWorkspaceBackup,
  importRecipeExport,
  restoreWorkspaceBackup,
} from "./backup";

const app = express();
const server = createServer(app);
const port = Number(process.env.PORT || 3000);
const version = process.env.npm_package_version || "2.50.0";
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT must be an integer between 1 and 65535");

// 📌 ⏱️ レート制限（IP 単位と API キー単位・どちらも 1 分窓）
// IP 単位は従来どおり実行系 60 回/分・認証系 20 回/分。API キー単位は
// 発行時に上限を指定したキーだけへ、IP 制限に加えて適用する
// （送信元を分散させてもキー単位の上限は効く）。窓は固定 1 分で、
// カウントはメモリ内だけに持つ（再起動でリセットされる）。
const RATE_LIMIT = 60;
const AUTH_RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const requestCounts = new Map<string, { count: number; resetAt: number }>();
const authCounts = new Map<string, { count: number; resetAt: number }>();
const apiKeyCounts = new Map<string, { count: number; resetAt: number }>();
// 🧹 期限切れバケットは定期的に掃除する（放置すると IP やキーの
// 種類だけマップが育つ）。
const rateLimitSweep = setInterval(() => {
  const now = Date.now();
  for (const store of [requestCounts, authCounts, apiKeyCounts])
    for (const [key, bucket] of store)
      if (bucket.resetAt <= now) store.delete(key);
}, RATE_WINDOW_MS);
rateLimitSweep.unref?.();

function consumeLimit(
  store: Map<string, { count: number; resetAt: number }>,
  key: string,
) {
  const now = Date.now();
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now)
    store.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
  else bucket.count += 1;
  return store.get(key)!;
}
// ⏳ 窓が切り替わるまでの秒数（最低 1 秒）。429 の Retry-After と
// retryAfterSeconds で共通に使う。
function retryAfterSeconds(resetAt: number) {
  return Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
}

function rateLimit(req: Request, res: Response, next: NextFunction) {
  const bucket = consumeLimit(requestCounts, req.ip || "unknown");
  res.setHeader("x-ratelimit-limit", RATE_LIMIT);
  res.setHeader(
    "x-ratelimit-remaining",
    Math.max(0, RATE_LIMIT - bucket.count),
  );
  if (bucket.count > RATE_LIMIT) {
    const retryAfter = retryAfterSeconds(bucket.resetAt);
    res.setHeader("retry-after", retryAfter);
    return res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "リクエストが多すぎます。しばらく待ってください。",
        retryAfterSeconds: retryAfter,
      },
      requestId: res.locals.requestId,
    });
  }
  next();
}

// 🔐 認証の試行（登録・ログイン・招待受諾）は総当たり対策として、
// 通常 API より厳しい専用枠で制限する。
function authRateLimit(req: Request, res: Response, next: NextFunction) {
  const bucket = consumeLimit(authCounts, req.ip || "unknown");
  if (bucket.count > AUTH_RATE_LIMIT) {
    const retryAfter = retryAfterSeconds(bucket.resetAt);
    res.setHeader("retry-after", retryAfter);
    return res.status(429).json({
      error: {
        code: "RATE_LIMITED",
        message: "試行回数が多すぎます。しばらく待ってください。",
        retryAfterSeconds: retryAfter,
      },
      requestId: res.locals.requestId,
    });
  }
  next();
}

// 🧱 共通ミドルウェア
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use((_req, res, next) => {
  const requestId = randomUUID();
  res.setHeader("x-request-id", requestId);
  res.locals.requestId = requestId;
  next();
});
// 📦 バックアップ復元だけ上限を広げる（版履歴・履歴込みで 1MB を超えうる）。
// それ以外の API は従来どおり 1MB に抑える。
const jsonBody = express.json({ limit: "1mb", strict: true });
const backupJsonBody = express.json({
  limit: BACKUP_MAX_BYTES,
  strict: true,
});
app.use((req, res, next) =>
  req.path === "/api/workspace/restore"
    ? backupJsonBody(req, res, next)
    : jsonBody(req, res, next),
);

// 🍪 セッション Cookie と Bearer API キーの両方からユーザーを解決する。
function sessionCookieValue(req: Request) {
  return req.headers.cookie
    ?.split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith("mojule_session="))
    ?.slice("mojule_session=".length);
}
app.use(async (req, res, next) => {
  try {
    const bearer = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice("Bearer ".length).trim()
      : undefined;
    const principal = await auth.principalFromApiKey(bearer);
    if (principal) {
      res.locals.user = principal.user;
      res.locals.apiKey = principal.apiKey;
    } else {
      res.locals.user = await auth.userFromToken(sessionCookieValue(req));
    }
    next();
  } catch (error) {
    next(error);
  }
});

// 🔑 API キーのスコープ判定はここで一元化する。キーで認証した
// リクエストだけが対象で、セッション認証と未認証（AUTH_REQUIRED=false
// のローカル運用）は従来どおり。ロール判定とは独立に、両方を通る
// 必要がある。分類に無い /api 配下は安全側に倒して admin を要求する。
function requiredApiKeyScope(
  method: string,
  pathname: string,
): ApiKeyScope | null {
  if (!pathname.startsWith("/api/")) return null;
  // 💚 公開情報と、キー自体の確認・別資格情報（セッション発行や
  // Webhook トリガー）で認可する経路はスコープ対象外。
  if (
    pathname === "/api/health" ||
    pathname === "/api/openapi.json" ||
    pathname === "/api/docs" ||
    pathname === "/api/auth/me" ||
    pathname.startsWith("/api/auth/") ||
    /^\/api\/webhooks\/[^/]+\/run$/.test(pathname)
  )
    return null;
  const read = method === "GET" || method === "HEAD";
  // 🛡️ ワークスペース管理（メンバー・招待・キー・監査・バックアップ）と
  // 資格情報の発行（Webhook トリガー）は admin。
  if (
    pathname.startsWith("/api/workspace/") &&
    pathname !== "/api/workspace"
  )
    return "admin";
  if (/^\/api\/recipes\/[^/]+\/triggers(\/|$)/.test(pathname))
    return read ? "read" : "admin";
  // ▶️ 実行系は run。検証だけは状態を変えないため read。
  if (
    pathname === "/api/run" ||
    pathname === "/api/ask" ||
    (pathname === "/api/jobs" && !read) ||
    /^\/api\/jobs\/[^/]+\/(cancel|retry)$/.test(pathname) ||
    /^\/api\/recipes\/[^/]+\/run$/.test(pathname)
  )
    return "run";
  if (pathname === "/api/recipes/validate") return "read";
  if (read) return "read";
  // ✏️ レシピ・スケジュールの作成・変更・削除は write。
  if (
    pathname === "/api/recipes" ||
    pathname.startsWith("/api/recipes/")
  )
    return "write";
  return "admin";
}
app.use((req, res, next) => {
  const apiKey = res.locals.apiKey as
    | { scopes: ApiKeyScope[] }
    | undefined;
  if (!apiKey) return next();
  const required = requiredApiKeyScope(req.method, req.path);
  if (!required || apiKey.scopes.includes(required)) return next();
  res.status(403).json({
    error: {
      code: "API_KEY_SCOPE_FORBIDDEN",
      message: "このAPIキーには必要なスコープがありません。",
      requiredScope: required,
      scopes: apiKey.scopes,
    },
    requestId: res.locals.requestId,
  });
});

// ⏱️ API キー単位のレート制限もここで一元化する。発行時に上限を
// 指定したキーで認証したリクエストだけが対象で、スコープ判定を
// 通ったものだけを数える（403 で枠を消費しない）。公開情報・認証
// 経路・Webhook トリガー実行はスコープ判定と同じく対象外とし、
// キーの確認（/api/auth/me）や health で枠を使い切らないようにする。
// IP 単位制限とは独立で、両方を通る必要がある。
app.use((req, res, next) => {
  const apiKey = res.locals.apiKey as
    | { id: string; rateLimitPerMinute: number | null }
    | undefined;
  const limit = apiKey?.rateLimitPerMinute;
  if (!apiKey || !limit) return next();
  if (
    !req.path.startsWith("/api/") ||
    req.path === "/api/health" ||
    req.path === "/api/openapi.json" ||
    req.path === "/api/docs" ||
    req.path.startsWith("/api/auth/") ||
    /^\/api\/webhooks\/[^/]+\/run$/.test(req.path)
  )
    return next();
  const bucket = consumeLimit(apiKeyCounts, apiKey.id);
  res.setHeader("x-apikey-ratelimit-limit", limit);
  res.setHeader(
    "x-apikey-ratelimit-remaining",
    Math.max(0, limit - bucket.count),
  );
  res.setHeader(
    "x-apikey-ratelimit-reset",
    Math.ceil(bucket.resetAt / 1000),
  );
  if (bucket.count > limit) {
    const retryAfter = retryAfterSeconds(bucket.resetAt);
    res.setHeader("retry-after", retryAfter);
    return res.status(429).json({
      error: {
        code: "API_KEY_RATE_LIMITED",
        message:
          "このAPIキーのレート制限を超えました。しばらく待ってください。",
        retryAfterSeconds: retryAfter,
        rateLimitPerMinute: limit,
      },
      requestId: res.locals.requestId,
    });
  }
  next();
});

// 🔐 認証・権限のガード
function cookieOptions(maxAge: number) {
  return `Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}
function setSession(res: Response, token: string) {
  res.setHeader(
    "set-cookie",
    `mojule_session=${token}; ${cookieOptions(sessionTtlDays * 24 * 60 * 60)}`,
  );
}
function requireUser(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.user) return next();
  res.status(401).json({
    error: { code: "AUTH_REQUIRED", message: "ログインが必要です。" },
    requestId: res.locals.requestId,
  });
}
// 🔒 AUTH_REQUIRED=true のときだけログインを要求するガード。
// /api/run・/api/ask を含む実行系にも必ず適用する（認証バイパスの再発防止）。
function authRequired(req: Request, res: Response, next: NextFunction) {
  if (process.env.AUTH_REQUIRED !== "true") return next();
  requireUser(req, res, next);
}
function requireRole(...roles: User["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (process.env.AUTH_REQUIRED !== "true") return next();
    if (!res.locals.user) return requireUser(req, res, next);
    const user = res.locals.user as User;
    if (!roles.includes(user.role))
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "この操作を実行する権限がありません。",
          requiredRoles: roles,
        },
        requestId: res.locals.requestId,
      });
    next();
  };
}

// 💾 バックアップ／復元は AUTH_REQUIRED の有無によらず owner のみ。
// 全データの書き出しと一括上書きのため、通常の管理操作より厳しくする。
function requireOwner(_req: Request, res: Response, next: NextFunction) {
  const user = res.locals.user as User | null;
  if (!user)
    return res.status(401).json({
      error: { code: "AUTH_REQUIRED", message: "ログインが必要です。" },
      requestId: res.locals.requestId,
    });
  if (user.role !== "owner")
    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "この操作を実行する権限がありません。",
        requiredRoles: ["owner"],
      },
      requestId: res.locals.requestId,
    });
  next();
}

// 📋 監査ログへの記録。操作者とワークスペースはセッションから取り、
// 秘密情報（トークン・パスワード）は target / detail に含めない。
async function recordAudit(
  res: Response,
  action: AuditAction,
  target?: string,
  detail?: string,
) {
  await audit.record(
    (res.locals.user as User | null) || null,
    action,
    target,
    detail,
  );
}

// ✅ 実行リクエストの検証と記録付き実行
function validateRun(
  req: Request,
  res: Response,
): z.infer<typeof runRequestSchema> | null {
  const parsed = runRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "INVALID_REQUEST",
        message: "入力内容を確認してください。",
        issues: parsed.error.issues,
      },
      requestId: res.locals.requestId,
    });
    return null;
  }
  return parsed.data;
}

// 📊 リクエストの実行者。API キー認証ではキーへ、セッション認証では
// メンバーへ帰属させる（API キーの解決先ユーザーはワークスペースの
// 代表であり実行者ではないため、メンバーとしては数えない）。
// 識別情報だけを持ち、トークン等の秘密情報は含めない。
function runActorFromResponse(res: Response): RunActor {
  const apiKey = res.locals.apiKey as
    | { id: string; name: string; prefix: string }
    | undefined;
  const user = res.locals.user as User | null;
  if (apiKey)
    return {
      kind: "api_key",
      id: apiKey.id,
      name: apiKey.name,
      prefix: apiKey.prefix,
      workspaceId: user?.workspaceId,
    };
  if (user)
    return {
      kind: "member",
      id: user.id,
      name: user.name,
      role: user.role,
      workspaceId: user.workspaceId,
    };
  return { kind: "anonymous" };
}

async function executeAndRecord(
  recipe: Recipe & { version?: number },
  message: string,
  progress?: (value: JobProgress) => void,
  signal?: AbortSignal,
  origin?:
    | { source: "webhook"; triggerId: string }
    | { source: "schedule"; scheduleId: string },
  actor?: RunActor,
) {
  // 🚦 同時実行数の上限は全経路共通でここで数える。待機中は
  // タイムアウトを数え始めず、手動キャンセルは待機中でも効く。
  // 待機枠まで埋まっていたら失敗として履歴・通知に残して拒否する。
  try {
    return await executeWithRunConcurrency(
      signal,
      () =>
        progress?.({
          percent: 5,
          stage: "queued",
          message: "同時実行数の上限のため待機しています",
        }),
      () =>
        executeAndRecordInner(recipe, message, progress, signal, origin, actor),
    );
  } catch (error) {
    if (error instanceof RunConcurrencyLimitError) {
      const failedRecord = await runs.create(
        recipe.id,
        message,
        { output: {}, steps: [], mode: llmEnabled ? "llm" : "demo" },
        {
          status: "failed",
          error: error.message,
          errorCode: "CONCURRENCY_LIMIT" as const,
          recipeVersion: recipe.version,
          ...origin,
          actor,
        },
      );
      void notifyRun(failedRecord);
    }
    throw error;
  }
}

async function executeAndRecordInner(
  // 🕘 保存済みレシピには現在の版が付き、実行履歴へそのまま残す。
  // 未保存レシピ（/api/run 等のインライン指定）には版が無い。
  recipe: Recipe & { version?: number },
  message: string,
  progress?: (value: JobProgress) => void,
  signal?: AbortSignal,
  // 🪝 Webhook トリガー・定期実行経由の実行は履歴に起動経路を残す。
  origin?:
    | { source: "webhook"; triggerId: string }
    | { source: "schedule"; scheduleId: string },
  // 📊 実行者（メンバー・API キー・トリガー等）。利用状況の集計に使う。
  actor?: RunActor,
) {
  progress?.({
    percent: 50,
    stage: "running",
    message: "モジュールを実行しています",
  });
  // ⏱️ 適用タイムアウトはレシピ指定 ＞ サーバー既定 ＞ 無制限。
  // 同期・ジョブ・Webhook・定期実行の全経路で同じ判定を使う。
  const timeoutMs = effectiveRunTimeoutMs(recipe.timeoutMs);
  let result;
  try {
    result = await executeWithRunTimeout(timeoutMs, signal, (combined) =>
      executeRecipe(recipe, { text: message }, combined),
    );
  } catch (error) {
    // 📜 手動キャンセルされた実行は履歴に残さない（通常の実行と
    // 混ざると履歴が汚染される）。タイムアウトは失敗として残し、
    // errorCode で区別して通知も送る。それ以外の失敗も同じく残す。
    if (error instanceof RunTimeoutError || !signal?.aborted) {
      const failedRecord = await runs.create(
        recipe.id,
        message,
        { output: {}, steps: [], mode: llmEnabled ? "llm" : "demo" },
        {
          status: "failed",
          error:
            error instanceof Error ? error.message : "実行に失敗しました",
          ...(error instanceof RunTimeoutError
            ? { errorCode: "TIMEOUT" as const }
            : {}),
          recipeVersion: recipe.version,
          ...origin,
          actor,
        },
      );
      // 🔔 失敗通知は応答を遅らせないよう待たずに送る（ベストエフォート）。
      void notifyRun(failedRecord);
    }
    throw error;
  }
  if (signal?.aborted) throw new Error("Job cancelled");
  progress?.({
    percent: 90,
    stage: "recording",
    message: "実行結果を保存しています",
  });
  const record = await runs.create(recipe.id, message, result, {
    recipeVersion: recipe.version,
    ...origin,
    actor,
  });
  // 🔔 成功通知は MOJULE_NOTIFY_EVENTS=all のときだけ送られる。
  void notifyRun(record);
  return {
    ...result,
    // ⏱️ 実際に適用したタイムアウト（0 は無制限）。
    timeoutMs,
    runId: record.id,
    createdAt: record.createdAt,
    ...(record.recipeVersion ? { recipeVersion: record.recipeVersion } : {}),
  };
}

// 💚 ヘルスチェックと API ドキュメント
app.get("/api/health", async (_req, res) =>
  res.json({
    status: "ok",
    service: "mojuleagent",
    version,
    llm: llmEnabled ? "enabled" : "demo",
    llmModel,
    llmFallbackCount,
    mail: mailEnabled ? "enabled" : "disabled",
    fetch: fetchEnabled ? "enabled" : "disabled",
    fetchAllowedHostCount,
    marketplaceExternal: marketplaceExternalEnabled ? "enabled" : "disabled",
    notify: notifyEnabled ? "enabled" : "disabled",
    notifyEvents,
    schedulesEnabled: await schedules.enabledCount().catch(() => 0),
    // ⏱️ 実行タイムアウトのサーバー既定（0 は無制限。
    // レシピ個別指定が優先される）。
    runTimeoutMs: runTimeoutDefaultMs,
    // 🚦 同時実行数の上限と現在の実行・待機数（上限 0 は無制限）。
    runConcurrency: runConcurrencyStatus(),
    // 🧹 実行履歴の保持ポリシー（0 はその上限の無効化）。
    runRetentionMax: runRetention.maxRuns,
    runRetentionDays: runRetention.retentionDays,
    // 🧹 終了済みジョブの保持ポリシー（0 はその上限の無効化）。
    jobRetentionMax: jobRetention.maxJobs,
    jobRetentionDays: jobRetention.retentionDays,
    // 🪪 セッションの有効期限（日数）。
    sessionTtlDays,
    // 🔐 ログイン試行の保護（失敗上限 0 は無効）。
    loginMaxFailures: loginLockout.maxFailures,
    loginLockoutMinutes: loginLockout.lockoutMinutes,
    loginFailureWindowMinutes: loginLockout.failureWindowMinutes,
  }),
);
app.get("/api/openapi.json", (_req, res) => res.json(openapiDocument));
app.get("/api/docs", (_req, res) => {
  const items = Object.entries(openapiDocument.paths)
    .flatMap(([pathName, methods]) =>
      Object.keys(methods).map(
        (method) =>
          `<li><code>${method.toUpperCase()}</code> <span>${pathName}</span></li>`,
      ),
    )
    .join("");
  res
    .type("html")
    .send(
      `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>mojuleagent API docs</title><style>body{font-family:system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;color:#18211b}h1{font-size:32px}code{background:#edf3e8;padding:3px 6px;border-radius:5px;font-size:12px}li{list-style:none;padding:9px;border-bottom:1px solid #e5ebe4}li code{display:inline-block;width:54px;text-align:center}a{color:#687e00}</style></head><body><h1>mojuleagent API</h1><p>OpenAPI 3.1 contract and endpoint index.</p><p><a href="/api/openapi.json">Download openapi.json</a></p><ul>${items}</ul></body></html>`,
    );
});

// 🔐 認証 API
app.post("/api/auth/register", authRateLimit, async (req, res, next) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({
      error: {
        code: "INVALID_REGISTRATION",
        message: "メール、パスワード、名前を確認してください。",
        issues: parsed.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    const result = await auth.register(
      parsed.data.email,
      parsed.data.password,
      parsed.data.name,
      req.headers["user-agent"],
      req.ip || "unknown",
    );
    setSession(res, result.token);
    res.status(201).json({ user: result.user });
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_ALREADY_REGISTERED")
      return res.status(409).json({
        error: {
          code: "EMAIL_ALREADY_REGISTERED",
          message: "このメールアドレスは登録済みです。",
        },
        requestId: res.locals.requestId,
      });
    next(error);
  }
});
app.post("/api/auth/login", authRateLimit, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({
      error: {
        code: "INVALID_LOGIN",
        message: "メールアドレスとパスワードを確認してください。",
      },
      requestId: res.locals.requestId,
    });
  try {
    const result = await auth.login(
      parsed.data.email,
      parsed.data.password,
      req.headers["user-agent"],
      req.ip || "unknown",
      parsed.data.totpCode,
    );
    setSession(res, result.token);
    // 🛟 リカバリーコードでのログインは監査ログに残す
    // （コード自体は含めず、残り件数だけ）。
    if (result.usedRecoveryCode)
      await audit.record(
        result.user,
        "member.totp_recovery_used",
        result.user.id,
        `リカバリーコードでログイン（残り ${result.recoveryCodesRemaining} 件）`,
      );
    res.json({ user: result.user });
  } catch (error) {
    if (error instanceof LoginLockedError) {
      // 📋 ロック開始だけを監査ログへ残す（ロック中の再試行では
      // 増やさない）。登録済みアカウントの場合だけ、その
      // ワークスペース宛てに記録し、秘密情報は含めない。
      if (error.newlyLocked && error.auditUser)
        await audit.record(
          null,
          "auth.login_locked",
          error.auditUser.id,
          `ログイン失敗 ${error.failures} 回で ${loginLockout.lockoutMinutes} 分ロック`,
          error.auditUser.workspaceId,
        );
      res.setHeader("retry-after", error.retryAfterSeconds);
      return res.status(429).json({
        error: {
          code: "LOGIN_LOCKED",
          message:
            "ログイン失敗が続いたため、一時的にロックされています。しばらく待ってから試してください。",
          retryAfterSeconds: error.retryAfterSeconds,
        },
        requestId: res.locals.requestId,
      });
    }
    if (error instanceof TotpRequiredError)
      return res.status(401).json({
        error: {
          code: "TOTP_REQUIRED",
          message:
            "二要素認証のコードが必要です。認証アプリの 6 桁コードかリカバリーコードを入力してください。",
        },
        requestId: res.locals.requestId,
      });
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS")
      return res.status(401).json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "認証情報が正しくありません。",
        },
        requestId: res.locals.requestId,
      });
    next(error);
  }
});
app.post("/api/auth/logout", async (req, res, next) => {
  try {
    await auth.logout(sessionCookieValue(req));
    res.setHeader("set-cookie", `mojule_session=; ${cookieOptions(0)}`);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
app.post("/api/auth/accept-invite", authRateLimit, async (req, res, next) => {
  const parsed = acceptInvitationSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({
      error: {
        code: "INVALID_INVITATION",
        message: "招待トークンとパスワードを確認してください。",
      },
      requestId: res.locals.requestId,
    });
  try {
    const result = await auth.acceptInvite(
      parsed.data.token,
      parsed.data.password,
      req.headers["user-agent"],
      req.ip || "unknown",
    );
    setSession(res, result.token);
    await audit.record(result.user, "member.joined", result.user.id, result.user.email);
    res.status(201).json({ user: result.user });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_NOT_FOUND")
      return res.status(404).json({
        error: {
          code: "INVITATION_NOT_FOUND",
          message: "招待が見つからないか、有効期限が切れています。",
        },
        requestId: res.locals.requestId,
      });
    if (error instanceof Error && error.message === "EMAIL_ALREADY_REGISTERED")
      return res.status(409).json({
        error: {
          code: "EMAIL_ALREADY_REGISTERED",
          message: "このメールアドレスは登録済みです。",
        },
        requestId: res.locals.requestId,
      });
    next(error);
  }
});
app.get("/api/auth/me", (_req, res) =>
  res.json({
    user: (res.locals.user as User | null) || null,
    // 🔑 Bearer キーで認証したときだけ、そのキーのスコープを返す。
    ...(res.locals.apiKey ? { apiKey: res.locals.apiKey } : {}),
  }),
);

// 🪪 セッション管理とパスワード変更。Cookie セッションで認証した
// 本人だけが対象で、API キーでは行えない（キー漏洩時にセッションを
// 奪ったりパスワードを変えたりできないようにする）。
async function requireSession(req: Request, res: Response) {
  const token = sessionCookieValue(req);
  const principal = await auth.sessionFromToken(token);
  if (!principal) {
    res.status(401).json({
      error: { code: "AUTH_REQUIRED", message: "ログインが必要です。" },
      requestId: res.locals.requestId,
    });
    return null;
  }
  return { ...principal, token };
}
app.get("/api/auth/sessions", async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    res.json({
      sessions: await auth.listSessions(principal.user.id, principal.token),
      sessionTtlDays,
    });
  } catch (error) {
    next(error);
  }
});
app.post("/api/auth/sessions/revoke-others", async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const revoked = await auth.revokeOtherSessions(
      principal.user.id,
      principal.token,
    );
    if (revoked > 0)
      await audit.record(
        principal.user,
        "session.revoked",
        principal.user.id,
        `他のセッション ${revoked} 件を失効`,
      );
    res.json({ revoked });
  } catch (error) {
    next(error);
  }
});
app.delete("/api/auth/sessions/:id", async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const id = sessionIdSchema.safeParse(req.params.id);
    const revoked = id.success
      ? await auth.revokeSession(principal.user.id, id.data, principal.token)
      : null;
    if (!revoked)
      return res.status(404).json({
        error: {
          code: "SESSION_NOT_FOUND",
          message: "セッションが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    await audit.record(
      principal.user,
      "session.revoked",
      principal.user.id,
      revoked.current ? "現在のセッションを失効" : "セッションを失効",
    );
    // 🍪 現在のセッションを失効したら Cookie も消す。
    if (revoked.current)
      res.setHeader("set-cookie", `mojule_session=; ${cookieOptions(0)}`);
    res.json({ revoked: true, current: revoked.current });
  } catch (error) {
    next(error);
  }
});
app.post("/api/auth/password", authRateLimit, async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const parsed = passwordChangeSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_PASSWORD",
          message: "現在のパスワードと新しいパスワード（8 文字以上）を確認してください。",
          issues: parsed.error.issues,
        },
        requestId: res.locals.requestId,
      });
    if (parsed.data.currentPassword === parsed.data.newPassword)
      return res.status(400).json({
        error: {
          code: "PASSWORD_UNCHANGED",
          message: "新しいパスワードが現在のパスワードと同じです。",
        },
        requestId: res.locals.requestId,
      });
    const result = await auth.changePassword(
      principal.user.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      principal.token,
    );
    await audit.record(
      principal.user,
      "member.password_changed",
      principal.user.id,
      `他のセッション ${result.revokedSessions} 件を失効`,
    );
    res.json({ changed: true, revokedSessions: result.revokedSessions });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_CREDENTIALS")
      return res.status(401).json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "現在のパスワードが正しくありません。",
        },
        requestId: res.locals.requestId,
      });
    next(error);
  }
});

// 🔐 二要素認証（TOTP）。セッション管理と同じく Cookie セッションの
// 本人だけが対象で、API キーでは設定・無効化できない。秘密鍵と
// リカバリーコードは発行時の応答で一度だけ返し、保存・ログには
// 含めない。
function totpError(res: Response, error: unknown) {
  if (!(error instanceof Error)) return false;
  const known: Record<string, { status: number; message: string }> = {
    INVALID_CREDENTIALS: {
      status: 401,
      message: "現在のパスワードが正しくありません。",
    },
    INVALID_TOTP_CODE: {
      status: 401,
      message: "二要素認証のコードが正しくありません。",
    },
    TOTP_ALREADY_ENABLED: {
      status: 409,
      message: "二要素認証は既に有効です。",
    },
    TOTP_NOT_ENABLED: {
      status: 409,
      message: "二要素認証は有効になっていません。",
    },
    TOTP_SETUP_NOT_FOUND: {
      status: 409,
      message:
        "設定開始の記録がありません。もう一度設定を開始してください。",
    },
  };
  const found = known[error.message];
  if (!found) return false;
  res.status(found.status).json({
    error: { code: error.message, message: found.message },
    requestId: res.locals.requestId,
  });
  return true;
}
app.get("/api/auth/totp", async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    res.json(await auth.totpStatus(principal.user.id));
  } catch (error) {
    next(error);
  }
});
app.post("/api/auth/totp/setup", authRateLimit, async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const parsed = totpSetupSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_TOTP_SETUP",
          message: "現在のパスワードを確認してください。",
        },
        requestId: res.locals.requestId,
      });
    res.json(
      await auth.beginTotpSetup(principal.user.id, parsed.data.password),
    );
  } catch (error) {
    if (!totpError(res, error)) next(error);
  }
});
app.post("/api/auth/totp/enable", authRateLimit, async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const parsed = totpEnableSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_TOTP_CODE",
          message: "認証アプリの 6 桁コードを確認してください。",
        },
        requestId: res.locals.requestId,
      });
    const result = await auth.enableTotp(
      principal.user.id,
      parsed.data.code,
      principal.token,
    );
    await audit.record(
      principal.user,
      "member.totp_enabled",
      principal.user.id,
      `他のセッション ${result.revokedSessions} 件を失効`,
    );
    res.json({ enabled: true, ...result });
  } catch (error) {
    if (!totpError(res, error)) next(error);
  }
});
app.post("/api/auth/totp/disable", authRateLimit, async (req, res, next) => {
  try {
    const principal = await requireSession(req, res);
    if (!principal) return;
    const parsed = totpConfirmSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_TOTP_DISABLE",
          message: "現在のパスワードと二要素認証のコードを確認してください。",
        },
        requestId: res.locals.requestId,
      });
    const result = await auth.disableTotp(
      principal.user.id,
      parsed.data.password,
      parsed.data.code,
      principal.token,
    );
    await audit.record(
      principal.user,
      "member.totp_disabled",
      principal.user.id,
      `他のセッション ${result.revokedSessions} 件を失効`,
    );
    res.json({ enabled: false, ...result });
  } catch (error) {
    if (!totpError(res, error)) next(error);
  }
});
app.post(
  "/api/auth/totp/recovery-codes",
  authRateLimit,
  async (req, res, next) => {
    try {
      const principal = await requireSession(req, res);
      if (!principal) return;
      const parsed = totpConfirmSchema.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({
          error: {
            code: "INVALID_TOTP_RECOVERY",
            message:
              "現在のパスワードと二要素認証のコードを確認してください。",
          },
          requestId: res.locals.requestId,
        });
      const result = await auth.regenerateRecoveryCodes(
        principal.user.id,
        parsed.data.password,
        parsed.data.code,
      );
      await audit.record(
        principal.user,
        "member.totp_recovery_regenerated",
        principal.user.id,
        "リカバリーコードを再発行（古いコードは無効）",
      );
      res.json(result);
    } catch (error) {
      if (!totpError(res, error)) next(error);
    }
  },
);

// 👥 ワークスペース API（常にログイン必須）
app.get("/api/workspace", requireUser, async (_req, res, next) => {
  try {
    // 👥 名前は保存済みのワークスペース実名を返す。
    // 閲覧者自身の名前から組み立てると招待メンバーには別名に見える。
    const user = res.locals.user as User;
    const stored = await auth.workspace(user.workspaceId);
    res.json({
      workspace: {
        id: user.workspaceId,
        name: stored?.name || `${user.name} workspace`,
      },
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});
app.get("/api/workspace/members", requireUser, async (req, res, next) => {
  const query = memberListQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: { code: "INVALID_QUERY", message: "絞り込み条件を確認してください。" },
      requestId: res.locals.requestId,
    });
  try {
    const user = res.locals.user as User;
    // 👥 認可とワークスペース境界は従来どおりで、絞り込みだけを重ねる。
    res.json(searchMembers(await auth.members(user.workspaceId), query.data));
  } catch (error) {
    next(error);
  }
});
app.get(
  "/api/workspace/invitations",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    const query = invitationListQuerySchema.safeParse(req.query);
    if (!query.success)
      return res.status(400).json({
        error: { code: "INVALID_QUERY", message: "絞り込み条件を確認してください。" },
        requestId: res.locals.requestId,
      });
    try {
      const user = res.locals.user as User;
      // ✉️ 認可とワークスペース境界は招待発行と同じ owner 限定で、
      // 一覧にはトークン等の秘密値を含めない。
      res.json(
        searchInvitations(
          await auth.listInvitations(user.workspaceId),
          query.data,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);
app.post(
  "/api/workspace/invitations",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    const parsed = invitationSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_INVITATION",
          message: "メール、名前、ロールを確認してください。",
          issues: parsed.error.issues,
        },
        requestId: res.locals.requestId,
      });
    try {
      const user = res.locals.user as User;
      const invitation = await auth.invite(
        user.workspaceId,
        parsed.data.email,
        parsed.data.name,
        parsed.data.role,
      );
      // 📧 招待メールを送る。失敗しても招待自体は成立させ、状態だけを返す。
      const stored = await auth.workspace(user.workspaceId);
      const mail = await sendInvitationMail({
        to: invitation.email,
        name: invitation.name,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        token: invitation.token,
        workspaceName: stored?.name,
      });
      await recordAudit(
        res,
        "member.invited",
        invitation.email,
        `${invitation.name}（${invitation.role}）`,
      );
      // 🔐 招待トークンをレスポンスに含めるのは開発環境だけ。
      // 本番ではメール配信アダプター経由で渡すため、生トークンを残さない。
      res.status(201).json({
        invitation:
          process.env.NODE_ENV === "production"
            ? {
                email: invitation.email,
                name: invitation.name,
                role: invitation.role,
                expiresAt: invitation.expiresAt,
              }
            : invitation,
        mail,
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "EMAIL_ALREADY_REGISTERED"
      )
        return res.status(409).json({
          error: {
            code: "EMAIL_ALREADY_REGISTERED",
            message: "このメールアドレスは登録済みです。",
          },
          requestId: res.locals.requestId,
        });
      next(error);
    }
  },
);
app.patch(
  "/api/workspace/members/:id",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    const parsed = roleUpdateSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_ROLE",
          message: "ロールを確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      const user = res.locals.user as User;
      const member = await auth.updateRole(
        user.workspaceId,
        String(req.params.id),
        parsed.data.role,
      );
      if (!member)
        return res.status(404).json({
          error: {
            code: "MEMBER_NOT_FOUND",
            message: "メンバーが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "member.role_changed",
        member.id,
        `${member.email} → ${member.role}`,
      );
      res.json({ member });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "OWNER_ROLE_CANNOT_CHANGE"
      )
        return res.status(400).json({
          error: {
            code: "OWNER_ROLE_CANNOT_CHANGE",
            message: "オーナーのロールは変更できません。",
          },
          requestId: res.locals.requestId,
        });
      next(error);
    }
  },
);
app.delete(
  "/api/workspace/members/:id",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    try {
      const user = res.locals.user as User;
      if (String(req.params.id) === user.id)
        return res.status(400).json({
          error: {
            code: "OWNER_CANNOT_REMOVE_SELF",
            message: "オーナー自身は削除できません。",
          },
          requestId: res.locals.requestId,
        });
      if (!(await auth.remove(user.workspaceId, String(req.params.id))))
        return res.status(404).json({
          error: {
            code: "MEMBER_NOT_FOUND",
            message: "メンバーが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(res, "member.removed", String(req.params.id));
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
);
app.get(
  "/api/workspace/api-keys",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    const query = apiKeyListQuerySchema.safeParse(req.query);
    if (!query.success)
      return res.status(400).json({
        error: { code: "INVALID_QUERY", message: "絞り込み条件を確認してください。" },
        requestId: res.locals.requestId,
      });
    try {
      const user = res.locals.user as User;
      // 🔑 認可とワークスペース境界は従来どおりで、絞り込みだけを重ねる。
      res.json(
        searchApiKeys(await auth.listApiKeys(user.workspaceId), query.data),
      );
    } catch (error) {
      next(error);
    }
  },
);
app.post(
  "/api/workspace/api-keys",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    const parsed = apiKeySchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_API_KEY",
          message: "APIキー名・スコープ・レート制限を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      const user = res.locals.user as User;
      const result = await auth.createApiKey(
        user.workspaceId,
        parsed.data.name,
        parsed.data.scopes,
        parsed.data.rateLimitPerMinute,
      );
      await recordAudit(
        res,
        "api_key.created",
        result.key.id,
        `${result.key.name} (${result.key.scopes.join(",")}${
          result.key.rateLimitPerMinute
            ? `, ${result.key.rateLimitPerMinute}/min`
            : ""
        })`,
      );
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);
app.delete(
  "/api/workspace/api-keys/:id",
  requireRole("owner"),
  requireUser,
  async (req, res, next) => {
    try {
      const user = res.locals.user as User;
      const key = await auth.revokeApiKey(
        user.workspaceId,
        String(req.params.id),
      );
      if (!key)
        return res.status(404).json({
          error: {
            code: "API_KEY_NOT_FOUND",
            message: "APIキーが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(res, "api_key.revoked", key.id, key.name);
      res.json({ key });
    } catch (error) {
      next(error);
    }
  },
);

// 📋 監査ログの閲覧（owner のみ）
// 記録対象は管理操作だけ。AUTH_REQUIRED の有無によらず owner を要求する。
app.get("/api/workspace/audit-log", requireOwner, async (req, res, next) => {
  const query = auditQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "閲覧条件を確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    const user = res.locals.user as User;
    res.json(await audit.list(user.workspaceId, query.data));
  } catch (error) {
    next(error);
  }
});

// 📊 利用状況の集計（owner のみ）
// 実行履歴を基にメンバー別・API キー別へ集計する。監査ログと同じく
// AUTH_REQUIRED の有無によらず owner を要求し、条件で絞り込める。
app.get("/api/workspace/usage", requireOwner, async (req, res, next) => {
  const query = usageQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "集計条件を確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    const user = res.locals.user as User;
    res.json({ usage: await runs.usage(user.workspaceId, query.data) });
  } catch (error) {
    next(error);
  }
});

// 💾 ワークスペースのバックアップ／復元（owner のみ）
// 書き出しに秘密情報は含めず、復元は項目ごとに検証して取り込む。
app.get("/api/workspace/backup", requireOwner, async (_req, res, next) => {
  try {
    const user = res.locals.user as User;
    const backup = await createWorkspaceBackup(user.workspaceId, version);
    await recordAudit(res, "backup.exported", user.workspaceId);
    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    res.setHeader(
      "content-disposition",
      `attachment; filename="mojule-workspace-backup-${stamp}.json"`,
    );
    res
      .type("application/json; charset=utf-8")
      .send(JSON.stringify(backup, null, 2));
  } catch (error) {
    next(error);
  }
});
app.post("/api/workspace/restore", requireOwner, async (req, res, next) => {
  const query = backupRestoreQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "復元モードを確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    const user = res.locals.user as User;
    const result = await restoreWorkspaceBackup(
      user.workspaceId,
      req.body,
      query.data.mode,
    );
    if (!result)
      return res.status(400).json({
        error: {
          code: "INVALID_BACKUP",
          message: "バックアップ形式を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    await recordAudit(
      res,
      "backup.restored",
      user.workspaceId,
      `mode=${result.mode} recipes=${result.recipes.imported + result.recipes.overwritten} schedules=${result.schedules.imported + result.schedules.overwritten} runs=${result.runs.imported + result.runs.overwritten}`,
    );
    res.json({ restore: result });
  } catch (error) {
    next(error);
  }
});

// 🧩 モジュールとマーケットプレイス
// 🔎 絞り込み条件は検証してから使う。条件なしは従来どおり全件で、
// 応答には modules に加えて total / totalAll / categories 集計を
// 足すだけの互換拡張にする。
app.get("/api/modules", (req, res) => {
  const query = moduleListQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "検索条件を確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  res.json({ ...searchModules(query.data), recipe: defaultRecipe });
});
app.get("/api/marketplace", async (req, res, next) => {
  const query = marketplaceListQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "検索条件を確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    res.json(
      await searchMarketplace({
        q: query.data.q,
        category: query.data.category,
        excludeCategory: query.data.excludeCategory,
        tags: query.data.tag,
        excludeTags: query.data.excludeTag,
        source: query.data.source,
        available: query.data.available,
        match: query.data.match,
        author: query.data.author,
        excludeAuthor: query.data.excludeAuthor,
        license: query.data.license,
        excludeLicense: query.data.excludeLicense,
        hasTags: query.data.hasTags,
        version: query.data.version,
        excludeVersion: query.data.excludeVersion,
        excludeSource: query.data.excludeSource,
        hasModuleId: query.data.hasModuleId,
        hasRequiredInput: query.data.hasRequiredInput,
        minInputs: query.data.minInputs,
        maxInputs: query.data.maxInputs,
        minOutputs: query.data.minOutputs,
        maxOutputs: query.data.maxOutputs,
        minRequiredInputs: query.data.minRequiredInputs,
        maxRequiredInputs: query.data.maxRequiredInputs,
        minNameLength: query.data.minNameLength,
        maxNameLength: query.data.maxNameLength,
        minDescriptionLength: query.data.minDescriptionLength,
        maxDescriptionLength: query.data.maxDescriptionLength,
        minTags: query.data.minTags,
        maxTags: query.data.maxTags,
        minPorts: query.data.minPorts,
        maxPorts: query.data.maxPorts,
        profile: query.data.profile,
        excludeProfile: query.data.excludeProfile,
        minIdLength: query.data.minIdLength,
        maxIdLength: query.data.maxIdLength,
        minAuthorLength: query.data.minAuthorLength,
        maxAuthorLength: query.data.maxAuthorLength,
        minLongestTagLength: query.data.minLongestTagLength,
        maxLongestTagLength: query.data.maxLongestTagLength,
        minOptionalInputs: query.data.minOptionalInputs,
        maxOptionalInputs: query.data.maxOptionalInputs,
        minTextPorts: query.data.minTextPorts,
        maxTextPorts: query.data.maxTextPorts,
        minJsonPorts: query.data.minJsonPorts,
        maxJsonPorts: query.data.maxJsonPorts,
        shape: query.data.shape,
        excludeShape: query.data.excludeShape,
        minTotalPortNameLength: query.data.minTotalPortNameLength,
        maxTotalPortNameLength: query.data.maxTotalPortNameLength,
        minTotalPortDescriptionLength:
          query.data.minTotalPortDescriptionLength,
        maxTotalPortDescriptionLength:
          query.data.maxTotalPortDescriptionLength,
        minLongestPortDescriptionLength:
          query.data.minLongestPortDescriptionLength,
        maxLongestPortDescriptionLength:
          query.data.maxLongestPortDescriptionLength,
        detailCategory: query.data.detailCategory,
        excludeDetailCategory: query.data.excludeDetailCategory,
        minTotalLength: query.data.minTotalLength,
        maxTotalLength: query.data.maxTotalLength,
        minLongestLength: query.data.minLongestLength,
        maxLongestLength: query.data.maxLongestLength,
        extendedCategory: query.data.extendedCategory,
        excludeExtendedCategory: query.data.excludeExtendedCategory,
        idSegments: query.data.idSegments,
        excludeIdSegments: query.data.excludeIdSegments,
        minShortestLength: query.data.minShortestLength,
        maxShortestLength: query.data.maxShortestLength,
        fullCategory: query.data.fullCategory,
        excludeFullCategory: query.data.excludeFullCategory,
        idFirstSegmentLength: query.data.idFirstSegmentLength,
        excludeIdFirstSegmentLength:
          query.data.excludeIdFirstSegmentLength,
        idLastSegmentLength: query.data.idLastSegmentLength,
        excludeIdLastSegmentLength: query.data.excludeIdLastSegmentLength,
        minLengthSpread: query.data.minLengthSpread,
        maxLengthSpread: query.data.maxLengthSpread,
        completeCategory: query.data.completeCategory,
        excludeCompleteCategory: query.data.excludeCompleteCategory,
        categoryLength: query.data.categoryLength,
        excludeCategoryLength: query.data.excludeCategoryLength,
        versionLength: query.data.versionLength,
        excludeVersionLength: query.data.excludeVersionLength,
        minMedianLength: query.data.minMedianLength,
        maxMedianLength: query.data.maxMedianLength,
        minNameWords: query.data.minNameWords,
        maxNameWords: query.data.maxNameWords,
        minDescriptionWords: query.data.minDescriptionWords,
        maxDescriptionWords: query.data.maxDescriptionWords,
        sort: query.data.sort,
      }),
    );
  } catch (error) {
    next(error);
  }
});

// 📖 レシピ・実行履歴・ジョブ API
// 🔒 この配下は AUTH_REQUIRED=true のとき一括で認証対象にする。
app.use(["/api/recipes", "/api/runs", "/api/jobs"], authRequired);

// 📥 レシピ単体の取り込み。保存と同じく owner / editor のみ。
// ID が衝突したら上書きせず新しい ID で取り込む。
app.post(
  "/api/recipes/import",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    try {
      const result = await importRecipeExport(req.body);
      if (result === "invalid-format")
        return res.status(400).json({
          error: {
            code: "INVALID_RECIPE_EXPORT",
            message: "レシピ書き出しファイルの形式を確認してください。",
          },
          requestId: res.locals.requestId,
        });
      if ("issues" in result)
        return res.status(422).json({
          error: {
            code: "INVALID_RECIPE_CONNECTIONS",
            message: "モジュールの接続を確認してください。",
            issues: result.issues,
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "recipe.imported",
        result.recipe.id,
        result.renamed ? `${result.sourceId} から改名して取り込み` : undefined,
      );
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  },
);
app.post("/api/recipes/validate", (req, res) => {
  const parsed = recipeSaveSchema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({
      valid: false,
      issues: parsed.error.issues,
      requestId: res.locals.requestId,
    });
  const issues = validateRecipe(parsed.data);
  res.status(issues.length ? 422 : 200).json({
    valid: issues.length === 0,
    issues,
    requestId: res.locals.requestId,
  });
});

// 📜 実行履歴の検索・集計・エクスポート
// 認可は /api/runs 配下の authRequired に任せ、条件の検証だけここで行う。
function parseRunQuery(
  schema: typeof runQuerySchema | typeof runExportQuerySchema,
  req: Request,
  res: Response,
) {
  const parsed = schema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "検索条件を確認してください。",
        issues: parsed.error.issues,
      },
      requestId: res.locals.requestId,
    });
    return null;
  }
  return parsed.data;
}
app.get("/api/runs", async (req, res, next) => {
  const query = parseRunQuery(runQuerySchema, req, res);
  if (!query) return;
  try {
    res.json(await runs.list(query));
  } catch (error) {
    next(error);
  }
});
app.get("/api/runs/stats", async (req, res, next) => {
  const query = parseRunQuery(runQuerySchema, req, res);
  if (!query) return;
  try {
    res.json(await runs.stats(query));
  } catch (error) {
    next(error);
  }
});
app.get("/api/runs/export", async (req, res, next) => {
  const query = parseRunQuery(runExportQuerySchema, req, res) as
    | (z.infer<typeof runExportQuerySchema> & { format: "json" | "csv" })
    | null;
  if (!query) return;
  try {
    const { format, ...filter } = query;
    const records = await runs.export(filter);
    const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    res.setHeader(
      "content-disposition",
      `attachment; filename="mojule-runs-${stamp}.${format}"`,
    );
    if (format === "csv")
      return res.type("text/csv; charset=utf-8").send(runsToCsv(records));
    res.type("application/json; charset=utf-8").send(
      JSON.stringify(
        { exportedAt: new Date().toISOString(), total: records.length, runs: records },
        null,
        2,
      ),
    );
  } catch (error) {
    next(error);
  }
});
app.get("/api/runs/:id", async (req, res, next) => {
  try {
    const run = await runs.get(req.params.id);
    if (!run)
      return res.status(404).json({
        error: {
          code: "RUN_NOT_FOUND",
          message: "実行履歴が見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    res.json({ run });
  } catch (error) {
    next(error);
  }
});

app.get("/api/jobs", (req, res) => {
  // 📋 キーワード・状態・エラー・実行者・期間で絞り込める。応答には
  // 従来の jobs / total / retention に集計を足す（互換維持）。
  const query = jobListQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "ジョブ一覧の絞り込み条件を確認してください。",
      },
      requestId: res.locals.requestId,
    });
  const result = jobs.list(query.data);
  res.json({ ...result, retention: jobs.retention() });
});
app.get("/api/jobs/:id/events", (req, res) => {
  const job = jobs.get(String(req.params.id));
  if (!job)
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "ジョブが見つかりません。" },
      requestId: res.locals.requestId,
    });
  res.statusCode = 200;
  res.setHeader("content-type", "text/event-stream; charset=utf-8");
  res.setHeader("cache-control", "no-cache");
  res.setHeader("connection", "keep-alive");
  const send = (next: JobRecord) => {
    const { recipe, ...publicJob } = next;
    res.write(
      `data: ${JSON.stringify({ ...publicJob, recipeId: recipe.id, recipeName: recipe.name })}\n\n`,
    );
  };
  const unsubscribe = jobs.subscribe(String(req.params.id), send);
  const heartbeat = setInterval(() => res.write(": heartbeat\n\n"), 15_000);
  req.on("close", () => {
    clearInterval(heartbeat);
    unsubscribe();
    res.end();
  });
});
app.get("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job)
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "ジョブが見つかりません。" },
      requestId: res.locals.requestId,
    });
  res.json({ job });
});
app.post("/api/jobs", rateLimit, (req, res) => {
  const parsed = validateRun(req, res);
  if (!parsed) return;
  const job = jobs.enqueue(
    parsed.recipe || defaultRecipe,
    parsed.message,
    executeAndRecord,
    runActorFromResponse(res),
  );
  res.status(202).json({ job });
});
app.post("/api/jobs/:id/cancel", (req, res) => {
  const job = jobs.cancel(req.params.id);
  if (!job)
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "ジョブが見つかりません。" },
      requestId: res.locals.requestId,
    });
  res.json({ job });
});
app.post("/api/jobs/:id/retry", rateLimit, (req, res) => {
  const existing = jobs.get(String(req.params.id));
  if (!existing)
    return res.status(404).json({
      error: { code: "JOB_NOT_FOUND", message: "ジョブが見つかりません。" },
      requestId: res.locals.requestId,
    });
  if (existing.status === "queued" || existing.status === "running")
    return res.status(409).json({
      error: {
        code: "JOB_STILL_ACTIVE",
        message: "実行中または待機中のジョブは再実行できません。",
      },
      requestId: res.locals.requestId,
    });
  const job = jobs.retry(
    String(req.params.id),
    executeAndRecord,
    runActorFromResponse(res),
  );
  if (!job)
    return res.status(409).json({
      error: {
        code: "JOB_STILL_ACTIVE",
        message: "実行中または待機中のジョブは再実行できません。",
      },
      requestId: res.locals.requestId,
    });
  res.status(202).json({ job });
});

app.get("/api/recipes", async (req, res, next) => {
  // 🏷️ 絞り込み条件は検証してから使う。条件なしは従来どおり全件で、
  // 応答には recipes に加えて total とタグ集計を足す（互換維持）。
  const query = recipeListQuerySchema.safeParse(req.query);
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "検索条件を確認してください。",
        issues: query.error.issues,
      },
      requestId: res.locals.requestId,
    });
  try {
    res.json(
      await recipes.search({
        q: query.data.q,
        tags: query.data.tag,
        pinned: query.data.pinned,
        moduleId: query.data.moduleId,
        excludeModuleId: query.data.excludeModuleId,
        sort: query.data.sort,
        updatedFrom: query.data.updatedFrom,
        updatedTo: query.data.updatedTo,
        minSteps: query.data.minSteps,
        maxSteps: query.data.maxSteps,
        hasTags: query.data.hasTags,
        timeout: query.data.timeout,
        match: query.data.match,
        excludeTags: query.data.excludeTag,
        createdFrom: query.data.createdFrom,
        createdTo: query.data.createdTo,
        minVersion: query.data.minVersion,
        maxVersion: query.data.maxVersion,
        hasDescription: query.data.hasDescription,
        minTags: query.data.minTags,
        maxTags: query.data.maxTags,
        minModules: query.data.minModules,
        maxModules: query.data.maxModules,
        minTimeoutMs: query.data.minTimeoutMs,
        maxTimeoutMs: query.data.maxTimeoutMs,
        createdYear: query.data.createdYear,
        excludeCreatedYear: query.data.excludeCreatedYear,
        updatedYear: query.data.updatedYear,
        excludeUpdatedYear: query.data.excludeUpdatedYear,
        minNameLength: query.data.minNameLength,
        maxNameLength: query.data.maxNameLength,
        minDescriptionLength: query.data.minDescriptionLength,
        maxDescriptionLength: query.data.maxDescriptionLength,
        lastSource: query.data.lastSource,
        excludeLastSource: query.data.excludeLastSource,
        reusesModule: query.data.reusesModule,
        minHistory: query.data.minHistory,
        maxHistory: query.data.maxHistory,
        lifecycle: query.data.lifecycle,
        excludeLifecycle: query.data.excludeLifecycle,
        createdMonth: query.data.createdMonth,
        excludeCreatedMonth: query.data.excludeCreatedMonth,
        updatedMonth: query.data.updatedMonth,
        excludeUpdatedMonth: query.data.excludeUpdatedMonth,
        minIdLength: query.data.minIdLength,
        maxIdLength: query.data.maxIdLength,
        minLongestTagLength: query.data.minLongestTagLength,
        maxLongestTagLength: query.data.maxLongestTagLength,
        minConfigNodes: query.data.minConfigNodes,
        maxConfigNodes: query.data.maxConfigNodes,
        minRestoreCount: query.data.minRestoreCount,
        maxRestoreCount: query.data.maxRestoreCount,
        category: query.data.category,
        excludeCategory: query.data.excludeCategory,
        createdYearMonth: query.data.createdYearMonth,
        excludeCreatedYearMonth: query.data.excludeCreatedYearMonth,
        updatedYearMonth: query.data.updatedYearMonth,
        excludeUpdatedYearMonth: query.data.excludeUpdatedYearMonth,
        createdWeekday: query.data.createdWeekday,
        excludeCreatedWeekday: query.data.excludeCreatedWeekday,
        updatedWeekday: query.data.updatedWeekday,
        excludeUpdatedWeekday: query.data.excludeUpdatedWeekday,
        minLongestModuleIdLength: query.data.minLongestModuleIdLength,
        maxLongestModuleIdLength: query.data.maxLongestModuleIdLength,
        minTotalTagLength: query.data.minTotalTagLength,
        maxTotalTagLength: query.data.maxTotalTagLength,
        minConfigLength: query.data.minConfigLength,
        maxConfigLength: query.data.maxConfigLength,
        detailCategory: query.data.detailCategory,
        excludeDetailCategory: query.data.excludeDetailCategory,
        createdDay: query.data.createdDay,
        excludeCreatedDay: query.data.excludeCreatedDay,
        updatedDay: query.data.updatedDay,
        excludeUpdatedDay: query.data.excludeUpdatedDay,
        minTotalLength: query.data.minTotalLength,
        maxTotalLength: query.data.maxTotalLength,
        minLongestLength: query.data.minLongestLength,
        maxLongestLength: query.data.maxLongestLength,
        extendedCategory: query.data.extendedCategory,
        excludeExtendedCategory: query.data.excludeExtendedCategory,
        createdHour: query.data.createdHour,
        excludeCreatedHour: query.data.excludeCreatedHour,
        updatedHour: query.data.updatedHour,
        excludeUpdatedHour: query.data.excludeUpdatedHour,
        minShortestLength: query.data.minShortestLength,
        maxShortestLength: query.data.maxShortestLength,
        fullCategory: query.data.fullCategory,
        excludeFullCategory: query.data.excludeFullCategory,
        createdMinute: query.data.createdMinute,
        excludeCreatedMinute: query.data.excludeCreatedMinute,
        updatedMinute: query.data.updatedMinute,
        excludeUpdatedMinute: query.data.excludeUpdatedMinute,
        minLengthSpread: query.data.minLengthSpread,
        maxLengthSpread: query.data.maxLengthSpread,
        completeCategory: query.data.completeCategory,
        excludeCompleteCategory: query.data.excludeCompleteCategory,
        createdSecond: query.data.createdSecond,
        excludeCreatedSecond: query.data.excludeCreatedSecond,
        updatedSecond: query.data.updatedSecond,
        excludeUpdatedSecond: query.data.excludeUpdatedSecond,
        minMedianLength: query.data.minMedianLength,
        maxMedianLength: query.data.maxMedianLength,
        minNameWords: query.data.minNameWords,
        maxNameWords: query.data.maxNameWords,
        minDescriptionWords: query.data.minDescriptionWords,
        maxDescriptionWords: query.data.maxDescriptionWords,
      }),
    );
  } catch (error) {
    next(error);
  }
});
app.get("/api/recipes/:id", async (req, res, next) => {
  const id = recipeIdSchema.safeParse(req.params.id);
  if (!id.success)
    return res.status(400).json({
      error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
      requestId: res.locals.requestId,
    });
  try {
    const recipe = await recipes.get(id.data);
    if (!recipe)
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    res.json({ recipe });
  } catch (error) {
    next(error);
  }
});
// 📤 レシピ単体の書き出し。閲覧はレシピ取得と同じ扱い
// （AUTH_REQUIRED 時はログイン必須、viewer も可）。版履歴・タグ・
// お気に入りを含み、Webhook トリガーとスケジュールは含めない。
app.get("/api/recipes/:id/export", async (req, res, next) => {
  const id = recipeIdSchema.safeParse(req.params.id);
  if (!id.success)
    return res.status(400).json({
      error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
      requestId: res.locals.requestId,
    });
  try {
    const exported = await createRecipeExport(id.data, version);
    if (!exported)
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    await recordAudit(res, "recipe.exported", id.data);
    res.setHeader(
      "content-disposition",
      `attachment; filename="mojule-recipe-${id.data}.json"`,
    );
    res
      .type("application/json; charset=utf-8")
      .send(JSON.stringify(exported, null, 2));
  } catch (error) {
    next(error);
  }
});
app.post(
  "/api/recipes",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    const parsed = recipeSaveSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_RECIPE",
          message: "レシピ形式を確認してください。",
          issues: parsed.error.issues,
        },
        requestId: res.locals.requestId,
      });
    const issues = validateRecipe(parsed.data);
    if (issues.length)
      return res.status(422).json({
        error: {
          code: "INVALID_RECIPE_CONNECTIONS",
          message: "モジュールの接続を確認してください。",
          issues,
        },
        requestId: res.locals.requestId,
      });
    try {
      res.status(201).json({ recipe: await recipes.save(parsed.data) });
    } catch (error) {
      next(error);
    }
  },
);
app.put(
  "/api/recipes/:id",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    if (!id.success)
      return res.status(400).json({
        error: {
          code: "INVALID_RECIPE_ID",
          message: "不正なレシピIDです。",
          issues: id.error.issues,
        },
        requestId: res.locals.requestId,
      });
    // 📌 パス側の ID を正とし、ボディの ID では上書きさせない。
    const parsed = recipeSaveSchema.safeParse({
      ...req.body,
      id: req.params.id,
    });
    if (!parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_RECIPE",
          message: "レシピ形式を確認してください。",
          issues: parsed.error.issues,
        },
        requestId: res.locals.requestId,
      });
    const issues = validateRecipe(parsed.data);
    if (issues.length)
      return res.status(422).json({
        error: {
          code: "INVALID_RECIPE_CONNECTIONS",
          message: "モジュールの接続を確認してください。",
          issues,
        },
        requestId: res.locals.requestId,
      });
    try {
      res.json({ recipe: await recipes.save(parsed.data) });
    } catch (error) {
      next(error);
    }
  },
);
app.delete("/api/recipes/:id", requireRole("owner"), async (req, res, next) => {
  const id = recipeIdSchema.safeParse(req.params.id);
  if (!id.success)
    return res.status(400).json({
      error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
      requestId: res.locals.requestId,
    });
  try {
    if (!(await recipes.delete(id.data)))
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    // 🧹 レシピの Webhook トリガーとスケジュールも一緒に消す
    // （旧トークン・旧スケジュールの復活防止）。
    await triggers.deleteForRecipe(id.data);
    await schedules.deleteForRecipe(id.data);
    await recordAudit(res, "recipe.deleted", id.data);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});
// 🕘 レシピのバージョン履歴と復元
// 閲覧はレシピ取得と同じ扱い（AUTH_REQUIRED 時はログイン必須、
// viewer も可）。復元は保存と同じく owner / editor のみで、
// 過去の版の内容を新しい版として記録する（履歴自体は消さない）。
app.get("/api/recipes/:id/versions", async (req, res, next) => {
  const id = recipeIdSchema.safeParse(req.params.id);
  const query = versionListQuerySchema.safeParse(req.query);
  if (!id.success)
    return res.status(400).json({
      error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
      requestId: res.locals.requestId,
    });
  if (!query.success)
    return res.status(400).json({
      error: {
        code: "INVALID_QUERY",
        message: "バージョン履歴の絞り込み条件を確認してください。",
      },
      requestId: res.locals.requestId,
    });
  try {
    const history = await recipes.versions(id.data);
    if (!history)
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    // 📋 キーワード・種別・現在／過去・使用モジュール・タグ・保存期間・
    // 版とステップ数の範囲で絞り込める。応答には従来の recipeId /
    // currentVersion / versions に総数と集計を足す（互換維持）。
    res.json({
      recipeId: history.recipeId,
      currentVersion: history.currentVersion,
      ...searchVersions(history.versions, history.currentVersion, query.data),
    });
  } catch (error) {
    next(error);
  }
});
app.post(
  "/api/recipes/:id/versions/:version/restore",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const version = recipeVersionSchema.safeParse(req.params.version);
    if (!id.success || !version.success)
      return res.status(400).json({
        error: {
          code: "INVALID_REQUEST",
          message: "レシピIDまたは版番号を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      const restored = await recipes.restore(id.data, version.data);
      if (restored === "recipe-not-found")
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      if (restored === "version-not-found")
        return res.status(404).json({
          error: {
            code: "RECIPE_VERSION_NOT_FOUND",
            message: "指定した版が見つかりません（保持上限で削除された可能性があります）。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "recipe.restored",
        id.data,
        `v${version.data} → v${restored.version}`,
      );
      res.json({ recipe: restored });
    } catch (error) {
      next(error);
    }
  },
);
// 📄 レシピの複製。保存と同じく owner / editor のみ。
// 新しい ID・第 1 版から始まり、版履歴・Webhook トリガー・
// スケジュールは引き継がない（タグは引き継ぐ）。
app.post(
  "/api/recipes/:id/duplicate",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    // 📌 ボディ省略（空）も受け付ける。名前指定時のみ検証する。
    const parsed = recipeDuplicateSchema.safeParse(req.body ?? {});
    if (!id.success || !parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_REQUEST",
          message: "レシピIDまたは複製名を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      const duplicated = await recipes.duplicate(id.data, parsed.data.name);
      if (!duplicated)
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "recipe.duplicated",
        duplicated.id,
        `${id.data} から複製`,
      );
      res.status(201).json({ recipe: duplicated });
    } catch (error) {
      next(error);
    }
  },
);
// 📌 レシピのお気に入り（ピン留め）。ワークスペース共有の整理用の印で、
// 変更は保存と同じく owner / editor のみ。版・更新日時は進めない。
app.put(
  "/api/recipes/:id/pin",
  requireRole("owner", "editor"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const parsed = recipePinSchema.safeParse(req.body);
    if (!id.success || !parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_REQUEST",
          message: "レシピIDまたは pinned（true / false）を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      const recipe = await recipes.setPinned(id.data, parsed.data.pinned);
      if (!recipe)
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        parsed.data.pinned ? "recipe.pinned" : "recipe.unpinned",
        id.data,
      );
      res.json({ recipe });
    } catch (error) {
      next(error);
    }
  },
);
app.post("/api/recipes/:id/run", rateLimit, async (req, res, next) => {
  const id = recipeIdSchema.safeParse(req.params.id);
  const parsed = runRequestSchema.safeParse(req.body);
  if (!id.success || !parsed.success)
    return res.status(400).json({
      error: {
        code: "INVALID_REQUEST",
        message: "レシピIDまたは入力内容を確認してください。",
      },
      requestId: res.locals.requestId,
    });
  try {
    const recipe = await recipes.get(id.data);
    if (!recipe)
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    res.json(
      await executeAndRecord(
        recipe,
        parsed.data.message,
        undefined,
        undefined,
        undefined,
        runActorFromResponse(res),
      ),
    );
  } catch (error) {
    next(error);
  }
});

// 🪝 Webhook トリガーの管理と実行
// 管理（発行・一覧・失効）は API キーと同じく owner のみ。
// AUTH_REQUIRED=false のローカル利用では従来どおり素通りする。
// 実行はログインの代わりにトリガートークンで認可するため、
// /api/recipes 配下の authRequired には含めず専用パスに置く。
app.get(
  "/api/recipes/:id/triggers",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const query = webhookListQuerySchema.safeParse(req.query);
    if (!id.success)
      return res.status(400).json({
        error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
        requestId: res.locals.requestId,
      });
    if (!query.success)
      return res.status(400).json({
        error: {
          code: "INVALID_QUERY",
          message: "Webhook一覧の絞り込み条件を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      if (!(await recipes.get(id.data)))
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      // 📋 キーワード・状態・利用有無・発行期間で絞り込める。
      // 応答には従来の triggers に総数と集計を足す（互換維持）。
      res.json(
        searchWebhooks(await triggers.listForRecipe(id.data), query.data),
      );
    } catch (error) {
      next(error);
    }
  },
);
app.post(
  "/api/recipes/:id/triggers",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const parsed = triggerCreateSchema.safeParse(req.body);
    if (!id.success || !parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_TRIGGER",
          message: "レシピIDまたはトリガー名を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      if (!(await recipes.get(id.data)))
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      const result = await triggers.create(id.data, parsed.data.name);
      await recordAudit(
        res,
        "trigger.created",
        result.trigger.id,
        `${id.data}: ${result.trigger.name}`,
      );
      // 🔐 生トークンはこの応答で一度だけ返す（保存はハッシュのみ）。
      res.status(201).json({
        ...result,
        path: `/api/webhooks/${result.trigger.id}/run`,
      });
    } catch (error) {
      next(error);
    }
  },
);
app.delete(
  "/api/recipes/:id/triggers/:triggerId",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    if (!id.success)
      return res.status(400).json({
        error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
        requestId: res.locals.requestId,
      });
    try {
      const trigger = await triggers.revoke(
        id.data,
        String(req.params.triggerId),
      );
      if (!trigger)
        return res.status(404).json({
          error: {
            code: "TRIGGER_NOT_FOUND",
            message: "トリガーが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "trigger.revoked",
        trigger.id,
        `${id.data}: ${trigger.name}`,
      );
      res.json({ trigger });
    } catch (error) {
      next(error);
    }
  },
);

// ⏰ 定期実行スケジュールの管理
// 管理（登録・一覧・変更・削除）は Webhook トリガーと同じく owner のみ。
// 実行はサーバー側のタイマーが行い、履歴に source: "schedule" が残る。
const MAX_SCHEDULES_PER_RECIPE = 20;
app.get(
  "/api/recipes/:id/schedules",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const query = scheduleListQuerySchema.safeParse(req.query);
    if (!id.success)
      return res.status(400).json({
        error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
        requestId: res.locals.requestId,
      });
    if (!query.success)
      return res.status(400).json({
        error: {
          code: "INVALID_QUERY",
          message: "スケジュール一覧の絞り込み条件を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    try {
      if (!(await recipes.get(id.data)))
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      // 📋 キーワード・有効状態・最終結果・間隔・次回期間で絞り込める。
      // 応答には従来の schedules に総数と集計を足す（互換維持）。
      res.json(
        searchSchedules(await schedules.listForRecipe(id.data), query.data),
      );
    } catch (error) {
      next(error);
    }
  },
);
app.post(
  "/api/recipes/:id/schedules",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const parsed = scheduleCreateSchema.safeParse(req.body);
    if (!id.success || !parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_SCHEDULE",
          message: "スケジュールの内容を確認してください。",
          ...(parsed.success ? {} : { issues: parsed.error.issues }),
        },
        requestId: res.locals.requestId,
      });
    try {
      if (!(await recipes.get(id.data)))
        return res.status(404).json({
          error: {
            code: "RECIPE_NOT_FOUND",
            message: "レシピが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      if (
        (await schedules.listForRecipe(id.data)).length >=
        MAX_SCHEDULES_PER_RECIPE
      )
        return res.status(409).json({
          error: {
            code: "SCHEDULE_LIMIT",
            message: "このレシピのスケジュール数が上限に達しています。",
          },
          requestId: res.locals.requestId,
        });
      const schedule = await schedules.create(id.data, parsed.data);
      await recordAudit(
        res,
        "schedule.created",
        schedule.id,
        `${id.data}: ${schedule.name}（${schedule.intervalMinutes}分ごと）`,
      );
      res.status(201).json({ schedule });
    } catch (error) {
      next(error);
    }
  },
);
app.patch(
  "/api/recipes/:id/schedules/:scheduleId",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    const parsed = scheduleUpdateSchema.safeParse(req.body);
    if (!id.success || !parsed.success)
      return res.status(400).json({
        error: {
          code: "INVALID_SCHEDULE",
          message: "スケジュールの内容を確認してください。",
          ...(parsed.success ? {} : { issues: parsed.error.issues }),
        },
        requestId: res.locals.requestId,
      });
    try {
      const schedule = await schedules.update(
        id.data,
        String(req.params.scheduleId),
        parsed.data,
      );
      if (!schedule)
        return res.status(404).json({
          error: {
            code: "SCHEDULE_NOT_FOUND",
            message: "スケジュールが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "schedule.updated",
        schedule.id,
        `${id.data}: ${schedule.name}（${schedule.enabled ? "有効" : "無効"}・${schedule.intervalMinutes}分ごと）`,
      );
      res.json({ schedule });
    } catch (error) {
      next(error);
    }
  },
);
app.delete(
  "/api/recipes/:id/schedules/:scheduleId",
  requireRole("owner"),
  async (req, res, next) => {
    const id = recipeIdSchema.safeParse(req.params.id);
    if (!id.success)
      return res.status(400).json({
        error: { code: "INVALID_RECIPE_ID", message: "不正なレシピIDです。" },
        requestId: res.locals.requestId,
      });
    try {
      const schedule = await schedules.delete(
        id.data,
        String(req.params.scheduleId),
      );
      if (!schedule)
        return res.status(404).json({
          error: {
            code: "SCHEDULE_NOT_FOUND",
            message: "スケジュールが見つかりません。",
          },
          requestId: res.locals.requestId,
        });
      await recordAudit(
        res,
        "schedule.deleted",
        schedule.id,
        `${id.data}: ${schedule.name}`,
      );
      res.json({ schedule });
    } catch (error) {
      next(error);
    }
  },
);
app.post("/api/webhooks/:id/run", rateLimit, async (req, res, next) => {
  // 🔐 トークンは Bearer か専用ヘッダーで受け取る。URL クエリには
  // 載せない（アクセスログや履歴に残るため）。
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length).trim()
    : undefined;
  const headerToken = req.headers["x-mojule-trigger-token"];
  const token =
    bearer || (typeof headerToken === "string" ? headerToken.trim() : undefined);
  try {
    const trigger = await triggers.verify(String(req.params.id), token);
    if (!trigger)
      return res.status(401).json({
        error: {
          code: "TRIGGER_UNAUTHORIZED",
          message: "トリガートークンが正しくありません。",
        },
        requestId: res.locals.requestId,
      });
    // 📨 ボディは { message } 形式か、任意の JSON ペイロードを受ける。
    // message が無い場合はペイロード全体を文字列化して入力に渡す。
    // 入力上限は通常実行と同じ 12000 文字（全体の 1MB 上限も効く）。
    const body = req.body as Record<string, unknown> | unknown[] | undefined;
    const message =
      body && !Array.isArray(body) && typeof body.message === "string"
        ? body.message.trim()
        : body && Object.keys(body).length > 0
          ? JSON.stringify(body)
          : "";
    if (!message || message.length > 12000)
      return res.status(400).json({
        error: {
          code: "INVALID_REQUEST",
          message: "入力内容を確認してください。",
        },
        requestId: res.locals.requestId,
      });
    const recipe = await recipes.get(trigger.recipeId);
    if (!recipe)
      return res.status(404).json({
        error: {
          code: "RECIPE_NOT_FOUND",
          message: "レシピが見つかりません。",
        },
        requestId: res.locals.requestId,
      });
    res.json(
      await executeAndRecord(
        recipe,
        message,
        undefined,
        undefined,
        { source: "webhook", triggerId: trigger.id },
        {
          kind: "webhook",
          id: trigger.id,
          name: trigger.name,
          prefix: trigger.prefix,
        },
      ),
    );
  } catch (error) {
    next(error);
  }
});

// 🌐 ▶️ 同期実行 API
// 🔒 /api/run と /api/ask も実行系 API であり、AUTH_REQUIRED=true では
// 認証対象に含める。対象外だと未ログインでも LLM 実行と履歴書き込みができる。
app.post("/api/run", authRequired, rateLimit, async (req, res, next) => {
  const parsed = validateRun(req, res);
  if (!parsed) return;
  try {
    res.json(
      await executeAndRecord(
        parsed.recipe || defaultRecipe,
        parsed.message,
        undefined,
        undefined,
        undefined,
        runActorFromResponse(res),
      ),
    );
  } catch (error) {
    next(error);
  }
});
app.post("/api/ask", authRequired, rateLimit, async (req, res, next) => {
  const parsed = validateRun(req, res);
  if (!parsed) return;
  try {
    const result = await executeAndRecord(
      defaultRecipe,
      parsed.message,
      undefined,
      undefined,
      undefined,
      runActorFromResponse(res),
    );
    res.json({
      answer: result.output.markdown,
      mode: result.mode,
      steps: result.steps,
      timeoutMs: result.timeoutMs,
      runId: result.runId,
      createdAt: result.createdAt,
    });
  } catch (error) {
    next(error);
  }
});

// 📡 未定義の /api/* は SPA フォールバックへ渡さず JSON の 404 を返す。
// HTML が 200 で返ると API クライアントが成否を判別できないため。
app.use("/api", (_req, res) =>
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "APIエンドポイントが見つかりません。",
    },
    requestId: res.locals.requestId,
  }),
);

// 🖥️ フロントエンド配信
if (process.env.NODE_ENV !== "production") {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    root: path.resolve(process.cwd(), "client"),
    server: { middlewareMode: true, hmr: { server } },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const dist = path.resolve(process.cwd(), "dist/public");
  // 🗜️ 事前圧縮した静的アセット配信
  // ハッシュ付きファイル名のアセットは内容が変わらないため長期
  // キャッシュし、index.html は毎回確認させる。圧縮はビルド時に
  // 用意した gzip / Brotli 版を返すだけで、API 応答には触れない
  // （SSE や秘密情報を含む応答を圧縮しないため）。
  const assetTypes: Record<string, string> = {
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8",
  };
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!req.path.startsWith("/assets/")) return next();
    const extension = path.extname(req.path);
    const type = assetTypes[extension];
    if (!type) return next();
    const accepted = String(req.headers["accept-encoding"] || "");
    const encoding = /\bbr\b/.test(accepted)
      ? "br"
      : /\bgzip\b/.test(accepted)
        ? "gz"
        : null;
    if (!encoding) return next();
    const file = path.resolve(dist, `.${req.path}.${encoding}`);
    if (!file.startsWith(`${dist}${path.sep}`) || !existsSync(file))
      return next();
    res.setHeader("Content-Type", type);
    res.setHeader("Content-Encoding", encoding === "br" ? "br" : "gzip");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("Vary", "Accept-Encoding");
    return res.sendFile(file);
  });
  app.use(
    express.static(dist, {
      index: "index.html",
      setHeaders(res, filePath) {
        // 📱 マニフェストは正しい型で返し、Service Worker は毎回確認
        // させて更新を取りこぼさない（古い画面を残さないため）。
        if (filePath.endsWith("manifest.webmanifest"))
          res.setHeader("Content-Type", "application/manifest+json");
        if (filePath.endsWith(`${path.sep}sw.js`))
          res.setHeader("Service-Worker-Allowed", "/");
        if (filePath.includes(`${path.sep}assets${path.sep}`))
          res.setHeader(
            "Cache-Control",
            "public, max-age=31536000, immutable",
          );
        else res.setHeader("Cache-Control", "no-cache");
        res.setHeader("Vary", "Accept-Encoding");
      },
    }),
  );
  // 💡 Express 5 のワイルドカード記法（旧 "*" は path-to-regexp v8 で不可）。
  app.get("/*splat", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    return res.sendFile(path.join(dist, "index.html"));
  });
}

// ⚠️ エラーハンドラ
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message =
    error instanceof Error ? error.message : "サーバーエラーが発生しました";
  // ⚠️ express.json 等が付けた HTTP ステータス（不正な JSON の 400、サイズ超過の
  // 413）は尊重する。一律 502 にするとクライアント起因のエラーを判別できない。
  const carried = (error as { status?: unknown } | null)?.status;
  if (typeof carried === "number" && carried >= 400 && carried < 500)
    return res.status(carried).json({
      error: {
        code: carried === 413 ? "PAYLOAD_TOO_LARGE" : "INVALID_REQUEST",
        message:
          carried === 413
            ? "リクエストが大きすぎます。"
            : "リクエスト形式を確認してください。",
      },
      requestId: res.locals.requestId,
    });
  // 🚦 同時実行数の上限超過は 429 で返し、上限と待機枠を添える。
  if (error instanceof RunConcurrencyLimitError)
    return res.status(429).json({
      error: {
        code: "RUN_CONCURRENCY_LIMITED",
        message,
        limit: error.limit,
        queueMax: error.queueMax,
      },
      requestId: res.locals.requestId,
    });
  // ⏱️ タイムアウトは 504 で返し、通常の上流失敗と区別する。
  if (error instanceof RunTimeoutError)
    return res.status(504).json({
      error: { code: "RUN_TIMEOUT", message, timeoutMs: error.timeoutMs },
      requestId: res.locals.requestId,
    });
  // ⚠️ レシピ検証の失敗は "Invalid recipe: ..." / "Unknown module" で始まる。
  // それ以外は上流（LLM 等）の失敗として 502 に分類する。
  const status =
    message.startsWith("Unknown module") || message.startsWith("Invalid recipe")
      ? 400
      : 502;
  res.status(status).json({
    error: {
      code: status === 400 ? "INVALID_RECIPE" : "UPSTREAM_ERROR",
      message,
    },
    requestId: res.locals.requestId,
  });
});

// 🧹 起動時に実行履歴の保持ポリシーを適用する。整理の失敗で
// サーバー自体は止めず、ログにだけ残す。
void runs.prune().catch((error) => {
  console.error("run history prune failed:", error);
});

// 💾 終了済みジョブの履歴を読み戻し、保持ポリシーを適用する。
// 読み込みの失敗でサーバー自体は止めず、ログにだけ残す。
void jobs.init().catch((error) => {
  console.error("job history load failed:", error);
});

// ⏱️ 同期実行の応答がサーバー既定のタイムアウトより先に切れないよう、
// 既定が長い場合はその分だけ広げる（レシピ個別にさらに長い指定を
// した同期実行は、この上限で応答が切れる場合がある。実行自体の
// タイムアウトと履歴記録はそのまま適用される）。
server.requestTimeout = Math.max(
  35_000,
  runTimeoutDefaultMs > 0 ? runTimeoutDefaultMs + 5_000 : 0,
);
server.headersTimeout = 40_000;
server.listen(port, "0.0.0.0", () =>
  console.log(`mojuleagent listening on http://localhost:${port}`),
);

// ⏰ 定期実行の開始。登録が無ければ何も実行されない。
// レシピが見つからない場合はスケジュールを無効化して止める。
startScheduleRunner(async (schedule) => {
  const recipe = await recipes.get(schedule.recipeId);
  if (!recipe) {
    await schedules.disable(schedule.id, "レシピが見つかりません");
    throw new Error("レシピが見つかりません");
  }
  await executeAndRecord(
    recipe,
    schedule.message,
    undefined,
    undefined,
    { source: "schedule", scheduleId: schedule.id },
    { kind: "schedule", id: schedule.id, name: schedule.name },
  );
});

function shutdown(signal: string) {
  console.log(`${signal}: shutting down`);
  stopScheduleRunner();
  server.close((error) => {
    if (error) {
      console.error(error);
      process.exitCode = 1;
    }
  });
}
process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
