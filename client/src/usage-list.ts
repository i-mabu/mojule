// 📊 利用状況の集計の絞り込み条件
// 画面の入力を利用状況 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface UsageListFilters {
  query: string;
  match: string;
  actorKind: string;
  excludeActorKind: string;
  source: string;
  errorCode: string;
  moduleId: string;
  minTotal: string;
  maxTotal: string;
  status: string;
  excludeStatus: string;
  mode: string;
  excludeMode: string;
  recipeId: string;
  excludeRecipeId: string;
  excludeSource: string;
  excludeModuleId: string;
  role: string;
  excludeRole: string;
  hasError: string;
  hasRecipeVersion: string;
  recipeVersion: string;
  minFailed: string;
  maxFailed: string;
  minSuccessRate: string;
  maxSuccessRate: string;
  minAverageDurationMs: string;
  maxAverageDurationMs: string;
  outcome: string;
  excludeOutcome: string;
  lastRunYear: string;
  excludeLastRunYear: string;
  minSuccess: string;
  maxSuccess: string;
  minNameLength: string;
  maxNameLength: string;
  category: string;
  excludeCategory: string;
  lastRunMonth: string;
  excludeLastRunMonth: string;
  minIdLength: string;
  maxIdLength: string;
  minLlmShare: string;
  maxLlmShare: string;
  stateCategory: string;
  excludeStateCategory: string;
  lastRunWeekday: string;
  excludeLastRunWeekday: string;
  lastRunDay: string;
  excludeLastRunDay: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minLlmCount: string;
  maxLlmCount: string;
  minDemoCount: string;
  maxDemoCount: string;
  detailCategory: string;
  excludeDetailCategory: string;
  lastRunHour: string;
  excludeLastRunHour: string;
  firstRunHour: string;
  excludeFirstRunHour: string;
  minShortestLength: string;
  maxShortestLength: string;
  extendedCategory: string;
  excludeExtendedCategory: string;
  lastRunMinute: string;
  excludeLastRunMinute: string;
  firstRunMinute: string;
  excludeFirstRunMinute: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  fullCategory: string;
  excludeFullCategory: string;
  lastRunSecond: string;
  excludeLastRunSecond: string;
  firstRunSecond: string;
  excludeFirstRunSecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minNameWords: string;
  maxNameWords: string;
  sort: string;
  from: string;
  to: string;
}

export type UsageListPeriod = "all" | "today" | "past7" | "past30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyUsageListFilters: UsageListFilters = {
  query: "",
  match: "all",
  actorKind: "",
  excludeActorKind: "",
  source: "",
  errorCode: "",
  moduleId: "",
  minTotal: "",
  maxTotal: "",
  status: "",
  excludeStatus: "",
  mode: "",
  excludeMode: "",
  recipeId: "",
  excludeRecipeId: "",
  excludeSource: "",
  excludeModuleId: "",
  role: "",
  excludeRole: "",
  hasError: "",
  hasRecipeVersion: "",
  recipeVersion: "",
  minFailed: "",
  maxFailed: "",
  minSuccessRate: "",
  maxSuccessRate: "",
  minAverageDurationMs: "",
  maxAverageDurationMs: "",
  outcome: "",
  excludeOutcome: "",
  lastRunYear: "",
  excludeLastRunYear: "",
  minSuccess: "",
  maxSuccess: "",
  minNameLength: "",
  maxNameLength: "",
  category: "",
  excludeCategory: "",
  lastRunMonth: "",
  excludeLastRunMonth: "",
  minIdLength: "",
  maxIdLength: "",
  minLlmShare: "",
  maxLlmShare: "",
  stateCategory: "",
  excludeStateCategory: "",
  lastRunWeekday: "",
  excludeLastRunWeekday: "",
  lastRunDay: "",
  excludeLastRunDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minLlmCount: "",
  maxLlmCount: "",
  minDemoCount: "",
  maxDemoCount: "",
  detailCategory: "",
  excludeDetailCategory: "",
  lastRunHour: "",
  excludeLastRunHour: "",
  firstRunHour: "",
  excludeFirstRunHour: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  lastRunMinute: "",
  excludeLastRunMinute: "",
  firstRunMinute: "",
  excludeFirstRunMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  lastRunSecond: "",
  excludeLastRunSecond: "",
  firstRunSecond: "",
  excludeFirstRunSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minNameWords: "",
  maxNameWords: "",
  sort: "total-desc",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const usageListPageSize = 8;

