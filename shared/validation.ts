// ✅ リクエスト入力のスキーマ
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。
// 上限値（文字数・ノード数）は API の公開仕様の一部として固定する。

import { z } from "zod";

// 🧩 モジュール ID はドット区切りの小文字識別子に限る。
const moduleId = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/);

// 📖 レシピ ID は保存時とパス参照時で同じ規則にする。保存時だけ緩いと、
// 作成できたのに GET / PUT / DELETE / run で到達できないレシピが生まれる。
const recipeIdPattern = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

export const recipeSchema = z
  .object({
    id: z.string().min(1).max(120).regex(recipeIdPattern),
    name: z.string().min(1).max(160),
    description: z.string().max(500),
    nodes: z
      .array(
        z.object({
          id: z.string().min(1).max(120),
          moduleId,
          config: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .min(1)
      .max(24),
  })
  // 🔑 ノード ID の重複は接続検証では拾いきれないため、スキーマ側でも弾く。
  .superRefine((recipe, context) => {
    const ids = new Set<string>();
    for (const [index, node] of recipe.nodes.entries()) {
      if (ids.has(node.id))
        context.addIssue({
          code: "custom",
          path: ["nodes", index, "id"],
          message: "node id must be unique",
        });
      ids.add(node.id);
    }
  });

export const runRequestSchema = z.object({
  message: z.string().trim().min(1, "message is required").max(12000),
  recipe: recipeSchema.optional(),
});

export const recipeIdSchema = z.string().min(1).max(120).regex(recipeIdPattern);

// 🕘 版番号は 1 以上の整数。パス文字列のまま検証し、数値へ変換して返す。
export const recipeVersionSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/)
  .transform((value) => Number(value));

// 📜 実行履歴の検索条件。クエリ文字列はすべて文字列で届くため、
// 数値は coerce し、日時は ISO 形式として検証してから比較に使う。
const isoDateTime = z
  .string()
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), "invalid datetime")
  .transform((value) => new Date(value).toISOString());
const runFilterShape = {
  q: z.string().trim().min(1).max(200).optional(),
  recipeId: recipeIdSchema.optional(),
  status: z.enum(["success", "failed"]).optional(),
  mode: z.enum(["demo", "llm"]).optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).max(10000).optional(),
};
const fromBeforeTo = (query: { from?: string; to?: string }) =>
  !query.from || !query.to || query.from <= query.to;
export const runQuerySchema = z
  .object(runFilterShape)
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" });
export const runExportQuerySchema = z
  .object({
    ...runFilterShape,
    format: z.enum(["json", "csv"]).default("json"),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" });
export const recipeSaveSchema = recipeSchema;

// 🔐 認証まわりのスキーマ
export const registerSchema = z.object({
  email: z.string().email().max(240),
  password: z.string().min(8).max(200),
  name: z.string().min(1).max(80),
});
export const loginSchema = z.object({
  email: z.string().email().max(240),
  password: z.string().min(1).max(200),
});
export const invitationSchema = z.object({
  email: z.string().email().max(240),
  name: z.string().min(1).max(80),
  role: z.enum(["editor", "viewer"]),
});
export const acceptInvitationSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(200),
});
export const roleUpdateSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});
export const apiKeySchema = z.object({ name: z.string().min(1).max(80) });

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
