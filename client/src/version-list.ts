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
