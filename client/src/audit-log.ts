// 📋 監査ログの絞り込み条件
// 画面の入力を既存の監査ログ API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。

export interface AuditLogFilters {
  query: string;
  // 🔎 キーワードの対象。空欄はすべてを対象にする。
  match: string;
  actionGroup: string;
  excludeActionGroup: string;
  action: string;
  excludeAction: string;
  actor: string;
  excludeActor: string;
  actorRole: string;
  excludeActorRole: string;
  // 🏠 ワークスペースの記録か、ローカル操作の記録か。
  scope: string;
  excludeScope: string;
  createdYear: string;
  excludeCreatedYear: string;
  // 📋 複合区分（記録範囲×対象・補足のそろい具合）と記録月・曜日（UTC）。
  recordKind: string;
  excludeRecordKind: string;
  createdMonth: string;
  excludeCreatedMonth: string;
  createdWeekday: string;
  excludeCreatedWeekday: string;
  // 👤 操作者の有無と操作者名の文字数（操作者なしは 0）。
  hasActor: string;
  minActorNameLength: string;
  maxActorNameLength: string;
  // 📋 操作者区分（ロール×対象・補足のそろい具合）と記録年月・記録日（UTC）。
  category: string;
  excludeCategory: string;
  createdYearMonth: string;
  excludeCreatedYearMonth: string;
  createdDay: string;
  excludeCreatedDay: string;
  // 🔢 記録ID・操作者ID・操作種別の文字数（操作者なしは 0）。
  minIdLength: string;
  maxIdLength: string;
  minActorIdLength: string;
  maxActorIdLength: string;
  minActionLength: string;
  maxActionLength: string;
  // 📋 詳細区分（記録範囲×ロール×そろい具合）と記録時（UTC）、
  // 記録ID・操作者ID・操作種別の合計／最長項目の文字数。
  detailCategory: string;
  excludeDetailCategory: string;
  createdHour: string;
  excludeCreatedHour: string;
  minTotalLength: string;
  maxTotalLength: string;
  minLongestLength: string;
  maxLongestLength: string;
  target: string;
  excludeTarget: string;
  detail: string;
  excludeDetail: string;
  minTargetLength: string;
  maxTargetLength: string;
  minDetailLength: string;
  maxDetailLength: string;
  hasTarget: string;
  hasDetail: string;
  // 🔀 新しい順・古い順・操作種別順・操作者名順をまとめて持つ。
  order: string;
  from: string;
  to: string;
}

export type AuditLogPeriod = "all" | "today" | "last7" | "last30";

// 📌 操作種別の一覧。サーバー側の検証一覧と一致させる。
export const auditLogActions = [
  "member.invited",
  "member.joined",
  "member.role_changed",
  "member.removed",
  "api_key.created",
  "api_key.revoked",
  "trigger.created",
  "trigger.revoked",
  "schedule.created",
  "schedule.updated",
  "schedule.deleted",
  "backup.exported",
  "backup.restored",
  "recipe.deleted",
  "recipe.restored",
  "recipe.duplicated",
  "recipe.pinned",
  "recipe.unpinned",
  "recipe.exported",
  "recipe.imported",
  "session.revoked",
  "member.password_changed",
  "auth.login_locked",
  "member.totp_enabled",
  "member.totp_disabled",
  "member.totp_recovery_regenerated",
  "member.totp_recovery_used",
] as const;

