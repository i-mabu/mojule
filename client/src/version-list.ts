// 🕘 レシピのバージョン履歴の絞り込み条件
// 画面の入力を版履歴 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface VersionListFilters {
  query: string;
  match: string;
  source: string;
  excludeSource: string;
  state: string;
  excludeState: string;
  moduleId: string;
  excludeModuleId: string;
  tag: string;
  excludeTag: string;
  hasDescription: string;
  hasTags: string;
  timeout: string;
  excludeTimeout: string;
  savedYear: string;
  excludeSavedYear: string;
  lifecycle: string;
  excludeLifecycle: string;
  savedMonth: string;
  excludeSavedMonth: string;
  minRestoredFrom: string;
  maxRestoredFrom: string;
  minConfigNodes: string;
  maxConfigNodes: string;
  minTagLength: string;
  maxTagLength: string;
  category: string;
  excludeCategory: string;
  savedYearMonth: string;
  excludeSavedYearMonth: string;
  minModuleIdLength: string;
  maxModuleIdLength: string;
  minConfigLength: string;
  maxConfigLength: string;
  detailCategory: string;
  excludeDetailCategory: string;
  savedWeekday: string;
  excludeSavedWeekday: string;
  savedDay: string;
  excludeSavedDay: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  extendedCategory: string;
  excludeExtendedCategory: string;
  savedHour: string;
  excludeSavedHour: string;
  minShortestLength: string;
  maxShortestLength: string;
  fullCategory: string;
  excludeFullCategory: string;
  savedMinute: string;
  excludeSavedMinute: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  completeCategory: string;
  excludeCompleteCategory: string;
  savedSecond: string;
  excludeSavedSecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  minDescriptionWords: string;
  maxDescriptionWords: string;
  minTags: string;
  maxTags: string;
  minModules: string;
  maxModules: string;
  minTimeoutSeconds: string;
  maxTimeoutSeconds: string;
  minNameLength: string;
  maxNameLength: string;
  minDescriptionLength: string;
  maxDescriptionLength: string;
  sort: string;
  from: string;
  to: string;
  minVersion: string;
  maxVersion: string;
  minSteps: string;
  maxSteps: string;
}

export type VersionListPeriod = "all" | "today" | "past7" | "past30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyVersionListFilters: VersionListFilters = {
  query: "",
  match: "all",
  source: "",
  excludeSource: "",
  state: "",
  excludeState: "",
  moduleId: "",
  excludeModuleId: "",
  tag: "",
  excludeTag: "",
  hasDescription: "",
  hasTags: "",
  timeout: "",
  excludeTimeout: "",
  savedYear: "",
  excludeSavedYear: "",
  lifecycle: "",
  excludeLifecycle: "",
  savedMonth: "",
  excludeSavedMonth: "",
  minRestoredFrom: "",
  maxRestoredFrom: "",
  minConfigNodes: "",
  maxConfigNodes: "",
  minTagLength: "",
  maxTagLength: "",
  category: "",
  excludeCategory: "",
  savedYearMonth: "",
  excludeSavedYearMonth: "",
  minModuleIdLength: "",
  maxModuleIdLength: "",
  minConfigLength: "",
  maxConfigLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  savedWeekday: "",
  excludeSavedWeekday: "",
  savedDay: "",
  excludeSavedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  savedHour: "",
  excludeSavedHour: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  savedMinute: "",
  excludeSavedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  savedSecond: "",
  excludeSavedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  minDescriptionWords: "",
  maxDescriptionWords: "",
  minTags: "",
  maxTags: "",
  minModules: "",
  maxModules: "",
  minTimeoutSeconds: "",
  maxTimeoutSeconds: "",
  minNameLength: "",
  maxNameLength: "",
  minDescriptionLength: "",
  maxDescriptionLength: "",
  sort: "version-desc",
  from: "",
  to: "",
  minVersion: "",
  maxVersion: "",
  minSteps: "",
  maxSteps: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const versionListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う保存期間を日付欄へ入れる。終了日は常に今日にする。
