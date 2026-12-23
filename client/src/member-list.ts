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
    filters.sort === "joined-asc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function memberListFilterError(
  filters: MemberListFilters,
): "period" | "role" | "domain" | "year" | "nameLength" | null {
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
