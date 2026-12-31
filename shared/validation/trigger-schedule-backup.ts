// ✅ リクエスト入力のスキーマ（トリガー・スケジュール・バックアップ）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { isoDateTime, moduleId, recipeIdSchema, recipeSchema, recipeTagsSchema, recipeTimeoutSchema } from "./common";

// 🪝 Webhook トリガーの発行。名前は一覧での識別用で、
// トークン自体はサーバー側で生成する。
export const triggerCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

// ⏰ 定期実行スケジュール。間隔は 1 分〜1 週間、入力は通常実行と同じ上限。
// startsAt は初回実行時刻で、過去を指定すると次の確認で 1 回実行される。
const scheduleShape = {
  name: z.string().trim().min(1).max(80),
  message: z.string().trim().min(1).max(12000),
  intervalMinutes: z.number().int().min(1).max(10080),
  enabled: z.boolean().optional(),
  startsAt: isoDateTime.optional(),
};
export const scheduleCreateSchema = z.object(scheduleShape).strict();
export const scheduleUpdateSchema = z
  .object({
    name: scheduleShape.name.optional(),
    message: scheduleShape.message.optional(),
    intervalMinutes: scheduleShape.intervalMinutes.optional(),
    enabled: z.boolean().optional(),
    startsAt: isoDateTime.optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, {
    message: "at least one field is required",
  });

// 💾 ワークスペースのバックアップ／復元。
// 書き出し形式は schemaVersion で版管理し、復元時は項目ごとに検証する。
// 秘密情報（パスワードハッシュ・トークンハッシュ・API キー等）は
// 形式自体に含めず、未知フィールドを持つ項目は取り込まない。
export const backupRestoreQuerySchema = z
  .object({ mode: z.enum(["skip", "overwrite"]).default("skip") })
  .strict();

const backupId = z.string().min(1).max(120);
export const backupRecipeVersionSchema = z
  .object({
    version: z.number().int().min(1).max(1_000_000),
    savedAt: isoDateTime,
    source: z.enum(["save", "restore"]),
    restoredFromVersion: z.number().int().min(1).max(1_000_000).optional(),
    recipe: recipeSchema,
  })
  .strict();
export const backupRecipeSchema = z
  .object({
    id: recipeIdSchema,
    name: z.string().min(1).max(160),
    description: z.string().max(500),
    tags: recipeTagsSchema,
    // ⏱️ タイムアウトも版履歴・バックアップと一緒に保つ。
    // 持たない旧バックアップはサーバー既定に従う。
    timeoutMs: recipeTimeoutSchema.optional(),
    nodes: recipeSchema.shape.nodes,
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
    version: z.number().int().min(1).max(1_000_000),
    // 📌 お気に入りはワークスペース共有の整理情報として含める。
    // 持たない旧バックアップは未ピンとして取り込む。
    pinned: z.boolean().default(false),
    pinnedAt: isoDateTime.optional(),
    history: z.array(backupRecipeVersionSchema).max(20).optional(),
  })
  .strict();
export const backupScheduleSchema = z
  .object({
    id: backupId,
    recipeId: recipeIdSchema,
    name: z.string().trim().min(1).max(80),
    message: z.string().trim().min(1).max(12000),
    intervalMinutes: z.number().int().min(1).max(10080),
    enabled: z.boolean(),
    nextRunAt: isoDateTime,
    lastRunAt: isoDateTime.optional(),
    lastStatus: z.enum(["success", "failed", "skipped"]).optional(),
    lastError: z.string().max(2000).optional(),
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  })
  .strict();
const backupModuleValue = z.union([
  z.string().max(100_000),
  z.number(),
  z.boolean(),
  z.null(),
  z.record(z.string(), z.unknown()),
]);
export const backupRunSchema = z
  .object({
    id: backupId,
    recipeId: recipeIdSchema,
    message: z.string().max(12000),
    createdAt: isoDateTime,
    status: z.enum(["success", "failed"]).optional(),
    error: z.string().max(10000).optional(),
    // ⏱️ タイムアウト失敗の識別。持たない旧レコードは通常の失敗。
    errorCode: z.enum(["TIMEOUT", "CONCURRENCY_LIMIT"]).optional(),
    source: z.enum(["webhook", "schedule"]).optional(),
    triggerId: backupId.optional(),
    scheduleId: backupId.optional(),
    recipeVersion: z.number().int().min(1).max(1_000_000).optional(),
    // 📊 実行者の識別情報（ID・名前・接頭辞のみ。秘密情報は含めない）。
    // 持たない旧バックアップは帰属不明として取り込む。
    actor: z
      .object({
        kind: z.enum([
          "member",
          "api_key",
          "webhook",
          "schedule",
          "anonymous",
          "unknown",
        ]),
        id: backupId.optional(),
        name: z.string().min(1).max(160).optional(),
        prefix: z.string().min(1).max(40).optional(),
        role: z.enum(["owner", "editor", "viewer"]).optional(),
        workspaceId: backupId.optional(),
      })
      .strict()
      .optional(),
    result: z
      .object({
        output: z.record(z.string(), backupModuleValue),
        steps: z
          .array(
            z
              .object({
                nodeId: z.string().min(1).max(120),
                moduleId,
                input: z.record(z.string(), backupModuleValue),
                output: z.record(z.string(), backupModuleValue),
                durationMs: z.number().min(0).max(3_600_000),
              })
              .strict(),
          )
          .max(24),
        mode: z.enum(["demo", "llm"]),
      })
      .strict(),
  })
  .strict();
// 👥 メンバーは参照情報としてだけ書き出す。パスワードを持たないため
// 復元ではアカウントを作成せず、件数だけを報告する。
export const backupMemberSchema = z
  .object({
    name: z.string().min(1).max(80),
    email: z.string().email().max(240),
    role: z.enum(["owner", "editor", "viewer"]),
  })
  .strict();
// 📤 レシピ単体の書き出し／取り込み。レシピ本体はワークスペース
// バックアップ内の項目（backupRecipeSchema）と同一形式にし、
// 版履歴・タグ・お気に入りまで含める。Webhook トリガーと
// スケジュールは資格情報・自動実行に直結するため形式に含めない。
export const recipeExportSchema = z
  .object({
    schemaVersion: z.literal(1),
    kind: z.literal("mojule.recipe"),
    exportedAt: isoDateTime,
    appVersion: z.string().min(1).max(40).optional(),
    recipe: backupRecipeSchema,
    excluded: z.array(z.string().max(80)).max(20).optional(),
  })
  .strict();
export const workspaceBackupSchema = z
  .object({
    schemaVersion: z.literal(1),
    exportedAt: isoDateTime,
    appVersion: z.string().min(1).max(40).optional(),
    workspace: z.object({ name: z.string().trim().min(1).max(120) }).strict(),
    recipes: z.array(z.unknown()).max(500),
    schedules: z.array(z.unknown()).max(1000),
    runs: z.array(z.unknown()).max(1000),
    members: z.array(z.unknown()).max(500),
    excluded: z.array(z.string().max(80)).max(20).optional(),
  })
  .strict();
