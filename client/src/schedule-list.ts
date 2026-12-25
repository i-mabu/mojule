// 📋 スケジュール一覧の絞り込み条件
// 画面の入力をスケジュール一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface ScheduleListFilters {
  query: string;
  // 🔎 キーワードの対象（all / id / name / message / status / error / state）。
  match: string;
  enabled: string;
  lastStatus: string;
  // 🚫 除外する最終結果（この結果を除く）。
  excludeLastStatus: string;
  // ⚠️ エラーの有無（"" / with / without）。
  errorPresence: string;
  // ⏰ 期限の状態（"" / overdue / upcoming）。
  dueState: string;
  // 🚫 除外する期限状態（"" / overdue / upcoming）。
  excludeDueState: string;
  // ⏱️ 間隔の帯とその除外（"" / hourly / daily / weekly）。
  intervalBand: string;
  excludeIntervalBand: string;
  // 🏃 最終実行の記録の有無（"" / with / without）。
  runPresence: string;
  // 📅 登録年とその除外（"" か年の文字列）。
  createdYear: string;
  excludeCreatedYear: string;
  minNameLength: string;
  maxNameLength: string;
  minMessageLength: string;
  maxMessageLength: string;
  // 🔀 有効状態×期限状態の複合区分とその除外。
  lifecycle: string;
  excludeLifecycle: string;
  // 📅 更新年・最終実行年とその除外（"" か年の文字列）。
  updatedYear: string;
  excludeUpdatedYear: string;
  lastRunYear: string;
  excludeLastRunYear: string;
  // ✏️ 登録後に変更された記録の有無（"" / with / without）。
  editedPresence: string;
  minErrorLength: string;
  maxErrorLength: string;
  // 🧩 状態区分（有効状態×エラーの有無）とその除外。
  category: string;
  excludeCategory: string;
  // 🗓️ 登録・更新・最終実行・次回年月とその除外（"" か YYYY-MM）。
  createdMonth: string;
  excludeCreatedMonth: string;
  updatedMonth: string;
  excludeUpdatedMonth: string;
  lastRunMonth: string;
  excludeLastRunMonth: string;
  nextMonth: string;
  excludeNextMonth: string;
  minIdLength: string;
  maxIdLength: string;
  // 🧩 状態区分（有効状態×エラーの有無×最終実行の記録の有無）とその除外。
  stateCategory: string;
  excludeStateCategory: string;
  // 🗓️ 登録・更新・最終実行・次回曜日（UTC、0=日曜）とその除外。
  createdWeekday: string;
  excludeCreatedWeekday: string;
  updatedWeekday: string;
  excludeUpdatedWeekday: string;
  lastRunWeekday: string;
  excludeLastRunWeekday: string;
  nextWeekday: string;
  excludeNextWeekday: string;
  // 🗓️ 登録・更新・最終実行・次回日（UTC、1〜31）とその除外。
  createdDay: string;
  excludeCreatedDay: string;
  updatedDay: string;
  excludeUpdatedDay: string;
  lastRunDay: string;
  excludeLastRunDay: string;
  nextDay: string;
  excludeNextDay: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minRecipeIdLength: string;
  maxRecipeIdLength: string;
  // 🧩 詳細区分（有効状態×エラーの有無×最終実行の記録の有無×変更記録の有無）とその除外。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🕐 登録・更新・最終実行・次回時（UTC、0〜23）とその除外。
  createdHour: string;
  excludeCreatedHour: string;
  updatedHour: string;
  excludeUpdatedHour: string;
  lastRunHour: string;
  excludeLastRunHour: string;
  nextHour: string;
  excludeNextHour: string;
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🕒 登録・更新・最終実行・次回分（UTC、0〜59）とその除外。
  createdMinute: string;
  excludeCreatedMinute: string;
  updatedMinute: string;
  excludeUpdatedMinute: string;
  lastRunMinute: string;
  excludeLastRunMinute: string;
  nextMinute: string;
  excludeNextMinute: string;
  // 🔤 名前・入力・ID・レシピ ID の最長と最短の文字数差の範囲。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
  fullCategory: string;
  excludeFullCategory: string;
  // 🕒 登録・更新・最終実行・次回秒（UTC、0〜59）とその除外。
  createdSecond: string;
  excludeCreatedSecond: string;
  updatedSecond: string;
  excludeUpdatedSecond: string;
  lastRunSecond: string;
  excludeLastRunSecond: string;
  nextSecond: string;
  excludeNextSecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minMessageWords: string;
  maxMessageWords: string;
  sort: string;
  minInterval: string;
  maxInterval: string;
  from: string;
  to: string;
}

export type ScheduleListPeriod = "all" | "today" | "next7" | "next30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyScheduleListFilters: ScheduleListFilters = {
  query: "",
  match: "all",
  enabled: "",
  lastStatus: "",
  excludeLastStatus: "",
  errorPresence: "",
  dueState: "",
  excludeDueState: "",
  intervalBand: "",
  excludeIntervalBand: "",
  runPresence: "",
  createdYear: "",
  excludeCreatedYear: "",
  minNameLength: "",
  maxNameLength: "",
  minMessageLength: "",
  maxMessageLength: "",
  lifecycle: "",
  excludeLifecycle: "",
  updatedYear: "",
  excludeUpdatedYear: "",
  lastRunYear: "",
  excludeLastRunYear: "",
  editedPresence: "",
  minErrorLength: "",
  maxErrorLength: "",
  category: "",
  excludeCategory: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  updatedMonth: "",
  excludeUpdatedMonth: "",
  lastRunMonth: "",
  excludeLastRunMonth: "",
  nextMonth: "",
  excludeNextMonth: "",
  minIdLength: "",
  maxIdLength: "",
  stateCategory: "",
  excludeStateCategory: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  updatedWeekday: "",
  excludeUpdatedWeekday: "",
  lastRunWeekday: "",
  excludeLastRunWeekday: "",
  nextWeekday: "",
  excludeNextWeekday: "",
  createdDay: "",
  excludeCreatedDay: "",
  updatedDay: "",
  excludeUpdatedDay: "",
  lastRunDay: "",
  excludeLastRunDay: "",
  nextDay: "",
  excludeNextDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minRecipeIdLength: "",
  maxRecipeIdLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  updatedHour: "",
  excludeUpdatedHour: "",
  lastRunHour: "",
  excludeLastRunHour: "",
  nextHour: "",
  excludeNextHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  updatedMinute: "",
  excludeUpdatedMinute: "",
  lastRunMinute: "",
  excludeLastRunMinute: "",
  nextMinute: "",
  excludeNextMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  updatedSecond: "",
  excludeUpdatedSecond: "",
  lastRunSecond: "",
  excludeLastRunSecond: "",
  nextSecond: "",
  excludeNextSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minMessageWords: "",
  maxMessageWords: "",
  sort: "registered",
  minInterval: "",
  maxInterval: "",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const scheduleListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う次回実行期間を日付欄へ入れる。開始日は常に今日にする。
