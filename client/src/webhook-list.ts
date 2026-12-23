// 🪝 Webhook トリガー一覧の絞り込み条件
// 画面の入力をトリガー一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface WebhookListFilters {
  query: string;
  status: string;
  usage: string;
  sort: string;
  from: string;
  to: string;
}

export type WebhookListPeriod = "all" | "today" | "past7" | "past30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyWebhookListFilters: WebhookListFilters = {
  query: "",
  status: "",
  usage: "",
  sort: "registered",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const webhookListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う発行期間を日付欄へ入れる。終了日は常に今日にする。
export function webhookListPeriodRange(
  period: WebhookListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "past7" ? 6 : 29;
  const from = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days,
  );
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間はまとめて 1 件と数える。
export function activeWebhookListFilterCount(
  filters: WebhookListFilters,
): number {
  return [
    filters.query.trim(),
    filters.status,
    filters.usage,
    filters.sort === "registered" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる期間の逆転だけを知らせる。
export function webhookListFilterError(
  filters: WebhookListFilters,
): "period" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  return null;
}

// 📤 トリガー一覧 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。
export function webhookListParams(
  filters: WebhookListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.status) params.set("status", filters.status);
  if (filters.usage) params.set("usage", filters.usage);
  if (filters.sort !== "registered") params.set("sort", filters.sort);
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
