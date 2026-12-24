// 👥 メンバー一覧の絞り込み条件
// 画面の入力をメンバー一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface MemberListFilters {
  query: string;
  // 🔎 キーワードの対象（all / name / email / domain / id / role）。
  match: string;
  role: string;
  // 🚫 除外ロール（このロールを除く）。
  excludeRole: string;
  // 📧 メールドメインの完全一致。
  domain: string;
  // 🚫 除外ドメイン（このドメインを除く）。
  excludeDomain: string;
  // 🗓️ 参加年と除外参加年（空欄は絞り込まない）。
  joinedYear: string;
  excludeJoinedYear: string;
  // 🔤 名前の文字数の下限・上限（空欄は絞り込まない）。
  minNameLength: string;
  maxNameLength: string;
  // 🗓️ 参加月と除外参加月（空欄は絞り込まない）。
  joinedMonth: string;
  excludeJoinedMonth: string;
  // 📧 メール全体と @ より前の文字数の下限・上限。
  minEmailLength: string;
  maxEmailLength: string;
  minLocalLength: string;
  maxLocalLength: string;
  // 🔐 権限区分（manager / viewer）と除外。
  privilege: string;
  excludePrivilege: string;
  // 🧩 複合区分（権限区分×ドメイン共有）と除外。
  lifecycle: string;
  excludeLifecycle: string;
  // 🗓️ 参加年月（YYYY-MM）と除外。
  joinedYearMonth: string;
  excludeJoinedYearMonth: string;
  // 🔤 IDとドメインの文字数の下限・上限。
  minIdLength: string;
  maxIdLength: string;
  minDomainLength: string;
  maxDomainLength: string;
  // 🧩 状態区分（ロール×ドメイン共有）と除外。
  category: string;
  excludeCategory: string;
  // 🗓️ 参加曜日（UTC、0=日曜〜6=土曜）と除外。
  joinedWeekday: string;
  excludeJoinedWeekday: string;
  // 🗓️ 参加日（UTC、1〜31）と除外。
  joinedDay: string;
  excludeJoinedDay: string;
  // 🔤 名前とメールの合計、最長項目、ドメインのラベル数の下限・上限。
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minDomainLabels: string;
  maxDomainLabels: string;
  sort: string;
  from: string;
  to: string;
}

