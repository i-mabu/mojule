// ✅ リクエスト入力のスキーマ（メンバー一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { isoDateTime } from "./common";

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
