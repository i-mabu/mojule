// ✅ リクエスト入力のスキーマ（監査ログの絞り込み）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。

import { z } from "zod";
import { isoDateTime } from "./common";
import { fromBeforeTo } from "./run";

// 📋 監査ログの閲覧条件。操作種別は server/audit.ts の一覧と一致させる。
const auditActionSchema = z.enum([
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
]);
const auditActionGroupSchema = z.enum([
  "member",
  "api_key",
  "trigger",
  "schedule",
  "backup",
  "recipe",
  "session",
  "auth",
]);
const auditActorRoleSchema = z.enum([
  "owner",
  "editor",
  "viewer",
  "local",
]);
const auditCategorySchema = z.enum([
  "owner-complete",
  "owner-partial",
  "owner-bare",
  "editor-complete",
  "editor-partial",
  "editor-bare",
  "viewer-complete",
  "viewer-partial",
  "viewer-bare",
  "local-complete",
  "local-partial",
  "local-bare",
]);
const auditRecordKindSchema = z.enum([
  "workspace-complete",
  "workspace-partial",
  "workspace-bare",
  "local-complete",
  "local-partial",
  "local-bare",
]);
const auditDetailCategorySchema = z.enum([
  "workspace-owner-complete",
  "workspace-owner-partial",
  "workspace-owner-bare",
  "workspace-editor-complete",
  "workspace-editor-partial",
  "workspace-editor-bare",
  "workspace-viewer-complete",
  "workspace-viewer-partial",
  "workspace-viewer-bare",
  "workspace-local-complete",
  "workspace-local-partial",
  "workspace-local-bare",
  "local-owner-complete",
  "local-owner-partial",
  "local-owner-bare",
  "local-editor-complete",
  "local-editor-partial",
  "local-editor-bare",
  "local-viewer-complete",
  "local-viewer-partial",
  "local-viewer-bare",
  "local-local-complete",
  "local-local-partial",
  "local-local-bare"
]);
// 📋 拡張区分（記録範囲×ロール×対象・補足の有無の組み合わせ）。
const auditExtendedCategorySchema = z.enum([
  "workspace-owner-complete",
  "workspace-owner-target-only",
  "workspace-owner-detail-only",
  "workspace-owner-bare",
  "workspace-editor-complete",
  "workspace-editor-target-only",
  "workspace-editor-detail-only",
  "workspace-editor-bare",
  "workspace-viewer-complete",
  "workspace-viewer-target-only",
  "workspace-viewer-detail-only",
  "workspace-viewer-bare",
  "workspace-local-complete",
  "workspace-local-target-only",
  "workspace-local-detail-only",
  "workspace-local-bare",
  "local-owner-complete",
  "local-owner-target-only",
  "local-owner-detail-only",
  "local-owner-bare",
  "local-editor-complete",
  "local-editor-target-only",
  "local-editor-detail-only",
  "local-editor-bare",
  "local-viewer-complete",
  "local-viewer-target-only",
  "local-viewer-detail-only",
  "local-viewer-bare",
  "local-local-complete",
  "local-local-target-only",
  "local-local-detail-only",
  "local-local-bare"
]);
// 📋 全区分（拡張区分×操作者名の空白の有無の組み合わせ）。
const auditFullCategorySchema = z.enum([
  "workspace-owner-complete-spaced",
  "workspace-owner-complete-compact",
  "workspace-owner-target-only-spaced",
  "workspace-owner-target-only-compact",
  "workspace-owner-detail-only-spaced",
  "workspace-owner-detail-only-compact",
  "workspace-owner-bare-spaced",
  "workspace-owner-bare-compact",
  "workspace-editor-complete-spaced",
  "workspace-editor-complete-compact",
  "workspace-editor-target-only-spaced",
  "workspace-editor-target-only-compact",
  "workspace-editor-detail-only-spaced",
  "workspace-editor-detail-only-compact",
  "workspace-editor-bare-spaced",
  "workspace-editor-bare-compact",
  "workspace-viewer-complete-spaced",
  "workspace-viewer-complete-compact",
  "workspace-viewer-target-only-spaced",
  "workspace-viewer-target-only-compact",
  "workspace-viewer-detail-only-spaced",
  "workspace-viewer-detail-only-compact",
  "workspace-viewer-bare-spaced",
  "workspace-viewer-bare-compact",
  "workspace-local-complete-spaced",
  "workspace-local-complete-compact",
  "workspace-local-target-only-spaced",
  "workspace-local-target-only-compact",
  "workspace-local-detail-only-spaced",
  "workspace-local-detail-only-compact",
  "workspace-local-bare-spaced",
  "workspace-local-bare-compact",
  "local-owner-complete-spaced",
  "local-owner-complete-compact",
  "local-owner-target-only-spaced",
  "local-owner-target-only-compact",
  "local-owner-detail-only-spaced",
  "local-owner-detail-only-compact",
  "local-owner-bare-spaced",
  "local-owner-bare-compact",
  "local-editor-complete-spaced",
  "local-editor-complete-compact",
  "local-editor-target-only-spaced",
  "local-editor-target-only-compact",
  "local-editor-detail-only-spaced",
  "local-editor-detail-only-compact",
  "local-editor-bare-spaced",
  "local-editor-bare-compact",
  "local-viewer-complete-spaced",
  "local-viewer-complete-compact",
  "local-viewer-target-only-spaced",
  "local-viewer-target-only-compact",
  "local-viewer-detail-only-spaced",
  "local-viewer-detail-only-compact",
  "local-viewer-bare-spaced",
  "local-viewer-bare-compact",
  "local-local-complete-spaced",
  "local-local-complete-compact",
  "local-local-target-only-spaced",
  "local-local-target-only-compact",
  "local-local-detail-only-spaced",
  "local-local-detail-only-compact",
  "local-local-bare-spaced",
  "local-local-bare-compact"
]);
// 📋 完全区分（全区分×補足の空白の有無の組み合わせ、補足なしは空白なし）。
const auditCompleteCategorySchema = z.enum([
  "workspace-owner-complete-spaced-detail-spaced",
  "workspace-owner-complete-spaced-detail-compact",
  "workspace-owner-complete-compact-detail-spaced",
  "workspace-owner-complete-compact-detail-compact",
  "workspace-owner-target-only-spaced-detail-spaced",
  "workspace-owner-target-only-spaced-detail-compact",
  "workspace-owner-target-only-compact-detail-spaced",
  "workspace-owner-target-only-compact-detail-compact",
  "workspace-owner-detail-only-spaced-detail-spaced",
  "workspace-owner-detail-only-spaced-detail-compact",
  "workspace-owner-detail-only-compact-detail-spaced",
  "workspace-owner-detail-only-compact-detail-compact",
  "workspace-owner-bare-spaced-detail-spaced",
  "workspace-owner-bare-spaced-detail-compact",
  "workspace-owner-bare-compact-detail-spaced",
  "workspace-owner-bare-compact-detail-compact",
  "workspace-editor-complete-spaced-detail-spaced",
  "workspace-editor-complete-spaced-detail-compact",
  "workspace-editor-complete-compact-detail-spaced",
  "workspace-editor-complete-compact-detail-compact",
  "workspace-editor-target-only-spaced-detail-spaced",
  "workspace-editor-target-only-spaced-detail-compact",
  "workspace-editor-target-only-compact-detail-spaced",
  "workspace-editor-target-only-compact-detail-compact",
  "workspace-editor-detail-only-spaced-detail-spaced",
  "workspace-editor-detail-only-spaced-detail-compact",
  "workspace-editor-detail-only-compact-detail-spaced",
  "workspace-editor-detail-only-compact-detail-compact",
  "workspace-editor-bare-spaced-detail-spaced",
  "workspace-editor-bare-spaced-detail-compact",
  "workspace-editor-bare-compact-detail-spaced",
  "workspace-editor-bare-compact-detail-compact",
  "workspace-viewer-complete-spaced-detail-spaced",
  "workspace-viewer-complete-spaced-detail-compact",
  "workspace-viewer-complete-compact-detail-spaced",
  "workspace-viewer-complete-compact-detail-compact",
  "workspace-viewer-target-only-spaced-detail-spaced",
  "workspace-viewer-target-only-spaced-detail-compact",
  "workspace-viewer-target-only-compact-detail-spaced",
  "workspace-viewer-target-only-compact-detail-compact",
  "workspace-viewer-detail-only-spaced-detail-spaced",
  "workspace-viewer-detail-only-spaced-detail-compact",
  "workspace-viewer-detail-only-compact-detail-spaced",
  "workspace-viewer-detail-only-compact-detail-compact",
  "workspace-viewer-bare-spaced-detail-spaced",
  "workspace-viewer-bare-spaced-detail-compact",
  "workspace-viewer-bare-compact-detail-spaced",
  "workspace-viewer-bare-compact-detail-compact",
  "workspace-local-complete-spaced-detail-spaced",
  "workspace-local-complete-spaced-detail-compact",
  "workspace-local-complete-compact-detail-spaced",
  "workspace-local-complete-compact-detail-compact",
  "workspace-local-target-only-spaced-detail-spaced",
  "workspace-local-target-only-spaced-detail-compact",
  "workspace-local-target-only-compact-detail-spaced",
  "workspace-local-target-only-compact-detail-compact",
  "workspace-local-detail-only-spaced-detail-spaced",
  "workspace-local-detail-only-spaced-detail-compact",
  "workspace-local-detail-only-compact-detail-spaced",
  "workspace-local-detail-only-compact-detail-compact",
  "workspace-local-bare-spaced-detail-spaced",
  "workspace-local-bare-spaced-detail-compact",
  "workspace-local-bare-compact-detail-spaced",
  "workspace-local-bare-compact-detail-compact",
  "local-owner-complete-spaced-detail-spaced",
  "local-owner-complete-spaced-detail-compact",
  "local-owner-complete-compact-detail-spaced",
  "local-owner-complete-compact-detail-compact",
  "local-owner-target-only-spaced-detail-spaced",
  "local-owner-target-only-spaced-detail-compact",
  "local-owner-target-only-compact-detail-spaced",
  "local-owner-target-only-compact-detail-compact",
  "local-owner-detail-only-spaced-detail-spaced",
  "local-owner-detail-only-spaced-detail-compact",
  "local-owner-detail-only-compact-detail-spaced",
  "local-owner-detail-only-compact-detail-compact",
  "local-owner-bare-spaced-detail-spaced",
  "local-owner-bare-spaced-detail-compact",
  "local-owner-bare-compact-detail-spaced",
  "local-owner-bare-compact-detail-compact",
  "local-editor-complete-spaced-detail-spaced",
  "local-editor-complete-spaced-detail-compact",
  "local-editor-complete-compact-detail-spaced",
  "local-editor-complete-compact-detail-compact",
  "local-editor-target-only-spaced-detail-spaced",
  "local-editor-target-only-spaced-detail-compact",
  "local-editor-target-only-compact-detail-spaced",
  "local-editor-target-only-compact-detail-compact",
  "local-editor-detail-only-spaced-detail-spaced",
  "local-editor-detail-only-spaced-detail-compact",
  "local-editor-detail-only-compact-detail-spaced",
  "local-editor-detail-only-compact-detail-compact",
  "local-editor-bare-spaced-detail-spaced",
  "local-editor-bare-spaced-detail-compact",
  "local-editor-bare-compact-detail-spaced",
  "local-editor-bare-compact-detail-compact",
  "local-viewer-complete-spaced-detail-spaced",
  "local-viewer-complete-spaced-detail-compact",
  "local-viewer-complete-compact-detail-spaced",
  "local-viewer-complete-compact-detail-compact",
  "local-viewer-target-only-spaced-detail-spaced",
  "local-viewer-target-only-spaced-detail-compact",
  "local-viewer-target-only-compact-detail-spaced",
  "local-viewer-target-only-compact-detail-compact",
  "local-viewer-detail-only-spaced-detail-spaced",
  "local-viewer-detail-only-spaced-detail-compact",
  "local-viewer-detail-only-compact-detail-spaced",
  "local-viewer-detail-only-compact-detail-compact",
  "local-viewer-bare-spaced-detail-spaced",
  "local-viewer-bare-spaced-detail-compact",
  "local-viewer-bare-compact-detail-spaced",
  "local-viewer-bare-compact-detail-compact",
  "local-local-complete-spaced-detail-spaced",
  "local-local-complete-spaced-detail-compact",
  "local-local-complete-compact-detail-spaced",
  "local-local-complete-compact-detail-compact",
  "local-local-target-only-spaced-detail-spaced",
  "local-local-target-only-spaced-detail-compact",
  "local-local-target-only-compact-detail-spaced",
  "local-local-target-only-compact-detail-compact",
  "local-local-detail-only-spaced-detail-spaced",
  "local-local-detail-only-spaced-detail-compact",
  "local-local-detail-only-compact-detail-spaced",
  "local-local-detail-only-compact-detail-compact",
  "local-local-bare-spaced-detail-spaced",
  "local-local-bare-spaced-detail-compact",
  "local-local-bare-compact-detail-spaced",
  "local-local-bare-compact-detail-compact",
]);
// 📋 操作者区分（ロール×対象・補足のそろい具合）と他の条件が矛盾しないかを見る。
function auditCategoryAgrees(
  category: string | undefined,
  query: {
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
  },
): boolean {
  if (!category) return true;
  const role = category.slice(0, category.lastIndexOf("-"));
  const completeness = category.slice(category.lastIndexOf("-") + 1);
  if (query.actorRole && query.actorRole !== role) return false;
  if (query.excludeActorRole === role) return false;
  if (
    query.recordKind &&
    !query.recordKind.endsWith(`-${completeness}`)
  )
    return false;
  if (
    completeness === "complete" &&
    (query.hasTarget === "no" || query.hasDetail === "no")
  )
    return false;
  if (
    completeness === "bare" &&
    (query.hasTarget === "yes" ||
      query.hasDetail === "yes" ||
      query.target ||
      query.detail)
  )
    return false;
  if (
    completeness === "partial" &&
    ((query.hasTarget === "yes" && query.hasDetail === "yes") ||
      (query.hasTarget === "no" && query.hasDetail === "no"))
  )
    return false;
  if (role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}
// 📋 詳細区分（記録範囲×ロール×対象・補足のそろい具合）と
// 他の条件が矛盾しないかを見る。
function auditDetailCategoryAgrees(
  detailCategory: string | undefined,
  query: {
    scope?: string;
    excludeScope?: string;
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    excludeRecordKind?: string;
    category?: string;
    excludeCategory?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
  },
): boolean {
  if (!detailCategory) return true;
  const [scope, role, completeness] = detailCategory.split("-");
  if (query.scope && query.scope !== scope) return false;
  if (query.excludeScope === scope) return false;
  if (query.actorRole && query.actorRole !== role) return false;
  if (query.excludeActorRole === role) return false;
  if (
    query.recordKind &&
    query.recordKind !== `${scope}-${completeness}`
  )
    return false;
  if (query.excludeRecordKind === `${scope}-${completeness}`) return false;
  if (query.category && query.category !== `${role}-${completeness}`)
    return false;
  if (query.excludeCategory === `${role}-${completeness}`) return false;
  if (
    completeness === "complete" &&
    (query.hasTarget === "no" || query.hasDetail === "no")
  )
    return false;
  if (
    completeness === "bare" &&
    (query.hasTarget === "yes" ||
      query.hasDetail === "yes" ||
      query.target ||
      query.detail)
  )
    return false;
  if (
    completeness === "partial" &&
    ((query.hasTarget === "yes" && query.hasDetail === "yes") ||
      (query.hasTarget === "no" && query.hasDetail === "no"))
  )
    return false;
  if (role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}

// 📋 拡張区分の部品（記録範囲・ロール・対象／補足の有無）を取り出す。
function auditExtendedParts(extendedCategory: string) {
  const [scope, role, ...rest] = extendedCategory.split("-");
  const kind = rest.join("-");
  return {
    scope,
    role,
    kind,
    completeness:
      kind === "complete" ? "complete" : kind === "bare" ? "bare" : "partial",
    hasTarget: kind === "complete" || kind === "target-only",
    hasDetail: kind === "complete" || kind === "detail-only",
  };
}
// 📋 拡張区分と他の条件が矛盾しないかを見る。
function auditExtendedCategoryAgrees(
  extendedCategory: string | undefined,
  query: {
    scope?: string;
    excludeScope?: string;
    actorRole?: string;
    excludeActorRole?: string;
    recordKind?: string;
    excludeRecordKind?: string;
    category?: string;
    excludeCategory?: string;
    detailCategory?: string;
    excludeDetailCategory?: string;
    hasTarget?: string;
    hasDetail?: string;
    target?: string;
    detail?: string;
    minTargetLength?: number;
    maxTargetLength?: number;
    minDetailLength?: number;
    maxDetailLength?: number;
    hasActor?: string;
    actor?: string;
    actorId?: string;
    minActorNameLength?: number;
    maxActorNameLength?: number;
    minActorIdLength?: number;
    maxActorIdLength?: number;
    minShortestLength?: number;
  },
): boolean {
  if (!extendedCategory) return true;
  const parts = auditExtendedParts(extendedCategory);
  if (query.scope && query.scope !== parts.scope) return false;
  if (query.excludeScope === parts.scope) return false;
  if (query.actorRole && query.actorRole !== parts.role) return false;
  if (query.excludeActorRole === parts.role) return false;
  if (
    query.recordKind &&
    query.recordKind !== `${parts.scope}-${parts.completeness}`
  )
    return false;
  if (query.excludeRecordKind === `${parts.scope}-${parts.completeness}`)
    return false;
  if (query.category && query.category !== `${parts.role}-${parts.completeness}`)
    return false;
  if (query.excludeCategory === `${parts.role}-${parts.completeness}`)
    return false;
  const detailCategory = `${parts.scope}-${parts.role}-${parts.completeness}`;
  if (query.detailCategory && query.detailCategory !== detailCategory)
    return false;
  if (query.excludeDetailCategory === detailCategory) return false;
  if (parts.hasTarget) {
    if (query.hasTarget === "no" || query.maxTargetLength === 0) return false;
  } else if (
    query.hasTarget === "yes" ||
    query.target ||
    (query.minTargetLength ?? 0) > 0
  )
    return false;
  if (parts.hasDetail) {
    if (query.hasDetail === "no" || query.maxDetailLength === 0) return false;
  } else if (
    query.hasDetail === "yes" ||
    query.detail ||
    (query.minDetailLength ?? 0) > 0
  )
    return false;
  if (parts.role === "local") {
    if (
      query.hasActor === "yes" ||
      query.actor ||
      query.actorId ||
      (query.minActorNameLength ?? 0) > 0 ||
      (query.minActorIdLength ?? 0) > 0 ||
      (query.minShortestLength ?? 0) > 0
    )
      return false;
  } else if (
    query.hasActor === "no" ||
    query.maxActorNameLength === 0 ||
    query.maxActorIdLength === 0
  )
    return false;
  return true;
}
// 📋 除外拡張区分が他の条件で固定されてしまうかを見る。
function auditExcludeExtendedFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  excludeExtendedCategory?: string;
}): boolean {
  if (!query.excludeExtendedCategory) return false;
  const parts = auditExtendedParts(query.excludeExtendedCategory);
  const scopeFixed =
    query.scope ??
    query.recordKind?.split("-")[0] ??
    query.detailCategory?.split("-")[0];
  const roleFixed =
    query.actorRole ??
    (query.category
      ? query.category.slice(0, query.category.lastIndexOf("-"))
      : undefined) ??
    query.detailCategory?.split("-")[1] ??
    (query.hasActor === "no" ? "local" : undefined);
  const targetFixed =
    query.hasTarget === "yes" || query.target || (query.minTargetLength ?? 0) > 0
      ? true
      : query.hasTarget === "no" || query.maxTargetLength === 0
        ? false
        : undefined;
  const detailFixed =
    query.hasDetail === "yes" || query.detail || (query.minDetailLength ?? 0) > 0
      ? true
      : query.hasDetail === "no" || query.maxDetailLength === 0
        ? false
        : undefined;
  return (
    scopeFixed === parts.scope &&
    roleFixed === parts.role &&
    targetFixed === parts.hasTarget &&
    detailFixed === parts.hasDetail
  );
}
// 🔢 合計・最長・最短項目と個別文字数範囲の矛盾も 400 にする。
function auditTotalLongestAgrees(query: {
  minIdLength?: number;
  maxIdLength?: number;
  minActorIdLength?: number;
  maxActorIdLength?: number;
  minActionLength?: number;
  maxActionLength?: number;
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
  minActorNameWords?: number;
  maxActorNameWords?: number;
  minDetailWords?: number;
  maxDetailWords?: number;
  minActorNameLength?: number;
  maxActorNameLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  hasDetail?: string;
  detail?: string;
  actorRole?: string;
  action?: string;
  actorId?: string;
}): boolean {
  const mins = [
    query.minIdLength,
    query.minActorIdLength,
    query.minActionLength,
  ];
  const maxes = [
    query.maxIdLength,
    query.maxActorIdLength,
    query.maxActionLength,
  ];
  const sumMins = mins.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  return (
    (query.minTotalLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minTotalLength <= query.maxTotalLength) &&
    (query.minLongestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minLongestLength <= query.maxLongestLength) &&
    (query.maxTotalLength === undefined ||
      sumMins <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minTotalLength <=
        maxes.reduce<number>((sum, value) => sum + (value ?? 0), 0)) &&
    (query.maxLongestLength === undefined ||
      mins.every(
        (value) => value === undefined || value <= query.maxLongestLength!,
      )) &&
    (query.minLongestLength === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLongestLength <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minLongestLength <= query.maxTotalLength) &&
    (query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <= query.maxLongestLength * 3) &&
    // 🔢 最短項目は個別・合計・最長とも矛盾させない。
    (query.minShortestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.minShortestLength <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      maxes.every(
        (value) => value === undefined || value >= query.minShortestLength!,
      )) &&
    (query.maxShortestLength === undefined ||
      !mins.every((value) => value !== undefined) ||
      Math.min(...mins.map((v) => v ?? 0)) <= query.maxShortestLength) &&
    (query.minShortestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength * 3 <= query.maxTotalLength) &&
    (query.minShortestLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength <= query.maxLongestLength) &&
    ((query.minShortestLength ?? 0) === 0 ||
      (query.hasActor !== "no" && query.actorRole !== "local")) &&
    (!query.action ||
      query.minShortestLength === undefined ||
      query.minShortestLength <= [...query.action].length) &&
    (!query.actorId ||
      query.minShortestLength === undefined ||
      query.minShortestLength <= [...query.actorId].length) &&
    // 🔢 文字数差（最長−最短）と個別・合計・最長・最短の矛盾。
    (query.minLengthSpread === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLengthSpread <= query.maxLengthSpread) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minLengthSpread <= query.maxLongestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minLengthSpread <= query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      !maxes.every((value) => value !== undefined) ||
      query.minLengthSpread <= Math.max(...maxes.map((v) => v ?? 0))) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread <=
        query.maxLongestLength - query.minShortestLength) &&
    (query.minLengthSpread === undefined ||
      query.maxTotalLength === undefined ||
      query.minShortestLength === undefined ||
      query.minLengthSpread + query.minShortestLength * 3 <=
        query.maxTotalLength) &&
    (query.minLengthSpread === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength === undefined ||
      query.minLengthSpread + query.minTotalLength <=
        query.maxLongestLength * 3) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread >=
        query.minLongestLength - query.maxShortestLength) &&
    (query.maxLengthSpread === undefined ||
      mins.every(
        (min, index) =>
          min === undefined ||
          maxes.every(
            (max, other) =>
              index === other ||
              max === undefined ||
              min - max <= query.maxLengthSpread!,
          ),
      )) &&
    (query.maxLengthSpread === undefined ||
      query.minTotalLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread * 2 + query.maxShortestLength * 3 >=
        query.minTotalLength) &&
    (query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxTotalLength === undefined ||
      query.maxLengthSpread * 2 + query.maxTotalLength >=
        query.minLongestLength * 3) &&
    // 🔢 中央値項目（真ん中の文字数）と個別・合計・最長・最短・文字数差の矛盾。
    (query.minMedianLength === undefined ||
      query.maxMedianLength === undefined ||
      query.minMedianLength <= query.maxMedianLength) &&
    (query.minMedianLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minMedianLength <= query.maxLongestLength) &&
    (query.maxMedianLength === undefined ||
      query.minShortestLength === undefined ||
      query.maxMedianLength >= query.minShortestLength) &&
    (query.minMedianLength === undefined ||
      query.maxTotalLength === undefined ||
      query.minMedianLength * 2 <= query.maxTotalLength) &&
    (query.maxMedianLength === undefined ||
      query.minTotalLength === undefined ||
      query.maxLongestLength === undefined ||
      query.minTotalLength <=
        query.maxMedianLength * 2 + query.maxLongestLength) &&
    (query.minMedianLength === undefined ||
      maxes.filter(
        (value) => value !== undefined && value < query.minMedianLength!,
      ).length < 2) &&
    (query.maxMedianLength === undefined ||
      mins.filter(
        (value) => value !== undefined && value > query.maxMedianLength!,
      ).length < 2) &&
    (query.maxLengthSpread === undefined ||
      query.minMedianLength === undefined ||
      query.maxShortestLength === undefined ||
      query.maxLengthSpread >=
        query.minMedianLength - query.maxShortestLength) &&
    (query.maxMedianLength === undefined ||
      query.maxLengthSpread === undefined ||
      query.minLongestLength === undefined ||
      query.maxMedianLength + query.maxLengthSpread >=
        query.minLongestLength) &&
    // 🔤 操作者名・補足の単語数と文字数・有無の矛盾。
    (query.minActorNameWords === undefined ||
      query.maxActorNameWords === undefined ||
      query.minActorNameWords <= query.maxActorNameWords) &&
    (query.minDetailWords === undefined ||
      query.maxDetailWords === undefined ||
      query.minDetailWords <= query.maxDetailWords) &&
    ((query.minActorNameWords ?? 0) === 0 ||
      (query.hasActor !== "no" &&
        query.actorRole !== "local" &&
        (query.maxActorNameLength === undefined ||
          query.maxActorNameLength >= 2 * query.minActorNameWords! - 1))) &&
    !(query.maxActorNameWords === 0 && (query.minActorNameLength ?? 0) > 0) &&
    ((query.minDetailWords ?? 0) === 0 ||
      (query.hasDetail !== "no" &&
        (query.maxDetailLength === undefined ||
          query.maxDetailLength >= 2 * query.minDetailWords! - 1))) &&
    !(query.maxDetailWords === 0 && (query.minDetailLength ?? 0) > 0) &&
    !(query.maxDetailWords === 0 && query.detail)
  );
}
// 📋 全区分と他の条件が矛盾しないかを見る。
function auditFullCategoryAgrees(
  fullCategory: string | undefined,
  query: Parameters<typeof auditExtendedCategoryAgrees>[1] & {
    extendedCategory?: string;
    excludeExtendedCategory?: string;
    maxActorNameLength?: number;
    minActorNameWords?: number;
    maxActorNameWords?: number;
  },
): boolean {
  if (!fullCategory) return true;
  const spaced = fullCategory.endsWith("-spaced");
  const extended = fullCategory.replace(/-(spaced|compact)$/, "");
  if (query.extendedCategory && query.extendedCategory !== extended)
    return false;
  if (query.excludeExtendedCategory === extended) return false;
  if (!auditExtendedCategoryAgrees(extended, query)) return false;
  // 👤 操作者なし（local）は空白なしに固定される。
  if (
    spaced &&
    (auditExtendedParts(extended).role === "local" ||
      query.hasActor === "no" ||
      query.maxActorNameLength === 0 ||
      (query.maxActorNameWords !== undefined &&
        query.maxActorNameWords <= 1))
  )
    return false;
  if (!spaced && (query.minActorNameWords ?? 0) >= 2) return false;
  return true;
}
// 📋 除外全区分が他の条件で固定されてしまうかを見る。
function auditExcludeFullFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  extendedCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  maxActorNameLength?: number;
  excludeFullCategory?: string;
}): boolean {
  if (!query.excludeFullCategory) return false;
  const spaced = query.excludeFullCategory.endsWith("-spaced");
  const extended = query.excludeFullCategory.replace(
    /-(spaced|compact)$/,
    "",
  );
  // 👤 空白の有無が固定されるのは操作者なしと分かる場合だけ。
  const compactFixed =
    query.hasActor === "no" ||
    query.actorRole === "local" ||
    query.maxActorNameLength === 0;
  if (spaced || !compactFixed) return false;
  if (query.extendedCategory) return query.extendedCategory === extended;
  return auditExcludeExtendedFixed({
    ...query,
    excludeExtendedCategory: extended,
  });
}
// 📋 完全区分と他の条件が矛盾しないかを見る。
function auditCompleteCategoryAgrees(
  completeCategory: string | undefined,
  query: Parameters<typeof auditFullCategoryAgrees>[1] & {
    fullCategory?: string;
    excludeFullCategory?: string;
    minDetailWords?: number;
    maxDetailWords?: number;
  },
): boolean {
  if (!completeCategory) return true;
  const detailSpaced = completeCategory.endsWith("-detail-spaced");
  const full = completeCategory.replace(/-detail-(spaced|compact)$/, "");
  if (query.fullCategory && query.fullCategory !== full) return false;
  if (query.excludeFullCategory === full) return false;
  if (!auditFullCategoryAgrees(full, query)) return false;
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足が無い区分は補足の空白なしに固定される。
  if (
    detailSpaced &&
    (!auditExtendedParts(extended).hasDetail ||
      query.hasDetail === "no" ||
      query.maxDetailLength === 0 ||
      (query.maxDetailWords !== undefined && query.maxDetailWords <= 1))
  )
    return false;
  if (!detailSpaced && (query.minDetailWords ?? 0) >= 2) return false;
  return true;
}
// 📋 除外完全区分が他の条件で固定されてしまうかを見る。
function auditExcludeCompleteFixed(query: {
  scope?: string;
  actorRole?: string;
  recordKind?: string;
  category?: string;
  detailCategory?: string;
  extendedCategory?: string;
  fullCategory?: string;
  hasTarget?: string;
  hasDetail?: string;
  target?: string;
  detail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasActor?: string;
  maxActorNameLength?: number;
  excludeCompleteCategory?: string;
}): boolean {
  if (!query.excludeCompleteCategory) return false;
  if (query.excludeCompleteCategory.endsWith("-detail-spaced")) return false;
  const full = query.excludeCompleteCategory.replace(/-detail-compact$/, "");
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足の空白なしが固定されるのは補足なしと分かる場合だけ。
  const detailCompactFixed =
    !auditExtendedParts(extended).hasDetail ||
    query.hasDetail === "no" ||
    query.maxDetailLength === 0;
  if (!detailCompactFixed) return false;
  if (query.fullCategory) return query.fullCategory === full;
  return auditExcludeFullFixed({ ...query, excludeFullCategory: full });
}
export const auditQuerySchema = z
  .object({
    // 🔎 複数語・引用句・除外語のキーワード。対象は match で選べる。
    q: z.string().trim().min(1).max(200).optional(),
    match: z
      .enum(["all", "action", "actor", "target", "detail", "id"])
      .optional(),
    actorId: z.string().trim().min(1).max(200).optional(),
    actor: z.string().trim().min(1).max(200).optional(),
    excludeActor: z.string().trim().min(1).max(200).optional(),
    actorRole: auditActorRoleSchema.optional(),
    excludeActorRole: auditActorRoleSchema.optional(),
    actionGroup: auditActionGroupSchema.optional(),
    excludeActionGroup: auditActionGroupSchema.optional(),
    // 🏠 ワークスペースの記録か、ローカル操作の記録か。
    scope: z.enum(["workspace", "local"]).optional(),
    excludeScope: z.enum(["workspace", "local"]).optional(),
    // 🗓️ 記録年（UTC）と、その除外。
    createdYear: z.coerce.number().int().min(1900).max(9999).optional(),
    excludeCreatedYear: z.coerce.number().int().min(1900).max(9999).optional(),
    // 📋 複合区分（記録範囲×対象・補足のそろい具合）と記録月・曜日（UTC）。
    recordKind: auditRecordKindSchema.optional(),
    excludeRecordKind: auditRecordKindSchema.optional(),
    createdMonth: z.coerce.number().int().min(1).max(12).optional(),
    excludeCreatedMonth: z.coerce.number().int().min(1).max(12).optional(),
    createdWeekday: z.coerce.number().int().min(0).max(6).optional(),
    excludeCreatedWeekday: z.coerce.number().int().min(0).max(6).optional(),
    // 👤 操作者の有無と操作者名の文字数（操作者なしは 0）。
    hasActor: z.enum(["yes", "no"]).optional(),
    minActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorNameLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 操作者区分（ロール×対象・補足のそろい具合）と記録年月・記録日（UTC）。
    category: auditCategorySchema.optional(),
    excludeCategory: auditCategorySchema.optional(),
    createdYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    excludeCreatedYearMonth: z
      .string()
      .regex(/^(19\d\d|[2-9]\d{3})-(0[1-9]|1[0-2])$/)
      .optional(),
    createdDay: z.coerce.number().int().min(1).max(31).optional(),
    excludeCreatedDay: z.coerce.number().int().min(1).max(31).optional(),
    // 🔢 記録ID・操作者ID・操作種別の文字数範囲（操作者なしは 0）。
    minIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActorIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorIdLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActionLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxActionLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 詳細区分（記録範囲×ロール×そろい具合）と記録時（UTC）、
    // 記録ID・操作者ID・操作種別の合計／最長項目の文字数範囲。
    detailCategory: auditDetailCategorySchema.optional(),
    excludeDetailCategory: auditDetailCategorySchema.optional(),
    createdHour: z.coerce.number().int().min(0).max(23).optional(),
    excludeCreatedHour: z.coerce.number().int().min(0).max(23).optional(),
    minTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    maxTotalLength: z.coerce.number().int().min(0).max(3000).optional(),
    minLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxLongestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 拡張区分（記録範囲×ロール×対象・補足の有無）と記録分（UTC）、
    // 記録ID・操作者ID・操作種別の最短項目の文字数範囲。
    extendedCategory: auditExtendedCategorySchema.optional(),
    excludeExtendedCategory: auditExtendedCategorySchema.optional(),
    createdMinute: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedMinute: z.coerce.number().int().min(0).max(59).optional(),
    minShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxShortestLength: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 全区分（拡張区分×操作者名の空白の有無）と記録秒（UTC）、
    // 記録ID・操作者ID・操作種別の最長と最短の文字数差の範囲。
    fullCategory: auditFullCategorySchema.optional(),
    excludeFullCategory: auditFullCategorySchema.optional(),
    createdSecond: z.coerce.number().int().min(0).max(59).optional(),
    excludeCreatedSecond: z.coerce.number().int().min(0).max(59).optional(),
    minLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    maxLengthSpread: z.coerce.number().int().min(0).max(1000).optional(),
    // 📋 完全区分（全区分×補足の空白の有無）と記録ミリ秒（UTC）、
    // 中央値項目の文字数と操作者名・補足の単語数の範囲。
    completeCategory: auditCompleteCategorySchema.optional(),
    excludeCompleteCategory: auditCompleteCategorySchema.optional(),
    createdMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    excludeCreatedMillisecond: z.coerce.number().int().min(0).max(999).optional(),
    minMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxMedianLength: z.coerce.number().int().min(0).max(1000).optional(),
    minActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxActorNameWords: z.coerce.number().int().min(0).max(1000).optional(),
    minDetailWords: z.coerce.number().int().min(0).max(1000).optional(),
    maxDetailWords: z.coerce.number().int().min(0).max(1000).optional(),
    target: z.string().trim().min(1).max(200).optional(),
    excludeTarget: z.string().trim().min(1).max(200).optional(),
    // 📝 補足だけへのキーワードと、対象・補足の有無。
    detail: z.string().trim().min(1).max(200).optional(),
    excludeDetail: z.string().trim().min(1).max(200).optional(),
    // 🔢 対象・補足の文字数範囲（コードポイント数、無い記録は 0）。
    minTargetLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxTargetLength: z.coerce.number().int().min(0).max(1000).optional(),
    minDetailLength: z.coerce.number().int().min(0).max(1000).optional(),
    maxDetailLength: z.coerce.number().int().min(0).max(1000).optional(),
    hasTarget: z.enum(["yes", "no"]).optional(),
    hasDetail: z.enum(["yes", "no"]).optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
    order: z.enum(["newest", "oldest"]).optional(),
    // 🔀 関連度・操作種別・操作者名・対象順。指定時は order より優先する。
    sort: z
      .enum([
        "relevance",
        "action-asc",
        "action-desc",
        "actor-asc",
        "actor-desc",
        "target-asc",
        "target-desc",
        "detail-asc",
        "detail-desc",
        "target-length-asc",
        "target-length-desc",
        "detail-length-asc",
        "detail-length-desc",
        "workspace-first",
        "local-first",
        "record-kind",
        "record-kind-desc",
        "actor-length-asc",
        "actor-length-desc",
        "id-asc",
        "id-desc",
        "category",
        "category-desc",
        "created-year-month-asc",
        "created-year-month-desc",
        "created-day-asc",
        "created-day-desc",
        "id-length-asc",
        "id-length-desc",
        "actor-id-length-asc",
        "actor-id-length-desc",
        "action-length-asc",
        "action-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-minute-asc",
        "created-minute-desc",
        "shortest-length-asc",
        "shortest-length-desc",
        "full-category",
        "full-category-desc",
        "created-second-asc",
        "created-second-desc",
        "length-spread-asc",
        "length-spread-desc",
        "complete-category",
        "complete-category-desc",
        "created-millisecond-asc",
        "created-millisecond-desc",
        "median-length-asc",
        "median-length-desc",
        "actor-name-words-asc",
        "actor-name-words-desc",
        "detail-words-asc",
        "detail-words-desc",
      ])
      .optional(),
    action: auditActionSchema.optional(),
    excludeAction: auditActionSchema.optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
    offset: z.coerce.number().int().min(0).max(10000).optional(),
  })
  .strict()
  .refine(fromBeforeTo, { message: "from must be before to" })
  // ⚠️ 条件と除外の重なり・矛盾は、結果が常に空になるため 400 にする。
  .refine(
    (query) =>
      (!query.action || query.action !== query.excludeAction) &&
      (!query.actionGroup ||
        query.actionGroup !== query.excludeActionGroup) &&
      (!query.actorRole || query.actorRole !== query.excludeActorRole) &&
      (!query.action ||
        !query.excludeActionGroup ||
        !query.action.startsWith(`${query.excludeActionGroup}.`)) &&
      (!query.excludeAction ||
        !query.actionGroup ||
        !query.excludeAction.startsWith(`${query.actionGroup}.`)) &&
      !(query.hasTarget === "no" && query.target) &&
      !(query.hasDetail === "no" && query.detail) &&
      !(query.scope === "local" && query.actorRole && query.actorRole !== "local") &&
      !(query.scope === "workspace" && query.actorRole === "local") &&
      (!query.scope || query.scope !== query.excludeScope) &&
      (!query.createdYear ||
        query.createdYear !== query.excludeCreatedYear) &&
      (!query.actor ||
        !query.excludeActor ||
        query.actor.toLowerCase() !== query.excludeActor.toLowerCase()) &&
      (!query.target ||
        !query.excludeTarget ||
        query.target.toLowerCase() !== query.excludeTarget.toLowerCase()) &&
      (!query.detail ||
        !query.excludeDetail ||
        query.detail.toLowerCase() !== query.excludeDetail.toLowerCase()) &&
      !(query.hasTarget === "no" && (query.minTargetLength ?? 0) > 0) &&
      !(query.hasTarget === "yes" && query.maxTargetLength === 0) &&
      !(query.hasDetail === "no" && (query.minDetailLength ?? 0) > 0) &&
      !(query.hasDetail === "yes" && query.maxDetailLength === 0) &&
      (query.minTargetLength === undefined ||
        query.maxTargetLength === undefined ||
        query.minTargetLength <= query.maxTargetLength) &&
      (query.minDetailLength === undefined ||
        query.maxDetailLength === undefined ||
        query.minDetailLength <= query.maxDetailLength) &&
      // 📋 複合区分／記録月／曜日とその除外の重なり、複合区分と
      // 記録範囲・対象／補足の有無の矛盾は 400 にする。
      (!query.recordKind || query.recordKind !== query.excludeRecordKind) &&
      (!query.createdMonth ||
        query.createdMonth !== query.excludeCreatedMonth) &&
      (query.createdWeekday === undefined ||
        query.createdWeekday !== query.excludeCreatedWeekday) &&
      !(query.recordKind && query.scope && !query.recordKind.startsWith(`${query.scope}-`)) &&
      !(query.recordKind && query.excludeScope && query.recordKind.startsWith(`${query.excludeScope}-`)) &&
      !(query.recordKind?.endsWith("-complete") && (query.hasTarget === "no" || query.hasDetail === "no")) &&
      !(query.recordKind?.endsWith("-bare") && (query.hasTarget === "yes" || query.hasDetail === "yes" || query.target || query.detail)) &&
      !(query.recordKind?.endsWith("-partial") && ((query.hasTarget === "yes" && query.hasDetail === "yes") || (query.hasTarget === "no" && query.hasDetail === "no"))) &&
      // 👤 操作者の有無と操作者条件・名前文字数の矛盾も 400 にする。
      !(query.hasActor === "no" && (query.actor || query.actorId || (query.actorRole && query.actorRole !== "local") || (query.minActorNameLength ?? 0) > 0)) &&
      !(query.hasActor === "yes" && (query.actorRole === "local" || query.maxActorNameLength === 0)) &&
      (query.minActorNameLength === undefined ||
        query.maxActorNameLength === undefined ||
        query.minActorNameLength <= query.maxActorNameLength) &&
      // 📋 操作者区分／記録年月／記録日とその除外の重なり、操作者区分と
      // ロール・対象／補足の有無・複合区分・操作者の有無、記録年月と
      // 記録年・記録月の矛盾、逆転した文字数範囲は 400 にする。
      (!query.category || query.category !== query.excludeCategory) &&
      (!query.createdYearMonth ||
        query.createdYearMonth !== query.excludeCreatedYearMonth) &&
      (query.createdDay === undefined ||
        query.createdDay !== query.excludeCreatedDay) &&
      auditCategoryAgrees(query.category, query) &&
      (!query.createdYearMonth ||
        ((query.createdYear === undefined ||
          Number(query.createdYearMonth.slice(0, 4)) === query.createdYear) &&
          (query.excludeCreatedYear === undefined ||
            Number(query.createdYearMonth.slice(0, 4)) !==
              query.excludeCreatedYear) &&
          (query.createdMonth === undefined ||
            Number(query.createdYearMonth.slice(5)) === query.createdMonth) &&
          (query.excludeCreatedMonth === undefined ||
            Number(query.createdYearMonth.slice(5)) !==
              query.excludeCreatedMonth))) &&
      !(query.hasActor === "no" && (query.minActorIdLength ?? 0) > 0) &&
      !(query.hasActor === "yes" && query.maxActorIdLength === 0) &&
      (query.minIdLength === undefined ||
        query.maxIdLength === undefined ||
        query.minIdLength <= query.maxIdLength) &&
      (query.minActorIdLength === undefined ||
        query.maxActorIdLength === undefined ||
        query.minActorIdLength <= query.maxActorIdLength) &&
      (query.minActionLength === undefined ||
        query.maxActionLength === undefined ||
        query.minActionLength <= query.maxActionLength) &&
      (!query.action ||
        ((query.minActionLength === undefined ||
          query.minActionLength <= [...query.action].length) &&
          (query.maxActionLength === undefined ||
            query.maxActionLength >= [...query.action].length))) &&
      (!query.actorId ||
        ((query.minActorIdLength === undefined ||
          query.minActorIdLength <= [...query.actorId].length) &&
          (query.maxActorIdLength === undefined ||
            query.maxActorIdLength >= [...query.actorId].length))) &&
      // 📋 詳細区分／記録時とその除外の重なり、詳細区分と記録範囲・
      // ロール・複合区分・操作者区分・対象／補足の有無・操作者の有無、
      // 合計・最長と個別の文字数範囲の矛盾は 400 にする。
      (!query.detailCategory ||
        query.detailCategory !== query.excludeDetailCategory) &&
      (query.createdHour === undefined ||
        query.createdHour !== query.excludeCreatedHour) &&
      auditDetailCategoryAgrees(query.detailCategory, query) &&
      // 📋 拡張区分／記録分とその除外の重なり、拡張区分と記録範囲・
      // ロール・複合区分・操作者区分・詳細区分・対象／補足の有無・
      // 操作者の有無、除外拡張区分が他の条件で固定される場合、
      // 最短と個別・合計・最長の文字数範囲の矛盾も 400 にする。
      (!query.extendedCategory ||
        query.extendedCategory !== query.excludeExtendedCategory) &&
      (query.createdMinute === undefined ||
        query.createdMinute !== query.excludeCreatedMinute) &&
      auditExtendedCategoryAgrees(query.extendedCategory, query) &&
      !auditExcludeExtendedFixed(query) &&
      // 📋 全区分／記録秒とその除外の重なり、全区分と拡張区分・
      // 記録範囲・ロール・複合区分・操作者区分・詳細区分・
      // 対象／補足の有無・操作者の有無・操作者名の空白、
      // 除外全区分が他の条件で固定される場合、
      // 文字数差と個別・合計・最長・最短の文字数範囲の矛盾も 400 にする。
      (!query.fullCategory ||
        query.fullCategory !== query.excludeFullCategory) &&
      (query.createdSecond === undefined ||
        query.createdSecond !== query.excludeCreatedSecond) &&
      auditFullCategoryAgrees(query.fullCategory, query) &&
      !auditExcludeFullFixed(query) &&
      // 📋 完全区分／記録ミリ秒とその除外の重なり、完全区分と全区分・
      // 補足の有無・補足の空白・単語数、除外完全区分が他の条件で
      // 固定される場合、中央値項目と個別・合計・最長・最短・文字数差、
      // 操作者名・補足の単語数と文字数の矛盾も 400 にする。
      (!query.completeCategory ||
        query.completeCategory !== query.excludeCompleteCategory) &&
      (query.createdMillisecond === undefined ||
        query.createdMillisecond !== query.excludeCreatedMillisecond) &&
      auditCompleteCategoryAgrees(query.completeCategory, query) &&
      !auditExcludeCompleteFixed(query) &&
      auditTotalLongestAgrees(query),
    { message: "conflicting audit log filters" },
  );
