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
  // 📋 拡張区分（記録範囲×ロール×対象・補足の有無）と記録分（UTC）、
  // 記録ID・操作者ID・操作種別の最短項目の文字数。
  extendedCategory: string;
  excludeExtendedCategory: string;
  createdMinute: string;
  excludeCreatedMinute: string;
  minShortestLength: string;
  maxShortestLength: string;
  // 📋 全区分（拡張区分×操作者名の空白の有無）と記録秒（UTC）、
  // 記録ID・操作者ID・操作種別の最長と最短の文字数差。
  fullCategory: string;
  excludeFullCategory: string;
  createdSecond: string;
  excludeCreatedSecond: string;
  minLengthSpread: string;
  maxLengthSpread: string;
  // 📋 完全区分（全区分×補足の空白の有無）と記録ミリ秒（UTC）、
  // 中央値項目の文字数と操作者名・補足の単語数の範囲。
  completeCategory: string;
  excludeCompleteCategory: string;
  createdMillisecond: string;
  excludeCreatedMillisecond: string;
  minMedianLength: string;
  maxMedianLength: string;
  minActorNameWords: string;
  maxActorNameWords: string;
  minDetailWords: string;
  maxDetailWords: string;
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
  extendedCategory: "",
  excludeExtendedCategory: "",
  createdMinute: "",
  excludeCreatedMinute: "",
  minShortestLength: "",
  maxShortestLength: "",
  fullCategory: "",
  excludeFullCategory: "",
  createdSecond: "",
  excludeCreatedSecond: "",
  minLengthSpread: "",
  maxLengthSpread: "",
  completeCategory: "",
  excludeCompleteCategory: "",
  createdMillisecond: "",
  excludeCreatedMillisecond: "",
  minMedianLength: "",
  maxMedianLength: "",
  minActorNameWords: "",
  maxActorNameWords: "",
  minDetailWords: "",
  maxDetailWords: "",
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
    filters.extendedCategory,
    filters.excludeExtendedCategory,
    filters.createdMinute,
    filters.excludeCreatedMinute,
    filters.minShortestLength || filters.maxShortestLength,
    filters.fullCategory,
    filters.excludeFullCategory,
    filters.createdSecond,
    filters.excludeCreatedSecond,
    filters.minLengthSpread || filters.maxLengthSpread,
    filters.completeCategory,
    filters.excludeCompleteCategory,
    filters.createdMillisecond,
    filters.excludeCreatedMillisecond,
    filters.minMedianLength || filters.maxMedianLength,
    filters.minActorNameWords || filters.maxActorNameWords,
    filters.minDetailWords || filters.maxDetailWords,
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

