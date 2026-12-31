// ✅ リクエスト入力のスキーマ（API キー）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime } from "./common";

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
