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

// 🏷️ タグは前後の空白を落とし、大文字小文字を区別せず重複を取り除く。
// 件数・文字数の上限は API の公開仕様として固定する。
export const MAX_RECIPE_TAGS = 10;
export const MAX_RECIPE_TAG_LENGTH = 40;
const recipeTagsSchema = z
  .array(z.string().trim().min(1).max(MAX_RECIPE_TAG_LENGTH))
  .max(MAX_RECIPE_TAGS)
  .transform((tags) => {
    const seen = new Set<string>();
    return tags.filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })
  .default([]);

// ⏱️ レシピ実行のタイムアウト。0 は無制限の明示指定で、
// 設定する場合は 100 ミリ秒〜1 時間。省略時はサーバー既定に従う。
export const RECIPE_TIMEOUT_MIN_MS = 100;
export const RECIPE_TIMEOUT_MAX_MS = 3_600_000;
export const recipeTimeoutSchema = z
  .number()
  .int()
  .refine(
    (value) =>
      value === 0 ||
      (value >= RECIPE_TIMEOUT_MIN_MS && value <= RECIPE_TIMEOUT_MAX_MS),
    "timeoutMs must be 0 or between 100 and 3600000",
  );

export const recipeSchema = z
  .object({
    id: z.string().min(1).max(120).regex(recipeIdPattern),
    name: z.string().min(1).max(160),
    description: z.string().max(500),
    tags: recipeTagsSchema,
    timeoutMs: recipeTimeoutSchema.optional(),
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
// ✅ 真偽クエリは "true" / "false" の文字列だけを受け付ける。
const booleanQuery = z
  .enum(["true", "false"])
  .transform((value) => value === "true");
const runFilterShape = {
  q: z.string().trim().min(1).max(200).optional(),
  // 🔎 キーワードの対象。省略時はすべて。q は複数語・引用句・除外語。
  match: z
    .enum([
      "all",
      "id",
      "message",
      "recipe",
      "output",
      "error",
      "actor",
      "module",
    ])
    .optional(),
  recipeId: recipeIdSchema.optional(),
  excludeRecipeId: recipeIdSchema.optional(),
  status: z.enum(["success", "failed"]).optional(),
  excludeStatus: z.enum(["success", "failed"]).optional(),
  mode: z.enum(["demo", "llm"]).optional(),
  excludeMode: z.enum(["demo", "llm"]).optional(),
  // 👤 実行者の種別・ID・キーワード（名前・接頭辞・ロールへの部分一致）。
  actorKind: z
    .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
    .optional(),
  excludeActorKind: z
    .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
    .optional(),
  actorId: z.string().trim().min(1).max(200).optional(),
  actor: z.string().trim().min(1).max(200).optional(),
  // 🪝 起動経路。direct は Webhook・定期実行以外（旧履歴含む）。
  source: z.enum(["direct", "webhook", "schedule"]).optional(),
  excludeSource: z.enum(["direct", "webhook", "schedule"]).optional(),
  errorCode: z.enum(["TIMEOUT", "CONCURRENCY_LIMIT"]).optional(),
  excludeErrorCode: z.enum(["TIMEOUT", "CONCURRENCY_LIMIT"]).optional(),
  // 👥 実行者のロールとその除外（記録が無い実行は対象外）。
  role: z.string().trim().min(1).max(100).optional(),
  excludeRole: z.string().trim().min(1).max(100).optional(),
  // 🗓️ 実行年（UTC）とその除外。
  createdYear: z.coerce.number().int().min(1970).max(9999).optional(),
  excludeCreatedYear: z.coerce.number().int().min(1970).max(9999).optional(),
  // 📊 成否×モードの複合区分とその除外、実行月（UTC）とその除外。
  resultKind: z
    .enum(["success-demo", "success-llm", "failed-demo", "failed-llm"])
    .optional(),
  excludeResultKind: z
    .enum(["success-demo", "success-llm", "failed-demo", "failed-llm"])
    .optional(),
  createdMonth: z.coerce.number().int().min(1).max(12).optional(),
  excludeCreatedMonth: z.coerce.number().int().min(1).max(12).optional(),
  // 🔤 出力・エラー文の文字数（コードポイント数）の範囲。
  // エラーが無い実行は 0 文字として数える。
  minOutputLength: z.coerce.number().int().min(0).max(1000000).optional(),
  maxOutputLength: z.coerce.number().int().min(0).max(1000000).optional(),
  minErrorLength: z.coerce.number().int().min(0).max(1000000).optional(),
  maxErrorLength: z.coerce.number().int().min(0).max(1000000).optional(),
  // 🔤 入力の文字数（コードポイント数）の範囲。
  minMessageLength: z.coerce.number().int().min(0).max(12000).optional(),
  maxMessageLength: z.coerce.number().int().min(0).max(12000).optional(),
  // 📊 起動経路×成否の実行区分・実行年月（UTC）・実行曜日（UTC）と、
  // ID／レシピID／実行者名の文字数範囲。
  originKind: z
    .enum([
      "direct-success",
      "direct-failed",
      "webhook-success",
      "webhook-failed",
      "schedule-success",
      "schedule-failed",
    ])
    .optional(),
  excludeOriginKind: z
    .enum([
      "direct-success",
      "direct-failed",
      "webhook-success",
      "webhook-failed",
      "schedule-success",
      "schedule-failed",
    ])
    .optional(),
  createdYearMonth: z
    .string()
    .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
    .optional(),
  excludeCreatedYearMonth: z
    .string()
    .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
    .optional(),
  createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
  excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
  minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
  minRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
  minActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
  // 📊 起動経路×成否×モードの詳細区分・実行日（UTC）と、
  // ID／レシピID／実行者名の合計・最長項目の文字数範囲。
  detailCategory: z
    .enum([
      "direct-success-demo",
      "direct-success-llm",
      "direct-failed-demo",
      "direct-failed-llm",
      "webhook-success-demo",
      "webhook-success-llm",
      "webhook-failed-demo",
      "webhook-failed-llm",
      "schedule-success-demo",
      "schedule-success-llm",
      "schedule-failed-demo",
      "schedule-failed-llm",
    ])
    .optional(),
  excludeDetailCategory: z
    .enum([
      "direct-success-demo",
      "direct-success-llm",
      "direct-failed-demo",
      "direct-failed-llm",
      "webhook-success-demo",
      "webhook-success-llm",
      "webhook-failed-demo",
      "webhook-failed-llm",
      "schedule-success-demo",
      "schedule-success-llm",
      "schedule-failed-demo",
      "schedule-failed-llm",
    ])
    .optional(),
  createdDay: z.coerce.number().int().min(1).max(31).optional(),
  excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
  minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
  maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
  minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
  // 📊 詳細区分×レシピ版記録の有無の拡張区分・実行時（UTC）と、
  // ID／レシピID／実行者名の最短項目の文字数範囲。
  extendedCategory: z
    .enum([
      "direct-success-demo-versioned",
      "direct-success-demo-unversioned",
      "direct-success-llm-versioned",
      "direct-success-llm-unversioned",
      "direct-failed-demo-versioned",
      "direct-failed-demo-unversioned",
      "direct-failed-llm-versioned",
      "direct-failed-llm-unversioned",
      "webhook-success-demo-versioned",
      "webhook-success-demo-unversioned",
      "webhook-success-llm-versioned",
      "webhook-success-llm-unversioned",
      "webhook-failed-demo-versioned",
      "webhook-failed-demo-unversioned",
      "webhook-failed-llm-versioned",
      "webhook-failed-llm-unversioned",
      "schedule-success-demo-versioned",
      "schedule-success-demo-unversioned",
      "schedule-success-llm-versioned",
      "schedule-success-llm-unversioned",
      "schedule-failed-demo-versioned",
      "schedule-failed-demo-unversioned",
      "schedule-failed-llm-versioned",
      "schedule-failed-llm-unversioned",
    ])
    .optional(),
  excludeExtendedCategory: z
    .enum([
      "direct-success-demo-versioned",
      "direct-success-demo-unversioned",
      "direct-success-llm-versioned",
      "direct-success-llm-unversioned",
      "direct-failed-demo-versioned",
      "direct-failed-demo-unversioned",
      "direct-failed-llm-versioned",
      "direct-failed-llm-unversioned",
      "webhook-success-demo-versioned",
      "webhook-success-demo-unversioned",
      "webhook-success-llm-versioned",
      "webhook-success-llm-unversioned",
      "webhook-failed-demo-versioned",
      "webhook-failed-demo-unversioned",
      "webhook-failed-llm-versioned",
      "webhook-failed-llm-unversioned",
      "schedule-success-demo-versioned",
      "schedule-success-demo-unversioned",
      "schedule-success-llm-versioned",
      "schedule-success-llm-unversioned",
      "schedule-failed-demo-versioned",
      "schedule-failed-demo-unversioned",
      "schedule-failed-llm-versioned",
      "schedule-failed-llm-unversioned",
    ])
    .optional(),
  createdHour: z.coerce.number().int().min(0).max(23).optional(),
  excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
  minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
  // 📊 拡張区分×実行者名の空白の有無の全区分・実行分（UTC）と、
  // ID／レシピID／実行者名の最長と最短の文字数差の範囲。
  fullCategory: z
      .enum([
        "direct-success-demo-versioned-spaced",
        "direct-success-demo-versioned-compact",
        "direct-success-demo-unversioned-spaced",
        "direct-success-demo-unversioned-compact",
        "direct-success-llm-versioned-spaced",
        "direct-success-llm-versioned-compact",
        "direct-success-llm-unversioned-spaced",
        "direct-success-llm-unversioned-compact",
        "direct-failed-demo-versioned-spaced",
        "direct-failed-demo-versioned-compact",
        "direct-failed-demo-unversioned-spaced",
        "direct-failed-demo-unversioned-compact",
        "direct-failed-llm-versioned-spaced",
        "direct-failed-llm-versioned-compact",
        "direct-failed-llm-unversioned-spaced",
        "direct-failed-llm-unversioned-compact",
        "webhook-success-demo-versioned-spaced",
        "webhook-success-demo-versioned-compact",
        "webhook-success-demo-unversioned-spaced",
        "webhook-success-demo-unversioned-compact",
        "webhook-success-llm-versioned-spaced",
        "webhook-success-llm-versioned-compact",
        "webhook-success-llm-unversioned-spaced",
        "webhook-success-llm-unversioned-compact",
        "webhook-failed-demo-versioned-spaced",
        "webhook-failed-demo-versioned-compact",
        "webhook-failed-demo-unversioned-spaced",
        "webhook-failed-demo-unversioned-compact",
        "webhook-failed-llm-versioned-spaced",
        "webhook-failed-llm-versioned-compact",
        "webhook-failed-llm-unversioned-spaced",
        "webhook-failed-llm-unversioned-compact",
        "schedule-success-demo-versioned-spaced",
        "schedule-success-demo-versioned-compact",
        "schedule-success-demo-unversioned-spaced",
        "schedule-success-demo-unversioned-compact",
        "schedule-success-llm-versioned-spaced",
        "schedule-success-llm-versioned-compact",
        "schedule-success-llm-unversioned-spaced",
        "schedule-success-llm-unversioned-compact",
        "schedule-failed-demo-versioned-spaced",
        "schedule-failed-demo-versioned-compact",
        "schedule-failed-demo-unversioned-spaced",
        "schedule-failed-demo-unversioned-compact",
        "schedule-failed-llm-versioned-spaced",
        "schedule-failed-llm-versioned-compact",
        "schedule-failed-llm-unversioned-spaced",
        "schedule-failed-llm-unversioned-compact",
      ])
      .optional(),
  excludeFullCategory: z
      .enum([
        "direct-success-demo-versioned-spaced",
        "direct-success-demo-versioned-compact",
        "direct-success-demo-unversioned-spaced",
        "direct-success-demo-unversioned-compact",
        "direct-success-llm-versioned-spaced",
        "direct-success-llm-versioned-compact",
        "direct-success-llm-unversioned-spaced",
        "direct-success-llm-unversioned-compact",
        "direct-failed-demo-versioned-spaced",
        "direct-failed-demo-versioned-compact",
        "direct-failed-demo-unversioned-spaced",
        "direct-failed-demo-unversioned-compact",
        "direct-failed-llm-versioned-spaced",
        "direct-failed-llm-versioned-compact",
        "direct-failed-llm-unversioned-spaced",
        "direct-failed-llm-unversioned-compact",
        "webhook-success-demo-versioned-spaced",
        "webhook-success-demo-versioned-compact",
        "webhook-success-demo-unversioned-spaced",
        "webhook-success-demo-unversioned-compact",
        "webhook-success-llm-versioned-spaced",
        "webhook-success-llm-versioned-compact",
        "webhook-success-llm-unversioned-spaced",
        "webhook-success-llm-unversioned-compact",
        "webhook-failed-demo-versioned-spaced",
        "webhook-failed-demo-versioned-compact",
        "webhook-failed-demo-unversioned-spaced",
        "webhook-failed-demo-unversioned-compact",
        "webhook-failed-llm-versioned-spaced",
        "webhook-failed-llm-versioned-compact",
        "webhook-failed-llm-unversioned-spaced",
        "webhook-failed-llm-unversioned-compact",
        "schedule-success-demo-versioned-spaced",
        "schedule-success-demo-versioned-compact",
        "schedule-success-demo-unversioned-spaced",
        "schedule-success-demo-unversioned-compact",
        "schedule-success-llm-versioned-spaced",
        "schedule-success-llm-versioned-compact",
        "schedule-success-llm-unversioned-spaced",
        "schedule-success-llm-unversioned-compact",
        "schedule-failed-demo-versioned-spaced",
        "schedule-failed-demo-versioned-compact",
        "schedule-failed-demo-unversioned-spaced",
        "schedule-failed-demo-unversioned-compact",
        "schedule-failed-llm-versioned-spaced",
        "schedule-failed-llm-versioned-compact",
        "schedule-failed-llm-unversioned-spaced",
        "schedule-failed-llm-unversioned-compact",
      ])
      .optional(),
  createdMinute: z.coerce.number().int().min(0).max(59).optional(),
  excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
  minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
  maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
  // 📊 全区分×エラー文の記録の有無の完全区分・実行秒（UTC）と、
  // ID／レシピID／実行者名の中央値項目、実行者名・入力の単語数の範囲。
  completeCategory: z
    .enum([
        "direct-success-demo-versioned-spaced-with-error",
        "direct-success-demo-versioned-spaced-without-error",
        "direct-success-demo-versioned-compact-with-error",
        "direct-success-demo-versioned-compact-without-error",
        "direct-success-demo-unversioned-spaced-with-error",
        "direct-success-demo-unversioned-spaced-without-error",
        "direct-success-demo-unversioned-compact-with-error",
        "direct-success-demo-unversioned-compact-without-error",
        "direct-success-llm-versioned-spaced-with-error",
        "direct-success-llm-versioned-spaced-without-error",
        "direct-success-llm-versioned-compact-with-error",
        "direct-success-llm-versioned-compact-without-error",
        "direct-success-llm-unversioned-spaced-with-error",
        "direct-success-llm-unversioned-spaced-without-error",
        "direct-success-llm-unversioned-compact-with-error",
        "direct-success-llm-unversioned-compact-without-error",
        "direct-failed-demo-versioned-spaced-with-error",
        "direct-failed-demo-versioned-spaced-without-error",
        "direct-failed-demo-versioned-compact-with-error",
        "direct-failed-demo-versioned-compact-without-error",
        "direct-failed-demo-unversioned-spaced-with-error",
        "direct-failed-demo-unversioned-spaced-without-error",
        "direct-failed-demo-unversioned-compact-with-error",
        "direct-failed-demo-unversioned-compact-without-error",
        "direct-failed-llm-versioned-spaced-with-error",
        "direct-failed-llm-versioned-spaced-without-error",
        "direct-failed-llm-versioned-compact-with-error",
        "direct-failed-llm-versioned-compact-without-error",
        "direct-failed-llm-unversioned-spaced-with-error",
        "direct-failed-llm-unversioned-spaced-without-error",
        "direct-failed-llm-unversioned-compact-with-error",
        "direct-failed-llm-unversioned-compact-without-error",
        "webhook-success-demo-versioned-spaced-with-error",
        "webhook-success-demo-versioned-spaced-without-error",
        "webhook-success-demo-versioned-compact-with-error",
        "webhook-success-demo-versioned-compact-without-error",
        "webhook-success-demo-unversioned-spaced-with-error",
        "webhook-success-demo-unversioned-spaced-without-error",
        "webhook-success-demo-unversioned-compact-with-error",
        "webhook-success-demo-unversioned-compact-without-error",
        "webhook-success-llm-versioned-spaced-with-error",
        "webhook-success-llm-versioned-spaced-without-error",
        "webhook-success-llm-versioned-compact-with-error",
        "webhook-success-llm-versioned-compact-without-error",
        "webhook-success-llm-unversioned-spaced-with-error",
        "webhook-success-llm-unversioned-spaced-without-error",
        "webhook-success-llm-unversioned-compact-with-error",
        "webhook-success-llm-unversioned-compact-without-error",
        "webhook-failed-demo-versioned-spaced-with-error",
        "webhook-failed-demo-versioned-spaced-without-error",
        "webhook-failed-demo-versioned-compact-with-error",
        "webhook-failed-demo-versioned-compact-without-error",
        "webhook-failed-demo-unversioned-spaced-with-error",
        "webhook-failed-demo-unversioned-spaced-without-error",
        "webhook-failed-demo-unversioned-compact-with-error",
        "webhook-failed-demo-unversioned-compact-without-error",
        "webhook-failed-llm-versioned-spaced-with-error",
        "webhook-failed-llm-versioned-spaced-without-error",
        "webhook-failed-llm-versioned-compact-with-error",
        "webhook-failed-llm-versioned-compact-without-error",
        "webhook-failed-llm-unversioned-spaced-with-error",
        "webhook-failed-llm-unversioned-spaced-without-error",
        "webhook-failed-llm-unversioned-compact-with-error",
        "webhook-failed-llm-unversioned-compact-without-error",
        "schedule-success-demo-versioned-spaced-with-error",
        "schedule-success-demo-versioned-spaced-without-error",
        "schedule-success-demo-versioned-compact-with-error",
        "schedule-success-demo-versioned-compact-without-error",
        "schedule-success-demo-unversioned-spaced-with-error",
        "schedule-success-demo-unversioned-spaced-without-error",
        "schedule-success-demo-unversioned-compact-with-error",
        "schedule-success-demo-unversioned-compact-without-error",
        "schedule-success-llm-versioned-spaced-with-error",
        "schedule-success-llm-versioned-spaced-without-error",
        "schedule-success-llm-versioned-compact-with-error",
        "schedule-success-llm-versioned-compact-without-error",
        "schedule-success-llm-unversioned-spaced-with-error",
        "schedule-success-llm-unversioned-spaced-without-error",
        "schedule-success-llm-unversioned-compact-with-error",
        "schedule-success-llm-unversioned-compact-without-error",
        "schedule-failed-demo-versioned-spaced-with-error",
        "schedule-failed-demo-versioned-spaced-without-error",
        "schedule-failed-demo-versioned-compact-with-error",
        "schedule-failed-demo-versioned-compact-without-error",
        "schedule-failed-demo-unversioned-spaced-with-error",
        "schedule-failed-demo-unversioned-spaced-without-error",
        "schedule-failed-demo-unversioned-compact-with-error",
        "schedule-failed-demo-unversioned-compact-without-error",
        "schedule-failed-llm-versioned-spaced-with-error",
        "schedule-failed-llm-versioned-spaced-without-error",
        "schedule-failed-llm-versioned-compact-with-error",
        "schedule-failed-llm-versioned-compact-without-error",
        "schedule-failed-llm-unversioned-spaced-with-error",
        "schedule-failed-llm-unversioned-spaced-without-error",
        "schedule-failed-llm-unversioned-compact-with-error",
        "schedule-failed-llm-unversioned-compact-without-error",
      ])
    .optional(),
  excludeCompleteCategory: z
    .enum([
        "direct-success-demo-versioned-spaced-with-error",
        "direct-success-demo-versioned-spaced-without-error",
        "direct-success-demo-versioned-compact-with-error",
        "direct-success-demo-versioned-compact-without-error",
        "direct-success-demo-unversioned-spaced-with-error",
        "direct-success-demo-unversioned-spaced-without-error",
        "direct-success-demo-unversioned-compact-with-error",
        "direct-success-demo-unversioned-compact-without-error",
        "direct-success-llm-versioned-spaced-with-error",
        "direct-success-llm-versioned-spaced-without-error",
        "direct-success-llm-versioned-compact-with-error",
        "direct-success-llm-versioned-compact-without-error",
        "direct-success-llm-unversioned-spaced-with-error",
        "direct-success-llm-unversioned-spaced-without-error",
        "direct-success-llm-unversioned-compact-with-error",
        "direct-success-llm-unversioned-compact-without-error",
        "direct-failed-demo-versioned-spaced-with-error",
        "direct-failed-demo-versioned-spaced-without-error",
        "direct-failed-demo-versioned-compact-with-error",
        "direct-failed-demo-versioned-compact-without-error",
        "direct-failed-demo-unversioned-spaced-with-error",
        "direct-failed-demo-unversioned-spaced-without-error",
        "direct-failed-demo-unversioned-compact-with-error",
        "direct-failed-demo-unversioned-compact-without-error",
        "direct-failed-llm-versioned-spaced-with-error",
        "direct-failed-llm-versioned-spaced-without-error",
        "direct-failed-llm-versioned-compact-with-error",
        "direct-failed-llm-versioned-compact-without-error",
        "direct-failed-llm-unversioned-spaced-with-error",
        "direct-failed-llm-unversioned-spaced-without-error",
        "direct-failed-llm-unversioned-compact-with-error",
        "direct-failed-llm-unversioned-compact-without-error",
        "webhook-success-demo-versioned-spaced-with-error",
        "webhook-success-demo-versioned-spaced-without-error",
        "webhook-success-demo-versioned-compact-with-error",
        "webhook-success-demo-versioned-compact-without-error",
        "webhook-success-demo-unversioned-spaced-with-error",
        "webhook-success-demo-unversioned-spaced-without-error",
        "webhook-success-demo-unversioned-compact-with-error",
        "webhook-success-demo-unversioned-compact-without-error",
        "webhook-success-llm-versioned-spaced-with-error",
        "webhook-success-llm-versioned-spaced-without-error",
        "webhook-success-llm-versioned-compact-with-error",
        "webhook-success-llm-versioned-compact-without-error",
        "webhook-success-llm-unversioned-spaced-with-error",
        "webhook-success-llm-unversioned-spaced-without-error",
        "webhook-success-llm-unversioned-compact-with-error",
        "webhook-success-llm-unversioned-compact-without-error",
        "webhook-failed-demo-versioned-spaced-with-error",
        "webhook-failed-demo-versioned-spaced-without-error",
        "webhook-failed-demo-versioned-compact-with-error",
        "webhook-failed-demo-versioned-compact-without-error",
        "webhook-failed-demo-unversioned-spaced-with-error",
        "webhook-failed-demo-unversioned-spaced-without-error",
        "webhook-failed-demo-unversioned-compact-with-error",
        "webhook-failed-demo-unversioned-compact-without-error",
        "webhook-failed-llm-versioned-spaced-with-error",
        "webhook-failed-llm-versioned-spaced-without-error",
        "webhook-failed-llm-versioned-compact-with-error",
        "webhook-failed-llm-versioned-compact-without-error",
        "webhook-failed-llm-unversioned-spaced-with-error",
        "webhook-failed-llm-unversioned-spaced-without-error",
        "webhook-failed-llm-unversioned-compact-with-error",
        "webhook-failed-llm-unversioned-compact-without-error",
        "schedule-success-demo-versioned-spaced-with-error",
        "schedule-success-demo-versioned-spaced-without-error",
        "schedule-success-demo-versioned-compact-with-error",
        "schedule-success-demo-versioned-compact-without-error",
        "schedule-success-demo-unversioned-spaced-with-error",
        "schedule-success-demo-unversioned-spaced-without-error",
        "schedule-success-demo-unversioned-compact-with-error",
        "schedule-success-demo-unversioned-compact-without-error",
        "schedule-success-llm-versioned-spaced-with-error",
        "schedule-success-llm-versioned-spaced-without-error",
        "schedule-success-llm-versioned-compact-with-error",
        "schedule-success-llm-versioned-compact-without-error",
        "schedule-success-llm-unversioned-spaced-with-error",
        "schedule-success-llm-unversioned-spaced-without-error",
        "schedule-success-llm-unversioned-compact-with-error",
        "schedule-success-llm-unversioned-compact-without-error",
        "schedule-failed-demo-versioned-spaced-with-error",
        "schedule-failed-demo-versioned-spaced-without-error",
        "schedule-failed-demo-versioned-compact-with-error",
        "schedule-failed-demo-versioned-compact-without-error",
        "schedule-failed-demo-unversioned-spaced-with-error",
        "schedule-failed-demo-unversioned-spaced-without-error",
        "schedule-failed-demo-unversioned-compact-with-error",
        "schedule-failed-demo-unversioned-compact-without-error",
        "schedule-failed-llm-versioned-spaced-with-error",
        "schedule-failed-llm-versioned-spaced-without-error",
        "schedule-failed-llm-versioned-compact-with-error",
        "schedule-failed-llm-versioned-compact-without-error",
        "schedule-failed-llm-unversioned-spaced-with-error",
        "schedule-failed-llm-unversioned-spaced-without-error",
        "schedule-failed-llm-unversioned-compact-with-error",
        "schedule-failed-llm-unversioned-compact-without-error",
      ])
    .optional(),
  createdSecond: z.coerce.number().int().min(0).max(59).optional(),
  excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
  minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
  maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
  minActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
  maxActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
  minMessageWords: z.coerce.number().int().min(0).max(100000).optional(),
  maxMessageWords: z.coerce.number().int().min(0).max(100000).optional(),
  // ⚠️ エラー文・レシピ版の記録の有無。
  hasError: booleanQuery.optional(),
  hasRecipeVersion: booleanQuery.optional(),
  recipeVersion: z.coerce.number().int().min(1).max(1000000).optional(),
  minDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
  maxDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
  // 🧩 使用モジュールとステップ数の範囲、所要時間・ステップ数順。
  moduleId: moduleId.optional(),
  excludeModuleId: moduleId.optional(),
  // 🧩 使用モジュール種類数の範囲。
  minModules: z.coerce.number().int().min(0).max(10000).optional(),
  maxModules: z.coerce.number().int().min(0).max(10000).optional(),
  minSteps: z.coerce.number().int().min(0).max(10000).optional(),
  maxSteps: z.coerce.number().int().min(0).max(10000).optional(),
  order: z.enum(["newest", "oldest"]).optional(),
  sort: z
    .enum([
      "relevance",
      "duration-desc",
      "duration-asc",
      "steps-desc",
      "steps-asc",
      "recipe-asc",
      "recipe-desc",
      "version-desc",
      "version-asc",
      "failed-first",
      "success-first",
      "message-length-asc",
      "message-length-desc",
      "modules-asc",
      "modules-desc",
      "result-kind",
      "result-kind-desc",
      "output-length-asc",
      "output-length-desc",
      "error-length-asc",
      "error-length-desc",
      "id-asc",
      "id-desc",
      "origin-kind",
      "origin-kind-desc",
      "created-year-month-asc",
      "created-year-month-desc",
      "created-weekday-asc",
      "created-weekday-desc",
      "id-length-asc",
      "id-length-desc",
      "recipe-id-length-asc",
      "recipe-id-length-desc",
      "actor-name-length-asc",
      "actor-name-length-desc",
      "detail-category",
      "detail-category-desc",
      "created-day-asc",
      "created-day-desc",
      "total-length-asc",
      "total-length-desc",
      "longest-length-asc",
      "longest-length-desc",
      "extended-category",
      "extended-category-desc",
      "created-hour-asc",
      "created-hour-desc",
      "shortest-length-asc",
      "shortest-length-desc",
      "full-category",
      "full-category-desc",
      "created-minute-asc",
      "created-minute-desc",
      "length-spread-asc",
      "length-spread-desc",
      "complete-category",
      "complete-category-desc",
      "created-second-asc",
      "created-second-desc",
      "median-length-asc",
      "median-length-desc",
      "actor-name-words-asc",
      "actor-name-words-desc",
      "message-words-asc",
      "message-words-desc",
    ])
    .optional(),
  from: isoDateTime.optional(),
  to: isoDateTime.optional(),
  // 📄 保持上限（最大 1000 件）に合わせて 1 ページも 1000 件まで許す。
  limit: z.coerce.number().int().min(1).max(1000).optional(),
  offset: z.coerce.number().int().min(0).max(10000).optional(),
};
const fromBeforeTo = (query: { from?: string; to?: string }) =>
  !query.from || !query.to || query.from <= query.to;
const durationRange = (query: {
  minDurationMs?: number;
  maxDurationMs?: number;
}) =>
  query.minDurationMs === undefined ||
  query.maxDurationMs === undefined ||
  query.minDurationMs <= query.maxDurationMs;
const stepsRange = (query: { minSteps?: number; maxSteps?: number }) =>
  query.minSteps === undefined ||
  query.maxSteps === undefined ||
  query.minSteps <= query.maxSteps;
const messageLengthRange = (query: {
  minMessageLength?: number;
  maxMessageLength?: number;
}) =>
  query.minMessageLength === undefined ||
  query.maxMessageLength === undefined ||
  query.minMessageLength <= query.maxMessageLength;
const modulesRange = (query: { minModules?: number; maxModules?: number }) =>
  query.minModules === undefined ||
  query.maxModules === undefined ||
  query.minModules <= query.maxModules;
const outputLengthRange = (query: {
  minOutputLength?: number;
  maxOutputLength?: number;
}) =>
  query.minOutputLength === undefined ||
  query.maxOutputLength === undefined ||
  query.minOutputLength <= query.maxOutputLength;
const errorLengthRange = (query: {
  minErrorLength?: number;
  maxErrorLength?: number;
}) =>
  query.minErrorLength === undefined ||
  query.maxErrorLength === undefined ||
  query.minErrorLength <= query.maxErrorLength;
const idLengthRange = (query: { minIdLength?: number; maxIdLength?: number }) =>
  query.minIdLength === undefined ||
  query.maxIdLength === undefined ||
  query.minIdLength <= query.maxIdLength;
const recipeIdLengthRange = (query: {
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
}) =>
  query.minRecipeIdLength === undefined ||
  query.maxRecipeIdLength === undefined ||
  query.minRecipeIdLength <= query.maxRecipeIdLength;
const actorNameLengthRange = (query: {
  minActorNameLength?: number;
  maxActorNameLength?: number;
}) =>
  query.minActorNameLength === undefined ||
  query.maxActorNameLength === undefined ||
  query.minActorNameLength <= query.maxActorNameLength;
// 🔤 合計・最長項目と個別文字数範囲の矛盾も 400 にする。
const totalLongestLengthRange = (query: {
  minIdLength?: number;
  maxIdLength?: number;
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
  minActorNameLength?: number;
  maxActorNameLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minActorNameWords?: number;
  maxActorNameWords?: number;
  minMessageWords?: number;
  maxMessageWords?: number;
  minMessageLength?: number;
  maxMessageLength?: number;
}) => {
  const mins = [
    query.minIdLength,
    query.minRecipeIdLength,
    query.minActorNameLength,
  ];
  const maxes = [
    query.maxIdLength,
    query.maxRecipeIdLength,
    query.maxActorNameLength,
  ];
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return (
    (query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength) &&
    (query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength) &&
    (query.maxTotalLength === undefined ||
      sumMins <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minTotalLength <=
        maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
    (query.maxLongestLength === undefined ||
      mins.every(
        (value) => value === undefined || value <= query.maxLongestLength!,
      )) &&
    (query.minLongestLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minLongestLength <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <= query.maxLongestLength * 3) &&
    // 🔤 最短項目と個別・合計・最長の文字数範囲の矛盾。
    (query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      maxes.every(
        (value) => value === undefined || value >= query.minShortestLength!,
      )) &&
    (query.maxShortestLength === undefined ||
      !mins.every((value) => value !== undefined) ||
      Math.min(...mins.map((v) => v ?? 0)) <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength * 3 <= query.maxTotalLength) &&
    (query.minShortestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength <= query.maxLongestLength) &&
    // 🔤 文字数差（最長−最短）と個別・合計・最長・最短の矛盾。
    (query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minLengthSpread <= query.maxLongestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minLengthSpread <= query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLengthSpread <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread <=
        query.maxLongestLength - query.minShortestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread + query.minShortestLength * 3 <=
        query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength === undefined ||
      query.minLengthSpread + query.minTotalLength <=
        query.maxLongestLength * 3) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread >=
        query.minLongestLength - query.maxShortestLength) &&
    (query.maxLengthSpread === undefined ||
      mins.every(
        (min, index) =>
          min === undefined ||
          maxes.every(
            (max, other) =>
              index === other ||
              max === undefined ||
              min - max <= query.maxLengthSpread!,
          ),
      )) &&
    (query.maxLengthSpread === undefined ||
      query.minTotalLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread * 2 + query.maxShortestLength * 3 >=
        query.minTotalLength) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.maxLengthSpread * 2 + query.maxTotalLength >=
        query.minLongestLength * 3) &&
    // 🔤 中央値項目と個別・合計・最長・最短の文字数範囲の矛盾。
    (query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength) &&
    (query.minMedianLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minMedianLength <= query.maxLongestLength) &&
    (query.maxMedianLength === undefined ||
      query.minShortestLength === undefined ||
      query.maxMedianLength >= query.minShortestLength) &&
    (query.minMedianLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minMedianLength * 2 <= query.maxTotalLength) &&
    (query.maxMedianLength === undefined ||
      query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <=
        query.maxMedianLength * 2 + query.maxLongestLength) &&
    (query.maxMedianLength === undefined ||
      mins.filter(
        (value) => value !== undefined && value > query.maxMedianLength!,
      ).length < 2) &&
    (query.minMedianLength === undefined ||
      maxes.filter(
        (value) => value !== undefined && value < query.minMedianLength!,
      ).length < 2) &&
    // 🔤 単語数と文字数範囲の矛盾（単語は最低 1 文字＋区切り）。
    (query.minActorNameWords === undefined ||
      query.maxActorNameWords === undefined ||
      query.minActorNameWords <= query.maxActorNameWords) &&
    (query.minMessageWords === undefined ||
      query.maxMessageWords === undefined ||
      query.minMessageWords <= query.maxMessageWords) &&
    (query.minActorNameWords === undefined ||
      query.minActorNameWords < 1 ||
      query.maxActorNameLength === undefined ||
      query.maxActorNameLength >= 2 * query.minActorNameWords - 1) &&
    (query.minMessageWords === undefined ||
      query.minMessageWords < 1 ||
      query.maxMessageLength === undefined ||
      query.maxMessageLength >= 2 * query.minMessageWords - 1) &&
    !(query.maxMessageWords === 0 && (query.minMessageLength ?? 0) > 0)
  );
};
// 🚫 条件と除外条件の重なりなど、一致し得ない組み合わせは 400。
const runFilterConsistent = (query: {
  status?: string;
  excludeStatus?: string;
  mode?: string;
  excludeMode?: string;
  actorKind?: string;
  excludeActorKind?: string;
  source?: string;
  excludeSource?: string;
  recipeId?: string;
  excludeRecipeId?: string;
  errorCode?: string;
  excludeErrorCode?: string;
  moduleId?: string;
  excludeModuleId?: string;
  role?: string;
  excludeRole?: string;
  createdYear?: number;
  excludeCreatedYear?: number;
  resultKind?: string;
  excludeResultKind?: string;
  createdMonth?: number;
  excludeCreatedMonth?: number;
  originKind?: string;
  excludeOriginKind?: string;
  createdYearMonth?: string;
  excludeCreatedYearMonth?: string;
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  detailCategory?: string;
  excludeDetailCategory?: string;
  createdDay?: number;
  excludeCreatedDay?: number;
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  createdHour?: number;
  excludeCreatedHour?: number;
  fullCategory?: string;
  excludeFullCategory?: string;
  createdMinute?: number;
  excludeCreatedMinute?: number;
  completeCategory?: string;
  excludeCompleteCategory?: string;
  createdSecond?: number;
  excludeCreatedSecond?: number;
  minActorNameWords?: number;
  maxActorNameWords?: number;
  maxActorNameLength?: number;
  minShortestLength?: number;
  minActorNameLength?: number;
  minErrorLength?: number;
  maxErrorLength?: number;
  hasError?: boolean;
  recipeVersion?: number;
  hasRecipeVersion?: boolean;
}) =>
  query.status !== query.excludeStatus || !query.status
    ? (!query.mode || query.mode !== query.excludeMode) &&
      (!query.actorKind || query.actorKind !== query.excludeActorKind) &&
      (!query.source || query.source !== query.excludeSource) &&
      (!query.recipeId || query.recipeId !== query.excludeRecipeId) &&
      (!query.errorCode || query.errorCode !== query.excludeErrorCode) &&
      (!query.moduleId || query.moduleId !== query.excludeModuleId) &&
      (!query.role || query.role !== query.excludeRole) &&
      (query.createdYear === undefined ||
        query.createdYear !== query.excludeCreatedYear) &&
      !(query.hasError === false && query.errorCode) &&
      !(query.hasError === false && query.excludeErrorCode) &&
      !(query.hasRecipeVersion === false && query.recipeVersion !== undefined) &&
      (!query.resultKind || query.resultKind !== query.excludeResultKind) &&
      (query.createdMonth === undefined ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      // 📊 複合区分は成否・モードの条件と矛盾しないこと。
      (!query.resultKind ||
        ((!query.status || query.resultKind.startsWith(`${query.status}-`)) &&
          (!query.mode || query.resultKind.endsWith(`-${query.mode}`)) &&
          (!query.excludeStatus ||
            !query.resultKind.startsWith(`${query.excludeStatus}-`)) &&
          (!query.excludeMode ||
            !query.resultKind.endsWith(`-${query.excludeMode}`)))) &&
      !(query.hasError === false && (query.minErrorLength ?? 0) > 0) &&
      !(query.hasError === true && query.maxErrorLength === 0) &&
      (!query.originKind || query.originKind !== query.excludeOriginKind) &&
      (!query.createdYearMonth ||
        query.createdYearMonth !== query.excludeCreatedYearMonth) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      // 📊 実行区分は起動経路・成否の条件と矛盾しないこと。
      (!query.originKind ||
        ((!query.source || query.originKind.startsWith(`${query.source}-`)) &&
          (!query.status || query.originKind.endsWith(`-${query.status}`)) &&
          (!query.excludeSource ||
            !query.originKind.startsWith(`${query.excludeSource}-`)) &&
          (!query.excludeStatus ||
            !query.originKind.endsWith(`-${query.excludeStatus}`)))) &&
      // 🗓️ 実行年月は実行年・実行月の条件と矛盾しないこと。
      (!query.createdYearMonth ||
        ((query.createdYear === undefined ||
          Number(query.createdYearMonth.slice(0, 4)) === query.createdYear) &&
          (query.excludeCreatedYear === undefined ||
            Number(query.createdYearMonth.slice(0, 4)) !==
              query.excludeCreatedYear) &&
          (query.createdMonth === undefined ||
            Number(query.createdYearMonth.slice(5, 7)) ===
              query.createdMonth) &&
          (query.excludeCreatedMonth === undefined ||
            Number(query.createdYearMonth.slice(5, 7)) !==
              query.excludeCreatedMonth))) &&
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      // 📊 詳細区分は起動経路・成否・モード・実行区分・複合区分と
      // 矛盾しないこと。
      (!query.detailCategory ||
        (() => {
          const [source, status, mode] = query.detailCategory.split("-");
          return (
            (!query.source || query.source === source) &&
            (!query.status || query.status === status) &&
            (!query.mode || query.mode === mode) &&
            query.excludeSource !== source &&
            query.excludeStatus !== status &&
            query.excludeMode !== mode &&
            (!query.originKind ||
              query.originKind === `${source}-${status}`) &&
            (!query.resultKind ||
              query.resultKind === `${status}-${mode}`) &&
            query.excludeOriginKind !== `${source}-${status}` &&
            query.excludeResultKind !== `${status}-${mode}`
          );
        })()) &&
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      // 📊 拡張区分は詳細区分・起動経路・成否・モード・実行区分・
      // 複合区分・レシピ版記録の有無と矛盾しないこと。
      (!query.extendedCategory ||
        (() => {
          const versioned = query.extendedCategory.endsWith("-versioned");
          const detail = query.extendedCategory.replace(
            /-(?:un)?versioned$/,
            "",
          );
          const [source, status, mode] = detail.split("-");
          return (
            (!query.detailCategory || query.detailCategory === detail) &&
            query.excludeDetailCategory !== detail &&
            (!query.source || query.source === source) &&
            (!query.status || query.status === status) &&
            (!query.mode || query.mode === mode) &&
            query.excludeSource !== source &&
            query.excludeStatus !== status &&
            query.excludeMode !== mode &&
            (!query.originKind ||
              query.originKind === `${source}-${status}`) &&
            (!query.resultKind ||
              query.resultKind === `${status}-${mode}`) &&
            query.excludeOriginKind !== `${source}-${status}` &&
            query.excludeResultKind !== `${status}-${mode}` &&
            (query.hasRecipeVersion === undefined ||
              query.hasRecipeVersion === versioned) &&
            (versioned || query.recipeVersion === undefined)
          );
        })()) &&
      // 📊 他の条件で拡張区分が固定され、除外と一致する場合は拒否する。
      (() => {
        if (!query.excludeExtendedCategory) return true;
        const versioned =
          query.hasRecipeVersion ??
          (query.recipeVersion !== undefined ? true : undefined);
        const detail =
          query.detailCategory ??
          (query.source && query.status && query.mode
            ? `${query.source}-${query.status}-${query.mode}`
            : undefined);
        return (
          detail === undefined ||
          versioned === undefined ||
          `${detail}-${versioned ? "versioned" : "unversioned"}` !==
            query.excludeExtendedCategory
        );
      })() &&
      (!query.fullCategory ||
        query.fullCategory !== query.excludeFullCategory) &&
      (query.createdMinute === undefined ||
        query.createdMinute !== query.excludeCreatedMinute) &&
      // 📊 全区分は拡張区分・詳細区分・起動経路・成否・モード・
      // 実行区分・複合区分・レシピ版記録の有無・レシピ版・
      // 実行者名の空白の有無と矛盾しないこと。
      (!query.fullCategory ||
        (() => {
          const spaced = query.fullCategory.endsWith("-spaced");
          const extended = query.fullCategory.replace(
            /-(?:spaced|compact)$/,
            "",
          );
          const versioned = extended.endsWith("-versioned");
          const detail = extended.replace(/-(?:un)?versioned$/, "");
          const [source, status, mode] = detail.split("-");
          return (
            (!query.extendedCategory ||
              query.extendedCategory === extended) &&
            query.excludeExtendedCategory !== extended &&
            (!query.detailCategory || query.detailCategory === detail) &&
            query.excludeDetailCategory !== detail &&
            (!query.source || query.source === source) &&
            (!query.status || query.status === status) &&
            (!query.mode || query.mode === mode) &&
            query.excludeSource !== source &&
            query.excludeStatus !== status &&
            query.excludeMode !== mode &&
            (!query.originKind ||
              query.originKind === `${source}-${status}`) &&
            (!query.resultKind ||
              query.resultKind === `${status}-${mode}`) &&
            query.excludeOriginKind !== `${source}-${status}` &&
            query.excludeResultKind !== `${status}-${mode}` &&
            (query.hasRecipeVersion === undefined ||
              query.hasRecipeVersion === versioned) &&
            (versioned || query.recipeVersion === undefined) &&
            !(
              spaced &&
              (query.actorKind === "anonymous" ||
                query.actorKind === "unknown" ||
                query.maxActorNameLength === 0)
            )
          );
        })()) &&
      // 📊 他の条件で全区分が固定され、除外と一致する場合は拒否する。
      (() => {
        if (!query.excludeFullCategory) return true;
        const spaced =
          query.actorKind === "anonymous" ||
          query.actorKind === "unknown" ||
          query.maxActorNameLength === 0
            ? false
            : undefined;
        const versioned =
          query.hasRecipeVersion ??
          (query.recipeVersion !== undefined ? true : undefined);
        const extended =
          query.extendedCategory ??
          (() => {
            const detail =
              query.detailCategory ??
              (query.source && query.status && query.mode
                ? `${query.source}-${query.status}-${query.mode}`
                : undefined);
            return detail && versioned !== undefined
              ? `${detail}-${versioned ? "versioned" : "unversioned"}`
              : undefined;
          })();
        return (
          extended === undefined ||
          spaced === undefined ||
          `${extended}-${spaced ? "spaced" : "compact"}` !==
            query.excludeFullCategory
        );
      })() &&
      (!query.completeCategory ||
        query.completeCategory !== query.excludeCompleteCategory) &&
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      // 📊 完全区分は全区分・拡張区分・詳細区分・起動経路・成否・
      // モード・実行区分・複合区分・レシピ版記録の有無・レシピ版・
      // 実行者名の空白・単語数・エラー文の記録の有無と矛盾しないこと。
      (!query.completeCategory ||
        (() => {
          const withError = query.completeCategory.endsWith("-with-error");
          const full = query.completeCategory.replace(
            /-(?:with-error|without-error)$/,
            "",
          );
          const spaced = full.endsWith("-spaced");
          const extended = full.replace(/-(?:spaced|compact)$/, "");
          const versioned = extended.endsWith("-versioned");
          const detail = extended.replace(/-(?:un)?versioned$/, "");
          const [source, status, mode] = detail.split("-");
          return (
            (!query.fullCategory || query.fullCategory === full) &&
            query.excludeFullCategory !== full &&
            (!query.extendedCategory ||
              query.extendedCategory === extended) &&
            query.excludeExtendedCategory !== extended &&
            (!query.detailCategory || query.detailCategory === detail) &&
            query.excludeDetailCategory !== detail &&
            (!query.source || query.source === source) &&
            (!query.status || query.status === status) &&
            (!query.mode || query.mode === mode) &&
            query.excludeSource !== source &&
            query.excludeStatus !== status &&
            query.excludeMode !== mode &&
            (!query.originKind ||
              query.originKind === `${source}-${status}`) &&
            (!query.resultKind ||
              query.resultKind === `${status}-${mode}`) &&
            query.excludeOriginKind !== `${source}-${status}` &&
            query.excludeResultKind !== `${status}-${mode}` &&
            (query.hasRecipeVersion === undefined ||
              query.hasRecipeVersion === versioned) &&
            (versioned || query.recipeVersion === undefined) &&
            !(
              spaced &&
              (query.actorKind === "anonymous" ||
                query.actorKind === "unknown" ||
                query.maxActorNameLength === 0)
            ) &&
            !(!spaced && (query.minActorNameWords ?? 0) >= 2) &&
            (query.hasError === undefined || query.hasError === withError) &&
            (withError || !query.errorCode) &&
            !(withError && query.maxErrorLength === 0) &&
            !(!withError && (query.minErrorLength ?? 0) > 0)
          );
        })()) &&
      // 📊 他の条件で完全区分が固定され、除外と一致する場合は拒否する。
      (() => {
        if (!query.excludeCompleteCategory) return true;
        const withError =
          query.hasError ??
          (query.errorCode || (query.minErrorLength ?? 0) > 0
            ? true
            : query.maxErrorLength === 0
              ? false
              : undefined);
        const spaced =
          query.actorKind === "anonymous" ||
          query.actorKind === "unknown" ||
          query.maxActorNameLength === 0
            ? false
            : (query.minActorNameWords ?? 0) >= 2
              ? true
              : undefined;
        const versioned =
          query.hasRecipeVersion ??
          (query.recipeVersion !== undefined ? true : undefined);
        const full =
          query.fullCategory ??
          (() => {
            const extended =
              query.extendedCategory ??
              (() => {
                const detail =
                  query.detailCategory ??
                  (query.source && query.status && query.mode
                    ? `${query.source}-${query.status}-${query.mode}`
                    : undefined);
                return detail && versioned !== undefined
                  ? `${detail}-${versioned ? "versioned" : "unversioned"}`
                  : undefined;
              })();
            return extended && spaced !== undefined
              ? `${extended}-${spaced ? "spaced" : "compact"}`
              : undefined;
          })();
        return (
          full === undefined ||
          withError === undefined ||
          `${full}-${withError ? "with-error" : "without-error"}` !==
            query.excludeCompleteCategory
        );
      })() &&
      // 👤 名前の記録が無い実行者種別では実行者名の単語数は 0。
      !(
        (query.minActorNameWords ?? 0) > 0 &&
        (query.actorKind === "anonymous" || query.actorKind === "unknown")
      ) &&
      // 🗓️ 指定月に存在しない実行日は拒否する
      // （年が不明な 2 月はうるう年を許容）。
      (() => {
        if (query.createdDay === undefined) return true;
        const month =
          query.createdMonth ??
          (query.createdYearMonth
            ? Number(query.createdYearMonth.slice(5, 7))
            : undefined);
        if (month === undefined) return true;
        const year = query.createdYearMonth
          ? Number(query.createdYearMonth.slice(0, 4))
          : query.createdYear;
        const leap =
          year === undefined ||
          (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0));
        const days = [
          31,
          leap ? 29 : 28,
          31,
          30,
          31,
          30,
          31,
          31,
          30,
          31,
          30,
          31,
        ][month - 1];
        return query.createdDay <= days;
      })() &&
      // 👤 名前の記録が無い実行者種別と名前文字数の下限は両立しない。
      !(
        (query.minActorNameLength ?? 0) > 0 &&
        (query.actorKind === "anonymous" || query.actorKind === "unknown")
      ) &&
      // 👤 名前の記録が無い実行者種別では最短項目が 0 文字になる。
      !(
        (query.minShortestLength ?? 0) > 0 &&
        (query.actorKind === "anonymous" || query.actorKind === "unknown")
      )
    : false;
export const runQuerySchema = z
  .object(runFilterShape)
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  .refine(durationRange, {
    message: "minDurationMs must not exceed maxDurationMs",
  })
  .refine(stepsRange, { message: "minSteps must not exceed maxSteps" })
  .refine(messageLengthRange, {
    message: "minMessageLength must not exceed maxMessageLength",
  })
  .refine(modulesRange, { message: "minModules must not exceed maxModules" })
  .refine(outputLengthRange, {
    message: "minOutputLength must not exceed maxOutputLength",
  })
  .refine(errorLengthRange, {
    message: "minErrorLength must not exceed maxErrorLength",
  })
  .refine(idLengthRange, {
    message: "minIdLength must not exceed maxIdLength",
  })
  .refine(recipeIdLengthRange, {
    message: "minRecipeIdLength must not exceed maxRecipeIdLength",
  })
  .refine(actorNameLengthRange, {
    message: "minActorNameLength must not exceed maxActorNameLength",
  })
  .refine(totalLongestLengthRange, {
    message: "total/longest/shortest/spread length filters must not contradict",
  })
  .refine(runFilterConsistent, {
    message: "filter and exclusion must not overlap",
  });
export const runExportQuerySchema = z
  .object({
    ...runFilterShape,
    format: z.enum(["json", "csv"]).default("json"),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  .refine(durationRange, {
    message: "minDurationMs must not exceed maxDurationMs",
  })
  .refine(stepsRange, { message: "minSteps must not exceed maxSteps" })
  .refine(messageLengthRange, {
    message: "minMessageLength must not exceed maxMessageLength",
  })
  .refine(modulesRange, { message: "minModules must not exceed maxModules" })
  .refine(outputLengthRange, {
    message: "minOutputLength must not exceed maxOutputLength",
  })
  .refine(errorLengthRange, {
    message: "minErrorLength must not exceed maxErrorLength",
  })
  .refine(idLengthRange, {
    message: "minIdLength must not exceed maxIdLength",
  })
  .refine(recipeIdLengthRange, {
    message: "minRecipeIdLength must not exceed maxRecipeIdLength",
  })
  .refine(actorNameLengthRange, {
    message: "minActorNameLength must not exceed maxActorNameLength",
  })
  .refine(totalLongestLengthRange, {
    message: "total/longest/shortest length filters must not contradict",
  })
  .refine(runFilterConsistent, {
    message: "filter and exclusion must not overlap",
  });
export const recipeSaveSchema = recipeSchema;

// 📋 ジョブ一覧の絞り込み。q は ID・入力・レシピ・状態・エラー・
// 実行者・進捗への複数語・引用句・除外語、status / errorCode /
// actorKind / recipeId は完全一致、投入・終了・所要時間は範囲で絞る。
// 未知のパラメータは 400 で拒否する。
export const jobListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべて。
    match: z
      .enum(["all", "id", "message", "recipe", "status", "error", "actor", "progress"])
      .optional(),
    status: z
      .enum(["queued", "running", "completed", "failed", "cancelled"])
      .optional(),
    errorCode: z
      .enum([
        "CANCELLED",
        "INVALID_RECIPE",
        "UPSTREAM_ERROR",
        "TIMEOUT",
        "CONCURRENCY_LIMIT",
      ])
      .optional(),
    actorKind: z
      .enum([
        "member",
        "api_key",
        "webhook",
        "schedule",
        "anonymous",
        "unknown",
      ])
      .optional(),
    // 🚫 除外状態（この状態を除く）。
    excludeStatus: z
      .enum(["queued", "running", "completed", "failed", "cancelled"])
      .optional(),
    // ⚠️ エラーの有無。true / false の文字列だけを受け付ける。
    hasError: booleanQuery.optional(),
    // 📖 レシピ ID の完全一致。
    recipeId: z.string().trim().min(1).max(200).optional(),
    // 🚫 除外エラー種別・除外実行者・除外レシピ。
    excludeErrorCode: z
      .enum([
        "CANCELLED",
        "INVALID_RECIPE",
        "UPSTREAM_ERROR",
        "TIMEOUT",
        "CONCURRENCY_LIMIT",
      ])
      .optional(),
    excludeActorKind: z
      .enum([
        "member",
        "api_key",
        "webhook",
        "schedule",
        "anonymous",
        "unknown",
      ])
      .optional(),
    excludeRecipeId: z.string().trim().min(1).max(200).optional(),
    // 📍 進捗段階とその除外、進捗率の範囲。
    stage: z
      .enum([
        "queued",
        "running",
        "recording",
        "completed",
        "failed",
        "cancelled",
      ])
      .optional(),
    excludeStage: z
      .enum([
        "queued",
        "running",
        "recording",
        "completed",
        "failed",
        "cancelled",
      ])
      .optional(),
    minProgress: z.coerce.number().min(0).max(100).optional(),
    maxProgress: z.coerce.number().min(0).max(100).optional(),
    // ⏳ 投入から開始までの待ち時間の範囲（ミリ秒）。
    minWaitMs: z.coerce.number().int().min(0).max(86400000).optional(),
    maxWaitMs: z.coerce.number().int().min(0).max(86400000).optional(),
    // 🔄 実行中／終了済みの区別とキャンセル要求の有無。
    lifecycle: z.enum(["active", "finished"]).optional(),
    cancelRequested: booleanQuery.optional(),
    // 📅 投入年（UTC）とその除外。
    createdYear: z.coerce.number().int().min(1970).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1970).max(9999).optional(),
    // 👥 実行者のロールとその除外。
    actorRole: z.string().trim().min(1).max(100).optional(),
    excludeActorRole: z.string().trim().min(1).max(100).optional(),
    // 🔤 入力・レシピ名の文字数範囲（コードポイント数）。
    minMessageLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxMessageLength: z.coerce.number().int().min(0).max(100000).optional(),
    minRecipeNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxRecipeNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 🏃 開始・終了の記録の有無。
    hasStarted: booleanQuery.optional(),
    hasFinished: booleanQuery.optional(),
    // 🧩 複合区分（実行中／終了済み×エラーの有無）と除外複合区分。
    category: z
      .enum([
        "active-no-error",
        "active-error",
        "finished-no-error",
        "finished-error",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "active-no-error",
        "active-error",
        "finished-no-error",
        "finished-error",
      ])
      .optional(),
    // 🗓️ 投入・開始・終了年月（UTC、YYYY-MM）とその除外。
    createdMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeCreatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    startedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeStartedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    finishedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeFinishedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    // 🔤 ID・エラーメッセージ・進捗メッセージの文字数範囲。
    minIdLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(100000).optional(),
    minErrorLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxErrorLength: z.coerce.number().int().min(0).max(100000).optional(),
    minProgressMessageLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxProgressMessageLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 🧩 状態区分（実行中／終了済み×エラーの有無×キャンセル要求）と除外状態区分。
    stateCategory: z
      .enum([
        "active-no-error-no-cancel",
        "active-no-error-cancel-requested",
        "active-error-no-cancel",
        "active-error-cancel-requested",
        "finished-no-error-no-cancel",
        "finished-no-error-cancel-requested",
        "finished-error-no-cancel",
        "finished-error-cancel-requested",
      ])
      .optional(),
    excludeStateCategory: z
      .enum([
        "active-no-error-no-cancel",
        "active-no-error-cancel-requested",
        "active-error-no-cancel",
        "active-error-cancel-requested",
        "finished-no-error-no-cancel",
        "finished-no-error-cancel-requested",
        "finished-error-no-cancel",
        "finished-error-cancel-requested",
      ])
      .optional(),
    // 🗓️ 投入・開始・終了曜日（UTC、0=日曜）とその除外。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    startedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeStartedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    finishedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeFinishedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🗓️ 投入・開始・終了日（UTC、1〜31）とその除外。
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    startedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeStartedDay: z.coerce.number().int().min(1).max(31).optional(),
    finishedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeFinishedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 合計・最長項目・レシピ ID の文字数範囲。
    minTotalLength: z.coerce.number().int().min(0).max(400000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(400000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(100000).optional(),
    minRecipeIdLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxRecipeIdLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 🧩 詳細区分（実行中／終了済み×エラー×キャンセル要求×実行者記録）と除外詳細区分。
    detailCategory: z
      .enum([
        "active-no-error-no-cancel-actor",
        "active-no-error-no-cancel-no-actor",
        "active-no-error-cancel-requested-actor",
        "active-no-error-cancel-requested-no-actor",
        "active-error-no-cancel-actor",
        "active-error-no-cancel-no-actor",
        "active-error-cancel-requested-actor",
        "active-error-cancel-requested-no-actor",
        "finished-no-error-no-cancel-actor",
        "finished-no-error-no-cancel-no-actor",
        "finished-no-error-cancel-requested-actor",
        "finished-no-error-cancel-requested-no-actor",
        "finished-error-no-cancel-actor",
        "finished-error-no-cancel-no-actor",
        "finished-error-cancel-requested-actor",
        "finished-error-cancel-requested-no-actor",
      ])
      .optional(),
    excludeDetailCategory: z
      .enum([
        "active-no-error-no-cancel-actor",
        "active-no-error-no-cancel-no-actor",
        "active-no-error-cancel-requested-actor",
        "active-no-error-cancel-requested-no-actor",
        "active-error-no-cancel-actor",
        "active-error-no-cancel-no-actor",
        "active-error-cancel-requested-actor",
        "active-error-cancel-requested-no-actor",
        "finished-no-error-no-cancel-actor",
        "finished-no-error-no-cancel-no-actor",
        "finished-no-error-cancel-requested-actor",
        "finished-no-error-cancel-requested-no-actor",
        "finished-error-no-cancel-actor",
        "finished-error-no-cancel-no-actor",
        "finished-error-cancel-requested-actor",
        "finished-error-cancel-requested-no-actor",
      ])
      .optional(),
    // 🕒 投入・開始・終了時（UTC、0〜23）とその除外。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    startedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeStartedHour: z.coerce.number().int().min(0).max(23).optional(),
    finishedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeFinishedHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 合計（入力・レシピ名・ID・レシピ ID）・最短項目の文字数範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(400000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(400000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
    extendedCategory: z
      .enum([
        "active-no-error-no-cancel-actor-spaced",
        "active-no-error-no-cancel-actor-compact",
        "active-no-error-no-cancel-no-actor-spaced",
        "active-no-error-no-cancel-no-actor-compact",
        "active-no-error-cancel-requested-actor-spaced",
        "active-no-error-cancel-requested-actor-compact",
        "active-no-error-cancel-requested-no-actor-spaced",
        "active-no-error-cancel-requested-no-actor-compact",
        "active-error-no-cancel-actor-spaced",
        "active-error-no-cancel-actor-compact",
        "active-error-no-cancel-no-actor-spaced",
        "active-error-no-cancel-no-actor-compact",
        "active-error-cancel-requested-actor-spaced",
        "active-error-cancel-requested-actor-compact",
        "active-error-cancel-requested-no-actor-spaced",
        "active-error-cancel-requested-no-actor-compact",
        "finished-no-error-no-cancel-actor-spaced",
        "finished-no-error-no-cancel-actor-compact",
        "finished-no-error-no-cancel-no-actor-spaced",
        "finished-no-error-no-cancel-no-actor-compact",
        "finished-no-error-cancel-requested-actor-spaced",
        "finished-no-error-cancel-requested-actor-compact",
        "finished-no-error-cancel-requested-no-actor-spaced",
        "finished-no-error-cancel-requested-no-actor-compact",
        "finished-error-no-cancel-actor-spaced",
        "finished-error-no-cancel-actor-compact",
        "finished-error-no-cancel-no-actor-spaced",
        "finished-error-no-cancel-no-actor-compact",
        "finished-error-cancel-requested-actor-spaced",
        "finished-error-cancel-requested-actor-compact",
        "finished-error-cancel-requested-no-actor-spaced",
        "finished-error-cancel-requested-no-actor-compact",
      ])
      .optional(),
    excludeExtendedCategory: z
      .enum([
        "active-no-error-no-cancel-actor-spaced",
        "active-no-error-no-cancel-actor-compact",
        "active-no-error-no-cancel-no-actor-spaced",
        "active-no-error-no-cancel-no-actor-compact",
        "active-no-error-cancel-requested-actor-spaced",
        "active-no-error-cancel-requested-actor-compact",
        "active-no-error-cancel-requested-no-actor-spaced",
        "active-no-error-cancel-requested-no-actor-compact",
        "active-error-no-cancel-actor-spaced",
        "active-error-no-cancel-actor-compact",
        "active-error-no-cancel-no-actor-spaced",
        "active-error-no-cancel-no-actor-compact",
        "active-error-cancel-requested-actor-spaced",
        "active-error-cancel-requested-actor-compact",
        "active-error-cancel-requested-no-actor-spaced",
        "active-error-cancel-requested-no-actor-compact",
        "finished-no-error-no-cancel-actor-spaced",
        "finished-no-error-no-cancel-actor-compact",
        "finished-no-error-no-cancel-no-actor-spaced",
        "finished-no-error-no-cancel-no-actor-compact",
        "finished-no-error-cancel-requested-actor-spaced",
        "finished-no-error-cancel-requested-actor-compact",
        "finished-no-error-cancel-requested-no-actor-spaced",
        "finished-no-error-cancel-requested-no-actor-compact",
        "finished-error-no-cancel-actor-spaced",
        "finished-error-no-cancel-actor-compact",
        "finished-error-no-cancel-no-actor-spaced",
        "finished-error-no-cancel-no-actor-compact",
        "finished-error-cancel-requested-actor-spaced",
        "finished-error-cancel-requested-actor-compact",
        "finished-error-cancel-requested-no-actor-spaced",
        "finished-error-cancel-requested-no-actor-compact",
      ])
      .optional(),
    // 🕒 投入・開始・終了分（UTC、0〜59）とその除外。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    startedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeStartedMinute: z.coerce.number().int().min(0).max(59).optional(),
    finishedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeFinishedMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 入力・レシピ名・ID・レシピ ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(100000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(100000).optional(),
    // 🧩 全区分（拡張区分×レシピ名の空白の有無）と除外全区分。
    fullCategory: z
      .enum([
        "active-no-error-no-cancel-actor-spaced-recipe-spaced",
        "active-no-error-no-cancel-actor-spaced-recipe-compact",
        "active-no-error-no-cancel-actor-compact-recipe-spaced",
        "active-no-error-no-cancel-actor-compact-recipe-compact",
        "active-no-error-no-cancel-no-actor-spaced-recipe-spaced",
        "active-no-error-no-cancel-no-actor-spaced-recipe-compact",
        "active-no-error-no-cancel-no-actor-compact-recipe-spaced",
        "active-no-error-no-cancel-no-actor-compact-recipe-compact",
        "active-no-error-cancel-requested-actor-spaced-recipe-spaced",
        "active-no-error-cancel-requested-actor-spaced-recipe-compact",
        "active-no-error-cancel-requested-actor-compact-recipe-spaced",
        "active-no-error-cancel-requested-actor-compact-recipe-compact",
        "active-no-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "active-no-error-cancel-requested-no-actor-spaced-recipe-compact",
        "active-no-error-cancel-requested-no-actor-compact-recipe-spaced",
        "active-no-error-cancel-requested-no-actor-compact-recipe-compact",
        "active-error-no-cancel-actor-spaced-recipe-spaced",
        "active-error-no-cancel-actor-spaced-recipe-compact",
        "active-error-no-cancel-actor-compact-recipe-spaced",
        "active-error-no-cancel-actor-compact-recipe-compact",
        "active-error-no-cancel-no-actor-spaced-recipe-spaced",
        "active-error-no-cancel-no-actor-spaced-recipe-compact",
        "active-error-no-cancel-no-actor-compact-recipe-spaced",
        "active-error-no-cancel-no-actor-compact-recipe-compact",
        "active-error-cancel-requested-actor-spaced-recipe-spaced",
        "active-error-cancel-requested-actor-spaced-recipe-compact",
        "active-error-cancel-requested-actor-compact-recipe-spaced",
        "active-error-cancel-requested-actor-compact-recipe-compact",
        "active-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "active-error-cancel-requested-no-actor-spaced-recipe-compact",
        "active-error-cancel-requested-no-actor-compact-recipe-spaced",
        "active-error-cancel-requested-no-actor-compact-recipe-compact",
        "finished-no-error-no-cancel-actor-spaced-recipe-spaced",
        "finished-no-error-no-cancel-actor-spaced-recipe-compact",
        "finished-no-error-no-cancel-actor-compact-recipe-spaced",
        "finished-no-error-no-cancel-actor-compact-recipe-compact",
        "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced",
        "finished-no-error-no-cancel-no-actor-spaced-recipe-compact",
        "finished-no-error-no-cancel-no-actor-compact-recipe-spaced",
        "finished-no-error-no-cancel-no-actor-compact-recipe-compact",
        "finished-no-error-cancel-requested-actor-spaced-recipe-spaced",
        "finished-no-error-cancel-requested-actor-spaced-recipe-compact",
        "finished-no-error-cancel-requested-actor-compact-recipe-spaced",
        "finished-no-error-cancel-requested-actor-compact-recipe-compact",
        "finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "finished-no-error-cancel-requested-no-actor-spaced-recipe-compact",
        "finished-no-error-cancel-requested-no-actor-compact-recipe-spaced",
        "finished-no-error-cancel-requested-no-actor-compact-recipe-compact",
        "finished-error-no-cancel-actor-spaced-recipe-spaced",
        "finished-error-no-cancel-actor-spaced-recipe-compact",
        "finished-error-no-cancel-actor-compact-recipe-spaced",
        "finished-error-no-cancel-actor-compact-recipe-compact",
        "finished-error-no-cancel-no-actor-spaced-recipe-spaced",
        "finished-error-no-cancel-no-actor-spaced-recipe-compact",
        "finished-error-no-cancel-no-actor-compact-recipe-spaced",
        "finished-error-no-cancel-no-actor-compact-recipe-compact",
        "finished-error-cancel-requested-actor-spaced-recipe-spaced",
        "finished-error-cancel-requested-actor-spaced-recipe-compact",
        "finished-error-cancel-requested-actor-compact-recipe-spaced",
        "finished-error-cancel-requested-actor-compact-recipe-compact",
        "finished-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "finished-error-cancel-requested-no-actor-spaced-recipe-compact",
        "finished-error-cancel-requested-no-actor-compact-recipe-spaced",
        "finished-error-cancel-requested-no-actor-compact-recipe-compact",
      ])
      .optional(),
    excludeFullCategory: z
      .enum([
        "active-no-error-no-cancel-actor-spaced-recipe-spaced",
        "active-no-error-no-cancel-actor-spaced-recipe-compact",
        "active-no-error-no-cancel-actor-compact-recipe-spaced",
        "active-no-error-no-cancel-actor-compact-recipe-compact",
        "active-no-error-no-cancel-no-actor-spaced-recipe-spaced",
        "active-no-error-no-cancel-no-actor-spaced-recipe-compact",
        "active-no-error-no-cancel-no-actor-compact-recipe-spaced",
        "active-no-error-no-cancel-no-actor-compact-recipe-compact",
        "active-no-error-cancel-requested-actor-spaced-recipe-spaced",
        "active-no-error-cancel-requested-actor-spaced-recipe-compact",
        "active-no-error-cancel-requested-actor-compact-recipe-spaced",
        "active-no-error-cancel-requested-actor-compact-recipe-compact",
        "active-no-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "active-no-error-cancel-requested-no-actor-spaced-recipe-compact",
        "active-no-error-cancel-requested-no-actor-compact-recipe-spaced",
        "active-no-error-cancel-requested-no-actor-compact-recipe-compact",
        "active-error-no-cancel-actor-spaced-recipe-spaced",
        "active-error-no-cancel-actor-spaced-recipe-compact",
        "active-error-no-cancel-actor-compact-recipe-spaced",
        "active-error-no-cancel-actor-compact-recipe-compact",
        "active-error-no-cancel-no-actor-spaced-recipe-spaced",
        "active-error-no-cancel-no-actor-spaced-recipe-compact",
        "active-error-no-cancel-no-actor-compact-recipe-spaced",
        "active-error-no-cancel-no-actor-compact-recipe-compact",
        "active-error-cancel-requested-actor-spaced-recipe-spaced",
        "active-error-cancel-requested-actor-spaced-recipe-compact",
        "active-error-cancel-requested-actor-compact-recipe-spaced",
        "active-error-cancel-requested-actor-compact-recipe-compact",
        "active-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "active-error-cancel-requested-no-actor-spaced-recipe-compact",
        "active-error-cancel-requested-no-actor-compact-recipe-spaced",
        "active-error-cancel-requested-no-actor-compact-recipe-compact",
        "finished-no-error-no-cancel-actor-spaced-recipe-spaced",
        "finished-no-error-no-cancel-actor-spaced-recipe-compact",
        "finished-no-error-no-cancel-actor-compact-recipe-spaced",
        "finished-no-error-no-cancel-actor-compact-recipe-compact",
        "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced",
        "finished-no-error-no-cancel-no-actor-spaced-recipe-compact",
        "finished-no-error-no-cancel-no-actor-compact-recipe-spaced",
        "finished-no-error-no-cancel-no-actor-compact-recipe-compact",
        "finished-no-error-cancel-requested-actor-spaced-recipe-spaced",
        "finished-no-error-cancel-requested-actor-spaced-recipe-compact",
        "finished-no-error-cancel-requested-actor-compact-recipe-spaced",
        "finished-no-error-cancel-requested-actor-compact-recipe-compact",
        "finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "finished-no-error-cancel-requested-no-actor-spaced-recipe-compact",
        "finished-no-error-cancel-requested-no-actor-compact-recipe-spaced",
        "finished-no-error-cancel-requested-no-actor-compact-recipe-compact",
        "finished-error-no-cancel-actor-spaced-recipe-spaced",
        "finished-error-no-cancel-actor-spaced-recipe-compact",
        "finished-error-no-cancel-actor-compact-recipe-spaced",
        "finished-error-no-cancel-actor-compact-recipe-compact",
        "finished-error-no-cancel-no-actor-spaced-recipe-spaced",
        "finished-error-no-cancel-no-actor-spaced-recipe-compact",
        "finished-error-no-cancel-no-actor-compact-recipe-spaced",
        "finished-error-no-cancel-no-actor-compact-recipe-compact",
        "finished-error-cancel-requested-actor-spaced-recipe-spaced",
        "finished-error-cancel-requested-actor-spaced-recipe-compact",
        "finished-error-cancel-requested-actor-compact-recipe-spaced",
        "finished-error-cancel-requested-actor-compact-recipe-compact",
        "finished-error-cancel-requested-no-actor-spaced-recipe-spaced",
        "finished-error-cancel-requested-no-actor-spaced-recipe-compact",
        "finished-error-cancel-requested-no-actor-compact-recipe-spaced",
        "finished-error-cancel-requested-no-actor-compact-recipe-compact",
      ])
      .optional(),
    // 🕒 投入・開始・終了秒（UTC、0〜59）とその除外。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    startedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeStartedSecond: z.coerce.number().int().min(0).max(59).optional(),
    finishedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeFinishedSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 中央値項目（入力・レシピ名・IDの真ん中）の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 🔤 入力の単語数（空白区切り）の範囲。
    minMessageWords: z.coerce.number().int().min(0).max(100000).optional(),
    maxMessageWords: z.coerce.number().int().min(0).max(100000).optional(),
    // ⏱️ 所要時間の範囲（ミリ秒）。
    minDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    maxDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    sort: z
      .enum([
        "created-desc",
        "created-asc",
        "finished-desc",
        "finished-asc",
        "status",
        "duration-desc",
        "duration-asc",
        "relevance",
        "recipe-asc",
        "recipe-desc",
        "progress-desc",
        "progress-asc",
        "started-desc",
        "started-asc",
        "wait-desc",
        "wait-asc",
        "message-asc",
        "message-desc",
        "stage",
        "message-length-asc",
        "message-length-desc",
        "recipe-name-length-asc",
        "recipe-name-length-desc",
        "id-asc",
        "id-desc",
        "active-first",
        "finished-first",
        "error-first",
        "no-error-first",
        "category",
        "category-desc",
        "created-month-asc",
        "created-month-desc",
        "started-month-asc",
        "started-month-desc",
        "finished-month-asc",
        "finished-month-desc",
        "id-length-asc",
        "id-length-desc",
        "error-length-asc",
        "error-length-desc",
        "progress-message-length-asc",
        "progress-message-length-desc",
        "state-category",
        "state-category-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "started-weekday-asc",
        "started-weekday-desc",
        "finished-weekday-asc",
        "finished-weekday-desc",
        "created-day-asc",
        "created-day-desc",
        "started-day-asc",
        "started-day-desc",
        "finished-day-asc",
        "finished-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "recipe-id-length-asc",
        "recipe-id-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "started-hour-asc",
        "started-hour-desc",
        "finished-hour-asc",
        "finished-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "started-minute-asc",
        "started-minute-desc",
        "finished-minute-asc",
        "finished-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "started-second-asc",
        "started-second-desc",
        "finished-second-asc",
        "finished-second-desc",
        "median-length-asc",
        "median-length-desc",
        "message-words-asc",
        "message-words-desc",
      ])
      .optional(),
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    startedFrom: isoDateTime.optional(),
    startedTo: isoDateTime.optional(),
    finishedFrom: isoDateTime.optional(),
    finishedTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine(
    (query) =>
      !query.finishedFrom ||
      !query.finishedTo ||
      query.finishedFrom <= query.finishedTo,
    { message: "finishedFrom must be before finishedTo" },
  )
  .refine((query) => !query.status || query.status !== query.excludeStatus, {
    message: "status and excludeStatus must differ",
  })
  .refine(
    (query) =>
      query.hasError !== false || !query.errorCode,
    { message: "errorCode requires jobs with errors" },
  )
  .refine(
    (query) =>
      query.minDurationMs === undefined ||
      query.maxDurationMs === undefined ||
      query.minDurationMs <= query.maxDurationMs,
    { message: "minDurationMs must not exceed maxDurationMs" },
  )
  .refine(
    (query) =>
      !query.startedFrom ||
      !query.startedTo ||
      query.startedFrom <= query.startedTo,
    { message: "startedFrom must be before startedTo" },
  )
  .refine(
    (query) =>
      (!query.errorCode || query.errorCode !== query.excludeErrorCode) &&
      (!query.actorKind || query.actorKind !== query.excludeActorKind) &&
      (!query.recipeId || query.recipeId !== query.excludeRecipeId) &&
      (!query.stage || query.stage !== query.excludeStage),
    { message: "filter and exclusion must not overlap" },
  )
  .refine(
    (query) =>
      query.minProgress === undefined ||
      query.maxProgress === undefined ||
      query.minProgress <= query.maxProgress,
    { message: "minProgress must not exceed maxProgress" },
  )
  .refine(
    (query) =>
      query.minWaitMs === undefined ||
      query.maxWaitMs === undefined ||
      query.minWaitMs <= query.maxWaitMs,
    { message: "minWaitMs must not exceed maxWaitMs" },
  )
  .refine(
    (query) =>
      (query.createdYear === undefined ||
        query.createdYear !== query.excludeCreatedYear) &&
      (!query.actorRole || query.actorRole !== query.excludeActorRole),
    { message: "filter and exclusion must not overlap" },
  )
  .refine(
    (query) =>
      (query.minMessageLength === undefined ||
        query.maxMessageLength === undefined ||
        query.minMessageLength <= query.maxMessageLength) &&
      (query.minRecipeNameLength === undefined ||
        query.maxRecipeNameLength === undefined ||
        query.minRecipeNameLength <= query.maxRecipeNameLength),
    { message: "length range must not be reversed" },
  )
  .refine(
    (query) =>
      // 🏃 未開始と開始期間・待ち時間・所要時間、未終了と終了期間・
      // 所要時間、終了済み区分と未終了は矛盾として拒否する。
      !(
        query.hasStarted === false &&
        (query.startedFrom ||
          query.startedTo ||
          query.minWaitMs !== undefined ||
          query.maxWaitMs !== undefined ||
          query.minDurationMs !== undefined ||
          query.maxDurationMs !== undefined)
      ) &&
      !(
        query.hasFinished === false &&
        (query.finishedFrom ||
          query.finishedTo ||
          query.minDurationMs !== undefined ||
          query.maxDurationMs !== undefined ||
          query.lifecycle === "finished")
      ) &&
      !(query.hasStarted === false && query.hasFinished === true),
    { message: "started/finished presence filters must not contradict" },
  )
  .refine(
    (query) => {
      if (!query.lifecycle) return true;
      const active = (status?: string) =>
        status === "queued" || status === "running";
      const finished = (status?: string) =>
        status === "completed" ||
        status === "failed" ||
        status === "cancelled";
      return query.lifecycle === "active"
        ? !finished(query.status)
        : !active(query.status);
    },
    { message: "lifecycle and status filters must not contradict" },
  )
  .refine(
    (query) => !query.category || query.category !== query.excludeCategory,
    { message: "category and excludeCategory must differ" },
  )
  .refine(
    (query) => {
      if (!query.category) return true;
      const active = query.category.startsWith("active");
      const withError = query.category.endsWith("-error") &&
        !query.category.endsWith("no-error");
      const statusActive =
        query.status === "queued" || query.status === "running";
      const statusFinished =
        query.status === "completed" ||
        query.status === "failed" ||
        query.status === "cancelled";
      return (
        (!query.lifecycle ||
          query.lifecycle === (active ? "active" : "finished")) &&
        (query.hasError === undefined || query.hasError === withError) &&
        !(active && statusFinished) &&
        !(!active && statusActive) &&
        !(!withError && query.errorCode)
      );
    },
    { message: "category conflicts with lifecycle or error filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeCategory) return true;
      const active = query.excludeCategory.startsWith("active");
      const withError =
        query.excludeCategory.endsWith("-error") &&
        !query.excludeCategory.endsWith("no-error");
      return !(
        query.lifecycle === (active ? "active" : "finished") &&
        query.hasError === withError
      );
    },
    { message: "excludeCategory conflicts with lifecycle and error filters" },
  )
  .refine(
    (query) =>
      (!query.createdMonth ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      (!query.startedMonth ||
        query.startedMonth !== query.excludeStartedMonth) &&
      (!query.finishedMonth ||
        query.finishedMonth !== query.excludeFinishedMonth),
    { message: "month and excluded month must differ" },
  )
  .refine(
    (query) => {
      if (!query.createdMonth) return true;
      const year = Number(query.createdMonth.slice(0, 4));
      return (
        (query.createdYear === undefined || query.createdYear === year) &&
        query.excludeCreatedYear !== year
      );
    },
    { message: "createdMonth conflicts with created year filters" },
  )
  .refine(
    (query) =>
      (query.hasStarted !== false ||
        (!query.startedMonth && !query.excludeStartedMonth)) &&
      (query.hasFinished !== false ||
        (!query.finishedMonth && !query.excludeFinishedMonth)),
    { message: "month filters require recorded jobs" },
  )
  .refine(
    (query) =>
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minErrorLength === undefined ||
        query.maxErrorLength === undefined ||
        query.minErrorLength <= query.maxErrorLength) &&
      (query.minProgressMessageLength === undefined ||
        query.maxProgressMessageLength === undefined ||
        query.minProgressMessageLength <= query.maxProgressMessageLength) &&
      !(query.hasError === false && (query.minErrorLength ?? 0) > 0) &&
      !(query.hasError === true && query.maxErrorLength === 0),
    { message: "length range must not be reversed or contradict error presence" },
  )
  .refine(
    (query) =>
      (!query.stateCategory ||
        query.stateCategory !== query.excludeStateCategory) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      (query.startedWeekday === undefined ||
        query.startedWeekday !== query.excludeStartedWeekday) &&
      (query.finishedWeekday === undefined ||
        query.finishedWeekday !== query.excludeFinishedWeekday) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      (query.startedDay === undefined ||
        query.startedDay !== query.excludeStartedDay) &&
      (query.finishedDay === undefined ||
        query.finishedDay !== query.excludeFinishedDay),
    { message: "state category, weekday, day and exclusions must differ" },
  )
  .refine(
    (query) => {
      // 🧩 状態区分と実行中／終了済み・状態・エラーの有無・
      // キャンセル要求・複合区分・エラー種別の矛盾を拒否する。
      const parse = (value?: string) =>
        value
          ? {
              active: value.startsWith("active"),
              withError:
                value.includes("-error-") && !value.includes("no-error"),
              cancel: value.endsWith("cancel-requested"),
            }
          : undefined;
      const state = parse(query.stateCategory);
      const statusActive =
        query.status === "queued" || query.status === "running";
      const statusFinished =
        query.status === "completed" ||
        query.status === "failed" ||
        query.status === "cancelled";
      if (
        state &&
        ((query.lifecycle &&
          query.lifecycle !== (state.active ? "active" : "finished")) ||
          (query.hasError !== undefined && query.hasError !== state.withError) ||
          (query.cancelRequested !== undefined &&
            query.cancelRequested !== state.cancel) ||
          (state.active && statusFinished) ||
          (!state.active && statusActive) ||
          (!state.withError && query.errorCode) ||
          (query.category &&
            query.category !==
              `${state.active ? "active" : "finished"}-${state.withError ? "error" : "no-error"}`))
      )
        return false;
      const excluded = parse(query.excludeStateCategory);
      if (!excluded) return true;
      const fixedByCategory =
        query.category ===
          `${excluded.active ? "active" : "finished"}-${excluded.withError ? "error" : "no-error"}` &&
        query.cancelRequested === excluded.cancel;
      return !(
        fixedByCategory ||
        (query.lifecycle === (excluded.active ? "active" : "finished") &&
          query.hasError === excluded.withError &&
          query.cancelRequested === excluded.cancel)
      );
    },
    { message: "state category conflicts with other filters" },
  )
  .refine(
    (query) =>
      // 🏃 開始・終了記録なしと開始・終了曜日／日は矛盾として拒否する。
      (query.hasStarted !== false ||
        (query.startedWeekday === undefined &&
          query.excludeStartedWeekday === undefined &&
          query.startedDay === undefined &&
          query.excludeStartedDay === undefined)) &&
      (query.hasFinished !== false ||
        (query.finishedWeekday === undefined &&
          query.excludeFinishedWeekday === undefined &&
          query.finishedDay === undefined &&
          query.excludeFinishedDay === undefined)),
    { message: "weekday/day filters require recorded jobs" },
  )
  .refine(
    (query) => {
      // 🗓️ 指定年月に存在しない日は矛盾として拒否する（2月はうるう年を許容）。
      const exists = (month?: string, day?: number) => {
        if (!month || day === undefined) return true;
        const monthNumber = Number(month.slice(5, 7));
        const maxDay =
          monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
        return day <= maxDay;
      };
      return (
        exists(query.createdMonth, query.createdDay) &&
        exists(query.startedMonth, query.startedDay) &&
        exists(query.finishedMonth, query.finishedDay)
      );
    },
    { message: "day does not exist in the specified month" },
  )
  .refine(
    (query) => {
      // 🔤 合計・最長項目と個別文字数範囲、レシピ ID とその文字数の矛盾。
      const mins = [
        query.minMessageLength,
        query.minRecipeNameLength,
        query.minProgressMessageLength,
        query.minErrorLength,
      ];
      const maxes = [
        query.maxMessageLength,
        query.maxRecipeNameLength,
        query.maxProgressMessageLength,
        query.maxErrorLength,
      ];
      const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      const recipeIdLength = query.recipeId
        ? [...query.recipeId].length
        : undefined;
      const excludeRecipeIdLength = query.excludeRecipeId
        ? [...query.excludeRecipeId].length
        : undefined;
      return (
        (query.minTotalLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minTotalLength <= query.maxTotalLength) &&
        (query.minLongestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minLongestLength <= query.maxLongestLength) &&
        (query.minRecipeIdLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minRecipeIdLength <= query.maxRecipeIdLength) &&
        (query.maxTotalLength === undefined || sumMins <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minTotalLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.maxLongestLength === undefined ||
          mins.every(
            (value) => value === undefined || value <= query.maxLongestLength!,
          )) &&
        (query.minLongestLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
        (query.minLongestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minLongestLength <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minTotalLength <= query.maxLongestLength * 4) &&
        (recipeIdLength === undefined ||
          ((query.minRecipeIdLength === undefined ||
            recipeIdLength >= query.minRecipeIdLength) &&
            (query.maxRecipeIdLength === undefined ||
              recipeIdLength <= query.maxRecipeIdLength))) &&
        !(
          excludeRecipeIdLength !== undefined &&
          query.minRecipeIdLength !== undefined &&
          query.maxRecipeIdLength !== undefined &&
          query.minRecipeIdLength === query.maxRecipeIdLength &&
          excludeRecipeIdLength === query.minRecipeIdLength &&
          query.recipeId === query.excludeRecipeId
        )
      );
    },
    { message: "total/longest/recipe id length filters must not contradict" },
  )
  .refine(
    (query) =>
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      (query.startedHour === undefined ||
        query.startedHour !== query.excludeStartedHour) &&
      (query.finishedHour === undefined ||
        query.finishedHour !== query.excludeFinishedHour),
    { message: "detail category, hour and exclusions must differ" },
  )
  .refine(
    (query) => {
      // 🧩 詳細区分と実行中／終了済み・状態・エラーの有無・
      // キャンセル要求・複合区分・状態区分・実行者・エラー種別の矛盾を拒否する。
      const parse = (value?: string) =>
        value
          ? {
              active: value.startsWith("active"),
              withError:
                value.includes("-error-") && !value.includes("no-error"),
              cancel: value.includes("cancel-requested"),
              actor: value.endsWith("-actor") && !value.endsWith("no-actor"),
              state: value.replace(/-(no-)?actor$/, ""),
              category: value
                .replace(/-(no-)?actor$/, "")
                .replace(/-(no-cancel|cancel-requested)$/, ""),
            }
          : undefined;
      const detail = parse(query.detailCategory);
      const statusActive =
        query.status === "queued" || query.status === "running";
      const statusFinished =
        query.status === "completed" ||
        query.status === "failed" ||
        query.status === "cancelled";
      if (
        detail &&
        ((query.lifecycle &&
          query.lifecycle !== (detail.active ? "active" : "finished")) ||
          (query.hasError !== undefined && query.hasError !== detail.withError) ||
          (query.cancelRequested !== undefined &&
            query.cancelRequested !== detail.cancel) ||
          (detail.active && statusFinished) ||
          (!detail.active && statusActive) ||
          (!detail.withError && query.errorCode) ||
          (query.category && query.category !== detail.category) ||
          (query.stateCategory && query.stateCategory !== detail.state) ||
          // 👥 実行者記録なしと実行者種別・ロールの指定は矛盾する。
          // unknown は記録なしも含むため許容する。
          (!detail.actor &&
            ((query.actorKind && query.actorKind !== "unknown") ||
              query.actorRole)))
      )
        return false;
      const excluded = parse(query.excludeDetailCategory);
      if (!excluded) return true;
      const fixed =
        query.lifecycle === (excluded.active ? "active" : "finished") &&
        query.hasError === excluded.withError &&
        query.cancelRequested === excluded.cancel;
      return !(
        (fixed && query.stateCategory === excluded.state) ||
        (query.stateCategory === excluded.state &&
          ((excluded.actor &&
            query.actorKind &&
            query.actorKind !== "unknown") ||
            (!excluded.actor && query.actorKind === "unknown")))
      );
    },
    { message: "detail category conflicts with other filters" },
  )
  .refine(
    (query) =>
      // 🏃 開始・終了記録なしと開始・終了時は矛盾として拒否する。
      (query.hasStarted !== false ||
        (query.startedHour === undefined &&
          query.excludeStartedHour === undefined)) &&
      (query.hasFinished !== false ||
        (query.finishedHour === undefined &&
          query.excludeFinishedHour === undefined)),
    { message: "hour filters require recorded jobs" },
  )
  .refine(
    (query) => {
      // 🔤 合計（ID含む）・最短項目と個別・合計・最長の文字数範囲の矛盾。
      const mins = [
        query.minMessageLength,
        query.minRecipeNameLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const maxes = [
        query.maxMessageLength,
        query.maxRecipeNameLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      const sumMins = mins.reduce<number>((sum, v) => sum + (v ?? 0), 0);
      const allMax = maxes.every((v) => v !== undefined);
      const sumMaxes = maxes.reduce<number>((sum, v) => sum + (v ?? 0), 0);
      return (
        (query.minCombinedLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minCombinedLength <= query.maxCombinedLength) &&
        (query.minShortestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minShortestLength <= query.maxShortestLength) &&
        (query.maxCombinedLength === undefined ||
          sumMins <= query.maxCombinedLength) &&
        (query.minCombinedLength === undefined ||
          !allMax ||
          query.minCombinedLength <= sumMaxes) &&
        // 🔤 最短項目は各項目以下で、合計は最短項目の4倍以上。
        (query.minShortestLength === undefined ||
          !allMax ||
          query.minShortestLength <= Math.min(...maxes.map((v) => v ?? 0))) &&
        (query.maxShortestLength === undefined ||
          mins.every(
            (v) => v === undefined || v <= query.maxShortestLength!,
          )) &&
        (query.minCombinedLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minCombinedLength <= query.maxShortestLength * 4) &&
        (query.minShortestLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minShortestLength * 4 <= query.maxCombinedLength) &&
        // 🔤 合計（ID含む）は合計（入力・レシピ名・進捗・エラー）と
        // ID・レシピ ID の範囲から外れない。
        (query.maxCombinedLength === undefined ||
          query.minTotalLength === undefined ||
          query.minTotalLength +
            (query.minIdLength ?? 0) +
            (query.minRecipeIdLength ?? 0) <=
            query.maxCombinedLength +
              (query.maxProgressMessageLength ?? 100000) +
              (query.maxErrorLength ?? 100000)) &&
        (query.minCombinedLength === undefined ||
          query.maxTotalLength === undefined ||
          !allMax ||
          query.minCombinedLength <=
            query.maxTotalLength +
              (query.maxIdLength ?? 0) +
              (query.maxRecipeIdLength ?? 0))
      );
    },
    { message: "combined/shortest length filters must not contradict" },
  )
  // 🧩 拡張区分と詳細区分・実行中／終了済み・状態・エラーの有無・
  // キャンセル要求・複合区分・状態区分・実行者・エラー種別・
  // 入力の空白の矛盾を拒否する。
  .refine(
    (query) => {
      if (!query.extendedCategory) return true;
      const spaced = query.extendedCategory.endsWith("-spaced");
      const detailValue = query.extendedCategory.replace(
        /-(spaced|compact)$/,
        "",
      );
      const active = detailValue.startsWith("active");
      const withError =
        detailValue.includes("-error-") && !detailValue.includes("no-error");
      const cancel = detailValue.includes("cancel-requested");
      const actor =
        detailValue.endsWith("-actor") && !detailValue.endsWith("no-actor");
      const state = detailValue.replace(/-(no-)?actor$/, "");
      const category = state.replace(/-(no-cancel|cancel-requested)$/, "");
      const statusActive =
        query.status === "queued" || query.status === "running";
      const statusFinished =
        query.status === "completed" ||
        query.status === "failed" ||
        query.status === "cancelled";
      return (
        query.extendedCategory !== query.excludeExtendedCategory &&
        (!query.detailCategory || query.detailCategory === detailValue) &&
        query.excludeDetailCategory !== detailValue &&
        (!query.lifecycle ||
          query.lifecycle === (active ? "active" : "finished")) &&
        !(active && statusFinished) &&
        !(!active && statusActive) &&
        (query.hasError === undefined || query.hasError === withError) &&
        (withError || !query.errorCode) &&
        (query.cancelRequested === undefined ||
          query.cancelRequested === cancel) &&
        (!query.category || query.category === category) &&
        query.excludeCategory !== category &&
        (!query.stateCategory || query.stateCategory === state) &&
        query.excludeStateCategory !== state &&
        (actor ||
          !((query.actorKind && query.actorKind !== "unknown") ||
            query.actorRole)) &&
        !(
          spaced &&
          query.maxMessageLength !== undefined &&
          query.maxMessageLength < 2
        )
      );
    },
    { message: "extended category conflicts with other filters" },
  )
  // 🧩 詳細区分と入力形状で除外拡張区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeExtendedCategory) return true;
      const actorPart =
        (query.actorKind && query.actorKind !== "unknown") || query.actorRole
          ? "actor"
          : undefined;
      const determinedDetail =
        query.detailCategory ||
        (query.stateCategory && actorPart
          ? `${query.stateCategory}-${actorPart}`
          : query.category &&
              query.cancelRequested !== undefined &&
              actorPart
            ? `${query.category}-${query.cancelRequested ? "cancel-requested" : "no-cancel"}-${actorPart}`
            : query.lifecycle &&
                query.hasError !== undefined &&
                query.cancelRequested !== undefined &&
                actorPart
              ? `${query.lifecycle}-${query.hasError ? "error" : "no-error"}-${query.cancelRequested ? "cancel-requested" : "no-cancel"}-${actorPart}`
              : "");
      return !(
        determinedDetail &&
        query.maxMessageLength !== undefined &&
        query.maxMessageLength <= 1 &&
        `${determinedDetail}-compact` === query.excludeExtendedCategory
      );
    },
    { message: "excludeExtendedCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      (query.createdMinute === undefined ||
        query.createdMinute !== query.excludeCreatedMinute) &&
      (query.startedMinute === undefined ||
        query.startedMinute !== query.excludeStartedMinute) &&
      (query.finishedMinute === undefined ||
        query.finishedMinute !== query.excludeFinishedMinute),
    { message: "minute and excluded minute must differ" },
  )
  .refine(
    (query) =>
      // 🏃 開始・終了記録なしと開始・終了分は矛盾として拒否する。
      (query.hasStarted !== false ||
        (query.startedMinute === undefined &&
          query.excludeStartedMinute === undefined)) &&
      (query.hasFinished !== false ||
        (query.finishedMinute === undefined &&
          query.excludeFinishedMinute === undefined)),
    { message: "minute filters require recorded jobs" },
  )
  // 🔤 文字数差と個別・合計（ID含む）・最短項目の文字数範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minMessageLength,
        query.minRecipeNameLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const maxes = [
        query.maxMessageLength,
        query.maxRecipeNameLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      return (
        (query.minLengthSpread === undefined ||
          query.maxLengthSpread === undefined ||
          query.minLengthSpread <= query.maxLengthSpread) &&
        (query.minLengthSpread === undefined ||
          query.maxCombinedLength === undefined ||
          query.minLengthSpread <= query.maxCombinedLength) &&
        (query.minLengthSpread === undefined ||
          query.maxCombinedLength === undefined ||
          query.minShortestLength === undefined ||
          query.minLengthSpread + query.minShortestLength * 4 <=
            query.maxCombinedLength) &&
        (query.minLengthSpread === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minLengthSpread <= Math.max(...maxes.map((v) => v ?? 0))) &&
        (query.maxLengthSpread === undefined ||
          query.minCombinedLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            Math.ceil(query.minCombinedLength / 4) - query.maxShortestLength) &&
        !(
          query.maxLengthSpread !== undefined &&
          mins.some(
            (min, index) =>
              min !== undefined &&
              maxes.every(
                (value, other) => other === index || value !== undefined,
              ) &&
              min -
                Math.max(
                  ...maxes
                    .filter((_, other) => other !== index)
                    .map((v) => v ?? 0),
                ) >
                query.maxLengthSpread!,
          )
        )
      );
    },
    { message: "length spread conflicts with field lengths" },
  )
  // 🧩 全区分と拡張区分・詳細区分・実行中／終了済み・状態・エラーの有無・
  // キャンセル要求・複合区分・状態区分・実行者・エラー種別・
  // 入力／レシピ名の空白・入力の単語数の矛盾を拒否する。
  .refine(
    (query) => {
      if (query.fullCategory) {
        const recipeSpaced = query.fullCategory.endsWith("-recipe-spaced");
        const extendedValue = query.fullCategory.replace(
          /-recipe-(spaced|compact)$/,
          "",
        );
        const spaced = extendedValue.endsWith("-spaced");
        const detailValue = extendedValue.replace(/-(spaced|compact)$/, "");
        const active = detailValue.startsWith("active");
        const withError =
          detailValue.includes("-error-") && !detailValue.includes("no-error");
        const cancel = detailValue.includes("cancel-requested");
        const actor =
          detailValue.endsWith("-actor") && !detailValue.endsWith("no-actor");
        const state = detailValue.replace(/-(no-)?actor$/, "");
        const category = state.replace(/-(no-cancel|cancel-requested)$/, "");
        const statusActive =
          query.status === "queued" || query.status === "running";
        const statusFinished =
          query.status === "completed" ||
          query.status === "failed" ||
          query.status === "cancelled";
        if (
          query.fullCategory === query.excludeFullCategory ||
          (query.extendedCategory &&
            query.extendedCategory !== extendedValue) ||
          query.excludeExtendedCategory === extendedValue ||
          (query.detailCategory && query.detailCategory !== detailValue) ||
          query.excludeDetailCategory === detailValue ||
          (query.lifecycle &&
            query.lifecycle !== (active ? "active" : "finished")) ||
          (active && statusFinished) ||
          (!active && statusActive) ||
          (query.hasError !== undefined && query.hasError !== withError) ||
          (!withError && query.errorCode) ||
          (query.cancelRequested !== undefined &&
            query.cancelRequested !== cancel) ||
          (query.category && query.category !== category) ||
          query.excludeCategory === category ||
          (query.stateCategory && query.stateCategory !== state) ||
          query.excludeStateCategory === state ||
          (!actor &&
            ((query.actorKind && query.actorKind !== "unknown") ||
              query.actorRole)) ||
          (spaced &&
            query.maxMessageLength !== undefined &&
            query.maxMessageLength < 2) ||
          (spaced && query.maxMessageWords === 0) ||
          (!spaced &&
            query.minMessageWords !== undefined &&
            query.minMessageWords >= 2) ||
          (recipeSpaced &&
            query.maxRecipeNameLength !== undefined &&
            query.maxRecipeNameLength < 2)
        )
          return false;
      }
      // 🧩 拡張区分とレシピ名形状で除外全区分に固定される場合も矛盾とする。
      if (query.excludeFullCategory) {
        const excludedExtended = query.excludeFullCategory.replace(
          /-recipe-(spaced|compact)$/,
          "",
        );
        const actorPart =
          (query.actorKind && query.actorKind !== "unknown") ||
          query.actorRole
            ? "actor"
            : undefined;
        const determinedDetail =
          query.detailCategory ||
          (query.stateCategory && actorPart
            ? `${query.stateCategory}-${actorPart}`
            : query.category &&
                query.cancelRequested !== undefined &&
                actorPart
              ? `${query.category}-${query.cancelRequested ? "cancel-requested" : "no-cancel"}-${actorPart}`
              : query.lifecycle &&
                  query.hasError !== undefined &&
                  query.cancelRequested !== undefined &&
                  actorPart
                ? `${query.lifecycle}-${query.hasError ? "error" : "no-error"}-${query.cancelRequested ? "cancel-requested" : "no-cancel"}-${actorPart}`
                : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxMessageLength !== undefined &&
          query.maxMessageLength <= 1
            ? `${determinedDetail}-compact`
            : "");
        if (
          determinedExtended === excludedExtended &&
          query.excludeFullCategory.endsWith("-recipe-compact") &&
          query.maxRecipeNameLength !== undefined &&
          query.maxRecipeNameLength <= 1
        )
          return false;
      }
      return true;
    },
    { message: "full category conflicts with other filters" },
  )
  .refine(
    (query) =>
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      (query.startedSecond === undefined ||
        query.startedSecond !== query.excludeStartedSecond) &&
      (query.finishedSecond === undefined ||
        query.finishedSecond !== query.excludeFinishedSecond),
    { message: "second and excluded second must differ" },
  )
  .refine(
    (query) =>
      // 🏃 開始・終了記録なしと開始・終了秒は矛盾として拒否する。
      (query.hasStarted !== false ||
        (query.startedSecond === undefined &&
          query.excludeStartedSecond === undefined)) &&
      (query.hasFinished !== false ||
        (query.finishedSecond === undefined &&
          query.excludeFinishedSecond === undefined)),
    { message: "second filters require recorded jobs" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  // 🔤 中央値項目と個別・合計（ID含む）・最短・文字数差の範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minMessageLength,
        query.minRecipeNameLength,
        query.minIdLength,
      ].filter((value) => value !== undefined) as number[];
      const maxes = [
        query.maxMessageLength,
        query.maxRecipeNameLength,
        query.maxIdLength,
      ].filter((value) => value !== undefined) as number[];
      return (
        (query.minMedianLength === undefined ||
          maxes.length < 3 ||
          query.minMedianLength <= [...maxes].sort((a, b) => a - b)[1]) &&
        (query.maxMedianLength === undefined ||
          mins.length < 3 ||
          query.maxMedianLength >= [...mins].sort((a, b) => a - b)[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength <= query.maxCombinedLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  .refine(
    (query) =>
      query.minMessageWords === undefined ||
      query.maxMessageWords === undefined ||
      query.minMessageWords <= query.maxMessageWords,
    { message: "minMessageWords must not exceed maxMessageWords" },
  )
  // 🔤 入力の単語数と入力文字数・入力の空白の矛盾。
  .refine(
    (query) =>
      !(
        query.minMessageWords !== undefined &&
        query.minMessageWords >= 1 &&
        query.maxMessageLength !== undefined &&
        query.maxMessageLength < 2 * query.minMessageWords - 1
      ) &&
      !(
        query.minMessageWords !== undefined &&
        query.minMessageWords >= 2 &&
        (query.extendedCategory?.endsWith("-compact") ||
          query.fullCategory?.includes("-compact-recipe-"))
      ) &&
      !(
        query.maxMessageWords === 0 &&
        (query.extendedCategory?.endsWith("-spaced") ||
          query.fullCategory?.includes("-spaced-recipe-"))
      ),
    { message: "message words conflict with message length or spacing" },
  );


// 📋 スケジュール一覧の絞り込み。q は空白区切りの複数語・"引用句"・
// -語の除外として ID・名前・入力・レシピ ID・最終結果・エラー・
// 有効状態へ照合し、match で対象を選べる。enabled / lastStatus /
// excludeLastStatus / hasError / dueState は完全一致、間隔・次回・
// 最終実行・登録・更新は範囲で絞る。未知のパラメータは 400 で拒否する。
export const scheduleListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべて。
    match: z
      .enum(["all", "id", "name", "message", "status", "error", "state"])
      .optional(),
    enabled: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    lastStatus: z.enum(["success", "failed", "skipped", "none"]).optional(),
    // 🚫 除外する最終結果（この結果を除く）。
    excludeLastStatus: z
      .enum(["success", "failed", "skipped", "none"])
      .optional(),
    // ⚠️ エラーの有無。true / false の文字列だけを受け付ける。
    hasError: booleanQuery.optional(),
    // ⏰ 期限の状態。有効なものだけが対象になる。
    dueState: z.enum(["overdue", "upcoming"]).optional(),
    // 🚫 除外する期限状態。無効なものは残る。
    excludeDueState: z.enum(["overdue", "upcoming"]).optional(),
    // ⏱️ 間隔の帯とその除外。
    intervalBand: z.enum(["hourly", "daily", "weekly"]).optional(),
    excludeIntervalBand: z.enum(["hourly", "daily", "weekly"]).optional(),
    // 🏃 最終実行の記録の有無。
    hasLastRun: booleanQuery.optional(),
    // 📅 登録年（UTC）とその除外。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    minMessageLength: z.coerce.number().int().min(0).max(12000).optional(),
    maxMessageLength: z.coerce.number().int().min(0).max(12000).optional(),
    // 🔀 有効状態×期限状態の複合区分とその除外。
    lifecycle: z
      .enum(["enabled-overdue", "enabled-upcoming", "disabled"])
      .optional(),
    excludeLifecycle: z
      .enum(["enabled-overdue", "enabled-upcoming", "disabled"])
      .optional(),
    // 📅 更新年・最終実行年（UTC）とその除外。
    updatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeUpdatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    lastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeLastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // ✏️ 登録後に変更された記録の有無。
    edited: booleanQuery.optional(),
    // ⚠️ エラー文の文字数範囲。エラーが無いものは 0 文字。
    minErrorLength: z.coerce.number().int().min(0).max(12000).optional(),
    maxErrorLength: z.coerce.number().int().min(0).max(12000).optional(),
    // 🧩 状態区分（有効状態×エラーの有無）とその除外。
    category: z
      .enum([
        "enabled-no-error",
        "enabled-error",
        "disabled-no-error",
        "disabled-error",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "enabled-no-error",
        "enabled-error",
        "disabled-no-error",
        "disabled-error",
      ])
      .optional(),
    // 🗓️ 登録・更新・最終実行・次回年月（UTC、YYYY-MM）とその除外。
    createdMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeCreatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    updatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeUpdatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    lastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeLastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    nextMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeNextMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    // 🔤 ID の文字数範囲。
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 状態区分（有効状態×エラーの有無×最終実行の記録の有無）とその除外。
    stateCategory: z.enum([
        "enabled-no-error-run",
        "enabled-no-error-no-run",
        "enabled-error-run",
        "enabled-error-no-run",
        "disabled-no-error-run",
        "disabled-no-error-no-run",
        "disabled-error-run",
        "disabled-error-no-run",
      ]).optional(),
    excludeStateCategory: z.enum([
        "enabled-no-error-run",
        "enabled-no-error-no-run",
        "enabled-error-run",
        "enabled-error-no-run",
        "disabled-no-error-run",
        "disabled-no-error-no-run",
        "disabled-error-run",
        "disabled-error-no-run",
      ]).optional(),
    // 🗓️ 登録・更新・最終実行・次回曜日（UTC、0=日曜）とその除外。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    updatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeUpdatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    lastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeLastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    nextWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeNextWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🗓️ 登録・更新・最終実行・次回日（UTC、1〜31）とその除外。
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    updatedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeUpdatedDay: z.coerce.number().int().min(1).max(31).optional(),
    lastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeLastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    nextDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeNextDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 合計・最長項目（名前・入力・エラー・ID）とレシピ ID の文字数範囲。
    minTotalLength: z.coerce.number().int().min(0).max(26000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(26000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(12000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(12000).optional(),
    minRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 詳細区分（有効状態×エラーの有無×最終実行の記録の有無×変更記録の有無）とその除外。
    detailCategory: z.enum([
        "enabled-no-error-run-edited",
        "enabled-no-error-run-unedited",
        "enabled-no-error-no-run-edited",
        "enabled-no-error-no-run-unedited",
        "enabled-error-run-edited",
        "enabled-error-run-unedited",
        "enabled-error-no-run-edited",
        "enabled-error-no-run-unedited",
        "disabled-no-error-run-edited",
        "disabled-no-error-run-unedited",
        "disabled-no-error-no-run-edited",
        "disabled-no-error-no-run-unedited",
        "disabled-error-run-edited",
        "disabled-error-run-unedited",
        "disabled-error-no-run-edited",
        "disabled-error-no-run-unedited",
      ]).optional(),
    excludeDetailCategory: z.enum([
        "enabled-no-error-run-edited",
        "enabled-no-error-run-unedited",
        "enabled-no-error-no-run-edited",
        "enabled-no-error-no-run-unedited",
        "enabled-error-run-edited",
        "enabled-error-run-unedited",
        "enabled-error-no-run-edited",
        "enabled-error-no-run-unedited",
        "disabled-no-error-run-edited",
        "disabled-no-error-run-unedited",
        "disabled-no-error-no-run-edited",
        "disabled-no-error-no-run-unedited",
        "disabled-error-run-edited",
        "disabled-error-run-unedited",
        "disabled-error-no-run-edited",
        "disabled-error-no-run-unedited",
      ]).optional(),
    // 🕐 登録・更新・最終実行・次回時（UTC、0〜23）とその除外。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    updatedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeUpdatedHour: z.coerce.number().int().min(0).max(23).optional(),
    lastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeLastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    nextHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeNextHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 合計（名前・入力・エラー・ID・レシピ ID）と最短項目の文字数範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(27000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(27000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
    extendedCategory: z.enum([
        "enabled-no-error-run-edited-spaced",
        "enabled-no-error-run-edited-compact",
        "enabled-no-error-run-unedited-spaced",
        "enabled-no-error-run-unedited-compact",
        "enabled-no-error-no-run-edited-spaced",
        "enabled-no-error-no-run-edited-compact",
        "enabled-no-error-no-run-unedited-spaced",
        "enabled-no-error-no-run-unedited-compact",
        "enabled-error-run-edited-spaced",
        "enabled-error-run-edited-compact",
        "enabled-error-run-unedited-spaced",
        "enabled-error-run-unedited-compact",
        "enabled-error-no-run-edited-spaced",
        "enabled-error-no-run-edited-compact",
        "enabled-error-no-run-unedited-spaced",
        "enabled-error-no-run-unedited-compact",
        "disabled-no-error-run-edited-spaced",
        "disabled-no-error-run-edited-compact",
        "disabled-no-error-run-unedited-spaced",
        "disabled-no-error-run-unedited-compact",
        "disabled-no-error-no-run-edited-spaced",
        "disabled-no-error-no-run-edited-compact",
        "disabled-no-error-no-run-unedited-spaced",
        "disabled-no-error-no-run-unedited-compact",
        "disabled-error-run-edited-spaced",
        "disabled-error-run-edited-compact",
        "disabled-error-run-unedited-spaced",
        "disabled-error-run-unedited-compact",
        "disabled-error-no-run-edited-spaced",
        "disabled-error-no-run-edited-compact",
        "disabled-error-no-run-unedited-spaced",
        "disabled-error-no-run-unedited-compact",
      ]).optional(),
    excludeExtendedCategory: z.enum([
        "enabled-no-error-run-edited-spaced",
        "enabled-no-error-run-edited-compact",
        "enabled-no-error-run-unedited-spaced",
        "enabled-no-error-run-unedited-compact",
        "enabled-no-error-no-run-edited-spaced",
        "enabled-no-error-no-run-edited-compact",
        "enabled-no-error-no-run-unedited-spaced",
        "enabled-no-error-no-run-unedited-compact",
        "enabled-error-run-edited-spaced",
        "enabled-error-run-edited-compact",
        "enabled-error-run-unedited-spaced",
        "enabled-error-run-unedited-compact",
        "enabled-error-no-run-edited-spaced",
        "enabled-error-no-run-edited-compact",
        "enabled-error-no-run-unedited-spaced",
        "enabled-error-no-run-unedited-compact",
        "disabled-no-error-run-edited-spaced",
        "disabled-no-error-run-edited-compact",
        "disabled-no-error-run-unedited-spaced",
        "disabled-no-error-run-unedited-compact",
        "disabled-no-error-no-run-edited-spaced",
        "disabled-no-error-no-run-edited-compact",
        "disabled-no-error-no-run-unedited-spaced",
        "disabled-no-error-no-run-unedited-compact",
        "disabled-error-run-edited-spaced",
        "disabled-error-run-edited-compact",
        "disabled-error-run-unedited-spaced",
        "disabled-error-run-unedited-compact",
        "disabled-error-no-run-edited-spaced",
        "disabled-error-no-run-edited-compact",
        "disabled-error-no-run-unedited-spaced",
        "disabled-error-no-run-unedited-compact",
      ]).optional(),
    // 🕒 登録・更新・最終実行・次回分（UTC、0〜59）とその除外。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    updatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeUpdatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    lastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    nextMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeNextMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 名前・入力・ID・レシピ ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(12000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(12000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
    fullCategory: z
      .enum([
        "enabled-no-error-run-edited-spaced-name-spaced",
        "enabled-no-error-run-edited-spaced-name-compact",
        "enabled-no-error-run-edited-compact-name-spaced",
        "enabled-no-error-run-edited-compact-name-compact",
        "enabled-no-error-run-unedited-spaced-name-spaced",
        "enabled-no-error-run-unedited-spaced-name-compact",
        "enabled-no-error-run-unedited-compact-name-spaced",
        "enabled-no-error-run-unedited-compact-name-compact",
        "enabled-no-error-no-run-edited-spaced-name-spaced",
        "enabled-no-error-no-run-edited-spaced-name-compact",
        "enabled-no-error-no-run-edited-compact-name-spaced",
        "enabled-no-error-no-run-edited-compact-name-compact",
        "enabled-no-error-no-run-unedited-spaced-name-spaced",
        "enabled-no-error-no-run-unedited-spaced-name-compact",
        "enabled-no-error-no-run-unedited-compact-name-spaced",
        "enabled-no-error-no-run-unedited-compact-name-compact",
        "enabled-error-run-edited-spaced-name-spaced",
        "enabled-error-run-edited-spaced-name-compact",
        "enabled-error-run-edited-compact-name-spaced",
        "enabled-error-run-edited-compact-name-compact",
        "enabled-error-run-unedited-spaced-name-spaced",
        "enabled-error-run-unedited-spaced-name-compact",
        "enabled-error-run-unedited-compact-name-spaced",
        "enabled-error-run-unedited-compact-name-compact",
        "enabled-error-no-run-edited-spaced-name-spaced",
        "enabled-error-no-run-edited-spaced-name-compact",
        "enabled-error-no-run-edited-compact-name-spaced",
        "enabled-error-no-run-edited-compact-name-compact",
        "enabled-error-no-run-unedited-spaced-name-spaced",
        "enabled-error-no-run-unedited-spaced-name-compact",
        "enabled-error-no-run-unedited-compact-name-spaced",
        "enabled-error-no-run-unedited-compact-name-compact",
        "disabled-no-error-run-edited-spaced-name-spaced",
        "disabled-no-error-run-edited-spaced-name-compact",
        "disabled-no-error-run-edited-compact-name-spaced",
        "disabled-no-error-run-edited-compact-name-compact",
        "disabled-no-error-run-unedited-spaced-name-spaced",
        "disabled-no-error-run-unedited-spaced-name-compact",
        "disabled-no-error-run-unedited-compact-name-spaced",
        "disabled-no-error-run-unedited-compact-name-compact",
        "disabled-no-error-no-run-edited-spaced-name-spaced",
        "disabled-no-error-no-run-edited-spaced-name-compact",
        "disabled-no-error-no-run-edited-compact-name-spaced",
        "disabled-no-error-no-run-edited-compact-name-compact",
        "disabled-no-error-no-run-unedited-spaced-name-spaced",
        "disabled-no-error-no-run-unedited-spaced-name-compact",
        "disabled-no-error-no-run-unedited-compact-name-spaced",
        "disabled-no-error-no-run-unedited-compact-name-compact",
        "disabled-error-run-edited-spaced-name-spaced",
        "disabled-error-run-edited-spaced-name-compact",
        "disabled-error-run-edited-compact-name-spaced",
        "disabled-error-run-edited-compact-name-compact",
        "disabled-error-run-unedited-spaced-name-spaced",
        "disabled-error-run-unedited-spaced-name-compact",
        "disabled-error-run-unedited-compact-name-spaced",
        "disabled-error-run-unedited-compact-name-compact",
        "disabled-error-no-run-edited-spaced-name-spaced",
        "disabled-error-no-run-edited-spaced-name-compact",
        "disabled-error-no-run-edited-compact-name-spaced",
        "disabled-error-no-run-edited-compact-name-compact",
        "disabled-error-no-run-unedited-spaced-name-spaced",
        "disabled-error-no-run-unedited-spaced-name-compact",
        "disabled-error-no-run-unedited-compact-name-spaced",
        "disabled-error-no-run-unedited-compact-name-compact",
      ])
      .optional(),
    excludeFullCategory: z
      .enum([
        "enabled-no-error-run-edited-spaced-name-spaced",
        "enabled-no-error-run-edited-spaced-name-compact",
        "enabled-no-error-run-edited-compact-name-spaced",
        "enabled-no-error-run-edited-compact-name-compact",
        "enabled-no-error-run-unedited-spaced-name-spaced",
        "enabled-no-error-run-unedited-spaced-name-compact",
        "enabled-no-error-run-unedited-compact-name-spaced",
        "enabled-no-error-run-unedited-compact-name-compact",
        "enabled-no-error-no-run-edited-spaced-name-spaced",
        "enabled-no-error-no-run-edited-spaced-name-compact",
        "enabled-no-error-no-run-edited-compact-name-spaced",
        "enabled-no-error-no-run-edited-compact-name-compact",
        "enabled-no-error-no-run-unedited-spaced-name-spaced",
        "enabled-no-error-no-run-unedited-spaced-name-compact",
        "enabled-no-error-no-run-unedited-compact-name-spaced",
        "enabled-no-error-no-run-unedited-compact-name-compact",
        "enabled-error-run-edited-spaced-name-spaced",
        "enabled-error-run-edited-spaced-name-compact",
        "enabled-error-run-edited-compact-name-spaced",
        "enabled-error-run-edited-compact-name-compact",
        "enabled-error-run-unedited-spaced-name-spaced",
        "enabled-error-run-unedited-spaced-name-compact",
        "enabled-error-run-unedited-compact-name-spaced",
        "enabled-error-run-unedited-compact-name-compact",
        "enabled-error-no-run-edited-spaced-name-spaced",
        "enabled-error-no-run-edited-spaced-name-compact",
        "enabled-error-no-run-edited-compact-name-spaced",
        "enabled-error-no-run-edited-compact-name-compact",
        "enabled-error-no-run-unedited-spaced-name-spaced",
        "enabled-error-no-run-unedited-spaced-name-compact",
        "enabled-error-no-run-unedited-compact-name-spaced",
        "enabled-error-no-run-unedited-compact-name-compact",
        "disabled-no-error-run-edited-spaced-name-spaced",
        "disabled-no-error-run-edited-spaced-name-compact",
        "disabled-no-error-run-edited-compact-name-spaced",
        "disabled-no-error-run-edited-compact-name-compact",
        "disabled-no-error-run-unedited-spaced-name-spaced",
        "disabled-no-error-run-unedited-spaced-name-compact",
        "disabled-no-error-run-unedited-compact-name-spaced",
        "disabled-no-error-run-unedited-compact-name-compact",
        "disabled-no-error-no-run-edited-spaced-name-spaced",
        "disabled-no-error-no-run-edited-spaced-name-compact",
        "disabled-no-error-no-run-edited-compact-name-spaced",
        "disabled-no-error-no-run-edited-compact-name-compact",
        "disabled-no-error-no-run-unedited-spaced-name-spaced",
        "disabled-no-error-no-run-unedited-spaced-name-compact",
        "disabled-no-error-no-run-unedited-compact-name-spaced",
        "disabled-no-error-no-run-unedited-compact-name-compact",
        "disabled-error-run-edited-spaced-name-spaced",
        "disabled-error-run-edited-spaced-name-compact",
        "disabled-error-run-edited-compact-name-spaced",
        "disabled-error-run-edited-compact-name-compact",
        "disabled-error-run-unedited-spaced-name-spaced",
        "disabled-error-run-unedited-spaced-name-compact",
        "disabled-error-run-unedited-compact-name-spaced",
        "disabled-error-run-unedited-compact-name-compact",
        "disabled-error-no-run-edited-spaced-name-spaced",
        "disabled-error-no-run-edited-spaced-name-compact",
        "disabled-error-no-run-edited-compact-name-spaced",
        "disabled-error-no-run-edited-compact-name-compact",
        "disabled-error-no-run-unedited-spaced-name-spaced",
        "disabled-error-no-run-unedited-spaced-name-compact",
        "disabled-error-no-run-unedited-compact-name-spaced",
        "disabled-error-no-run-unedited-compact-name-compact",
      ])
      .optional(),
    // 🕒 登録・更新・最終実行・次回秒（UTC、0〜59）とその除外。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    updatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeUpdatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    lastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    nextSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeNextSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 中央値項目（名前・入力・IDの真ん中）の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(12000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(12000).optional(),
    // 🔤 入力の単語数（空白区切り）の範囲。
    minMessageWords: z.coerce.number().int().min(0).max(12000).optional(),
    maxMessageWords: z.coerce.number().int().min(0).max(12000).optional(),
    sort: z
      .enum([
        "registered",
        "name-asc",
        "name-desc",
        "interval-asc",
        "interval-desc",
        "next-asc",
        "next-desc",
        "last-run-desc",
        "last-run-asc",
        "created-desc",
        "created-asc",
        "enabled",
        "relevance",
        "updated-desc",
        "updated-asc",
        "message-asc",
        "message-desc",
        "disabled",
        "overdue-first",
        "name-length-asc",
        "name-length-desc",
        "message-length-asc",
        "message-length-desc",
        "lifecycle",
        "lifecycle-desc",
        "id-asc",
        "id-desc",
        "error-length-asc",
        "error-length-desc",
        "edited-first",
        "unedited-first",
        "category",
        "category-desc",
        "created-month-asc",
        "created-month-desc",
        "updated-month-asc",
        "updated-month-desc",
        "last-run-month-asc",
        "last-run-month-desc",
        "next-month-asc",
        "next-month-desc",
        "id-length-asc",
        "id-length-desc",
        "state-category",
        "state-category-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "updated-weekday-asc",
        "updated-weekday-desc",
        "last-run-weekday-asc",
        "last-run-weekday-desc",
        "next-weekday-asc",
        "next-weekday-desc",
        "created-day-asc",
        "created-day-desc",
        "updated-day-asc",
        "updated-day-desc",
        "last-run-day-asc",
        "last-run-day-desc",
        "next-day-asc",
        "next-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "recipe-id-length-asc",
        "recipe-id-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "updated-hour-asc",
        "updated-hour-desc",
        "last-run-hour-asc",
        "last-run-hour-desc",
        "next-hour-asc",
        "next-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "updated-minute-asc",
        "updated-minute-desc",
        "last-run-minute-asc",
        "last-run-minute-desc",
        "next-minute-asc",
        "next-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "updated-second-asc",
        "updated-second-desc",
        "last-run-second-asc",
        "last-run-second-desc",
        "next-second-asc",
        "next-second-desc",
        "median-length-asc",
        "median-length-desc",
        "message-words-asc",
        "message-words-desc",
      ])
      .optional(),
    minIntervalMinutes: z.coerce.number().int().min(1).max(10080).optional(),
    maxIntervalMinutes: z.coerce.number().int().min(1).max(10080).optional(),
    nextFrom: isoDateTime.optional(),
    nextTo: isoDateTime.optional(),
    lastRunFrom: isoDateTime.optional(),
    lastRunTo: isoDateTime.optional(),
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    updatedFrom: isoDateTime.optional(),
    updatedTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.lastStatus || query.lastStatus !== query.excludeLastStatus,
    { message: "lastStatus and excludeLastStatus must differ" },
  )
  .refine((query) => !query.dueState || query.enabled !== false, {
    message: "dueState requires enabled schedules",
  })
  .refine(
    (query) => !query.dueState || query.dueState !== query.excludeDueState,
    { message: "dueState and excludeDueState must differ" },
  )
  .refine(
    (query) =>
      !query.intervalBand || query.intervalBand !== query.excludeIntervalBand,
    { message: "intervalBand and excludeIntervalBand must differ" },
  )
  .refine(
    (query) =>
      query.createdYear === undefined ||
      query.createdYear !== query.excludeCreatedYear,
    { message: "createdYear and excludeCreatedYear must differ" },
  )
  .refine(
    (query) =>
      query.hasLastRun !== false ||
      (!query.lastRunFrom &&
        !query.lastRunTo &&
        (!query.lastStatus || query.lastStatus === "none")),
    { message: "hasLastRun false conflicts with last-run filters" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) =>
      query.minMessageLength === undefined ||
      query.maxMessageLength === undefined ||
      query.minMessageLength <= query.maxMessageLength,
    { message: "minMessageLength must not exceed maxMessageLength" },
  )
  .refine(
    (query) => !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  .refine(
    (query) => {
      // 🔀 複合区分と有効状態・期限状態の矛盾を弾く。
      if (!query.lifecycle) return true;
      if (query.lifecycle === "disabled")
        return query.enabled !== true && !query.dueState;
      if (query.enabled === false) return false;
      const due = query.lifecycle === "enabled-overdue" ? "overdue" : "upcoming";
      return (
        (!query.dueState || query.dueState === due) &&
        query.excludeDueState !== due
      );
    },
    { message: "lifecycle conflicts with enabled or due state filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeLifecycle) return true;
      if (query.excludeLifecycle === "disabled")
        return query.enabled !== false;
      const due =
        query.excludeLifecycle === "enabled-overdue" ? "overdue" : "upcoming";
      return query.dueState !== due;
    },
    { message: "excludeLifecycle conflicts with enabled or due state filters" },
  )
  .refine(
    (query) =>
      query.updatedYear === undefined ||
      query.updatedYear !== query.excludeUpdatedYear,
    { message: "updatedYear and excludeUpdatedYear must differ" },
  )
  .refine(
    (query) =>
      query.lastRunYear === undefined ||
      query.lastRunYear !== query.excludeLastRunYear,
    { message: "lastRunYear and excludeLastRunYear must differ" },
  )
  .refine(
    (query) => query.hasLastRun !== false || query.lastRunYear === undefined,
    { message: "hasLastRun false conflicts with lastRunYear" },
  )
  .refine(
    (query) =>
      query.minErrorLength === undefined ||
      query.maxErrorLength === undefined ||
      query.minErrorLength <= query.maxErrorLength,
    { message: "minErrorLength must not exceed maxErrorLength" },
  )
  .refine(
    (query) =>
      !(query.hasError === false && (query.minErrorLength || 0) > 0) &&
      !(query.hasError === true && query.maxErrorLength === 0),
    { message: "hasError conflicts with error length range" },
  )
  .refine(
    (query) =>
      query.minIntervalMinutes === undefined ||
      query.maxIntervalMinutes === undefined ||
      query.minIntervalMinutes <= query.maxIntervalMinutes,
    { message: "minIntervalMinutes must not exceed maxIntervalMinutes" },
  )
  .refine(
    (query) => !query.nextFrom || !query.nextTo || query.nextFrom <= query.nextTo,
    { message: "nextFrom must be before nextTo" },
  )
  .refine(
    (query) =>
      !query.lastRunFrom ||
      !query.lastRunTo ||
      query.lastRunFrom <= query.lastRunTo,
    { message: "lastRunFrom must be before lastRunTo" },
  )
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine(
    (query) =>
      !query.updatedFrom ||
      !query.updatedTo ||
      query.updatedFrom <= query.updatedTo,
    { message: "updatedFrom must be before updatedTo" },
  )
  .refine(
    (query) => !query.category || query.category !== query.excludeCategory,
    { message: "category and excludeCategory must differ" },
  )
  .refine(
    (query) => {
      if (!query.category) return true;
      const enabled = query.category.startsWith("enabled");
      const withError =
        query.category.endsWith("-error") &&
        !query.category.endsWith("no-error");
      return (
        (query.enabled === undefined || query.enabled === enabled) &&
        (query.hasError === undefined || query.hasError === withError) &&
        (enabled
          ? query.lifecycle !== "disabled"
          : !query.lifecycle || query.lifecycle === "disabled") &&
        (enabled || !query.dueState) &&
        (withError || (query.minErrorLength ?? 0) === 0) &&
        (!withError || query.maxErrorLength !== 0)
      );
    },
    { message: "category conflicts with enabled or error filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeCategory) return true;
      const enabled = query.excludeCategory.startsWith("enabled");
      const withError =
        query.excludeCategory.endsWith("-error") &&
        !query.excludeCategory.endsWith("no-error");
      return !(
        (query.enabled === enabled && query.hasError === withError) ||
        (query.lifecycle === "disabled" &&
          !enabled &&
          query.hasError === withError) ||
        (query.lifecycle &&
          query.lifecycle !== "disabled" &&
          enabled &&
          query.hasError === withError) ||
        (query.dueState && enabled && query.hasError === withError)
      );
    },
    { message: "excludeCategory conflicts with enabled and error filters" },
  )
  .refine(
    (query) =>
      (!query.createdMonth ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      (!query.updatedMonth ||
        query.updatedMonth !== query.excludeUpdatedMonth) &&
      (!query.lastRunMonth ||
        query.lastRunMonth !== query.excludeLastRunMonth) &&
      (!query.nextMonth || query.nextMonth !== query.excludeNextMonth),
    { message: "month and excluded month must differ" },
  )
  .refine(
    (query) => {
      const monthYear = (month?: string) =>
        month ? Number(month.slice(0, 4)) : undefined;
      const agrees = (
        month: string | undefined,
        year: number | undefined,
        excludeYear: number | undefined,
      ) =>
        !month ||
        ((year === undefined || year === monthYear(month)) &&
          excludeYear !== monthYear(month));
      return (
        agrees(query.createdMonth, query.createdYear, query.excludeCreatedYear) &&
        agrees(query.updatedMonth, query.updatedYear, query.excludeUpdatedYear) &&
        agrees(query.lastRunMonth, query.lastRunYear, query.excludeLastRunYear)
      );
    },
    { message: "month conflicts with year filters" },
  )
  .refine(
    (query) => query.hasLastRun !== false || !query.lastRunMonth,
    { message: "hasLastRun false conflicts with lastRunMonth" },
  )
  .refine(
    (query) =>
      query.minIdLength === undefined ||
      query.maxIdLength === undefined ||
      query.minIdLength <= query.maxIdLength,
    { message: "minIdLength must not exceed maxIdLength" },
  )
  .refine(
    (query) =>
      (!query.stateCategory ||
        query.stateCategory !== query.excludeStateCategory) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      (query.updatedWeekday === undefined ||
        query.updatedWeekday !== query.excludeUpdatedWeekday) &&
      (query.lastRunWeekday === undefined ||
        query.lastRunWeekday !== query.excludeLastRunWeekday) &&
      (query.nextWeekday === undefined ||
        query.nextWeekday !== query.excludeNextWeekday) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      (query.updatedDay === undefined ||
        query.updatedDay !== query.excludeUpdatedDay) &&
      (query.lastRunDay === undefined ||
        query.lastRunDay !== query.excludeLastRunDay) &&
      (query.nextDay === undefined || query.nextDay !== query.excludeNextDay),
    { message: "state category, weekday, and day must differ from exclusions" },
  )
  .refine(
    (query) => {
      // 🧩 状態区分と有効状態・エラー・最終実行記録・複合区分・状態区分
      // （category）・期限状態・最終結果・エラー文字数の矛盾を弾く。
      const parse = (value?: string) =>
        value
          ? {
              enabled: value.startsWith("enabled"),
              withError:
                value.includes("-error-") && !value.includes("no-error"),
              hasRun: value.endsWith("-run") && !value.endsWith("no-run"),
            }
          : undefined;
      const state = parse(query.stateCategory);
      if (state) {
        const category = `${state.enabled ? "enabled" : "disabled"}-${state.withError ? "error" : "no-error"}`;
        if (
          (query.enabled !== undefined && query.enabled !== state.enabled) ||
          (query.hasError !== undefined && query.hasError !== state.withError) ||
          (query.hasLastRun !== undefined &&
            query.hasLastRun !== state.hasRun) ||
          (state.enabled
            ? query.lifecycle === "disabled"
            : Boolean(query.lifecycle) && query.lifecycle !== "disabled") ||
          (!state.enabled && Boolean(query.dueState)) ||
          (query.category !== undefined && query.category !== category) ||
          (!state.hasRun &&
            Boolean(query.lastStatus) &&
            query.lastStatus !== "none") ||
          (state.hasRun && query.lastStatus === "none") ||
          (!state.withError && (query.minErrorLength ?? 0) > 0) ||
          (state.withError && query.maxErrorLength === 0)
        )
          return false;
      }
      const excluded = parse(query.excludeStateCategory);
      if (excluded) {
        const category = `${excluded.enabled ? "enabled" : "disabled"}-${excluded.withError ? "error" : "no-error"}`;
        const fixedByCategory =
          query.category === category &&
          query.hasLastRun === excluded.hasRun;
        if (
          fixedByCategory ||
          (query.enabled === excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun) ||
          (query.lifecycle === "disabled" &&
            !excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun) ||
          (Boolean(query.lifecycle) &&
            query.lifecycle !== "disabled" &&
            excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun) ||
          (Boolean(query.dueState) &&
            excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun)
        )
          return false;
      }
      return true;
    },
    { message: "state category conflicts with other filters" },
  )
  .refine(
    (query) =>
      // 🏃 最終実行記録なしと最終実行曜日／日は矛盾として拒否する。
      query.hasLastRun !== false ||
      (query.lastRunWeekday === undefined &&
        query.excludeLastRunWeekday === undefined &&
        query.lastRunDay === undefined &&
        query.excludeLastRunDay === undefined),
    { message: "last-run weekday/day filters require recorded schedules" },
  )
  .refine(
    (query) => {
      // 🗓️ 指定年月に存在しない日は矛盾として拒否する（2月はうるう年を許容）。
      const exists = (month?: string, day?: number) => {
        if (!month || day === undefined) return true;
        const monthNumber = Number(month.slice(5, 7));
        const maxDay =
          monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
        return day <= maxDay;
      };
      return (
        exists(query.createdMonth, query.createdDay) &&
        exists(query.updatedMonth, query.updatedDay) &&
        exists(query.lastRunMonth, query.lastRunDay) &&
        exists(query.nextMonth, query.nextDay)
      );
    },
    { message: "day does not exist in the specified month" },
  )
  .refine(
    (query) => {
      // 🔤 合計・最長項目と個別文字数範囲の矛盾を弾く。
      const mins = [
        query.minNameLength,
        query.minMessageLength,
        query.minErrorLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxMessageLength,
        query.maxErrorLength,
        query.maxIdLength,
      ];
      const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return (
        (query.minTotalLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minTotalLength <= query.maxTotalLength) &&
        (query.minLongestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minLongestLength <= query.maxLongestLength) &&
        (query.minRecipeIdLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minRecipeIdLength <= query.maxRecipeIdLength) &&
        (query.maxTotalLength === undefined || sumMins <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minTotalLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.maxLongestLength === undefined ||
          mins.every(
            (value) => value === undefined || value <= query.maxLongestLength!,
          )) &&
        (query.minLongestLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
        (query.minLongestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minLongestLength <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minTotalLength <= query.maxLongestLength * 4)
      );
    },
    { message: "total/longest/recipe id length filters must not contradict" },
  )
  .refine(
    (query) =>
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      (query.updatedHour === undefined ||
        query.updatedHour !== query.excludeUpdatedHour) &&
      (query.lastRunHour === undefined ||
        query.lastRunHour !== query.excludeLastRunHour) &&
      (query.nextHour === undefined || query.nextHour !== query.excludeNextHour),
    { message: "detail category and hour must differ from exclusions" },
  )
  .refine(
    (query) => {
      // 🧩 詳細区分と有効状態・エラー・最終実行記録・変更記録・複合区分・
      // 状態区分・詳細状態区分・期限状態・最終結果・エラー文字数の矛盾を弾く。
      const parse = (value?: string) =>
        value
          ? {
              enabled: value.startsWith("enabled"),
              withError:
                value.includes("-error-") && !value.includes("no-error"),
              hasRun: value.includes("-run-") && !value.includes("no-run"),
              edited: value.endsWith("-edited"),
            }
          : undefined;
      const detail = parse(query.detailCategory);
      if (detail) {
        const category = `${detail.enabled ? "enabled" : "disabled"}-${detail.withError ? "error" : "no-error"}`;
        const stateCategory = `${category}-${detail.hasRun ? "run" : "no-run"}`;
        if (
          (query.enabled !== undefined && query.enabled !== detail.enabled) ||
          (query.hasError !== undefined && query.hasError !== detail.withError) ||
          (query.hasLastRun !== undefined &&
            query.hasLastRun !== detail.hasRun) ||
          (query.edited !== undefined && query.edited !== detail.edited) ||
          (detail.enabled
            ? query.lifecycle === "disabled"
            : Boolean(query.lifecycle) && query.lifecycle !== "disabled") ||
          (!detail.enabled && Boolean(query.dueState)) ||
          (query.category !== undefined && query.category !== category) ||
          (query.stateCategory !== undefined &&
            query.stateCategory !== stateCategory) ||
          (!detail.hasRun &&
            Boolean(query.lastStatus) &&
            query.lastStatus !== "none") ||
          (detail.hasRun && query.lastStatus === "none") ||
          (!detail.withError && (query.minErrorLength ?? 0) > 0) ||
          (detail.withError && query.maxErrorLength === 0)
        )
          return false;
      }
      const excluded = parse(query.excludeDetailCategory);
      if (excluded) {
        const category = `${excluded.enabled ? "enabled" : "disabled"}-${excluded.withError ? "error" : "no-error"}`;
        const stateCategory = `${category}-${excluded.hasRun ? "run" : "no-run"}`;
        if (
          (query.stateCategory === stateCategory &&
            query.edited === excluded.edited) ||
          (query.category === category &&
            query.hasLastRun === excluded.hasRun &&
            query.edited === excluded.edited) ||
          (query.enabled === excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun &&
            query.edited === excluded.edited) ||
          (query.lifecycle === "disabled" &&
            !excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun &&
            query.edited === excluded.edited) ||
          (Boolean(query.lifecycle) &&
            query.lifecycle !== "disabled" &&
            excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun &&
            query.edited === excluded.edited) ||
          (Boolean(query.dueState) &&
            excluded.enabled &&
            query.hasError === excluded.withError &&
            query.hasLastRun === excluded.hasRun &&
            query.edited === excluded.edited)
        )
          return false;
      }
      return true;
    },
    { message: "detail category conflicts with other filters" },
  )
  .refine(
    (query) =>
      // 🏃 最終実行記録なしと最終実行時は矛盾として拒否する。
      query.hasLastRun !== false ||
      (query.lastRunHour === undefined &&
        query.excludeLastRunHour === undefined),
    { message: "last-run hour filters require recorded schedules" },
  )
  .refine(
    (query) => {
      // 🔤 合計（レシピ ID 含む）・最短項目と個別・合計・最長の矛盾を弾く。
      const mins = [
        query.minNameLength,
        query.minMessageLength,
        query.minErrorLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxMessageLength,
        query.maxErrorLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      const shortestMins = [
        query.minNameLength,
        query.minMessageLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const shortestMaxes = [
        query.maxNameLength,
        query.maxMessageLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return (
        (query.minCombinedLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minCombinedLength <= query.maxCombinedLength) &&
        (query.minShortestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minShortestLength <= query.maxShortestLength) &&
        (query.maxCombinedLength === undefined ||
          sumMins <= query.maxCombinedLength) &&
        (query.minCombinedLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minCombinedLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.minCombinedLength === undefined ||
          query.maxTotalLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minCombinedLength <=
            query.maxTotalLength + query.maxRecipeIdLength) &&
        (query.maxCombinedLength === undefined ||
          query.minTotalLength === undefined ||
          query.minRecipeIdLength === undefined ||
          query.minTotalLength + query.minRecipeIdLength <=
            query.maxCombinedLength) &&
        (query.minCombinedLength === undefined ||
          query.maxLongestLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minCombinedLength <=
            query.maxLongestLength * 4 + query.maxRecipeIdLength) &&
        (query.maxShortestLength === undefined ||
          shortestMins.every(
            (value) => value === undefined || value <= query.maxShortestLength!,
          )) &&
        (query.minShortestLength === undefined ||
          !shortestMaxes.every((value) => value !== undefined) ||
          query.minShortestLength <=
            Math.min(...shortestMaxes.map((value) => value ?? 0))) &&
        (query.minShortestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength <= query.maxLongestLength) &&
        (query.minShortestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minShortestLength * 3 <= query.maxTotalLength) &&
        (query.minCombinedLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxErrorLength === undefined ||
          query.minCombinedLength <=
            query.maxShortestLength * 4 + query.maxErrorLength)
      );
    },
    { message: "combined/shortest length filters must not contradict" },
  )
  .refine(
    (query) =>
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.createdMinute === undefined ||
        query.createdMinute !== query.excludeCreatedMinute) &&
      (query.updatedMinute === undefined ||
        query.updatedMinute !== query.excludeUpdatedMinute) &&
      (query.lastRunMinute === undefined ||
        query.lastRunMinute !== query.excludeLastRunMinute) &&
      (query.nextMinute === undefined ||
        query.nextMinute !== query.excludeNextMinute),
    { message: "extended category and minute must differ from exclusions" },
  )
  .refine(
    (query) => {
      // 🧩 拡張区分と詳細区分・有効状態・エラー・最終実行記録・変更記録・
      // 複合区分・状態区分・詳細状態区分・期限状態・最終結果・
      // エラー文字数・入力の空白の矛盾を弾く。
      const parse = (value?: string) =>
        value
          ? {
              detail: value.replace(/-(spaced|compact)$/, ""),
              spaced: value.endsWith("-spaced"),
              enabled: value.startsWith("enabled"),
              withError:
                value.includes("-error-") && !value.includes("no-error"),
              hasRun: value.includes("-run-") && !value.includes("no-run"),
              edited: value.includes("-edited-"),
            }
          : undefined;
      const extended = parse(query.extendedCategory);
      if (extended) {
        const category = `${extended.enabled ? "enabled" : "disabled"}-${extended.withError ? "error" : "no-error"}`;
        const stateCategory = `${category}-${extended.hasRun ? "run" : "no-run"}`;
        if (
          (query.detailCategory !== undefined &&
            query.detailCategory !== extended.detail) ||
          query.excludeDetailCategory === extended.detail ||
          (query.enabled !== undefined && query.enabled !== extended.enabled) ||
          (query.hasError !== undefined &&
            query.hasError !== extended.withError) ||
          (query.hasLastRun !== undefined &&
            query.hasLastRun !== extended.hasRun) ||
          (query.edited !== undefined && query.edited !== extended.edited) ||
          (extended.enabled
            ? query.lifecycle === "disabled"
            : Boolean(query.lifecycle) && query.lifecycle !== "disabled") ||
          (!extended.enabled && Boolean(query.dueState)) ||
          (query.category !== undefined && query.category !== category) ||
          query.excludeCategory === category ||
          (query.stateCategory !== undefined &&
            query.stateCategory !== stateCategory) ||
          query.excludeStateCategory === stateCategory ||
          (!extended.hasRun &&
            Boolean(query.lastStatus) &&
            query.lastStatus !== "none") ||
          (extended.hasRun && query.lastStatus === "none") ||
          (!extended.withError && (query.minErrorLength ?? 0) > 0) ||
          (extended.withError && query.maxErrorLength === 0) ||
          (extended.spaced &&
            query.maxMessageLength !== undefined &&
            query.maxMessageLength < 2)
        )
          return false;
      }
      const excluded = parse(query.excludeExtendedCategory);
      if (excluded && !excluded.spaced) {
        // 🧩 詳細区分が決まり入力が最大 1 文字なら compact に固定される。
        const editedPart =
          query.edited === undefined
            ? ""
            : query.edited
              ? "edited"
              : "unedited";
        const determinedDetail =
          query.detailCategory ||
          (query.stateCategory && editedPart
            ? `${query.stateCategory}-${editedPart}`
            : query.category &&
                query.hasLastRun !== undefined &&
                editedPart
              ? `${query.category}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
              : query.enabled !== undefined &&
                  query.hasError !== undefined &&
                  query.hasLastRun !== undefined &&
                  editedPart
                ? `${query.enabled ? "enabled" : "disabled"}-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                : query.lifecycle === "disabled" &&
                    query.hasError !== undefined &&
                    query.hasLastRun !== undefined &&
                    editedPart
                  ? `disabled-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                  : (query.lifecycle || query.dueState) &&
                      query.hasError !== undefined &&
                      query.hasLastRun !== undefined &&
                      editedPart
                    ? `enabled-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                    : "");
        if (
          determinedDetail === excluded.detail &&
          query.maxMessageLength !== undefined &&
          query.maxMessageLength <= 1
        )
          return false;
      }
      return true;
    },
    { message: "extended category conflicts with other filters" },
  )
  .refine(
    (query) =>
      // 🏃 最終実行記録なしと最終実行分は矛盾として拒否する。
      query.hasLastRun !== false ||
      (query.lastRunMinute === undefined &&
        query.excludeLastRunMinute === undefined),
    { message: "last-run minute filters require recorded schedules" },
  )
  .refine(
    (query) => {
      // 🔤 文字数差と個別・合計（レシピ ID 含む）・最長・最短項目の矛盾を弾く。
      const spreadMins = [
        query.minNameLength,
        query.minMessageLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const spreadMaxes = [
        query.maxNameLength,
        query.maxMessageLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      return (
        (query.minLengthSpread === undefined ||
          query.maxLengthSpread === undefined ||
          query.minLengthSpread <= query.maxLengthSpread) &&
        (query.minLengthSpread === undefined ||
          query.maxCombinedLength === undefined ||
          query.minLengthSpread <= query.maxCombinedLength) &&
        (query.minLengthSpread === undefined ||
          query.maxCombinedLength === undefined ||
          query.minShortestLength === undefined ||
          query.minLengthSpread + query.minShortestLength * 4 <=
            query.maxCombinedLength) &&
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minLengthSpread <= query.maxLongestLength) &&
        (query.minLengthSpread === undefined ||
          !spreadMaxes.every((value) => value !== undefined) ||
          query.minLengthSpread <=
            Math.max(...spreadMaxes.map((value) => value ?? 0))) &&
        (query.maxLengthSpread === undefined ||
          query.minCombinedLength === undefined ||
          query.maxErrorLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            Math.ceil((query.minCombinedLength - query.maxErrorLength) / 4) -
              query.maxShortestLength) &&
        (query.maxLengthSpread === undefined ||
          !spreadMins.some(
            (min, index) =>
              min !== undefined &&
              spreadMaxes.every(
                (value, other) => other === index || value !== undefined,
              ) &&
              min -
                Math.max(
                  ...spreadMaxes
                    .filter((_, other) => other !== index)
                    .map((value) => value ?? 0),
                ) >
                query.maxLengthSpread!,
          ))
      );
    },
    { message: "length spread filters must not contradict" },
  )
  // 🧩 全区分と拡張区分・詳細区分・有効状態・エラー・最終実行記録・変更記録・
  // 複合区分・状態区分・詳細状態区分・期限状態・最終結果・
  // エラー文字数・入力／名前の空白・入力の単語数の矛盾を拒否する。
  .refine(
    (query) => {
      if (query.fullCategory) {
        const nameSpaced = query.fullCategory.endsWith("-name-spaced");
        const extendedValue = query.fullCategory.replace(
          /-name-(spaced|compact)$/,
          "",
        );
        const spaced = extendedValue.endsWith("-spaced");
        const detailValue = extendedValue.replace(/-(spaced|compact)$/, "");
        const enabled = detailValue.startsWith("enabled");
        const withError =
          detailValue.includes("-error-") && !detailValue.includes("no-error");
        const hasRun =
          detailValue.includes("-run-") && !detailValue.includes("no-run");
        const edited = detailValue.endsWith("-edited");
        const category = `${enabled ? "enabled" : "disabled"}-${withError ? "error" : "no-error"}`;
        const stateCategory = `${category}-${hasRun ? "run" : "no-run"}`;
        if (
          query.fullCategory === query.excludeFullCategory ||
          (query.extendedCategory &&
            query.extendedCategory !== extendedValue) ||
          query.excludeExtendedCategory === extendedValue ||
          (query.detailCategory && query.detailCategory !== detailValue) ||
          query.excludeDetailCategory === detailValue ||
          (query.enabled !== undefined && query.enabled !== enabled) ||
          (query.hasError !== undefined && query.hasError !== withError) ||
          (query.hasLastRun !== undefined && query.hasLastRun !== hasRun) ||
          (query.edited !== undefined && query.edited !== edited) ||
          (enabled
            ? query.lifecycle === "disabled"
            : Boolean(query.lifecycle) && query.lifecycle !== "disabled") ||
          (!enabled && Boolean(query.dueState)) ||
          (query.category && query.category !== category) ||
          query.excludeCategory === category ||
          (query.stateCategory && query.stateCategory !== stateCategory) ||
          query.excludeStateCategory === stateCategory ||
          (!hasRun &&
            Boolean(query.lastStatus) &&
            query.lastStatus !== "none") ||
          (hasRun && query.lastStatus === "none") ||
          (!withError && (query.minErrorLength ?? 0) > 0) ||
          (withError && query.maxErrorLength === 0) ||
          (spaced &&
            query.maxMessageLength !== undefined &&
            query.maxMessageLength < 2) ||
          (spaced && query.maxMessageWords === 0) ||
          (!spaced &&
            query.minMessageWords !== undefined &&
            query.minMessageWords >= 2) ||
          (nameSpaced &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2)
        )
          return false;
      }
      // 🧩 拡張区分と名前形状で除外全区分に固定される場合も矛盾とする。
      if (query.excludeFullCategory) {
        const excludedExtended = query.excludeFullCategory.replace(
          /-name-(spaced|compact)$/,
          "",
        );
        const editedPart =
          query.edited === undefined
            ? ""
            : query.edited
              ? "edited"
              : "unedited";
        const determinedDetail =
          query.detailCategory ||
          (query.stateCategory && editedPart
            ? `${query.stateCategory}-${editedPart}`
            : query.category &&
                query.hasLastRun !== undefined &&
                editedPart
              ? `${query.category}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
              : query.enabled !== undefined &&
                  query.hasError !== undefined &&
                  query.hasLastRun !== undefined &&
                  editedPart
                ? `${query.enabled ? "enabled" : "disabled"}-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                : query.lifecycle === "disabled" &&
                    query.hasError !== undefined &&
                    query.hasLastRun !== undefined &&
                    editedPart
                  ? `disabled-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                  : (query.lifecycle || query.dueState) &&
                      query.hasError !== undefined &&
                      query.hasLastRun !== undefined &&
                      editedPart
                    ? `enabled-${query.hasError ? "error" : "no-error"}-${query.hasLastRun ? "run" : "no-run"}-${editedPart}`
                    : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxMessageLength !== undefined &&
          query.maxMessageLength <= 1
            ? `${determinedDetail}-compact`
            : determinedDetail &&
                query.minMessageWords !== undefined &&
                query.minMessageWords >= 2
              ? `${determinedDetail}-spaced`
              : "");
        if (
          determinedExtended === excludedExtended &&
          query.excludeFullCategory.endsWith("-name-compact") &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
        )
          return false;
      }
      return true;
    },
    { message: "full category conflicts with other filters" },
  )
  .refine(
    (query) =>
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      (query.updatedSecond === undefined ||
        query.updatedSecond !== query.excludeUpdatedSecond) &&
      (query.lastRunSecond === undefined ||
        query.lastRunSecond !== query.excludeLastRunSecond) &&
      (query.nextSecond === undefined ||
        query.nextSecond !== query.excludeNextSecond),
    { message: "second and excluded second must differ" },
  )
  .refine(
    (query) =>
      // 🏃 最終実行記録なしと最終実行秒は矛盾として拒否する。
      query.hasLastRun !== false ||
      (query.lastRunSecond === undefined &&
        query.excludeLastRunSecond === undefined),
    { message: "last-run second filters require recorded schedules" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  // 🔤 中央値項目と個別・合計（レシピ ID 含む）・最短・文字数差の範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minNameLength,
        query.minMessageLength,
        query.minIdLength,
      ].filter((value) => value !== undefined) as number[];
      const maxes = [
        query.maxNameLength,
        query.maxMessageLength,
        query.maxIdLength,
      ].filter((value) => value !== undefined) as number[];
      return (
        (query.minMedianLength === undefined ||
          maxes.length < 3 ||
          query.minMedianLength <= [...maxes].sort((a, b) => a - b)[1]) &&
        (query.maxMedianLength === undefined ||
          mins.length < 3 ||
          query.maxMedianLength >= [...mins].sort((a, b) => a - b)[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength <= query.maxCombinedLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  .refine(
    (query) =>
      query.minMessageWords === undefined ||
      query.maxMessageWords === undefined ||
      query.minMessageWords <= query.maxMessageWords,
    { message: "minMessageWords must not exceed maxMessageWords" },
  )
  // 🔤 入力の単語数と入力文字数・入力の空白の矛盾。
  .refine(
    (query) =>
      !(
        query.minMessageWords !== undefined &&
        query.minMessageWords >= 1 &&
        query.maxMessageLength !== undefined &&
        query.maxMessageLength < 2 * query.minMessageWords - 1
      ) &&
      !(
        query.minMessageWords !== undefined &&
        query.minMessageWords >= 2 &&
        (query.extendedCategory?.endsWith("-compact") ||
          query.fullCategory?.includes("-compact-name-"))
      ) &&
      !(
        query.maxMessageWords === 0 &&
        (query.extendedCategory?.endsWith("-spaced") ||
          query.fullCategory?.includes("-spaced-name-"))
      ),
    { message: "message words conflict with message length or spacing" },
  );

// 🪝 Webhook トリガー一覧の絞り込み。q は空白区切りの複数語・"引用句"・
// -語の除外として ID・名前・公開接頭辞・レシピ ID・状態・利用有無へ
// 照合し、match で対象を絞れる。status / usage / lifecycle とその除外、
// 発行年・最終利用年・失効年と発行・最終利用・失効年月は完全一致、
// 名前・公開接頭辞・ID の文字数と有効期間（発行から失効までの日数）、
// 状態区分（状態×利用有無×同名の有無）と発行・最終利用・失効の曜日・日、
// 合計・最長項目・レシピ ID の文字数、発行・最終利用・失効は範囲で絞る。
// 未知のパラメータは 400 で拒否する。
export const webhookListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    match: z
      .enum(["all", "name", "prefix", "id", "status", "usage"])
      .optional(),
    status: z.enum(["active", "revoked"]).optional(),
    excludeStatus: z.enum(["active", "revoked"]).optional(),
    usage: z.enum(["used", "unused"]).optional(),
    excludeUsage: z.enum(["used", "unused"]).optional(),
    // 🔀 状態×利用有無の複合区分とその除外。
    lifecycle: z
      .enum([
        "active-used",
        "active-unused",
        "revoked-used",
        "revoked-unused",
      ])
      .optional(),
    excludeLifecycle: z
      .enum([
        "active-used",
        "active-unused",
        "revoked-used",
        "revoked-unused",
      ])
      .optional(),
    // 🗓️ 発行年（UTC）とその除外。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔤 名前の文字数（コードポイント数）の範囲。
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🗓️ 最終利用年（UTC）とその除外。
    lastUsedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeLastUsedYear: z.coerce
      .number()
      .int()
      .min(1900)
      .max(9999)
      .optional(),
    // 🗓️ 失効年（UTC）とその除外。
    revokedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeRevokedYear: z.coerce
      .number()
      .int()
      .min(1900)
      .max(9999)
      .optional(),
    // 🔤 公開接頭辞の文字数（コードポイント数）の範囲。
    minPrefixLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxPrefixLength: z.coerce.number().int().min(0).max(1000).optional(),
    // ⏳ 有効期間（発行から失効までの日数）の範囲。
    minLifetimeDays: z.coerce.number().int().min(0).max(36500).optional(),
    maxLifetimeDays: z.coerce.number().int().min(0).max(36500).optional(),
    // 🗓️ 発行・最終利用・失効年月（UTC、YYYY-MM）とその除外。
    createdMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeCreatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    lastUsedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeLastUsedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    revokedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeRevokedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    // 🔤 ID の文字数（コードポイント数）の範囲。
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 状態区分（状態×利用有無×同名の有無）とその除外。
    stateCategory: z.enum([
        "active-used-shared",
        "active-used-solo",
        "active-unused-shared",
        "active-unused-solo",
        "revoked-used-shared",
        "revoked-used-solo",
        "revoked-unused-shared",
        "revoked-unused-solo",
      ]).optional(),
    excludeStateCategory: z.enum([
        "active-used-shared",
        "active-used-solo",
        "active-unused-shared",
        "active-unused-solo",
        "revoked-used-shared",
        "revoked-used-solo",
        "revoked-unused-shared",
        "revoked-unused-solo",
      ]).optional(),
    // 🗓️ 発行・最終利用・失効曜日（UTC、0=日曜）とその除外。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    lastUsedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeLastUsedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    revokedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeRevokedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🗓️ 発行・最終利用・失効日（UTC、1〜31）とその除外。
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    lastUsedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeLastUsedDay: z.coerce.number().int().min(1).max(31).optional(),
    revokedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeRevokedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 合計・最長項目（名前・公開接頭辞・ID）とレシピ ID の文字数範囲。
    minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxRecipeIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 詳細区分（状態×利用有無×同名の有無×同接頭辞の有無）とその除外。
    detailCategory: z.enum([
        "active-used-name-shared-prefix-shared",
        "active-used-name-shared-prefix-solo",
        "active-used-name-solo-prefix-shared",
        "active-used-name-solo-prefix-solo",
        "active-unused-name-shared-prefix-shared",
        "active-unused-name-shared-prefix-solo",
        "active-unused-name-solo-prefix-shared",
        "active-unused-name-solo-prefix-solo",
        "revoked-used-name-shared-prefix-shared",
        "revoked-used-name-shared-prefix-solo",
        "revoked-used-name-solo-prefix-shared",
        "revoked-used-name-solo-prefix-solo",
        "revoked-unused-name-shared-prefix-shared",
        "revoked-unused-name-shared-prefix-solo",
        "revoked-unused-name-solo-prefix-shared",
        "revoked-unused-name-solo-prefix-solo",
      ]).optional(),
    excludeDetailCategory: z.enum([
        "active-used-name-shared-prefix-shared",
        "active-used-name-shared-prefix-solo",
        "active-used-name-solo-prefix-shared",
        "active-used-name-solo-prefix-solo",
        "active-unused-name-shared-prefix-shared",
        "active-unused-name-shared-prefix-solo",
        "active-unused-name-solo-prefix-shared",
        "active-unused-name-solo-prefix-solo",
        "revoked-used-name-shared-prefix-shared",
        "revoked-used-name-shared-prefix-solo",
        "revoked-used-name-solo-prefix-shared",
        "revoked-used-name-solo-prefix-solo",
        "revoked-unused-name-shared-prefix-shared",
        "revoked-unused-name-shared-prefix-solo",
        "revoked-unused-name-solo-prefix-shared",
        "revoked-unused-name-solo-prefix-solo",
      ]).optional(),
    // 🕐 発行・最終利用・失効時（UTC、0〜23）とその除外。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    lastUsedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeLastUsedHour: z.coerce.number().int().min(0).max(23).optional(),
    revokedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeRevokedHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 合計（名前・公開接頭辞・ID・レシピ ID）と最短項目の文字数範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(4000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(4000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 拡張区分（詳細区分×名前の空白の有無）とその除外。
    extendedCategory: z.enum(["active-used-name-shared-prefix-shared-spaced", "active-used-name-shared-prefix-shared-compact", "active-used-name-shared-prefix-solo-spaced", "active-used-name-shared-prefix-solo-compact", "active-used-name-solo-prefix-shared-spaced", "active-used-name-solo-prefix-shared-compact", "active-used-name-solo-prefix-solo-spaced", "active-used-name-solo-prefix-solo-compact", "active-unused-name-shared-prefix-shared-spaced", "active-unused-name-shared-prefix-shared-compact", "active-unused-name-shared-prefix-solo-spaced", "active-unused-name-shared-prefix-solo-compact", "active-unused-name-solo-prefix-shared-spaced", "active-unused-name-solo-prefix-shared-compact", "active-unused-name-solo-prefix-solo-spaced", "active-unused-name-solo-prefix-solo-compact", "revoked-used-name-shared-prefix-shared-spaced", "revoked-used-name-shared-prefix-shared-compact", "revoked-used-name-shared-prefix-solo-spaced", "revoked-used-name-shared-prefix-solo-compact", "revoked-used-name-solo-prefix-shared-spaced", "revoked-used-name-solo-prefix-shared-compact", "revoked-used-name-solo-prefix-solo-spaced", "revoked-used-name-solo-prefix-solo-compact", "revoked-unused-name-shared-prefix-shared-spaced", "revoked-unused-name-shared-prefix-shared-compact", "revoked-unused-name-shared-prefix-solo-spaced", "revoked-unused-name-shared-prefix-solo-compact", "revoked-unused-name-solo-prefix-shared-spaced", "revoked-unused-name-solo-prefix-shared-compact", "revoked-unused-name-solo-prefix-solo-spaced", "revoked-unused-name-solo-prefix-solo-compact"]).optional(),
    excludeExtendedCategory: z.enum(["active-used-name-shared-prefix-shared-spaced", "active-used-name-shared-prefix-shared-compact", "active-used-name-shared-prefix-solo-spaced", "active-used-name-shared-prefix-solo-compact", "active-used-name-solo-prefix-shared-spaced", "active-used-name-solo-prefix-shared-compact", "active-used-name-solo-prefix-solo-spaced", "active-used-name-solo-prefix-solo-compact", "active-unused-name-shared-prefix-shared-spaced", "active-unused-name-shared-prefix-shared-compact", "active-unused-name-shared-prefix-solo-spaced", "active-unused-name-shared-prefix-solo-compact", "active-unused-name-solo-prefix-shared-spaced", "active-unused-name-solo-prefix-shared-compact", "active-unused-name-solo-prefix-solo-spaced", "active-unused-name-solo-prefix-solo-compact", "revoked-used-name-shared-prefix-shared-spaced", "revoked-used-name-shared-prefix-shared-compact", "revoked-used-name-shared-prefix-solo-spaced", "revoked-used-name-shared-prefix-solo-compact", "revoked-used-name-solo-prefix-shared-spaced", "revoked-used-name-solo-prefix-shared-compact", "revoked-used-name-solo-prefix-solo-spaced", "revoked-used-name-solo-prefix-solo-compact", "revoked-unused-name-shared-prefix-shared-spaced", "revoked-unused-name-shared-prefix-shared-compact", "revoked-unused-name-shared-prefix-solo-spaced", "revoked-unused-name-shared-prefix-solo-compact", "revoked-unused-name-solo-prefix-shared-spaced", "revoked-unused-name-solo-prefix-shared-compact", "revoked-unused-name-solo-prefix-solo-spaced", "revoked-unused-name-solo-prefix-solo-compact"]).optional(),
    // 🕐 発行・最終利用・失効分（UTC、0〜59）とその除外。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    lastUsedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastUsedMinute: z.coerce.number().int().min(0).max(59).optional(),
    revokedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeRevokedMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 文字数差（最長−最短）の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 全区分（拡張区分×公開接頭辞の数字の有無）と除外全区分。
    fullCategory: z.enum(["active-used-name-shared-prefix-shared-spaced-prefix-digit", "active-used-name-shared-prefix-shared-spaced-prefix-nodigit", "active-used-name-shared-prefix-shared-compact-prefix-digit", "active-used-name-shared-prefix-shared-compact-prefix-nodigit", "active-used-name-shared-prefix-solo-spaced-prefix-digit", "active-used-name-shared-prefix-solo-spaced-prefix-nodigit", "active-used-name-shared-prefix-solo-compact-prefix-digit", "active-used-name-shared-prefix-solo-compact-prefix-nodigit", "active-used-name-solo-prefix-shared-spaced-prefix-digit", "active-used-name-solo-prefix-shared-spaced-prefix-nodigit", "active-used-name-solo-prefix-shared-compact-prefix-digit", "active-used-name-solo-prefix-shared-compact-prefix-nodigit", "active-used-name-solo-prefix-solo-spaced-prefix-digit", "active-used-name-solo-prefix-solo-spaced-prefix-nodigit", "active-used-name-solo-prefix-solo-compact-prefix-digit", "active-used-name-solo-prefix-solo-compact-prefix-nodigit", "active-unused-name-shared-prefix-shared-spaced-prefix-digit", "active-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "active-unused-name-shared-prefix-shared-compact-prefix-digit", "active-unused-name-shared-prefix-shared-compact-prefix-nodigit", "active-unused-name-shared-prefix-solo-spaced-prefix-digit", "active-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "active-unused-name-shared-prefix-solo-compact-prefix-digit", "active-unused-name-shared-prefix-solo-compact-prefix-nodigit", "active-unused-name-solo-prefix-shared-spaced-prefix-digit", "active-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "active-unused-name-solo-prefix-shared-compact-prefix-digit", "active-unused-name-solo-prefix-shared-compact-prefix-nodigit", "active-unused-name-solo-prefix-solo-spaced-prefix-digit", "active-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "active-unused-name-solo-prefix-solo-compact-prefix-digit", "active-unused-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-used-name-shared-prefix-shared-spaced-prefix-digit", "revoked-used-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-shared-compact-prefix-digit", "revoked-used-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-used-name-shared-prefix-solo-spaced-prefix-digit", "revoked-used-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-solo-compact-prefix-digit", "revoked-used-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-used-name-solo-prefix-shared-spaced-prefix-digit", "revoked-used-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-shared-compact-prefix-digit", "revoked-used-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-used-name-solo-prefix-solo-spaced-prefix-digit", "revoked-used-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-solo-compact-prefix-digit", "revoked-used-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-digit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-compact-prefix-digit", "revoked-unused-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-digit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-compact-prefix-digit", "revoked-unused-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-digit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-compact-prefix-digit", "revoked-unused-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-compact-prefix-digit", "revoked-unused-name-solo-prefix-solo-compact-prefix-nodigit"]).optional(),
    excludeFullCategory: z.enum(["active-used-name-shared-prefix-shared-spaced-prefix-digit", "active-used-name-shared-prefix-shared-spaced-prefix-nodigit", "active-used-name-shared-prefix-shared-compact-prefix-digit", "active-used-name-shared-prefix-shared-compact-prefix-nodigit", "active-used-name-shared-prefix-solo-spaced-prefix-digit", "active-used-name-shared-prefix-solo-spaced-prefix-nodigit", "active-used-name-shared-prefix-solo-compact-prefix-digit", "active-used-name-shared-prefix-solo-compact-prefix-nodigit", "active-used-name-solo-prefix-shared-spaced-prefix-digit", "active-used-name-solo-prefix-shared-spaced-prefix-nodigit", "active-used-name-solo-prefix-shared-compact-prefix-digit", "active-used-name-solo-prefix-shared-compact-prefix-nodigit", "active-used-name-solo-prefix-solo-spaced-prefix-digit", "active-used-name-solo-prefix-solo-spaced-prefix-nodigit", "active-used-name-solo-prefix-solo-compact-prefix-digit", "active-used-name-solo-prefix-solo-compact-prefix-nodigit", "active-unused-name-shared-prefix-shared-spaced-prefix-digit", "active-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "active-unused-name-shared-prefix-shared-compact-prefix-digit", "active-unused-name-shared-prefix-shared-compact-prefix-nodigit", "active-unused-name-shared-prefix-solo-spaced-prefix-digit", "active-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "active-unused-name-shared-prefix-solo-compact-prefix-digit", "active-unused-name-shared-prefix-solo-compact-prefix-nodigit", "active-unused-name-solo-prefix-shared-spaced-prefix-digit", "active-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "active-unused-name-solo-prefix-shared-compact-prefix-digit", "active-unused-name-solo-prefix-shared-compact-prefix-nodigit", "active-unused-name-solo-prefix-solo-spaced-prefix-digit", "active-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "active-unused-name-solo-prefix-solo-compact-prefix-digit", "active-unused-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-used-name-shared-prefix-shared-spaced-prefix-digit", "revoked-used-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-shared-compact-prefix-digit", "revoked-used-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-used-name-shared-prefix-solo-spaced-prefix-digit", "revoked-used-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-shared-prefix-solo-compact-prefix-digit", "revoked-used-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-used-name-solo-prefix-shared-spaced-prefix-digit", "revoked-used-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-shared-compact-prefix-digit", "revoked-used-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-used-name-solo-prefix-solo-spaced-prefix-digit", "revoked-used-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-used-name-solo-prefix-solo-compact-prefix-digit", "revoked-used-name-solo-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-digit", "revoked-unused-name-shared-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-shared-compact-prefix-digit", "revoked-unused-name-shared-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-digit", "revoked-unused-name-shared-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-shared-prefix-solo-compact-prefix-digit", "revoked-unused-name-shared-prefix-solo-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-digit", "revoked-unused-name-solo-prefix-shared-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-shared-compact-prefix-digit", "revoked-unused-name-solo-prefix-shared-compact-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit", "revoked-unused-name-solo-prefix-solo-spaced-prefix-nodigit", "revoked-unused-name-solo-prefix-solo-compact-prefix-digit", "revoked-unused-name-solo-prefix-solo-compact-prefix-nodigit"]).optional(),
    // 🕒 発行・最終利用・失効秒（UTC、0〜59）とその除外。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    lastUsedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastUsedSecond: z.coerce.number().int().min(0).max(59).optional(),
    revokedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeRevokedSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 中央値項目（名前・公開接頭辞・IDの真ん中）の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔤 名前の単語数（空白区切り）の範囲。
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    sort: z
      .enum([
        "registered",
        "name-asc",
        "name-desc",
        "created-desc",
        "created-asc",
        "last-used-desc",
        "last-used-asc",
        "status",
        "relevance",
        "prefix-asc",
        "prefix-desc",
        "revoked-first",
        "used-first",
        "unused-first",
        "name-length-asc",
        "name-length-desc",
        "id-asc",
        "id-desc",
        "lifecycle",
        "revoked-desc",
        "revoked-asc",
        "lifecycle-desc",
        "prefix-length-asc",
        "prefix-length-desc",
        "lifetime-asc",
        "lifetime-desc",
        "created-month-asc",
        "created-month-desc",
        "last-used-month-asc",
        "last-used-month-desc",
        "revoked-month-asc",
        "revoked-month-desc",
        "id-length-asc",
        "id-length-desc",
        "state-category",
        "state-category-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "last-used-weekday-asc",
        "last-used-weekday-desc",
        "revoked-weekday-asc",
        "revoked-weekday-desc",
        "created-day-asc",
        "created-day-desc",
        "last-used-day-asc",
        "last-used-day-desc",
        "revoked-day-asc",
        "revoked-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "recipe-id-length-asc",
        "recipe-id-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "last-used-hour-asc",
        "last-used-hour-desc",
        "revoked-hour-asc",
        "revoked-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "last-used-minute-asc",
        "last-used-minute-desc",
        "revoked-minute-asc",
        "revoked-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "last-used-second-asc",
        "last-used-second-desc",
        "revoked-second-asc",
        "revoked-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
      ])
      .optional(),
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    lastUsedFrom: isoDateTime.optional(),
    lastUsedTo: isoDateTime.optional(),
    revokedFrom: isoDateTime.optional(),
    revokedTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine(
    (query) =>
      !query.lastUsedFrom ||
      !query.lastUsedTo ||
      query.lastUsedFrom <= query.lastUsedTo,
    { message: "lastUsedFrom must be before lastUsedTo" },
  )
  .refine(
    (query) =>
      !query.revokedFrom ||
      !query.revokedTo ||
      query.revokedFrom <= query.revokedTo,
    { message: "revokedFrom must be before revokedTo" },
  )
  .refine((query) => !query.status || query.status !== query.excludeStatus, {
    message: "status and excludeStatus must differ",
  })
  .refine((query) => !query.usage || query.usage !== query.excludeUsage, {
    message: "usage and excludeUsage must differ",
  })
  .refine(
    (query) =>
      query.usage !== "unused" && query.excludeUsage !== "used"
        ? true
        : !query.lastUsedFrom && !query.lastUsedTo,
    { message: "unused triggers have no last-used period" },
  )
  .refine(
    (query) =>
      query.status !== "active" && query.excludeStatus !== "revoked"
        ? true
        : !query.revokedFrom && !query.revokedTo,
    { message: "active triggers have no revoked period" },
  )
  .refine(
    (query) =>
      !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  .refine(
    (query) =>
      query.createdYear === undefined ||
      query.createdYear !== query.excludeCreatedYear,
    { message: "createdYear and excludeCreatedYear must differ" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) =>
      query.lastUsedYear === undefined ||
      query.lastUsedYear !== query.excludeLastUsedYear,
    { message: "lastUsedYear and excludeLastUsedYear must differ" },
  )
  .refine(
    (query) =>
      query.revokedYear === undefined ||
      query.revokedYear !== query.excludeRevokedYear,
    { message: "revokedYear and excludeRevokedYear must differ" },
  )
  .refine(
    (query) =>
      query.minPrefixLength === undefined ||
      query.maxPrefixLength === undefined ||
      query.minPrefixLength <= query.maxPrefixLength,
    { message: "minPrefixLength must not exceed maxPrefixLength" },
  )
  .refine(
    (query) =>
      query.minLifetimeDays === undefined ||
      query.maxLifetimeDays === undefined ||
      query.minLifetimeDays <= query.maxLifetimeDays,
    { message: "minLifetimeDays must not exceed maxLifetimeDays" },
  )
  // 🗓️ 未利用には最終利用年が無く、有効なものには失効年・有効期間が無い。
  .refine(
    (query) =>
      query.usage !== "unused" && query.excludeUsage !== "used"
        ? true
        : query.lastUsedYear === undefined &&
          query.lastUsedMonth === undefined,
    { message: "unused triggers have no last-used year or month" },
  )
  .refine(
    (query) =>
      query.status !== "active" && query.excludeStatus !== "revoked"
        ? true
        : query.revokedYear === undefined &&
          query.revokedMonth === undefined &&
          query.minLifetimeDays === undefined &&
          query.maxLifetimeDays === undefined,
    { message: "active triggers have no revoked year, month, or lifetime" },
  )
  // 🔀 複合区分は状態・利用有無・期間と矛盾しない範囲だけ受け付ける。
  .refine(
    (query) => {
      if (!query.lifecycle) return true;
      const [status, usage] = query.lifecycle.split("-");
      if (query.status && query.status !== status) return false;
      if (query.usage && query.usage !== usage) return false;
      if (query.excludeStatus === status) return false;
      if (query.excludeUsage === usage) return false;
      if (status === "active" && (query.revokedFrom || query.revokedTo))
        return false;
      if (usage === "unused" && (query.lastUsedFrom || query.lastUsedTo))
        return false;
      if (status === "active" && query.revokedYear !== undefined)
        return false;
      if (
        status === "active" &&
        (query.minLifetimeDays !== undefined ||
          query.maxLifetimeDays !== undefined)
      )
        return false;
      if (usage === "unused" && query.lastUsedYear !== undefined)
        return false;
      if (status === "active" && query.revokedMonth !== undefined)
        return false;
      if (usage === "unused" && query.lastUsedMonth !== undefined)
        return false;
      if (
        status === "active" &&
        (query.revokedWeekday !== undefined || query.revokedDay !== undefined)
      )
        return false;
      if (
        usage === "unused" &&
        (query.lastUsedWeekday !== undefined || query.lastUsedDay !== undefined)
      )
        return false;
      if (status === "active" && query.revokedHour !== undefined)
        return false;
      if (usage === "unused" && query.lastUsedHour !== undefined)
        return false;
      return true;
    },
    { message: "lifecycle conflicts with status, usage, or period filters" },
  )
  .refine(
    (query) =>
      !query.excludeLifecycle ||
      !query.status ||
      !query.usage ||
      `${query.status}-${query.usage}` !== query.excludeLifecycle,
    { message: "excludeLifecycle conflicts with status and usage filters" },
  )
  .refine(
    (query) =>
      (!query.createdMonth ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      (!query.lastUsedMonth ||
        query.lastUsedMonth !== query.excludeLastUsedMonth) &&
      (!query.revokedMonth ||
        query.revokedMonth !== query.excludeRevokedMonth),
    { message: "month and excluded month must differ" },
  )
  .refine(
    (query) => {
      const monthYear = (value?: string) =>
        value ? Number(value.slice(0, 4)) : undefined;
      const agrees = (
        value: string | undefined,
        year: number | undefined,
        excludeYear: number | undefined,
      ) =>
        !value ||
        ((year === undefined || year === monthYear(value)) &&
          excludeYear !== monthYear(value));
      return (
        agrees(
          query.createdMonth,
          query.createdYear,
          query.excludeCreatedYear,
        ) &&
        agrees(
          query.lastUsedMonth,
          query.lastUsedYear,
          query.excludeLastUsedYear,
        ) &&
        agrees(
          query.revokedMonth,
          query.revokedYear,
          query.excludeRevokedYear,
        )
      );
    },
    { message: "month conflicts with year filters" },
  )
  .refine(
    (query) =>
      query.minIdLength === undefined ||
      query.maxIdLength === undefined ||
      query.minIdLength <= query.maxIdLength,
    { message: "minIdLength must not exceed maxIdLength" },
  )
  .refine(
    (query) =>
      (!query.stateCategory ||
        query.stateCategory !== query.excludeStateCategory) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      (query.lastUsedWeekday === undefined ||
        query.lastUsedWeekday !== query.excludeLastUsedWeekday) &&
      (query.revokedWeekday === undefined ||
        query.revokedWeekday !== query.excludeRevokedWeekday) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      (query.lastUsedDay === undefined ||
        query.lastUsedDay !== query.excludeLastUsedDay) &&
      (query.revokedDay === undefined ||
        query.revokedDay !== query.excludeRevokedDay),
    { message: "state category, weekday, and day must differ from exclusions" },
  )
  .refine(
    (query) => {
      // 🧩 状態区分と状態・利用有無・複合区分・期間・年・年月・曜日・日・
      // 有効期間の矛盾を弾く。
      if (!query.stateCategory) return true;
      const [status, usage] = query.stateCategory.split("-");
      const lifecycle = `${status}-${usage}`;
      if (query.status && query.status !== status) return false;
      if (query.usage && query.usage !== usage) return false;
      if (query.excludeStatus === status) return false;
      if (query.excludeUsage === usage) return false;
      if (query.lifecycle && query.lifecycle !== lifecycle) return false;
      if (query.excludeLifecycle === lifecycle) return false;
      if (
        status === "active" &&
        (query.revokedFrom ||
          query.revokedTo ||
          query.revokedYear !== undefined ||
          query.revokedMonth !== undefined ||
          query.revokedWeekday !== undefined ||
          query.revokedDay !== undefined ||
          query.minLifetimeDays !== undefined ||
          query.maxLifetimeDays !== undefined)
      )
        return false;
      if (
        usage === "unused" &&
        (query.lastUsedFrom ||
          query.lastUsedTo ||
          query.lastUsedYear !== undefined ||
          query.lastUsedMonth !== undefined ||
          query.lastUsedWeekday !== undefined ||
          query.lastUsedDay !== undefined)
      )
        return false;
      if (status === "active" && query.revokedHour !== undefined)
        return false;
      if (usage === "unused" && query.lastUsedHour !== undefined)
        return false;
      return true;
    },
    { message: "state category conflicts with other filters" },
  )
  // 🗓️ 未利用には最終利用曜日・日が無く、有効なものには失効曜日・日が無い。
  .refine(
    (query) =>
      query.usage !== "unused" && query.excludeUsage !== "used"
        ? true
        : query.lastUsedWeekday === undefined &&
          query.lastUsedDay === undefined,
    { message: "unused triggers have no last-used weekday or day" },
  )
  .refine(
    (query) =>
      query.status !== "active" && query.excludeStatus !== "revoked"
        ? true
        : query.revokedWeekday === undefined &&
          query.revokedDay === undefined,
    { message: "active triggers have no revoked weekday or day" },
  )
  .refine(
    (query) => {
      // 🗓️ 指定年月に存在しない日は矛盾として拒否する（2月はうるう年を許容）。
      const exists = (month?: string, day?: number) => {
        if (!month || day === undefined) return true;
        const monthNumber = Number(month.slice(5, 7));
        const maxDay =
          monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
        return day <= maxDay;
      };
      return (
        exists(query.createdMonth, query.createdDay) &&
        exists(query.lastUsedMonth, query.lastUsedDay) &&
        exists(query.revokedMonth, query.revokedDay)
      );
    },
    { message: "day does not exist in the specified month" },
  )
  .refine(
    (query) => {
      // 🔤 合計・最長項目と個別文字数範囲の矛盾を弾く。
      const mins = [
        query.minNameLength,
        query.minPrefixLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxPrefixLength,
        query.maxIdLength,
      ];
      const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return (
        (query.minTotalLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minTotalLength <= query.maxTotalLength) &&
        (query.minLongestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minLongestLength <= query.maxLongestLength) &&
        (query.minRecipeIdLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minRecipeIdLength <= query.maxRecipeIdLength) &&
        (query.maxTotalLength === undefined || sumMins <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minTotalLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.maxLongestLength === undefined ||
          mins.every(
            (value) => value === undefined || value <= query.maxLongestLength!,
          )) &&
        (query.minLongestLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
        (query.minLongestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minLongestLength <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minTotalLength <= query.maxLongestLength * 3)
      );
    },
    { message: "total/longest/recipe id length filters must not contradict" },
  )
  .refine(
    (query) => {
      // 🧩 詳細区分と状態・利用有無・複合区分・状態区分・期間・年・年月・
      // 曜日・日・時・有効期間の矛盾を弾く。
      if (!query.detailCategory) return true;
      const [status, usage, , nameShared] = query.detailCategory.split("-");
      const lifecycle = `${status}-${usage}`;
      const stateCategory = `${lifecycle}-${nameShared}`;
      if (query.detailCategory === query.excludeDetailCategory) return false;
      if (query.status && query.status !== status) return false;
      if (query.usage && query.usage !== usage) return false;
      if (query.excludeStatus === status) return false;
      if (query.excludeUsage === usage) return false;
      if (query.lifecycle && query.lifecycle !== lifecycle) return false;
      if (query.excludeLifecycle === lifecycle) return false;
      if (query.stateCategory && query.stateCategory !== stateCategory)
        return false;
      if (query.excludeStateCategory === stateCategory) return false;
      if (
        status === "active" &&
        (query.revokedFrom ||
          query.revokedTo ||
          query.revokedYear !== undefined ||
          query.revokedMonth !== undefined ||
          query.revokedWeekday !== undefined ||
          query.revokedDay !== undefined ||
          query.revokedHour !== undefined ||
          query.minLifetimeDays !== undefined ||
          query.maxLifetimeDays !== undefined)
      )
        return false;
      if (
        usage === "unused" &&
        (query.lastUsedFrom ||
          query.lastUsedTo ||
          query.lastUsedYear !== undefined ||
          query.lastUsedMonth !== undefined ||
          query.lastUsedWeekday !== undefined ||
          query.lastUsedDay !== undefined ||
          query.lastUsedHour !== undefined)
      )
        return false;
      return true;
    },
    { message: "detail category conflicts with other filters" },
  )
  .refine(
    (query) =>
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      (query.lastUsedHour === undefined ||
        query.lastUsedHour !== query.excludeLastUsedHour) &&
      (query.revokedHour === undefined ||
        query.revokedHour !== query.excludeRevokedHour),
    { message: "hour and excluded hour must differ" },
  )
  // 🕐 未利用には最終利用時が無く、有効なものには失効時が無い。
  .refine(
    (query) =>
      query.usage !== "unused" && query.excludeUsage !== "used"
        ? true
        : query.lastUsedHour === undefined,
    { message: "unused triggers have no last-used hour" },
  )
  .refine(
    (query) =>
      query.status !== "active" && query.excludeStatus !== "revoked"
        ? true
        : query.revokedHour === undefined,
    { message: "active triggers have no revoked hour" },
  )
  .refine(
    (query) => {
      // 🔤 合計（レシピ ID 含む）・最短と個別・合計・最長の矛盾を弾く。
      const mins = [
        query.minNameLength,
        query.minPrefixLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxPrefixLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      return (
        (query.minCombinedLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minCombinedLength <= query.maxCombinedLength) &&
        (query.minShortestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minShortestLength <= query.maxShortestLength) &&
        (query.maxCombinedLength === undefined ||
          sumMins <= query.maxCombinedLength) &&
        (query.minCombinedLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minCombinedLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.minCombinedLength === undefined ||
          query.maxTotalLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minCombinedLength <=
            query.maxTotalLength + query.maxRecipeIdLength) &&
        (query.maxCombinedLength === undefined ||
          query.minTotalLength === undefined ||
          query.minRecipeIdLength === undefined ||
          query.minTotalLength + query.minRecipeIdLength <=
            query.maxCombinedLength) &&
        (query.minCombinedLength === undefined ||
          query.maxLongestLength === undefined ||
          query.maxRecipeIdLength === undefined ||
          query.minCombinedLength <=
            query.maxLongestLength * 3 + query.maxRecipeIdLength) &&
        (query.minCombinedLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minCombinedLength <= query.maxShortestLength * 4) &&
        (query.maxShortestLength === undefined ||
          mins.every(
            (value) => value === undefined || value <= query.maxShortestLength!,
          )) &&
        (query.minShortestLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minShortestLength <= Math.min(...maxes.map((v) => v ?? 0))) &&
        (query.minShortestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength <= query.maxLongestLength) &&
        (query.minShortestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minShortestLength * 3 <= query.maxTotalLength) &&
        (query.minShortestLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minShortestLength * 4 <= query.maxCombinedLength)
      );
    },
    { message: "combined/shortest length filters must not contradict" },
  )
  .refine(
    (query) => {
      // 🧩 拡張区分と詳細区分・状態・利用有無・複合区分・状態区分・期間・
      // 年・年月・曜日・日・時・分・有効期間・名前文字数の矛盾を弾く。
      const parse = (value: string) => {
        const spaced = value.endsWith("-spaced");
        const detail = value.replace(/-(spaced|compact)$/, "");
        const [status, usage, , nameShared] = detail.split("-");
        return { spaced, detail, status, usage, nameShared };
      };
      if (
        query.extendedCategory &&
        query.extendedCategory === query.excludeExtendedCategory
      ) {
        return false;
      }
      if (query.extendedCategory) {
        const ext = parse(query.extendedCategory);
        const lifecycle = `${ext.status}-${ext.usage}`;
        const stateCategory = `${lifecycle}-${ext.nameShared}`;
        if (query.detailCategory && query.detailCategory !== ext.detail)
          return false;
        if (query.excludeDetailCategory === ext.detail) return false;
        if (query.status && query.status !== ext.status) return false;
        if (query.usage && query.usage !== ext.usage) return false;
        if (query.excludeStatus === ext.status) return false;
        if (query.excludeUsage === ext.usage) return false;
        if (query.lifecycle && query.lifecycle !== lifecycle) return false;
        if (query.excludeLifecycle === lifecycle) return false;
        if (query.stateCategory && query.stateCategory !== stateCategory)
          return false;
        if (query.excludeStateCategory === stateCategory) return false;
        if (ext.status === "active") {
          if (
            query.revokedFrom ||
            query.revokedTo ||
            query.revokedYear !== undefined ||
            query.revokedMonth ||
            query.revokedWeekday !== undefined ||
            query.revokedDay !== undefined ||
            query.revokedHour !== undefined ||
            query.revokedMinute !== undefined ||
            query.minLifetimeDays !== undefined ||
            query.maxLifetimeDays !== undefined
          ) {
            return false;
          }
        }
        if (ext.usage === "unused") {
          if (
            query.lastUsedFrom ||
            query.lastUsedTo ||
            query.lastUsedYear !== undefined ||
            query.lastUsedMonth ||
            query.lastUsedWeekday !== undefined ||
            query.lastUsedDay !== undefined ||
            query.lastUsedHour !== undefined ||
            query.lastUsedMinute !== undefined
          ) {
            return false;
          }
        }
        if (
          ext.spaced &&
          query.maxNameLength !== undefined &&
          query.maxNameLength < 2
        ) {
          return false;
        }
      }
      if (query.excludeExtendedCategory) {
        const excluded = parse(query.excludeExtendedCategory);
        if (
          !excluded.spaced &&
          query.detailCategory === excluded.detail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
        ) {
          return false;
        }
      }
      return true;
    },
    { message: "extended category filters must not contradict" },
  )
  .refine(
    (query) =>
      query.createdMinute === undefined ||
      query.createdMinute !== query.excludeCreatedMinute,
    { message: "created minute and its exclusion must differ" },
  )
  .refine(
    (query) =>
      query.lastUsedMinute === undefined ||
      query.lastUsedMinute !== query.excludeLastUsedMinute,
    { message: "last-used minute and its exclusion must differ" },
  )
  .refine(
    (query) =>
      query.revokedMinute === undefined ||
      query.revokedMinute !== query.excludeRevokedMinute,
    { message: "revoked minute and its exclusion must differ" },
  )
  // 🕐 未利用には最終利用分が無く、有効なものには失効分が無い。
  .refine(
    (query) => {
      if (query.lastUsedMinute === undefined) return true;
      if (query.usage === "unused" || query.excludeUsage === "used")
        return false;
      const categories = [
        query.lifecycle,
        query.stateCategory,
        query.detailCategory,
        query.extendedCategory,
      ];
      return !categories.some(
        (value) => value && value.split("-")[1] === "unused",
      );
    },
    { message: "unused triggers have no last-used minute" },
  )
  .refine(
    (query) => {
      if (query.revokedMinute === undefined) return true;
      if (query.status === "active" || query.excludeStatus === "revoked")
        return false;
      const categories = [
        query.lifecycle,
        query.stateCategory,
        query.detailCategory,
        query.extendedCategory,
      ];
      return !categories.some(
        (value) => value && value.split("-")[0] === "active",
      );
    },
    { message: "active triggers have no revoked minute" },
  )
  .refine(
    (query) => {
      // 🔤 文字数差と個別・合計・最長・最短の矛盾を弾く。
      const mins = [
        query.minNameLength,
        query.minPrefixLength,
        query.minIdLength,
        query.minRecipeIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxPrefixLength,
        query.maxIdLength,
        query.maxRecipeIdLength,
      ];
      const minSpread = query.minLengthSpread;
      const maxSpread = query.maxLengthSpread;
      if (
        minSpread !== undefined &&
        maxSpread !== undefined &&
        minSpread > maxSpread
      ) {
        return false;
      }
      if (
        minSpread !== undefined &&
        query.maxCombinedLength !== undefined &&
        minSpread > query.maxCombinedLength
      ) {
        return false;
      }
      if (
        minSpread !== undefined &&
        query.minShortestLength !== undefined &&
        query.maxCombinedLength !== undefined &&
        minSpread + query.minShortestLength * 4 > query.maxCombinedLength
      ) {
        return false;
      }
      if (
        minSpread !== undefined &&
        query.maxLongestLength !== undefined &&
        query.maxRecipeIdLength !== undefined &&
        minSpread > Math.max(query.maxLongestLength, query.maxRecipeIdLength)
      ) {
        return false;
      }
      if (
        minSpread !== undefined &&
        maxes.every((value) => value !== undefined) &&
        minSpread > Math.max(...maxes.map((v) => v ?? 0))
      ) {
        return false;
      }
      if (
        maxSpread !== undefined &&
        query.minCombinedLength !== undefined &&
        query.maxShortestLength !== undefined &&
        maxSpread <
          Math.ceil(query.minCombinedLength / 4) - query.maxShortestLength
      ) {
        return false;
      }
      if (
        maxSpread !== undefined &&
        query.minLongestLength !== undefined &&
        query.maxShortestLength !== undefined &&
        maxSpread < query.minLongestLength - query.maxShortestLength
      ) {
        return false;
      }
      for (let i = 0; i < mins.length; i++) {
        for (let j = 0; j < maxes.length; j++) {
          if (i === j) continue;
          if (
            maxSpread !== undefined &&
            mins[i] !== undefined &&
            maxes[j] !== undefined &&
            mins[i]! - maxes[j]! > maxSpread
          ) {
            return false;
          }
        }
      }
      return true;
    },
    { message: "length spread filters must not contradict" },
  )
  // 🧩 全区分と拡張区分・詳細区分・状態・利用有無・複合区分・状態区分・
  // 期間・年・年月・曜日・日・時・分・有効期間・名前の空白・単語数の矛盾を拒否する。
  .refine(
    (query) => {
      const parseFull = (value: string) => {
        const digit = value.endsWith("-prefix-digit");
        const extended = value.replace(/-prefix-(digit|nodigit)$/, "");
        const spaced = extended.endsWith("-spaced");
        const detail = extended.replace(/-(spaced|compact)$/, "");
        const [status, usage, , nameShared] = detail.split("-");
        return { digit, extended, spaced, detail, status, usage, nameShared };
      };
      if (query.fullCategory) {
        const full = parseFull(query.fullCategory);
        const lifecycle = `${full.status}-${full.usage}`;
        const stateCategory = `${lifecycle}-${full.nameShared}`;
        if (
          query.fullCategory === query.excludeFullCategory ||
          (query.extendedCategory &&
            query.extendedCategory !== full.extended) ||
          query.excludeExtendedCategory === full.extended ||
          (query.detailCategory && query.detailCategory !== full.detail) ||
          query.excludeDetailCategory === full.detail ||
          (query.status && query.status !== full.status) ||
          (query.usage && query.usage !== full.usage) ||
          query.excludeStatus === full.status ||
          query.excludeUsage === full.usage ||
          (query.lifecycle && query.lifecycle !== lifecycle) ||
          query.excludeLifecycle === lifecycle ||
          (query.stateCategory && query.stateCategory !== stateCategory) ||
          query.excludeStateCategory === stateCategory ||
          (full.status === "active" &&
            (query.revokedFrom ||
              query.revokedTo ||
              query.revokedYear !== undefined ||
              query.revokedMonth ||
              query.revokedWeekday !== undefined ||
              query.revokedDay !== undefined ||
              query.revokedHour !== undefined ||
              query.revokedMinute !== undefined ||
              query.revokedSecond !== undefined ||
              query.minLifetimeDays !== undefined ||
              query.maxLifetimeDays !== undefined)) ||
          (full.usage === "unused" &&
            (query.lastUsedFrom ||
              query.lastUsedTo ||
              query.lastUsedYear !== undefined ||
              query.lastUsedMonth ||
              query.lastUsedWeekday !== undefined ||
              query.lastUsedDay !== undefined ||
              query.lastUsedHour !== undefined ||
              query.lastUsedMinute !== undefined ||
              query.lastUsedSecond !== undefined)) ||
          (full.spaced &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2) ||
          (full.spaced && query.maxNameWords === 0) ||
          (!full.spaced &&
            query.minNameWords !== undefined &&
            query.minNameWords >= 2) ||
          (full.digit &&
            query.maxPrefixLength !== undefined &&
            query.maxPrefixLength < 1)
        )
          return false;
      }
      // 🧩 拡張区分と接頭辞長で除外全区分に固定される場合も矛盾とする。
      if (query.excludeFullCategory) {
        const excluded = parseFull(query.excludeFullCategory);
        if (
          !excluded.digit &&
          query.extendedCategory === excluded.extended &&
          query.maxPrefixLength !== undefined &&
          query.maxPrefixLength <= 0
        )
          return false;
      }
      return true;
    },
    { message: "full category conflicts with other filters" },
  )
  .refine(
    (query) =>
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      (query.lastUsedSecond === undefined ||
        query.lastUsedSecond !== query.excludeLastUsedSecond) &&
      (query.revokedSecond === undefined ||
        query.revokedSecond !== query.excludeRevokedSecond),
    { message: "second and excluded second must differ" },
  )
  // 🕒 未利用には最終利用秒が無く、有効なものには失効秒が無い。
  .refine(
    (query) => {
      if (query.lastUsedSecond === undefined) return true;
      if (query.usage === "unused" || query.excludeUsage === "used")
        return false;
      const categories = [
        query.lifecycle,
        query.stateCategory,
        query.detailCategory,
        query.extendedCategory,
        query.fullCategory,
      ];
      return !categories.some(
        (value) => value && value.split("-")[1] === "unused",
      );
    },
    { message: "unused triggers have no last-used second" },
  )
  .refine(
    (query) => {
      if (query.revokedSecond === undefined) return true;
      if (query.status === "active" || query.excludeStatus === "revoked")
        return false;
      const categories = [
        query.lifecycle,
        query.stateCategory,
        query.detailCategory,
        query.extendedCategory,
        query.fullCategory,
      ];
      return !categories.some(
        (value) => value && value.split("-")[0] === "active",
      );
    },
    { message: "active triggers have no revoked second" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  // 🔤 中央値項目と個別・合計（レシピ ID 含む）・最短・文字数差の範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minNameLength,
        query.minPrefixLength,
        query.minIdLength,
      ].filter((value) => value !== undefined) as number[];
      const maxes = [
        query.maxNameLength,
        query.maxPrefixLength,
        query.maxIdLength,
      ].filter((value) => value !== undefined) as number[];
      return (
        (query.minMedianLength === undefined ||
          maxes.length < 3 ||
          query.minMedianLength <= [...maxes].sort((a, b) => a - b)[1]) &&
        (query.maxMedianLength === undefined ||
          mins.length < 3 ||
          query.maxMedianLength >= [...mins].sort((a, b) => a - b)[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength <= query.maxCombinedLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  .refine(
    (query) =>
      query.minNameWords === undefined ||
      query.maxNameWords === undefined ||
      query.minNameWords <= query.maxNameWords,
    { message: "minNameWords must not exceed maxNameWords" },
  )
  // 🔤 名前の単語数と名前文字数・名前の空白の矛盾。
  .refine(
    (query) =>
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 1 &&
        query.maxNameLength !== undefined &&
        query.maxNameLength < 2 * query.minNameWords - 1
      ) &&
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 2 &&
        (query.extendedCategory?.endsWith("-compact") ||
          query.fullCategory?.includes("-compact-prefix-"))
      ) &&
      !(
        query.maxNameWords === 0 &&
        (query.extendedCategory?.endsWith("-spaced") ||
          query.fullCategory?.includes("-spaced-prefix-"))
      ),
    { message: "name words conflict with name length or spacing" },
  );


// 🕘 レシピのバージョン履歴の絞り込み。q は複数語・引用句・除外語で
// 版番号・名前・説明・タグ・使用モジュール・種別・復元元・現在／過去・
// ノード設定へ部分一致し、match で対象を選べる。source / state /
// moduleId / tag とその除外、説明・タグの有無、タイムアウト設定は
// 完全一致、保存期間・版・ステップ数・タグ数は範囲で絞る。
// 未知のパラメータは 400 で拒否する。
export const versionListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべてを対象にする。
    match: z
      .enum([
        "all",
        "version",
        "name",
        "description",
        "tag",
        "module",
        "source",
        "state",
        "restored",
        "config",
      ])
      .optional(),
    source: z.enum(["save", "restore"]).optional(),
    excludeSource: z.enum(["save", "restore"]).optional(),
    state: z.enum(["current", "past"]).optional(),
    excludeState: z.enum(["current", "past"]).optional(),
    moduleId: moduleId.optional(),
    excludeModuleId: moduleId.optional(),
    tag: z.string().trim().min(1).max(MAX_RECIPE_TAG_LENGTH).optional(),
    excludeTag: z
      .string()
      .trim()
      .min(1)
      .max(MAX_RECIPE_TAG_LENGTH)
      .optional(),
    hasDescription: booleanQuery.optional(),
    hasTags: booleanQuery.optional(),
    timeout: z.enum(["default", "unlimited", "limited"]).optional(),
    excludeTimeout: z.enum(["default", "unlimited", "limited"]).optional(),
    savedYear: z.coerce.number().int().min(1970).max(9999).optional(),
    excludeSavedYear: z.coerce.number().int().min(1970).max(9999).optional(),
    lifecycle: z.enum(["current-save", "current-restore", "past-save", "past-restore"]).optional(),
    excludeLifecycle: z.enum(["current-save", "current-restore", "past-save", "past-restore"]).optional(),
    savedMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeSavedMonth: z.coerce.number().int().min(1).max(12).optional(),
    minRestoredFrom: z.coerce.number().int().min(1).max(1000000).optional(),
    maxRestoredFrom: z.coerce.number().int().min(1).max(1000000).optional(),
    minConfigNodes: z.coerce.number().int().min(0).max(24).optional(),
    maxConfigNodes: z.coerce.number().int().min(0).max(24).optional(),
    minTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAG_LENGTH)
      .optional(),
    maxTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAG_LENGTH)
      .optional(),
    category: z.enum(["current-default", "current-unlimited", "current-limited", "past-default", "past-unlimited", "past-limited"]).optional(),
    excludeCategory: z.enum(["current-default", "current-unlimited", "current-limited", "past-default", "past-unlimited", "past-limited"]).optional(),
    savedYearMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeSavedYearMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    minModuleIdLength: z.coerce.number().int().min(0).max(200).optional(),
    maxModuleIdLength: z.coerce.number().int().min(0).max(200).optional(),
    minConfigLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxConfigLength: z.coerce.number().int().min(0).max(100000).optional(),
    detailCategory: z.enum(["current-save-default", "current-save-unlimited", "current-save-limited", "current-restore-default", "current-restore-unlimited", "current-restore-limited", "past-save-default", "past-save-unlimited", "past-save-limited", "past-restore-default", "past-restore-unlimited", "past-restore-limited"]).optional(),
    excludeDetailCategory: z.enum(["current-save-default", "current-save-unlimited", "current-save-limited", "current-restore-default", "current-restore-unlimited", "current-restore-limited", "past-save-default", "past-save-unlimited", "past-save-limited", "past-restore-default", "past-restore-unlimited", "past-restore-limited"]).optional(),
    savedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeSavedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    savedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeSavedDay: z.coerce.number().int().min(1).max(31).optional(),
    minTotalLength: z.coerce.number().int().min(0).max(200000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(200000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(100000).optional(),
    extendedCategory: z.enum(["current-save-default-described", "current-save-default-plain", "current-save-unlimited-described", "current-save-unlimited-plain", "current-save-limited-described", "current-save-limited-plain", "current-restore-default-described", "current-restore-default-plain", "current-restore-unlimited-described", "current-restore-unlimited-plain", "current-restore-limited-described", "current-restore-limited-plain", "past-save-default-described", "past-save-default-plain", "past-save-unlimited-described", "past-save-unlimited-plain", "past-save-limited-described", "past-save-limited-plain", "past-restore-default-described", "past-restore-default-plain", "past-restore-unlimited-described", "past-restore-unlimited-plain", "past-restore-limited-described", "past-restore-limited-plain"]).optional(),
    excludeExtendedCategory: z.enum(["current-save-default-described", "current-save-default-plain", "current-save-unlimited-described", "current-save-unlimited-plain", "current-save-limited-described", "current-save-limited-plain", "current-restore-default-described", "current-restore-default-plain", "current-restore-unlimited-described", "current-restore-unlimited-plain", "current-restore-limited-described", "current-restore-limited-plain", "past-save-default-described", "past-save-default-plain", "past-save-unlimited-described", "past-save-unlimited-plain", "past-save-limited-described", "past-save-limited-plain", "past-restore-default-described", "past-restore-default-plain", "past-restore-unlimited-described", "past-restore-unlimited-plain", "past-restore-limited-described", "past-restore-limited-plain"]).optional(),
    savedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeSavedHour: z.coerce.number().int().min(0).max(23).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(100000).optional(),
    fullCategory: z.enum(["current-save-default-described-spaced", "current-save-default-described-compact", "current-save-default-plain-spaced", "current-save-default-plain-compact", "current-save-unlimited-described-spaced", "current-save-unlimited-described-compact", "current-save-unlimited-plain-spaced", "current-save-unlimited-plain-compact", "current-save-limited-described-spaced", "current-save-limited-described-compact", "current-save-limited-plain-spaced", "current-save-limited-plain-compact", "current-restore-default-described-spaced", "current-restore-default-described-compact", "current-restore-default-plain-spaced", "current-restore-default-plain-compact", "current-restore-unlimited-described-spaced", "current-restore-unlimited-described-compact", "current-restore-unlimited-plain-spaced", "current-restore-unlimited-plain-compact", "current-restore-limited-described-spaced", "current-restore-limited-described-compact", "current-restore-limited-plain-spaced", "current-restore-limited-plain-compact", "past-save-default-described-spaced", "past-save-default-described-compact", "past-save-default-plain-spaced", "past-save-default-plain-compact", "past-save-unlimited-described-spaced", "past-save-unlimited-described-compact", "past-save-unlimited-plain-spaced", "past-save-unlimited-plain-compact", "past-save-limited-described-spaced", "past-save-limited-described-compact", "past-save-limited-plain-spaced", "past-save-limited-plain-compact", "past-restore-default-described-spaced", "past-restore-default-described-compact", "past-restore-default-plain-spaced", "past-restore-default-plain-compact", "past-restore-unlimited-described-spaced", "past-restore-unlimited-described-compact", "past-restore-unlimited-plain-spaced", "past-restore-unlimited-plain-compact", "past-restore-limited-described-spaced", "past-restore-limited-described-compact", "past-restore-limited-plain-spaced", "past-restore-limited-plain-compact"]).optional(),
    excludeFullCategory: z.enum(["current-save-default-described-spaced", "current-save-default-described-compact", "current-save-default-plain-spaced", "current-save-default-plain-compact", "current-save-unlimited-described-spaced", "current-save-unlimited-described-compact", "current-save-unlimited-plain-spaced", "current-save-unlimited-plain-compact", "current-save-limited-described-spaced", "current-save-limited-described-compact", "current-save-limited-plain-spaced", "current-save-limited-plain-compact", "current-restore-default-described-spaced", "current-restore-default-described-compact", "current-restore-default-plain-spaced", "current-restore-default-plain-compact", "current-restore-unlimited-described-spaced", "current-restore-unlimited-described-compact", "current-restore-unlimited-plain-spaced", "current-restore-unlimited-plain-compact", "current-restore-limited-described-spaced", "current-restore-limited-described-compact", "current-restore-limited-plain-spaced", "current-restore-limited-plain-compact", "past-save-default-described-spaced", "past-save-default-described-compact", "past-save-default-plain-spaced", "past-save-default-plain-compact", "past-save-unlimited-described-spaced", "past-save-unlimited-described-compact", "past-save-unlimited-plain-spaced", "past-save-unlimited-plain-compact", "past-save-limited-described-spaced", "past-save-limited-described-compact", "past-save-limited-plain-spaced", "past-save-limited-plain-compact", "past-restore-default-described-spaced", "past-restore-default-described-compact", "past-restore-default-plain-spaced", "past-restore-default-plain-compact", "past-restore-unlimited-described-spaced", "past-restore-unlimited-described-compact", "past-restore-unlimited-plain-spaced", "past-restore-unlimited-plain-compact", "past-restore-limited-described-spaced", "past-restore-limited-described-compact", "past-restore-limited-plain-spaced", "past-restore-limited-plain-compact"]).optional(),
    savedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeSavedMinute: z.coerce.number().int().min(0).max(59).optional(),
    minLengthSpread: z.coerce.number().int().min(0).max(100000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(100000).optional(),
    completeCategory: z.enum(["current-save-default-described-spaced-tagged", "current-save-default-described-spaced-untagged", "current-save-default-described-compact-tagged", "current-save-default-described-compact-untagged", "current-save-default-plain-spaced-tagged", "current-save-default-plain-spaced-untagged", "current-save-default-plain-compact-tagged", "current-save-default-plain-compact-untagged", "current-save-unlimited-described-spaced-tagged", "current-save-unlimited-described-spaced-untagged", "current-save-unlimited-described-compact-tagged", "current-save-unlimited-described-compact-untagged", "current-save-unlimited-plain-spaced-tagged", "current-save-unlimited-plain-spaced-untagged", "current-save-unlimited-plain-compact-tagged", "current-save-unlimited-plain-compact-untagged", "current-save-limited-described-spaced-tagged", "current-save-limited-described-spaced-untagged", "current-save-limited-described-compact-tagged", "current-save-limited-described-compact-untagged", "current-save-limited-plain-spaced-tagged", "current-save-limited-plain-spaced-untagged", "current-save-limited-plain-compact-tagged", "current-save-limited-plain-compact-untagged", "current-restore-default-described-spaced-tagged", "current-restore-default-described-spaced-untagged", "current-restore-default-described-compact-tagged", "current-restore-default-described-compact-untagged", "current-restore-default-plain-spaced-tagged", "current-restore-default-plain-spaced-untagged", "current-restore-default-plain-compact-tagged", "current-restore-default-plain-compact-untagged", "current-restore-unlimited-described-spaced-tagged", "current-restore-unlimited-described-spaced-untagged", "current-restore-unlimited-described-compact-tagged", "current-restore-unlimited-described-compact-untagged", "current-restore-unlimited-plain-spaced-tagged", "current-restore-unlimited-plain-spaced-untagged", "current-restore-unlimited-plain-compact-tagged", "current-restore-unlimited-plain-compact-untagged", "current-restore-limited-described-spaced-tagged", "current-restore-limited-described-spaced-untagged", "current-restore-limited-described-compact-tagged", "current-restore-limited-described-compact-untagged", "current-restore-limited-plain-spaced-tagged", "current-restore-limited-plain-spaced-untagged", "current-restore-limited-plain-compact-tagged", "current-restore-limited-plain-compact-untagged", "past-save-default-described-spaced-tagged", "past-save-default-described-spaced-untagged", "past-save-default-described-compact-tagged", "past-save-default-described-compact-untagged", "past-save-default-plain-spaced-tagged", "past-save-default-plain-spaced-untagged", "past-save-default-plain-compact-tagged", "past-save-default-plain-compact-untagged", "past-save-unlimited-described-spaced-tagged", "past-save-unlimited-described-spaced-untagged", "past-save-unlimited-described-compact-tagged", "past-save-unlimited-described-compact-untagged", "past-save-unlimited-plain-spaced-tagged", "past-save-unlimited-plain-spaced-untagged", "past-save-unlimited-plain-compact-tagged", "past-save-unlimited-plain-compact-untagged", "past-save-limited-described-spaced-tagged", "past-save-limited-described-spaced-untagged", "past-save-limited-described-compact-tagged", "past-save-limited-described-compact-untagged", "past-save-limited-plain-spaced-tagged", "past-save-limited-plain-spaced-untagged", "past-save-limited-plain-compact-tagged", "past-save-limited-plain-compact-untagged", "past-restore-default-described-spaced-tagged", "past-restore-default-described-spaced-untagged", "past-restore-default-described-compact-tagged", "past-restore-default-described-compact-untagged", "past-restore-default-plain-spaced-tagged", "past-restore-default-plain-spaced-untagged", "past-restore-default-plain-compact-tagged", "past-restore-default-plain-compact-untagged", "past-restore-unlimited-described-spaced-tagged", "past-restore-unlimited-described-spaced-untagged", "past-restore-unlimited-described-compact-tagged", "past-restore-unlimited-described-compact-untagged", "past-restore-unlimited-plain-spaced-tagged", "past-restore-unlimited-plain-spaced-untagged", "past-restore-unlimited-plain-compact-tagged", "past-restore-unlimited-plain-compact-untagged", "past-restore-limited-described-spaced-tagged", "past-restore-limited-described-spaced-untagged", "past-restore-limited-described-compact-tagged", "past-restore-limited-described-compact-untagged", "past-restore-limited-plain-spaced-tagged", "past-restore-limited-plain-spaced-untagged", "past-restore-limited-plain-compact-tagged", "past-restore-limited-plain-compact-untagged"]).optional(),
    excludeCompleteCategory: z.enum(["current-save-default-described-spaced-tagged", "current-save-default-described-spaced-untagged", "current-save-default-described-compact-tagged", "current-save-default-described-compact-untagged", "current-save-default-plain-spaced-tagged", "current-save-default-plain-spaced-untagged", "current-save-default-plain-compact-tagged", "current-save-default-plain-compact-untagged", "current-save-unlimited-described-spaced-tagged", "current-save-unlimited-described-spaced-untagged", "current-save-unlimited-described-compact-tagged", "current-save-unlimited-described-compact-untagged", "current-save-unlimited-plain-spaced-tagged", "current-save-unlimited-plain-spaced-untagged", "current-save-unlimited-plain-compact-tagged", "current-save-unlimited-plain-compact-untagged", "current-save-limited-described-spaced-tagged", "current-save-limited-described-spaced-untagged", "current-save-limited-described-compact-tagged", "current-save-limited-described-compact-untagged", "current-save-limited-plain-spaced-tagged", "current-save-limited-plain-spaced-untagged", "current-save-limited-plain-compact-tagged", "current-save-limited-plain-compact-untagged", "current-restore-default-described-spaced-tagged", "current-restore-default-described-spaced-untagged", "current-restore-default-described-compact-tagged", "current-restore-default-described-compact-untagged", "current-restore-default-plain-spaced-tagged", "current-restore-default-plain-spaced-untagged", "current-restore-default-plain-compact-tagged", "current-restore-default-plain-compact-untagged", "current-restore-unlimited-described-spaced-tagged", "current-restore-unlimited-described-spaced-untagged", "current-restore-unlimited-described-compact-tagged", "current-restore-unlimited-described-compact-untagged", "current-restore-unlimited-plain-spaced-tagged", "current-restore-unlimited-plain-spaced-untagged", "current-restore-unlimited-plain-compact-tagged", "current-restore-unlimited-plain-compact-untagged", "current-restore-limited-described-spaced-tagged", "current-restore-limited-described-spaced-untagged", "current-restore-limited-described-compact-tagged", "current-restore-limited-described-compact-untagged", "current-restore-limited-plain-spaced-tagged", "current-restore-limited-plain-spaced-untagged", "current-restore-limited-plain-compact-tagged", "current-restore-limited-plain-compact-untagged", "past-save-default-described-spaced-tagged", "past-save-default-described-spaced-untagged", "past-save-default-described-compact-tagged", "past-save-default-described-compact-untagged", "past-save-default-plain-spaced-tagged", "past-save-default-plain-spaced-untagged", "past-save-default-plain-compact-tagged", "past-save-default-plain-compact-untagged", "past-save-unlimited-described-spaced-tagged", "past-save-unlimited-described-spaced-untagged", "past-save-unlimited-described-compact-tagged", "past-save-unlimited-described-compact-untagged", "past-save-unlimited-plain-spaced-tagged", "past-save-unlimited-plain-spaced-untagged", "past-save-unlimited-plain-compact-tagged", "past-save-unlimited-plain-compact-untagged", "past-save-limited-described-spaced-tagged", "past-save-limited-described-spaced-untagged", "past-save-limited-described-compact-tagged", "past-save-limited-described-compact-untagged", "past-save-limited-plain-spaced-tagged", "past-save-limited-plain-spaced-untagged", "past-save-limited-plain-compact-tagged", "past-save-limited-plain-compact-untagged", "past-restore-default-described-spaced-tagged", "past-restore-default-described-spaced-untagged", "past-restore-default-described-compact-tagged", "past-restore-default-described-compact-untagged", "past-restore-default-plain-spaced-tagged", "past-restore-default-plain-spaced-untagged", "past-restore-default-plain-compact-tagged", "past-restore-default-plain-compact-untagged", "past-restore-unlimited-described-spaced-tagged", "past-restore-unlimited-described-spaced-untagged", "past-restore-unlimited-described-compact-tagged", "past-restore-unlimited-described-compact-untagged", "past-restore-unlimited-plain-spaced-tagged", "past-restore-unlimited-plain-spaced-untagged", "past-restore-unlimited-plain-compact-tagged", "past-restore-unlimited-plain-compact-untagged", "past-restore-limited-described-spaced-tagged", "past-restore-limited-described-spaced-untagged", "past-restore-limited-described-compact-tagged", "past-restore-limited-described-compact-untagged", "past-restore-limited-plain-spaced-tagged", "past-restore-limited-plain-spaced-untagged", "past-restore-limited-plain-compact-tagged", "past-restore-limited-plain-compact-untagged"]).optional(),
    savedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeSavedSecond: z.coerce.number().int().min(0).max(59).optional(),
    minMedianLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(100000).optional(),
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    minTags: z.coerce.number().int().min(0).max(MAX_RECIPE_TAGS).optional(),
    maxTags: z.coerce.number().int().min(0).max(MAX_RECIPE_TAGS).optional(),
    minModules: z.coerce.number().int().min(0).max(24).optional(),
    maxModules: z.coerce.number().int().min(0).max(24).optional(),
    minTimeoutMs: z.coerce.number().int().min(0).max(3600000).optional(),
    maxTimeoutMs: z.coerce.number().int().min(0).max(3600000).optional(),
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    sort: z
      .enum([
        "relevance",
        "version-desc",
        "version-asc",
        "saved-desc",
        "saved-asc",
        "name-asc",
        "name-desc",
        "steps-asc",
        "steps-desc",
        "current",
        "tags-asc",
        "tags-desc",
        "timeout-asc",
        "timeout-desc",
        "modules-asc",
        "modules-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "restored-first",
        "past-first",
        "lifecycle",
        "lifecycle-desc",
        "saved-month-asc",
        "saved-month-desc",
        "restored-from-asc",
        "restored-from-desc",
        "config-nodes-asc",
        "config-nodes-desc",
        "tag-length-asc",
        "tag-length-desc",
        "category",
        "category-desc",
        "saved-year-month-asc",
        "saved-year-month-desc",
        "module-id-length-asc",
        "module-id-length-desc",
        "config-length-asc",
        "config-length-desc",
        "detail-category",
        "detail-category-desc",
        "saved-weekday-asc",
        "saved-weekday-desc",
        "saved-day-asc",
        "saved-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "saved-hour-asc",
        "saved-hour-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "saved-minute-asc",
        "saved-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "saved-second-asc",
        "saved-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
    savedFrom: isoDateTime.optional(),
    savedTo: isoDateTime.optional(),
    minVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    maxVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    minSteps: z.coerce.number().int().min(0).max(24).optional(),
    maxSteps: z.coerce.number().int().min(0).max(24).optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.savedFrom || !query.savedTo || query.savedFrom <= query.savedTo,
    { message: "savedFrom must be before savedTo" },
  )
  .refine(
    (query) =>
      query.minVersion === undefined ||
      query.maxVersion === undefined ||
      query.minVersion <= query.maxVersion,
    { message: "minVersion must not exceed maxVersion" },
  )
  .refine(
    (query) =>
      query.minSteps === undefined ||
      query.maxSteps === undefined ||
      query.minSteps <= query.maxSteps,
    { message: "minSteps must not exceed maxSteps" },
  )
  .refine(
    (query) =>
      query.minTags === undefined ||
      query.maxTags === undefined ||
      query.minTags <= query.maxTags,
    { message: "minTags must not exceed maxTags" },
  )
  .refine((query) => !query.source || query.source !== query.excludeSource, {
    message: "source and excludeSource must differ",
  })
  .refine((query) => !query.state || query.state !== query.excludeState, {
    message: "state and excludeState must differ",
  })
  .refine(
    (query) => !query.moduleId || query.moduleId !== query.excludeModuleId,
    { message: "moduleId and excludeModuleId must differ" },
  )
  .refine(
    (query) =>
      !query.tag ||
      !query.excludeTag ||
      query.tag.toLowerCase() !== query.excludeTag.toLowerCase(),
    { message: "tag and excludeTag must differ" },
  )
  .refine(
    (query) => !query.timeout || query.timeout !== query.excludeTimeout,
    { message: "timeout and excludeTimeout must differ" },
  )
  .refine(
    (query) =>
      query.savedYear === undefined ||
      query.savedYear !== query.excludeSavedYear,
    { message: "savedYear and excludeSavedYear must differ" },
  )
  .refine(
    (query) => !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  .refine(
    (query) => {
      // 🧭 複合区分は現在／過去・種別と食い違わないようにする。
      const parts = query.lifecycle?.split("-");
      if (!parts) return true;
      const [state, source] = parts;
      return (
        (!query.state || query.state === state) &&
        (!query.source || query.source === source) &&
        query.excludeState !== state &&
        query.excludeSource !== source
      );
    },
    { message: "lifecycle conflicts with state or source filters" },
  )
  .refine(
    (query) =>
      query.savedMonth === undefined ||
      query.savedMonth !== query.excludeSavedMonth,
    { message: "savedMonth and excludeSavedMonth must differ" },
  )
  .refine(
    (query) =>
      query.minRestoredFrom === undefined ||
      query.maxRestoredFrom === undefined ||
      query.minRestoredFrom <= query.maxRestoredFrom,
    { message: "minRestoredFrom must not exceed maxRestoredFrom" },
  )
  .refine(
    (query) =>
      (query.minRestoredFrom === undefined &&
        query.maxRestoredFrom === undefined) ||
      (query.source !== "save" &&
        !query.lifecycle?.endsWith("-save")),
    { message: "saved versions have no restored-from version" },
  )
  .refine(
    (query) =>
      query.minConfigNodes === undefined ||
      query.maxConfigNodes === undefined ||
      query.minConfigNodes <= query.maxConfigNodes,
    { message: "minConfigNodes must not exceed maxConfigNodes" },
  )
  .refine(
    (query) =>
      query.minTagLength === undefined ||
      query.maxTagLength === undefined ||
      query.minTagLength <= query.maxTagLength,
    { message: "minTagLength must not exceed maxTagLength" },
  )
  .refine(
    (query) =>
      (query.hasTags !== false ||
        query.minTagLength === undefined ||
        query.minTagLength === 0) &&
      (query.hasTags !== true || query.maxTagLength !== 0),
    { message: "versions without tags cannot require a tag length" },
  )
  .refine(
    (query) =>
      query.minModules === undefined ||
      query.maxModules === undefined ||
      query.minModules <= query.maxModules,
    { message: "minModules must not exceed maxModules" },
  )
  .refine(
    (query) =>
      query.minTimeoutMs === undefined ||
      query.maxTimeoutMs === undefined ||
      query.minTimeoutMs <= query.maxTimeoutMs,
    { message: "minTimeoutMs must not exceed maxTimeoutMs" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) =>
      query.minDescriptionLength === undefined ||
      query.maxDescriptionLength === undefined ||
      query.minDescriptionLength <= query.maxDescriptionLength,
    {
      message:
        "minDescriptionLength must not exceed maxDescriptionLength",
    },
  )
  .refine(
    (query) =>
      query.timeout !== "default" ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      query.timeout !== "unlimited" ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      (query.hasDescription !== false ||
        query.minDescriptionLength === undefined ||
        query.minDescriptionLength === 0) &&
      (query.hasDescription !== true || query.maxDescriptionLength !== 0),
    { message: "versions without descriptions cannot require one" },
  )
  .refine(
    (query) =>
      query.hasTags !== false ||
      ((query.minTags === undefined || query.minTags === 0) &&
        !query.tag),
    { message: "versions without tags cannot require tags" },
  )
  .refine(
    (query) => !query.category || query.category !== query.excludeCategory,
    { message: "category and excludeCategory must differ" },
  )
  .refine(
    (query) => {
      // 🧭 状態区分は現在／過去・タイムアウト設定・複合区分と食い違わないようにする。
      if (!query.category) return true;
      const [state, timeout] = query.category.split("-");
      return (
        (!query.state || query.state === state) &&
        (!query.timeout || query.timeout === timeout) &&
        query.excludeState !== state &&
        query.excludeTimeout !== timeout &&
        (!query.lifecycle || query.lifecycle.split("-")[0] === state)
      );
    },
    { message: "category conflicts with state, timeout, or lifecycle filters" },
  )
  .refine(
    (query) =>
      !query.category?.endsWith("-default") ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      !query.category?.endsWith("-unlimited") ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      !query.savedYearMonth ||
      query.savedYearMonth !== query.excludeSavedYearMonth,
    { message: "savedYearMonth and excludeSavedYearMonth must differ" },
  )
  .refine(
    (query) =>
      !query.savedYearMonth ||
      ((query.savedYear === undefined ||
        Number(query.savedYearMonth.slice(0, 4)) === query.savedYear) &&
        Number(query.savedYearMonth.slice(0, 4)) !==
          query.excludeSavedYear &&
        (query.savedMonth === undefined ||
          Number(query.savedYearMonth.slice(5)) === query.savedMonth) &&
        Number(query.savedYearMonth.slice(5)) !== query.excludeSavedMonth),
    { message: "savedYearMonth conflicts with saved year or month" },
  )
  .refine(
    (query) =>
      query.minModuleIdLength === undefined ||
      query.maxModuleIdLength === undefined ||
      query.minModuleIdLength <= query.maxModuleIdLength,
    { message: "minModuleIdLength must not exceed maxModuleIdLength" },
  )
  .refine(
    (query) =>
      query.minConfigLength === undefined ||
      query.maxConfigLength === undefined ||
      query.minConfigLength <= query.maxConfigLength,
    { message: "minConfigLength must not exceed maxConfigLength" },
  )
  .refine(
    (query) =>
      (query.maxModules !== 0 && query.maxSteps !== 0) ||
      query.minModuleIdLength === undefined ||
      query.minModuleIdLength === 0,
    { message: "versions without modules have no module id length" },
  )
  .refine(
    (query) =>
      (query.maxConfigNodes !== 0 && query.maxSteps !== 0) ||
      query.minConfigLength === undefined ||
      query.minConfigLength === 0,
    { message: "versions without configured nodes have no config length" },
  )
  .refine(
    (query) =>
      !query.detailCategory ||
      query.detailCategory !== query.excludeDetailCategory,
    { message: "detailCategory and excludeDetailCategory must differ" },
  )
  .refine(
    (query) => {
      // 🧭 詳細状態区分は現在／過去・種別・タイムアウト設定・複合区分・状態区分と食い違わないようにする。
      if (!query.detailCategory) return true;
      const [state, source, timeout] = query.detailCategory.split("-");
      return (
        (!query.state || query.state === state) &&
        (!query.source || query.source === source) &&
        (!query.timeout || query.timeout === timeout) &&
        query.excludeState !== state &&
        query.excludeSource !== source &&
        query.excludeTimeout !== timeout &&
        (!query.lifecycle || query.lifecycle === `${state}-${source}`) &&
        (!query.category || query.category === `${state}-${timeout}`) &&
        query.excludeLifecycle !== `${state}-${source}` &&
        query.excludeCategory !== `${state}-${timeout}`
      );
    },
    { message: "detailCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      !query.detailCategory?.endsWith("-default") ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      !query.detailCategory?.endsWith("-unlimited") ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      (query.minRestoredFrom === undefined &&
        query.maxRestoredFrom === undefined) ||
      !query.detailCategory?.includes("-save-"),
    { message: "saved versions have no restored-from version" },
  )
  .refine(
    (query) =>
      query.savedWeekday === undefined ||
      query.savedWeekday !== query.excludeSavedWeekday,
    { message: "savedWeekday and excludeSavedWeekday must differ" },
  )
  .refine(
    (query) =>
      query.savedDay === undefined || query.savedDay !== query.excludeSavedDay,
    { message: "savedDay and excludeSavedDay must differ" },
  )
  .refine(
    (query) => {
      // 🗓️ 指定月に存在しない保存日は拒否する（年が不明な2月はうるう年を許容）。
      if (query.savedDay === undefined) return true;
      const month =
        query.savedMonth ??
        (query.savedYearMonth
          ? Number(query.savedYearMonth.slice(5))
          : undefined);
      if (month === undefined) return true;
      const year = query.savedYearMonth
        ? Number(query.savedYearMonth.slice(0, 4))
        : query.savedYear;
      const leap =
        year === undefined ||
        (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0));
      const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
        month - 1
      ];
      return query.savedDay <= days;
    },
    { message: "savedDay does not exist in the saved month" },
  )
  .refine(
    (query) =>
      query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength,
    { message: "minTotalLength must not exceed maxTotalLength" },
  )
  .refine(
    (query) =>
      query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength,
    { message: "minLongestLength must not exceed maxLongestLength" },
  )
  .refine(
    (query) =>
      (query.maxTotalLength === undefined ||
        query.minLongestLength === undefined ||
        query.minLongestLength <= query.maxTotalLength) &&
      (query.maxLongestLength === undefined ||
        Math.max(
          query.minNameLength || 0,
          query.minDescriptionLength || 0,
          query.minTagLength || 0,
          query.minModuleIdLength || 0,
        ) <= query.maxLongestLength) &&
      (query.maxTotalLength === undefined ||
        (query.minNameLength || 0) +
          (query.minDescriptionLength || 0) +
          (query.minTagLength || 0) +
          (query.minModuleIdLength || 0) +
          (query.minConfigLength || 0) <=
          query.maxTotalLength),
    { message: "total/longest length filters must not contradict" },
  )
  .refine(
    (query) =>
      !query.extendedCategory ||
      query.extendedCategory !== query.excludeExtendedCategory,
    { message: "extendedCategory and excludeExtendedCategory must differ" },
  )
  .refine(
    (query) => {
      // 🧭 拡張区分は詳細状態区分・説明の有無・現在／過去・種別・
      // タイムアウト設定・複合区分・状態区分と食い違わないようにする。
      if (!query.extendedCategory) return true;
      const [state, source, timeout, description] =
        query.extendedCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const described = description === "described";
      return (
        (!query.state || query.state === state) &&
        (!query.source || query.source === source) &&
        (!query.timeout || query.timeout === timeout) &&
        query.excludeState !== state &&
        query.excludeSource !== source &&
        query.excludeTimeout !== timeout &&
        (!query.lifecycle || query.lifecycle === `${state}-${source}`) &&
        (!query.category || query.category === `${state}-${timeout}`) &&
        (!query.detailCategory || query.detailCategory === detail) &&
        query.excludeLifecycle !== `${state}-${source}` &&
        query.excludeCategory !== `${state}-${timeout}` &&
        query.excludeDetailCategory !== detail &&
        (query.hasDescription === undefined ||
          query.hasDescription === described) &&
        (!described || query.maxDescriptionLength !== 0) &&
        (described ||
          query.minDescriptionLength === undefined ||
          query.minDescriptionLength === 0)
      );
    },
    { message: "extendedCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      !query.extendedCategory?.includes("-default-") ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      !query.extendedCategory?.includes("-unlimited-") ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      (query.minRestoredFrom === undefined &&
        query.maxRestoredFrom === undefined) ||
      !query.extendedCategory?.includes("-save-"),
    { message: "saved versions have no restored-from version" },
  )
  .refine(
    (query) => {
      // 🧭 除外拡張区分が他の条件で固定される場合は矛盾とする。
      if (!query.excludeExtendedCategory) return true;
      const [state, source, timeout, description] =
        query.excludeExtendedCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const described = description === "described";
      const stateFixed =
        query.state === state ||
        (query.excludeState !== undefined && query.excludeState !== state);
      const sourceFixed =
        query.source === source ||
        (query.excludeSource !== undefined &&
          query.excludeSource !== source);
      // ⏱️ タイムアウト設定は3値のため、除外だけでは固定されない。
      const timeoutFixed = query.timeout === timeout;
      const detailFixed =
        query.detailCategory === detail ||
        query.extendedCategory?.startsWith(`${detail}-`) ||
        (stateFixed &&
          query.state === state &&
          sourceFixed &&
          query.source === source &&
          timeoutFixed &&
          query.timeout === timeout) ||
        (query.lifecycle === `${state}-${source}` &&
          timeoutFixed &&
          query.timeout === timeout) ||
        (query.category === `${state}-${timeout}` &&
          sourceFixed &&
          query.source === source);
      const descriptionFixed =
        query.hasDescription === described ||
        (described &&
          query.minDescriptionLength !== undefined &&
          query.minDescriptionLength > 0) ||
        (!described && query.maxDescriptionLength === 0);
      return !(detailFixed && descriptionFixed);
    },
    { message: "excludeExtendedCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.savedHour === undefined ||
      query.savedHour !== query.excludeSavedHour,
    { message: "savedHour and excludeSavedHour must differ" },
  )
  .refine(
    (query) =>
      query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength,
    { message: "minShortestLength must not exceed maxShortestLength" },
  )
  .refine(
    (query) =>
      (query.minShortestLength === undefined ||
        ((query.maxLongestLength === undefined ||
          query.minShortestLength <= query.maxLongestLength) &&
          (query.maxTotalLength === undefined ||
            query.minShortestLength <= query.maxTotalLength) &&
          (query.maxNameLength === undefined ||
            query.minShortestLength <= query.maxNameLength) &&
          (query.maxDescriptionLength === undefined ||
            query.minShortestLength <= query.maxDescriptionLength))) &&
      (query.maxShortestLength !== 0 ||
        (query.hasDescription !== true &&
          (query.minDescriptionLength === undefined ||
            query.minDescriptionLength === 0) &&
          (!query.extendedCategory?.endsWith("-described") &&
          !query.fullCategory?.includes("-described-")))),
    { message: "shortest length filters must not contradict" },
  )
  .refine(
    (query) =>
      !query.fullCategory || query.fullCategory !== query.excludeFullCategory,
    { message: "fullCategory and excludeFullCategory must differ" },
  )
  .refine(
    (query) => {
      // 🧭 全区分は拡張区分・詳細状態区分・説明の有無・現在／過去・種別・
      // タイムアウト設定・複合区分・状態区分・名前の空白と食い違わないようにする。
      if (!query.fullCategory) return true;
      const [state, source, timeout, description, spacing] =
        query.fullCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const extended = `${detail}-${description}`;
      const described = description === "described";
      const spaced = spacing === "spaced";
      return (
        (!query.state || query.state === state) &&
        (!query.source || query.source === source) &&
        (!query.timeout || query.timeout === timeout) &&
        query.excludeState !== state &&
        query.excludeSource !== source &&
        query.excludeTimeout !== timeout &&
        (!query.lifecycle || query.lifecycle === `${state}-${source}`) &&
        (!query.category || query.category === `${state}-${timeout}`) &&
        (!query.detailCategory || query.detailCategory === detail) &&
        (!query.extendedCategory || query.extendedCategory === extended) &&
        query.excludeLifecycle !== `${state}-${source}` &&
        query.excludeCategory !== `${state}-${timeout}` &&
        query.excludeDetailCategory !== detail &&
        query.excludeExtendedCategory !== extended &&
        (query.hasDescription === undefined ||
          query.hasDescription === described) &&
        (!described || query.maxDescriptionLength !== 0) &&
        (described ||
          query.minDescriptionLength === undefined ||
          query.minDescriptionLength === 0) &&
        // 📌 空白を含む名前は最低2文字になる。
        (!spaced ||
          query.maxNameLength === undefined ||
          query.maxNameLength >= 2)
      );
    },
    { message: "fullCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      !query.fullCategory?.includes("-default-") ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      !query.fullCategory?.includes("-unlimited-") ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      (query.minRestoredFrom === undefined &&
        query.maxRestoredFrom === undefined) ||
      !query.fullCategory?.includes("-save-"),
    { message: "saved versions have no restored-from version" },
  )
  .refine(
    (query) => {
      // 🧭 除外全区分が他の条件で固定される場合は矛盾とする。
      if (!query.excludeFullCategory) return true;
      const [state, source, timeout, description, spacing] =
        query.excludeFullCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const extended = `${detail}-${description}`;
      const described = description === "described";
      const spaced = spacing === "spaced";
      const stateFixed =
        query.state === state ||
        (query.excludeState !== undefined && query.excludeState !== state);
      const sourceFixed =
        query.source === source ||
        (query.excludeSource !== undefined &&
          query.excludeSource !== source);
      // ⏱️ タイムアウト設定は3値のため、除外だけでは固定されない。
      const timeoutFixed = query.timeout === timeout;
      const detailFixed =
        query.detailCategory === detail ||
        query.extendedCategory?.startsWith(`${detail}-`) ||
        (stateFixed && sourceFixed && timeoutFixed) ||
        (query.lifecycle === `${state}-${source}` && timeoutFixed) ||
        (query.category === `${state}-${timeout}` && sourceFixed);
      const descriptionFixed =
        query.hasDescription === described ||
        (described &&
          query.minDescriptionLength !== undefined &&
          query.minDescriptionLength > 0) ||
        (!described && query.maxDescriptionLength === 0);
      const extendedFixed =
        query.extendedCategory === extended ||
        (detailFixed && descriptionFixed);
      const shapeFixed =
        !spaced &&
        query.maxNameLength !== undefined &&
        query.maxNameLength <= 1;
      return !(extendedFixed && shapeFixed);
    },
    { message: "excludeFullCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.savedMinute === undefined ||
      query.savedMinute !== query.excludeSavedMinute,
    { message: "savedMinute and excludeSavedMinute must differ" },
  )
  .refine(
    (query) =>
      query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread,
    { message: "minLengthSpread must not exceed maxLengthSpread" },
  )
  .refine(
    (query) => {
      // 🔤 文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
      if (
        query.minLengthSpread !== undefined &&
        ((query.maxLongestLength !== undefined &&
          query.minLengthSpread > query.maxLongestLength) ||
          (query.maxTotalLength !== undefined &&
            query.minLengthSpread > query.maxTotalLength) ||
          (query.minShortestLength !== undefined &&
            query.maxTotalLength !== undefined &&
            query.minLengthSpread + query.minShortestLength * 2 >
              query.maxTotalLength))
      )
        return false;
      if (query.maxLengthSpread !== undefined) {
        const maxSpread = query.maxLengthSpread;
        const pairs: Array<[number | undefined, number | undefined]> = [
          [query.minLongestLength, query.maxShortestLength],
          [query.minNameLength, query.maxDescriptionLength],
          [query.minDescriptionLength, query.maxNameLength],
          [query.minNameLength, query.maxShortestLength],
          [query.minDescriptionLength, query.maxShortestLength],
          [query.minTagLength, query.maxShortestLength],
          [query.minTagLength, query.maxNameLength],
          [query.minTagLength, query.maxDescriptionLength],
          [query.minModuleIdLength, query.maxShortestLength],
          [query.minModuleIdLength, query.maxNameLength],
          [query.minModuleIdLength, query.maxDescriptionLength],
        ];
        if (
          pairs.some(
            ([min, max]) =>
              min !== undefined && max !== undefined && min - max > maxSpread,
          )
        )
          return false;
        // 📝 説明が無ければ最短は 0 文字で、名前の分だけ差が出る。
        const plainFixed =
          query.hasDescription === false ||
          query.maxDescriptionLength === 0 ||
          query.extendedCategory?.endsWith("-plain") ||
          query.fullCategory?.includes("-plain-");
        if (
          plainFixed &&
          maxSpread < Math.max(1, query.minNameLength || 0)
        )
          return false;
      }
      return true;
    },
    { message: "length spread filters must not contradict" },
  )
  .refine(
    (query) =>
      !query.completeCategory ||
      query.completeCategory !== query.excludeCompleteCategory,
    { message: "completeCategory and excludeCompleteCategory must differ" },
  )
  .refine(
    (query) => {
      // 🧭 完全区分は全区分・拡張区分・詳細状態区分・説明／タグの有無・
      // 現在／過去・種別・タイムアウト設定・複合区分・状態区分・
      // 名前の空白・タグ数と食い違わないようにする。
      if (!query.completeCategory) return true;
      const [state, source, timeout, description, spacing, tagging] =
        query.completeCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const extended = `${detail}-${description}`;
      const full = `${extended}-${spacing}`;
      const described = description === "described";
      const spaced = spacing === "spaced";
      const tagged = tagging === "tagged";
      return (
        (!query.state || query.state === state) &&
        (!query.source || query.source === source) &&
        (!query.timeout || query.timeout === timeout) &&
        query.excludeState !== state &&
        query.excludeSource !== source &&
        query.excludeTimeout !== timeout &&
        (!query.lifecycle || query.lifecycle === `${state}-${source}`) &&
        (!query.category || query.category === `${state}-${timeout}`) &&
        (!query.detailCategory || query.detailCategory === detail) &&
        (!query.extendedCategory || query.extendedCategory === extended) &&
        (!query.fullCategory || query.fullCategory === full) &&
        query.excludeLifecycle !== `${state}-${source}` &&
        query.excludeCategory !== `${state}-${timeout}` &&
        query.excludeDetailCategory !== detail &&
        query.excludeExtendedCategory !== extended &&
        query.excludeFullCategory !== full &&
        (query.hasDescription === undefined ||
          query.hasDescription === described) &&
        (query.hasTags === undefined || query.hasTags === tagged) &&
        (!described || query.maxDescriptionLength !== 0) &&
        (described ||
          query.minDescriptionLength === undefined ||
          query.minDescriptionLength === 0) &&
        // 📌 空白を含む名前は最低2文字、単語数は2以上になる。
        (!spaced ||
          ((query.maxNameLength === undefined ||
            query.maxNameLength >= 2) &&
            query.maxNameWords !== 0 &&
            query.maxNameWords !== 1)) &&
        (spaced ||
          query.minNameWords === undefined ||
          query.minNameWords < 2) &&
        (!tagged ||
          ((query.maxTags === undefined || query.maxTags >= 1) &&
            query.maxTagLength !== 0)) &&
        (tagged ||
          ((query.minTags === undefined || query.minTags === 0) &&
            (query.minTagLength === undefined ||
              query.minTagLength === 0) &&
            !query.tag))
      );
    },
    { message: "completeCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      !query.completeCategory?.includes("-default-") ||
      (query.minTimeoutMs === undefined && query.maxTimeoutMs === undefined),
    { message: "default timeout versions have no timeout value" },
  )
  .refine(
    (query) =>
      !query.completeCategory?.includes("-unlimited-") ||
      query.minTimeoutMs === undefined ||
      query.minTimeoutMs === 0,
    { message: "unlimited timeout versions have a zero timeout value" },
  )
  .refine(
    (query) =>
      (query.minRestoredFrom === undefined &&
        query.maxRestoredFrom === undefined) ||
      !query.completeCategory?.includes("-save-"),
    { message: "saved versions have no restored-from version" },
  )
  .refine(
    (query) => {
      // 🧭 除外完全区分が他の条件で固定される場合は矛盾とする。
      if (!query.excludeCompleteCategory) return true;
      const [state, source, timeout, description, spacing, tagging] =
        query.excludeCompleteCategory.split("-");
      const detail = `${state}-${source}-${timeout}`;
      const extended = `${detail}-${description}`;
      const full = `${extended}-${spacing}`;
      const described = description === "described";
      const spaced = spacing === "spaced";
      const tagged = tagging === "tagged";
      const stateFixed =
        query.state === state ||
        (query.excludeState !== undefined && query.excludeState !== state);
      const sourceFixed =
        query.source === source ||
        (query.excludeSource !== undefined &&
          query.excludeSource !== source);
      const timeoutFixed = query.timeout === timeout;
      const detailFixed =
        query.detailCategory === detail ||
        query.extendedCategory?.startsWith(`${detail}-`) ||
        (stateFixed && sourceFixed && timeoutFixed) ||
        (query.lifecycle === `${state}-${source}` && timeoutFixed) ||
        (query.category === `${state}-${timeout}` && sourceFixed);
      const descriptionFixed =
        query.hasDescription === described ||
        (described &&
          query.minDescriptionLength !== undefined &&
          query.minDescriptionLength > 0) ||
        (!described && query.maxDescriptionLength === 0);
      const extendedFixed =
        query.extendedCategory === extended ||
        (detailFixed && descriptionFixed);
      const shapeFixed =
        (!spaced &&
          ((query.maxNameLength !== undefined &&
            query.maxNameLength <= 1) ||
            (query.maxNameWords !== undefined &&
              query.maxNameWords <= 1))) ||
        (spaced &&
          query.minNameWords !== undefined &&
          query.minNameWords >= 2);
      const fullFixed =
        query.fullCategory === full || (extendedFixed && shapeFixed);
      const taggingFixed =
        query.hasTags === tagged ||
        (tagged &&
          ((query.minTags !== undefined && query.minTags >= 1) ||
            (query.minTagLength !== undefined &&
              query.minTagLength > 0) ||
            query.tag !== undefined)) ||
        (!tagged && query.maxTags === 0);
      return !(fullFixed && taggingFixed);
    },
    { message: "excludeCompleteCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.savedSecond === undefined ||
      query.savedSecond !== query.excludeSavedSecond,
    { message: "savedSecond and excludeSavedSecond must differ" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  .refine(
    (query) => {
      // 🔤 中央値項目と個別・合計・最長・最短・文字数差の文字数範囲の矛盾。
      if (query.minMedianLength !== undefined) {
        if (
          (query.maxLongestLength !== undefined &&
            query.minMedianLength > query.maxLongestLength) ||
          (query.maxTotalLength !== undefined &&
            query.minMedianLength > query.maxTotalLength) ||
          (query.maxShortestLength !== undefined &&
            query.maxLengthSpread !== undefined &&
            query.minMedianLength - query.maxShortestLength >
              query.maxLengthSpread)
        )
          return false;
      }
      if (query.maxMedianLength !== undefined) {
        if (
          query.minShortestLength !== undefined &&
          query.maxMedianLength < query.minShortestLength
        )
          return false;
        // 📝 説明が無ければ最短は 0 文字で、中央値は名前以下になる。
        const plainFixed =
          query.hasDescription === false ||
          query.maxDescriptionLength === 0 ||
          query.extendedCategory?.endsWith("-plain") ||
          query.fullCategory?.includes("-plain-") ||
          query.completeCategory?.includes("-plain-");
        if (
          plainFixed &&
          query.minNameLength !== undefined &&
          query.maxMedianLength < Math.min(query.minNameLength, 1)
        )
          return false;
      }
      return true;
    },
    { message: "median length filters must not contradict" },
  )
  .refine(
    (query) =>
      query.minNameWords === undefined ||
      query.maxNameWords === undefined ||
      query.minNameWords <= query.maxNameWords,
    { message: "minNameWords must not exceed maxNameWords" },
  )
  .refine(
    (query) =>
      query.minDescriptionWords === undefined ||
      query.maxDescriptionWords === undefined ||
      query.minDescriptionWords <= query.maxDescriptionWords,
    { message: "minDescriptionWords must not exceed maxDescriptionWords" },
  )
  .refine(
    (query) => {
      // 🔤 名前・説明の単語数と文字数・空白・説明の有無の矛盾。
      const spaced =
        query.fullCategory?.endsWith("-spaced") ||
        query.completeCategory?.includes("-spaced-");
      const compact =
        query.fullCategory?.endsWith("-compact") ||
        query.completeCategory?.includes("-compact-");
      if (
        query.minNameWords !== undefined &&
        query.minNameWords >= 1 &&
        query.maxNameLength !== undefined &&
        query.maxNameLength < 2 * query.minNameWords - 1
      )
        return false;
      if (
        query.minNameWords !== undefined &&
        query.minNameWords >= 2 &&
        compact
      )
        return false;
      if (
        query.maxNameWords !== undefined &&
        query.maxNameWords <= 1 &&
        spaced
      )
        return false;
      if (
        query.minDescriptionWords !== undefined &&
        query.minDescriptionWords >= 1 &&
        ((query.maxDescriptionLength !== undefined &&
          query.maxDescriptionLength < 2 * query.minDescriptionWords - 1) ||
          query.hasDescription === false ||
          query.extendedCategory?.endsWith("-plain") ||
          query.fullCategory?.includes("-plain-") ||
          query.completeCategory?.includes("-plain-"))
      )
        return false;
      if (
        query.maxDescriptionWords === 0 &&
        ((query.minDescriptionLength !== undefined &&
          query.minDescriptionLength > 0) ||
          query.hasDescription === true ||
          query.extendedCategory?.endsWith("-described") ||
          query.fullCategory?.includes("-described-") ||
          query.completeCategory?.includes("-described-"))
      )
        return false;
      return true;
    },
    { message: "word count filters must not contradict" },
  );

// 📄 レシピ複製。名前を指定しなければサーバー側で
// 「元の名前 のコピー」として一意化する。
export const recipeDuplicateSchema = z
  .object({ name: z.string().trim().min(1).max(160).optional() })
  .strict();

// 🏷️ レシピ一覧の絞り込み。q は名前・説明・ID・タグへの部分一致、
// tag は完全一致（カンマ区切り・繰り返し指定の両方を受け付け、
// 複数指定はすべて含むものだけを返す）。
const recipeTagQuery = z
  .union([
    z.string().max(500),
    z.array(z.string().max(500)).max(MAX_RECIPE_TAGS),
  ])
  .transform((value) => {
    const parts = (Array.isArray(value) ? value : [value]).flatMap((item) =>
      item.split(","),
    );
    const seen = new Set<string>();
    return parts
      .map((part) => part.trim())
      .filter((part) => {
        if (!part || part.length > MAX_RECIPE_TAG_LENGTH) return false;
        const key = part.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, MAX_RECIPE_TAGS);
  });
export const recipeListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    tag: recipeTagQuery.optional(),
    // 📌 お気に入り絞り込み。true / false の文字列だけを受け付ける。
    pinned: booleanQuery.optional(),
    // 🧩 使用モジュールで絞り込む。
    moduleId: moduleId.optional(),
    // 🚫 除外モジュール（このモジュールを使うレシピを除く）。
    excludeModuleId: moduleId.optional(),
    // ↕️ 並び順。省略時はお気に入り優先・更新の新しい順。
    sort: z
      .enum([
        "pinned",
        "relevance",
        "updated-desc",
        "updated-asc",
        "created-desc",
        "created-asc",
        "name-asc",
        "name-desc",
        "steps-asc",
        "steps-desc",
        "version-desc",
        "version-asc",
        "tags-asc",
        "tags-desc",
        "modules-asc",
        "modules-desc",
        "timeout-asc",
        "timeout-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "id-asc",
        "id-desc",
        "history-asc",
        "history-desc",
        "pinned-at-desc",
        "pinned-at-asc",
        "unpinned-first",
        "lifecycle",
        "lifecycle-desc",
        "id-length-asc",
        "id-length-desc",
        "longest-tag-asc",
        "longest-tag-desc",
        "config-nodes-asc",
        "config-nodes-desc",
        "restore-count-asc",
        "restore-count-desc",
        "category",
        "category-desc",
        "created-year-month-asc",
        "created-year-month-desc",
        "updated-year-month-asc",
        "updated-year-month-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "updated-weekday-asc",
        "updated-weekday-desc",
        "longest-module-id-asc",
        "longest-module-id-desc",
        "total-tag-length-asc",
        "total-tag-length-desc",
        "config-length-asc",
        "config-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-day-asc",
        "created-day-desc",
        "updated-day-asc",
        "updated-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "updated-hour-asc",
        "updated-hour-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "updated-minute-asc",
        "updated-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "created-second-asc",
        "created-second-desc",
        "updated-second-asc",
        "updated-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
    // 🔎 キーワードの対象。省略時はすべて（ノード設定の文字列を含む）。
    match: z
      .enum(["all", "name", "description", "tag", "module", "id", "config"])
      .optional(),
    // 🚫 除外タグ（いずれかを含むレシピを除く）。
    excludeTag: recipeTagQuery.optional(),
    // 🗓️ 作成日時の範囲。
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    // 🕘 現在の版の範囲。
    minVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    maxVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    // 📝 説明の有無。
    hasDescription: booleanQuery.optional(),
    // 🏷️ タグ数の範囲。
    minTags: z.coerce.number().int().min(0).max(MAX_RECIPE_TAGS).optional(),
    maxTags: z.coerce.number().int().min(0).max(MAX_RECIPE_TAGS).optional(),
    // 🧩 使用モジュール種類数の範囲（ノード上限に合わせる）。
    minModules: z.coerce.number().int().min(0).max(24).optional(),
    maxModules: z.coerce.number().int().min(0).max(24).optional(),
    // ⏱️ タイムアウト値の範囲（ミリ秒、未指定は対象外）。
    minTimeoutMs: z.coerce.number().int().min(0).max(3600000).optional(),
    maxTimeoutMs: z.coerce.number().int().min(0).max(3600000).optional(),
    // 🗓️ 更新日時の範囲。
    updatedFrom: isoDateTime.optional(),
    updatedTo: isoDateTime.optional(),
    // 🪜 ステップ数の範囲（ノード上限に合わせる）。
    minSteps: z.coerce.number().int().min(0).max(24).optional(),
    maxSteps: z.coerce.number().int().min(0).max(24).optional(),
    // 🏷️ タグの有無。
    hasTags: booleanQuery.optional(),
    // ⏱️ タイムアウト指定の有無・無制限・サーバー既定。
    timeout: z.enum(["set", "unlimited", "default"]).optional(),
    // 🗓️ 作成年・更新年とその除外（UTC の年）。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    updatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeUpdatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔤 名前・説明の文字数範囲（コードポイント数）。
    minNameLength: z.coerce.number().int().min(0).max(160).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(160).optional(),
    minDescriptionLength: z.coerce.number().int().min(0).max(500).optional(),
    maxDescriptionLength: z.coerce.number().int().min(0).max(500).optional(),
    // 🕘 最新版の由来とその除外（通常保存／復元）。
    lastSource: z.enum(["save", "restore"]).optional(),
    excludeLastSource: z.enum(["save", "restore"]).optional(),
    // 🧩 同じモジュールを複数ノードで使うかどうか。
    reusesModule: booleanQuery.optional(),
    // 🕘 保持している版履歴の件数範囲（上限 20 版）。
    minHistory: z.coerce.number().int().min(0).max(20).optional(),
    maxHistory: z.coerce.number().int().min(0).max(20).optional(),
    // 📌 複合区分（お気に入り×説明の有無）とその除外。
    lifecycle: z
      .enum([
        "pinned-described",
        "pinned-undescribed",
        "unpinned-described",
        "unpinned-undescribed",
      ])
      .optional(),
    excludeLifecycle: z
      .enum([
        "pinned-described",
        "pinned-undescribed",
        "unpinned-described",
        "unpinned-undescribed",
      ])
      .optional(),
    // 🗓️ 作成月・更新月とその除外（UTC の月）。
    createdMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeCreatedMonth: z.coerce.number().int().min(1).max(12).optional(),
    updatedMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeUpdatedMonth: z.coerce.number().int().min(1).max(12).optional(),
    // 🔤 ID・最長タグの文字数範囲（コードポイント数、タグなしは 0）。
    minIdLength: z.coerce.number().int().min(0).max(120).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(120).optional(),
    minLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAG_LENGTH)
      .optional(),
    maxLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAG_LENGTH)
      .optional(),
    // ⚙️ 空でない設定を持つノード数の範囲。
    minConfigNodes: z.coerce.number().int().min(0).max(24).optional(),
    maxConfigNodes: z.coerce.number().int().min(0).max(24).optional(),
    // 🕘 保持履歴の中で復元で生まれた版の件数範囲。
    minRestoreCount: z.coerce.number().int().min(0).max(20).optional(),
    maxRestoreCount: z.coerce.number().int().min(0).max(20).optional(),
    // 📌 状態区分（お気に入り×タイムアウト設定）とその除外。
    category: z
      .enum([
        "pinned-set",
        "pinned-unlimited",
        "pinned-default",
        "unpinned-set",
        "unpinned-unlimited",
        "unpinned-default",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "pinned-set",
        "pinned-unlimited",
        "pinned-default",
        "unpinned-set",
        "unpinned-unlimited",
        "unpinned-default",
      ])
      .optional(),
    // 🗓️ 作成年月・更新年月とその除外（UTC の年月）。
    createdYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeCreatedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    updatedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeUpdatedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    // 🗓️ 作成曜日・更新曜日とその除外（UTC、日曜 0〜土曜 6）。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    updatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeUpdatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🔤 最長モジュールID・タグ合計・設定の文字数範囲（コードポイント数）。
    minLongestModuleIdLength: z.coerce.number().int().min(0).max(120).optional(),
    maxLongestModuleIdLength: z.coerce.number().int().min(0).max(120).optional(),
    minTotalTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAGS * MAX_RECIPE_TAG_LENGTH)
      .optional(),
    maxTotalTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(MAX_RECIPE_TAGS * MAX_RECIPE_TAG_LENGTH)
      .optional(),
    minConfigLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxConfigLength: z.coerce.number().int().min(0).max(100000).optional(),
    // 📌 詳細区分（お気に入り×タイムアウト設定×説明の有無）とその除外。
    detailCategory: z
      .enum([
        "pinned-set-described",
        "pinned-set-undescribed",
        "pinned-unlimited-described",
        "pinned-unlimited-undescribed",
        "pinned-default-described",
        "pinned-default-undescribed",
        "unpinned-set-described",
        "unpinned-set-undescribed",
        "unpinned-unlimited-described",
        "unpinned-unlimited-undescribed",
        "unpinned-default-described",
        "unpinned-default-undescribed",
      ])
      .optional(),
    excludeDetailCategory: z
      .enum([
        "pinned-set-described",
        "pinned-set-undescribed",
        "pinned-unlimited-described",
        "pinned-unlimited-undescribed",
        "pinned-default-described",
        "pinned-default-undescribed",
        "unpinned-set-described",
        "unpinned-set-undescribed",
        "unpinned-unlimited-described",
        "unpinned-unlimited-undescribed",
        "unpinned-default-described",
        "unpinned-default-undescribed",
      ])
      .optional(),
    // 🗓️ 作成日・更新日とその除外（UTC の日）。
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    updatedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeUpdatedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 名前・説明・ID の合計／最長項目の文字数範囲（コードポイント数）。
    minTotalLength: z.coerce.number().int().min(0).max(780).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(780).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(500).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(500).optional(),
    // 📌 拡張区分（詳細区分×タグの有無）とその除外。
    extendedCategory: z
      .enum([
        "pinned-set-described-tagged",
        "pinned-set-described-untagged",
        "pinned-set-undescribed-tagged",
        "pinned-set-undescribed-untagged",
        "pinned-unlimited-described-tagged",
        "pinned-unlimited-described-untagged",
        "pinned-unlimited-undescribed-tagged",
        "pinned-unlimited-undescribed-untagged",
        "pinned-default-described-tagged",
        "pinned-default-described-untagged",
        "pinned-default-undescribed-tagged",
        "pinned-default-undescribed-untagged",
        "unpinned-set-described-tagged",
        "unpinned-set-described-untagged",
        "unpinned-set-undescribed-tagged",
        "unpinned-set-undescribed-untagged",
        "unpinned-unlimited-described-tagged",
        "unpinned-unlimited-described-untagged",
        "unpinned-unlimited-undescribed-tagged",
        "unpinned-unlimited-undescribed-untagged",
        "unpinned-default-described-tagged",
        "unpinned-default-described-untagged",
        "unpinned-default-undescribed-tagged",
        "unpinned-default-undescribed-untagged",
      ])
      .optional(),
    // 🚫 除外拡張区分。
    excludeExtendedCategory: z
      .enum([
        "pinned-set-described-tagged",
        "pinned-set-described-untagged",
        "pinned-set-undescribed-tagged",
        "pinned-set-undescribed-untagged",
        "pinned-unlimited-described-tagged",
        "pinned-unlimited-described-untagged",
        "pinned-unlimited-undescribed-tagged",
        "pinned-unlimited-undescribed-untagged",
        "pinned-default-described-tagged",
        "pinned-default-described-untagged",
        "pinned-default-undescribed-tagged",
        "pinned-default-undescribed-untagged",
        "unpinned-set-described-tagged",
        "unpinned-set-described-untagged",
        "unpinned-set-undescribed-tagged",
        "unpinned-set-undescribed-untagged",
        "unpinned-unlimited-described-tagged",
        "unpinned-unlimited-described-untagged",
        "unpinned-unlimited-undescribed-tagged",
        "unpinned-unlimited-undescribed-untagged",
        "unpinned-default-described-tagged",
        "unpinned-default-described-untagged",
        "unpinned-default-undescribed-tagged",
        "unpinned-default-undescribed-untagged",
      ])
      .optional(),
    // 🗓️ 作成時・更新時とその除外（UTC の時）。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    updatedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeUpdatedHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 名前・説明・ID の最短項目の文字数範囲（説明なしは 0 文字）。
    minShortestLength: z.coerce.number().int().min(0).max(500).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(500).optional(),
    // 📌 全区分（拡張区分×名前の空白の有無）とその除外。
    fullCategory: z
      .enum([
        "pinned-set-described-tagged-spaced",
        "pinned-set-described-tagged-compact",
        "pinned-set-described-untagged-spaced",
        "pinned-set-described-untagged-compact",
        "pinned-set-undescribed-tagged-spaced",
        "pinned-set-undescribed-tagged-compact",
        "pinned-set-undescribed-untagged-spaced",
        "pinned-set-undescribed-untagged-compact",
        "pinned-unlimited-described-tagged-spaced",
        "pinned-unlimited-described-tagged-compact",
        "pinned-unlimited-described-untagged-spaced",
        "pinned-unlimited-described-untagged-compact",
        "pinned-unlimited-undescribed-tagged-spaced",
        "pinned-unlimited-undescribed-tagged-compact",
        "pinned-unlimited-undescribed-untagged-spaced",
        "pinned-unlimited-undescribed-untagged-compact",
        "pinned-default-described-tagged-spaced",
        "pinned-default-described-tagged-compact",
        "pinned-default-described-untagged-spaced",
        "pinned-default-described-untagged-compact",
        "pinned-default-undescribed-tagged-spaced",
        "pinned-default-undescribed-tagged-compact",
        "pinned-default-undescribed-untagged-spaced",
        "pinned-default-undescribed-untagged-compact",
        "unpinned-set-described-tagged-spaced",
        "unpinned-set-described-tagged-compact",
        "unpinned-set-described-untagged-spaced",
        "unpinned-set-described-untagged-compact",
        "unpinned-set-undescribed-tagged-spaced",
        "unpinned-set-undescribed-tagged-compact",
        "unpinned-set-undescribed-untagged-spaced",
        "unpinned-set-undescribed-untagged-compact",
        "unpinned-unlimited-described-tagged-spaced",
        "unpinned-unlimited-described-tagged-compact",
        "unpinned-unlimited-described-untagged-spaced",
        "unpinned-unlimited-described-untagged-compact",
        "unpinned-unlimited-undescribed-tagged-spaced",
        "unpinned-unlimited-undescribed-tagged-compact",
        "unpinned-unlimited-undescribed-untagged-spaced",
        "unpinned-unlimited-undescribed-untagged-compact",
        "unpinned-default-described-tagged-spaced",
        "unpinned-default-described-tagged-compact",
        "unpinned-default-described-untagged-spaced",
        "unpinned-default-described-untagged-compact",
        "unpinned-default-undescribed-tagged-spaced",
        "unpinned-default-undescribed-tagged-compact",
        "unpinned-default-undescribed-untagged-spaced",
        "unpinned-default-undescribed-untagged-compact",
      ])
      .optional(),
    // 🚫 除外全区分。
    excludeFullCategory: z
      .enum([
        "pinned-set-described-tagged-spaced",
        "pinned-set-described-tagged-compact",
        "pinned-set-described-untagged-spaced",
        "pinned-set-described-untagged-compact",
        "pinned-set-undescribed-tagged-spaced",
        "pinned-set-undescribed-tagged-compact",
        "pinned-set-undescribed-untagged-spaced",
        "pinned-set-undescribed-untagged-compact",
        "pinned-unlimited-described-tagged-spaced",
        "pinned-unlimited-described-tagged-compact",
        "pinned-unlimited-described-untagged-spaced",
        "pinned-unlimited-described-untagged-compact",
        "pinned-unlimited-undescribed-tagged-spaced",
        "pinned-unlimited-undescribed-tagged-compact",
        "pinned-unlimited-undescribed-untagged-spaced",
        "pinned-unlimited-undescribed-untagged-compact",
        "pinned-default-described-tagged-spaced",
        "pinned-default-described-tagged-compact",
        "pinned-default-described-untagged-spaced",
        "pinned-default-described-untagged-compact",
        "pinned-default-undescribed-tagged-spaced",
        "pinned-default-undescribed-tagged-compact",
        "pinned-default-undescribed-untagged-spaced",
        "pinned-default-undescribed-untagged-compact",
        "unpinned-set-described-tagged-spaced",
        "unpinned-set-described-tagged-compact",
        "unpinned-set-described-untagged-spaced",
        "unpinned-set-described-untagged-compact",
        "unpinned-set-undescribed-tagged-spaced",
        "unpinned-set-undescribed-tagged-compact",
        "unpinned-set-undescribed-untagged-spaced",
        "unpinned-set-undescribed-untagged-compact",
        "unpinned-unlimited-described-tagged-spaced",
        "unpinned-unlimited-described-tagged-compact",
        "unpinned-unlimited-described-untagged-spaced",
        "unpinned-unlimited-described-untagged-compact",
        "unpinned-unlimited-undescribed-tagged-spaced",
        "unpinned-unlimited-undescribed-tagged-compact",
        "unpinned-unlimited-undescribed-untagged-spaced",
        "unpinned-unlimited-undescribed-untagged-compact",
        "unpinned-default-described-tagged-spaced",
        "unpinned-default-described-tagged-compact",
        "unpinned-default-described-untagged-spaced",
        "unpinned-default-described-untagged-compact",
        "unpinned-default-undescribed-tagged-spaced",
        "unpinned-default-undescribed-tagged-compact",
        "unpinned-default-undescribed-untagged-spaced",
        "unpinned-default-undescribed-untagged-compact",
      ])
      .optional(),
    // 🗓️ 作成分・更新分とその除外（UTC の分）。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    updatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeUpdatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(500).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(500).optional(),
    // 📌 完全区分（全区分×説明の空白の有無）とその除外。
    completeCategory: z
      .enum([
        "pinned-set-described-tagged-spaced-description-spaced",
        "pinned-set-described-tagged-spaced-description-compact",
        "pinned-set-described-tagged-compact-description-spaced",
        "pinned-set-described-tagged-compact-description-compact",
        "pinned-set-described-untagged-spaced-description-spaced",
        "pinned-set-described-untagged-spaced-description-compact",
        "pinned-set-described-untagged-compact-description-spaced",
        "pinned-set-described-untagged-compact-description-compact",
        "pinned-set-undescribed-tagged-spaced-description-spaced",
        "pinned-set-undescribed-tagged-spaced-description-compact",
        "pinned-set-undescribed-tagged-compact-description-spaced",
        "pinned-set-undescribed-tagged-compact-description-compact",
        "pinned-set-undescribed-untagged-spaced-description-spaced",
        "pinned-set-undescribed-untagged-spaced-description-compact",
        "pinned-set-undescribed-untagged-compact-description-spaced",
        "pinned-set-undescribed-untagged-compact-description-compact",
        "pinned-unlimited-described-tagged-spaced-description-spaced",
        "pinned-unlimited-described-tagged-spaced-description-compact",
        "pinned-unlimited-described-tagged-compact-description-spaced",
        "pinned-unlimited-described-tagged-compact-description-compact",
        "pinned-unlimited-described-untagged-spaced-description-spaced",
        "pinned-unlimited-described-untagged-spaced-description-compact",
        "pinned-unlimited-described-untagged-compact-description-spaced",
        "pinned-unlimited-described-untagged-compact-description-compact",
        "pinned-unlimited-undescribed-tagged-spaced-description-spaced",
        "pinned-unlimited-undescribed-tagged-spaced-description-compact",
        "pinned-unlimited-undescribed-tagged-compact-description-spaced",
        "pinned-unlimited-undescribed-tagged-compact-description-compact",
        "pinned-unlimited-undescribed-untagged-spaced-description-spaced",
        "pinned-unlimited-undescribed-untagged-spaced-description-compact",
        "pinned-unlimited-undescribed-untagged-compact-description-spaced",
        "pinned-unlimited-undescribed-untagged-compact-description-compact",
        "pinned-default-described-tagged-spaced-description-spaced",
        "pinned-default-described-tagged-spaced-description-compact",
        "pinned-default-described-tagged-compact-description-spaced",
        "pinned-default-described-tagged-compact-description-compact",
        "pinned-default-described-untagged-spaced-description-spaced",
        "pinned-default-described-untagged-spaced-description-compact",
        "pinned-default-described-untagged-compact-description-spaced",
        "pinned-default-described-untagged-compact-description-compact",
        "pinned-default-undescribed-tagged-spaced-description-spaced",
        "pinned-default-undescribed-tagged-spaced-description-compact",
        "pinned-default-undescribed-tagged-compact-description-spaced",
        "pinned-default-undescribed-tagged-compact-description-compact",
        "pinned-default-undescribed-untagged-spaced-description-spaced",
        "pinned-default-undescribed-untagged-spaced-description-compact",
        "pinned-default-undescribed-untagged-compact-description-spaced",
        "pinned-default-undescribed-untagged-compact-description-compact",
        "unpinned-set-described-tagged-spaced-description-spaced",
        "unpinned-set-described-tagged-spaced-description-compact",
        "unpinned-set-described-tagged-compact-description-spaced",
        "unpinned-set-described-tagged-compact-description-compact",
        "unpinned-set-described-untagged-spaced-description-spaced",
        "unpinned-set-described-untagged-spaced-description-compact",
        "unpinned-set-described-untagged-compact-description-spaced",
        "unpinned-set-described-untagged-compact-description-compact",
        "unpinned-set-undescribed-tagged-spaced-description-spaced",
        "unpinned-set-undescribed-tagged-spaced-description-compact",
        "unpinned-set-undescribed-tagged-compact-description-spaced",
        "unpinned-set-undescribed-tagged-compact-description-compact",
        "unpinned-set-undescribed-untagged-spaced-description-spaced",
        "unpinned-set-undescribed-untagged-spaced-description-compact",
        "unpinned-set-undescribed-untagged-compact-description-spaced",
        "unpinned-set-undescribed-untagged-compact-description-compact",
        "unpinned-unlimited-described-tagged-spaced-description-spaced",
        "unpinned-unlimited-described-tagged-spaced-description-compact",
        "unpinned-unlimited-described-tagged-compact-description-spaced",
        "unpinned-unlimited-described-tagged-compact-description-compact",
        "unpinned-unlimited-described-untagged-spaced-description-spaced",
        "unpinned-unlimited-described-untagged-spaced-description-compact",
        "unpinned-unlimited-described-untagged-compact-description-spaced",
        "unpinned-unlimited-described-untagged-compact-description-compact",
        "unpinned-unlimited-undescribed-tagged-spaced-description-spaced",
        "unpinned-unlimited-undescribed-tagged-spaced-description-compact",
        "unpinned-unlimited-undescribed-tagged-compact-description-spaced",
        "unpinned-unlimited-undescribed-tagged-compact-description-compact",
        "unpinned-unlimited-undescribed-untagged-spaced-description-spaced",
        "unpinned-unlimited-undescribed-untagged-spaced-description-compact",
        "unpinned-unlimited-undescribed-untagged-compact-description-spaced",
        "unpinned-unlimited-undescribed-untagged-compact-description-compact",
        "unpinned-default-described-tagged-spaced-description-spaced",
        "unpinned-default-described-tagged-spaced-description-compact",
        "unpinned-default-described-tagged-compact-description-spaced",
        "unpinned-default-described-tagged-compact-description-compact",
        "unpinned-default-described-untagged-spaced-description-spaced",
        "unpinned-default-described-untagged-spaced-description-compact",
        "unpinned-default-described-untagged-compact-description-spaced",
        "unpinned-default-described-untagged-compact-description-compact",
        "unpinned-default-undescribed-tagged-spaced-description-spaced",
        "unpinned-default-undescribed-tagged-spaced-description-compact",
        "unpinned-default-undescribed-tagged-compact-description-spaced",
        "unpinned-default-undescribed-tagged-compact-description-compact",
        "unpinned-default-undescribed-untagged-spaced-description-spaced",
        "unpinned-default-undescribed-untagged-spaced-description-compact",
        "unpinned-default-undescribed-untagged-compact-description-spaced",
        "unpinned-default-undescribed-untagged-compact-description-compact",
      ])
      .optional(),
    // 🚫 除外完全区分。
    excludeCompleteCategory: z
      .enum([
        "pinned-set-described-tagged-spaced-description-spaced",
        "pinned-set-described-tagged-spaced-description-compact",
        "pinned-set-described-tagged-compact-description-spaced",
        "pinned-set-described-tagged-compact-description-compact",
        "pinned-set-described-untagged-spaced-description-spaced",
        "pinned-set-described-untagged-spaced-description-compact",
        "pinned-set-described-untagged-compact-description-spaced",
        "pinned-set-described-untagged-compact-description-compact",
        "pinned-set-undescribed-tagged-spaced-description-spaced",
        "pinned-set-undescribed-tagged-spaced-description-compact",
        "pinned-set-undescribed-tagged-compact-description-spaced",
        "pinned-set-undescribed-tagged-compact-description-compact",
        "pinned-set-undescribed-untagged-spaced-description-spaced",
        "pinned-set-undescribed-untagged-spaced-description-compact",
        "pinned-set-undescribed-untagged-compact-description-spaced",
        "pinned-set-undescribed-untagged-compact-description-compact",
        "pinned-unlimited-described-tagged-spaced-description-spaced",
        "pinned-unlimited-described-tagged-spaced-description-compact",
        "pinned-unlimited-described-tagged-compact-description-spaced",
        "pinned-unlimited-described-tagged-compact-description-compact",
        "pinned-unlimited-described-untagged-spaced-description-spaced",
        "pinned-unlimited-described-untagged-spaced-description-compact",
        "pinned-unlimited-described-untagged-compact-description-spaced",
        "pinned-unlimited-described-untagged-compact-description-compact",
        "pinned-unlimited-undescribed-tagged-spaced-description-spaced",
        "pinned-unlimited-undescribed-tagged-spaced-description-compact",
        "pinned-unlimited-undescribed-tagged-compact-description-spaced",
        "pinned-unlimited-undescribed-tagged-compact-description-compact",
        "pinned-unlimited-undescribed-untagged-spaced-description-spaced",
        "pinned-unlimited-undescribed-untagged-spaced-description-compact",
        "pinned-unlimited-undescribed-untagged-compact-description-spaced",
        "pinned-unlimited-undescribed-untagged-compact-description-compact",
        "pinned-default-described-tagged-spaced-description-spaced",
        "pinned-default-described-tagged-spaced-description-compact",
        "pinned-default-described-tagged-compact-description-spaced",
        "pinned-default-described-tagged-compact-description-compact",
        "pinned-default-described-untagged-spaced-description-spaced",
        "pinned-default-described-untagged-spaced-description-compact",
        "pinned-default-described-untagged-compact-description-spaced",
        "pinned-default-described-untagged-compact-description-compact",
        "pinned-default-undescribed-tagged-spaced-description-spaced",
        "pinned-default-undescribed-tagged-spaced-description-compact",
        "pinned-default-undescribed-tagged-compact-description-spaced",
        "pinned-default-undescribed-tagged-compact-description-compact",
        "pinned-default-undescribed-untagged-spaced-description-spaced",
        "pinned-default-undescribed-untagged-spaced-description-compact",
        "pinned-default-undescribed-untagged-compact-description-spaced",
        "pinned-default-undescribed-untagged-compact-description-compact",
        "unpinned-set-described-tagged-spaced-description-spaced",
        "unpinned-set-described-tagged-spaced-description-compact",
        "unpinned-set-described-tagged-compact-description-spaced",
        "unpinned-set-described-tagged-compact-description-compact",
        "unpinned-set-described-untagged-spaced-description-spaced",
        "unpinned-set-described-untagged-spaced-description-compact",
        "unpinned-set-described-untagged-compact-description-spaced",
        "unpinned-set-described-untagged-compact-description-compact",
        "unpinned-set-undescribed-tagged-spaced-description-spaced",
        "unpinned-set-undescribed-tagged-spaced-description-compact",
        "unpinned-set-undescribed-tagged-compact-description-spaced",
        "unpinned-set-undescribed-tagged-compact-description-compact",
        "unpinned-set-undescribed-untagged-spaced-description-spaced",
        "unpinned-set-undescribed-untagged-spaced-description-compact",
        "unpinned-set-undescribed-untagged-compact-description-spaced",
        "unpinned-set-undescribed-untagged-compact-description-compact",
        "unpinned-unlimited-described-tagged-spaced-description-spaced",
        "unpinned-unlimited-described-tagged-spaced-description-compact",
        "unpinned-unlimited-described-tagged-compact-description-spaced",
        "unpinned-unlimited-described-tagged-compact-description-compact",
        "unpinned-unlimited-described-untagged-spaced-description-spaced",
        "unpinned-unlimited-described-untagged-spaced-description-compact",
        "unpinned-unlimited-described-untagged-compact-description-spaced",
        "unpinned-unlimited-described-untagged-compact-description-compact",
        "unpinned-unlimited-undescribed-tagged-spaced-description-spaced",
        "unpinned-unlimited-undescribed-tagged-spaced-description-compact",
        "unpinned-unlimited-undescribed-tagged-compact-description-spaced",
        "unpinned-unlimited-undescribed-tagged-compact-description-compact",
        "unpinned-unlimited-undescribed-untagged-spaced-description-spaced",
        "unpinned-unlimited-undescribed-untagged-spaced-description-compact",
        "unpinned-unlimited-undescribed-untagged-compact-description-spaced",
        "unpinned-unlimited-undescribed-untagged-compact-description-compact",
        "unpinned-default-described-tagged-spaced-description-spaced",
        "unpinned-default-described-tagged-spaced-description-compact",
        "unpinned-default-described-tagged-compact-description-spaced",
        "unpinned-default-described-tagged-compact-description-compact",
        "unpinned-default-described-untagged-spaced-description-spaced",
        "unpinned-default-described-untagged-spaced-description-compact",
        "unpinned-default-described-untagged-compact-description-spaced",
        "unpinned-default-described-untagged-compact-description-compact",
        "unpinned-default-undescribed-tagged-spaced-description-spaced",
        "unpinned-default-undescribed-tagged-spaced-description-compact",
        "unpinned-default-undescribed-tagged-compact-description-spaced",
        "unpinned-default-undescribed-tagged-compact-description-compact",
        "unpinned-default-undescribed-untagged-spaced-description-spaced",
        "unpinned-default-undescribed-untagged-spaced-description-compact",
        "unpinned-default-undescribed-untagged-compact-description-spaced",
        "unpinned-default-undescribed-untagged-compact-description-compact",
      ])
      .optional(),
    // 🗓️ 作成秒・更新秒とその除外（UTC の秒）。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    updatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeUpdatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 名前・説明・ID の中央値項目の文字数範囲（説明なしは 0 文字）。
    minMedianLength: z.coerce.number().int().min(0).max(500).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(500).optional(),
    // 🔤 名前・説明の単語数の範囲（空白区切り、空白だけは 0）。
    minNameWords: z.coerce.number().int().min(0).max(80).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(80).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(250).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(250).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.updatedFrom ||
      !query.updatedTo ||
      query.updatedFrom <= query.updatedTo,
    { message: "updatedFrom must be before updatedTo" },
  )
  .refine(
    (query) =>
      query.minSteps === undefined ||
      query.maxSteps === undefined ||
      query.minSteps <= query.maxSteps,
    { message: "minSteps must not exceed maxSteps" },
  )
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine(
    (query) =>
      query.minVersion === undefined ||
      query.maxVersion === undefined ||
      query.minVersion <= query.maxVersion,
    { message: "minVersion must not exceed maxVersion" },
  )
  .refine(
    (query) =>
      query.minTags === undefined ||
      query.maxTags === undefined ||
      query.minTags <= query.maxTags,
    { message: "minTags must not exceed maxTags" },
  )
  .refine(
    (query) =>
      query.minModules === undefined ||
      query.maxModules === undefined ||
      query.minModules <= query.maxModules,
    { message: "minModules must not exceed maxModules" },
  )
  .refine(
    (query) =>
      query.minTimeoutMs === undefined ||
      query.maxTimeoutMs === undefined ||
      query.minTimeoutMs <= query.maxTimeoutMs,
    { message: "minTimeoutMs must not exceed maxTimeoutMs" },
  )
  // 🚫 使用モジュールと除外モジュール、タグと除外タグの重なりは矛盾する。
  .refine(
    (query) =>
      !query.moduleId ||
      !query.excludeModuleId ||
      query.moduleId !== query.excludeModuleId,
    { message: "moduleId and excludeModuleId must differ" },
  )
  .refine(
    (query) => {
      const excluded = new Set(
        (query.excludeTag || []).map((tag) => tag.toLowerCase()),
      );
      return !(query.tag || []).some((tag) =>
        excluded.has(tag.toLowerCase()),
      );
    },
    { message: "tag and excludeTag must differ" },
  )
  // 🏷️ タグなしとタグ要求、タグありとタグ数 0 は矛盾する。
  .refine(
    (query) =>
      !(
        (query.hasTags === false &&
          ((query.tag || []).length > 0 || (query.minTags || 0) > 0)) ||
        (query.hasTags === true && query.maxTags === 0)
      ),
    { message: "hasTags contradicts tag conditions" },
  )
  // ⏱️ 無制限・サーバー既定・指定ありとタイムアウト値の範囲の矛盾。
  .refine(
    (query) =>
      !(
        ((query.timeout === "unlimited" || query.timeout === "default") &&
          (query.minTimeoutMs !== undefined ||
            query.maxTimeoutMs !== undefined)) ||
        (query.timeout === "set" && query.maxTimeoutMs === 0)
      ),
    { message: "timeout contradicts timeout range" },
  )
  // ⚠️ 逆転した文字数・履歴件数範囲は矛盾する。
  .refine(
    (query) =>
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minDescriptionLength === undefined ||
        query.maxDescriptionLength === undefined ||
        query.minDescriptionLength <= query.maxDescriptionLength) &&
      (query.minHistory === undefined ||
        query.maxHistory === undefined ||
        query.minHistory <= query.maxHistory),
    { message: "length and history ranges must not be reversed" },
  )
  // 🚫 年・最新版の由来とその除外の重なりは矛盾する。
  .refine(
    (query) =>
      !(
        (query.createdYear !== undefined &&
          query.createdYear === query.excludeCreatedYear) ||
        (query.updatedYear !== undefined &&
          query.updatedYear === query.excludeUpdatedYear) ||
        (query.lastSource &&
          query.lastSource === query.excludeLastSource)
      ),
    { message: "filter and exclusion overlap" },
  )
  // 📝 説明なしと説明文字数の下限、説明ありと上限 0 は矛盾する。
  .refine(
    (query) =>
      !(
        (query.hasDescription === false &&
          (query.minDescriptionLength || 0) > 0) ||
        (query.hasDescription === true && query.maxDescriptionLength === 0)
      ),
    { message: "hasDescription contradicts description length" },
  )
  // 📌 複合区分とその除外、お気に入り・説明の有無との矛盾。
  .refine(
    (query) => {
      if (!query.lifecycle) return true;
      const pinned = query.lifecycle.startsWith("pinned-");
      const described = query.lifecycle.endsWith("-described");
      return !(
        query.lifecycle === query.excludeLifecycle ||
        (pinned && query.pinned === false) ||
        (!pinned && query.pinned === true) ||
        (described && query.hasDescription === false) ||
        (!described && query.hasDescription === true)
      );
    },
    { message: "lifecycle contradicts pinned or description conditions" },
  )
  // 🗓️ 月とその除外の重なりは矛盾する。
  .refine(
    (query) =>
      !(
        (query.createdMonth !== undefined &&
          query.createdMonth === query.excludeCreatedMonth) ||
        (query.updatedMonth !== undefined &&
          query.updatedMonth === query.excludeUpdatedMonth)
      ),
    { message: "month and exclusion overlap" },
  )
  // ⚠️ 逆転した範囲と、タグ・復元の条件との矛盾。
  .refine(
    (query) =>
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minLongestTagLength === undefined ||
        query.maxLongestTagLength === undefined ||
        query.minLongestTagLength <= query.maxLongestTagLength) &&
      (query.minConfigNodes === undefined ||
        query.maxConfigNodes === undefined ||
        query.minConfigNodes <= query.maxConfigNodes) &&
      (query.minRestoreCount === undefined ||
        query.maxRestoreCount === undefined ||
        query.minRestoreCount <= query.maxRestoreCount) &&
      !(
        (query.hasTags === false &&
          (query.minLongestTagLength || 0) > 0) ||
        (query.hasTags === true && query.maxLongestTagLength === 0) ||
        (query.lastSource === "restore" &&
          query.maxRestoreCount === 0) ||
        (query.minRestoreCount !== undefined &&
          query.maxHistory !== undefined &&
          query.minRestoreCount > query.maxHistory)
      ),
    { message: "recipe ranges must not be reversed or contradictory" },
  )
  // 📌 状態区分／年月／曜日とその除外の重なり、状態区分とお気に入り・
  // タイムアウト設定・複合区分・タイムアウト値範囲、年月と年・月、
  // タグ・設定・使用モジュールの条件、逆転した文字数範囲は矛盾する。
  .refine(
    (query) => {
      const category = query.category;
      const pinned = category?.startsWith("pinned-");
      const kind = category?.slice(category.lastIndexOf("-") + 1);
      const yearMonthAgrees = (
        yearMonth: string | undefined,
        year: number | undefined,
        excludeYear: number | undefined,
        month: number | undefined,
        excludeMonth: number | undefined,
      ) =>
        !yearMonth ||
        ((year === undefined || Number(yearMonth.slice(0, 4)) === year) &&
          (excludeYear === undefined ||
            Number(yearMonth.slice(0, 4)) !== excludeYear) &&
          (month === undefined || Number(yearMonth.slice(5)) === month) &&
          (excludeMonth === undefined ||
            Number(yearMonth.slice(5)) !== excludeMonth));
      return (
        (!category || category !== query.excludeCategory) &&
        (!query.createdYearMonth ||
          query.createdYearMonth !== query.excludeCreatedYearMonth) &&
        (!query.updatedYearMonth ||
          query.updatedYearMonth !== query.excludeUpdatedYearMonth) &&
        (query.createdWeekday === undefined ||
          query.createdWeekday !== query.excludeCreatedWeekday) &&
        (query.updatedWeekday === undefined ||
          query.updatedWeekday !== query.excludeUpdatedWeekday) &&
        (!category ||
          !(
            (pinned && query.pinned === false) ||
            (!pinned && query.pinned === true) ||
            (query.timeout !== undefined && query.timeout !== kind) ||
            (query.lifecycle !== undefined &&
              query.lifecycle.startsWith("pinned-") !== pinned) ||
            ((kind === "unlimited" || kind === "default") &&
              (query.minTimeoutMs !== undefined ||
                query.maxTimeoutMs !== undefined)) ||
            (kind === "set" && query.maxTimeoutMs === 0)
          )) &&
        yearMonthAgrees(
          query.createdYearMonth,
          query.createdYear,
          query.excludeCreatedYear,
          query.createdMonth,
          query.excludeCreatedMonth,
        ) &&
        yearMonthAgrees(
          query.updatedYearMonth,
          query.updatedYear,
          query.excludeUpdatedYear,
          query.updatedMonth,
          query.excludeUpdatedMonth,
        ) &&
        (query.minLongestModuleIdLength === undefined ||
          query.maxLongestModuleIdLength === undefined ||
          query.minLongestModuleIdLength <=
            query.maxLongestModuleIdLength) &&
        (query.minTotalTagLength === undefined ||
          query.maxTotalTagLength === undefined ||
          query.minTotalTagLength <= query.maxTotalTagLength) &&
        (query.minConfigLength === undefined ||
          query.maxConfigLength === undefined ||
          query.minConfigLength <= query.maxConfigLength) &&
        !(
          (query.hasTags === false && (query.minTotalTagLength || 0) > 0) ||
          (query.hasTags === true && query.maxTotalTagLength === 0) ||
          (query.maxConfigNodes === 0 && (query.minConfigLength || 0) > 0) ||
          ((query.minConfigNodes || 0) > 0 &&
            query.maxConfigLength === 0) ||
          (query.moduleId !== undefined &&
            query.maxLongestModuleIdLength !== undefined &&
            query.maxLongestModuleIdLength < [...query.moduleId].length)
        )
      );
    },
    { message: "recipe category, year-month, or length filters conflict" },
  )
  // 📌 詳細区分／作成日／更新日とその除外の重なり、詳細区分と
  // お気に入り・タイムアウト設定・状態区分・複合区分・説明の有無・
  // タイムアウト値範囲・説明文字数、日と年月・月（存在しない日）、
  // 合計・最長と個別の文字数範囲、逆転した範囲は矛盾する。
  .refine(
    (query) => {
      const detail = query.detailCategory;
      const parts = detail?.split("-");
      const pinned = parts?.[0] === "pinned";
      const kind = parts?.[1];
      const described = parts?.[2] === "described";
      const daysInMonth = (year: number, month: number) =>
        new Date(Date.UTC(year, month, 0)).getUTCDate();
      const dayAgrees = (
        day: number | undefined,
        yearMonth: string | undefined,
        month: number | undefined,
      ) =>
        day === undefined ||
        ((!yearMonth ||
          day <=
            daysInMonth(
              Number(yearMonth.slice(0, 4)),
              Number(yearMonth.slice(5)),
            )) &&
          (month === undefined || day <= daysInMonth(2024, month)));
      const mins = [
        query.minNameLength,
        query.minDescriptionLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxDescriptionLength,
        query.maxIdLength,
      ];
      const sumMins = mins.reduce<number>(
        (sum, value) => sum + (value ?? 0),
        0,
      );
      return (
        (!detail || detail !== query.excludeDetailCategory) &&
        (query.createdDay === undefined ||
          query.createdDay !== query.excludeCreatedDay) &&
        (query.updatedDay === undefined ||
          query.updatedDay !== query.excludeUpdatedDay) &&
        (!detail ||
          !(
            (pinned && query.pinned === false) ||
            (!pinned && query.pinned === true) ||
            (query.timeout !== undefined && query.timeout !== kind) ||
            (query.category !== undefined &&
              query.category !== `${parts?.[0]}-${kind}`) ||
            (query.lifecycle !== undefined &&
              query.lifecycle !==
                `${parts?.[0]}-${described ? "described" : "undescribed"}`) ||
            (described && query.hasDescription === false) ||
            (!described && query.hasDescription === true) ||
            ((kind === "unlimited" || kind === "default") &&
              (query.minTimeoutMs !== undefined ||
                query.maxTimeoutMs !== undefined)) ||
            (kind === "set" && query.maxTimeoutMs === 0) ||
            (described && query.maxDescriptionLength === 0) ||
            (!described && (query.minDescriptionLength || 0) > 0) ||
            (!described && (query.minDescriptionWords || 0) > 0) ||
            (described && query.maxDescriptionWords === 0)
          )) &&
        dayAgrees(query.createdDay, query.createdYearMonth, query.createdMonth) &&
        dayAgrees(query.updatedDay, query.updatedYearMonth, query.updatedMonth) &&
        (query.minTotalLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minTotalLength <= query.maxTotalLength) &&
        (query.minLongestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minLongestLength <= query.maxLongestLength) &&
        (query.maxTotalLength === undefined ||
          sumMins <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minTotalLength <=
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
        (query.maxLongestLength === undefined ||
          mins.every(
            (value) =>
              value === undefined || value <= query.maxLongestLength!,
          )) &&
        (query.minLongestLength === undefined ||
          !maxes.every((value) => value !== undefined) ||
          query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
        (query.minLongestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minLongestLength <= query.maxTotalLength) &&
        (query.minTotalLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minTotalLength <= query.maxLongestLength * 3)
      );
    },
    { message: "recipe detail category, day, or total length filters conflict" },
  )
  // 📌 拡張区分／作成時／更新時とその除外の重なり、拡張区分と
  // 詳細区分・お気に入り・タイムアウト設定・状態区分・複合区分・
  // 説明の有無・タグの有無・タグ条件・タイムアウト値範囲・
  // 説明文字数、除外拡張区分が他の条件で固定される場合、
  // 最短と個別・合計・最長の文字数範囲、逆転した範囲は矛盾する。
  .refine(
    (query) => {
      const extended = query.extendedCategory;
      const parts = extended?.split("-");
      const pinned = parts?.[0] === "pinned";
      const kind = parts?.[1];
      const described = parts?.[2] === "described";
      const tagged = parts?.[3] === "tagged";
      const detail = parts ? parts.slice(0, 3).join("-") : undefined;
      const mins = [
        query.minNameLength,
        query.minDescriptionLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxDescriptionLength,
        query.maxIdLength,
      ];
      // 🚫 除外拡張区分が他の条件で固定される場合は矛盾する。
      const excludedParts = query.excludeExtendedCategory?.split("-");
      const excludedFixed =
        excludedParts !== undefined &&
        (query.pinned === undefined ||
          query.pinned === (excludedParts[0] === "pinned")) &&
        (query.timeout === undefined || query.timeout === excludedParts[1]) &&
        (query.hasDescription === undefined ||
          query.hasDescription === (excludedParts[2] === "described")) &&
        (query.hasTags === undefined ||
          query.hasTags === (excludedParts[3] === "tagged")) &&
        (query.detailCategory === undefined ||
          query.detailCategory === excludedParts.slice(0, 3).join("-")) &&
        (query.category === undefined ||
          query.category === `${excludedParts[0]}-${excludedParts[1]}`) &&
        (query.lifecycle === undefined ||
          query.lifecycle ===
            `${excludedParts[0]}-${
              excludedParts[2] === "described"
                ? "described"
                : "undescribed"
            }`) &&
        query.pinned !== undefined &&
        query.timeout !== undefined &&
        query.hasDescription !== undefined &&
        query.hasTags !== undefined;
      return (
        (!extended || extended !== query.excludeExtendedCategory) &&
        (query.createdHour === undefined ||
          query.createdHour !== query.excludeCreatedHour) &&
        (query.updatedHour === undefined ||
          query.updatedHour !== query.excludeUpdatedHour) &&
        !excludedFixed &&
        (!extended ||
          !(
            (pinned && query.pinned === false) ||
            (!pinned && query.pinned === true) ||
            (query.timeout !== undefined && query.timeout !== kind) ||
            (query.detailCategory !== undefined &&
              query.detailCategory !== detail) ||
            (query.category !== undefined &&
              query.category !== `${parts?.[0]}-${kind}`) ||
            (query.lifecycle !== undefined &&
              query.lifecycle !==
                `${parts?.[0]}-${described ? "described" : "undescribed"}`) ||
            (described && query.hasDescription === false) ||
            (!described && query.hasDescription === true) ||
            (tagged && query.hasTags === false) ||
            (!tagged && query.hasTags === true) ||
            (!tagged &&
              ((query.tag || []).length > 0 ||
                (query.minTags || 0) > 0 ||
                (query.minLongestTagLength || 0) > 0 ||
                (query.minTotalTagLength || 0) > 0)) ||
            (tagged &&
              (query.maxTags === 0 ||
                query.maxLongestTagLength === 0 ||
                query.maxTotalTagLength === 0)) ||
            ((kind === "unlimited" || kind === "default") &&
              (query.minTimeoutMs !== undefined ||
                query.maxTimeoutMs !== undefined)) ||
            (kind === "set" && query.maxTimeoutMs === 0) ||
            (described && query.maxDescriptionLength === 0) ||
            (!described && (query.minDescriptionLength || 0) > 0) ||
            (!described && (query.minDescriptionWords || 0) > 0) ||
            (described && query.maxDescriptionWords === 0)
          )) &&
        (query.minShortestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minShortestLength <= query.maxShortestLength) &&
        (query.maxShortestLength === undefined ||
          !mins.every((value) => value !== undefined) ||
          Math.min(...mins.map((value) => value ?? 0)) <=
            query.maxShortestLength) &&
        (query.minShortestLength === undefined ||
          maxes.every(
            (value) =>
              value === undefined || query.minShortestLength! <= value,
          )) &&
        (query.minShortestLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minShortestLength * 3 <= query.maxTotalLength) &&
        (query.minShortestLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength <= query.maxLongestLength) &&
        (!extended ||
          described ||
          (query.minShortestLength || 0) === 0) &&
        (query.hasDescription !== false ||
          (query.minShortestLength || 0) === 0)
      );
    },
    { message: "recipe extended category, hour, or shortest length filters conflict" },
  )
  // 📌 全区分／作成分／更新分とその除外の重なり、全区分と拡張区分・
  // 詳細区分・お気に入り・タイムアウト設定・状態区分・複合区分・
  // 説明の有無・タグの有無・タグ条件・タイムアウト値範囲・
  // 説明文字数・名前文字数、除外全区分が他の条件で固定される場合、
  // 文字数差と個別・合計・最長・最短の文字数範囲、逆転した範囲は矛盾する。
  .refine(
    (query) => {
      const full = query.fullCategory;
      const parts = full?.split("-");
      const pinned = parts?.[0] === "pinned";
      const kind = parts?.[1];
      const described = parts?.[2] === "described";
      const tagged = parts?.[3] === "tagged";
      const spaced = parts?.[4] === "spaced";
      const extended = parts ? parts.slice(0, 4).join("-") : undefined;
      const detail = parts ? parts.slice(0, 3).join("-") : undefined;
      const mins = [
        query.minNameLength,
        query.minDescriptionLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxDescriptionLength,
        query.maxIdLength,
      ];
      const caps = [160, 500, 120];
      const lower = mins.map((value) => value ?? 0);
      const upper = maxes.map((value, index) => value ?? caps[index]);
      const forcedSpread = Math.max(...lower) - Math.min(...upper);
      // 🚫 除外全区分が他の条件で固定される場合は矛盾する。
      const excludedParts = query.excludeFullCategory?.split("-");
      const excludedFixed =
        excludedParts !== undefined &&
        excludedParts[4] === "compact" &&
        query.maxNameLength === 0 &&
        (query.pinned === undefined ||
          query.pinned === (excludedParts[0] === "pinned")) &&
        (query.timeout === undefined || query.timeout === excludedParts[1]) &&
        (query.hasDescription === undefined ||
          query.hasDescription === (excludedParts[2] === "described")) &&
        (query.hasTags === undefined ||
          query.hasTags === (excludedParts[3] === "tagged")) &&
        (query.extendedCategory === undefined ||
          query.extendedCategory === excludedParts.slice(0, 4).join("-")) &&
        (query.detailCategory === undefined ||
          query.detailCategory === excludedParts.slice(0, 3).join("-")) &&
        (query.category === undefined ||
          query.category === `${excludedParts[0]}-${excludedParts[1]}`) &&
        (query.lifecycle === undefined ||
          query.lifecycle ===
            `${excludedParts[0]}-${
              excludedParts[2] === "described"
                ? "described"
                : "undescribed"
            }`) &&
        query.pinned !== undefined &&
        query.timeout !== undefined &&
        query.hasDescription !== undefined &&
        query.hasTags !== undefined;
      return (
        (!full || full !== query.excludeFullCategory) &&
        (query.createdMinute === undefined ||
          query.createdMinute !== query.excludeCreatedMinute) &&
        (query.updatedMinute === undefined ||
          query.updatedMinute !== query.excludeUpdatedMinute) &&
        !excludedFixed &&
        (!full ||
          !(
            (pinned && query.pinned === false) ||
            (!pinned && query.pinned === true) ||
            (query.timeout !== undefined && query.timeout !== kind) ||
            (query.extendedCategory !== undefined &&
              query.extendedCategory !== extended) ||
            query.excludeExtendedCategory === extended ||
            (query.detailCategory !== undefined &&
              query.detailCategory !== detail) ||
            (query.category !== undefined &&
              query.category !== `${parts?.[0]}-${kind}`) ||
            (query.lifecycle !== undefined &&
              query.lifecycle !==
                `${parts?.[0]}-${described ? "described" : "undescribed"}`) ||
            (described && query.hasDescription === false) ||
            (!described && query.hasDescription === true) ||
            (tagged && query.hasTags === false) ||
            (!tagged && query.hasTags === true) ||
            (!tagged &&
              ((query.tag || []).length > 0 ||
                (query.minTags || 0) > 0 ||
                (query.minLongestTagLength || 0) > 0 ||
                (query.minTotalTagLength || 0) > 0)) ||
            (tagged &&
              (query.maxTags === 0 ||
                query.maxLongestTagLength === 0 ||
                query.maxTotalTagLength === 0)) ||
            ((kind === "unlimited" || kind === "default") &&
              (query.minTimeoutMs !== undefined ||
                query.maxTimeoutMs !== undefined)) ||
            (kind === "set" && query.maxTimeoutMs === 0) ||
            (described && query.maxDescriptionLength === 0) ||
            (!described && (query.minDescriptionLength || 0) > 0) ||
            (spaced && query.maxNameLength === 0) ||
            (spaced &&
              query.maxNameWords !== undefined &&
              query.maxNameWords <= 1) ||
            (!spaced && (query.minNameWords || 0) >= 2) ||
            (!described && (query.minDescriptionWords || 0) > 0) ||
            (described && query.maxDescriptionWords === 0)
          )) &&
        (query.minLengthSpread === undefined ||
          query.maxLengthSpread === undefined ||
          query.minLengthSpread <= query.maxLengthSpread) &&
        (query.maxLengthSpread === undefined ||
          forcedSpread <= query.maxLengthSpread) &&
        (query.minLengthSpread === undefined ||
          query.minLengthSpread <= Math.max(...upper) - Math.min(...lower)) &&
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minLengthSpread +
            (query.minShortestLength || 0) <=
            query.maxLongestLength) &&
        (query.maxLengthSpread === undefined ||
          query.minLongestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minLongestLength - query.maxShortestLength <=
            query.maxLengthSpread) &&
        (query.minLengthSpread === undefined ||
          query.maxTotalLength === undefined ||
          query.minLengthSpread + (query.minShortestLength || 0) * 3 <=
            query.maxTotalLength) &&
        (query.maxLengthSpread === undefined ||
          query.minTotalLength === undefined ||
          query.maxShortestLength === undefined ||
          query.minTotalLength <=
            query.maxShortestLength * 3 + query.maxLengthSpread * 2) &&
        (!full ||
          described ||
          (query.minShortestLength || 0) === 0)
      );
    },
    { message: "recipe full category, minute, or length spread filters conflict" },
  )
  // 📌 完全区分／作成秒／更新秒とその除外の重なり、完全区分と
  // 全区分・拡張区分・詳細区分・お気に入り・タイムアウト設定・
  // 状態区分・複合区分・説明の有無・タグの有無・タグ条件・
  // タイムアウト値範囲・説明文字数・名前／説明の空白・単語数、
  // 除外完全区分が他の条件で固定される場合、中央値項目と個別・
  // 合計・最長・最短・文字数差の文字数範囲、名前・説明の単語数と
  // 文字数・説明の有無、逆転した範囲は矛盾する。
  .refine(
    (query) => {
      const complete = query.completeCategory;
      const parts = complete?.split("-");
      const pinned = parts?.[0] === "pinned";
      const kind = parts?.[1];
      const described = parts?.[2] === "described";
      const tagged = parts?.[3] === "tagged";
      const spaced = parts?.[4] === "spaced";
      const descriptionSpaced = parts?.[6] === "spaced";
      const full = parts ? parts.slice(0, 5).join("-") : undefined;
      const extended = parts ? parts.slice(0, 4).join("-") : undefined;
      const detail = parts ? parts.slice(0, 3).join("-") : undefined;
      const mins = [
        query.minNameLength,
        query.minDescriptionLength,
        query.minIdLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxDescriptionLength,
        query.maxIdLength,
      ];
      // 🚫 除外完全区分が他の条件で固定される場合は矛盾する。
      const excludedParts = query.excludeCompleteCategory?.split("-");
      const excludedFull = excludedParts?.slice(0, 5).join("-");
      const excludedFixed =
        excludedParts !== undefined &&
        excludedParts[6] === "compact" &&
        (excludedParts[2] === "undescribed" ||
          query.hasDescription === false ||
          query.maxDescriptionLength === 0 ||
          (query.maxDescriptionWords !== undefined &&
            query.maxDescriptionWords <= 1)) &&
        (query.fullCategory === excludedFull ||
          (excludedParts[4] === "compact" &&
            query.maxNameLength === 0 &&
            (query.pinned === undefined ||
              query.pinned === (excludedParts[0] === "pinned")) &&
            (query.timeout === undefined ||
              query.timeout === excludedParts[1]) &&
            (query.hasDescription === undefined ||
              query.hasDescription ===
                (excludedParts[2] === "described")) &&
            (query.hasTags === undefined ||
              query.hasTags === (excludedParts[3] === "tagged")) &&
            (query.extendedCategory === undefined ||
              query.extendedCategory ===
                excludedParts.slice(0, 4).join("-")) &&
            (query.detailCategory === undefined ||
              query.detailCategory === excludedParts.slice(0, 3).join("-")) &&
            (query.category === undefined ||
              query.category ===
                `${excludedParts[0]}-${excludedParts[1]}`) &&
            (query.lifecycle === undefined ||
              query.lifecycle ===
                `${excludedParts[0]}-${
                  excludedParts[2] === "described"
                    ? "described"
                    : "undescribed"
                }`) &&
            query.pinned !== undefined &&
            query.timeout !== undefined &&
            query.hasDescription !== undefined &&
            query.hasTags !== undefined));
      return (
        (!complete || complete !== query.excludeCompleteCategory) &&
        (query.createdSecond === undefined ||
          query.createdSecond !== query.excludeCreatedSecond) &&
        (query.updatedSecond === undefined ||
          query.updatedSecond !== query.excludeUpdatedSecond) &&
        !excludedFixed &&
        (!complete ||
          !(
            (query.fullCategory !== undefined &&
              query.fullCategory !== full) ||
            query.excludeFullCategory === full ||
            (query.extendedCategory !== undefined &&
              query.extendedCategory !== extended) ||
            query.excludeExtendedCategory === extended ||
            (query.detailCategory !== undefined &&
              query.detailCategory !== detail) ||
            (query.category !== undefined &&
              query.category !== `${parts?.[0]}-${kind}`) ||
            (query.lifecycle !== undefined &&
              query.lifecycle !==
                `${parts?.[0]}-${described ? "described" : "undescribed"}`) ||
            (pinned && query.pinned === false) ||
            (!pinned && query.pinned === true) ||
            (query.timeout !== undefined && query.timeout !== kind) ||
            (described && query.hasDescription === false) ||
            (!described && query.hasDescription === true) ||
            (tagged && query.hasTags === false) ||
            (!tagged && query.hasTags === true) ||
            (!tagged &&
              ((query.tag || []).length > 0 ||
                (query.minTags || 0) > 0 ||
                (query.minLongestTagLength || 0) > 0 ||
                (query.minTotalTagLength || 0) > 0)) ||
            (tagged &&
              (query.maxTags === 0 ||
                query.maxLongestTagLength === 0 ||
                query.maxTotalTagLength === 0)) ||
            ((kind === "unlimited" || kind === "default") &&
              (query.minTimeoutMs !== undefined ||
                query.maxTimeoutMs !== undefined)) ||
            (kind === "set" && query.maxTimeoutMs === 0) ||
            (described && query.maxDescriptionLength === 0) ||
            (!described && (query.minDescriptionLength || 0) > 0) ||
            (spaced && query.maxNameLength === 0) ||
            (spaced &&
              query.maxNameWords !== undefined &&
              query.maxNameWords <= 1) ||
            (!spaced && (query.minNameWords || 0) >= 2) ||
            (!described && (query.minDescriptionWords || 0) > 0) ||
            (described && query.maxDescriptionWords === 0) ||
            (descriptionSpaced &&
              (!described ||
                query.hasDescription === false ||
                query.maxDescriptionLength === 0 ||
                (query.maxDescriptionWords !== undefined &&
                  query.maxDescriptionWords <= 1))) ||
            (!descriptionSpaced && (query.minDescriptionWords || 0) >= 2)
          )) &&
        (query.minMedianLength === undefined ||
          query.maxMedianLength === undefined ||
          query.minMedianLength <= query.maxMedianLength) &&
        (query.minMedianLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minMedianLength <= query.maxLongestLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minMedianLength * 2 <= query.maxTotalLength) &&
        (query.maxMedianLength === undefined ||
          query.minTotalLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minTotalLength <=
            query.maxMedianLength * 2 + query.maxLongestLength) &&
        (query.minMedianLength === undefined ||
          maxes.filter(
            (value) =>
              value !== undefined && value < query.minMedianLength!,
          ).length < 2) &&
        (query.maxMedianLength === undefined ||
          mins.filter(
            (value) =>
              value !== undefined && value > query.maxMedianLength!,
          ).length < 2) &&
        (query.maxLengthSpread === undefined ||
          query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            query.minMedianLength - query.maxShortestLength) &&
        (query.maxMedianLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minLongestLength === undefined ||
          query.maxMedianLength + query.maxLengthSpread >=
            query.minLongestLength) &&
        (query.minNameWords === undefined ||
          query.maxNameWords === undefined ||
          query.minNameWords <= query.maxNameWords) &&
        !(
          ((query.minNameWords || 0) > 0 &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2 * (query.minNameWords || 0) - 1) ||
          query.maxNameWords === 0
        ) &&
        (query.minDescriptionWords === undefined ||
          query.maxDescriptionWords === undefined ||
          query.minDescriptionWords <= query.maxDescriptionWords) &&
        !(
          ((query.minDescriptionWords || 0) > 0 &&
            (query.hasDescription === false ||
              (query.maxDescriptionLength !== undefined &&
                query.maxDescriptionLength <
                  2 * (query.minDescriptionWords || 0) - 1))) ||
          (query.maxDescriptionWords === 0 &&
            (query.hasDescription === true ||
              (query.minDescriptionLength || 0) > 0))
        ) &&
        (!complete || described || (query.minShortestLength || 0) === 0)
      );
    },
    {
      message:
        "recipe complete category, second, median length, or word count filters conflict",
    },
  );

// 🧩 入出力の形区分と入力／出力／ポート総数などの条件の矛盾を判定する。
function shapeConflicts(query: {
  shape?: string;
  minInputs?: number;
  maxInputs?: number;
  minOutputs?: number;
  maxOutputs?: number;
  minPorts?: number;
  maxPorts?: number;
  minRequiredInputs?: number;
  minOptionalInputs?: number;
  hasRequiredInput?: boolean;
  inputPortType?: string;
  outputPortType?: string;
  minTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
}): boolean {
  if (!query.shape) return false;
  const [input, output] = query.shape.split("-");
  const bucketConflicts = (
    bucket: string,
    min: number | undefined,
    max: number | undefined,
  ) =>
    (bucket === "none" && (min || 0) > 0) ||
    (bucket === "single" && ((min || 0) > 1 || max === 0)) ||
    (bucket === "multi" && max !== undefined && max < 2);
  const minTotal =
    (input === "multi" ? 2 : input === "single" ? 1 : 0) +
    (output === "multi" ? 2 : output === "single" ? 1 : 0);
  const maxTotal =
    input === "multi" || output === "multi"
      ? undefined
      : (input === "single" ? 1 : 0) + (output === "single" ? 1 : 0);
  return (
    bucketConflicts(input, query.minInputs, query.maxInputs) ||
    bucketConflicts(output, query.minOutputs, query.maxOutputs) ||
    (query.maxPorts !== undefined && query.maxPorts < minTotal) ||
    (maxTotal !== undefined && (query.minPorts || 0) > maxTotal) ||
    (input === "none" &&
      ((query.minRequiredInputs || 0) > 0 ||
        (query.minOptionalInputs || 0) > 0 ||
        query.hasRequiredInput === true ||
        query.inputPortType !== undefined)) ||
    (input === "single" &&
      ((query.minRequiredInputs || 0) > 1 ||
        (query.minOptionalInputs || 0) > 1)) ||
    (output === "none" && query.outputPortType !== undefined) ||
    (query.shape === "none-none" &&
      ((query.minTotalPortNameLength || 0) > 0 ||
        (query.minTotalPortDescriptionLength || 0) > 0 ||
        (query.minLongestPortDescriptionLength || 0) > 0))
  );
}


// 🔤 名前・説明・ID の合計／最長項目と個別の文字数範囲、逆転した範囲は矛盾する。
function totalLongestLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const allMaxes = maxes.every((value) => value !== undefined);
  return (
    (query.minTotalLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minTotalLength > query.maxTotalLength) ||
    (query.minLongestLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minLongestLength > query.maxLongestLength) ||
    (query.maxTotalLength !== undefined && sumMins > query.maxTotalLength) ||
    (query.minTotalLength !== undefined &&
      allMaxes &&
      query.minTotalLength >
        maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (query.maxLongestLength !== undefined &&
      mins.some(
        (value) => value !== undefined && value > query.maxLongestLength!,
      )) ||
    (query.minLongestLength !== undefined &&
      allMaxes &&
      query.minLongestLength > Math.max(...maxes.map((v) => v ?? 0))) ||
    (query.minLongestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minLongestLength > query.maxTotalLength) ||
    (query.minTotalLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength > query.maxLongestLength * 3)
  );
}

// 🧩 モジュールの詳細区分（必須入力×JSON×text ポートの有無）と
// 必須入力・複合区分・ポート型・ポート数の条件は矛盾する。
function moduleDetailConflicts(query: {
  detailCategory?: string;
  excludeDetailCategory?: string;
  hasRequiredInput?: boolean;
  profile?: string;
  portType?: string;
  excludePortType?: string;
  inputPortType?: string;
  outputPortType?: string;
  shape?: string;
  minPorts?: number;
  maxPorts?: number;
  minInputs?: number;
  minOutputs?: number;
  minRequiredInputs?: number;
  maxRequiredInputs?: number;
  minTextPorts?: number;
  maxTextPorts?: number;
  minJsonPorts?: number;
  maxJsonPorts?: number;
  minTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
}): boolean {
  if (!query.detailCategory) return false;
  const [required, json, text] = query.detailCategory.split("-");
  const profile = query.profile?.split("-");
  const present = (json === "json" ? 1 : 0) + (text === "text" ? 1 : 0);
  return (
    query.detailCategory === query.excludeDetailCategory ||
    (required === "required" &&
      (query.hasRequiredInput === false || query.maxRequiredInputs === 0)) ||
    (required === "optional" &&
      (query.hasRequiredInput === true ||
        (query.minRequiredInputs || 0) > 0)) ||
    (profile !== undefined &&
      (profile[0] !== required ||
        (profile[1] === "json" && json !== "json") ||
        (profile[1] === "text" && json === "json"))) ||
    (json === "json" &&
      (query.excludePortType === "json" || query.maxJsonPorts === 0)) ||
    (json === "nojson" &&
      (query.portType === "json" ||
        (query.minJsonPorts || 0) > 0 ||
        query.inputPortType === "json" ||
        query.outputPortType === "json")) ||
    (text === "text" &&
      (query.excludePortType === "text" || query.maxTextPorts === 0)) ||
    (text === "notext" &&
      (query.portType === "text" ||
        (query.minTextPorts || 0) > 0 ||
        query.inputPortType === "text" ||
        query.outputPortType === "text")) ||
    (query.maxPorts !== undefined && query.maxPorts < present) ||
    (present === 0 &&
      ((query.minPorts || 0) > 0 ||
        (query.minInputs || 0) > 0 ||
        (query.minOutputs || 0) > 0 ||
        query.portType !== undefined ||
        query.inputPortType !== undefined ||
        query.outputPortType !== undefined ||
        (query.minTotalPortNameLength || 0) > 0 ||
        (query.minTotalPortDescriptionLength || 0) > 0 ||
        (query.minLongestPortDescriptionLength || 0) > 0)) ||
    (query.shape === "none-none" && present > 0) ||
    (query.shape?.startsWith("none-") === true && required === "required")
  );
}

// 🧩 マーケットプレイスの詳細区分（出所×追加可否×タグの有無）と
// 出所・追加可否・複合区分・タグの条件は矛盾する。
function marketplaceDetailConflicts(query: {
  detailCategory?: string;
  excludeDetailCategory?: string;
  source?: string;
  excludeSource?: string;
  available?: boolean;
  profile?: string;
  hasTags?: boolean;
  tag?: string[];
  minTags?: number;
  maxTags?: number;
  minLongestTagLength?: number;
  maxLongestTagLength?: number;
}): boolean {
  if (!query.detailCategory) return false;
  const [source, available, tagged] = query.detailCategory.split("-");
  const profile = query.profile?.split("-");
  return (
    query.detailCategory === query.excludeDetailCategory ||
    (query.source !== undefined && query.source !== source) ||
    query.excludeSource === source ||
    (query.available !== undefined &&
      query.available !== (available === "available")) ||
    (profile !== undefined &&
      (profile[0] !== source || profile[1] !== available)) ||
    (tagged === "tagged" &&
      (query.hasTags === false ||
        query.maxTags === 0 ||
        query.maxLongestTagLength === 0)) ||
    (tagged === "untagged" &&
      (query.hasTags === true ||
        (query.minTags || 0) > 0 ||
        (query.tag || []).length > 0 ||
        (query.minLongestTagLength || 0) > 0))
  );
}


// 🧩 拡張区分・ID区分数・最短項目と既存条件の矛盾を判定する。
function shortestLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  return (
    (query.minShortestLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.minShortestLength > query.maxShortestLength) ||
    (query.maxShortestLength !== undefined &&
      mins.every((value) => value !== undefined) &&
      Math.min(...mins.map((value) => value ?? 0)) > query.maxShortestLength) ||
    (query.minShortestLength !== undefined &&
      maxes.some((value) => value !== undefined && query.minShortestLength! > value)) ||
    (query.minShortestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minShortestLength * 3 > query.maxTotalLength) ||
    (query.minShortestLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minShortestLength > query.maxLongestLength)
  );
}
function idSegmentsConflicts(query: {
  idSegments?: number;
  excludeIdSegments?: number;
  maxIdLength?: number;
}): boolean {
  return (
    (query.idSegments !== undefined &&
      query.idSegments === query.excludeIdSegments) ||
    (query.idSegments !== undefined &&
      query.maxIdLength !== undefined &&
      query.maxIdLength < query.idSegments * 2 - 1)
  );
}
function moduleExtendedConflicts(query: {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  detailCategory?: string;
  excludeDetailCategory?: string;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minShortestLength?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeExtendedCategory;
  const excludedDetail = excluded?.replace(/-(described|plain)$/, "");
  const excludedDescribed = excluded?.endsWith("-described");
  if (
    excluded &&
    query.detailCategory === excludedDetail &&
    (excludedDescribed
      ? (query.minDescriptionLength || 0) > 0
      : query.maxDescriptionLength === 0)
  )
    return true;
  if (!query.extendedCategory) return false;
  const detail = query.extendedCategory.replace(/-(described|plain)$/, "");
  const described = query.extendedCategory.endsWith("-described");
  return (
    query.extendedCategory === query.excludeExtendedCategory ||
    (query.detailCategory !== undefined && query.detailCategory !== detail) ||
    query.excludeDetailCategory === detail ||
    moduleDetailConflicts({ ...query, detailCategory: detail }) ||
    (described &&
      (query.maxDescriptionLength === 0 ||
        query.maxDescriptionWords === 0)) ||
    (!described &&
      ((query.minDescriptionLength || 0) > 0 ||
        (query.minShortestLength || 0) > 0 ||
        (query.minDescriptionWords || 0) > 0))
  );
}
function marketplaceExtendedConflicts(query: {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  detailCategory?: string;
  excludeDetailCategory?: string;
  hasModuleId?: boolean;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeExtendedCategory;
  const excludedDetail = excluded?.replace(/-(linked|unlinked)$/, "");
  if (
    excluded &&
    query.detailCategory === excludedDetail &&
    query.hasModuleId !== undefined &&
    query.hasModuleId === excluded.endsWith("-linked")
  )
    return true;
  if (!query.extendedCategory) return false;
  const detail = query.extendedCategory.replace(/-(linked|unlinked)$/, "");
  const linked = query.extendedCategory.endsWith("-linked");
  return (
    query.extendedCategory === query.excludeExtendedCategory ||
    (query.detailCategory !== undefined && query.detailCategory !== detail) ||
    query.excludeDetailCategory === detail ||
    marketplaceDetailConflicts({ ...query, detailCategory: detail }) ||
    (query.hasModuleId !== undefined && query.hasModuleId !== linked)
  );
}


// 🔤 文字数差（最長−最短）と個別・合計・最長・最短の矛盾を判定する。
function lengthSpreadConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  const minSpread = query.minLengthSpread;
  const maxSpread = query.maxLengthSpread;
  return (
    (minSpread !== undefined &&
      maxSpread !== undefined &&
      minSpread > maxSpread) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      minSpread > query.maxLongestLength) ||
    (minSpread !== undefined &&
      query.maxTotalLength !== undefined &&
      minSpread > query.maxTotalLength) ||
    (minSpread !== undefined &&
      maxes.every((value) => value !== undefined) &&
      minSpread > Math.max(...maxes.map((v) => v ?? 0))) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minShortestLength !== undefined &&
      minSpread > query.maxLongestLength - query.minShortestLength) ||
    (minSpread !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minShortestLength !== undefined &&
      minSpread + query.minShortestLength * 3 > query.maxTotalLength) ||
    (minSpread !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength !== undefined &&
      minSpread + query.minTotalLength > query.maxLongestLength * 3) ||
    (maxSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxShortestLength !== undefined &&
      maxSpread < query.minLongestLength - query.maxShortestLength) ||
    (maxSpread !== undefined &&
      mins.some(
        (min, index) =>
          min !== undefined &&
          maxes.some(
            (max, other) =>
              index !== other && max !== undefined && min - max > maxSpread,
          ),
      )) ||
    (maxSpread !== undefined &&
      query.minTotalLength !== undefined &&
      query.maxShortestLength !== undefined &&
      maxSpread * 2 + query.maxShortestLength * 3 < query.minTotalLength) ||
    (maxSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      maxSpread * 2 + query.maxTotalLength < query.minLongestLength * 3)
  );
}
// 🔢 IDの最初／最後の区分の文字数と区分数・ID文字数の矛盾を判定する。
function idSegmentLengthConflicts(query: {
  idSegments?: number;
  excludeIdSegments?: number;
  minIdLength?: number;
  maxIdLength?: number;
  idFirstSegmentLength?: number;
  excludeIdFirstSegmentLength?: number;
  idLastSegmentLength?: number;
  excludeIdLastSegmentLength?: number;
}): boolean {
  const first = query.idFirstSegmentLength;
  const last = query.idLastSegmentLength;
  const segments = query.idSegments;
  // 💡 区分が1つだけなら最初と最後は同じ区分になる。
  const single = segments === 1;
  const minIdFromSegments =
    first !== undefined && last !== undefined
      ? single
        ? first
        : first + last + 1 + Math.max(0, (segments ?? 2) - 2) * 2
      : first !== undefined || last !== undefined
        ? (first ?? last ?? 0) + Math.max(0, (segments ?? 1) - 1) * 2
        : undefined;
  return (
    (first !== undefined && first === query.excludeIdFirstSegmentLength) ||
    (last !== undefined && last === query.excludeIdLastSegmentLength) ||
    (single && first !== undefined && last !== undefined && first !== last) ||
    (single &&
      first !== undefined &&
      first === query.excludeIdLastSegmentLength) ||
    (single &&
      last !== undefined &&
      last === query.excludeIdFirstSegmentLength) ||
    (query.maxIdLength !== undefined &&
      minIdFromSegments !== undefined &&
      query.maxIdLength < minIdFromSegments) ||
    (single &&
      first !== undefined &&
      query.minIdLength !== undefined &&
      query.minIdLength > first) ||
    (single &&
      last !== undefined &&
      query.minIdLength !== undefined &&
      query.minIdLength > last)
  );
}
// 🧩 全区分（拡張区分×名前の空白の有無）と既存条件の矛盾を判定する。
function moduleFullConflicts(query: {
  fullCategory?: string;
  excludeFullCategory?: string;
  extendedCategory?: string;
  maxNameLength?: number;
  minNameWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeFullCategory;
  const excludedExtended = excluded?.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    query.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    query.maxNameLength === 0
  )
    return true;
  if (!query.fullCategory) return false;
  const extended = query.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = query.fullCategory.endsWith("-spaced");
  return (
    query.fullCategory === query.excludeFullCategory ||
    (query.extendedCategory !== undefined &&
      query.extendedCategory !== extended) ||
    moduleExtendedConflicts({ ...query, extendedCategory: extended }) ||
    (spaced && query.maxNameLength === 0) ||
    (!spaced && (query.minNameWords || 0) >= 2)
  );
}
function marketplaceFullConflicts(query: {
  fullCategory?: string;
  excludeFullCategory?: string;
  extendedCategory?: string;
  maxNameLength?: number;
  minNameWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeFullCategory;
  const excludedExtended = excluded?.replace(/-(spaced|compact)$/, "");
  if (
    excluded &&
    query.extendedCategory === excludedExtended &&
    excluded.endsWith("-compact") &&
    query.maxNameLength === 0
  )
    return true;
  if (!query.fullCategory) return false;
  const extended = query.fullCategory.replace(/-(spaced|compact)$/, "");
  const spaced = query.fullCategory.endsWith("-spaced");
  return (
    query.fullCategory === query.excludeFullCategory ||
    (query.extendedCategory !== undefined &&
      query.extendedCategory !== extended) ||
    marketplaceExtendedConflicts({ ...query, extendedCategory: extended }) ||
    (spaced && query.maxNameLength === 0) ||
    (!spaced && (query.minNameWords || 0) >= 2)
  );
}

// 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾を判定する。
function medianLengthConflicts(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
}): boolean {
  const mins = [query.minNameLength, query.minDescriptionLength, query.minIdLength];
  const maxes = [query.maxNameLength, query.maxDescriptionLength, query.maxIdLength];
  return (
    (query.minMedianLength !== undefined &&
      query.maxMedianLength !== undefined &&
      query.minMedianLength > query.maxMedianLength) ||
    (query.minMedianLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minMedianLength > query.maxLongestLength) ||
    (query.maxMedianLength !== undefined &&
      query.minShortestLength !== undefined &&
      query.maxMedianLength < query.minShortestLength) ||
    (query.minMedianLength !== undefined &&
      query.maxTotalLength !== undefined &&
      query.minMedianLength * 2 > query.maxTotalLength) ||
    (query.maxMedianLength !== undefined &&
      query.minTotalLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minTotalLength >
        query.maxMedianLength * 2 + query.maxLongestLength) ||
    (query.minMedianLength !== undefined &&
      maxes.filter(
        (value) => value !== undefined && value < query.minMedianLength!,
      ).length >= 2) ||
    (query.maxMedianLength !== undefined &&
      mins.filter(
        (value) => value !== undefined && value > query.maxMedianLength!,
      ).length >= 2) ||
    (query.maxLengthSpread !== undefined &&
      query.minMedianLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.maxLengthSpread <
        query.minMedianLength - query.maxShortestLength) ||
    (query.maxMedianLength !== undefined &&
      query.maxLengthSpread !== undefined &&
      query.minLongestLength !== undefined &&
      query.maxMedianLength + query.maxLengthSpread <
        query.minLongestLength)
  );
}
// 🔤 名前・説明の単語数と文字数の矛盾を判定する。
function wordCountConflicts(query: {
  minDescriptionLength?: number;
  maxNameLength?: number;
  maxDescriptionLength?: number;
  minNameWords?: number;
  maxNameWords?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
}): boolean {
  return (
    (query.minNameWords !== undefined &&
      query.maxNameWords !== undefined &&
      query.minNameWords > query.maxNameWords) ||
    (query.minDescriptionWords !== undefined &&
      query.maxDescriptionWords !== undefined &&
      query.minDescriptionWords > query.maxDescriptionWords) ||
    query.maxNameWords === 0 ||
    ((query.minNameWords || 0) > 0 &&
      query.maxNameLength !== undefined &&
      query.maxNameLength < 2 * (query.minNameWords || 0) - 1) ||
    ((query.minDescriptionWords || 0) > 0 &&
      query.maxDescriptionLength !== undefined &&
      query.maxDescriptionLength <
        2 * (query.minDescriptionWords || 0) - 1) ||
    (query.maxDescriptionWords === 0 &&
      (query.minDescriptionLength || 0) > 0)
  );
}
// 🔢 カテゴリ・版の文字数と完全一致・除外の矛盾を判定する。
function categoryVersionLengthConflicts(query: {
  category?: string;
  excludeCategory?: string;
  version?: string;
  excludeVersion?: string;
  categoryLength?: number;
  excludeCategoryLength?: number;
  versionLength?: number;
  excludeVersionLength?: number;
}): boolean {
  const length = (value: string) => [...value].length;
  return (
    (query.categoryLength !== undefined &&
      query.categoryLength === query.excludeCategoryLength) ||
    (query.versionLength !== undefined &&
      query.versionLength === query.excludeVersionLength) ||
    (query.category !== undefined &&
      query.categoryLength !== undefined &&
      length(query.category) !== query.categoryLength) ||
    (query.category !== undefined &&
      query.excludeCategoryLength !== undefined &&
      length(query.category) === query.excludeCategoryLength) ||
    (query.excludeCategory !== undefined &&
      query.categoryLength !== undefined &&
      length(query.excludeCategory) === query.categoryLength &&
      // 💡 同じ文字数の別カテゴリが残る場合は矛盾ではない。
      ["input", "knowledge", "reasoning", "transform", "control", "output"].filter(
        (category) => length(category) === query.categoryLength,
      ).length === 1) ||
    (query.version !== undefined &&
      query.versionLength !== undefined &&
      length(query.version) !== query.versionLength) ||
    (query.version !== undefined &&
      query.excludeVersionLength !== undefined &&
      length(query.version) === query.excludeVersionLength)
  );
}
// 🧩 完全区分（全区分×説明の空白の有無）と既存条件の矛盾を判定する。
function moduleCompleteConflicts(query: {
  completeCategory?: string;
  excludeCompleteCategory?: string;
  fullCategory?: string;
  excludeFullCategory?: string;
  maxDescriptionLength?: number;
  minDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeCompleteCategory;
  const excludedFull = excluded?.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    query.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    (excludedFull?.includes("-plain-") || query.maxDescriptionLength === 0)
  )
    return true;
  if (!query.completeCategory) return false;
  const full = query.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = query.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    query.completeCategory === query.excludeCompleteCategory ||
    (query.fullCategory !== undefined && query.fullCategory !== full) ||
    query.excludeFullCategory === full ||
    moduleFullConflicts({ ...query, fullCategory: full }) ||
    (descriptionSpaced &&
      (full.includes("-plain-") || query.maxDescriptionLength === 0)) ||
    (!descriptionSpaced && (query.minDescriptionWords || 0) >= 2)
  );
}
function marketplaceCompleteConflicts(query: {
  completeCategory?: string;
  excludeCompleteCategory?: string;
  fullCategory?: string;
  excludeFullCategory?: string;
  maxDescriptionLength?: number;
  minDescriptionWords?: number;
  [key: string]: unknown;
}): boolean {
  const excluded = query.excludeCompleteCategory;
  const excludedFull = excluded?.replace(/-description-(spaced|compact)$/, "");
  if (
    excluded &&
    query.fullCategory === excludedFull &&
    excluded.endsWith("-description-compact") &&
    query.maxDescriptionLength === 0
  )
    return true;
  if (!query.completeCategory) return false;
  const full = query.completeCategory.replace(
    /-description-(spaced|compact)$/,
    "",
  );
  const descriptionSpaced = query.completeCategory.endsWith(
    "-description-spaced",
  );
  return (
    query.completeCategory === query.excludeCompleteCategory ||
    (query.fullCategory !== undefined && query.fullCategory !== full) ||
    query.excludeFullCategory === full ||
    marketplaceFullConflicts({ ...query, fullCategory: full }) ||
    (descriptionSpaced && query.maxDescriptionLength === 0) ||
    (!descriptionSpaced && (query.minDescriptionWords || 0) >= 2)
  );
}

// 🧩 モジュール一覧の絞り込み。q は空白区切りの複数語・"引用句"・
// -語の除外として解釈し、対象は match で選べる。category /
// excludeCategory は完全一致、ポート型・必須入力・ポート総数でも絞れる。
export const moduleCategoryQuery = z.enum([
  "input",
  "knowledge",
  "reasoning",
  "transform",
  "control",
  "output",
]);
export const moduleListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    category: moduleCategoryQuery.optional(),
    // 🚫 除外カテゴリ（このカテゴリを除く）。
    excludeCategory: moduleCategoryQuery.optional(),
    // 🔎 キーワードの対象。省略時はすべて（ポートを含む）。
    match: z
      .enum(["all", "name", "description", "id", "category", "port"])
      .optional(),
    // 🔌 入力か出力にこの型のポートを持つものだけ。
    portType: z.enum(["text", "json"]).optional(),
    // 🚫 除外ポート型（この型のポートを持つものを除く）。
    excludePortType: z.enum(["text", "json"]).optional(),
    // 📌 必須入力ポートの有無。
    hasRequiredInput: booleanQuery.optional(),
    // 🏷️ 版の完全一致と除外版。
    version: z.string().trim().min(1).max(64).optional(),
    excludeVersion: z.string().trim().min(1).max(64).optional(),
    // 🔌 入力／出力ポート型と除外。
    inputPortType: z.enum(["text", "json"]).optional(),
    excludeInputPortType: z.enum(["text", "json"]).optional(),
    outputPortType: z.enum(["text", "json"]).optional(),
    excludeOutputPortType: z.enum(["text", "json"]).optional(),
    // 🔢 必須入力ポート数と名前／説明文字数の範囲。
    minRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    minNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    // 🔢 ポート総数（入力＋出力）の範囲。
    minPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🔢 入力・出力ポート数の範囲。
    minInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxInputs: z.coerce.number().int().min(0).max(100).optional(),
    minOutputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOutputs: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 複合区分（必須入力の有無×JSON ポートの有無）と除外。
    profile: z
      .enum([
        "required-json",
        "required-text",
        "optional-json",
        "optional-text",
      ])
      .optional(),
    excludeProfile: z
      .enum([
        "required-json",
        "required-text",
        "optional-json",
        "optional-text",
      ])
      .optional(),
    // 🔢 ID・最長ポート名の文字数、任意入力・text／json ポート数の範囲。
    minIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    minLongestPortNameLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxLongestPortNameLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    minOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    minTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    minJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
    shape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    excludeShape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
    minTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    minTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    minLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 詳細区分（必須入力×JSON×text ポートの有無）とその除外。
    detailCategory: z
        .enum([
          "required-json-text",
          "required-json-notext",
          "required-nojson-text",
          "required-nojson-notext",
          "optional-json-text",
          "optional-json-notext",
          "optional-nojson-text",
          "optional-nojson-notext",
        ])
        .optional(),
    excludeDetailCategory: z
        .enum([
          "required-json-text",
          "required-json-notext",
          "required-nojson-text",
          "required-nojson-notext",
          "optional-json-text",
          "optional-json-notext",
          "optional-nojson-text",
          "optional-nojson-notext",
        ])
        .optional(),
    // 🔤 名前・説明・ID の合計／最長項目の文字数範囲（コードポイント数）。
    minTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 拡張区分（詳細区分×説明の有無）とその除外。
    extendedCategory: z
        .enum([
          "required-json-text-described",
          "required-json-text-plain",
          "required-json-notext-described",
          "required-json-notext-plain",
          "required-nojson-text-described",
          "required-nojson-text-plain",
          "required-nojson-notext-described",
          "required-nojson-notext-plain",
          "optional-json-text-described",
          "optional-json-text-plain",
          "optional-json-notext-described",
          "optional-json-notext-plain",
          "optional-nojson-text-described",
          "optional-nojson-text-plain",
          "optional-nojson-notext-described",
          "optional-nojson-notext-plain",
        ])
        .optional(),
    excludeExtendedCategory: z
        .enum([
          "required-json-text-described",
          "required-json-text-plain",
          "required-json-notext-described",
          "required-json-notext-plain",
          "required-nojson-text-described",
          "required-nojson-text-plain",
          "required-nojson-notext-described",
          "required-nojson-notext-plain",
          "optional-json-text-described",
          "optional-json-text-plain",
          "optional-json-notext-described",
          "optional-json-notext-plain",
          "optional-nojson-text-described",
          "optional-nojson-text-plain",
          "optional-nojson-notext-described",
          "optional-nojson-notext-plain",
        ])
        .optional(),
    // 🔢 IDの区分数（ドット区切り）とその除外。
    idSegments: z.coerce.number().int().min(1).max(10).optional(),
    excludeIdSegments: z.coerce.number().int().min(1).max(10).optional(),
    // 🔤 名前・説明・ID の最短項目の文字数範囲。
    minShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）とその除外。
    fullCategory: z
        .enum([
          "required-json-text-described-spaced",
          "required-json-text-described-compact",
          "required-json-text-plain-spaced",
          "required-json-text-plain-compact",
          "required-json-notext-described-spaced",
          "required-json-notext-described-compact",
          "required-json-notext-plain-spaced",
          "required-json-notext-plain-compact",
          "required-nojson-text-described-spaced",
          "required-nojson-text-described-compact",
          "required-nojson-text-plain-spaced",
          "required-nojson-text-plain-compact",
          "required-nojson-notext-described-spaced",
          "required-nojson-notext-described-compact",
          "required-nojson-notext-plain-spaced",
          "required-nojson-notext-plain-compact",
          "optional-json-text-described-spaced",
          "optional-json-text-described-compact",
          "optional-json-text-plain-spaced",
          "optional-json-text-plain-compact",
          "optional-json-notext-described-spaced",
          "optional-json-notext-described-compact",
          "optional-json-notext-plain-spaced",
          "optional-json-notext-plain-compact",
          "optional-nojson-text-described-spaced",
          "optional-nojson-text-described-compact",
          "optional-nojson-text-plain-spaced",
          "optional-nojson-text-plain-compact",
          "optional-nojson-notext-described-spaced",
          "optional-nojson-notext-described-compact",
          "optional-nojson-notext-plain-spaced",
          "optional-nojson-notext-plain-compact",
        ])
        .optional(),
    // 🚫 除外全区分。
    excludeFullCategory: z
        .enum([
          "required-json-text-described-spaced",
          "required-json-text-described-compact",
          "required-json-text-plain-spaced",
          "required-json-text-plain-compact",
          "required-json-notext-described-spaced",
          "required-json-notext-described-compact",
          "required-json-notext-plain-spaced",
          "required-json-notext-plain-compact",
          "required-nojson-text-described-spaced",
          "required-nojson-text-described-compact",
          "required-nojson-text-plain-spaced",
          "required-nojson-text-plain-compact",
          "required-nojson-notext-described-spaced",
          "required-nojson-notext-described-compact",
          "required-nojson-notext-plain-spaced",
          "required-nojson-notext-plain-compact",
          "optional-json-text-described-spaced",
          "optional-json-text-described-compact",
          "optional-json-text-plain-spaced",
          "optional-json-text-plain-compact",
          "optional-json-notext-described-spaced",
          "optional-json-notext-described-compact",
          "optional-json-notext-plain-spaced",
          "optional-json-notext-plain-compact",
          "optional-nojson-text-described-spaced",
          "optional-nojson-text-described-compact",
          "optional-nojson-text-plain-spaced",
          "optional-nojson-text-plain-compact",
          "optional-nojson-notext-described-spaced",
          "optional-nojson-notext-described-compact",
          "optional-nojson-notext-plain-spaced",
          "optional-nojson-notext-plain-compact",
        ])
        .optional(),
    // 🔢 IDの最初／最後の区分の文字数とその除外（日時記録が無い代替）。
    idFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    idLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 完全区分（全区分×説明の空白の有無）とその除外。
    completeCategory: z
        .enum([
          "required-json-text-described-spaced-description-spaced",
          "required-json-text-described-spaced-description-compact",
          "required-json-text-described-compact-description-spaced",
          "required-json-text-described-compact-description-compact",
          "required-json-text-plain-spaced-description-spaced",
          "required-json-text-plain-spaced-description-compact",
          "required-json-text-plain-compact-description-spaced",
          "required-json-text-plain-compact-description-compact",
          "required-json-notext-described-spaced-description-spaced",
          "required-json-notext-described-spaced-description-compact",
          "required-json-notext-described-compact-description-spaced",
          "required-json-notext-described-compact-description-compact",
          "required-json-notext-plain-spaced-description-spaced",
          "required-json-notext-plain-spaced-description-compact",
          "required-json-notext-plain-compact-description-spaced",
          "required-json-notext-plain-compact-description-compact",
          "required-nojson-text-described-spaced-description-spaced",
          "required-nojson-text-described-spaced-description-compact",
          "required-nojson-text-described-compact-description-spaced",
          "required-nojson-text-described-compact-description-compact",
          "required-nojson-text-plain-spaced-description-spaced",
          "required-nojson-text-plain-spaced-description-compact",
          "required-nojson-text-plain-compact-description-spaced",
          "required-nojson-text-plain-compact-description-compact",
          "required-nojson-notext-described-spaced-description-spaced",
          "required-nojson-notext-described-spaced-description-compact",
          "required-nojson-notext-described-compact-description-spaced",
          "required-nojson-notext-described-compact-description-compact",
          "required-nojson-notext-plain-spaced-description-spaced",
          "required-nojson-notext-plain-spaced-description-compact",
          "required-nojson-notext-plain-compact-description-spaced",
          "required-nojson-notext-plain-compact-description-compact",
          "optional-json-text-described-spaced-description-spaced",
          "optional-json-text-described-spaced-description-compact",
          "optional-json-text-described-compact-description-spaced",
          "optional-json-text-described-compact-description-compact",
          "optional-json-text-plain-spaced-description-spaced",
          "optional-json-text-plain-spaced-description-compact",
          "optional-json-text-plain-compact-description-spaced",
          "optional-json-text-plain-compact-description-compact",
          "optional-json-notext-described-spaced-description-spaced",
          "optional-json-notext-described-spaced-description-compact",
          "optional-json-notext-described-compact-description-spaced",
          "optional-json-notext-described-compact-description-compact",
          "optional-json-notext-plain-spaced-description-spaced",
          "optional-json-notext-plain-spaced-description-compact",
          "optional-json-notext-plain-compact-description-spaced",
          "optional-json-notext-plain-compact-description-compact",
          "optional-nojson-text-described-spaced-description-spaced",
          "optional-nojson-text-described-spaced-description-compact",
          "optional-nojson-text-described-compact-description-spaced",
          "optional-nojson-text-described-compact-description-compact",
          "optional-nojson-text-plain-spaced-description-spaced",
          "optional-nojson-text-plain-spaced-description-compact",
          "optional-nojson-text-plain-compact-description-spaced",
          "optional-nojson-text-plain-compact-description-compact",
          "optional-nojson-notext-described-spaced-description-spaced",
          "optional-nojson-notext-described-spaced-description-compact",
          "optional-nojson-notext-described-compact-description-spaced",
          "optional-nojson-notext-described-compact-description-compact",
          "optional-nojson-notext-plain-spaced-description-spaced",
          "optional-nojson-notext-plain-spaced-description-compact",
          "optional-nojson-notext-plain-compact-description-spaced",
          "optional-nojson-notext-plain-compact-description-compact",
        ])
        .optional(),
    // 🚫 除外完全区分。
    excludeCompleteCategory: z
        .enum([
          "required-json-text-described-spaced-description-spaced",
          "required-json-text-described-spaced-description-compact",
          "required-json-text-described-compact-description-spaced",
          "required-json-text-described-compact-description-compact",
          "required-json-text-plain-spaced-description-spaced",
          "required-json-text-plain-spaced-description-compact",
          "required-json-text-plain-compact-description-spaced",
          "required-json-text-plain-compact-description-compact",
          "required-json-notext-described-spaced-description-spaced",
          "required-json-notext-described-spaced-description-compact",
          "required-json-notext-described-compact-description-spaced",
          "required-json-notext-described-compact-description-compact",
          "required-json-notext-plain-spaced-description-spaced",
          "required-json-notext-plain-spaced-description-compact",
          "required-json-notext-plain-compact-description-spaced",
          "required-json-notext-plain-compact-description-compact",
          "required-nojson-text-described-spaced-description-spaced",
          "required-nojson-text-described-spaced-description-compact",
          "required-nojson-text-described-compact-description-spaced",
          "required-nojson-text-described-compact-description-compact",
          "required-nojson-text-plain-spaced-description-spaced",
          "required-nojson-text-plain-spaced-description-compact",
          "required-nojson-text-plain-compact-description-spaced",
          "required-nojson-text-plain-compact-description-compact",
          "required-nojson-notext-described-spaced-description-spaced",
          "required-nojson-notext-described-spaced-description-compact",
          "required-nojson-notext-described-compact-description-spaced",
          "required-nojson-notext-described-compact-description-compact",
          "required-nojson-notext-plain-spaced-description-spaced",
          "required-nojson-notext-plain-spaced-description-compact",
          "required-nojson-notext-plain-compact-description-spaced",
          "required-nojson-notext-plain-compact-description-compact",
          "optional-json-text-described-spaced-description-spaced",
          "optional-json-text-described-spaced-description-compact",
          "optional-json-text-described-compact-description-spaced",
          "optional-json-text-described-compact-description-compact",
          "optional-json-text-plain-spaced-description-spaced",
          "optional-json-text-plain-spaced-description-compact",
          "optional-json-text-plain-compact-description-spaced",
          "optional-json-text-plain-compact-description-compact",
          "optional-json-notext-described-spaced-description-spaced",
          "optional-json-notext-described-spaced-description-compact",
          "optional-json-notext-described-compact-description-spaced",
          "optional-json-notext-described-compact-description-compact",
          "optional-json-notext-plain-spaced-description-spaced",
          "optional-json-notext-plain-spaced-description-compact",
          "optional-json-notext-plain-compact-description-spaced",
          "optional-json-notext-plain-compact-description-compact",
          "optional-nojson-text-described-spaced-description-spaced",
          "optional-nojson-text-described-spaced-description-compact",
          "optional-nojson-text-described-compact-description-spaced",
          "optional-nojson-text-described-compact-description-compact",
          "optional-nojson-text-plain-spaced-description-spaced",
          "optional-nojson-text-plain-spaced-description-compact",
          "optional-nojson-text-plain-compact-description-spaced",
          "optional-nojson-text-plain-compact-description-compact",
          "optional-nojson-notext-described-spaced-description-spaced",
          "optional-nojson-notext-described-spaced-description-compact",
          "optional-nojson-notext-described-compact-description-spaced",
          "optional-nojson-notext-described-compact-description-compact",
          "optional-nojson-notext-plain-spaced-description-spaced",
          "optional-nojson-notext-plain-spaced-description-compact",
          "optional-nojson-notext-plain-compact-description-spaced",
          "optional-nojson-notext-plain-compact-description-compact",
        ])
        .optional(),
    // 🔢 カテゴリ・版の文字数とその除外（日時記録が無い代替）。
    categoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeCategoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    versionLength: z.coerce.number().int().min(0).max(10000).optional(),
    excludeVersionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明・ID の中央値項目の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明の単語数の範囲。
    minNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    // ↕️ 並び順。省略時はレジストリ登録順。
    sort: z
      .enum([
        "registry",
        "relevance",
        "name-asc",
        "name-desc",
        "category",
        "id-asc",
        "id-desc",
        "ports-asc",
        "ports-desc",
        "inputs-asc",
        "inputs-desc",
        "outputs-asc",
        "outputs-desc",
        "category-desc",
        "version-asc",
        "version-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "required-inputs-asc",
        "required-inputs-desc",
        "required-first",
        "optional-first",
        "profile",
        "profile-desc",
        "id-length-asc",
        "id-length-desc",
        "longest-port-name-asc",
        "longest-port-name-desc",
        "optional-inputs-asc",
        "optional-inputs-desc",
        "text-ports-asc",
        "text-ports-desc",
        "json-ports-asc",
        "json-ports-desc",
        "shape",
        "shape-desc",
        "total-port-name-asc",
        "total-port-name-desc",
        "total-port-description-asc",
        "total-port-description-desc",
        "longest-port-description-asc",
        "longest-port-description-desc",
        "detail-category",
        "detail-category-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "id-segments-asc",
        "id-segments-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "id-first-segment-length-asc",
        "id-first-segment-length-desc",
        "id-last-segment-length-asc",
        "id-last-segment-length-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "category-length-asc",
        "category-length-desc",
        "version-length-asc",
        "version-length-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
  })
  .strict()
  // ⚠️ 逆転した範囲と、条件と除外の重なりは矛盾として弾く。
  .refine(
    (query) =>
      (query.minPorts === undefined ||
        query.maxPorts === undefined ||
        query.minPorts <= query.maxPorts) &&
      (query.minInputs === undefined ||
        query.maxInputs === undefined ||
        query.minInputs <= query.maxInputs) &&
      (query.minOutputs === undefined ||
        query.maxOutputs === undefined ||
        query.minOutputs <= query.maxOutputs) &&
      (query.minRequiredInputs === undefined ||
        query.maxRequiredInputs === undefined ||
        query.minRequiredInputs <= query.maxRequiredInputs) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minDescriptionLength === undefined ||
        query.maxDescriptionLength === undefined ||
        query.minDescriptionLength <= query.maxDescriptionLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minLongestPortNameLength === undefined ||
        query.maxLongestPortNameLength === undefined ||
        query.minLongestPortNameLength <=
          query.maxLongestPortNameLength) &&
      (query.minOptionalInputs === undefined ||
        query.maxOptionalInputs === undefined ||
        query.minOptionalInputs <= query.maxOptionalInputs) &&
      (query.minTextPorts === undefined ||
        query.maxTextPorts === undefined ||
        query.minTextPorts <= query.maxTextPorts) &&
      (query.minJsonPorts === undefined ||
        query.maxJsonPorts === undefined ||
        query.minJsonPorts <= query.maxJsonPorts) &&
      (query.minTotalPortNameLength === undefined ||
        query.maxTotalPortNameLength === undefined ||
        query.minTotalPortNameLength <= query.maxTotalPortNameLength) &&
      (query.minTotalPortDescriptionLength === undefined ||
        query.maxTotalPortDescriptionLength === undefined ||
        query.minTotalPortDescriptionLength <=
          query.maxTotalPortDescriptionLength) &&
      (query.minLongestPortDescriptionLength === undefined ||
        query.maxLongestPortDescriptionLength === undefined ||
        query.minLongestPortDescriptionLength <=
          query.maxLongestPortDescriptionLength),
    { message: "port count ranges must not be reversed" },
  )
  .refine(
    (query) =>
      !(
        (query.category &&
          query.excludeCategory &&
          query.category === query.excludeCategory) ||
        (query.portType &&
          query.excludePortType &&
          query.portType === query.excludePortType) ||
        (query.version &&
          query.excludeVersion &&
          query.version === query.excludeVersion) ||
        (query.inputPortType &&
          query.excludeInputPortType &&
          query.inputPortType === query.excludeInputPortType) ||
        (query.outputPortType &&
          query.excludeOutputPortType &&
          query.outputPortType === query.excludeOutputPortType) ||
        (query.hasRequiredInput === false &&
          (query.minRequiredInputs || 0) > 0) ||
        (query.hasRequiredInput === true && query.maxRequiredInputs === 0) ||
        (query.profile !== undefined &&
          query.profile === query.excludeProfile) ||
        (query.profile?.startsWith("required-") &&
          query.hasRequiredInput === false) ||
        (query.profile?.startsWith("optional-") &&
          query.hasRequiredInput === true) ||
        (query.profile?.endsWith("-json") &&
          (query.excludePortType === "json" || query.maxJsonPorts === 0)) ||
        (query.profile?.endsWith("-text") &&
          (query.portType === "json" || (query.minJsonPorts || 0) > 0)) ||
        moduleDetailConflicts(query) ||
        moduleExtendedConflicts(query) ||
        moduleFullConflicts(query) ||
        moduleCompleteConflicts(query) ||
        categoryVersionLengthConflicts(query) ||
        medianLengthConflicts(query) ||
        wordCountConflicts(query) ||
        idSegmentsConflicts(query) ||
        idSegmentLengthConflicts(query) ||
        shortestLengthConflicts(query) ||
        lengthSpreadConflicts(query) ||
        totalLongestLengthConflicts(query) ||
        (query.portType === "text" && query.maxTextPorts === 0) ||
        (query.portType === "json" && query.maxJsonPorts === 0) ||
        (query.excludePortType === "text" &&
          (query.minTextPorts || 0) > 0) ||
        (query.excludePortType === "json" &&
          (query.minJsonPorts || 0) > 0) ||
        (query.minOptionalInputs !== undefined &&
          query.maxInputs !== undefined &&
          query.minOptionalInputs > query.maxInputs) ||
        (query.shape !== undefined && query.shape === query.excludeShape) ||
        shapeConflicts(query) ||
        (query.maxPorts === 0 &&
          ((query.minTotalPortNameLength || 0) > 0 ||
            (query.minTotalPortDescriptionLength || 0) > 0 ||
            (query.minLongestPortDescriptionLength || 0) > 0)) ||
        (query.minLongestPortDescriptionLength !== undefined &&
          query.maxTotalPortDescriptionLength !== undefined &&
          query.minLongestPortDescriptionLength >
            query.maxTotalPortDescriptionLength) ||
        ("minLongestPortNameLength" in query &&
          typeof query.minLongestPortNameLength === "number" &&
          query.maxTotalPortNameLength !== undefined &&
          query.minLongestPortNameLength > query.maxTotalPortNameLength)
      ),
    { message: "filter and exclusion overlap" },
  );

// 🏪 マーケットプレイス一覧の絞り込み。q は空白区切りの複数語・
// "引用句"・-語の除外として解釈し、対象は match で選べる。
// tag / excludeTag は完全一致（複数指定はすべて含む／いずれかを含むと除く）。
export const marketplaceListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    category: moduleCategoryQuery.optional(),
    // 🚫 除外カテゴリ（このカテゴリを除く）。
    excludeCategory: moduleCategoryQuery.optional(),
    tag: recipeTagQuery.optional(),
    // 🚫 除外タグ（いずれかを含む項目を除く）。
    excludeTag: recipeTagQuery.optional(),
    // 📦 出所（同梱／外部）。
    source: z.enum(["bundled", "external"]).optional(),
    // ✅ レシピへ追加できる項目だけか、メタデータのみだけか。
    available: booleanQuery.optional(),
    // 🔎 キーワードの対象。省略時はすべて（作者・ライセンス等を含む）。
    match: z
      .enum(["all", "name", "description", "id", "category", "tag", "author"])
      .optional(),
    // ✍️ 作者の完全一致。
    author: z.string().trim().min(1).max(120).optional(),
    // 🚫 除外作者（この作者を除く）。
    excludeAuthor: z.string().trim().min(1).max(120).optional(),
    // 📜 ライセンスの完全一致と除外ライセンス。
    license: z.string().trim().min(1).max(64).optional(),
    excludeLicense: z.string().trim().min(1).max(64).optional(),
    // 🏷️ タグの有無。
    hasTags: booleanQuery.optional(),
    // 🏷️ 版の完全一致と除外版。
    version: z.string().trim().min(1).max(64).optional(),
    excludeVersion: z.string().trim().min(1).max(64).optional(),
    // 🚫 除外出所。
    excludeSource: z.enum(["bundled", "external"]).optional(),
    // 🔗 対応モジュールへの対応付けの有無。
    hasModuleId: booleanQuery.optional(),
    // 📌 必須入力ポートの有無。
    hasRequiredInput: booleanQuery.optional(),
    // 🔢 入力／出力・必須入力ポート数と名前／説明文字数の範囲。
    minInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxInputs: z.coerce.number().int().min(0).max(100).optional(),
    minOutputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOutputs: z.coerce.number().int().min(0).max(100).optional(),
    minRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxRequiredInputs: z.coerce.number().int().min(0).max(100).optional(),
    minNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxDescriptionLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    // 🔢 タグ数とポート総数の範囲。
    minTags: z.coerce.number().int().min(0).max(100).optional(),
    maxTags: z.coerce.number().int().min(0).max(100).optional(),
    minPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 複合区分（出所×追加可否）と除外。
    profile: z
      .enum([
        "bundled-available",
        "bundled-unavailable",
        "external-available",
        "external-unavailable",
      ])
      .optional(),
    excludeProfile: z
      .enum([
        "bundled-available",
        "bundled-unavailable",
        "external-available",
        "external-unavailable",
      ])
      .optional(),
    // 🔢 ID・作者・最長タグの文字数、任意入力・text／json ポート数の範囲。
    minIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(10000).optional(),
    minAuthorLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxAuthorLength: z.coerce.number().int().min(0).max(10000).optional(),
    minLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    maxLongestTagLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional(),
    minOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    maxOptionalInputs: z.coerce.number().int().min(0).max(100).optional(),
    minTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxTextPorts: z.coerce.number().int().min(0).max(100).optional(),
    minJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    maxJsonPorts: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
    shape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    excludeShape: z
      .enum([
        "multi-multi",
        "multi-single",
        "multi-none",
        "single-multi",
        "single-single",
        "single-none",
        "none-multi",
        "none-single",
        "none-none",
      ])
      .optional(),
    // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
    minTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortNameLength: z.coerce.number().int().min(0).max(100000).optional(),
    minTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotalPortDescriptionLength: z.coerce.number().int().min(0).max(100000).optional(),
    minLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestPortDescriptionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 詳細区分（出所×追加可否×タグの有無）とその除外。
    detailCategory: z
        .enum([
          "bundled-available-tagged",
          "bundled-available-untagged",
          "bundled-unavailable-tagged",
          "bundled-unavailable-untagged",
          "external-available-tagged",
          "external-available-untagged",
          "external-unavailable-tagged",
          "external-unavailable-untagged",
        ])
        .optional(),
    excludeDetailCategory: z
        .enum([
          "bundled-available-tagged",
          "bundled-available-untagged",
          "bundled-unavailable-tagged",
          "bundled-unavailable-untagged",
          "external-available-tagged",
          "external-available-untagged",
          "external-unavailable-tagged",
          "external-unavailable-untagged",
        ])
        .optional(),
    // 🔤 名前・説明・ID の合計／最長項目の文字数範囲（コードポイント数）。
    minTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(30000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 拡張区分（詳細区分×対応付けの有無）とその除外。
    extendedCategory: z
        .enum([
          "bundled-available-tagged-linked",
          "bundled-available-tagged-unlinked",
          "bundled-available-untagged-linked",
          "bundled-available-untagged-unlinked",
          "bundled-unavailable-tagged-linked",
          "bundled-unavailable-tagged-unlinked",
          "bundled-unavailable-untagged-linked",
          "bundled-unavailable-untagged-unlinked",
          "external-available-tagged-linked",
          "external-available-tagged-unlinked",
          "external-available-untagged-linked",
          "external-available-untagged-unlinked",
          "external-unavailable-tagged-linked",
          "external-unavailable-tagged-unlinked",
          "external-unavailable-untagged-linked",
          "external-unavailable-untagged-unlinked",
        ])
        .optional(),
    excludeExtendedCategory: z
        .enum([
          "bundled-available-tagged-linked",
          "bundled-available-tagged-unlinked",
          "bundled-available-untagged-linked",
          "bundled-available-untagged-unlinked",
          "bundled-unavailable-tagged-linked",
          "bundled-unavailable-tagged-unlinked",
          "bundled-unavailable-untagged-linked",
          "bundled-unavailable-untagged-unlinked",
          "external-available-tagged-linked",
          "external-available-tagged-unlinked",
          "external-available-untagged-linked",
          "external-available-untagged-unlinked",
          "external-unavailable-tagged-linked",
          "external-unavailable-tagged-unlinked",
          "external-unavailable-untagged-linked",
          "external-unavailable-untagged-unlinked",
        ])
        .optional(),
    // 🔢 IDの区分数（ドット区切り）とその除外。
    idSegments: z.coerce.number().int().min(1).max(10).optional(),
    excludeIdSegments: z.coerce.number().int().min(1).max(10).optional(),
    // 🔤 名前・説明・ID の最短項目の文字数範囲。
    minShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）とその除外。
    fullCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced",
          "bundled-available-tagged-linked-compact",
          "bundled-available-tagged-unlinked-spaced",
          "bundled-available-tagged-unlinked-compact",
          "bundled-available-untagged-linked-spaced",
          "bundled-available-untagged-linked-compact",
          "bundled-available-untagged-unlinked-spaced",
          "bundled-available-untagged-unlinked-compact",
          "bundled-unavailable-tagged-linked-spaced",
          "bundled-unavailable-tagged-linked-compact",
          "bundled-unavailable-tagged-unlinked-spaced",
          "bundled-unavailable-tagged-unlinked-compact",
          "bundled-unavailable-untagged-linked-spaced",
          "bundled-unavailable-untagged-linked-compact",
          "bundled-unavailable-untagged-unlinked-spaced",
          "bundled-unavailable-untagged-unlinked-compact",
          "external-available-tagged-linked-spaced",
          "external-available-tagged-linked-compact",
          "external-available-tagged-unlinked-spaced",
          "external-available-tagged-unlinked-compact",
          "external-available-untagged-linked-spaced",
          "external-available-untagged-linked-compact",
          "external-available-untagged-unlinked-spaced",
          "external-available-untagged-unlinked-compact",
          "external-unavailable-tagged-linked-spaced",
          "external-unavailable-tagged-linked-compact",
          "external-unavailable-tagged-unlinked-spaced",
          "external-unavailable-tagged-unlinked-compact",
          "external-unavailable-untagged-linked-spaced",
          "external-unavailable-untagged-linked-compact",
          "external-unavailable-untagged-unlinked-spaced",
          "external-unavailable-untagged-unlinked-compact",
        ])
        .optional(),
    // 🚫 除外全区分。
    excludeFullCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced",
          "bundled-available-tagged-linked-compact",
          "bundled-available-tagged-unlinked-spaced",
          "bundled-available-tagged-unlinked-compact",
          "bundled-available-untagged-linked-spaced",
          "bundled-available-untagged-linked-compact",
          "bundled-available-untagged-unlinked-spaced",
          "bundled-available-untagged-unlinked-compact",
          "bundled-unavailable-tagged-linked-spaced",
          "bundled-unavailable-tagged-linked-compact",
          "bundled-unavailable-tagged-unlinked-spaced",
          "bundled-unavailable-tagged-unlinked-compact",
          "bundled-unavailable-untagged-linked-spaced",
          "bundled-unavailable-untagged-linked-compact",
          "bundled-unavailable-untagged-unlinked-spaced",
          "bundled-unavailable-untagged-unlinked-compact",
          "external-available-tagged-linked-spaced",
          "external-available-tagged-linked-compact",
          "external-available-tagged-unlinked-spaced",
          "external-available-tagged-unlinked-compact",
          "external-available-untagged-linked-spaced",
          "external-available-untagged-linked-compact",
          "external-available-untagged-unlinked-spaced",
          "external-available-untagged-unlinked-compact",
          "external-unavailable-tagged-linked-spaced",
          "external-unavailable-tagged-linked-compact",
          "external-unavailable-tagged-unlinked-spaced",
          "external-unavailable-tagged-unlinked-compact",
          "external-unavailable-untagged-linked-spaced",
          "external-unavailable-untagged-linked-compact",
          "external-unavailable-untagged-unlinked-spaced",
          "external-unavailable-untagged-unlinked-compact",
        ])
        .optional(),
    // 🔢 IDの最初／最後の区分の文字数とその除外（日時記録が無い代替）。
    idFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdFirstSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    idLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeIdLastSegmentLength: z.coerce.number().int().min(1).max(10000).optional(),
    // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(10000).optional(),
    // 🧩 完全区分（全区分×説明の空白の有無）とその除外。
    completeCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced-description-spaced",
          "bundled-available-tagged-linked-spaced-description-compact",
          "bundled-available-tagged-linked-compact-description-spaced",
          "bundled-available-tagged-linked-compact-description-compact",
          "bundled-available-tagged-unlinked-spaced-description-spaced",
          "bundled-available-tagged-unlinked-spaced-description-compact",
          "bundled-available-tagged-unlinked-compact-description-spaced",
          "bundled-available-tagged-unlinked-compact-description-compact",
          "bundled-available-untagged-linked-spaced-description-spaced",
          "bundled-available-untagged-linked-spaced-description-compact",
          "bundled-available-untagged-linked-compact-description-spaced",
          "bundled-available-untagged-linked-compact-description-compact",
          "bundled-available-untagged-unlinked-spaced-description-spaced",
          "bundled-available-untagged-unlinked-spaced-description-compact",
          "bundled-available-untagged-unlinked-compact-description-spaced",
          "bundled-available-untagged-unlinked-compact-description-compact",
          "bundled-unavailable-tagged-linked-spaced-description-spaced",
          "bundled-unavailable-tagged-linked-spaced-description-compact",
          "bundled-unavailable-tagged-linked-compact-description-spaced",
          "bundled-unavailable-tagged-linked-compact-description-compact",
          "bundled-unavailable-tagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-tagged-unlinked-spaced-description-compact",
          "bundled-unavailable-tagged-unlinked-compact-description-spaced",
          "bundled-unavailable-tagged-unlinked-compact-description-compact",
          "bundled-unavailable-untagged-linked-spaced-description-spaced",
          "bundled-unavailable-untagged-linked-spaced-description-compact",
          "bundled-unavailable-untagged-linked-compact-description-spaced",
          "bundled-unavailable-untagged-linked-compact-description-compact",
          "bundled-unavailable-untagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-untagged-unlinked-spaced-description-compact",
          "bundled-unavailable-untagged-unlinked-compact-description-spaced",
          "bundled-unavailable-untagged-unlinked-compact-description-compact",
          "external-available-tagged-linked-spaced-description-spaced",
          "external-available-tagged-linked-spaced-description-compact",
          "external-available-tagged-linked-compact-description-spaced",
          "external-available-tagged-linked-compact-description-compact",
          "external-available-tagged-unlinked-spaced-description-spaced",
          "external-available-tagged-unlinked-spaced-description-compact",
          "external-available-tagged-unlinked-compact-description-spaced",
          "external-available-tagged-unlinked-compact-description-compact",
          "external-available-untagged-linked-spaced-description-spaced",
          "external-available-untagged-linked-spaced-description-compact",
          "external-available-untagged-linked-compact-description-spaced",
          "external-available-untagged-linked-compact-description-compact",
          "external-available-untagged-unlinked-spaced-description-spaced",
          "external-available-untagged-unlinked-spaced-description-compact",
          "external-available-untagged-unlinked-compact-description-spaced",
          "external-available-untagged-unlinked-compact-description-compact",
          "external-unavailable-tagged-linked-spaced-description-spaced",
          "external-unavailable-tagged-linked-spaced-description-compact",
          "external-unavailable-tagged-linked-compact-description-spaced",
          "external-unavailable-tagged-linked-compact-description-compact",
          "external-unavailable-tagged-unlinked-spaced-description-spaced",
          "external-unavailable-tagged-unlinked-spaced-description-compact",
          "external-unavailable-tagged-unlinked-compact-description-spaced",
          "external-unavailable-tagged-unlinked-compact-description-compact",
          "external-unavailable-untagged-linked-spaced-description-spaced",
          "external-unavailable-untagged-linked-spaced-description-compact",
          "external-unavailable-untagged-linked-compact-description-spaced",
          "external-unavailable-untagged-linked-compact-description-compact",
          "external-unavailable-untagged-unlinked-spaced-description-spaced",
          "external-unavailable-untagged-unlinked-spaced-description-compact",
          "external-unavailable-untagged-unlinked-compact-description-spaced",
          "external-unavailable-untagged-unlinked-compact-description-compact",
        ])
        .optional(),
    // 🚫 除外完全区分。
    excludeCompleteCategory: z
        .enum([
          "bundled-available-tagged-linked-spaced-description-spaced",
          "bundled-available-tagged-linked-spaced-description-compact",
          "bundled-available-tagged-linked-compact-description-spaced",
          "bundled-available-tagged-linked-compact-description-compact",
          "bundled-available-tagged-unlinked-spaced-description-spaced",
          "bundled-available-tagged-unlinked-spaced-description-compact",
          "bundled-available-tagged-unlinked-compact-description-spaced",
          "bundled-available-tagged-unlinked-compact-description-compact",
          "bundled-available-untagged-linked-spaced-description-spaced",
          "bundled-available-untagged-linked-spaced-description-compact",
          "bundled-available-untagged-linked-compact-description-spaced",
          "bundled-available-untagged-linked-compact-description-compact",
          "bundled-available-untagged-unlinked-spaced-description-spaced",
          "bundled-available-untagged-unlinked-spaced-description-compact",
          "bundled-available-untagged-unlinked-compact-description-spaced",
          "bundled-available-untagged-unlinked-compact-description-compact",
          "bundled-unavailable-tagged-linked-spaced-description-spaced",
          "bundled-unavailable-tagged-linked-spaced-description-compact",
          "bundled-unavailable-tagged-linked-compact-description-spaced",
          "bundled-unavailable-tagged-linked-compact-description-compact",
          "bundled-unavailable-tagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-tagged-unlinked-spaced-description-compact",
          "bundled-unavailable-tagged-unlinked-compact-description-spaced",
          "bundled-unavailable-tagged-unlinked-compact-description-compact",
          "bundled-unavailable-untagged-linked-spaced-description-spaced",
          "bundled-unavailable-untagged-linked-spaced-description-compact",
          "bundled-unavailable-untagged-linked-compact-description-spaced",
          "bundled-unavailable-untagged-linked-compact-description-compact",
          "bundled-unavailable-untagged-unlinked-spaced-description-spaced",
          "bundled-unavailable-untagged-unlinked-spaced-description-compact",
          "bundled-unavailable-untagged-unlinked-compact-description-spaced",
          "bundled-unavailable-untagged-unlinked-compact-description-compact",
          "external-available-tagged-linked-spaced-description-spaced",
          "external-available-tagged-linked-spaced-description-compact",
          "external-available-tagged-linked-compact-description-spaced",
          "external-available-tagged-linked-compact-description-compact",
          "external-available-tagged-unlinked-spaced-description-spaced",
          "external-available-tagged-unlinked-spaced-description-compact",
          "external-available-tagged-unlinked-compact-description-spaced",
          "external-available-tagged-unlinked-compact-description-compact",
          "external-available-untagged-linked-spaced-description-spaced",
          "external-available-untagged-linked-spaced-description-compact",
          "external-available-untagged-linked-compact-description-spaced",
          "external-available-untagged-linked-compact-description-compact",
          "external-available-untagged-unlinked-spaced-description-spaced",
          "external-available-untagged-unlinked-spaced-description-compact",
          "external-available-untagged-unlinked-compact-description-spaced",
          "external-available-untagged-unlinked-compact-description-compact",
          "external-unavailable-tagged-linked-spaced-description-spaced",
          "external-unavailable-tagged-linked-spaced-description-compact",
          "external-unavailable-tagged-linked-compact-description-spaced",
          "external-unavailable-tagged-linked-compact-description-compact",
          "external-unavailable-tagged-unlinked-spaced-description-spaced",
          "external-unavailable-tagged-unlinked-spaced-description-compact",
          "external-unavailable-tagged-unlinked-compact-description-spaced",
          "external-unavailable-tagged-unlinked-compact-description-compact",
          "external-unavailable-untagged-linked-spaced-description-spaced",
          "external-unavailable-untagged-linked-spaced-description-compact",
          "external-unavailable-untagged-linked-compact-description-spaced",
          "external-unavailable-untagged-linked-compact-description-compact",
          "external-unavailable-untagged-unlinked-spaced-description-spaced",
          "external-unavailable-untagged-unlinked-spaced-description-compact",
          "external-unavailable-untagged-unlinked-compact-description-spaced",
          "external-unavailable-untagged-unlinked-compact-description-compact",
        ])
        .optional(),
    // 🔢 カテゴリ・版の文字数とその除外（日時記録が無い代替）。
    categoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    excludeCategoryLength: z.coerce.number().int().min(1).max(10000).optional(),
    versionLength: z.coerce.number().int().min(0).max(10000).optional(),
    excludeVersionLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明・ID の中央値項目の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(10000).optional(),
    // 🔤 名前・説明の単語数の範囲。
    minNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(10000).optional(),
    minDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    maxDescriptionWords: z.coerce.number().int().min(0).max(10000).optional(),
    sort: z
      .enum([
        "catalog",
        "relevance",
        "name-asc",
        "name-desc",
        "category",
        "id-asc",
        "id-desc",
        "author-asc",
        "author-desc",
        "tags-asc",
        "tags-desc",
        "ports-asc",
        "ports-desc",
        "category-desc",
        "license-asc",
        "license-desc",
        "version-asc",
        "version-desc",
        "inputs-asc",
        "inputs-desc",
        "outputs-asc",
        "outputs-desc",
        "name-length-asc",
        "name-length-desc",
        "description-length-asc",
        "description-length-desc",
        "required-inputs-asc",
        "required-inputs-desc",
        "available-first",
        "unavailable-first",
        "bundled-first",
        "external-first",
        "linked-first",
        "unlinked-first",
        "profile",
        "profile-desc",
        "id-length-asc",
        "id-length-desc",
        "author-length-asc",
        "author-length-desc",
        "longest-tag-asc",
        "longest-tag-desc",
        "optional-inputs-asc",
        "optional-inputs-desc",
        "text-ports-asc",
        "text-ports-desc",
        "json-ports-asc",
        "json-ports-desc",
        "shape",
        "shape-desc",
        "total-port-name-asc",
        "total-port-name-desc",
        "total-port-description-asc",
        "total-port-description-desc",
        "longest-port-description-asc",
        "longest-port-description-desc",
        "detail-category",
        "detail-category-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "id-segments-asc",
        "id-segments-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "id-first-segment-length-asc",
        "id-first-segment-length-desc",
        "id-last-segment-length-asc",
        "id-last-segment-length-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "category-length-asc",
        "category-length-desc",
        "version-length-asc",
        "version-length-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "description-words-asc",
        "description-words-desc",
      ])
      .optional(),
  })
  .strict()
  // ⚠️ 逆転した範囲と、条件と除外の重なりは矛盾として弾く。
  .refine(
    (query) =>
      (query.minTags === undefined ||
        query.maxTags === undefined ||
        query.minTags <= query.maxTags) &&
      (query.minPorts === undefined ||
        query.maxPorts === undefined ||
        query.minPorts <= query.maxPorts) &&
      (query.minInputs === undefined ||
        query.maxInputs === undefined ||
        query.minInputs <= query.maxInputs) &&
      (query.minOutputs === undefined ||
        query.maxOutputs === undefined ||
        query.minOutputs <= query.maxOutputs) &&
      (query.minRequiredInputs === undefined ||
        query.maxRequiredInputs === undefined ||
        query.minRequiredInputs <= query.maxRequiredInputs) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minDescriptionLength === undefined ||
        query.maxDescriptionLength === undefined ||
        query.minDescriptionLength <= query.maxDescriptionLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minAuthorLength === undefined ||
        query.maxAuthorLength === undefined ||
        query.minAuthorLength <= query.maxAuthorLength) &&
      (query.minLongestTagLength === undefined ||
        query.maxLongestTagLength === undefined ||
        query.minLongestTagLength <= query.maxLongestTagLength) &&
      (query.minOptionalInputs === undefined ||
        query.maxOptionalInputs === undefined ||
        query.minOptionalInputs <= query.maxOptionalInputs) &&
      (query.minTextPorts === undefined ||
        query.maxTextPorts === undefined ||
        query.minTextPorts <= query.maxTextPorts) &&
      (query.minJsonPorts === undefined ||
        query.maxJsonPorts === undefined ||
        query.minJsonPorts <= query.maxJsonPorts) &&
      (query.minTotalPortNameLength === undefined ||
        query.maxTotalPortNameLength === undefined ||
        query.minTotalPortNameLength <= query.maxTotalPortNameLength) &&
      (query.minTotalPortDescriptionLength === undefined ||
        query.maxTotalPortDescriptionLength === undefined ||
        query.minTotalPortDescriptionLength <=
          query.maxTotalPortDescriptionLength) &&
      (query.minLongestPortDescriptionLength === undefined ||
        query.maxLongestPortDescriptionLength === undefined ||
        query.minLongestPortDescriptionLength <=
          query.maxLongestPortDescriptionLength),
    { message: "count ranges must not be reversed" },
  )
  .refine(
    (query) =>
      !(
        (query.category &&
          query.excludeCategory &&
          query.category === query.excludeCategory) ||
        (query.author &&
          query.excludeAuthor &&
          query.author === query.excludeAuthor) ||
        (query.license &&
          query.excludeLicense &&
          query.license === query.excludeLicense) ||
        (query.tag || []).some((tag) =>
          (query.excludeTag || []).some(
            (excluded) => excluded.toLowerCase() === tag.toLowerCase(),
          ),
        ) ||
        (query.hasTags === false &&
          ((query.tag || []).length > 0 || (query.minTags || 0) > 0)) ||
        (query.hasTags === true && query.maxTags === 0) ||
        (query.version &&
          query.excludeVersion &&
          query.version === query.excludeVersion) ||
        (query.source &&
          query.excludeSource &&
          query.source === query.excludeSource) ||
        (query.hasRequiredInput === false &&
          (query.minRequiredInputs || 0) > 0) ||
        (query.hasRequiredInput === true && query.maxRequiredInputs === 0) ||
        (query.profile !== undefined &&
          query.profile === query.excludeProfile) ||
        (query.profile?.startsWith("bundled-") &&
          (query.source === "external" ||
            query.excludeSource === "bundled")) ||
        (query.profile?.startsWith("external-") &&
          (query.source === "bundled" ||
            query.excludeSource === "external")) ||
        (query.profile?.endsWith("-available") &&
          !query.profile.endsWith("-unavailable") &&
          query.available === false) ||
        (query.profile?.endsWith("-unavailable") &&
          query.available === true) ||
        marketplaceDetailConflicts(query) ||
        marketplaceExtendedConflicts(query) ||
        marketplaceFullConflicts(query) ||
        marketplaceCompleteConflicts(query) ||
        categoryVersionLengthConflicts(query) ||
        medianLengthConflicts(query) ||
        wordCountConflicts(query) ||
        idSegmentsConflicts(query) ||
        idSegmentLengthConflicts(query) ||
        shortestLengthConflicts(query) ||
        lengthSpreadConflicts(query) ||
        totalLongestLengthConflicts(query) ||
        (query.hasTags === false &&
          (query.minLongestTagLength || 0) > 0) ||
        (query.hasTags === true && query.maxLongestTagLength === 0) ||
        (query.minOptionalInputs !== undefined &&
          query.maxInputs !== undefined &&
          query.minOptionalInputs > query.maxInputs) ||
        (query.shape !== undefined && query.shape === query.excludeShape) ||
        shapeConflicts(query) ||
        (query.maxPorts === 0 &&
          ((query.minTotalPortNameLength || 0) > 0 ||
            (query.minTotalPortDescriptionLength || 0) > 0 ||
            (query.minLongestPortDescriptionLength || 0) > 0)) ||
        (query.minLongestPortDescriptionLength !== undefined &&
          query.maxTotalPortDescriptionLength !== undefined &&
          query.minLongestPortDescriptionLength >
            query.maxTotalPortDescriptionLength) ||
        ("minLongestPortNameLength" in query &&
          typeof query.minLongestPortNameLength === "number" &&
          query.maxTotalPortNameLength !== undefined &&
          query.minLongestPortNameLength > query.maxTotalPortNameLength)
      ),
    { message: "filter and exclusion overlap" },
  );

// 👥 メンバー一覧の絞り込み。q は空白区切りの複数語・"引用句"・
// -語の除外として解釈し、対象は match で選べる。role / excludeRole /
// domain は完全一致、参加日時は範囲で絞る。
export const memberListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべて（ドメインを含む）。
    match: z
      .enum(["all", "name", "email", "domain", "id", "role"])
      .optional(),
    role: z.enum(["owner", "editor", "viewer"]).optional(),
    // 🚫 除外ロール（このロールを除く）。
    excludeRole: z.enum(["owner", "editor", "viewer"]).optional(),
    // 📧 メールドメインの完全一致。@ や空白を含む形は受け付けない。
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(253)
      .regex(/^[^@\s]+$/)
      .optional(),
    // 🚫 除外ドメイン。domain と同じ形だけを受ける。
    excludeDomain: z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(253)
      .regex(/^[^@\s]+$/)
      .optional(),
    // 🗓️ 参加年（UTC）と除外参加年。
    joinedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeJoinedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔤 名前の文字数の範囲。
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🗓️ 参加月（UTC、1〜12）と除外参加月。
    joinedMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeJoinedMonth: z.coerce.number().int().min(1).max(12).optional(),
    // 📧 メール全体と @ より前の文字数の範囲。
    minEmailLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxEmailLength: z.coerce.number().int().min(0).max(1000).optional(),
    minLocalLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLocalLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔐 権限区分（manager は owner/editor）と除外。
    privilege: z.enum(["manager", "viewer"]).optional(),
    excludePrivilege: z.enum(["manager", "viewer"]).optional(),
    // 🧩 複合区分（権限区分×ドメイン共有）と除外。
    lifecycle: z
      .enum([
        "manager-shared",
        "manager-unique",
        "viewer-shared",
        "viewer-unique",
      ])
      .optional(),
    excludeLifecycle: z
      .enum([
        "manager-shared",
        "manager-unique",
        "viewer-shared",
        "viewer-unique",
      ])
      .optional(),
    // 🗓️ 参加年月（UTC、YYYY-MM）と除外。
    joinedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeJoinedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    // 🔤 IDとドメインの文字数の範囲。
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDomainLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxDomainLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 状態区分（ロール×ドメイン共有）と除外。
    category: z
      .enum([
        "owner-shared",
        "owner-unique",
        "editor-shared",
        "editor-unique",
        "viewer-shared",
        "viewer-unique",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "owner-shared",
        "owner-unique",
        "editor-shared",
        "editor-unique",
        "viewer-shared",
        "viewer-unique",
      ])
      .optional(),
    // 🗓️ 参加曜日（UTC、0=日曜〜6=土曜）と除外。
    joinedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeJoinedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🗓️ 参加日（UTC、1〜31）と除外。
    joinedDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeJoinedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 名前とメールの合計、最長項目、ドメインのラベル数の範囲。
    minTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDomainLabels: z.coerce.number().int().min(0).max(253).optional(),
    maxDomainLabels: z.coerce.number().int().min(0).max(253).optional(),
    // 🧩 詳細区分（ロール×ドメイン共有×ドメイン形状）と除外。
    detailCategory: z
      .enum([
        "owner-shared-multi",
        "owner-shared-single",
        "owner-unique-multi",
        "owner-unique-single",
        "editor-shared-multi",
        "editor-shared-single",
        "editor-unique-multi",
        "editor-unique-single",
        "viewer-shared-multi",
        "viewer-shared-single",
        "viewer-unique-multi",
        "viewer-unique-single",
      ])
      .optional(),
    excludeDetailCategory: z
      .enum([
        "owner-shared-multi",
        "owner-shared-single",
        "owner-unique-multi",
        "owner-unique-single",
        "editor-shared-multi",
        "editor-shared-single",
        "editor-unique-multi",
        "editor-unique-single",
        "viewer-shared-multi",
        "viewer-shared-single",
        "viewer-unique-multi",
        "viewer-unique-single",
      ])
      .optional(),
    // 🗓️ 参加時（UTC、0〜23）と除外。
    joinedHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeJoinedHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 名前・メール・IDの合計と最短項目の文字数範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外。
    extendedCategory: z
      .enum([
        "owner-shared-multi-spaced",
        "owner-shared-multi-compact",
        "owner-shared-single-spaced",
        "owner-shared-single-compact",
        "owner-unique-multi-spaced",
        "owner-unique-multi-compact",
        "owner-unique-single-spaced",
        "owner-unique-single-compact",
        "editor-shared-multi-spaced",
        "editor-shared-multi-compact",
        "editor-shared-single-spaced",
        "editor-shared-single-compact",
        "editor-unique-multi-spaced",
        "editor-unique-multi-compact",
        "editor-unique-single-spaced",
        "editor-unique-single-compact",
        "viewer-shared-multi-spaced",
        "viewer-shared-multi-compact",
        "viewer-shared-single-spaced",
        "viewer-shared-single-compact",
        "viewer-unique-multi-spaced",
        "viewer-unique-multi-compact",
        "viewer-unique-single-spaced",
        "viewer-unique-single-compact",
      ])
      .optional(),
    excludeExtendedCategory: z
      .enum([
        "owner-shared-multi-spaced",
        "owner-shared-multi-compact",
        "owner-shared-single-spaced",
        "owner-shared-single-compact",
        "owner-unique-multi-spaced",
        "owner-unique-multi-compact",
        "owner-unique-single-spaced",
        "owner-unique-single-compact",
        "editor-shared-multi-spaced",
        "editor-shared-multi-compact",
        "editor-shared-single-spaced",
        "editor-shared-single-compact",
        "editor-unique-multi-spaced",
        "editor-unique-multi-compact",
        "editor-unique-single-spaced",
        "editor-unique-single-compact",
        "viewer-shared-multi-spaced",
        "viewer-shared-multi-compact",
        "viewer-shared-single-spaced",
        "viewer-shared-single-compact",
        "viewer-unique-multi-spaced",
        "viewer-unique-multi-compact",
        "viewer-unique-single-spaced",
        "viewer-unique-single-compact",
      ])
      .optional(),
    // 🗓️ 参加分（UTC、0〜59）と除外。
    joinedMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeJoinedMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 最長項目と最短項目の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 全区分（拡張区分×@より前のドットの有無）と除外。
    fullCategory: z
      .enum([
        "owner-shared-multi-spaced-dotted",
        "owner-shared-multi-spaced-plain",
        "owner-shared-multi-compact-dotted",
        "owner-shared-multi-compact-plain",
        "owner-shared-single-spaced-dotted",
        "owner-shared-single-spaced-plain",
        "owner-shared-single-compact-dotted",
        "owner-shared-single-compact-plain",
        "owner-unique-multi-spaced-dotted",
        "owner-unique-multi-spaced-plain",
        "owner-unique-multi-compact-dotted",
        "owner-unique-multi-compact-plain",
        "owner-unique-single-spaced-dotted",
        "owner-unique-single-spaced-plain",
        "owner-unique-single-compact-dotted",
        "owner-unique-single-compact-plain",
        "editor-shared-multi-spaced-dotted",
        "editor-shared-multi-spaced-plain",
        "editor-shared-multi-compact-dotted",
        "editor-shared-multi-compact-plain",
        "editor-shared-single-spaced-dotted",
        "editor-shared-single-spaced-plain",
        "editor-shared-single-compact-dotted",
        "editor-shared-single-compact-plain",
        "editor-unique-multi-spaced-dotted",
        "editor-unique-multi-spaced-plain",
        "editor-unique-multi-compact-dotted",
        "editor-unique-multi-compact-plain",
        "editor-unique-single-spaced-dotted",
        "editor-unique-single-spaced-plain",
        "editor-unique-single-compact-dotted",
        "editor-unique-single-compact-plain",
        "viewer-shared-multi-spaced-dotted",
        "viewer-shared-multi-spaced-plain",
        "viewer-shared-multi-compact-dotted",
        "viewer-shared-multi-compact-plain",
        "viewer-shared-single-spaced-dotted",
        "viewer-shared-single-spaced-plain",
        "viewer-shared-single-compact-dotted",
        "viewer-shared-single-compact-plain",
        "viewer-unique-multi-spaced-dotted",
        "viewer-unique-multi-spaced-plain",
        "viewer-unique-multi-compact-dotted",
        "viewer-unique-multi-compact-plain",
        "viewer-unique-single-spaced-dotted",
        "viewer-unique-single-spaced-plain",
        "viewer-unique-single-compact-dotted",
        "viewer-unique-single-compact-plain",
      ])
      .optional(),
    excludeFullCategory: z
      .enum([
        "owner-shared-multi-spaced-dotted",
        "owner-shared-multi-spaced-plain",
        "owner-shared-multi-compact-dotted",
        "owner-shared-multi-compact-plain",
        "owner-shared-single-spaced-dotted",
        "owner-shared-single-spaced-plain",
        "owner-shared-single-compact-dotted",
        "owner-shared-single-compact-plain",
        "owner-unique-multi-spaced-dotted",
        "owner-unique-multi-spaced-plain",
        "owner-unique-multi-compact-dotted",
        "owner-unique-multi-compact-plain",
        "owner-unique-single-spaced-dotted",
        "owner-unique-single-spaced-plain",
        "owner-unique-single-compact-dotted",
        "owner-unique-single-compact-plain",
        "editor-shared-multi-spaced-dotted",
        "editor-shared-multi-spaced-plain",
        "editor-shared-multi-compact-dotted",
        "editor-shared-multi-compact-plain",
        "editor-shared-single-spaced-dotted",
        "editor-shared-single-spaced-plain",
        "editor-shared-single-compact-dotted",
        "editor-shared-single-compact-plain",
        "editor-unique-multi-spaced-dotted",
        "editor-unique-multi-spaced-plain",
        "editor-unique-multi-compact-dotted",
        "editor-unique-multi-compact-plain",
        "editor-unique-single-spaced-dotted",
        "editor-unique-single-spaced-plain",
        "editor-unique-single-compact-dotted",
        "editor-unique-single-compact-plain",
        "viewer-shared-multi-spaced-dotted",
        "viewer-shared-multi-spaced-plain",
        "viewer-shared-multi-compact-dotted",
        "viewer-shared-multi-compact-plain",
        "viewer-shared-single-spaced-dotted",
        "viewer-shared-single-spaced-plain",
        "viewer-shared-single-compact-dotted",
        "viewer-shared-single-compact-plain",
        "viewer-unique-multi-spaced-dotted",
        "viewer-unique-multi-spaced-plain",
        "viewer-unique-multi-compact-dotted",
        "viewer-unique-multi-compact-plain",
        "viewer-unique-single-spaced-dotted",
        "viewer-unique-single-spaced-plain",
        "viewer-unique-single-compact-dotted",
        "viewer-unique-single-compact-plain",
      ])
      .optional(),
    // 🗓️ 参加秒（UTC、0〜59）と除外。
    joinedSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeJoinedSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 名前・メール・IDの中央値項目の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔤 名前の単語数（空白区切り）の範囲。
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 完全区分（全区分×ドメインの数字の有無）と除外。
    completeCategory: z
      .enum([
        "owner-shared-multi-spaced-dotted-domain-digit",
        "owner-shared-multi-spaced-dotted-domain-nodigit",
        "owner-shared-multi-spaced-plain-domain-digit",
        "owner-shared-multi-spaced-plain-domain-nodigit",
        "owner-shared-multi-compact-dotted-domain-digit",
        "owner-shared-multi-compact-dotted-domain-nodigit",
        "owner-shared-multi-compact-plain-domain-digit",
        "owner-shared-multi-compact-plain-domain-nodigit",
        "owner-shared-single-spaced-dotted-domain-digit",
        "owner-shared-single-spaced-dotted-domain-nodigit",
        "owner-shared-single-spaced-plain-domain-digit",
        "owner-shared-single-spaced-plain-domain-nodigit",
        "owner-shared-single-compact-dotted-domain-digit",
        "owner-shared-single-compact-dotted-domain-nodigit",
        "owner-shared-single-compact-plain-domain-digit",
        "owner-shared-single-compact-plain-domain-nodigit",
        "owner-unique-multi-spaced-dotted-domain-digit",
        "owner-unique-multi-spaced-dotted-domain-nodigit",
        "owner-unique-multi-spaced-plain-domain-digit",
        "owner-unique-multi-spaced-plain-domain-nodigit",
        "owner-unique-multi-compact-dotted-domain-digit",
        "owner-unique-multi-compact-dotted-domain-nodigit",
        "owner-unique-multi-compact-plain-domain-digit",
        "owner-unique-multi-compact-plain-domain-nodigit",
        "owner-unique-single-spaced-dotted-domain-digit",
        "owner-unique-single-spaced-dotted-domain-nodigit",
        "owner-unique-single-spaced-plain-domain-digit",
        "owner-unique-single-spaced-plain-domain-nodigit",
        "owner-unique-single-compact-dotted-domain-digit",
        "owner-unique-single-compact-dotted-domain-nodigit",
        "owner-unique-single-compact-plain-domain-digit",
        "owner-unique-single-compact-plain-domain-nodigit",
        "editor-shared-multi-spaced-dotted-domain-digit",
        "editor-shared-multi-spaced-dotted-domain-nodigit",
        "editor-shared-multi-spaced-plain-domain-digit",
        "editor-shared-multi-spaced-plain-domain-nodigit",
        "editor-shared-multi-compact-dotted-domain-digit",
        "editor-shared-multi-compact-dotted-domain-nodigit",
        "editor-shared-multi-compact-plain-domain-digit",
        "editor-shared-multi-compact-plain-domain-nodigit",
        "editor-shared-single-spaced-dotted-domain-digit",
        "editor-shared-single-spaced-dotted-domain-nodigit",
        "editor-shared-single-spaced-plain-domain-digit",
        "editor-shared-single-spaced-plain-domain-nodigit",
        "editor-shared-single-compact-dotted-domain-digit",
        "editor-shared-single-compact-dotted-domain-nodigit",
        "editor-shared-single-compact-plain-domain-digit",
        "editor-shared-single-compact-plain-domain-nodigit",
        "editor-unique-multi-spaced-dotted-domain-digit",
        "editor-unique-multi-spaced-dotted-domain-nodigit",
        "editor-unique-multi-spaced-plain-domain-digit",
        "editor-unique-multi-spaced-plain-domain-nodigit",
        "editor-unique-multi-compact-dotted-domain-digit",
        "editor-unique-multi-compact-dotted-domain-nodigit",
        "editor-unique-multi-compact-plain-domain-digit",
        "editor-unique-multi-compact-plain-domain-nodigit",
        "editor-unique-single-spaced-dotted-domain-digit",
        "editor-unique-single-spaced-dotted-domain-nodigit",
        "editor-unique-single-spaced-plain-domain-digit",
        "editor-unique-single-spaced-plain-domain-nodigit",
        "editor-unique-single-compact-dotted-domain-digit",
        "editor-unique-single-compact-dotted-domain-nodigit",
        "editor-unique-single-compact-plain-domain-digit",
        "editor-unique-single-compact-plain-domain-nodigit",
        "viewer-shared-multi-spaced-dotted-domain-digit",
        "viewer-shared-multi-spaced-dotted-domain-nodigit",
        "viewer-shared-multi-spaced-plain-domain-digit",
        "viewer-shared-multi-spaced-plain-domain-nodigit",
        "viewer-shared-multi-compact-dotted-domain-digit",
        "viewer-shared-multi-compact-dotted-domain-nodigit",
        "viewer-shared-multi-compact-plain-domain-digit",
        "viewer-shared-multi-compact-plain-domain-nodigit",
        "viewer-shared-single-spaced-dotted-domain-digit",
        "viewer-shared-single-spaced-dotted-domain-nodigit",
        "viewer-shared-single-spaced-plain-domain-digit",
        "viewer-shared-single-spaced-plain-domain-nodigit",
        "viewer-shared-single-compact-dotted-domain-digit",
        "viewer-shared-single-compact-dotted-domain-nodigit",
        "viewer-shared-single-compact-plain-domain-digit",
        "viewer-shared-single-compact-plain-domain-nodigit",
        "viewer-unique-multi-spaced-dotted-domain-digit",
        "viewer-unique-multi-spaced-dotted-domain-nodigit",
        "viewer-unique-multi-spaced-plain-domain-digit",
        "viewer-unique-multi-spaced-plain-domain-nodigit",
        "viewer-unique-multi-compact-dotted-domain-digit",
        "viewer-unique-multi-compact-dotted-domain-nodigit",
        "viewer-unique-multi-compact-plain-domain-digit",
        "viewer-unique-multi-compact-plain-domain-nodigit",
        "viewer-unique-single-spaced-dotted-domain-digit",
        "viewer-unique-single-spaced-dotted-domain-nodigit",
        "viewer-unique-single-spaced-plain-domain-digit",
        "viewer-unique-single-spaced-plain-domain-nodigit",
        "viewer-unique-single-compact-dotted-domain-digit",
        "viewer-unique-single-compact-dotted-domain-nodigit",
        "viewer-unique-single-compact-plain-domain-digit",
        "viewer-unique-single-compact-plain-domain-nodigit",
      ])
      .optional(),
    excludeCompleteCategory: z
      .enum([
        "owner-shared-multi-spaced-dotted-domain-digit",
        "owner-shared-multi-spaced-dotted-domain-nodigit",
        "owner-shared-multi-spaced-plain-domain-digit",
        "owner-shared-multi-spaced-plain-domain-nodigit",
        "owner-shared-multi-compact-dotted-domain-digit",
        "owner-shared-multi-compact-dotted-domain-nodigit",
        "owner-shared-multi-compact-plain-domain-digit",
        "owner-shared-multi-compact-plain-domain-nodigit",
        "owner-shared-single-spaced-dotted-domain-digit",
        "owner-shared-single-spaced-dotted-domain-nodigit",
        "owner-shared-single-spaced-plain-domain-digit",
        "owner-shared-single-spaced-plain-domain-nodigit",
        "owner-shared-single-compact-dotted-domain-digit",
        "owner-shared-single-compact-dotted-domain-nodigit",
        "owner-shared-single-compact-plain-domain-digit",
        "owner-shared-single-compact-plain-domain-nodigit",
        "owner-unique-multi-spaced-dotted-domain-digit",
        "owner-unique-multi-spaced-dotted-domain-nodigit",
        "owner-unique-multi-spaced-plain-domain-digit",
        "owner-unique-multi-spaced-plain-domain-nodigit",
        "owner-unique-multi-compact-dotted-domain-digit",
        "owner-unique-multi-compact-dotted-domain-nodigit",
        "owner-unique-multi-compact-plain-domain-digit",
        "owner-unique-multi-compact-plain-domain-nodigit",
        "owner-unique-single-spaced-dotted-domain-digit",
        "owner-unique-single-spaced-dotted-domain-nodigit",
        "owner-unique-single-spaced-plain-domain-digit",
        "owner-unique-single-spaced-plain-domain-nodigit",
        "owner-unique-single-compact-dotted-domain-digit",
        "owner-unique-single-compact-dotted-domain-nodigit",
        "owner-unique-single-compact-plain-domain-digit",
        "owner-unique-single-compact-plain-domain-nodigit",
        "editor-shared-multi-spaced-dotted-domain-digit",
        "editor-shared-multi-spaced-dotted-domain-nodigit",
        "editor-shared-multi-spaced-plain-domain-digit",
        "editor-shared-multi-spaced-plain-domain-nodigit",
        "editor-shared-multi-compact-dotted-domain-digit",
        "editor-shared-multi-compact-dotted-domain-nodigit",
        "editor-shared-multi-compact-plain-domain-digit",
        "editor-shared-multi-compact-plain-domain-nodigit",
        "editor-shared-single-spaced-dotted-domain-digit",
        "editor-shared-single-spaced-dotted-domain-nodigit",
        "editor-shared-single-spaced-plain-domain-digit",
        "editor-shared-single-spaced-plain-domain-nodigit",
        "editor-shared-single-compact-dotted-domain-digit",
        "editor-shared-single-compact-dotted-domain-nodigit",
        "editor-shared-single-compact-plain-domain-digit",
        "editor-shared-single-compact-plain-domain-nodigit",
        "editor-unique-multi-spaced-dotted-domain-digit",
        "editor-unique-multi-spaced-dotted-domain-nodigit",
        "editor-unique-multi-spaced-plain-domain-digit",
        "editor-unique-multi-spaced-plain-domain-nodigit",
        "editor-unique-multi-compact-dotted-domain-digit",
        "editor-unique-multi-compact-dotted-domain-nodigit",
        "editor-unique-multi-compact-plain-domain-digit",
        "editor-unique-multi-compact-plain-domain-nodigit",
        "editor-unique-single-spaced-dotted-domain-digit",
        "editor-unique-single-spaced-dotted-domain-nodigit",
        "editor-unique-single-spaced-plain-domain-digit",
        "editor-unique-single-spaced-plain-domain-nodigit",
        "editor-unique-single-compact-dotted-domain-digit",
        "editor-unique-single-compact-dotted-domain-nodigit",
        "editor-unique-single-compact-plain-domain-digit",
        "editor-unique-single-compact-plain-domain-nodigit",
        "viewer-shared-multi-spaced-dotted-domain-digit",
        "viewer-shared-multi-spaced-dotted-domain-nodigit",
        "viewer-shared-multi-spaced-plain-domain-digit",
        "viewer-shared-multi-spaced-plain-domain-nodigit",
        "viewer-shared-multi-compact-dotted-domain-digit",
        "viewer-shared-multi-compact-dotted-domain-nodigit",
        "viewer-shared-multi-compact-plain-domain-digit",
        "viewer-shared-multi-compact-plain-domain-nodigit",
        "viewer-shared-single-spaced-dotted-domain-digit",
        "viewer-shared-single-spaced-dotted-domain-nodigit",
        "viewer-shared-single-spaced-plain-domain-digit",
        "viewer-shared-single-spaced-plain-domain-nodigit",
        "viewer-shared-single-compact-dotted-domain-digit",
        "viewer-shared-single-compact-dotted-domain-nodigit",
        "viewer-shared-single-compact-plain-domain-digit",
        "viewer-shared-single-compact-plain-domain-nodigit",
        "viewer-unique-multi-spaced-dotted-domain-digit",
        "viewer-unique-multi-spaced-dotted-domain-nodigit",
        "viewer-unique-multi-spaced-plain-domain-digit",
        "viewer-unique-multi-spaced-plain-domain-nodigit",
        "viewer-unique-multi-compact-dotted-domain-digit",
        "viewer-unique-multi-compact-dotted-domain-nodigit",
        "viewer-unique-multi-compact-plain-domain-digit",
        "viewer-unique-multi-compact-plain-domain-nodigit",
        "viewer-unique-single-spaced-dotted-domain-digit",
        "viewer-unique-single-spaced-dotted-domain-nodigit",
        "viewer-unique-single-spaced-plain-domain-digit",
        "viewer-unique-single-spaced-plain-domain-nodigit",
        "viewer-unique-single-compact-dotted-domain-digit",
        "viewer-unique-single-compact-dotted-domain-nodigit",
        "viewer-unique-single-compact-plain-domain-digit",
        "viewer-unique-single-compact-plain-domain-nodigit",
      ])
      .optional(),
    // 🗓️ 参加ミリ秒（UTC、0〜999）と除外。
    joinedMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeJoinedMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    // 📧 トップレベルドメインの文字数の完全一致と除外。
    tldLength: z.coerce.number().int().min(0).max(253).optional(),
    excludeTldLength: z.coerce.number().int().min(0).max(253).optional(),
    // 🔤 @より前の区分数、メールの単語数、名前の最長単語の文字数の範囲。
    minLocalSegments: z.coerce.number().int().min(0).max(1000).optional(),
    maxLocalSegments: z.coerce.number().int().min(0).max(1000).optional(),
    minEmailWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxEmailWords: z.coerce.number().int().min(0).max(1000).optional(),
    minNameLongestWordLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLongestWordLength: z.coerce.number().int().min(0).max(1000).optional(),
    sort: z
      .enum([
        "joined-asc",
        "joined-desc",
        "relevance",
        "name-asc",
        "name-desc",
        "email-asc",
        "email-desc",
        "role",
        "role-desc",
        "domain-asc",
        "domain-desc",
        "name-length-asc",
        "name-length-desc",
        "email-length-asc",
        "email-length-desc",
        "id-asc",
        "id-desc",
        "local-length-asc",
        "local-length-desc",
        "manager-first",
        "viewer-first",
        "joined-month-asc",
        "joined-month-desc",
        "lifecycle",
        "lifecycle-desc",
        "joined-year-month-asc",
        "joined-year-month-desc",
        "id-length-asc",
        "id-length-desc",
        "domain-length-asc",
        "domain-length-desc",
        "category",
        "category-desc",
        "joined-weekday-asc",
        "joined-weekday-desc",
        "joined-day-asc",
        "joined-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "domain-labels-asc",
        "domain-labels-desc",
        "detail-category",
        "detail-category-desc",
        "joined-hour-asc",
        "joined-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "joined-minute-asc",
        "joined-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "joined-second-asc",
        "joined-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "complete-category",
        "complete-category-desc",
        "joined-millisecond-asc",
        "joined-millisecond-desc",
        "tld-length-asc",
        "tld-length-desc",
        "local-segments-asc",
        "local-segments-desc",
        "email-words-asc",
        "email-words-desc",
        "name-longest-word-asc",
        "name-longest-word-desc",
      ])
      .optional(),
    joinedFrom: isoDateTime.optional(),
    joinedTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.joinedFrom ||
      !query.joinedTo ||
      query.joinedFrom <= query.joinedTo,
    { message: "joinedFrom must be before joinedTo" },
  )
  .refine((query) => !query.role || query.role !== query.excludeRole, {
    message: "role and excludeRole must differ",
  })
  .refine((query) => !query.domain || query.domain !== query.excludeDomain, {
    message: "domain and excludeDomain must differ",
  })
  .refine(
    (query) =>
      query.joinedYear === undefined ||
      query.joinedYear !== query.excludeJoinedYear,
    { message: "joinedYear and excludeJoinedYear must differ" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) =>
      query.joinedMonth === undefined ||
      query.joinedMonth !== query.excludeJoinedMonth,
    { message: "joinedMonth and excludeJoinedMonth must differ" },
  )
  .refine(
    (query) =>
      query.minEmailLength === undefined ||
      query.maxEmailLength === undefined ||
      query.minEmailLength <= query.maxEmailLength,
    { message: "minEmailLength must not exceed maxEmailLength" },
  )
  .refine(
    (query) =>
      query.minLocalLength === undefined ||
      query.maxLocalLength === undefined ||
      query.minLocalLength <= query.maxLocalLength,
    { message: "minLocalLength must not exceed maxLocalLength" },
  )
  .refine(
    (query) =>
      !query.privilege || query.privilege !== query.excludePrivilege,
    { message: "privilege and excludePrivilege must differ" },
  )
  // 🔐 ロールと権限区分の矛盾（manager は owner/editor のみ）。
  .refine(
    (query) =>
      !query.role ||
      !query.privilege ||
      (query.privilege === "viewer") === (query.role === "viewer"),
    { message: "role and privilege conflict" },
  )
  .refine(
    (query) =>
      !query.role ||
      !query.excludePrivilege ||
      (query.excludePrivilege === "viewer") !== (query.role === "viewer"),
    { message: "role and excludePrivilege conflict" },
  )
  .refine(
    (query) => !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  // 🧩 複合区分と権限区分・ロールの矛盾。
  .refine(
    (query) =>
      !query.lifecycle ||
      !query.privilege ||
      query.lifecycle.startsWith(`${query.privilege}-`),
    { message: "lifecycle and privilege conflict" },
  )
  .refine(
    (query) =>
      !query.lifecycle ||
      !query.excludePrivilege ||
      !query.lifecycle.startsWith(`${query.excludePrivilege}-`),
    { message: "lifecycle and excludePrivilege conflict" },
  )
  .refine(
    (query) =>
      !query.lifecycle ||
      !query.role ||
      query.lifecycle.startsWith(
        query.role === "viewer" ? "viewer-" : "manager-",
      ),
    { message: "lifecycle and role conflict" },
  )
  .refine(
    (query) =>
      !query.joinedYearMonth ||
      query.joinedYearMonth !== query.excludeJoinedYearMonth,
    { message: "joinedYearMonth and excludeJoinedYearMonth must differ" },
  )
  // 🗓️ 参加年月と参加年・参加月の矛盾。
  .refine(
    (query) =>
      !query.joinedYearMonth ||
      ((query.joinedYear === undefined ||
        Number(query.joinedYearMonth.slice(0, 4)) === query.joinedYear) &&
        (query.excludeJoinedYear === undefined ||
          Number(query.joinedYearMonth.slice(0, 4)) !==
            query.excludeJoinedYear) &&
        (query.joinedMonth === undefined ||
          Number(query.joinedYearMonth.slice(5)) === query.joinedMonth) &&
        (query.excludeJoinedMonth === undefined ||
          Number(query.joinedYearMonth.slice(5)) !==
            query.excludeJoinedMonth)),
    { message: "joinedYearMonth conflicts with joined year or month" },
  )
  .refine(
    (query) =>
      query.minIdLength === undefined ||
      query.maxIdLength === undefined ||
      query.minIdLength <= query.maxIdLength,
    { message: "minIdLength must not exceed maxIdLength" },
  )
  .refine(
    (query) =>
      query.minDomainLength === undefined ||
      query.maxDomainLength === undefined ||
      query.minDomainLength <= query.maxDomainLength,
    { message: "minDomainLength must not exceed maxDomainLength" },
  )
  .refine((query) => !query.category || query.category !== query.excludeCategory, {
    message: "category and excludeCategory must differ",
  })
  // 🧩 状態区分とロール・権限区分・複合区分の矛盾。
  .refine(
    (query) => {
      if (!query.category) return true;
      const role = query.category.split("-")[0];
      const privilege = role === "viewer" ? "viewer" : "manager";
      const lifecycle = `${privilege}-${query.category.split("-")[1]}`;
      return (
        (!query.role || query.role === role) &&
        query.excludeRole !== role &&
        (!query.privilege || query.privilege === privilege) &&
        query.excludePrivilege !== privilege &&
        (!query.lifecycle || query.lifecycle === lifecycle) &&
        query.excludeLifecycle !== lifecycle
      );
    },
    { message: "category conflicts with role, privilege, or lifecycle" },
  )
  // 🧩 ロールと複合区分で除外状態区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeCategory || !query.role || !query.lifecycle)
        return true;
      const role = query.excludeCategory.split("-")[0];
      const privilege = role === "viewer" ? "viewer" : "manager";
      return !(
        query.role === role &&
        query.lifecycle ===
          `${privilege}-${query.excludeCategory.split("-")[1]}`
      );
    },
    { message: "excludeCategory conflicts with role and lifecycle" },
  )
  .refine(
    (query) =>
      query.joinedWeekday === undefined ||
      query.joinedWeekday !== query.excludeJoinedWeekday,
    { message: "joinedWeekday and excludeJoinedWeekday must differ" },
  )
  .refine(
    (query) =>
      query.joinedDay === undefined ||
      query.joinedDay !== query.excludeJoinedDay,
    { message: "joinedDay and excludeJoinedDay must differ" },
  )
  // 🗓️ 参加日と参加月・参加年月の矛盾（2月はうるう年を許す）。
  .refine(
    (query) => {
      if (query.joinedDay === undefined) return true;
      const month =
        query.joinedMonth ??
        (query.joinedYearMonth
          ? Number(query.joinedYearMonth.slice(5))
          : undefined);
      if (month === undefined) return true;
      const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
        month - 1
      ];
      return query.joinedDay <= maxDay;
    },
    { message: "joinedDay conflicts with joined month" },
  )
  .refine(
    (query) =>
      query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength,
    { message: "minTotalLength must not exceed maxTotalLength" },
  )
  .refine(
    (query) =>
      query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength,
    { message: "minLongestLength must not exceed maxLongestLength" },
  )
  .refine(
    (query) =>
      query.minDomainLabels === undefined ||
      query.maxDomainLabels === undefined ||
      query.minDomainLabels <= query.maxDomainLabels,
    { message: "minDomainLabels must not exceed maxDomainLabels" },
  )
  // 🔤 合計・最長と個別の文字数範囲の矛盾。
  .refine(
    (query) =>
      (query.maxTotalLength === undefined ||
        query.maxTotalLength >=
          (query.minNameLength || 0) + (query.minEmailLength || 0)) &&
      (query.minTotalLength === undefined ||
        query.maxNameLength === undefined ||
        query.maxEmailLength === undefined ||
        query.minTotalLength <= query.maxNameLength + query.maxEmailLength) &&
      (query.maxLongestLength === undefined ||
        (query.maxLongestLength >= (query.minNameLength || 0) &&
          query.maxLongestLength >= (query.minEmailLength || 0) &&
          query.maxLongestLength >= (query.minIdLength || 0))) &&
      (query.minLongestLength === undefined ||
        query.maxNameLength === undefined ||
        query.maxEmailLength === undefined ||
        query.maxIdLength === undefined ||
        query.minLongestLength <=
          Math.max(query.maxNameLength, query.maxEmailLength, query.maxIdLength)) &&
      (query.minTotalLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minTotalLength <= 2 * query.maxLongestLength),
    { message: "total or longest length conflicts with field lengths" },
  )
  // 📧 ドメインのラベル数とドメイン・ドメイン文字数の矛盾。
  .refine(
    (query) => {
      if (query.domain) {
        const labels = query.domain.split(".").length;
        if (
          (query.minDomainLabels !== undefined &&
            labels < query.minDomainLabels) ||
          (query.maxDomainLabels !== undefined &&
            labels > query.maxDomainLabels)
        )
          return false;
      }
      return !(
        (query.minDomainLabels !== undefined &&
          query.minDomainLabels >= 1 &&
          query.maxDomainLength === 0) ||
        (query.maxDomainLabels === 0 &&
          query.minDomainLength !== undefined &&
          query.minDomainLength >= 1)
      );
    },
    { message: "domain labels conflict with domain or domain length" },
  )
  // 🧩 詳細区分とロール・権限区分・複合区分・状態区分・ドメイン形状の矛盾。
  .refine(
    (query) => {
      const determinedShape = query.domain
        ? query.domain.split(".").length >= 3
          ? "multi"
          : "single"
        : query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : "";
      if (query.detailCategory) {
        const [role, shared, shape] = query.detailCategory.split("-");
        const privilege = role === "viewer" ? "viewer" : "manager";
        if (
          query.detailCategory === query.excludeDetailCategory ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.privilege && query.privilege !== privilege) ||
          query.excludePrivilege === privilege ||
          (query.lifecycle && query.lifecycle !== `${privilege}-${shared}`) ||
          query.excludeLifecycle === `${privilege}-${shared}` ||
          (query.category && query.category !== `${role}-${shared}`) ||
          query.excludeCategory === `${role}-${shared}` ||
          (determinedShape && determinedShape !== shape) ||
          (shape === "multi" &&
            query.maxDomainLength !== undefined &&
            query.maxDomainLength < 5) ||
          (shared === "shared" && query.maxDomainLength === 0)
        )
          return false;
      }
      if (query.excludeDetailCategory && determinedShape) {
        const determinedCategory =
          query.category ||
          (query.role && query.lifecycle
            ? `${query.role}-${query.lifecycle.split("-")[1]}`
            : "");
        if (
          determinedCategory &&
          `${determinedCategory}-${determinedShape}` ===
            query.excludeDetailCategory
        )
          return false;
      }
      return true;
    },
    { message: "detailCategory conflicts with role, category, or domain shape" },
  )
  .refine(
    (query) =>
      query.joinedHour === undefined ||
      query.joinedHour !== query.excludeJoinedHour,
    { message: "joinedHour and excludeJoinedHour must differ" },
  )
  .refine(
    (query) =>
      query.minCombinedLength === undefined ||
      query.maxCombinedLength === undefined ||
      query.minCombinedLength <= query.maxCombinedLength,
    { message: "minCombinedLength must not exceed maxCombinedLength" },
  )
  .refine(
    (query) =>
      query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength,
    { message: "minShortestLength must not exceed maxShortestLength" },
  )
  // 🔤 合計（ID含む）・最短と個別・合計・最長の文字数範囲の矛盾。
  .refine(
    (query) =>
      (query.maxCombinedLength === undefined ||
        query.maxCombinedLength >=
          (query.minNameLength || 0) +
            (query.minEmailLength || 0) +
            (query.minIdLength || 0)) &&
      (query.minCombinedLength === undefined ||
        query.maxNameLength === undefined ||
        query.maxEmailLength === undefined ||
        query.maxIdLength === undefined ||
        query.minCombinedLength <=
          query.maxNameLength + query.maxEmailLength + query.maxIdLength) &&
      (query.maxCombinedLength === undefined ||
        query.minTotalLength === undefined ||
        query.maxCombinedLength >=
          query.minTotalLength + (query.minIdLength || 0)) &&
      (query.minCombinedLength === undefined ||
        query.maxTotalLength === undefined ||
        query.maxIdLength === undefined ||
        query.minCombinedLength <= query.maxTotalLength + query.maxIdLength) &&
      (query.minCombinedLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minCombinedLength <= 3 * query.maxLongestLength) &&
      (query.maxCombinedLength === undefined ||
        query.minLongestLength === undefined ||
        query.maxCombinedLength >= query.minLongestLength) &&
      (query.maxCombinedLength === undefined ||
        query.minShortestLength === undefined ||
        query.maxCombinedLength >= 3 * query.minShortestLength) &&
      !(
        query.maxShortestLength !== undefined &&
        query.minNameLength !== undefined &&
        query.minEmailLength !== undefined &&
        query.minIdLength !== undefined &&
        query.minNameLength > query.maxShortestLength &&
        query.minEmailLength > query.maxShortestLength &&
        query.minIdLength > query.maxShortestLength
      ) &&
      (query.minShortestLength === undefined ||
        ((query.maxNameLength === undefined ||
          query.minShortestLength <= query.maxNameLength) &&
          (query.maxEmailLength === undefined ||
            query.minShortestLength <= query.maxEmailLength) &&
          (query.maxIdLength === undefined ||
            query.minShortestLength <= query.maxIdLength))) &&
      (query.minShortestLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minShortestLength <= query.maxLongestLength) &&
      (query.minShortestLength === undefined ||
        query.maxTotalLength === undefined ||
        query.maxTotalLength >= 2 * query.minShortestLength),
    { message: "combined or shortest length conflicts with field lengths" },
  )
  // 🧩 拡張区分と詳細区分・ロール・状態区分・ドメイン形状・名前形状の矛盾。
  .refine(
    (query) => {
      const determinedShape = query.domain
        ? query.domain.split(".").length >= 3
          ? "multi"
          : "single"
        : query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : "";
      if (query.extendedCategory) {
        const parts = query.extendedCategory.split("-");
        const nameShape = parts[3];
        const detail = parts.slice(0, 3).join("-");
        const [role, shared, shape] = parts;
        const privilege = role === "viewer" ? "viewer" : "manager";
        if (
          query.extendedCategory === query.excludeExtendedCategory ||
          (query.detailCategory && query.detailCategory !== detail) ||
          query.excludeDetailCategory === detail ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.privilege && query.privilege !== privilege) ||
          query.excludePrivilege === privilege ||
          (query.lifecycle && query.lifecycle !== `${privilege}-${shared}`) ||
          query.excludeLifecycle === `${privilege}-${shared}` ||
          (query.category && query.category !== `${role}-${shared}`) ||
          query.excludeCategory === `${role}-${shared}` ||
          (determinedShape && determinedShape !== shape) ||
          (shape === "multi" &&
            query.maxDomainLength !== undefined &&
            query.maxDomainLength < 5) ||
          (shared === "shared" && query.maxDomainLength === 0) ||
          (nameShape === "spaced" &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2)
        )
          return false;
      }
      // 🧩 詳細区分と名前形状で除外拡張区分に固定される場合も矛盾とする。
      if (query.excludeExtendedCategory) {
        const determinedDetail =
          query.detailCategory ||
          (determinedShape &&
            (query.category ||
              (query.role && query.lifecycle
                ? `${query.role}-${query.lifecycle.split("-")[1]}`
                : ""))
            ? `${query.category || `${query.role}-${query.lifecycle!.split("-")[1]}`}-${determinedShape}`
            : "");
        if (
          determinedDetail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1 &&
          `${determinedDetail}-compact` === query.excludeExtendedCategory
        )
          return false;
      }
      return true;
    },
    { message: "extendedCategory conflicts with detail category or name shape" },
  )
  .refine(
    (query) =>
      query.joinedMinute === undefined ||
      query.joinedMinute !== query.excludeJoinedMinute,
    { message: "joinedMinute and excludeJoinedMinute must differ" },
  )
  .refine(
    (query) =>
      query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread,
    { message: "minLengthSpread must not exceed maxLengthSpread" },
  )
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  .refine(
    (query) => {
      const mins = [query.minNameLength, query.minEmailLength, query.minIdLength];
      const maxes = [query.maxNameLength, query.maxEmailLength, query.maxIdLength];
      return (
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minLengthSpread <= query.maxLongestLength) &&
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength === undefined ||
          query.minLengthSpread <=
            query.maxLongestLength - query.minShortestLength) &&
        (query.minLengthSpread === undefined ||
          maxes.some((value) => value === undefined) ||
          query.minLengthSpread <= Math.max(...(maxes as number[]))) &&
        (query.maxLengthSpread === undefined ||
          query.minLongestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            query.minLongestLength - query.maxShortestLength) &&
        !(
          query.maxLengthSpread !== undefined &&
          mins.some(
            (min, index) =>
              min !== undefined &&
              maxes.every(
                (value, other) => other === index || value !== undefined,
              ) &&
              min -
                Math.max(
                  ...maxes.filter((_, other) => other !== index) as number[],
                ) >
                query.maxLengthSpread!,
          )
        )
      );
    },
    { message: "length spread conflicts with field lengths" },
  )
  // 🧩 全区分と拡張区分・詳細区分・ロール・状態区分・ドメイン形状・名前形状・@より前の形状の矛盾。
  .refine(
    (query) => {
      const determinedShape = query.domain
        ? query.domain.split(".").length >= 3
          ? "multi"
          : "single"
        : query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : "";
      if (query.fullCategory) {
        const dotted = query.fullCategory.endsWith("-dotted");
        const extended = query.fullCategory.replace(/-(dotted|plain)$/, "");
        const parts = extended.split("-");
        const nameShape = parts[3];
        const detail = parts.slice(0, 3).join("-");
        const [role, shared, shape] = parts;
        const privilege = role === "viewer" ? "viewer" : "manager";
        if (
          query.fullCategory === query.excludeFullCategory ||
          (query.extendedCategory && query.extendedCategory !== extended) ||
          query.excludeExtendedCategory === extended ||
          (query.detailCategory && query.detailCategory !== detail) ||
          query.excludeDetailCategory === detail ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.privilege && query.privilege !== privilege) ||
          query.excludePrivilege === privilege ||
          (query.lifecycle && query.lifecycle !== `${privilege}-${shared}`) ||
          query.excludeLifecycle === `${privilege}-${shared}` ||
          (query.category && query.category !== `${role}-${shared}`) ||
          query.excludeCategory === `${role}-${shared}` ||
          (determinedShape && determinedShape !== shape) ||
          (shape === "multi" &&
            query.maxDomainLength !== undefined &&
            query.maxDomainLength < 5) ||
          (shared === "shared" && query.maxDomainLength === 0) ||
          (nameShape === "spaced" &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2) ||
          (nameShape === "spaced" && query.maxNameWords === 0) ||
          (nameShape === "compact" &&
            query.minNameWords !== undefined &&
            query.minNameWords >= 2) ||
          (dotted &&
            query.maxLocalLength !== undefined &&
            query.maxLocalLength < 3)
        )
          return false;
      }
      // 🧩 拡張区分と@より前の形状で除外全区分に固定される場合も矛盾とする。
      if (query.excludeFullCategory) {
        const excludedExtended = query.excludeFullCategory.replace(
          /-(dotted|plain)$/,
          "",
        );
        const determinedDetail =
          query.detailCategory ||
          (determinedShape &&
          (query.category ||
            (query.role && query.lifecycle
              ? `${query.role}-${query.lifecycle.split("-")[1]}`
              : ""))
            ? `${query.category || `${query.role}-${query.lifecycle!.split("-")[1]}`}-${determinedShape}`
            : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
            ? `${determinedDetail}-compact`
            : "");
        if (
          determinedExtended === excludedExtended &&
          query.excludeFullCategory.endsWith("-plain") &&
          query.maxLocalLength !== undefined &&
          query.maxLocalLength <= 2
        )
          return false;
      }
      return true;
    },
    { message: "fullCategory conflicts with extended category or local shape" },
  )
  .refine(
    (query) =>
      query.joinedSecond === undefined ||
      query.joinedSecond !== query.excludeJoinedSecond,
    { message: "joinedSecond and excludeJoinedSecond must differ" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の範囲の矛盾。
  .refine(
    (query) => {
      const mins = [query.minNameLength, query.minEmailLength, query.minIdLength];
      const maxes = [query.maxNameLength, query.maxEmailLength, query.maxIdLength];
      const sortedMins = mins.filter((v) => v !== undefined) as number[];
      const sortedMaxes = maxes.filter((v) => v !== undefined) as number[];
      return (
        (query.minMedianLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minMedianLength <= query.maxLongestLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          sortedMaxes.length < 3 ||
          query.minMedianLength <=
            [...sortedMaxes].sort((a, b) => a - b)[1]) &&
        (query.maxMedianLength === undefined ||
          sortedMins.length < 3 ||
          query.maxMedianLength >=
            [...sortedMins].sort((a, b) => a - b)[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength <= query.maxCombinedLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  .refine(
    (query) =>
      query.minNameWords === undefined ||
      query.maxNameWords === undefined ||
      query.minNameWords <= query.maxNameWords,
    { message: "minNameWords must not exceed maxNameWords" },
  )
  // 🔤 名前の単語数と名前文字数・拡張区分の矛盾。
  .refine(
    (query) =>
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 1 &&
        query.maxNameLength !== undefined &&
        query.maxNameLength < 2 * query.minNameWords - 1
      ) &&
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 2 &&
        query.extendedCategory?.endsWith("-compact")
      ),
    { message: "name words conflict with name length or extended category" },
  )
  // 🧩 完全区分と全区分・拡張区分・詳細区分・ロール・ドメイン形状・名前形状・@より前の形状・ドメインの数字の矛盾。
  .refine(
    (query) => {
      const determinedShape = query.domain
        ? query.domain.split(".").length >= 3
          ? "multi"
          : "single"
        : query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : "";
      const determinedDigit = query.domain
        ? /\d/.test(query.domain)
          ? "domain-digit"
          : "domain-nodigit"
        : query.maxDomainLength === 0
          ? "domain-nodigit"
          : "";
      if (query.completeCategory) {
        const digit = query.completeCategory.endsWith("-domain-digit")
          ? "domain-digit"
          : "domain-nodigit";
        const full = query.completeCategory.replace(
          /-domain-(digit|nodigit)$/,
          "",
        );
        const dotted = full.endsWith("-dotted");
        const extended = full.replace(/-(dotted|plain)$/, "");
        const parts = extended.split("-");
        const nameShape = parts[3];
        const detail = parts.slice(0, 3).join("-");
        const [role, shared, shape] = parts;
        const privilege = role === "viewer" ? "viewer" : "manager";
        if (
          query.completeCategory === query.excludeCompleteCategory ||
          (query.fullCategory && query.fullCategory !== full) ||
          query.excludeFullCategory === full ||
          (query.extendedCategory && query.extendedCategory !== extended) ||
          query.excludeExtendedCategory === extended ||
          (query.detailCategory && query.detailCategory !== detail) ||
          query.excludeDetailCategory === detail ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.privilege && query.privilege !== privilege) ||
          query.excludePrivilege === privilege ||
          (query.lifecycle && query.lifecycle !== `${privilege}-${shared}`) ||
          query.excludeLifecycle === `${privilege}-${shared}` ||
          (query.category && query.category !== `${role}-${shared}`) ||
          query.excludeCategory === `${role}-${shared}` ||
          (determinedShape && determinedShape !== shape) ||
          (determinedDigit && determinedDigit !== digit) ||
          (shape === "multi" &&
            query.maxDomainLength !== undefined &&
            query.maxDomainLength < 5) ||
          (shared === "shared" && query.maxDomainLength === 0) ||
          (digit === "domain-digit" && query.maxDomainLength === 0) ||
          (nameShape === "spaced" &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2) ||
          (nameShape === "spaced" && query.maxNameWords === 0) ||
          (nameShape === "compact" &&
            query.minNameWords !== undefined &&
            query.minNameWords >= 2) ||
          (dotted &&
            query.maxLocalLength !== undefined &&
            query.maxLocalLength < 3)
        )
          return false;
      }
      // 🧩 全区分とドメインの数字で除外完全区分に固定される場合も矛盾とする。
      if (query.excludeCompleteCategory && determinedDigit) {
        const excludedFull = query.excludeCompleteCategory.replace(
          /-domain-(digit|nodigit)$/,
          "",
        );
        const determinedDetail =
          query.detailCategory ||
          (determinedShape &&
          (query.category ||
            (query.role && query.lifecycle
              ? `${query.role}-${query.lifecycle.split("-")[1]}`
              : ""))
            ? `${query.category || `${query.role}-${query.lifecycle!.split("-")[1]}`}-${determinedShape}`
            : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
            ? `${determinedDetail}-compact`
            : "");
        const determinedFull =
          query.fullCategory ||
          (determinedExtended &&
          query.maxLocalLength !== undefined &&
          query.maxLocalLength <= 2
            ? `${determinedExtended}-plain`
            : "");
        if (
          determinedFull === excludedFull &&
          query.excludeCompleteCategory.endsWith(`-${determinedDigit}`)
        )
          return false;
      }
      return true;
    },
    { message: "completeCategory conflicts with full category or domain digit" },
  )
  .refine(
    (query) =>
      query.joinedMillisecond === undefined ||
      query.joinedMillisecond !== query.excludeJoinedMillisecond,
    { message: "joinedMillisecond and excludeJoinedMillisecond must differ" },
  )
  // 📧 トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の矛盾。
  .refine(
    (query) => {
      if (
        query.tldLength !== undefined &&
        query.tldLength === query.excludeTldLength
      )
        return false;
      if (query.domain) {
        const tld = [...query.domain.split(".").at(-1)!].length;
        if (query.tldLength !== undefined && query.tldLength !== tld)
          return false;
        if (query.excludeTldLength !== undefined && query.excludeTldLength === tld)
          return false;
      }
      if (
        query.tldLength !== undefined &&
        query.maxDomainLength !== undefined &&
        query.tldLength > query.maxDomainLength
      )
        return false;
      if (
        query.tldLength === 0 &&
        query.minDomainLabels !== undefined &&
        query.minDomainLabels >= 1
      )
        return false;
      if (
        query.tldLength !== undefined &&
        query.tldLength >= 1 &&
        query.maxDomainLabels === 0
      )
        return false;
      return true;
    },
    { message: "tld length conflicts with domain" },
  )
  .refine(
    (query) =>
      query.minLocalSegments === undefined ||
      query.maxLocalSegments === undefined ||
      query.minLocalSegments <= query.maxLocalSegments,
    { message: "minLocalSegments must not exceed maxLocalSegments" },
  )
  // 🔤 @より前の区分数と@より前の文字数の矛盾。
  .refine(
    (query) =>
      !(
        query.minLocalSegments !== undefined &&
        query.minLocalSegments >= 1 &&
        query.maxLocalLength !== undefined &&
        query.maxLocalLength < 2 * query.minLocalSegments - 1
      ) &&
      !(
        query.maxLocalSegments === 0 &&
        query.minLocalLength !== undefined &&
        query.minLocalLength >= 1
      ),
    { message: "local segments conflict with local length" },
  )
  .refine(
    (query) =>
      query.minEmailWords === undefined ||
      query.maxEmailWords === undefined ||
      query.minEmailWords <= query.maxEmailWords,
    { message: "minEmailWords must not exceed maxEmailWords" },
  )
  // 🔤 メールの単語数とメール文字数・区分数・ラベル数の矛盾。
  .refine(
    (query) =>
      !(
        query.minEmailWords !== undefined &&
        query.minEmailWords >= 1 &&
        query.maxEmailLength !== undefined &&
        query.maxEmailLength < 2 * query.minEmailWords - 1
      ) &&
      !(
        query.maxEmailWords !== undefined &&
        query.minLocalSegments !== undefined &&
        query.minDomainLabels !== undefined &&
        query.maxEmailWords < query.minLocalSegments + query.minDomainLabels
      ),
    { message: "email words conflict with email length" },
  )
  .refine(
    (query) =>
      query.minNameLongestWordLength === undefined ||
      query.maxNameLongestWordLength === undefined ||
      query.minNameLongestWordLength <= query.maxNameLongestWordLength,
    {
      message:
        "minNameLongestWordLength must not exceed maxNameLongestWordLength",
    },
  )
  // 🔤 名前の最長単語と名前文字数・名前の単語数の矛盾。
  .refine(
    (query) =>
      !(
        query.minNameLongestWordLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.minNameLongestWordLength > query.maxNameLength
      ) &&
      !(
        query.minNameLongestWordLength !== undefined &&
        query.minNameLongestWordLength >= 1 &&
        query.maxNameWords === 0
      ) &&
      !(
        query.maxNameLongestWordLength !== undefined &&
        query.maxNameWords !== undefined &&
        query.maxNameWords >= 1 &&
        query.minNameLength !== undefined &&
        query.minNameLength >
          query.maxNameWords * query.maxNameLongestWordLength +
            (query.maxNameWords - 1)
      ),
    { message: "name longest word conflicts with name length or words" },
  );

// 📌 お気に入りの付け外し。明示指定で冪等にする（トグルにしない）。
export const recipePinSchema = z.object({ pinned: z.boolean() }).strict();

// 🔐 認証まわりのスキーマ
export const registerSchema = z.object({
  email: z.string().email().max(240),
  password: z.string().min(8).max(200),
  name: z.string().min(1).max(80),
});
export const loginSchema = z.object({
  email: z.string().email().max(240),
  password: z.string().min(1).max(200),
  // 🔐 二要素認証が有効な利用者だけが付ける 6 桁コードか
  // リカバリーコード。未入力時はサーバーが TOTP_REQUIRED を返す。
  totpCode: z.string().trim().min(1).max(64).optional(),
});
// 🔐 二要素認証の設定・無効化。判定はサーバー側で行う。
export const totpSetupSchema = z
  .object({ password: z.string().min(1).max(200) })
  .strict();
export const totpEnableSchema = z
  .object({ code: z.string().trim().min(1).max(64) })
  .strict();
export const totpConfirmSchema = z
  .object({
    password: z.string().min(1).max(200),
    code: z.string().trim().min(1).max(64),
  })
  .strict();
export const invitationSchema = z.object({
  email: z.string().email().max(240),
  name: z.string().min(1).max(80),
  role: z.enum(["editor", "viewer"]),
});
// ✉️ 招待一覧の絞り込み。q は名前・メール・ドメイン・ロール・状態への
// 複数語・引用句・除外語、role / status / domain は完全一致、
// 発行・期限は範囲で絞る。
export const invitationListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべて。
    match: z
      .enum(["all", "name", "email", "domain", "role", "status"])
      .optional(),
    role: z.enum(["editor", "viewer"]).optional(),
    // 🚫 除外ロール（このロールを除く）。
    excludeRole: z.enum(["editor", "viewer"]).optional(),
    status: z.enum(["active", "expired"]).optional(),
    // 🚫 除外状態（この状態を除く）。
    excludeStatus: z.enum(["active", "expired"]).optional(),
    // 📧 メールドメインの完全一致。
    domain: z.string().trim().min(1).max(240).optional(),
    // 🚫 除外ドメイン（このドメインを除く）。
    excludeDomain: z.string().trim().min(1).max(240).optional(),
    // 🗓️ 発行年（UTC）と除外発行年。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔤 名前の文字数範囲（コードポイント数）。
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 ロール×状態の複合区分と除外複合区分。
    lifecycle: z
      .enum([
        "editor-active",
        "viewer-active",
        "editor-expired",
        "viewer-expired",
      ])
      .optional(),
    excludeLifecycle: z
      .enum([
        "editor-active",
        "viewer-active",
        "editor-expired",
        "viewer-expired",
      ])
      .optional(),
    // 🗓️ 期限年（UTC）と除外期限年。
    expiresYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeExpiresYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔤 メールの文字数範囲（コードポイント数）。
    minEmailLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxEmailLength: z.coerce.number().int().min(0).max(1000).optional(),
    // ⏳ 有効期間（日数）範囲。
    minValidityDays: z.coerce.number().min(0).max(36500).optional(),
    maxValidityDays: z.coerce.number().min(0).max(36500).optional(),
    // 🕒 発行日時の記録の有無。true / false の文字列だけを受け付ける。
    hasCreated: booleanQuery.optional(),
    // 🧩 記録区分（状態×発行日時記録）と除外記録区分。
    category: z
      .enum([
        "active-recorded",
        "active-missing",
        "expired-recorded",
        "expired-missing",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "active-recorded",
        "active-missing",
        "expired-recorded",
        "expired-missing",
      ])
      .optional(),
    // 🗓️ 発行年月・期限年月（UTC、YYYY-MM）とその除外。
    createdMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeCreatedMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    expiresMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeExpiresMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    // 🔤 @より前／ドメインの文字数範囲（コードポイント数）。
    minLocalLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLocalLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDomainLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxDomainLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 状態区分（ロール×状態×発行日時記録）と除外状態区分。
    stateCategory: z
      .enum([
        "editor-active-recorded",
        "viewer-active-recorded",
        "editor-active-missing",
        "viewer-active-missing",
        "editor-expired-recorded",
        "viewer-expired-recorded",
        "editor-expired-missing",
        "viewer-expired-missing",
      ])
      .optional(),
    excludeStateCategory: z
      .enum([
        "editor-active-recorded",
        "viewer-active-recorded",
        "editor-active-missing",
        "viewer-active-missing",
        "editor-expired-recorded",
        "viewer-expired-recorded",
        "editor-expired-missing",
        "viewer-expired-missing",
      ])
      .optional(),
    // 🗓️ 発行曜日・期限曜日（UTC、0=日曜）とその除外。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    expiresWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeExpiresWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 🗓️ 発行日・期限日（UTC、1〜31）とその除外。
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    expiresDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeExpiresDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 名前とメールの合計／最長項目／ドメインのラベル数の範囲。
    minTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDomainLabels: z.coerce.number().int().min(0).max(100).optional(),
    maxDomainLabels: z.coerce.number().int().min(0).max(100).optional(),
    // 🧩 詳細区分（ロール×状態×発行日時記録×ドメイン形状）と除外詳細区分。
    detailCategory: z
      .enum([
        "editor-active-recorded-multi",
        "editor-active-recorded-single",
        "viewer-active-recorded-multi",
        "viewer-active-recorded-single",
        "editor-active-missing-multi",
        "editor-active-missing-single",
        "viewer-active-missing-multi",
        "viewer-active-missing-single",
        "editor-expired-recorded-multi",
        "editor-expired-recorded-single",
        "viewer-expired-recorded-multi",
        "viewer-expired-recorded-single",
        "editor-expired-missing-multi",
        "editor-expired-missing-single",
        "viewer-expired-missing-multi",
        "viewer-expired-missing-single",
      ])
      .optional(),
    excludeDetailCategory: z
      .enum([
        "editor-active-recorded-multi",
        "editor-active-recorded-single",
        "viewer-active-recorded-multi",
        "viewer-active-recorded-single",
        "editor-active-missing-multi",
        "editor-active-missing-single",
        "viewer-active-missing-multi",
        "viewer-active-missing-single",
        "editor-expired-recorded-multi",
        "editor-expired-recorded-single",
        "viewer-expired-recorded-multi",
        "viewer-expired-recorded-single",
        "editor-expired-missing-multi",
        "editor-expired-missing-single",
        "viewer-expired-missing-multi",
        "viewer-expired-missing-single",
      ])
      .optional(),
    // 🕒 発行時・期限時（UTC、0〜23）とその除外。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    expiresHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeExpiresHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 名前・@より前・ドメインの合計／最短項目の文字数範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外拡張区分。
    extendedCategory: z
      .enum([
        "editor-active-recorded-multi-spaced",
        "editor-active-recorded-multi-compact",
        "editor-active-recorded-single-spaced",
        "editor-active-recorded-single-compact",
        "viewer-active-recorded-multi-spaced",
        "viewer-active-recorded-multi-compact",
        "viewer-active-recorded-single-spaced",
        "viewer-active-recorded-single-compact",
        "editor-active-missing-multi-spaced",
        "editor-active-missing-multi-compact",
        "editor-active-missing-single-spaced",
        "editor-active-missing-single-compact",
        "viewer-active-missing-multi-spaced",
        "viewer-active-missing-multi-compact",
        "viewer-active-missing-single-spaced",
        "viewer-active-missing-single-compact",
        "editor-expired-recorded-multi-spaced",
        "editor-expired-recorded-multi-compact",
        "editor-expired-recorded-single-spaced",
        "editor-expired-recorded-single-compact",
        "viewer-expired-recorded-multi-spaced",
        "viewer-expired-recorded-multi-compact",
        "viewer-expired-recorded-single-spaced",
        "viewer-expired-recorded-single-compact",
        "editor-expired-missing-multi-spaced",
        "editor-expired-missing-multi-compact",
        "editor-expired-missing-single-spaced",
        "editor-expired-missing-single-compact",
        "viewer-expired-missing-multi-spaced",
        "viewer-expired-missing-multi-compact",
        "viewer-expired-missing-single-spaced",
        "viewer-expired-missing-single-compact",
      ])
      .optional(),
    excludeExtendedCategory: z
      .enum([
        "editor-active-recorded-multi-spaced",
        "editor-active-recorded-multi-compact",
        "editor-active-recorded-single-spaced",
        "editor-active-recorded-single-compact",
        "viewer-active-recorded-multi-spaced",
        "viewer-active-recorded-multi-compact",
        "viewer-active-recorded-single-spaced",
        "viewer-active-recorded-single-compact",
        "editor-active-missing-multi-spaced",
        "editor-active-missing-multi-compact",
        "editor-active-missing-single-spaced",
        "editor-active-missing-single-compact",
        "viewer-active-missing-multi-spaced",
        "viewer-active-missing-multi-compact",
        "viewer-active-missing-single-spaced",
        "viewer-active-missing-single-compact",
        "editor-expired-recorded-multi-spaced",
        "editor-expired-recorded-multi-compact",
        "editor-expired-recorded-single-spaced",
        "editor-expired-recorded-single-compact",
        "viewer-expired-recorded-multi-spaced",
        "viewer-expired-recorded-multi-compact",
        "viewer-expired-recorded-single-spaced",
        "viewer-expired-recorded-single-compact",
        "editor-expired-missing-multi-spaced",
        "editor-expired-missing-multi-compact",
        "editor-expired-missing-single-spaced",
        "editor-expired-missing-single-compact",
        "viewer-expired-missing-multi-spaced",
        "viewer-expired-missing-multi-compact",
        "viewer-expired-missing-single-spaced",
        "viewer-expired-missing-single-compact",
      ])
      .optional(),
    // 🕒 発行分・期限分（UTC、0〜59）とその除外。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    expiresMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeExpiresMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 最長項目と最短項目の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 全区分（拡張区分×@より前のドットの有無）と除外全区分。
    fullCategory: z
      .enum([
        "editor-active-recorded-multi-spaced-dotted",
        "editor-active-recorded-multi-spaced-plain",
        "editor-active-recorded-multi-compact-dotted",
        "editor-active-recorded-multi-compact-plain",
        "editor-active-recorded-single-spaced-dotted",
        "editor-active-recorded-single-spaced-plain",
        "editor-active-recorded-single-compact-dotted",
        "editor-active-recorded-single-compact-plain",
        "viewer-active-recorded-multi-spaced-dotted",
        "viewer-active-recorded-multi-spaced-plain",
        "viewer-active-recorded-multi-compact-dotted",
        "viewer-active-recorded-multi-compact-plain",
        "viewer-active-recorded-single-spaced-dotted",
        "viewer-active-recorded-single-spaced-plain",
        "viewer-active-recorded-single-compact-dotted",
        "viewer-active-recorded-single-compact-plain",
        "editor-active-missing-multi-spaced-dotted",
        "editor-active-missing-multi-spaced-plain",
        "editor-active-missing-multi-compact-dotted",
        "editor-active-missing-multi-compact-plain",
        "editor-active-missing-single-spaced-dotted",
        "editor-active-missing-single-spaced-plain",
        "editor-active-missing-single-compact-dotted",
        "editor-active-missing-single-compact-plain",
        "viewer-active-missing-multi-spaced-dotted",
        "viewer-active-missing-multi-spaced-plain",
        "viewer-active-missing-multi-compact-dotted",
        "viewer-active-missing-multi-compact-plain",
        "viewer-active-missing-single-spaced-dotted",
        "viewer-active-missing-single-spaced-plain",
        "viewer-active-missing-single-compact-dotted",
        "viewer-active-missing-single-compact-plain",
        "editor-expired-recorded-multi-spaced-dotted",
        "editor-expired-recorded-multi-spaced-plain",
        "editor-expired-recorded-multi-compact-dotted",
        "editor-expired-recorded-multi-compact-plain",
        "editor-expired-recorded-single-spaced-dotted",
        "editor-expired-recorded-single-spaced-plain",
        "editor-expired-recorded-single-compact-dotted",
        "editor-expired-recorded-single-compact-plain",
        "viewer-expired-recorded-multi-spaced-dotted",
        "viewer-expired-recorded-multi-spaced-plain",
        "viewer-expired-recorded-multi-compact-dotted",
        "viewer-expired-recorded-multi-compact-plain",
        "viewer-expired-recorded-single-spaced-dotted",
        "viewer-expired-recorded-single-spaced-plain",
        "viewer-expired-recorded-single-compact-dotted",
        "viewer-expired-recorded-single-compact-plain",
        "editor-expired-missing-multi-spaced-dotted",
        "editor-expired-missing-multi-spaced-plain",
        "editor-expired-missing-multi-compact-dotted",
        "editor-expired-missing-multi-compact-plain",
        "editor-expired-missing-single-spaced-dotted",
        "editor-expired-missing-single-spaced-plain",
        "editor-expired-missing-single-compact-dotted",
        "editor-expired-missing-single-compact-plain",
        "viewer-expired-missing-multi-spaced-dotted",
        "viewer-expired-missing-multi-spaced-plain",
        "viewer-expired-missing-multi-compact-dotted",
        "viewer-expired-missing-multi-compact-plain",
        "viewer-expired-missing-single-spaced-dotted",
        "viewer-expired-missing-single-spaced-plain",
        "viewer-expired-missing-single-compact-dotted",
        "viewer-expired-missing-single-compact-plain",
      ])
      .optional(),
    excludeFullCategory: z
      .enum([
        "editor-active-recorded-multi-spaced-dotted",
        "editor-active-recorded-multi-spaced-plain",
        "editor-active-recorded-multi-compact-dotted",
        "editor-active-recorded-multi-compact-plain",
        "editor-active-recorded-single-spaced-dotted",
        "editor-active-recorded-single-spaced-plain",
        "editor-active-recorded-single-compact-dotted",
        "editor-active-recorded-single-compact-plain",
        "viewer-active-recorded-multi-spaced-dotted",
        "viewer-active-recorded-multi-spaced-plain",
        "viewer-active-recorded-multi-compact-dotted",
        "viewer-active-recorded-multi-compact-plain",
        "viewer-active-recorded-single-spaced-dotted",
        "viewer-active-recorded-single-spaced-plain",
        "viewer-active-recorded-single-compact-dotted",
        "viewer-active-recorded-single-compact-plain",
        "editor-active-missing-multi-spaced-dotted",
        "editor-active-missing-multi-spaced-plain",
        "editor-active-missing-multi-compact-dotted",
        "editor-active-missing-multi-compact-plain",
        "editor-active-missing-single-spaced-dotted",
        "editor-active-missing-single-spaced-plain",
        "editor-active-missing-single-compact-dotted",
        "editor-active-missing-single-compact-plain",
        "viewer-active-missing-multi-spaced-dotted",
        "viewer-active-missing-multi-spaced-plain",
        "viewer-active-missing-multi-compact-dotted",
        "viewer-active-missing-multi-compact-plain",
        "viewer-active-missing-single-spaced-dotted",
        "viewer-active-missing-single-spaced-plain",
        "viewer-active-missing-single-compact-dotted",
        "viewer-active-missing-single-compact-plain",
        "editor-expired-recorded-multi-spaced-dotted",
        "editor-expired-recorded-multi-spaced-plain",
        "editor-expired-recorded-multi-compact-dotted",
        "editor-expired-recorded-multi-compact-plain",
        "editor-expired-recorded-single-spaced-dotted",
        "editor-expired-recorded-single-spaced-plain",
        "editor-expired-recorded-single-compact-dotted",
        "editor-expired-recorded-single-compact-plain",
        "viewer-expired-recorded-multi-spaced-dotted",
        "viewer-expired-recorded-multi-spaced-plain",
        "viewer-expired-recorded-multi-compact-dotted",
        "viewer-expired-recorded-multi-compact-plain",
        "viewer-expired-recorded-single-spaced-dotted",
        "viewer-expired-recorded-single-spaced-plain",
        "viewer-expired-recorded-single-compact-dotted",
        "viewer-expired-recorded-single-compact-plain",
        "editor-expired-missing-multi-spaced-dotted",
        "editor-expired-missing-multi-spaced-plain",
        "editor-expired-missing-multi-compact-dotted",
        "editor-expired-missing-multi-compact-plain",
        "editor-expired-missing-single-spaced-dotted",
        "editor-expired-missing-single-spaced-plain",
        "editor-expired-missing-single-compact-dotted",
        "editor-expired-missing-single-compact-plain",
        "viewer-expired-missing-multi-spaced-dotted",
        "viewer-expired-missing-multi-spaced-plain",
        "viewer-expired-missing-multi-compact-dotted",
        "viewer-expired-missing-multi-compact-plain",
        "viewer-expired-missing-single-spaced-dotted",
        "viewer-expired-missing-single-spaced-plain",
        "viewer-expired-missing-single-compact-dotted",
        "viewer-expired-missing-single-compact-plain",
      ])
      .optional(),
    // 🕒 発行秒・期限秒（UTC、0〜59）とその除外。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    expiresSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeExpiresSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 中央値項目（名前・@より前・ドメインの真ん中）の文字数範囲。
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔤 名前の単語数（空白区切り）の範囲。
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 完全区分（全区分×ドメインの数字の有無）と除外完全区分。
    completeCategory: z
      .enum([
        "editor-active-recorded-multi-spaced-dotted-domain-digit",
        "editor-active-recorded-multi-spaced-dotted-domain-nodigit",
        "editor-active-recorded-multi-spaced-plain-domain-digit",
        "editor-active-recorded-multi-spaced-plain-domain-nodigit",
        "editor-active-recorded-multi-compact-dotted-domain-digit",
        "editor-active-recorded-multi-compact-dotted-domain-nodigit",
        "editor-active-recorded-multi-compact-plain-domain-digit",
        "editor-active-recorded-multi-compact-plain-domain-nodigit",
        "editor-active-recorded-single-spaced-dotted-domain-digit",
        "editor-active-recorded-single-spaced-dotted-domain-nodigit",
        "editor-active-recorded-single-spaced-plain-domain-digit",
        "editor-active-recorded-single-spaced-plain-domain-nodigit",
        "editor-active-recorded-single-compact-dotted-domain-digit",
        "editor-active-recorded-single-compact-dotted-domain-nodigit",
        "editor-active-recorded-single-compact-plain-domain-digit",
        "editor-active-recorded-single-compact-plain-domain-nodigit",
        "viewer-active-recorded-multi-spaced-dotted-domain-digit",
        "viewer-active-recorded-multi-spaced-dotted-domain-nodigit",
        "viewer-active-recorded-multi-spaced-plain-domain-digit",
        "viewer-active-recorded-multi-spaced-plain-domain-nodigit",
        "viewer-active-recorded-multi-compact-dotted-domain-digit",
        "viewer-active-recorded-multi-compact-dotted-domain-nodigit",
        "viewer-active-recorded-multi-compact-plain-domain-digit",
        "viewer-active-recorded-multi-compact-plain-domain-nodigit",
        "viewer-active-recorded-single-spaced-dotted-domain-digit",
        "viewer-active-recorded-single-spaced-dotted-domain-nodigit",
        "viewer-active-recorded-single-spaced-plain-domain-digit",
        "viewer-active-recorded-single-spaced-plain-domain-nodigit",
        "viewer-active-recorded-single-compact-dotted-domain-digit",
        "viewer-active-recorded-single-compact-dotted-domain-nodigit",
        "viewer-active-recorded-single-compact-plain-domain-digit",
        "viewer-active-recorded-single-compact-plain-domain-nodigit",
        "editor-active-missing-multi-spaced-dotted-domain-digit",
        "editor-active-missing-multi-spaced-dotted-domain-nodigit",
        "editor-active-missing-multi-spaced-plain-domain-digit",
        "editor-active-missing-multi-spaced-plain-domain-nodigit",
        "editor-active-missing-multi-compact-dotted-domain-digit",
        "editor-active-missing-multi-compact-dotted-domain-nodigit",
        "editor-active-missing-multi-compact-plain-domain-digit",
        "editor-active-missing-multi-compact-plain-domain-nodigit",
        "editor-active-missing-single-spaced-dotted-domain-digit",
        "editor-active-missing-single-spaced-dotted-domain-nodigit",
        "editor-active-missing-single-spaced-plain-domain-digit",
        "editor-active-missing-single-spaced-plain-domain-nodigit",
        "editor-active-missing-single-compact-dotted-domain-digit",
        "editor-active-missing-single-compact-dotted-domain-nodigit",
        "editor-active-missing-single-compact-plain-domain-digit",
        "editor-active-missing-single-compact-plain-domain-nodigit",
        "viewer-active-missing-multi-spaced-dotted-domain-digit",
        "viewer-active-missing-multi-spaced-dotted-domain-nodigit",
        "viewer-active-missing-multi-spaced-plain-domain-digit",
        "viewer-active-missing-multi-spaced-plain-domain-nodigit",
        "viewer-active-missing-multi-compact-dotted-domain-digit",
        "viewer-active-missing-multi-compact-dotted-domain-nodigit",
        "viewer-active-missing-multi-compact-plain-domain-digit",
        "viewer-active-missing-multi-compact-plain-domain-nodigit",
        "viewer-active-missing-single-spaced-dotted-domain-digit",
        "viewer-active-missing-single-spaced-dotted-domain-nodigit",
        "viewer-active-missing-single-spaced-plain-domain-digit",
        "viewer-active-missing-single-spaced-plain-domain-nodigit",
        "viewer-active-missing-single-compact-dotted-domain-digit",
        "viewer-active-missing-single-compact-dotted-domain-nodigit",
        "viewer-active-missing-single-compact-plain-domain-digit",
        "viewer-active-missing-single-compact-plain-domain-nodigit",
        "editor-expired-recorded-multi-spaced-dotted-domain-digit",
        "editor-expired-recorded-multi-spaced-dotted-domain-nodigit",
        "editor-expired-recorded-multi-spaced-plain-domain-digit",
        "editor-expired-recorded-multi-spaced-plain-domain-nodigit",
        "editor-expired-recorded-multi-compact-dotted-domain-digit",
        "editor-expired-recorded-multi-compact-dotted-domain-nodigit",
        "editor-expired-recorded-multi-compact-plain-domain-digit",
        "editor-expired-recorded-multi-compact-plain-domain-nodigit",
        "editor-expired-recorded-single-spaced-dotted-domain-digit",
        "editor-expired-recorded-single-spaced-dotted-domain-nodigit",
        "editor-expired-recorded-single-spaced-plain-domain-digit",
        "editor-expired-recorded-single-spaced-plain-domain-nodigit",
        "editor-expired-recorded-single-compact-dotted-domain-digit",
        "editor-expired-recorded-single-compact-dotted-domain-nodigit",
        "editor-expired-recorded-single-compact-plain-domain-digit",
        "editor-expired-recorded-single-compact-plain-domain-nodigit",
        "viewer-expired-recorded-multi-spaced-dotted-domain-digit",
        "viewer-expired-recorded-multi-spaced-dotted-domain-nodigit",
        "viewer-expired-recorded-multi-spaced-plain-domain-digit",
        "viewer-expired-recorded-multi-spaced-plain-domain-nodigit",
        "viewer-expired-recorded-multi-compact-dotted-domain-digit",
        "viewer-expired-recorded-multi-compact-dotted-domain-nodigit",
        "viewer-expired-recorded-multi-compact-plain-domain-digit",
        "viewer-expired-recorded-multi-compact-plain-domain-nodigit",
        "viewer-expired-recorded-single-spaced-dotted-domain-digit",
        "viewer-expired-recorded-single-spaced-dotted-domain-nodigit",
        "viewer-expired-recorded-single-spaced-plain-domain-digit",
        "viewer-expired-recorded-single-spaced-plain-domain-nodigit",
        "viewer-expired-recorded-single-compact-dotted-domain-digit",
        "viewer-expired-recorded-single-compact-dotted-domain-nodigit",
        "viewer-expired-recorded-single-compact-plain-domain-digit",
        "viewer-expired-recorded-single-compact-plain-domain-nodigit",
        "editor-expired-missing-multi-spaced-dotted-domain-digit",
        "editor-expired-missing-multi-spaced-dotted-domain-nodigit",
        "editor-expired-missing-multi-spaced-plain-domain-digit",
        "editor-expired-missing-multi-spaced-plain-domain-nodigit",
        "editor-expired-missing-multi-compact-dotted-domain-digit",
        "editor-expired-missing-multi-compact-dotted-domain-nodigit",
        "editor-expired-missing-multi-compact-plain-domain-digit",
        "editor-expired-missing-multi-compact-plain-domain-nodigit",
        "editor-expired-missing-single-spaced-dotted-domain-digit",
        "editor-expired-missing-single-spaced-dotted-domain-nodigit",
        "editor-expired-missing-single-spaced-plain-domain-digit",
        "editor-expired-missing-single-spaced-plain-domain-nodigit",
        "editor-expired-missing-single-compact-dotted-domain-digit",
        "editor-expired-missing-single-compact-dotted-domain-nodigit",
        "editor-expired-missing-single-compact-plain-domain-digit",
        "editor-expired-missing-single-compact-plain-domain-nodigit",
        "viewer-expired-missing-multi-spaced-dotted-domain-digit",
        "viewer-expired-missing-multi-spaced-dotted-domain-nodigit",
        "viewer-expired-missing-multi-spaced-plain-domain-digit",
        "viewer-expired-missing-multi-spaced-plain-domain-nodigit",
        "viewer-expired-missing-multi-compact-dotted-domain-digit",
        "viewer-expired-missing-multi-compact-dotted-domain-nodigit",
        "viewer-expired-missing-multi-compact-plain-domain-digit",
        "viewer-expired-missing-multi-compact-plain-domain-nodigit",
        "viewer-expired-missing-single-spaced-dotted-domain-digit",
        "viewer-expired-missing-single-spaced-dotted-domain-nodigit",
        "viewer-expired-missing-single-spaced-plain-domain-digit",
        "viewer-expired-missing-single-spaced-plain-domain-nodigit",
        "viewer-expired-missing-single-compact-dotted-domain-digit",
        "viewer-expired-missing-single-compact-dotted-domain-nodigit",
        "viewer-expired-missing-single-compact-plain-domain-digit",
        "viewer-expired-missing-single-compact-plain-domain-nodigit",
      ])
      .optional(),
    excludeCompleteCategory: z
      .enum([
        "editor-active-recorded-multi-spaced-dotted-domain-digit",
        "editor-active-recorded-multi-spaced-dotted-domain-nodigit",
        "editor-active-recorded-multi-spaced-plain-domain-digit",
        "editor-active-recorded-multi-spaced-plain-domain-nodigit",
        "editor-active-recorded-multi-compact-dotted-domain-digit",
        "editor-active-recorded-multi-compact-dotted-domain-nodigit",
        "editor-active-recorded-multi-compact-plain-domain-digit",
        "editor-active-recorded-multi-compact-plain-domain-nodigit",
        "editor-active-recorded-single-spaced-dotted-domain-digit",
        "editor-active-recorded-single-spaced-dotted-domain-nodigit",
        "editor-active-recorded-single-spaced-plain-domain-digit",
        "editor-active-recorded-single-spaced-plain-domain-nodigit",
        "editor-active-recorded-single-compact-dotted-domain-digit",
        "editor-active-recorded-single-compact-dotted-domain-nodigit",
        "editor-active-recorded-single-compact-plain-domain-digit",
        "editor-active-recorded-single-compact-plain-domain-nodigit",
        "viewer-active-recorded-multi-spaced-dotted-domain-digit",
        "viewer-active-recorded-multi-spaced-dotted-domain-nodigit",
        "viewer-active-recorded-multi-spaced-plain-domain-digit",
        "viewer-active-recorded-multi-spaced-plain-domain-nodigit",
        "viewer-active-recorded-multi-compact-dotted-domain-digit",
        "viewer-active-recorded-multi-compact-dotted-domain-nodigit",
        "viewer-active-recorded-multi-compact-plain-domain-digit",
        "viewer-active-recorded-multi-compact-plain-domain-nodigit",
        "viewer-active-recorded-single-spaced-dotted-domain-digit",
        "viewer-active-recorded-single-spaced-dotted-domain-nodigit",
        "viewer-active-recorded-single-spaced-plain-domain-digit",
        "viewer-active-recorded-single-spaced-plain-domain-nodigit",
        "viewer-active-recorded-single-compact-dotted-domain-digit",
        "viewer-active-recorded-single-compact-dotted-domain-nodigit",
        "viewer-active-recorded-single-compact-plain-domain-digit",
        "viewer-active-recorded-single-compact-plain-domain-nodigit",
        "editor-active-missing-multi-spaced-dotted-domain-digit",
        "editor-active-missing-multi-spaced-dotted-domain-nodigit",
        "editor-active-missing-multi-spaced-plain-domain-digit",
        "editor-active-missing-multi-spaced-plain-domain-nodigit",
        "editor-active-missing-multi-compact-dotted-domain-digit",
        "editor-active-missing-multi-compact-dotted-domain-nodigit",
        "editor-active-missing-multi-compact-plain-domain-digit",
        "editor-active-missing-multi-compact-plain-domain-nodigit",
        "editor-active-missing-single-spaced-dotted-domain-digit",
        "editor-active-missing-single-spaced-dotted-domain-nodigit",
        "editor-active-missing-single-spaced-plain-domain-digit",
        "editor-active-missing-single-spaced-plain-domain-nodigit",
        "editor-active-missing-single-compact-dotted-domain-digit",
        "editor-active-missing-single-compact-dotted-domain-nodigit",
        "editor-active-missing-single-compact-plain-domain-digit",
        "editor-active-missing-single-compact-plain-domain-nodigit",
        "viewer-active-missing-multi-spaced-dotted-domain-digit",
        "viewer-active-missing-multi-spaced-dotted-domain-nodigit",
        "viewer-active-missing-multi-spaced-plain-domain-digit",
        "viewer-active-missing-multi-spaced-plain-domain-nodigit",
        "viewer-active-missing-multi-compact-dotted-domain-digit",
        "viewer-active-missing-multi-compact-dotted-domain-nodigit",
        "viewer-active-missing-multi-compact-plain-domain-digit",
        "viewer-active-missing-multi-compact-plain-domain-nodigit",
        "viewer-active-missing-single-spaced-dotted-domain-digit",
        "viewer-active-missing-single-spaced-dotted-domain-nodigit",
        "viewer-active-missing-single-spaced-plain-domain-digit",
        "viewer-active-missing-single-spaced-plain-domain-nodigit",
        "viewer-active-missing-single-compact-dotted-domain-digit",
        "viewer-active-missing-single-compact-dotted-domain-nodigit",
        "viewer-active-missing-single-compact-plain-domain-digit",
        "viewer-active-missing-single-compact-plain-domain-nodigit",
        "editor-expired-recorded-multi-spaced-dotted-domain-digit",
        "editor-expired-recorded-multi-spaced-dotted-domain-nodigit",
        "editor-expired-recorded-multi-spaced-plain-domain-digit",
        "editor-expired-recorded-multi-spaced-plain-domain-nodigit",
        "editor-expired-recorded-multi-compact-dotted-domain-digit",
        "editor-expired-recorded-multi-compact-dotted-domain-nodigit",
        "editor-expired-recorded-multi-compact-plain-domain-digit",
        "editor-expired-recorded-multi-compact-plain-domain-nodigit",
        "editor-expired-recorded-single-spaced-dotted-domain-digit",
        "editor-expired-recorded-single-spaced-dotted-domain-nodigit",
        "editor-expired-recorded-single-spaced-plain-domain-digit",
        "editor-expired-recorded-single-spaced-plain-domain-nodigit",
        "editor-expired-recorded-single-compact-dotted-domain-digit",
        "editor-expired-recorded-single-compact-dotted-domain-nodigit",
        "editor-expired-recorded-single-compact-plain-domain-digit",
        "editor-expired-recorded-single-compact-plain-domain-nodigit",
        "viewer-expired-recorded-multi-spaced-dotted-domain-digit",
        "viewer-expired-recorded-multi-spaced-dotted-domain-nodigit",
        "viewer-expired-recorded-multi-spaced-plain-domain-digit",
        "viewer-expired-recorded-multi-spaced-plain-domain-nodigit",
        "viewer-expired-recorded-multi-compact-dotted-domain-digit",
        "viewer-expired-recorded-multi-compact-dotted-domain-nodigit",
        "viewer-expired-recorded-multi-compact-plain-domain-digit",
        "viewer-expired-recorded-multi-compact-plain-domain-nodigit",
        "viewer-expired-recorded-single-spaced-dotted-domain-digit",
        "viewer-expired-recorded-single-spaced-dotted-domain-nodigit",
        "viewer-expired-recorded-single-spaced-plain-domain-digit",
        "viewer-expired-recorded-single-spaced-plain-domain-nodigit",
        "viewer-expired-recorded-single-compact-dotted-domain-digit",
        "viewer-expired-recorded-single-compact-dotted-domain-nodigit",
        "viewer-expired-recorded-single-compact-plain-domain-digit",
        "viewer-expired-recorded-single-compact-plain-domain-nodigit",
        "editor-expired-missing-multi-spaced-dotted-domain-digit",
        "editor-expired-missing-multi-spaced-dotted-domain-nodigit",
        "editor-expired-missing-multi-spaced-plain-domain-digit",
        "editor-expired-missing-multi-spaced-plain-domain-nodigit",
        "editor-expired-missing-multi-compact-dotted-domain-digit",
        "editor-expired-missing-multi-compact-dotted-domain-nodigit",
        "editor-expired-missing-multi-compact-plain-domain-digit",
        "editor-expired-missing-multi-compact-plain-domain-nodigit",
        "editor-expired-missing-single-spaced-dotted-domain-digit",
        "editor-expired-missing-single-spaced-dotted-domain-nodigit",
        "editor-expired-missing-single-spaced-plain-domain-digit",
        "editor-expired-missing-single-spaced-plain-domain-nodigit",
        "editor-expired-missing-single-compact-dotted-domain-digit",
        "editor-expired-missing-single-compact-dotted-domain-nodigit",
        "editor-expired-missing-single-compact-plain-domain-digit",
        "editor-expired-missing-single-compact-plain-domain-nodigit",
        "viewer-expired-missing-multi-spaced-dotted-domain-digit",
        "viewer-expired-missing-multi-spaced-dotted-domain-nodigit",
        "viewer-expired-missing-multi-spaced-plain-domain-digit",
        "viewer-expired-missing-multi-spaced-plain-domain-nodigit",
        "viewer-expired-missing-multi-compact-dotted-domain-digit",
        "viewer-expired-missing-multi-compact-dotted-domain-nodigit",
        "viewer-expired-missing-multi-compact-plain-domain-digit",
        "viewer-expired-missing-multi-compact-plain-domain-nodigit",
        "viewer-expired-missing-single-spaced-dotted-domain-digit",
        "viewer-expired-missing-single-spaced-dotted-domain-nodigit",
        "viewer-expired-missing-single-spaced-plain-domain-digit",
        "viewer-expired-missing-single-spaced-plain-domain-nodigit",
        "viewer-expired-missing-single-compact-dotted-domain-digit",
        "viewer-expired-missing-single-compact-dotted-domain-nodigit",
        "viewer-expired-missing-single-compact-plain-domain-digit",
        "viewer-expired-missing-single-compact-plain-domain-nodigit",
      ])
      .optional(),
    // 🕒 発行ミリ秒・期限ミリ秒（UTC、0〜999）とその除外。
    createdMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeCreatedMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    expiresMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeExpiresMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    // 📧 トップレベルドメインの文字数と除外。
    tldLength: z.coerce.number().int().min(0).max(1000).optional(),
    excludeTldLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔤 @より前の区分数・名前の最長単語の文字数の範囲。
    minLocalSegments: z.coerce.number().int().min(0).max(1000).optional(),
    maxLocalSegments: z.coerce.number().int().min(0).max(1000).optional(),
    minNameLongestWordLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLongestWordLength: z.coerce.number().int().min(0).max(1000).optional(),
    sort: z
      .enum([
        "created-asc",
        "created-desc",
        "expires-asc",
        "expires-desc",
        "name-asc",
        "name-desc",
        "email-asc",
        "email-desc",
        "relevance",
        "role",
        "role-desc",
        "domain-asc",
        "domain-desc",
        "name-length-asc",
        "name-length-desc",
        "email-length-asc",
        "email-length-desc",
        "active-first",
        "expired-first",
        "lifecycle",
        "lifecycle-desc",
        "domain-length-asc",
        "domain-length-desc",
        "validity-asc",
        "validity-desc",
        "category",
        "category-desc",
        "created-month-asc",
        "created-month-desc",
        "expires-month-asc",
        "expires-month-desc",
        "local-length-asc",
        "local-length-desc",
        "state-category",
        "state-category-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "expires-weekday-asc",
        "expires-weekday-desc",
        "created-day-asc",
        "created-day-desc",
        "expires-day-asc",
        "expires-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "domain-labels-asc",
        "domain-labels-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "expires-hour-asc",
        "expires-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "expires-minute-asc",
        "expires-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "expires-second-asc",
        "expires-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "complete-category",
        "complete-category-desc",
        "created-millisecond-asc",
        "created-millisecond-desc",
        "expires-millisecond-asc",
        "expires-millisecond-desc",
        "tld-length-asc",
        "tld-length-desc",
        "local-segments-asc",
        "local-segments-desc",
        "name-longest-word-asc",
        "name-longest-word-desc",
      ])
      .optional(),
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    expiresFrom: isoDateTime.optional(),
    expiresTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine(
    (query) =>
      !query.expiresFrom ||
      !query.expiresTo ||
      query.expiresFrom <= query.expiresTo,
    { message: "expiresFrom must be before expiresTo" },
  )
  .refine((query) => !query.role || query.role !== query.excludeRole, {
    message: "role and excludeRole must differ",
  })
  .refine(
    (query) =>
      query.hasCreated !== false || (!query.createdFrom && !query.createdTo),
    { message: "created period requires recorded invitations" },
  )
  .refine((query) => !query.status || query.status !== query.excludeStatus, {
    message: "status and excludeStatus must differ",
  })
  .refine(
    (query) =>
      !query.domain ||
      !query.excludeDomain ||
      query.domain.trim().toLowerCase() !==
        query.excludeDomain.trim().toLowerCase(),
    { message: "domain and excludeDomain must differ" },
  )
  .refine(
    (query) =>
      query.createdYear === undefined ||
      query.createdYear !== query.excludeCreatedYear,
    { message: "createdYear and excludeCreatedYear must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdYear === undefined &&
        query.excludeCreatedYear === undefined),
    { message: "created year requires recorded invitations" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) => !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  .refine(
    (query) => {
      if (!query.lifecycle) return true;
      const [role, status] = query.lifecycle.split("-");
      return (
        (!query.role || query.role === role) &&
        query.excludeRole !== role &&
        (!query.status || query.status === status) &&
        query.excludeStatus !== status
      );
    },
    { message: "lifecycle conflicts with role or status filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeLifecycle) return true;
      const [role, status] = query.excludeLifecycle.split("-");
      return !(query.role === role && query.status === status);
    },
    { message: "excludeLifecycle conflicts with role and status filters" },
  )
  .refine(
    (query) =>
      query.expiresYear === undefined ||
      query.expiresYear !== query.excludeExpiresYear,
    { message: "expiresYear and excludeExpiresYear must differ" },
  )
  .refine(
    (query) =>
      query.minEmailLength === undefined ||
      query.maxEmailLength === undefined ||
      query.minEmailLength <= query.maxEmailLength,
    { message: "minEmailLength must not exceed maxEmailLength" },
  )
  .refine(
    (query) =>
      query.minValidityDays === undefined ||
      query.maxValidityDays === undefined ||
      query.minValidityDays <= query.maxValidityDays,
    { message: "minValidityDays must not exceed maxValidityDays" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.minValidityDays === undefined &&
        query.maxValidityDays === undefined),
    { message: "validity period requires recorded invitations" },
  )
  .refine(
    (query) => !query.category || query.category !== query.excludeCategory,
    { message: "category and excludeCategory must differ" },
  )
  .refine(
    (query) => {
      if (!query.category) return true;
      const [status, record] = query.category.split("-");
      return (
        (!query.status || query.status === status) &&
        query.excludeStatus !== status &&
        (query.hasCreated === undefined ||
          query.hasCreated === (record === "recorded"))
      );
    },
    { message: "category conflicts with status or record filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeCategory) return true;
      const [status, record] = query.excludeCategory.split("-");
      return !(
        query.status === status &&
        query.hasCreated === (record === "recorded")
      );
    },
    { message: "excludeCategory conflicts with status and record filters" },
  )
  .refine(
    (query) =>
      !query.createdMonth || query.createdMonth !== query.excludeCreatedMonth,
    { message: "createdMonth and excludeCreatedMonth must differ" },
  )
  .refine(
    (query) =>
      !query.expiresMonth || query.expiresMonth !== query.excludeExpiresMonth,
    { message: "expiresMonth and excludeExpiresMonth must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (!query.createdMonth && !query.excludeCreatedMonth),
    { message: "created month requires recorded invitations" },
  )
  .refine(
    (query) => {
      if (!query.createdMonth) return true;
      const year = Number(query.createdMonth.slice(0, 4));
      return (
        (query.createdYear === undefined || query.createdYear === year) &&
        query.excludeCreatedYear !== year
      );
    },
    { message: "createdMonth conflicts with created year filters" },
  )
  .refine(
    (query) => {
      if (!query.expiresMonth) return true;
      const year = Number(query.expiresMonth.slice(0, 4));
      return (
        (query.expiresYear === undefined || query.expiresYear === year) &&
        query.excludeExpiresYear !== year
      );
    },
    { message: "expiresMonth conflicts with expiry year filters" },
  )
  .refine(
    (query) =>
      query.minLocalLength === undefined ||
      query.maxLocalLength === undefined ||
      query.minLocalLength <= query.maxLocalLength,
    { message: "minLocalLength must not exceed maxLocalLength" },
  )
  .refine(
    (query) =>
      query.minDomainLength === undefined ||
      query.maxDomainLength === undefined ||
      query.minDomainLength <= query.maxDomainLength,
    { message: "minDomainLength must not exceed maxDomainLength" },
  )
  .refine(
    (query) =>
      !query.stateCategory ||
      query.stateCategory !== query.excludeStateCategory,
    { message: "stateCategory and excludeStateCategory must differ" },
  )
  .refine(
    (query) => {
      if (!query.stateCategory) return true;
      const [role, status, record] = query.stateCategory.split("-");
      return (
        (!query.role || query.role === role) &&
        query.excludeRole !== role &&
        (!query.status || query.status === status) &&
        query.excludeStatus !== status &&
        (query.hasCreated === undefined ||
          query.hasCreated === (record === "recorded")) &&
        (!query.lifecycle || query.lifecycle === `${role}-${status}`) &&
        query.excludeLifecycle !== `${role}-${status}` &&
        (!query.category || query.category === `${status}-${record}`) &&
        query.excludeCategory !== `${status}-${record}`
      );
    },
    { message: "stateCategory conflicts with role, status or record filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeStateCategory) return true;
      const [role, status, record] = query.excludeStateCategory.split("-");
      const recorded = record === "recorded";
      return !(
        (query.role === role &&
          query.status === status &&
          query.hasCreated === recorded) ||
        (query.lifecycle === `${role}-${status}` &&
          query.hasCreated === recorded) ||
        (query.category === `${status}-${record}` && query.role === role)
      );
    },
    {
      message:
        "excludeStateCategory conflicts with role, status and record filters",
    },
  )
  .refine(
    (query) =>
      query.createdWeekday === undefined ||
      query.createdWeekday !== query.excludeCreatedWeekday,
    { message: "createdWeekday and excludeCreatedWeekday must differ" },
  )
  .refine(
    (query) =>
      query.expiresWeekday === undefined ||
      query.expiresWeekday !== query.excludeExpiresWeekday,
    { message: "expiresWeekday and excludeExpiresWeekday must differ" },
  )
  .refine(
    (query) =>
      query.createdDay === undefined ||
      query.createdDay !== query.excludeCreatedDay,
    { message: "createdDay and excludeCreatedDay must differ" },
  )
  .refine(
    (query) =>
      query.expiresDay === undefined ||
      query.expiresDay !== query.excludeExpiresDay,
    { message: "expiresDay and excludeExpiresDay must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdWeekday === undefined &&
        query.excludeCreatedWeekday === undefined &&
        query.createdDay === undefined &&
        query.excludeCreatedDay === undefined),
    { message: "created weekday and day require recorded invitations" },
  )
  .refine(
    (query) => {
      // 🗓️ 発行日・期限日はその年月に無い日を指定できない
      // （2 月はうるう年を許容する）。
      const fits = (month: string | undefined, day: number | undefined) => {
        if (!month || day === undefined) return true;
        const year = Number(month.slice(0, 4));
        const monthNumber = Number(month.slice(5, 7));
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return day <= days[monthNumber - 1];
      };
      return (
        fits(query.createdMonth, query.createdDay) &&
        fits(query.expiresMonth, query.expiresDay)
      );
    },
    { message: "day does not exist in the specified month" },
  )
  .refine(
    (query) =>
      query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength,
    { message: "minTotalLength must not exceed maxTotalLength" },
  )
  .refine(
    (query) =>
      query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength,
    { message: "minLongestLength must not exceed maxLongestLength" },
  )
  .refine(
    (query) =>
      query.minDomainLabels === undefined ||
      query.maxDomainLabels === undefined ||
      query.minDomainLabels <= query.maxDomainLabels,
    { message: "minDomainLabels must not exceed maxDomainLabels" },
  )
  .refine(
    (query) => {
      // 🔤 合計（名前＋メール）と個別の文字数範囲の矛盾。
      if (
        query.maxTotalLength !== undefined &&
        (query.minNameLength || 0) + (query.minEmailLength || 0) >
          query.maxTotalLength
      )
        return false;
      if (
        query.minTotalLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxEmailLength !== undefined &&
        query.minTotalLength > query.maxNameLength + query.maxEmailLength
      )
        return false;
      // 🔤 最長項目（名前・@より前・ドメイン）と個別範囲の矛盾。
      if (
        query.maxLongestLength !== undefined &&
        ((query.minNameLength || 0) > query.maxLongestLength ||
          (query.minLocalLength || 0) > query.maxLongestLength ||
          (query.minDomainLength || 0) > query.maxLongestLength)
      )
        return false;
      if (
        query.minLongestLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxLocalLength !== undefined &&
        query.maxDomainLength !== undefined &&
        query.minLongestLength >
          Math.max(
            query.maxNameLength,
            query.maxLocalLength,
            query.maxDomainLength,
          )
      )
        return false;
      // 🔤 最長項目は合計を超えない。
      return !(
        query.minLongestLength !== undefined &&
        query.maxTotalLength !== undefined &&
        query.minLongestLength > query.maxTotalLength
      );
    },
    { message: "total or longest length conflicts with length filters" },
  )
  .refine(
    (query) => {
      // 📧 ドメインのラベル数とドメイン・ドメイン文字数の矛盾。
      if (query.domain) {
        const labels = query.domain.trim().toLowerCase().split(".").length;
        if (
          (query.minDomainLabels !== undefined &&
            labels < query.minDomainLabels) ||
          (query.maxDomainLabels !== undefined &&
            labels > query.maxDomainLabels)
        )
          return false;
      }
      return !(
        (query.minDomainLabels !== undefined &&
          query.minDomainLabels >= 1 &&
          query.maxDomainLength === 0) ||
        (query.maxDomainLabels === 0 &&
          query.minDomainLength !== undefined &&
          query.minDomainLength >= 1)
      );
    },
    { message: "domain labels conflict with domain or domain length" },
  )
  .refine(
    (query) =>
      !query.detailCategory ||
      query.detailCategory !== query.excludeDetailCategory,
    { message: "detailCategory and excludeDetailCategory must differ" },
  )
  .refine(
    (query) => {
      if (!query.detailCategory) return true;
      const [role, status, record, shape] = query.detailCategory.split("-");
      // 📧 ドメイン形状はラベル数範囲・ドメイン完全一致からも決まる。
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      return (
        (!query.role || query.role === role) &&
        query.excludeRole !== role &&
        (!query.status || query.status === status) &&
        query.excludeStatus !== status &&
        (query.hasCreated === undefined ||
          query.hasCreated === (record === "recorded")) &&
        (!query.lifecycle || query.lifecycle === `${role}-${status}`) &&
        query.excludeLifecycle !== `${role}-${status}` &&
        (!query.category || query.category === `${status}-${record}`) &&
        query.excludeCategory !== `${status}-${record}` &&
        (!query.stateCategory ||
          query.stateCategory === `${role}-${status}-${record}`) &&
        query.excludeStateCategory !== `${role}-${status}-${record}` &&
        (!shapeFromLabels || shapeFromLabels === shape) &&
        (!shapeFromDomain || shapeFromDomain === shape)
      );
    },
    {
      message:
        "detailCategory conflicts with role, status, record or domain shape filters",
    },
  )
  .refine(
    (query) => {
      if (!query.excludeDetailCategory) return true;
      const [role, status, record, shape] =
        query.excludeDetailCategory.split("-");
      const recorded = record === "recorded";
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      const shapeFixed = shapeFromLabels || shapeFromDomain;
      return !(
        (query.role === role &&
          query.status === status &&
          query.hasCreated === recorded &&
          shapeFixed === shape) ||
        (query.stateCategory === `${role}-${status}-${record}` &&
          shapeFixed === shape) ||
        (query.lifecycle === `${role}-${status}` &&
          query.hasCreated === recorded &&
          shapeFixed === shape) ||
        (query.category === `${status}-${record}` &&
          query.role === role &&
          shapeFixed === shape)
      );
    },
    {
      message:
        "excludeDetailCategory conflicts with role, status, record and domain shape filters",
    },
  )
  .refine(
    (query) =>
      query.createdHour === undefined ||
      query.createdHour !== query.excludeCreatedHour,
    { message: "createdHour and excludeCreatedHour must differ" },
  )
  .refine(
    (query) =>
      query.expiresHour === undefined ||
      query.expiresHour !== query.excludeExpiresHour,
    { message: "expiresHour and excludeExpiresHour must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdHour === undefined &&
        query.excludeCreatedHour === undefined),
    { message: "created hour requires recorded invitations" },
  )
  .refine(
    (query) =>
      query.minCombinedLength === undefined ||
      query.maxCombinedLength === undefined ||
      query.minCombinedLength <= query.maxCombinedLength,
    { message: "minCombinedLength must not exceed maxCombinedLength" },
  )
  .refine(
    (query) =>
      query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength,
    { message: "minShortestLength must not exceed maxShortestLength" },
  )
  .refine(
    (query) => {
      // 🔤 合計（名前・@より前・ドメイン）と個別範囲の矛盾。
      if (
        query.maxCombinedLength !== undefined &&
        (query.minNameLength || 0) +
          (query.minLocalLength || 0) +
          (query.minDomainLength || 0) >
          query.maxCombinedLength
      )
        return false;
      if (
        query.minCombinedLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxLocalLength !== undefined &&
        query.maxDomainLength !== undefined &&
        query.minCombinedLength >
          query.maxNameLength + query.maxLocalLength + query.maxDomainLength
      )
        return false;
      // 🔤 合計は名前とメールの合計以下で、差は @ の有無で最大 1。
      if (
        query.minCombinedLength !== undefined &&
        query.maxTotalLength !== undefined &&
        query.minCombinedLength > query.maxTotalLength
      )
        return false;
      if (
        query.maxCombinedLength !== undefined &&
        query.minTotalLength !== undefined &&
        query.minTotalLength > query.maxCombinedLength + 1
      )
        return false;
      // 🔤 最短項目と個別範囲・最長項目・合計の矛盾。
      if (
        query.minShortestLength !== undefined &&
        ((query.maxNameLength !== undefined &&
          query.minShortestLength > query.maxNameLength) ||
          (query.maxLocalLength !== undefined &&
            query.minShortestLength > query.maxLocalLength) ||
          (query.maxDomainLength !== undefined &&
            query.minShortestLength > query.maxDomainLength))
      )
        return false;
      if (
        query.minShortestLength !== undefined &&
        query.maxLongestLength !== undefined &&
        query.minShortestLength > query.maxLongestLength
      )
        return false;
      if (
        query.minShortestLength !== undefined &&
        query.maxCombinedLength !== undefined &&
        query.minShortestLength * 3 > query.maxCombinedLength
      )
        return false;
      return true;
    },
    { message: "combined or shortest length conflicts with length filters" },
  )
  // 🧩 拡張区分と詳細区分・ロール・状態・記録・複合／記録／状態区分・
  // ドメイン形状・名前の空白の矛盾。
  .refine(
    (query) => {
      if (!query.extendedCategory) return true;
      const parts = query.extendedCategory.split("-");
      const [role, status, record, shape, spacing] = parts;
      const detail = parts.slice(0, 4).join("-");
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      return (
        query.extendedCategory !== query.excludeExtendedCategory &&
        (!query.detailCategory || query.detailCategory === detail) &&
        query.excludeDetailCategory !== detail &&
        (!query.role || query.role === role) &&
        query.excludeRole !== role &&
        (!query.status || query.status === status) &&
        query.excludeStatus !== status &&
        (query.hasCreated === undefined ||
          query.hasCreated === (record === "recorded")) &&
        (!query.lifecycle || query.lifecycle === `${role}-${status}`) &&
        query.excludeLifecycle !== `${role}-${status}` &&
        (!query.category || query.category === `${status}-${record}`) &&
        query.excludeCategory !== `${status}-${record}` &&
        (!query.stateCategory ||
          query.stateCategory === `${role}-${status}-${record}`) &&
        query.excludeStateCategory !== `${role}-${status}-${record}` &&
        (!shapeFromLabels || shapeFromLabels === shape) &&
        (!shapeFromDomain || shapeFromDomain === shape) &&
        !(
          spacing === "spaced" &&
          query.maxNameLength !== undefined &&
          query.maxNameLength < 2
        )
      );
    },
    {
      message:
        "extendedCategory conflicts with detail category, role, status, record, domain shape or name spacing filters",
    },
  )
  // 🧩 詳細区分と名前形状で除外拡張区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeExtendedCategory) return true;
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      const shapeFixed = shapeFromLabels || shapeFromDomain;
      const record =
        query.hasCreated === undefined
          ? undefined
          : query.hasCreated
            ? "recorded"
            : "missing";
      const determinedDetail =
        query.detailCategory ||
        (query.role && query.status && record && shapeFixed
          ? `${query.role}-${query.status}-${record}-${shapeFixed}`
          : query.stateCategory && shapeFixed
            ? `${query.stateCategory}-${shapeFixed}`
            : query.lifecycle && record && shapeFixed
              ? `${query.lifecycle}-${record}-${shapeFixed}`
              : query.category && query.role && shapeFixed
                ? `${query.role}-${query.category}-${shapeFixed}`
                : "");
      return !(
        determinedDetail &&
        query.maxNameLength !== undefined &&
        query.maxNameLength <= 1 &&
        `${determinedDetail}-compact` === query.excludeExtendedCategory
      );
    },
    { message: "excludeExtendedCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.createdMinute === undefined ||
      query.createdMinute !== query.excludeCreatedMinute,
    { message: "createdMinute and excludeCreatedMinute must differ" },
  )
  .refine(
    (query) =>
      query.expiresMinute === undefined ||
      query.expiresMinute !== query.excludeExpiresMinute,
    { message: "expiresMinute and excludeExpiresMinute must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdMinute === undefined &&
        query.excludeCreatedMinute === undefined),
    { message: "created minute requires recorded invitations" },
  )
  .refine(
    (query) =>
      query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread,
    { message: "minLengthSpread must not exceed maxLengthSpread" },
  )
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minNameLength,
        query.minLocalLength,
        query.minDomainLength,
      ];
      const maxes = [
        query.maxNameLength,
        query.maxLocalLength,
        query.maxDomainLength,
      ];
      return (
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minLengthSpread <= query.maxLongestLength) &&
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength === undefined ||
          query.minLengthSpread <=
            query.maxLongestLength - query.minShortestLength) &&
        (query.minLengthSpread === undefined ||
          maxes.some((value) => value === undefined) ||
          query.minLengthSpread <= Math.max(...(maxes as number[]))) &&
        (query.maxLengthSpread === undefined ||
          query.minLongestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            query.minLongestLength - query.maxShortestLength) &&
        !(
          query.maxLengthSpread !== undefined &&
          mins.some(
            (min, index) =>
              min !== undefined &&
              maxes.every(
                (value, other) => other === index || value !== undefined,
              ) &&
              min -
                Math.max(
                  ...(maxes.filter((_, other) => other !== index) as number[]),
                ) >
                query.maxLengthSpread!,
          )
        )
      );
    },
    { message: "length spread conflicts with field lengths" },
  )
  // 🧩 全区分と拡張区分・詳細区分・ロール・状態・記録・複合／記録／状態区分・
  // ドメイン形状・名前の空白・@より前のドットの矛盾。
  .refine(
    (query) => {
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      const shapeFixed = shapeFromLabels || shapeFromDomain;
      const record =
        query.hasCreated === undefined
          ? undefined
          : query.hasCreated
            ? "recorded"
            : "missing";
      if (query.fullCategory) {
        const dotted = query.fullCategory.endsWith("-dotted");
        const extended = query.fullCategory.replace(/-(dotted|plain)$/, "");
        const parts = extended.split("-");
        const [role, status, fullRecord, shape, spacing] = parts;
        const detail = parts.slice(0, 4).join("-");
        if (
          query.fullCategory === query.excludeFullCategory ||
          (query.extendedCategory && query.extendedCategory !== extended) ||
          query.excludeExtendedCategory === extended ||
          (query.detailCategory && query.detailCategory !== detail) ||
          query.excludeDetailCategory === detail ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.status && query.status !== status) ||
          query.excludeStatus === status ||
          (record && record !== fullRecord) ||
          (query.lifecycle && query.lifecycle !== `${role}-${status}`) ||
          query.excludeLifecycle === `${role}-${status}` ||
          (query.category && query.category !== `${status}-${fullRecord}`) ||
          query.excludeCategory === `${status}-${fullRecord}` ||
          (query.stateCategory &&
            query.stateCategory !== `${role}-${status}-${fullRecord}`) ||
          query.excludeStateCategory ===
            `${role}-${status}-${fullRecord}` ||
          (shapeFixed && shapeFixed !== shape) ||
          (spacing === "spaced" &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2) ||
          (spacing === "spaced" && query.maxNameWords === 0) ||
          (spacing === "compact" &&
            query.minNameWords !== undefined &&
            query.minNameWords >= 2) ||
          (dotted &&
            query.maxLocalLength !== undefined &&
            query.maxLocalLength < 3)
        )
          return false;
      }
      // 🧩 拡張区分と@より前の形状で除外全区分に固定される場合も矛盾とする。
      if (query.excludeFullCategory) {
        const excludedExtended = query.excludeFullCategory.replace(
          /-(dotted|plain)$/,
          "",
        );
        const determinedDetail =
          query.detailCategory ||
          (query.role && query.status && record && shapeFixed
            ? `${query.role}-${query.status}-${record}-${shapeFixed}`
            : query.stateCategory && shapeFixed
              ? `${query.stateCategory}-${shapeFixed}`
              : query.lifecycle && record && shapeFixed
                ? `${query.lifecycle}-${record}-${shapeFixed}`
                : query.category && query.role && shapeFixed
                  ? `${query.role}-${query.category}-${shapeFixed}`
                  : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
            ? `${determinedDetail}-compact`
            : "");
        if (
          determinedExtended === excludedExtended &&
          query.excludeFullCategory.endsWith("-plain") &&
          query.maxLocalLength !== undefined &&
          query.maxLocalLength <= 2
        )
          return false;
      }
      return true;
    },
    {
      message:
        "fullCategory conflicts with extended category, detail category, role, status, record, domain shape, name spacing or local-part dot filters",
    },
  )
  .refine(
    (query) =>
      query.createdSecond === undefined ||
      query.createdSecond !== query.excludeCreatedSecond,
    { message: "createdSecond and excludeCreatedSecond must differ" },
  )
  .refine(
    (query) =>
      query.expiresSecond === undefined ||
      query.expiresSecond !== query.excludeExpiresSecond,
    { message: "expiresSecond and excludeExpiresSecond must differ" },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdSecond === undefined &&
        query.excludeCreatedSecond === undefined),
    { message: "created second requires recorded invitations" },
  )
  .refine(
    (query) =>
      query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength,
    { message: "minMedianLength must not exceed maxMedianLength" },
  )
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の範囲の矛盾。
  .refine(
    (query) => {
      const mins = [
        query.minNameLength,
        query.minLocalLength,
        query.minDomainLength,
      ].filter((value) => value !== undefined) as number[];
      const maxes = [
        query.maxNameLength,
        query.maxLocalLength,
        query.maxDomainLength,
      ].filter((value) => value !== undefined) as number[];
      return (
        (query.minMedianLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minMedianLength <= query.maxLongestLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        (query.minMedianLength === undefined ||
          maxes.length < 3 ||
          query.minMedianLength <= [...maxes].sort((a, b) => a - b)[1]) &&
        (query.maxMedianLength === undefined ||
          mins.length < 3 ||
          query.maxMedianLength >= [...mins].sort((a, b) => a - b)[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength * 2 <= query.maxCombinedLength) &&
        (query.minMedianLength === undefined ||
          query.maxTotalLength === undefined ||
          query.minMedianLength <= query.maxTotalLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread) &&
        (query.maxMedianLength === undefined ||
          query.minLongestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minLongestLength - query.maxMedianLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  .refine(
    (query) =>
      query.minNameWords === undefined ||
      query.maxNameWords === undefined ||
      query.minNameWords <= query.maxNameWords,
    { message: "minNameWords must not exceed maxNameWords" },
  )
  // 🔤 名前の単語数と名前文字数・名前の空白の矛盾。
  .refine(
    (query) =>
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 1 &&
        query.maxNameLength !== undefined &&
        query.maxNameLength < 2 * query.minNameWords - 1
      ) &&
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 2 &&
        query.extendedCategory?.endsWith("-compact")
      ) &&
      !(
        query.maxNameWords === 0 &&
        query.extendedCategory?.endsWith("-spaced")
      ),
    { message: "name words conflict with name length or name spacing" },
  )
  // 🧩 完全区分と全区分・拡張区分・詳細区分・ロール・状態・記録・複合／記録／状態区分・
  // ドメイン形状・名前の空白・@より前のドット・ドメインの数字の矛盾。
  .refine(
    (query) => {
      const shapeFromLabels =
        query.minDomainLabels !== undefined && query.minDomainLabels >= 3
          ? "multi"
          : query.maxDomainLabels !== undefined && query.maxDomainLabels <= 2
            ? "single"
            : undefined;
      const shapeFromDomain = query.domain
        ? query.domain.trim().toLowerCase().split(".").length >= 3
          ? "multi"
          : "single"
        : undefined;
      const shapeFixed = shapeFromLabels || shapeFromDomain;
      const record =
        query.hasCreated === undefined
          ? undefined
          : query.hasCreated
            ? "recorded"
            : "missing";
      const determinedDigit = query.domain
        ? /\d/.test(query.domain)
          ? "domain-digit"
          : "domain-nodigit"
        : query.maxDomainLength === 0
          ? "domain-nodigit"
          : undefined;
      if (query.completeCategory) {
        const digit = query.completeCategory.endsWith("-domain-digit")
          ? "domain-digit"
          : "domain-nodigit";
        const full = query.completeCategory.replace(
          /-domain-(digit|nodigit)$/,
          "",
        );
        const dotted = full.endsWith("-dotted");
        const extended = full.replace(/-(dotted|plain)$/, "");
        const parts = extended.split("-");
        const [role, status, completeRecord, shape, spacing] = parts;
        const detail = parts.slice(0, 4).join("-");
        if (
          query.completeCategory === query.excludeCompleteCategory ||
          (query.fullCategory && query.fullCategory !== full) ||
          query.excludeFullCategory === full ||
          (query.extendedCategory && query.extendedCategory !== extended) ||
          query.excludeExtendedCategory === extended ||
          (query.detailCategory && query.detailCategory !== detail) ||
          query.excludeDetailCategory === detail ||
          (query.role && query.role !== role) ||
          query.excludeRole === role ||
          (query.status && query.status !== status) ||
          query.excludeStatus === status ||
          (record && record !== completeRecord) ||
          (query.lifecycle && query.lifecycle !== `${role}-${status}`) ||
          query.excludeLifecycle === `${role}-${status}` ||
          (query.category &&
            query.category !== `${status}-${completeRecord}`) ||
          query.excludeCategory === `${status}-${completeRecord}` ||
          (query.stateCategory &&
            query.stateCategory !== `${role}-${status}-${completeRecord}`) ||
          query.excludeStateCategory ===
            `${role}-${status}-${completeRecord}` ||
          (shapeFixed && shapeFixed !== shape) ||
          (determinedDigit && determinedDigit !== digit) ||
          (digit === "domain-digit" && query.maxDomainLength === 0) ||
          (spacing === "spaced" &&
            query.maxNameLength !== undefined &&
            query.maxNameLength < 2) ||
          (spacing === "spaced" && query.maxNameWords === 0) ||
          (spacing === "compact" &&
            query.minNameWords !== undefined &&
            query.minNameWords >= 2) ||
          (dotted &&
            query.maxLocalLength !== undefined &&
            query.maxLocalLength < 3)
        )
          return false;
      }
      // 🧩 全区分とドメインの数字で除外完全区分に固定される場合も矛盾とする。
      if (query.excludeCompleteCategory && determinedDigit) {
        const excludedFull = query.excludeCompleteCategory.replace(
          /-domain-(digit|nodigit)$/,
          "",
        );
        const determinedDetail =
          query.detailCategory ||
          (query.role && query.status && record && shapeFixed
            ? `${query.role}-${query.status}-${record}-${shapeFixed}`
            : query.stateCategory && shapeFixed
              ? `${query.stateCategory}-${shapeFixed}`
              : query.lifecycle && record && shapeFixed
                ? `${query.lifecycle}-${record}-${shapeFixed}`
                : query.category && query.role && shapeFixed
                  ? `${query.role}-${query.category}-${shapeFixed}`
                  : "");
        const determinedExtended =
          query.extendedCategory ||
          (determinedDetail &&
          query.maxNameLength !== undefined &&
          query.maxNameLength <= 1
            ? `${determinedDetail}-compact`
            : "");
        const determinedFull =
          query.fullCategory ||
          (determinedExtended &&
          query.maxLocalLength !== undefined &&
          query.maxLocalLength <= 2
            ? `${determinedExtended}-plain`
            : "");
        if (
          determinedFull === excludedFull &&
          query.excludeCompleteCategory.endsWith(`-${determinedDigit}`)
        )
          return false;
      }
      return true;
    },
    {
      message:
        "completeCategory conflicts with full category, extended category, detail category, role, status, record, domain shape, name spacing, local-part dot or domain digit filters",
    },
  )
  .refine(
    (query) =>
      query.createdMillisecond === undefined ||
      query.createdMillisecond !== query.excludeCreatedMillisecond,
    {
      message:
        "createdMillisecond and excludeCreatedMillisecond must differ",
    },
  )
  .refine(
    (query) =>
      query.expiresMillisecond === undefined ||
      query.expiresMillisecond !== query.excludeExpiresMillisecond,
    {
      message:
        "expiresMillisecond and excludeExpiresMillisecond must differ",
    },
  )
  .refine(
    (query) =>
      query.hasCreated !== false ||
      (query.createdMillisecond === undefined &&
        query.excludeCreatedMillisecond === undefined),
    { message: "created millisecond requires recorded invitations" },
  )
  // 📧 トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の矛盾。
  .refine(
    (query) => {
      if (
        query.tldLength !== undefined &&
        query.tldLength === query.excludeTldLength
      )
        return false;
      if (query.domain) {
        const tld = [
          ...query.domain.trim().toLowerCase().split(".").at(-1)!,
        ].length;
        if (
          (query.tldLength !== undefined && query.tldLength !== tld) ||
          (query.excludeTldLength !== undefined &&
            query.excludeTldLength === tld)
        )
          return false;
      }
      return (
        (query.tldLength === undefined ||
          query.maxDomainLength === undefined ||
          query.tldLength <= query.maxDomainLength) &&
        !(
          query.tldLength === 0 &&
          query.minDomainLabels !== undefined &&
          query.minDomainLabels >= 1
        ) &&
        !(
          query.tldLength !== undefined &&
          query.tldLength >= 1 &&
          query.maxDomainLabels === 0
        )
      );
    },
    { message: "tld length conflicts with domain filters" },
  )
  .refine(
    (query) =>
      (query.minLocalSegments === undefined ||
        query.maxLocalSegments === undefined ||
        query.minLocalSegments <= query.maxLocalSegments) &&
      !(
        query.minLocalSegments !== undefined &&
        query.minLocalSegments >= 1 &&
        query.maxLocalLength !== undefined &&
        query.maxLocalLength < 2 * query.minLocalSegments - 1
      ) &&
      !(
        query.maxLocalSegments === 0 &&
        query.minLocalLength !== undefined &&
        query.minLocalLength >= 1
      ),
    { message: "local segments conflict with local-part length" },
  )
  .refine(
    (query) =>
      (query.minNameLongestWordLength === undefined ||
        query.maxNameLongestWordLength === undefined ||
        query.minNameLongestWordLength <= query.maxNameLongestWordLength) &&
      !(
        query.minNameLongestWordLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.minNameLongestWordLength > query.maxNameLength
      ) &&
      !(
        query.minNameLongestWordLength !== undefined &&
        query.minNameLongestWordLength >= 1 &&
        query.maxNameWords === 0
      ) &&
      !(
        query.maxNameLongestWordLength !== undefined &&
        query.maxNameWords !== undefined &&
        query.maxNameWords >= 1 &&
        query.minNameLength !== undefined &&
        query.minNameLength >
          query.maxNameWords * query.maxNameLongestWordLength +
            (query.maxNameWords - 1)
      ),
    { message: "name longest word conflicts with name length or word count" },
  );
export const acceptInvitationSchema
 = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(200),
});
export const roleUpdateSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});
// 🪪 セッション ID は発行時の UUID か、旧セッションの導出 ID。
export const sessionIdSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[A-Za-z0-9-]+$/);
// 🔑 パスワード変更。現在のパスワード確認はサーバー側で行う。
export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(8).max(200),
  })
  .strict();
// 🔑 API キーのスコープ（権限範囲）。判定はサーバー側で一元化し、
// 既存キー（スコープ未記録）は従来どおり全権として扱う。
export const API_KEY_SCOPES = ["read", "run", "write", "admin"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];
// ⏱️ API キー単位のレート制限。発行時に 1 分あたりの上限を指定した
// キーだけに適用し、未指定と既存キーは従来どおり制限なしとする。
export const API_KEY_RATE_LIMIT_MAX = 10000;
export const apiKeySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    scopes: z
      .array(z.enum(API_KEY_SCOPES))
      .min(1)
      .max(API_KEY_SCOPES.length)
      .optional(),
    rateLimitPerMinute: z
      .number()
      .int()
      .min(1)
      .max(API_KEY_RATE_LIMIT_MAX)
      .optional(),
  })
  .strict();

// 🔑 APIキー一覧の絞り込み。q は名前・公開接頭辞・ID・スコープへの
// 複数語・引用句・除外語、scope / status / rateLimit は完全一致、
// 発行日時・最終利用日時・レート制限の値は範囲で絞る。
export const apiKeyListQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべて。
    match: z.enum(["all", "name", "prefix", "id", "scope"]).optional(),
    scope: z.enum(API_KEY_SCOPES).optional(),
    // 🚫 除外スコープ（このスコープを持つキーを除く）。
    excludeScope: z.enum(API_KEY_SCOPES).optional(),
    status: z.enum(["active", "revoked"]).optional(),
    rateLimit: z.enum(["limited", "unlimited"]).optional(),
    // ⏱️ レート制限の値の範囲（1 分あたり）。
    minRateLimit: z.coerce
      .number()
      .int()
      .min(1)
      .max(API_KEY_RATE_LIMIT_MAX)
      .optional(),
    maxRateLimit: z.coerce
      .number()
      .int()
      .min(1)
      .max(API_KEY_RATE_LIMIT_MAX)
      .optional(),
    // 🕒 最終利用の有無。true / false の文字列だけを受け付ける。
    hasLastUsed: booleanQuery.optional(),
    lastUsedFrom: isoDateTime.optional(),
    lastUsedTo: isoDateTime.optional(),
    // 🗓️ 発行年（UTC）と除外発行年。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 🔑 スコープ数の範囲。
    minScopes: z.coerce.number().int().min(0).max(4).optional(),
    maxScopes: z.coerce.number().int().min(0).max(4).optional(),
    // 🔤 名前の文字数の範囲。
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🚫 失効期間。
    revokedFrom: isoDateTime.optional(),
    revokedTo: isoDateTime.optional(),
    // 🔀 状態×利用有無の複合区分と除外複合区分。
    lifecycle: z
      .enum(["active-used", "active-unused", "revoked-used", "revoked-unused"])
      .optional(),
    excludeLifecycle: z
      .enum(["active-used", "active-unused", "revoked-used", "revoked-unused"])
      .optional(),
    // 🛡️ 権限区分（最も強いスコープ）と除外権限区分。
    access: z.enum(["admin", "write", "run", "read"]).optional(),
    excludeAccess: z.enum(["admin", "write", "run", "read"]).optional(),
    // 🗓️ 最終利用年・失効年（UTC）とその除外。
    lastUsedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeLastUsedYear: z.coerce
      .number()
      .int()
      .min(1900)
      .max(9999)
      .optional(),
    revokedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeRevokedYear: z.coerce
      .number()
      .int()
      .min(1900)
      .max(9999)
      .optional(),
    // 🧩 状態×レート制限有無の複合区分と除外複合区分。
    category: z
      .enum([
        "active-limited",
        "active-unlimited",
        "revoked-limited",
        "revoked-unlimited",
      ])
      .optional(),
    excludeCategory: z
      .enum([
        "active-limited",
        "active-unlimited",
        "revoked-limited",
        "revoked-unlimited",
      ])
      .optional(),
    // 🗓️ 発行年月・最終利用年月・失効年月（UTC、YYYY-MM）とその除外。
    createdMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeCreatedMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    lastUsedMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeLastUsedMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    revokedMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeRevokedMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    // 🔤 接頭辞とIDの文字数の範囲。
    minPrefixLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxPrefixLength: z.coerce.number().int().min(0).max(1000).optional(),
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧭 状態区分（権限区分×利用有無）と除外状態区分。
    stateCategory: z
      .enum([
        "admin-used",
        "admin-unused",
        "write-used",
        "write-unused",
        "run-used",
        "run-unused",
        "read-used",
        "read-unused",
      ])
      .optional(),
    excludeStateCategory: z
      .enum([
        "admin-used",
        "admin-unused",
        "write-used",
        "write-unused",
        "run-used",
        "run-unused",
        "read-used",
        "read-unused",
      ])
      .optional(),
    // 🗓️ 発行曜日（UTC、0=日曜）・発行日（UTC）とその除外。
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔤 名前と接頭辞の合計／最長項目／スコープ名合計の文字数の範囲。
    minTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(2000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minScopeLength: z.coerce.number().int().min(0).max(100).optional(),
    maxScopeLength: z.coerce.number().int().min(0).max(100).optional(),
    // 🧭 詳細区分（状態×権限区分×レート制限有無）と除外詳細区分。
    detailCategory: z
      .enum([
        "active-admin-limited",
        "active-admin-unlimited",
        "active-write-limited",
        "active-write-unlimited",
        "active-run-limited",
        "active-run-unlimited",
        "active-read-limited",
        "active-read-unlimited",
        "revoked-admin-limited",
        "revoked-admin-unlimited",
        "revoked-write-limited",
        "revoked-write-unlimited",
        "revoked-run-limited",
        "revoked-run-unlimited",
        "revoked-read-limited",
        "revoked-read-unlimited",
      ])
      .optional(),
    excludeDetailCategory: z
      .enum([
        "active-admin-limited",
        "active-admin-unlimited",
        "active-write-limited",
        "active-write-unlimited",
        "active-run-limited",
        "active-run-unlimited",
        "active-read-limited",
        "active-read-unlimited",
        "revoked-admin-limited",
        "revoked-admin-unlimited",
        "revoked-write-limited",
        "revoked-write-unlimited",
        "revoked-run-limited",
        "revoked-run-unlimited",
        "revoked-read-limited",
        "revoked-read-unlimited",
      ])
      .optional(),
    // 🗓️ 発行時（UTC、0〜23）とその除外。
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    // 🔤 名前・接頭辞・IDの合計／最短項目の文字数の範囲。
    minCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxCombinedLength: z.coerce.number().int().min(0).max(3000).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 拡張区分（詳細区分×利用有無）と除外拡張区分。
    extendedCategory: z
      .enum([
        "active-admin-limited-used",
        "active-admin-limited-unused",
        "active-admin-unlimited-used",
        "active-admin-unlimited-unused",
        "active-write-limited-used",
        "active-write-limited-unused",
        "active-write-unlimited-used",
        "active-write-unlimited-unused",
        "active-run-limited-used",
        "active-run-limited-unused",
        "active-run-unlimited-used",
        "active-run-unlimited-unused",
        "active-read-limited-used",
        "active-read-limited-unused",
        "active-read-unlimited-used",
        "active-read-unlimited-unused",
        "revoked-admin-limited-used",
        "revoked-admin-limited-unused",
        "revoked-admin-unlimited-used",
        "revoked-admin-unlimited-unused",
        "revoked-write-limited-used",
        "revoked-write-limited-unused",
        "revoked-write-unlimited-used",
        "revoked-write-unlimited-unused",
        "revoked-run-limited-used",
        "revoked-run-limited-unused",
        "revoked-run-unlimited-used",
        "revoked-run-unlimited-unused",
        "revoked-read-limited-used",
        "revoked-read-limited-unused",
        "revoked-read-unlimited-used",
        "revoked-read-unlimited-unused",
      ])
      .optional(),
    excludeExtendedCategory: z
      .enum([
        "active-admin-limited-used",
        "active-admin-limited-unused",
        "active-admin-unlimited-used",
        "active-admin-unlimited-unused",
        "active-write-limited-used",
        "active-write-limited-unused",
        "active-write-unlimited-used",
        "active-write-unlimited-unused",
        "active-run-limited-used",
        "active-run-limited-unused",
        "active-run-unlimited-used",
        "active-run-unlimited-unused",
        "active-read-limited-used",
        "active-read-limited-unused",
        "active-read-unlimited-used",
        "active-read-unlimited-unused",
        "revoked-admin-limited-used",
        "revoked-admin-limited-unused",
        "revoked-admin-unlimited-used",
        "revoked-admin-unlimited-unused",
        "revoked-write-limited-used",
        "revoked-write-limited-unused",
        "revoked-write-unlimited-used",
        "revoked-write-unlimited-unused",
        "revoked-run-limited-used",
        "revoked-run-limited-unused",
        "revoked-run-unlimited-used",
        "revoked-run-unlimited-unused",
        "revoked-read-limited-used",
        "revoked-read-limited-unused",
        "revoked-read-unlimited-used",
        "revoked-read-unlimited-unused",
      ])
      .optional(),
    // 🗓️ 発行分（UTC、0〜59）とその除外。
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 最長項目と最短項目の文字数差の範囲。
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
    fullCategory: z
      .enum([
        "active-admin-limited-used-spaced",
        "active-admin-limited-used-compact",
        "active-admin-limited-unused-spaced",
        "active-admin-limited-unused-compact",
        "active-admin-unlimited-used-spaced",
        "active-admin-unlimited-used-compact",
        "active-admin-unlimited-unused-spaced",
        "active-admin-unlimited-unused-compact",
        "active-write-limited-used-spaced",
        "active-write-limited-used-compact",
        "active-write-limited-unused-spaced",
        "active-write-limited-unused-compact",
        "active-write-unlimited-used-spaced",
        "active-write-unlimited-used-compact",
        "active-write-unlimited-unused-spaced",
        "active-write-unlimited-unused-compact",
        "active-run-limited-used-spaced",
        "active-run-limited-used-compact",
        "active-run-limited-unused-spaced",
        "active-run-limited-unused-compact",
        "active-run-unlimited-used-spaced",
        "active-run-unlimited-used-compact",
        "active-run-unlimited-unused-spaced",
        "active-run-unlimited-unused-compact",
        "active-read-limited-used-spaced",
        "active-read-limited-used-compact",
        "active-read-limited-unused-spaced",
        "active-read-limited-unused-compact",
        "active-read-unlimited-used-spaced",
        "active-read-unlimited-used-compact",
        "active-read-unlimited-unused-spaced",
        "active-read-unlimited-unused-compact",
        "revoked-admin-limited-used-spaced",
        "revoked-admin-limited-used-compact",
        "revoked-admin-limited-unused-spaced",
        "revoked-admin-limited-unused-compact",
        "revoked-admin-unlimited-used-spaced",
        "revoked-admin-unlimited-used-compact",
        "revoked-admin-unlimited-unused-spaced",
        "revoked-admin-unlimited-unused-compact",
        "revoked-write-limited-used-spaced",
        "revoked-write-limited-used-compact",
        "revoked-write-limited-unused-spaced",
        "revoked-write-limited-unused-compact",
        "revoked-write-unlimited-used-spaced",
        "revoked-write-unlimited-used-compact",
        "revoked-write-unlimited-unused-spaced",
        "revoked-write-unlimited-unused-compact",
        "revoked-run-limited-used-spaced",
        "revoked-run-limited-used-compact",
        "revoked-run-limited-unused-spaced",
        "revoked-run-limited-unused-compact",
        "revoked-run-unlimited-used-spaced",
        "revoked-run-unlimited-used-compact",
        "revoked-run-unlimited-unused-spaced",
        "revoked-run-unlimited-unused-compact",
        "revoked-read-limited-used-spaced",
        "revoked-read-limited-used-compact",
        "revoked-read-limited-unused-spaced",
        "revoked-read-limited-unused-compact",
        "revoked-read-unlimited-used-spaced",
        "revoked-read-unlimited-used-compact",
        "revoked-read-unlimited-unused-spaced",
        "revoked-read-unlimited-unused-compact",
      ])
      .optional(),
    excludeFullCategory: z
      .enum([
        "active-admin-limited-used-spaced",
        "active-admin-limited-used-compact",
        "active-admin-limited-unused-spaced",
        "active-admin-limited-unused-compact",
        "active-admin-unlimited-used-spaced",
        "active-admin-unlimited-used-compact",
        "active-admin-unlimited-unused-spaced",
        "active-admin-unlimited-unused-compact",
        "active-write-limited-used-spaced",
        "active-write-limited-used-compact",
        "active-write-limited-unused-spaced",
        "active-write-limited-unused-compact",
        "active-write-unlimited-used-spaced",
        "active-write-unlimited-used-compact",
        "active-write-unlimited-unused-spaced",
        "active-write-unlimited-unused-compact",
        "active-run-limited-used-spaced",
        "active-run-limited-used-compact",
        "active-run-limited-unused-spaced",
        "active-run-limited-unused-compact",
        "active-run-unlimited-used-spaced",
        "active-run-unlimited-used-compact",
        "active-run-unlimited-unused-spaced",
        "active-run-unlimited-unused-compact",
        "active-read-limited-used-spaced",
        "active-read-limited-used-compact",
        "active-read-limited-unused-spaced",
        "active-read-limited-unused-compact",
        "active-read-unlimited-used-spaced",
        "active-read-unlimited-used-compact",
        "active-read-unlimited-unused-spaced",
        "active-read-unlimited-unused-compact",
        "revoked-admin-limited-used-spaced",
        "revoked-admin-limited-used-compact",
        "revoked-admin-limited-unused-spaced",
        "revoked-admin-limited-unused-compact",
        "revoked-admin-unlimited-used-spaced",
        "revoked-admin-unlimited-used-compact",
        "revoked-admin-unlimited-unused-spaced",
        "revoked-admin-unlimited-unused-compact",
        "revoked-write-limited-used-spaced",
        "revoked-write-limited-used-compact",
        "revoked-write-limited-unused-spaced",
        "revoked-write-limited-unused-compact",
        "revoked-write-unlimited-used-spaced",
        "revoked-write-unlimited-used-compact",
        "revoked-write-unlimited-unused-spaced",
        "revoked-write-unlimited-unused-compact",
        "revoked-run-limited-used-spaced",
        "revoked-run-limited-used-compact",
        "revoked-run-limited-unused-spaced",
        "revoked-run-limited-unused-compact",
        "revoked-run-unlimited-used-spaced",
        "revoked-run-unlimited-used-compact",
        "revoked-run-unlimited-unused-spaced",
        "revoked-run-unlimited-unused-compact",
        "revoked-read-limited-used-spaced",
        "revoked-read-limited-used-compact",
        "revoked-read-limited-unused-spaced",
        "revoked-read-limited-unused-compact",
        "revoked-read-unlimited-used-spaced",
        "revoked-read-unlimited-used-compact",
        "revoked-read-unlimited-unused-spaced",
        "revoked-read-unlimited-unused-compact",
      ])
      .optional(),
    // 🗓️ 発行秒（UTC、0〜59）とその除外。
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    // 🔤 名前・接頭辞・IDの中央値項目の文字数の範囲。
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 🔤 名前の単語数（空白区切り）の範囲。
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    // 🧩 完全区分（全区分×接頭辞の数字の有無）と除外完全区分。
    completeCategory: z
      .enum([
        "active-admin-limited-used-spaced-prefix-digit",
        "active-admin-limited-used-spaced-prefix-nodigit",
        "active-admin-limited-used-compact-prefix-digit",
        "active-admin-limited-used-compact-prefix-nodigit",
        "active-admin-limited-unused-spaced-prefix-digit",
        "active-admin-limited-unused-spaced-prefix-nodigit",
        "active-admin-limited-unused-compact-prefix-digit",
        "active-admin-limited-unused-compact-prefix-nodigit",
        "active-admin-unlimited-used-spaced-prefix-digit",
        "active-admin-unlimited-used-spaced-prefix-nodigit",
        "active-admin-unlimited-used-compact-prefix-digit",
        "active-admin-unlimited-used-compact-prefix-nodigit",
        "active-admin-unlimited-unused-spaced-prefix-digit",
        "active-admin-unlimited-unused-spaced-prefix-nodigit",
        "active-admin-unlimited-unused-compact-prefix-digit",
        "active-admin-unlimited-unused-compact-prefix-nodigit",
        "active-write-limited-used-spaced-prefix-digit",
        "active-write-limited-used-spaced-prefix-nodigit",
        "active-write-limited-used-compact-prefix-digit",
        "active-write-limited-used-compact-prefix-nodigit",
        "active-write-limited-unused-spaced-prefix-digit",
        "active-write-limited-unused-spaced-prefix-nodigit",
        "active-write-limited-unused-compact-prefix-digit",
        "active-write-limited-unused-compact-prefix-nodigit",
        "active-write-unlimited-used-spaced-prefix-digit",
        "active-write-unlimited-used-spaced-prefix-nodigit",
        "active-write-unlimited-used-compact-prefix-digit",
        "active-write-unlimited-used-compact-prefix-nodigit",
        "active-write-unlimited-unused-spaced-prefix-digit",
        "active-write-unlimited-unused-spaced-prefix-nodigit",
        "active-write-unlimited-unused-compact-prefix-digit",
        "active-write-unlimited-unused-compact-prefix-nodigit",
        "active-run-limited-used-spaced-prefix-digit",
        "active-run-limited-used-spaced-prefix-nodigit",
        "active-run-limited-used-compact-prefix-digit",
        "active-run-limited-used-compact-prefix-nodigit",
        "active-run-limited-unused-spaced-prefix-digit",
        "active-run-limited-unused-spaced-prefix-nodigit",
        "active-run-limited-unused-compact-prefix-digit",
        "active-run-limited-unused-compact-prefix-nodigit",
        "active-run-unlimited-used-spaced-prefix-digit",
        "active-run-unlimited-used-spaced-prefix-nodigit",
        "active-run-unlimited-used-compact-prefix-digit",
        "active-run-unlimited-used-compact-prefix-nodigit",
        "active-run-unlimited-unused-spaced-prefix-digit",
        "active-run-unlimited-unused-spaced-prefix-nodigit",
        "active-run-unlimited-unused-compact-prefix-digit",
        "active-run-unlimited-unused-compact-prefix-nodigit",
        "active-read-limited-used-spaced-prefix-digit",
        "active-read-limited-used-spaced-prefix-nodigit",
        "active-read-limited-used-compact-prefix-digit",
        "active-read-limited-used-compact-prefix-nodigit",
        "active-read-limited-unused-spaced-prefix-digit",
        "active-read-limited-unused-spaced-prefix-nodigit",
        "active-read-limited-unused-compact-prefix-digit",
        "active-read-limited-unused-compact-prefix-nodigit",
        "active-read-unlimited-used-spaced-prefix-digit",
        "active-read-unlimited-used-spaced-prefix-nodigit",
        "active-read-unlimited-used-compact-prefix-digit",
        "active-read-unlimited-used-compact-prefix-nodigit",
        "active-read-unlimited-unused-spaced-prefix-digit",
        "active-read-unlimited-unused-spaced-prefix-nodigit",
        "active-read-unlimited-unused-compact-prefix-digit",
        "active-read-unlimited-unused-compact-prefix-nodigit",
        "revoked-admin-limited-used-spaced-prefix-digit",
        "revoked-admin-limited-used-spaced-prefix-nodigit",
        "revoked-admin-limited-used-compact-prefix-digit",
        "revoked-admin-limited-used-compact-prefix-nodigit",
        "revoked-admin-limited-unused-spaced-prefix-digit",
        "revoked-admin-limited-unused-spaced-prefix-nodigit",
        "revoked-admin-limited-unused-compact-prefix-digit",
        "revoked-admin-limited-unused-compact-prefix-nodigit",
        "revoked-admin-unlimited-used-spaced-prefix-digit",
        "revoked-admin-unlimited-used-spaced-prefix-nodigit",
        "revoked-admin-unlimited-used-compact-prefix-digit",
        "revoked-admin-unlimited-used-compact-prefix-nodigit",
        "revoked-admin-unlimited-unused-spaced-prefix-digit",
        "revoked-admin-unlimited-unused-spaced-prefix-nodigit",
        "revoked-admin-unlimited-unused-compact-prefix-digit",
        "revoked-admin-unlimited-unused-compact-prefix-nodigit",
        "revoked-write-limited-used-spaced-prefix-digit",
        "revoked-write-limited-used-spaced-prefix-nodigit",
        "revoked-write-limited-used-compact-prefix-digit",
        "revoked-write-limited-used-compact-prefix-nodigit",
        "revoked-write-limited-unused-spaced-prefix-digit",
        "revoked-write-limited-unused-spaced-prefix-nodigit",
        "revoked-write-limited-unused-compact-prefix-digit",
        "revoked-write-limited-unused-compact-prefix-nodigit",
        "revoked-write-unlimited-used-spaced-prefix-digit",
        "revoked-write-unlimited-used-spaced-prefix-nodigit",
        "revoked-write-unlimited-used-compact-prefix-digit",
        "revoked-write-unlimited-used-compact-prefix-nodigit",
        "revoked-write-unlimited-unused-spaced-prefix-digit",
        "revoked-write-unlimited-unused-spaced-prefix-nodigit",
        "revoked-write-unlimited-unused-compact-prefix-digit",
        "revoked-write-unlimited-unused-compact-prefix-nodigit",
        "revoked-run-limited-used-spaced-prefix-digit",
        "revoked-run-limited-used-spaced-prefix-nodigit",
        "revoked-run-limited-used-compact-prefix-digit",
        "revoked-run-limited-used-compact-prefix-nodigit",
        "revoked-run-limited-unused-spaced-prefix-digit",
        "revoked-run-limited-unused-spaced-prefix-nodigit",
        "revoked-run-limited-unused-compact-prefix-digit",
        "revoked-run-limited-unused-compact-prefix-nodigit",
        "revoked-run-unlimited-used-spaced-prefix-digit",
        "revoked-run-unlimited-used-spaced-prefix-nodigit",
        "revoked-run-unlimited-used-compact-prefix-digit",
        "revoked-run-unlimited-used-compact-prefix-nodigit",
        "revoked-run-unlimited-unused-spaced-prefix-digit",
        "revoked-run-unlimited-unused-spaced-prefix-nodigit",
        "revoked-run-unlimited-unused-compact-prefix-digit",
        "revoked-run-unlimited-unused-compact-prefix-nodigit",
        "revoked-read-limited-used-spaced-prefix-digit",
        "revoked-read-limited-used-spaced-prefix-nodigit",
        "revoked-read-limited-used-compact-prefix-digit",
        "revoked-read-limited-used-compact-prefix-nodigit",
        "revoked-read-limited-unused-spaced-prefix-digit",
        "revoked-read-limited-unused-spaced-prefix-nodigit",
        "revoked-read-limited-unused-compact-prefix-digit",
        "revoked-read-limited-unused-compact-prefix-nodigit",
        "revoked-read-unlimited-used-spaced-prefix-digit",
        "revoked-read-unlimited-used-spaced-prefix-nodigit",
        "revoked-read-unlimited-used-compact-prefix-digit",
        "revoked-read-unlimited-used-compact-prefix-nodigit",
        "revoked-read-unlimited-unused-spaced-prefix-digit",
        "revoked-read-unlimited-unused-spaced-prefix-nodigit",
        "revoked-read-unlimited-unused-compact-prefix-digit",
        "revoked-read-unlimited-unused-compact-prefix-nodigit",
      ])
      .optional(),
    excludeCompleteCategory: z
      .enum([
        "active-admin-limited-used-spaced-prefix-digit",
        "active-admin-limited-used-spaced-prefix-nodigit",
        "active-admin-limited-used-compact-prefix-digit",
        "active-admin-limited-used-compact-prefix-nodigit",
        "active-admin-limited-unused-spaced-prefix-digit",
        "active-admin-limited-unused-spaced-prefix-nodigit",
        "active-admin-limited-unused-compact-prefix-digit",
        "active-admin-limited-unused-compact-prefix-nodigit",
        "active-admin-unlimited-used-spaced-prefix-digit",
        "active-admin-unlimited-used-spaced-prefix-nodigit",
        "active-admin-unlimited-used-compact-prefix-digit",
        "active-admin-unlimited-used-compact-prefix-nodigit",
        "active-admin-unlimited-unused-spaced-prefix-digit",
        "active-admin-unlimited-unused-spaced-prefix-nodigit",
        "active-admin-unlimited-unused-compact-prefix-digit",
        "active-admin-unlimited-unused-compact-prefix-nodigit",
        "active-write-limited-used-spaced-prefix-digit",
        "active-write-limited-used-spaced-prefix-nodigit",
        "active-write-limited-used-compact-prefix-digit",
        "active-write-limited-used-compact-prefix-nodigit",
        "active-write-limited-unused-spaced-prefix-digit",
        "active-write-limited-unused-spaced-prefix-nodigit",
        "active-write-limited-unused-compact-prefix-digit",
        "active-write-limited-unused-compact-prefix-nodigit",
        "active-write-unlimited-used-spaced-prefix-digit",
        "active-write-unlimited-used-spaced-prefix-nodigit",
        "active-write-unlimited-used-compact-prefix-digit",
        "active-write-unlimited-used-compact-prefix-nodigit",
        "active-write-unlimited-unused-spaced-prefix-digit",
        "active-write-unlimited-unused-spaced-prefix-nodigit",
        "active-write-unlimited-unused-compact-prefix-digit",
        "active-write-unlimited-unused-compact-prefix-nodigit",
        "active-run-limited-used-spaced-prefix-digit",
        "active-run-limited-used-spaced-prefix-nodigit",
        "active-run-limited-used-compact-prefix-digit",
        "active-run-limited-used-compact-prefix-nodigit",
        "active-run-limited-unused-spaced-prefix-digit",
        "active-run-limited-unused-spaced-prefix-nodigit",
        "active-run-limited-unused-compact-prefix-digit",
        "active-run-limited-unused-compact-prefix-nodigit",
        "active-run-unlimited-used-spaced-prefix-digit",
        "active-run-unlimited-used-spaced-prefix-nodigit",
        "active-run-unlimited-used-compact-prefix-digit",
        "active-run-unlimited-used-compact-prefix-nodigit",
        "active-run-unlimited-unused-spaced-prefix-digit",
        "active-run-unlimited-unused-spaced-prefix-nodigit",
        "active-run-unlimited-unused-compact-prefix-digit",
        "active-run-unlimited-unused-compact-prefix-nodigit",
        "active-read-limited-used-spaced-prefix-digit",
        "active-read-limited-used-spaced-prefix-nodigit",
        "active-read-limited-used-compact-prefix-digit",
        "active-read-limited-used-compact-prefix-nodigit",
        "active-read-limited-unused-spaced-prefix-digit",
        "active-read-limited-unused-spaced-prefix-nodigit",
        "active-read-limited-unused-compact-prefix-digit",
        "active-read-limited-unused-compact-prefix-nodigit",
        "active-read-unlimited-used-spaced-prefix-digit",
        "active-read-unlimited-used-spaced-prefix-nodigit",
        "active-read-unlimited-used-compact-prefix-digit",
        "active-read-unlimited-used-compact-prefix-nodigit",
        "active-read-unlimited-unused-spaced-prefix-digit",
        "active-read-unlimited-unused-spaced-prefix-nodigit",
        "active-read-unlimited-unused-compact-prefix-digit",
        "active-read-unlimited-unused-compact-prefix-nodigit",
        "revoked-admin-limited-used-spaced-prefix-digit",
        "revoked-admin-limited-used-spaced-prefix-nodigit",
        "revoked-admin-limited-used-compact-prefix-digit",
        "revoked-admin-limited-used-compact-prefix-nodigit",
        "revoked-admin-limited-unused-spaced-prefix-digit",
        "revoked-admin-limited-unused-spaced-prefix-nodigit",
        "revoked-admin-limited-unused-compact-prefix-digit",
        "revoked-admin-limited-unused-compact-prefix-nodigit",
        "revoked-admin-unlimited-used-spaced-prefix-digit",
        "revoked-admin-unlimited-used-spaced-prefix-nodigit",
        "revoked-admin-unlimited-used-compact-prefix-digit",
        "revoked-admin-unlimited-used-compact-prefix-nodigit",
        "revoked-admin-unlimited-unused-spaced-prefix-digit",
        "revoked-admin-unlimited-unused-spaced-prefix-nodigit",
        "revoked-admin-unlimited-unused-compact-prefix-digit",
        "revoked-admin-unlimited-unused-compact-prefix-nodigit",
        "revoked-write-limited-used-spaced-prefix-digit",
        "revoked-write-limited-used-spaced-prefix-nodigit",
        "revoked-write-limited-used-compact-prefix-digit",
        "revoked-write-limited-used-compact-prefix-nodigit",
        "revoked-write-limited-unused-spaced-prefix-digit",
        "revoked-write-limited-unused-spaced-prefix-nodigit",
        "revoked-write-limited-unused-compact-prefix-digit",
        "revoked-write-limited-unused-compact-prefix-nodigit",
        "revoked-write-unlimited-used-spaced-prefix-digit",
        "revoked-write-unlimited-used-spaced-prefix-nodigit",
        "revoked-write-unlimited-used-compact-prefix-digit",
        "revoked-write-unlimited-used-compact-prefix-nodigit",
        "revoked-write-unlimited-unused-spaced-prefix-digit",
        "revoked-write-unlimited-unused-spaced-prefix-nodigit",
        "revoked-write-unlimited-unused-compact-prefix-digit",
        "revoked-write-unlimited-unused-compact-prefix-nodigit",
        "revoked-run-limited-used-spaced-prefix-digit",
        "revoked-run-limited-used-spaced-prefix-nodigit",
        "revoked-run-limited-used-compact-prefix-digit",
        "revoked-run-limited-used-compact-prefix-nodigit",
        "revoked-run-limited-unused-spaced-prefix-digit",
        "revoked-run-limited-unused-spaced-prefix-nodigit",
        "revoked-run-limited-unused-compact-prefix-digit",
        "revoked-run-limited-unused-compact-prefix-nodigit",
        "revoked-run-unlimited-used-spaced-prefix-digit",
        "revoked-run-unlimited-used-spaced-prefix-nodigit",
        "revoked-run-unlimited-used-compact-prefix-digit",
        "revoked-run-unlimited-used-compact-prefix-nodigit",
        "revoked-run-unlimited-unused-spaced-prefix-digit",
        "revoked-run-unlimited-unused-spaced-prefix-nodigit",
        "revoked-run-unlimited-unused-compact-prefix-digit",
        "revoked-run-unlimited-unused-compact-prefix-nodigit",
        "revoked-read-limited-used-spaced-prefix-digit",
        "revoked-read-limited-used-spaced-prefix-nodigit",
        "revoked-read-limited-used-compact-prefix-digit",
        "revoked-read-limited-used-compact-prefix-nodigit",
        "revoked-read-limited-unused-spaced-prefix-digit",
        "revoked-read-limited-unused-spaced-prefix-nodigit",
        "revoked-read-limited-unused-compact-prefix-digit",
        "revoked-read-limited-unused-compact-prefix-nodigit",
        "revoked-read-unlimited-used-spaced-prefix-digit",
        "revoked-read-unlimited-used-spaced-prefix-nodigit",
        "revoked-read-unlimited-used-compact-prefix-digit",
        "revoked-read-unlimited-used-compact-prefix-nodigit",
        "revoked-read-unlimited-unused-spaced-prefix-digit",
        "revoked-read-unlimited-unused-spaced-prefix-nodigit",
        "revoked-read-unlimited-unused-compact-prefix-digit",
        "revoked-read-unlimited-unused-compact-prefix-nodigit",
      ])
      .optional(),
    // 🗓️ 発行ミリ秒（UTC、0〜999）とその除外。
    createdMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeCreatedMillisecond: z.coerce
      .number()
      .int()
      .min(0)
      .max(999)
      .optional(),
    // 🔤 接頭辞の末尾区画の文字数とその除外。
    prefixSuffixLength: z.coerce.number().int().min(0).max(1000).optional(),
    excludePrefixSuffixLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(1000)
      .optional(),
    // 🔤 接頭辞の区分数、名前と接頭辞の単語数、名前の最長単語の文字数の範囲。
    minPrefixSegments: z.coerce.number().int().min(0).max(1000).optional(),
    maxPrefixSegments: z.coerce.number().int().min(0).max(1000).optional(),
    minCombinedWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxCombinedWords: z.coerce.number().int().min(0).max(1000).optional(),
    minNameLongestWordLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(1000)
      .optional(),
    maxNameLongestWordLength: z.coerce
      .number()
      .int()
      .min(0)
      .max(1000)
      .optional(),
    sort: z
      .enum([
        "created-asc",
        "created-desc",
        "relevance",
        "name-asc",
        "name-desc",
        "last-used-desc",
        "last-used-asc",
        "rate-limit-asc",
        "rate-limit-desc",
        "scopes-asc",
        "scopes-desc",
        "prefix-asc",
        "prefix-desc",
        "name-length-asc",
        "name-length-desc",
        "revoked-first",
        "active-first",
        "id-asc",
        "id-desc",
        "revoked-desc",
        "revoked-asc",
        "lifecycle",
        "access-desc",
        "access-asc",
        "lifecycle-desc",
        "category",
        "category-desc",
        "created-month-asc",
        "created-month-desc",
        "prefix-length-asc",
        "prefix-length-desc",
        "id-length-asc",
        "id-length-desc",
        "state-category",
        "state-category-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "created-day-asc",
        "created-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "scope-length-asc",
        "scope-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "combined-length-asc",
        "combined-length-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
        "complete-category",
        "complete-category-desc",
        "created-millisecond-asc",
        "created-millisecond-desc",
        "prefix-suffix-length-asc",
        "prefix-suffix-length-desc",
        "prefix-segments-asc",
        "prefix-segments-desc",
        "combined-words-asc",
        "combined-words-desc",
        "name-longest-word-asc",
        "name-longest-word-desc",
      ])
      .optional(),
    createdFrom: isoDateTime.optional(),
    createdTo: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(
    (query) =>
      !query.createdFrom ||
      !query.createdTo ||
      query.createdFrom <= query.createdTo,
    { message: "createdFrom must be before createdTo" },
  )
  .refine((query) => !query.scope || query.scope !== query.excludeScope, {
    message: "scope and excludeScope must differ",
  })
  .refine(
    (query) =>
      query.minRateLimit === undefined ||
      query.maxRateLimit === undefined ||
      query.minRateLimit <= query.maxRateLimit,
    { message: "minRateLimit must not exceed maxRateLimit" },
  )
  .refine(
    (query) =>
      query.rateLimit !== "unlimited" ||
      (query.minRateLimit === undefined && query.maxRateLimit === undefined),
    { message: "rate limit range requires limited keys" },
  )
  .refine(
    (query) =>
      !query.lastUsedFrom ||
      !query.lastUsedTo ||
      query.lastUsedFrom <= query.lastUsedTo,
    { message: "lastUsedFrom must be before lastUsedTo" },
  )
  .refine(
    (query) =>
      query.hasLastUsed !== false ||
      (!query.lastUsedFrom && !query.lastUsedTo),
    { message: "last used period requires used keys" },
  )
  .refine(
    (query) =>
      query.createdYear === undefined ||
      query.createdYear !== query.excludeCreatedYear,
    { message: "createdYear and excludeCreatedYear must differ" },
  )
  .refine(
    (query) =>
      query.minScopes === undefined ||
      query.maxScopes === undefined ||
      query.minScopes <= query.maxScopes,
    { message: "minScopes must not exceed maxScopes" },
  )
  .refine(
    (query) =>
      query.minNameLength === undefined ||
      query.maxNameLength === undefined ||
      query.minNameLength <= query.maxNameLength,
    { message: "minNameLength must not exceed maxNameLength" },
  )
  .refine(
    (query) =>
      !query.revokedFrom ||
      !query.revokedTo ||
      query.revokedFrom <= query.revokedTo,
    { message: "revokedFrom must be before revokedTo" },
  )
  .refine(
    (query) =>
      query.status !== "active" || (!query.revokedFrom && !query.revokedTo),
    { message: "revoked period requires revoked keys" },
  )
  .refine(
    (query) => !query.lifecycle || query.lifecycle !== query.excludeLifecycle,
    { message: "lifecycle and excludeLifecycle must differ" },
  )
  .refine(
    (query) =>
      !query.lifecycle ||
      !query.status ||
      query.lifecycle.startsWith(query.status),
    { message: "lifecycle and status must agree" },
  )
  .refine(
    (query) =>
      !query.lifecycle ||
      query.hasLastUsed === undefined ||
      query.lifecycle.endsWith(query.hasLastUsed ? "-used" : "-unused"),
    { message: "lifecycle and usage must agree" },
  )
  .refine((query) => !query.access || query.access !== query.excludeAccess, {
    message: "access and excludeAccess must differ",
  })
  .refine(
    (query) =>
      query.lastUsedYear === undefined ||
      query.lastUsedYear !== query.excludeLastUsedYear,
    { message: "lastUsedYear and excludeLastUsedYear must differ" },
  )
  .refine(
    (query) => query.hasLastUsed !== false || query.lastUsedYear === undefined,
    { message: "last used year requires used keys" },
  )
  .refine(
    (query) =>
      query.revokedYear === undefined ||
      query.revokedYear !== query.excludeRevokedYear,
    { message: "revokedYear and excludeRevokedYear must differ" },
  )
  .refine(
    (query) => query.status !== "active" || query.revokedYear === undefined,
    { message: "revoked year requires revoked keys" },
  )
  .refine(
    (query) => !query.category || query.category !== query.excludeCategory,
    { message: "category and excludeCategory must differ" },
  )
  // 🧩 複合区分と状態・レート制限・複合区分（状態×利用）の矛盾。
  .refine(
    (query) =>
      !query.category ||
      ((!query.status || query.category.startsWith(query.status)) &&
        (!query.rateLimit || query.category.split("-")[1] === query.rateLimit) &&
        (!query.lifecycle ||
          query.category.startsWith(query.lifecycle.split("-")[0]))),
    { message: "category conflicts with status, rate limit, or lifecycle" },
  )
  .refine(
    (query) =>
      !query.category ||
      !query.category.endsWith("unlimited") ||
      (query.minRateLimit === undefined && query.maxRateLimit === undefined),
    { message: "rate limit range requires limited keys" },
  )
  .refine(
    (query) =>
      !query.createdMonth ||
      query.createdMonth !== query.excludeCreatedMonth,
    { message: "createdMonth and excludeCreatedMonth must differ" },
  )
  // 🗓️ 年月と年の矛盾（発行・最終利用・失効で共通の形）。
  .refine(
    (query) =>
      (!query.createdMonth ||
        ((query.createdYear === undefined ||
          Number(query.createdMonth.slice(0, 4)) === query.createdYear) &&
          (query.excludeCreatedYear === undefined ||
            Number(query.createdMonth.slice(0, 4)) !==
              query.excludeCreatedYear))) &&
      (!query.lastUsedMonth ||
        ((query.lastUsedYear === undefined ||
          Number(query.lastUsedMonth.slice(0, 4)) === query.lastUsedYear) &&
          (query.excludeLastUsedYear === undefined ||
            Number(query.lastUsedMonth.slice(0, 4)) !==
              query.excludeLastUsedYear))) &&
      (!query.revokedMonth ||
        ((query.revokedYear === undefined ||
          Number(query.revokedMonth.slice(0, 4)) === query.revokedYear) &&
          (query.excludeRevokedYear === undefined ||
            Number(query.revokedMonth.slice(0, 4)) !==
              query.excludeRevokedYear))),
    { message: "month conflicts with year" },
  )
  .refine(
    (query) =>
      !query.lastUsedMonth ||
      query.lastUsedMonth !== query.excludeLastUsedMonth,
    { message: "lastUsedMonth and excludeLastUsedMonth must differ" },
  )
  .refine(
    (query) => query.hasLastUsed !== false || !query.lastUsedMonth,
    { message: "last used month requires used keys" },
  )
  .refine(
    (query) =>
      !query.revokedMonth || query.revokedMonth !== query.excludeRevokedMonth,
    { message: "revokedMonth and excludeRevokedMonth must differ" },
  )
  .refine(
    (query) => query.status !== "active" || !query.revokedMonth,
    { message: "revoked month requires revoked keys" },
  )
  .refine(
    (query) =>
      query.minPrefixLength === undefined ||
      query.maxPrefixLength === undefined ||
      query.minPrefixLength <= query.maxPrefixLength,
    { message: "minPrefixLength must not exceed maxPrefixLength" },
  )
  .refine(
    (query) =>
      query.minIdLength === undefined ||
      query.maxIdLength === undefined ||
      query.minIdLength <= query.maxIdLength,
    { message: "minIdLength must not exceed maxIdLength" },
  )
  .refine(
    (query) =>
      !query.stateCategory ||
      query.stateCategory !== query.excludeStateCategory,
    { message: "stateCategory and excludeStateCategory must differ" },
  )
  // 🧭 状態区分と権限区分・利用有無・複合区分（状態×利用）の矛盾。
  .refine(
    (query) => {
      if (!query.stateCategory) return true;
      const [access, usage] = query.stateCategory.split("-");
      return (
        (!query.access || query.access === access) &&
        query.excludeAccess !== access &&
        (query.hasLastUsed === undefined ||
          usage === (query.hasLastUsed ? "used" : "unused")) &&
        (!query.lifecycle || query.lifecycle.endsWith(`-${usage}`))
      );
    },
    { message: "stateCategory conflicts with access or usage filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeStateCategory) return true;
      const [access, usage] = query.excludeStateCategory.split("-");
      return !(
        query.access === access &&
        query.hasLastUsed !== undefined &&
        usage === (query.hasLastUsed ? "used" : "unused")
      );
    },
    { message: "excludeStateCategory conflicts with access and usage filters" },
  )
  .refine(
    (query) =>
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay),
    { message: "created weekday/day and exclusion must differ" },
  )
  // 🗓️ 発行日と発行年月の矛盾（その月に無い日は拒否する）。
  .refine(
    (query) => {
      if (query.createdDay === undefined || !query.createdMonth) return true;
      const year = Number(query.createdMonth.slice(0, 4));
      const month = Number(query.createdMonth.slice(5, 7));
      const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
      return query.createdDay <= daysInMonth;
    },
    { message: "createdDay conflicts with createdMonth" },
  )
  .refine(
    (query) =>
      (query.minTotalLength === undefined ||
        query.maxTotalLength === undefined ||
        query.minTotalLength <= query.maxTotalLength) &&
      (query.minLongestLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minLongestLength <= query.maxLongestLength) &&
      (query.minScopeLength === undefined ||
        query.maxScopeLength === undefined ||
        query.minScopeLength <= query.maxScopeLength),
    { message: "length range must not be reversed" },
  )
  // 🔤 合計・最長と個別の文字数範囲の矛盾。
  .refine(
    (query) =>
      !(
        query.maxTotalLength !== undefined &&
        ((query.minNameLength ?? 0) > query.maxTotalLength ||
          (query.minPrefixLength ?? 0) > query.maxTotalLength)
      ) &&
      !(
        query.minTotalLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxPrefixLength !== undefined &&
        query.minTotalLength > query.maxNameLength + query.maxPrefixLength
      ) &&
      !(
        query.maxLongestLength !== undefined &&
        ((query.minNameLength ?? 0) > query.maxLongestLength ||
          (query.minPrefixLength ?? 0) > query.maxLongestLength ||
          (query.minIdLength ?? 0) > query.maxLongestLength)
      ) &&
      !(
        query.minLongestLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxPrefixLength !== undefined &&
        query.maxIdLength !== undefined &&
        query.minLongestLength >
          Math.max(query.maxNameLength, query.maxPrefixLength, query.maxIdLength)
      ) &&
      !(
        query.minTotalLength !== undefined &&
        query.maxLongestLength !== undefined &&
        query.minTotalLength > query.maxLongestLength * 2
      ),
    { message: "total/longest length conflicts with length filters" },
  )
  // 🔤 スコープ名合計とスコープ数の矛盾（1件は3〜5文字）。
  .refine(
    (query) =>
      !(
        query.maxScopes !== undefined &&
        query.minScopeLength !== undefined &&
        query.minScopeLength > query.maxScopes * 5
      ) &&
      !(
        query.minScopes !== undefined &&
        query.maxScopeLength !== undefined &&
        query.maxScopeLength < query.minScopes * 3
      ),
    { message: "scope length conflicts with scope count filters" },
  )
  .refine(
    (query) =>
      !query.detailCategory ||
      query.detailCategory !== query.excludeDetailCategory,
    { message: "detailCategory and excludeDetailCategory must differ" },
  )
  // 🧭 詳細区分と状態・権限区分・レート制限・複合区分・状態区分の矛盾。
  .refine(
    (query) => {
      if (!query.detailCategory) return true;
      const [status, access, limit] = query.detailCategory.split("-");
      return (
        (!query.status || query.status === status) &&
        (!query.access || query.access === access) &&
        query.excludeAccess !== access &&
        (!query.rateLimit || query.rateLimit === limit) &&
        (!query.lifecycle || query.lifecycle.startsWith(status)) &&
        (!query.category || query.category === `${status}-${limit}`) &&
        (!query.stateCategory ||
          query.stateCategory.split("-")[0] === access) &&
        (limit !== "unlimited" ||
          (query.minRateLimit === undefined &&
            query.maxRateLimit === undefined))
      );
    },
    { message: "detailCategory conflicts with status, access, or rate limit filters" },
  )
  .refine(
    (query) => {
      if (!query.excludeDetailCategory) return true;
      const [status, access, limit] = query.excludeDetailCategory.split("-");
      return !(
        query.status === status &&
        query.access === access &&
        query.rateLimit === limit
      );
    },
    { message: "excludeDetailCategory conflicts with status, access, and rate limit filters" },
  )
  .refine(
    (query) =>
      query.createdHour === undefined ||
      query.createdHour !== query.excludeCreatedHour,
    { message: "createdHour and excludeCreatedHour must differ" },
  )
  .refine(
    (query) =>
      (query.minCombinedLength === undefined ||
        query.maxCombinedLength === undefined ||
        query.minCombinedLength <= query.maxCombinedLength) &&
      (query.minShortestLength === undefined ||
        query.maxShortestLength === undefined ||
        query.minShortestLength <= query.maxShortestLength),
    { message: "combined/shortest length range must not be reversed" },
  )
  // 🔤 合計（ID含む）・最短と個別・合計・最長の文字数範囲の矛盾。
  .refine(
    (query) =>
      !(
        query.maxCombinedLength !== undefined &&
        ((query.minNameLength ?? 0) > query.maxCombinedLength ||
          (query.minPrefixLength ?? 0) > query.maxCombinedLength ||
          (query.minIdLength ?? 0) > query.maxCombinedLength ||
          (query.minTotalLength ?? 0) > query.maxCombinedLength)
      ) &&
      !(
        query.minCombinedLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.maxPrefixLength !== undefined &&
        query.maxIdLength !== undefined &&
        query.minCombinedLength >
          query.maxNameLength + query.maxPrefixLength + query.maxIdLength
      ) &&
      !(
        query.minCombinedLength !== undefined &&
        query.maxTotalLength !== undefined &&
        query.maxIdLength !== undefined &&
        query.minCombinedLength > query.maxTotalLength + query.maxIdLength
      ) &&
      !(
        query.maxCombinedLength !== undefined &&
        query.minTotalLength !== undefined &&
        query.minIdLength !== undefined &&
        query.maxCombinedLength < query.minTotalLength + query.minIdLength
      ) &&
      !(
        query.minCombinedLength !== undefined &&
        query.maxLongestLength !== undefined &&
        query.minCombinedLength > query.maxLongestLength * 3
      ) &&
      !(
        query.maxCombinedLength !== undefined &&
        query.minLongestLength !== undefined &&
        query.maxCombinedLength < query.minLongestLength
      ) &&
      !(
        query.minShortestLength !== undefined &&
        ((query.maxNameLength !== undefined &&
          query.minShortestLength > query.maxNameLength) ||
          (query.maxPrefixLength !== undefined &&
            query.minShortestLength > query.maxPrefixLength) ||
          (query.maxIdLength !== undefined &&
            query.minShortestLength > query.maxIdLength) ||
          (query.maxLongestLength !== undefined &&
            query.minShortestLength > query.maxLongestLength))
      ) &&
      !(
        query.maxShortestLength !== undefined &&
        query.minNameLength !== undefined &&
        query.minPrefixLength !== undefined &&
        query.minIdLength !== undefined &&
        query.maxShortestLength <
          Math.min(query.minNameLength, query.minPrefixLength, query.minIdLength)
      ) &&
      !(
        query.minCombinedLength !== undefined &&
        query.maxShortestLength !== undefined &&
        query.minCombinedLength > query.maxShortestLength * 3
      ) &&
      !(
        query.maxCombinedLength !== undefined &&
        query.minShortestLength !== undefined &&
        query.maxCombinedLength < query.minShortestLength * 3
      ),
    { message: "combined/shortest length conflicts with length filters" },
  )
  // 🧩 拡張区分と詳細区分・状態・権限区分・レート制限・複合区分・
  // 制限区分・状態区分・利用有無の矛盾。
  .refine(
    (query) => {
      if (!query.extendedCategory) return true;
      const parts = query.extendedCategory.split("-");
      const [status, access, limit, usage] = parts;
      const detail = parts.slice(0, 3).join("-");
      return (
        query.extendedCategory !== query.excludeExtendedCategory &&
        (!query.detailCategory || query.detailCategory === detail) &&
        query.excludeDetailCategory !== detail &&
        (!query.status || query.status === status) &&
        (!query.access || query.access === access) &&
        query.excludeAccess !== access &&
        (!query.rateLimit || query.rateLimit === limit) &&
        (!query.lifecycle || query.lifecycle === `${status}-${usage}`) &&
        query.excludeLifecycle !== `${status}-${usage}` &&
        (!query.category || query.category === `${status}-${limit}`) &&
        query.excludeCategory !== `${status}-${limit}` &&
        (!query.stateCategory ||
          query.stateCategory === `${access}-${usage}`) &&
        query.excludeStateCategory !== `${access}-${usage}` &&
        (query.hasLastUsed === undefined ||
          usage === (query.hasLastUsed ? "used" : "unused")) &&
        (limit !== "unlimited" ||
          (query.minRateLimit === undefined &&
            query.maxRateLimit === undefined))
      );
    },
    { message: "extendedCategory conflicts with detail category or usage filters" },
  )
  // 🧩 他の条件で除外拡張区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeExtendedCategory) return true;
      const usage =
        query.hasLastUsed === undefined
          ? query.lifecycle?.split("-")[1] || query.stateCategory?.split("-")[1]
          : query.hasLastUsed
            ? "used"
            : "unused";
      const status = query.status || query.lifecycle?.split("-")[0] || query.category?.split("-")[0];
      const access = query.access || query.stateCategory?.split("-")[0];
      const limit = query.rateLimit || query.category?.split("-")[1];
      const determined =
        query.detailCategory && usage
          ? `${query.detailCategory}-${usage}`
          : status && access && limit && usage
            ? `${status}-${access}-${limit}-${usage}`
            : "";
      return determined !== query.excludeExtendedCategory;
    },
    { message: "excludeExtendedCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.createdMinute === undefined ||
      query.createdMinute !== query.excludeCreatedMinute,
    { message: "createdMinute and excludeCreatedMinute must differ" },
  )
  .refine(
    (query) =>
      query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread,
    { message: "minLengthSpread must not exceed maxLengthSpread" },
  )
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  .refine(
    (query) => {
      const mins = [query.minNameLength, query.minPrefixLength, query.minIdLength];
      const maxes = [query.maxNameLength, query.maxPrefixLength, query.maxIdLength];
      return (
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minLengthSpread <= query.maxLongestLength) &&
        (query.minLengthSpread === undefined ||
          query.maxLongestLength === undefined ||
          query.minShortestLength === undefined ||
          query.minLengthSpread <=
            query.maxLongestLength - query.minShortestLength) &&
        (query.minLengthSpread === undefined ||
          maxes.some((value) => value === undefined) ||
          query.minLengthSpread <= Math.max(...(maxes as number[]))) &&
        (query.maxLengthSpread === undefined ||
          query.minLongestLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread >=
            query.minLongestLength - query.maxShortestLength) &&
        !(
          query.maxLengthSpread !== undefined &&
          mins.some(
            (min, index) =>
              min !== undefined &&
              maxes.every(
                (value, other) => other === index || value !== undefined,
              ) &&
              min -
                Math.max(
                  ...(maxes.filter((_, other) => other !== index) as number[]),
                ) >
                query.maxLengthSpread!,
          )
        )
      );
    },
    { message: "length spread conflicts with field lengths" },
  )
  // 🧩 全区分と拡張区分・詳細区分・状態・権限区分・レート制限・
  // 複合区分・制限区分・状態区分・利用有無・名前の空白の矛盾。
  .refine(
    (query) => {
      if (!query.fullCategory) return true;
      const spaced = query.fullCategory.endsWith("-spaced");
      const extended = query.fullCategory.replace(/-(spaced|compact)$/, "");
      const [status, access, limit, usage] = extended.split("-");
      const detail = extended.split("-").slice(0, 3).join("-");
      return (
        query.fullCategory !== query.excludeFullCategory &&
        (!query.extendedCategory || query.extendedCategory === extended) &&
        query.excludeExtendedCategory !== extended &&
        (!query.detailCategory || query.detailCategory === detail) &&
        query.excludeDetailCategory !== detail &&
        (!query.status || query.status === status) &&
        (!query.access || query.access === access) &&
        query.excludeAccess !== access &&
        (!query.rateLimit || query.rateLimit === limit) &&
        (!query.lifecycle || query.lifecycle === `${status}-${usage}`) &&
        query.excludeLifecycle !== `${status}-${usage}` &&
        (!query.category || query.category === `${status}-${limit}`) &&
        query.excludeCategory !== `${status}-${limit}` &&
        (!query.stateCategory ||
          query.stateCategory === `${access}-${usage}`) &&
        query.excludeStateCategory !== `${access}-${usage}` &&
        (query.hasLastUsed === undefined ||
          usage === (query.hasLastUsed ? "used" : "unused")) &&
        (limit !== "unlimited" ||
          (query.minRateLimit === undefined &&
            query.maxRateLimit === undefined)) &&
        // 🔤 空白ありは単語数2以上・名前2文字以上、空白なしは
        // 単語数1以下（空名は0）になる。
        !(spaced && query.maxNameWords !== undefined && query.maxNameWords < 2) &&
        !(!spaced && query.minNameWords !== undefined && query.minNameWords >= 2) &&
        !(spaced && query.maxNameLength !== undefined && query.maxNameLength < 2)
      );
    },
    { message: "fullCategory conflicts with extended category or name filters" },
  )
  // 🧩 他の条件で除外全区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeFullCategory) return true;
      const spaced = query.excludeFullCategory.endsWith("-spaced");
      const extended = query.excludeFullCategory.replace(
        /-(spaced|compact)$/,
        "",
      );
      const usage =
        query.hasLastUsed === undefined
          ? query.lifecycle?.split("-")[1] || query.stateCategory?.split("-")[1]
          : query.hasLastUsed
            ? "used"
            : "unused";
      const status =
        query.status || query.lifecycle?.split("-")[0] || query.category?.split("-")[0];
      const access = query.access || query.stateCategory?.split("-")[0];
      const limit = query.rateLimit || query.category?.split("-")[1];
      const determinedExtended =
        query.extendedCategory ||
        (query.detailCategory && usage
          ? `${query.detailCategory}-${usage}`
          : status && access && limit && usage
            ? `${status}-${access}-${limit}-${usage}`
            : "");
      const determinedSpaced =
        query.minNameWords !== undefined && query.minNameWords >= 2
          ? true
          : query.maxNameWords !== undefined && query.maxNameWords <= 1
            ? false
            : undefined;
      return !(
        determinedExtended === extended && determinedSpaced === spaced
      );
    },
    { message: "excludeFullCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.createdSecond === undefined ||
      query.createdSecond !== query.excludeCreatedSecond,
    { message: "createdSecond and excludeCreatedSecond must differ" },
  )
  .refine(
    (query) =>
      (query.minMedianLength === undefined ||
        query.maxMedianLength === undefined ||
        query.minMedianLength <= query.maxMedianLength) &&
      (query.minNameWords === undefined ||
        query.maxNameWords === undefined ||
        query.minNameWords <= query.maxNameWords),
    { message: "median length / name words range must not be reversed" },
  )
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾。
  .refine(
    (query) => {
      const mins = [query.minNameLength, query.minPrefixLength, query.minIdLength];
      const maxes = [query.maxNameLength, query.maxPrefixLength, query.maxIdLength];
      const sortedMins = mins.filter((v) => v !== undefined).sort((a, b) => a! - b!);
      const sortedMaxes = maxes.filter((v) => v !== undefined).sort((a, b) => a! - b!);
      return (
        (query.minMedianLength === undefined ||
          query.maxLongestLength === undefined ||
          query.minMedianLength <= query.maxLongestLength) &&
        (query.maxMedianLength === undefined ||
          query.minShortestLength === undefined ||
          query.maxMedianLength >= query.minShortestLength) &&
        // 🔤 中央値は少なくとも2項目がその値以上／以下になる。
        (query.minMedianLength === undefined ||
          sortedMaxes.length < 2 ||
          query.minMedianLength <= sortedMaxes[sortedMaxes.length - 2]) &&
        (query.maxMedianLength === undefined ||
          sortedMins.length < 2 ||
          query.maxMedianLength >= sortedMins[1]) &&
        (query.minMedianLength === undefined ||
          query.maxCombinedLength === undefined ||
          query.minMedianLength * 2 <= query.maxCombinedLength) &&
        (query.minMedianLength === undefined ||
          query.maxShortestLength === undefined ||
          query.maxLengthSpread === undefined ||
          query.minMedianLength - query.maxShortestLength <=
            query.maxLengthSpread)
      );
    },
    { message: "median length conflicts with field lengths" },
  )
  // 🔤 名前の単語数と名前文字数の矛盾（単語数 n には最低 2n-1 文字）。
  .refine(
    (query) =>
      !(
        query.minNameWords !== undefined &&
        query.minNameWords >= 1 &&
        query.maxNameLength !== undefined &&
        query.maxNameLength < query.minNameWords * 2 - 1
      ) &&
      !(
        query.maxNameWords === 0 &&
        query.minNameLength !== undefined &&
        query.minNameLength >= 1
      ),
    { message: "name words conflicts with name length" },
  )
  // 🧩 完全区分と全区分・拡張区分・詳細区分・状態・権限区分・
  // レート制限・複合区分・制限区分・状態区分・利用有無・名前の空白・
  // 接頭辞の数字の矛盾。
  .refine(
    (query) => {
      if (!query.completeCategory) return true;
      const digit = query.completeCategory.endsWith("-prefix-digit");
      const full = query.completeCategory.replace(
        /-prefix-(digit|nodigit)$/,
        "",
      );
      const spaced = full.endsWith("-spaced");
      const extended = full.replace(/-(spaced|compact)$/, "");
      const [status, access, limit, usage] = extended.split("-");
      const detail = extended.split("-").slice(0, 3).join("-");
      return (
        query.completeCategory !== query.excludeCompleteCategory &&
        (!query.fullCategory || query.fullCategory === full) &&
        query.excludeFullCategory !== full &&
        (!query.extendedCategory || query.extendedCategory === extended) &&
        query.excludeExtendedCategory !== extended &&
        (!query.detailCategory || query.detailCategory === detail) &&
        query.excludeDetailCategory !== detail &&
        (!query.status || query.status === status) &&
        (!query.access || query.access === access) &&
        query.excludeAccess !== access &&
        (!query.rateLimit || query.rateLimit === limit) &&
        (!query.lifecycle || query.lifecycle === `${status}-${usage}`) &&
        query.excludeLifecycle !== `${status}-${usage}` &&
        (!query.category || query.category === `${status}-${limit}`) &&
        query.excludeCategory !== `${status}-${limit}` &&
        (!query.stateCategory ||
          query.stateCategory === `${access}-${usage}`) &&
        query.excludeStateCategory !== `${access}-${usage}` &&
        (query.hasLastUsed === undefined ||
          usage === (query.hasLastUsed ? "used" : "unused")) &&
        (limit !== "unlimited" ||
          (query.minRateLimit === undefined &&
            query.maxRateLimit === undefined)) &&
        !(spaced && query.maxNameWords !== undefined && query.maxNameWords < 2) &&
        !(!spaced && query.minNameWords !== undefined && query.minNameWords >= 2) &&
        !(spaced && query.maxNameLength !== undefined && query.maxNameLength < 2) &&
        !(digit && query.maxPrefixLength === 0)
      );
    },
    { message: "completeCategory conflicts with full category or prefix digit" },
  )
  // 🧩 他の条件で除外完全区分に固定される場合も矛盾とする。
  .refine(
    (query) => {
      if (!query.excludeCompleteCategory) return true;
      const digit = query.excludeCompleteCategory.endsWith("-prefix-digit");
      const excludedFull = query.excludeCompleteCategory.replace(
        /-prefix-(digit|nodigit)$/,
        "",
      );
      const usage =
        query.hasLastUsed === undefined
          ? query.lifecycle?.split("-")[1] || query.stateCategory?.split("-")[1]
          : query.hasLastUsed
            ? "used"
            : "unused";
      const status =
        query.status || query.lifecycle?.split("-")[0] || query.category?.split("-")[0];
      const access = query.access || query.stateCategory?.split("-")[0];
      const limit = query.rateLimit || query.category?.split("-")[1];
      const determinedExtended =
        query.extendedCategory ||
        (query.detailCategory && usage
          ? `${query.detailCategory}-${usage}`
          : status && access && limit && usage
            ? `${status}-${access}-${limit}-${usage}`
            : "");
      const determinedSpaced =
        query.minNameWords !== undefined && query.minNameWords >= 2
          ? true
          : query.maxNameWords !== undefined && query.maxNameWords <= 1
            ? false
            : undefined;
      const determinedFull =
        query.fullCategory ||
        (determinedExtended && determinedSpaced !== undefined
          ? `${determinedExtended}-${determinedSpaced ? "spaced" : "compact"}`
          : "");
      const determinedDigit =
        query.maxPrefixLength === 0 ? false : undefined;
      return !(
        determinedFull === excludedFull && determinedDigit === digit
      );
    },
    { message: "excludeCompleteCategory conflicts with other filters" },
  )
  .refine(
    (query) =>
      query.createdMillisecond === undefined ||
      query.createdMillisecond !== query.excludeCreatedMillisecond,
    {
      message:
        "createdMillisecond and excludeCreatedMillisecond must differ",
    },
  )
  // 🔤 接頭辞の末尾区画の文字数と接頭辞文字数の矛盾。
  .refine(
    (query) =>
      !(
        query.prefixSuffixLength !== undefined &&
        query.prefixSuffixLength === query.excludePrefixSuffixLength
      ) &&
      !(
        query.prefixSuffixLength !== undefined &&
        query.maxPrefixLength !== undefined &&
        query.prefixSuffixLength > query.maxPrefixLength
      ) &&
      !(
        query.prefixSuffixLength !== undefined &&
        query.prefixSuffixLength >= 1 &&
        query.maxPrefixLength === 0
      ),
    { message: "prefix suffix length conflicts with prefix length" },
  )
  .refine(
    (query) =>
      (query.minPrefixSegments === undefined ||
        query.maxPrefixSegments === undefined ||
        query.minPrefixSegments <= query.maxPrefixSegments) &&
      (query.minCombinedWords === undefined ||
        query.maxCombinedWords === undefined ||
        query.minCombinedWords <= query.maxCombinedWords) &&
      (query.minNameLongestWordLength === undefined ||
        query.maxNameLongestWordLength === undefined ||
        query.minNameLongestWordLength <= query.maxNameLongestWordLength),
    { message: "segment/word range must not be reversed" },
  )
  // 🔤 接頭辞の区分数と接頭辞文字数の矛盾。
  .refine(
    (query) =>
      !(
        query.minPrefixSegments !== undefined &&
        query.minPrefixSegments >= 1 &&
        query.maxPrefixLength !== undefined &&
        query.maxPrefixLength < 2 * query.minPrefixSegments - 1
      ) &&
      !(
        query.maxPrefixSegments === 0 &&
        query.minPrefixLength !== undefined &&
        query.minPrefixLength >= 1
      ),
    { message: "prefix segments conflict with prefix length" },
  )
  // 🔤 名前と接頭辞の単語数と名前の単語数・接頭辞の区分数の矛盾。
  .refine(
    (query) =>
      !(
        query.minCombinedWords !== undefined &&
        query.maxNameWords !== undefined &&
        query.maxPrefixSegments !== undefined &&
        query.minCombinedWords > query.maxNameWords + query.maxPrefixSegments
      ) &&
      !(
        query.maxCombinedWords !== undefined &&
        query.minNameWords !== undefined &&
        query.minPrefixSegments !== undefined &&
        query.maxCombinedWords < query.minNameWords + query.minPrefixSegments
      ),
    { message: "combined words conflict with name words or prefix segments" },
  )
  // 🔤 名前の最長単語と名前文字数・名前の単語数の矛盾。
  .refine(
    (query) =>
      !(
        query.minNameLongestWordLength !== undefined &&
        query.maxNameLength !== undefined &&
        query.minNameLongestWordLength > query.maxNameLength
      ) &&
      !(
        query.minNameLongestWordLength !== undefined &&
        query.minNameLongestWordLength >= 1 &&
        query.maxNameWords === 0
      ) &&
      !(
        query.maxNameLongestWordLength !== undefined &&
        query.maxNameWords !== undefined &&
        query.maxNameWords >= 1 &&
        query.minNameLength !== undefined &&
        query.minNameLength >
          query.maxNameWords * query.maxNameLongestWordLength +
            (query.maxNameWords - 1)
      ),
    { message: "name longest word conflicts with name length or words" },
  );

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

// 📋 監査ログの閲覧条件。操作種別は server/audit.ts の一覧と一致させる。
const auditActionSchema = z.enum([
  "member.invited",
  "member.joined",
  "member.role_changed",
  "member.removed",
  "api_key.created",
  "api_key.revoked",
  "trigger.created",
  "trigger.revoked",
  "schedule.created",
  "schedule.updated",
  "schedule.deleted",
  "backup.exported",
  "backup.restored",
  "recipe.deleted",
  "recipe.restored",
  "recipe.duplicated",
  "recipe.pinned",
  "recipe.unpinned",
  "recipe.exported",
  "recipe.imported",
  "session.revoked",
  "member.password_changed",
  "auth.login_locked",
  "member.totp_enabled",
  "member.totp_disabled",
  "member.totp_recovery_regenerated",
  "member.totp_recovery_used",
]);
const auditActionGroupSchema = z.enum([
  "member",
  "api_key",
  "trigger",
  "schedule",
  "backup",
  "recipe",
  "session",
  "auth",
]);
const auditActorRoleSchema = z.enum([
  "owner",
  "editor",
  "viewer",
  "local",
]);
const auditCategorySchema = z.enum([
  "owner-complete",
  "owner-partial",
  "owner-bare",
  "editor-complete",
  "editor-partial",
  "editor-bare",
  "viewer-complete",
  "viewer-partial",
  "viewer-bare",
  "local-complete",
  "local-partial",
  "local-bare",
]);
const auditRecordKindSchema = z.enum([
  "workspace-complete",
  "workspace-partial",
  "workspace-bare",
  "local-complete",
  "local-partial",
  "local-bare",
]);
const auditDetailCategorySchema = z.enum([
  "workspace-owner-complete",
  "workspace-owner-partial",
  "workspace-owner-bare",
  "workspace-editor-complete",
  "workspace-editor-partial",
  "workspace-editor-bare",
  "workspace-viewer-complete",
  "workspace-viewer-partial",
  "workspace-viewer-bare",
  "workspace-local-complete",
  "workspace-local-partial",
  "workspace-local-bare",
  "local-owner-complete",
  "local-owner-partial",
  "local-owner-bare",
  "local-editor-complete",
  "local-editor-partial",
  "local-editor-bare",
  "local-viewer-complete",
  "local-viewer-partial",
  "local-viewer-bare",
  "local-local-complete",
  "local-local-partial",
  "local-local-bare"
]);
// 📋 拡張区分（記録範囲×ロール×対象・補足の有無の組み合わせ）。
const auditExtendedCategorySchema = z.enum([
  "workspace-owner-complete",
  "workspace-owner-target-only",
  "workspace-owner-detail-only",
  "workspace-owner-bare",
  "workspace-editor-complete",
  "workspace-editor-target-only",
  "workspace-editor-detail-only",
  "workspace-editor-bare",
  "workspace-viewer-complete",
  "workspace-viewer-target-only",
  "workspace-viewer-detail-only",
  "workspace-viewer-bare",
  "workspace-local-complete",
  "workspace-local-target-only",
  "workspace-local-detail-only",
  "workspace-local-bare",
  "local-owner-complete",
  "local-owner-target-only",
  "local-owner-detail-only",
  "local-owner-bare",
  "local-editor-complete",
  "local-editor-target-only",
  "local-editor-detail-only",
  "local-editor-bare",
  "local-viewer-complete",
  "local-viewer-target-only",
  "local-viewer-detail-only",
  "local-viewer-bare",
  "local-local-complete",
  "local-local-target-only",
  "local-local-detail-only",
  "local-local-bare"
]);
// 📋 全区分（拡張区分×操作者名の空白の有無の組み合わせ）。
const auditFullCategorySchema = z.enum([
  "workspace-owner-complete-spaced",
  "workspace-owner-complete-compact",
  "workspace-owner-target-only-spaced",
  "workspace-owner-target-only-compact",
  "workspace-owner-detail-only-spaced",
  "workspace-owner-detail-only-compact",
  "workspace-owner-bare-spaced",
  "workspace-owner-bare-compact",
  "workspace-editor-complete-spaced",
  "workspace-editor-complete-compact",
  "workspace-editor-target-only-spaced",
  "workspace-editor-target-only-compact",
  "workspace-editor-detail-only-spaced",
  "workspace-editor-detail-only-compact",
  "workspace-editor-bare-spaced",
  "workspace-editor-bare-compact",
  "workspace-viewer-complete-spaced",
  "workspace-viewer-complete-compact",
  "workspace-viewer-target-only-spaced",
  "workspace-viewer-target-only-compact",
  "workspace-viewer-detail-only-spaced",
  "workspace-viewer-detail-only-compact",
  "workspace-viewer-bare-spaced",
  "workspace-viewer-bare-compact",
  "workspace-local-complete-spaced",
  "workspace-local-complete-compact",
  "workspace-local-target-only-spaced",
  "workspace-local-target-only-compact",
  "workspace-local-detail-only-spaced",
  "workspace-local-detail-only-compact",
  "workspace-local-bare-spaced",
  "workspace-local-bare-compact",
  "local-owner-complete-spaced",
  "local-owner-complete-compact",
  "local-owner-target-only-spaced",
  "local-owner-target-only-compact",
  "local-owner-detail-only-spaced",
  "local-owner-detail-only-compact",
  "local-owner-bare-spaced",
  "local-owner-bare-compact",
  "local-editor-complete-spaced",
  "local-editor-complete-compact",
  "local-editor-target-only-spaced",
  "local-editor-target-only-compact",
  "local-editor-detail-only-spaced",
  "local-editor-detail-only-compact",
  "local-editor-bare-spaced",
  "local-editor-bare-compact",
  "local-viewer-complete-spaced",
  "local-viewer-complete-compact",
  "local-viewer-target-only-spaced",
  "local-viewer-target-only-compact",
  "local-viewer-detail-only-spaced",
  "local-viewer-detail-only-compact",
  "local-viewer-bare-spaced",
  "local-viewer-bare-compact",
  "local-local-complete-spaced",
  "local-local-complete-compact",
  "local-local-target-only-spaced",
  "local-local-target-only-compact",
  "local-local-detail-only-spaced",
  "local-local-detail-only-compact",
  "local-local-bare-spaced",
  "local-local-bare-compact"
]);
// 📋 完全区分（全区分×補足の空白の有無の組み合わせ、補足なしは空白なし）。
const auditCompleteCategorySchema = z.enum([
  "workspace-owner-complete-spaced-detail-spaced",
  "workspace-owner-complete-spaced-detail-compact",
  "workspace-owner-complete-compact-detail-spaced",
  "workspace-owner-complete-compact-detail-compact",
  "workspace-owner-target-only-spaced-detail-spaced",
  "workspace-owner-target-only-spaced-detail-compact",
  "workspace-owner-target-only-compact-detail-spaced",
  "workspace-owner-target-only-compact-detail-compact",
  "workspace-owner-detail-only-spaced-detail-spaced",
  "workspace-owner-detail-only-spaced-detail-compact",
  "workspace-owner-detail-only-compact-detail-spaced",
  "workspace-owner-detail-only-compact-detail-compact",
  "workspace-owner-bare-spaced-detail-spaced",
  "workspace-owner-bare-spaced-detail-compact",
  "workspace-owner-bare-compact-detail-spaced",
  "workspace-owner-bare-compact-detail-compact",
  "workspace-editor-complete-spaced-detail-spaced",
  "workspace-editor-complete-spaced-detail-compact",
  "workspace-editor-complete-compact-detail-spaced",
  "workspace-editor-complete-compact-detail-compact",
  "workspace-editor-target-only-spaced-detail-spaced",
  "workspace-editor-target-only-spaced-detail-compact",
  "workspace-editor-target-only-compact-detail-spaced",
  "workspace-editor-target-only-compact-detail-compact",
  "workspace-editor-detail-only-spaced-detail-spaced",
  "workspace-editor-detail-only-spaced-detail-compact",
  "workspace-editor-detail-only-compact-detail-spaced",
  "workspace-editor-detail-only-compact-detail-compact",
  "workspace-editor-bare-spaced-detail-spaced",
  "workspace-editor-bare-spaced-detail-compact",
  "workspace-editor-bare-compact-detail-spaced",
  "workspace-editor-bare-compact-detail-compact",
  "workspace-viewer-complete-spaced-detail-spaced",
  "workspace-viewer-complete-spaced-detail-compact",
  "workspace-viewer-complete-compact-detail-spaced",
  "workspace-viewer-complete-compact-detail-compact",
  "workspace-viewer-target-only-spaced-detail-spaced",
  "workspace-viewer-target-only-spaced-detail-compact",
  "workspace-viewer-target-only-compact-detail-spaced",
  "workspace-viewer-target-only-compact-detail-compact",
  "workspace-viewer-detail-only-spaced-detail-spaced",
  "workspace-viewer-detail-only-spaced-detail-compact",
  "workspace-viewer-detail-only-compact-detail-spaced",
  "workspace-viewer-detail-only-compact-detail-compact",
  "workspace-viewer-bare-spaced-detail-spaced",
  "workspace-viewer-bare-spaced-detail-compact",
  "workspace-viewer-bare-compact-detail-spaced",
  "workspace-viewer-bare-compact-detail-compact",
  "workspace-local-complete-spaced-detail-spaced",
  "workspace-local-complete-spaced-detail-compact",
  "workspace-local-complete-compact-detail-spaced",
  "workspace-local-complete-compact-detail-compact",
  "workspace-local-target-only-spaced-detail-spaced",
  "workspace-local-target-only-spaced-detail-compact",
  "workspace-local-target-only-compact-detail-spaced",
  "workspace-local-target-only-compact-detail-compact",
  "workspace-local-detail-only-spaced-detail-spaced",
  "workspace-local-detail-only-spaced-detail-compact",
  "workspace-local-detail-only-compact-detail-spaced",
  "workspace-local-detail-only-compact-detail-compact",
  "workspace-local-bare-spaced-detail-spaced",
  "workspace-local-bare-spaced-detail-compact",
  "workspace-local-bare-compact-detail-spaced",
  "workspace-local-bare-compact-detail-compact",
  "local-owner-complete-spaced-detail-spaced",
  "local-owner-complete-spaced-detail-compact",
  "local-owner-complete-compact-detail-spaced",
  "local-owner-complete-compact-detail-compact",
  "local-owner-target-only-spaced-detail-spaced",
  "local-owner-target-only-spaced-detail-compact",
  "local-owner-target-only-compact-detail-spaced",
  "local-owner-target-only-compact-detail-compact",
  "local-owner-detail-only-spaced-detail-spaced",
  "local-owner-detail-only-spaced-detail-compact",
  "local-owner-detail-only-compact-detail-spaced",
  "local-owner-detail-only-compact-detail-compact",
  "local-owner-bare-spaced-detail-spaced",
  "local-owner-bare-spaced-detail-compact",
  "local-owner-bare-compact-detail-spaced",
  "local-owner-bare-compact-detail-compact",
  "local-editor-complete-spaced-detail-spaced",
  "local-editor-complete-spaced-detail-compact",
  "local-editor-complete-compact-detail-spaced",
  "local-editor-complete-compact-detail-compact",
  "local-editor-target-only-spaced-detail-spaced",
  "local-editor-target-only-spaced-detail-compact",
  "local-editor-target-only-compact-detail-spaced",
  "local-editor-target-only-compact-detail-compact",
  "local-editor-detail-only-spaced-detail-spaced",
  "local-editor-detail-only-spaced-detail-compact",
  "local-editor-detail-only-compact-detail-spaced",
  "local-editor-detail-only-compact-detail-compact",
  "local-editor-bare-spaced-detail-spaced",
  "local-editor-bare-spaced-detail-compact",
  "local-editor-bare-compact-detail-spaced",
  "local-editor-bare-compact-detail-compact",
  "local-viewer-complete-spaced-detail-spaced",
  "local-viewer-complete-spaced-detail-compact",
  "local-viewer-complete-compact-detail-spaced",
  "local-viewer-complete-compact-detail-compact",
  "local-viewer-target-only-spaced-detail-spaced",
  "local-viewer-target-only-spaced-detail-compact",
  "local-viewer-target-only-compact-detail-spaced",
  "local-viewer-target-only-compact-detail-compact",
  "local-viewer-detail-only-spaced-detail-spaced",
  "local-viewer-detail-only-spaced-detail-compact",
  "local-viewer-detail-only-compact-detail-spaced",
  "local-viewer-detail-only-compact-detail-compact",
  "local-viewer-bare-spaced-detail-spaced",
  "local-viewer-bare-spaced-detail-compact",
  "local-viewer-bare-compact-detail-spaced",
  "local-viewer-bare-compact-detail-compact",
  "local-local-complete-spaced-detail-spaced",
  "local-local-complete-spaced-detail-compact",
  "local-local-complete-compact-detail-spaced",
  "local-local-complete-compact-detail-compact",
  "local-local-target-only-spaced-detail-spaced",
  "local-local-target-only-spaced-detail-compact",
  "local-local-target-only-compact-detail-spaced",
  "local-local-target-only-compact-detail-compact",
  "local-local-detail-only-spaced-detail-spaced",
  "local-local-detail-only-spaced-detail-compact",
  "local-local-detail-only-compact-detail-spaced",
  "local-local-detail-only-compact-detail-compact",
  "local-local-bare-spaced-detail-spaced",
  "local-local-bare-spaced-detail-compact",
  "local-local-bare-compact-detail-spaced",
  "local-local-bare-compact-detail-compact",
]);
// 📋 操作者区分（ロール×対象・補足のそろい具合）と他の条件が矛盾しないかを見る。
function auditCategoryAgrees(
  category: string | undefined,
  query: {
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
  },
): boolean {
  if (!category) return true;
  const role = category.slice(0, category.lastIndexOf("-"));
  const completeness = category.slice(category.lastIndexOf("-") + 1);
  if (query.actorRole && query.actorRole !== role) return false;
  if (query.excludeActorRole === role) return false;
  if (
    query.recordKind &&
    !query.recordKind.endsWith(`-${completeness}`)
  )
    return false;
  if (
    completeness === "complete" &&
    (query.hasTarget === "no" || query.hasDetail === "no")
  )
    return false;
  if (
    completeness === "bare" &&
    (query.hasTarget === "yes" ||
      query.hasDetail === "yes" ||
      query.target ||
      query.detail)
  )
    return false;
  if (
    completeness === "partial" &&
    ((query.hasTarget === "yes" && query.hasDetail === "yes") ||
      (query.hasTarget === "no" && query.hasDetail === "no"))
  )
    return false;
  if (role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}
// 📋 詳細区分（記録範囲×ロール×対象・補足のそろい具合）と
// 他の条件が矛盾しないかを見る。
function auditDetailCategoryAgrees(
  detailCategory: string | undefined,
  query: {
    scope?: string;
    excludeScope?: string;
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    excludeRecordKind?: string;
    category?: string;
    excludeCategory?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
  },
): boolean {
  if (!detailCategory) return true;
  const [scope, role, completeness] = detailCategory.split("-");
  if (query.scope && query.scope !== scope) return false;
  if (query.excludeScope === scope) return false;
  if (query.actorRole && query.actorRole !== role) return false;
  if (query.excludeActorRole === role) return false;
  if (
    query.recordKind &&
    query.recordKind !== `${scope}-${completeness}`
  )
    return false;
  if (query.excludeRecordKind === `${scope}-${completeness}`) return false;
  if (query.category && query.category !== `${role}-${completeness}`)
    return false;
  if (query.excludeCategory === `${role}-${completeness}`) return false;
  if (
    completeness === "complete" &&
    (query.hasTarget === "no" || query.hasDetail === "no")
  )
    return false;
  if (
    completeness === "bare" &&
    (query.hasTarget === "yes" ||
      query.hasDetail === "yes" ||
      query.target ||
      query.detail)
  )
    return false;
  if (
    completeness === "partial" &&
    ((query.hasTarget === "yes" && query.hasDetail === "yes") ||
      (query.hasTarget === "no" && query.hasDetail === "no"))
  )
    return false;
  if (role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}

// 📋 拡張区分の部品（記録範囲・ロール・対象／補足の有無）を取り出す。
function auditExtendedParts(extendedCategory: string) {
  const [scope, role, ...rest] = extendedCategory.split("-");
  const kind = rest.join("-");
  return {
    scope,
    role,
    kind,
    completeness:
      kind === "complete" ? "complete" : kind === "bare" ? "bare" : "partial",
    hasTarget: kind === "complete" || kind === "target-only",
    hasDetail: kind === "complete" || kind === "detail-only",
  };
}
// 📋 拡張区分と他の条件が矛盾しないかを見る。
function auditExtendedCategoryAgrees(
  extendedCategory: string | undefined,
  query: {
    scope?: string;
    excludeScope?: string;
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    excludeRecordKind?: string;
    category?: string;
    excludeCategory?: string;
    detailCategory?: string;
    excludeDetailCategory?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    minTargetLength?: number;
    maxTargetLength?: number;
    minDetailLength?: number;
    maxDetailLength?: number;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
    minShortestLength?: number;
  },
): boolean {
  if (!extendedCategory) return true;
  const parts = auditExtendedParts(extendedCategory);
  if (query.scope && query.scope !== parts.scope) return false;
  if (query.excludeScope === parts.scope) return false;
  if (query.actorRole && query.actorRole !== parts.role) return false;
  if (query.excludeActorRole === parts.role) return false;
  if (
    query.recordKind &&
    query.recordKind !== `${parts.scope}-${parts.completeness}`
  )
    return false;
  if (query.excludeRecordKind === `${parts.scope}-${parts.completeness}`)
    return false;
  if (query.category && query.category !== `${parts.role}-${parts.completeness}`)
    return false;
  if (query.excludeCategory === `${parts.role}-${parts.completeness}`)
    return false;
  const detailCategory = `${parts.scope}-${parts.role}-${parts.completeness}`;
  if (query.detailCategory && query.detailCategory !== detailCategory)
    return false;
  if (query.excludeDetailCategory === detailCategory) return false;
  if (parts.hasTarget) {
    if (query.hasTarget === "no" || query.maxTargetLength === 0) return false;
  } else if (
    query.hasTarget === "yes" ||
    query.target ||
    (query.minTargetLength ?? 0) > 0
  )
    return false;
  if (parts.hasDetail) {
    if (query.hasDetail === "no" || query.maxDetailLength === 0) return false;
  } else if (
    query.hasDetail === "yes" ||
    query.detail ||
    (query.minDetailLength ?? 0) > 0
  )
    return false;
  if (parts.role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0 ||
      (query.minShortestLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}
// 📋 除外拡張区分が他の条件で固定されてしまうかを見る。
function auditExcludeExtendedFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  excludeExtendedCategory?: string;
}): boolean {
  if (!query.excludeExtendedCategory) return false;
  const parts = auditExtendedParts(query.excludeExtendedCategory);
  const scopeFixed =
    query.scope ??
    query.recordKind?.split("-")[0] ??
    query.detailCategory?.split("-")[0];
  const roleFixed =
    query.actorRole ??
    (query.category
      ? query.category.slice(0, query.category.lastIndexOf("-"))
      : undefined) ??
    query.detailCategory?.split("-")[1] ??
    (query.hasActor === "no" ? "local" : undefined);
  const targetFixed =
    query.hasTarget === "yes" || query.target || (query.minTargetLength ?? 0) > 0
      ? true
      : query.hasTarget === "no" || query.maxTargetLength === 0
        ? false
        : undefined;
  const detailFixed =
    query.hasDetail === "yes" || query.detail || (query.minDetailLength ?? 0) > 0
      ? true
      : query.hasDetail === "no" || query.maxDetailLength === 0
        ? false
        : undefined;
  return (
    scopeFixed === parts.scope &&
    roleFixed === parts.role &&
    targetFixed === parts.hasTarget &&
    detailFixed === parts.hasDetail
  );
}
// 🔢 合計・最長・最短項目と個別文字数範囲の矛盾も 400 にする。
function auditTotalLongestAgrees(query: {
  minIdLength?: number;
  maxIdLength?: number;
  minActorIdLength?: number;
  maxActorIdLength?: number;
  minActionLength?: number;
  maxActionLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minActorNameWords?: number;
  maxActorNameWords?: number;
  minDetailWords?: number;
  maxDetailWords?: number;
  minActorNameLength?: number;
  maxActorNameLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  hasDetail?: string;
  detail?: string;
  actorRole?: string;
  action?: string;
  actorId?: string;
}): boolean {
  const mins = [
    query.minIdLength,
    query.minActorIdLength,
    query.minActionLength,
  ];
  const maxes = [
    query.maxIdLength,
    query.maxActorIdLength,
    query.maxActionLength,
  ];
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return (
    (query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength) &&
    (query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength) &&
    (query.maxTotalLength === undefined ||
      sumMins <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minTotalLength <=
        maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
    (query.maxLongestLength === undefined ||
      mins.every(
        (value) => value === undefined || value <= query.maxLongestLength!,
      )) &&
    (query.minLongestLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minLongestLength <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <= query.maxLongestLength * 3) &&
    // 🔢 最短項目は個別・合計・最長とも矛盾させない。
    (query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      maxes.every(
        (value) => value === undefined || value >= query.minShortestLength!,
      )) &&
    (query.maxShortestLength === undefined ||
      !mins.every((value) => value !== undefined) ||
      Math.min(...mins.map((v) => v ?? 0)) <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength * 3 <= query.maxTotalLength) &&
    (query.minShortestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength <= query.maxLongestLength) &&
    ((query.minShortestLength ?? 0) === 0 ||
      (query.hasActor !== "no" && query.actorRole !== "local")) &&
    (!query.action ||
      query.minShortestLength === undefined ||
      query.minShortestLength <= [...query.action].length) &&
    (!query.actorId ||
      query.minShortestLength === undefined ||
      query.minShortestLength <= [...query.actorId].length) &&
    // 🔢 文字数差（最長−最短）と個別・合計・最長・最短の矛盾。
    (query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minLengthSpread <= query.maxLongestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minLengthSpread <= query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLengthSpread <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread <=
        query.maxLongestLength - query.minShortestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread + query.minShortestLength * 3 <=
        query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength === undefined ||
      query.minLengthSpread + query.minTotalLength <=
        query.maxLongestLength * 3) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread >=
        query.minLongestLength - query.maxShortestLength) &&
    (query.maxLengthSpread === undefined ||
      mins.every(
        (min, index) =>
          min === undefined ||
          maxes.every(
            (max, other) =>
              index === other ||
              max === undefined ||
              min - max <= query.maxLengthSpread!,
          ),
      )) &&
    (query.maxLengthSpread === undefined ||
      query.minTotalLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread * 2 + query.maxShortestLength * 3 >=
        query.minTotalLength) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.maxLengthSpread * 2 + query.maxTotalLength >=
        query.minLongestLength * 3) &&
    // 🔢 中央値項目（真ん中の文字数）と個別・合計・最長・最短・文字数差の矛盾。
    (query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength) &&
    (query.minMedianLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minMedianLength <= query.maxLongestLength) &&
    (query.maxMedianLength === undefined ||
      query.minShortestLength === undefined ||
      query.maxMedianLength >= query.minShortestLength) &&
    (query.minMedianLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minMedianLength * 2 <= query.maxTotalLength) &&
    (query.maxMedianLength === undefined ||
      query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <=
        query.maxMedianLength * 2 + query.maxLongestLength) &&
    (query.minMedianLength === undefined ||
      maxes.filter(
        (value) => value !== undefined && value < query.minMedianLength!,
      ).length < 2) &&
    (query.maxMedianLength === undefined ||
      mins.filter(
        (value) => value !== undefined && value > query.maxMedianLength!,
      ).length < 2) &&
    (query.maxLengthSpread === undefined ||
      query.minMedianLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread >=
        query.minMedianLength - query.maxShortestLength) &&
    (query.maxMedianLength === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxMedianLength + query.maxLengthSpread >=
        query.minLongestLength) &&
    // 🔤 操作者名・補足の単語数と文字数・有無の矛盾。
    (query.minActorNameWords === undefined ||
      query.maxActorNameWords === undefined ||
      query.minActorNameWords <= query.maxActorNameWords) &&
    (query.minDetailWords === undefined ||
      query.maxDetailWords === undefined ||
      query.minDetailWords <= query.maxDetailWords) &&
    ((query.minActorNameWords ?? 0) === 0 ||
      (query.hasActor !== "no" &&
        query.actorRole !== "local" &&
        (query.maxActorNameLength === undefined ||
          query.maxActorNameLength >= 2 * query.minActorNameWords! - 1))) &&
    !(query.maxActorNameWords === 0 && (query.minActorNameLength ?? 0) > 0) &&
    ((query.minDetailWords ?? 0) === 0 ||
      (query.hasDetail !== "no" &&
        (query.maxDetailLength === undefined ||
          query.maxDetailLength >= 2 * query.minDetailWords! - 1))) &&
    !(query.maxDetailWords === 0 && (query.minDetailLength ?? 0) > 0) &&
    !(query.maxDetailWords === 0 && query.detail)
  );
}
// 📋 全区分と他の条件が矛盾しないかを見る。
function auditFullCategoryAgrees(
  fullCategory: string | undefined,
  query: Parameters<typeof auditExtendedCategoryAgrees>[1] & {
    extendedCategory?: string;
    excludeExtendedCategory?: string;
    maxActorNameLength?: number;
    minActorNameWords?: number;
    maxActorNameWords?: number;
  },
): boolean {
  if (!fullCategory) return true;
  const spaced = fullCategory.endsWith("-spaced");
  const extended = fullCategory.replace(/-(spaced|compact)$/, "");
  if (query.extendedCategory && query.extendedCategory !== extended)
    return false;
  if (query.excludeExtendedCategory === extended) return false;
  if (!auditExtendedCategoryAgrees(extended, query)) return false;
  // 👤 操作者なし（local）は空白なしに固定される。
  if (
    spaced &&
    (auditExtendedParts(extended).role === "local" ||
      query.hasActor === "no" ||
      query.maxActorNameLength === 0 ||
      (query.maxActorNameWords !== undefined &&
        query.maxActorNameWords <= 1))
  )
    return false;
  if (!spaced && (query.minActorNameWords ?? 0) >= 2) return false;
  return true;
}
// 📋 除外全区分が他の条件で固定されてしまうかを見る。
function auditExcludeFullFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  extendedCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  maxActorNameLength?: number;
  excludeFullCategory?: string;
}): boolean {
  if (!query.excludeFullCategory) return false;
  const spaced = query.excludeFullCategory.endsWith("-spaced");
  const extended = query.excludeFullCategory.replace(
    /-(spaced|compact)$/,
    "",
  );
  // 👤 空白の有無が固定されるのは操作者なしと分かる場合だけ。
  const compactFixed =
    query.hasActor === "no" ||
    query.actorRole === "local" ||
    query.maxActorNameLength === 0;
  if (spaced || !compactFixed) return false;
  if (query.extendedCategory) return query.extendedCategory === extended;
  return auditExcludeExtendedFixed({
    ...query,
    excludeExtendedCategory: extended,
  });
}
// 📋 完全区分と他の条件が矛盾しないかを見る。
function auditCompleteCategoryAgrees(
  completeCategory: string | undefined,
  query: Parameters<typeof auditFullCategoryAgrees>[1] & {
    fullCategory?: string;
    excludeFullCategory?: string;
    minDetailWords?: number;
    maxDetailWords?: number;
  },
): boolean {
  if (!completeCategory) return true;
  const detailSpaced = completeCategory.endsWith("-detail-spaced");
  const full = completeCategory.replace(/-detail-(spaced|compact)$/, "");
  if (query.fullCategory && query.fullCategory !== full) return false;
  if (query.excludeFullCategory === full) return false;
  if (!auditFullCategoryAgrees(full, query)) return false;
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足が無い区分は補足の空白なしに固定される。
  if (
    detailSpaced &&
    (!auditExtendedParts(extended).hasDetail ||
      query.hasDetail === "no" ||
      query.maxDetailLength === 0 ||
      (query.maxDetailWords !== undefined && query.maxDetailWords <= 1))
  )
    return false;
  if (!detailSpaced && (query.minDetailWords ?? 0) >= 2) return false;
  return true;
}
// 📋 除外完全区分が他の条件で固定されてしまうかを見る。
function auditExcludeCompleteFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  extendedCategory?: string;
  fullCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  maxActorNameLength?: number;
  excludeCompleteCategory?: string;
}): boolean {
  if (!query.excludeCompleteCategory) return false;
  if (query.excludeCompleteCategory.endsWith("-detail-spaced")) return false;
  const full = query.excludeCompleteCategory.replace(/-detail-compact$/, "");
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足の空白なしが固定されるのは補足なしと分かる場合だけ。
  const detailCompactFixed =
    !auditExtendedParts(extended).hasDetail ||
    query.hasDetail === "no" ||
    query.maxDetailLength === 0;
  if (!detailCompactFixed) return false;
  if (query.fullCategory) return query.fullCategory === full;
  return auditExcludeFullFixed({ ...query, excludeFullCategory: full });
}
export const auditQuerySchema = z
  .object({
    // 🔎 複数語・引用句・除外語のキーワード。対象は match で選べる。
    q: z.string().trim().min(1).max(200).optional(),
    match: z
      .enum(["all", "action", "actor", "target", "detail", "id"])
      .optional(),
    actorId: z.string().trim().min(1).max(200).optional(),
    actor: z.string().trim().min(1).max(200).optional(),
    excludeActor: z.string().trim().min(1).max(200).optional(),
    actorRole: auditActorRoleSchema.optional(),
    excludeActorRole: auditActorRoleSchema.optional(),
    actionGroup: auditActionGroupSchema.optional(),
    excludeActionGroup: auditActionGroupSchema.optional(),
    // 🏠 ワークスペースの記録か、ローカル操作の記録か。
    scope: z.enum(["workspace", "local"]).optional(),
    excludeScope: z.enum(["workspace", "local"]).optional(),
    // 🗓️ 記録年（UTC）と、その除外。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 📋 複合区分（記録範囲×対象・補足のそろい具合）と記録月・曜日（UTC）。
    recordKind: auditRecordKindSchema.optional(),
    excludeRecordKind: auditRecordKindSchema.optional(),
    createdMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeCreatedMonth: z.coerce.number().int().min(1).max(12).optional(),
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 👤 操作者の有無と操作者名の文字数（操作者なしは 0）。
    hasActor: z.enum(["yes", "no"]).optional(),
    minActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 操作者区分（ロール×対象・補足のそろい具合）と記録年月・記録日（UTC）。
    category: auditCategorySchema.optional(),
    excludeCategory: auditCategorySchema.optional(),
    createdYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeCreatedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔢 記録ID・操作者ID・操作種別の文字数範囲（操作者なしは 0）。
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActorIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActionLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActionLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 詳細区分（記録範囲×ロール×そろい具合）と記録時（UTC）、
    // 記録ID・操作者ID・操作種別の合計／最長項目の文字数範囲。
    detailCategory: auditDetailCategorySchema.optional(),
    excludeDetailCategory: auditDetailCategorySchema.optional(),
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 拡張区分（記録範囲×ロール×対象・補足の有無）と記録分（UTC）、
    // 記録ID・操作者ID・操作種別の最短項目の文字数範囲。
    extendedCategory: auditExtendedCategorySchema.optional(),
    excludeExtendedCategory: auditExtendedCategorySchema.optional(),
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 全区分（拡張区分×操作者名の空白の有無）と記録秒（UTC）、
    // 記録ID・操作者ID・操作種別の最長と最短の文字数差の範囲。
    fullCategory: auditFullCategorySchema.optional(),
    excludeFullCategory: auditFullCategorySchema.optional(),
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 完全区分（全区分×補足の空白の有無）と記録ミリ秒（UTC）、
    // 中央値項目の文字数と操作者名・補足の単語数の範囲。
    completeCategory: auditCompleteCategorySchema.optional(),
    excludeCompleteCategory: auditCompleteCategorySchema.optional(),
    createdMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeCreatedMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    minDetailWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxDetailWords: z.coerce.number().int().min(0).max(1000).optional(),
    target: z.string().trim().min(1).max(200).optional(),
    excludeTarget: z.string().trim().min(1).max(200).optional(),
    // 📝 補足だけへのキーワードと、対象・補足の有無。
    detail: z.string().trim().min(1).max(200).optional(),
    excludeDetail: z.string().trim().min(1).max(200).optional(),
    // 🔢 対象・補足の文字数範囲（コードポイント数、無い記録は 0）。
    minTargetLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxTargetLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDetailLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxDetailLength: z.coerce.number().int().min(0).max(1000).optional(),
    hasTarget: z.enum(["yes", "no"]).optional(),
    hasDetail: z.enum(["yes", "no"]).optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    order: z.enum(["newest", "oldest"]).optional(),
    // 🔀 関連度・操作種別・操作者名・対象順。指定時は order より優先する。
    sort: z
      .enum([
        "relevance",
        "action-asc",
        "action-desc",
        "actor-asc",
        "actor-desc",
        "target-asc",
        "target-desc",
        "detail-asc",
        "detail-desc",
        "target-length-asc",
        "target-length-desc",
        "detail-length-asc",
        "detail-length-desc",
        "workspace-first",
        "local-first",
        "record-kind",
        "record-kind-desc",
        "actor-length-asc",
        "actor-length-desc",
        "id-asc",
        "id-desc",
        "category",
        "category-desc",
        "created-year-month-asc",
        "created-year-month-desc",
        "created-day-asc",
        "created-day-desc",
        "id-length-asc",
        "id-length-desc",
        "actor-id-length-asc",
        "actor-id-length-desc",
        "action-length-asc",
        "action-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "created-millisecond-asc",
        "created-millisecond-desc",
        "median-length-asc",
        "median-length-desc",
        "actor-name-words-asc",
        "actor-name-words-desc",
        "detail-words-asc",
        "detail-words-desc",
      ])
      .optional(),
    action: auditActionSchema.optional(),
    excludeAction: auditActionSchema.optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  // ⚠️ 条件と除外の重なり・矛盾は、結果が常に空になるため 400 にする。
  .refine(
    (query) =>
      (!query.action || query.action !== query.excludeAction) &&
      (!query.actionGroup ||
        query.actionGroup !== query.excludeActionGroup) &&
      (!query.actorRole || query.actorRole !== query.excludeActorRole) &&
      (!query.action ||
        !query.excludeActionGroup ||
        !query.action.startsWith(`${query.excludeActionGroup}.`)) &&
      (!query.excludeAction ||
        !query.actionGroup ||
        !query.excludeAction.startsWith(`${query.actionGroup}.`)) &&
      !(query.hasTarget === "no" && query.target) &&
      !(query.hasDetail === "no" && query.detail) &&
      !(query.scope === "local" && query.actorRole && query.actorRole !== "local") &&
      !(query.scope === "workspace" && query.actorRole === "local") &&
      (!query.scope || query.scope !== query.excludeScope) &&
      (!query.createdYear ||
        query.createdYear !== query.excludeCreatedYear) &&
      (!query.actor ||
        !query.excludeActor ||
        query.actor.toLowerCase() !== query.excludeActor.toLowerCase()) &&
      (!query.target ||
        !query.excludeTarget ||
        query.target.toLowerCase() !== query.excludeTarget.toLowerCase()) &&
      (!query.detail ||
        !query.excludeDetail ||
        query.detail.toLowerCase() !== query.excludeDetail.toLowerCase()) &&
      !(query.hasTarget === "no" && (query.minTargetLength ?? 0) > 0) &&
      !(query.hasTarget === "yes" && query.maxTargetLength === 0) &&
      !(query.hasDetail === "no" && (query.minDetailLength ?? 0) > 0) &&
      !(query.hasDetail === "yes" && query.maxDetailLength === 0) &&
      (query.minTargetLength === undefined ||
        query.maxTargetLength === undefined ||
        query.minTargetLength <= query.maxTargetLength) &&
      (query.minDetailLength === undefined ||
        query.maxDetailLength === undefined ||
        query.minDetailLength <= query.maxDetailLength) &&
      // 📋 複合区分／記録月／曜日とその除外の重なり、複合区分と
      // 記録範囲・対象／補足の有無の矛盾は 400 にする。
      (!query.recordKind || query.recordKind !== query.excludeRecordKind) &&
      (!query.createdMonth ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      !(query.recordKind && query.scope && !query.recordKind.startsWith(`${query.scope}-`)) &&
      !(query.recordKind && query.excludeScope && query.recordKind.startsWith(`${query.excludeScope}-`)) &&
      !(query.recordKind?.endsWith("-complete") && (query.hasTarget === "no" || query.hasDetail === "no")) &&
      !(query.recordKind?.endsWith("-bare") && (query.hasTarget === "yes" || query.hasDetail === "yes" || query.target || query.detail)) &&
      !(query.recordKind?.endsWith("-partial") && ((query.hasTarget === "yes" && query.hasDetail === "yes") || (query.hasTarget === "no" && query.hasDetail === "no"))) &&
      // 👤 操作者の有無と操作者条件・名前文字数の矛盾も 400 にする。
      !(query.hasActor === "no" && (query.actor || query.actorId || (query.actorRole && query.actorRole !== "local") || (query.minActorNameLength ?? 0) > 0)) &&
      !(query.hasActor === "yes" && (query.actorRole === "local" || query.maxActorNameLength === 0)) &&
      (query.minActorNameLength === undefined ||
        query.maxActorNameLength === undefined ||
        query.minActorNameLength <= query.maxActorNameLength) &&
      // 📋 操作者区分／記録年月／記録日とその除外の重なり、操作者区分と
      // ロール・対象／補足の有無・複合区分・操作者の有無、記録年月と
      // 記録年・記録月の矛盾、逆転した文字数範囲は 400 にする。
      (!query.category || query.category !== query.excludeCategory) &&
      (!query.createdYearMonth ||
        query.createdYearMonth !== query.excludeCreatedYearMonth) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      auditCategoryAgrees(query.category, query) &&
      (!query.createdYearMonth ||
        ((query.createdYear === undefined ||
          Number(query.createdYearMonth.slice(0, 4)) === query.createdYear) &&
          (query.excludeCreatedYear === undefined ||
            Number(query.createdYearMonth.slice(0, 4)) !==
              query.excludeCreatedYear) &&
          (query.createdMonth === undefined ||
            Number(query.createdYearMonth.slice(5)) === query.createdMonth) &&
          (query.excludeCreatedMonth === undefined ||
            Number(query.createdYearMonth.slice(5)) !==
              query.excludeCreatedMonth))) &&
      !(query.hasActor === "no" && (query.minActorIdLength ?? 0) > 0) &&
      !(query.hasActor === "yes" && query.maxActorIdLength === 0) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minActorIdLength === undefined ||
        query.maxActorIdLength === undefined ||
        query.minActorIdLength <= query.maxActorIdLength) &&
      (query.minActionLength === undefined ||
        query.maxActionLength === undefined ||
        query.minActionLength <= query.maxActionLength) &&
      (!query.action ||
        ((query.minActionLength === undefined ||
          query.minActionLength <= [...query.action].length) &&
          (query.maxActionLength === undefined ||
            query.maxActionLength >= [...query.action].length))) &&
      (!query.actorId ||
        ((query.minActorIdLength === undefined ||
          query.minActorIdLength <= [...query.actorId].length) &&
          (query.maxActorIdLength === undefined ||
            query.maxActorIdLength >= [...query.actorId].length))) &&
      // 📋 詳細区分／記録時とその除外の重なり、詳細区分と記録範囲・
      // ロール・複合区分・操作者区分・対象／補足の有無・操作者の有無、
      // 合計・最長と個別の文字数範囲の矛盾は 400 にする。
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      auditDetailCategoryAgrees(query.detailCategory, query) &&
      // 📋 拡張区分／記録分とその除外の重なり、拡張区分と記録範囲・
      // ロール・複合区分・操作者区分・詳細区分・対象／補足の有無・
      // 操作者の有無、除外拡張区分が他の条件で固定される場合、
      // 最短と個別・合計・最長の文字数範囲の矛盾も 400 にする。
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.createdMinute === undefined ||
        query.createdMinute !== query.excludeCreatedMinute) &&
      auditExtendedCategoryAgrees(query.extendedCategory, query) &&
      !auditExcludeExtendedFixed(query) &&
      // 📋 全区分／記録秒とその除外の重なり、全区分と拡張区分・
      // 記録範囲・ロール・複合区分・操作者区分・詳細区分・
      // 対象／補足の有無・操作者の有無・操作者名の空白、
      // 除外全区分が他の条件で固定される場合、
      // 文字数差と個別・合計・最長・最短の文字数範囲の矛盾も 400 にする。
      (!query.fullCategory ||
        query.fullCategory !== query.excludeFullCategory) &&
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      auditFullCategoryAgrees(query.fullCategory, query) &&
      !auditExcludeFullFixed(query) &&
      // 📋 完全区分／記録ミリ秒とその除外の重なり、完全区分と全区分・
      // 補足の有無・補足の空白・単語数、除外完全区分が他の条件で
      // 固定される場合、中央値項目と個別・合計・最長・最短・文字数差、
      // 操作者名・補足の単語数と文字数の矛盾も 400 にする。
      (!query.completeCategory ||
        query.completeCategory !== query.excludeCompleteCategory) &&
      (query.createdMillisecond === undefined ||
        query.createdMillisecond !== query.excludeCreatedMillisecond) &&
      auditCompleteCategoryAgrees(query.completeCategory, query) &&
      !auditExcludeCompleteFixed(query) &&
      auditTotalLongestAgrees(query),
    { message: "conflicting audit log filters" },
  );

// 📊 利用状況の複合区分（成否区分×モード構成）と、記録側の
// 成否・モード条件や LLM 割合範囲が矛盾しないかを見る。
type UsageCategoryParts = { outcome: string; mode: string };
function usageCategoryParts(category: string): UsageCategoryParts {
  const outcome = category.startsWith("all-success")
    ? "all-success"
    : category.startsWith("all-failed")
      ? "all-failed"
      : "mixed";
  const mode = category.endsWith("llm-only")
    ? "llm-only"
    : category.endsWith("demo-only")
      ? "demo-only"
      : "mixed-mode";
  return { outcome, mode };
}
function usageCategoryAgrees(
  category: string | undefined,
  query: {
    outcome?: string;
    excludeOutcome?: string;
    status?: string;
    excludeStatus?: string;
    mode?: string;
    excludeMode?: string;
    minFailed?: number;
    maxFailed?: number;
    minSuccess?: number;
    maxSuccess?: number;
    minSuccessRate?: number;
    maxSuccessRate?: number;
    minLlmShare?: number;
    maxLlmShare?: number;
  },
): boolean {
  if (!category) return true;
  const { outcome, mode } = usageCategoryParts(category);
  if (query.outcome && query.outcome !== outcome) return false;
  if (query.excludeOutcome === outcome) return false;
  if (query.status === "success" && outcome !== "all-success") return false;
  if (query.status === "failed" && outcome !== "all-failed") return false;
  if (query.excludeStatus === "success" && outcome !== "all-failed")
    return false;
  if (query.excludeStatus === "failed" && outcome !== "all-success")
    return false;
  if (query.mode === "llm" && mode !== "llm-only") return false;
  if (query.mode === "demo" && mode !== "demo-only") return false;
  if (query.excludeMode === "llm" && mode !== "demo-only") return false;
  if (query.excludeMode === "demo" && mode !== "llm-only") return false;
  if (outcome === "all-success" && (query.minFailed || 0) > 0) return false;
  if (outcome !== "all-success" && query.maxFailed === 0) return false;
  if (
    outcome === "all-failed" &&
    ((query.minSuccess || 0) > 0 || (query.minSuccessRate || 0) > 0)
  )
    return false;
  if (outcome !== "all-failed" && query.maxSuccess === 0) return false;
  if (
    outcome === "all-success" &&
    query.maxSuccessRate !== undefined &&
    query.maxSuccessRate < 100
  )
    return false;
  if (
    outcome === "mixed" &&
    ((query.minSuccessRate || 0) >= 100 ||
      (query.maxSuccessRate !== undefined && query.maxSuccessRate <= 0))
  )
    return false;
  if (mode === "demo-only" && (query.minLlmShare || 0) > 0) return false;
  if (
    mode === "llm-only" &&
    query.maxLlmShare !== undefined &&
    query.maxLlmShare < 100
  )
    return false;
  if (
    mode === "mixed-mode" &&
    ((query.minLlmShare || 0) >= 100 ||
      (query.maxLlmShare !== undefined && query.maxLlmShare <= 0))
  )
    return false;
  return true;
}
function usageCategoryExclusionAgrees(
  excludeCategory: string | undefined,
  query: Parameters<typeof usageCategoryAgrees>[1] & {
    category?: string;
  },
): boolean {
  if (!excludeCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { outcome, mode } = usageCategoryParts(excludeCategory);
  const outcomeFixed =
    query.outcome === outcome ||
    (query.status === "success" && outcome === "all-success") ||
    (query.status === "failed" && outcome === "all-failed") ||
    (query.excludeStatus === "success" && outcome === "all-failed") ||
    (query.excludeStatus === "failed" && outcome === "all-success");
  const modeFixed =
    (query.mode === "llm" && mode === "llm-only") ||
    (query.mode === "demo" && mode === "demo-only") ||
    (query.excludeMode === "llm" && mode === "demo-only") ||
    (query.excludeMode === "demo" && mode === "llm-only");
  return !(outcomeFixed && modeFixed);
}
function usageLlmShareAgrees(query: {
  mode?: string;
  excludeMode?: string;
  minLlmShare?: number;
  maxLlmShare?: number;
}): boolean {
  const llmOnly = query.mode === "llm" || query.excludeMode === "demo";
  const demoOnly = query.mode === "demo" || query.excludeMode === "llm";
  if (llmOnly && query.maxLlmShare !== undefined && query.maxLlmShare < 100)
    return false;
  if (demoOnly && (query.minLlmShare || 0) > 0) return false;
  return true;
}

// 📊 利用状況の詳細状態区分（失敗の有無×LLM実行の有無×回数）と、
// 成否区分・複合区分・成否・モード・集計値範囲が矛盾しないかを見る。
type UsageStateParts = { clean: boolean; llm: boolean; multiple: boolean };
function usageStateParts(stateCategory: string): UsageStateParts {
  return {
    clean: stateCategory.startsWith("clean-"),
    llm: stateCategory.includes("-llm-"),
    multiple: stateCategory.endsWith("-multiple"),
  };
}
type UsageStateQuery = {
  outcome?: string;
  excludeOutcome?: string;
  category?: string;
  excludeCategory?: string;
  status?: string;
  excludeStatus?: string;
  mode?: string;
  excludeMode?: string;
  minTotal?: number;
  maxTotal?: number;
  minFailed?: number;
  maxFailed?: number;
  minSuccess?: number;
  maxSuccess?: number;
  minSuccessRate?: number;
  maxSuccessRate?: number;
  minLlmShare?: number;
  maxLlmShare?: number;
  minLlmCount?: number;
  maxLlmCount?: number;
  minDemoCount?: number;
  maxDemoCount?: number;
};
function usageStateAgrees(
  stateCategory: string | undefined,
  query: UsageStateQuery,
): boolean {
  if (!stateCategory) return true;
  const { clean, llm, multiple } = usageStateParts(stateCategory);
  if (query.outcome) {
    if (clean && query.outcome !== "all-success") return false;
    if (!clean && query.outcome === "all-success") return false;
  }
  if (clean && query.excludeOutcome === "all-success") return false;
  if (query.category) {
    const { outcome, mode } = usageCategoryParts(query.category);
    if (clean && outcome !== "all-success") return false;
    if (!clean && outcome === "all-success") return false;
    if (llm && mode === "demo-only") return false;
    if (!llm && mode !== "demo-only") return false;
  }
  if (query.status === "success" && !clean) return false;
  if (query.status === "failed" && clean) return false;
  if (query.excludeStatus === "success" && clean) return false;
  if (query.excludeStatus === "failed" && !clean) return false;
  if (query.mode === "llm" && !llm) return false;
  if (query.mode === "demo" && llm) return false;
  if (query.excludeMode === "llm" && llm) return false;
  if (query.excludeMode === "demo" && !llm) return false;
  if (clean && (query.minFailed || 0) > 0) return false;
  if (!clean && query.maxFailed === 0) return false;
  if (
    clean &&
    query.maxSuccessRate !== undefined &&
    query.maxSuccessRate < 100
  )
    return false;
  if (!clean && (query.minSuccessRate || 0) >= 100) return false;
  if (!llm && (query.minLlmShare || 0) > 0) return false;
  if (llm && query.maxLlmShare === 0) return false;
  if (!llm && (query.minLlmCount || 0) > 0) return false;
  if (llm && query.maxLlmCount === 0) return false;
  if (!multiple) {
    if ((query.minTotal || 0) > 1) return false;
    if (query.maxTotal === 0) return false;
    if ((query.minSuccess || 0) > 1 || (query.minFailed || 0) > 1)
      return false;
    if ((query.minSuccess || 0) >= 1 && (query.minFailed || 0) >= 1)
      return false;
    if ((query.minLlmCount || 0) > 1 || (query.minDemoCount || 0) > 1)
      return false;
    if ((query.minLlmCount || 0) >= 1 && (query.minDemoCount || 0) >= 1)
      return false;
  } else if (query.maxTotal !== undefined && query.maxTotal <= 1)
    return false;
  return true;
}
function usageStateExclusionAgrees(
  excludeStateCategory: string | undefined,
  query: UsageStateQuery,
): boolean {
  if (!excludeStateCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { clean, llm, multiple } = usageStateParts(excludeStateCategory);
  const categoryParts = query.category
    ? usageCategoryParts(query.category)
    : null;
  const cleanFixed =
    query.outcome === "all-success" ||
    categoryParts?.outcome === "all-success" ||
    query.status === "success" ||
    query.excludeStatus === "failed" ||
    query.maxFailed === 0 ||
    (query.minSuccessRate || 0) >= 100;
  const failedFixed =
    (query.outcome !== undefined && query.outcome !== "all-success") ||
    (categoryParts !== null && categoryParts.outcome !== "all-success") ||
    query.status === "failed" ||
    query.excludeStatus === "success" ||
    (query.minFailed || 0) > 0;
  const llmFixed =
    query.mode === "llm" ||
    query.excludeMode === "demo" ||
    (query.minLlmShare || 0) > 0 ||
    (query.minLlmCount || 0) > 0 ||
    (categoryParts !== null && categoryParts.mode !== "demo-only");
  const demoFixed =
    query.mode === "demo" ||
    query.excludeMode === "llm" ||
    query.maxLlmShare === 0 ||
    query.maxLlmCount === 0 ||
    categoryParts?.mode === "demo-only";
  const singleFixed = query.maxTotal === 1;
  const multipleFixed = (query.minTotal || 0) >= 2;
  const fixed =
    (clean ? cleanFixed : failedFixed) &&
    (llm ? llmFixed : demoFixed) &&
    (multiple ? multipleFixed : singleFixed);
  return !fixed;
}
// 📊 LLM／デモ実行回数とモード・複合区分・LLM割合・回数範囲の矛盾。
function usageModeCountsAgree(query: UsageStateQuery): boolean {
  const llmOnly =
    query.mode === "llm" ||
    query.excludeMode === "demo" ||
    (query.category !== undefined &&
      usageCategoryParts(query.category).mode === "llm-only");
  const demoOnly =
    query.mode === "demo" ||
    query.excludeMode === "llm" ||
    (query.category !== undefined &&
      usageCategoryParts(query.category).mode === "demo-only");
  const mixedMode =
    query.category !== undefined &&
    usageCategoryParts(query.category).mode === "mixed-mode";
  if (llmOnly && (query.minDemoCount || 0) > 0) return false;
  if (demoOnly && (query.minLlmCount || 0) > 0) return false;
  if (mixedMode && (query.maxLlmCount === 0 || query.maxDemoCount === 0))
    return false;
  if ((query.minLlmShare || 0) > 0 && query.maxLlmCount === 0) return false;
  if (query.maxLlmShare === 0 && (query.minLlmCount || 0) > 0) return false;
  if ((query.minLlmShare || 0) >= 100 && (query.minDemoCount || 0) > 0)
    return false;
  if (
    query.maxLlmShare !== undefined &&
    query.maxLlmShare < 100 &&
    query.maxDemoCount === 0
  )
    return false;
  if (query.maxTotal !== undefined) {
    if ((query.minLlmCount || 0) > query.maxTotal) return false;
    if ((query.minDemoCount || 0) > query.maxTotal) return false;
    if (
      (query.minLlmCount || 0) + (query.minDemoCount || 0) >
      query.maxTotal
    )
      return false;
  }
  return true;
}

// 📊 利用状況の詳細区分（実行者種別×詳細状態区分）と、
// 実行者種別・詳細状態区分や集計値範囲が矛盾しないかを見る。
type UsageDetailQuery = UsageStateQuery & {
  actorKind?: string;
  excludeActorKind?: string;
  stateCategory?: string;
  excludeStateCategory?: string;
};
function usageDetailParts(detailCategory: string) {
  const member = detailCategory.startsWith("member-");
  return {
    kind: member ? "member" : "api_key",
    state: detailCategory.slice(member ? "member-".length : "api-key-".length),
  };
}
function usageDetailAgrees(
  detailCategory: string | undefined,
  query: UsageDetailQuery,
): boolean {
  if (!detailCategory) return true;
  const { kind, state } = usageDetailParts(detailCategory);
  if (query.actorKind && query.actorKind !== kind) return false;
  if (query.excludeActorKind === kind) return false;
  if (query.stateCategory && query.stateCategory !== state) return false;
  if (query.excludeStateCategory === state) return false;
  return usageStateAgrees(state, query);
}
function usageDetailExclusionAgrees(
  excludeDetailCategory: string | undefined,
  query: UsageDetailQuery,
): boolean {
  if (!excludeDetailCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { kind, state } = usageDetailParts(excludeDetailCategory);
  const otherKind = kind === "member" ? "api_key" : "member";
  const kindFixed =
    query.actorKind === kind || query.excludeActorKind === otherKind;
  const stateFixed =
    query.stateCategory === state ||
    !usageStateExclusionAgrees(state, query);
  return !(kindFixed && stateFixed);
}

// 📊 利用状況の拡張区分（詳細区分×名前の空白の有無）と、
// 詳細区分・実行者種別・詳細状態区分・集計値範囲・名前文字数が
// 矛盾しないかを見る。
type UsageExtendedQuery = UsageDetailQuery & {
  detailCategory?: string;
  excludeDetailCategory?: string;
  maxNameLength?: number;
};
function usageExtendedParts(extendedCategory: string) {
  const spaced = extendedCategory.endsWith("-spaced");
  return {
    detail: extendedCategory.replace(/-(spaced|compact)$/, ""),
    spaced,
  };
}
function usageExtendedAgrees(
  extendedCategory: string | undefined,
  query: UsageExtendedQuery,
): boolean {
  if (!extendedCategory) return true;
  const { detail, spaced } = usageExtendedParts(extendedCategory);
  if (query.detailCategory && query.detailCategory !== detail) return false;
  if (query.excludeDetailCategory === detail) return false;
  if (!usageDetailAgrees(detail, query)) return false;
  // 📌 空白を含む名前は最低2文字になる。
  if (spaced && query.maxNameLength !== undefined && query.maxNameLength < 2)
    return false;
  return true;
}
function usageExtendedExclusionAgrees(
  excludeExtendedCategory: string | undefined,
  query: UsageExtendedQuery & { extendedCategory?: string },
): boolean {
  if (!excludeExtendedCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { detail, spaced } = usageExtendedParts(excludeExtendedCategory);
  const detailFixed =
    query.detailCategory === detail ||
    (query.extendedCategory !== undefined &&
      usageExtendedParts(query.extendedCategory).detail === detail) ||
    !usageDetailExclusionAgrees(detail, query);
  const shapeFixed =
    !spaced &&
    query.maxNameLength !== undefined &&
    query.maxNameLength <= 1;
  return !(detailFixed && shapeFixed);
}
// 📊 利用状況の文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
function usageLengthSpreadAgrees(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
}): boolean {
  const minSpread = query.minLengthSpread;
  const maxSpread = query.maxLengthSpread;
  if (minSpread !== undefined) {
    if (query.maxTotalLength !== undefined && minSpread > query.maxTotalLength)
      return false;
    if (
      query.minShortestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      minSpread + query.minShortestLength * 3 > query.maxTotalLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      minSpread > query.maxLongestLength
    )
      return false;
    const maxes = [query.maxNameLength, query.maxIdLength];
    if (
      maxes.every((value) => value !== undefined) &&
      query.maxLongestLength !== undefined &&
      minSpread >
        Math.max(...maxes.map((value) => value ?? 0), query.maxLongestLength)
    )
      return false;
  }
  if (maxSpread !== undefined) {
    // 📌 個別の下限と上限から、差の下限が確定する場合だけ見る。
    const pairs: Array<[number | undefined, number | undefined]> = [
      [query.minNameLength, query.maxIdLength],
      [query.minIdLength, query.maxNameLength],
      [query.minNameLength, query.maxShortestLength],
      [query.minIdLength, query.maxShortestLength],
      [query.minLongestLength, query.maxShortestLength],
    ];
    if (
      pairs.some(
        ([min, max]) =>
          min !== undefined && max !== undefined && min - max > maxSpread,
      )
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.minTotalLength - query.maxShortestLength * 3 > maxSpread
    )
      return false;
  }
  return true;
}

// 📊 利用状況の全区分（拡張区分×ロール／公開接頭辞の記録の有無）と、
// 拡張区分・詳細区分・実行者種別・詳細状態区分・集計値範囲・
// 名前の空白・単語数・ロール条件が矛盾しないかを見る。
type UsageFullQuery = UsageExtendedQuery & {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  minNameWords?: number;
  maxNameWords?: number;
  role?: string;
  excludeRole?: string;
};
function usageFullParts(fullCategory: string) {
  const recorded = fullCategory.endsWith("-detail-recorded");
  const extended = fullCategory.replace(
    /-detail-(recorded|missing)$/,
    "",
  );
  return { recorded, extended, ...usageExtendedParts(extended) };
}
function usageFullAgrees(
  fullCategory: string | undefined,
  query: UsageFullQuery,
): boolean {
  if (!fullCategory) return true;
  const { recorded, extended, detail, spaced } =
    usageFullParts(fullCategory);
  if (query.extendedCategory && query.extendedCategory !== extended)
    return false;
  if (query.excludeExtendedCategory === extended) return false;
  if (!usageExtendedAgrees(extended, query)) return false;
  // 📌 空白を含む名前は単語数が 2 以上、空白なしは 1 以下になる。
  if (spaced && query.maxNameWords === 0)
    return false;
  if (
    !spaced &&
    query.minNameWords !== undefined &&
    query.minNameWords >= 2
  )
    return false;
  // 📌 ロール条件はメンバーでロール記録があるものだけに合う。
  const member = detail.startsWith("member-");
  if (query.role && (!member || !recorded)) return false;
  return true;
}
function usageFullExclusionAgrees(
  excludeFullCategory: string | undefined,
  query: UsageFullQuery & { fullCategory?: string },
): boolean {
  if (!excludeFullCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { recorded, extended, detail, spaced } =
    usageFullParts(excludeFullCategory);
  const detailFixed =
    query.detailCategory === detail ||
    (query.extendedCategory !== undefined &&
      usageExtendedParts(query.extendedCategory).detail === detail) ||
    (query.fullCategory !== undefined &&
      usageFullParts(query.fullCategory).detail === detail) ||
    !usageDetailExclusionAgrees(detail, query);
  const spacedFixed =
    query.extendedCategory === extended ||
    (query.fullCategory !== undefined &&
      usageFullParts(query.fullCategory).extended === extended) ||
    (spaced &&
      query.minNameWords !== undefined &&
      query.minNameWords >= 2) ||
    (!spaced &&
      ((query.maxNameWords !== undefined && query.maxNameWords <= 1) ||
        (query.maxNameLength !== undefined &&
          query.maxNameLength <= 1)));
  const member = detail.startsWith("member-");
  // 📌 記録ありへ固定できるのはロール条件のあるメンバーだけ。
  const recordFixed = recorded && member && query.role !== undefined;
  return !(detailFixed && spacedFixed && recordFixed);
}
// 🔤 利用状況の中央値項目と個別・合計・最短・文字数差の範囲の矛盾。
// 個別は名前・ID の下限／上限だけが条件にあるため、
// 両方そろう場合だけ中央値の上限／下限を確定できる。
function usageMedianLengthAgrees(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
}): boolean {
  if (
    query.minMedianLength !== undefined &&
    query.maxMedianLength !== undefined &&
    query.minMedianLength > query.maxMedianLength
  )
    return false;
  if (query.minMedianLength !== undefined) {
    if (
      query.maxTotalLength !== undefined &&
      query.minMedianLength > query.maxTotalLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      query.minMedianLength > query.maxLongestLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      query.maxIdLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minMedianLength >
        [query.maxNameLength, query.maxIdLength, query.maxLongestLength].sort(
          (a, b) => a - b,
        )[1]
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      query.maxLengthSpread !== undefined &&
      query.minMedianLength - query.maxShortestLength >
        query.maxLengthSpread
    )
      return false;
  }
  if (query.maxMedianLength !== undefined) {
    if (
      query.minShortestLength !== undefined &&
      query.maxMedianLength < query.minShortestLength
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      query.minIdLength !== undefined &&
      query.minShortestLength !== undefined &&
      query.maxMedianLength <
        [query.minNameLength, query.minIdLength, query.minShortestLength].sort(
          (a, b) => a - b,
        )[1]
    )
      return false;
  }
  return true;
}
// 🔤 利用状況の名前の単語数と名前文字数・名前の空白の矛盾。
function usageNameWordsAgrees(query: {
  minNameWords?: number;
  maxNameWords?: number;
  maxNameLength?: number;
  extendedCategory?: string;
  fullCategory?: string;
}): boolean {
  if (
    query.minNameWords !== undefined &&
    query.maxNameWords !== undefined &&
    query.minNameWords > query.maxNameWords
  )
    return false;
  if (
    query.minNameWords !== undefined &&
    query.minNameWords >= 1 &&
    query.maxNameLength !== undefined &&
    query.maxNameLength < 2 * query.minNameWords - 1
  )
    return false;
  const spaced =
    query.extendedCategory?.endsWith("-spaced") ||
    query.fullCategory?.includes("-spaced-detail-");
  const compact =
    query.extendedCategory?.endsWith("-compact") ||
    query.fullCategory?.includes("-compact-detail-");
  if (
    query.minNameWords !== undefined &&
    query.minNameWords >= 2 &&
    compact
  )
    return false;
  if (query.maxNameWords === 0 && spaced)
    return false;
  return true;
}

// 📊 利用状況の集計条件。期間・キーワード・実行者種別・成否・
// モード・レシピ・並び順・ページングを指定でき、未知パラメータは拒否する。
export const usageQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべてを対象にする。
    match: z
      .enum(["all", "name", "prefix", "id", "recipe", "role"])
      .optional(),
    actorKind: z
      .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
      .optional(),
    excludeActorKind: z
      .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
      .optional(),
    status: z.enum(["success", "failed"]).optional(),
    excludeStatus: z.enum(["success", "failed"]).optional(),
    mode: z.enum(["demo", "llm"]).optional(),
    excludeMode: z.enum(["demo", "llm"]).optional(),
    recipeId: z.string().trim().min(1).max(200).optional(),
    excludeRecipeId: z.string().trim().min(1).max(200).optional(),
    source: z.enum(["direct", "webhook", "schedule"]).optional(),
    excludeSource: z.enum(["direct", "webhook", "schedule"]).optional(),
    errorCode: z.enum(["TIMEOUT", "CONCURRENCY_LIMIT"]).optional(),
    moduleId: z.string().trim().min(1).max(200).optional(),
    excludeModuleId: z.string().trim().min(1).max(200).optional(),
    role: z.string().trim().min(1).max(100).optional(),
    excludeRole: z.string().trim().min(1).max(100).optional(),
    hasError: booleanQuery.optional(),
    hasRecipeVersion: booleanQuery.optional(),
    recipeVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    // 📊 集計後の各一覧への回数範囲。
    minTotal: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotal: z.coerce.number().int().min(0).max(100000).optional(),
    minFailed: z.coerce.number().int().min(0).max(100000).optional(),
    maxFailed: z.coerce.number().int().min(0).max(100000).optional(),
    // 📊 成功率は百分率（0〜100）で受ける。
    minSuccessRate: z.coerce.number().min(0).max(100).optional(),
    maxSuccessRate: z.coerce.number().min(0).max(100).optional(),
    minAverageDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    maxAverageDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    // 📊 集計後の成否区分・最終実行年・成功数・名前文字数。
    outcome: z.enum(["all-success", "mixed", "all-failed"]).optional(),
    excludeOutcome: z.enum(["all-success", "mixed", "all-failed"]).optional(),
    lastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeLastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    minSuccess: z.coerce.number().int().min(0).max(100000).optional(),
    maxSuccess: z.coerce.number().int().min(0).max(100000).optional(),
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の複合区分・最終実行年月・ID文字数・LLM割合（%）。
    category: z.enum(["all-success-llm-only", "all-success-mixed-mode", "all-success-demo-only", "mixed-llm-only", "mixed-mixed-mode", "mixed-demo-only", "all-failed-llm-only", "all-failed-mixed-mode", "all-failed-demo-only"]).optional(),
    excludeCategory: z.enum(["all-success-llm-only", "all-success-mixed-mode", "all-success-demo-only", "mixed-llm-only", "mixed-mixed-mode", "mixed-demo-only", "all-failed-llm-only", "all-failed-mixed-mode", "all-failed-demo-only"]).optional(),
    lastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeLastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minLlmShare: z.coerce.number().min(0).max(100).optional(),
    maxLlmShare: z.coerce.number().min(0).max(100).optional(),
    // 📊 集計後の詳細状態区分・最終実行曜日／日（UTC）・合計／
    // 最長項目の文字数・LLM／デモ実行回数の範囲。
    stateCategory: z.enum(["clean-llm-multiple", "clean-llm-single", "clean-demo-multiple", "clean-demo-single", "failed-llm-multiple", "failed-llm-single", "failed-demo-multiple", "failed-demo-single"]).optional(),
    excludeStateCategory: z.enum(["clean-llm-multiple", "clean-llm-single", "clean-demo-multiple", "clean-demo-single", "failed-llm-multiple", "failed-llm-single", "failed-demo-multiple", "failed-demo-single"]).optional(),
    lastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeLastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    lastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeLastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minLlmCount: z.coerce.number().int().min(0).max(100000).optional(),
    maxLlmCount: z.coerce.number().int().min(0).max(100000).optional(),
    minDemoCount: z.coerce.number().int().min(0).max(100000).optional(),
    maxDemoCount: z.coerce.number().int().min(0).max(100000).optional(),
    // 📊 集計後の詳細区分・最終／最初の実行時（UTC）・最短項目の文字数。
    detailCategory: z.enum(["member-clean-llm-multiple", "member-clean-llm-single", "member-clean-demo-multiple", "member-clean-demo-single", "member-failed-llm-multiple", "member-failed-llm-single", "member-failed-demo-multiple", "member-failed-demo-single", "api-key-clean-llm-multiple", "api-key-clean-llm-single", "api-key-clean-demo-multiple", "api-key-clean-demo-single", "api-key-failed-llm-multiple", "api-key-failed-llm-single", "api-key-failed-demo-multiple", "api-key-failed-demo-single"]).optional(),
    excludeDetailCategory: z.enum(["member-clean-llm-multiple", "member-clean-llm-single", "member-clean-demo-multiple", "member-clean-demo-single", "member-failed-llm-multiple", "member-failed-llm-single", "member-failed-demo-multiple", "member-failed-demo-single", "api-key-clean-llm-multiple", "api-key-clean-llm-single", "api-key-clean-demo-multiple", "api-key-clean-demo-single", "api-key-failed-llm-multiple", "api-key-failed-llm-single", "api-key-failed-demo-multiple", "api-key-failed-demo-single"]).optional(),
    lastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeLastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    firstRunHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeFirstRunHour: z.coerce.number().int().min(0).max(23).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の拡張区分・最終／最初の実行分（UTC）・文字数差の範囲。
    extendedCategory: z.enum(["member-clean-llm-multiple-spaced", "member-clean-llm-multiple-compact", "member-clean-llm-single-spaced", "member-clean-llm-single-compact", "member-clean-demo-multiple-spaced", "member-clean-demo-multiple-compact", "member-clean-demo-single-spaced", "member-clean-demo-single-compact", "member-failed-llm-multiple-spaced", "member-failed-llm-multiple-compact", "member-failed-llm-single-spaced", "member-failed-llm-single-compact", "member-failed-demo-multiple-spaced", "member-failed-demo-multiple-compact", "member-failed-demo-single-spaced", "member-failed-demo-single-compact", "api-key-clean-llm-multiple-spaced", "api-key-clean-llm-multiple-compact", "api-key-clean-llm-single-spaced", "api-key-clean-llm-single-compact", "api-key-clean-demo-multiple-spaced", "api-key-clean-demo-multiple-compact", "api-key-clean-demo-single-spaced", "api-key-clean-demo-single-compact", "api-key-failed-llm-multiple-spaced", "api-key-failed-llm-multiple-compact", "api-key-failed-llm-single-spaced", "api-key-failed-llm-single-compact", "api-key-failed-demo-multiple-spaced", "api-key-failed-demo-multiple-compact", "api-key-failed-demo-single-spaced", "api-key-failed-demo-single-compact"]).optional(),
    excludeExtendedCategory: z.enum(["member-clean-llm-multiple-spaced", "member-clean-llm-multiple-compact", "member-clean-llm-single-spaced", "member-clean-llm-single-compact", "member-clean-demo-multiple-spaced", "member-clean-demo-multiple-compact", "member-clean-demo-single-spaced", "member-clean-demo-single-compact", "member-failed-llm-multiple-spaced", "member-failed-llm-multiple-compact", "member-failed-llm-single-spaced", "member-failed-llm-single-compact", "member-failed-demo-multiple-spaced", "member-failed-demo-multiple-compact", "member-failed-demo-single-spaced", "member-failed-demo-single-compact", "api-key-clean-llm-multiple-spaced", "api-key-clean-llm-multiple-compact", "api-key-clean-llm-single-spaced", "api-key-clean-llm-single-compact", "api-key-clean-demo-multiple-spaced", "api-key-clean-demo-multiple-compact", "api-key-clean-demo-single-spaced", "api-key-clean-demo-single-compact", "api-key-failed-llm-multiple-spaced", "api-key-failed-llm-multiple-compact", "api-key-failed-llm-single-spaced", "api-key-failed-llm-single-compact", "api-key-failed-demo-multiple-spaced", "api-key-failed-demo-multiple-compact", "api-key-failed-demo-single-spaced", "api-key-failed-demo-single-compact"]).optional(),
    lastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    firstRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeFirstRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の全区分・最終／最初の実行秒（UTC）・
    // 中央値項目の文字数・名前の単語数の範囲。
    fullCategory: z.enum(["member-clean-llm-multiple-spaced-detail-recorded", "member-clean-llm-multiple-spaced-detail-missing", "member-clean-llm-multiple-compact-detail-recorded", "member-clean-llm-multiple-compact-detail-missing", "member-clean-llm-single-spaced-detail-recorded", "member-clean-llm-single-spaced-detail-missing", "member-clean-llm-single-compact-detail-recorded", "member-clean-llm-single-compact-detail-missing", "member-clean-demo-multiple-spaced-detail-recorded", "member-clean-demo-multiple-spaced-detail-missing", "member-clean-demo-multiple-compact-detail-recorded", "member-clean-demo-multiple-compact-detail-missing", "member-clean-demo-single-spaced-detail-recorded", "member-clean-demo-single-spaced-detail-missing", "member-clean-demo-single-compact-detail-recorded", "member-clean-demo-single-compact-detail-missing", "member-failed-llm-multiple-spaced-detail-recorded", "member-failed-llm-multiple-spaced-detail-missing", "member-failed-llm-multiple-compact-detail-recorded", "member-failed-llm-multiple-compact-detail-missing", "member-failed-llm-single-spaced-detail-recorded", "member-failed-llm-single-spaced-detail-missing", "member-failed-llm-single-compact-detail-recorded", "member-failed-llm-single-compact-detail-missing", "member-failed-demo-multiple-spaced-detail-recorded", "member-failed-demo-multiple-spaced-detail-missing", "member-failed-demo-multiple-compact-detail-recorded", "member-failed-demo-multiple-compact-detail-missing", "member-failed-demo-single-spaced-detail-recorded", "member-failed-demo-single-spaced-detail-missing", "member-failed-demo-single-compact-detail-recorded", "member-failed-demo-single-compact-detail-missing", "api-key-clean-llm-multiple-spaced-detail-recorded", "api-key-clean-llm-multiple-spaced-detail-missing", "api-key-clean-llm-multiple-compact-detail-recorded", "api-key-clean-llm-multiple-compact-detail-missing", "api-key-clean-llm-single-spaced-detail-recorded", "api-key-clean-llm-single-spaced-detail-missing", "api-key-clean-llm-single-compact-detail-recorded", "api-key-clean-llm-single-compact-detail-missing", "api-key-clean-demo-multiple-spaced-detail-recorded", "api-key-clean-demo-multiple-spaced-detail-missing", "api-key-clean-demo-multiple-compact-detail-recorded", "api-key-clean-demo-multiple-compact-detail-missing", "api-key-clean-demo-single-spaced-detail-recorded", "api-key-clean-demo-single-spaced-detail-missing", "api-key-clean-demo-single-compact-detail-recorded", "api-key-clean-demo-single-compact-detail-missing", "api-key-failed-llm-multiple-spaced-detail-recorded", "api-key-failed-llm-multiple-spaced-detail-missing", "api-key-failed-llm-multiple-compact-detail-recorded", "api-key-failed-llm-multiple-compact-detail-missing", "api-key-failed-llm-single-spaced-detail-recorded", "api-key-failed-llm-single-spaced-detail-missing", "api-key-failed-llm-single-compact-detail-recorded", "api-key-failed-llm-single-compact-detail-missing", "api-key-failed-demo-multiple-spaced-detail-recorded", "api-key-failed-demo-multiple-spaced-detail-missing", "api-key-failed-demo-multiple-compact-detail-recorded", "api-key-failed-demo-multiple-compact-detail-missing", "api-key-failed-demo-single-spaced-detail-recorded", "api-key-failed-demo-single-spaced-detail-missing", "api-key-failed-demo-single-compact-detail-recorded", "api-key-failed-demo-single-compact-detail-missing"]).optional(),
    excludeFullCategory: z.enum(["member-clean-llm-multiple-spaced-detail-recorded", "member-clean-llm-multiple-spaced-detail-missing", "member-clean-llm-multiple-compact-detail-recorded", "member-clean-llm-multiple-compact-detail-missing", "member-clean-llm-single-spaced-detail-recorded", "member-clean-llm-single-spaced-detail-missing", "member-clean-llm-single-compact-detail-recorded", "member-clean-llm-single-compact-detail-missing", "member-clean-demo-multiple-spaced-detail-recorded", "member-clean-demo-multiple-spaced-detail-missing", "member-clean-demo-multiple-compact-detail-recorded", "member-clean-demo-multiple-compact-detail-missing", "member-clean-demo-single-spaced-detail-recorded", "member-clean-demo-single-spaced-detail-missing", "member-clean-demo-single-compact-detail-recorded", "member-clean-demo-single-compact-detail-missing", "member-failed-llm-multiple-spaced-detail-recorded", "member-failed-llm-multiple-spaced-detail-missing", "member-failed-llm-multiple-compact-detail-recorded", "member-failed-llm-multiple-compact-detail-missing", "member-failed-llm-single-spaced-detail-recorded", "member-failed-llm-single-spaced-detail-missing", "member-failed-llm-single-compact-detail-recorded", "member-failed-llm-single-compact-detail-missing", "member-failed-demo-multiple-spaced-detail-recorded", "member-failed-demo-multiple-spaced-detail-missing", "member-failed-demo-multiple-compact-detail-recorded", "member-failed-demo-multiple-compact-detail-missing", "member-failed-demo-single-spaced-detail-recorded", "member-failed-demo-single-spaced-detail-missing", "member-failed-demo-single-compact-detail-recorded", "member-failed-demo-single-compact-detail-missing", "api-key-clean-llm-multiple-spaced-detail-recorded", "api-key-clean-llm-multiple-spaced-detail-missing", "api-key-clean-llm-multiple-compact-detail-recorded", "api-key-clean-llm-multiple-compact-detail-missing", "api-key-clean-llm-single-spaced-detail-recorded", "api-key-clean-llm-single-spaced-detail-missing", "api-key-clean-llm-single-compact-detail-recorded", "api-key-clean-llm-single-compact-detail-missing", "api-key-clean-demo-multiple-spaced-detail-recorded", "api-key-clean-demo-multiple-spaced-detail-missing", "api-key-clean-demo-multiple-compact-detail-recorded", "api-key-clean-demo-multiple-compact-detail-missing", "api-key-clean-demo-single-spaced-detail-recorded", "api-key-clean-demo-single-spaced-detail-missing", "api-key-clean-demo-single-compact-detail-recorded", "api-key-clean-demo-single-compact-detail-missing", "api-key-failed-llm-multiple-spaced-detail-recorded", "api-key-failed-llm-multiple-spaced-detail-missing", "api-key-failed-llm-multiple-compact-detail-recorded", "api-key-failed-llm-multiple-compact-detail-missing", "api-key-failed-llm-single-spaced-detail-recorded", "api-key-failed-llm-single-spaced-detail-missing", "api-key-failed-llm-single-compact-detail-recorded", "api-key-failed-llm-single-compact-detail-missing", "api-key-failed-demo-multiple-spaced-detail-recorded", "api-key-failed-demo-multiple-spaced-detail-missing", "api-key-failed-demo-multiple-compact-detail-recorded", "api-key-failed-demo-multiple-compact-detail-missing", "api-key-failed-demo-single-spaced-detail-recorded", "api-key-failed-demo-single-spaced-detail-missing", "api-key-failed-demo-single-compact-detail-recorded", "api-key-failed-demo-single-compact-detail-missing"]).optional(),
    lastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    firstRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeFirstRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    sort: z
      .enum([
        "relevance",
        "total-desc",
        "total-asc",
        "name-asc",
        "name-desc",
        "success-rate-desc",
        "success-rate-asc",
        "duration-desc",
        "duration-asc",
        "last-run-desc",
        "last-run-asc",
        "failed-desc",
        "failed-asc",
        "success-desc",
        "success-asc",
        "llm-desc",
        "llm-asc",
        "demo-desc",
        "demo-asc",
        "outcome",
        "outcome-desc",
        "name-length-asc",
        "name-length-desc",
        "llm-share-desc",
        "llm-share-asc",
        "category",
        "category-desc",
        "last-run-month-asc",
        "last-run-month-desc",
        "id-length-asc",
        "id-length-desc",
        "state-category",
        "state-category-desc",
        "last-run-weekday-asc",
        "last-run-weekday-desc",
        "last-run-day-asc",
        "last-run-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "detail-category",
        "detail-category-desc",
        "last-run-hour-asc",
        "last-run-hour-desc",
        "first-run-hour-asc",
        "first-run-hour-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "last-run-minute-asc",
        "last-run-minute-desc",
        "first-run-minute-asc",
        "first-run-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "last-run-second-asc",
        "last-run-second-desc",
        "first-run-second-asc",
        "first-run-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
      ])
      .optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  .refine(
    (query) =>
      (!query.actorKind || query.actorKind !== query.excludeActorKind) &&
      (!query.status || query.status !== query.excludeStatus) &&
      (!query.mode || query.mode !== query.excludeMode) &&
      (!query.source || query.source !== query.excludeSource) &&
      (!query.recipeId || query.recipeId !== query.excludeRecipeId) &&
      (!query.moduleId || query.moduleId !== query.excludeModuleId) &&
      (!query.role || query.role !== query.excludeRole) &&
      !(query.hasError === false && query.errorCode) &&
      !(query.hasRecipeVersion === false && query.recipeVersion !== undefined) &&
      (!query.outcome || query.outcome !== query.excludeOutcome) &&
      (!query.lastRunYear ||
        query.lastRunYear !== query.excludeLastRunYear) &&
      // 📊 成否区分は記録側の成否条件・集計値範囲と矛盾しない範囲だけ受ける。
      !(query.status === "success" && query.outcome && query.outcome !== "all-success") &&
      !(query.status === "failed" && query.outcome && query.outcome !== "all-failed") &&
      !(query.excludeStatus === "success" && query.outcome && query.outcome !== "all-failed") &&
      !(query.excludeStatus === "failed" && query.outcome && query.outcome !== "all-success") &&
      !(query.outcome === "all-success" && (query.minFailed || 0) > 0) &&
      !(query.outcome !== "all-success" && query.outcome && query.maxFailed === 0) &&
      !(query.outcome === "all-failed" && ((query.minSuccess || 0) > 0 || (query.minSuccessRate || 0) > 0)) &&
      !(query.outcome !== "all-failed" && query.outcome && query.maxSuccess === 0) &&
      !(query.outcome === "all-success" && query.maxSuccessRate !== undefined && query.maxSuccessRate < 100) &&
      !(query.outcome === "mixed" && ((query.minSuccessRate || 0) >= 100 || (query.maxSuccessRate !== undefined && query.maxSuccessRate <= 0))) &&
      // 📊 複合区分・最終実行年月とその除外の重なり、複合区分と
      // 成否区分・成否・モード、年月と年、LLM割合とモード構成の矛盾。
      (!query.category || query.category !== query.excludeCategory) &&
      (!query.lastRunMonth ||
        query.lastRunMonth !== query.excludeLastRunMonth) &&
      usageCategoryAgrees(query.category, query) &&
      usageCategoryExclusionAgrees(query.excludeCategory, query) &&
      (!query.lastRunMonth ||
        ((query.lastRunYear === undefined ||
          Number(query.lastRunMonth.slice(0, 4)) === query.lastRunYear) &&
          (query.excludeLastRunYear === undefined ||
            Number(query.lastRunMonth.slice(0, 4)) !==
              query.excludeLastRunYear))) &&
      usageLlmShareAgrees(query) &&
      // 📊 詳細状態区分・最終実行曜日／日とその除外の重なり、
      // 詳細状態区分と成否区分・複合区分・成否・モード・集計値範囲、
      // 日と年月、合計・最長と個別の文字数範囲、
      // LLM／デモ回数とモード・複合区分・LLM割合の矛盾。
      (!query.stateCategory ||
        query.stateCategory !== query.excludeStateCategory) &&
      (query.lastRunWeekday === undefined ||
        query.lastRunWeekday !== query.excludeLastRunWeekday) &&
      (query.lastRunDay === undefined ||
        query.lastRunDay !== query.excludeLastRunDay) &&
      usageStateAgrees(query.stateCategory, query) &&
      usageStateExclusionAgrees(query.excludeStateCategory, query) &&
      usageModeCountsAgree(query) &&
      (!query.lastRunMonth ||
        query.lastRunDay === undefined ||
        query.lastRunDay <=
          (Number(query.lastRunMonth.slice(5, 7)) === 2
            ? 29
            : [4, 6, 9, 11].includes(Number(query.lastRunMonth.slice(5, 7)))
              ? 30
              : 31)) &&
      (query.maxTotalLength === undefined ||
        (query.minNameLength || 0) + (query.minIdLength || 0) <=
          query.maxTotalLength) &&
      (query.minTotalLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minTotalLength <= query.maxLongestLength * 3) &&
      (query.maxLongestLength === undefined ||
        ((query.minNameLength || 0) <= query.maxLongestLength &&
          (query.minIdLength || 0) <= query.maxLongestLength)) &&
      (query.minLongestLength === undefined ||
        query.maxTotalLength === undefined ||
        query.minLongestLength <= query.maxTotalLength) &&
      // 📊 詳細区分・最終／最初の実行時とその除外の重なり、
      // 詳細区分と実行者種別・詳細状態区分・集計値範囲、
      // 最短と個別・合計・最長の文字数範囲の矛盾。
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.lastRunHour === undefined ||
        query.lastRunHour !== query.excludeLastRunHour) &&
      (query.firstRunHour === undefined ||
        query.firstRunHour !== query.excludeFirstRunHour) &&
      usageDetailAgrees(query.detailCategory, query) &&
      usageDetailExclusionAgrees(query.excludeDetailCategory, query) &&
      (query.minShortestLength === undefined ||
        ((query.maxNameLength === undefined ||
          query.minShortestLength <= query.maxNameLength) &&
          (query.maxIdLength === undefined ||
            query.minShortestLength <= query.maxIdLength) &&
          (query.maxTotalLength === undefined ||
            query.minShortestLength * 3 <= query.maxTotalLength) &&
          (query.maxLongestLength === undefined ||
            query.minShortestLength <= query.maxLongestLength))) &&
      // 📊 拡張区分・最終／最初の実行分とその除外の重なり、
      // 拡張区分と詳細区分・実行者種別・詳細状態区分・集計値範囲・
      // 名前の空白、除外拡張区分が他の条件で固定される場合、
      // 文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.lastRunMinute === undefined ||
        query.lastRunMinute !== query.excludeLastRunMinute) &&
      (query.firstRunMinute === undefined ||
        query.firstRunMinute !== query.excludeFirstRunMinute) &&
      usageExtendedAgrees(query.extendedCategory, query) &&
      usageExtendedExclusionAgrees(query.excludeExtendedCategory, query) &&
      usageLengthSpreadAgrees(query) &&
      // 📊 全区分・最終／最初の実行秒とその除外の重なり、
      // 全区分と拡張区分・詳細区分・実行者種別・詳細状態区分・
      // 集計値範囲・名前の空白・単語数・ロール条件、
      // 除外全区分が他の条件で固定される場合、
      // 中央値項目と個別・合計・最長・最短・文字数差の文字数範囲、
      // 名前の単語数と名前文字数・名前の空白の矛盾。
      (!query.fullCategory ||
        query.fullCategory !== query.excludeFullCategory) &&
      (query.lastRunSecond === undefined ||
        query.lastRunSecond !== query.excludeLastRunSecond) &&
      (query.firstRunSecond === undefined ||
        query.firstRunSecond !== query.excludeFirstRunSecond) &&
      usageFullAgrees(query.fullCategory, query) &&
      usageFullExclusionAgrees(query.excludeFullCategory, query) &&
      usageMedianLengthAgrees(query) &&
      usageNameWordsAgrees(query),
    { message: "conflicting usage filters" },
  )
  .refine(
    (query) =>
      (query.minTotal === undefined ||
        query.maxTotal === undefined ||
        query.minTotal <= query.maxTotal) &&
      (query.minFailed === undefined ||
        query.maxFailed === undefined ||
        query.minFailed <= query.maxFailed) &&
      (query.minSuccessRate === undefined ||
        query.maxSuccessRate === undefined ||
        query.minSuccessRate <= query.maxSuccessRate) &&
      (query.minAverageDurationMs === undefined ||
        query.maxAverageDurationMs === undefined ||
        query.minAverageDurationMs <= query.maxAverageDurationMs) &&
      (query.minSuccess === undefined ||
        query.maxSuccess === undefined ||
        query.minSuccess <= query.maxSuccess) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minLlmShare === undefined ||
        query.maxLlmShare === undefined ||
        query.minLlmShare <= query.maxLlmShare) &&
      (query.minTotalLength === undefined ||
        query.maxTotalLength === undefined ||
        query.minTotalLength <= query.maxTotalLength) &&
      (query.minLongestLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minLongestLength <= query.maxLongestLength) &&
      (query.minLlmCount === undefined ||
        query.maxLlmCount === undefined ||
        query.minLlmCount <= query.maxLlmCount) &&
      (query.minDemoCount === undefined ||
        query.maxDemoCount === undefined ||
        query.minDemoCount <= query.maxDemoCount) &&
      (query.minShortestLength === undefined ||
        query.maxShortestLength === undefined ||
        query.minShortestLength <= query.maxShortestLength) &&
      (query.minLengthSpread === undefined ||
        query.maxLengthSpread === undefined ||
        query.minLengthSpread <= query.maxLengthSpread),
    { message: "usage range minimum must be at most maximum" },
  );
