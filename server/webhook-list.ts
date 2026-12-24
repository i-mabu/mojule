// 🪝 Webhook トリガー一覧の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピのトリガーだけを検索・集計・並び替えする。
// トークンの秘密値は公開形に含まれないため、ここでも扱わない。

import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";
import type { WebhookTrigger } from "./triggers";

export type WebhookStatusFilter = "active" | "revoked";
export type WebhookUsageFilter = "used" | "unused";
// 🔀 状態と利用有無を組み合わせた区分。
export type WebhookLifecycleFilter =
  | "active-used"
  | "active-unused"
  | "revoked-used"
  | "revoked-unused";

export interface WebhookListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: "all" | "name" | "prefix" | "id" | "status" | "usage";
  status?: WebhookStatusFilter;
  // 🚫 除外する状態（この状態を除く）。
  excludeStatus?: WebhookStatusFilter;
  usage?: WebhookUsageFilter;
  // 🚫 除外する利用有無（この利用有無を除く）。
  excludeUsage?: WebhookUsageFilter;
  // 🔀 状態×利用有無の複合区分とその除外。
  lifecycle?: WebhookLifecycleFilter;
  excludeLifecycle?: WebhookLifecycleFilter;
  // 🗓️ 発行年（UTC）とその除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  // 🔤 名前の文字数（コードポイント数）の範囲。
  minNameLength?: number;
  maxNameLength?: number;
  // 🗓️ 最終利用年（UTC）とその除外。未利用は年の対象外。
  lastUsedYear?: number;
  excludeLastUsedYear?: number;
  // 🗓️ 失効年（UTC）とその除外。未失効は年の対象外。
  revokedYear?: number;
  excludeRevokedYear?: number;
  // 🔤 公開接頭辞の文字数（コードポイント数）の範囲。
  minPrefixLength?: number;
  maxPrefixLength?: number;
  // ⏳ 有効期間（発行から失効までの日数）の範囲。未失効は対象外。
  minLifetimeDays?: number;
  maxLifetimeDays?: number;
  // 🗓️ 発行・最終利用・失効年月（UTC、YYYY-MM）とその除外。
  // 最終利用・失効の記録が無いものは年月の対象外で、除外では残る。
  createdMonth?: string;
  excludeCreatedMonth?: string;
  lastUsedMonth?: string;
  excludeLastUsedMonth?: string;
  revokedMonth?: string;
  excludeRevokedMonth?: string;
  // 🔤 ID の文字数（コードポイント数）の範囲。
  minIdLength?: number;
  maxIdLength?: number;
  sort?:
    | "registered"
    | "name-asc"
    | "name-desc"
    | "created-desc"
    | "created-asc"
    | "last-used-desc"
    | "last-used-asc"
    | "status"
    | "relevance"
    | "prefix-asc"
    | "prefix-desc"
    | "revoked-first"
    | "used-first"
    | "unused-first"
    | "name-length-asc"
    | "name-length-desc"
    | "id-asc"
    | "id-desc"
    | "lifecycle"
    | "revoked-desc"
    | "revoked-asc"
    | "lifecycle-desc"
    | "prefix-length-asc"
    | "prefix-length-desc"
    | "lifetime-asc"
    | "lifetime-desc"
    | "created-month-asc"
    | "created-month-desc"
    | "last-used-month-asc"
    | "last-used-month-desc"
    | "revoked-month-asc"
    | "revoked-month-desc"
    | "id-length-asc"
    | "id-length-desc";
  createdFrom?: string;
  createdTo?: string;
  lastUsedFrom?: string;
  lastUsedTo?: string;
  revokedFrom?: string;
  revokedTo?: string;
  limit?: number;
  offset?: number;
}

const statuses: WebhookStatusFilter[] = ["active", "revoked"];
const usages: WebhookUsageFilter[] = ["used", "unused"];
const lifecycles: WebhookLifecycleFilter[] = [
  "active-used",
  "active-unused",
  "revoked-used",
  "revoked-unused",
];

function statusOf(trigger: WebhookTrigger): WebhookStatusFilter {
  return trigger.revokedAt ? "revoked" : "active";
}

function usageOf(trigger: WebhookTrigger): WebhookUsageFilter {
  return trigger.lastUsedAt ? "used" : "unused";
}

function lifecycleOf(trigger: WebhookTrigger): WebhookLifecycleFilter {
  return `${statusOf(trigger)}-${usageOf(trigger)}` as WebhookLifecycleFilter;
}

// 🗓️ 発行年は UTC の年で数える。
function createdYearOf(trigger: WebhookTrigger): number {
  return new Date(trigger.createdAt).getUTCFullYear();
}

// 🔤 名前の文字数はコードポイント数で数える。
function nameLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.name].length;
}

