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
  // 🕒 発行日時の記録の有無。
  hasCreated?: boolean;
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
    | "expired-first";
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
    if (query.hasCreated === true && !invitation.createdAt) return false;
    if (query.hasCreated === false && invitation.createdAt) return false;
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
      default:
        return compareCreated(left, right, false);
    }
  });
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
  };
}
