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