// 📌 初期条件。並び順だけ既定値を持ち、それ以外は絞り込まない。
export const emptyAuditLogFilters: AuditLogFilters = {
  query: "",
  match: "",
  actionGroup: "",
  excludeActionGroup: "",
  action: "",
  excludeAction: "",
  actor: "",
  excludeActor: "",
  actorRole: "",
  excludeActorRole: "",
  scope: "",
  excludeScope: "",
  createdYear: "",
  excludeCreatedYear: "",
  recordKind: "",
  excludeRecordKind: "",
  createdMonth: "",
  excludeCreatedMonth: "",
  createdWeekday: "",
  excludeCreatedWeekday: "",
  hasActor: "",
  minActorNameLength: "",
  maxActorNameLength: "",
  category: "",
  excludeCategory: "",
  createdYearMonth: "",
  excludeCreatedYearMonth: "",
  createdDay: "",
  excludeCreatedDay: "",
  minIdLength: "",
  maxIdLength: "",
  minActorIdLength: "",
  maxActorIdLength: "",
  minActionLength: "",
  maxActionLength: "",
  detailCategory: "",
  excludeDetailCategory: "",
  createdHour: "",
  excludeCreatedHour: "",
  minTotalLength: "",
  maxTotalLength: "",
  minLongestLength: "",
  maxLongestLength: "",
  target: "",
  excludeTarget: "",
  detail: "",
  excludeDetail: "",
  minTargetLength: "",
  maxTargetLength: "",
  minDetailLength: "",
  maxDetailLength: "",
  hasTarget: "",
  hasDetail: "",
  order: "newest",
  from: "",
  to: "",
};

// 📄 画面で一度に広げる件数。取得済みが足りなければ次ページも読む。
export const auditLogPageSize = 20;

function dateInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 🗓️ よく使う期間を日付欄へ入れる。終了日は常に今日にする。
export function auditLogPeriodRange(
  period: AuditLogPeriod,
  now = new Date(),
): { from: string; to: string } {
  if (period === "all") return { from: "", to: "" };
  const days = period === "today" ? 0 : period === "last7" ? 6 : 29;
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { from: dateInputValue(from), to: dateInputValue(now) };
}

