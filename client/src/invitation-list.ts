// ✉️ 招待一覧の絞り込み条件
// 画面の入力を招待一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。秘密値は扱わない。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface InvitationListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / email / domain / role / status）。
  match: string;
  role: string;
  // 🚫 除外ロール（このロールを除く）。
  excludeRole: string;
  status: string;
  // 🚫 除外状態（この状態を除く）。
  excludeStatus: string;
  // 📧 メールドメインの完全一致。
  domain: string;
  // 🚫 除外ドメイン（このドメインを除く）。
  excludeDomain: string;
  // 🗓️ 発行年（UTC）と除外発行年。
  createdYear: string;
  excludeCreatedYear: string;
  // 🔤 名前の文字数範囲（コードポイント数）。
  minNameLength: string;
  maxNameLength: string;
  // 🧩 ロール×状態の複合区分と除外複合区分。
  lifecycle: string;
  excludeLifecycle: string;
  // 🗓️ 期限年（UTC）と除外期限年。
  expiresYear: string;
  excludeExpiresYear: string;
  // 🔤 メールの文字数範囲（コードポイント数）。
  minEmailLength: string;
  maxEmailLength: string;
  // ⏳ 有効期間（日数）範囲。
  minValidityDays: string;
  maxValidityDays: string;
  // 🕒 発行日時の記録の有無（"" / recorded / missing）。
  createdRecord: string;
  // 🧩 記録区分（状態×発行日時記録）と除外記録区分。
  category: string;
  excludeCategory: string;
  // 🗓️ 発行年月・期限年月（UTC、YYYY-MM）とその除外。
  createdMonth: string;
  excludeCreatedMonth: string;
  expiresMonth: string;
  excludeExpiresMonth: string;
  // 🔤 @より前／ドメインの文字数範囲（コードポイント数）。
  minLocalLength: string;
  maxLocalLength: string;
  minDomainLength: string;
  maxDomainLength: string;
  sort: string;
  from: string;
  to: string;
}

