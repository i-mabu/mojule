// 📚 レシピ一覧の絞り込み条件
// 画面の入力をレシピ一覧 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。

export interface RecipeListFilters {
  query: string;
  match: string;
  tags: string[];
  excludeTags: string[];
  pinnedOnly: boolean;
  unpinnedOnly: boolean;
  moduleId: string;
  excludeModuleId: string;
  sort: string;
  updatedFrom: string;
  updatedTo: string;
  minSteps: string;
  maxSteps: string;
  hasTags: string;
  timeout: string;
  createdFrom: string;
  createdTo: string;
  minVersion: string;
  maxVersion: string;
  hasDescription: string;
  minTags: string;
  maxTags: string;
  minModules: string;
  maxModules: string;
  minTimeoutSec: string;
  maxTimeoutSec: string;
  createdYear: string;
  excludeCreatedYear: string;
  updatedYear: string;
  excludeUpdatedYear: string;
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  lastSource: string;
  excludeLastSource: string;
  reusesModule: string;
  minHistory: string;
  maxHistory: string;
  lifecycle: string;
  excludeLifecycle: string;
  createdMonth: string;
  excludeCreatedMonth: string;
  updatedMonth: string;
  excludeUpdatedMonth: string;
  minIdLength: string;
  maxIdLength: string;
  minLongestTagLength: string;
  maxLongestTagLength: string;
  minConfigNodes: string;
  maxConfigNodes: string;
  minRestoreCount: string;
  maxRestoreCount: string;
  category: string;
  excludeCategory: string;
  createdYearMonth: string;
  excludeCreatedYearMonth: string;
  updatedYearMonth: string;
  excludeUpdatedYearMonth: string;
  createdWeekday: string;
  excludeCreatedWeekday: string;
  updatedWeekday: string;
  excludeUpdatedWeekday: string;
  minLongestModuleIdLength: string;
  maxLongestModuleIdLength: string;
  minTotalTagLength: string;
  maxTotalTagLength: string;
  minConfigLength: string;
  maxConfigLength: string;
  detailCategory: string;
  excludeDetailCategory: string;
  createdDay: string;
  excludeCreatedDay: string;
  updatedDay: string;
  excludeUpdatedDay: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  extendedCategory: string;
  excludeExtendedCategory: string;
  createdHour: string;
  excludeCreatedHour: string;
  updatedHour: string;
  excludeUpdatedHour: string;
  minShortestLength: string;
  maxShortestLength: string;
  fullCategory: string;
  excludeFullCategory: string;
  createdMinute: string;
  excludeCreatedMinute: string;
  updatedMinute: string;
  excludeUpdatedMinute: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  completeCategory: string;
  excludeCompleteCategory: string;
  createdSecond: string;
  excludeCreatedSecond: string;
  updatedSecond: string;
  excludeUpdatedSecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  minDescriptionWords: string;
  maxDescriptionWords: string;
}

export type RecipeListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyRecipeListFilters: RecipeListFilters = {
  query: "",
  match: "all",
  tags: [],
  excludeTags: [],
  pinnedOnly: false,
  unpinnedOnly: false,
  moduleId: "",
  excludeModuleId: "",
  sort: "pinned",
  updatedFrom: "",
  updatedTo: "",
  minSteps: "",
  maxSteps: "",
  hasTags: "",
  timeout: "",
  createdFrom: "",
  createdTo: "",
  minVersion: "",
  maxVersion: "",
  hasDescription: "",
  minTags: "",
  maxTags: "",
  minModules: "",
  maxModules: "",
  minTimeoutSec: "",
  maxTimeoutSec: "",
  createdYear: "",
  excludeCreatedYear: "",
  updatedYear: "",
  excludeUpdatedYear: "",
  minNameLength: "",
  maxNameLength: "",
  minDescriptionLength: "",
  maxDescriptionLength: "",
  lastSource: "",
  excludeLastSource: "",
  reusesModule: "",
  minHistory: "",
  maxHistory: "",
  lifecycle: "",
  excludeLifecycle: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  updatedMonth: "",
  excludeUpdatedMonth: "",
  minIdLength: "",
  maxIdLength: "",
  minLongestTagLength: "",
  maxLongestTagLength: "",
  minConfigNodes: "",
  maxConfigNodes: "",
  minRestoreCount: "",
  maxRestoreCount: "",
  category: "",
  excludeCategory: "",
  createdYearMonth: "",
  excludeCreatedYearMonth: "",
  updatedYearMonth: "",
  excludeUpdatedYearMonth: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  updatedWeekday: "",
  excludeUpdatedWeekday: "",
  minLongestModuleIdLength: "",
  maxLongestModuleIdLength: "",
  minTotalTagLength: "",
  maxTotalTagLength: "",
  minConfigLength: "",
  maxConfigLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdDay: "",
  excludeCreatedDay: "",
  updatedDay: "",
  excludeUpdatedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  updatedHour: "",
  excludeUpdatedHour: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  updatedMinute: "",
  excludeUpdatedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  updatedSecond: "",
  excludeUpdatedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  minDescriptionWords: "",
  maxDescriptionWords: "",
};

