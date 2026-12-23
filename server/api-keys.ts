// 🔑 APIキー一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形のキーだけを検索・集計・並び替えする。秘密値は扱わない。

import type { ApiKeyScope } from "./auth";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

export interface ApiKeyListItem {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  rateLimitPerMinute: number | null;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export type ApiKeyListMatch = "all" | "name" | "prefix" | "id" | "scope";

export interface ApiKeyListQuery {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべて。
  match?: ApiKeyListMatch;
  scope?: ApiKeyScope;
  // 🚫 除外スコープ（このスコープを持つキーを除く）。
  excludeScope?: ApiKeyScope;
  status?: "active" | "revoked";
  rateLimit?: "limited" | "unlimited";
  // ⏱️ レート制限の値の範囲。制限なしのキーは範囲指定時に除く。
  minRateLimit?: number;
  maxRateLimit?: number;
  // 🕒 最終利用の有無と期間。未使用のキーは期間指定時に除く。
  hasLastUsed?: boolean;
  lastUsedFrom?: string;
  lastUsedTo?: string;
  // 🗓️ 発行年（UTC）の完全一致と除外。
  createdYear?: number;
  excludeCreatedYear?: number;
  // 🔑 スコープ数の範囲。
  minScopes?: number;
  maxScopes?: number;
  // 🔤 名前の文字数（コードポイント数）の範囲。
  minNameLength?: number;
  maxNameLength?: number;
  // 🚫 失効期間。未失効のキーは期間指定時に除く。
  revokedFrom?: string;
  revokedTo?: string;
  sort?:
    | "created-asc"
    | "created-desc"
    | "relevance"
    | "name-asc"
    | "name-desc"
    | "last-used-desc"
    | "last-used-asc"
    | "rate-limit-asc"
    | "rate-limit-desc"
    | "scopes-asc"
    | "scopes-desc"
    | "prefix-asc"
    | "prefix-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "revoked-first"
    | "active-first";
  createdFrom?: string;
  createdTo?: string;
  limit?: number;
  offset?: number;
}

// 🗓️ 発行年（UTC）。読めない日時は undefined にする。
function createdYear(key: ApiKeyListItem): number | undefined {
  const date = new Date(key.createdAt);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCFullYear();
}

// 🔤 名前の文字数。絵文字なども 1 文字として数える。
function nameLength(key: ApiKeyListItem): number {
  return [...key.name].length;
}

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "ja", { sensitivity: "base" });
}