export type InvitationListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyInvitationListFilters: InvitationListFilters = {
  query: "",
  match: "all",
  role: "",
  excludeRole: "",
  status: "",
  excludeStatus: "",
  domain: "",
  excludeDomain: "",
  createdYear: "",
  excludeCreatedYear: "",
  minNameLength: "",
  maxNameLength: "",
  lifecycle: "",
  excludeLifecycle: "",
  expiresYear: "",
  excludeExpiresYear: "",
  minEmailLength: "",
  maxEmailLength: "",
  minValidityDays: "",
  maxValidityDays: "",
  createdRecord: "",
  category: "",
  excludeCategory: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  expiresMonth: "",
  excludeExpiresMonth: "",
  minLocalLength: "",
  maxLocalLength: "",
  minDomainLength: "",
  maxDomainLength: "",
  sort: "created-asc",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const invitationListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う発行期間を日付欄へ入れる。終了日は常に今日にする。
export function invitationListPeriodRange(
  period: InvitationListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeInvitationListFilterCount(
  filters: InvitationListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.role,
    filters.excludeRole,
    filters.status,
    filters.excludeStatus,
    filters.domain,
    filters.excludeDomain,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.minNameLength || filters.maxNameLength,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.expiresYear,
    filters.excludeExpiresYear,
    filters.minEmailLength || filters.maxEmailLength,
    filters.minValidityDays || filters.maxValidityDays,
    filters.createdRecord,
    filters.category,
    filters.excludeCategory,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.expiresMonth,
    filters.excludeExpiresMonth,
    filters.minLocalLength || filters.maxLocalLength,
    filters.minDomainLength || filters.maxDomainLength,
    filters.sort === "created-asc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function invitationListFilterError(
  filters: InvitationListFilters,
):
  | "period"
  | "role"
  | "status"
  | "domain"
  | "year"
  | "nameLength"
  | "lifecycle"
  | "expiresYear"
  | "emailLength"
  | "validity"
  | "category"
  | "createdMonth"
  | "expiresMonth"
  | "localLength"
  | "domainLength"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.role && filters.role === filters.excludeRole) return "role";
  if (filters.status && filters.status === filters.excludeStatus)
    return "status";
  if (
    filters.domain &&
    filters.domain.trim().toLowerCase() ===
      filters.excludeDomain.trim().toLowerCase()
  )
    return "domain";
  if (filters.createdYear && filters.createdYear === filters.excludeCreatedYear)
    return "year";
  if (
    filters.minNameLength &&
    filters.maxNameLength &&
    Number(filters.minNameLength) > Number(filters.maxNameLength)
  )
    return "nameLength";
  if (filters.lifecycle && filters.lifecycle === filters.excludeLifecycle)
    return "lifecycle";
  if (filters.lifecycle) {
    const [role, status] = filters.lifecycle.split("-");
    if (
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status
    )
      return "lifecycle";
  }
  if (filters.excludeLifecycle) {
    const [role, status] = filters.excludeLifecycle.split("-");
    if (filters.role === role && filters.status === status)
      return "lifecycle";
  }
  if (
    filters.expiresYear &&
    filters.expiresYear === filters.excludeExpiresYear
  )
    return "expiresYear";
  if (
    filters.minEmailLength &&
    filters.maxEmailLength &&
    Number(filters.minEmailLength) > Number(filters.maxEmailLength)
  )
    return "emailLength";
  if (
    (filters.minValidityDays &&
      filters.maxValidityDays &&
      Number(filters.minValidityDays) > Number(filters.maxValidityDays)) ||
    (filters.createdRecord === "missing" &&
      (filters.minValidityDays || filters.maxValidityDays))
  )
    return "validity";
  if (filters.category && filters.category === filters.excludeCategory)
    return "category";
  if (filters.category) {
    const [status, record] = filters.category.split("-");
    if (
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record)
    )
      return "category";
  }
  if (filters.excludeCategory) {
    const [status, record] = filters.excludeCategory.split("-");
    if (filters.status === status && filters.createdRecord === record)
      return "category";
  }
  if (
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    (filters.createdRecord === "missing" &&
      (filters.createdMonth || filters.excludeCreatedMonth)) ||
    (filters.createdMonth &&
      ((filters.createdYear &&
        filters.createdYear !== filters.createdMonth.slice(0, 4)) ||
        filters.excludeCreatedYear === filters.createdMonth.slice(0, 4)))
  )
    return "createdMonth";
  if (
    (filters.expiresMonth &&
      filters.expiresMonth === filters.excludeExpiresMonth) ||
    (filters.expiresMonth &&
      ((filters.expiresYear &&
        filters.expiresYear !== filters.expiresMonth.slice(0, 4)) ||
        filters.excludeExpiresYear === filters.expiresMonth.slice(0, 4)))
  )
    return "expiresMonth";
  if (
    filters.minLocalLength &&
    filters.maxLocalLength &&
    Number(filters.minLocalLength) > Number(filters.maxLocalLength)
  )
    return "localLength";
  if (
    filters.minDomainLength &&
    filters.maxDomainLength &&
    Number(filters.minDomainLength) > Number(filters.maxDomainLength)
  )
    return "domainLength";
  return null;
}

// 📤 招待一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function invitationListParams(
  filters: InvitationListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.role) params.set("role", filters.role);
  if (filters.excludeRole) params.set("excludeRole", filters.excludeRole);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus) params.set("excludeStatus", filters.excludeStatus);
  if (filters.domain) params.set("domain", filters.domain);
  if (filters.excludeDomain) params.set("excludeDomain", filters.excludeDomain);
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.minNameLength) params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength) params.set("maxNameLength", filters.maxNameLength);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.expiresYear) params.set("expiresYear", filters.expiresYear);
  if (filters.excludeExpiresYear)
    params.set("excludeExpiresYear", filters.excludeExpiresYear);
  if (filters.minEmailLength)
    params.set("minEmailLength", filters.minEmailLength);
  if (filters.maxEmailLength)
    params.set("maxEmailLength", filters.maxEmailLength);
  if (filters.minValidityDays)
    params.set("minValidityDays", filters.minValidityDays);
  if (filters.maxValidityDays)
    params.set("maxValidityDays", filters.maxValidityDays);
  if (filters.createdRecord)
    params.set(
      "hasCreated",
      filters.createdRecord === "recorded" ? "true" : "false",
    );
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.expiresMonth) params.set("expiresMonth", filters.expiresMonth);
  if (filters.excludeExpiresMonth)
    params.set("excludeExpiresMonth", filters.excludeExpiresMonth);
  if (filters.minLocalLength)
    params.set("minLocalLength", filters.minLocalLength);
  if (filters.maxLocalLength)
    params.set("maxLocalLength", filters.maxLocalLength);
  if (filters.minDomainLength)
    params.set("minDomainLength", filters.minDomainLength);
  if (filters.maxDomainLength)
    params.set("maxDomainLength", filters.maxDomainLength);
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
