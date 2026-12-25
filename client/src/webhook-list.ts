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
  // 🧩 状態区分（状態×利用有無×同名の有無）とその除外。
  stateCategory: string;
  excludeStateCategory: string;
  // 🗓️ 発行・最終利用・失効曜日（UTC、0=日曜）とその除外。
  createdWeekday: string;
  excludeCreatedWeekday: string;
  lastUsedWeekday: string;
  excludeLastUsedWeekday: string;
  revokedWeekday: string;
  excludeRevokedWeekday: string;
  // 🗓️ 発行・最終利用・失効日（UTC、1〜31）とその除外。
  createdDay: string;
  excludeCreatedDay: string;
  lastUsedDay: string;
  excludeLastUsedDay: string;
  revokedDay: string;
  excludeRevokedDay: string;
  // 🔤 合計・最長項目（名前・公開接頭辞・ID）とレシピ ID の文字数範囲。
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minRecipeIdLength: string;
  maxRecipeIdLength: string;
  // 🧩 詳細区分（状態×利用有無×同名の有無×同接頭辞の有無）とその除外。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🕐 発行・最終利用・失効時（UTC、0〜23）とその除外。
  createdHour: string;
  excludeCreatedHour: string;
  lastUsedHour: string;
  excludeLastUsedHour: string;
  revokedHour: string;
  excludeRevokedHour: string;
  // 🔤 合計（名前・公開接頭辞・ID・レシピ ID）と最短項目の文字数範囲。
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）とその除外。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🕐 発行・最終利用・失効分（UTC、0〜59）とその除外。
  createdMinute: string;
  excludeCreatedMinute: string;
  lastUsedMinute: string;
  excludeLastUsedMinute: string;
  revokedMinute: string;
  excludeRevokedMinute: string;
  // 🔤 文字数差（最長−最短）の範囲。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×公開接頭辞の数字の有無）とその除外。
  fullCategory: string;
  excludeFullCategory: string;
  // 🕒 発行・最終利用・失効秒（UTC、0〜59）とその除外。
  createdSecond: string;
  excludeCreatedSecond: string;
  lastUsedSecond: string;
  excludeLastUsedSecond: string;
  revokedSecond: string;
  excludeRevokedSecond: string;
  // 🔤 中央値項目（名前・公開接頭辞・IDの真ん中）の文字数範囲。
  minMedianLength: string;
  maxMedianLength: string;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords: string;
  maxNameWords: string;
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
  stateCategory: "",
  excludeStateCategory: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  lastUsedWeekday: "",
  excludeLastUsedWeekday: "",
  revokedWeekday: "",
  excludeRevokedWeekday: "",
  createdDay: "",
  excludeCreatedDay: "",
  lastUsedDay: "",
  excludeLastUsedDay: "",
  revokedDay: "",
  excludeRevokedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minRecipeIdLength: "",
  maxRecipeIdLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  lastUsedHour: "",
  excludeLastUsedHour: "",
  revokedHour: "",
  excludeRevokedHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  lastUsedMinute: "",
  excludeLastUsedMinute: "",
  revokedMinute: "",
  excludeRevokedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  lastUsedSecond: "",
  excludeLastUsedSecond: "",
  revokedSecond: "",
  excludeRevokedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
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
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.lastUsedWeekday,
    filters.excludeLastUsedWeekday,
    filters.revokedWeekday,
    filters.excludeRevokedWeekday,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.lastUsedDay,
    filters.excludeLastUsedDay,
    filters.revokedDay,
    filters.excludeRevokedDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minRecipeIdLength || filters.maxRecipeIdLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.lastUsedHour,
    filters.excludeLastUsedHour,
    filters.revokedHour,
    filters.excludeRevokedHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.lastUsedMinute,
    filters.excludeLastUsedMinute,
    filters.revokedMinute,
    filters.excludeRevokedMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.lastUsedSecond,
    filters.excludeLastUsedSecond,
    filters.revokedSecond,
    filters.excludeRevokedSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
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
  | "state-category"
  | "weekday"
  | "day"
  | "totalLength"
  | "longestLength"
  | "recipeIdLength"
  | "detail-category"
  | "hour"
  | "combinedLength"
  | "shortestLength"
  | "extended-category"
  | "created-minute"
  | "last-used-minute"
  | "revoked-minute"
  | "length-spread"
  | "full-category"
  | "created-second"
  | "last-used-second"
  | "revoked-second"
  | "medianLength"
  | "nameWords"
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
      (usage === "unused" && filters.lastUsedMonth) ||
      (status === "active" && (filters.revokedWeekday || filters.revokedDay)) ||
      (usage === "unused" && (filters.lastUsedWeekday || filters.lastUsedDay)) ||
      (status === "active" && filters.revokedHour) ||
      (usage === "unused" && filters.lastUsedHour)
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
  // 🧩 状態区分と他の条件の矛盾を送信前に知らせる。
  if (filters.stateCategory) {
    const [status, usage] = filters.stateCategory.split("-");
    const lifecycle = `${status}-${usage}`;
    if (
      filters.stateCategory === filters.excludeStateCategory ||
      (filters.status && filters.status !== status) ||
      (filters.usage && filters.usage !== usage) ||
      filters.excludeStatus === status ||
      filters.excludeUsage === usage ||
      (filters.lifecycle && filters.lifecycle !== lifecycle) ||
      filters.excludeLifecycle === lifecycle ||
      (status === "active" &&
        (filters.revokedFrom ||
          filters.revokedTo ||
          filters.revokedYear ||
          filters.revokedMonth ||
          filters.revokedWeekday ||
          filters.revokedDay ||
          filters.minLifetimeDays ||
          filters.maxLifetimeDays)) ||
      (usage === "unused" &&
        (filters.lastFrom ||
          filters.lastTo ||
          filters.lastUsedYear ||
          filters.lastUsedMonth ||
          filters.lastUsedWeekday ||
          filters.lastUsedDay ||
          filters.lastUsedHour)) ||
      (status === "active" && filters.revokedHour)
    )
      return "state-category";
  }
  // 🗓️ 曜日・日とその除外の重なり、記録なしとの矛盾。
  const weekdayPairs: Array<[string, string]> = [
    [filters.createdWeekday, filters.excludeCreatedWeekday],
    [filters.lastUsedWeekday, filters.excludeLastUsedWeekday],
    [filters.revokedWeekday, filters.excludeRevokedWeekday],
  ];
  if (weekdayPairs.some(([value, excluded]) => value && value === excluded))
    return "weekday";
  if (
    (filters.usage === "unused" || filters.excludeUsage === "used") &&
    filters.lastUsedWeekday
  )
    return "weekday";
  if (
    (filters.status === "active" || filters.excludeStatus === "revoked") &&
    filters.revokedWeekday
  )
    return "weekday";
  const dayPairs: Array<[string, string, string]> = [
    [filters.createdDay, filters.excludeCreatedDay, filters.createdMonth],
    [filters.lastUsedDay, filters.excludeLastUsedDay, filters.lastUsedMonth],
    [filters.revokedDay, filters.excludeRevokedDay, filters.revokedMonth],
  ];
  const dayExists = (month: string, day: string) => {
    if (!month || !day) return true;
    const monthNumber = Number(month.slice(5, 7));
    const maxDay =
      monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
    return Number(day) <= maxDay;
  };
  if (
    dayPairs.some(
      ([value, excluded, month]) =>
        (value && value === excluded) || !dayExists(month, value),
    )
  )
    return "day";
  if (
    (filters.usage === "unused" || filters.excludeUsage === "used") &&
    filters.lastUsedDay
  )
    return "day";
  if (
    (filters.status === "active" || filters.excludeStatus === "revoked") &&
    filters.revokedDay
  )
    return "day";
  // 🔤 合計・最長項目と個別文字数範囲の矛盾。
  const lengthMins = [
    filters.minNameLength,
    filters.minPrefixLength,
    filters.minIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const lengthMaxes = [
    filters.maxNameLength,
    filters.maxPrefixLength,
    filters.maxIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const sumMins = lengthMins.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );
  if (
    (filters.maxTotalLength && sumMins > Number(filters.maxTotalLength)) ||
    (filters.minTotalLength &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minTotalLength) >
        lengthMaxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (filters.minTotalLength &&
      filters.maxLongestLength &&
      Number(filters.minTotalLength) > Number(filters.maxLongestLength) * 3)
  )
    return "totalLength";
  if (
    (filters.maxLongestLength &&
      lengthMins.some(
        (value) =>
          value !== undefined && value > Number(filters.maxLongestLength),
      )) ||
    (filters.minLongestLength &&
      lengthMaxes.every((value) => value !== undefined) &&
      Number(filters.minLongestLength) >
        Math.max(...lengthMaxes.map((value) => value ?? 0))) ||
    (filters.minLongestLength &&
      filters.maxTotalLength &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength))
  )
    return "longestLength";
  // 🧩 詳細区分と他の条件の矛盾を送信前に知らせる。
  if (filters.detailCategory) {
    const [status, usage, , nameShared] = filters.detailCategory.split("-");
    const lifecycle = `${status}-${usage}`;
    const stateCategory = `${lifecycle}-${nameShared}`;
    if (
      filters.detailCategory === filters.excludeDetailCategory ||
      (filters.status && filters.status !== status) ||
      (filters.usage && filters.usage !== usage) ||
      filters.excludeStatus === status ||
      filters.excludeUsage === usage ||
      (filters.lifecycle && filters.lifecycle !== lifecycle) ||
      filters.excludeLifecycle === lifecycle ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      filters.excludeStateCategory === stateCategory ||
      (status === "active" &&
        (filters.revokedFrom ||
          filters.revokedTo ||
          filters.revokedYear ||
          filters.revokedMonth ||
          filters.revokedWeekday ||
          filters.revokedDay ||
          filters.revokedHour ||
          filters.minLifetimeDays ||
          filters.maxLifetimeDays)) ||
      (usage === "unused" &&
        (filters.lastFrom ||
          filters.lastTo ||
          filters.lastUsedYear ||
          filters.lastUsedMonth ||
          filters.lastUsedWeekday ||
          filters.lastUsedDay ||
          filters.lastUsedHour))
    )
      return "detail-category";
  }
  // 🕐 時とその除外の重なり、記録なしとの矛盾。
  const hourPairs: Array<[string, string]> = [
    [filters.createdHour, filters.excludeCreatedHour],
    [filters.lastUsedHour, filters.excludeLastUsedHour],
    [filters.revokedHour, filters.excludeRevokedHour],
  ];
  if (hourPairs.some(([value, excluded]) => value && value === excluded))
    return "hour";
  if (
    (filters.usage === "unused" || filters.excludeUsage === "used") &&
    filters.lastUsedHour
  )
    return "hour";
  if (
    (filters.status === "active" || filters.excludeStatus === "revoked") &&
    filters.revokedHour
  )
    return "hour";
  // 🔤 合計（レシピ ID 含む）・最短と個別・合計・最長の矛盾。
  const combinedMins = [
    filters.minNameLength,
    filters.minPrefixLength,
    filters.minIdLength,
    filters.minRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const combinedMaxes = [
    filters.maxNameLength,
    filters.maxPrefixLength,
    filters.maxIdLength,
    filters.maxRecipeIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  if (
    (filters.maxCombinedLength &&
      combinedMins.reduce<number>((sum, value) => sum + (value ?? 0), 0) >
        Number(filters.maxCombinedLength)) ||
    (filters.minCombinedLength &&
      combinedMaxes.every((value) => value !== undefined) &&
      Number(filters.minCombinedLength) >
        combinedMaxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
    (filters.minCombinedLength &&
      filters.maxTotalLength &&
      filters.maxRecipeIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxTotalLength) + Number(filters.maxRecipeIdLength)) ||
    (filters.maxCombinedLength &&
      filters.minTotalLength &&
      filters.minRecipeIdLength &&
      Number(filters.minTotalLength) + Number(filters.minRecipeIdLength) >
        Number(filters.maxCombinedLength)) ||
    (filters.minCombinedLength &&
      filters.maxLongestLength &&
      filters.maxRecipeIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxLongestLength) * 3 +
          Number(filters.maxRecipeIdLength)) ||
    (filters.minCombinedLength &&
      filters.maxShortestLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxShortestLength) * 4)
  )
    return "combinedLength";
  if (
    (filters.maxShortestLength &&
      combinedMins.some(
        (value) =>
          value !== undefined && value > Number(filters.maxShortestLength),
      )) ||
    (filters.minShortestLength &&
      combinedMaxes.every((value) => value !== undefined) &&
      Number(filters.minShortestLength) >
        Math.min(...combinedMaxes.map((value) => value ?? 0))) ||
    (filters.minShortestLength &&
      filters.maxLongestLength &&
      Number(filters.minShortestLength) > Number(filters.maxLongestLength)) ||
    (filters.minShortestLength &&
      filters.maxTotalLength &&
      Number(filters.minShortestLength) * 3 > Number(filters.maxTotalLength)) ||
    (filters.minShortestLength &&
      filters.maxCombinedLength &&
      Number(filters.minShortestLength) * 4 > Number(filters.maxCombinedLength))
  )
    return "shortestLength";
  // 🧩 拡張区分と他の条件の矛盾を送信前に知らせる。
  const parseExtended = (value: string) => {
    const spaced = value.endsWith("-spaced");
    const detail = value.replace(/-(spaced|compact)$/, "");
    const [status, usage, , nameShared] = detail.split("-");
    return { spaced, detail, status, usage, nameShared };
  };
  if (
    filters.extendedCategory &&
    filters.extendedCategory === filters.excludeExtendedCategory
  )
    return "extended-category";
  if (filters.extendedCategory) {
    const ext = parseExtended(filters.extendedCategory);
    const lifecycle = `${ext.status}-${ext.usage}`;
    const stateCategory = `${lifecycle}-${ext.nameShared}`;
    if (
      (filters.detailCategory && filters.detailCategory !== ext.detail) ||
      filters.excludeDetailCategory === ext.detail ||
      (filters.status && filters.status !== ext.status) ||
      (filters.usage && filters.usage !== ext.usage) ||
      filters.excludeStatus === ext.status ||
      filters.excludeUsage === ext.usage ||
      (filters.lifecycle && filters.lifecycle !== lifecycle) ||
      filters.excludeLifecycle === lifecycle ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      filters.excludeStateCategory === stateCategory ||
      (ext.status === "active" &&
        (filters.revokedFrom ||
          filters.revokedTo ||
          filters.revokedYear ||
          filters.revokedMonth ||
          filters.revokedWeekday ||
          filters.revokedDay ||
          filters.revokedHour ||
          filters.revokedMinute ||
          filters.revokedSecond ||
          filters.minLifetimeDays ||
          filters.maxLifetimeDays)) ||
      (ext.usage === "unused" &&
        (filters.lastFrom ||
          filters.lastTo ||
          filters.lastUsedYear ||
          filters.lastUsedMonth ||
          filters.lastUsedWeekday ||
          filters.lastUsedDay ||
          filters.lastUsedHour ||
          filters.lastUsedMinute ||
          filters.lastUsedSecond)) ||
      (ext.spaced &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (ext.spaced && filters.maxNameWords === "0") ||
      (!ext.spaced &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2)
    )
      return "extended-category";
  }
  if (filters.excludeExtendedCategory) {
    const excluded = parseExtended(filters.excludeExtendedCategory);
    if (
      !excluded.spaced &&
      filters.detailCategory === excluded.detail &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) <= 1
    )
      return "extended-category";
  }
  // 🕐 分とその除外の重なり、記録なしとの矛盾。
  if (
    filters.createdMinute &&
    filters.createdMinute === filters.excludeCreatedMinute
  )
    return "created-minute";
  const unusedCategory = [
    filters.lifecycle,
    filters.stateCategory,
    filters.detailCategory,
    filters.extendedCategory,
  ].some((value) => value && value.split("-")[1] === "unused");
  const activeCategory = [
    filters.lifecycle,
    filters.stateCategory,
    filters.detailCategory,
    filters.extendedCategory,
  ].some((value) => value && value.split("-")[0] === "active");
  if (
    (filters.lastUsedMinute &&
      filters.lastUsedMinute === filters.excludeLastUsedMinute) ||
    (filters.lastUsedMinute &&
      (filters.usage === "unused" ||
        filters.excludeUsage === "used" ||
        unusedCategory))
  )
    return "last-used-minute";
  if (
    (filters.revokedMinute &&
      filters.revokedMinute === filters.excludeRevokedMinute) ||
    (filters.revokedMinute &&
      (filters.status === "active" ||
        filters.excludeStatus === "revoked" ||
        activeCategory))
  )
    return "revoked-minute";
  // 🔤 文字数差と個別・合計・最長・最短の矛盾。
  const spreadMins = combinedMins;
  const spreadMaxes = combinedMaxes;
  const minSpread = filters.minLengthSpread
    ? Number(filters.minLengthSpread)
    : undefined;
  const maxSpread = filters.maxLengthSpread
    ? Number(filters.maxLengthSpread)
    : undefined;
  if (
    (minSpread !== undefined &&
      maxSpread !== undefined &&
      minSpread > maxSpread) ||
    (minSpread !== undefined &&
      filters.maxCombinedLength &&
      minSpread > Number(filters.maxCombinedLength)) ||
    (minSpread !== undefined &&
      filters.minShortestLength &&
      filters.maxCombinedLength &&
      minSpread + Number(filters.minShortestLength) * 4 >
        Number(filters.maxCombinedLength)) ||
    (minSpread !== undefined &&
      filters.maxLongestLength &&
      filters.maxRecipeIdLength &&
      minSpread >
        Math.max(
          Number(filters.maxLongestLength),
          Number(filters.maxRecipeIdLength),
        )) ||
    (minSpread !== undefined &&
      spreadMaxes.every((value) => value !== undefined) &&
      minSpread > Math.max(...spreadMaxes.map((value) => value ?? 0))) ||
    (maxSpread !== undefined &&
      filters.minCombinedLength &&
      filters.maxShortestLength &&
      maxSpread <
        Math.ceil(Number(filters.minCombinedLength) / 4) -
          Number(filters.maxShortestLength)) ||
    (maxSpread !== undefined &&
      filters.minLongestLength &&
      filters.maxShortestLength &&
      maxSpread <
        Number(filters.minLongestLength) - Number(filters.maxShortestLength)) ||
    (maxSpread !== undefined &&
      spreadMins.some(
        (min, i) =>
          min !== undefined &&
          spreadMaxes.some(
            (max, j) => i !== j && max !== undefined && min - max > maxSpread,
          ),
      ))
  )
    return "length-spread";
  // 🧩 全区分と他の条件の矛盾を送信前に知らせる。
  const parseFull = (value: string) => {
    const digit = value.endsWith("-prefix-digit");
    const extended = value.replace(/-prefix-(digit|nodigit)$/, "");
    const ext = parseExtended(extended);
    return { digit, extended, ...ext };
  };
  if (filters.fullCategory) {
    const full = parseFull(filters.fullCategory);
    const lifecycle = `${full.status}-${full.usage}`;
    const stateCategory = `${lifecycle}-${full.nameShared}`;
    if (
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory &&
        filters.extendedCategory !== full.extended) ||
      filters.excludeExtendedCategory === full.extended ||
      (filters.detailCategory && filters.detailCategory !== full.detail) ||
      filters.excludeDetailCategory === full.detail ||
      (filters.status && filters.status !== full.status) ||
      (filters.usage && filters.usage !== full.usage) ||
      filters.excludeStatus === full.status ||
      filters.excludeUsage === full.usage ||
      (filters.lifecycle && filters.lifecycle !== lifecycle) ||
      filters.excludeLifecycle === lifecycle ||
      (filters.stateCategory && filters.stateCategory !== stateCategory) ||
      filters.excludeStateCategory === stateCategory ||
      (full.status === "active" &&
        (filters.revokedFrom ||
          filters.revokedTo ||
          filters.revokedYear ||
          filters.revokedMonth ||
          filters.revokedWeekday ||
          filters.revokedDay ||
          filters.revokedHour ||
          filters.revokedMinute ||
          filters.revokedSecond ||
          filters.minLifetimeDays ||
          filters.maxLifetimeDays)) ||
      (full.usage === "unused" &&
        (filters.lastFrom ||
          filters.lastTo ||
          filters.lastUsedYear ||
          filters.lastUsedMonth ||
          filters.lastUsedWeekday ||
          filters.lastUsedDay ||
          filters.lastUsedHour ||
          filters.lastUsedMinute ||
          filters.lastUsedSecond)) ||
      (full.spaced &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2) ||
      (full.spaced && filters.maxNameWords === "0") ||
      (!full.spaced &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2) ||
      (full.digit &&
        filters.maxPrefixLength &&
        Number(filters.maxPrefixLength) < 1)
    )
      return "full-category";
  }
  if (filters.excludeFullCategory) {
    const excluded = parseFull(filters.excludeFullCategory);
    if (
      !excluded.digit &&
      filters.extendedCategory === excluded.extended &&
      filters.maxPrefixLength &&
      Number(filters.maxPrefixLength) <= 0
    )
      return "full-category";
  }
  // 🕒 秒とその除外の重なり、記録なしとの矛盾。
  if (
    filters.createdSecond &&
    filters.createdSecond === filters.excludeCreatedSecond
  )
    return "created-second";
  const unusedCategory8 = [
    filters.lifecycle,
    filters.stateCategory,
    filters.detailCategory,
    filters.extendedCategory,
    filters.fullCategory,
  ].some((value) => value && value.split("-")[1] === "unused");
  const activeCategory8 = [
    filters.lifecycle,
    filters.stateCategory,
    filters.detailCategory,
    filters.extendedCategory,
    filters.fullCategory,
  ].some((value) => value && value.split("-")[0] === "active");
  if (
    (filters.lastUsedSecond &&
      filters.lastUsedSecond === filters.excludeLastUsedSecond) ||
    (filters.lastUsedSecond &&
      (filters.usage === "unused" ||
        filters.excludeUsage === "used" ||
        unusedCategory8))
  )
    return "last-used-second";
  if (
    (filters.revokedSecond &&
      filters.revokedSecond === filters.excludeRevokedSecond) ||
    (filters.revokedSecond &&
      (filters.status === "active" ||
        filters.excludeStatus === "revoked" ||
        activeCategory8))
  )
    return "revoked-second";
  // 🔤 中央値項目と個別・合計・最短・文字数差の矛盾。
  const medianMins = [
    filters.minNameLength,
    filters.minPrefixLength,
    filters.minIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  const medianMaxes = [
    filters.maxNameLength,
    filters.maxPrefixLength,
    filters.maxIdLength,
  ].map((value) => (value ? Number(value) : undefined));
  if (
    (filters.minMedianLength &&
      filters.maxMedianLength &&
      Number(filters.minMedianLength) > Number(filters.maxMedianLength)) ||
    (filters.minMedianLength &&
      medianMaxes.every((value) => value !== undefined) &&
      Number(filters.minMedianLength) >
        [...medianMaxes.map((value) => value ?? 0)].sort((a, b) => a - b)[1]) ||
    (filters.maxMedianLength &&
      medianMins.every((value) => value !== undefined) &&
      Number(filters.maxMedianLength) <
        [...medianMins.map((value) => value ?? 0)].sort((a, b) => a - b)[1]) ||
    (filters.minMedianLength &&
      filters.maxCombinedLength &&
      Number(filters.minMedianLength) > Number(filters.maxCombinedLength)) ||
    (filters.maxMedianLength &&
      filters.minShortestLength &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread))
  )
    return "medianLength";
  // 🔤 名前の単語数と名前文字数・名前の空白の矛盾。
  if (
    (filters.minNameWords &&
      filters.maxNameWords &&
      Number(filters.minNameWords) > Number(filters.maxNameWords)) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 1 &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) < 2 * Number(filters.minNameWords) - 1) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 2 &&
      (filters.extendedCategory.endsWith("-compact") ||
        filters.fullCategory.includes("-compact-prefix-"))) ||
    (filters.maxNameWords === "0" &&
      (filters.extendedCategory.endsWith("-spaced") ||
        filters.fullCategory.includes("-spaced-prefix-")))
  )
    return "nameWords";
  const rangeReversed = (min: string, max: string) =>
    Boolean(min) && Boolean(max) && Number(min) > Number(max);
  if (rangeReversed(filters.minTotalLength, filters.maxTotalLength))
    return "totalLength";
  if (rangeReversed(filters.minLongestLength, filters.maxLongestLength))
    return "longestLength";
  if (rangeReversed(filters.minRecipeIdLength, filters.maxRecipeIdLength))
    return "recipeIdLength";
  if (rangeReversed(filters.minCombinedLength, filters.maxCombinedLength))
    return "combinedLength";
  if (rangeReversed(filters.minShortestLength, filters.maxShortestLength))
    return "shortestLength";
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
  if (filters.stateCategory) params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory) params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.createdWeekday) params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday) params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.lastUsedWeekday) params.set("lastUsedWeekday", filters.lastUsedWeekday);
  if (filters.excludeLastUsedWeekday) params.set("excludeLastUsedWeekday", filters.excludeLastUsedWeekday);
  if (filters.revokedWeekday) params.set("revokedWeekday", filters.revokedWeekday);
  if (filters.excludeRevokedWeekday) params.set("excludeRevokedWeekday", filters.excludeRevokedWeekday);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay) params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.lastUsedDay) params.set("lastUsedDay", filters.lastUsedDay);
  if (filters.excludeLastUsedDay) params.set("excludeLastUsedDay", filters.excludeLastUsedDay);
  if (filters.revokedDay) params.set("revokedDay", filters.revokedDay);
  if (filters.excludeRevokedDay) params.set("excludeRevokedDay", filters.excludeRevokedDay);
  if (filters.minTotalLength) params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength) params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength) params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength) params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minRecipeIdLength) params.set("minRecipeIdLength", filters.minRecipeIdLength);
  if (filters.maxRecipeIdLength) params.set("maxRecipeIdLength", filters.maxRecipeIdLength);
  if (filters.detailCategory) params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory) params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour) params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.lastUsedHour) params.set("lastUsedHour", filters.lastUsedHour);
  if (filters.excludeLastUsedHour) params.set("excludeLastUsedHour", filters.excludeLastUsedHour);
  if (filters.revokedHour) params.set("revokedHour", filters.revokedHour);
  if (filters.excludeRevokedHour) params.set("excludeRevokedHour", filters.excludeRevokedHour);
  if (filters.minCombinedLength) params.set("minCombinedLength", filters.minCombinedLength);
  if (filters.maxCombinedLength) params.set("maxCombinedLength", filters.maxCombinedLength);
  if (filters.minShortestLength) params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength) params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.extendedCategory) params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory) params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute) params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.lastUsedMinute) params.set("lastUsedMinute", filters.lastUsedMinute);
  if (filters.excludeLastUsedMinute) params.set("excludeLastUsedMinute", filters.excludeLastUsedMinute);
  if (filters.revokedMinute) params.set("revokedMinute", filters.revokedMinute);
  if (filters.excludeRevokedMinute) params.set("excludeRevokedMinute", filters.excludeRevokedMinute);
  if (filters.minLengthSpread) params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread) params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory) params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond) params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.lastUsedSecond) params.set("lastUsedSecond", filters.lastUsedSecond);
  if (filters.excludeLastUsedSecond) params.set("excludeLastUsedSecond", filters.excludeLastUsedSecond);
  if (filters.revokedSecond) params.set("revokedSecond", filters.revokedSecond);
  if (filters.excludeRevokedSecond) params.set("excludeRevokedSecond", filters.excludeRevokedSecond);
  if (filters.minMedianLength) params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength) params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords) params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords) params.set("maxNameWords", filters.maxNameWords);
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