// 📄 画面で一度に広げる件数。
export const recipeListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う更新期間を日付欄へ入れる。終了日は常に今日にする。
export function recipeListPeriodRange(
  period: RecipeListPeriod,
  now = new Date(),
): { updatedFrom: string; updatedTo: string } {
  if (period === "all") return { updatedFrom: "", updatedTo: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { updatedFrom: dateInputValue(from), updatedTo: dateInputValue(now) };
}

// 🔎 有効な条件の数。タグはまとめて 1 件、期間もまとめて 1 件と数える。
export function activeRecipeListFilterCount(
  filters: RecipeListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.tags.length > 0 ? "tags" : "",
    filters.excludeTags.length > 0 ? "excludeTags" : "",
    filters.pinnedOnly ? "pinned" : "",
    filters.unpinnedOnly ? "unpinned" : "",
    filters.moduleId,
    filters.excludeModuleId,
    filters.sort === "pinned" ? "" : filters.sort,
    filters.updatedFrom || filters.updatedTo,
    filters.minSteps,
    filters.maxSteps,
    filters.hasTags,
    filters.timeout,
    filters.createdFrom || filters.createdTo,
    filters.minVersion,
    filters.maxVersion,
    filters.hasDescription,
    filters.minTags,
    filters.maxTags,
    filters.minModules,
    filters.maxModules,
    filters.minTimeoutSec,
    filters.maxTimeoutSec,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.updatedYear,
    filters.excludeUpdatedYear,
    filters.minNameLength,
    filters.maxNameLength,
    filters.minDescriptionLength,
    filters.maxDescriptionLength,
    filters.lastSource,
    filters.excludeLastSource,
    filters.reusesModule,
    filters.minHistory,
    filters.maxHistory,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.updatedMonth,
    filters.excludeUpdatedMonth,
    filters.minIdLength,
    filters.maxIdLength,
    filters.minLongestTagLength,
    filters.maxLongestTagLength,
    filters.minConfigNodes,
    filters.maxConfigNodes,
    filters.minRestoreCount,
    filters.maxRestoreCount,
    filters.category,
    filters.excludeCategory,
    filters.createdYearMonth,
    filters.excludeCreatedYearMonth,
    filters.updatedYearMonth,
    filters.excludeUpdatedYearMonth,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.updatedWeekday,
    filters.excludeUpdatedWeekday,
    filters.minLongestModuleIdLength,
    filters.maxLongestModuleIdLength,
    filters.minTotalTagLength,
    filters.maxTotalTagLength,
    filters.minConfigLength,
    filters.maxConfigLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.updatedDay,
    filters.excludeUpdatedDay,
    filters.minTotalLength,
    filters.maxTotalLength,
    filters.minLongestLength,
    filters.maxLongestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.updatedHour,
    filters.excludeUpdatedHour,
    filters.minShortestLength,
    filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.updatedMinute,
    filters.excludeUpdatedMinute,
    filters.minLengthSpread,
    filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.updatedSecond,
    filters.excludeUpdatedSecond,
    filters.minMedianLength,
    filters.maxMedianLength,
    filters.minNameWords,
    filters.maxNameWords,
    filters.minDescriptionWords,
    filters.maxDescriptionWords,
  ].filter(Boolean).length;
}

