// 📜 実行履歴の絞り込み条件
// 画面の入力を履歴 API のクエリへ変換するだけにし、
// 絞り込みと検証の正本はサーバー側に置く。API 契約は変えない。

export interface RunHistoryFilters {
  query: string;
  match: string;
  recipeId: string;
  excludeRecipeId: string;
  status: string;
  excludeStatus: string;
  mode: string;
  excludeMode: string;
  actorKind: string;
  excludeActorKind: string;
  actor: string;
  source: string;
  excludeSource: string;
  errorCode: string;
  excludeErrorCode: string;
  role: string;
  excludeRole: string;
  createdYear: string;
  excludeCreatedYear: string;
  resultKind: string;
  excludeResultKind: string;
  createdMonth: string;
  excludeCreatedMonth: string;
  minOutputLength: string;
  maxOutputLength: string;
  minErrorLength: string;
  maxErrorLength: string;
  minMessageLength: string;
  maxMessageLength: string;
  originKind: string;
  excludeOriginKind: string;
  createdYearMonth: string;
  excludeCreatedYearMonth: string;
  createdWeekday: string;
  excludeCreatedWeekday: string;
  minIdLength: string;
  maxIdLength: string;
  minRecipeIdLength: string;
  maxRecipeIdLength: string;
  minActorNameLength: string;
  maxActorNameLength: string;
  detailCategory: string;
  excludeDetailCategory: string;
  createdDay: string;
  excludeCreatedDay: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  extendedCategory: string;
  excludeExtendedCategory: string;
  createdHour: string;
  excludeCreatedHour: string;
  minShortestLength: string;
  maxShortestLength: string;
  fullCategory: string;
  excludeFullCategory: string;
  createdMinute: string;
  excludeCreatedMinute: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  completeCategory: string;
  excludeCompleteCategory: string;
  createdSecond: string;
  excludeCreatedSecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minActorNameWords: string;
  maxActorNameWords: string;
  minMessageWords: string;
  maxMessageWords: string;
  hasError: string;
  hasRecipeVersion: string;
  recipeVersion: string;
  minDurationMs: string;
  maxDurationMs: string;
  moduleId: string;
  excludeModuleId: string;
  minModules: string;
  maxModules: string;
  minSteps: string;
  maxSteps: string;
  order: string;
  from: string;
  to: string;
}