export function scheduleListPeriodRange(
  period: ScheduleListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "next7" ? 6 : 29;
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return { from: dateInputValue(now), to: dateInputValue(to) };
}

// 🔎 有効な条件の数。間隔と期間はそれぞれまとめて 1 件と数える。
export function activeScheduleListFilterCount(
  filters: ScheduleListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.enabled,
    filters.lastStatus,
    filters.excludeLastStatus,
    filters.errorPresence,
    filters.dueState,
    filters.excludeDueState,
    filters.intervalBand,
    filters.excludeIntervalBand,
    filters.runPresence,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.minNameLength || filters.maxNameLength,
    filters.minMessageLength || filters.maxMessageLength,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.updatedYear,
    filters.excludeUpdatedYear,
    filters.lastRunYear,
    filters.excludeLastRunYear,
    filters.editedPresence,
    filters.minErrorLength || filters.maxErrorLength,
    filters.category,
    filters.excludeCategory,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.updatedMonth,
    filters.excludeUpdatedMonth,
    filters.lastRunMonth,
    filters.excludeLastRunMonth,
    filters.nextMonth,
    filters.excludeNextMonth,
    filters.minIdLength || filters.maxIdLength,
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.updatedWeekday,
    filters.excludeUpdatedWeekday,
    filters.lastRunWeekday,
    filters.excludeLastRunWeekday,
    filters.nextWeekday,
    filters.excludeNextWeekday,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.updatedDay,
    filters.excludeUpdatedDay,
    filters.lastRunDay,
    filters.excludeLastRunDay,
    filters.nextDay,
    filters.excludeNextDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minRecipeIdLength || filters.maxRecipeIdLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.updatedHour,
    filters.excludeUpdatedHour,
    filters.lastRunHour,
    filters.excludeLastRunHour,
    filters.nextHour,
    filters.excludeNextHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.updatedMinute,
    filters.excludeUpdatedMinute,
    filters.lastRunMinute,
    filters.excludeLastRunMinute,
    filters.nextMinute,
    filters.excludeNextMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.updatedSecond,
    filters.excludeUpdatedSecond,
    filters.lastRunSecond,
    filters.excludeLastRunSecond,
    filters.nextSecond,
    filters.excludeNextSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minMessageWords || filters.maxMessageWords,
    filters.sort === "registered" ? "" : filters.sort,
    filters.minInterval || filters.maxInterval,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function scheduleListFilterError(
  filters: ScheduleListFilters,
):
  | "period"
  | "interval"
  | "status"
  | "due"
  | "band"
  | "year"
  | "nameLength"
  | "messageLength"
  | "run"
  | "lifecycle"
  | "updatedYear"
  | "lastRunYear"
  | "errorLength"
  | "category"
  | "createdMonth"
  | "updatedMonth"
  | "lastRunMonth"
  | "nextMonth"
  | "idLength"
  | "state-category"
  | "weekday"
  | "day"
  | "totalLength"
  | "longestLength"
  | "recipeIdLength"
  | "detail-category"
  | "hour"
  | "combinedLength"
  | "shortestLength"
  | "extended-category"
  | "created-minute"
  | "updated-minute"
  | "last-run-minute"
  | "next-minute"
  | "length-spread"
  | "full-category"
  | "created-second"
  | "updated-second"
  | "last-run-second"
  | "next-second"
  | "median-length"
  | "message-words"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.lastStatus && filters.lastStatus === filters.excludeLastStatus)
    return "status";
  if (filters.dueState && filters.enabled === "false") return "due";
  if (filters.dueState && filters.dueState === filters.excludeDueState)
    return "due";
  if (
    filters.intervalBand &&
    filters.intervalBand === filters.excludeIntervalBand
  )
    return "band";
  if (
    filters.createdYear &&
    filters.createdYear === filters.excludeCreatedYear
  )
    return "year";
  if (
    filters.runPresence === "without" &&
    filters.lastStatus &&
    filters.lastStatus !== "none"
  )
    return "run";
  if (filters.lifecycle && filters.lifecycle === filters.excludeLifecycle)
    return "lifecycle";
  if (filters.lifecycle === "disabled") {
    if (filters.enabled === "true" || filters.dueState) return "lifecycle";
  } else if (filters.lifecycle) {
    const due =
      filters.lifecycle === "enabled-overdue" ? "overdue" : "upcoming";
    if (
      filters.enabled === "false" ||
      (filters.dueState && filters.dueState !== due) ||
      filters.excludeDueState === due
    )
      return "lifecycle";
  }
  if (filters.excludeLifecycle === "disabled") {
    if (filters.enabled === "false") return "lifecycle";
  } else if (filters.excludeLifecycle) {
    const due =
      filters.excludeLifecycle === "enabled-overdue"
        ? "overdue"
        : "upcoming";
    if (filters.dueState === due) return "lifecycle";
  }
  if (
    filters.updatedYear &&
    filters.updatedYear === filters.excludeUpdatedYear
  )
    return "updatedYear";
  if (
    filters.lastRunYear &&
    filters.lastRunYear === filters.excludeLastRunYear
  )
    return "lastRunYear";
  if (filters.runPresence === "without" && filters.lastRunYear)
    return "lastRunYear";
  if (
    (filters.errorPresence === "without" &&
      Number(filters.minErrorLength) > 0) ||
    (filters.errorPresence === "with" && filters.maxErrorLength === "0")
  )
    return "errorLength";
  if (filters.category) {
    const enabled = filters.category.startsWith("enabled");
    const withError =
      filters.category.endsWith("-error") &&
      !filters.category.endsWith("no-error");
    if (
      filters.category === filters.excludeCategory ||
      (filters.enabled && filters.enabled !== String(enabled)) ||
      (filters.errorPresence &&
        filters.errorPresence !== (withError ? "with" : "without")) ||
      (enabled && filters.lifecycle === "disabled") ||
      (!enabled &&
        filters.lifecycle &&
        filters.lifecycle !== "disabled") ||
      (!enabled && filters.dueState) ||
      (!withError && Number(filters.minErrorLength) > 0) ||
      (withError && filters.maxErrorLength === "0")
    )
      return "category";
  }
  if (filters.excludeCategory) {
    const enabled = filters.excludeCategory.startsWith("enabled");
    const withError =
      filters.excludeCategory.endsWith("-error") &&
      !filters.excludeCategory.endsWith("no-error");
    const errorMatches =
      filters.errorPresence === (withError ? "with" : "without");
    if (
      errorMatches &&
      (filters.enabled === String(enabled) ||
        (filters.lifecycle === "disabled" && !enabled) ||
        (filters.lifecycle &&
          filters.lifecycle !== "disabled" &&
          enabled) ||
        (filters.dueState && enabled))
    )
      return "category";
  }
  const monthConflicts = (
    month: string,
    excludeMonth: string,
    year: string,
    excludeYear: string,
  ) =>
    Boolean(month) &&
    (month === excludeMonth ||
      (Boolean(year) && year !== month.slice(0, 4)) ||
      excludeYear === month.slice(0, 4));
  if (
    monthConflicts(
      filters.createdMonth,
      filters.excludeCreatedMonth,
      filters.createdYear,
      filters.excludeCreatedYear,
    )
  )
    return "createdMonth";
  if (
    monthConflicts(
      filters.updatedMonth,
      filters.excludeUpdatedMonth,
      filters.updatedYear,
      filters.excludeUpdatedYear,
    )
  )
    return "updatedMonth";
  if (
    monthConflicts(
      filters.lastRunMonth,
      filters.excludeLastRunMonth,
      filters.lastRunYear,
      filters.excludeLastRunYear,
    ) ||
    (filters.runPresence === "without" && filters.lastRunMonth)
  )
    return "lastRunMonth";
  if (filters.nextMonth && filters.nextMonth === filters.excludeNextMonth)
    return "nextMonth";
  // 🧩 状態区分と他の条件の矛盾を送信前に知らせる。
  const parseStateCategory = (value: string) =>
    value
      ? {
          enabled: value.startsWith("enabled"),
          withError: value.includes("-error-") && !value.includes("no-error"),
          hasRun: value.endsWith("-run") && !value.endsWith("no-run"),
        }
      : undefined;
  const stateCategory = parseStateCategory(filters.stateCategory);
  if (stateCategory) {
    const category = `${stateCategory.enabled ? "enabled" : "disabled"}-${stateCategory.withError ? "error" : "no-error"}`;
    if (
      filters.stateCategory === filters.excludeStateCategory ||
      (filters.enabled &&
        filters.enabled !== String(stateCategory.enabled)) ||
      (filters.errorPresence &&
        filters.errorPresence !==
          (stateCategory.withError ? "with" : "without")) ||
      (filters.runPresence &&
        filters.runPresence !== (stateCategory.hasRun ? "with" : "without")) ||
      (stateCategory.enabled
        ? filters.lifecycle === "disabled"
        : Boolean(filters.lifecycle) && filters.lifecycle !== "disabled") ||
      (!stateCategory.enabled && Boolean(filters.dueState)) ||
      (filters.category && filters.category !== category) ||
      (!stateCategory.hasRun &&
        Boolean(filters.lastStatus) &&
        filters.lastStatus !== "none") ||
      (stateCategory.hasRun && filters.lastStatus === "none") ||
      (!stateCategory.withError && Number(filters.minErrorLength) > 0) ||
      (stateCategory.withError && filters.maxErrorLength === "0")
    )
      return "state-category";
  }
  const excludedStateCategory = parseStateCategory(
    filters.excludeStateCategory,
  );
  if (excludedStateCategory) {
    const category = `${excludedStateCategory.enabled ? "enabled" : "disabled"}-${excludedStateCategory.withError ? "error" : "no-error"}`;
    const errorMatches =
      filters.errorPresence ===
      (excludedStateCategory.withError ? "with" : "without");
    const runMatches =
      filters.runPresence ===
      (excludedStateCategory.hasRun ? "with" : "without");
    if (
      (filters.category === category && runMatches) ||
      (filters.enabled === String(excludedStateCategory.enabled) &&
        errorMatches &&
        runMatches) ||
      (filters.lifecycle === "disabled" &&
        !excludedStateCategory.enabled &&
        errorMatches &&
        runMatches) ||
      (Boolean(filters.lifecycle) &&
        filters.lifecycle !== "disabled" &&
        excludedStateCategory.enabled &&
        errorMatches &&
        runMatches) ||
      (Boolean(filters.dueState) &&
        excludedStateCategory.enabled &&
        errorMatches &&
        runMatches)
    )
      return "state-category";
  }
  // 🗓️ 曜日・日とその除外の重なり、記録なしとの矛盾。
  const weekdayPairs: Array<[string, string]> = [
    [filters.createdWeekday, filters.excludeCreatedWeekday],
    [filters.updatedWeekday, filters.excludeUpdatedWeekday],
    [filters.lastRunWeekday, filters.excludeLastRunWeekday],
    [filters.nextWeekday, filters.excludeNextWeekday],
  ];
  if (weekdayPairs.some(([value, excluded]) => value && value === excluded))
    return "weekday";
  if (
    filters.runPresence === "without" &&
    (filters.lastRunWeekday || filters.excludeLastRunWeekday)
  )
    return "weekday";
  const dayPairs: Array<[string, string, string]> = [
    [filters.createdDay, filters.excludeCreatedDay, filters.createdMonth],
    [filters.updatedDay, filters.excludeUpdatedDay, filters.updatedMonth],
    [filters.lastRunDay, filters.excludeLastRunDay, filters.lastRunMonth],
    [filters.nextDay, filters.excludeNextDay, filters.nextMonth],
  ];
  const dayExists = (month: string, day: string) => {
    if (!month || !day) return true;
    const monthNumber = Number(month.slice(5, 7));
    const maxDay =
      monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
    return Number(day) <= maxDay;
  };
  if (
    dayPairs.some(
      ([value, excluded, month]) =>
        (value && value === excluded) || !dayExists(month, value),
    )
  )
    return "day";
  if (
    filters.runPresence === "without" &&
    (filters.lastRunDay || filters.excludeLastRunDay)
  )
    return "day";
  // 🔤 合計・最長項目と個別文字数範囲の矛盾。
  const lengthMins = [
    filters.minNameLength,
    filters.minMessageLength,
    filters.minErrorLength,
    filters.minIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const lengthMaxes = [
    filters.maxNameLength,
    filters.maxMessageLength,
    filters.maxErrorLength,
    filters.maxIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const sumMins = lengthMins.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );
  if (
    (filters.maxTotalLength && sumMins > Number(filters.maxTotalLength)) ||
    (filters.minTotalLength &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minTotalLength) >
        lengthMaxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (filters.minTotalLength &&
      filters.maxLongestLength &&
      Number(filters.minTotalLength) > Number(filters.maxLongestLength) * 4)
  )
    return "totalLength";
  if (
    (filters.maxLongestLength &&
      lengthMins.some(
        (value) =>
          value !== undefined && value > Number(filters.maxLongestLength),
      )) ||
    (filters.minLongestLength &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minLongestLength) >
        Math.max(...lengthMaxes.map((value) => value ?? 0))) ||
    (filters.minLongestLength &&
      filters.maxTotalLength &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength))
  )
    return "longestLength";
  // 🧩 詳細区分と他の条件の矛盾を送信前に知らせる。
  const parseDetailCategory = (value: string) =>
    value
      ? {
          enabled: value.startsWith("enabled"),
          withError: value.includes("-error-") && !value.includes("no-error"),
          hasRun: value.includes("-run-") && !value.includes("no-run"),
          edited: value.endsWith("-edited"),
        }
      : undefined;
  const detailCategory = parseDetailCategory(filters.detailCategory);
  if (detailCategory) {
    const category = `${detailCategory.enabled ? "enabled" : "disabled"}-${detailCategory.withError ? "error" : "no-error"}`;
    const stateCategory = `${category}-${detailCategory.hasRun ? "run" : "no-run"}`;
    if (
      filters.detailCategory === filters.excludeDetailCategory ||
      (filters.enabled &&
        filters.enabled !== String(detailCategory.enabled)) ||
      (filters.errorPresence &&
        filters.errorPresence !==
          (detailCategory.withError ? "with" : "without")) ||
      (filters.runPresence &&
        filters.runPresence !== (detailCategory.hasRun ? "with" : "without")) ||
      (filters.editedPresence &&
        filters.editedPresence !== (detailCategory.edited ? "with" : "without")) ||
      (detailCategory.enabled
        ? filters.lifecycle === "disabled"
        : Boolean(filters.lifecycle) && filters.lifecycle !== "disabled") ||
      (!detailCategory.enabled && Boolean(filters.dueState)) ||
      (filters.category && filters.category !== category) ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      (!detailCategory.hasRun &&
        Boolean(filters.lastStatus) &&
        filters.lastStatus !== "none") ||
      (detailCategory.hasRun && filters.lastStatus === "none") ||
      (!detailCategory.withError && Number(filters.minErrorLength) > 0) ||
      (detailCategory.withError && filters.maxErrorLength === "0")
    )
      return "detail-category";
  }
  const excludedDetailCategory = parseDetailCategory(
    filters.excludeDetailCategory,
  );
  if (excludedDetailCategory) {
    const category = `${excludedDetailCategory.enabled ? "enabled" : "disabled"}-${excludedDetailCategory.withError ? "error" : "no-error"}`;
    const stateCategory = `${category}-${excludedDetailCategory.hasRun ? "run" : "no-run"}`;
    const errorMatches =
      filters.errorPresence ===
      (excludedDetailCategory.withError ? "with" : "without");
    const runMatches =
      filters.runPresence ===
      (excludedDetailCategory.hasRun ? "with" : "without");
    const editedMatches =
      filters.editedPresence ===
      (excludedDetailCategory.edited ? "with" : "without");
    if (
      (filters.stateCategory === stateCategory && editedMatches) ||
      (filters.category === category && runMatches && editedMatches) ||
      (filters.enabled === String(excludedDetailCategory.enabled) &&
        errorMatches &&
        runMatches &&
        editedMatches) ||
      (filters.lifecycle === "disabled" &&
        !excludedDetailCategory.enabled &&
        errorMatches &&
        runMatches &&
        editedMatches) ||
      (Boolean(filters.lifecycle) &&
        filters.lifecycle !== "disabled" &&
        excludedDetailCategory.enabled &&
        errorMatches &&
        runMatches &&
        editedMatches) ||
      (Boolean(filters.dueState) &&
        excludedDetailCategory.enabled &&
        errorMatches &&
        runMatches &&
        editedMatches)
    )
      return "detail-category";
  }
  // 🕐 時とその除外の重なり、記録なしとの矛盾。
  const hourPairs: Array<[string, string]> = [
    [filters.createdHour, filters.excludeCreatedHour],
    [filters.updatedHour, filters.excludeUpdatedHour],
    [filters.lastRunHour, filters.excludeLastRunHour],
    [filters.nextHour, filters.excludeNextHour],
  ];
  if (hourPairs.some(([value, excluded]) => value && value === excluded))
    return "hour";
  if (
    filters.runPresence === "without" &&
    (filters.lastRunHour || filters.excludeLastRunHour)
  )
    return "hour";
  // 🔤 合計（レシピ ID 含む）・最短項目と個別・合計・最長の矛盾。
  const combinedMins = [
    filters.minNameLength,
    filters.minMessageLength,
    filters.minErrorLength,
    filters.minIdLength,
    filters.minRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const combinedMaxes = [
    filters.maxNameLength,
    filters.maxMessageLength,
    filters.maxErrorLength,
    filters.maxIdLength,
    filters.maxRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const shortestMins = [
    filters.minNameLength,
    filters.minMessageLength,
    filters.minIdLength,
    filters.minRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const shortestMaxes = [
    filters.maxNameLength,
    filters.maxMessageLength,
    filters.maxIdLength,
    filters.maxRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  if (
    (filters.maxCombinedLength &&
      combinedMins.reduce<number>((sum, value) => sum + (value ?? 0), 0) >
        Number(filters.maxCombinedLength)) ||
    (filters.minCombinedLength &&
      combinedMaxes.every((value) => value !== undefined) &&
      Number(filters.minCombinedLength) >
        combinedMaxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (filters.minCombinedLength &&
      filters.maxTotalLength &&
      filters.maxRecipeIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxTotalLength) + Number(filters.maxRecipeIdLength)) ||
    (filters.maxCombinedLength &&
      filters.minTotalLength &&
      filters.minRecipeIdLength &&
      Number(filters.minTotalLength) + Number(filters.minRecipeIdLength) >
        Number(filters.maxCombinedLength)) ||
    (filters.minCombinedLength &&
      filters.maxLongestLength &&
      filters.maxRecipeIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxLongestLength) * 4 +
          Number(filters.maxRecipeIdLength)) ||
    (filters.minCombinedLength &&
      filters.maxShortestLength &&
      filters.maxErrorLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxShortestLength) * 4 + Number(filters.maxErrorLength))
  )
    return "combinedLength";
  if (
    (filters.maxShortestLength &&
      shortestMins.some(
        (value) =>
          value !== undefined && value > Number(filters.maxShortestLength),
      )) ||
    (filters.minShortestLength &&
      shortestMaxes.every((value) => value !== undefined) &&
      Number(filters.minShortestLength) >
        Math.min(...shortestMaxes.map((value) => value ?? 0))) ||
    (filters.minShortestLength &&
      filters.maxLongestLength &&
      Number(filters.minShortestLength) > Number(filters.maxLongestLength)) ||
    (filters.minShortestLength &&
      filters.maxTotalLength &&
      Number(filters.minShortestLength) * 3 > Number(filters.maxTotalLength))
  )
    return "shortestLength";
  // 🧩 拡張区分と詳細区分・有効状態・エラー・最終実行記録・変更記録・
  // 複合区分・状態区分・詳細状態区分・期限状態・最終結果・
  // エラー文字数・入力の空白の矛盾。
  if (filters.extendedCategory) {
    const spaced = filters.extendedCategory.endsWith("-spaced");
    const detailValue = filters.extendedCategory.replace(
      /-(spaced|compact)$/,
      "",
    );
    const parsed = parseDetailCategory(detailValue);
    const category = parsed
      ? `${parsed.enabled ? "enabled" : "disabled"}-${parsed.withError ? "error" : "no-error"}`
      : "";
    const stateCategory = parsed
      ? `${category}-${parsed.hasRun ? "run" : "no-run"}`
      : "";
    if (
      !parsed ||
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detailValue) ||
      filters.excludeDetailCategory === detailValue ||
      (filters.enabled && filters.enabled !== String(parsed.enabled)) ||
      (filters.errorPresence &&
        filters.errorPresence !== (parsed.withError ? "with" : "without")) ||
      (filters.runPresence &&
        filters.runPresence !== (parsed.hasRun ? "with" : "without")) ||
      (filters.editedPresence &&
        filters.editedPresence !== (parsed.edited ? "with" : "without")) ||
      (parsed.enabled
        ? filters.lifecycle === "disabled"
        : Boolean(filters.lifecycle) && filters.lifecycle !== "disabled") ||
      (!parsed.enabled && Boolean(filters.dueState)) ||
      (filters.category && filters.category !== category) ||
      filters.excludeCategory === category ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      filters.excludeStateCategory === stateCategory ||
      (!parsed.hasRun &&
        Boolean(filters.lastStatus) &&
        filters.lastStatus !== "none") ||
      (parsed.hasRun && filters.lastStatus === "none") ||
      (!parsed.withError && Number(filters.minErrorLength) > 0) ||
      (parsed.withError && filters.maxErrorLength === "0") ||
      (spaced &&
        filters.maxMessageLength &&
        Number(filters.maxMessageLength) < 2)
    )
      return "extended-category";
  }
  // 🧩 詳細区分が決まり入力が最大 1 文字なら compact に固定される。
  if (
    filters.excludeExtendedCategory &&
    filters.excludeExtendedCategory.endsWith("-compact") &&
    filters.maxMessageLength &&
    Number(filters.maxMessageLength) <= 1
  ) {
    const editedPart = filters.editedPresence
      ? filters.editedPresence === "with"
        ? "edited"
        : "unedited"
      : "";
    const determinedDetail =
      filters.detailCategory ||
      (filters.stateCategory && editedPart
        ? `${filters.stateCategory}-${editedPart}`
        : filters.category && filters.runPresence && editedPart
          ? `${filters.category}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
          : filters.enabled &&
              filters.errorPresence &&
              filters.runPresence &&
              editedPart
            ? `${filters.enabled === "true" ? "enabled" : "disabled"}-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
            : filters.lifecycle === "disabled" &&
                filters.errorPresence &&
                filters.runPresence &&
                editedPart
              ? `disabled-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
              : (filters.lifecycle || filters.dueState) &&
                  filters.errorPresence &&
                  filters.runPresence &&
                  editedPart
                ? `enabled-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
                : "");
    if (
      determinedDetail &&
      `${determinedDetail}-compact` === filters.excludeExtendedCategory
    )
      return "extended-category";
  }
  if (
    filters.createdMinute &&
    filters.createdMinute === filters.excludeCreatedMinute
  )
    return "created-minute";
  if (
    filters.updatedMinute &&
    filters.updatedMinute === filters.excludeUpdatedMinute
  )
    return "updated-minute";
  if (
    (filters.lastRunMinute &&
      filters.lastRunMinute === filters.excludeLastRunMinute) ||
    (filters.runPresence === "without" &&
      (filters.lastRunMinute || filters.excludeLastRunMinute))
  )
    return "last-run-minute";
  if (filters.nextMinute && filters.nextMinute === filters.excludeNextMinute)
    return "next-minute";
  // 🔤 文字数差と個別・合計（レシピ ID 含む）・最長・最短項目の矛盾。
  const spreadMins = [
    filters.minNameLength,
    filters.minMessageLength,
    filters.minIdLength,
    filters.minRecipeIdLength,
  ];
  const spreadMaxes = [
    filters.maxNameLength,
    filters.maxMessageLength,
    filters.maxIdLength,
    filters.maxRecipeIdLength,
  ];
  if (
    (filters.minLengthSpread &&
      filters.maxLengthSpread &&
      Number(filters.minLengthSpread) > Number(filters.maxLengthSpread)) ||
    (filters.minLengthSpread &&
      filters.maxCombinedLength &&
      Number(filters.minLengthSpread) > Number(filters.maxCombinedLength)) ||
    (filters.minLengthSpread &&
      filters.maxCombinedLength &&
      filters.minShortestLength &&
      Number(filters.minLengthSpread) +
        Number(filters.minShortestLength) * 4 >
        Number(filters.maxCombinedLength)) ||
    (filters.minLengthSpread &&
      filters.maxLongestLength &&
      Number(filters.minLengthSpread) > Number(filters.maxLongestLength)) ||
    (filters.minLengthSpread &&
      spreadMaxes.every(Boolean) &&
      Number(filters.minLengthSpread) >
        Math.max(...spreadMaxes.map(Number))) ||
    (filters.maxLengthSpread &&
      filters.minCombinedLength &&
      filters.maxErrorLength &&
      filters.maxShortestLength &&
      Number(filters.maxLengthSpread) <
        Math.ceil(
          (Number(filters.minCombinedLength) -
            Number(filters.maxErrorLength)) /
            4,
        ) -
          Number(filters.maxShortestLength)) ||
    (filters.maxLengthSpread &&
      spreadMins.some(
        (min, index) =>
          min &&
          spreadMaxes.every((value, other) => other === index || value) &&
          Number(min) -
            Math.max(
              ...spreadMaxes
                .filter((_, other) => other !== index)
                .map(Number),
            ) >
            Number(filters.maxLengthSpread),
      ))
  )
    return "length-spread";
  // 🧩 全区分と拡張区分・詳細区分・有効状態・エラー・最終実行記録・変更記録・
  // 複合区分・状態区分・詳細状態区分・期限状態・最終結果・
  // エラー文字数・入力／名前の空白・入力の単語数の矛盾。
  if (filters.fullCategory) {
    const nameSpaced = filters.fullCategory.endsWith("-name-spaced");
    const extendedValue = filters.fullCategory.replace(
      /-name-(spaced|compact)$/,
      "",
    );
    const spaced = extendedValue.endsWith("-spaced");
    const detailValue = extendedValue.replace(/-(spaced|compact)$/, "");
    const parsed = parseDetailCategory(detailValue);
    const category = parsed
      ? `${parsed.enabled ? "enabled" : "disabled"}-${parsed.withError ? "error" : "no-error"}`
      : "";
    const stateCategory = parsed
      ? `${category}-${parsed.hasRun ? "run" : "no-run"}`
      : "";
    if (
      !parsed ||
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory &&
        filters.extendedCategory !== extendedValue) ||
      filters.excludeExtendedCategory === extendedValue ||
      (filters.detailCategory && filters.detailCategory !== detailValue) ||
      filters.excludeDetailCategory === detailValue ||
      (filters.enabled && filters.enabled !== String(parsed.enabled)) ||
      (filters.errorPresence &&
        filters.errorPresence !== (parsed.withError ? "with" : "without")) ||
      (filters.runPresence &&
        filters.runPresence !== (parsed.hasRun ? "with" : "without")) ||
      (filters.editedPresence &&
        filters.editedPresence !== (parsed.edited ? "with" : "without")) ||
      (parsed.enabled
        ? filters.lifecycle === "disabled"
        : Boolean(filters.lifecycle) && filters.lifecycle !== "disabled") ||
      (!parsed.enabled && Boolean(filters.dueState)) ||
      (filters.category && filters.category !== category) ||
      filters.excludeCategory === category ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      filters.excludeStateCategory === stateCategory ||
      (!parsed.hasRun &&
        Boolean(filters.lastStatus) &&
        filters.lastStatus !== "none") ||
      (parsed.hasRun && filters.lastStatus === "none") ||
      (!parsed.withError && Number(filters.minErrorLength) > 0) ||
      (parsed.withError && filters.maxErrorLength === "0") ||
      (spaced &&
        filters.maxMessageLength &&
        Number(filters.maxMessageLength) < 2) ||
      (spaced && filters.maxMessageWords === "0") ||
      (!spaced &&
        filters.minMessageWords &&
        Number(filters.minMessageWords) >= 2) ||
      (nameSpaced &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2)
    )
      return "full-category";
  }
  // 🧩 拡張区分と名前形状で除外全区分に固定される場合も矛盾とする。
  if (
    filters.excludeFullCategory &&
    filters.excludeFullCategory.endsWith("-name-compact") &&
    filters.maxNameLength &&
    Number(filters.maxNameLength) <= 1
  ) {
    const excludedExtended = filters.excludeFullCategory.replace(
      /-name-(spaced|compact)$/,
      "",
    );
    const editedPart = filters.editedPresence
      ? filters.editedPresence === "with"
        ? "edited"
        : "unedited"
      : "";
    const determinedDetail =
      filters.detailCategory ||
      (filters.stateCategory && editedPart
        ? `${filters.stateCategory}-${editedPart}`
        : filters.category && filters.runPresence && editedPart
          ? `${filters.category}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
          : filters.enabled &&
              filters.errorPresence &&
              filters.runPresence &&
              editedPart
            ? `${filters.enabled === "true" ? "enabled" : "disabled"}-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
            : filters.lifecycle === "disabled" &&
                filters.errorPresence &&
                filters.runPresence &&
                editedPart
              ? `disabled-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
              : (filters.lifecycle || filters.dueState) &&
                  filters.errorPresence &&
                  filters.runPresence &&
                  editedPart
                ? `enabled-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.runPresence === "with" ? "run" : "no-run"}-${editedPart}`
                : "");
    const determinedExtended =
      filters.extendedCategory ||
      (determinedDetail &&
      filters.maxMessageLength &&
      Number(filters.maxMessageLength) <= 1
        ? `${determinedDetail}-compact`
        : determinedDetail &&
            filters.minMessageWords &&
            Number(filters.minMessageWords) >= 2
          ? `${determinedDetail}-spaced`
          : "");
    if (determinedExtended && determinedExtended === excludedExtended)
      return "full-category";
  }
  if (
    filters.createdSecond &&
    filters.createdSecond === filters.excludeCreatedSecond
  )
    return "created-second";
  if (
    filters.updatedSecond &&
    filters.updatedSecond === filters.excludeUpdatedSecond
  )
    return "updated-second";
  if (
    (filters.lastRunSecond &&
      filters.lastRunSecond === filters.excludeLastRunSecond) ||
    (filters.runPresence === "without" &&
      (filters.lastRunSecond || filters.excludeLastRunSecond))
  )
    return "last-run-second";
  if (filters.nextSecond && filters.nextSecond === filters.excludeNextSecond)
    return "next-second";
  // 🔤 中央値項目と個別・合計（レシピ ID 含む）・最短・文字数差の矛盾。
  const medianMins = [
    filters.minNameLength,
    filters.minMessageLength,
    filters.minIdLength,
  ]
    .filter(Boolean)
    .map(Number);
  const medianMaxes = [
    filters.maxNameLength,
    filters.maxMessageLength,
    filters.maxIdLength,
  ]
    .filter(Boolean)
    .map(Number);
  if (
    (filters.minMedianLength &&
      filters.maxMedianLength &&
      Number(filters.minMedianLength) > Number(filters.maxMedianLength)) ||
    (filters.minMedianLength &&
      medianMaxes.length === 3 &&
      Number(filters.minMedianLength) >
        [...medianMaxes].sort((a, b) => a - b)[1]) ||
    (filters.maxMedianLength &&
      medianMins.length === 3 &&
      Number(filters.maxMedianLength) <
        [...medianMins].sort((a, b) => a - b)[1]) ||
    (filters.minMedianLength &&
      filters.maxCombinedLength &&
      Number(filters.minMedianLength) > Number(filters.maxCombinedLength)) ||
    (filters.maxMedianLength &&
      filters.minShortestLength &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread))
  )
    return "median-length";
  // 🔤 入力の単語数と入力文字数・入力の空白の矛盾。
  if (
    (filters.minMessageWords &&
      filters.maxMessageWords &&
      Number(filters.minMessageWords) > Number(filters.maxMessageWords)) ||
    (filters.minMessageWords &&
      Number(filters.minMessageWords) >= 1 &&
      filters.maxMessageLength &&
      Number(filters.maxMessageLength) <
        2 * Number(filters.minMessageWords) - 1) ||
    (filters.minMessageWords &&
      Number(filters.minMessageWords) >= 2 &&
      (filters.extendedCategory.endsWith("-compact") ||
        filters.fullCategory.includes("-compact-name-"))) ||
    (filters.maxMessageWords === "0" &&
      (filters.extendedCategory.endsWith("-spaced") ||
        filters.fullCategory.includes("-spaced-name-")))
  )
    return "message-words";
  const rangeReversed = (min: string, max: string) =>
    Boolean(min) &&
    Boolean(max) &&
    Number.isFinite(Number(min)) &&
    Number.isFinite(Number(max)) &&
    Number(min) > Number(max);
  if (rangeReversed(filters.minNameLength, filters.maxNameLength))
    return "nameLength";
  if (rangeReversed(filters.minMessageLength, filters.maxMessageLength))
    return "messageLength";
  if (rangeReversed(filters.minErrorLength, filters.maxErrorLength))
    return "errorLength";
  if (rangeReversed(filters.minIdLength, filters.maxIdLength))
    return "idLength";
  if (rangeReversed(filters.minTotalLength, filters.maxTotalLength))
    return "totalLength";
  if (rangeReversed(filters.minLongestLength, filters.maxLongestLength))
    return "longestLength";
  if (rangeReversed(filters.minRecipeIdLength, filters.maxRecipeIdLength))
    return "recipeIdLength";
  if (rangeReversed(filters.minCombinedLength, filters.maxCombinedLength))
    return "combinedLength";
  if (rangeReversed(filters.minShortestLength, filters.maxShortestLength))
    return "shortestLength";
  const min = Number(filters.minInterval);
  const max = Number(filters.maxInterval);
  if (
    filters.minInterval &&
    filters.maxInterval &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "interval";
  return null;
}

// 📤 スケジュール一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function scheduleListParams(
  filters: ScheduleListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.enabled) params.set("enabled", filters.enabled);
  if (filters.lastStatus) params.set("lastStatus", filters.lastStatus);
  if (filters.excludeLastStatus)
    params.set("excludeLastStatus", filters.excludeLastStatus);
  if (filters.errorPresence)
    params.set("hasError", filters.errorPresence === "with" ? "true" : "false");
  if (filters.dueState) params.set("dueState", filters.dueState);
  if (filters.excludeDueState)
    params.set("excludeDueState", filters.excludeDueState);
  if (filters.intervalBand) params.set("intervalBand", filters.intervalBand);
  if (filters.excludeIntervalBand)
    params.set("excludeIntervalBand", filters.excludeIntervalBand);
  if (filters.runPresence)
    params.set("hasLastRun", filters.runPresence === "with" ? "true" : "false");
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.minMessageLength)
    params.set("minMessageLength", filters.minMessageLength);
  if (filters.maxMessageLength)
    params.set("maxMessageLength", filters.maxMessageLength);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.updatedYear) params.set("updatedYear", filters.updatedYear);
  if (filters.excludeUpdatedYear)
    params.set("excludeUpdatedYear", filters.excludeUpdatedYear);
  if (filters.lastRunYear) params.set("lastRunYear", filters.lastRunYear);
  if (filters.excludeLastRunYear)
    params.set("excludeLastRunYear", filters.excludeLastRunYear);
  if (filters.editedPresence)
    params.set("edited", filters.editedPresence === "with" ? "true" : "false");
  if (filters.minErrorLength)
    params.set("minErrorLength", filters.minErrorLength);
  if (filters.maxErrorLength)
    params.set("maxErrorLength", filters.maxErrorLength);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.updatedMonth) params.set("updatedMonth", filters.updatedMonth);
  if (filters.excludeUpdatedMonth)
    params.set("excludeUpdatedMonth", filters.excludeUpdatedMonth);
  if (filters.lastRunMonth) params.set("lastRunMonth", filters.lastRunMonth);
  if (filters.excludeLastRunMonth)
    params.set("excludeLastRunMonth", filters.excludeLastRunMonth);
  if (filters.nextMonth) params.set("nextMonth", filters.nextMonth);
  if (filters.excludeNextMonth)
    params.set("excludeNextMonth", filters.excludeNextMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.stateCategory) params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory) params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.createdWeekday) params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday) params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.updatedWeekday) params.set("updatedWeekday", filters.updatedWeekday);
  if (filters.excludeUpdatedWeekday) params.set("excludeUpdatedWeekday", filters.excludeUpdatedWeekday);
  if (filters.lastRunWeekday) params.set("lastRunWeekday", filters.lastRunWeekday);
  if (filters.excludeLastRunWeekday) params.set("excludeLastRunWeekday", filters.excludeLastRunWeekday);
  if (filters.nextWeekday) params.set("nextWeekday", filters.nextWeekday);
  if (filters.excludeNextWeekday) params.set("excludeNextWeekday", filters.excludeNextWeekday);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay) params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.updatedDay) params.set("updatedDay", filters.updatedDay);
  if (filters.excludeUpdatedDay) params.set("excludeUpdatedDay", filters.excludeUpdatedDay);
  if (filters.lastRunDay) params.set("lastRunDay", filters.lastRunDay);
  if (filters.excludeLastRunDay) params.set("excludeLastRunDay", filters.excludeLastRunDay);
  if (filters.nextDay) params.set("nextDay", filters.nextDay);
  if (filters.excludeNextDay) params.set("excludeNextDay", filters.excludeNextDay);
  if (filters.minTotalLength) params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength) params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength) params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength) params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minRecipeIdLength) params.set("minRecipeIdLength", filters.minRecipeIdLength);
  if (filters.maxRecipeIdLength) params.set("maxRecipeIdLength", filters.maxRecipeIdLength);
  if (filters.detailCategory) params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory) params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour) params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.updatedHour) params.set("updatedHour", filters.updatedHour);
  if (filters.excludeUpdatedHour) params.set("excludeUpdatedHour", filters.excludeUpdatedHour);
  if (filters.lastRunHour) params.set("lastRunHour", filters.lastRunHour);
  if (filters.excludeLastRunHour) params.set("excludeLastRunHour", filters.excludeLastRunHour);
  if (filters.nextHour) params.set("nextHour", filters.nextHour);
  if (filters.excludeNextHour) params.set("excludeNextHour", filters.excludeNextHour);
  if (filters.minCombinedLength) params.set("minCombinedLength", filters.minCombinedLength);
  if (filters.maxCombinedLength) params.set("maxCombinedLength", filters.maxCombinedLength);
  if (filters.minShortestLength) params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength) params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.extendedCategory) params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory) params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute) params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.updatedMinute) params.set("updatedMinute", filters.updatedMinute);
  if (filters.excludeUpdatedMinute) params.set("excludeUpdatedMinute", filters.excludeUpdatedMinute);
  if (filters.lastRunMinute) params.set("lastRunMinute", filters.lastRunMinute);
  if (filters.excludeLastRunMinute) params.set("excludeLastRunMinute", filters.excludeLastRunMinute);
  if (filters.nextMinute) params.set("nextMinute", filters.nextMinute);
  if (filters.excludeNextMinute) params.set("excludeNextMinute", filters.excludeNextMinute);
  if (filters.minLengthSpread) params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread) params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory) params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond) params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.updatedSecond) params.set("updatedSecond", filters.updatedSecond);
  if (filters.excludeUpdatedSecond) params.set("excludeUpdatedSecond", filters.excludeUpdatedSecond);
  if (filters.lastRunSecond) params.set("lastRunSecond", filters.lastRunSecond);
  if (filters.excludeLastRunSecond) params.set("excludeLastRunSecond", filters.excludeLastRunSecond);
  if (filters.nextSecond) params.set("nextSecond", filters.nextSecond);
  if (filters.excludeNextSecond) params.set("excludeNextSecond", filters.excludeNextSecond);
  if (filters.minMedianLength) params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength) params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minMessageWords) params.set("minMessageWords", filters.minMessageWords);
  if (filters.maxMessageWords) params.set("maxMessageWords", filters.maxMessageWords);
  if (filters.sort !== "registered") params.set("sort", filters.sort);
  if (filters.minInterval)
    params.set("minIntervalMinutes", filters.minInterval);
  if (filters.maxInterval)
    params.set("maxIntervalMinutes", filters.maxInterval);
  if (filters.from)
    params.set("nextFrom", new Date(`${filters.from}T00:00:00`).toISOString());
  if (filters.to)
    params.set("nextTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
