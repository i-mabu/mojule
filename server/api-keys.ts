// 🔑 APIキー一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形のキーだけを検索・集計・並び替えする。秘密値は扱わない。

import type { ApiKeyScope } from "./auth";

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

export interface ApiKeyListQuery {
  q?: string;
  scope?: ApiKeyScope;
  status?: "active" | "revoked";
  rateLimit?: "limited" | "unlimited";
  sort?:
    | "created-asc"
    | "created-desc"
    | "name-asc"
    | "name-desc"
    | "last-used-desc"
    | "last-used-asc";
  createdFrom?: string;
  createdTo?: string;
  limit?: number;
  offset?: number;
}

function compareText(left: string, right: string): number {
  return left.localeCompare(right, "ja", { sensitivity: "base" });
}

// 🔎 キーワードは名前・公開接頭辞・ID・スコープへの部分一致。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchApiKeys(keys: ApiKeyListItem[], query: ApiKeyListQuery) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = keys.filter((key) => {
    if (
      keyword &&
      ![key.name, key.prefix, key.id, ...key.scopes].some((value) =>
        value.toLowerCase().includes(keyword),
      )
    )
      return false;
    if (query.scope && !key.scopes.includes(query.scope)) return false;
    if (query.status === "active" && key.revokedAt) return false;
    if (query.status === "revoked" && !key.revokedAt) return false;
    if (query.rateLimit === "limited" && key.rateLimitPerMinute === null)
      return false;
    if (query.rateLimit === "unlimited" && key.rateLimitPerMinute !== null)
      return false;
    if (query.createdFrom && key.createdAt < query.createdFrom) return false;
    if (query.createdTo && key.createdAt > query.createdTo) return false;
    return true;
  });
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "created-desc":
        return (
          right.createdAt.localeCompare(left.createdAt) ||
          compareText(left.name, right.name)
        );
      case "name-asc":
        return (
          compareText(left.name, right.name) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "name-desc":
        return (
          compareText(right.name, left.name) ||
          left.createdAt.localeCompare(right.createdAt)
        );
      case "last-used-desc":
      case "last-used-asc": {
        // 🕒 未使用のキーは向きによらず後ろへ置く。
        if (!left.lastUsedAt && !right.lastUsedAt)
          return left.createdAt.localeCompare(right.createdAt);
        if (!left.lastUsedAt) return 1;
        if (!right.lastUsedAt) return -1;
        return query.sort === "last-used-desc"
          ? right.lastUsedAt.localeCompare(left.lastUsedAt)
          : left.lastUsedAt.localeCompare(right.lastUsedAt);
      }
      default:
        return left.createdAt.localeCompare(right.createdAt);
    }
  });
  const offset = query.offset || 0;
  const page =
    query.limit === undefined
      ? sorted.slice(offset)
      : sorted.slice(offset, offset + query.limit);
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
  };
}