export type MemberListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyMemberListFilters: MemberListFilters = {
  query: "",
  match: "all",
  role: "",
  excludeRole: "",
  domain: "",
  excludeDomain: "",
  joinedYear: "",
  excludeJoinedYear: "",
  minNameLength: "",
  maxNameLength: "",
  joinedMonth: "",
  excludeJoinedMonth: "",
  minEmailLength: "",
  maxEmailLength: "",
  minLocalLength: "",
  maxLocalLength: "",
  privilege: "",
  excludePrivilege: "",
  lifecycle: "",
  excludeLifecycle: "",
  joinedYearMonth: "",
  excludeJoinedYearMonth: "",
  minIdLength: "",
  maxIdLength: "",
  minDomainLength: "",
  maxDomainLength: "",
  category: "",
  excludeCategory: "",
  joinedWeekday: "",
  excludeJoinedWeekday: "",
  joinedDay: "",
  excludeJoinedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minDomainLabels: "",
  maxDomainLabels: "",
  sort: "joined-asc",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const memberListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う参加期間を日付欄へ入れる。終了日は常に今日にする。
export function memberListPeriodRange(
  period: MemberListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeMemberListFilterCount(
  filters: MemberListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.role,
    filters.excludeRole,
    filters.domain,
    filters.excludeDomain,
    filters.joinedYear,
    filters.excludeJoinedYear,
    filters.minNameLength || filters.maxNameLength,
    filters.joinedMonth,
    filters.excludeJoinedMonth,
    filters.minEmailLength || filters.maxEmailLength,
    filters.minLocalLength || filters.maxLocalLength,
    filters.privilege,
    filters.excludePrivilege,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.joinedYearMonth,
    filters.excludeJoinedYearMonth,
    filters.minIdLength || filters.maxIdLength,
    filters.minDomainLength || filters.maxDomainLength,
    filters.category,
    filters.excludeCategory,
    filters.joinedWeekday,
    filters.excludeJoinedWeekday,
    filters.joinedDay,
    filters.excludeJoinedDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minDomainLabels || filters.maxDomainLabels,
    filters.sort === "joined-asc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function memberListFilterError(
  filters: MemberListFilters,
):
  | "period"
  | "role"
  | "domain"
  | "year"
  | "nameLength"
  | "month"
  | "emailLength"
  | "localLength"
  | "privilege"
  | "lifecycle"
  | "yearMonth"
  | "idLength"
  | "domainLength"
  | "category"
  | "weekday"
  | "day"
  | "totalLength"
  | "longestLength"
  | "domainLabels"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (filters.role && filters.role === filters.excludeRole) return "role";
  if (filters.domain && filters.domain === filters.excludeDomain)
    return "domain";
  if (
    filters.joinedYear &&
    filters.joinedYear === filters.excludeJoinedYear
  )
    return "year";
  if (
    filters.minNameLength &&
    filters.maxNameLength &&
    Number(filters.minNameLength) > Number(filters.maxNameLength)
  )
    return "nameLength";
  if (
    filters.joinedMonth &&
    filters.joinedMonth === filters.excludeJoinedMonth
  )
    return "month";
  if (
    filters.minEmailLength &&
    filters.maxEmailLength &&
    Number(filters.minEmailLength) > Number(filters.maxEmailLength)
  )
    return "emailLength";
  if (
    filters.minLocalLength &&
    filters.maxLocalLength &&
    Number(filters.minLocalLength) > Number(filters.maxLocalLength)
  )
    return "localLength";
  if (
    filters.privilege &&
    filters.privilege === filters.excludePrivilege
  )
    return "privilege";
  // 🔐 ロールと権限区分の矛盾（manager は owner/editor のみ）。
  if (
    filters.role &&
    filters.privilege &&
    (filters.privilege === "viewer") !== (filters.role === "viewer")
  )
    return "privilege";
  if (
    filters.role &&
    filters.excludePrivilege &&
    (filters.excludePrivilege === "viewer") === (filters.role === "viewer")
  )
    return "privilege";
  if (
    filters.lifecycle &&
    filters.lifecycle === filters.excludeLifecycle
  )
    return "lifecycle";
  // 🧩 複合区分と権限区分・ロールの矛盾。
  if (
    filters.lifecycle &&
    filters.privilege &&
    !filters.lifecycle.startsWith(`${filters.privilege}-`)
  )
    return "lifecycle";
  if (
    filters.lifecycle &&
    filters.excludePrivilege &&
    filters.lifecycle.startsWith(`${filters.excludePrivilege}-`)
  )
    return "lifecycle";
  if (
    filters.lifecycle &&
    filters.role &&
    !filters.lifecycle.startsWith(
      filters.role === "viewer" ? "viewer-" : "manager-",
    )
  )
    return "lifecycle";
  if (
    filters.joinedYearMonth &&
    filters.joinedYearMonth === filters.excludeJoinedYearMonth
  )
    return "yearMonth";
  // 🗓️ 参加年月と参加年・参加月の矛盾。
  if (
    filters.joinedYearMonth &&
    ((filters.joinedYear &&
      filters.joinedYearMonth.slice(0, 4) !== filters.joinedYear) ||
      (filters.excludeJoinedYear &&
        filters.joinedYearMonth.slice(0, 4) === filters.excludeJoinedYear) ||
      (filters.joinedMonth &&
        Number(filters.joinedYearMonth.slice(5)) !==
          Number(filters.joinedMonth)) ||
      (filters.excludeJoinedMonth &&
        Number(filters.joinedYearMonth.slice(5)) ===
          Number(filters.excludeJoinedMonth)))
  )
    return "yearMonth";
  if (
    filters.minIdLength &&
    filters.maxIdLength &&
    Number(filters.minIdLength) > Number(filters.maxIdLength)
  )
    return "idLength";
  if (
    filters.minDomainLength &&
    filters.maxDomainLength &&
    Number(filters.minDomainLength) > Number(filters.maxDomainLength)
  )
    return "domainLength";
  if (filters.category && filters.category === filters.excludeCategory)
    return "category";
  // 🧩 状態区分とロール・権限区分・複合区分の矛盾。
  if (filters.category) {
    const role = filters.category.split("-")[0];
    const privilege = role === "viewer" ? "viewer" : "manager";
    const lifecycle = `${privilege}-${filters.category.split("-")[1]}`;
    if (
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.privilege && filters.privilege !== privilege) ||
      filters.excludePrivilege === privilege ||
      (filters.lifecycle && filters.lifecycle !== lifecycle) ||
      filters.excludeLifecycle === lifecycle
    )
      return "category";
  }
  if (filters.excludeCategory && filters.role && filters.lifecycle) {
    const role = filters.excludeCategory.split("-")[0];
    const privilege = role === "viewer" ? "viewer" : "manager";
    if (
      filters.role === role &&
      filters.lifecycle ===
        `${privilege}-${filters.excludeCategory.split("-")[1]}`
    )
      return "category";
  }
  if (
    filters.joinedWeekday &&
    filters.joinedWeekday === filters.excludeJoinedWeekday
  )
    return "weekday";
  if (filters.joinedDay && filters.joinedDay === filters.excludeJoinedDay)
    return "day";
  // 🗓️ 参加日と参加月・参加年月の矛盾（2月はうるう年を許す）。
  if (filters.joinedDay) {
    const month = filters.joinedMonth
      ? Number(filters.joinedMonth)
      : filters.joinedYearMonth
        ? Number(filters.joinedYearMonth.slice(5))
        : undefined;
    if (
      month !== undefined &&
      Number(filters.joinedDay) >
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
    )
      return "day";
  }
  if (
    filters.minTotalLength &&
    filters.maxTotalLength &&
    Number(filters.minTotalLength) > Number(filters.maxTotalLength)
  )
    return "totalLength";
  if (
    filters.minLongestLength &&
    filters.maxLongestLength &&
    Number(filters.minLongestLength) > Number(filters.maxLongestLength)
  )
    return "longestLength";
  if (
    filters.minDomainLabels &&
    filters.maxDomainLabels &&
    Number(filters.minDomainLabels) > Number(filters.maxDomainLabels)
  )
    return "domainLabels";
  // 🔤 合計・最長と個別の文字数範囲の矛盾。
  if (
    (filters.maxTotalLength &&
      Number(filters.maxTotalLength) <
        Number(filters.minNameLength || 0) +
          Number(filters.minEmailLength || 0)) ||
    (filters.minTotalLength &&
      filters.maxNameLength &&
      filters.maxEmailLength &&
      Number(filters.minTotalLength) >
        Number(filters.maxNameLength) + Number(filters.maxEmailLength)) ||
    (filters.minTotalLength &&
      filters.maxLongestLength &&
      Number(filters.minTotalLength) > 2 * Number(filters.maxLongestLength))
  )
    return "totalLength";
  if (
    (filters.maxLongestLength &&
      (Number(filters.maxLongestLength) < Number(filters.minNameLength || 0) ||
        Number(filters.maxLongestLength) <
          Number(filters.minEmailLength || 0) ||
        Number(filters.maxLongestLength) < Number(filters.minIdLength || 0))) ||
    (filters.minLongestLength &&
      filters.maxNameLength &&
      filters.maxEmailLength &&
      filters.maxIdLength &&
      Number(filters.minLongestLength) >
        Math.max(
          Number(filters.maxNameLength),
          Number(filters.maxEmailLength),
          Number(filters.maxIdLength),
        ))
  )
    return "longestLength";
  // 📧 ドメインのラベル数とドメイン・ドメイン文字数の矛盾。
  if (filters.domain) {
    const labels = filters.domain.split(".").length;
    if (
      (filters.minDomainLabels && labels < Number(filters.minDomainLabels)) ||
      (filters.maxDomainLabels && labels > Number(filters.maxDomainLabels))
    )
      return "domainLabels";
  }
  if (
    (filters.minDomainLabels &&
      Number(filters.minDomainLabels) >= 1 &&
      filters.maxDomainLength === "0") ||
    (filters.maxDomainLabels === "0" &&
      filters.minDomainLength &&
      Number(filters.minDomainLength) >= 1)
  )
    return "domainLabels";
  return null;
}

