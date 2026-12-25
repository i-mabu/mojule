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
  // 🧩 詳細区分（ロール×ドメイン共有×ドメイン形状）と除外。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🗓️ 参加時（UTC、0〜23）と除外。
  joinedHour: string;
  excludeJoinedHour: string;
  // 🔤 名前・メール・IDの合計と最短項目の下限・上限。
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🗓️ 参加分（UTC、0〜59）と除外。
  joinedMinute: string;
  excludeJoinedMinute: string;
  // 🔤 最長項目と最短項目の文字数差の下限・上限。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×@より前のドットの有無）と除外。
  fullCategory: string;
  excludeFullCategory: string;
  // 🗓️ 参加秒（UTC、0〜59）と除外。
  joinedSecond: string;
  excludeJoinedSecond: string;
  // 🔤 中央値項目の文字数の下限・上限。
  minMedianLength: string;
  maxMedianLength: string;
  // 🔤 名前の単語数の下限・上限。
  minNameWords: string;
  maxNameWords: string;
  // 🧩 完全区分（全区分×ドメインの数字の有無）と除外。
  completeCategory: string;
  excludeCompleteCategory: string;
  // 🗓️ 参加ミリ秒（UTC、0〜999）と除外。
  joinedMillisecond: string;
  excludeJoinedMillisecond: string;
  // 📧 トップレベルドメインの文字数と除外。
  tldLength: string;
  excludeTldLength: string;
  // 🔤 @より前の区分数、メールの単語数、名前の最長単語の文字数の下限・上限。
  minLocalSegments: string;
  maxLocalSegments: string;
  minEmailWords: string;
  maxEmailWords: string;
  minNameLongestWordLength: string;
  maxNameLongestWordLength: string;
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
  detailCategory: "",
  excludeDetailCategory: "",
  joinedHour: "",
  excludeJoinedHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  joinedMinute: "",
  excludeJoinedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  joinedSecond: "",
  excludeJoinedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  joinedMillisecond: "",
  excludeJoinedMillisecond: "",
  tldLength: "",
  excludeTldLength: "",
  minLocalSegments: "",
  maxLocalSegments: "",
  minEmailWords: "",
  maxEmailWords: "",
  minNameLongestWordLength: "",
  maxNameLongestWordLength: "",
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
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.joinedHour,
    filters.excludeJoinedHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.joinedMinute,
    filters.excludeJoinedMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.joinedSecond,
    filters.excludeJoinedSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.joinedMillisecond,
    filters.excludeJoinedMillisecond,
    filters.tldLength,
    filters.excludeTldLength,
    filters.minLocalSegments || filters.maxLocalSegments,
    filters.minEmailWords || filters.maxEmailWords,
    filters.minNameLongestWordLength || filters.maxNameLongestWordLength,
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
  | "detailCategory"
  | "hour"
  | "combinedLength"
  | "shortestLength"
  | "extendedCategory"
  | "minute"
  | "lengthSpread"
  | "fullCategory"
  | "second"
  | "medianLength"
  | "nameWords"
  | "completeCategory"
  | "millisecond"
  | "tldLength"
  | "localSegments"
  | "emailWords"
  | "nameLongestWord"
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
  // 🧩 詳細区分とロール・権限区分・複合区分・状態区分・ドメイン形状の矛盾。
  const determinedShape = filters.domain
    ? filters.domain.split(".").length >= 3
      ? "multi"
      : "single"
    : filters.minDomainLabels && Number(filters.minDomainLabels) >= 3
      ? "multi"
      : filters.maxDomainLabels && Number(filters.maxDomainLabels) <= 2
        ? "single"
        : "";
  if (filters.detailCategory) {
    const [role, shared, shape] = filters.detailCategory.split("-");
    const privilege = role === "viewer" ? "viewer" : "manager";
    if (
      filters.detailCategory === filters.excludeDetailCategory ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.privilege && filters.privilege !== privilege) ||
      filters.excludePrivilege === privilege ||
      (filters.lifecycle && filters.lifecycle !== `${privilege}-${shared}`) ||
      filters.excludeLifecycle === `${privilege}-${shared}` ||
      (filters.category && filters.category !== `${role}-${shared}`) ||
      filters.excludeCategory === `${role}-${shared}` ||
      (determinedShape && determinedShape !== shape) ||
      (shape === "multi" &&
        filters.maxDomainLength &&
        Number(filters.maxDomainLength) < 5) ||
      (shared === "shared" && filters.maxDomainLength === "0")
    )
      return "detailCategory";
  }
  // 🧩 状態区分とドメイン形状で除外詳細区分に固定される場合も矛盾とする。
  if (filters.excludeDetailCategory && determinedShape) {
    const determinedCategory =
      filters.category ||
      (filters.role && filters.lifecycle
        ? `${filters.role}-${filters.lifecycle.split("-")[1]}`
        : "");
    if (
      determinedCategory &&
      `${determinedCategory}-${determinedShape}` ===
        filters.excludeDetailCategory
    )
      return "detailCategory";
  }
  if (filters.joinedHour && filters.joinedHour === filters.excludeJoinedHour)
    return "hour";
  if (
    filters.minCombinedLength &&
    filters.maxCombinedLength &&
    Number(filters.minCombinedLength) > Number(filters.maxCombinedLength)
  )
    return "combinedLength";
  if (
    filters.minShortestLength &&
    filters.maxShortestLength &&
    Number(filters.minShortestLength) > Number(filters.maxShortestLength)
  )
    return "shortestLength";
  // 🔤 合計（ID含む）・最短と個別・合計・最長の文字数範囲の矛盾。
  if (
    (filters.maxCombinedLength &&
      Number(filters.maxCombinedLength) <
        Number(filters.minNameLength || 0) +
          Number(filters.minEmailLength || 0) +
          Number(filters.minIdLength || 0)) ||
    (filters.minCombinedLength &&
      filters.maxNameLength &&
      filters.maxEmailLength &&
      filters.maxIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxNameLength) +
          Number(filters.maxEmailLength) +
          Number(filters.maxIdLength)) ||
    (filters.maxCombinedLength &&
      filters.minTotalLength &&
      Number(filters.maxCombinedLength) <
        Number(filters.minTotalLength) + Number(filters.minIdLength || 0)) ||
    (filters.minCombinedLength &&
      filters.maxTotalLength &&
      filters.maxIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxTotalLength) + Number(filters.maxIdLength)) ||
    (filters.minCombinedLength &&
      filters.maxLongestLength &&
      Number(filters.minCombinedLength) > 3 * Number(filters.maxLongestLength)) ||
    (filters.maxCombinedLength &&
      filters.minLongestLength &&
      Number(filters.maxCombinedLength) < Number(filters.minLongestLength)) ||
    (filters.maxCombinedLength &&
      filters.minShortestLength &&
      Number(filters.maxCombinedLength) < 3 * Number(filters.minShortestLength))
  )
    return "combinedLength";
  if (
    (filters.maxShortestLength &&
      filters.minNameLength &&
      filters.minEmailLength &&
      filters.minIdLength &&
      Number(filters.minNameLength) > Number(filters.maxShortestLength) &&
      Number(filters.minEmailLength) > Number(filters.maxShortestLength) &&
      Number(filters.minIdLength) > Number(filters.maxShortestLength)) ||
    (filters.minShortestLength &&
      ((filters.maxNameLength &&
        Number(filters.minShortestLength) > Number(filters.maxNameLength)) ||
        (filters.maxEmailLength &&
          Number(filters.minShortestLength) > Number(filters.maxEmailLength)) ||
        (filters.maxIdLength &&
          Number(filters.minShortestLength) > Number(filters.maxIdLength)))) ||
    (filters.minShortestLength &&
      filters.maxLongestLength &&
      Number(filters.minShortestLength) > Number(filters.maxLongestLength)) ||
    (filters.minShortestLength &&
      filters.maxTotalLength &&
      Number(filters.maxTotalLength) < 2 * Number(filters.minShortestLength))
  )
    return "shortestLength";
  // 🧩 拡張区分と詳細区分・ロール・状態区分・ドメイン形状・名前形状の矛盾。
  if (filters.extendedCategory) {
    const parts = filters.extendedCategory.split("-");
    const nameShape = parts[3];
    const detail = parts.slice(0, 3).join("-");
    const [role, shared, shape] = parts;
    const privilege = role === "viewer" ? "viewer" : "manager";
    if (
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.privilege && filters.privilege !== privilege) ||
      filters.excludePrivilege === privilege ||
      (filters.lifecycle && filters.lifecycle !== `${privilege}-${shared}`) ||
      filters.excludeLifecycle === `${privilege}-${shared}` ||
      (filters.category && filters.category !== `${role}-${shared}`) ||
      filters.excludeCategory === `${role}-${shared}` ||
      (determinedShape && determinedShape !== shape) ||
      (shape === "multi" &&
        filters.maxDomainLength &&
        Number(filters.maxDomainLength) < 5) ||
      (shared === "shared" && filters.maxDomainLength === "0") ||
      (nameShape === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2)
    )
      return "extendedCategory";
  }
  // 🧩 詳細区分と名前形状で除外拡張区分に固定される場合も矛盾とする。
  if (filters.excludeExtendedCategory) {
    const determinedDetail =
      filters.detailCategory ||
      (determinedShape &&
      (filters.category ||
        (filters.role && filters.lifecycle
          ? `${filters.role}-${filters.lifecycle.split("-")[1]}`
          : ""))
        ? `${filters.category || `${filters.role}-${filters.lifecycle.split("-")[1]}`}-${determinedShape}`
        : "");
    if (
      determinedDetail &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) <= 1 &&
      `${determinedDetail}-compact` === filters.excludeExtendedCategory
    )
      return "extendedCategory";
  }
  if (
    filters.joinedMinute &&
    filters.joinedMinute === filters.excludeJoinedMinute
  )
    return "minute";
  if (
    filters.minLengthSpread &&
    filters.maxLengthSpread &&
    Number(filters.minLengthSpread) > Number(filters.maxLengthSpread)
  )
    return "lengthSpread";
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  const spreadMins = [
    filters.minNameLength,
    filters.minEmailLength,
    filters.minIdLength,
  ];
  const spreadMaxes = [
    filters.maxNameLength,
    filters.maxEmailLength,
    filters.maxIdLength,
  ];
  if (
    (filters.minLengthSpread &&
      filters.maxLongestLength &&
      Number(filters.minLengthSpread) > Number(filters.maxLongestLength)) ||
    (filters.minLengthSpread &&
      filters.maxLongestLength &&
      filters.minShortestLength &&
      Number(filters.minLengthSpread) >
        Number(filters.maxLongestLength) - Number(filters.minShortestLength)) ||
    (filters.minLengthSpread &&
      spreadMaxes.every(Boolean) &&
      Number(filters.minLengthSpread) >
        Math.max(...spreadMaxes.map(Number))) ||
    (filters.maxLengthSpread &&
      filters.minLongestLength &&
      filters.maxShortestLength &&
      Number(filters.maxLengthSpread) <
        Number(filters.minLongestLength) - Number(filters.maxShortestLength)) ||
    (filters.maxLengthSpread &&
      spreadMins.some(
        (min, index) =>
          min &&
          spreadMaxes.every((value, other) => other === index || value) &&
          Number(min) -
            Math.max(
              ...spreadMaxes
                .filter((_, other) => other !== index)
                .map(Number),
            ) >
            Number(filters.maxLengthSpread),
      ))
  )
    return "lengthSpread";
  // 🧩 全区分と拡張区分・詳細区分・ロール・状態区分・ドメイン形状・名前形状・@より前の形状の矛盾。
  if (filters.fullCategory) {
    const dotted = filters.fullCategory.endsWith("-dotted");
    const extended = filters.fullCategory.replace(/-(dotted|plain)$/, "");
    const parts = extended.split("-");
    const nameShape = parts[3];
    const detail = parts.slice(0, 3).join("-");
    const [role, shared, shape] = parts;
    const privilege = role === "viewer" ? "viewer" : "manager";
    if (
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.privilege && filters.privilege !== privilege) ||
      filters.excludePrivilege === privilege ||
      (filters.lifecycle && filters.lifecycle !== `${privilege}-${shared}`) ||
      filters.excludeLifecycle === `${privilege}-${shared}` ||
      (filters.category && filters.category !== `${role}-${shared}`) ||
      filters.excludeCategory === `${role}-${shared}` ||
      (determinedShape && determinedShape !== shape) ||
      (shape === "multi" &&
        filters.maxDomainLength &&
        Number(filters.maxDomainLength) < 5) ||
      (shared === "shared" && filters.maxDomainLength === "0") ||
      (nameShape === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (nameShape === "spaced" && filters.maxNameWords === "0") ||
      (nameShape === "compact" &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2) ||
      (dotted && filters.maxLocalLength && Number(filters.maxLocalLength) < 3)
    )
      return "fullCategory";
  }
  // 🧩 拡張区分と@より前の形状で除外全区分に固定される場合も矛盾とする。
  if (filters.excludeFullCategory) {
    const excludedExtended = filters.excludeFullCategory.replace(
      /-(dotted|plain)$/,
      "",
    );
    const determinedDetail =
      filters.detailCategory ||
      (determinedShape &&
      (filters.category ||
        (filters.role && filters.lifecycle
          ? `${filters.role}-${filters.lifecycle.split("-")[1]}`
          : ""))
        ? `${filters.category || `${filters.role}-${filters.lifecycle.split("-")[1]}`}-${determinedShape}`
        : "");
    const determinedExtended =
      filters.extendedCategory ||
      (determinedDetail &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) <= 1
        ? `${determinedDetail}-compact`
        : "");
    if (
      determinedExtended === excludedExtended &&
      filters.excludeFullCategory.endsWith("-plain") &&
      filters.maxLocalLength &&
      Number(filters.maxLocalLength) <= 2
    )
      return "fullCategory";
  }
  if (
    filters.joinedSecond &&
    filters.joinedSecond === filters.excludeJoinedSecond
  )
    return "second";
  if (
    filters.minMedianLength &&
    filters.maxMedianLength &&
    Number(filters.minMedianLength) > Number(filters.maxMedianLength)
  )
    return "medianLength";
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の範囲の矛盾。
  const medianMins = [
    filters.minNameLength,
    filters.minEmailLength,
    filters.minIdLength,
  ].filter(Boolean).map(Number);
  const medianMaxes = [
    filters.maxNameLength,
    filters.maxEmailLength,
    filters.maxIdLength,
  ].filter(Boolean).map(Number);
  if (
    (filters.minMedianLength &&
      filters.maxLongestLength &&
      Number(filters.minMedianLength) > Number(filters.maxLongestLength)) ||
    (filters.maxMedianLength &&
      filters.minShortestLength &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength &&
      medianMaxes.length === 3 &&
      Number(filters.minMedianLength) >
        [...medianMaxes].sort((a, b) => a - b)[1]) ||
    (filters.maxMedianLength &&
      medianMins.length === 3 &&
      Number(filters.maxMedianLength) <
        [...medianMins].sort((a, b) => a - b)[1]) ||
    (filters.minMedianLength &&
      filters.maxCombinedLength &&
      Number(filters.minMedianLength) > Number(filters.maxCombinedLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread))
  )
    return "medianLength";
  if (
    filters.minNameWords &&
    filters.maxNameWords &&
    Number(filters.minNameWords) > Number(filters.maxNameWords)
  )
    return "nameWords";
  // 🔤 名前の単語数と名前文字数・拡張区分の矛盾。
  if (
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 1 &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) < 2 * Number(filters.minNameWords) - 1) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 2 &&
      filters.extendedCategory.endsWith("-compact"))
  )
    return "nameWords";
  // 🧩 完全区分と全区分・拡張区分・詳細区分・ロール・ドメイン形状・名前形状・@より前の形状・ドメインの数字の矛盾。
  const determinedDigit = filters.domain
    ? /\d/.test(filters.domain)
      ? "domain-digit"
      : "domain-nodigit"
    : filters.maxDomainLength === "0"
      ? "domain-nodigit"
      : "";
  if (filters.completeCategory) {
    const digit = filters.completeCategory.endsWith("-domain-digit")
      ? "domain-digit"
      : "domain-nodigit";
    const full = filters.completeCategory.replace(/-domain-(digit|nodigit)$/, "");
    const dotted = full.endsWith("-dotted");
    const extended = full.replace(/-(dotted|plain)$/, "");
    const parts = extended.split("-");
    const nameShape = parts[3];
    const detail = parts.slice(0, 3).join("-");
    const [role, shared, shape] = parts;
    const privilege = role === "viewer" ? "viewer" : "manager";
    if (
      filters.completeCategory === filters.excludeCompleteCategory ||
      (filters.fullCategory && filters.fullCategory !== full) ||
      filters.excludeFullCategory === full ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.privilege && filters.privilege !== privilege) ||
      filters.excludePrivilege === privilege ||
      (filters.lifecycle && filters.lifecycle !== `${privilege}-${shared}`) ||
      filters.excludeLifecycle === `${privilege}-${shared}` ||
      (filters.category && filters.category !== `${role}-${shared}`) ||
      filters.excludeCategory === `${role}-${shared}` ||
      (determinedShape && determinedShape !== shape) ||
      (determinedDigit && determinedDigit !== digit) ||
      (shape === "multi" &&
        filters.maxDomainLength &&
        Number(filters.maxDomainLength) < 5) ||
      (shared === "shared" && filters.maxDomainLength === "0") ||
      (digit === "domain-digit" && filters.maxDomainLength === "0") ||
      (nameShape === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (nameShape === "spaced" && filters.maxNameWords === "0") ||
      (nameShape === "compact" &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2) ||
      (dotted && filters.maxLocalLength && Number(filters.maxLocalLength) < 3)
    )
      return "completeCategory";
  }
  // 🧩 全区分とドメインの数字で除外完全区分に固定される場合も矛盾とする。
  if (filters.excludeCompleteCategory && determinedDigit) {
    const excludedFull = filters.excludeCompleteCategory.replace(
      /-domain-(digit|nodigit)$/,
      "",
    );
    const determinedDetail =
      filters.detailCategory ||
      (determinedShape &&
      (filters.category ||
        (filters.role && filters.lifecycle
          ? `${filters.role}-${filters.lifecycle.split("-")[1]}`
          : ""))
        ? `${filters.category || `${filters.role}-${filters.lifecycle.split("-")[1]}`}-${determinedShape}`
        : "");
    const determinedExtended =
      filters.extendedCategory ||
      (determinedDetail &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) <= 1
        ? `${determinedDetail}-compact`
        : "");
    const determinedFull =
      filters.fullCategory ||
      (determinedExtended &&
      filters.maxLocalLength &&
      Number(filters.maxLocalLength) <= 2
        ? `${determinedExtended}-plain`
        : "");
    if (
      determinedFull === excludedFull &&
      filters.excludeCompleteCategory.endsWith(`-${determinedDigit}`)
    )
      return "completeCategory";
  }
  if (
    filters.joinedMillisecond &&
    filters.joinedMillisecond === filters.excludeJoinedMillisecond
  )
    return "millisecond";
  // 📧 トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の矛盾。
  if (filters.tldLength && filters.tldLength === filters.excludeTldLength)
    return "tldLength";
  if (filters.domain) {
    const tld = [...filters.domain.split(".").at(-1)!].length;
    if (
      (filters.tldLength && Number(filters.tldLength) !== tld) ||
      (filters.excludeTldLength && Number(filters.excludeTldLength) === tld)
    )
      return "tldLength";
  }
  if (
    (filters.tldLength &&
      filters.maxDomainLength &&
      Number(filters.tldLength) > Number(filters.maxDomainLength)) ||
    (filters.tldLength === "0" &&
      filters.minDomainLabels &&
      Number(filters.minDomainLabels) >= 1) ||
    (filters.tldLength &&
      Number(filters.tldLength) >= 1 &&
      filters.maxDomainLabels === "0")
  )
    return "tldLength";
  if (
    filters.minLocalSegments &&
    filters.maxLocalSegments &&
    Number(filters.minLocalSegments) > Number(filters.maxLocalSegments)
  )
    return "localSegments";
  if (
    (filters.minLocalSegments &&
      Number(filters.minLocalSegments) >= 1 &&
      filters.maxLocalLength &&
      Number(filters.maxLocalLength) <
        2 * Number(filters.minLocalSegments) - 1) ||
    (filters.maxLocalSegments === "0" &&
      filters.minLocalLength &&
      Number(filters.minLocalLength) >= 1)
  )
    return "localSegments";
  if (
    filters.minEmailWords &&
    filters.maxEmailWords &&
    Number(filters.minEmailWords) > Number(filters.maxEmailWords)
  )
    return "emailWords";
  if (
    (filters.minEmailWords &&
      Number(filters.minEmailWords) >= 1 &&
      filters.maxEmailLength &&
      Number(filters.maxEmailLength) < 2 * Number(filters.minEmailWords) - 1) ||
    (filters.maxEmailWords &&
      filters.minLocalSegments &&
      filters.minDomainLabels &&
      Number(filters.maxEmailWords) <
        Number(filters.minLocalSegments) + Number(filters.minDomainLabels))
  )
    return "emailWords";
  if (
    filters.minNameLongestWordLength &&
    filters.maxNameLongestWordLength &&
    Number(filters.minNameLongestWordLength) >
      Number(filters.maxNameLongestWordLength)
  )
    return "nameLongestWord";
  if (
    (filters.minNameLongestWordLength &&
      filters.maxNameLength &&
      Number(filters.minNameLongestWordLength) >
        Number(filters.maxNameLength)) ||
    (filters.minNameLongestWordLength &&
      Number(filters.minNameLongestWordLength) >= 1 &&
      filters.maxNameWords === "0") ||
    (filters.maxNameLongestWordLength &&
      filters.maxNameWords &&
      Number(filters.maxNameWords) >= 1 &&
      filters.minNameLength &&
      Number(filters.minNameLength) >
        Number(filters.maxNameWords) *
          Number(filters.maxNameLongestWordLength) +
          (Number(filters.maxNameWords) - 1))
  )
    return "nameLongestWord";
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
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.joinedHour) params.set("joinedHour", filters.joinedHour);
  if (filters.excludeJoinedHour)
    params.set("excludeJoinedHour", filters.excludeJoinedHour);
  if (filters.minCombinedLength)
    params.set("minCombinedLength", filters.minCombinedLength);
  if (filters.maxCombinedLength)
    params.set("maxCombinedLength", filters.maxCombinedLength);
  if (filters.minShortestLength)
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength)
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.joinedMinute) params.set("joinedMinute", filters.joinedMinute);
  if (filters.excludeJoinedMinute)
    params.set("excludeJoinedMinute", filters.excludeJoinedMinute);
  if (filters.minLengthSpread)
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread)
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.joinedSecond) params.set("joinedSecond", filters.joinedSecond);
  if (filters.excludeJoinedSecond)
    params.set("excludeJoinedSecond", filters.excludeJoinedSecond);
  if (filters.minMedianLength)
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength)
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords) params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords) params.set("maxNameWords", filters.maxNameWords);
  if (filters.completeCategory)
    params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory)
    params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.joinedMillisecond)
    params.set("joinedMillisecond", filters.joinedMillisecond);
  if (filters.excludeJoinedMillisecond)
    params.set("excludeJoinedMillisecond", filters.excludeJoinedMillisecond);
  if (filters.tldLength) params.set("tldLength", filters.tldLength);
  if (filters.excludeTldLength)
    params.set("excludeTldLength", filters.excludeTldLength);
  if (filters.minLocalSegments)
    params.set("minLocalSegments", filters.minLocalSegments);
  if (filters.maxLocalSegments)
    params.set("maxLocalSegments", filters.maxLocalSegments);
  if (filters.minEmailWords) params.set("minEmailWords", filters.minEmailWords);
  if (filters.maxEmailWords) params.set("maxEmailWords", filters.maxEmailWords);
  if (filters.minNameLongestWordLength)
    params.set("minNameLongestWordLength", filters.minNameLongestWordLength);
  if (filters.maxNameLongestWordLength)
    params.set("maxNameLongestWordLength", filters.maxNameLongestWordLength);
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
