// 🪝 Webhook トリガー一覧の絞り込み条件
// 画面の入力をトリガー一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface WebhookListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / prefix / id / status / usage）。
  match: string;
  status: string;
  // 🚫 除外する状態（この状態を除く）。
  excludeStatus: string;
  usage: string;
  // 🚫 除外する利用有無（この利用有無を除く）。
  excludeUsage: string;
  // 🔀 状態×利用有無の複合区分とその除外。
  lifecycle: string;
  excludeLifecycle: string;
  // 🗓️ 発行年（UTC）とその除外。
  createdYear: string;
  excludeCreatedYear: string;
  // 🔤 名前の文字数範囲。
  minNameLength: string;
  maxNameLength: string;
  // 🗓️ 最終利用年（UTC）とその除外。
  lastUsedYear: string;
  excludeLastUsedYear: string;
  // 🗓️ 失効年（UTC）とその除外。
  revokedYear: string;
  excludeRevokedYear: string;
  // 🔤 公開接頭辞の文字数範囲。
  minPrefixLength: string;
  maxPrefixLength: string;
  // ⏳ 有効期間（発行から失効までの日数）の範囲。
  minLifetimeDays: string;
  maxLifetimeDays: string;
  // 🗓️ 発行・最終利用・失効年月とその除外（"" か YYYY-MM）。
  createdMonth: string;
  excludeCreatedMonth: string;
  lastUsedMonth: string;
  excludeLastUsedMonth: string;
  revokedMonth: string;
  excludeRevokedMonth: string;
  // 🔤 ID の文字数範囲。
  minIdLength: string;
  maxIdLength: string;
  sort: string;
  from: string;
  to: string;
  // 🕒 最終利用期間の開始・終了日。
  lastFrom: string;
  lastTo: string;
  // 🕒 失効期間の開始・終了日。
  revokedFrom: string;
  revokedTo: string;
}

export type WebhookListPeriod = "all" | "today" | "past7" | "past30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyWebhookListFilters: WebhookListFilters = {
  query: "",
  match: "all",
  status: "",
  excludeStatus: "",
  usage: "",
  excludeUsage: "",
  lifecycle: "",
  excludeLifecycle: "",
  createdYear: "",
  excludeCreatedYear: "",
  minNameLength: "",
  maxNameLength: "",
  lastUsedYear: "",
  excludeLastUsedYear: "",
  revokedYear: "",
  excludeRevokedYear: "",
  minPrefixLength: "",
  maxPrefixLength: "",
  minLifetimeDays: "",
  maxLifetimeDays: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  lastUsedMonth: "",
  excludeLastUsedMonth: "",
  revokedMonth: "",
  excludeRevokedMonth: "",
  minIdLength: "",
  maxIdLength: "",
  sort: "registered",
  from: "",
  to: "",
  lastFrom: "",
  lastTo: "",
  revokedFrom: "",
  revokedTo: "",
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
    filters.match === "all" ? "" : filters.match,
    filters.status,
    filters.excludeStatus,
    filters.usage,
    filters.excludeUsage,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.minNameLength || filters.maxNameLength,
    filters.lastUsedYear,
    filters.excludeLastUsedYear,
    filters.revokedYear,
    filters.excludeRevokedYear,
    filters.minPrefixLength || filters.maxPrefixLength,
    filters.minLifetimeDays || filters.maxLifetimeDays,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.lastUsedMonth,
    filters.excludeLastUsedMonth,
    filters.revokedMonth,
    filters.excludeRevokedMonth,
    filters.minIdLength || filters.maxIdLength,
    filters.sort === "registered" ? "" : filters.sort,
    filters.from || filters.to,
    filters.lastFrom || filters.lastTo,
    filters.revokedFrom || filters.revokedTo,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と重なりだけを知らせる。