// 📤 メンバー一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function memberListParams(
  filters: MemberListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.role) params.set("role", filters.role);
  if (filters.excludeRole) params.set("excludeRole", filters.excludeRole);
  if (filters.domain) params.set("domain", filters.domain);
  if (filters.excludeDomain) params.set("excludeDomain", filters.excludeDomain);
  if (filters.joinedYear) params.set("joinedYear", filters.joinedYear);
  if (filters.excludeJoinedYear)
    params.set("excludeJoinedYear", filters.excludeJoinedYear);
  if (filters.minNameLength) params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength) params.set("maxNameLength", filters.maxNameLength);
  if (filters.joinedMonth) params.set("joinedMonth", filters.joinedMonth);
  if (filters.excludeJoinedMonth)
    params.set("excludeJoinedMonth", filters.excludeJoinedMonth);
  if (filters.minEmailLength)
    params.set("minEmailLength", filters.minEmailLength);
  if (filters.maxEmailLength)
    params.set("maxEmailLength", filters.maxEmailLength);
  if (filters.minLocalLength)
    params.set("minLocalLength", filters.minLocalLength);
  if (filters.maxLocalLength)
    params.set("maxLocalLength", filters.maxLocalLength);
  if (filters.privilege) params.set("privilege", filters.privilege);
  if (filters.excludePrivilege)
    params.set("excludePrivilege", filters.excludePrivilege);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.joinedYearMonth)
    params.set("joinedYearMonth", filters.joinedYearMonth);
  if (filters.excludeJoinedYearMonth)
    params.set("excludeJoinedYearMonth", filters.excludeJoinedYearMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.minDomainLength)
    params.set("minDomainLength", filters.minDomainLength);
  if (filters.maxDomainLength)
    params.set("maxDomainLength", filters.maxDomainLength);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.joinedWeekday)
    params.set("joinedWeekday", filters.joinedWeekday);
  if (filters.excludeJoinedWeekday)
    params.set("excludeJoinedWeekday", filters.excludeJoinedWeekday);
  if (filters.joinedDay) params.set("joinedDay", filters.joinedDay);
  if (filters.excludeJoinedDay)
    params.set("excludeJoinedDay", filters.excludeJoinedDay);
  if (filters.minTotalLength)
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength)
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength)
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength)
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minDomainLabels)
    params.set("minDomainLabels", filters.minDomainLabels);
  if (filters.maxDomainLabels)
    params.set("maxDomainLabels", filters.maxDomainLabels);
  if (filters.sort !== "joined-asc") params.set("sort", filters.sort);
  if (filters.from)
    params.set(
      "joinedFrom",
      new Date(`${filters.from}T00:00:00`).toISOString(),
    );
  if (filters.to)
    params.set("joinedTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