function dateTimeInputValue(date: Date, endOfDay: boolean): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${endOfDay ? "23:59" : "00:00"}`;
}

// 🗓️ よく使う集計期間を日時欄へ入れる。終了日は常に今日にする。
export function usageListPeriodRange(
  period: UsageListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "past7" ? 6 : 29;
  const from = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days,
  );
  return {
    from: dateTimeInputValue(from, false),
    to: dateTimeInputValue(now, true),
  };
}

// 🔎 有効な条件の数。期間はまとめて 1 件と数える。
export function activeUsageListFilterCount(
  filters: UsageListFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.actorKind,
    filters.excludeActorKind,
    filters.source,
    filters.errorCode,
    filters.moduleId.trim(),
    filters.minTotal || filters.maxTotal,
    filters.status,
    filters.excludeStatus,
    filters.mode,
    filters.excludeMode,
    filters.recipeId.trim(),
    filters.excludeRecipeId,
    filters.excludeSource,
    filters.excludeModuleId,
    filters.role,
    filters.excludeRole,
    filters.hasError,
    filters.hasRecipeVersion,
    filters.recipeVersion,
    filters.minFailed || filters.maxFailed,
    filters.minSuccessRate || filters.maxSuccessRate,
    filters.minAverageDurationMs || filters.maxAverageDurationMs,
    filters.outcome,
    filters.excludeOutcome,
    filters.lastRunYear,
    filters.excludeLastRunYear,
    filters.minSuccess || filters.maxSuccess,
    filters.minNameLength || filters.maxNameLength,
    filters.category,
    filters.excludeCategory,
    filters.lastRunMonth,
    filters.excludeLastRunMonth,
    filters.minIdLength || filters.maxIdLength,
    filters.minLlmShare || filters.maxLlmShare,
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.lastRunWeekday,
    filters.excludeLastRunWeekday,
    filters.lastRunDay,
    filters.excludeLastRunDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minLlmCount || filters.maxLlmCount,
    filters.minDemoCount || filters.maxDemoCount,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.lastRunHour,
    filters.excludeLastRunHour,
    filters.firstRunHour,
    filters.excludeFirstRunHour,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.lastRunMinute,
    filters.excludeLastRunMinute,
    filters.firstRunMinute,
    filters.excludeFirstRunMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.lastRunSecond,
    filters.excludeLastRunSecond,
    filters.firstRunSecond,
    filters.excludeFirstRunSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minNameWords || filters.maxNameWords,
    filters.sort === "total-desc" ? "" : filters.sort,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転・重なりだけを知らせる。
export function usageListFilterError(
  filters: UsageListFilters,
):
  | "period"
  | "actorKind"
  | "total"
  | "conflict"
  | "range"
  | "state-category"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (
    filters.actorKind &&
    filters.actorKind === filters.excludeActorKind
  )
    return "actorKind";
  if (
    filters.minTotal &&
    filters.maxTotal &&
    Number(filters.minTotal) > Number(filters.maxTotal)
  )
    return "total";
  const pairs: Array<[string, string]> = [
    [filters.status, filters.excludeStatus],
    [filters.mode, filters.excludeMode],
    [filters.source, filters.excludeSource],
    [filters.recipeId.trim(), filters.excludeRecipeId],
    [filters.moduleId.trim(), filters.excludeModuleId],
    [filters.role, filters.excludeRole],
    [filters.outcome, filters.excludeOutcome],
    [filters.lastRunYear, filters.excludeLastRunYear],
    [filters.category, filters.excludeCategory],
    [filters.lastRunMonth, filters.excludeLastRunMonth],
    [filters.lastRunWeekday, filters.excludeLastRunWeekday],
    [filters.lastRunDay, filters.excludeLastRunDay],
    [filters.lastRunHour, filters.excludeLastRunHour],
    [filters.firstRunHour, filters.excludeFirstRunHour],
    [filters.lastRunMinute, filters.excludeLastRunMinute],
    [filters.firstRunMinute, filters.excludeFirstRunMinute],
    [filters.lastRunSecond, filters.excludeLastRunSecond],
    [filters.firstRunSecond, filters.excludeFirstRunSecond],
  ];
  if (pairs.some(([a, b]) => a && a === b)) return "conflict";
  if (filters.hasError === "false" && filters.errorCode) return "conflict";
  if (filters.hasRecipeVersion === "false" && filters.recipeVersion)
    return "conflict";
  // 📊 成否区分と成否条件・集計値範囲の矛盾。
  const outcome = filters.outcome;
  if (
    (filters.status === "success" && outcome && outcome !== "all-success") ||
    (filters.status === "failed" && outcome && outcome !== "all-failed") ||
    (filters.excludeStatus === "success" &&
      outcome &&
      outcome !== "all-failed") ||
    (filters.excludeStatus === "failed" &&
      outcome &&
      outcome !== "all-success") ||
    (outcome === "all-success" && Number(filters.minFailed || 0) > 0) ||
    (outcome && outcome !== "all-success" && filters.maxFailed === "0") ||
    (outcome === "all-failed" &&
      (Number(filters.minSuccess || 0) > 0 ||
        Number(filters.minSuccessRate || 0) > 0)) ||
    (outcome && outcome !== "all-failed" && filters.maxSuccess === "0") ||
    (outcome === "all-success" &&
      filters.maxSuccessRate !== "" &&
      Number(filters.maxSuccessRate) < 100) ||
    (outcome === "mixed" &&
      (Number(filters.minSuccessRate || 0) >= 100 ||
        (filters.maxSuccessRate !== "" &&
          Number(filters.maxSuccessRate) <= 0)))
  )
    return "conflict";
  // 📊 複合区分と成否区分・成否・モード・LLM割合、年月と年の矛盾。
  const categoryParts = (category: string) => ({
    outcome: category.startsWith("all-success")
      ? "all-success"
      : category.startsWith("all-failed")
        ? "all-failed"
        : "mixed",
    mode: category.endsWith("llm-only")
      ? "llm-only"
      : category.endsWith("demo-only")
        ? "demo-only"
        : "mixed-mode",
  });
  if (filters.category) {
    const { outcome: catOutcome, mode: catMode } = categoryParts(
      filters.category,
    );
    if (
      (filters.outcome && filters.outcome !== catOutcome) ||
      filters.excludeOutcome === catOutcome ||
      (filters.status === "success" && catOutcome !== "all-success") ||
      (filters.status === "failed" && catOutcome !== "all-failed") ||
      (filters.excludeStatus === "success" && catOutcome !== "all-failed") ||
      (filters.excludeStatus === "failed" && catOutcome !== "all-success") ||
      (filters.mode === "llm" && catMode !== "llm-only") ||
      (filters.mode === "demo" && catMode !== "demo-only") ||
      (filters.excludeMode === "llm" && catMode !== "demo-only") ||
      (filters.excludeMode === "demo" && catMode !== "llm-only") ||
      (catOutcome === "all-success" && Number(filters.minFailed || 0) > 0) ||
      (catOutcome !== "all-success" && filters.maxFailed === "0") ||
      (catOutcome === "all-failed" &&
        (Number(filters.minSuccess || 0) > 0 ||
          Number(filters.minSuccessRate || 0) > 0)) ||
      (catOutcome !== "all-failed" && filters.maxSuccess === "0") ||
      (catMode === "demo-only" && Number(filters.minLlmShare || 0) > 0) ||
      (catMode === "llm-only" &&
        filters.maxLlmShare !== "" &&
        Number(filters.maxLlmShare) < 100) ||
      (catMode === "mixed-mode" &&
        (Number(filters.minLlmShare || 0) >= 100 ||
          (filters.maxLlmShare !== "" &&
            Number(filters.maxLlmShare) <= 0)))
    )
      return "conflict";
  }
  if (filters.excludeCategory) {
    const { outcome: exOutcome, mode: exMode } = categoryParts(
      filters.excludeCategory,
    );
    const outcomeFixed =
      filters.outcome === exOutcome ||
      (filters.status === "success" && exOutcome === "all-success") ||
      (filters.status === "failed" && exOutcome === "all-failed") ||
      (filters.excludeStatus === "success" && exOutcome === "all-failed") ||
      (filters.excludeStatus === "failed" && exOutcome === "all-success");
    const modeFixed =
      (filters.mode === "llm" && exMode === "llm-only") ||
      (filters.mode === "demo" && exMode === "demo-only") ||
      (filters.excludeMode === "llm" && exMode === "demo-only") ||
      (filters.excludeMode === "demo" && exMode === "llm-only");
    if (outcomeFixed && modeFixed) return "conflict";
  }
  if (
    filters.lastRunMonth &&
    ((filters.lastRunYear &&
      filters.lastRunMonth.slice(0, 4) !== filters.lastRunYear) ||
      (filters.excludeLastRunYear &&
        filters.lastRunMonth.slice(0, 4) === filters.excludeLastRunYear))
  )
    return "conflict";
  if (
    ((filters.mode === "llm" || filters.excludeMode === "demo") &&
      filters.maxLlmShare !== "" &&
      Number(filters.maxLlmShare) < 100) ||
    ((filters.mode === "demo" || filters.excludeMode === "llm") &&
      Number(filters.minLlmShare || 0) > 0)
  )
    return "conflict";
  // 📊 詳細区分と実行者種別・詳細状態区分の矛盾。詳細区分の
  // 状態部分は詳細状態区分と同じ検査へ回す。
  const detailParts = (detailCategory: string) => {
    const member = detailCategory.startsWith("member-");
    return {
      kind: member ? "member" : "api_key",
      state: detailCategory.slice(
        member ? "member-".length : "api-key-".length,
      ),
    };
  };
  // 📊 拡張区分と詳細区分・実行者種別・詳細状態区分・名前の空白の矛盾。
  // 拡張区分の詳細部分は詳細区分と同じ検査へ回す。
  const extendedParts = (extendedCategory: string) => ({
    detail: extendedCategory.replace(/-(spaced|compact)$/, ""),
    spaced: extendedCategory.endsWith("-spaced"),
  });
  if (filters.extendedCategory) {
    const { detail, spaced } = extendedParts(filters.extendedCategory);
    if (
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (spaced &&
        filters.maxNameLength !== "" &&
        Number(filters.maxNameLength) < 2)
    )
      return "state-category";
  }
  // 📊 全区分と拡張区分・詳細区分・名前の空白・単語数・ロール条件の矛盾。
  // 全区分の拡張部分は拡張区分と同じ検査へ回す。
  const fullParts = (fullCategory: string) => {
    const recorded = fullCategory.endsWith("-detail-recorded");
    const extended = fullCategory.replace(
      /-detail-(recorded|missing)$/,
      "",
    );
    return { recorded, extended, ...extendedParts(extended) };
  };
  if (filters.fullCategory) {
    const { recorded, extended, detail, spaced } = fullParts(
      filters.fullCategory,
    );
    if (
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory &&
        filters.extendedCategory !== extended) ||
      filters.excludeExtendedCategory === extended ||
      (filters.detailCategory && filters.detailCategory !== detail) ||
      filters.excludeDetailCategory === detail ||
      (spaced && filters.maxNameWords === "0") ||
      (!spaced &&
        filters.minNameWords !== "" &&
        Number(filters.minNameWords) >= 2) ||
      (filters.role.trim() &&
        (!detail.startsWith("member-") || !recorded))
    )
      return "state-category";
  }
  const effectiveExtendedCategory =
    filters.extendedCategory ||
    (filters.fullCategory
      ? fullParts(filters.fullCategory).extended
      : "");
  const effectiveDetailCategory =
    filters.detailCategory ||
    (effectiveExtendedCategory
      ? extendedParts(effectiveExtendedCategory).detail
      : "");
  if (effectiveDetailCategory) {
    const { kind, state } = detailParts(effectiveDetailCategory);
    if (
      (filters.detailCategory &&
        filters.detailCategory === filters.excludeDetailCategory) ||
      (filters.actorKind && filters.actorKind !== kind) ||
      filters.excludeActorKind === kind ||
      (filters.stateCategory && filters.stateCategory !== state) ||
      filters.excludeStateCategory === state
    )
      return "state-category";
  }
  // 📊 詳細状態区分と成否区分・複合区分・成否・モード・集計値範囲の矛盾。
  const stateParts = (stateCategory: string) => ({
    clean: stateCategory.startsWith("clean-"),
    llm: stateCategory.includes("-llm-"),
    multiple: stateCategory.endsWith("-multiple"),
  });
  const effectiveStateCategory =
    filters.stateCategory ||
    (effectiveDetailCategory
      ? detailParts(effectiveDetailCategory).state
      : "");
  if (effectiveStateCategory) {
    const { clean, llm, multiple } = stateParts(effectiveStateCategory);
    const cat = filters.category ? categoryParts(filters.category) : null;
    if (
      effectiveStateCategory === filters.excludeStateCategory ||
      (filters.outcome &&
        (clean
          ? filters.outcome !== "all-success"
          : filters.outcome === "all-success")) ||
      (clean && filters.excludeOutcome === "all-success") ||
      (cat &&
        ((clean && cat.outcome !== "all-success") ||
          (!clean && cat.outcome === "all-success") ||
          (llm && cat.mode === "demo-only") ||
          (!llm && cat.mode !== "demo-only"))) ||
      (filters.status === "success" && !clean) ||
      (filters.status === "failed" && clean) ||
      (filters.excludeStatus === "success" && clean) ||
      (filters.excludeStatus === "failed" && !clean) ||
      (filters.mode === "llm" && !llm) ||
      (filters.mode === "demo" && llm) ||
      (filters.excludeMode === "llm" && llm) ||
      (filters.excludeMode === "demo" && !llm) ||
      (clean && Number(filters.minFailed || 0) > 0) ||
      (!clean && filters.maxFailed === "0") ||
      (clean &&
        filters.maxSuccessRate !== "" &&
        Number(filters.maxSuccessRate) < 100) ||
      (!clean && Number(filters.minSuccessRate || 0) >= 100) ||
      (!llm && Number(filters.minLlmShare || 0) > 0) ||
      (llm && filters.maxLlmShare === "0") ||
      (!llm && Number(filters.minLlmCount || 0) > 0) ||
      (llm && filters.maxLlmCount === "0") ||
      (!multiple &&
        (Number(filters.minTotal || 0) > 1 ||
          filters.maxTotal === "0" ||
          Number(filters.minSuccess || 0) > 1 ||
          Number(filters.minFailed || 0) > 1 ||
          (Number(filters.minSuccess || 0) >= 1 &&
            Number(filters.minFailed || 0) >= 1) ||
          Number(filters.minLlmCount || 0) > 1 ||
          Number(filters.minDemoCount || 0) > 1 ||
          (Number(filters.minLlmCount || 0) >= 1 &&
            Number(filters.minDemoCount || 0) >= 1))) ||
      (multiple &&
        filters.maxTotal !== "" &&
        Number(filters.maxTotal) <= 1)
    )
      return "state-category";
  }
  if (filters.excludeStateCategory) {
    const { clean, llm, multiple } = stateParts(
      filters.excludeStateCategory,
    );
    const cat = filters.category ? categoryParts(filters.category) : null;
    const cleanFixed =
      filters.outcome === "all-success" ||
      cat?.outcome === "all-success" ||
      filters.status === "success" ||
      filters.excludeStatus === "failed" ||
      filters.maxFailed === "0" ||
      Number(filters.minSuccessRate || 0) >= 100;
    const failedFixed =
      (filters.outcome !== "" && filters.outcome !== "all-success") ||
      (cat !== null && cat.outcome !== "all-success") ||
      filters.status === "failed" ||
      filters.excludeStatus === "success" ||
      Number(filters.minFailed || 0) > 0;
    const llmFixed =
      filters.mode === "llm" ||
      filters.excludeMode === "demo" ||
      Number(filters.minLlmShare || 0) > 0 ||
      Number(filters.minLlmCount || 0) > 0 ||
      (cat !== null && cat.mode !== "demo-only");
    const demoFixed =
      filters.mode === "demo" ||
      filters.excludeMode === "llm" ||
      filters.maxLlmShare === "0" ||
      filters.maxLlmCount === "0" ||
      cat?.mode === "demo-only";
    if (
      (clean ? cleanFixed : failedFixed) &&
      (llm ? llmFixed : demoFixed) &&
      (multiple
        ? Number(filters.minTotal || 0) >= 2
        : filters.maxTotal === "1")
    )
      return "state-category";
  }
  if (filters.excludeDetailCategory) {
    const { kind, state } = detailParts(filters.excludeDetailCategory);
    const otherKind = kind === "member" ? "api_key" : "member";
    const kindFixed =
      filters.actorKind === kind ||
      filters.excludeActorKind === otherKind;
    // 📌 状態部分が他の条件で固定されるかは、除外詳細状態区分の
    // 検査と同じ考え方で見る。
    const { clean, llm, multiple } = stateParts(state);
    const cat = filters.category ? categoryParts(filters.category) : null;
    const cleanFixed =
      filters.outcome === "all-success" ||
      cat?.outcome === "all-success" ||
      filters.status === "success" ||
      filters.excludeStatus === "failed" ||
      filters.maxFailed === "0" ||
      Number(filters.minSuccessRate || 0) >= 100;
    const failedFixed =
      (filters.outcome !== "" && filters.outcome !== "all-success") ||
      (cat !== null && cat.outcome !== "all-success") ||
      filters.status === "failed" ||
      filters.excludeStatus === "success" ||
      Number(filters.minFailed || 0) > 0;
    const llmFixed =
      filters.mode === "llm" ||
      filters.excludeMode === "demo" ||
      Number(filters.minLlmShare || 0) > 0 ||
      Number(filters.minLlmCount || 0) > 0 ||
      (cat !== null && cat.mode !== "demo-only");
    const demoFixed =
      filters.mode === "demo" ||
      filters.excludeMode === "llm" ||
      filters.maxLlmShare === "0" ||
      filters.maxLlmCount === "0" ||
      cat?.mode === "demo-only";
    const stateFixed =
      effectiveStateCategory === state ||
      ((clean ? cleanFixed : failedFixed) &&
        (llm ? llmFixed : demoFixed) &&
        (multiple
          ? Number(filters.minTotal || 0) >= 2
          : filters.maxTotal === "1"));
    if (kindFixed && stateFixed) return "state-category";
  }
  if (
    filters.fullCategory &&
    fullParts(filters.fullCategory).spaced &&
    filters.maxNameLength !== "" &&
    Number(filters.maxNameLength) < 2
  )
    return "state-category";
  if (filters.excludeFullCategory) {
    const { recorded, extended, detail, spaced } = fullParts(
      filters.excludeFullCategory,
    );
    const { kind, state } = detailParts(detail);
    const otherKind = kind === "member" ? "api_key" : "member";
    const kindFixed =
      filters.actorKind === kind ||
      filters.excludeActorKind === otherKind;
    const { clean, llm, multiple } = stateParts(state);
    const cat = filters.category ? categoryParts(filters.category) : null;
    const cleanFixed =
      filters.outcome === "all-success" ||
      cat?.outcome === "all-success" ||
      filters.status === "success" ||
      filters.excludeStatus === "failed" ||
      filters.maxFailed === "0" ||
      Number(filters.minSuccessRate || 0) >= 100;
    const failedFixed =
      (filters.outcome !== "" && filters.outcome !== "all-success") ||
      (cat !== null && cat.outcome !== "all-success") ||
      filters.status === "failed" ||
      filters.excludeStatus === "success" ||
      Number(filters.minFailed || 0) > 0;
    const llmFixed =
      filters.mode === "llm" ||
      filters.excludeMode === "demo" ||
      Number(filters.minLlmShare || 0) > 0 ||
      Number(filters.minLlmCount || 0) > 0 ||
      (cat !== null && cat.mode !== "demo-only");
    const demoFixed =
      filters.mode === "demo" ||
      filters.excludeMode === "llm" ||
      filters.maxLlmShare === "0" ||
      filters.maxLlmCount === "0" ||
      cat?.mode === "demo-only";
    const stateFixed =
      effectiveStateCategory === state ||
      ((clean ? cleanFixed : failedFixed) &&
        (llm ? llmFixed : demoFixed) &&
        (multiple
          ? Number(filters.minTotal || 0) >= 2
          : filters.maxTotal === "1"));
    const detailFixed =
      effectiveDetailCategory === detail || (kindFixed && stateFixed);
    const spacedFixed =
      effectiveExtendedCategory === extended ||
      (spaced && Number(filters.minNameWords || 0) >= 2) ||
      (!spaced &&
        ((filters.maxNameWords !== "" &&
          Number(filters.maxNameWords) <= 1) ||
          (filters.maxNameLength !== "" &&
            Number(filters.maxNameLength) <= 1)));
    const recordFixed =
      recorded && kind === "member" && Boolean(filters.role.trim());
    if (detailFixed && spacedFixed && recordFixed)
      return "state-category";
  }
  if (filters.excludeExtendedCategory) {
    const { detail, spaced } = extendedParts(
      filters.excludeExtendedCategory,
    );
    const { kind, state } = detailParts(detail);
    const otherKind = kind === "member" ? "api_key" : "member";
    const kindFixed =
      filters.actorKind === kind ||
      filters.excludeActorKind === otherKind;
    const { clean, llm, multiple } = stateParts(state);
    const cat = filters.category ? categoryParts(filters.category) : null;
    const cleanFixed =
      filters.outcome === "all-success" ||
      cat?.outcome === "all-success" ||
      filters.status === "success" ||
      filters.excludeStatus === "failed" ||
      filters.maxFailed === "0" ||
      Number(filters.minSuccessRate || 0) >= 100;
    const failedFixed =
      (filters.outcome !== "" && filters.outcome !== "all-success") ||
      (cat !== null && cat.outcome !== "all-success") ||
      filters.status === "failed" ||
      filters.excludeStatus === "success" ||
      Number(filters.minFailed || 0) > 0;
    const llmFixed =
      filters.mode === "llm" ||
      filters.excludeMode === "demo" ||
      Number(filters.minLlmShare || 0) > 0 ||
      Number(filters.minLlmCount || 0) > 0 ||
      (cat !== null && cat.mode !== "demo-only");
    const demoFixed =
      filters.mode === "demo" ||
      filters.excludeMode === "llm" ||
      filters.maxLlmShare === "0" ||
      filters.maxLlmCount === "0" ||
      cat?.mode === "demo-only";
    const stateFixed =
      effectiveStateCategory === state ||
      ((clean ? cleanFixed : failedFixed) &&
        (llm ? llmFixed : demoFixed) &&
        (multiple
          ? Number(filters.minTotal || 0) >= 2
          : filters.maxTotal === "1"));
    const detailFixed =
      effectiveDetailCategory === detail || (kindFixed && stateFixed);
    const shapeFixed =
      !spaced &&
      filters.maxNameLength !== "" &&
      Number(filters.maxNameLength) <= 1;
    if (detailFixed && shapeFixed) return "state-category";
  }
  // 📊 LLM／デモ回数とモード・複合区分・LLM割合・回数範囲の矛盾。
  const catMode = filters.category
    ? categoryParts(filters.category).mode
    : "";
  if (
    ((filters.mode === "llm" ||
      filters.excludeMode === "demo" ||
      catMode === "llm-only") &&
      Number(filters.minDemoCount || 0) > 0) ||
    ((filters.mode === "demo" ||
      filters.excludeMode === "llm" ||
      catMode === "demo-only") &&
      Number(filters.minLlmCount || 0) > 0) ||
    (catMode === "mixed-mode" &&
      (filters.maxLlmCount === "0" || filters.maxDemoCount === "0")) ||
    (Number(filters.minLlmShare || 0) > 0 &&
      filters.maxLlmCount === "0") ||
    (filters.maxLlmShare === "0" &&
      Number(filters.minLlmCount || 0) > 0) ||
    (Number(filters.minLlmShare || 0) >= 100 &&
      Number(filters.minDemoCount || 0) > 0) ||
    (filters.maxLlmShare !== "" &&
      Number(filters.maxLlmShare) < 100 &&
      filters.maxDemoCount === "0") ||
    (filters.maxTotal !== "" &&
      (Number(filters.minLlmCount || 0) > Number(filters.maxTotal) ||
        Number(filters.minDemoCount || 0) > Number(filters.maxTotal) ||
        Number(filters.minLlmCount || 0) +
          Number(filters.minDemoCount || 0) >
          Number(filters.maxTotal)))
  )
    return "conflict";
  // 🗓️ 最終実行日と最終実行年月の矛盾（2月はうるう年を許容）。
  if (filters.lastRunMonth && filters.lastRunDay) {
    const month = Number(filters.lastRunMonth.slice(5, 7));
    const maxDay =
      month === 2 ? 29 : [4, 6, 9, 11].includes(month) ? 30 : 31;
    if (Number(filters.lastRunDay) > maxDay) return "conflict";
  }
  // 🔤 合計・最長項目と個別の文字数範囲の矛盾。
  if (
    (filters.maxTotalLength &&
      Number(filters.minNameLength || 0) +
        Number(filters.minIdLength || 0) >
        Number(filters.maxTotalLength)) ||
    (filters.minTotalLength &&
      filters.maxLongestLength &&
      Number(filters.minTotalLength) >
        Number(filters.maxLongestLength) * 3) ||
    (filters.maxLongestLength &&
      (Number(filters.minNameLength || 0) >
        Number(filters.maxLongestLength) ||
        Number(filters.minIdLength || 0) >
          Number(filters.maxLongestLength))) ||
    (filters.minLongestLength &&
      filters.maxTotalLength &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength)) ||
    (filters.minShortestLength &&
      ((filters.maxNameLength &&
        Number(filters.minShortestLength) >
          Number(filters.maxNameLength)) ||
        (filters.maxIdLength &&
          Number(filters.minShortestLength) >
            Number(filters.maxIdLength)) ||
        (filters.maxTotalLength &&
          Number(filters.minShortestLength) * 3 >
            Number(filters.maxTotalLength)) ||
        (filters.maxLongestLength &&
          Number(filters.minShortestLength) >
            Number(filters.maxLongestLength)))) ||
    // 🔤 文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
    (filters.minLengthSpread &&
      ((filters.maxTotalLength &&
        Number(filters.minLengthSpread) >
          Number(filters.maxTotalLength)) ||
        (filters.minShortestLength &&
          filters.maxTotalLength &&
          Number(filters.minLengthSpread) +
            Number(filters.minShortestLength) * 3 >
            Number(filters.maxTotalLength)) ||
        (filters.maxLongestLength &&
          Number(filters.minLengthSpread) >
            Number(filters.maxLongestLength)))) ||
    (filters.maxLengthSpread &&
      ((filters.minNameLength &&
        filters.maxIdLength &&
        Number(filters.minNameLength) - Number(filters.maxIdLength) >
          Number(filters.maxLengthSpread)) ||
        (filters.minIdLength &&
          filters.maxNameLength &&
          Number(filters.minIdLength) - Number(filters.maxNameLength) >
            Number(filters.maxLengthSpread)) ||
        (filters.minNameLength &&
          filters.maxShortestLength &&
          Number(filters.minNameLength) -
            Number(filters.maxShortestLength) >
            Number(filters.maxLengthSpread)) ||
        (filters.minIdLength &&
          filters.maxShortestLength &&
          Number(filters.minIdLength) -
            Number(filters.maxShortestLength) >
            Number(filters.maxLengthSpread)) ||
        (filters.minLongestLength &&
          filters.maxShortestLength &&
          Number(filters.minLongestLength) -
            Number(filters.maxShortestLength) >
            Number(filters.maxLengthSpread)) ||
        (filters.minTotalLength &&
          filters.maxShortestLength &&
          Number(filters.minTotalLength) -
            Number(filters.maxShortestLength) * 3 >
            Number(filters.maxLengthSpread))))
  )
    return "conflict";
  // 🔤 中央値項目と個別・合計・最長・最短・文字数差の矛盾。
  if (
    (filters.minMedianLength &&
      ((filters.maxTotalLength &&
        Number(filters.minMedianLength) >
          Number(filters.maxTotalLength)) ||
        (filters.maxLongestLength &&
          Number(filters.minMedianLength) >
            Number(filters.maxLongestLength)) ||
        (filters.maxNameLength &&
          filters.maxIdLength &&
          filters.maxLongestLength &&
          Number(filters.minMedianLength) >
            [
              Number(filters.maxNameLength),
              Number(filters.maxIdLength),
              Number(filters.maxLongestLength),
            ].sort((a, b) => a - b)[1]) ||
        (filters.maxShortestLength &&
          filters.maxLengthSpread &&
          Number(filters.minMedianLength) -
            Number(filters.maxShortestLength) >
            Number(filters.maxLengthSpread)))) ||
    (filters.maxMedianLength &&
      ((filters.minShortestLength &&
        Number(filters.maxMedianLength) <
          Number(filters.minShortestLength)) ||
        (filters.minNameLength &&
          filters.minIdLength &&
          filters.minShortestLength &&
          Number(filters.maxMedianLength) <
            [
              Number(filters.minNameLength),
              Number(filters.minIdLength),
              Number(filters.minShortestLength),
            ].sort((a, b) => a - b)[1])))
  )
    return "conflict";
  // 🔤 名前の単語数と名前文字数・名前の空白の矛盾。
  if (
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 1 &&
      filters.maxNameLength &&
      Number(filters.maxNameLength) <
        2 * Number(filters.minNameWords) - 1) ||
    (filters.minNameWords &&
      Number(filters.minNameWords) >= 2 &&
      (effectiveExtendedCategory.endsWith("-compact") ||
        filters.fullCategory.includes("-compact-detail-"))) ||
    (filters.maxNameWords === "0" &&
      (effectiveExtendedCategory.endsWith("-spaced") ||
        filters.fullCategory.includes("-spaced-detail-")))
  )
    return "conflict";
  const ranges: Array<[string, string]> = [
    [filters.minFailed, filters.maxFailed],
    [filters.minSuccessRate, filters.maxSuccessRate],
    [filters.minAverageDurationMs, filters.maxAverageDurationMs],
    [filters.minSuccess, filters.maxSuccess],
    [filters.minNameLength, filters.maxNameLength],
    [filters.minIdLength, filters.maxIdLength],
    [filters.minLlmShare, filters.maxLlmShare],
    [filters.minTotalLength, filters.maxTotalLength],
    [filters.minLongestLength, filters.maxLongestLength],
    [filters.minLlmCount, filters.maxLlmCount],
    [filters.minDemoCount, filters.maxDemoCount],
    [filters.minShortestLength, filters.maxShortestLength],
    [filters.minLengthSpread, filters.maxLengthSpread],
    [filters.minMedianLength, filters.maxMedianLength],
    [filters.minNameWords, filters.maxNameWords],
  ];
  if (
    ranges.some(
      ([min, max]) => min && max && Number(min) > Number(max),
    )
  )
    return "range";
  return null;
}

// 📤 利用状況 API のクエリへ変換する。
// 空欄と既定の並び順は送らない。
export function usageListParams(
  filters: UsageListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.excludeActorKind)
    params.set("excludeActorKind", filters.excludeActorKind);
  if (filters.source) params.set("source", filters.source);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.moduleId.trim())
    params.set("moduleId", filters.moduleId.trim());
  if (filters.minTotal) params.set("minTotal", filters.minTotal);
  if (filters.maxTotal) params.set("maxTotal", filters.maxTotal);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus)
    params.set("excludeStatus", filters.excludeStatus);
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.excludeMode) params.set("excludeMode", filters.excludeMode);
  if (filters.recipeId.trim())
    params.set("recipeId", filters.recipeId.trim());
  if (filters.excludeRecipeId)
    params.set("excludeRecipeId", filters.excludeRecipeId);
  if (filters.excludeSource)
    params.set("excludeSource", filters.excludeSource);
  if (filters.excludeModuleId)
    params.set("excludeModuleId", filters.excludeModuleId);
  if (filters.role) params.set("role", filters.role);
  if (filters.excludeRole) params.set("excludeRole", filters.excludeRole);
  if (filters.hasError) params.set("hasError", filters.hasError);
  if (filters.hasRecipeVersion)
    params.set("hasRecipeVersion", filters.hasRecipeVersion);
  if (filters.recipeVersion)
    params.set("recipeVersion", filters.recipeVersion);
  if (filters.minFailed) params.set("minFailed", filters.minFailed);
  if (filters.maxFailed) params.set("maxFailed", filters.maxFailed);
  if (filters.minSuccessRate)
    params.set("minSuccessRate", filters.minSuccessRate);
  if (filters.maxSuccessRate)
    params.set("maxSuccessRate", filters.maxSuccessRate);
  if (filters.minAverageDurationMs)
    params.set("minAverageDurationMs", filters.minAverageDurationMs);
  if (filters.maxAverageDurationMs)
    params.set("maxAverageDurationMs", filters.maxAverageDurationMs);
  if (filters.outcome) params.set("outcome", filters.outcome);
  if (filters.excludeOutcome)
    params.set("excludeOutcome", filters.excludeOutcome);
  if (filters.lastRunYear) params.set("lastRunYear", filters.lastRunYear);
  if (filters.excludeLastRunYear)
    params.set("excludeLastRunYear", filters.excludeLastRunYear);
  if (filters.minSuccess) params.set("minSuccess", filters.minSuccess);
  if (filters.maxSuccess) params.set("maxSuccess", filters.maxSuccess);
  if (filters.minNameLength)
    params.set("minNameLength", filters.minNameLength);
  if (filters.maxNameLength)
    params.set("maxNameLength", filters.maxNameLength);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.lastRunMonth)
    params.set("lastRunMonth", filters.lastRunMonth);
  if (filters.excludeLastRunMonth)
    params.set("excludeLastRunMonth", filters.excludeLastRunMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.minLlmShare) params.set("minLlmShare", filters.minLlmShare);
  if (filters.maxLlmShare) params.set("maxLlmShare", filters.maxLlmShare);
  if (filters.stateCategory)
    params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory)
    params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.lastRunWeekday)
    params.set("lastRunWeekday", filters.lastRunWeekday);
  if (filters.excludeLastRunWeekday)
    params.set("excludeLastRunWeekday", filters.excludeLastRunWeekday);
  if (filters.lastRunDay) params.set("lastRunDay", filters.lastRunDay);
  if (filters.excludeLastRunDay)
    params.set("excludeLastRunDay", filters.excludeLastRunDay);
  if (filters.minTotalLength)
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength)
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength)
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength)
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minLlmCount) params.set("minLlmCount", filters.minLlmCount);
  if (filters.maxLlmCount) params.set("maxLlmCount", filters.maxLlmCount);
  if (filters.minDemoCount)
    params.set("minDemoCount", filters.minDemoCount);
  if (filters.maxDemoCount)
    params.set("maxDemoCount", filters.maxDemoCount);
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.lastRunHour) params.set("lastRunHour", filters.lastRunHour);
  if (filters.excludeLastRunHour)
    params.set("excludeLastRunHour", filters.excludeLastRunHour);
  if (filters.firstRunHour)
    params.set("firstRunHour", filters.firstRunHour);
  if (filters.excludeFirstRunHour)
    params.set("excludeFirstRunHour", filters.excludeFirstRunHour);
  if (filters.minShortestLength)
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength)
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.lastRunMinute)
    params.set("lastRunMinute", filters.lastRunMinute);
  if (filters.excludeLastRunMinute)
    params.set("excludeLastRunMinute", filters.excludeLastRunMinute);
  if (filters.firstRunMinute)
    params.set("firstRunMinute", filters.firstRunMinute);
  if (filters.excludeFirstRunMinute)
    params.set("excludeFirstRunMinute", filters.excludeFirstRunMinute);
  if (filters.minLengthSpread)
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread)
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.lastRunSecond)
    params.set("lastRunSecond", filters.lastRunSecond);
  if (filters.excludeLastRunSecond)
    params.set("excludeLastRunSecond", filters.excludeLastRunSecond);
  if (filters.firstRunSecond)
    params.set("firstRunSecond", filters.firstRunSecond);
  if (filters.excludeFirstRunSecond)
    params.set("excludeFirstRunSecond", filters.excludeFirstRunSecond);
  if (filters.minMedianLength)
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength)
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minNameWords) params.set("minNameWords", filters.minNameWords);
  if (filters.maxNameWords) params.set("maxNameWords", filters.maxNameWords);
  if (filters.sort !== "total-desc") params.set("sort", filters.sort);
  if (filters.from) params.set("from", new Date(filters.from).toISOString());
  if (filters.to) params.set("to", new Date(filters.to).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