// 📌 並び順だけの変更は絞り込みではない（全件取得として扱う）。
export function hasRecipeListFilters(filters: RecipeListFilters): boolean {
  return activeRecipeListFilterCount({ ...filters, sort: "pinned" }) > 0;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function recipeListFilterError(
  filters: RecipeListFilters,
):
  | "period"
  | "steps"
  | "created-period"
  | "version"
  | "tags"
  | "modules"
  | "timeout-range"
  | "module"
  | "tag"
  | "pinned"
  | "has-tags"
  | "timeout-setting"
  | "name-length"
  | "description-length"
  | "history"
  | "year"
  | "last-source"
  | "has-description"
  | "lifecycle"
  | "month"
  | "id-length"
  | "longest-tag-length"
  | "config-nodes"
  | "restore-count"
  | "category"
  | "year-month"
  | "weekday"
  | "longest-module-id-length"
  | "total-tag-length"
  | "config-length"
  | "detail-category"
  | "day"
  | "total-length"
  | "longest-length"
  | "extended-category"
  | "hour"
  | "shortest-length"
  | "full-category"
  | "minute"
  | "length-spread"
  | "complete-category"
  | "second"
  | "median-length"
  | "name-words"
  | "description-words"
  | null {
  if (
    filters.updatedFrom &&
    filters.updatedTo &&
    filters.updatedFrom > filters.updatedTo
  )
    return "period";
  const min = Number(filters.minSteps);
  const max = Number(filters.maxSteps);
  if (
    filters.minSteps !== "" &&
    filters.maxSteps !== "" &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "steps";
  if (
    filters.createdFrom &&
    filters.createdTo &&
    filters.createdFrom > filters.createdTo
  )
    return "created-period";
  const minVersion = Number(filters.minVersion);
  const maxVersion = Number(filters.maxVersion);
  if (
    filters.minVersion !== "" &&
    filters.maxVersion !== "" &&
    Number.isFinite(minVersion) &&
    Number.isFinite(maxVersion) &&
    minVersion > maxVersion
  )
    return "version";
  // 🚫 使用モジュールと除外モジュール、タグと除外タグの重なりは矛盾する。
  if (filters.moduleId && filters.moduleId === filters.excludeModuleId)
    return "module";
  const excludedTags = new Set(
    filters.excludeTags.map((tag) => tag.toLowerCase()),
  );
  if (filters.tags.some((tag) => excludedTags.has(tag.toLowerCase())))
    return "tag";
  if (filters.pinnedOnly && filters.unpinnedOnly) return "pinned";
  const rangeError = (minText: string, maxText: string) => {
    const minValue = Number(minText);
    const maxValue = Number(maxText);
    return (
      minText !== "" &&
      maxText !== "" &&
      Number.isFinite(minValue) &&
      Number.isFinite(maxValue) &&
      minValue > maxValue
    );
  };
  if (rangeError(filters.minTags, filters.maxTags)) return "tags";
  if (rangeError(filters.minModules, filters.maxModules)) return "modules";
  if (rangeError(filters.minTimeoutSec, filters.maxTimeoutSec))
    return "timeout-range";
  // 🏷️ タグなしとタグ要求、タグありとタグ数 0 は矛盾する。
  if (
    (filters.hasTags === "false" &&
      (filters.tags.length > 0 || Number(filters.minTags) > 0)) ||
    (filters.hasTags === "true" && filters.maxTags === "0")
  )
    return "has-tags";
  // ⏱️ 無制限・サーバー既定とタイムアウト値の範囲は矛盾する。
  if (
    (filters.timeout === "unlimited" || filters.timeout === "default") &&
    (filters.minTimeoutSec !== "" || filters.maxTimeoutSec !== "")
  )
    return "timeout-setting";
  if (rangeError(filters.minNameLength, filters.maxNameLength))
    return "name-length";
  if (
    rangeError(filters.minDescriptionLength, filters.maxDescriptionLength)
  )
    return "description-length";
  if (rangeError(filters.minHistory, filters.maxHistory)) return "history";
  // 🚫 年・最新版の由来とその除外の重なりは矛盾する。
  if (
    (filters.createdYear &&
      filters.createdYear === filters.excludeCreatedYear) ||
    (filters.updatedYear &&
      filters.updatedYear === filters.excludeUpdatedYear)
  )
    return "year";
  if (
    filters.lastSource &&
    filters.lastSource === filters.excludeLastSource
  )
    return "last-source";
  // 📝 説明なしと説明文字数の下限、説明ありと上限 0 は矛盾する。
  if (
    (filters.hasDescription === "false" &&
      Number(filters.minDescriptionLength) > 0) ||
    (filters.hasDescription === "true" &&
      filters.maxDescriptionLength === "0")
  )
    return "has-description";
  // 📌 複合区分はお気に入りと説明の有無の組み合わせ。
  const lifecycleParts = (value: string) =>
    value
      ? {
          pinned: value.startsWith("pinned-"),
          described: value.endsWith("-described"),
        }
      : null;
  const lifecycle = lifecycleParts(filters.lifecycle);
  if (
    (filters.lifecycle &&
      filters.lifecycle === filters.excludeLifecycle) ||
    (lifecycle &&
      ((lifecycle.pinned && filters.unpinnedOnly) ||
        (!lifecycle.pinned && filters.pinnedOnly) ||
        (lifecycle.described && filters.hasDescription === "false") ||
        (!lifecycle.described && filters.hasDescription === "true")))
  )
    return "lifecycle";
  if (
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    (filters.updatedMonth &&
      filters.updatedMonth === filters.excludeUpdatedMonth)
  )
    return "month";
  if (rangeError(filters.minIdLength, filters.maxIdLength))
    return "id-length";
  if (
    rangeError(filters.minLongestTagLength, filters.maxLongestTagLength) ||
    (filters.hasTags === "false" &&
      Number(filters.minLongestTagLength) > 0) ||
    (filters.hasTags === "true" && filters.maxLongestTagLength === "0")
  )
    return "longest-tag-length";
  if (rangeError(filters.minConfigNodes, filters.maxConfigNodes))
    return "config-nodes";
  if (
    rangeError(filters.minRestoreCount, filters.maxRestoreCount) ||
    (filters.lastSource === "restore" &&
      filters.maxRestoreCount === "0") ||
    (filters.minRestoreCount !== "" &&
      filters.maxHistory !== "" &&
      Number(filters.minRestoreCount) > Number(filters.maxHistory))
  )
    return "restore-count";
  // 📌 状態区分はお気に入り×タイムアウト設定。
  const categoryKind = filters.category
    ? filters.category.slice(filters.category.lastIndexOf("-") + 1)
    : "";
  const categoryPinned = filters.category.startsWith("pinned-");
  if (
    (filters.category && filters.category === filters.excludeCategory) ||
    (filters.category &&
      ((categoryPinned && filters.unpinnedOnly) ||
        (!categoryPinned && filters.pinnedOnly) ||
        (filters.timeout !== "" && filters.timeout !== categoryKind) ||
        (filters.lifecycle !== "" &&
          filters.lifecycle.startsWith("pinned-") !== categoryPinned) ||
        ((categoryKind === "unlimited" || categoryKind === "default") &&
          (filters.minTimeoutSec !== "" ||
            filters.maxTimeoutSec !== "")) ||
        (categoryKind === "set" && filters.maxTimeoutSec === "0")))
  )
    return "category";
  const yearMonthAgrees = (
    yearMonth: string,
    year: string,
    excludeYear: string,
    month: string,
    excludeMonth: string,
  ) =>
    !yearMonth ||
    ((!year || yearMonth.slice(0, 4) === year) &&
      (!excludeYear || yearMonth.slice(0, 4) !== excludeYear) &&
      (!month || Number(yearMonth.slice(5)) === Number(month)) &&
      (!excludeMonth ||
        Number(yearMonth.slice(5)) !== Number(excludeMonth)));
  if (
    (filters.createdYearMonth &&
      filters.createdYearMonth === filters.excludeCreatedYearMonth) ||
    (filters.updatedYearMonth &&
      filters.updatedYearMonth === filters.excludeUpdatedYearMonth) ||
    !yearMonthAgrees(
      filters.createdYearMonth,
      filters.createdYear,
      filters.excludeCreatedYear,
      filters.createdMonth,
      filters.excludeCreatedMonth,
    ) ||
    !yearMonthAgrees(
      filters.updatedYearMonth,
      filters.updatedYear,
      filters.excludeUpdatedYear,
      filters.updatedMonth,
      filters.excludeUpdatedMonth,
    )
  )
    return "year-month";
  if (
    (filters.createdWeekday &&
      filters.createdWeekday === filters.excludeCreatedWeekday) ||
    (filters.updatedWeekday &&
      filters.updatedWeekday === filters.excludeUpdatedWeekday)
  )
    return "weekday";
  if (
    rangeError(
      filters.minLongestModuleIdLength,
      filters.maxLongestModuleIdLength,
    ) ||
    (filters.moduleId !== "" &&
      filters.maxLongestModuleIdLength !== "" &&
      Number(filters.maxLongestModuleIdLength) <
        [...filters.moduleId].length)
  )
    return "longest-module-id-length";
  if (
    rangeError(filters.minTotalTagLength, filters.maxTotalTagLength) ||
    (filters.hasTags === "false" && Number(filters.minTotalTagLength) > 0) ||
    (filters.hasTags === "true" && filters.maxTotalTagLength === "0")
  )
    return "total-tag-length";
  if (
    rangeError(filters.minConfigLength, filters.maxConfigLength) ||
    (filters.maxConfigNodes === "0" &&
      Number(filters.minConfigLength) > 0) ||
    (Number(filters.minConfigNodes) > 0 &&
      filters.maxConfigLength === "0")
  )
    return "config-length";
  // 📌 詳細区分はお気に入り×タイムアウト設定×説明の有無。
  const detailParts = filters.detailCategory.split("-");
  const detailPinned = detailParts[0] === "pinned";
  const detailKind = detailParts[1] || "";
  const detailDescribed = detailParts[2] === "described";
  if (
    (filters.detailCategory &&
      filters.detailCategory === filters.excludeDetailCategory) ||
    (filters.detailCategory &&
      ((detailPinned && filters.unpinnedOnly) ||
        (!detailPinned && filters.pinnedOnly) ||
        (filters.timeout !== "" && filters.timeout !== detailKind) ||
        (filters.category !== "" &&
          filters.category !== `${detailParts[0]}-${detailKind}`) ||
        (filters.lifecycle !== "" &&
          filters.lifecycle !==
            `${detailParts[0]}-${detailDescribed ? "described" : "undescribed"}`) ||
        (detailDescribed && filters.hasDescription === "false") ||
        (!detailDescribed && filters.hasDescription === "true") ||
        ((detailKind === "unlimited" || detailKind === "default") &&
          (filters.minTimeoutSec !== "" ||
            filters.maxTimeoutSec !== "")) ||
        (detailKind === "set" && filters.maxTimeoutSec === "0") ||
        (detailDescribed && filters.maxDescriptionLength === "0") ||
        (!detailDescribed && Number(filters.minDescriptionLength) > 0) ||
        (!detailDescribed && Number(filters.minDescriptionWords) > 0) ||
        (detailDescribed && filters.maxDescriptionWords === "0")))
  )
    return "detail-category";
  // 🗓️ 日とその除外の重なり、年月・月に存在しない日は矛盾する。
  const daysInMonth = (year: number, month: number) =>
    new Date(Date.UTC(year, month, 0)).getUTCDate();
  const dayAgrees = (day: string, yearMonth: string, month: string) =>
    !day ||
    ((!yearMonth ||
      Number(day) <=
        daysInMonth(Number(yearMonth.slice(0, 4)), Number(yearMonth.slice(5)))) &&
      (!month || Number(day) <= daysInMonth(2024, Number(month))));
  if (
    (filters.createdDay &&
      filters.createdDay === filters.excludeCreatedDay) ||
    (filters.updatedDay &&
      filters.updatedDay === filters.excludeUpdatedDay) ||
    !dayAgrees(
      filters.createdDay,
      filters.createdYearMonth,
      filters.createdMonth,
    ) ||
    !dayAgrees(
      filters.updatedDay,
      filters.updatedYearMonth,
      filters.updatedMonth,
    )
  )
    return "day";
  // 🔢 合計・最長と個別の文字数範囲の矛盾も送信前に知らせる。
  const lengthMins = [
    filters.minNameLength,
    filters.minDescriptionLength,
    filters.minIdLength,
  ].map((value) => (value === "" ? undefined : Number(value)));
  const lengthMaxes = [
    filters.maxNameLength,
    filters.maxDescriptionLength,
    filters.maxIdLength,
  ].map((value) => (value === "" ? undefined : Number(value)));
  const sumLengthMins = lengthMins.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );
  if (
    rangeError(filters.minTotalLength, filters.maxTotalLength) ||
    (filters.maxTotalLength !== "" &&
      sumLengthMins > Number(filters.maxTotalLength)) ||
    (filters.minTotalLength !== "" &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minTotalLength) >
        lengthMaxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (filters.minTotalLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minTotalLength) > Number(filters.maxLongestLength) * 3)
  )
    return "total-length";
  // 📌 拡張区分は詳細区分×タグの有無。
  const extendedParts = filters.extendedCategory.split("-");
  const extendedPinned = extendedParts[0] === "pinned";
  const extendedKind = extendedParts[1] || "";
  const extendedDescribed = extendedParts[2] === "described";
  const extendedTagged = extendedParts[3] === "tagged";
  const excludedParts = filters.excludeExtendedCategory.split("-");
  const excludedFixed =
    filters.excludeExtendedCategory !== "" &&
    filters.pinnedOnly === (excludedParts[0] === "pinned") &&
    filters.unpinnedOnly === (excludedParts[0] !== "pinned") &&
    filters.timeout !== "" &&
    filters.timeout === excludedParts[1] &&
    filters.hasDescription !== "" &&
    (filters.hasDescription === "true") ===
      (excludedParts[2] === "described") &&
    filters.hasTags !== "" &&
    (filters.hasTags === "true") === (excludedParts[3] === "tagged") &&
    (filters.detailCategory === "" ||
      filters.detailCategory === excludedParts.slice(0, 3).join("-")) &&
    (filters.category === "" ||
      filters.category === `${excludedParts[0]}-${excludedParts[1]}`) &&
    (filters.lifecycle === "" ||
      filters.lifecycle ===
        `${excludedParts[0]}-${
          excludedParts[2] === "described" ? "described" : "undescribed"
        }`);
  if (
    excludedFixed ||
    (filters.extendedCategory &&
      filters.extendedCategory === filters.excludeExtendedCategory) ||
    (filters.extendedCategory &&
      ((extendedPinned && filters.unpinnedOnly) ||
        (!extendedPinned && filters.pinnedOnly) ||
        (filters.timeout !== "" && filters.timeout !== extendedKind) ||
        (filters.detailCategory !== "" &&
          filters.detailCategory !== extendedParts.slice(0, 3).join("-")) ||
        (filters.category !== "" &&
          filters.category !== `${extendedParts[0]}-${extendedKind}`) ||
        (filters.lifecycle !== "" &&
          filters.lifecycle !==
            `${extendedParts[0]}-${
              extendedDescribed ? "described" : "undescribed"
            }`) ||
        (extendedDescribed && filters.hasDescription === "false") ||
        (!extendedDescribed && filters.hasDescription === "true") ||
        (extendedTagged && filters.hasTags === "false") ||
        (!extendedTagged && filters.hasTags === "true") ||
        (!extendedTagged &&
          (filters.tags.length > 0 ||
            Number(filters.minTags) > 0 ||
            Number(filters.minLongestTagLength) > 0 ||
            Number(filters.minTotalTagLength) > 0)) ||
        (extendedTagged &&
          (filters.maxTags === "0" ||
            filters.maxLongestTagLength === "0" ||
            filters.maxTotalTagLength === "0")) ||
        ((extendedKind === "unlimited" || extendedKind === "default") &&
          (filters.minTimeoutSec !== "" ||
            filters.maxTimeoutSec !== "")) ||
        (extendedKind === "set" && filters.maxTimeoutSec === "0") ||
        (extendedDescribed && filters.maxDescriptionLength === "0") ||
        (!extendedDescribed &&
          Number(filters.minDescriptionLength) > 0) ||
        (!extendedDescribed && Number(filters.minDescriptionWords) > 0) ||
        (extendedDescribed && filters.maxDescriptionWords === "0") ||
        (!extendedDescribed &&
          Number(filters.minShortestLength) > 0)))
  )
    return "extended-category";
  if (
    (filters.createdHour &&
      filters.createdHour === filters.excludeCreatedHour) ||
    (filters.updatedHour &&
      filters.updatedHour === filters.excludeUpdatedHour)
  )
    return "hour";
  if (
    rangeError(filters.minLongestLength, filters.maxLongestLength) ||
    (filters.maxLongestLength !== "" &&
      lengthMins.some(
        (value) =>
          value !== undefined && value > Number(filters.maxLongestLength),
      )) ||
    (filters.minLongestLength !== "" &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minLongestLength) >
        Math.max(...lengthMaxes.map((value) => value ?? 0))) ||
    (filters.minLongestLength !== "" &&
      filters.maxTotalLength !== "" &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength))
  )
    return "longest-length";
  // 🔢 最短と個別・合計・最長の文字数範囲の矛盾も送信前に知らせる。
  if (
    rangeError(filters.minShortestLength, filters.maxShortestLength) ||
    (filters.maxShortestLength !== "" &&
      lengthMins.every((value) => value !== undefined) &&
      Math.min(...lengthMins.map((value) => value ?? 0)) >
        Number(filters.maxShortestLength)) ||
    (filters.minShortestLength !== "" &&
      lengthMaxes.some(
        (value) =>
          value !== undefined &&
          Number(filters.minShortestLength) > value,
      )) ||
    (filters.minShortestLength !== "" &&
      filters.maxTotalLength !== "" &&
      Number(filters.minShortestLength) * 3 >
        Number(filters.maxTotalLength)) ||
    (filters.minShortestLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minShortestLength) >
        Number(filters.maxLongestLength)) ||
    (filters.hasDescription === "false" &&
      Number(filters.minShortestLength) > 0)
  )
    return "shortest-length";
  // 📌 全区分は拡張区分×名前の空白の有無。
  const fullParts = filters.fullCategory.split("-");
  const fullPinned = fullParts[0] === "pinned";
  const fullKind = fullParts[1] || "";
  const fullDescribed = fullParts[2] === "described";
  const fullTagged = fullParts[3] === "tagged";
  const fullSpaced = fullParts[4] === "spaced";
  const excludedFullParts = filters.excludeFullCategory.split("-");
  const excludedFullFixed =
    filters.excludeFullCategory !== "" &&
    excludedFullParts[4] === "compact" &&
    filters.maxNameLength === "0" &&
    filters.pinnedOnly === (excludedFullParts[0] === "pinned") &&
    filters.unpinnedOnly === (excludedFullParts[0] !== "pinned") &&
    filters.timeout !== "" &&
    filters.timeout === excludedFullParts[1] &&
    filters.hasDescription !== "" &&
    (filters.hasDescription === "true") ===
      (excludedFullParts[2] === "described") &&
    filters.hasTags !== "" &&
    (filters.hasTags === "true") === (excludedFullParts[3] === "tagged") &&
    (filters.extendedCategory === "" ||
      filters.extendedCategory === excludedFullParts.slice(0, 4).join("-")) &&
    (filters.detailCategory === "" ||
      filters.detailCategory === excludedFullParts.slice(0, 3).join("-")) &&
    (filters.category === "" ||
      filters.category === `${excludedFullParts[0]}-${excludedFullParts[1]}`) &&
    (filters.lifecycle === "" ||
      filters.lifecycle ===
        `${excludedFullParts[0]}-${
          excludedFullParts[2] === "described" ? "described" : "undescribed"
        }`);
  if (
    excludedFullFixed ||
    (filters.fullCategory &&
      filters.fullCategory === filters.excludeFullCategory) ||
    (filters.fullCategory &&
      ((fullPinned && filters.unpinnedOnly) ||
        (!fullPinned && filters.pinnedOnly) ||
        (filters.timeout !== "" && filters.timeout !== fullKind) ||
        (filters.extendedCategory !== "" &&
          filters.extendedCategory !== fullParts.slice(0, 4).join("-")) ||
        filters.excludeExtendedCategory === fullParts.slice(0, 4).join("-") ||
        (filters.detailCategory !== "" &&
          filters.detailCategory !== fullParts.slice(0, 3).join("-")) ||
        (filters.category !== "" &&
          filters.category !== `${fullParts[0]}-${fullKind}`) ||
        (filters.lifecycle !== "" &&
          filters.lifecycle !==
            `${fullParts[0]}-${fullDescribed ? "described" : "undescribed"}`) ||
        (fullDescribed && filters.hasDescription === "false") ||
        (!fullDescribed && filters.hasDescription === "true") ||
        (fullTagged && filters.hasTags === "false") ||
        (!fullTagged && filters.hasTags === "true") ||
        (!fullTagged &&
          (filters.tags.length > 0 ||
            Number(filters.minTags) > 0 ||
            Number(filters.minLongestTagLength) > 0 ||
            Number(filters.minTotalTagLength) > 0)) ||
        (fullTagged &&
          (filters.maxTags === "0" ||
            filters.maxLongestTagLength === "0" ||
            filters.maxTotalTagLength === "0")) ||
        ((fullKind === "unlimited" || fullKind === "default") &&
          (filters.minTimeoutSec !== "" || filters.maxTimeoutSec !== "")) ||
        (fullKind === "set" && filters.maxTimeoutSec === "0") ||
        (fullDescribed && filters.maxDescriptionLength === "0") ||
        (!fullDescribed && Number(filters.minDescriptionLength) > 0) ||
        (fullSpaced && filters.maxNameLength === "0") ||
        (fullSpaced &&
          filters.maxNameWords !== "" &&
          Number(filters.maxNameWords) <= 1) ||
        (!fullSpaced && Number(filters.minNameWords) >= 2) ||
        (!fullDescribed && Number(filters.minDescriptionWords) > 0) ||
        (fullDescribed && filters.maxDescriptionWords === "0") ||
        (!fullDescribed && Number(filters.minShortestLength) > 0)))
  )
    return "full-category";
  if (
    (filters.createdMinute &&
      filters.createdMinute === filters.excludeCreatedMinute) ||
    (filters.updatedMinute &&
      filters.updatedMinute === filters.excludeUpdatedMinute)
  )
    return "minute";
  // 🔢 文字数差と個別・合計・最長・最短の文字数範囲の矛盾も知らせる。
  const spreadLower = lengthMins.map((value) => value ?? 0);
  const spreadUpper = lengthMaxes.map(
    (value, index) => value ?? [160, 500, 120][index],
  );
  if (
    rangeError(filters.minLengthSpread, filters.maxLengthSpread) ||
    (filters.maxLengthSpread !== "" &&
      Math.max(...spreadLower) - Math.min(...spreadUpper) >
        Number(filters.maxLengthSpread)) ||
    (filters.minLengthSpread !== "" &&
      Number(filters.minLengthSpread) >
        Math.max(...spreadUpper) - Math.min(...spreadLower)) ||
    (filters.minLengthSpread !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minLengthSpread) + Number(filters.minShortestLength || 0) >
        Number(filters.maxLongestLength)) ||
    (filters.maxLengthSpread !== "" &&
      filters.minLongestLength !== "" &&
      filters.maxShortestLength !== "" &&
      Number(filters.minLongestLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread)) ||
    (filters.minLengthSpread !== "" &&
      filters.maxTotalLength !== "" &&
      Number(filters.minLengthSpread) +
        Number(filters.minShortestLength || 0) * 3 >
        Number(filters.maxTotalLength)) ||
    (filters.maxLengthSpread !== "" &&
      filters.minTotalLength !== "" &&
      filters.maxShortestLength !== "" &&
      Number(filters.minTotalLength) >
        Number(filters.maxShortestLength) * 3 +
          Number(filters.maxLengthSpread) * 2)
  )
    return "length-spread";
  // 📌 完全区分は全区分×説明の空白の有無。
  const completeParts = filters.completeCategory.split("-");
  const completePinned = completeParts[0] === "pinned";
  const completeKind = completeParts[1] || "";
  const completeDescribed = completeParts[2] === "described";
  const completeTagged = completeParts[3] === "tagged";
  const completeSpaced = completeParts[4] === "spaced";
  const completeDescriptionSpaced = completeParts[6] === "spaced";
  const excludedCompleteParts = filters.excludeCompleteCategory.split("-");
  const excludedCompleteFull = excludedCompleteParts.slice(0, 5).join("-");
  const excludedCompleteFixed =
    filters.excludeCompleteCategory !== "" &&
    excludedCompleteParts[6] === "compact" &&
    (excludedCompleteParts[2] === "undescribed" ||
      filters.hasDescription === "false" ||
      filters.maxDescriptionLength === "0" ||
      (filters.maxDescriptionWords !== "" &&
        Number(filters.maxDescriptionWords) <= 1)) &&
    (filters.fullCategory === excludedCompleteFull ||
      (excludedCompleteParts[4] === "compact" &&
        filters.maxNameLength === "0" &&
        filters.pinnedOnly === (excludedCompleteParts[0] === "pinned") &&
        filters.unpinnedOnly === (excludedCompleteParts[0] !== "pinned") &&
        filters.timeout !== "" &&
        filters.timeout === excludedCompleteParts[1] &&
        filters.hasDescription !== "" &&
        (filters.hasDescription === "true") ===
          (excludedCompleteParts[2] === "described") &&
        filters.hasTags !== "" &&
        (filters.hasTags === "true") ===
          (excludedCompleteParts[3] === "tagged") &&
        (filters.extendedCategory === "" ||
          filters.extendedCategory ===
            excludedCompleteParts.slice(0, 4).join("-")) &&
        (filters.detailCategory === "" ||
          filters.detailCategory ===
            excludedCompleteParts.slice(0, 3).join("-")) &&
        (filters.category === "" ||
          filters.category ===
            `${excludedCompleteParts[0]}-${excludedCompleteParts[1]}`) &&
        (filters.lifecycle === "" ||
          filters.lifecycle ===
            `${excludedCompleteParts[0]}-${
              excludedCompleteParts[2] === "described"
                ? "described"
                : "undescribed"
            }`)));
  if (
    excludedCompleteFixed ||
    (filters.completeCategory &&
      filters.completeCategory === filters.excludeCompleteCategory) ||
    (filters.completeCategory &&
      ((filters.fullCategory !== "" &&
        filters.fullCategory !== completeParts.slice(0, 5).join("-")) ||
        filters.excludeFullCategory === completeParts.slice(0, 5).join("-") ||
        (filters.extendedCategory !== "" &&
          filters.extendedCategory !== completeParts.slice(0, 4).join("-")) ||
        filters.excludeExtendedCategory ===
          completeParts.slice(0, 4).join("-") ||
        (filters.detailCategory !== "" &&
          filters.detailCategory !== completeParts.slice(0, 3).join("-")) ||
        (filters.category !== "" &&
          filters.category !== `${completeParts[0]}-${completeKind}`) ||
        (filters.lifecycle !== "" &&
          filters.lifecycle !==
            `${completeParts[0]}-${
              completeDescribed ? "described" : "undescribed"
            }`) ||
        (completePinned && filters.unpinnedOnly) ||
        (!completePinned && filters.pinnedOnly) ||
        (filters.timeout !== "" && filters.timeout !== completeKind) ||
        (completeDescribed && filters.hasDescription === "false") ||
        (!completeDescribed && filters.hasDescription === "true") ||
        (completeTagged && filters.hasTags === "false") ||
        (!completeTagged && filters.hasTags === "true") ||
        (!completeTagged &&
          (filters.tags.length > 0 ||
            Number(filters.minTags) > 0 ||
            Number(filters.minLongestTagLength) > 0 ||
            Number(filters.minTotalTagLength) > 0)) ||
        (completeTagged &&
          (filters.maxTags === "0" ||
            filters.maxLongestTagLength === "0" ||
            filters.maxTotalTagLength === "0")) ||
        ((completeKind === "unlimited" || completeKind === "default") &&
          (filters.minTimeoutSec !== "" || filters.maxTimeoutSec !== "")) ||
        (completeKind === "set" && filters.maxTimeoutSec === "0") ||
        (completeDescribed && filters.maxDescriptionLength === "0") ||
        (!completeDescribed && Number(filters.minDescriptionLength) > 0) ||
        (completeSpaced && filters.maxNameLength === "0") ||
        (completeSpaced &&
          filters.maxNameWords !== "" &&
          Number(filters.maxNameWords) <= 1) ||
        (!completeSpaced && Number(filters.minNameWords) >= 2) ||
        (!completeDescribed && Number(filters.minDescriptionWords) > 0) ||
        (completeDescribed && filters.maxDescriptionWords === "0") ||
        (completeDescriptionSpaced &&
          (!completeDescribed ||
            filters.hasDescription === "false" ||
            filters.maxDescriptionLength === "0" ||
            (filters.maxDescriptionWords !== "" &&
              Number(filters.maxDescriptionWords) <= 1))) ||
        (!completeDescriptionSpaced &&
          Number(filters.minDescriptionWords) >= 2) ||
        (!completeDescribed && Number(filters.minShortestLength) > 0)))
  )
    return "complete-category";
  if (
    (filters.createdSecond &&
      filters.createdSecond === filters.excludeCreatedSecond) ||
    (filters.updatedSecond &&
      filters.updatedSecond === filters.excludeUpdatedSecond)
  )
    return "second";
  // 🔢 中央値項目と個別・合計・最長・最短・文字数差の矛盾も知らせる。
  if (
    rangeError(filters.minMedianLength, filters.maxMedianLength) ||
    (filters.minMedianLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minMedianLength) > Number(filters.maxLongestLength)) ||
    (filters.maxMedianLength !== "" &&
      filters.minShortestLength !== "" &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength !== "" &&
      filters.maxTotalLength !== "" &&
      Number(filters.minMedianLength) * 2 > Number(filters.maxTotalLength)) ||
    (filters.maxMedianLength !== "" &&
      filters.minTotalLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minTotalLength) >
        Number(filters.maxMedianLength) * 2 +
          Number(filters.maxLongestLength)) ||
    (filters.minMedianLength !== "" &&
      lengthMaxes.filter(
        (value) =>
          value !== undefined && value < Number(filters.minMedianLength),
      ).length >= 2) ||
    (filters.maxMedianLength !== "" &&
      lengthMins.filter(
        (value) =>
          value !== undefined && value > Number(filters.maxMedianLength),
      ).length >= 2) ||
    (filters.maxLengthSpread !== "" &&
      filters.minMedianLength !== "" &&
      filters.maxShortestLength !== "" &&
      Number(filters.maxLengthSpread) <
        Number(filters.minMedianLength) - Number(filters.maxShortestLength)) ||
    (filters.maxMedianLength !== "" &&
      filters.maxLengthSpread !== "" &&
      filters.minLongestLength !== "" &&
      Number(filters.maxMedianLength) + Number(filters.maxLengthSpread) <
        Number(filters.minLongestLength))
  )
    return "median-length";
  // 🔤 名前・説明の単語数と文字数・有無の矛盾も知らせる。
  if (
    rangeError(filters.minNameWords, filters.maxNameWords) ||
    (Number(filters.minNameWords) > 0 &&
      filters.maxNameLength !== "" &&
      Number(filters.maxNameLength) < 2 * Number(filters.minNameWords) - 1) ||
    filters.maxNameWords === "0"
  )
    return "name-words";
  if (
    rangeError(filters.minDescriptionWords, filters.maxDescriptionWords) ||
    (Number(filters.minDescriptionWords) > 0 &&
      (filters.hasDescription === "false" ||
        (filters.maxDescriptionLength !== "" &&
          Number(filters.maxDescriptionLength) <
            2 * Number(filters.minDescriptionWords) - 1))) ||
    (filters.maxDescriptionWords === "0" &&
      (filters.hasDescription === "true" ||
        Number(filters.minDescriptionLength) > 0))
  )
    return "description-words";
  return null;
}

