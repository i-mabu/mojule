// ✉️ 招待一覧の絞り込み
// 認可とワークスペース境界は呼び出し側で済ませ、ここでは
// 公開形の招待だけを検索・集計・並び替えする。秘密値は扱わない。

export interface InvitationListItem {
  email: string;
  name: string;
  role: "editor" | "viewer";
  // 🕒 一覧導入前の招待には発行日時が無い場合がある。
  createdAt: string | null;
  expiresAt: string;
  status: "active" | "expired";
}

export interface InvitationListQuery {
  q?: string;
  role?: "editor" | "viewer";
  status?: "active" | "expired";
  sort?:
    | "created-asc"
    | "created-desc"
    | "expires-asc"
    | "expires-desc"
    | "name-asc"
    | "name-desc"
    | "email-asc"
    | "role";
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

// 🔎 キーワードは名前・メール・ロール・状態への部分一致。
// 集計と全件数は絞り込み前の全件から数え、選択肢を消さない。
export function searchInvitations(
  invitations: InvitationListItem[],
  query: InvitationListQuery,
) {
  const keyword = query.q?.trim().toLowerCase();
  const filtered = invitations.filter((invitation) => {
    if (
      keyword &&
      ![invitation.name, invitation.email, invitation.role, invitation.status]
        .some((value) => value.toLowerCase().includes(keyword))
    )
      return false;
    if (query.role && invitation.role !== query.role) return false;
    if (query.status && invitation.status !== query.status) return false;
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
    return true;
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
      case "role":
        return (
          roleOrder[left.role] - roleOrder[right.role] ||
          compareText(left.name, right.name)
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
  };
}
