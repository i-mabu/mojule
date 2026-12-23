// 📋 スケジュール一覧の絞り込み条件
// 画面の入力をスケジュール一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface ScheduleListFilters {
  query: string;
  enabled: string;
  lastStatus: string;
  sort: string;
  minInterval: string;
  maxInterval: string;
  from: string;
  to: string;
}

export type ScheduleListPeriod = "all" | "today" | "next7" | "next30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyScheduleListFilters: ScheduleListFilters = {
  query: "",
  enabled: "",
  lastStatus: "",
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
    filters.enabled,
    filters.lastStatus,
    filters.sort === "registered" ? "" : filters.sort,
    filters.minInterval || filters.maxInterval,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function scheduleListFilterError(
  filters: ScheduleListFilters,
): "period" | "interval" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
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
// 空欄と既定の並び順は送らない。
export function scheduleListParams(
  filters: ScheduleListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.enabled) params.set("enabled", filters.enabled);
  if (filters.lastStatus) params.set("lastStatus", filters.lastStatus);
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
