// 🪝 Webhook トリガー一覧の絞り込み
// 認可と対象レシピの確認は呼び出し側で済ませ、ここでは
// そのレシピのトリガーだけを検索・集計・並び替えする。
// トークンの秘密値は公開形に含まれないため、ここでも扱わない。

import type { WebhookTrigger } from "./triggers";

export type WebhookStatusFilter = "active" | "revoked";
export type WebhookUsageFilter = "used" | "unused";

export interface WebhookListQuery {
  q?: string;
  status?: WebhookStatusFilter;
  usage?: WebhookUsageFilter;
  sort?:
    | "registered"
    | "name-asc"
    | "name-desc"
    | "created-desc"
    | "created-asc"
    | "last-used-desc"
    | "last-used-asc"
    | "status";
  createdFrom?: string;
  createdTo?: string;
  lastUsedFrom?: string;
  lastUsedTo?: string;
  limit?: number;
  offset?: number;
}

const statuses: WebhookStatusFilter[] = ["active", "revoked"];
const usages: WebhookUsageFilter[] = ["used", "unused"];

function statusOf(trigger: WebhookTrigger): WebhookStatusFilter {
  return trigger.revokedAt ? "revoked" : "active";
}

function usageOf(trigger: WebhookTrigger): WebhookUsageFilter {
  return trigger.lastUsedAt ? "used" : "unused";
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

// 🔎 キーワードは ID・レシピ ID・名前・公開接頭辞・状態・利用有無への
// 部分一致。集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchWebhooks(
  triggers: WebhookTrigger[],
  query: WebhookListQuery,
) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = triggers.filter((trigger) => {
    if (
      keyword &&
      ![
        trigger.id,
        trigger.recipeId,
        trigger.name,
        trigger.prefix,
        statusOf(trigger),
        usageOf(trigger),
      ].some((value) => value.toLowerCase().includes(keyword))
    )
      return false;
    if (query.status && statusOf(trigger) !== query.status) return false;
    if (query.usage && usageOf(trigger) !== query.usage) return false;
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
  };
}
