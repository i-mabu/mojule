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
  // 🧩 状態区分（ロール×状態×発行日時記録）と除外状態区分。
  stateCategory: string;
  excludeStateCategory: string;
  // 🗓️ 発行曜日・期限曜日（UTC、0=日曜）とその除外。
  createdWeekday: string;
  excludeCreatedWeekday: string;
  expiresWeekday: string;
  excludeExpiresWeekday: string;
  // 🗓️ 発行日・期限日（UTC、1〜31）とその除外。
  createdDay: string;
  excludeCreatedDay: string;
  expiresDay: string;
  excludeExpiresDay: string;
  // 🔤 名前とメールの合計／最長項目／ドメインのラベル数の範囲。
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minDomainLabels: string;
  maxDomainLabels: string;
  // 🧩 詳細区分（ロール×状態×発行日時記録×ドメイン形状）と除外詳細区分。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🕒 発行時・期限時（UTC、0〜23）とその除外。
  createdHour: string;
  excludeCreatedHour: string;
  expiresHour: string;
  excludeExpiresHour: string;
  // 🔤 名前・@より前・ドメインの合計／最短項目の文字数範囲。
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外拡張区分。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🕒 発行分・期限分（UTC、0〜59）とその除外。
  createdMinute: string;
  excludeCreatedMinute: string;
  expiresMinute: string;
  excludeExpiresMinute: string;
  // 🔤 最長項目と最短項目の文字数差の範囲。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×@より前のドットの有無）と除外全区分。
  fullCategory: string;
  excludeFullCategory: string;
  // 🕒 発行秒・期限秒（UTC、0〜59）とその除外。
  createdSecond: string;
  excludeCreatedSecond: string;
  expiresSecond: string;
  excludeExpiresSecond: string;
  // 🔤 中央値項目（名前・@より前・ドメインの真ん中）の文字数範囲。
  minMedianLength: string;
  maxMedianLength: string;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords: string;
  maxNameWords: string;
  // 🧩 完全区分（全区分×ドメインの数字の有無）と除外完全区分。
  completeCategory: string;
  excludeCompleteCategory: string;
  // 🕒 発行ミリ秒・期限ミリ秒（UTC、0〜999）とその除外。
  createdMillisecond: string;
  excludeCreatedMillisecond: string;
  expiresMillisecond: string;
  excludeExpiresMillisecond: string;
  // 📧 トップレベルドメインの文字数と除外。
  tldLength: string;
  excludeTldLength: string;
  // 🔤 @より前の区分数・名前の最長単語の文字数の範囲。
  minLocalSegments: string;
  maxLocalSegments: string;
  minNameLongestWordLength: string;
  maxNameLongestWordLength: string;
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
  stateCategory: "",
  excludeStateCategory: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  expiresWeekday: "",
  excludeExpiresWeekday: "",
  createdDay: "",
  excludeCreatedDay: "",
  expiresDay: "",
  excludeExpiresDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minDomainLabels: "",
  maxDomainLabels: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  expiresHour: "",
  excludeExpiresHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  expiresMinute: "",
  excludeExpiresMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  expiresSecond: "",
  excludeExpiresSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  createdMillisecond: "",
  excludeCreatedMillisecond: "",
  expiresMillisecond: "",
  excludeExpiresMillisecond: "",
  tldLength: "",
  excludeTldLength: "",
  minLocalSegments: "",
  maxLocalSegments: "",
  minNameLongestWordLength: "",
  maxNameLongestWordLength: "",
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
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.expiresWeekday,
    filters.excludeExpiresWeekday,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.expiresDay,
    filters.excludeExpiresDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minDomainLabels || filters.maxDomainLabels,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.expiresHour,
    filters.excludeExpiresHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.expiresMinute,
    filters.excludeExpiresMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.expiresSecond,
    filters.excludeExpiresSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.createdMillisecond,
    filters.excludeCreatedMillisecond,
    filters.expiresMillisecond,
    filters.excludeExpiresMillisecond,
    filters.tldLength,
    filters.excludeTldLength,
    filters.minLocalSegments || filters.maxLocalSegments,
    filters.minNameLongestWordLength || filters.maxNameLongestWordLength,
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
  | "stateCategory"
  | "createdWeekday"
  | "expiresWeekday"
  | "createdDay"
  | "expiresDay"
  | "totalLength"
  | "longestLength"
  | "domainLabels"
  | "detailCategory"
  | "createdHour"
  | "expiresHour"
  | "combinedLength"
  | "shortestLength"
  | "extendedCategory"
  | "createdMinute"
  | "expiresMinute"
  | "lengthSpread"
  | "fullCategory"
  | "createdSecond"
  | "expiresSecond"
  | "medianLength"
  | "nameWords"
  | "completeCategory"
  | "createdMillisecond"
  | "expiresMillisecond"
  | "tldLength"
  | "localSegments"
  | "nameLongestWord"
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
  if (
    filters.stateCategory &&
    filters.stateCategory === filters.excludeStateCategory
  )
    return "stateCategory";
  if (filters.stateCategory) {
    const [role, status, record] = filters.stateCategory.split("-");
    if (
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record) ||
      (filters.lifecycle && filters.lifecycle !== `${role}-${status}`) ||
      filters.excludeLifecycle === `${role}-${status}` ||
      (filters.category && filters.category !== `${status}-${record}`) ||
      filters.excludeCategory === `${status}-${record}`
    )
      return "stateCategory";
  }
  if (filters.excludeStateCategory) {
    const [role, status, record] = filters.excludeStateCategory.split("-");
    if (
      (filters.role === role &&
        filters.status === status &&
        filters.createdRecord === record) ||
      (filters.lifecycle === `${role}-${status}` &&
        filters.createdRecord === record) ||
      (filters.category === `${status}-${record}` && filters.role === role)
    )
      return "stateCategory";
  }
  if (
    (filters.createdWeekday &&
      filters.createdWeekday === filters.excludeCreatedWeekday) ||
    (filters.createdRecord === "missing" &&
      (filters.createdWeekday || filters.excludeCreatedWeekday))
  )
    return "createdWeekday";
  if (
    filters.expiresWeekday &&
    filters.expiresWeekday === filters.excludeExpiresWeekday
  )
    return "expiresWeekday";
  // 🗓️ 発行日・期限日はその年月に無い日を指定できない。
  const dayFitsMonth = (month: string, day: string) => {
    if (!month || !day) return true;
    const year = Number(month.slice(0, 4));
    const monthNumber = Number(month.slice(5, 7));
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return Number(day) <= days[monthNumber - 1];
  };
  if (
    (filters.createdDay && filters.createdDay === filters.excludeCreatedDay) ||
    (filters.createdRecord === "missing" &&
      (filters.createdDay || filters.excludeCreatedDay)) ||
    !dayFitsMonth(filters.createdMonth, filters.createdDay)
  )
    return "createdDay";
  if (
    (filters.expiresDay && filters.expiresDay === filters.excludeExpiresDay) ||
    !dayFitsMonth(filters.expiresMonth, filters.expiresDay)
  )
    return "expiresDay";
  if (
    (filters.minTotalLength &&
      filters.maxTotalLength &&
      Number(filters.minTotalLength) > Number(filters.maxTotalLength)) ||
    (filters.maxTotalLength &&
      Number(filters.minNameLength || 0) +
        Number(filters.minEmailLength || 0) >
        Number(filters.maxTotalLength)) ||
    (filters.minTotalLength &&
      filters.maxNameLength &&
      filters.maxEmailLength &&
      Number(filters.minTotalLength) >
        Number(filters.maxNameLength) + Number(filters.maxEmailLength))
  )
    return "totalLength";
  if (
    (filters.minLongestLength &&
      filters.maxLongestLength &&
      Number(filters.minLongestLength) > Number(filters.maxLongestLength)) ||
    (filters.maxLongestLength &&
      (Number(filters.minNameLength || 0) >
        Number(filters.maxLongestLength) ||
        Number(filters.minLocalLength || 0) >
          Number(filters.maxLongestLength) ||
        Number(filters.minDomainLength || 0) >
          Number(filters.maxLongestLength))) ||
    (filters.minLongestLength &&
      filters.maxNameLength &&
      filters.maxLocalLength &&
      filters.maxDomainLength &&
      Number(filters.minLongestLength) >
        Math.max(
          Number(filters.maxNameLength),
          Number(filters.maxLocalLength),
          Number(filters.maxDomainLength),
        )) ||
    (filters.minLongestLength &&
      filters.maxTotalLength &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength))
  )
    return "longestLength";
  if (
    (filters.minDomainLabels &&
      filters.maxDomainLabels &&
      Number(filters.minDomainLabels) > Number(filters.maxDomainLabels)) ||
    (filters.domain &&
      ((filters.minDomainLabels &&
        filters.domain.trim().toLowerCase().split(".").length <
          Number(filters.minDomainLabels)) ||
        (filters.maxDomainLabels &&
          filters.domain.trim().toLowerCase().split(".").length >
            Number(filters.maxDomainLabels)))) ||
    (filters.minDomainLabels &&
      Number(filters.minDomainLabels) >= 1 &&
      filters.maxDomainLength === "0") ||
    (filters.maxDomainLabels === "0" &&
      filters.minDomainLength &&
      Number(filters.minDomainLength) >= 1)
  )
    return "domainLabels";
  // 🧩 詳細区分とロール・状態・記録・複合／記録／状態区分・ドメイン形状。
  const shapeFromLabels =
    filters.minDomainLabels && Number(filters.minDomainLabels) >= 3
      ? "multi"
      : filters.maxDomainLabels && Number(filters.maxDomainLabels) <= 2
        ? "single"
        : "";
  const shapeFromDomain = filters.domain
    ? filters.domain.trim().toLowerCase().split(".").length >= 3
      ? "multi"
      : "single"
    : "";
  const shapeFixed = shapeFromLabels || shapeFromDomain;
  if (
    filters.detailCategory &&
    filters.detailCategory === filters.excludeDetailCategory
  )
    return "detailCategory";
  if (filters.detailCategory) {
    const [role, status, record, shape] = filters.detailCategory.split("-");
    if (
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record) ||
      (filters.lifecycle && filters.lifecycle !== `${role}-${status}`) ||
      filters.excludeLifecycle === `${role}-${status}` ||
      (filters.category && filters.category !== `${status}-${record}`) ||
      filters.excludeCategory === `${status}-${record}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${role}-${status}-${record}`) ||
      filters.excludeStateCategory === `${role}-${status}-${record}` ||
      (shapeFixed && shapeFixed !== shape)
    )
      return "detailCategory";
  }
  if (filters.excludeDetailCategory) {
    const [role, status, record, shape] =
      filters.excludeDetailCategory.split("-");
    if (
      (filters.role === role &&
        filters.status === status &&
        filters.createdRecord === record &&
        shapeFixed === shape) ||
      (filters.stateCategory === `${role}-${status}-${record}` &&
        shapeFixed === shape) ||
      (filters.lifecycle === `${role}-${status}` &&
        filters.createdRecord === record &&
        shapeFixed === shape) ||
      (filters.category === `${status}-${record}` &&
        filters.role === role &&
        shapeFixed === shape)
    )
      return "detailCategory";
  }
  if (
    (filters.createdHour &&
      filters.createdHour === filters.excludeCreatedHour) ||
    (filters.createdRecord === "missing" &&
      (filters.createdHour || filters.excludeCreatedHour))
  )
    return "createdHour";
  if (
    filters.expiresHour &&
    filters.expiresHour === filters.excludeExpiresHour
  )
    return "expiresHour";
  if (
    (filters.minCombinedLength &&
      filters.maxCombinedLength &&
      Number(filters.minCombinedLength) > Number(filters.maxCombinedLength)) ||
    (filters.maxCombinedLength &&
      Number(filters.minNameLength || 0) +
        Number(filters.minLocalLength || 0) +
        Number(filters.minDomainLength || 0) >
        Number(filters.maxCombinedLength)) ||
    (filters.minCombinedLength &&
      filters.maxNameLength &&
      filters.maxLocalLength &&
      filters.maxDomainLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxNameLength) +
          Number(filters.maxLocalLength) +
          Number(filters.maxDomainLength)) ||
    (filters.minCombinedLength &&
      filters.maxTotalLength &&
      Number(filters.minCombinedLength) > Number(filters.maxTotalLength)) ||
    (filters.maxCombinedLength &&
      filters.minTotalLength &&
      Number(filters.minTotalLength) > Number(filters.maxCombinedLength) + 1)
  )
    return "combinedLength";
  if (
    (filters.minShortestLength &&
      filters.maxShortestLength &&
      Number(filters.minShortestLength) > Number(filters.maxShortestLength)) ||
    (filters.minShortestLength &&
      ((filters.maxNameLength &&
        Number(filters.minShortestLength) > Number(filters.maxNameLength)) ||
        (filters.maxLocalLength &&
          Number(filters.minShortestLength) > Number(filters.maxLocalLength)) ||
        (filters.maxDomainLength &&
          Number(filters.minShortestLength) > Number(filters.maxDomainLength)))) ||
    (filters.minShortestLength &&
      filters.maxLongestLength &&
      Number(filters.minShortestLength) > Number(filters.maxLongestLength)) ||
    (filters.minShortestLength &&
      filters.maxCombinedLength &&
      Number(filters.minShortestLength) * 3 >
        Number(filters.maxCombinedLength))
  )
    return "shortestLength";
  // 🧩 拡張区分と詳細区分・ロール・状態・記録・複合／記録／状態区分・
  // ドメイン形状・名前の空白の矛盾。
  if (filters.extendedCategory) {
    const parts = filters.extendedCategory.split("-");
    const [role, status, record, shape, spacing] = parts;
    const detail = parts.slice(0, 4).join("-");
    if (
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record) ||
      (filters.lifecycle && filters.lifecycle !== `${role}-${status}`) ||
      filters.excludeLifecycle === `${role}-${status}` ||
      (filters.category && filters.category !== `${status}-${record}`) ||
      filters.excludeCategory === `${status}-${record}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${role}-${status}-${record}`) ||
      filters.excludeStateCategory === `${role}-${status}-${record}` ||
      (shapeFixed && shapeFixed !== shape) ||
      (spacing === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2)
    )
      return "extendedCategory";
  }
  // 🧩 詳細区分と名前形状で除外拡張区分に固定される場合も矛盾とする。
  if (filters.excludeExtendedCategory) {
    const determinedDetail =
      filters.detailCategory ||
      (filters.role &&
      filters.status &&
      filters.createdRecord &&
      shapeFixed
        ? `${filters.role}-${filters.status}-${filters.createdRecord}-${shapeFixed}`
        : filters.stateCategory && shapeFixed
          ? `${filters.stateCategory}-${shapeFixed}`
          : filters.lifecycle && filters.createdRecord && shapeFixed
            ? `${filters.lifecycle}-${filters.createdRecord}-${shapeFixed}`
            : filters.category && filters.role && shapeFixed
              ? `${filters.role}-${filters.category}-${shapeFixed}`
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
    (filters.createdMinute &&
      filters.createdMinute === filters.excludeCreatedMinute) ||
    (filters.createdRecord === "missing" &&
      (filters.createdMinute || filters.excludeCreatedMinute))
  )
    return "createdMinute";
  if (
    filters.expiresMinute &&
    filters.expiresMinute === filters.excludeExpiresMinute
  )
    return "expiresMinute";
  if (
    filters.minLengthSpread &&
    filters.maxLengthSpread &&
    Number(filters.minLengthSpread) > Number(filters.maxLengthSpread)
  )
    return "lengthSpread";
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  const spreadMins = [
    filters.minNameLength,
    filters.minLocalLength,
    filters.minDomainLength,
  ];
  const spreadMaxes = [
    filters.maxNameLength,
    filters.maxLocalLength,
    filters.maxDomainLength,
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
  // 🧩 全区分と拡張区分・詳細区分・ロール・状態・記録・複合／記録／状態区分・
  // ドメイン形状・名前の空白・@より前のドットの矛盾。
  if (filters.fullCategory) {
    const dotted = filters.fullCategory.endsWith("-dotted");
    const extended = filters.fullCategory.replace(/-(dotted|plain)$/, "");
    const parts = extended.split("-");
    const [role, status, record, shape, spacing] = parts;
    const detail = parts.slice(0, 4).join("-");
    if (
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.role && filters.role !== role) ||
      filters.excludeRole === role ||
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record) ||
      (filters.lifecycle && filters.lifecycle !== `${role}-${status}`) ||
      filters.excludeLifecycle === `${role}-${status}` ||
      (filters.category && filters.category !== `${status}-${record}`) ||
      filters.excludeCategory === `${status}-${record}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${role}-${status}-${record}`) ||
      filters.excludeStateCategory === `${role}-${status}-${record}` ||
      (shapeFixed && shapeFixed !== shape) ||
      (spacing === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (spacing === "spaced" && filters.maxNameWords === "0") ||
      (spacing === "compact" &&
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
      (filters.role && filters.status && filters.createdRecord && shapeFixed
        ? `${filters.role}-${filters.status}-${filters.createdRecord}-${shapeFixed}`
        : filters.stateCategory && shapeFixed
          ? `${filters.stateCategory}-${shapeFixed}`
          : filters.lifecycle && filters.createdRecord && shapeFixed
            ? `${filters.lifecycle}-${filters.createdRecord}-${shapeFixed}`
            : filters.category && filters.role && shapeFixed
              ? `${filters.role}-${filters.category}-${shapeFixed}`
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
    (filters.createdSecond &&
      filters.createdSecond === filters.excludeCreatedSecond) ||
    (filters.createdRecord === "missing" &&
      (filters.createdSecond || filters.excludeCreatedSecond))
  )
    return "createdSecond";
  if (
    filters.expiresSecond &&
    filters.expiresSecond === filters.excludeExpiresSecond
  )
    return "expiresSecond";
  if (
    filters.minMedianLength &&
    filters.maxMedianLength &&
    Number(filters.minMedianLength) > Number(filters.maxMedianLength)
  )
    return "medianLength";
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の範囲の矛盾。
  const medianMins = [
    filters.minNameLength,
    filters.minLocalLength,
    filters.minDomainLength,
  ]
    .filter(Boolean)
    .map(Number);
  const medianMaxes = [
    filters.maxNameLength,
    filters.maxLocalLength,
    filters.maxDomainLength,
  ]
    .filter(Boolean)
    .map(Number);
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
      Number(filters.minMedianLength) * 2 >
        Number(filters.maxCombinedLength)) ||
    (filters.minMedianLength &&
      filters.maxTotalLength &&
      Number(filters.minMedianLength) > Number(filters.maxTotalLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread)) ||
    (filters.maxMedianLength &&
      filters.minLongestLength &&
      filters.maxLengthSpread &&
      Number(filters.minLongestLength) - Number(filters.maxMedianLength) >
        Number(filters.maxLengthSpread))
  )
    return "medianLength";
  if (
    filters.minNameWords &&
    filters.maxNameWords &&
    Number(filters.minNameWords) > Number(filters.maxNameWords)
  )
    return "nameWords";
  // 🔤 名前の単語数と名前文字数・名前の空白の矛盾。
  if (
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 1 &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) < 2 * Number(filters.minNameWords) - 1) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 2 &&
      filters.extendedCategory.endsWith("-compact")) ||
    (filters.maxNameWords === "0" &&
      filters.extendedCategory.endsWith("-spaced"))
  )
    return "nameWords";
  // 🧩 完全区分と全区分・拡張区分・詳細区分・ロール・状態・記録・複合／記録／状態区分・ドメイン形状・名前の空白・@より前のドット・ドメインの数字の矛盾。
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
    const full = filters.completeCategory.replace(
      /-domain-(digit|nodigit)$/,
      "",
    );
    const dotted = full.endsWith("-dotted");
    const extended = full.replace(/-(dotted|plain)$/, "");
    const parts = extended.split("-");
    const [role, status, record, shape, spacing] = parts;
    const detail = parts.slice(0, 4).join("-");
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
      (filters.status && filters.status !== status) ||
      filters.excludeStatus === status ||
      (filters.createdRecord && filters.createdRecord !== record) ||
      (filters.lifecycle && filters.lifecycle !== `${role}-${status}`) ||
      filters.excludeLifecycle === `${role}-${status}` ||
      (filters.category && filters.category !== `${status}-${record}`) ||
      filters.excludeCategory === `${status}-${record}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${role}-${status}-${record}`) ||
      filters.excludeStateCategory === `${role}-${status}-${record}` ||
      (shapeFixed && shapeFixed !== shape) ||
      (determinedDigit && determinedDigit !== digit) ||
      (digit === "domain-digit" && filters.maxDomainLength === "0") ||
      (spacing === "spaced" &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (spacing === "spaced" && filters.maxNameWords === "0") ||
      (spacing === "compact" &&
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
      (filters.role && filters.status && filters.createdRecord && shapeFixed
        ? `${filters.role}-${filters.status}-${filters.createdRecord}-${shapeFixed}`
        : filters.stateCategory && shapeFixed
          ? `${filters.stateCategory}-${shapeFixed}`
          : filters.lifecycle && filters.createdRecord && shapeFixed
            ? `${filters.lifecycle}-${filters.createdRecord}-${shapeFixed}`
            : filters.category && filters.role && shapeFixed
              ? `${filters.role}-${filters.category}-${shapeFixed}`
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
    (filters.createdMillisecond &&
      filters.createdMillisecond === filters.excludeCreatedMillisecond) ||
    (filters.createdRecord === "missing" &&
      (filters.createdMillisecond || filters.excludeCreatedMillisecond))
  )
    return "createdMillisecond";
  if (
    filters.expiresMillisecond &&
    filters.expiresMillisecond === filters.excludeExpiresMillisecond
  )
    return "expiresMillisecond";
  // 📧 トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の矛盾。
  if (filters.tldLength && filters.tldLength === filters.excludeTldLength)
    return "tldLength";
  if (filters.domain) {
    const tld = [...filters.domain.trim().toLowerCase().split(".").at(-1)!]
      .length;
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
    (filters.minLocalSegments &&
      filters.maxLocalSegments &&
      Number(filters.minLocalSegments) > Number(filters.maxLocalSegments)) ||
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
    (filters.minNameLongestWordLength &&
      filters.maxNameLongestWordLength &&
      Number(filters.minNameLongestWordLength) >
        Number(filters.maxNameLongestWordLength)) ||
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
  if (filters.stateCategory) params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory)
    params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.createdWeekday)
    params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday)
    params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.expiresWeekday)
    params.set("expiresWeekday", filters.expiresWeekday);
  if (filters.excludeExpiresWeekday)
    params.set("excludeExpiresWeekday", filters.excludeExpiresWeekday);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay)
    params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.expiresDay) params.set("expiresDay", filters.expiresDay);
  if (filters.excludeExpiresDay)
    params.set("excludeExpiresDay", filters.excludeExpiresDay);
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
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour)
    params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.expiresHour) params.set("expiresHour", filters.expiresHour);
  if (filters.excludeExpiresHour)
    params.set("excludeExpiresHour", filters.excludeExpiresHour);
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
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute)
    params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.expiresMinute) params.set("expiresMinute", filters.expiresMinute);
  if (filters.excludeExpiresMinute)
    params.set("excludeExpiresMinute", filters.excludeExpiresMinute);
  if (filters.minLengthSpread)
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread)
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond)
    params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.expiresSecond) params.set("expiresSecond", filters.expiresSecond);
  if (filters.excludeExpiresSecond)
    params.set("excludeExpiresSecond", filters.excludeExpiresSecond);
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
  if (filters.createdMillisecond)
    params.set("createdMillisecond", filters.createdMillisecond);
  if (filters.excludeCreatedMillisecond)
    params.set("excludeCreatedMillisecond", filters.excludeCreatedMillisecond);
  if (filters.expiresMillisecond)
    params.set("expiresMillisecond", filters.expiresMillisecond);
  if (filters.excludeExpiresMillisecond)
    params.set("excludeExpiresMillisecond", filters.excludeExpiresMillisecond);
  if (filters.tldLength) params.set("tldLength", filters.tldLength);
  if (filters.excludeTldLength)
    params.set("excludeTldLength", filters.excludeTldLength);
  if (filters.minLocalSegments)
    params.set("minLocalSegments", filters.minLocalSegments);
  if (filters.maxLocalSegments)
    params.set("maxLocalSegments", filters.maxLocalSegments);
  if (filters.minNameLongestWordLength)
    params.set("minNameLongestWordLength", filters.minNameLongestWordLength);
  if (filters.maxNameLongestWordLength)
    params.set("maxNameLongestWordLength", filters.maxNameLongestWordLength);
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
