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
  // 🗓️ 発行年と除外発行年（空欄は指定なし）。
  createdYear: string;
  excludeCreatedYear: string;
  // 🔑 スコープ数の範囲（空欄は指定なし）。
  minScopes: string;
  maxScopes: string;
  // 🔤 名前の文字数の範囲（空欄は指定なし）。
  minNameLength: string;
  maxNameLength: string;
  // 🚫 失効期間の開始・終了日。
  revokedFrom: string;
  revokedTo: string;
  // 🔀 状態×利用有無の複合区分と除外複合区分（空欄はすべて／なし）。
  lifecycle: string;
  excludeLifecycle: string;
  // 🛡️ 権限区分と除外権限区分（空欄はすべて／なし）。
  access: string;
  excludeAccess: string;
  // 🗓️ 最終利用年・失効年とその除外（空欄は指定なし）。
  lastUsedYear: string;
  excludeLastUsedYear: string;
  revokedYear: string;
  excludeRevokedYear: string;
  // 🧩 状態×レート制限有無の複合区分と除外複合区分（空欄はすべて／なし）。
  category: string;
  excludeCategory: string;
  // 🗓️ 発行年月・最終利用年月・失効年月とその除外（空欄は指定なし）。
  createdMonth: string;
  excludeCreatedMonth: string;
  lastUsedMonth: string;
  excludeLastUsedMonth: string;
  revokedMonth: string;
  excludeRevokedMonth: string;
  // 🔤 接頭辞とIDの文字数の範囲（空欄は指定なし）。
  minPrefixLength: string;
  maxPrefixLength: string;
  minIdLength: string;
  maxIdLength: string;
  // 🧭 状態区分（権限区分×利用有無）と除外状態区分（空欄はすべて／なし）。
  stateCategory: string;
  excludeStateCategory: string;
  // 🗓️ 発行曜日・発行日とその除外（空欄は指定なし）。
  createdWeekday: string;
  excludeCreatedWeekday: string;
  createdDay: string;
  excludeCreatedDay: string;
  // 🔤 名前と接頭辞の合計／最長項目／スコープ名合計の文字数の範囲。
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minScopeLength: string;
  maxScopeLength: string;
  // 🧭 詳細区分（状態×権限区分×レート制限有無）と除外詳細区分。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🗓️ 発行時（UTC）とその除外（空欄は指定なし）。
  createdHour: string;
  excludeCreatedHour: string;
  // 🔤 名前・接頭辞・IDの合計／最短項目の文字数の範囲。
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×利用有無）と除外拡張区分（空欄はすべて／なし）。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🗓️ 発行分（UTC）とその除外（空欄は指定なし）。
  createdMinute: string;
  excludeCreatedMinute: string;
  // 🔤 最長項目と最短項目の文字数差の範囲。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外全区分。
  fullCategory: string;
  excludeFullCategory: string;
  // 🗓️ 発行秒（UTC）とその除外（空欄は指定なし）。
  createdSecond: string;
  excludeCreatedSecond: string;
  // 🔤 中央値項目の文字数と名前の単語数の範囲。
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  // 🧩 完全区分（全区分×接頭辞の数字の有無）と除外完全区分。
  completeCategory: string;
  excludeCompleteCategory: string;
  // 🗓️ 発行ミリ秒（UTC）とその除外（空欄は指定なし）。
  createdMillisecond: string;
  excludeCreatedMillisecond: string;
  // 🔤 接頭辞の末尾区画の文字数とその除外（空欄は指定なし）。
  prefixSuffixLength: string;
  excludePrefixSuffixLength: string;
  // 🔤 接頭辞の区分数、名前と接頭辞の単語数、名前の最長単語の文字数の範囲。
  minPrefixSegments: string;
  maxPrefixSegments: string;
  minCombinedWords: string;
  maxCombinedWords: string;
  minNameLongestWordLength: string;
  maxNameLongestWordLength: string;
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
  createdYear: "",
  excludeCreatedYear: "",
  minScopes: "",
  maxScopes: "",
  minNameLength: "",
  maxNameLength: "",
  revokedFrom: "",
  revokedTo: "",
  lifecycle: "",
  excludeLifecycle: "",
  access: "",
  excludeAccess: "",
  lastUsedYear: "",
  excludeLastUsedYear: "",
  revokedYear: "",
  excludeRevokedYear: "",
  category: "",
  excludeCategory: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  lastUsedMonth: "",
  excludeLastUsedMonth: "",
  revokedMonth: "",
  excludeRevokedMonth: "",
  minPrefixLength: "",
  maxPrefixLength: "",
  minIdLength: "",
  maxIdLength: "",
  stateCategory: "",
  excludeStateCategory: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  createdDay: "",
  excludeCreatedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minScopeLength: "",
  maxScopeLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  createdMillisecond: "",
  excludeCreatedMillisecond: "",
  prefixSuffixLength: "",
  excludePrefixSuffixLength: "",
  minPrefixSegments: "",
  maxPrefixSegments: "",
  minCombinedWords: "",
  maxCombinedWords: "",
  minNameLongestWordLength: "",
  maxNameLongestWordLength: "",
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
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.minScopes || filters.maxScopes,
    filters.minNameLength || filters.maxNameLength,
    filters.revokedFrom || filters.revokedTo,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.access,
    filters.excludeAccess,
    filters.lastUsedYear,
    filters.excludeLastUsedYear,
    filters.revokedYear,
    filters.excludeRevokedYear,
    filters.category,
    filters.excludeCategory,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.lastUsedMonth,
    filters.excludeLastUsedMonth,
    filters.revokedMonth,
    filters.excludeRevokedMonth,
    filters.minPrefixLength || filters.maxPrefixLength,
    filters.minIdLength || filters.maxIdLength,
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minScopeLength || filters.maxScopeLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.createdMillisecond,
    filters.excludeCreatedMillisecond,
    filters.prefixSuffixLength,
    filters.excludePrefixSuffixLength,
    filters.minPrefixSegments || filters.maxPrefixSegments,
    filters.minCombinedWords || filters.maxCombinedWords,
    filters.minNameLongestWordLength || filters.maxNameLongestWordLength,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function apiKeyListFilterError(
  filters: ApiKeyListFilters,
):
  | "period"
  | "scope"
  | "rateLimit"
  | "lastUsedPeriod"
  | "createdYear"
  | "scopes"
  | "nameLength"
  | "revokedPeriod"
  | "lifecycle"
  | "access"
  | "lastUsedYear"
  | "revokedYear"
  | "category"
  | "createdMonth"
  | "lastUsedMonth"
  | "revokedMonth"
  | "prefixLength"
  | "idLength"
  | "stateCategory"
  | "createdWeekday"
  | "createdDay"
  | "totalLength"
  | "longestLength"
  | "scopeLength"
  | "detailCategory"
  | "createdHour"
  | "combinedLength"
  | "shortestLength"
  | "extendedCategory"
  | "createdMinute"
  | "lengthSpread"
  | "fullCategory"
  | "createdSecond"
  | "medianLength"
  | "nameWords"
  | "completeCategory"
  | "millisecond"
  | "prefixSuffixLength"
  | "prefixSegments"
  | "combinedWords"
  | "nameLongestWord"
  | null {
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
  if (
    filters.createdYear &&
    filters.createdYear === filters.excludeCreatedYear
  )
    return "createdYear";
  const minScopes = filters.minScopes ? Number(filters.minScopes) : null;
  const maxScopes = filters.maxScopes ? Number(filters.maxScopes) : null;
  if (
    (minScopes !== null &&
      (!Number.isInteger(minScopes) || minScopes < 0 || minScopes > 4)) ||
    (maxScopes !== null &&
      (!Number.isInteger(maxScopes) || maxScopes < 0 || maxScopes > 4)) ||
    (minScopes !== null && maxScopes !== null && minScopes > maxScopes)
  )
    return "scopes";
  const minNameLength = filters.minNameLength
    ? Number(filters.minNameLength)
    : null;
  const maxNameLength = filters.maxNameLength
    ? Number(filters.maxNameLength)
    : null;
  if (
    (minNameLength !== null &&
      (!Number.isInteger(minNameLength) ||
        minNameLength < 0 ||
        minNameLength > 1000)) ||
    (maxNameLength !== null &&
      (!Number.isInteger(maxNameLength) ||
        maxNameLength < 0 ||
        maxNameLength > 1000)) ||
    (minNameLength !== null &&
      maxNameLength !== null &&
      minNameLength > maxNameLength)
  )
    return "nameLength";
  if (
    (filters.revokedFrom &&
      filters.revokedTo &&
      filters.revokedFrom > filters.revokedTo) ||
    (filters.status === "active" &&
      (filters.revokedFrom || filters.revokedTo))
  )
    return "revokedPeriod";
  if (
    (filters.lifecycle &&
      filters.lifecycle === filters.excludeLifecycle) ||
    (filters.lifecycle &&
      filters.status &&
      !filters.lifecycle.startsWith(filters.status)) ||
    (filters.lifecycle &&
      filters.usage &&
      !filters.lifecycle.endsWith(
        filters.usage === "used" ? "-used" : "-unused",
      ))
  )
    return "lifecycle";
  if (filters.access && filters.access === filters.excludeAccess)
    return "access";
  if (
    (filters.lastUsedYear &&
      filters.lastUsedYear === filters.excludeLastUsedYear) ||
    (filters.usage === "unused" && filters.lastUsedYear)
  )
    return "lastUsedYear";
  if (
    (filters.revokedYear &&
      filters.revokedYear === filters.excludeRevokedYear) ||
    (filters.status === "active" && filters.revokedYear)
  )
    return "revokedYear";
  if (
    (filters.category && filters.category === filters.excludeCategory) ||
    (filters.category &&
      filters.status &&
      !filters.category.startsWith(filters.status)) ||
    (filters.category &&
      filters.rateLimit &&
      filters.category.split("-")[1] !== filters.rateLimit) ||
    (filters.category &&
      filters.lifecycle &&
      !filters.category.startsWith(filters.lifecycle.split("-")[0])) ||
    (filters.category.endsWith("unlimited") &&
      (filters.minRateLimit || filters.maxRateLimit))
  )
    return "category";
  if (
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    (filters.createdMonth &&
      filters.createdYear &&
      filters.createdMonth.slice(0, 4) !== filters.createdYear) ||
    (filters.createdMonth &&
      filters.excludeCreatedYear &&
      filters.createdMonth.slice(0, 4) === filters.excludeCreatedYear)
  )
    return "createdMonth";
  if (
    (filters.lastUsedMonth &&
      filters.lastUsedMonth === filters.excludeLastUsedMonth) ||
    (filters.usage === "unused" && filters.lastUsedMonth) ||
    (filters.lastUsedMonth &&
      filters.lastUsedYear &&
      filters.lastUsedMonth.slice(0, 4) !== filters.lastUsedYear) ||
    (filters.lastUsedMonth &&
      filters.excludeLastUsedYear &&
      filters.lastUsedMonth.slice(0, 4) === filters.excludeLastUsedYear)
  )
    return "lastUsedMonth";
  if (
    (filters.revokedMonth &&
      filters.revokedMonth === filters.excludeRevokedMonth) ||
    (filters.status === "active" && filters.revokedMonth) ||
    (filters.revokedMonth &&
      filters.revokedYear &&
      filters.revokedMonth.slice(0, 4) !== filters.revokedYear) ||
    (filters.revokedMonth &&
      filters.excludeRevokedYear &&
      filters.revokedMonth.slice(0, 4) === filters.excludeRevokedYear)
  )
    return "revokedMonth";
  const rangeError = (minValue: string, maxValue: string) => {
    const min = minValue ? Number(minValue) : null;
    const max = maxValue ? Number(maxValue) : null;
    return (
      (min !== null && (!Number.isInteger(min) || min < 0 || min > 1000)) ||
      (max !== null && (!Number.isInteger(max) || max < 0 || max > 1000)) ||
      (min !== null && max !== null && min > max)
    );
  };
  if (rangeError(filters.minPrefixLength, filters.maxPrefixLength))
    return "prefixLength";
  if (rangeError(filters.minIdLength, filters.maxIdLength)) return "idLength";
  if (
    (filters.stateCategory &&
      filters.stateCategory === filters.excludeStateCategory) ||
    (filters.stateCategory &&
      filters.access &&
      filters.stateCategory.split("-")[0] !== filters.access) ||
    (filters.stateCategory &&
      filters.excludeAccess &&
      filters.stateCategory.split("-")[0] === filters.excludeAccess) ||
    (filters.stateCategory &&
      filters.usage &&
      filters.stateCategory.split("-")[1] !== filters.usage) ||
    (filters.stateCategory &&
      filters.lifecycle &&
      !filters.lifecycle.endsWith(
        `-${filters.stateCategory.split("-")[1]}`,
      )) ||
    (filters.excludeStateCategory &&
      filters.access &&
      filters.usage &&
      filters.excludeStateCategory ===
        `${filters.access}-${filters.usage}`)
  )
    return "stateCategory";
  if (
    filters.createdWeekday &&
    filters.createdWeekday === filters.excludeCreatedWeekday
  )
    return "createdWeekday";
  if (
    (filters.createdDay &&
      filters.createdDay === filters.excludeCreatedDay) ||
    (filters.createdDay &&
      filters.createdMonth &&
      Number(filters.createdDay) >
        new Date(
          Date.UTC(
            Number(filters.createdMonth.slice(0, 4)),
            Number(filters.createdMonth.slice(5, 7)),
            0,
          ),
        ).getUTCDate())
  )
    return "createdDay";
  const totalRangeError = (minValue: string, maxValue: string) => {
    const min = minValue ? Number(minValue) : null;
    const max = maxValue ? Number(maxValue) : null;
    return (
      (min !== null && (!Number.isInteger(min) || min < 0 || min > 2000)) ||
      (max !== null && (!Number.isInteger(max) || max < 0 || max > 2000)) ||
      (min !== null && max !== null && min > max)
    );
  };
  if (
    totalRangeError(filters.minTotalLength, filters.maxTotalLength) ||
    (filters.maxTotalLength &&
      ((filters.minNameLength &&
        Number(filters.minNameLength) > Number(filters.maxTotalLength)) ||
        (filters.minPrefixLength &&
          Number(filters.minPrefixLength) > Number(filters.maxTotalLength)))) ||
    (filters.minTotalLength &&
      filters.maxNameLength &&
      filters.maxPrefixLength &&
      Number(filters.minTotalLength) >
        Number(filters.maxNameLength) + Number(filters.maxPrefixLength)) ||
    (filters.minTotalLength &&
      filters.maxLongestLength &&
      Number(filters.minTotalLength) > Number(filters.maxLongestLength) * 2)
  )
    return "totalLength";
  if (
    rangeError(filters.minLongestLength, filters.maxLongestLength) ||
    (filters.maxLongestLength &&
      ((filters.minNameLength &&
        Number(filters.minNameLength) > Number(filters.maxLongestLength)) ||
        (filters.minPrefixLength &&
          Number(filters.minPrefixLength) > Number(filters.maxLongestLength)) ||
        (filters.minIdLength &&
          Number(filters.minIdLength) > Number(filters.maxLongestLength)))) ||
    (filters.minLongestLength &&
      filters.maxNameLength &&
      filters.maxPrefixLength &&
      filters.maxIdLength &&
      Number(filters.minLongestLength) >
        Math.max(
          Number(filters.maxNameLength),
          Number(filters.maxPrefixLength),
          Number(filters.maxIdLength),
        ))
  )
    return "longestLength";
  const scopeRangeError = (minValue: string, maxValue: string) => {
    const min = minValue ? Number(minValue) : null;
    const max = maxValue ? Number(maxValue) : null;
    return (
      (min !== null && (!Number.isInteger(min) || min < 0 || min > 100)) ||
      (max !== null && (!Number.isInteger(max) || max < 0 || max > 100)) ||
      (min !== null && max !== null && min > max)
    );
  };
  if (
    (filters.detailCategory &&
      filters.detailCategory === filters.excludeDetailCategory) ||
    (filters.detailCategory &&
      ((filters.status &&
        !filters.detailCategory.startsWith(`${filters.status}-`)) ||
        (filters.access &&
          filters.detailCategory.split("-")[1] !== filters.access) ||
        (filters.excludeAccess &&
          filters.detailCategory.split("-")[1] === filters.excludeAccess) ||
        (filters.rateLimit &&
          !filters.detailCategory.endsWith(`-${filters.rateLimit}`)) ||
        (filters.lifecycle &&
          !filters.detailCategory.startsWith(
            `${filters.lifecycle.split("-")[0]}-`,
          )) ||
        (filters.category &&
          filters.category !==
            `${filters.detailCategory.split("-")[0]}-${filters.detailCategory.split("-")[2]}`) ||
        (filters.stateCategory &&
          filters.stateCategory.split("-")[0] !==
            filters.detailCategory.split("-")[1]) ||
        (filters.detailCategory.endsWith("-unlimited") &&
          (filters.minRateLimit || filters.maxRateLimit)))) ||
    (filters.excludeDetailCategory &&
      filters.status &&
      filters.access &&
      filters.rateLimit &&
      filters.excludeDetailCategory ===
        `${filters.status}-${filters.access}-${filters.rateLimit}`)
  )
    return "detailCategory";
  if (
    filters.createdHour &&
    filters.createdHour === filters.excludeCreatedHour
  )
    return "createdHour";
  const combinedRangeError = (minValue: string, maxValue: string) => {
    const min = minValue ? Number(minValue) : null;
    const max = maxValue ? Number(maxValue) : null;
    return (
      (min !== null && (!Number.isInteger(min) || min < 0 || min > 3000)) ||
      (max !== null && (!Number.isInteger(max) || max < 0 || max > 3000)) ||
      (min !== null && max !== null && min > max)
    );
  };
  if (
    combinedRangeError(filters.minCombinedLength, filters.maxCombinedLength) ||
    (filters.maxCombinedLength &&
      ((filters.minNameLength &&
        Number(filters.minNameLength) > Number(filters.maxCombinedLength)) ||
        (filters.minPrefixLength &&
          Number(filters.minPrefixLength) > Number(filters.maxCombinedLength)) ||
        (filters.minIdLength &&
          Number(filters.minIdLength) > Number(filters.maxCombinedLength)) ||
        (filters.minTotalLength &&
          Number(filters.minTotalLength) > Number(filters.maxCombinedLength)))) ||
    (filters.minCombinedLength &&
      filters.maxNameLength &&
      filters.maxPrefixLength &&
      filters.maxIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxNameLength) +
          Number(filters.maxPrefixLength) +
          Number(filters.maxIdLength)) ||
    (filters.minCombinedLength &&
      filters.maxTotalLength &&
      filters.maxIdLength &&
      Number(filters.minCombinedLength) >
        Number(filters.maxTotalLength) + Number(filters.maxIdLength)) ||
    (filters.maxCombinedLength &&
      filters.minTotalLength &&
      filters.minIdLength &&
      Number(filters.maxCombinedLength) <
        Number(filters.minTotalLength) + Number(filters.minIdLength)) ||
    (filters.minCombinedLength &&
      filters.maxLongestLength &&
      Number(filters.minCombinedLength) > Number(filters.maxLongestLength) * 3) ||
    (filters.maxCombinedLength &&
      filters.minLongestLength &&
      Number(filters.maxCombinedLength) < Number(filters.minLongestLength)) ||
    (filters.minCombinedLength &&
      filters.maxShortestLength &&
      Number(filters.minCombinedLength) > Number(filters.maxShortestLength) * 3) ||
    (filters.maxCombinedLength &&
      filters.minShortestLength &&
      Number(filters.maxCombinedLength) < Number(filters.minShortestLength) * 3)
  )
    return "combinedLength";
  if (
    rangeError(filters.minShortestLength, filters.maxShortestLength) ||
    (filters.minShortestLength &&
      ((filters.maxNameLength &&
        Number(filters.minShortestLength) > Number(filters.maxNameLength)) ||
        (filters.maxPrefixLength &&
          Number(filters.minShortestLength) > Number(filters.maxPrefixLength)) ||
        (filters.maxIdLength &&
          Number(filters.minShortestLength) > Number(filters.maxIdLength)) ||
        (filters.maxLongestLength &&
          Number(filters.minShortestLength) > Number(filters.maxLongestLength)))) ||
    (filters.maxShortestLength &&
      filters.minNameLength &&
      filters.minPrefixLength &&
      filters.minIdLength &&
      Number(filters.maxShortestLength) <
        Math.min(
          Number(filters.minNameLength),
          Number(filters.minPrefixLength),
          Number(filters.minIdLength),
        ))
  )
    return "shortestLength";
  // 🧩 拡張区分と詳細区分・状態・権限区分・レート制限・複合区分・
  // 制限区分・状態区分・利用有無の矛盾。
  if (filters.extendedCategory) {
    const parts = filters.extendedCategory.split("-");
    const [status, access, limit, usage] = parts;
    const detail = parts.slice(0, 3).join("-");
    if (
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.status && filters.status !== status) ||
      (filters.access && filters.access !== access) ||
      filters.excludeAccess === access ||
      (filters.rateLimit && filters.rateLimit !== limit) ||
      (filters.lifecycle && filters.lifecycle !== `${status}-${usage}`) ||
      filters.excludeLifecycle === `${status}-${usage}` ||
      (filters.category && filters.category !== `${status}-${limit}`) ||
      filters.excludeCategory === `${status}-${limit}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${access}-${usage}`) ||
      filters.excludeStateCategory === `${access}-${usage}` ||
      (filters.usage && filters.usage !== usage) ||
      (limit === "unlimited" &&
        (filters.minRateLimit || filters.maxRateLimit))
    )
      return "extendedCategory";
  }
  // 🧩 他の条件で除外拡張区分に固定される場合も矛盾とする。
  if (filters.excludeExtendedCategory) {
    const usage =
      filters.usage ||
      filters.lifecycle.split("-")[1] ||
      filters.stateCategory.split("-")[1] ||
      "";
    const status =
      filters.status ||
      filters.lifecycle.split("-")[0] ||
      filters.category.split("-")[0] ||
      "";
    const access = filters.access || filters.stateCategory.split("-")[0] || "";
    const limit = filters.rateLimit || filters.category.split("-")[1] || "";
    const determined =
      filters.detailCategory && usage
        ? `${filters.detailCategory}-${usage}`
        : status && access && limit && usage
          ? `${status}-${access}-${limit}-${usage}`
          : "";
    if (determined && determined === filters.excludeExtendedCategory)
      return "extendedCategory";
  }
  if (
    filters.createdMinute &&
    filters.createdMinute === filters.excludeCreatedMinute
  )
    return "createdMinute";
  // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
  const spreadMins = [
    filters.minNameLength,
    filters.minPrefixLength,
    filters.minIdLength,
  ];
  const spreadMaxes = [
    filters.maxNameLength,
    filters.maxPrefixLength,
    filters.maxIdLength,
  ];
  if (
    rangeError(filters.minLengthSpread, filters.maxLengthSpread) ||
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
  // 🧩 全区分と拡張区分・詳細区分・状態・権限区分・レート制限・
  // 複合区分・制限区分・状態区分・利用有無・名前の空白の矛盾。
  if (filters.fullCategory) {
    const spaced = filters.fullCategory.endsWith("-spaced");
    const extended = filters.fullCategory.replace(/-(spaced|compact)$/, "");
    const [status, access, limit, usage] = extended.split("-");
    const detail = extended.split("-").slice(0, 3).join("-");
    if (
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.status && filters.status !== status) ||
      (filters.access && filters.access !== access) ||
      filters.excludeAccess === access ||
      (filters.rateLimit && filters.rateLimit !== limit) ||
      (filters.lifecycle && filters.lifecycle !== `${status}-${usage}`) ||
      filters.excludeLifecycle === `${status}-${usage}` ||
      (filters.category && filters.category !== `${status}-${limit}`) ||
      filters.excludeCategory === `${status}-${limit}` ||
      (filters.stateCategory &&
        filters.stateCategory !== `${access}-${usage}`) ||
      filters.excludeStateCategory === `${access}-${usage}` ||
      (filters.usage && filters.usage !== usage) ||
      (limit === "unlimited" &&
        (filters.minRateLimit || filters.maxRateLimit)) ||
      (spaced && filters.maxNameWords && Number(filters.maxNameWords) < 2) ||
      (!spaced &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2) ||
      (spaced && filters.maxNameLength && Number(filters.maxNameLength) < 2)
    )
      return "fullCategory";
  }
  // 🧩 他の条件で除外全区分に固定される場合も矛盾とする。
  if (filters.excludeFullCategory) {
    const spaced = filters.excludeFullCategory.endsWith("-spaced");
    const extended = filters.excludeFullCategory.replace(
      /-(spaced|compact)$/,
      "",
    );
    const usage =
      filters.usage ||
      filters.lifecycle.split("-")[1] ||
      filters.stateCategory.split("-")[1] ||
      "";
    const status =
      filters.status ||
      filters.lifecycle.split("-")[0] ||
      filters.category.split("-")[0] ||
      "";
    const access = filters.access || filters.stateCategory.split("-")[0] || "";
    const limit = filters.rateLimit || filters.category.split("-")[1] || "";
    const determinedExtended =
      filters.extendedCategory ||
      (filters.detailCategory && usage
        ? `${filters.detailCategory}-${usage}`
        : status && access && limit && usage
          ? `${status}-${access}-${limit}-${usage}`
          : "");
    const determinedSpaced =
      filters.minNameWords && Number(filters.minNameWords) >= 2
        ? true
        : filters.maxNameWords && Number(filters.maxNameWords) <= 1
          ? false
          : undefined;
    if (determinedExtended === extended && determinedSpaced === spaced)
      return "fullCategory";
  }
  if (
    filters.createdSecond &&
    filters.createdSecond === filters.excludeCreatedSecond
  )
    return "createdSecond";
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾。
  const medianMins = [
    filters.minNameLength,
    filters.minPrefixLength,
    filters.minIdLength,
  ]
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  const medianMaxes = [
    filters.maxNameLength,
    filters.maxPrefixLength,
    filters.maxIdLength,
  ]
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  if (
    rangeError(filters.minMedianLength, filters.maxMedianLength) ||
    (filters.minMedianLength &&
      filters.maxLongestLength &&
      Number(filters.minMedianLength) > Number(filters.maxLongestLength)) ||
    (filters.maxMedianLength &&
      filters.minShortestLength &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength &&
      medianMaxes.length >= 2 &&
      Number(filters.minMedianLength) > medianMaxes[medianMaxes.length - 2]) ||
    (filters.maxMedianLength &&
      medianMins.length >= 2 &&
      Number(filters.maxMedianLength) < medianMins[1]) ||
    (filters.minMedianLength &&
      filters.maxCombinedLength &&
      Number(filters.minMedianLength) * 2 > Number(filters.maxCombinedLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread))
  )
    return "medianLength";
  // 🔤 名前の単語数と名前文字数の矛盾。
  if (
    rangeError(filters.minNameWords, filters.maxNameWords) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 1 &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) < Number(filters.minNameWords) * 2 - 1) ||
    (filters.maxNameWords === "0" &&
      filters.minNameLength &&
      Number(filters.minNameLength) >= 1)
  )
    return "nameWords";
  // 🧩 完全区分と全区分・拡張区分・詳細区分・状態・権限区分・
  // レート制限・複合区分・制限区分・状態区分・利用有無・名前の空白・
  // 接頭辞の数字の矛盾。
  if (filters.completeCategory) {
    const digit = filters.completeCategory.endsWith("-prefix-digit");
    const full = filters.completeCategory.replace(/-prefix-(digit|nodigit)$/, "");
    const spaced = full.endsWith("-spaced");
    const extended = full.replace(/-(spaced|compact)$/, "");
    const [status, access, limit, usage] = extended.split("-");
    const detail = extended.split("-").slice(0, 3).join("-");
    if (
      filters.completeCategory === filters.excludeCompleteCategory ||
      (filters.fullCategory && filters.fullCategory !== full) ||
      filters.excludeFullCategory === full ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (filters.status && filters.status !== status) ||
      (filters.access && filters.access !== access) ||
      filters.excludeAccess === access ||
      (filters.rateLimit && filters.rateLimit !== limit) ||
      (filters.lifecycle && filters.lifecycle !== `${status}-${usage}`) ||
      filters.excludeLifecycle === `${status}-${usage}` ||
      (filters.category && filters.category !== `${status}-${limit}`) ||
      filters.excludeCategory === `${status}-${limit}` ||
      (filters.stateCategory && filters.stateCategory !== `${access}-${usage}`) ||
      filters.excludeStateCategory === `${access}-${usage}` ||
      (filters.usage && filters.usage !== usage) ||
      (limit === "unlimited" &&
        (filters.minRateLimit || filters.maxRateLimit)) ||
      (spaced && filters.maxNameWords && Number(filters.maxNameWords) < 2) ||
      (!spaced && filters.minNameWords && Number(filters.minNameWords) >= 2) ||
      (spaced && filters.maxNameLength && Number(filters.maxNameLength) < 2) ||
      (digit && filters.maxPrefixLength === "0")
    )
      return "completeCategory";
  }
  // 🧩 他の条件で除外完全区分に固定される場合も矛盾とする。
  if (filters.excludeCompleteCategory) {
    const digit = filters.excludeCompleteCategory.endsWith("-prefix-digit");
    const excludedFull = filters.excludeCompleteCategory.replace(
      /-prefix-(digit|nodigit)$/,
      "",
    );
    const usage =
      filters.usage ||
      filters.lifecycle.split("-")[1] ||
      filters.stateCategory.split("-")[1] ||
      "";
    const status =
      filters.status ||
      filters.lifecycle.split("-")[0] ||
      filters.category.split("-")[0] ||
      "";
    const access = filters.access || filters.stateCategory.split("-")[0] || "";
    const limit = filters.rateLimit || filters.category.split("-")[1] || "";
    const determinedExtended =
      filters.extendedCategory ||
      (filters.detailCategory && usage
        ? `${filters.detailCategory}-${usage}`
        : status && access && limit && usage
          ? `${status}-${access}-${limit}-${usage}`
          : "");
    const determinedSpaced =
      filters.minNameWords && Number(filters.minNameWords) >= 2
        ? true
        : filters.maxNameWords && Number(filters.maxNameWords) <= 1
          ? false
          : undefined;
    const determinedFull =
      filters.fullCategory ||
      (determinedExtended && determinedSpaced !== undefined
        ? `${determinedExtended}-${determinedSpaced ? "spaced" : "compact"}`
        : "");
    const determinedDigit =
      filters.maxPrefixLength === "0" ? false : undefined;
    if (determinedFull === excludedFull && determinedDigit === digit)
      return "completeCategory";
  }
  if (
    filters.createdMillisecond &&
    filters.createdMillisecond === filters.excludeCreatedMillisecond
  )
    return "millisecond";
  // 🔤 接頭辞の末尾区画の文字数と接頭辞文字数の矛盾。
  if (
    (filters.prefixSuffixLength &&
      filters.prefixSuffixLength === filters.excludePrefixSuffixLength) ||
    (filters.prefixSuffixLength &&
      filters.maxPrefixLength &&
      Number(filters.prefixSuffixLength) > Number(filters.maxPrefixLength)) ||
    (filters.prefixSuffixLength &&
      Number(filters.prefixSuffixLength) >= 1 &&
      filters.maxPrefixLength === "0")
  )
    return "prefixSuffixLength";
  // 🔤 接頭辞の区分数と接頭辞文字数の矛盾。
  if (
    rangeError(filters.minPrefixSegments, filters.maxPrefixSegments) ||
    (filters.minPrefixSegments &&
      Number(filters.minPrefixSegments) >= 1 &&
      filters.maxPrefixLength &&
      Number(filters.maxPrefixLength) <
        2 * Number(filters.minPrefixSegments) - 1) ||
    (filters.maxPrefixSegments === "0" &&
      filters.minPrefixLength &&
      Number(filters.minPrefixLength) >= 1)
  )
    return "prefixSegments";
  // 🔤 名前と接頭辞の単語数と名前の単語数・接頭辞の区分数の矛盾。
  if (
    rangeError(filters.minCombinedWords, filters.maxCombinedWords) ||
    (filters.minCombinedWords &&
      filters.maxNameWords &&
      filters.maxPrefixSegments &&
      Number(filters.minCombinedWords) >
        Number(filters.maxNameWords) + Number(filters.maxPrefixSegments)) ||
    (filters.maxCombinedWords &&
      filters.minNameWords &&
      filters.minPrefixSegments &&
      Number(filters.maxCombinedWords) <
        Number(filters.minNameWords) + Number(filters.minPrefixSegments))
  )
    return "combinedWords";
  // 🔤 名前の最長単語と名前文字数・名前の単語数の矛盾。
  if (
    rangeError(
      filters.minNameLongestWordLength,
      filters.maxNameLongestWordLength,
    ) ||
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
  if (
    scopeRangeError(filters.minScopeLength, filters.maxScopeLength) ||
    (filters.maxScopes &&
      filters.minScopeLength &&
      Number(filters.minScopeLength) > Number(filters.maxScopes) * 5) ||
    (filters.minScopes &&
      filters.maxScopeLength &&
      Number(filters.maxScopeLength) < Number(filters.minScopes) * 3)
  )
    return "scopeLength";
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
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.minScopes) params.set("minScopes", filters.minScopes);
  if (filters.maxScopes) params.set("maxScopes", filters.maxScopes);
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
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
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle)
    params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.access) params.set("access", filters.access);
  if (filters.excludeAccess)
    params.set("excludeAccess", filters.excludeAccess);
  if (filters.lastUsedYear) params.set("lastUsedYear", filters.lastUsedYear);
  if (filters.excludeLastUsedYear)
    params.set("excludeLastUsedYear", filters.excludeLastUsedYear);
  if (filters.revokedYear) params.set("revokedYear", filters.revokedYear);
  if (filters.excludeRevokedYear)
    params.set("excludeRevokedYear", filters.excludeRevokedYear);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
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
  if (filters.minPrefixLength)
    params.set("minPrefixLength", filters.minPrefixLength);
  if (filters.maxPrefixLength)
    params.set("maxPrefixLength", filters.maxPrefixLength);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.stateCategory)
    params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory)
    params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.createdWeekday)
    params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday)
    params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay)
    params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.minTotalLength)
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength)
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength)
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength)
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minScopeLength)
    params.set("minScopeLength", filters.minScopeLength);
  if (filters.maxScopeLength)
    params.set("maxScopeLength", filters.maxScopeLength);
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour)
    params.set("excludeCreatedHour", filters.excludeCreatedHour);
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
  if (filters.minLengthSpread)
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread)
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond)
    params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond)
    params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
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
  if (filters.prefixSuffixLength)
    params.set("prefixSuffixLength", filters.prefixSuffixLength);
  if (filters.excludePrefixSuffixLength)
    params.set("excludePrefixSuffixLength", filters.excludePrefixSuffixLength);
  if (filters.minPrefixSegments)
    params.set("minPrefixSegments", filters.minPrefixSegments);
  if (filters.maxPrefixSegments)
    params.set("maxPrefixSegments", filters.maxPrefixSegments);
  if (filters.minCombinedWords)
    params.set("minCombinedWords", filters.minCombinedWords);
  if (filters.maxCombinedWords)
    params.set("maxCombinedWords", filters.maxCombinedWords);
  if (filters.minNameLongestWordLength)
    params.set("minNameLongestWordLength", filters.minNameLongestWordLength);
  if (filters.maxNameLongestWordLength)
    params.set("maxNameLongestWordLength", filters.maxNameLongestWordLength);
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
