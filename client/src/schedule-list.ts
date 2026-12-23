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
    filters.sort === "registered" ? "" : filters.sort,
    filters.minInterval || filters.maxInterval,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function scheduleListFilterError(
  filters: ScheduleListFilters,
): "period" | "interval" | "status" | "due" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.lastStatus && filters.lastStatus === filters.excludeLastStatus)
    return "status";
  if (filters.dueState && filters.enabled === "false") return "due";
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
