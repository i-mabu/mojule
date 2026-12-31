// ✅ リクエスト入力のスキーマ（スケジュール一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime } from "./common";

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
