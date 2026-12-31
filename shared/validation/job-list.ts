// ✅ リクエスト入力のスキーマ（ジョブ一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime } from "./common";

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
