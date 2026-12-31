// ✅ リクエスト入力のスキーマ（利用状況の絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { booleanQuery, isoDateTime } from "./common";
import { fromBeforeTo } from "./run";

// 📊 利用状況の複合区分（成否区分×モード構成）と、記録側の
// 成否・モード条件や LLM 割合範囲が矛盾しないかを見る。
type UsageCategoryParts = { outcome: string; mode: string };
function usageCategoryParts(category: string): UsageCategoryParts {
  const outcome = category.startsWith("all-success")
    ? "all-success"
    : category.startsWith("all-failed")
      ? "all-failed"
      : "mixed";
  const mode = category.endsWith("llm-only")
    ? "llm-only"
    : category.endsWith("demo-only")
      ? "demo-only"
      : "mixed-mode";
  return { outcome, mode };
}
function usageCategoryAgrees(
  category: string | undefined,
  query: {
    outcome?: string;
    excludeOutcome?: string;
    status?: string;
    excludeStatus?: string;
    mode?: string;
    excludeMode?: string;
    minFailed?: number;
    maxFailed?: number;
    minSuccess?: number;
    maxSuccess?: number;
    minSuccessRate?: number;
    maxSuccessRate?: number;
    minLlmShare?: number;
    maxLlmShare?: number;
  },
): boolean {
  if (!category) return true;
  const { outcome, mode } = usageCategoryParts(category);
  if (query.outcome && query.outcome !== outcome) return false;
  if (query.excludeOutcome === outcome) return false;
  if (query.status === "success" && outcome !== "all-success") return false;
  if (query.status === "failed" && outcome !== "all-failed") return false;
  if (query.excludeStatus === "success" && outcome !== "all-failed")
    return false;
  if (query.excludeStatus === "failed" && outcome !== "all-success")
    return false;
  if (query.mode === "llm" && mode !== "llm-only") return false;
  if (query.mode === "demo" && mode !== "demo-only") return false;
  if (query.excludeMode === "llm" && mode !== "demo-only") return false;
  if (query.excludeMode === "demo" && mode !== "llm-only") return false;
  if (outcome === "all-success" && (query.minFailed || 0) > 0) return false;
  if (outcome !== "all-success" && query.maxFailed === 0) return false;
  if (
    outcome === "all-failed" &&
    ((query.minSuccess || 0) > 0 || (query.minSuccessRate || 0) > 0)
  )
    return false;
  if (outcome !== "all-failed" && query.maxSuccess === 0) return false;
  if (
    outcome === "all-success" &&
    query.maxSuccessRate !== undefined &&
    query.maxSuccessRate < 100
  )
    return false;
  if (
    outcome === "mixed" &&
    ((query.minSuccessRate || 0) >= 100 ||
      (query.maxSuccessRate !== undefined && query.maxSuccessRate <= 0))
  )
    return false;
  if (mode === "demo-only" && (query.minLlmShare || 0) > 0) return false;
  if (
    mode === "llm-only" &&
    query.maxLlmShare !== undefined &&
    query.maxLlmShare < 100
  )
    return false;
  if (
    mode === "mixed-mode" &&
    ((query.minLlmShare || 0) >= 100 ||
      (query.maxLlmShare !== undefined && query.maxLlmShare <= 0))
  )
    return false;
  return true;
}
function usageCategoryExclusionAgrees(
  excludeCategory: string | undefined,
  query: Parameters<typeof usageCategoryAgrees>[1] & {
    category?: string;
  },
): boolean {
  if (!excludeCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { outcome, mode } = usageCategoryParts(excludeCategory);
  const outcomeFixed =
    query.outcome === outcome ||
    (query.status === "success" && outcome === "all-success") ||
    (query.status === "failed" && outcome === "all-failed") ||
    (query.excludeStatus === "success" && outcome === "all-failed") ||
    (query.excludeStatus === "failed" && outcome === "all-success");
  const modeFixed =
    (query.mode === "llm" && mode === "llm-only") ||
    (query.mode === "demo" && mode === "demo-only") ||
    (query.excludeMode === "llm" && mode === "demo-only") ||
    (query.excludeMode === "demo" && mode === "llm-only");
  return !(outcomeFixed && modeFixed);
}
function usageLlmShareAgrees(query: {
  mode?: string;
  excludeMode?: string;
  minLlmShare?: number;
  maxLlmShare?: number;
}): boolean {
  const llmOnly = query.mode === "llm" || query.excludeMode === "demo";
  const demoOnly = query.mode === "demo" || query.excludeMode === "llm";
  if (llmOnly && query.maxLlmShare !== undefined && query.maxLlmShare < 100)
    return false;
  if (demoOnly && (query.minLlmShare || 0) > 0) return false;
  return true;
}

// 📊 利用状況の詳細状態区分（失敗の有無×LLM実行の有無×回数）と、
// 成否区分・複合区分・成否・モード・集計値範囲が矛盾しないかを見る。
type UsageStateParts = { clean: boolean; llm: boolean; multiple: boolean };
function usageStateParts(stateCategory: string): UsageStateParts {
  return {
    clean: stateCategory.startsWith("clean-"),
    llm: stateCategory.includes("-llm-"),
    multiple: stateCategory.endsWith("-multiple"),
  };
}
type UsageStateQuery = {
  outcome?: string;
  excludeOutcome?: string;
  category?: string;
  excludeCategory?: string;
  status?: string;
  excludeStatus?: string;
  mode?: string;
  excludeMode?: string;
  minTotal?: number;
  maxTotal?: number;
  minFailed?: number;
  maxFailed?: number;
  minSuccess?: number;
  maxSuccess?: number;
  minSuccessRate?: number;
  maxSuccessRate?: number;
  minLlmShare?: number;
  maxLlmShare?: number;
  minLlmCount?: number;
  maxLlmCount?: number;
  minDemoCount?: number;
  maxDemoCount?: number;
};
function usageStateAgrees(
  stateCategory: string | undefined,
  query: UsageStateQuery,
): boolean {
  if (!stateCategory) return true;
  const { clean, llm, multiple } = usageStateParts(stateCategory);
  if (query.outcome) {
    if (clean && query.outcome !== "all-success") return false;
    if (!clean && query.outcome === "all-success") return false;
  }
  if (clean && query.excludeOutcome === "all-success") return false;
  if (query.category) {
    const { outcome, mode } = usageCategoryParts(query.category);
    if (clean && outcome !== "all-success") return false;
    if (!clean && outcome === "all-success") return false;
    if (llm && mode === "demo-only") return false;
    if (!llm && mode !== "demo-only") return false;
  }
  if (query.status === "success" && !clean) return false;
  if (query.status === "failed" && clean) return false;
  if (query.excludeStatus === "success" && clean) return false;
  if (query.excludeStatus === "failed" && !clean) return false;
  if (query.mode === "llm" && !llm) return false;
  if (query.mode === "demo" && llm) return false;
  if (query.excludeMode === "llm" && llm) return false;
  if (query.excludeMode === "demo" && !llm) return false;
  if (clean && (query.minFailed || 0) > 0) return false;
  if (!clean && query.maxFailed === 0) return false;
  if (
    clean &&
    query.maxSuccessRate !== undefined &&
    query.maxSuccessRate < 100
  )
    return false;
  if (!clean && (query.minSuccessRate || 0) >= 100) return false;
  if (!llm && (query.minLlmShare || 0) > 0) return false;
  if (llm && query.maxLlmShare === 0) return false;
  if (!llm && (query.minLlmCount || 0) > 0) return false;
  if (llm && query.maxLlmCount === 0) return false;
  if (!multiple) {
    if ((query.minTotal || 0) > 1) return false;
    if (query.maxTotal === 0) return false;
    if ((query.minSuccess || 0) > 1 || (query.minFailed || 0) > 1)
      return false;
    if ((query.minSuccess || 0) >= 1 && (query.minFailed || 0) >= 1)
      return false;
    if ((query.minLlmCount || 0) > 1 || (query.minDemoCount || 0) > 1)
      return false;
    if ((query.minLlmCount || 0) >= 1 && (query.minDemoCount || 0) >= 1)
      return false;
  } else if (query.maxTotal !== undefined && query.maxTotal <= 1)
    return false;
  return true;
}
function usageStateExclusionAgrees(
  excludeStateCategory: string | undefined,
  query: UsageStateQuery,
): boolean {
  if (!excludeStateCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { clean, llm, multiple } = usageStateParts(excludeStateCategory);
  const categoryParts = query.category
    ? usageCategoryParts(query.category)
    : null;
  const cleanFixed =
    query.outcome === "all-success" ||
    categoryParts?.outcome === "all-success" ||
    query.status === "success" ||
    query.excludeStatus === "failed" ||
    query.maxFailed === 0 ||
    (query.minSuccessRate || 0) >= 100;
  const failedFixed =
    (query.outcome !== undefined && query.outcome !== "all-success") ||
    (categoryParts !== null && categoryParts.outcome !== "all-success") ||
    query.status === "failed" ||
    query.excludeStatus === "success" ||
    (query.minFailed || 0) > 0;
  const llmFixed =
    query.mode === "llm" ||
    query.excludeMode === "demo" ||
    (query.minLlmShare || 0) > 0 ||
    (query.minLlmCount || 0) > 0 ||
    (categoryParts !== null && categoryParts.mode !== "demo-only");
  const demoFixed =
    query.mode === "demo" ||
    query.excludeMode === "llm" ||
    query.maxLlmShare === 0 ||
    query.maxLlmCount === 0 ||
    categoryParts?.mode === "demo-only";
  const singleFixed = query.maxTotal === 1;
  const multipleFixed = (query.minTotal || 0) >= 2;
  const fixed =
    (clean ? cleanFixed : failedFixed) &&
    (llm ? llmFixed : demoFixed) &&
    (multiple ? multipleFixed : singleFixed);
  return !fixed;
}
// 📊 LLM／デモ実行回数とモード・複合区分・LLM割合・回数範囲の矛盾。
function usageModeCountsAgree(query: UsageStateQuery): boolean {
  const llmOnly =
    query.mode === "llm" ||
    query.excludeMode === "demo" ||
    (query.category !== undefined &&
      usageCategoryParts(query.category).mode === "llm-only");
  const demoOnly =
    query.mode === "demo" ||
    query.excludeMode === "llm" ||
    (query.category !== undefined &&
      usageCategoryParts(query.category).mode === "demo-only");
  const mixedMode =
    query.category !== undefined &&
    usageCategoryParts(query.category).mode === "mixed-mode";
  if (llmOnly && (query.minDemoCount || 0) > 0) return false;
  if (demoOnly && (query.minLlmCount || 0) > 0) return false;
  if (mixedMode && (query.maxLlmCount === 0 || query.maxDemoCount === 0))
    return false;
  if ((query.minLlmShare || 0) > 0 && query.maxLlmCount === 0) return false;
  if (query.maxLlmShare === 0 && (query.minLlmCount || 0) > 0) return false;
  if ((query.minLlmShare || 0) >= 100 && (query.minDemoCount || 0) > 0)
    return false;
  if (
    query.maxLlmShare !== undefined &&
    query.maxLlmShare < 100 &&
    query.maxDemoCount === 0
  )
    return false;
  if (query.maxTotal !== undefined) {
    if ((query.minLlmCount || 0) > query.maxTotal) return false;
    if ((query.minDemoCount || 0) > query.maxTotal) return false;
    if (
      (query.minLlmCount || 0) + (query.minDemoCount || 0) >
      query.maxTotal
    )
      return false;
  }
  return true;
}

// 📊 利用状況の詳細区分（実行者種別×詳細状態区分）と、
// 実行者種別・詳細状態区分や集計値範囲が矛盾しないかを見る。
type UsageDetailQuery = UsageStateQuery & {
  actorKind?: string;
  excludeActorKind?: string;
  stateCategory?: string;
  excludeStateCategory?: string;
};
function usageDetailParts(detailCategory: string) {
  const member = detailCategory.startsWith("member-");
  return {
    kind: member ? "member" : "api_key",
    state: detailCategory.slice(member ? "member-".length : "api-key-".length),
  };
}
function usageDetailAgrees(
  detailCategory: string | undefined,
  query: UsageDetailQuery,
): boolean {
  if (!detailCategory) return true;
  const { kind, state } = usageDetailParts(detailCategory);
  if (query.actorKind && query.actorKind !== kind) return false;
  if (query.excludeActorKind === kind) return false;
  if (query.stateCategory && query.stateCategory !== state) return false;
  if (query.excludeStateCategory === state) return false;
  return usageStateAgrees(state, query);
}
function usageDetailExclusionAgrees(
  excludeDetailCategory: string | undefined,
  query: UsageDetailQuery,
): boolean {
  if (!excludeDetailCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { kind, state } = usageDetailParts(excludeDetailCategory);
  const otherKind = kind === "member" ? "api_key" : "member";
  const kindFixed =
    query.actorKind === kind || query.excludeActorKind === otherKind;
  const stateFixed =
    query.stateCategory === state ||
    !usageStateExclusionAgrees(state, query);
  return !(kindFixed && stateFixed);
}

// 📊 利用状況の拡張区分（詳細区分×名前の空白の有無）と、
// 詳細区分・実行者種別・詳細状態区分・集計値範囲・名前文字数が
// 矛盾しないかを見る。
type UsageExtendedQuery = UsageDetailQuery & {
  detailCategory?: string;
  excludeDetailCategory?: string;
  maxNameLength?: number;
};
function usageExtendedParts(extendedCategory: string) {
  const spaced = extendedCategory.endsWith("-spaced");
  return {
    detail: extendedCategory.replace(/-(spaced|compact)$/, ""),
    spaced,
  };
}
function usageExtendedAgrees(
  extendedCategory: string | undefined,
  query: UsageExtendedQuery,
): boolean {
  if (!extendedCategory) return true;
  const { detail, spaced } = usageExtendedParts(extendedCategory);
  if (query.detailCategory && query.detailCategory !== detail) return false;
  if (query.excludeDetailCategory === detail) return false;
  if (!usageDetailAgrees(detail, query)) return false;
  // 📌 空白を含む名前は最低2文字になる。
  if (spaced && query.maxNameLength !== undefined && query.maxNameLength < 2)
    return false;
  return true;
}
function usageExtendedExclusionAgrees(
  excludeExtendedCategory: string | undefined,
  query: UsageExtendedQuery & { extendedCategory?: string },
): boolean {
  if (!excludeExtendedCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { detail, spaced } = usageExtendedParts(excludeExtendedCategory);
  const detailFixed =
    query.detailCategory === detail ||
    (query.extendedCategory !== undefined &&
      usageExtendedParts(query.extendedCategory).detail === detail) ||
    !usageDetailExclusionAgrees(detail, query);
  const shapeFixed =
    !spaced &&
    query.maxNameLength !== undefined &&
    query.maxNameLength <= 1;
  return !(detailFixed && shapeFixed);
}
// 📊 利用状況の文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
function usageLengthSpreadAgrees(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
}): boolean {
  const minSpread = query.minLengthSpread;
  const maxSpread = query.maxLengthSpread;
  if (minSpread !== undefined) {
    if (query.maxTotalLength !== undefined && minSpread > query.maxTotalLength)
      return false;
    if (
      query.minShortestLength !== undefined &&
      query.maxTotalLength !== undefined &&
      minSpread + query.minShortestLength * 3 > query.maxTotalLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      minSpread > query.maxLongestLength
    )
      return false;
    const maxes = [query.maxNameLength, query.maxIdLength];
    if (
      maxes.every((value) => value !== undefined) &&
      query.maxLongestLength !== undefined &&
      minSpread >
        Math.max(...maxes.map((value) => value ?? 0), query.maxLongestLength)
    )
      return false;
  }
  if (maxSpread !== undefined) {
    // 📌 個別の下限と上限から、差の下限が確定する場合だけ見る。
    const pairs: Array<[number | undefined, number | undefined]> = [
      [query.minNameLength, query.maxIdLength],
      [query.minIdLength, query.maxNameLength],
      [query.minNameLength, query.maxShortestLength],
      [query.minIdLength, query.maxShortestLength],
      [query.minLongestLength, query.maxShortestLength],
    ];
    if (
      pairs.some(
        ([min, max]) =>
          min !== undefined && max !== undefined && min - max > maxSpread,
      )
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      query.maxShortestLength !== undefined &&
      query.minTotalLength - query.maxShortestLength * 3 > maxSpread
    )
      return false;
  }
  return true;
}

// 📊 利用状況の全区分（拡張区分×ロール／公開接頭辞の記録の有無）と、
// 拡張区分・詳細区分・実行者種別・詳細状態区分・集計値範囲・
// 名前の空白・単語数・ロール条件が矛盾しないかを見る。
type UsageFullQuery = UsageExtendedQuery & {
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  minNameWords?: number;
  maxNameWords?: number;
  role?: string;
  excludeRole?: string;
};
function usageFullParts(fullCategory: string) {
  const recorded = fullCategory.endsWith("-detail-recorded");
  const extended = fullCategory.replace(
    /-detail-(recorded|missing)$/,
    "",
  );
  return { recorded, extended, ...usageExtendedParts(extended) };
}
function usageFullAgrees(
  fullCategory: string | undefined,
  query: UsageFullQuery,
): boolean {
  if (!fullCategory) return true;
  const { recorded, extended, detail, spaced } =
    usageFullParts(fullCategory);
  if (query.extendedCategory && query.extendedCategory !== extended)
    return false;
  if (query.excludeExtendedCategory === extended) return false;
  if (!usageExtendedAgrees(extended, query)) return false;
  // 📌 空白を含む名前は単語数が 2 以上、空白なしは 1 以下になる。
  if (spaced && query.maxNameWords === 0)
    return false;
  if (
    !spaced &&
    query.minNameWords !== undefined &&
    query.minNameWords >= 2
  )
    return false;
  // 📌 ロール条件はメンバーでロール記録があるものだけに合う。
  const member = detail.startsWith("member-");
  if (query.role && (!member || !recorded)) return false;
  return true;
}
function usageFullExclusionAgrees(
  excludeFullCategory: string | undefined,
  query: UsageFullQuery & { fullCategory?: string },
): boolean {
  if (!excludeFullCategory) return true;
  // 📌 他の条件が除外区分そのものへ固定される場合だけ矛盾とする。
  const { recorded, extended, detail, spaced } =
    usageFullParts(excludeFullCategory);
  const detailFixed =
    query.detailCategory === detail ||
    (query.extendedCategory !== undefined &&
      usageExtendedParts(query.extendedCategory).detail === detail) ||
    (query.fullCategory !== undefined &&
      usageFullParts(query.fullCategory).detail === detail) ||
    !usageDetailExclusionAgrees(detail, query);
  const spacedFixed =
    query.extendedCategory === extended ||
    (query.fullCategory !== undefined &&
      usageFullParts(query.fullCategory).extended === extended) ||
    (spaced &&
      query.minNameWords !== undefined &&
      query.minNameWords >= 2) ||
    (!spaced &&
      ((query.maxNameWords !== undefined && query.maxNameWords <= 1) ||
        (query.maxNameLength !== undefined &&
          query.maxNameLength <= 1)));
  const member = detail.startsWith("member-");
  // 📌 記録ありへ固定できるのはロール条件のあるメンバーだけ。
  const recordFixed = recorded && member && query.role !== undefined;
  return !(detailFixed && spacedFixed && recordFixed);
}
// 🔤 利用状況の中央値項目と個別・合計・最短・文字数差の範囲の矛盾。
// 個別は名前・ID の下限／上限だけが条件にあるため、
// 両方そろう場合だけ中央値の上限／下限を確定できる。
function usageMedianLengthAgrees(query: {
  minNameLength?: number;
  maxNameLength?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
}): boolean {
  if (
    query.minMedianLength !== undefined &&
    query.maxMedianLength !== undefined &&
    query.minMedianLength > query.maxMedianLength
  )
    return false;
  if (query.minMedianLength !== undefined) {
    if (
      query.maxTotalLength !== undefined &&
      query.minMedianLength > query.maxTotalLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      query.minMedianLength > query.maxLongestLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      query.maxIdLength !== undefined &&
      query.maxLongestLength !== undefined &&
      query.minMedianLength >
        [query.maxNameLength, query.maxIdLength, query.maxLongestLength].sort(
          (a, b) => a - b,
        )[1]
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      query.maxLengthSpread !== undefined &&
      query.minMedianLength - query.maxShortestLength >
        query.maxLengthSpread
    )
      return false;
  }
  if (query.maxMedianLength !== undefined) {
    if (
      query.minShortestLength !== undefined &&
      query.maxMedianLength < query.minShortestLength
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      query.minIdLength !== undefined &&
      query.minShortestLength !== undefined &&
      query.maxMedianLength <
        [query.minNameLength, query.minIdLength, query.minShortestLength].sort(
          (a, b) => a - b,
        )[1]
    )
      return false;
  }
  return true;
}
// 🔤 利用状況の名前の単語数と名前文字数・名前の空白の矛盾。
function usageNameWordsAgrees(query: {
  minNameWords?: number;
  maxNameWords?: number;
  maxNameLength?: number;
  extendedCategory?: string;
  fullCategory?: string;
}): boolean {
  if (
    query.minNameWords !== undefined &&
    query.maxNameWords !== undefined &&
    query.minNameWords > query.maxNameWords
  )
    return false;
  if (
    query.minNameWords !== undefined &&
    query.minNameWords >= 1 &&
    query.maxNameLength !== undefined &&
    query.maxNameLength < 2 * query.minNameWords - 1
  )
    return false;
  const spaced =
    query.extendedCategory?.endsWith("-spaced") ||
    query.fullCategory?.includes("-spaced-detail-");
  const compact =
    query.extendedCategory?.endsWith("-compact") ||
    query.fullCategory?.includes("-compact-detail-");
  if (
    query.minNameWords !== undefined &&
    query.minNameWords >= 2 &&
    compact
  )
    return false;
  if (query.maxNameWords === 0 && spaced)
    return false;
  return true;
}

// 📊 利用状況の集計条件。期間・キーワード・実行者種別・成否・
// モード・レシピ・並び順・ページングを指定でき、未知パラメータは拒否する。
export const usageQuerySchema = z
  .object({
    q: z.string().trim().min(1).max(200).optional(),
    // 🔎 キーワードの対象。省略時はすべてを対象にする。
    match: z
      .enum(["all", "name", "prefix", "id", "recipe", "role"])
      .optional(),
    actorKind: z
      .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
      .optional(),
    excludeActorKind: z
      .enum(["member", "api_key", "webhook", "schedule", "anonymous", "unknown"])
      .optional(),
    status: z.enum(["success", "failed"]).optional(),
    excludeStatus: z.enum(["success", "failed"]).optional(),
    mode: z.enum(["demo", "llm"]).optional(),
    excludeMode: z.enum(["demo", "llm"]).optional(),
    recipeId: z.string().trim().min(1).max(200).optional(),
    excludeRecipeId: z.string().trim().min(1).max(200).optional(),
    source: z.enum(["direct", "webhook", "schedule"]).optional(),
    excludeSource: z.enum(["direct", "webhook", "schedule"]).optional(),
    errorCode: z.enum(["TIMEOUT", "CONCURRENCY_LIMIT"]).optional(),
    moduleId: z.string().trim().min(1).max(200).optional(),
    excludeModuleId: z.string().trim().min(1).max(200).optional(),
    role: z.string().trim().min(1).max(100).optional(),
    excludeRole: z.string().trim().min(1).max(100).optional(),
    hasError: booleanQuery.optional(),
    hasRecipeVersion: booleanQuery.optional(),
    recipeVersion: z.coerce.number().int().min(1).max(1000000).optional(),
    // 📊 集計後の各一覧への回数範囲。
    minTotal: z.coerce.number().int().min(0).max(100000).optional(),
    maxTotal: z.coerce.number().int().min(0).max(100000).optional(),
    minFailed: z.coerce.number().int().min(0).max(100000).optional(),
    maxFailed: z.coerce.number().int().min(0).max(100000).optional(),
    // 📊 成功率は百分率（0〜100）で受ける。
    minSuccessRate: z.coerce.number().min(0).max(100).optional(),
    maxSuccessRate: z.coerce.number().min(0).max(100).optional(),
    minAverageDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    maxAverageDurationMs: z.coerce.number().int().min(0).max(86400000).optional(),
    // 📊 集計後の成否区分・最終実行年・成功数・名前文字数。
    outcome: z.enum(["all-success", "mixed", "all-failed"]).optional(),
    excludeOutcome: z.enum(["all-success", "mixed", "all-failed"]).optional(),
    lastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeLastRunYear: z.coerce.number().int().min(1900).max(9999).optional(),
    minSuccess: z.coerce.number().int().min(0).max(100000).optional(),
    maxSuccess: z.coerce.number().int().min(0).max(100000).optional(),
    minNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の複合区分・最終実行年月・ID文字数・LLM割合（%）。
    category: z.enum(["all-success-llm-only", "all-success-mixed-mode", "all-success-demo-only", "mixed-llm-only", "mixed-mixed-mode", "mixed-demo-only", "all-failed-llm-only", "all-failed-mixed-mode", "all-failed-demo-only"]).optional(),
    excludeCategory: z.enum(["all-success-llm-only", "all-success-mixed-mode", "all-success-demo-only", "mixed-llm-only", "mixed-mixed-mode", "mixed-demo-only", "all-failed-llm-only", "all-failed-mixed-mode", "all-failed-demo-only"]).optional(),
    lastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    excludeLastRunMonth: z.string().regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/).optional(),
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minLlmShare: z.coerce.number().min(0).max(100).optional(),
    maxLlmShare: z.coerce.number().min(0).max(100).optional(),
    // 📊 集計後の詳細状態区分・最終実行曜日／日（UTC）・合計／
    // 最長項目の文字数・LLM／デモ実行回数の範囲。
    stateCategory: z.enum(["clean-llm-multiple", "clean-llm-single", "clean-demo-multiple", "clean-demo-single", "failed-llm-multiple", "failed-llm-single", "failed-demo-multiple", "failed-demo-single"]).optional(),
    excludeStateCategory: z.enum(["clean-llm-multiple", "clean-llm-single", "clean-demo-multiple", "clean-demo-single", "failed-llm-multiple", "failed-llm-single", "failed-demo-multiple", "failed-demo-single"]).optional(),
    lastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeLastRunWeekday: z.coerce.number().int().min(0).max(6).optional(),
    lastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeLastRunDay: z.coerce.number().int().min(1).max(31).optional(),
    minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    minLlmCount: z.coerce.number().int().min(0).max(100000).optional(),
    maxLlmCount: z.coerce.number().int().min(0).max(100000).optional(),
    minDemoCount: z.coerce.number().int().min(0).max(100000).optional(),
    maxDemoCount: z.coerce.number().int().min(0).max(100000).optional(),
    // 📊 集計後の詳細区分・最終／最初の実行時（UTC）・最短項目の文字数。
    detailCategory: z.enum(["member-clean-llm-multiple", "member-clean-llm-single", "member-clean-demo-multiple", "member-clean-demo-single", "member-failed-llm-multiple", "member-failed-llm-single", "member-failed-demo-multiple", "member-failed-demo-single", "api-key-clean-llm-multiple", "api-key-clean-llm-single", "api-key-clean-demo-multiple", "api-key-clean-demo-single", "api-key-failed-llm-multiple", "api-key-failed-llm-single", "api-key-failed-demo-multiple", "api-key-failed-demo-single"]).optional(),
    excludeDetailCategory: z.enum(["member-clean-llm-multiple", "member-clean-llm-single", "member-clean-demo-multiple", "member-clean-demo-single", "member-failed-llm-multiple", "member-failed-llm-single", "member-failed-demo-multiple", "member-failed-demo-single", "api-key-clean-llm-multiple", "api-key-clean-llm-single", "api-key-clean-demo-multiple", "api-key-clean-demo-single", "api-key-failed-llm-multiple", "api-key-failed-llm-single", "api-key-failed-demo-multiple", "api-key-failed-demo-single"]).optional(),
    lastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeLastRunHour: z.coerce.number().int().min(0).max(23).optional(),
    firstRunHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeFirstRunHour: z.coerce.number().int().min(0).max(23).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の拡張区分・最終／最初の実行分（UTC）・文字数差の範囲。
    extendedCategory: z.enum(["member-clean-llm-multiple-spaced", "member-clean-llm-multiple-compact", "member-clean-llm-single-spaced", "member-clean-llm-single-compact", "member-clean-demo-multiple-spaced", "member-clean-demo-multiple-compact", "member-clean-demo-single-spaced", "member-clean-demo-single-compact", "member-failed-llm-multiple-spaced", "member-failed-llm-multiple-compact", "member-failed-llm-single-spaced", "member-failed-llm-single-compact", "member-failed-demo-multiple-spaced", "member-failed-demo-multiple-compact", "member-failed-demo-single-spaced", "member-failed-demo-single-compact", "api-key-clean-llm-multiple-spaced", "api-key-clean-llm-multiple-compact", "api-key-clean-llm-single-spaced", "api-key-clean-llm-single-compact", "api-key-clean-demo-multiple-spaced", "api-key-clean-demo-multiple-compact", "api-key-clean-demo-single-spaced", "api-key-clean-demo-single-compact", "api-key-failed-llm-multiple-spaced", "api-key-failed-llm-multiple-compact", "api-key-failed-llm-single-spaced", "api-key-failed-llm-single-compact", "api-key-failed-demo-multiple-spaced", "api-key-failed-demo-multiple-compact", "api-key-failed-demo-single-spaced", "api-key-failed-demo-single-compact"]).optional(),
    excludeExtendedCategory: z.enum(["member-clean-llm-multiple-spaced", "member-clean-llm-multiple-compact", "member-clean-llm-single-spaced", "member-clean-llm-single-compact", "member-clean-demo-multiple-spaced", "member-clean-demo-multiple-compact", "member-clean-demo-single-spaced", "member-clean-demo-single-compact", "member-failed-llm-multiple-spaced", "member-failed-llm-multiple-compact", "member-failed-llm-single-spaced", "member-failed-llm-single-compact", "member-failed-demo-multiple-spaced", "member-failed-demo-multiple-compact", "member-failed-demo-single-spaced", "member-failed-demo-single-compact", "api-key-clean-llm-multiple-spaced", "api-key-clean-llm-multiple-compact", "api-key-clean-llm-single-spaced", "api-key-clean-llm-single-compact", "api-key-clean-demo-multiple-spaced", "api-key-clean-demo-multiple-compact", "api-key-clean-demo-single-spaced", "api-key-clean-demo-single-compact", "api-key-failed-llm-multiple-spaced", "api-key-failed-llm-multiple-compact", "api-key-failed-llm-single-spaced", "api-key-failed-llm-single-compact", "api-key-failed-demo-multiple-spaced", "api-key-failed-demo-multiple-compact", "api-key-failed-demo-single-spaced", "api-key-failed-demo-single-compact"]).optional(),
    lastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    firstRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeFirstRunMinute: z.coerce.number().int().min(0).max(59).optional(),
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 📊 集計後の全区分・最終／最初の実行秒（UTC）・
    // 中央値項目の文字数・名前の単語数の範囲。
    fullCategory: z.enum(["member-clean-llm-multiple-spaced-detail-recorded", "member-clean-llm-multiple-spaced-detail-missing", "member-clean-llm-multiple-compact-detail-recorded", "member-clean-llm-multiple-compact-detail-missing", "member-clean-llm-single-spaced-detail-recorded", "member-clean-llm-single-spaced-detail-missing", "member-clean-llm-single-compact-detail-recorded", "member-clean-llm-single-compact-detail-missing", "member-clean-demo-multiple-spaced-detail-recorded", "member-clean-demo-multiple-spaced-detail-missing", "member-clean-demo-multiple-compact-detail-recorded", "member-clean-demo-multiple-compact-detail-missing", "member-clean-demo-single-spaced-detail-recorded", "member-clean-demo-single-spaced-detail-missing", "member-clean-demo-single-compact-detail-recorded", "member-clean-demo-single-compact-detail-missing", "member-failed-llm-multiple-spaced-detail-recorded", "member-failed-llm-multiple-spaced-detail-missing", "member-failed-llm-multiple-compact-detail-recorded", "member-failed-llm-multiple-compact-detail-missing", "member-failed-llm-single-spaced-detail-recorded", "member-failed-llm-single-spaced-detail-missing", "member-failed-llm-single-compact-detail-recorded", "member-failed-llm-single-compact-detail-missing", "member-failed-demo-multiple-spaced-detail-recorded", "member-failed-demo-multiple-spaced-detail-missing", "member-failed-demo-multiple-compact-detail-recorded", "member-failed-demo-multiple-compact-detail-missing", "member-failed-demo-single-spaced-detail-recorded", "member-failed-demo-single-spaced-detail-missing", "member-failed-demo-single-compact-detail-recorded", "member-failed-demo-single-compact-detail-missing", "api-key-clean-llm-multiple-spaced-detail-recorded", "api-key-clean-llm-multiple-spaced-detail-missing", "api-key-clean-llm-multiple-compact-detail-recorded", "api-key-clean-llm-multiple-compact-detail-missing", "api-key-clean-llm-single-spaced-detail-recorded", "api-key-clean-llm-single-spaced-detail-missing", "api-key-clean-llm-single-compact-detail-recorded", "api-key-clean-llm-single-compact-detail-missing", "api-key-clean-demo-multiple-spaced-detail-recorded", "api-key-clean-demo-multiple-spaced-detail-missing", "api-key-clean-demo-multiple-compact-detail-recorded", "api-key-clean-demo-multiple-compact-detail-missing", "api-key-clean-demo-single-spaced-detail-recorded", "api-key-clean-demo-single-spaced-detail-missing", "api-key-clean-demo-single-compact-detail-recorded", "api-key-clean-demo-single-compact-detail-missing", "api-key-failed-llm-multiple-spaced-detail-recorded", "api-key-failed-llm-multiple-spaced-detail-missing", "api-key-failed-llm-multiple-compact-detail-recorded", "api-key-failed-llm-multiple-compact-detail-missing", "api-key-failed-llm-single-spaced-detail-recorded", "api-key-failed-llm-single-spaced-detail-missing", "api-key-failed-llm-single-compact-detail-recorded", "api-key-failed-llm-single-compact-detail-missing", "api-key-failed-demo-multiple-spaced-detail-recorded", "api-key-failed-demo-multiple-spaced-detail-missing", "api-key-failed-demo-multiple-compact-detail-recorded", "api-key-failed-demo-multiple-compact-detail-missing", "api-key-failed-demo-single-spaced-detail-recorded", "api-key-failed-demo-single-spaced-detail-missing", "api-key-failed-demo-single-compact-detail-recorded", "api-key-failed-demo-single-compact-detail-missing"]).optional(),
    excludeFullCategory: z.enum(["member-clean-llm-multiple-spaced-detail-recorded", "member-clean-llm-multiple-spaced-detail-missing", "member-clean-llm-multiple-compact-detail-recorded", "member-clean-llm-multiple-compact-detail-missing", "member-clean-llm-single-spaced-detail-recorded", "member-clean-llm-single-spaced-detail-missing", "member-clean-llm-single-compact-detail-recorded", "member-clean-llm-single-compact-detail-missing", "member-clean-demo-multiple-spaced-detail-recorded", "member-clean-demo-multiple-spaced-detail-missing", "member-clean-demo-multiple-compact-detail-recorded", "member-clean-demo-multiple-compact-detail-missing", "member-clean-demo-single-spaced-detail-recorded", "member-clean-demo-single-spaced-detail-missing", "member-clean-demo-single-compact-detail-recorded", "member-clean-demo-single-compact-detail-missing", "member-failed-llm-multiple-spaced-detail-recorded", "member-failed-llm-multiple-spaced-detail-missing", "member-failed-llm-multiple-compact-detail-recorded", "member-failed-llm-multiple-compact-detail-missing", "member-failed-llm-single-spaced-detail-recorded", "member-failed-llm-single-spaced-detail-missing", "member-failed-llm-single-compact-detail-recorded", "member-failed-llm-single-compact-detail-missing", "member-failed-demo-multiple-spaced-detail-recorded", "member-failed-demo-multiple-spaced-detail-missing", "member-failed-demo-multiple-compact-detail-recorded", "member-failed-demo-multiple-compact-detail-missing", "member-failed-demo-single-spaced-detail-recorded", "member-failed-demo-single-spaced-detail-missing", "member-failed-demo-single-compact-detail-recorded", "member-failed-demo-single-compact-detail-missing", "api-key-clean-llm-multiple-spaced-detail-recorded", "api-key-clean-llm-multiple-spaced-detail-missing", "api-key-clean-llm-multiple-compact-detail-recorded", "api-key-clean-llm-multiple-compact-detail-missing", "api-key-clean-llm-single-spaced-detail-recorded", "api-key-clean-llm-single-spaced-detail-missing", "api-key-clean-llm-single-compact-detail-recorded", "api-key-clean-llm-single-compact-detail-missing", "api-key-clean-demo-multiple-spaced-detail-recorded", "api-key-clean-demo-multiple-spaced-detail-missing", "api-key-clean-demo-multiple-compact-detail-recorded", "api-key-clean-demo-multiple-compact-detail-missing", "api-key-clean-demo-single-spaced-detail-recorded", "api-key-clean-demo-single-spaced-detail-missing", "api-key-clean-demo-single-compact-detail-recorded", "api-key-clean-demo-single-compact-detail-missing", "api-key-failed-llm-multiple-spaced-detail-recorded", "api-key-failed-llm-multiple-spaced-detail-missing", "api-key-failed-llm-multiple-compact-detail-recorded", "api-key-failed-llm-multiple-compact-detail-missing", "api-key-failed-llm-single-spaced-detail-recorded", "api-key-failed-llm-single-spaced-detail-missing", "api-key-failed-llm-single-compact-detail-recorded", "api-key-failed-llm-single-compact-detail-missing", "api-key-failed-demo-multiple-spaced-detail-recorded", "api-key-failed-demo-multiple-spaced-detail-missing", "api-key-failed-demo-multiple-compact-detail-recorded", "api-key-failed-demo-multiple-compact-detail-missing", "api-key-failed-demo-single-spaced-detail-recorded", "api-key-failed-demo-single-spaced-detail-missing", "api-key-failed-demo-single-compact-detail-recorded", "api-key-failed-demo-single-compact-detail-missing"]).optional(),
    lastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeLastRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    firstRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeFirstRunSecond: z.coerce.number().int().min(0).max(59).optional(),
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    minNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    sort: z
      .enum([
        "relevance",
        "total-desc",
        "total-asc",
        "name-asc",
        "name-desc",
        "success-rate-desc",
        "success-rate-asc",
        "duration-desc",
        "duration-asc",
        "last-run-desc",
        "last-run-asc",
        "failed-desc",
        "failed-asc",
        "success-desc",
        "success-asc",
        "llm-desc",
        "llm-asc",
        "demo-desc",
        "demo-asc",
        "outcome",
        "outcome-desc",
        "name-length-asc",
        "name-length-desc",
        "llm-share-desc",
        "llm-share-asc",
        "category",
        "category-desc",
        "last-run-month-asc",
        "last-run-month-desc",
        "id-length-asc",
        "id-length-desc",
        "state-category",
        "state-category-desc",
        "last-run-weekday-asc",
        "last-run-weekday-desc",
        "last-run-day-asc",
        "last-run-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "detail-category",
        "detail-category-desc",
        "last-run-hour-asc",
        "last-run-hour-desc",
        "first-run-hour-asc",
        "first-run-hour-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "extended-category",
        "extended-category-desc",
        "last-run-minute-asc",
        "last-run-minute-desc",
        "first-run-minute-asc",
        "first-run-minute-desc",
        "length-spread-asc",
        "length-spread-desc",
        "full-category",
        "full-category-desc",
        "last-run-second-asc",
        "last-run-second-desc",
        "first-run-second-asc",
        "first-run-second-desc",
        "median-length-asc",
        "median-length-desc",
        "name-words-asc",
        "name-words-desc",
      ])
      .optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  .refine(
    (query) =>
      (!query.actorKind || query.actorKind !== query.excludeActorKind) &&
      (!query.status || query.status !== query.excludeStatus) &&
      (!query.mode || query.mode !== query.excludeMode) &&
      (!query.source || query.source !== query.excludeSource) &&
      (!query.recipeId || query.recipeId !== query.excludeRecipeId) &&
      (!query.moduleId || query.moduleId !== query.excludeModuleId) &&
      (!query.role || query.role !== query.excludeRole) &&
      !(query.hasError === false && query.errorCode) &&
      !(query.hasRecipeVersion === false && query.recipeVersion !== undefined) &&
      (!query.outcome || query.outcome !== query.excludeOutcome) &&
      (!query.lastRunYear ||
        query.lastRunYear !== query.excludeLastRunYear) &&
      // 📊 成否区分は記録側の成否条件・集計値範囲と矛盾しない範囲だけ受ける。
      !(query.status === "success" && query.outcome && query.outcome !== "all-success") &&
      !(query.status === "failed" && query.outcome && query.outcome !== "all-failed") &&
      !(query.excludeStatus === "success" && query.outcome && query.outcome !== "all-failed") &&
      !(query.excludeStatus === "failed" && query.outcome && query.outcome !== "all-success") &&
      !(query.outcome === "all-success" && (query.minFailed || 0) > 0) &&
      !(query.outcome !== "all-success" && query.outcome && query.maxFailed === 0) &&
      !(query.outcome === "all-failed" && ((query.minSuccess || 0) > 0 || (query.minSuccessRate || 0) > 0)) &&
      !(query.outcome !== "all-failed" && query.outcome && query.maxSuccess === 0) &&
      !(query.outcome === "all-success" && query.maxSuccessRate !== undefined && query.maxSuccessRate < 100) &&
      !(query.outcome === "mixed" && ((query.minSuccessRate || 0) >= 100 || (query.maxSuccessRate !== undefined && query.maxSuccessRate <= 0))) &&
      // 📊 複合区分・最終実行年月とその除外の重なり、複合区分と
      // 成否区分・成否・モード、年月と年、LLM割合とモード構成の矛盾。
      (!query.category || query.category !== query.excludeCategory) &&
      (!query.lastRunMonth ||
        query.lastRunMonth !== query.excludeLastRunMonth) &&
      usageCategoryAgrees(query.category, query) &&
      usageCategoryExclusionAgrees(query.excludeCategory, query) &&
      (!query.lastRunMonth ||
        ((query.lastRunYear === undefined ||
          Number(query.lastRunMonth.slice(0, 4)) === query.lastRunYear) &&
          (query.excludeLastRunYear === undefined ||
            Number(query.lastRunMonth.slice(0, 4)) !==
              query.excludeLastRunYear))) &&
      usageLlmShareAgrees(query) &&
      // 📊 詳細状態区分・最終実行曜日／日とその除外の重なり、
      // 詳細状態区分と成否区分・複合区分・成否・モード・集計値範囲、
      // 日と年月、合計・最長と個別の文字数範囲、
      // LLM／デモ回数とモード・複合区分・LLM割合の矛盾。
      (!query.stateCategory ||
        query.stateCategory !== query.excludeStateCategory) &&
      (query.lastRunWeekday === undefined ||
        query.lastRunWeekday !== query.excludeLastRunWeekday) &&
      (query.lastRunDay === undefined ||
        query.lastRunDay !== query.excludeLastRunDay) &&
      usageStateAgrees(query.stateCategory, query) &&
      usageStateExclusionAgrees(query.excludeStateCategory, query) &&
      usageModeCountsAgree(query) &&
      (!query.lastRunMonth ||
        query.lastRunDay === undefined ||
        query.lastRunDay <=
          (Number(query.lastRunMonth.slice(5, 7)) === 2
            ? 29
            : [4, 6, 9, 11].includes(Number(query.lastRunMonth.slice(5, 7)))
              ? 30
              : 31)) &&
      (query.maxTotalLength === undefined ||
        (query.minNameLength || 0) + (query.minIdLength || 0) <=
          query.maxTotalLength) &&
      (query.minTotalLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minTotalLength <= query.maxLongestLength * 3) &&
      (query.maxLongestLength === undefined ||
        ((query.minNameLength || 0) <= query.maxLongestLength &&
          (query.minIdLength || 0) <= query.maxLongestLength)) &&
      (query.minLongestLength === undefined ||
        query.maxTotalLength === undefined ||
        query.minLongestLength <= query.maxTotalLength) &&
      // 📊 詳細区分・最終／最初の実行時とその除外の重なり、
      // 詳細区分と実行者種別・詳細状態区分・集計値範囲、
      // 最短と個別・合計・最長の文字数範囲の矛盾。
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.lastRunHour === undefined ||
        query.lastRunHour !== query.excludeLastRunHour) &&
      (query.firstRunHour === undefined ||
        query.firstRunHour !== query.excludeFirstRunHour) &&
      usageDetailAgrees(query.detailCategory, query) &&
      usageDetailExclusionAgrees(query.excludeDetailCategory, query) &&
      (query.minShortestLength === undefined ||
        ((query.maxNameLength === undefined ||
          query.minShortestLength <= query.maxNameLength) &&
          (query.maxIdLength === undefined ||
            query.minShortestLength <= query.maxIdLength) &&
          (query.maxTotalLength === undefined ||
            query.minShortestLength * 3 <= query.maxTotalLength) &&
          (query.maxLongestLength === undefined ||
            query.minShortestLength <= query.maxLongestLength))) &&
      // 📊 拡張区分・最終／最初の実行分とその除外の重なり、
      // 拡張区分と詳細区分・実行者種別・詳細状態区分・集計値範囲・
      // 名前の空白、除外拡張区分が他の条件で固定される場合、
      // 文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.lastRunMinute === undefined ||
        query.lastRunMinute !== query.excludeLastRunMinute) &&
      (query.firstRunMinute === undefined ||
        query.firstRunMinute !== query.excludeFirstRunMinute) &&
      usageExtendedAgrees(query.extendedCategory, query) &&
      usageExtendedExclusionAgrees(query.excludeExtendedCategory, query) &&
      usageLengthSpreadAgrees(query) &&
      // 📊 全区分・最終／最初の実行秒とその除外の重なり、
      // 全区分と拡張区分・詳細区分・実行者種別・詳細状態区分・
      // 集計値範囲・名前の空白・単語数・ロール条件、
      // 除外全区分が他の条件で固定される場合、
      // 中央値項目と個別・合計・最長・最短・文字数差の文字数範囲、
      // 名前の単語数と名前文字数・名前の空白の矛盾。
      (!query.fullCategory ||
        query.fullCategory !== query.excludeFullCategory) &&
      (query.lastRunSecond === undefined ||
        query.lastRunSecond !== query.excludeLastRunSecond) &&
      (query.firstRunSecond === undefined ||
        query.firstRunSecond !== query.excludeFirstRunSecond) &&
      usageFullAgrees(query.fullCategory, query) &&
      usageFullExclusionAgrees(query.excludeFullCategory, query) &&
      usageMedianLengthAgrees(query) &&
      usageNameWordsAgrees(query),
    { message: "conflicting usage filters" },
  )
  .refine(
    (query) =>
      (query.minTotal === undefined ||
        query.maxTotal === undefined ||
        query.minTotal <= query.maxTotal) &&
      (query.minFailed === undefined ||
        query.maxFailed === undefined ||
        query.minFailed <= query.maxFailed) &&
      (query.minSuccessRate === undefined ||
        query.maxSuccessRate === undefined ||
        query.minSuccessRate <= query.maxSuccessRate) &&
      (query.minAverageDurationMs === undefined ||
        query.maxAverageDurationMs === undefined ||
        query.minAverageDurationMs <= query.maxAverageDurationMs) &&
      (query.minSuccess === undefined ||
        query.maxSuccess === undefined ||
        query.minSuccess <= query.maxSuccess) &&
      (query.minNameLength === undefined ||
        query.maxNameLength === undefined ||
        query.minNameLength <= query.maxNameLength) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minLlmShare === undefined ||
        query.maxLlmShare === undefined ||
        query.minLlmShare <= query.maxLlmShare) &&
      (query.minTotalLength === undefined ||
        query.maxTotalLength === undefined ||
        query.minTotalLength <= query.maxTotalLength) &&
      (query.minLongestLength === undefined ||
        query.maxLongestLength === undefined ||
        query.minLongestLength <= query.maxLongestLength) &&
      (query.minLlmCount === undefined ||
        query.maxLlmCount === undefined ||
        query.minLlmCount <= query.maxLlmCount) &&
      (query.minDemoCount === undefined ||
        query.maxDemoCount === undefined ||
        query.minDemoCount <= query.maxDemoCount) &&
      (query.minShortestLength === undefined ||
        query.maxShortestLength === undefined ||
        query.minShortestLength <= query.maxShortestLength) &&
      (query.minLengthSpread === undefined ||
        query.maxLengthSpread === undefined ||
        query.minLengthSpread <= query.maxLengthSpread),
    { message: "usage range minimum must be at most maximum" },
  );