// 📋 拡張区分の部品（記録範囲・ロール・対象／補足の有無）を取り出す。
function auditExtendedParts(extendedCategory: string) {
  const [scope, role, ...rest] = extendedCategory.split("-");
  const kind = rest.join("-");
  return {
    scope,
    role,
    completeness:
      kind === "complete" ? "complete" : kind === "bare" ? "bare" : "partial",
    hasTarget: kind === "complete" || kind === "target-only",
    hasDetail: kind === "complete" || kind === "detail-only",
  };
}
// 📋 拡張区分と他の条件の矛盾を見る。
function auditExtendedCategoryConflict(filters: AuditLogFilters): boolean {
  if (!filters.extendedCategory) return false;
  const parts = auditExtendedParts(filters.extendedCategory);
  if (filters.scope && filters.scope !== parts.scope) return true;
  if (filters.excludeScope === parts.scope) return true;
  if (filters.actorRole && filters.actorRole !== parts.role) return true;
  if (filters.excludeActorRole === parts.role) return true;
  if (
    filters.recordKind &&
    filters.recordKind !== `${parts.scope}-${parts.completeness}`
  )
    return true;
  if (filters.excludeRecordKind === `${parts.scope}-${parts.completeness}`)
    return true;
  if (
    filters.category &&
    filters.category !== `${parts.role}-${parts.completeness}`
  )
    return true;
  if (filters.excludeCategory === `${parts.role}-${parts.completeness}`)
    return true;
  const detailCategory = `${parts.scope}-${parts.role}-${parts.completeness}`;
  if (filters.detailCategory && filters.detailCategory !== detailCategory)
    return true;
  if (filters.excludeDetailCategory === detailCategory) return true;
  if (parts.hasTarget) {
    if (filters.hasTarget === "no" || filters.maxTargetLength === "0")
      return true;
  } else if (
    filters.hasTarget === "yes" ||
    filters.target.trim() ||
    Number(filters.minTargetLength) > 0
  )
    return true;
  if (parts.hasDetail) {
    if (filters.hasDetail === "no" || filters.maxDetailLength === "0")
      return true;
  } else if (
    filters.hasDetail === "yes" ||
    filters.detail.trim() ||
    Number(filters.minDetailLength) > 0
  )
    return true;
  if (parts.role === "local")
    return Boolean(
      filters.hasActor === "yes" ||
        filters.actor.trim() ||
        Number(filters.minActorNameLength) > 0 ||
        Number(filters.minActorIdLength) > 0 ||
        Number(filters.minShortestLength) > 0,
    );
  return Boolean(
    filters.hasActor === "no" ||
      filters.maxActorNameLength === "0" ||
      filters.maxActorIdLength === "0",
  );
}
// 📋 除外拡張区分が他の条件で固定されてしまうかを見る。
function auditExcludeExtendedFixed(filters: AuditLogFilters): boolean {
  if (!filters.excludeExtendedCategory) return false;
  const parts = auditExtendedParts(filters.excludeExtendedCategory);
  const scopeFixed =
    filters.scope ||
    filters.recordKind.split("-")[0] ||
    filters.detailCategory.split("-")[0];
  const roleFixed =
    filters.actorRole ||
    (filters.category
      ? filters.category.slice(0, filters.category.lastIndexOf("-"))
      : "") ||
    filters.detailCategory.split("-")[1] ||
    (filters.hasActor === "no" ? "local" : "");
  const targetFixed =
    filters.hasTarget === "yes" ||
    filters.target.trim() ||
    Number(filters.minTargetLength) > 0
      ? true
      : filters.hasTarget === "no" || filters.maxTargetLength === "0"
        ? false
        : undefined;
  const detailFixed =
    filters.hasDetail === "yes" ||
    filters.detail.trim() ||
    Number(filters.minDetailLength) > 0
      ? true
      : filters.hasDetail === "no" || filters.maxDetailLength === "0"
        ? false
        : undefined;
  return (
    scopeFixed === parts.scope &&
    roleFixed === parts.role &&
    targetFixed === parts.hasTarget &&
    detailFixed === parts.hasDetail
  );
}
// 📋 全区分と他の条件の矛盾を見る。
function auditFullCategoryConflict(filters: AuditLogFilters): boolean {
  if (!filters.fullCategory) return false;
  const spaced = filters.fullCategory.endsWith("-spaced");
  const extended = filters.fullCategory.replace(/-(spaced|compact)$/, "");
  if (filters.extendedCategory && filters.extendedCategory !== extended)
    return true;
  if (filters.excludeExtendedCategory === extended) return true;
  if (
    auditExtendedCategoryConflict({ ...filters, extendedCategory: extended })
  )
    return true;
  // 👤 操作者なし（local）は空白なしに固定される。
  if (
    spaced &&
    (auditExtendedParts(extended).role === "local" ||
      filters.hasActor === "no" ||
      filters.maxActorNameLength === "0" ||
      (filters.maxActorNameWords !== "" &&
        Number(filters.maxActorNameWords) <= 1))
  )
    return true;
  return !spaced && Number(filters.minActorNameWords) >= 2;
}
// 📋 除外全区分が他の条件で固定されてしまうかを見る。
function auditExcludeFullFixed(filters: AuditLogFilters): boolean {
  if (!filters.excludeFullCategory) return false;
  if (filters.excludeFullCategory.endsWith("-spaced")) return false;
  const extended = filters.excludeFullCategory.replace(/-compact$/, "");
  // 👤 空白の有無が固定されるのは操作者なしと分かる場合だけ。
  const compactFixed =
    filters.hasActor === "no" ||
    filters.actorRole === "local" ||
    filters.maxActorNameLength === "0";
  if (!compactFixed) return false;
  if (filters.extendedCategory)
    return filters.extendedCategory === extended;
  return auditExcludeExtendedFixed({
    ...filters,
    excludeExtendedCategory: extended,
  });
}
// 📋 完全区分と他の条件の矛盾を見る。
function auditCompleteCategoryConflict(filters: AuditLogFilters): boolean {
  if (!filters.completeCategory) return false;
  const detailSpaced = filters.completeCategory.endsWith("-detail-spaced");
  const full = filters.completeCategory.replace(/-detail-(spaced|compact)$/, "");
  if (filters.fullCategory && filters.fullCategory !== full) return true;
  if (filters.excludeFullCategory === full) return true;
  if (auditFullCategoryConflict({ ...filters, fullCategory: full }))
    return true;
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足が無い区分は補足の空白なしに固定される。
  if (
    detailSpaced &&
    (!auditExtendedParts(extended).hasDetail ||
      filters.hasDetail === "no" ||
      filters.maxDetailLength === "0" ||
      (filters.maxDetailWords !== "" && Number(filters.maxDetailWords) <= 1))
  )
    return true;
  return !detailSpaced && Number(filters.minDetailWords) >= 2;
}
// 📋 除外完全区分が他の条件で固定されてしまうかを見る。
function auditExcludeCompleteFixed(filters: AuditLogFilters): boolean {
  if (!filters.excludeCompleteCategory) return false;
  if (filters.excludeCompleteCategory.endsWith("-detail-spaced")) return false;
  const full = filters.excludeCompleteCategory.replace(/-detail-compact$/, "");
  const extended = full.replace(/-(spaced|compact)$/, "");
  // 📝 補足の空白なしが固定されるのは補足なしと分かる場合だけ。
  const detailCompactFixed =
    !auditExtendedParts(extended).hasDetail ||
    filters.hasDetail === "no" ||
    filters.maxDetailLength === "0";
  if (!detailCompactFixed) return false;
  if (filters.fullCategory) return filters.fullCategory === full;
  return auditExcludeFullFixed({ ...filters, excludeFullCategory: full });
}
// 🔢 合計・最長・最短項目と個別文字数範囲の矛盾を見る。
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
  const minShortest = num(filters.minShortestLength);
  const maxShortest = num(filters.maxShortestLength);
  const minSpread = num(filters.minLengthSpread);
  const maxSpread = num(filters.maxLengthSpread);
  const minMedian = num(filters.minMedianLength);
  const maxMedian = num(filters.maxMedianLength);
  const minActorWords = num(filters.minActorNameWords);
  const maxActorWords = num(filters.maxActorNameWords);
  const minDetailWords = num(filters.minDetailWords);
  const maxDetailWords = num(filters.maxDetailWords);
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
        minTotal > maxLongest * 3) ||
      // 🔢 最短項目は個別・合計・最長とも矛盾させない。
      (minShortest !== undefined &&
        maxShortest !== undefined &&
        minShortest > maxShortest) ||
      (minShortest !== undefined &&
        maxes.some((value) => value !== undefined && value < minShortest)) ||
      (maxShortest !== undefined &&
        mins.every((value) => value !== undefined) &&
        Math.min(...mins.map((v) => v ?? 0)) > maxShortest) ||
      (minShortest !== undefined &&
        maxTotal !== undefined &&
        minShortest * 3 > maxTotal) ||
      (minShortest !== undefined &&
        maxLongest !== undefined &&
        minShortest > maxLongest) ||
      (Number(filters.minShortestLength) > 0 &&
        (filters.hasActor === "no" || filters.actorRole === "local")) ||
      (filters.action &&
        minShortest !== undefined &&
        minShortest > [...filters.action].length) ||
      // 🔢 文字数差（最長−最短）と個別・合計・最長・最短の矛盾。
      (minSpread !== undefined &&
        maxSpread !== undefined &&
        minSpread > maxSpread) ||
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
            maxes.every(
              (max, other) =>
                index === other ||
                max === undefined ||
                min - max <= maxSpread,
            ) === false,
        )) ||
      (maxSpread !== undefined &&
        minTotal !== undefined &&
        maxShortest !== undefined &&
        maxSpread * 2 + maxShortest * 3 < minTotal) ||
      (maxSpread !== undefined &&
        minLongest !== undefined &&
        maxTotal !== undefined &&
        maxSpread * 2 + maxTotal < minLongest * 3) ||
      // 🔢 中央値項目（真ん中の文字数）と個別・合計・最長・最短・文字数差の矛盾。
      (minMedian !== undefined &&
        maxMedian !== undefined &&
        minMedian > maxMedian) ||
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
      (minMedian !== undefined &&
        maxes.filter((value) => value !== undefined && value < minMedian)
          .length >= 2) ||
      (maxMedian !== undefined &&
        mins.filter((value) => value !== undefined && value > maxMedian)
          .length >= 2) ||
      (maxSpread !== undefined &&
        minMedian !== undefined &&
        maxShortest !== undefined &&
        maxSpread < minMedian - maxShortest) ||
      (maxMedian !== undefined &&
        maxSpread !== undefined &&
        minLongest !== undefined &&
        maxMedian + maxSpread < minLongest) ||
      // 🔤 操作者名・補足の単語数と文字数・有無の矛盾。
      (minActorWords !== undefined &&
        maxActorWords !== undefined &&
        minActorWords > maxActorWords) ||
      (minDetailWords !== undefined &&
        maxDetailWords !== undefined &&
        minDetailWords > maxDetailWords) ||
      (Number(filters.minActorNameWords) > 0 &&
        (filters.hasActor === "no" ||
          filters.actorRole === "local" ||
          (filters.maxActorNameLength !== "" &&
            Number(filters.maxActorNameLength) <
              2 * Number(filters.minActorNameWords) - 1))) ||
      (maxActorWords === 0 && Number(filters.minActorNameLength) > 0) ||
      (Number(filters.minDetailWords) > 0 &&
        (filters.hasDetail === "no" ||
          (filters.maxDetailLength !== "" &&
            Number(filters.maxDetailLength) <
              2 * Number(filters.minDetailWords) - 1))) ||
      (maxDetailWords === 0 && Number(filters.minDetailLength) > 0) ||
      (maxDetailWords === 0 && filters.detail.trim()),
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
    // 📋 拡張区分／記録分とその除外の重なり、拡張区分と記録範囲・
    // ロール・複合区分・操作者区分・詳細区分・対象／補足の有無・
    // 操作者の有無、除外拡張区分が他の条件で固定される場合、
    // 最短と個別・合計・最長の文字数範囲の矛盾も知らせる。
    (filters.extendedCategory &&
      filters.extendedCategory === filters.excludeExtendedCategory) ||
    (filters.createdMinute &&
      filters.createdMinute === filters.excludeCreatedMinute) ||
    auditExtendedCategoryConflict(filters) ||
    auditExcludeExtendedFixed(filters) ||
    // 📋 全区分／記録秒とその除外の重なり、全区分と拡張区分・
    // 記録範囲・ロール・複合区分・操作者区分・詳細区分・
    // 対象／補足の有無・操作者の有無・操作者名の空白、
    // 除外全区分が他の条件で固定される場合、
    // 文字数差と個別・合計・最長・最短の文字数範囲の矛盾も知らせる。
    (filters.fullCategory &&
      filters.fullCategory === filters.excludeFullCategory) ||
    (filters.createdSecond &&
      filters.createdSecond === filters.excludeCreatedSecond) ||
    auditFullCategoryConflict(filters) ||
    auditExcludeFullFixed(filters) ||
    // 📋 完全区分／記録ミリ秒とその除外の重なり、完全区分と全区分・
    // 補足の有無・補足の空白・単語数、除外完全区分が他の条件で
    // 固定される場合、中央値項目と個別・合計・最長・最短・文字数差、
    // 操作者名・補足の単語数と文字数の矛盾も知らせる。
    (filters.completeCategory &&
      filters.completeCategory === filters.excludeCompleteCategory) ||
    (filters.createdMillisecond &&
      filters.createdMillisecond === filters.excludeCreatedMillisecond) ||
    auditCompleteCategoryConflict(filters) ||
    auditExcludeCompleteFixed(filters) ||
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
  if (filters.extendedCategory)
    params.set("extendedCategory", filters.extendedCategory);
  if (filters.excludeExtendedCategory)
    params.set("excludeExtendedCategory", filters.excludeExtendedCategory);
  if (filters.createdMinute) params.set("createdMinute", filters.createdMinute);
  if (filters.excludeCreatedMinute)
    params.set("excludeCreatedMinute", filters.excludeCreatedMinute);
  if (filters.minShortestLength !== "")
    params.set("minShortestLength", filters.minShortestLength);
  if (filters.maxShortestLength !== "")
    params.set("maxShortestLength", filters.maxShortestLength);
  if (filters.fullCategory) params.set("fullCategory", filters.fullCategory);
  if (filters.excludeFullCategory)
    params.set("excludeFullCategory", filters.excludeFullCategory);
  if (filters.createdSecond) params.set("createdSecond", filters.createdSecond);
  if (filters.excludeCreatedSecond)
    params.set("excludeCreatedSecond", filters.excludeCreatedSecond);
  if (filters.minLengthSpread !== "")
    params.set("minLengthSpread", filters.minLengthSpread);
  if (filters.maxLengthSpread !== "")
    params.set("maxLengthSpread", filters.maxLengthSpread);
  if (filters.completeCategory)
    params.set("completeCategory", filters.completeCategory);
  if (filters.excludeCompleteCategory)
    params.set("excludeCompleteCategory", filters.excludeCompleteCategory);
  if (filters.createdMillisecond)
    params.set("createdMillisecond", filters.createdMillisecond);
  if (filters.excludeCreatedMillisecond)
    params.set("excludeCreatedMillisecond", filters.excludeCreatedMillisecond);
  if (filters.minMedianLength !== "")
    params.set("minMedianLength", filters.minMedianLength);
  if (filters.maxMedianLength !== "")
    params.set("maxMedianLength", filters.maxMedianLength);
  if (filters.minActorNameWords !== "")
    params.set("minActorNameWords", filters.minActorNameWords);
  if (filters.maxActorNameWords !== "")
    params.set("maxActorNameWords", filters.maxActorNameWords);
  if (filters.minDetailWords !== "")
    params.set("minDetailWords", filters.minDetailWords);
  if (filters.maxDetailWords !== "")
    params.set("maxDetailWords", filters.maxDetailWords);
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
