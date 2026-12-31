// ✅ リクエスト入力のスキーマ（認証・招待・セッション）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime } from "./common";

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