// 🗓️ 最終利用年・失効年は UTC の年で数え、記録が無ければ対象外にする。
function lastUsedYearOf(trigger: WebhookTrigger): number | undefined {
  return trigger.lastUsedAt
    ? new Date(trigger.lastUsedAt).getUTCFullYear()
    : undefined;
}

function revokedYearOf(trigger: WebhookTrigger): number | undefined {
  return trigger.revokedAt
    ? new Date(trigger.revokedAt).getUTCFullYear()
    : undefined;
}

// 🔤 公開接頭辞の文字数はコードポイント数で数える。
function prefixLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.prefix].length;
}

// ⏳ 有効期間は発行から失効までの日数。未失効は対象外にする。
function lifetimeDaysOf(trigger: WebhookTrigger): number | undefined {
  if (!trigger.revokedAt) return undefined;
  return (
    (new Date(trigger.revokedAt).getTime() -
      new Date(trigger.createdAt).getTime()) /
    86400000
  );
}

// 🗓️ 年月（UTC、YYYY-MM）。記録が無いものは undefined。
function monthOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

// 🗓️ 年月の集計。記録が無いもの（最終利用年月など）は数えない。
function monthCounts(values: Array<string | undefined>) {
  const months = values
    .map((value) => monthOf(value))
    .filter((value): value is string => Boolean(value));
  return [...new Set(months)]
    .sort((left, right) => right.localeCompare(left))
    .map((month) => ({
      month,
      count: months.filter((candidate) => candidate === month).length,
    }));
}

// 🔤 ID の文字数はコードポイント数で数える。
function idLengthOf(trigger: WebhookTrigger): number {
  return [...trigger.id].length;
}

function compareMonth(
  left: WebhookTrigger,
  right: WebhookTrigger,
  pick: (trigger: WebhookTrigger) => string | undefined,
  descending: boolean,
): number {
  // 🕒 記録が無いトリガーは向きによらず後ろへ置く。
  const leftMonth = monthOf(pick(left));
  const rightMonth = monthOf(pick(right));
  if (!leftMonth && !rightMonth)
    return left.createdAt.localeCompare(right.createdAt);
  if (!leftMonth) return 1;
  if (!rightMonth) return -1;
  return (
    (descending
      ? rightMonth.localeCompare(leftMonth)
      : leftMonth.localeCompare(rightMonth)) ||
    left.createdAt.localeCompare(right.createdAt)
  );
}

function compareLifetime(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未失効のトリガーは向きによらず後ろへ置く。
  const leftDays = lifetimeDaysOf(left);
  const rightDays = lifetimeDaysOf(right);
  if (leftDays === undefined && rightDays === undefined)
    return left.createdAt.localeCompare(right.createdAt);
  if (leftDays === undefined) return 1;
  if (rightDays === undefined) return -1;
  return (
    (descending ? rightDays - leftDays : leftDays - rightDays) ||
    left.createdAt.localeCompare(right.createdAt)
  );
}

function compareRevoked(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未失効のトリガーは向きによらず後ろへ置く。
  if (!left.revokedAt && !right.revokedAt)
    return left.createdAt.localeCompare(right.createdAt);
  if (!left.revokedAt) return 1;
  if (!right.revokedAt) return -1;
  return descending
    ? right.revokedAt.localeCompare(left.revokedAt)
    : left.revokedAt.localeCompare(right.revokedAt);
}

function compareLastUsed(
  left: WebhookTrigger,
  right: WebhookTrigger,
  descending: boolean,
): number {
  // 🕒 未利用のトリガーは向きによらず後ろへ置く。
  if (!left.lastUsedAt && !right.lastUsedAt)
    return left.createdAt.localeCompare(right.createdAt);
  if (!left.lastUsedAt) return 1;
  if (!right.lastUsedAt) return -1;
  return descending
    ? right.lastUsedAt.localeCompare(left.lastUsedAt)
    : left.lastUsedAt.localeCompare(right.lastUsedAt);
}

// 🔎 キーワード対象の項目。match で種類を絞れるよう kind を付ける。
// 公開接頭辞だけが対象で、秘密値は含めない。
function webhookKeywordFields(trigger: WebhookTrigger): KeywordField[] {
  const fields: Array<[string, string]> = [
    ["id", trigger.id],
    ["id", trigger.recipeId],
    ["name", trigger.name],
    ["prefix", trigger.prefix],
    ["status", statusOf(trigger)],
    ["usage", usageOf(trigger)],
  ];
  return fields.map(([kind, value]) => ({ kind, value: value.toLowerCase() }));
}

