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
  // 🧩 状態区分（実行中／終了済み×エラーの有無×キャンセル要求）と除外状態区分。
  stateCategory: string;
  excludeStateCategory: string;
  // 🗓️ 投入・開始・終了曜日（UTC、0=日曜）とその除外。
  createdWeekday: string;
  excludeCreatedWeekday: string;
  startedWeekday: string;
  excludeStartedWeekday: string;
  finishedWeekday: string;
  excludeFinishedWeekday: string;
  // 🗓️ 投入・開始・終了日（UTC、1〜31）とその除外。
  createdDay: string;
  excludeCreatedDay: string;
  startedDay: string;
  excludeStartedDay: string;
  finishedDay: string;
  excludeFinishedDay: string;
  // 🔤 合計・最長項目・レシピ ID の文字数範囲。空欄は制限なし。
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  minRecipeIdLength: string;
  maxRecipeIdLength: string;
  // 🧩 詳細区分（状態区分×実行者記録）と除外詳細区分。
  detailCategory: string;
  excludeDetailCategory: string;
  // 🕒 投入・開始・終了時（UTC、0〜23）とその除外。
  createdHour: string;
  excludeCreatedHour: string;
  startedHour: string;
  excludeStartedHour: string;
  finishedHour: string;
  excludeFinishedHour: string;
  // 🔤 合計（ID含む）・最短項目の文字数範囲。空欄は制限なし。
  minCombinedLength: string;
  maxCombinedLength: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 🧩 拡張区分（詳細区分×入力の空白の有無）と除外拡張区分。
  extendedCategory: string;
  excludeExtendedCategory: string;
  // 🕒 投入・開始・終了分（UTC、0〜59）とその除外。
  createdMinute: string;
  excludeCreatedMinute: string;
  startedMinute: string;
  excludeStartedMinute: string;
  finishedMinute: string;
  excludeFinishedMinute: string;
  // 🔤 入力・レシピ名・ID・レシピ ID の最長と最短の文字数差の範囲。
  minLengthSpread: string;
  maxLengthSpread: string;
  // 🧩 全区分（拡張区分×レシピ名の空白の有無）と除外全区分。
  fullCategory: string;
  excludeFullCategory: string;
  // 🕒 投入・開始・終了秒（UTC、0〜59）とその除外。
  createdSecond: string;
  excludeCreatedSecond: string;
  startedSecond: string;
  excludeStartedSecond: string;
  finishedSecond: string;
  excludeFinishedSecond: string;
  // 🔤 中央値項目（入力・レシピ名・IDの真ん中）の文字数範囲。
  minMedianLength: string;
  maxMedianLength: string;
  // 🔤 入力の単語数（空白区切り）の範囲。
  minMessageWords: string;
  maxMessageWords: string;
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
  stateCategory: "",
  excludeStateCategory: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  startedWeekday: "",
  excludeStartedWeekday: "",
  finishedWeekday: "",
  excludeFinishedWeekday: "",
  createdDay: "",
  excludeCreatedDay: "",
  startedDay: "",
  excludeStartedDay: "",
  finishedDay: "",
  excludeFinishedDay: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  minRecipeIdLength: "",
  maxRecipeIdLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  startedHour: "",
  excludeStartedHour: "",
  finishedHour: "",
  excludeFinishedHour: "",
  minCombinedLength: "",
  maxCombinedLength: "",
  minShortestLength: "",
  maxShortestLength: "",
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  startedMinute: "",
  excludeStartedMinute: "",
  finishedMinute: "",
  excludeFinishedMinute: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  startedSecond: "",
  excludeStartedSecond: "",
  finishedSecond: "",
  excludeFinishedSecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minMessageWords: "",
  maxMessageWords: "",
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
    filters.stateCategory,
    filters.excludeStateCategory,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.startedWeekday,
    filters.excludeStartedWeekday,
    filters.finishedWeekday,
    filters.excludeFinishedWeekday,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.startedDay,
    filters.excludeStartedDay,
    filters.finishedDay,
    filters.excludeFinishedDay,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.minRecipeIdLength || filters.maxRecipeIdLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.startedHour,
    filters.excludeStartedHour,
    filters.finishedHour,
    filters.excludeFinishedHour,
    filters.minCombinedLength || filters.maxCombinedLength,
    filters.minShortestLength || filters.maxShortestLength,
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.startedMinute,
    filters.excludeStartedMinute,
    filters.finishedMinute,
    filters.excludeFinishedMinute,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.startedSecond,
    filters.excludeStartedSecond,
    filters.finishedSecond,
    filters.excludeFinishedSecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minMessageWords || filters.maxMessageWords,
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
  | "state-category"
  | "detail-category"
  | "extended-category"
  | "created-minute"
  | "started-minute"
  | "finished-minute"
  | "length-spread"
  | "full-category"
  | "created-second"
  | "started-second"
  | "finished-second"
  | "median-length"
  | "message-words"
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
    (filters.stateCategory &&
      filters.stateCategory === filters.excludeStateCategory) ||
    (filters.createdWeekday &&
      filters.createdWeekday === filters.excludeCreatedWeekday) ||
    (filters.startedWeekday &&
      filters.startedWeekday === filters.excludeStartedWeekday) ||
    (filters.finishedWeekday &&
      filters.finishedWeekday === filters.excludeFinishedWeekday) ||
    (filters.createdDay && filters.createdDay === filters.excludeCreatedDay) ||
    (filters.startedDay && filters.startedDay === filters.excludeStartedDay) ||
    (filters.finishedDay &&
      filters.finishedDay === filters.excludeFinishedDay) ||
    (filters.detailCategory &&
      filters.detailCategory === filters.excludeDetailCategory) ||
    (filters.createdHour &&
      filters.createdHour === filters.excludeCreatedHour) ||
    (filters.startedHour &&
      filters.startedHour === filters.excludeStartedHour) ||
    (filters.finishedHour &&
      filters.finishedHour === filters.excludeFinishedHour) ||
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
  // 🧩 状態区分と実行中／終了済み・状態・エラーの有無・
  // キャンセル要求・複合区分・エラー種別の矛盾。
  const parseState = (value: string) =>
    value
      ? {
          active: value.startsWith("active"),
          withError: value.includes("-error-") && !value.includes("no-error"),
          cancel: value.endsWith("cancel-requested"),
        }
      : undefined;
  const state = parseState(filters.stateCategory);
  if (
    state &&
    ((filters.lifecycle &&
      filters.lifecycle !== (state.active ? "active" : "finished")) ||
      (filters.errorPresence &&
        (filters.errorPresence === "with") !== state.withError) ||
      (filters.cancelRequest &&
        (filters.cancelRequest === "requested") !== state.cancel) ||
      (state.active &&
        ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (!state.active && ["queued", "running"].includes(filters.status)) ||
      (!state.withError && filters.errorCode) ||
      (filters.category &&
        filters.category !==
          `${state.active ? "active" : "finished"}-${state.withError ? "error" : "no-error"}`))
  )
    return "state-category";
  const excludedState = parseState(filters.excludeStateCategory);
  if (
    excludedState &&
    ((filters.category ===
      `${excludedState.active ? "active" : "finished"}-${excludedState.withError ? "error" : "no-error"}` &&
      filters.cancelRequest &&
      (filters.cancelRequest === "requested") === excludedState.cancel) ||
      (filters.lifecycle ===
        (excludedState.active ? "active" : "finished") &&
        filters.errorPresence &&
        (filters.errorPresence === "with") === excludedState.withError &&
        filters.cancelRequest &&
        (filters.cancelRequest === "requested") === excludedState.cancel))
  )
    return "state-category";
  // 🧩 詳細区分と実行中／終了済み・状態・エラーの有無・キャンセル要求・
  // 複合区分・状態区分・実行者の矛盾。
  const parseDetail = (value: string) =>
    value
      ? {
          active: value.startsWith("active"),
          withError: value.includes("-error-") && !value.includes("no-error"),
          cancel: value.includes("cancel-requested"),
          actor: value.endsWith("-actor") && !value.endsWith("no-actor"),
          state: value.replace(/-(no-)?actor$/, ""),
          category: value
            .replace(/-(no-)?actor$/, "")
            .replace(/-(no-cancel|cancel-requested)$/, ""),
        }
      : undefined;
  const detail = parseDetail(filters.detailCategory);
  if (
    detail &&
    ((filters.lifecycle &&
      filters.lifecycle !== (detail.active ? "active" : "finished")) ||
      (filters.errorPresence &&
        (filters.errorPresence === "with") !== detail.withError) ||
      (filters.cancelRequest &&
        (filters.cancelRequest === "requested") !== detail.cancel) ||
      (detail.active &&
        ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (!detail.active && ["queued", "running"].includes(filters.status)) ||
      (!detail.withError && filters.errorCode) ||
      (filters.category && filters.category !== detail.category) ||
      (filters.stateCategory && filters.stateCategory !== detail.state) ||
      (!detail.actor &&
        ((filters.actorKind && filters.actorKind !== "unknown") ||
          filters.actorRole)))
  )
    return "detail-category";
  const excludedDetail = parseDetail(filters.excludeDetailCategory);
  if (
    excludedDetail &&
    filters.stateCategory === excludedDetail.state &&
    excludedDetail.actor &&
    filters.actorKind &&
    filters.actorKind !== "unknown"
  )
    return "detail-category";

  // 🧩 拡張区分と詳細区分・実行中／終了済み・状態・エラーの有無・
  // キャンセル要求・複合区分・状態区分・実行者・エラー種別・
  // 入力の空白の矛盾。
  if (filters.extendedCategory) {
    const spaced = filters.extendedCategory.endsWith("-spaced");
    const detailValue = filters.extendedCategory.replace(
      /-(spaced|compact)$/,
      "",
    );
    const parsed = parseDetail(detailValue);
    if (
      !parsed ||
      filters.extendedCategory === filters.excludeExtendedCategory ||
      (filters.detailCategory && filters.detailCategory !== detailValue) ||
      filters.excludeDetailCategory === detailValue ||
      (filters.lifecycle &&
        filters.lifecycle !== (parsed.active ? "active" : "finished")) ||
      (filters.errorPresence &&
        (filters.errorPresence === "with") !== parsed.withError) ||
      (filters.cancelRequest &&
        (filters.cancelRequest === "requested") !== parsed.cancel) ||
      (parsed.active &&
        ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (!parsed.active && ["queued", "running"].includes(filters.status)) ||
      (!parsed.withError && filters.errorCode) ||
      (filters.category && filters.category !== parsed.category) ||
      filters.excludeCategory === parsed.category ||
      (filters.stateCategory && filters.stateCategory !== parsed.state) ||
      filters.excludeStateCategory === parsed.state ||
      (!parsed.actor &&
        ((filters.actorKind && filters.actorKind !== "unknown") ||
          filters.actorRole)) ||
      (spaced &&
        filters.maxMessageLength &&
        Number(filters.maxMessageLength) < 2)
    )
      return "extended-category";
  }
  // 🧩 詳細区分と入力形状で除外拡張区分に固定される場合も矛盾とする。
  if (filters.excludeExtendedCategory) {
    const actorPart =
      (filters.actorKind && filters.actorKind !== "unknown") ||
      filters.actorRole
        ? "actor"
        : "";
    const determinedDetail =
      filters.detailCategory ||
      (filters.stateCategory && actorPart
        ? `${filters.stateCategory}-${actorPart}`
        : filters.category && filters.cancelRequest && actorPart
          ? `${filters.category}-${filters.cancelRequest === "requested" ? "cancel-requested" : "no-cancel"}-${actorPart}`
          : filters.lifecycle &&
              filters.errorPresence &&
              filters.cancelRequest &&
              actorPart
            ? `${filters.lifecycle}-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.cancelRequest === "requested" ? "cancel-requested" : "no-cancel"}-${actorPart}`
            : "");
    if (
      determinedDetail &&
      filters.maxMessageLength &&
      Number(filters.maxMessageLength) <= 1 &&
      `${determinedDetail}-compact` === filters.excludeExtendedCategory
    )
      return "extended-category";
  }
  if (
    filters.createdMinute &&
    filters.createdMinute === filters.excludeCreatedMinute
  )
    return "created-minute";
  if (
    (filters.startedMinute &&
      filters.startedMinute === filters.excludeStartedMinute) ||
    (filters.startedPresence === "without" &&
      (filters.startedMinute || filters.excludeStartedMinute))
  )
    return "started-minute";
  if (
    (filters.finishedMinute &&
      filters.finishedMinute === filters.excludeFinishedMinute) ||
    (filters.finishedPresence === "without" &&
      (filters.finishedMinute || filters.excludeFinishedMinute))
  )
    return "finished-minute";
  // 🔤 文字数差と個別・合計（ID含む）・最短項目の文字数範囲の矛盾。
  const spreadMins = [
    filters.minMessageLength,
    filters.minRecipeNameLength,
    filters.minIdLength,
    filters.minRecipeIdLength,
  ];
  const spreadMaxes = [
    filters.maxMessageLength,
    filters.maxRecipeNameLength,
    filters.maxIdLength,
    filters.maxRecipeIdLength,
  ];
  if (
    (filters.minLengthSpread &&
      filters.maxLengthSpread &&
      Number(filters.minLengthSpread) > Number(filters.maxLengthSpread)) ||
    (filters.minLengthSpread &&
      filters.maxCombinedLength &&
      Number(filters.minLengthSpread) > Number(filters.maxCombinedLength)) ||
    (filters.minLengthSpread &&
      filters.maxCombinedLength &&
      filters.minShortestLength &&
      Number(filters.minLengthSpread) +
        Number(filters.minShortestLength) * 4 >
        Number(filters.maxCombinedLength)) ||
    (filters.minLengthSpread &&
      spreadMaxes.every(Boolean) &&
      Number(filters.minLengthSpread) >
        Math.max(...spreadMaxes.map(Number))) ||
    (filters.maxLengthSpread &&
      filters.minCombinedLength &&
      filters.maxShortestLength &&
      Number(filters.maxLengthSpread) <
        Math.ceil(Number(filters.minCombinedLength) / 4) -
          Number(filters.maxShortestLength)) ||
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
    return "length-spread";
  // 🧩 全区分と拡張区分・詳細区分・実行中／終了済み・状態・エラーの有無・
  // キャンセル要求・複合区分・状態区分・実行者・エラー種別・
  // 入力／レシピ名の空白・入力の単語数の矛盾。
  if (filters.fullCategory) {
    const recipeSpaced = filters.fullCategory.endsWith("-recipe-spaced");
    const extendedValue = filters.fullCategory.replace(
      /-recipe-(spaced|compact)$/,
      "",
    );
    const spaced = extendedValue.endsWith("-spaced");
    const detailValue = extendedValue.replace(/-(spaced|compact)$/, "");
    const parsed = parseDetail(detailValue);
    if (
      !parsed ||
      filters.fullCategory === filters.excludeFullCategory ||
      (filters.extendedCategory &&
        filters.extendedCategory !== extendedValue) ||
      filters.excludeExtendedCategory === extendedValue ||
      (filters.detailCategory && filters.detailCategory !== detailValue) ||
      filters.excludeDetailCategory === detailValue ||
      (filters.lifecycle &&
        filters.lifecycle !== (parsed.active ? "active" : "finished")) ||
      (filters.errorPresence &&
        (filters.errorPresence === "with") !== parsed.withError) ||
      (filters.cancelRequest &&
        (filters.cancelRequest === "requested") !== parsed.cancel) ||
      (parsed.active &&
        ["completed", "failed", "cancelled"].includes(filters.status)) ||
      (!parsed.active && ["queued", "running"].includes(filters.status)) ||
      (!parsed.withError && filters.errorCode) ||
      (filters.category && filters.category !== parsed.category) ||
      filters.excludeCategory === parsed.category ||
      (filters.stateCategory && filters.stateCategory !== parsed.state) ||
      filters.excludeStateCategory === parsed.state ||
      (!parsed.actor &&
        ((filters.actorKind && filters.actorKind !== "unknown") ||
          filters.actorRole)) ||
      (spaced &&
        filters.maxMessageLength &&
        Number(filters.maxMessageLength) < 2) ||
      (spaced && filters.maxMessageWords === "0") ||
      (!spaced &&
        filters.minMessageWords &&
        Number(filters.minMessageWords) >= 2) ||
      (recipeSpaced &&
        filters.maxRecipeNameLength &&
        Number(filters.maxRecipeNameLength) < 2)
    )
      return "full-category";
  }
  // 🧩 拡張区分とレシピ名形状で除外全区分に固定される場合も矛盾とする。
  if (filters.excludeFullCategory) {
    const excludedExtended = filters.excludeFullCategory.replace(
      /-recipe-(spaced|compact)$/,
      "",
    );
    const actorPart =
      (filters.actorKind && filters.actorKind !== "unknown") ||
      filters.actorRole
        ? "actor"
        : "";
    const determinedDetail =
      filters.detailCategory ||
      (filters.stateCategory && actorPart
        ? `${filters.stateCategory}-${actorPart}`
        : filters.category && filters.cancelRequest && actorPart
          ? `${filters.category}-${filters.cancelRequest === "requested" ? "cancel-requested" : "no-cancel"}-${actorPart}`
          : filters.lifecycle &&
              filters.errorPresence &&
              filters.cancelRequest &&
              actorPart
            ? `${filters.lifecycle}-${filters.errorPresence === "with" ? "error" : "no-error"}-${filters.cancelRequest === "requested" ? "cancel-requested" : "no-cancel"}-${actorPart}`
            : "");
    const determinedExtended =
      filters.extendedCategory ||
      (determinedDetail &&
      filters.maxMessageLength &&
      Number(filters.maxMessageLength) <= 1
        ? `${determinedDetail}-compact`
        : "");
    if (
      determinedExtended === excludedExtended &&
      filters.excludeFullCategory.endsWith("-recipe-compact") &&
      filters.maxRecipeNameLength &&
      Number(filters.maxRecipeNameLength) <= 1
    )
      return "full-category";
  }
  if (
    filters.createdSecond &&
    filters.createdSecond === filters.excludeCreatedSecond
  )
    return "created-second";
  if (
    (filters.startedSecond &&
      filters.startedSecond === filters.excludeStartedSecond) ||
    (filters.startedPresence === "without" &&
      (filters.startedSecond || filters.excludeStartedSecond))
  )
    return "started-second";
  if (
    (filters.finishedSecond &&
      filters.finishedSecond === filters.excludeFinishedSecond) ||
    (filters.finishedPresence === "without" &&
      (filters.finishedSecond || filters.excludeFinishedSecond))
  )
    return "finished-second";
  // 🔤 中央値項目と個別・合計（ID含む）・最短・文字数差の範囲の矛盾。
  const medianMins = [
    filters.minMessageLength,
    filters.minRecipeNameLength,
    filters.minIdLength,
  ].filter(Boolean);
  const medianMaxes = [
    filters.maxMessageLength,
    filters.maxRecipeNameLength,
    filters.maxIdLength,
  ].filter(Boolean);
  if (
    (filters.minMedianLength &&
      filters.maxMedianLength &&
      Number(filters.minMedianLength) > Number(filters.maxMedianLength)) ||
    (filters.minMedianLength &&
      medianMaxes.length === 3 &&
      Number(filters.minMedianLength) >
        [...medianMaxes].map(Number).sort((a, b) => a - b)[1]) ||
    (filters.maxMedianLength &&
      medianMins.length === 3 &&
      Number(filters.maxMedianLength) <
        [...medianMins].map(Number).sort((a, b) => a - b)[1]) ||
    (filters.minMedianLength &&
      filters.maxCombinedLength &&
      Number(filters.minMedianLength) > Number(filters.maxCombinedLength)) ||
    (filters.maxMedianLength &&
      filters.minShortestLength &&
      Number(filters.maxMedianLength) < Number(filters.minShortestLength)) ||
    (filters.minMedianLength &&
      filters.maxShortestLength &&
      filters.maxLengthSpread &&
      Number(filters.minMedianLength) - Number(filters.maxShortestLength) >
        Number(filters.maxLengthSpread))
  )
    return "median-length";
  // 🔤 入力の単語数と入力文字数・入力の空白の矛盾。
  if (
    (filters.minMessageWords &&
      filters.maxMessageWords &&
      Number(filters.minMessageWords) > Number(filters.maxMessageWords)) ||
    (filters.minMessageWords &&
      Number(filters.minMessageWords) >= 1 &&
      filters.maxMessageLength &&
      Number(filters.maxMessageLength) <
        2 * Number(filters.minMessageWords) - 1) ||
    (filters.minMessageWords &&
      Number(filters.minMessageWords) >= 2 &&
      (filters.extendedCategory.endsWith("-compact") ||
        filters.fullCategory.includes("-compact-recipe-"))) ||
    (filters.maxMessageWords === "0" &&
      (filters.extendedCategory.endsWith("-spaced") ||
        filters.fullCategory.includes("-spaced-recipe-")))
  )
    return "message-words";
  // 🗓️ 指定年月に存在しない日は矛盾として知らせる（2月はうるう年を許容）。
  const dayExists = (month: string, day: string) => {
    if (!month || !day) return true;
    const monthNumber = Number(month.slice(5, 7));
    const maxDay =
      monthNumber === 2 ? 29 : [4, 6, 9, 11].includes(monthNumber) ? 30 : 31;
    return Number(day) <= maxDay;
  };
  if (
    !dayExists(filters.createdMonth, filters.createdDay) ||
    !dayExists(filters.startedMonth, filters.startedDay) ||
    !dayExists(filters.finishedMonth, filters.finishedDay)
  )
    return "overlap";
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
      (filters.startedMonth ||
        filters.excludeStartedMonth ||
        filters.startedWeekday ||
        filters.excludeStartedWeekday ||
        filters.startedDay ||
        filters.excludeStartedDay ||
        filters.startedHour ||
        filters.excludeStartedHour)) ||
    (filters.finishedPresence === "without" &&
      (filters.finishedFrom ||
        filters.finishedTo ||
        filters.minDurationSeconds ||
        filters.maxDurationSeconds ||
        filters.lifecycle === "finished" ||
        filters.finishedMonth ||
        filters.excludeFinishedMonth ||
        filters.finishedWeekday ||
        filters.excludeFinishedWeekday ||
        filters.finishedDay ||
        filters.excludeFinishedDay ||
        filters.finishedHour ||
        filters.excludeFinishedHour))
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
    (filters.errorPresence === "with" && filters.maxErrorLength === "0") ||
    lengthRange(filters.minTotalLength, filters.maxTotalLength) ||
    lengthRange(filters.minLongestLength, filters.maxLongestLength) ||
    lengthRange(filters.minRecipeIdLength, filters.maxRecipeIdLength) ||
    lengthRange(filters.minCombinedLength, filters.maxCombinedLength) ||
    lengthRange(filters.minShortestLength, filters.maxShortestLength) ||
    // 🔤 合計（ID含む）・最短項目と個別文字数範囲の矛盾。
    (filters.maxCombinedLength !== "" &&
      Number(filters.minMessageLength || 0) +
        Number(filters.minRecipeNameLength || 0) +
        Number(filters.minIdLength || 0) +
        Number(filters.minRecipeIdLength || 0) >
        Number(filters.maxCombinedLength)) ||
    (filters.maxShortestLength !== "" &&
      [
        filters.minMessageLength,
        filters.minRecipeNameLength,
        filters.minIdLength,
        filters.minRecipeIdLength,
      ].some(
        (value) =>
          value !== "" && Number(value) > Number(filters.maxShortestLength),
      )) ||
    (filters.minCombinedLength !== "" &&
      filters.maxShortestLength !== "" &&
      Number(filters.minCombinedLength) >
        Number(filters.maxShortestLength) * 4) ||
    (filters.minShortestLength !== "" &&
      filters.maxCombinedLength !== "" &&
      Number(filters.minShortestLength) * 4 >
        Number(filters.maxCombinedLength)) ||
    // 🔤 合計・最長項目と個別文字数範囲の矛盾。
    (filters.maxTotalLength !== "" &&
      Number(filters.minMessageLength || 0) +
        Number(filters.minRecipeNameLength || 0) +
        Number(filters.minProgressMessageLength || 0) +
        Number(filters.minErrorLength || 0) >
        Number(filters.maxTotalLength)) ||
    (filters.maxLongestLength !== "" &&
      [
        filters.minMessageLength,
        filters.minRecipeNameLength,
        filters.minProgressMessageLength,
        filters.minErrorLength,
      ].some(
        (value) => value !== "" && Number(value) > Number(filters.maxLongestLength),
      )) ||
    (filters.minLongestLength !== "" &&
      filters.maxTotalLength !== "" &&
      Number(filters.minLongestLength) > Number(filters.maxTotalLength)) ||
    (filters.minTotalLength !== "" &&
      filters.maxLongestLength !== "" &&
      Number(filters.minTotalLength) > Number(filters.maxLongestLength) * 4) ||
    // 📖 レシピ ID とその文字数範囲の矛盾。
    (filters.recipeId !== "" &&
      ((filters.minRecipeIdLength !== "" &&
        [...filters.recipeId].length < Number(filters.minRecipeIdLength)) ||
        (filters.maxRecipeIdLength !== "" &&
          [...filters.recipeId].length > Number(filters.maxRecipeIdLength))))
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
  if (filters.stateCategory) params.set("stateCategory", filters.stateCategory);
  if (filters.excludeStateCategory) params.set("excludeStateCategory", filters.excludeStateCategory);
  if (filters.createdWeekday) params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday) params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.startedWeekday) params.set("startedWeekday", filters.startedWeekday);
  if (filters.excludeStartedWeekday) params.set("excludeStartedWeekday", filters.excludeStartedWeekday);
  if (filters.finishedWeekday) params.set("finishedWeekday", filters.finishedWeekday);
  if (filters.excludeFinishedWeekday) params.set("excludeFinishedWeekday", filters.excludeFinishedWeekday);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay) params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.startedDay) params.set("startedDay", filters.startedDay);
  if (filters.excludeStartedDay) params.set("excludeStartedDay", filters.excludeStartedDay);
  if (filters.finishedDay) params.set("finishedDay", filters.finishedDay);
  if (filters.excludeFinishedDay) params.set("excludeFinishedDay", filters.excludeFinishedDay);
  if (filters.minTotalLength) params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength) params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength) params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength) params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.minRecipeIdLength) params.set("minRecipeIdLength", filters.minRecipeIdLength);
  if (filters.maxRecipeIdLength) params.set("maxRecipeIdLength", filters.maxRecipeIdLength);
  if (filters.detailCategory) params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory) params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour) params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.startedHour) params.set("startedHour", filters.startedHour);
  if (filters.excludeStartedHour) params.set("excludeStartedHour", filters.excludeStartedHour);
  if (filters.finishedHour) params.set("finishedHour", filters.finishedHour);
  if (filters.excludeFinishedHour) params.set("excludeFinishedHour", filters.excludeFinishedHour);
  if (filters.minCombinedLength) params.set("minCombinedLength", filters.minCombinedLength);
  if (filters.maxCombinedLength) params.set("maxCombinedLength", filters.maxCombinedLength);
  if (filters.minShortestLength) params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength) params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.extendedCategory) params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory) params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute) params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.startedMinute) params.set("startedMinute", filters.startedMinute);
  if (filters.excludeStartedMinute) params.set("excludeStartedMinute", filters.excludeStartedMinute);
  if (filters.finishedMinute) params.set("finishedMinute", filters.finishedMinute);
  if (filters.excludeFinishedMinute) params.set("excludeFinishedMinute", filters.excludeFinishedMinute);
  if (filters.minLengthSpread) params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread) params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory) params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond) params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.startedSecond) params.set("startedSecond", filters.startedSecond);
  if (filters.excludeStartedSecond) params.set("excludeStartedSecond", filters.excludeStartedSecond);
  if (filters.finishedSecond) params.set("finishedSecond", filters.finishedSecond);
  if (filters.excludeFinishedSecond) params.set("excludeFinishedSecond", filters.excludeFinishedSecond);
  if (filters.minMedianLength) params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength) params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minMessageWords) params.set("minMessageWords", filters.minMessageWords);
  if (filters.maxMessageWords) params.set("maxMessageWords", filters.maxMessageWords);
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