export function versionListPeriodRange(
  period: VersionListPeriod,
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

// 🔎 有効な条件の数。期間・版の範囲・ステップ数の範囲は各 1 件と数える。
export function activeVersionListFilterCount(
  filters: VersionListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.source,
    filters.excludeSource,
    filters.state,
    filters.excludeState,
    filters.moduleId,
    filters.excludeModuleId,
    filters.tag,
    filters.excludeTag,
    filters.hasDescription,
    filters.hasTags,
    filters.timeout,
    filters.excludeTimeout,
    filters.savedYear,
    filters.excludeSavedYear,
    filters.lifecycle,
    filters.excludeLifecycle,
    filters.savedMonth,
    filters.excludeSavedMonth,
    filters.minRestoredFrom || filters.maxRestoredFrom,
    filters.minConfigNodes || filters.maxConfigNodes,
    filters.minTagLength || filters.maxTagLength,
    filters.category,
    filters.excludeCategory,
    filters.savedYearMonth,
    filters.excludeSavedYearMonth,
    filters.minModuleIdLength || filters.maxModuleIdLength,
    filters.minConfigLength || filters.maxConfigLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.savedWeekday,
    filters.excludeSavedWeekday,
    filters.savedDay,
    filters.excludeSavedDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.savedHour,
    filters.excludeSavedHour,
    filters.minShortestLength || filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.savedMinute,
    filters.excludeSavedMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.savedSecond,
    filters.excludeSavedSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
    filters.minDescriptionWords || filters.maxDescriptionWords,
    filters.minTags || filters.maxTags,
    filters.minModules || filters.maxModules,
    filters.minTimeoutSeconds || filters.maxTimeoutSeconds,
    filters.minNameLength || filters.maxNameLength,
    filters.minDescriptionLength || filters.maxDescriptionLength,
    filters.sort === "version-desc" ? "" : filters.sort,
    filters.from || filters.to,
    filters.minVersion || filters.maxVersion,
    filters.minSteps || filters.maxSteps,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転・重なりだけを知らせる。
export function versionListFilterError(
  filters: VersionListFilters,
):
  | "period"
  | "version"
  | "steps"
  | "tags"
  | "source"
  | "state"
  | "module"
  | "tag"
  | "timeout"
  | "year"
  | "modules"
  | "timeoutRange"
  | "nameLength"
  | "descriptionLength"
  | "lifecycle"
  | "month"
  | "restoredFrom"
  | "configNodes"
  | "tagLength"
  | "category"
  | "savedYearMonth"
  | "moduleIdLength"
  | "configLength"
  | "detailCategory"
  | "savedWeekday"
  | "savedDay"
  | "totalLength"
  | "longestLength"
  | "extendedCategory"
  | "savedHour"
  | "shortestLength"
  | "fullCategory"
  | "savedMinute"
  | "lengthSpread"
  | "completeCategory"
  | "savedSecond"
  | "medianLength"
  | "nameWords"
  | "descriptionWords"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (
    filters.minVersion &&
    filters.maxVersion &&
    Number(filters.minVersion) > Number(filters.maxVersion)
  )
    return "version";
  if (
    filters.minSteps &&
    filters.maxSteps &&
    Number(filters.minSteps) > Number(filters.maxSteps)
  )
    return "steps";
  if (
    filters.minTags &&
    filters.maxTags &&
    Number(filters.minTags) > Number(filters.maxTags)
  )
    return "tags";
  if (filters.source && filters.source === filters.excludeSource)
    return "source";
  if (filters.state && filters.state === filters.excludeState)
    return "state";
  if (filters.moduleId && filters.moduleId === filters.excludeModuleId)
    return "module";
  if (
    filters.tag &&
    filters.tag.toLowerCase() === filters.excludeTag.toLowerCase()
  )
    return "tag";
  if (filters.timeout && filters.timeout === filters.excludeTimeout)
    return "timeout";
  if (filters.savedYear && filters.savedYear === filters.excludeSavedYear)
    return "year";
  if (
    filters.minModules &&
    filters.maxModules &&
    Number(filters.minModules) > Number(filters.maxModules)
  )
    return "modules";
  if (
    filters.minTimeoutSeconds &&
    filters.maxTimeoutSeconds &&
    Number(filters.minTimeoutSeconds) > Number(filters.maxTimeoutSeconds)
  )
    return "timeoutRange";
  if (
    filters.timeout === "default" &&
    (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
  )
    return "timeoutRange";
  if (
    filters.timeout === "unlimited" &&
    filters.minTimeoutSeconds &&
    Number(filters.minTimeoutSeconds) > 0
  )
    return "timeoutRange";
  if (
    filters.minNameLength &&
    filters.maxNameLength &&
    Number(filters.minNameLength) > Number(filters.maxNameLength)
  )
    return "nameLength";
  if (
    filters.minDescriptionLength &&
    filters.maxDescriptionLength &&
    Number(filters.minDescriptionLength) >
      Number(filters.maxDescriptionLength)
  )
    return "descriptionLength";
  if (
    filters.hasDescription === "false" &&
    filters.minDescriptionLength &&
    Number(filters.minDescriptionLength) > 0
  )
    return "descriptionLength";
  if (
    filters.hasDescription === "true" &&
    filters.maxDescriptionLength &&
    Number(filters.maxDescriptionLength) === 0
  )
    return "descriptionLength";
  if (filters.lifecycle && filters.lifecycle === filters.excludeLifecycle)
    return "lifecycle";
  if (filters.lifecycle) {
    // 🧭 複合区分は現在／過去・種別と食い違わないようにする。
    const [state, source] = filters.lifecycle.split("-");
    if (
      (filters.state && filters.state !== state) ||
      (filters.source && filters.source !== source) ||
      filters.excludeState === state ||
      filters.excludeSource === source
    )
      return "lifecycle";
  }
  if (filters.savedMonth && filters.savedMonth === filters.excludeSavedMonth)
    return "month";
  if (
    filters.minRestoredFrom &&
    filters.maxRestoredFrom &&
    Number(filters.minRestoredFrom) > Number(filters.maxRestoredFrom)
  )
    return "restoredFrom";
  if (
    (filters.minRestoredFrom || filters.maxRestoredFrom) &&
    (filters.source === "save" || filters.lifecycle.endsWith("-save"))
  )
    return "restoredFrom";
  if (
    filters.minConfigNodes &&
    filters.maxConfigNodes &&
    Number(filters.minConfigNodes) > Number(filters.maxConfigNodes)
  )
    return "configNodes";
  if (
    filters.minTagLength &&
    filters.maxTagLength &&
    Number(filters.minTagLength) > Number(filters.maxTagLength)
  )
    return "tagLength";
  if (
    filters.hasTags === "false" &&
    filters.minTagLength &&
    Number(filters.minTagLength) > 0
  )
    return "tagLength";
  if (
    filters.hasTags === "true" &&
    filters.maxTagLength &&
    Number(filters.maxTagLength) === 0
  )
    return "tagLength";
  if (filters.category && filters.category === filters.excludeCategory)
    return "category";
  if (filters.category) {
    // 🧭 状態区分は現在／過去・タイムアウト設定・複合区分と食い違わないようにする。
    const [state, timeout] = filters.category.split("-");
    if (
      (filters.state && filters.state !== state) ||
      (filters.timeout && filters.timeout !== timeout) ||
      filters.excludeState === state ||
      filters.excludeTimeout === timeout ||
      (filters.lifecycle && filters.lifecycle.split("-")[0] !== state)
    )
      return "category";
    if (
      timeout === "default" &&
      (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
    )
      return "category";
    if (
      timeout === "unlimited" &&
      filters.minTimeoutSeconds &&
      Number(filters.minTimeoutSeconds) > 0
    )
      return "category";
  }
  if (
    filters.savedYearMonth &&
    filters.savedYearMonth === filters.excludeSavedYearMonth
  )
    return "savedYearMonth";
  if (filters.savedYearMonth) {
    const year = filters.savedYearMonth.slice(0, 4);
    const month = String(Number(filters.savedYearMonth.slice(5)));
    if (
      (filters.savedYear && filters.savedYear !== year) ||
      filters.excludeSavedYear === year ||
      (filters.savedMonth && filters.savedMonth !== month) ||
      filters.excludeSavedMonth === month
    )
      return "savedYearMonth";
  }
  if (
    filters.minModuleIdLength &&
    filters.maxModuleIdLength &&
    Number(filters.minModuleIdLength) > Number(filters.maxModuleIdLength)
  )
    return "moduleIdLength";
  if (
    ((filters.maxModules && Number(filters.maxModules) === 0) ||
      (filters.maxSteps && Number(filters.maxSteps) === 0)) &&
    filters.minModuleIdLength &&
    Number(filters.minModuleIdLength) > 0
  )
    return "moduleIdLength";
  if (
    filters.minConfigLength &&
    filters.maxConfigLength &&
    Number(filters.minConfigLength) > Number(filters.maxConfigLength)
  )
    return "configLength";
  if (
    ((filters.maxConfigNodes && Number(filters.maxConfigNodes) === 0) ||
      (filters.maxSteps && Number(filters.maxSteps) === 0)) &&
    filters.minConfigLength &&
    Number(filters.minConfigLength) > 0
  )
    return "configLength";
  if (
    filters.detailCategory &&
    filters.detailCategory === filters.excludeDetailCategory
  )
    return "detailCategory";
  if (filters.detailCategory) {
    // 🧭 詳細状態区分は現在／過去・種別・タイムアウト設定・複合区分・状態区分と食い違わないようにする。
    const [state, source, timeout] = filters.detailCategory.split("-");
    if (
      (filters.state && filters.state !== state) ||
      (filters.source && filters.source !== source) ||
      (filters.timeout && filters.timeout !== timeout) ||
      filters.excludeState === state ||
      filters.excludeSource === source ||
      filters.excludeTimeout === timeout ||
      (filters.lifecycle && filters.lifecycle !== `${state}-${source}`) ||
      (filters.category && filters.category !== `${state}-${timeout}`) ||
      filters.excludeLifecycle === `${state}-${source}` ||
      filters.excludeCategory === `${state}-${timeout}`
    )
      return "detailCategory";
    if (
      timeout === "default" &&
      (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
    )
      return "detailCategory";
    if (
      timeout === "unlimited" &&
      filters.minTimeoutSeconds &&
      Number(filters.minTimeoutSeconds) > 0
    )
      return "detailCategory";
    if (
      source === "save" &&
      (filters.minRestoredFrom || filters.maxRestoredFrom)
    )
      return "detailCategory";
  }
  if (
    filters.savedWeekday &&
    filters.savedWeekday === filters.excludeSavedWeekday
  )
    return "savedWeekday";
  if (filters.savedDay && filters.savedDay === filters.excludeSavedDay)
    return "savedDay";
  if (filters.savedDay) {
    // 🗓️ 指定月に存在しない保存日は知らせる（年が不明な2月はうるう年を許容）。
    const month = filters.savedMonth
      ? Number(filters.savedMonth)
      : filters.savedYearMonth
        ? Number(filters.savedYearMonth.slice(5))
        : undefined;
    if (month !== undefined) {
      const year = filters.savedYearMonth
        ? Number(filters.savedYearMonth.slice(0, 4))
        : filters.savedYear
          ? Number(filters.savedYear)
          : undefined;
      const leap =
        year === undefined ||
        (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0));
      const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][
        month - 1
      ];
      if (Number(filters.savedDay) > days) return "savedDay";
    }
  }
  if (
    filters.minTotalLength &&
    filters.maxTotalLength &&
    Number(filters.minTotalLength) > Number(filters.maxTotalLength)
  )
    return "totalLength";
  if (
    filters.maxTotalLength &&
    Number(filters.minNameLength || 0) +
      Number(filters.minDescriptionLength || 0) +
      Number(filters.minTagLength || 0) +
      Number(filters.minModuleIdLength || 0) +
      Number(filters.minConfigLength || 0) >
      Number(filters.maxTotalLength)
  )
    return "totalLength";
  if (
    filters.minLongestLength &&
    filters.maxLongestLength &&
    Number(filters.minLongestLength) > Number(filters.maxLongestLength)
  )
    return "longestLength";
  if (
    filters.maxLongestLength &&
    Math.max(
      Number(filters.minNameLength || 0),
      Number(filters.minDescriptionLength || 0),
      Number(filters.minTagLength || 0),
      Number(filters.minModuleIdLength || 0),
    ) > Number(filters.maxLongestLength)
  )
    return "longestLength";
  if (
    filters.maxTotalLength &&
    filters.minLongestLength &&
    Number(filters.minLongestLength) > Number(filters.maxTotalLength)
  )
    return "longestLength";
  if (
    filters.extendedCategory &&
    filters.extendedCategory === filters.excludeExtendedCategory
  )
    return "extendedCategory";
  if (filters.extendedCategory) {
    // 🧭 拡張区分は詳細状態区分・説明の有無・現在／過去・種別・
    // タイムアウト設定・複合区分・状態区分と食い違わないようにする。
    const [state, source, timeout, description] =
      filters.extendedCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const described = description === "described";
    if (
      (filters.state && filters.state !== state) ||
      (filters.source && filters.source !== source) ||
      (filters.timeout && filters.timeout !== timeout) ||
      filters.excludeState === state ||
      filters.excludeSource === source ||
      filters.excludeTimeout === timeout ||
      (filters.lifecycle && filters.lifecycle !== `${state}-${source}`) ||
      (filters.category && filters.category !== `${state}-${timeout}`) ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeLifecycle === `${state}-${source}` ||
      filters.excludeCategory === `${state}-${timeout}` ||
      filters.excludeDetailCategory === detail ||
      (filters.hasDescription &&
        filters.hasDescription !== String(described)) ||
      (described &&
        filters.maxDescriptionLength &&
        Number(filters.maxDescriptionLength) === 0) ||
      (!described &&
        filters.minDescriptionLength &&
        Number(filters.minDescriptionLength) > 0)
    )
      return "extendedCategory";
    if (
      timeout === "default" &&
      (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
    )
      return "extendedCategory";
    if (
      timeout === "unlimited" &&
      filters.minTimeoutSeconds &&
      Number(filters.minTimeoutSeconds) > 0
    )
      return "extendedCategory";
    if (
      source === "save" &&
      (filters.minRestoredFrom || filters.maxRestoredFrom)
    )
      return "extendedCategory";
  }
  if (filters.excludeExtendedCategory) {
    // 🧭 除外拡張区分が他の条件で固定される場合は知らせる。
    const [state, source, timeout, description] =
      filters.excludeExtendedCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const described = description === "described";
    const stateFixed =
      filters.state === state ||
      (filters.excludeState !== "" && filters.excludeState !== state);
    const sourceFixed =
      filters.source === source ||
      (filters.excludeSource !== "" && filters.excludeSource !== source);
    // ⏱️ タイムアウト設定は3値のため、除外だけでは固定されない。
    const timeoutFixed = filters.timeout === timeout;
    const detailFixed =
      filters.detailCategory === detail ||
      filters.extendedCategory.startsWith(`${detail}-`) ||
      (stateFixed && sourceFixed && timeoutFixed) ||
      (filters.lifecycle === `${state}-${source}` && timeoutFixed) ||
      (filters.category === `${state}-${timeout}` && sourceFixed);
    const descriptionFixed =
      filters.hasDescription === String(described) ||
      (described &&
        filters.minDescriptionLength !== "" &&
        Number(filters.minDescriptionLength) > 0) ||
      (!described &&
        filters.maxDescriptionLength !== "" &&
        Number(filters.maxDescriptionLength) === 0);
    if (detailFixed && descriptionFixed) return "extendedCategory";
  }
  if (filters.savedHour && filters.savedHour === filters.excludeSavedHour)
    return "savedHour";
  if (
    filters.minShortestLength &&
    filters.maxShortestLength &&
    Number(filters.minShortestLength) > Number(filters.maxShortestLength)
  )
    return "shortestLength";
  if (
    filters.minShortestLength &&
    ((filters.maxLongestLength &&
      Number(filters.minShortestLength) >
        Number(filters.maxLongestLength)) ||
      (filters.maxTotalLength &&
        Number(filters.minShortestLength) >
          Number(filters.maxTotalLength)) ||
      (filters.maxNameLength &&
        Number(filters.minShortestLength) > Number(filters.maxNameLength)) ||
      (filters.maxDescriptionLength &&
        Number(filters.minShortestLength) >
          Number(filters.maxDescriptionLength)))
  )
    return "shortestLength";
  if (
    filters.maxShortestLength &&
    Number(filters.maxShortestLength) === 0 &&
    (filters.hasDescription === "true" ||
      (filters.minDescriptionLength &&
        Number(filters.minDescriptionLength) > 0) ||
      filters.extendedCategory.endsWith("-described") ||
      filters.fullCategory.includes("-described-"))
  )
    return "shortestLength";
  if (filters.fullCategory && filters.fullCategory === filters.excludeFullCategory)
    return "fullCategory";
  if (filters.fullCategory) {
    // 🧭 全区分は拡張区分・詳細状態区分・説明の有無・現在／過去・種別・
    // タイムアウト設定・複合区分・状態区分・名前の空白と食い違わないようにする。
    const [state, source, timeout, description, spacing] =
      filters.fullCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const extended = `${detail}-${description}`;
    const described = description === "described";
    const spaced = spacing === "spaced";
    if (
      (filters.state && filters.state !== state) ||
      (filters.source && filters.source !== source) ||
      (filters.timeout && filters.timeout !== timeout) ||
      filters.excludeState === state ||
      filters.excludeSource === source ||
      filters.excludeTimeout === timeout ||
      (filters.lifecycle && filters.lifecycle !== `${state}-${source}`) ||
      (filters.category && filters.category !== `${state}-${timeout}`) ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      filters.excludeLifecycle === `${state}-${source}` ||
      filters.excludeCategory === `${state}-${timeout}` ||
      filters.excludeDetailCategory === detail ||
      filters.excludeExtendedCategory === extended ||
      (filters.hasDescription &&
        filters.hasDescription !== String(described)) ||
      (described &&
        filters.maxDescriptionLength &&
        Number(filters.maxDescriptionLength) === 0) ||
      (!described &&
        filters.minDescriptionLength &&
        Number(filters.minDescriptionLength) > 0) ||
      (spaced &&
        filters.maxNameLength &&
        Number(filters.maxNameLength) < 2)
    )
      return "fullCategory";
    if (
      timeout === "default" &&
      (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
    )
      return "fullCategory";
    if (
      timeout === "unlimited" &&
      filters.minTimeoutSeconds &&
      Number(filters.minTimeoutSeconds) > 0
    )
      return "fullCategory";
    if (
      source === "save" &&
      (filters.minRestoredFrom || filters.maxRestoredFrom)
    )
      return "fullCategory";
  }
  if (filters.excludeFullCategory) {
    // 🧭 除外全区分が他の条件で固定される場合は知らせる。
    const [state, source, timeout, description, spacing] =
      filters.excludeFullCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const extended = `${detail}-${description}`;
    const described = description === "described";
    const spaced = spacing === "spaced";
    const stateFixed =
      filters.state === state ||
      (filters.excludeState !== "" && filters.excludeState !== state);
    const sourceFixed =
      filters.source === source ||
      (filters.excludeSource !== "" && filters.excludeSource !== source);
    const timeoutFixed = filters.timeout === timeout;
    const detailFixed =
      filters.detailCategory === detail ||
      filters.extendedCategory.startsWith(`${detail}-`) ||
      (stateFixed && sourceFixed && timeoutFixed) ||
      (filters.lifecycle === `${state}-${source}` && timeoutFixed) ||
      (filters.category === `${state}-${timeout}` && sourceFixed);
    const descriptionFixed =
      filters.hasDescription === String(described) ||
      (described &&
        filters.minDescriptionLength !== "" &&
        Number(filters.minDescriptionLength) > 0) ||
      (!described &&
        filters.maxDescriptionLength !== "" &&
        Number(filters.maxDescriptionLength) === 0);
    const extendedFixed =
      filters.extendedCategory === extended ||
      (detailFixed && descriptionFixed);
    const shapeFixed =
      !spaced &&
      filters.maxNameLength !== "" &&
      Number(filters.maxNameLength) <= 1;
    if (extendedFixed && shapeFixed) return "fullCategory";
  }
  if (filters.savedMinute && filters.savedMinute === filters.excludeSavedMinute)
    return "savedMinute";
  if (
    filters.minLengthSpread &&
    filters.maxLengthSpread &&
    Number(filters.minLengthSpread) > Number(filters.maxLengthSpread)
  )
    return "lengthSpread";
  if (
    filters.minLengthSpread &&
    ((filters.maxLongestLength &&
      Number(filters.minLengthSpread) > Number(filters.maxLongestLength)) ||
      (filters.maxTotalLength &&
        Number(filters.minLengthSpread) > Number(filters.maxTotalLength)) ||
      (filters.minShortestLength &&
        filters.maxTotalLength &&
        Number(filters.minLengthSpread) +
          Number(filters.minShortestLength) * 2 >
          Number(filters.maxTotalLength)))
  )
    return "lengthSpread";
  if (filters.maxLengthSpread) {
    // 🔤 文字数差と個別・最長・最短の文字数範囲の矛盾。
    const maxSpread = Number(filters.maxLengthSpread);
    const pairs: Array<[string, string]> = [
      [filters.minLongestLength, filters.maxShortestLength],
      [filters.minNameLength, filters.maxDescriptionLength],
      [filters.minDescriptionLength, filters.maxNameLength],
      [filters.minNameLength, filters.maxShortestLength],
      [filters.minDescriptionLength, filters.maxShortestLength],
      [filters.minTagLength, filters.maxShortestLength],
      [filters.minTagLength, filters.maxNameLength],
      [filters.minTagLength, filters.maxDescriptionLength],
      [filters.minModuleIdLength, filters.maxShortestLength],
      [filters.minModuleIdLength, filters.maxNameLength],
      [filters.minModuleIdLength, filters.maxDescriptionLength],
    ];
    if (
      pairs.some(
        ([min, max]) => min && max && Number(min) - Number(max) > maxSpread,
      )
    )
      return "lengthSpread";
    // 📝 説明が無ければ最短は 0 文字で、名前の分だけ差が出る。
    const plainFixed =
      filters.hasDescription === "false" ||
      (filters.maxDescriptionLength !== "" &&
        Number(filters.maxDescriptionLength) === 0) ||
      filters.extendedCategory.endsWith("-plain") ||
      filters.fullCategory.includes("-plain-");
    if (
      plainFixed &&
      maxSpread < Math.max(1, Number(filters.minNameLength || 0))
    )
      return "lengthSpread";
  }
  if (
    filters.completeCategory &&
    filters.completeCategory === filters.excludeCompleteCategory
  )
    return "completeCategory";
  if (filters.completeCategory) {
    // 🧭 完全区分は全区分・拡張区分・詳細状態区分・説明／タグの有無・
    // 現在／過去・種別・タイムアウト設定・複合区分・状態区分・
    // 名前の空白・タグ数・単語数と食い違わないようにする。
    const [state, source, timeout, description, spacing, tagging] =
      filters.completeCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const extended = `${detail}-${description}`;
    const full = `${extended}-${spacing}`;
    const described = description === "described";
    const spaced = spacing === "spaced";
    const tagged = tagging === "tagged";
    if (
      (filters.state && filters.state !== state) ||
      (filters.source && filters.source !== source) ||
      (filters.timeout && filters.timeout !== timeout) ||
      filters.excludeState === state ||
      filters.excludeSource === source ||
      filters.excludeTimeout === timeout ||
      (filters.lifecycle && filters.lifecycle !== `${state}-${source}`) ||
      (filters.category && filters.category !== `${state}-${timeout}`) ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      (filters.extendedCategory && filters.extendedCategory !== extended) ||
      (filters.fullCategory && filters.fullCategory !== full) ||
      filters.excludeLifecycle === `${state}-${source}` ||
      filters.excludeCategory === `${state}-${timeout}` ||
      filters.excludeDetailCategory === detail ||
      filters.excludeExtendedCategory === extended ||
      filters.excludeFullCategory === full ||
      (filters.hasDescription &&
        filters.hasDescription !== String(described)) ||
      (filters.hasTags && filters.hasTags !== String(tagged)) ||
      (described &&
        filters.maxDescriptionLength &&
        Number(filters.maxDescriptionLength) === 0) ||
      (!described &&
        filters.minDescriptionLength &&
        Number(filters.minDescriptionLength) > 0) ||
      (spaced &&
        ((filters.maxNameLength &&
          Number(filters.maxNameLength) < 2) ||
          (filters.maxNameWords &&
            Number(filters.maxNameWords) <= 1))) ||
      (!spaced &&
        filters.minNameWords &&
        Number(filters.minNameWords) >= 2) ||
      (tagged &&
        ((filters.maxTags && Number(filters.maxTags) === 0) ||
          (filters.maxTagLength &&
            Number(filters.maxTagLength) === 0))) ||
      (!tagged &&
        ((filters.minTags && Number(filters.minTags) > 0) ||
          (filters.minTagLength &&
            Number(filters.minTagLength) > 0) ||
          filters.tag))
    )
      return "completeCategory";
    if (
      timeout === "default" &&
      (filters.minTimeoutSeconds || filters.maxTimeoutSeconds)
    )
      return "completeCategory";
    if (
      timeout === "unlimited" &&
      filters.minTimeoutSeconds &&
      Number(filters.minTimeoutSeconds) > 0
    )
      return "completeCategory";
    if (
      source === "save" &&
      (filters.minRestoredFrom || filters.maxRestoredFrom)
    )
      return "completeCategory";
  }
  if (filters.excludeCompleteCategory) {
    // 🧭 除外完全区分が他の条件で固定される場合は知らせる。
    const [state, source, timeout, description, spacing, tagging] =
      filters.excludeCompleteCategory.split("-");
    const detail = `${state}-${source}-${timeout}`;
    const extended = `${detail}-${description}`;
    const full = `${extended}-${spacing}`;
    const described = description === "described";
    const spaced = spacing === "spaced";
    const tagged = tagging === "tagged";
    const stateFixed =
      filters.state === state ||
      (filters.excludeState !== "" && filters.excludeState !== state);
    const sourceFixed =
      filters.source === source ||
      (filters.excludeSource !== "" && filters.excludeSource !== source);
    const timeoutFixed = filters.timeout === timeout;
    const detailFixed =
      filters.detailCategory === detail ||
      filters.extendedCategory.startsWith(`${detail}-`) ||
      (stateFixed && sourceFixed && timeoutFixed) ||
      (filters.lifecycle === `${state}-${source}` && timeoutFixed) ||
      (filters.category === `${state}-${timeout}` && sourceFixed);
    const descriptionFixed =
      filters.hasDescription === String(described) ||
      (described &&
        filters.minDescriptionLength !== "" &&
        Number(filters.minDescriptionLength) > 0) ||
      (!described &&
        filters.maxDescriptionLength !== "" &&
        Number(filters.maxDescriptionLength) === 0);
    const extendedFixed =
      filters.extendedCategory === extended ||
      (detailFixed && descriptionFixed);
    const shapeFixed =
      (!spaced &&
        ((filters.maxNameLength !== "" &&
          Number(filters.maxNameLength) <= 1) ||
          (filters.maxNameWords !== "" &&
            Number(filters.maxNameWords) <= 1))) ||
      (spaced &&
        filters.minNameWords !== "" &&
        Number(filters.minNameWords) >= 2);
    const fullFixed =
      filters.fullCategory === full || (extendedFixed && shapeFixed);
    const taggingFixed =
      filters.hasTags === String(tagged) ||
      (tagged &&
        ((filters.minTags !== "" && Number(filters.minTags) >= 1) ||
          (filters.minTagLength !== "" &&
            Number(filters.minTagLength) > 0) ||
          filters.tag !== "")) ||
      (!tagged &&
        filters.maxTags !== "" &&
        Number(filters.maxTags) === 0);
    if (fullFixed && taggingFixed) return "completeCategory";
  }
  if (filters.savedSecond && filters.savedSecond === filters.excludeSavedSecond)
    return "savedSecond";
  if (
    filters.minMedianLength &&
    filters.maxMedianLength &&
    Number(filters.minMedianLength) > Number(filters.maxMedianLength)
  )
    return "medianLength";
  if (
    filters.minMedianLength &&
    ((filters.maxLongestLength &&
      Number(filters.minMedianLength) > Number(filters.maxLongestLength)) ||
      (filters.maxTotalLength &&
        Number(filters.minMedianLength) > Number(filters.maxTotalLength)) ||
      (filters.maxShortestLength &&
        filters.maxLengthSpread &&
        Number(filters.minMedianLength) -
          Number(filters.maxShortestLength) >
          Number(filters.maxLengthSpread)))
  )
    return "medianLength";
  if (
    filters.maxMedianLength &&
    filters.minShortestLength &&
    Number(filters.maxMedianLength) < Number(filters.minShortestLength)
  )
    return "medianLength";
  if (
    filters.minNameWords &&
    filters.maxNameWords &&
    Number(filters.minNameWords) > Number(filters.maxNameWords)
  )
    return "nameWords";
  if (
    filters.minNameWords &&
    Number(filters.minNameWords) >= 1 &&
    filters.maxNameLength &&
    Number(filters.maxNameLength) < 2 * Number(filters.minNameWords) - 1
  )
    return "nameWords";
  if (
    filters.minNameWords &&
    Number(filters.minNameWords) >= 2 &&
    (filters.fullCategory.endsWith("-compact") ||
      filters.completeCategory.includes("-compact-"))
  )
    return "nameWords";
  if (
    filters.maxNameWords &&
    Number(filters.maxNameWords) <= 1 &&
    (filters.fullCategory.endsWith("-spaced") ||
      filters.completeCategory.includes("-spaced-"))
  )
    return "nameWords";
  if (
    filters.minDescriptionWords &&
    filters.maxDescriptionWords &&
    Number(filters.minDescriptionWords) >
      Number(filters.maxDescriptionWords)
  )
    return "descriptionWords";
  if (
    filters.minDescriptionWords &&
    Number(filters.minDescriptionWords) >= 1 &&
    ((filters.maxDescriptionLength &&
      Number(filters.maxDescriptionLength) <
        2 * Number(filters.minDescriptionWords) - 1) ||
      filters.hasDescription === "false" ||
      filters.extendedCategory.endsWith("-plain") ||
      filters.fullCategory.includes("-plain-") ||
      filters.completeCategory.includes("-plain-"))
  )
    return "descriptionWords";
  if (
    filters.maxDescriptionWords &&
    Number(filters.maxDescriptionWords) === 0 &&
    ((filters.minDescriptionLength &&
      Number(filters.minDescriptionLength) > 0) ||
      filters.hasDescription === "true" ||
      filters.extendedCategory.endsWith("-described") ||
      filters.fullCategory.includes("-described-") ||
      filters.completeCategory.includes("-described-"))
  )
    return "descriptionWords";
  return null;
}

// 📤 版履歴 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function versionListParams(
  filters: VersionListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.source) params.set("source", filters.source);
  if (filters.excludeSource)
    params.set("excludeSource", filters.excludeSource);
  if (filters.state) params.set("state", filters.state);
  if (filters.excludeState) params.set("excludeState", filters.excludeState);
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
  if (filters.excludeModuleId)
    params.set("excludeModuleId", filters.excludeModuleId);
  if (filters.tag) params.set("tag", filters.tag);
  if (filters.excludeTag) params.set("excludeTag", filters.excludeTag);
  if (filters.hasDescription)
    params.set("hasDescription", filters.hasDescription);
  if (filters.hasTags) params.set("hasTags", filters.hasTags);
  if (filters.timeout) params.set("timeout", filters.timeout);
  if (filters.excludeTimeout)
    params.set("excludeTimeout", filters.excludeTimeout);
  if (filters.savedYear) params.set("savedYear", filters.savedYear);
  if (filters.excludeSavedYear)
    params.set("excludeSavedYear", filters.excludeSavedYear);
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.excludeLifecycle) params.set("excludeLifecycle", filters.excludeLifecycle);
  if (filters.savedMonth) params.set("savedMonth", filters.savedMonth);
  if (filters.excludeSavedMonth) params.set("excludeSavedMonth", filters.excludeSavedMonth);
  if (filters.minRestoredFrom) params.set("minRestoredFrom", filters.minRestoredFrom);
  if (filters.maxRestoredFrom) params.set("maxRestoredFrom", filters.maxRestoredFrom);
  if (filters.minConfigNodes) params.set("minConfigNodes", filters.minConfigNodes);
  if (filters.maxConfigNodes) params.set("maxConfigNodes", filters.maxConfigNodes);
  if (filters.minTagLength) params.set("minTagLength", filters.minTagLength);
  if (filters.maxTagLength) params.set("maxTagLength", filters.maxTagLength);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.savedYearMonth)
    params.set("savedYearMonth", filters.savedYearMonth);
  if (filters.excludeSavedYearMonth)
    params.set("excludeSavedYearMonth", filters.excludeSavedYearMonth);
  if (filters.minModuleIdLength)
    params.set("minModuleIdLength", filters.minModuleIdLength);
  if (filters.maxModuleIdLength)
    params.set("maxModuleIdLength", filters.maxModuleIdLength);
  if (filters.minConfigLength)
    params.set("minConfigLength", filters.minConfigLength);
  if (filters.maxConfigLength)
    params.set("maxConfigLength", filters.maxConfigLength);
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.savedWeekday) params.set("savedWeekday", filters.savedWeekday);
  if (filters.excludeSavedWeekday)
    params.set("excludeSavedWeekday", filters.excludeSavedWeekday);
  if (filters.savedDay) params.set("savedDay", filters.savedDay);
  if (filters.excludeSavedDay)
    params.set("excludeSavedDay", filters.excludeSavedDay);
  if (filters.minTotalLength)
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength)
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength)
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength)
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.savedHour) params.set("savedHour", filters.savedHour);
  if (filters.excludeSavedHour)
    params.set("excludeSavedHour", filters.excludeSavedHour);
  if (filters.minShortestLength)
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength)
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.savedMinute) params.set("savedMinute", filters.savedMinute);
  if (filters.excludeSavedMinute)
    params.set("excludeSavedMinute", filters.excludeSavedMinute);
  if (filters.minLengthSpread)
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread)
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory)
    params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory)
    params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.savedSecond) params.set("savedSecond", filters.savedSecond);
  if (filters.excludeSavedSecond)
    params.set("excludeSavedSecond", filters.excludeSavedSecond);
  if (filters.minMedianLength)
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength)
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords) params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords) params.set("maxNameWords", filters.maxNameWords);
  if (filters.minDescriptionWords)
    params.set("minDescriptionWords", filters.minDescriptionWords);
  if (filters.maxDescriptionWords)
    params.set("maxDescriptionWords", filters.maxDescriptionWords);
  if (filters.minTags) params.set("minTags", filters.minTags);
  if (filters.maxTags) params.set("maxTags", filters.maxTags);
  if (filters.minModules) params.set("minModules", filters.minModules);
  if (filters.maxModules) params.set("maxModules", filters.maxModules);
  // ⏱️ タイムアウト値は画面では秒、API ではミリ秒で受ける。
  if (filters.minTimeoutSeconds)
    params.set(
      "minTimeoutMs",
      String(Math.round(Number(filters.minTimeoutSeconds) * 1000)),
    );
  if (filters.maxTimeoutSeconds)
    params.set(
      "maxTimeoutMs",
      String(Math.round(Number(filters.maxTimeoutSeconds) * 1000)),
    );
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.minDescriptionLength)
    params.set("minDescriptionLength", filters.minDescriptionLength);
  if (filters.maxDescriptionLength)
    params.set("maxDescriptionLength", filters.maxDescriptionLength);
  if (filters.sort !== "version-desc") params.set("sort", filters.sort);
  if (filters.from)
    params.set("savedFrom", new Date(`${filters.from}T00:00:00`).toISOString());
  if (filters.to)
    params.set("savedTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (filters.minVersion) params.set("minVersion", filters.minVersion);
  if (filters.maxVersion) params.set("maxVersion", filters.maxVersion);
  if (filters.minSteps) params.set("minSteps", filters.minSteps);
  if (filters.maxSteps) params.set("maxSteps", filters.maxSteps);
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
