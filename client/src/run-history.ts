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
    (Number(filters.minActorNameLength) > 0 &&
      (filters.actorKind === "anonymous" || filters.actorKind === "unknown"))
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
