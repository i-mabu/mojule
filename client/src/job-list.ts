// 📋 ジョブ一覧の絞り込み条件
// 画面の入力をジョブ一覧 API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として
// サーバー側で解釈する。

export interface JobListFilters {
  query: string;
  // 🔎 キーワードの対象（all / id / message / recipe / status / error / actor / progress）。
  match: string;
  status: string;
  // 🚫 除外状態（この状態を除く）。
  excludeStatus: string;
  errorCode: string;
  // ⚠️ エラーの有無（"" / with / without）。
  errorPresence: string;
  actorKind: string;
  // 📖 レシピ ID の完全一致。
  recipeId: string;
  // 🚫 除外エラー種別・除外実行者・除外レシピ。
  excludeErrorCode: string;
  excludeActorKind: string;
  excludeRecipeId: string;
  // 📍 進捗段階とその除外、進捗率の範囲。
  stage: string;
  excludeStage: string;
  minProgress: string;
  maxProgress: string;
  // ⏳ 待ち時間の範囲（秒）。空欄は制限なし。
  minWaitSeconds: string;
  maxWaitSeconds: string;
  // 🔄 実行中／終了済みとキャンセル要求の有無（"" / requested / not-requested）。
  lifecycle: string;
  cancelRequest: string;
  // 📅 投入年（UTC）とその除外。空欄は制限なし。
  createdYear: string;
  excludeCreatedYear: string;
  // 👥 実行者のロールとその除外。
  actorRole: string;
  excludeActorRole: string;
  // 🔤 入力・レシピ名の文字数範囲。空欄は制限なし。
  minMessageLength: string;
  maxMessageLength: string;
  minRecipeNameLength: string;
  maxRecipeNameLength: string;
  // 🏃 開始・終了の記録の有無（"" / with / without）。
  startedPresence: string;
  finishedPresence: string;
  // 🧩 複合区分（実行中／終了済み×エラーの有無）と除外複合区分。
  category: string;
  excludeCategory: string;
  // 🗓️ 投入・開始・終了年月（UTC、YYYY-MM）とその除外。
  createdMonth: string;
  excludeCreatedMonth: string;
  startedMonth: string;
  excludeStartedMonth: string;
  finishedMonth: string;
  excludeFinishedMonth: string;
  // 🔤 ID・エラーメッセージ・進捗メッセージの文字数範囲。空欄は制限なし。
  minIdLength: string;
  maxIdLength: string;
  minErrorLength: string;
  maxErrorLength: string;
  minProgressMessageLength: string;
  maxProgressMessageLength: string;
  // ⏱️ 所要時間の範囲（秒）。空欄は制限なし。
  minDurationSeconds: string;
  maxDurationSeconds: string;
  sort: string;
  from: string;
  to: string;
  // 🕒 開始期間。空欄は制限なし。
  startedFrom: string;
  startedTo: string;
  // 🕒 終了期間。空欄は制限なし。
  finishedFrom: string;
  finishedTo: string;
}

export type JobListPeriod = "all" | "today" | "last7" | "last30";