export type RunHistoryPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyRunHistoryFilters: RunHistoryFilters = {
  query: "",
  match: "all",
  recipeId: "",
  excludeRecipeId: "",
  status: "",
  excludeStatus: "",
  mode: "",
  excludeMode: "",
  actorKind: "",
  excludeActorKind: "",
  actor: "",
  source: "",
  excludeSource: "",
  errorCode: "",
  excludeErrorCode: "",
  role: "",
  excludeRole: "",
  createdYear: "",
  excludeCreatedYear: "",
  resultKind: "",
  excludeResultKind: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  minOutputLength: "",
  maxOutputLength: "",
  minErrorLength: "",
  maxErrorLength: "",
  minMessageLength: "",
  maxMessageLength: "",
  originKind: "",
  excludeOriginKind: "",
  createdYearMonth: "",
  excludeCreatedYearMonth: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  minIdLength: "",
  maxIdLength: "",
  minRecipeIdLength: "",
  maxRecipeIdLength: "",
  minActorNameLength: "",
  maxActorNameLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdDay: "",
  excludeCreatedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minActorNameWords: "",
  maxActorNameWords: "",
  minMessageWords: "",
  maxMessageWords: "",
  hasError: "",
  hasRecipeVersion: "",
  recipeVersion: "",
  minDurationMs: "",
  maxDurationMs: "",
  moduleId: "",
  excludeModuleId: "",
  minModules: "",
  maxModules: "",
  minSteps: "",
  maxSteps: "",
  order: "newest",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const runHistoryPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う期間を日付欄へ入れる。終了日は常に今日にする。
export function runHistoryPeriodRange(
  period: RunHistoryPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeRunHistoryFilterCount(
  filters: RunHistoryFilters,
): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.recipeId,
    filters.excludeRecipeId,
    filters.status,
    filters.excludeStatus,
    filters.mode,
    filters.excludeMode,
    filters.actorKind,
    filters.excludeActorKind,
    filters.actor.trim(),
    filters.source,
    filters.excludeSource,
    filters.errorCode,
    filters.excludeErrorCode,
    filters.role,
    filters.excludeRole,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.resultKind,
    filters.excludeResultKind,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.minOutputLength,
    filters.maxOutputLength,
    filters.minErrorLength,
    filters.maxErrorLength,
    filters.minMessageLength,
    filters.maxMessageLength,
    filters.originKind,
    filters.excludeOriginKind,
    filters.createdYearMonth,
    filters.excludeCreatedYearMonth,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.minIdLength,
    filters.maxIdLength,
    filters.minRecipeIdLength,
    filters.maxRecipeIdLength,
    filters.minActorNameLength,
    filters.maxActorNameLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.minTotalLength,
    filters.maxTotalLength,
    filters.minLongestLength,
    filters.maxLongestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.minShortestLength,
    filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.minLengthSpread,
    filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.minMedianLength,
    filters.maxMedianLength,
    filters.minActorNameWords,
    filters.maxActorNameWords,
    filters.minMessageWords,
    filters.maxMessageWords,
    filters.hasError,
    filters.hasRecipeVersion,
    filters.recipeVersion,
    filters.minDurationMs,
    filters.maxDurationMs,
    filters.moduleId,
    filters.excludeModuleId,
    filters.minModules,
    filters.maxModules,
    filters.minSteps,
    filters.maxSteps,
    filters.order === "newest" ? "" : filters.order,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
// 値そのものの正しさはサーバー側の検証が正本。
export function runHistoryFilterError(
  filters: RunHistoryFilters,
):
  | "period"
  | "duration"
  | "steps"
  | "messageLength"
  | "modules"
  | "outputLength"
  | "errorLength"
  | "idLength"
  | "recipeIdLength"
  | "actorNameLength"
  | "totalLength"
  | "longestLength"
  | "shortestLength"
  | "lengthSpread"
  | "medianLength"
  | "actorNameWords"
  | "messageWords"
  | "createdDay"
  | "overlap"
  | null {
  // 🚫 条件と除外条件の重なりなど、一致し得ない組み合わせ。
  if (
    (filters.status && filters.status === filters.excludeStatus) ||
    (filters.mode && filters.mode === filters.excludeMode) ||
    (filters.actorKind && filters.actorKind === filters.excludeActorKind) ||
    (filters.source && filters.source === filters.excludeSource) ||
    (filters.recipeId && filters.recipeId === filters.excludeRecipeId) ||
    (filters.errorCode && filters.errorCode === filters.excludeErrorCode) ||
    (filters.moduleId && filters.moduleId === filters.excludeModuleId) ||
    (filters.role && filters.role === filters.excludeRole) ||
    (filters.createdYear &&
      filters.createdYear === filters.excludeCreatedYear) ||
    (filters.hasError === "false" && filters.errorCode) ||
    (filters.hasError === "false" && filters.excludeErrorCode) ||
    (filters.hasRecipeVersion === "false" && filters.recipeVersion) ||
    (filters.resultKind &&
      filters.resultKind === filters.excludeResultKind) ||
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    // 📊 複合区分は成否・モードの条件と矛盾しないこと。
    (filters.resultKind &&
      ((filters.status &&
        !filters.resultKind.startsWith(`${filters.status}-`)) ||
        (filters.mode && !filters.resultKind.endsWith(`-${filters.mode}`)) ||
        (filters.excludeStatus &&
          filters.resultKind.startsWith(`${filters.excludeStatus}-`)) ||
        (filters.excludeMode &&
          filters.resultKind.endsWith(`-${filters.excludeMode}`)))) ||
    (filters.hasError === "false" && Number(filters.minErrorLength) > 0) ||
    (filters.hasError === "true" && filters.maxErrorLength === "0") ||
    (filters.originKind &&
      filters.originKind === filters.excludeOriginKind) ||
    (filters.createdYearMonth &&
      filters.createdYearMonth === filters.excludeCreatedYearMonth) ||
    (filters.createdWeekday &&
      filters.createdWeekday === filters.excludeCreatedWeekday) ||
    // 📊 実行区分は起動経路・成否の条件と矛盾しないこと。
    (filters.originKind &&
      ((filters.source &&
        !filters.originKind.startsWith(`${filters.source}-`)) ||
        (filters.status &&
          !filters.originKind.endsWith(`-${filters.status}`)) ||
        (filters.excludeSource &&
          filters.originKind.startsWith(`${filters.excludeSource}-`)) ||
        (filters.excludeStatus &&
          filters.originKind.endsWith(`-${filters.excludeStatus}`)))) ||
    // 🗓️ 実行年月は実行年・実行月の条件と矛盾しないこと。
    (filters.createdYearMonth &&
      ((filters.createdYear &&
        filters.createdYearMonth.slice(0, 4) !== filters.createdYear) ||
        (filters.excludeCreatedYear &&
          filters.createdYearMonth.slice(0, 4) ===
            filters.excludeCreatedYear) ||
        (filters.createdMonth &&
          Number(filters.createdYearMonth.slice(5, 7)) !==
            Number(filters.createdMonth)) ||
        (filters.excludeCreatedMonth &&
          Number(filters.createdYearMonth.slice(5, 7)) ===
            Number(filters.excludeCreatedMonth)))) ||
    (filters.detailCategory &&
      filters.detailCategory === filters.excludeDetailCategory) ||
    (filters.createdDay &&
      filters.createdDay === filters.excludeCreatedDay) ||
    // 📊 詳細区分は起動経路・成否・モード・実行区分・複合区分と
    // 矛盾しないこと。
    (filters.detailCategory &&
      (() => {
        const [source, status, mode] = filters.detailCategory.split("-");
        return (
          (filters.source && filters.source !== source) ||
          (filters.status && filters.status !== status) ||
          (filters.mode && filters.mode !== mode) ||
          filters.excludeSource === source ||
          filters.excludeStatus === status ||
          filters.excludeMode === mode ||
          (filters.originKind &&
            filters.originKind !== `${source}-${status}`) ||
          (filters.resultKind &&
            filters.resultKind !== `${status}-${mode}`) ||
          filters.excludeOriginKind === `${source}-${status}` ||
          filters.excludeResultKind === `${status}-${mode}`
        );
      })()) ||
    // 🔤 合計・最長項目と個別文字数範囲の矛盾。
    (() => {
      const mins = [
        filters.minIdLength,
        filters.minRecipeIdLength,
        filters.minActorNameLength,
      ].map((value) => (value === "" ? undefined : Number(value)));
      const maxes = [
        filters.maxIdLength,
        filters.maxRecipeIdLength,
        filters.maxActorNameLength,
      ].map((value) => (value === "" ? undefined : Number(value)));
      const minTotal =
        filters.minTotalLength === ""
          ? undefined
          : Number(filters.minTotalLength);
      const maxTotal =
        filters.maxTotalLength === ""
          ? undefined
          : Number(filters.maxTotalLength);
      const minLongest =
        filters.minLongestLength === ""
          ? undefined
          : Number(filters.minLongestLength);
      const maxLongest =
        filters.maxLongestLength === ""
          ? undefined
          : Number(filters.maxLongestLength);
      const sumMins = mins.reduce<number>(
        (sum, value) => sum + (value ?? 0),
        0,
      );
      return (
        (maxTotal !== undefined && sumMins > maxTotal) ||
        (minTotal !== undefined &&
          maxes.every((value) => value !== undefined) &&
          minTotal >
            maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) ||
        (maxLongest !== undefined &&
          mins.some(
            (value) => value !== undefined && value > maxLongest,
          )) ||
        (minLongest !== undefined &&
          maxes.every((value) => value !== undefined) &&
          minLongest > Math.max(...maxes.map((v) => v ?? 0))) ||
        (minLongest !== undefined &&
          maxTotal !== undefined &&
          minLongest > maxTotal) ||
        (minTotal !== undefined &&
          maxLongest !== undefined &&
          minTotal > maxLongest * 3)
      );
    })() ||
    (filters.extendedCategory &&
      filters.extendedCategory === filters.excludeExtendedCategory) ||
    (filters.createdHour &&
      filters.createdHour === filters.excludeCreatedHour) ||
    // 📊 拡張区分は詳細区分・起動経路・成否・モード・実行区分・
    // 複合区分・レシピ版記録の有無と矛盾しないこと。
    (filters.extendedCategory &&
      (() => {
        const versioned = filters.extendedCategory.endsWith("-versioned");
        const detail = filters.extendedCategory.replace(
          /-(?:un)?versioned$/,
          "",
        );
        const [source, status, mode] = detail.split("-");
        return (
          (filters.detailCategory && filters.detailCategory !== detail) ||
          filters.excludeDetailCategory === detail ||
          (filters.source && filters.source !== source) ||
          (filters.status && filters.status !== status) ||
          (filters.mode && filters.mode !== mode) ||
          filters.excludeSource === source ||
          filters.excludeStatus === status ||
          filters.excludeMode === mode ||
          (filters.originKind &&
            filters.originKind !== `${source}-${status}`) ||
          (filters.resultKind &&
            filters.resultKind !== `${status}-${mode}`) ||
          filters.excludeOriginKind === `${source}-${status}` ||
          filters.excludeResultKind === `${status}-${mode}` ||
          (filters.hasRecipeVersion &&
            (filters.hasRecipeVersion === "true") !== versioned) ||
          (!versioned && Boolean(filters.recipeVersion))
        );
      })()) ||
    // 📊 他の条件で拡張区分が固定され、除外と一致する場合。
    (() => {
      if (!filters.excludeExtendedCategory) return false;
      const versioned = filters.hasRecipeVersion
        ? filters.hasRecipeVersion === "true"
        : filters.recipeVersion
          ? true
          : undefined;
      const detail =
        filters.detailCategory ||
        (filters.source && filters.status && filters.mode
          ? `${filters.source}-${filters.status}-${filters.mode}`
          : "");
      return Boolean(
        detail &&
          versioned !== undefined &&
          `${detail}-${versioned ? "versioned" : "unversioned"}` ===
            filters.excludeExtendedCategory,
      );
    })() ||
    // 🔤 最短項目と個別・合計・最長の文字数範囲の矛盾。
    (() => {
      const mins = [
        filters.minIdLength,
        filters.minRecipeIdLength,
        filters.minActorNameLength,
      ].map((value) => (value === "" ? undefined : Number(value)));
      const maxes = [
        filters.maxIdLength,
        filters.maxRecipeIdLength,
        filters.maxActorNameLength,
      ].map((value) => (value === "" ? undefined : Number(value)));
      const minShortest =
        filters.minShortestLength === ""
          ? undefined
          : Number(filters.minShortestLength);
      const maxShortest =
        filters.maxShortestLength === ""
          ? undefined
          : Number(filters.maxShortestLength);
      const maxTotal =
        filters.maxTotalLength === ""
          ? undefined
          : Number(filters.maxTotalLength);
      const maxLongest =
        filters.maxLongestLength === ""
          ? undefined
          : Number(filters.maxLongestLength);
      return (
        (minShortest !== undefined &&
          maxes.some(
            (value) => value !== undefined && value < minShortest,
          )) ||
        (maxShortest !== undefined &&
          mins.every((value) => value !== undefined) &&
          Math.min(...mins.map((v) => v ?? 0)) > maxShortest) ||
        (minShortest !== undefined &&
          maxTotal !== undefined &&
          minShortest * 3 > maxTotal) ||
        (minShortest !== undefined &&
          maxLongest !== undefined &&
          minShortest > maxLongest)
      );
    })() ||
    (Number(filters.minShortestLength) > 0 &&
      (filters.actorKind === "anonymous" ||
        filters.actorKind === "unknown")) ||
    (Number(filters.minActorNameLength) > 0 &&
      (filters.actorKind === "anonymous" || filters.actorKind === "unknown")) ||
    (filters.fullCategory &&
      filters.fullCategory === filters.excludeFullCategory) ||
    (filters.createdMinute &&
      filters.createdMinute === filters.excludeCreatedMinute) ||
    // 📊 全区分は拡張区分・詳細区分・起動経路・成否・モード・
    // 実行区分・複合区分・レシピ版記録の有無・レシピ版・
    // 実行者名の空白の有無と矛盾しないこと。
    (filters.fullCategory &&
      (() => {
        const spaced = filters.fullCategory.endsWith("-spaced");
        const extended = filters.fullCategory.replace(
          /-(?:spaced|compact)$/,
          "",
        );
        const versioned = extended.endsWith("-versioned");
        const detail = extended.replace(/-(?:un)?versioned$/, "");
        const [source, status, mode] = detail.split("-");
        return (
          (filters.extendedCategory &&
            filters.extendedCategory !== extended) ||
          filters.excludeExtendedCategory === extended ||
          (filters.detailCategory && filters.detailCategory !== detail) ||
          filters.excludeDetailCategory === detail ||
          (filters.source && filters.source !== source) ||
          (filters.status && filters.status !== status) ||
          (filters.mode && filters.mode !== mode) ||
          filters.excludeSource === source ||
          filters.excludeStatus === status ||
          filters.excludeMode === mode ||
          (filters.originKind &&
            filters.originKind !== `${source}-${status}`) ||
          (filters.resultKind &&
            filters.resultKind !== `${status}-${mode}`) ||
          filters.excludeOriginKind === `${source}-${status}` ||
          filters.excludeResultKind === `${status}-${mode}` ||
          (filters.hasRecipeVersion &&
            (filters.hasRecipeVersion === "true") !== versioned) ||
          (!versioned && Boolean(filters.recipeVersion)) ||
          (spaced &&
            (filters.actorKind === "anonymous" ||
              filters.actorKind === "unknown" ||
              filters.maxActorNameLength === "0"))
        );
      })()) ||
    // 📊 他の条件で全区分が固定され、除外と一致する場合。
    (() => {
      if (!filters.excludeFullCategory) return false;
      const spaced =
        filters.actorKind === "anonymous" ||
        filters.actorKind === "unknown" ||
        filters.maxActorNameLength === "0"
          ? false
          : undefined;
      const versioned = filters.hasRecipeVersion
        ? filters.hasRecipeVersion === "true"
        : filters.recipeVersion
          ? true
          : undefined;
      const detail =
        filters.detailCategory ||
        (filters.source && filters.status && filters.mode
          ? `${filters.source}-${filters.status}-${filters.mode}`
          : "");
      const extended =
        filters.extendedCategory ||
        (detail && versioned !== undefined
          ? `${detail}-${versioned ? "versioned" : "unversioned"}`
          : "");
      return Boolean(
        extended &&
          spaced !== undefined &&
          `${extended}-${spaced ? "spaced" : "compact"}` ===
            filters.excludeFullCategory,
      );
    })() ||
    // 🔤 文字数差と個別・合計・最長・最短の文字数範囲の矛盾。
    (() => {
      const num = (value: string) =>
        value === "" ? undefined : Number(value);
      const mins = [
        num(filters.minIdLength),
        num(filters.minRecipeIdLength),
        num(filters.minActorNameLength),
      ];
      const maxes = [
        num(filters.maxIdLength),
        num(filters.maxRecipeIdLength),
        num(filters.maxActorNameLength),
      ];
      const minSpread = num(filters.minLengthSpread);
      const maxSpread = num(filters.maxLengthSpread);
      const minTotal = num(filters.minTotalLength);
      const maxTotal = num(filters.maxTotalLength);
      const minLongest = num(filters.minLongestLength);
      const maxLongest = num(filters.maxLongestLength);
      const minShortest = num(filters.minShortestLength);
      const maxShortest = num(filters.maxShortestLength);
      return (
        (minSpread !== undefined &&
          maxLongest !== undefined &&
          minSpread > maxLongest) ||
        (minSpread !== undefined &&
          maxTotal !== undefined &&
          minSpread > maxTotal) ||
        (minSpread !== undefined &&
          maxes.every((value) => value !== undefined) &&
          minSpread > Math.max(...maxes.map((v) => v ?? 0))) ||
        (minSpread !== undefined &&
          maxLongest !== undefined &&
          minShortest !== undefined &&
          minSpread > maxLongest - minShortest) ||
        (minSpread !== undefined &&
          maxTotal !== undefined &&
          minShortest !== undefined &&
          minSpread + minShortest * 3 > maxTotal) ||
        (minSpread !== undefined &&
          maxLongest !== undefined &&
          minTotal !== undefined &&
          minSpread + minTotal > maxLongest * 3) ||
        (maxSpread !== undefined &&
          minLongest !== undefined &&
          maxShortest !== undefined &&
          maxSpread < minLongest - maxShortest) ||
        (maxSpread !== undefined &&
          mins.some(
            (min, index) =>
              min !== undefined &&
              maxes.some(
                (max, other) =>
                  index !== other && max !== undefined && min - max > maxSpread,
              ),
          )) ||
        (maxSpread !== undefined &&
          minTotal !== undefined &&
          maxShortest !== undefined &&
          maxSpread * 2 + maxShortest * 3 < minTotal) ||
        (maxSpread !== undefined &&
          minLongest !== undefined &&
          maxTotal !== undefined &&
          maxSpread * 2 + maxTotal < minLongest * 3)
      );
    })() ||
    (filters.completeCategory &&
      filters.completeCategory === filters.excludeCompleteCategory) ||
    (filters.createdSecond &&
      filters.createdSecond === filters.excludeCreatedSecond) ||
    // 📊 完全区分は全区分・拡張区分・詳細区分・起動経路・成否・
    // モード・実行区分・複合区分・レシピ版記録の有無・レシピ版・
    // 実行者名の空白・単語数・エラー文の記録の有無と矛盾しないこと。
    (filters.completeCategory &&
      (() => {
        const withError = filters.completeCategory.endsWith("-with-error");
        const full = filters.completeCategory.replace(
          /-(?:with-error|without-error)$/,
          "",
        );
        const spaced = full.endsWith("-spaced");
        const extended = full.replace(/-(?:spaced|compact)$/, "");
        const versioned = extended.endsWith("-versioned");
        const detail = extended.replace(/-(?:un)?versioned$/, "");
        const [source, status, mode] = detail.split("-");
        return (
          (filters.fullCategory && filters.fullCategory !== full) ||
          filters.excludeFullCategory === full ||
          (filters.extendedCategory &&
            filters.extendedCategory !== extended) ||
          filters.excludeExtendedCategory === extended ||
          (filters.detailCategory && filters.detailCategory !== detail) ||
          filters.excludeDetailCategory === detail ||
          (filters.source && filters.source !== source) ||
          (filters.status && filters.status !== status) ||
          (filters.mode && filters.mode !== mode) ||
          filters.excludeSource === source ||
          filters.excludeStatus === status ||
          filters.excludeMode === mode ||
          (filters.originKind &&
            filters.originKind !== `${source}-${status}`) ||
          (filters.resultKind &&
            filters.resultKind !== `${status}-${mode}`) ||
          filters.excludeOriginKind === `${source}-${status}` ||
          filters.excludeResultKind === `${status}-${mode}` ||
          (filters.hasRecipeVersion &&
            (filters.hasRecipeVersion === "true") !== versioned) ||
          (!versioned && Boolean(filters.recipeVersion)) ||
          (spaced &&
            (filters.actorKind === "anonymous" ||
              filters.actorKind === "unknown" ||
              filters.maxActorNameLength === "0")) ||
          (!spaced && Number(filters.minActorNameWords) >= 2) ||
          (filters.hasError &&
            (filters.hasError === "true") !== withError) ||
          (!withError && Boolean(filters.errorCode)) ||
          (withError && filters.maxErrorLength === "0") ||
          (!withError && Number(filters.minErrorLength) > 0)
        );
      })()) ||
    // 📊 他の条件で完全区分が固定され、除外と一致する場合。
    (() => {
      if (!filters.excludeCompleteCategory) return false;
      const withError = filters.hasError
        ? filters.hasError === "true"
        : filters.errorCode || Number(filters.minErrorLength) > 0
          ? true
          : filters.maxErrorLength === "0"
            ? false
            : undefined;
      const spaced =
        filters.actorKind === "anonymous" ||
        filters.actorKind === "unknown" ||
        filters.maxActorNameLength === "0"
          ? false
          : Number(filters.minActorNameWords) >= 2
            ? true
            : undefined;
      const versioned = filters.hasRecipeVersion
        ? filters.hasRecipeVersion === "true"
        : filters.recipeVersion
          ? true
          : undefined;
      const detail =
        filters.detailCategory ||
        (filters.source && filters.status && filters.mode
          ? `${filters.source}-${filters.status}-${filters.mode}`
          : "");
      const extended =
        filters.extendedCategory ||
        (detail && versioned !== undefined
          ? `${detail}-${versioned ? "versioned" : "unversioned"}`
          : "");
      const full =
        filters.fullCategory ||
        (extended && spaced !== undefined
          ? `${extended}-${spaced ? "spaced" : "compact"}`
          : "");
      return Boolean(
        full &&
          withError !== undefined &&
          `${full}-${withError ? "with-error" : "without-error"}` ===
            filters.excludeCompleteCategory,
      );
    })() ||
    (Number(filters.minActorNameWords) > 0 &&
      (filters.actorKind === "anonymous" ||
        filters.actorKind === "unknown")) ||
    // 🔤 中央値項目と個別・合計・最長・最短の文字数範囲の矛盾。
    (() => {
      const num = (value: string) =>
        value === "" ? undefined : Number(value);
      const mins = [
        num(filters.minIdLength),
        num(filters.minRecipeIdLength),
        num(filters.minActorNameLength),
      ];
      const maxes = [
        num(filters.maxIdLength),
        num(filters.maxRecipeIdLength),
        num(filters.maxActorNameLength),
      ];
      const minMedian = num(filters.minMedianLength);
      const maxMedian = num(filters.maxMedianLength);
      const maxTotal = num(filters.maxTotalLength);
      const minTotal = num(filters.minTotalLength);
      const maxLongest = num(filters.maxLongestLength);
      const minShortest = num(filters.minShortestLength);
      return (
        (minMedian !== undefined &&
          maxLongest !== undefined &&
          minMedian > maxLongest) ||
        (maxMedian !== undefined &&
          minShortest !== undefined &&
          maxMedian < minShortest) ||
        (minMedian !== undefined &&
          maxTotal !== undefined &&
          minMedian * 2 > maxTotal) ||
        (maxMedian !== undefined &&
          minTotal !== undefined &&
          maxLongest !== undefined &&
          minTotal > maxMedian * 2 + maxLongest) ||
        (maxMedian !== undefined &&
          mins.filter((v) => v !== undefined && v > maxMedian).length >=
            2) ||
        (minMedian !== undefined &&
          maxes.filter((v) => v !== undefined && v < minMedian).length >= 2)
      );
    })() ||
    // 🔤 単語数と文字数範囲の矛盾。
    (Number(filters.minActorNameWords) >= 1 &&
      filters.maxActorNameLength !== "" &&
      Number(filters.maxActorNameLength) <
        2 * Number(filters.minActorNameWords) - 1) ||
    (Number(filters.minMessageWords) >= 1 &&
      filters.maxMessageLength !== "" &&
      Number(filters.maxMessageLength) <
        2 * Number(filters.minMessageWords) - 1) ||
    (filters.maxMessageWords === "0" &&
      Number(filters.minMessageLength) > 0)
  )
    return "overlap";
  if (filters.from && filters.to && filters.from > filters.to) return "period";
  const min = Number(filters.minDurationMs);
  const max = Number(filters.maxDurationMs);
  if (
    filters.minDurationMs !== "" &&
    filters.maxDurationMs !== "" &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "duration";
  const minMessageLength = Number(filters.minMessageLength);
  const maxMessageLength = Number(filters.maxMessageLength);
  if (
    filters.minMessageLength !== "" &&
    filters.maxMessageLength !== "" &&
    Number.isFinite(minMessageLength) &&
    Number.isFinite(maxMessageLength) &&
    minMessageLength > maxMessageLength
  )
    return "messageLength";
  const minModules = Number(filters.minModules);
  const maxModules = Number(filters.maxModules);
  if (
    filters.minModules !== "" &&
    filters.maxModules !== "" &&
    Number.isFinite(minModules) &&
    Number.isFinite(maxModules) &&
    minModules > maxModules
  )
    return "modules";
  const minSteps = Number(filters.minSteps);
  const maxSteps = Number(filters.maxSteps);
  if (
    filters.minSteps !== "" &&
    filters.maxSteps !== "" &&
    Number.isFinite(minSteps) &&
    Number.isFinite(maxSteps) &&
    minSteps > maxSteps
  )
    return "steps";
  const minOutputLength = Number(filters.minOutputLength);
  const maxOutputLength = Number(filters.maxOutputLength);
  if (
    filters.minOutputLength !== "" &&
    filters.maxOutputLength !== "" &&
    Number.isFinite(minOutputLength) &&
    Number.isFinite(maxOutputLength) &&
    minOutputLength > maxOutputLength
  )
    return "outputLength";
  const minErrorLength = Number(filters.minErrorLength);
  const maxErrorLength = Number(filters.maxErrorLength);
  if (
    filters.minErrorLength !== "" &&
    filters.maxErrorLength !== "" &&
    Number.isFinite(minErrorLength) &&
    Number.isFinite(maxErrorLength) &&
    minErrorLength > maxErrorLength
  )
    return "errorLength";
  const reversed = (min: string, max: string) =>
    min !== "" &&
    max !== "" &&
    Number.isFinite(Number(min)) &&
    Number.isFinite(Number(max)) &&
    Number(min) > Number(max);
  if (reversed(filters.minIdLength, filters.maxIdLength)) return "idLength";
  if (reversed(filters.minRecipeIdLength, filters.maxRecipeIdLength))
    return "recipeIdLength";
  if (reversed(filters.minActorNameLength, filters.maxActorNameLength))
    return "actorNameLength";
  if (reversed(filters.minTotalLength, filters.maxTotalLength))
    return "totalLength";
  if (reversed(filters.minLongestLength, filters.maxLongestLength))
    return "longestLength";
  if (reversed(filters.minShortestLength, filters.maxShortestLength))
    return "shortestLength";
  if (reversed(filters.minLengthSpread, filters.maxLengthSpread))
    return "lengthSpread";
  if (reversed(filters.minMedianLength, filters.maxMedianLength))
    return "medianLength";
  if (reversed(filters.minActorNameWords, filters.maxActorNameWords))
    return "actorNameWords";
  if (reversed(filters.minMessageWords, filters.maxMessageWords))
    return "messageWords";
  // 🗓️ 指定月に存在しない実行日は送信前に知らせる
  // （年が不明な 2 月はうるう年を許容）。
  if (filters.createdDay) {
    const month = filters.createdMonth
      ? Number(filters.createdMonth)
      : filters.createdYearMonth
        ? Number(filters.createdYearMonth.slice(5, 7))
        : undefined;
    if (month !== undefined) {
      const year = filters.createdYearMonth
        ? Number(filters.createdYearMonth.slice(0, 4))
        : filters.createdYear
          ? Number(filters.createdYear)
          : undefined;
      const leap =
        year === undefined ||
        (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0));
      const days = [
        31,
        leap ? 29 : 28,
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
      ][month - 1];
      if (Number(filters.createdDay) > days) return "createdDay";
    }
  }
  return null;
}

// 📤 既存 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function runHistoryParams(
  filters: RunHistoryFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match && filters.match !== "all")
    params.set("match", filters.match);
  if (filters.recipeId) params.set("recipeId", filters.recipeId);
  if (filters.excludeRecipeId)
    params.set("excludeRecipeId", filters.excludeRecipeId);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus)
    params.set("excludeStatus", filters.excludeStatus);
  if (filters.mode) params.set("mode", filters.mode);
  if (filters.excludeMode) params.set("excludeMode", filters.excludeMode);
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.excludeActorKind)
    params.set("excludeActorKind", filters.excludeActorKind);
  if (filters.actor.trim()) params.set("actor", filters.actor.trim());
  if (filters.source) params.set("source", filters.source);
  if (filters.excludeSource)
    params.set("excludeSource", filters.excludeSource);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.excludeErrorCode)
    params.set("excludeErrorCode", filters.excludeErrorCode);
  if (filters.role) params.set("role", filters.role);
  if (filters.excludeRole) params.set("excludeRole", filters.excludeRole);
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.resultKind) params.set("resultKind", filters.resultKind);
  if (filters.excludeResultKind)
    params.set("excludeResultKind", filters.excludeResultKind);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.minOutputLength)
    params.set("minOutputLength", filters.minOutputLength);
  if (filters.maxOutputLength)
    params.set("maxOutputLength", filters.maxOutputLength);
  if (filters.minErrorLength)
    params.set("minErrorLength", filters.minErrorLength);
  if (filters.maxErrorLength)
    params.set("maxErrorLength", filters.maxErrorLength);
  if (filters.minMessageLength)
    params.set("minMessageLength", filters.minMessageLength);
  if (filters.maxMessageLength)
    params.set("maxMessageLength", filters.maxMessageLength);
  if (filters.originKind) params.set("originKind", filters.originKind);
  if (filters.excludeOriginKind) params.set("excludeOriginKind", filters.excludeOriginKind);
  if (filters.createdYearMonth) params.set("createdYearMonth", filters.createdYearMonth);
  if (filters.excludeCreatedYearMonth) params.set("excludeCreatedYearMonth", filters.excludeCreatedYearMonth);
  if (filters.createdWeekday) params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday) params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.minRecipeIdLength) params.set("minRecipeIdLength", filters.minRecipeIdLength);
  if (filters.maxRecipeIdLength) params.set("maxRecipeIdLength", filters.maxRecipeIdLength);
  if (filters.minActorNameLength) params.set("minActorNameLength", filters.minActorNameLength);
  if (filters.maxActorNameLength) params.set("maxActorNameLength", filters.maxActorNameLength);
  if (filters.detailCategory) params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory) params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay) params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.minTotalLength) params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength) params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength) params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength) params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.extendedCategory) params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory) params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour) params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.minShortestLength) params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength) params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory) params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute) params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.minLengthSpread) params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread) params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory) params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory) params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond) params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.minMedianLength) params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength) params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minActorNameWords) params.set("minActorNameWords", filters.minActorNameWords);
  if (filters.maxActorNameWords) params.set("maxActorNameWords", filters.maxActorNameWords);
  if (filters.minMessageWords) params.set("minMessageWords", filters.minMessageWords);
  if (filters.maxMessageWords) params.set("maxMessageWords", filters.maxMessageWords);
  if (filters.hasError) params.set("hasError", filters.hasError);
  if (filters.hasRecipeVersion)
    params.set("hasRecipeVersion", filters.hasRecipeVersion);
  if (filters.recipeVersion)
    params.set("recipeVersion", filters.recipeVersion);
  if (filters.minDurationMs)
    params.set("minDurationMs", filters.minDurationMs);
  if (filters.maxDurationMs)
    params.set("maxDurationMs", filters.maxDurationMs);
  if (filters.moduleId) params.set("moduleId", filters.moduleId);
  if (filters.excludeModuleId)
    params.set("excludeModuleId", filters.excludeModuleId);
  if (filters.minModules) params.set("minModules", filters.minModules);
  if (filters.maxModules) params.set("maxModules", filters.maxModules);
  if (filters.minSteps) params.set("minSteps", filters.minSteps);
  if (filters.maxSteps) params.set("maxSteps", filters.maxSteps);
  // 🔃 関連度・所要時間・ステップ数・レシピ・版順は sort、
  // 新旧は従来の order で送る。
  if (
    [
      "relevance",
      "duration-desc",
      "duration-asc",
      "steps-desc",
      "steps-asc",
      "recipe-asc",
      "recipe-desc",
      "version-desc",
      "version-asc",
      "failed-first",
      "success-first",
      "message-length-asc",
      "message-length-desc",
      "modules-asc",
      "modules-desc",
      "result-kind",
      "result-kind-desc",
      "output-length-asc",
      "output-length-desc",
      "error-length-asc",
      "error-length-desc",
      "id-asc",
      "id-desc",
      "origin-kind",
      "origin-kind-desc",
      "created-year-month-asc",
      "created-year-month-desc",
      "created-weekday-asc",
      "created-weekday-desc",
      "id-length-asc",
      "id-length-desc",
      "recipe-id-length-asc",
      "recipe-id-length-desc",
      "actor-name-length-asc",
      "actor-name-length-desc",
      "detail-category",
      "detail-category-desc",
      "created-day-asc",
      "created-day-desc",
      "total-length-asc",
      "total-length-desc",
      "longest-length-asc",
      "longest-length-desc",
      "extended-category",
      "extended-category-desc",
      "created-hour-asc",
      "created-hour-desc",
      "shortest-length-asc",
      "shortest-length-desc",
      "full-category",
      "full-category-desc",
      "created-minute-asc",
      "created-minute-desc",
      "length-spread-asc",
      "length-spread-desc",
      "complete-category",
      "complete-category-desc",
      "created-second-asc",
      "created-second-desc",
      "median-length-asc",
      "median-length-desc",
      "actor-name-words-asc",
      "actor-name-words-desc",
      "message-words-asc",
      "message-words-desc",
    ].includes(filters.order)
  )
    params.set("sort", filters.order);
  else if (filters.order !== "newest") params.set("order", filters.order);
  if (filters.from)
    params.set("from", new Date(`${filters.from}T00:00:00`).toISOString());
  if (filters.to)
    params.set("to", new Date(`${filters.to}T23:59:59`).toISOString());
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
