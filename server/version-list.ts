// 🕘 レシピのバージョン履歴の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピの版だけを検索・集計・並び替えする。保存データは変えない。

import type { RecipeVersion } from "./recipes";

export type VersionSourceFilter = "save" | "restore";
export type VersionStateFilter = "current" | "past";

export interface VersionListQuery {
  q?: string;
  source?: VersionSourceFilter;
  state?: VersionStateFilter;
  moduleId?: string;
  tag?: string;
  sort?:
    | "version-desc"
    | "version-asc"
    | "saved-desc"
    | "saved-asc"
    | "name-asc"
    | "name-desc"
    | "steps-asc"
    | "steps-desc"
    | "current";
  savedFrom?: string;
  savedTo?: string;
  minVersion?: number;
  maxVersion?: number;
  minSteps?: number;
  maxSteps?: number;
  limit?: number;
  offset?: number;
}

const sources: VersionSourceFilter[] = ["save", "restore"];
const states: VersionStateFilter[] = ["current", "past"];

function stateOf(
  entry: RecipeVersion,
  currentVersion: number,
): VersionStateFilter {
  return entry.version === currentVersion ? "current" : "past";
}

// 🔎 キーワードは版番号・レシピ ID／名前／説明・タグ・使用モジュール・
// 種別・復元元・現在／過去への部分一致。集計と全件数は絞り込み前の
// 全件から数え、選択肢を消さない。
export function searchVersions(
  versions: RecipeVersion[],
  currentVersion: number,
  query: VersionListQuery,
) {
  const keyword = query.q?.trim().toLowerCase();
  const wantedTag = query.tag?.toLowerCase();
  const filtered = versions.filter((entry) => {
    const recipe = entry.recipe;
    if (
      keyword &&
      ![
        String(entry.version),
        `v${entry.version}`,
        recipe.id,
        recipe.name,
        recipe.description,
        ...(recipe.tags || []),
        ...recipe.nodes.map((node) => node.moduleId),
        entry.source,
        stateOf(entry, currentVersion),
        ...(entry.restoredFromVersion
          ? [String(entry.restoredFromVersion), `v${entry.restoredFromVersion}`]
          : []),
      ].some((value) => value.toLowerCase().includes(keyword))
    )
      return false;
    if (query.source && entry.source !== query.source) return false;
    if (query.state && stateOf(entry, currentVersion) !== query.state)
      return false;
    if (
      query.moduleId &&
      !recipe.nodes.some((node) => node.moduleId === query.moduleId)
    )
      return false;
    if (
      wantedTag &&
      !(recipe.tags || []).some((tag) => tag.toLowerCase() === wantedTag)
    )
      return false;
    if (query.savedFrom && entry.savedAt < query.savedFrom) return false;
    if (query.savedTo && entry.savedAt > query.savedTo) return false;
    if (query.minVersion !== undefined && entry.version < query.minVersion)
      return false;
    if (query.maxVersion !== undefined && entry.version > query.maxVersion)
      return false;
    if (query.minSteps !== undefined && recipe.nodes.length < query.minSteps)
      return false;
    if (query.maxSteps !== undefined && recipe.nodes.length > query.maxSteps)
      return false;
    return true;
  });
  // 📌 既定は従来どおり版の新しい順。元の並びを壊さずに並べ替える。
  const tie = (left: RecipeVersion, right: RecipeVersion) =>
    right.version - left.version;
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "version-asc":
        return left.version - right.version;
      case "saved-desc":
        return right.savedAt.localeCompare(left.savedAt) || tie(left, right);
      case "saved-asc":
        return left.savedAt.localeCompare(right.savedAt) || tie(left, right);
      case "name-asc":
        return (
          left.recipe.name.localeCompare(right.recipe.name, "ja") ||
          tie(left, right)
        );
      case "name-desc":
        return (
          right.recipe.name.localeCompare(left.recipe.name, "ja") ||
          tie(left, right)
        );
      case "steps-asc":
        return (
          left.recipe.nodes.length - right.recipe.nodes.length ||
          tie(left, right)
        );
      case "steps-desc":
        return (
          right.recipe.nodes.length - left.recipe.nodes.length ||
          tie(left, right)
        );
      case "current":
        return (
          Number(stateOf(left, currentVersion) !== "current") -
            Number(stateOf(right, currentVersion) !== "current") ||
          tie(left, right)
        );
      default:
        return tie(left, right);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  // 🧩 使用モジュール集計は版単位で数える（同じモジュールの
  // 複数ノードは 1 件）。タグ集計も絞り込み前の全件から数える。
  const moduleCounts = new Map<string, number>();
  const tagCounts = new Map<string, { tag: string; count: number }>();
  for (const entry of versions) {
    for (const moduleId of new Set(
      entry.recipe.nodes.map((node) => node.moduleId),
    ))
      moduleCounts.set(moduleId, (moduleCounts.get(moduleId) || 0) + 1);
    for (const tag of entry.recipe.tags || []) {
      const key = tag.toLowerCase();
      const count = tagCounts.get(key) || { tag, count: 0 };
      count.count += 1;
      tagCounts.set(key, count);
    }
  }
  return {
    versions: page,
    total: filtered.length,
    totalAll: versions.length,
    sources: sources.map((source) => ({
      source,
      count: versions.filter((entry) => entry.source === source).length,
    })),
    states: states.map((state) => ({
      state,
      count: versions.filter(
        (entry) => stateOf(entry, currentVersion) === state,
      ).length,
    })),
    modules: [...moduleCounts.entries()]
      .map(([moduleId, count]) => ({ moduleId, count }))
      .sort(
        (a, b) => b.count - a.count || a.moduleId.localeCompare(b.moduleId),
      ),
    tags: [...tagCounts.values()].sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
    ),
  };
}
