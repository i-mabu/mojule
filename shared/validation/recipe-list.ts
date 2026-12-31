// ✅ リクエスト入力のスキーマ（レシピ複製・一覧の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { MAX_RECIPE_TAGS, MAX_RECIPE_TAG_LENGTH, booleanQuery, isoDateTime, moduleId } from "./common";

// 📄 レシピ複製。名前を指定しなければサーバー側で
// 「元の名前 のコピー」として一意化する。
export const recipeDuplicateSchema = z
  .object({ name: z.string().trim().min(1).max(160).optional() })
  .strict();

// 🏷️ レシピ一覧の絞り込み。q は名前・説明・ID・タグへの部分一致、
// tag は完全一致（カンマ区切り・繰り返し指定の両方を受け付け、
// 複数指定はすべて含むものだけを返す）。
export const recipeTagQuery = z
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