// 🔎 キーワード対象の項目を集める。スコープは 1 件ずつ数える。
function apiKeySearchFields(
  key: ApiKeyListItem,
  match: ApiKeyListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "name", value: key.name.toLowerCase() },
    { kind: "prefix", value: key.prefix.toLowerCase() },
    { kind: "id", value: key.id.toLowerCase() },
    ...key.scopes.map((scope) => ({
      kind: "scope",
      value: scope.toLowerCase(),
    })),
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🔎 キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchApiKeys(keys: ApiKeyListItem[], query: ApiKeyListQuery) {
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const filtered = keys.filter((key) => {
    if (query.scope && !key.scopes.includes(query.scope)) return false;
    if (query.excludeScope && key.scopes.includes(query.excludeScope))
      return false;
    if (query.status === "active" && key.revokedAt) return false;
    if (query.status === "revoked" && !key.revokedAt) return false;
    if (query.rateLimit === "limited" && key.rateLimitPerMinute === null)
      return false;
    if (query.rateLimit === "unlimited" && key.rateLimitPerMinute !== null)
      return false;
    if (
      query.minRateLimit !== undefined &&
      (key.rateLimitPerMinute === null ||
        key.rateLimitPerMinute < query.minRateLimit)
    )
      return false;
    if (
      query.maxRateLimit !== undefined &&
      (key.rateLimitPerMinute === null ||
        key.rateLimitPerMinute > query.maxRateLimit)
    )
      return false;
    if (query.hasLastUsed === true && !key.lastUsedAt) return false;
    if (query.hasLastUsed === false && key.lastUsedAt) return false;
    if (
      query.lastUsedFrom &&
      (!key.lastUsedAt || key.lastUsedAt < query.lastUsedFrom)
    )
      return false;
    if (
      query.lastUsedTo &&
      (!key.lastUsedAt || key.lastUsedAt > query.lastUsedTo)
    )
      return false;
    if (
      query.createdYear !== undefined &&
      createdYear(key) !== query.createdYear
    )
      return false;
    if (
      query.excludeCreatedYear !== undefined &&
      createdYear(key) === query.excludeCreatedYear
    )
      return false;
    if (query.minScopes !== undefined && key.scopes.length < query.minScopes)
      return false;
    if (query.maxScopes !== undefined && key.scopes.length > query.maxScopes)
      return false;
    if (
      query.minNameLength !== undefined &&
      nameLength(key) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      nameLength(key) > query.maxNameLength
    )
      return false;
    if (
      query.revokedFrom &&
      (!key.revokedAt || key.revokedAt < query.revokedFrom)
    )
      return false;
    if (query.revokedTo && (!key.revokedAt || key.revokedAt > query.revokedTo))
      return false;
    if (query.createdFrom && key.createdAt < query.createdFrom) return false;
    if (query.createdTo && key.createdAt > query.createdTo) return false;
    if (terms.length === 0) return true;
    return keywordTermsMatch(apiKeySearchFields(key, match), terms);
  });
  // ↕️ 同点は発行の古い順・名前順で安定させる。
  // 関連度順は名前・接頭辞・スコープ・ID の順に一致を重く数える。
  const byCreated = (left: ApiKeyListItem, right: ApiKeyListItem) =>
    left.createdAt.localeCompare(right.createdAt) ||
    compareText(left.name, right.name) ||
    left.id.localeCompare(right.id);
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "created-desc":
        return (
          right.createdAt.localeCompare(left.createdAt) ||
          compareText(left.name, right.name) ||
          left.id.localeCompare(right.id)
        );
      case "relevance": {
        const weights = { name: 40, prefix: 30, scope: 20, id: 10 };
        return (
          keywordRelevanceScore(apiKeySearchFields(right, match), terms, weights) -
            keywordRelevanceScore(apiKeySearchFields(left, match), terms, weights) ||
          byCreated(left, right)
        );
      }
      case "name-asc":
        return compareText(left.name, right.name) || byCreated(left, right);
      case "name-desc":
        return compareText(right.name, left.name) || byCreated(left, right);
      case "last-used-desc":
      case "last-used-asc": {
        // 🕒 未使用のキーは向きによらず後ろへ置く。
        if (!left.lastUsedAt && !right.lastUsedAt) return byCreated(left, right);
        if (!left.lastUsedAt) return 1;
        if (!right.lastUsedAt) return -1;
        return (
          (query.sort === "last-used-desc"
            ? right.lastUsedAt.localeCompare(left.lastUsedAt)
            : left.lastUsedAt.localeCompare(right.lastUsedAt)) ||
          byCreated(left, right)
        );
      }
      case "rate-limit-asc":
      case "rate-limit-desc": {
        // ⏱️ 制限なしのキーは向きによらず後ろへ置く。
        if (left.rateLimitPerMinute === null && right.rateLimitPerMinute === null)
          return byCreated(left, right);
        if (left.rateLimitPerMinute === null) return 1;
        if (right.rateLimitPerMinute === null) return -1;
        return (
          (query.sort === "rate-limit-asc"
            ? left.rateLimitPerMinute - right.rateLimitPerMinute
            : right.rateLimitPerMinute - left.rateLimitPerMinute) ||
          byCreated(left, right)
        );
      }
      case "scopes-asc":
        return left.scopes.length - right.scopes.length || byCreated(left, right);
      case "scopes-desc":
        return right.scopes.length - left.scopes.length || byCreated(left, right);
      case "prefix-asc":
        return compareText(left.prefix, right.prefix) || byCreated(left, right);
      case "prefix-desc":
        return compareText(right.prefix, left.prefix) || byCreated(left, right);
      case "name-length-asc":
        return nameLength(left) - nameLength(right) || byCreated(left, right);
      case "name-length-desc":
        return nameLength(right) - nameLength(left) || byCreated(left, right);
      case "revoked-first":
      case "active-first": {
        // 🚫 失効済み／有効の優先。同状態は発行の古い順で安定させる。
        const rank = (key: ApiKeyListItem) =>
          query.sort === "revoked-first"
            ? key.revokedAt
              ? 0
              : 1
            : key.revokedAt
              ? 1
              : 0;
        return rank(left) - rank(right) || byCreated(left, right);
      }
      default:
        return byCreated(left, right);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
  const yearCounts = new Map<number, number>();
  for (const key of keys) {
    const year = createdYear(key);
    if (year !== undefined) yearCounts.set(year, (yearCounts.get(year) || 0) + 1);
  }
  return {
    keys: page,
    total: filtered.length,
    totalAll: keys.length,
    scopes: (["read", "run", "write", "admin"] as const).map((scope) => ({
      scope,
      count: keys.filter((key) => key.scopes.includes(scope)).length,
    })),
    statuses: (["active", "revoked"] as const).map((status) => ({
      status,
      count: keys.filter((key) =>
        status === "active" ? !key.revokedAt : Boolean(key.revokedAt),
      ).length,
    })),
    rateLimits: (["limited", "unlimited"] as const).map((rateLimit) => ({
      rateLimit,
      count: keys.filter((key) =>
        rateLimit === "limited"
          ? key.rateLimitPerMinute !== null
          : key.rateLimitPerMinute === null,
      ).length,
    })),
    usages: (["used", "unused"] as const).map((usage) => ({
      usage,
      count: keys.filter((key) =>
        usage === "used" ? Boolean(key.lastUsedAt) : !key.lastUsedAt,
      ).length,
    })),
    years: [...yearCounts.entries()]
      .map(([year, count]) => ({ year, count }))
      .sort((left, right) => right.year - left.year),
  };
}
