// ✅ リクエスト入力のスキーマ（Webhook 一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { isoDateTime } from "./common";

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
