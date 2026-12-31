// ✅ リクエスト入力のスキーマ（実行履歴の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime, moduleId, recipeIdSchema, recipeSchema } from "./common";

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
export const fromBeforeTo = (query: { from?: string; to?: string }) =>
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