export function webhookListFilterError(
  filters: WebhookListFilters,
):
  | "period"
  | "lastUsed"
  | "revoked"
  | "status"
  | "usage"
  | "lifecycle"
  | "year"
  | "nameLength"
  | "lastUsedYear"
  | "revokedYear"
  | "prefixLength"
  | "lifetime"
  | "createdMonth"
  | "lastUsedMonth"
  | "revokedMonth"
  | "idLength"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.lastFrom && filters.lastTo && filters.lastFrom > filters.lastTo)
    return "lastUsed";
  if (
    filters.revokedFrom &&
    filters.revokedTo &&
    filters.revokedFrom > filters.revokedTo
  )
    return "revoked";
  if (filters.status && filters.status === filters.excludeStatus)
    return "status";
  if (filters.usage && filters.usage === filters.excludeUsage)
    return "usage";
  if (filters.lifecycle) {
    const [status, usage] = filters.lifecycle.split("-");
    if (
      filters.lifecycle === filters.excludeLifecycle ||
      (filters.status && filters.status !== status) ||
      (filters.usage && filters.usage !== usage) ||
      filters.excludeStatus === status ||
      filters.excludeUsage === usage ||
      (status === "active" && (filters.revokedFrom || filters.revokedTo)) ||
      (usage === "unused" && (filters.lastFrom || filters.lastTo)) ||
      (status === "active" && filters.revokedYear) ||
      (status === "active" &&
        (filters.minLifetimeDays || filters.maxLifetimeDays)) ||
      (usage === "unused" && filters.lastUsedYear) ||
      (status === "active" && filters.revokedMonth) ||
      (usage === "unused" && filters.lastUsedMonth)
    )
      return "lifecycle";
  }
  if (
    filters.status &&
    filters.usage &&
    `${filters.status}-${filters.usage}` === filters.excludeLifecycle
  )
    return "lifecycle";
  if (
    filters.createdYear &&
    filters.createdYear === filters.excludeCreatedYear
  )
    return "year";
  if (
    filters.minNameLength &&
    filters.maxNameLength &&
    Number(filters.minNameLength) > Number(filters.maxNameLength)
  )
    return "nameLength";
  if (
    filters.lastUsedYear &&
    filters.lastUsedYear === filters.excludeLastUsedYear
  )
    return "lastUsedYear";
  if (
    (filters.usage === "unused" || filters.excludeUsage === "used") &&
    filters.lastUsedYear
  )
    return "lastUsedYear";
  if (filters.revokedYear && filters.revokedYear === filters.excludeRevokedYear)
    return "revokedYear";
  if (
    (filters.status === "active" || filters.excludeStatus === "revoked") &&
    filters.revokedYear
  )
    return "revokedYear";
  if (
    filters.minPrefixLength &&
    filters.maxPrefixLength &&
    Number(filters.minPrefixLength) > Number(filters.maxPrefixLength)
  )
    return "prefixLength";
  if (
    filters.minLifetimeDays &&
    filters.maxLifetimeDays &&
    Number(filters.minLifetimeDays) > Number(filters.maxLifetimeDays)
  )
    return "lifetime";
  if (
    (filters.status === "active" || filters.excludeStatus === "revoked") &&
    (filters.minLifetimeDays || filters.maxLifetimeDays)
  )
    return "lifetime";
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
      filters.lastUsedMonth,
      filters.excludeLastUsedMonth,
      filters.lastUsedYear,
      filters.excludeLastUsedYear,
    ) ||
    ((filters.usage === "unused" || filters.excludeUsage === "used") &&
      filters.lastUsedMonth)
  )
    return "lastUsedMonth";
  if (
    monthConflicts(
      filters.revokedMonth,
      filters.excludeRevokedMonth,
      filters.revokedYear,
      filters.excludeRevokedYear,
    ) ||
    ((filters.status === "active" || filters.excludeStatus === "revoked") &&
      filters.revokedMonth)
  )
    return "revokedMonth";
  if (
    filters.minIdLength &&
    filters.maxIdLength &&
    Number(filters.minIdLength) > Number(filters.maxIdLength)
  )
    return "idLength";
  return null;
}

// 📤 トリガー一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function webhookListParams(
  filters: WebhookListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus)
    params.set("excludeStatus", filters.excludeStatus);
  if (filters.usage) params.set("usage", filters.usage);
  if (filters.excludeUsage) params.set("excludeUsage", filters.excludeUsage);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.lastUsedYear) params.set("lastUsedYear", filters.lastUsedYear);
  if (filters.excludeLastUsedYear)
    params.set("excludeLastUsedYear", filters.excludeLastUsedYear);
  if (filters.revokedYear) params.set("revokedYear", filters.revokedYear);
  if (filters.excludeRevokedYear)
    params.set("excludeRevokedYear", filters.excludeRevokedYear);
  if (filters.minPrefixLength)
    params.set("minPrefixLength", filters.minPrefixLength);
  if (filters.maxPrefixLength)
    params.set("maxPrefixLength", filters.maxPrefixLength);
  if (filters.minLifetimeDays)
    params.set("minLifetimeDays", filters.minLifetimeDays);
  if (filters.maxLifetimeDays)
    params.set("maxLifetimeDays", filters.maxLifetimeDays);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.lastUsedMonth)
    params.set("lastUsedMonth", filters.lastUsedMonth);
  if (filters.excludeLastUsedMonth)
    params.set("excludeLastUsedMonth", filters.excludeLastUsedMonth);
  if (filters.revokedMonth) params.set("revokedMonth", filters.revokedMonth);
  if (filters.excludeRevokedMonth)
    params.set("excludeRevokedMonth", filters.excludeRevokedMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.sort !== "registered") params.set("sort", filters.sort);
  if (filters.from)
    params.set(
      "createdFrom",
      new Date(`${filters.from}T00:00:00`).toISOString(),
    );
  if (filters.to)
    params.set("createdTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (filters.lastFrom)
    params.set(
      "lastUsedFrom",
      new Date(`${filters.lastFrom}T00:00:00`).toISOString(),
    );
  if (filters.lastTo)
    params.set(
      "lastUsedTo",
      new Date(`${filters.lastTo}T23:59:59`).toISOString(),
    );
  if (filters.revokedFrom)
    params.set(
      "revokedFrom",
      new Date(`${filters.revokedFrom}T00:00:00`).toISOString(),
    );
  if (filters.revokedTo)
    params.set(
      "revokedTo",
      new Date(`${filters.revokedTo}T23:59:59`).toISOString(),
    );
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
