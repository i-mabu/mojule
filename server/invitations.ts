// ✉️ 招待一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形の招待だけを検索・集計・並び替えする。秘密値は扱わない。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

export interface InvitationListItem {
  email: string;
  name: string;
  role: "editor" | "viewer";
  // 🕒 一覧導入前の招待には発行日時が無い場合がある。
  createdAt: string | null;
  expiresAt: string;
  status: "active" | "expired";
}

export type InvitationListMatch =
  | "all"
  | "name"
  | "email"
  | "domain"
  | "role"
  | "status";

export interface InvitationListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: InvitationListMatch;
  role?: "editor" | "viewer";
  // 🚫 除外ロール（このロールを除く）。
  excludeRole?: "editor" | "viewer";
  status?: "active" | "expired";
  // 🚫 除外状態（この状態を除く）。
  excludeStatus?: "active" | "expired";
  // 📧 メールドメインの完全一致（大文字小文字は区別しない）。
  domain?: string;
  // 🚫 除外ドメイン（このドメインを除く）。
  excludeDomain?: string;
  // 🗓️ 発行年（UTC）。記録なしの招待は対象外。
  createdYear?: number;
  // 🚫 除外発行年（UTC）。記録なしの招待は残る。
  excludeCreatedYear?: number;
  // 🔤 名前の文字数範囲（コードポイント数）。
  minNameLength?: number;
  maxNameLength?: number;
  // 🧩 ロール×状態の複合区分と除外複合区分。
  lifecycle?: InvitationLifecycle;
  excludeLifecycle?: InvitationLifecycle;
  // 🗓️ 期限年（UTC）と除外期限年。
  expiresYear?: number;
  excludeExpiresYear?: number;
  // 🔤 メールの文字数範囲（コードポイント数）。
  minEmailLength?: number;
  maxEmailLength?: number;
  // ⏳ 有効期間（発行から期限までの日数）範囲。記録なしは対象外。
  minValidityDays?: number;
  maxValidityDays?: number;
  // 🕒 発行日時の記録の有無。
  hasCreated?: boolean;
  // 🧩 記録区分（状態×発行日時記録）と除外記録区分。
  category?: InvitationCategory;
  excludeCategory?: InvitationCategory;
  // 🗓️ 発行年月（UTC、YYYY-MM）と除外発行年月。記録なしは対象外。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  // 🗓️ 期限年月（UTC、YYYY-MM）と除外期限年月。
  expiresMonth?: string;
  excludeExpiresMonth?: string;
  // 🔤 @より前／ドメインの文字数範囲（コードポイント数）。
  minLocalLength?: number;
  maxLocalLength?: number;
  minDomainLength?: number;
  maxDomainLength?: number;
  sort?:
    | "created-asc"
    | "created-desc"
    | "expires-asc"
    | "expires-desc"
    | "name-asc"
    | "name-desc"
    | "email-asc"
    | "email-desc"
    | "relevance"
    | "role"
    | "role-desc"
    | "domain-asc"
    | "domain-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "email-length-asc"
    | "email-length-desc"
    | "active-first"
    | "expired-first"
    | "lifecycle"
    | "lifecycle-desc"
    | "domain-length-asc"
    | "domain-length-desc"
    | "validity-asc"
    | "validity-desc"
    | "category"
    | "category-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "expires-month-asc"
    | "expires-month-desc"
    | "local-length-asc"
    | "local-length-desc";
  createdFrom?: string;
  createdTo?: string;
  expiresFrom?: string;
  expiresTo?: string;
  limit?: number;
  offset?: number;
}

const roleOrder: Record<InvitationListItem["role"], number> = {
  editor: 0,
  viewer: 1,
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "ja", { sensitivity: "base" });
}

function compareCreated(
  left: InvitationListItem,
  right: InvitationListItem,
  descending: boolean,
): number {
  // 🕒 発行日時が分からない招待は向きによらず後ろへ置く。
  if (!left.createdAt && !right.createdAt)
    return left.expiresAt.localeCompare(right.expiresAt);
  if (!left.createdAt) return 1;
  if (!right.createdAt) return -1;
  return descending
    ? right.createdAt.localeCompare(left.createdAt)
    : left.createdAt.localeCompare(right.createdAt);
}

