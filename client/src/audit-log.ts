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
      Number(filters.minDetailLength) > Number(filters.maxDetailLength));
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
