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
  // 🗓️ 参加月（UTC、1〜12）の完全一致と除外。
  joinedMonth?: number;
  excludeJoinedMonth?: number;
  // 📧 メール全体と @ より前の文字数（コードポイント数）の範囲。
  minEmailLength?: number;
  maxEmailLength?: number;
  minLocalLength?: number;
  maxLocalLength?: number;
  // 🔐 権限区分（manager は owner/editor、viewer は viewer）と除外。
  privilege?: "manager" | "viewer";
  excludePrivilege?: "manager" | "viewer";
  // 🧩 複合区分（権限区分×ドメイン共有）と除外。
  // 共有は同じドメインのメンバーが他にもいること。
  lifecycle?:
    | "manager-shared"
    | "manager-unique"
    | "viewer-shared"
    | "viewer-unique";
  excludeLifecycle?:
    | "manager-shared"
    | "manager-unique"
    | "viewer-shared"
    | "viewer-unique";
  // 🗓️ 参加年月（UTC、YYYY-MM）と除外。
  joinedYearMonth?: string;
  excludeJoinedYearMonth?: string;
  // 🔤 IDとドメインの文字数（コードポイント数）の範囲。
  minIdLength?: number;
  maxIdLength?: number;
  minDomainLength?: number;
  maxDomainLength?: number;
  // 🧩 状態区分（ロール×ドメイン共有）と除外。
  category?: "owner-shared" | "owner-unique" | "editor-shared" | "editor-unique" | "viewer-shared" | "viewer-unique";
  excludeCategory?: "owner-shared" | "owner-unique" | "editor-shared" | "editor-unique" | "viewer-shared" | "viewer-unique";
  // 🗓️ 参加曜日（UTC、0=日曜〜6=土曜）と除外。
  joinedWeekday?: number;
  excludeJoinedWeekday?: number;
  // 🗓️ 参加日（UTC、1〜31）と除外。
  joinedDay?: number;
  excludeJoinedDay?: number;
  // 🔤 名前とメールの合計、最長項目、ドメインのラベル数の範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minDomainLabels?: number;
  maxDomainLabels?: number;
  // 🧩 詳細区分（ロール×ドメイン共有×ドメイン形状）と除外。
  // 形状は multi がラベル3つ以上、single が2つ以下（ドメインなし含む）。
  detailCategory?: "owner-shared-multi" | "owner-shared-single" | "owner-unique-multi" | "owner-unique-single" | "editor-shared-multi" | "editor-shared-single" | "editor-unique-multi" | "editor-unique-single" | "viewer-shared-multi" | "viewer-shared-single" | "viewer-unique-multi" | "viewer-unique-single";
  excludeDetailCategory?: "owner-shared-multi" | "owner-shared-single" | "owner-unique-multi" | "owner-unique-single" | "editor-shared-multi" | "editor-shared-single" | "editor-unique-multi" | "editor-unique-single" | "viewer-shared-multi" | "viewer-shared-single" | "viewer-unique-multi" | "viewer-unique-single";
  // 🗓️ 参加時（UTC、0〜23）と除外。
  joinedHour?: number;
  excludeJoinedHour?: number;
  // 🔤 名前・メール・IDの合計と最短項目の文字数範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外。
  // spaced は名前に空白を含む、compact は含まない。
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  // 🗓️ 参加分（UTC、0〜59）と除外。
  joinedMinute?: number;
  excludeJoinedMinute?: number;
  // 🔤 最長項目と最短項目の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×@より前のドットの有無）と除外。
  // dotted は @ より前にドットを含む、plain は含まない。
  fullCategory?: string;
  excludeFullCategory?: string;
  // 🗓️ 参加秒（UTC、0〜59）と除外。
  joinedSecond?: number;
  excludeJoinedSecond?: number;
  // 🔤 名前・メール・IDの中央値項目の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords?: number;
  maxNameWords?: number;
  // 🧩 完全区分（全区分×ドメインの数字の有無）と除外。
  // domain-digit はドメインに数字を含む、domain-nodigit は含まない。
  completeCategory?: string;
  excludeCompleteCategory?: string;
  // 🗓️ 参加ミリ秒（UTC、0〜999）と除外。
  joinedMillisecond?: number;
  excludeJoinedMillisecond?: number;
  // 📧 トップレベルドメインの文字数の完全一致と除外。
  tldLength?: number;
  excludeTldLength?: number;
  // 🔤 @より前の区分数、メールの単語数、名前の最長単語の文字数の範囲。
  minLocalSegments?: number;
  maxLocalSegments?: number;
  minEmailWords?: number;
  maxEmailWords?: number;
  minNameLongestWordLength?: number;
  maxNameLongestWordLength?: number;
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
    | "email-length-desc"
    | "id-asc"
    | "id-desc"
    | "local-length-asc"
    | "local-length-desc"
    | "manager-first"
    | "viewer-first"
    | "joined-month-asc"
    | "joined-month-desc"
    | "lifecycle"
    | "lifecycle-desc"
    | "joined-year-month-asc"
    | "joined-year-month-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "domain-length-asc"
    | "domain-length-desc"
    | "category"
    | "category-desc"
    | "joined-weekday-asc"
    | "joined-weekday-desc"
    | "joined-day-asc"
    | "joined-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "domain-labels-asc"
    | "domain-labels-desc"
    | "detail-category"
    | "detail-category-desc"
    | "joined-hour-asc"
    | "joined-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "joined-minute-asc"
    | "joined-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "joined-second-asc"
    | "joined-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc"
    | "complete-category"
    | "complete-category-desc"
    | "joined-millisecond-asc"
    | "joined-millisecond-desc"
    | "tld-length-asc"
    | "tld-length-desc"
    | "local-segments-asc"
    | "local-segments-desc"
    | "email-words-asc"
    | "email-words-desc"
    | "name-longest-word-asc"
    | "name-longest-word-desc";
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