const statusOrder: Record<InvitationListItem["status"], number> = {
  active: 0,
  expired: 1,
};

// 🧩 ロール×状態の複合区分。有効な editor を先頭に置く。
export type InvitationLifecycle =
  | "editor-active"
  | "viewer-active"
  | "editor-expired"
  | "viewer-expired";

const lifecycleOrder: Record<InvitationLifecycle, number> = {
  "editor-active": 0,
  "viewer-active": 1,
  "editor-expired": 2,
  "viewer-expired": 3,
};

function invitationLifecycle(
  invitation: InvitationListItem,
): InvitationLifecycle {
  return `${invitation.role}-${invitation.status}` as InvitationLifecycle;
}

// 🧩 記録区分（状態×発行日時記録）。有効・記録ありを先頭に置く。
export type InvitationCategory =
  | "active-recorded"
  | "active-missing"
  | "expired-recorded"
  | "expired-missing";

const categoryOrder: Record<InvitationCategory, number> = {
  "active-recorded": 0,
  "active-missing": 1,
  "expired-recorded": 2,
  "expired-missing": 3,
};

function invitationCategory(
  invitation: InvitationListItem,
): InvitationCategory {
  return `${invitation.status}-${
    invitation.createdAt ? "recorded" : "missing"
  }` as InvitationCategory;
}

// 🗓️ 年月（UTC、YYYY-MM）。読めなければ undefined。
function yearMonth(value: string | null): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🗓️ 期限年（UTC）。
function invitationExpiresYear(invitation: InvitationListItem): number {
  return new Date(invitation.expiresAt).getUTCFullYear();
}

// ⏳ 有効期間（日数）。発行日時の記録が無ければ undefined。
function invitationValidityDays(
  invitation: InvitationListItem,
): number | undefined {
  if (!invitation.createdAt) return undefined;
  const days =
    (Date.parse(invitation.expiresAt) - Date.parse(invitation.createdAt)) /
    86_400_000;
  return Number.isNaN(days) ? undefined : days;
}

// 🗓️ 発行年（UTC）。記録が無ければ undefined。
function invitationCreatedYear(
  invitation: InvitationListItem,
): number | undefined {
  if (!invitation.createdAt) return undefined;
  const year = new Date(invitation.createdAt).getUTCFullYear();
  return Number.isNaN(year) ? undefined : year;
}

// 🔤 コードポイント数で数える。
function textLength(value: string): number {
  return [...value].length;
}

// 📧 メールアドレスの @ より後ろ。無ければ空文字。
function invitationDomain(invitation: InvitationListItem): string {
  const at = invitation.email.lastIndexOf("@");
  return at < 0 ? "" : invitation.email.slice(at + 1).toLowerCase();
}

// 📧 メールアドレスの @ より前。無ければ全体。
function invitationLocal(invitation: InvitationListItem): string {
  const at = invitation.email.lastIndexOf("@");
  return at < 0 ? invitation.email : invitation.email.slice(0, at);
}