// 📌 初期条件。並び順と検索対象だけ既定値を持ち、それ以外は絞り込まない。
export const emptyJobListFilters: JobListFilters = {
  query: "",
  match: "all",
  status: "",
  excludeStatus: "",
  errorCode: "",
  errorPresence: "",
  actorKind: "",
  recipeId: "",
  excludeErrorCode: "",
  excludeActorKind: "",
  excludeRecipeId: "",
  stage: "",
  excludeStage: "",
  minProgress: "",
  maxProgress: "",
  minWaitSeconds: "",
  maxWaitSeconds: "",
  lifecycle: "",
  cancelRequest: "",
  createdYear: "",
  excludeCreatedYear: "",
  actorRole: "",
  excludeActorRole: "",
  minMessageLength: "",
  maxMessageLength: "",
  minRecipeNameLength: "",
  maxRecipeNameLength: "",
  startedPresence: "",
  finishedPresence: "",
  category: "",
  excludeCategory: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  startedMonth: "",
  excludeStartedMonth: "",
  finishedMonth: "",
  excludeFinishedMonth: "",
  minIdLength: "",
  maxIdLength: "",
  minErrorLength: "",
  maxErrorLength: "",
  minProgressMessageLength: "",
  maxProgressMessageLength: "",
  minDurationSeconds: "",
  maxDurationSeconds: "",
  sort: "created-desc",
  from: "",
  to: "",
  startedFrom: "",
  startedTo: "",
  finishedFrom: "",
  finishedTo: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const jobListPageSize = 8;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う投入期間を日付欄へ入れる。終了日は常に今日にする。
export function jobListPeriodRange(
  period: JobListPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeJobListFilterCount(filters: JobListFilters): number {
  return [
    filters.query.trim(),
    filters.match === "all" ? "" : filters.match,
    filters.status,
    filters.excludeStatus,
    filters.errorCode,
    filters.errorPresence,
    filters.actorKind,
    filters.recipeId,
    filters.excludeErrorCode,
    filters.excludeActorKind,
    filters.excludeRecipeId,
    filters.stage,
    filters.excludeStage,
    filters.minProgress || filters.maxProgress,
    filters.minWaitSeconds || filters.maxWaitSeconds,
    filters.lifecycle,
    filters.cancelRequest,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.actorRole,
    filters.excludeActorRole,
    filters.minMessageLength || filters.maxMessageLength,
    filters.minRecipeNameLength || filters.maxRecipeNameLength,
    filters.startedPresence,
    filters.finishedPresence,
    filters.category,
    filters.excludeCategory,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.startedMonth,
    filters.excludeStartedMonth,
    filters.finishedMonth,
    filters.excludeFinishedMonth,
    filters.minIdLength || filters.maxIdLength,
    filters.minErrorLength || filters.maxErrorLength,
    filters.minProgressMessageLength || filters.maxProgressMessageLength,
    filters.minDurationSeconds || filters.maxDurationSeconds,
    filters.sort === "created-desc" ? "" : filters.sort,
    filters.from || filters.to,
    filters.startedFrom || filters.startedTo,
    filters.finishedFrom || filters.finishedTo,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転と矛盾だけを知らせる。
export function jobListFilterError(
  filters: JobListFilters,
):
  | "period"
  | "status"
  | "duration"
  | "started-period"
  | "overlap"
  | "progress"
  | "wait"
  | "lifecycle"
  | "finished-period"
  | "length"
  | "presence"
  | "category"
  | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  if (
    filters.startedFrom &&
    filters.startedTo &&
    filters.startedFrom > filters.startedTo
  )
    return "started-period";
  if (
    filters.finishedFrom &&
    filters.finishedTo &&
    filters.finishedFrom > filters.finishedTo
  )
    return "finished-period";
  if (filters.status && filters.status === filters.excludeStatus)
    return "status";
  if (
    (filters.errorCode && filters.errorCode === filters.excludeErrorCode) ||
    (filters.actorKind && filters.actorKind === filters.excludeActorKind) ||
    (filters.recipeId && filters.recipeId === filters.excludeRecipeId) ||
    (filters.stage && filters.stage === filters.excludeStage) ||
    (filters.createdYear &&
      filters.createdYear === filters.excludeCreatedYear) ||
    (filters.actorRole && filters.actorRole === filters.excludeActorRole) ||
    (filters.category && filters.category === filters.excludeCategory) ||
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    (filters.startedMonth &&
      filters.startedMonth === filters.excludeStartedMonth) ||
    (filters.finishedMonth &&
      filters.finishedMonth === filters.excludeFinishedMonth) ||
    (filters.createdMonth &&
      ((filters.createdYear &&
        filters.createdMonth.slice(0, 4) !== filters.createdYear) ||
        filters.createdMonth.slice(0, 4) === filters.excludeCreatedYear))
  )
    return "overlap";
  if (
    filters.lifecycle &&
    ((filters.lifecycle === "active" &&
      ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (filters.lifecycle === "finished" &&
        ["queued", "running"].includes(filters.status)))
  )
    return "lifecycle";
  // 🧩 複合区分と実行中／終了済み・状態・エラーの有無・エラー種別の矛盾。
  if (filters.category) {
    const active = filters.category.startsWith("active");
    const withError =
      filters.category.endsWith("-error") &&
      !filters.category.endsWith("no-error");
    if (
      (filters.lifecycle &&
        filters.lifecycle !== (active ? "active" : "finished")) ||
      (filters.errorPresence &&
        (filters.errorPresence === "with") !== withError) ||
      (active &&
        ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (!active && ["queued", "running"].includes(filters.status)) ||
      (!withError && filters.errorCode)
    )
      return "category";
  }
  if (filters.excludeCategory) {
    const active = filters.excludeCategory.startsWith("active");
    const withError =
      filters.excludeCategory.endsWith("-error") &&
      !filters.excludeCategory.endsWith("no-error");
    if (
      filters.lifecycle === (active ? "active" : "finished") &&
      filters.errorPresence &&
      (filters.errorPresence === "with") === withError
    )
      return "category";
  }
  const minProgress = Number(filters.minProgress);
  const maxProgress = Number(filters.maxProgress);
  if (
    filters.minProgress &&
    filters.maxProgress &&
    Number.isFinite(minProgress) &&
    Number.isFinite(maxProgress) &&
    minProgress > maxProgress
  )
    return "progress";
  const minWait = Number(filters.minWaitSeconds);
  const maxWait = Number(filters.maxWaitSeconds);
  if (
    filters.minWaitSeconds &&
    filters.maxWaitSeconds &&
    Number.isFinite(minWait) &&
    Number.isFinite(maxWait) &&
    minWait > maxWait
  )
    return "wait";
  // 🏃 未開始と開始期間・待ち時間・所要時間、未終了と終了期間・
  // 所要時間・終了済み区分の矛盾を知らせる。
  if (
    (filters.startedPresence === "without" &&
      (filters.startedFrom ||
        filters.startedTo ||
        filters.minWaitSeconds ||
        filters.maxWaitSeconds ||
        filters.minDurationSeconds ||
        filters.maxDurationSeconds ||
        filters.finishedPresence === "with")) ||
    (filters.startedPresence === "without" &&
      (filters.startedMonth || filters.excludeStartedMonth)) ||
    (filters.finishedPresence === "without" &&
      (filters.finishedFrom ||
        filters.finishedTo ||
        filters.minDurationSeconds ||
        filters.maxDurationSeconds ||
        filters.lifecycle === "finished" ||
        filters.finishedMonth ||
        filters.excludeFinishedMonth))
  )
    return "presence";
  const lengthRange = (minValue: string, maxValue: string) =>
    Boolean(minValue) &&
    Boolean(maxValue) &&
    Number.isFinite(Number(minValue)) &&
    Number.isFinite(Number(maxValue)) &&
    Number(minValue) > Number(maxValue);
  if (
    lengthRange(filters.minMessageLength, filters.maxMessageLength) ||
    lengthRange(filters.minRecipeNameLength, filters.maxRecipeNameLength) ||
    lengthRange(filters.minIdLength, filters.maxIdLength) ||
    lengthRange(filters.minErrorLength, filters.maxErrorLength) ||
    lengthRange(
      filters.minProgressMessageLength,
      filters.maxProgressMessageLength,
    ) ||
    (filters.errorPresence === "without" &&
      Number(filters.minErrorLength) > 0) ||
    (filters.errorPresence === "with" && filters.maxErrorLength === "0")
  )
    return "length";
  const min = Number(filters.minDurationSeconds);
  const max = Number(filters.maxDurationSeconds);
  if (
    filters.minDurationSeconds &&
    filters.maxDurationSeconds &&
    Number.isFinite(min) &&
    Number.isFinite(max) &&
    min > max
  )
    return "duration";
  return null;
}

// 📤 ジョブ一覧 API のクエリへ変換する。
// 空欄と既定の並び順・検索対象は送らない。
export function jobListParams(
  filters: JobListFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match !== "all") params.set("match", filters.match);
  if (filters.status) params.set("status", filters.status);
  if (filters.excludeStatus) params.set("excludeStatus", filters.excludeStatus);
  if (filters.errorCode) params.set("errorCode", filters.errorCode);
  if (filters.errorPresence)
    params.set("hasError", filters.errorPresence === "with" ? "true" : "false");
  if (filters.actorKind) params.set("actorKind", filters.actorKind);
  if (filters.recipeId) params.set("recipeId", filters.recipeId);
  if (filters.excludeErrorCode)
    params.set("excludeErrorCode", filters.excludeErrorCode);
  if (filters.excludeActorKind)
    params.set("excludeActorKind", filters.excludeActorKind);
  if (filters.excludeRecipeId)
    params.set("excludeRecipeId", filters.excludeRecipeId);
  if (filters.stage) params.set("stage", filters.stage);
  if (filters.excludeStage) params.set("excludeStage", filters.excludeStage);
  if (filters.minProgress) params.set("minProgress", filters.minProgress);
  if (filters.maxProgress) params.set("maxProgress", filters.maxProgress);
  // ⏳ 画面は秒、API はミリ秒で受ける。
  if (filters.minWaitSeconds)
    params.set(
      "minWaitMs",
      String(Math.round(Number(filters.minWaitSeconds) * 1000)),
    );
  if (filters.maxWaitSeconds)
    params.set(
      "maxWaitMs",
      String(Math.round(Number(filters.maxWaitSeconds) * 1000)),
    );
  if (filters.lifecycle) params.set("lifecycle", filters.lifecycle);
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.actorRole) params.set("actorRole", filters.actorRole);
  if (filters.excludeActorRole)
    params.set("excludeActorRole", filters.excludeActorRole);
  if (filters.minMessageLength)
    params.set("minMessageLength", filters.minMessageLength);
  if (filters.maxMessageLength)
    params.set("maxMessageLength", filters.maxMessageLength);
  if (filters.minRecipeNameLength)
    params.set("minRecipeNameLength", filters.minRecipeNameLength);
  if (filters.maxRecipeNameLength)
    params.set("maxRecipeNameLength", filters.maxRecipeNameLength);
  if (filters.startedPresence)
    params.set(
      "hasStarted",
      filters.startedPresence === "with" ? "true" : "false",
    );
  if (filters.finishedPresence)
    params.set(
      "hasFinished",
      filters.finishedPresence === "with" ? "true" : "false",
    );
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.startedMonth) params.set("startedMonth", filters.startedMonth);
  if (filters.excludeStartedMonth)
    params.set("excludeStartedMonth", filters.excludeStartedMonth);
  if (filters.finishedMonth)
    params.set("finishedMonth", filters.finishedMonth);
  if (filters.excludeFinishedMonth)
    params.set("excludeFinishedMonth", filters.excludeFinishedMonth);
  if (filters.minIdLength) params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength) params.set("maxIdLength", filters.maxIdLength);
  if (filters.minErrorLength)
    params.set("minErrorLength", filters.minErrorLength);
  if (filters.maxErrorLength)
    params.set("maxErrorLength", filters.maxErrorLength);
  if (filters.minProgressMessageLength)
    params.set("minProgressMessageLength", filters.minProgressMessageLength);
  if (filters.maxProgressMessageLength)
    params.set("maxProgressMessageLength", filters.maxProgressMessageLength);
  if (filters.cancelRequest)
    params.set(
      "cancelRequested",
      filters.cancelRequest === "requested" ? "true" : "false",
    );
  // ⏱️ 画面は秒、API はミリ秒で受ける。
  if (filters.minDurationSeconds)
    params.set(
      "minDurationMs",
      String(Math.round(Number(filters.minDurationSeconds) * 1000)),
    );
  if (filters.maxDurationSeconds)
    params.set(
      "maxDurationMs",
      String(Math.round(Number(filters.maxDurationSeconds) * 1000)),
    );
  if (filters.sort !== "created-desc") params.set("sort", filters.sort);
  if (filters.from)
    params.set(
      "createdFrom",
      new Date(`${filters.from}T00:00:00`).toISOString(),
    );
  if (filters.to)
    params.set("createdTo", new Date(`${filters.to}T23:59:59`).toISOString());
  if (filters.startedFrom)
    params.set(
      "startedFrom",
      new Date(`${filters.startedFrom}T00:00:00`).toISOString(),
    );
  if (filters.startedTo)
    params.set(
      "startedTo",
      new Date(`${filters.startedTo}T23:59:59`).toISOString(),
    );
  if (filters.finishedFrom)
    params.set(
      "finishedFrom",
      new Date(`${filters.finishedFrom}T00:00:00`).toISOString(),
    );
  if (filters.finishedTo)
    params.set(
      "finishedTo",
      new Date(`${filters.finishedTo}T23:59:59`).toISOString(),
    );
  if (page) {
    params.set("limit", String(page.limit));
    if (page.offset > 0) params.set("offset", String(page.offset));
  }
  return params;
}
