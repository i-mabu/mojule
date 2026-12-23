// 👥 メンバー一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形のメンバーだけを検索・集計・並び替えする。

import type { User } from "./auth";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

export type MemberListMatch =
  | "all"
  | "name"
  | "email"
  | "domain"
  | "id"
  | "role";

export interface MemberListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて（ドメインを含む）。
  match?: MemberListMatch;
  role?: User["role"];
  // 🚫 除外ロール（このロールを除く）。
  excludeRole?: User["role"];
  // 📧 メールドメインの完全一致（大文字小文字は区別しない）。
  domain?: string;
  // 🚫 除外ドメイン（このドメインを除く）。
  excludeDomain?: string;
  // 🗓️ 参加年（UTC）の完全一致と除外。
  joinedYear?: number;
  excludeJoinedYear?: number;
  // 🔤 名前の文字数（コードポイント数）の範囲。
  minNameLength?: number;
  maxNameLength?: number;
  sort?:
    | "joined-asc"
    | "joined-desc"
    | "relevance"
    | "name-asc"
    | "name-desc"
    | "email-asc"
    | "email-desc"
    | "role"
    | "role-desc"
    | "domain-asc"
    | "domain-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "email-length-asc"
    | "email-length-desc";
  joinedFrom?: string;
  joinedTo?: string;
  limit?: number;
  offset?: number;
}

const roleOrder: Record<User["role"], number> = {
  owner: 0,
  editor: 1,
  viewer: 2,
};

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "ja", { sensitivity: "base" });
}

// 📧 メールアドレスのドメイン部分。小文字化して返す。
function emailDomain(member: User): string {
  const at = member.email.lastIndexOf("@");
  return at < 0 ? "" : member.email.slice(at + 1).toLowerCase();
}

// 🗓️ 参加年（UTC）。読めない日時は undefined にする。
function joinedYear(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCFullYear();
}

// 🔤 名前の文字数。絵文字なども 1 文字として数える。
function nameLength(member: User): number {
  return [...member.name].length;
}

// 🔎 キーワード対象の項目を集める。ドメインはメールとは別に数える。
function memberSearchFields(
  member: User,
  match: MemberListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "name", value: member.name.toLowerCase() },
    { kind: "email", value: member.email.toLowerCase() },
    { kind: "domain", value: emailDomain(member) },
    { kind: "id", value: member.id.toLowerCase() },
    { kind: "role", value: member.role.toLowerCase() },
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchMembers(members: User[], query: MemberListQuery) {
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const domain = query.domain?.trim().toLowerCase();
  const excludeDomain = query.excludeDomain?.trim().toLowerCase();
  const filtered = members.filter((member) => {
    if (query.role && member.role !== query.role) return false;
    if (query.excludeRole && member.role === query.excludeRole) return false;
    if (domain && emailDomain(member) !== domain) return false;
    if (excludeDomain && emailDomain(member) === excludeDomain) return false;
    if (query.joinedYear !== undefined && joinedYear(member) !== query.joinedYear)
      return false;
    if (
      query.excludeJoinedYear !== undefined &&
      joinedYear(member) === query.excludeJoinedYear
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      nameLength(member) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      nameLength(member) > query.maxNameLength
    )
      return false;
    if (query.joinedFrom && member.createdAt < query.joinedFrom) return false;
    if (query.joinedTo && member.createdAt > query.joinedTo) return false;
    if (terms.length === 0) return true;
    return keywordTermsMatch(memberSearchFields(member, match), terms);
  });
  // ↕️ 同点は参加の古い順・名前順で安定させる。
  // 関連度順は名前・メール・ドメイン・ロール・ID の順に一致を重く数える。
  const byJoined = (left: User, right: User) =>
    left.createdAt.localeCompare(right.createdAt) ||
    compareText(left.name, right.name) ||
    left.id.localeCompare(right.id);
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "joined-desc":
        return (
          right.createdAt.localeCompare(left.createdAt) ||
          compareText(left.name, right.name) ||
          left.id.localeCompare(right.id)
        );
      case "relevance": {
        const weights = { name: 40, email: 30, domain: 20, role: 15, id: 10 };
        return (
          keywordRelevanceScore(
            memberSearchFields(right, match),
            terms,
            weights,
          ) -
            keywordRelevanceScore(
              memberSearchFields(left, match),
              terms,
              weights,
            ) || byJoined(left, right)
        );
      }
      case "name-asc":
        return compareText(left.name, right.name) || byJoined(left, right);
      case "name-desc":
        return compareText(right.name, left.name) || byJoined(left, right);
      case "email-asc":
        return compareText(left.email, right.email) || byJoined(left, right);
      case "email-desc":
        return compareText(right.email, left.email) || byJoined(left, right);
      case "role":
        return (
          roleOrder[left.role] - roleOrder[right.role] ||
          compareText(left.name, right.name) ||
          byJoined(left, right)
        );
      case "role-desc":
        return (
          roleOrder[right.role] - roleOrder[left.role] ||
          compareText(left.name, right.name) ||
          byJoined(left, right)
        );
      case "domain-asc":
        return (
          compareText(emailDomain(left), emailDomain(right)) ||
          compareText(left.email, right.email) ||
          byJoined(left, right)
        );
      case "domain-desc":
        return (
          compareText(emailDomain(right), emailDomain(left)) ||
          compareText(left.email, right.email) ||
          byJoined(left, right)
        );
      case "name-length-asc":
        return nameLength(left) - nameLength(right) || byJoined(left, right);
      case "name-length-desc":
        return nameLength(right) - nameLength(left) || byJoined(left, right);
      case "email-length-asc":
        return (
          [...left.email].length - [...right.email].length ||
          byJoined(left, right)
        );
      case "email-length-desc":
        return (
          [...right.email].length - [...left.email].length ||
          byJoined(left, right)
        );
      default:
        return byJoined(left, right);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  const domainCounts = new Map<string, number>();
  const yearCounts = new Map<number, number>();
  for (const member of members) {
    const value = emailDomain(member);
    if (value) domainCounts.set(value, (domainCounts.get(value) || 0) + 1);
    const year = joinedYear(member);
    if (year !== undefined) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
  }
  return {
    members: page,
    total: filtered.length,
    totalAll: members.length,
    roles: (["owner", "editor", "viewer"] as const).map((role) => ({
      role,
      count: members.filter((member) => member.role === role).length,
    })),
    domains: [...domainCounts.entries()]
      .map(([value, count]) => ({ domain: value, count }))
      .sort(
        (left, right) =>
          right.count - left.count || compareText(left.domain, right.domain),
      ),
    years: [...yearCounts.entries()]
      .map(([year, count]) => ({ year, count }))
      .sort((left, right) => right.year - left.year),
  };
}