// 🔎 キーワード対象の項目を集める。
function invitationSearchFields(
  invitation: InvitationListItem,
  match: InvitationListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "name", value: invitation.name.toLowerCase() },
    { kind: "email", value: invitation.email.toLowerCase() },
    { kind: "domain", value: invitationDomain(invitation) },
    { kind: "role", value: invitation.role },
    { kind: "status", value: invitation.status },
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchInvitations(
  invitations: InvitationListItem[],
  query: InvitationListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const domain = query.domain?.trim().toLowerCase();
  const excludeDomain = query.excludeDomain?.trim().toLowerCase();
  const filtered = invitations.filter((invitation) => {
    if (query.role && invitation.role !== query.role) return false;
    if (query.excludeRole && invitation.role === query.excludeRole)
      return false;
    if (query.status && invitation.status !== query.status) return false;
    if (query.excludeStatus && invitation.status === query.excludeStatus)
      return false;
    if (domain && invitationDomain(invitation) !== domain) return false;
    if (excludeDomain && invitationDomain(invitation) === excludeDomain)
      return false;
    if (
      query.createdYear !== undefined &&
      invitationCreatedYear(invitation) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      invitationCreatedYear(invitation) === query.excludeCreatedYear
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      textLength(invitation.name) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      textLength(invitation.name) > query.maxNameLength
    )
      return false;
    if (
      query.lifecycle &&
      invitationLifecycle(invitation) !== query.lifecycle
    )
      return false;
    if (
      query.excludeLifecycle &&
      invitationLifecycle(invitation) === query.excludeLifecycle
    )
      return false;
    if (
      query.expiresYear !== undefined &&
      invitationExpiresYear(invitation) !== query.expiresYear
    )
      return false;
    if (
      query.excludeExpiresYear !== undefined &&
      invitationExpiresYear(invitation) === query.excludeExpiresYear
    )
      return false;
    if (
      query.minEmailLength !== undefined &&
      textLength(invitation.email) < query.minEmailLength
    )
      return false;
    if (
      query.maxEmailLength !== undefined &&
      textLength(invitation.email) > query.maxEmailLength
    )
      return false;
    if (query.minValidityDays !== undefined) {
      const days = invitationValidityDays(invitation);
      if (days === undefined || days < query.minValidityDays) return false;
    }
    if (query.maxValidityDays !== undefined) {
      const days = invitationValidityDays(invitation);
      if (days === undefined || days > query.maxValidityDays) return false;
    }
    if (query.hasCreated === true && !invitation.createdAt) return false;
    if (query.hasCreated === false && invitation.createdAt) return false;
    if (query.category && invitationCategory(invitation) !== query.category)
      return false;
    if (
      query.excludeCategory &&
      invitationCategory(invitation) === query.excludeCategory
    )
      return false;
    if (
      query.createdMonth &&
      yearMonth(invitation.createdAt) !== query.createdMonth
    )
      return false;
    if (
      query.excludeCreatedMonth &&
      yearMonth(invitation.createdAt) === query.excludeCreatedMonth
    )
      return false;
    if (
      query.expiresMonth &&
      yearMonth(invitation.expiresAt) !== query.expiresMonth
    )
      return false;
    if (
      query.excludeExpiresMonth &&
      yearMonth(invitation.expiresAt) === query.excludeExpiresMonth
    )
      return false;
    if (
      query.minLocalLength !== undefined &&
      textLength(invitationLocal(invitation)) < query.minLocalLength
    )
      return false;
    if (
      query.maxLocalLength !== undefined &&
      textLength(invitationLocal(invitation)) > query.maxLocalLength
    )
      return false;
    if (
      query.minDomainLength !== undefined &&
      textLength(invitationDomain(invitation)) < query.minDomainLength
    )
      return false;
    if (
      query.maxDomainLength !== undefined &&
      textLength(invitationDomain(invitation)) > query.maxDomainLength
    )
      return false;
    if (
      query.createdFrom &&
      (!invitation.createdAt || invitation.createdAt < query.createdFrom)
    )
      return false;
    if (
      query.createdTo &&
      (!invitation.createdAt || invitation.createdAt > query.createdTo)
    )
      return false;
    if (query.expiresFrom && invitation.expiresAt < query.expiresFrom)
      return false;
    if (query.expiresTo && invitation.expiresAt > query.expiresTo)
      return false;
    if (terms.length === 0) return true;
    return keywordTermsMatch(invitationSearchFields(invitation, match), terms);
  });
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "created-desc":
        return compareCreated(left, right, true);
      case "expires-asc":
        return left.expiresAt.localeCompare(right.expiresAt);
      case "expires-desc":
        return right.expiresAt.localeCompare(left.expiresAt);
      case "name-asc":
        return (
          compareText(left.name, right.name) ||
          compareText(left.email, right.email)
        );
      case "name-desc":
        return (
          compareText(right.name, left.name) ||
          compareText(left.email, right.email)
        );
      case "email-asc":
        return compareText(left.email, right.email);
      case "email-desc":
        return compareText(right.email, left.email);
      case "relevance": {
        // ⭐ 名前・メール・ドメイン・ロール・状態の順に重く数える。
        const weights = { name: 50, email: 40, domain: 30, role: 20, status: 10 };
        return (
          keywordRelevanceScore(
            invitationSearchFields(right, match),
            terms,
            weights,
          ) -
            keywordRelevanceScore(
              invitationSearchFields(left, match),
              terms,
              weights,
            ) || compareCreated(left, right, false)
        );
      }
      case "role":
        return (
          roleOrder[left.role] - roleOrder[right.role] ||
          compareText(left.name, right.name)
        );
      case "role-desc":
        return (
          roleOrder[right.role] - roleOrder[left.role] ||
          compareText(left.name, right.name)
        );
      case "domain-asc":
        return (
          compareText(invitationDomain(left), invitationDomain(right)) ||
          compareText(left.email, right.email)
        );
      case "domain-desc":
        return (
          compareText(invitationDomain(right), invitationDomain(left)) ||
          compareText(left.email, right.email)
        );
      case "name-length-asc":
        return (
          textLength(left.name) - textLength(right.name) ||
          compareText(left.name, right.name)
        );
      case "name-length-desc":
        return (
          textLength(right.name) - textLength(left.name) ||
          compareText(left.name, right.name)
        );
      case "email-length-asc":
        return (
          textLength(left.email) - textLength(right.email) ||
          compareText(left.email, right.email)
        );
      case "email-length-desc":
        return (
          textLength(right.email) - textLength(left.email) ||
          compareText(left.email, right.email)
        );
      case "active-first":
        return (
          statusOrder[left.status] - statusOrder[right.status] ||
          compareCreated(left, right, false)
        );
      case "expired-first":
        return (
          statusOrder[right.status] - statusOrder[left.status] ||
          compareCreated(left, right, false)
        );
      case "lifecycle":
        return (
          lifecycleOrder[invitationLifecycle(left)] -
            lifecycleOrder[invitationLifecycle(right)] ||
          compareCreated(left, right, false)
        );
      case "lifecycle-desc":
        return (
          lifecycleOrder[invitationLifecycle(right)] -
            lifecycleOrder[invitationLifecycle(left)] ||
          compareCreated(left, right, false)
        );
      case "domain-length-asc":
        return (
          textLength(invitationDomain(left)) -
            textLength(invitationDomain(right)) ||
          compareText(left.email, right.email)
        );
      case "domain-length-desc":
        return (
          textLength(invitationDomain(right)) -
            textLength(invitationDomain(left)) ||
          compareText(left.email, right.email)
        );
      case "validity-asc":
      case "validity-desc": {
        // ⏳ 記録なしは向きによらず後ろへ置く。
        const leftDays = invitationValidityDays(left);
        const rightDays = invitationValidityDays(right);
        if (leftDays === undefined && rightDays === undefined)
          return compareCreated(left, right, false);
        if (leftDays === undefined) return 1;
        if (rightDays === undefined) return -1;
        return (
          (query.sort === "validity-asc"
            ? leftDays - rightDays
            : rightDays - leftDays) || compareCreated(left, right, false)
        );
      }
      case "category":
        return (
          categoryOrder[invitationCategory(left)] -
            categoryOrder[invitationCategory(right)] ||
          compareCreated(left, right, false)
        );
      case "category-desc":
        return (
          categoryOrder[invitationCategory(right)] -
            categoryOrder[invitationCategory(left)] ||
          compareCreated(left, right, false)
        );
      case "created-month-asc":
      case "created-month-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const leftMonth = yearMonth(left.createdAt);
        const rightMonth = yearMonth(right.createdAt);
        if (!leftMonth && !rightMonth) return compareCreated(left, right, false);
        if (!leftMonth) return 1;
        if (!rightMonth) return -1;
        return (
          (query.sort === "created-month-asc"
            ? leftMonth.localeCompare(rightMonth)
            : rightMonth.localeCompare(leftMonth)) ||
          compareCreated(left, right, false)
        );
      }
      case "expires-month-asc":
        return (
          (yearMonth(left.expiresAt) || "").localeCompare(
            yearMonth(right.expiresAt) || "",
          ) || left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-month-desc":
        return (
          (yearMonth(right.expiresAt) || "").localeCompare(
            yearMonth(left.expiresAt) || "",
          ) || left.expiresAt.localeCompare(right.expiresAt)
        );
      case "local-length-asc":
        return (
          textLength(invitationLocal(left)) -
            textLength(invitationLocal(right)) ||
          compareText(left.email, right.email)
        );
      case "local-length-desc":
        return (
          textLength(invitationLocal(right)) -
            textLength(invitationLocal(left)) ||
          compareText(left.email, right.email)
        );
      default:
        return compareCreated(left, right, false);
    }
  });
  // 🗓️ 年月（UTC）の集計。記録なし・読めない日時は含めない。
  const monthCounts = (values: Array<string | undefined>) => {
    const counts = new Map<string, number>();
    for (const month of values)
      if (month) counts.set(month, (counts.get(month) || 0) + 1);
    return [...counts.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([month, count]) => ({ month, count }));
  };
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  return {
    invitations: page,
    total: filtered.length,
    totalAll: invitations.length,
    roles: (["editor", "viewer"] as const).map((role) => ({
      role,
      count: invitations.filter((invitation) => invitation.role === role)
        .length,
    })),
    statuses: (["active", "expired"] as const).map((status) => ({
      status,
      count: invitations.filter(
        (invitation) => invitation.status === status,
      ).length,
    })),
    domains: [...new Set(invitations.map(invitationDomain).filter(Boolean))]
      .sort()
      .map((domain) => ({
        domain,
        count: invitations.filter(
          (invitation) => invitationDomain(invitation) === domain,
        ).length,
      })),
    createdRecords: (["recorded", "missing"] as const).map((record) => ({
      record,
      count: invitations.filter((invitation) =>
        record === "recorded"
          ? Boolean(invitation.createdAt)
          : !invitation.createdAt,
      ).length,
    })),
    // 🗓️ 発行年（UTC）の集計。記録なしは含めない。
    years: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const year = invitationCreatedYear(invitation);
        if (year !== undefined) counts.set(year, (counts.get(year) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([year, count]) => ({ year, count }));
    })(),
    // 🧩 ロール×状態の複合区分の集計。
    lifecycles: (
      [
        "editor-active",
        "viewer-active",
        "editor-expired",
        "viewer-expired",
      ] as const
    ).map((lifecycle) => ({
      lifecycle,
      count: invitations.filter(
        (invitation) => invitationLifecycle(invitation) === lifecycle,
      ).length,
    })),
    // 🧩 記録区分（状態×発行日時記録）の集計。
    categories: (
      [
        "active-recorded",
        "active-missing",
        "expired-recorded",
        "expired-missing",
      ] as const
    ).map((category) => ({
      category,
      count: invitations.filter(
        (invitation) => invitationCategory(invitation) === category,
      ).length,
    })),
    // 🗓️ 発行年月・期限年月（UTC）の集計。
    createdMonths: monthCounts(
      invitations.map((invitation) => yearMonth(invitation.createdAt)),
    ),
    expiresMonths: monthCounts(
      invitations.map((invitation) => yearMonth(invitation.expiresAt)),
    ),
    // 🗓️ 期限年（UTC）の集計。
    expiryYears: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const year = invitationExpiresYear(invitation);
        if (!Number.isNaN(year)) counts.set(year, (counts.get(year) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([year, count]) => ({ year, count }));
    })(),
  };
}