// ⭐ 関連度は名前・公開接頭辞・ID・状態・利用有無の順に重く数える。
const relevanceWeights: Record<string, number> = {
  name: 40,
  prefix: 35,
  id: 30,
  status: 25,
  usage: 20,
};

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として
// ID・レシピ ID・名前・公開接頭辞・状態・利用有無へ照合する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchWebhooks(
  triggers: WebhookTrigger[],
  query: WebhookListQuery,
) {
  const terms = parseKeywordTerms(query.q);
  const filtered = triggers.filter((trigger) => {
    if (terms.length > 0) {
      const fields = webhookKeywordFields(trigger).filter(
        (field) =>
          !query.match || query.match === "all" || field.kind === query.match,
      );
      if (!keywordTermsMatch(fields, terms)) return false;
    }
    if (query.status && statusOf(trigger) !== query.status) return false;
    if (query.excludeStatus && statusOf(trigger) === query.excludeStatus)
      return false;
    if (query.usage && usageOf(trigger) !== query.usage) return false;
    if (query.excludeUsage && usageOf(trigger) === query.excludeUsage)
      return false;
    if (query.lifecycle && lifecycleOf(trigger) !== query.lifecycle)
      return false;
    if (
      query.excludeLifecycle &&
      lifecycleOf(trigger) === query.excludeLifecycle
    )
      return false;
    if (
      query.createdYear !== undefined &&
      createdYearOf(trigger) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYearOf(trigger) === query.excludeCreatedYear
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      nameLengthOf(trigger) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      nameLengthOf(trigger) > query.maxNameLength
    )
      return false;
    if (
      query.lastUsedYear !== undefined &&
      lastUsedYearOf(trigger) !== query.lastUsedYear
    )
      return false;
    if (
      query.excludeLastUsedYear !== undefined &&
      lastUsedYearOf(trigger) === query.excludeLastUsedYear
    )
      return false;
    if (
      query.revokedYear !== undefined &&
      revokedYearOf(trigger) !== query.revokedYear
    )
      return false;
    if (
      query.excludeRevokedYear !== undefined &&
      revokedYearOf(trigger) === query.excludeRevokedYear
    )
      return false;
    if (
      query.minPrefixLength !== undefined &&
      prefixLengthOf(trigger) < query.minPrefixLength
    )
      return false;
    if (
      query.maxPrefixLength !== undefined &&
      prefixLengthOf(trigger) > query.maxPrefixLength
    )
      return false;
    if (
      query.minLifetimeDays !== undefined &&
      (lifetimeDaysOf(trigger) === undefined ||
        lifetimeDaysOf(trigger)! < query.minLifetimeDays)
    )
      return false;
    if (
      query.maxLifetimeDays !== undefined &&
      (lifetimeDaysOf(trigger) === undefined ||
        lifetimeDaysOf(trigger)! > query.maxLifetimeDays)
    )
      return false;
    const createdMonth = monthOf(trigger.createdAt);
    if (query.createdMonth && createdMonth !== query.createdMonth)
      return false;
    if (
      query.excludeCreatedMonth &&
      createdMonth === query.excludeCreatedMonth
    )
      return false;
    const lastUsedMonth = monthOf(trigger.lastUsedAt);
    if (query.lastUsedMonth && lastUsedMonth !== query.lastUsedMonth)
      return false;
    if (
      query.excludeLastUsedMonth &&
      lastUsedMonth === query.excludeLastUsedMonth
    )
      return false;
    const revokedMonth = monthOf(trigger.revokedAt);
    if (query.revokedMonth && revokedMonth !== query.revokedMonth)
      return false;
    if (
      query.excludeRevokedMonth &&
      revokedMonth === query.excludeRevokedMonth
    )
      return false;
    if (
      query.minIdLength !== undefined &&
      idLengthOf(trigger) < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      idLengthOf(trigger) > query.maxIdLength
    )
      return false;
    if (query.createdFrom && trigger.createdAt < query.createdFrom)
      return false;
    if (query.createdTo && trigger.createdAt > query.createdTo) return false;
    if (
      query.lastUsedFrom &&
      (!trigger.lastUsedAt || trigger.lastUsedAt < query.lastUsedFrom)
    )
      return false;
    if (
      query.lastUsedTo &&
      (!trigger.lastUsedAt || trigger.lastUsedAt > query.lastUsedTo)
    )
      return false;
    if (
      query.revokedFrom &&
      (!trigger.revokedAt || trigger.revokedAt < query.revokedFrom)
    )
      return false;
    if (
      query.revokedTo &&
      (!trigger.revokedAt || trigger.revokedAt > query.revokedTo)
    )
      return false;
    return true;
  });
  // 📌 既定は従来どおり発行順。元の並びを壊さずに並べ替える。
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "name-asc":
        return left.name.localeCompare(right.name, "ja");
      case "name-desc":
        return right.name.localeCompare(left.name, "ja");
      case "created-desc":
        return right.createdAt.localeCompare(left.createdAt);
      case "created-asc":
        return left.createdAt.localeCompare(right.createdAt);
      case "last-used-desc":
        return compareLastUsed(left, right, true);
      case "last-used-asc":
        return compareLastUsed(left, right, false);
      case "status":
        return (
          Number(Boolean(left.revokedAt)) - Number(Boolean(right.revokedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "relevance":
        return (
          keywordRelevanceScore(
            webhookKeywordFields(right),
            terms,
            relevanceWeights,
          ) -
            keywordRelevanceScore(
              webhookKeywordFields(left),
              terms,
              relevanceWeights,
            ) || left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-asc":
        return left.prefix.localeCompare(right.prefix);
      case "prefix-desc":
        return right.prefix.localeCompare(left.prefix);
      case "revoked-first":
        return (
          Number(Boolean(right.revokedAt)) - Number(Boolean(left.revokedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "used-first":
        return (
          Number(Boolean(right.lastUsedAt)) -
            Number(Boolean(left.lastUsedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "unused-first":
        return (
          Number(Boolean(left.lastUsedAt)) -
            Number(Boolean(right.lastUsedAt)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-length-asc":
        return (
          nameLengthOf(left) - nameLengthOf(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-length-desc":
        return (
          nameLengthOf(right) - nameLengthOf(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "id-asc":
        return left.id.localeCompare(right.id);
      case "id-desc":
        return right.id.localeCompare(left.id);
      case "lifecycle":
        // 🔀 有効・利用あり → 有効・未利用 → 失効・利用あり → 失効・未利用。
        return (
          lifecycles.indexOf(lifecycleOf(left)) -
            lifecycles.indexOf(lifecycleOf(right)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "revoked-desc":
        return compareRevoked(left, right, true);
      case "revoked-asc":
        return compareRevoked(left, right, false);
      case "lifecycle-desc":
        // 🔀 失効・未利用 → 失効・利用あり → 有効・未利用 → 有効・利用あり。
        return (
          lifecycles.indexOf(lifecycleOf(right)) -
            lifecycles.indexOf(lifecycleOf(left)) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-length-asc":
        return (
          prefixLengthOf(left) - prefixLengthOf(right) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "prefix-length-desc":
        return (
          prefixLengthOf(right) - prefixLengthOf(left) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "lifetime-asc":
        return compareLifetime(left, right, false);
      case "lifetime-desc":
        return compareLifetime(left, right, true);
      case "created-month-asc":
        return compareMonth(left, right, (trigger) => trigger.createdAt, false);
      case "created-month-desc":
        return compareMonth(left, right, (trigger) => trigger.createdAt, true);
      case "last-used-month-asc":
        return compareMonth(left, right, (trigger) => trigger.lastUsedAt, false);
      case "last-used-month-desc":
        return compareMonth(left, right, (trigger) => trigger.lastUsedAt, true);
      case "revoked-month-asc":
        return compareMonth(left, right, (trigger) => trigger.revokedAt, false);
      case "revoked-month-desc":
        return compareMonth(left, right, (trigger) => trigger.revokedAt, true);
      case "id-length-asc":
        return (
          idLengthOf(left) - idLengthOf(right) ||
          left.id.localeCompare(right.id)
        );
      case "id-length-desc":
        return (
          idLengthOf(right) - idLengthOf(left) ||
          left.id.localeCompare(right.id)
        );
      default:
        return 0;
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  return {
    triggers: page,
    total: filtered.length,
    totalAll: triggers.length,
    statuses: statuses.map((status) => ({
      status,
      count: triggers.filter((trigger) => statusOf(trigger) === status)
        .length,
    })),
    usages: usages.map((usage) => ({
      usage,
      count: triggers.filter((trigger) => usageOf(trigger) === usage).length,
    })),
    lifecycles: lifecycles.map((lifecycle) => ({
      lifecycle,
      count: triggers.filter(
        (trigger) => lifecycleOf(trigger) === lifecycle,
      ).length,
    })),
    years: [...new Set(triggers.map(createdYearOf))]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter((trigger) => createdYearOf(trigger) === year)
          .length,
      })),
    lastUsedYears: [
      ...new Set(
        triggers
          .map(lastUsedYearOf)
          .filter((year): year is number => year !== undefined),
      ),
    ]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter(
          (trigger) => lastUsedYearOf(trigger) === year,
        ).length,
      })),
    revokedYears: [
      ...new Set(
        triggers
          .map(revokedYearOf)
          .filter((year): year is number => year !== undefined),
      ),
    ]
      .sort((left, right) => right - left)
      .map((year) => ({
        year,
        count: triggers.filter((trigger) => revokedYearOf(trigger) === year)
          .length,
      })),
    createdMonths: monthCounts(
      triggers.map((trigger) => trigger.createdAt),
    ),
    lastUsedMonths: monthCounts(
      triggers.map((trigger) => trigger.lastUsedAt),
    ),
    revokedMonths: monthCounts(triggers.map((trigger) => trigger.revokedAt)),
  };
}
