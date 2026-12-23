// 📋 監査ログの絞り込み条件
// 画面の入力を既存の監査ログ API のクエリへ変換するだけにし、
// 絞り込み・認可・検証の正本はサーバー側に置く。API 契約は変えない。

export interface AuditLogFilters {
  query: string;
  actionGroup: string;
  action: string;
  actor: string;
  actorRole: string;
  target: string;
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
  actionGroup: "",
  action: "",
  actor: "",
  actorRole: "",
  target: "",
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
    filters.actionGroup,
    filters.action,
    filters.actor.trim(),
    filters.actorRole,
    filters.target.trim(),
    filters.order === "newest" ? "" : filters.order,
    filters.from || filters.to,
  ].filter(Boolean).length;
}

// ⚠️ サーバーへ送る前に分かる逆転だけを知らせる。
// 値そのものの正しさはサーバー側の検証が正本。
export function auditLogFilterError(
  filters: AuditLogFilters,
): "period" | null {
  return filters.from && filters.to && filters.from > filters.to
    ? "period"
    : null;
}

// 📤 既存 API のクエリへ変換する。空欄と既定の並び順は送らない。
export function auditLogParams(
  filters: AuditLogFilters,
  page?: { limit: number; offset: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query.trim()) params.set("q", filters.query.trim());
  if (filters.actionGroup) params.set("actionGroup", filters.actionGroup);
  if (filters.action) params.set("action", filters.action);
  if (filters.actor.trim()) params.set("actor", filters.actor.trim());
  if (filters.actorRole) params.set("actorRole", filters.actorRole);
  if (filters.target.trim()) params.set("target", filters.target.trim());
  if (filters.order !== "newest") params.set("order", filters.order);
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