// 🔎 有効な条件の数。期間は開始・終了をまとめて 1 件と数える。
export function activeAuditLogFilterCount(filters: AuditLogFilters): number {
  return [
    filters.query.trim(),
    filters.match,
    filters.actionGroup,
    filters.excludeActionGroup,
    filters.action,
    filters.excludeAction,
    filters.actor.trim(),
    filters.excludeActor.trim(),
    filters.actorRole,
    filters.excludeActorRole,
    filters.scope,
    filters.excludeScope,
    filters.createdYear,
    filters.excludeCreatedYear,
    filters.recordKind,
    filters.excludeRecordKind,
    filters.createdMonth,
    filters.excludeCreatedMonth,
    filters.createdWeekday,
    filters.excludeCreatedWeekday,
    filters.hasActor,
    filters.minActorNameLength || filters.maxActorNameLength,
    filters.category,
    filters.excludeCategory,
    filters.createdYearMonth,
    filters.excludeCreatedYearMonth,
    filters.createdDay,
    filters.excludeCreatedDay,
    filters.minIdLength || filters.maxIdLength,
    filters.minActorIdLength || filters.maxActorIdLength,
    filters.minActionLength || filters.maxActionLength,
    filters.detailCategory,
    filters.excludeDetailCategory,
    filters.createdHour,
    filters.excludeCreatedHour,
    filters.minTotalLength || filters.maxTotalLength,
    filters.minLongestLength || filters.maxLongestLength,
    filters.target.trim(),
    filters.excludeTarget.trim(),
    filters.detail.trim(),
    filters.excludeDetail.trim(),
    filters.minTargetLength || filters.maxTargetLength,
    filters.minDetailLength || filters.maxDetailLength,
    filters.hasTarget,
    filters.hasDetail,
    filters.order === "newest" ? "" : filters.order,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
// 値そのものの正しさはサーバー側の検証が正本。
// 📋 操作者区分（ロール×対象・補足のそろい具合）と他の条件の矛盾を見る。
function auditCategoryConflict(filters: AuditLogFilters): boolean {
  if (!filters.category) return false;
  const role = filters.category.slice(0, filters.category.lastIndexOf("-"));
  const completeness = filters.category.slice(
    filters.category.lastIndexOf("-") + 1,
  );
  if (filters.actorRole && filters.actorRole !== role) return true;
  if (filters.excludeActorRole === role) return true;
  if (
    filters.recordKind &&
    !filters.recordKind.endsWith(`-${completeness}`)
  )
    return true;
  if (
    completeness === "complete" &&
    (filters.hasTarget === "no" || filters.hasDetail === "no")
  )
    return true;
  if (
    completeness === "bare" &&
    (filters.hasTarget === "yes" ||
      filters.hasDetail === "yes" ||
      filters.target.trim() ||
      filters.detail.trim())
  )
    return true;
  if (
    completeness === "partial" &&
    ((filters.hasTarget === "yes" && filters.hasDetail === "yes") ||
      (filters.hasTarget === "no" && filters.hasDetail === "no"))
  )
    return true;
  if (role === "local")
    return Boolean(
      filters.hasActor === "yes" ||
        filters.actor.trim() ||
        Number(filters.minActorNameLength) > 0 ||
        Number(filters.minActorIdLength) > 0,
    );
  return Boolean(
    filters.hasActor === "no" ||
      filters.maxActorNameLength === "0" ||
      filters.maxActorIdLength === "0",
  );
}

// 📋 詳細区分（記録範囲×ロール×そろい具合）と他の条件の矛盾を見る。
function auditDetailCategoryConflict(filters: AuditLogFilters): boolean {
  if (!filters.detailCategory) return false;
  const [scope, role, completeness] = filters.detailCategory.split("-");
  if (filters.scope && filters.scope !== scope) return true;
  if (filters.excludeScope === scope) return true;
  if (filters.actorRole && filters.actorRole !== role) return true;
  if (filters.excludeActorRole === role) return true;
  if (
    filters.recordKind &&
    filters.recordKind !== `${scope}-${completeness}`
  )
    return true;
  if (filters.excludeRecordKind === `${scope}-${completeness}`) return true;
  if (filters.category && filters.category !== `${role}-${completeness}`)
    return true;
  if (filters.excludeCategory === `${role}-${completeness}`) return true;
  if (
    completeness === "complete" &&
    (filters.hasTarget === "no" || filters.hasDetail === "no")
  )
    return true;
  if (
    completeness === "bare" &&
    (filters.hasTarget === "yes" ||
      filters.hasDetail === "yes" ||
      filters.target.trim() ||
      filters.detail.trim())
  )
    return true;
  if (
    completeness === "partial" &&
    ((filters.hasTarget === "yes" && filters.hasDetail === "yes") ||
      (filters.hasTarget === "no" && filters.hasDetail === "no"))
  )
    return true;
  if (role === "local")
    return Boolean(
      filters.hasActor === "yes" ||
        filters.actor.trim() ||
        Number(filters.minActorNameLength) > 0 ||
        Number(filters.minActorIdLength) > 0,
    );
  return Boolean(
    filters.hasActor === "no" ||
      filters.maxActorNameLength === "0" ||
      filters.maxActorIdLength === "0",
  );
}
// 🔢 合計・最長項目と個別文字数範囲の矛盾を見る。
function auditTotalLongestConflict(filters: AuditLogFilters): boolean {
  const mins = [
    filters.minIdLength,
    filters.minActorIdLength,
    filters.minActionLength,
  ].map((value) => (value === "" ? undefined : Number(value)));
  const maxes = [
    filters.maxIdLength,
    filters.maxActorIdLength,
    filters.maxActionLength,
  ].map((value) => (value === "" ? undefined : Number(value)));
  const num = (value: string) =>
    value === "" ? undefined : Number(value);
  const minTotal = num(filters.minTotalLength);
  const maxTotal = num(filters.maxTotalLength);
  const minLongest = num(filters.minLongestLength);
  const maxLongest = num(filters.maxLongestLength);
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return Boolean(
    (minTotal !== undefined &&
      maxTotal !== undefined &&
      minTotal > maxTotal) ||
      (minLongest !== undefined &&
        maxLongest !== undefined &&
        minLongest > maxLongest) ||
      (maxTotal !== undefined && sumMins > maxTotal) ||
      (minTotal !== undefined &&
        maxes.every((value) => value !== undefined) &&
        minTotal > maxes.reduce<number>((sum, v) => sum + (v ?? 0), 0)) ||
      (maxLongest !== undefined &&
        mins.some((value) => value !== undefined && value > maxLongest)) ||
      (minLongest !== undefined &&
        maxes.every((value) => value !== undefined) &&
        minLongest > Math.max(...maxes.map((v) => v ?? 0))) ||
      (minLongest !== undefined &&
        maxTotal !== undefined &&
        minLongest > maxTotal) ||
      (minTotal !== undefined &&
        maxLongest !== undefined &&
        minTotal > maxLongest * 3),
  );
}

export function auditLogFilterError(
  filters: AuditLogFilters,
): "period" | "conflict" | null {
  if (filters.from && filters.to && filters.from > filters.to)
    return "period";
  // ⚠️ 条件と除外の重なり・矛盾は送信前に知らせる。
  const conflict =
    (filters.action && filters.action === filters.excludeAction) ||
    (filters.actionGroup &&
      filters.actionGroup === filters.excludeActionGroup) ||
    (filters.actorRole && filters.actorRole === filters.excludeActorRole) ||
    (filters.action &&
      filters.excludeActionGroup &&
      filters.action.startsWith(`${filters.excludeActionGroup}.`)) ||
    (filters.excludeAction &&
      filters.actionGroup &&
      filters.excludeAction.startsWith(`${filters.actionGroup}.`)) ||
    (filters.hasTarget === "no" && filters.target.trim()) ||
    (filters.hasDetail === "no" && filters.detail.trim()) ||
    (filters.scope === "local" &&
      filters.actorRole &&
      filters.actorRole !== "local") ||
    (filters.scope === "workspace" && filters.actorRole === "local") ||
    (filters.scope && filters.scope === filters.excludeScope) ||
    (filters.createdYear &&
      filters.createdYear === filters.excludeCreatedYear) ||
    (filters.actor.trim() &&
      filters.actor.trim().toLowerCase() ===
        filters.excludeActor.trim().toLowerCase()) ||
    (filters.target.trim() &&
      filters.target.trim().toLowerCase() ===
        filters.excludeTarget.trim().toLowerCase()) ||
    (filters.detail.trim() &&
      filters.detail.trim().toLowerCase() ===
        filters.excludeDetail.trim().toLowerCase()) ||
    (filters.hasTarget === "no" && Number(filters.minTargetLength) > 0) ||
    (filters.hasTarget === "yes" && filters.maxTargetLength === "0") ||
    (filters.hasDetail === "no" && Number(filters.minDetailLength) > 0) ||
    (filters.hasDetail === "yes" && filters.maxDetailLength === "0") ||
    (filters.minTargetLength !== "" &&
      filters.maxTargetLength !== "" &&
      Number(filters.minTargetLength) > Number(filters.maxTargetLength)) ||
    (filters.minDetailLength !== "" &&
      filters.maxDetailLength !== "" &&
      Number(filters.minDetailLength) > Number(filters.maxDetailLength)) ||
    // 📋 複合区分／記録月／曜日とその除外の重なり、複合区分と
    // 記録範囲・対象／補足の有無の矛盾は送信前に知らせる。
    (filters.recordKind &&
      filters.recordKind === filters.excludeRecordKind) ||
    (filters.createdMonth &&
      filters.createdMonth === filters.excludeCreatedMonth) ||
    (filters.createdWeekday &&
      filters.createdWeekday === filters.excludeCreatedWeekday) ||
    (filters.recordKind &&
      filters.scope &&
      !filters.recordKind.startsWith(`${filters.scope}-`)) ||
    (filters.recordKind &&
      filters.excludeScope &&
      filters.recordKind.startsWith(`${filters.excludeScope}-`)) ||
    (filters.recordKind.endsWith("-complete") &&
      (filters.hasTarget === "no" || filters.hasDetail === "no")) ||
    (filters.recordKind.endsWith("-bare") &&
      (filters.hasTarget === "yes" ||
        filters.hasDetail === "yes" ||
        filters.target.trim() ||
        filters.detail.trim())) ||
    (filters.recordKind.endsWith("-partial") &&
      ((filters.hasTarget === "yes" && filters.hasDetail === "yes") ||
        (filters.hasTarget === "no" && filters.hasDetail === "no"))) ||
    // 👤 操作者の有無と操作者条件・名前文字数の矛盾も知らせる。
    (filters.hasActor === "no" &&
      (filters.actor.trim() ||
        (filters.actorRole && filters.actorRole !== "local") ||
        Number(filters.minActorNameLength) > 0)) ||
    (filters.hasActor === "yes" &&
      (filters.actorRole === "local" ||
        filters.maxActorNameLength === "0")) ||
    (filters.minActorNameLength !== "" &&
      filters.maxActorNameLength !== "" &&
      Number(filters.minActorNameLength) >
        Number(filters.maxActorNameLength)) ||
    // 📋 操作者区分／記録年月／記録日とその除外の重なり、操作者区分と
    // ロール・対象／補足の有無・複合区分・操作者の有無、記録年月と
    // 記録年・記録月の矛盾、逆転した文字数範囲も知らせる。
    (filters.category && filters.category === filters.excludeCategory) ||
    (filters.createdYearMonth &&
      filters.createdYearMonth === filters.excludeCreatedYearMonth) ||
    (filters.createdDay &&
      filters.createdDay === filters.excludeCreatedDay) ||
    auditCategoryConflict(filters) ||
    (filters.createdYearMonth &&
      ((filters.createdYear &&
        filters.createdYearMonth.slice(0, 4) !== filters.createdYear) ||
        (filters.excludeCreatedYear &&
          filters.createdYearMonth.slice(0, 4) ===
            filters.excludeCreatedYear) ||
        (filters.createdMonth &&
          Number(filters.createdYearMonth.slice(5)) !==
            Number(filters.createdMonth)) ||
        (filters.excludeCreatedMonth &&
          Number(filters.createdYearMonth.slice(5)) ===
            Number(filters.excludeCreatedMonth)))) ||
    (filters.hasActor === "no" && Number(filters.minActorIdLength) > 0) ||
    (filters.hasActor === "yes" && filters.maxActorIdLength === "0") ||
    (filters.minIdLength !== "" &&
      filters.maxIdLength !== "" &&
      Number(filters.minIdLength) > Number(filters.maxIdLength)) ||
    (filters.minActorIdLength !== "" &&
      filters.maxActorIdLength !== "" &&
      Number(filters.minActorIdLength) >
        Number(filters.maxActorIdLength)) ||
    (filters.minActionLength !== "" &&
      filters.maxActionLength !== "" &&
      Number(filters.minActionLength) > Number(filters.maxActionLength)) ||
    (filters.action &&
      ((filters.minActionLength !== "" &&
        Number(filters.minActionLength) > [...filters.action].length) ||
        (filters.maxActionLength !== "" &&
          Number(filters.maxActionLength) < [...filters.action].length))) ||
    // 📋 詳細区分／記録時とその除外の重なり、詳細区分と記録範囲・
    // ロール・複合区分・操作者区分・対象／補足の有無・操作者の有無、
    // 合計・最長と個別の文字数範囲の矛盾も知らせる。
    (filters.detailCategory &&
      filters.detailCategory === filters.excludeDetailCategory) ||
    (filters.createdHour &&
      filters.createdHour === filters.excludeCreatedHour) ||
    auditDetailCategoryConflict(filters) ||
    auditTotalLongestConflict(filters);
  return conflict ? "conflict" : null;
}

// 📤 既存 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function auditLogParams(
  filters: AuditLogFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.match) params.set("match", filters.match);
  if (filters.actionGroup) params.set("actionGroup", filters.actionGroup);
  if (filters.excludeActionGroup)
    params.set("excludeActionGroup", filters.excludeActionGroup);
  if (filters.action) params.set("action", filters.action);
  if (filters.excludeAction) params.set("excludeAction", filters.excludeAction);
  if (filters.actor.trim()) params.set("actor", filters.actor.trim());
  if (filters.excludeActor.trim())
    params.set("excludeActor", filters.excludeActor.trim());
  if (filters.actorRole) params.set("actorRole", filters.actorRole);
  if (filters.excludeActorRole)
    params.set("excludeActorRole", filters.excludeActorRole);
  if (filters.scope) params.set("scope", filters.scope);
  if (filters.excludeScope) params.set("excludeScope", filters.excludeScope);
  if (filters.createdYear) params.set("createdYear", filters.createdYear);
  if (filters.excludeCreatedYear)
    params.set("excludeCreatedYear", filters.excludeCreatedYear);
  if (filters.recordKind) params.set("recordKind", filters.recordKind);
  if (filters.excludeRecordKind)
    params.set("excludeRecordKind", filters.excludeRecordKind);
  if (filters.createdMonth) params.set("createdMonth", filters.createdMonth);
  if (filters.excludeCreatedMonth)
    params.set("excludeCreatedMonth", filters.excludeCreatedMonth);
  if (filters.createdWeekday)
    params.set("createdWeekday", filters.createdWeekday);
  if (filters.excludeCreatedWeekday)
    params.set("excludeCreatedWeekday", filters.excludeCreatedWeekday);
  if (filters.hasActor) params.set("hasActor", filters.hasActor);
  if (filters.minActorNameLength !== "")
    params.set("minActorNameLength", filters.minActorNameLength);
  if (filters.maxActorNameLength !== "")
    params.set("maxActorNameLength", filters.maxActorNameLength);
  if (filters.category) params.set("category", filters.category);
  if (filters.excludeCategory)
    params.set("excludeCategory", filters.excludeCategory);
  if (filters.createdYearMonth)
    params.set("createdYearMonth", filters.createdYearMonth);
  if (filters.excludeCreatedYearMonth)
    params.set("excludeCreatedYearMonth", filters.excludeCreatedYearMonth);
  if (filters.createdDay) params.set("createdDay", filters.createdDay);
  if (filters.excludeCreatedDay)
    params.set("excludeCreatedDay", filters.excludeCreatedDay);
  if (filters.minIdLength !== "")
    params.set("minIdLength", filters.minIdLength);
  if (filters.maxIdLength !== "")
    params.set("maxIdLength", filters.maxIdLength);
  if (filters.minActorIdLength !== "")
    params.set("minActorIdLength", filters.minActorIdLength);
  if (filters.maxActorIdLength !== "")
    params.set("maxActorIdLength", filters.maxActorIdLength);
  if (filters.minActionLength !== "")
    params.set("minActionLength", filters.minActionLength);
  if (filters.maxActionLength !== "")
    params.set("maxActionLength", filters.maxActionLength);
  if (filters.detailCategory)
    params.set("detailCategory", filters.detailCategory);
  if (filters.excludeDetailCategory)
    params.set("excludeDetailCategory", filters.excludeDetailCategory);
  if (filters.createdHour) params.set("createdHour", filters.createdHour);
  if (filters.excludeCreatedHour)
    params.set("excludeCreatedHour", filters.excludeCreatedHour);
  if (filters.minTotalLength !== "")
    params.set("minTotalLength", filters.minTotalLength);
  if (filters.maxTotalLength !== "")
    params.set("maxTotalLength", filters.maxTotalLength);
  if (filters.minLongestLength !== "")
    params.set("minLongestLength", filters.minLongestLength);
  if (filters.maxLongestLength !== "")
    params.set("maxLongestLength", filters.maxLongestLength);
  if (filters.target.trim()) params.set("target", filters.target.trim());
  if (filters.excludeTarget.trim())
    params.set("excludeTarget", filters.excludeTarget.trim());
  if (filters.detail.trim()) params.set("detail", filters.detail.trim());
  if (filters.excludeDetail.trim())
    params.set("excludeDetail", filters.excludeDetail.trim());
  if (filters.minTargetLength !== "")
    params.set("minTargetLength", filters.minTargetLength);
  if (filters.maxTargetLength !== "")
    params.set("maxTargetLength", filters.maxTargetLength);
  if (filters.minDetailLength !== "")
    params.set("minDetailLength", filters.minDetailLength);
  if (filters.maxDetailLength !== "")
    params.set("maxDetailLength", filters.maxDetailLength);
  if (filters.hasTarget) params.set("hasTarget", filters.hasTarget);
  if (filters.hasDetail) params.set("hasDetail", filters.hasDetail);
  // 🔀 操作・操作者順は sort、新旧順は従来の order へ振り分ける。
  if (filters.order === "oldest") params.set("order", filters.order);
  else if (filters.order !== "newest") params.set("sort", filters.order);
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
