// 👥 メンバー一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形のメンバーだけを検索・集計・並び替えする。

import type { User } from "./auth";

export interface MemberListQuery {
  q?: string;
  role?: User["role"];
  sort?:
    | "joined-asc"
    | "joined-desc"
    | "name-asc"
    | "name-desc"
    | "email-asc"
    | "role";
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

// 🔎 キーワードは名前・メール・ID・ロールへの部分一致。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchMembers(members: User[], query: MemberListQuery) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = members.filter((member) => {
    if (
      keyword &&
      ![member.name, member.email, member.id, member.role].some((value) =>
        value.toLowerCase().includes(keyword),
      )
    )
      return false;
    if (query.role && member.role !== query.role) return false;
    if (query.joinedFrom && member.createdAt < query.joinedFrom) return false;
    if (query.joinedTo && member.createdAt > query.joinedTo) return false;
    return true;
  });
  const sorted = [...filtered].sort((left, right) => {
    switch (query.sort) {
      case "joined-desc":
        return right.createdAt.localeCompare(left.createdAt);
      case "name-asc":
        return compareText(left.name, right.name);
      case "name-desc":
        return compareText(right.name, left.name);
      case "email-asc":
        return compareText(left.email, right.email);
      case "role":
        return (
          roleOrder[left.role] - roleOrder[right.role] ||
          compareText(left.name, right.name)
        );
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
    members: page,
    total: filtered.length,
    totalAll: members.length,
    roles: (["owner", "editor", "viewer"] as const).map((role) => ({
      role,
      count: members.filter((member) => member.role === role).length,
    })),
  };
}
