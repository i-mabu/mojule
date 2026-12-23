// 📋 ジョブ一覧の絞り込み条件
// 画面の入力をジョブ一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface JobListFilters {
  query: string;
  // 🔎 キーワードの対象（all / id / message / recipe / status / error / actor / progress）。
  match: string;
  status: string;
  // 🚫 除外状態（この状態を除く）。
  excludeStatus: string;
  errorCode: string;
  // ⚠️ エラーの有無（"" / with / without）。
  errorPresence: string;
  actorKind: string;
  // 📖 レシピ ID の完全一致。
  recipeId: string;
  // ⏱️ 所要時間の範囲（秒）。空欄は制限なし。
  minDurationSeconds: string;
  maxDurationSeconds: string;
  sort: string;
  from: string;
  to: string;
}

export type JobListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyJobListFilters: JobListFilters = {
  query: "",
  match: "all",
  status: "",
  excludeStatus: "",
  errorCode: "",
  errorPresence: "",
  actorKind: "",
  recipeId: "",
  minDurationSeconds: "",
  maxDurationSeconds: "",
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
    filters.match === "all" ? "" : filters.match,
    filters.status,
    filters.excludeStatus,
    filters.errorCode,
    filters.errorPresence,
    filters.actorKind,
    filters.recipeId,
    filters.minDurationSeconds || filters.maxDurationSeconds,
    filters.sort === "created-desc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function jobListFilterError(
  filters: JobListFilters,
): "period" | "status" | "duration" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.status && filters.status === filters.excludeStatus)
    return "status";
  const min = Number(filters.minDurationSeconds);
  const max = Number(filters.maxDurationSeconds);
  if (
    filters.minDurationSeconds &&
    filters.maxDurationSeconds &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "duration";
  return null;
}

// 📤 ジョブ一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function jobListParams(
  filters: JobListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus) params.set("excludeStatus", filters.excludeStatus);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.errorPresence)
    params.set("hasError", filters.errorPresence === "with" ? "true" : "false");
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.recipeId) params.set("recipeId", filters.recipeId);
  // ⏱️ 画面は秒、API はミリ秒で受ける。
  if (filters.minDurationSeconds)
    params.set(
      "minDurationMs",
      String(Math.round(Number(filters.minDurationSeconds) * 1000)),
    );
  if (filters.maxDurationSeconds)
    params.set(
      "maxDurationMs",
      String(Math.round(Number(filters.maxDurationSeconds) * 1000)),
    );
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
