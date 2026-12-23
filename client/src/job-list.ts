// 📋 ジョブ一覧の絞り込み条件
// 画面の入力をジョブ一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface JobListFilters {
  query: string;
  status: string;
  errorCode: string;
  actorKind: string;
  sort: string;
  from: string;
  to: string;
}

export type JobListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyJobListFilters: JobListFilters = {
  query: "",
  status: "",
  errorCode: "",
  actorKind: "",
  sort: "created-desc",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const jobListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う投入期間を日付欄へ入れる。終了日は常に今日にする。
export function jobListPeriodRange(
  period: JobListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeJobListFilterCount(filters: JobListFilters): number {
  return [
    filters.query.trim(),
    filters.status,
    filters.errorCode,
    filters.actorKind,
    filters.sort === "created-desc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function jobListFilterError(
  filters: JobListFilters,
): "period" | null {
  return filters.from && filters.to && filters.from > filters.to
    ? "period"
    : null;
}

// 📤 ジョブ一覧 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。
export function jobListParams(
  filters: JobListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.sort !== "created-desc") params.set("sort", filters.sort);
  if (filters.from)
    params.set(
      "createdFrom",
      new Date(`${filters.from}T00:00:00`).toISOString(),
    );
  if (filters.to)
    params.set("createdTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
