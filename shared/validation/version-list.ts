// ✅ リクエスト入力のスキーマ（版履歴の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { MAX_RECIPE_TAGS, MAX_RECIPE_TAG_LENGTH, booleanQuery, isoDateTime, moduleId } from "./common";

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
