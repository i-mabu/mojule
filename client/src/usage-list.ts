// 📊 利用状況の集計の絞り込み条件
// 画面の入力を利用状況 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface UsageListFilters {
  query: string;
  match: string;
  actorKind: string;
  excludeActorKind: string;
  source: string;
  errorCode: string;
  moduleId: string;
  minTotal: string;
  maxTotal: string;
  status: string;
  mode: string;
  recipeId: string;
  sort: string;
  from: string;
  to: string;
}

export type UsageListPeriod = "all" | "today" | "past7" | "past30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyUsageListFilters: UsageListFilters = {
  query: "",
  match: "all",
  actorKind: "",
  excludeActorKind: "",
  source: "",
  errorCode: "",
  moduleId: "",
  minTotal: "",
  maxTotal: "",
  status: "",
  mode: "",
  recipeId: "",
  sort: "total-desc",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const usageListPageSize = 8;

function dateTimeInputValue(date: Date, endOfDay: boolean): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${endOfDay ? "23:59" : "00:00"}`;
}

// 🗓️ よく使う集計期間を日時欄へ入れる。終了日は常に今日にする。
export function usageListPeriodRange(
  period: UsageListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "past7" ? 6 : 29;
  const from = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days,
  );
  return {
    from: dateTimeInputValue(from, false),
    to: dateTimeInputValue(now, true),
  };
}

// 🔎 有効な条件の数。期間はまとめて 1 件と数える。
export function activeUsageListFilterCount(
  filters: UsageListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.actorKind,
    filters.excludeActorKind,
    filters.source,
    filters.errorCode,
    filters.moduleId.trim(),
    filters.minTotal || filters.maxTotal,
    filters.status,
    filters.mode,
    filters.recipeId.trim(),
    filters.sort === "total-desc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転・重なりだけを知らせる。
export function usageListFilterError(
  filters: UsageListFilters,
): "period" | "actorKind" | "total" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (
    filters.actorKind &&
    filters.actorKind === filters.excludeActorKind
  )
    return "actorKind";
  if (
    filters.minTotal &&
    filters.maxTotal &&
    Number(filters.minTotal) > Number(filters.maxTotal)
  )
    return "total";
  return null;
}

// 📤 利用状況 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。
export function usageListParams(
  filters: UsageListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.excludeActorKind)
    params.set("excludeActorKind", filters.excludeActorKind);
  if (filters.source) params.set("source", filters.source);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.moduleId.trim())
    params.set("moduleId", filters.moduleId.trim());
  if (filters.minTotal) params.set("minTotal", filters.minTotal);
  if (filters.maxTotal) params.set("maxTotal", filters.maxTotal);
  if (filters.status) params.set("status", filters.status);
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.recipeId.trim())
    params.set("recipeId", filters.recipeId.trim());
  if (filters.sort !== "total-desc") params.set("sort", filters.sort);
  if (filters.from) params.set("from", new Date(filters.from).toISOString());
  if (filters.to) params.set("to", new Date(filters.to).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
