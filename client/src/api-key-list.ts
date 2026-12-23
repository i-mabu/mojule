// 🔑 APIキー一覧の絞り込み条件
// 画面の入力を APIキー一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。秘密値は扱わない。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface ApiKeyListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / prefix / id / scope）。
  match: string;
  scope: string;
  // 🚫 除外スコープ（このスコープを持つキーを除く）。
  excludeScope: string;
  status: string;
  rateLimit: string;
  // ⏱️ レート制限の値の範囲（空欄は指定なし）。
  minRateLimit: string;
  maxRateLimit: string;
  // 🕒 最終利用の有無（used / unused、空欄はすべて）。
  usage: string;
  sort: string;
  from: string;
  to: string;
  // 🕒 最終利用期間の開始・終了日。
  lastUsedFrom: string;
  lastUsedTo: string;
}

export type ApiKeyListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyApiKeyListFilters: ApiKeyListFilters = {
  query: "",
  match: "all",
  scope: "",
  excludeScope: "",
  status: "",
  rateLimit: "",
  minRateLimit: "",
  maxRateLimit: "",
  usage: "",
  sort: "created-asc",
  from: "",
  to: "",
  lastUsedFrom: "",
  lastUsedTo: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const apiKeyListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う発行期間を日付欄へ入れる。終了日は常に今日にする。
export function apiKeyListPeriodRange(
  period: ApiKeyListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間と範囲はまとめて 1 件と数える。
export function activeApiKeyListFilterCount(
  filters: ApiKeyListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.scope,
    filters.excludeScope,
    filters.status,
    filters.rateLimit,
    filters.minRateLimit || filters.maxRateLimit,
    filters.usage,
    filters.sort === "created-asc" ? "" : filters.sort,
    filters.from || filters.to,
    filters.lastUsedFrom || filters.lastUsedTo,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function apiKeyListFilterError(
  filters: ApiKeyListFilters,
): "period" | "scope" | "rateLimit" | "lastUsedPeriod" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.scope && filters.scope === filters.excludeScope)
    return "scope";
  const min = filters.minRateLimit ? Number(filters.minRateLimit) : null;
  const max = filters.maxRateLimit ? Number(filters.maxRateLimit) : null;
  if (
    (min !== null && (!Number.isInteger(min) || min < 1 || min > 10000)) ||
    (max !== null && (!Number.isInteger(max) || max < 1 || max > 10000)) ||
    (min !== null && max !== null && min > max) ||
    (filters.rateLimit === "unlimited" && (min !== null || max !== null))
  )
    return "rateLimit";
  if (
    (filters.lastUsedFrom &&
      filters.lastUsedTo &&
      filters.lastUsedFrom > filters.lastUsedTo) ||
    (filters.usage === "unused" &&
      (filters.lastUsedFrom || filters.lastUsedTo))
  )
    return "lastUsedPeriod";
  return null;
}

// 📤 APIキー一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function apiKeyListParams(
  filters: ApiKeyListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.scope) params.set("scope", filters.scope);
  if (filters.excludeScope) params.set("excludeScope", filters.excludeScope);
  if (filters.status) params.set("status", filters.status);
  if (filters.rateLimit) params.set("rateLimit", filters.rateLimit);
  if (filters.minRateLimit) params.set("minRateLimit", filters.minRateLimit);
  if (filters.maxRateLimit) params.set("maxRateLimit", filters.maxRateLimit);
  if (filters.usage)
    params.set("hasLastUsed", filters.usage === "used" ? "true" : "false");
  if (filters.sort !== "created-asc") params.set("sort", filters.sort);
  if (filters.from)
    params.set(
      "createdFrom",
      new Date(`${filters.from}T00:00:00`).toISOString(),
    );
  if (filters.to)
    params.set("createdTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (filters.lastUsedFrom)
    params.set(
      "lastUsedFrom",
      new Date(`${filters.lastUsedFrom}T00:00:00`).toISOString(),
    );
  if (filters.lastUsedTo)
    params.set(
      "lastUsedTo",
      new Date(`${filters.lastUsedTo}T23:59:59`).toISOString(),
    );
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