// 📤 レシピ一覧 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function recipeListParams(
  filters: RecipeListFilters,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  for (const tag of filters.tags) params.append("tag", tag);
  for (const tag of filters.excludeTags) params.append("excludeTag", tag);
  if (filters.pinnedOnly) params.set("pinned", "true");
  else if (filters.unpinnedOnly) params.set("pinned", "false");
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
  if (filters.excludeModuleId)
    params.set("excludeModuleId", filters.excludeModuleId);
  if (filters.sort !== "pinned") params.set("sort", filters.sort);
  if (filters.updatedFrom)
    params.set(
      "updatedFrom",
      new Date(`${filters.updatedFrom}T00:00:00`).toISOString(),
    );
  if (filters.updatedTo)
    params.set(
      "updatedTo",
      new Date(`${filters.updatedTo}T23:59:59`).toISOString(),
    );
  if (filters.minSteps) params.set("minSteps", filters.minSteps);
  if (filters.maxSteps) params.set("maxSteps", filters.maxSteps);
  if (filters.hasTags) params.set("hasTags", filters.hasTags);
  if (filters.timeout) params.set("timeout", filters.timeout);
  if (filters.createdFrom)
    params.set(
      "createdFrom",
      new Date(`${filters.createdFrom}T00:00:00`).toISOString(),
    );
  if (filters.createdTo)
    params.set(
      "createdTo",
      new Date(`${filters.createdTo}T23:59:59`).toISOString(),
    );
  if (filters.minVersion) params.set("minVersion", filters.minVersion);
  if (filters.maxVersion) params.set("maxVersion", filters.maxVersion);
  if (filters.hasDescription)
    params.set("hasDescription", filters.hasDescription);
  if (filters.minTags) params.set("minTags", filters.minTags);
  if (filters.maxTags) params.set("maxTags", filters.maxTags);
  if (filters.minModules) params.set("minModules", filters.minModules);
  if (filters.maxModules) params.set("maxModules", filters.maxModules);
  // ⏱️ 画面では秒、API ではミリ秒で受ける。
  if (filters.minTimeoutSec)
    params.set(
      "minTimeoutMs",
      String(Math.round(Number(filters.minTimeoutSec) * 1000)),
    );
  if (filters.maxTimeoutSec)
    params.set(
      "maxTimeoutMs",
      String(Math.round(Number(filters.maxTimeoutSec) * 1000)),
    );
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.updatedYear) params.set("updatedYear", filters.updatedYear);
  if (filters.excludeUpdatedYear)
    params.set("excludeUpdatedYear", filters.excludeUpdatedYear);
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.minDescriptionLength)
    params.set("minDescriptionLength", filters.minDescriptionLength);
  if (filters.maxDescriptionLength)
    params.set("maxDescriptionLength", filters.maxDescriptionLength);
  if (filters.lastSource) params.set("lastSource", filters.lastSource);
  if (filters.excludeLastSource)
    params.set("excludeLastSource", filters.excludeLastSource);
  if (filters.reusesModule) params.set("reusesModule", filters.reusesModule);
  if (filters.minHistory) params.set("minHistory", filters.minHistory);
  if (filters.maxHistory) params.set("maxHistory", filters.maxHistory);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.updatedMonth) params.set("updatedMonth", filters.updatedMonth);
  if (filters.excludeUpdatedMonth)
    params.set("excludeUpdatedMonth", filters.excludeUpdatedMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.minLongestTagLength)
    params.set("minLongestTagLength", filters.minLongestTagLength);
  if (filters.maxLongestTagLength)
    params.set("maxLongestTagLength", filters.maxLongestTagLength);
  if (filters.minConfigNodes)
    params.set("minConfigNodes", filters.minConfigNodes);
  if (filters.maxConfigNodes)
    params.set("maxConfigNodes", filters.maxConfigNodes);
  if (filters.minRestoreCount)
    params.set("minRestoreCount", filters.minRestoreCount);
  if (filters.maxRestoreCount)
    params.set("maxRestoreCount", filters.maxRestoreCount);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory) params.set("excludeCategory", filters.excludeCategory);
  if (filters.createdYearMonth) params.set("createdYearMonth", filters.createdYearMonth);
  if (filters.excludeCreatedYearMonth) params.set("excludeCreatedYearMonth", filters.excludeCreatedYearMonth);
  if (filters.updatedYearMonth) params.set("updatedYearMonth", filters.updatedYearMonth);
  if (filters.excludeUpdatedYearMonth) params.set("excludeUpdatedYearMonth", filters.excludeUpdatedYearMonth);
  if (filters.createdWeekday) params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday) params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.updatedWeekday) params.set("updatedWeekday", filters.updatedWeekday);
  if (filters.excludeUpdatedWeekday) params.set("excludeUpdatedWeekday", filters.excludeUpdatedWeekday);
  if (filters.minLongestModuleIdLength) params.set("minLongestModuleIdLength", filters.minLongestModuleIdLength);
  if (filters.maxLongestModuleIdLength) params.set("maxLongestModuleIdLength", filters.maxLongestModuleIdLength);
  if (filters.minTotalTagLength) params.set("minTotalTagLength", filters.minTotalTagLength);
  if (filters.maxTotalTagLength) params.set("maxTotalTagLength", filters.maxTotalTagLength);
  if (filters.minConfigLength) params.set("minConfigLength", filters.minConfigLength);
  if (filters.maxConfigLength) params.set("maxConfigLength", filters.maxConfigLength);
  if (filters.detailCategory) params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory) params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay) params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.updatedDay) params.set("updatedDay", filters.updatedDay);
  if (filters.excludeUpdatedDay) params.set("excludeUpdatedDay", filters.excludeUpdatedDay);
  if (filters.minTotalLength) params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength) params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength) params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength) params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.extendedCategory) params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory) params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour) params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.updatedHour) params.set("updatedHour", filters.updatedHour);
  if (filters.excludeUpdatedHour) params.set("excludeUpdatedHour", filters.excludeUpdatedHour);
  if (filters.minShortestLength) params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength) params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory) params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute) params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.updatedMinute) params.set("updatedMinute", filters.updatedMinute);
  if (filters.excludeUpdatedMinute) params.set("excludeUpdatedMinute", filters.excludeUpdatedMinute);
  if (filters.minLengthSpread) params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread) params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory) params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory) params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond) params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.updatedSecond) params.set("updatedSecond", filters.updatedSecond);
  if (filters.excludeUpdatedSecond) params.set("excludeUpdatedSecond", filters.excludeUpdatedSecond);
  if (filters.minMedianLength) params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength) params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords) params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords) params.set("maxNameWords", filters.maxNameWords);
  if (filters.minDescriptionWords) params.set("minDescriptionWords", filters.minDescriptionWords);
  if (filters.maxDescriptionWords) params.set("maxDescriptionWords", filters.maxDescriptionWords);
  return params;
}