// 🗓️ 参加月（UTC、1〜12）。読めない日時は undefined にする。
function joinedMonth(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMonth() + 1;
}

// 📧 @ より前の文字数。@ が無ければメール全体を数える。
function localLength(member: User): number {
  const at = member.email.lastIndexOf("@");
  return [...(at < 0 ? member.email : member.email.slice(0, at))].length;
}

// 🔐 権限区分。owner/editor は管理側、viewer は閲覧側とする。
function privilege(member: User): "manager" | "viewer" {
  return member.role === "viewer" ? "viewer" : "manager";
}

// 🗓️ 参加年月（UTC、YYYY-MM）。読めない日時は undefined にする。
function joinedYearMonth(member: User): string | undefined {
  const date = new Date(member.createdAt);
  if (Number.isNaN(date.getTime())) return undefined;
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🗓️ 参加曜日（UTC、0=日曜）。読めない日時は undefined にする。
function joinedWeekday(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDay();
}

// 🗓️ 参加日（UTC、1〜31）。読めない日時は undefined にする。
function joinedDay(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDate();
}

// 🔤 名前とメールの合計文字数（コードポイント数）。
function totalLength(member: User): number {
  return nameLength(member) + [...member.email].length;
}

// 🔤 名前・メール・ID のうち最長の文字数（コードポイント数）。
function longestLength(member: User): number {
  return Math.max(
    nameLength(member),
    [...member.email].length,
    [...member.id].length,
  );
}

// 🗓️ 参加時（UTC、0〜23）。読めない日時は undefined にする。
function joinedHour(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

// 🔤 名前・メール・ID の合計文字数（コードポイント数）。
function combinedLength(member: User): number {
  return totalLength(member) + [...member.id].length;
}

// 🔤 名前・メール・ID のうち最短の文字数（コードポイント数）。
function shortestLength(member: User): number {
  return Math.min(
    nameLength(member),
    [...member.email].length,
    [...member.id].length,
  );
}

// 🗓️ 参加分（UTC、0〜59）。読めない日時は undefined にする。
function joinedMinute(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

// 🔤 最長項目と最短項目の文字数差（コードポイント数）。
function lengthSpread(member: User): number {
  return longestLength(member) - shortestLength(member);
}

// 🗓️ 参加秒（UTC、0〜59）。読めない日時は undefined にする。
function joinedSecond(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCSeconds();
}

// 🔤 名前・メール・ID の中央値項目の文字数（コードポイント数）。
function medianLength(member: User): number {
  const lengths = [
    nameLength(member),
    [...member.email].length,
    [...member.id].length,
  ].sort((left, right) => left - right);
  return lengths[1];
}

// 🔤 名前の単語数。空白で区切った空でない部分を数える。
function nameWords(member: User): number {
  return member.name.split(/\s+/).filter(Boolean).length;
}

// 🗓️ 参加ミリ秒（UTC、0〜999）。読めない日時は undefined にする。
function joinedMillisecond(member: User): number | undefined {
  const date = new Date(member.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMilliseconds();
}

// 📧 トップレベルドメインの文字数。ドメインが無ければ 0 とする。
function tldLength(member: User): number {
  const domain = emailDomain(member);
  return domain ? [...domain.split(".").at(-1)!].length : 0;
}

// 🔤 @より前の区分数。ドット・アンダースコア・ハイフン・プラスで区切る。
function localSegments(member: User): number {
  const at = member.email.lastIndexOf("@");
  const local = at < 0 ? member.email : member.email.slice(0, at);
  return local.split(/[._+\-]+/).filter(Boolean).length;
}

// 🔤 メールの単語数。英数字以外の区切りで分けた部分を数える。
function emailWords(member: User): number {
  return member.email.split(/[^\p{L}\p{N}]+/u).filter(Boolean).length;
}

// 🔤 名前の最長単語の文字数。単語が無ければ 0 とする。
function nameLongestWordLength(member: User): number {
  return Math.max(
    0,
    ...member.name.split(/\s+/).filter(Boolean).map((word) => [...word].length),
  );
}

// 📧 ドメインに数字を含むかどうか。
function domainDigit(member: User): boolean {
  return /\d/.test(emailDomain(member));
}

// 📧 @ より前にドットを含むかどうか。
function localDotted(member: User): boolean {
  const at = member.email.lastIndexOf("@");
  return (at < 0 ? member.email : member.email.slice(0, at)).includes(".");
}

// 📧 ドメインのラベル数。ドメインが無ければ 0 とする。
function domainLabels(member: User): number {
  const domain = emailDomain(member);
  return domain ? domain.split(".").length : 0;
}

// 🧩 状態区分の並び。owner・共有を先に置く。
const categoryOrder = [
  "owner-shared",
  "owner-unique",
  "editor-shared",
  "editor-unique",
  "viewer-shared",
  "viewer-unique",
] as const;

// 🧩 詳細区分の並び。ロール→共有→形状（multi 先）の順に置く。
const detailCategoryOrder = [
  "owner-shared-multi",
  "owner-shared-single",
  "owner-unique-multi",
  "owner-unique-single",
  "editor-shared-multi",
  "editor-shared-single",
  "editor-unique-multi",
  "editor-unique-single",
  "viewer-shared-multi",
  "viewer-shared-single",
  "viewer-unique-multi",
  "viewer-unique-single",
] as const;

// 🧩 拡張区分の並び。詳細区分の順に、空白ありを先に置く。
const extendedCategoryOrder = detailCategoryOrder.flatMap((detail) => [
  `${detail}-spaced`,
  `${detail}-compact`,
]);

// 🧩 全区分の並び。拡張区分の順に、ドットありを先に置く。
const fullCategoryOrder = extendedCategoryOrder.flatMap((extended) => [
  `${extended}-dotted`,
  `${extended}-plain`,
]);

// 🧩 完全区分の並び。全区分の順に、ドメインに数字ありを先に置く。
const completeCategoryOrder = fullCategoryOrder.flatMap((full) => [
  `${full}-domain-digit`,
  `${full}-domain-nodigit`,
]);

// 🧩 複合区分の並び。管理側・共有を先に置く。
const lifecycleOrder = [
  "manager-shared",
  "manager-unique",
  "viewer-shared",
  "viewer-unique",
] as const;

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
  // 🧩 ドメイン共有の判定は絞り込み前の全件から数える。
  const domainTotals = new Map<string, number>();
  for (const member of members) {
    const value = emailDomain(member);
    if (value) domainTotals.set(value, (domainTotals.get(value) || 0) + 1);
  }
  const lifecycle = (member: User) =>
    `${privilege(member)}-${
      (domainTotals.get(emailDomain(member)) || 0) > 1 ? "shared" : "unique"
    }` as (typeof lifecycleOrder)[number];
  const category = (member: User) =>
    `${member.role}-${
      (domainTotals.get(emailDomain(member)) || 0) > 1 ? "shared" : "unique"
    }` as (typeof categoryOrder)[number];
  const detailCategory = (member: User) =>
    `${category(member)}-${domainLabels(member) >= 3 ? "multi" : "single"}` as (typeof detailCategoryOrder)[number];
  const extendedCategory = (member: User) =>
    `${detailCategory(member)}-${/\s/.test(member.name) ? "spaced" : "compact"}`;
  const fullCategory = (member: User) =>
    `${extendedCategory(member)}-${localDotted(member) ? "dotted" : "plain"}`;
  const completeCategory = (member: User) =>
    `${fullCategory(member)}-${domainDigit(member) ? "domain-digit" : "domain-nodigit"}`;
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
    if (
      query.joinedMonth !== undefined &&
      joinedMonth(member) !== query.joinedMonth
    )
      return false;
    if (
      query.excludeJoinedMonth !== undefined &&
      joinedMonth(member) === query.excludeJoinedMonth
    )
      return false;
    if (
      query.minEmailLength !== undefined &&
      [...member.email].length < query.minEmailLength
    )
      return false;
    if (
      query.maxEmailLength !== undefined &&
      [...member.email].length > query.maxEmailLength
    )
      return false;
    if (
      query.minLocalLength !== undefined &&
      localLength(member) < query.minLocalLength
    )
      return false;
    if (
      query.maxLocalLength !== undefined &&
      localLength(member) > query.maxLocalLength
    )
      return false;
    if (query.privilege && privilege(member) !== query.privilege)
      return false;
    if (
      query.excludePrivilege &&
      privilege(member) === query.excludePrivilege
    )
      return false;
    if (query.lifecycle && lifecycle(member) !== query.lifecycle)
      return false;
    if (
      query.excludeLifecycle &&
      lifecycle(member) === query.excludeLifecycle
    )
      return false;
    if (
      query.joinedYearMonth &&
      joinedYearMonth(member) !== query.joinedYearMonth
    )
      return false;
    if (
      query.excludeJoinedYearMonth &&
      joinedYearMonth(member) === query.excludeJoinedYearMonth
    )
      return false;
    if (
      query.minIdLength !== undefined &&
      [...member.id].length < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      [...member.id].length > query.maxIdLength
    )
      return false;
    if (
      query.minDomainLength !== undefined &&
      [...emailDomain(member)].length < query.minDomainLength
    )
      return false;
    if (
      query.maxDomainLength !== undefined &&
      [...emailDomain(member)].length > query.maxDomainLength
    )
      return false;
    if (query.category && category(member) !== query.category) return false;
    if (query.excludeCategory && category(member) === query.excludeCategory)
      return false;
    if (
      query.joinedWeekday !== undefined &&
      joinedWeekday(member) !== query.joinedWeekday
    )
      return false;
    if (
      query.excludeJoinedWeekday !== undefined &&
      joinedWeekday(member) === query.excludeJoinedWeekday
    )
      return false;
    if (
      query.joinedDay !== undefined &&
      joinedDay(member) !== query.joinedDay
    )
      return false;
    if (
      query.excludeJoinedDay !== undefined &&
      joinedDay(member) === query.excludeJoinedDay
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      totalLength(member) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(member) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(member) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(member) > query.maxLongestLength
    )
      return false;
    if (
      query.minDomainLabels !== undefined &&
      domainLabels(member) < query.minDomainLabels
    )
      return false;
    if (
      query.maxDomainLabels !== undefined &&
      domainLabels(member) > query.maxDomainLabels
    )
      return false;
    if (query.detailCategory && detailCategory(member) !== query.detailCategory)
      return false;
    if (
      query.excludeDetailCategory &&
      detailCategory(member) === query.excludeDetailCategory
    )
      return false;
    if (
      query.joinedHour !== undefined &&
      joinedHour(member) !== query.joinedHour
    )
      return false;
    if (
      query.excludeJoinedHour !== undefined &&
      joinedHour(member) === query.excludeJoinedHour
    )
      return false;
    if (
      query.minCombinedLength !== undefined &&
      combinedLength(member) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      combinedLength(member) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(member) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(member) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      extendedCategory(member) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedCategory(member) === query.excludeExtendedCategory
    )
      return false;
    if (
      query.joinedMinute !== undefined &&
      joinedMinute(member) !== query.joinedMinute
    )
      return false;
    if (
      query.excludeJoinedMinute !== undefined &&
      joinedMinute(member) === query.excludeJoinedMinute
    )
      return false;
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(member) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(member) > query.maxLengthSpread
    )
      return false;
    if (query.fullCategory && fullCategory(member) !== query.fullCategory)
      return false;
    if (
      query.excludeFullCategory &&
      fullCategory(member) === query.excludeFullCategory
    )
      return false;
    if (
      query.joinedSecond !== undefined &&
      joinedSecond(member) !== query.joinedSecond
    )
      return false;
    if (
      query.excludeJoinedSecond !== undefined &&
      joinedSecond(member) === query.excludeJoinedSecond
    )
      return false;
    if (
      query.minMedianLength !== undefined &&
      medianLength(member) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(member) > query.maxMedianLength
    )
      return false;
    if (
      query.minNameWords !== undefined &&
      nameWords(member) < query.minNameWords
    )
      return false;
    if (
      query.maxNameWords !== undefined &&
      nameWords(member) > query.maxNameWords
    )
      return false;
    if (
      query.completeCategory &&
      completeCategory(member) !== query.completeCategory
    )
      return false;
    if (
      query.excludeCompleteCategory &&
      completeCategory(member) === query.excludeCompleteCategory
    )
      return false;
    if (
      query.joinedMillisecond !== undefined &&
      joinedMillisecond(member) !== query.joinedMillisecond
    )
      return false;
    if (
      query.excludeJoinedMillisecond !== undefined &&
      joinedMillisecond(member) === query.excludeJoinedMillisecond
    )
      return false;
    if (query.tldLength !== undefined && tldLength(member) !== query.tldLength)
      return false;
    if (
      query.excludeTldLength !== undefined &&
      tldLength(member) === query.excludeTldLength
    )
      return false;
    if (
      query.minLocalSegments !== undefined &&
      localSegments(member) < query.minLocalSegments
    )
      return false;
    if (
      query.maxLocalSegments !== undefined &&
      localSegments(member) > query.maxLocalSegments
    )
      return false;
    if (
      query.minEmailWords !== undefined &&
      emailWords(member) < query.minEmailWords
    )
      return false;
    if (
      query.maxEmailWords !== undefined &&
      emailWords(member) > query.maxEmailWords
    )
      return false;
    if (
      query.minNameLongestWordLength !== undefined &&
      nameLongestWordLength(member) < query.minNameLongestWordLength
    )
      return false;
    if (
      query.maxNameLongestWordLength !== undefined &&
      nameLongestWordLength(member) > query.maxNameLongestWordLength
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
      case "id-asc":
        return left.id.localeCompare(right.id) || byJoined(left, right);
      case "id-desc":
        return right.id.localeCompare(left.id) || byJoined(left, right);
      case "local-length-asc":
        return localLength(left) - localLength(right) || byJoined(left, right);
      case "local-length-desc":
        return localLength(right) - localLength(left) || byJoined(left, right);
      case "manager-first":
        return (
          (privilege(left) === "manager" ? 0 : 1) -
            (privilege(right) === "manager" ? 0 : 1) ||
          byJoined(left, right)
        );
      case "viewer-first":
        return (
          (privilege(left) === "viewer" ? 0 : 1) -
            (privilege(right) === "viewer" ? 0 : 1) ||
          byJoined(left, right)
        );
      case "joined-month-asc":
        return (
          (joinedMonth(left) ?? 13) - (joinedMonth(right) ?? 13) ||
          byJoined(left, right)
        );
      case "joined-month-desc":
        return (
          (joinedMonth(right) ?? 0) - (joinedMonth(left) ?? 0) ||
          byJoined(left, right)
        );
      case "lifecycle":
        return (
          lifecycleOrder.indexOf(lifecycle(left)) -
            lifecycleOrder.indexOf(lifecycle(right)) ||
          byJoined(left, right)
        );
      case "lifecycle-desc":
        return (
          lifecycleOrder.indexOf(lifecycle(right)) -
            lifecycleOrder.indexOf(lifecycle(left)) ||
          byJoined(left, right)
        );
      case "joined-year-month-asc":
        return (
          (joinedYearMonth(left) ?? "9999-99").localeCompare(
            joinedYearMonth(right) ?? "9999-99",
          ) || byJoined(left, right)
        );
      case "joined-year-month-desc":
        return (
          (joinedYearMonth(right) ?? "").localeCompare(
            joinedYearMonth(left) ?? "",
          ) || byJoined(left, right)
        );
      case "id-length-asc":
        return [...left.id].length - [...right.id].length || byJoined(left, right);
      case "id-length-desc":
        return [...right.id].length - [...left.id].length || byJoined(left, right);
      case "domain-length-asc":
        return (
          [...emailDomain(left)].length - [...emailDomain(right)].length ||
          byJoined(left, right)
        );
      case "domain-length-desc":
        return (
          [...emailDomain(right)].length - [...emailDomain(left)].length ||
          byJoined(left, right)
        );
      case "category":
        return (
          categoryOrder.indexOf(category(left)) -
            categoryOrder.indexOf(category(right)) ||
          byJoined(left, right)
        );
      case "category-desc":
        return (
          categoryOrder.indexOf(category(right)) -
            categoryOrder.indexOf(category(left)) ||
          byJoined(left, right)
        );
      // 🗓️ 読めない日時は向きによらず後ろへ置く。
      case "joined-weekday-asc":
        return (
          (joinedWeekday(left) ?? 7) - (joinedWeekday(right) ?? 7) ||
          byJoined(left, right)
        );
      case "joined-weekday-desc":
        return (
          (joinedWeekday(right) ?? -1) - (joinedWeekday(left) ?? -1) ||
          byJoined(left, right)
        );
      case "joined-day-asc":
        return (
          (joinedDay(left) ?? 32) - (joinedDay(right) ?? 32) ||
          byJoined(left, right)
        );
      case "joined-day-desc":
        return (
          (joinedDay(right) ?? 0) - (joinedDay(left) ?? 0) ||
          byJoined(left, right)
        );
      case "total-length-asc":
        return totalLength(left) - totalLength(right) || byJoined(left, right);
      case "total-length-desc":
        return totalLength(right) - totalLength(left) || byJoined(left, right);
      case "longest-length-asc":
        return (
          longestLength(left) - longestLength(right) || byJoined(left, right)
        );
      case "longest-length-desc":
        return (
          longestLength(right) - longestLength(left) || byJoined(left, right)
        );
      case "domain-labels-asc":
        return domainLabels(left) - domainLabels(right) || byJoined(left, right);
      case "domain-labels-desc":
        return domainLabels(right) - domainLabels(left) || byJoined(left, right);
      case "detail-category":
        return (
          detailCategoryOrder.indexOf(detailCategory(left)) -
            detailCategoryOrder.indexOf(detailCategory(right)) ||
          byJoined(left, right)
        );
      case "detail-category-desc":
        return (
          detailCategoryOrder.indexOf(detailCategory(right)) -
            detailCategoryOrder.indexOf(detailCategory(left)) ||
          byJoined(left, right)
        );
      // 🗓️ 読めない日時は向きによらず後ろへ置く。
      case "joined-hour-asc":
        return (
          (joinedHour(left) ?? 24) - (joinedHour(right) ?? 24) ||
          byJoined(left, right)
        );
      case "joined-hour-desc":
        return (
          (joinedHour(right) ?? -1) - (joinedHour(left) ?? -1) ||
          byJoined(left, right)
        );
      case "combined-length-asc":
        return combinedLength(left) - combinedLength(right) || byJoined(left, right);
      case "combined-length-desc":
        return combinedLength(right) - combinedLength(left) || byJoined(left, right);
      case "shortest-length-asc":
        return shortestLength(left) - shortestLength(right) || byJoined(left, right);
      case "shortest-length-desc":
        return shortestLength(right) - shortestLength(left) || byJoined(left, right);
      case "extended-category":
        return (
          extendedCategoryOrder.indexOf(extendedCategory(left)) -
            extendedCategoryOrder.indexOf(extendedCategory(right)) ||
          byJoined(left, right)
        );
      case "extended-category-desc":
        return (
          extendedCategoryOrder.indexOf(extendedCategory(right)) -
            extendedCategoryOrder.indexOf(extendedCategory(left)) ||
          byJoined(left, right)
        );
      // 🗓️ 読めない日時は向きによらず後ろへ置く。
      case "joined-minute-asc":
        return (
          (joinedMinute(left) ?? 60) - (joinedMinute(right) ?? 60) ||
          byJoined(left, right)
        );
      case "joined-minute-desc":
        return (
          (joinedMinute(right) ?? -1) - (joinedMinute(left) ?? -1) ||
          byJoined(left, right)
        );
      case "length-spread-asc":
        return lengthSpread(left) - lengthSpread(right) || byJoined(left, right);
      case "length-spread-desc":
        return lengthSpread(right) - lengthSpread(left) || byJoined(left, right);
      case "full-category":
        return (
          fullCategoryOrder.indexOf(fullCategory(left)) -
            fullCategoryOrder.indexOf(fullCategory(right)) ||
          byJoined(left, right)
        );
      case "full-category-desc":
        return (
          fullCategoryOrder.indexOf(fullCategory(right)) -
            fullCategoryOrder.indexOf(fullCategory(left)) ||
          byJoined(left, right)
        );
      // 🗓️ 読めない日時は向きによらず後ろへ置く。
      case "joined-second-asc":
        return (
          (joinedSecond(left) ?? 60) - (joinedSecond(right) ?? 60) ||
          byJoined(left, right)
        );
      case "joined-second-desc":
        return (
          (joinedSecond(right) ?? -1) - (joinedSecond(left) ?? -1) ||
          byJoined(left, right)
        );
      case "median-length-asc":
        return medianLength(left) - medianLength(right) || byJoined(left, right);
      case "median-length-desc":
        return medianLength(right) - medianLength(left) || byJoined(left, right);
      case "name-words-asc":
        return nameWords(left) - nameWords(right) || byJoined(left, right);
      case "name-words-desc":
        return nameWords(right) - nameWords(left) || byJoined(left, right);
      case "complete-category":
        return (
          completeCategoryOrder.indexOf(completeCategory(left)) -
            completeCategoryOrder.indexOf(completeCategory(right)) ||
          byJoined(left, right)
        );
      case "complete-category-desc":
        return (
          completeCategoryOrder.indexOf(completeCategory(right)) -
            completeCategoryOrder.indexOf(completeCategory(left)) ||
          byJoined(left, right)
        );
      // 🗓️ 読めない日時は向きによらず後ろへ置く。
      case "joined-millisecond-asc":
        return (
          (joinedMillisecond(left) ?? 1000) -
            (joinedMillisecond(right) ?? 1000) ||
          byJoined(left, right)
        );
      case "joined-millisecond-desc":
        return (
          (joinedMillisecond(right) ?? -1) -
            (joinedMillisecond(left) ?? -1) ||
          byJoined(left, right)
        );
      case "tld-length-asc":
        return tldLength(left) - tldLength(right) || byJoined(left, right);
      case "tld-length-desc":
        return tldLength(right) - tldLength(left) || byJoined(left, right);
      case "local-segments-asc":
        return localSegments(left) - localSegments(right) || byJoined(left, right);
      case "local-segments-desc":
        return localSegments(right) - localSegments(left) || byJoined(left, right);
      case "email-words-asc":
        return emailWords(left) - emailWords(right) || byJoined(left, right);
      case "email-words-desc":
        return emailWords(right) - emailWords(left) || byJoined(left, right);
      case "name-longest-word-asc":
        return (
          nameLongestWordLength(left) - nameLongestWordLength(right) ||
          byJoined(left, right)
        );
      case "name-longest-word-desc":
        return (
          nameLongestWordLength(right) - nameLongestWordLength(left) ||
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
  const monthCounts = new Map<number, number>();
  const yearMonthCounts = new Map<string, number>();
  const weekdayCounts = new Map<number, number>();
  const dayCounts = new Map<number, number>();
  const hourCounts = new Map<number, number>();
  const minuteCounts = new Map<number, number>();
  const secondCounts = new Map<number, number>();
  const millisecondCounts = new Map<number, number>();
  const tldLengthCounts = new Map<number, number>();
  for (const member of members) {
    const value = emailDomain(member);
    if (value) domainCounts.set(value, (domainCounts.get(value) || 0) + 1);
    const year = joinedYear(member);
    if (year !== undefined) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
    const month = joinedMonth(member);
    if (month !== undefined)
      monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
    const yearMonth = joinedYearMonth(member);
    if (yearMonth)
      yearMonthCounts.set(yearMonth, (yearMonthCounts.get(yearMonth) || 0) + 1);
    const weekday = joinedWeekday(member);
    if (weekday !== undefined)
      weekdayCounts.set(weekday, (weekdayCounts.get(weekday) || 0) + 1);
    const day = joinedDay(member);
    if (day !== undefined) dayCounts.set(day, (dayCounts.get(day) || 0) + 1);
    const hour = joinedHour(member);
    if (hour !== undefined) hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
    const minute = joinedMinute(member);
    if (minute !== undefined)
      minuteCounts.set(minute, (minuteCounts.get(minute) || 0) + 1);
    const second = joinedSecond(member);
    if (second !== undefined)
      secondCounts.set(second, (secondCounts.get(second) || 0) + 1);
    const millisecond = joinedMillisecond(member);
    if (millisecond !== undefined)
      millisecondCounts.set(
        millisecond,
        (millisecondCounts.get(millisecond) || 0) + 1,
      );
    const tld = tldLength(member);
    tldLengthCounts.set(tld, (tldLengthCounts.get(tld) || 0) + 1);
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
    months: [...monthCounts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((left, right) => left.month - right.month),
    privileges: (["manager", "viewer"] as const).map((value) => ({
      privilege: value,
      count: members.filter((member) => privilege(member) === value).length,
    })),
    lifecycles: lifecycleOrder.map((value) => ({
      lifecycle: value,
      count: members.filter((member) => lifecycle(member) === value).length,
    })),
    yearMonths: [...yearMonthCounts.entries()]
      .map(([month, count]) => ({ month, count }))
      .sort((left, right) => right.month.localeCompare(left.month)),
    categories: categoryOrder.map((value) => ({
      category: value,
      count: members.filter((member) => category(member) === value).length,
    })),
    weekdays: [...weekdayCounts.entries()]
      .map(([weekday, count]) => ({ weekday, count }))
      .sort((left, right) => left.weekday - right.weekday),
    days: [...dayCounts.entries()]
      .map(([day, count]) => ({ day, count }))
      .sort((left, right) => left.day - right.day),
    detailCategories: detailCategoryOrder.map((value) => ({
      detailCategory: value,
      count: members.filter((member) => detailCategory(member) === value).length,
    })),
    hours: [...hourCounts.entries()]
      .map(([hour, count]) => ({ hour, count }))
      .sort((left, right) => left.hour - right.hour),
    extendedCategories: extendedCategoryOrder.map((value) => ({
      extendedCategory: value,
      count: members.filter((member) => extendedCategory(member) === value)
        .length,
    })),
    minutes: [...minuteCounts.entries()]
      .map(([minute, count]) => ({ minute, count }))
      .sort((left, right) => left.minute - right.minute),
    fullCategories: fullCategoryOrder.map((value) => ({
      fullCategory: value,
      count: members.filter((member) => fullCategory(member) === value).length,
    })),
    seconds: [...secondCounts.entries()]
      .map(([second, count]) => ({ second, count }))
      .sort((left, right) => left.second - right.second),
    completeCategories: completeCategoryOrder.map((value) => ({
      completeCategory: value,
      count: members.filter((member) => completeCategory(member) === value)
        .length,
    })),
    milliseconds: [...millisecondCounts.entries()]
      .map(([millisecond, count]) => ({ millisecond, count }))
      .sort((left, right) => left.millisecond - right.millisecond),
    tldLengths: [...tldLengthCounts.entries()]
      .map(([tldLength, count]) => ({ tldLength, count }))
      .sort((left, right) => left.tldLength - right.tldLength),
  };
}
