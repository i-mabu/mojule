// 🕘 レシピのバージョン履歴の絞り込み条件
// 画面の入力を版履歴 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface VersionListFilters {
  query: string;
  source: string;
  state: string;
  moduleId: string;
  tag: string;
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
  source: "",
  state: "",
  moduleId: "",
  tag: "",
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
    filters.source,
    filters.state,
    filters.moduleId,
    filters.tag,
    filters.sort === "version-desc" ? "" : filters.sort,
    filters.from || filters.to,
    filters.minVersion || filters.maxVersion,
    filters.minSteps || filters.maxSteps,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる範囲の逆転だけを知らせる。
export function versionListFilterError(
  filters: VersionListFilters,
): "period" | "version" | "steps" | null {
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
  return null;
}

// 📤 版履歴 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function versionListParams(
  filters: VersionListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.source) params.set("source", filters.source);
  if (filters.state) params.set("state", filters.state);
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
  if (filters.tag) params.set("tag", filters.tag);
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
