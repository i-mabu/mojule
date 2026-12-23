// 🔑 APIキー一覧の絞り込み条件
// 画面の入力を APIキー一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。秘密値は扱わない。

export interface ApiKeyListFilters {
  query: string;
  scope: string;
  status: string;
  rateLimit: string;
  sort: string;
  from: string;
  to: string;
}

export type ApiKeyListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyApiKeyListFilters: ApiKeyListFilters = {
  query: "",
  scope: "",
  status: "",
  rateLimit: "",
  sort: "created-asc",
  from: "",
  to: "",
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

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeApiKeyListFilterCount(
  filters: ApiKeyListFilters,
): number {
  return [
    filters.query.trim(),
    filters.scope,
    filters.status,
    filters.rateLimit,
    filters.sort === "created-asc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
export function apiKeyListFilterError(
  filters: ApiKeyListFilters,
): "period" | null {
  return filters.from && filters.to && filters.from > filters.to
    ? "period"
    : null;
}

// 📤 APIキー一覧 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。
export function apiKeyListParams(
  filters: ApiKeyListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.scope) params.set("scope", filters.scope);
  if (filters.status) params.set("status", filters.status);
  if (filters.rateLimit) params.set("rateLimit", filters.rateLimit);
  if (filters.sort !== "created-asc") params.set("sort", filters.sort);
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
