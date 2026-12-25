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
  // 🧩 状態区分（ロール×状態×発行日時記録）と除外状態区分。
  stateCategory?: InvitationStateCategory;
  excludeStateCategory?: InvitationStateCategory;
  // 🗓️ 発行曜日・期限曜日（UTC、0=日曜）とその除外。記録なしは対象外。
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  expiresWeekday?: number;
  excludeExpiresWeekday?: number;
  // 🗓️ 発行日・期限日（UTC、1〜31）とその除外。記録なしは対象外。
  createdDay?: number;
  excludeCreatedDay?: number;
  expiresDay?: number;
  excludeExpiresDay?: number;
  // 🔤 名前とメールの合計／最長項目（名前・@より前・ドメイン）／
  // ドメインのラベル数の範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minDomainLabels?: number;
  maxDomainLabels?: number;
  // 🧩 詳細区分（ロール×状態×発行日時記録×ドメイン形状）と除外詳細区分。
  // 形状は multi がラベル3つ以上、single が2つ以下（ドメインなし含む）。
  detailCategory?: InvitationDetailCategory;
  excludeDetailCategory?: InvitationDetailCategory;
  // 🕒 発行時・期限時（UTC、0〜23）とその除外。記録なしは対象外。
  createdHour?: number;
  excludeCreatedHour?: number;
  expiresHour?: number;
  excludeExpiresHour?: number;
  // 🔤 名前・@より前・ドメインの合計／最短項目の文字数範囲。
  minCombinedLength?: number;
  maxCombinedLength?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 拡張区分（詳細区分×名前の空白の有無）と除外拡張区分。
  // spaced は名前に空白を含む、compact は含まない。
  extendedCategory?: InvitationExtendedCategory;
  excludeExtendedCategory?: InvitationExtendedCategory;
  // 🕒 発行分・期限分（UTC、0〜59）とその除外。記録なしは対象外。
  createdMinute?: number;
  excludeCreatedMinute?: number;
  expiresMinute?: number;
  excludeExpiresMinute?: number;
  // 🔤 最長項目と最短項目の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 全区分（拡張区分×@より前のドットの有無）と除外全区分。
  // dotted は@より前にドットを含む、plain は含まない。
  fullCategory?: InvitationFullCategory;
  excludeFullCategory?: InvitationFullCategory;
  // 🕒 発行秒・期限秒（UTC、0〜59）とその除外。記録なしは対象外。
  createdSecond?: number;
  excludeCreatedSecond?: number;
  expiresSecond?: number;
  excludeExpiresSecond?: number;
  // 🔤 中央値項目（名前・@より前・ドメインの真ん中）の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 名前の単語数（空白区切り）の範囲。
  minNameWords?: number;
  maxNameWords?: number;
  // 🧩 完全区分（全区分×ドメインの数字の有無）と除外完全区分。
  // domain-digit はドメインに数字を含む、domain-nodigit は含まない。
  completeCategory?: InvitationCompleteCategory;
  excludeCompleteCategory?: InvitationCompleteCategory;
  // 🕒 発行ミリ秒・期限ミリ秒（UTC、0〜999）とその除外。記録なしは対象外。
  createdMillisecond?: number;
  excludeCreatedMillisecond?: number;
  expiresMillisecond?: number;
  excludeExpiresMillisecond?: number;
  // 📧 トップレベルドメインの文字数と除外。ドメインなしは 0。
  tldLength?: number;
  excludeTldLength?: number;
  // 🔤 @より前の区分数・名前の最長単語の文字数の範囲。
  minLocalSegments?: number;
  maxLocalSegments?: number;
  minNameLongestWordLength?: number;
  maxNameLongestWordLength?: number;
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
    | "local-length-desc"
    | "state-category"
    | "state-category-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "expires-weekday-asc"
    | "expires-weekday-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "expires-day-asc"
    | "expires-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "domain-labels-asc"
    | "domain-labels-desc"
    | "detail-category"
    | "detail-category-desc"
    | "created-hour-asc"
    | "created-hour-desc"
    | "expires-hour-asc"
    | "expires-hour-desc"
    | "combined-length-asc"
    | "combined-length-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "expires-minute-asc"
    | "expires-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "expires-second-asc"
    | "expires-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc"
    | "complete-category"
    | "complete-category-desc"
    | "created-millisecond-asc"
    | "created-millisecond-desc"
    | "expires-millisecond-asc"
    | "expires-millisecond-desc"
    | "tld-length-asc"
    | "tld-length-desc"
    | "local-segments-asc"
    | "local-segments-desc"
    | "name-longest-word-asc"
    | "name-longest-word-desc";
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

// 🧩 状態区分（ロール×状態×発行日時記録）。
// editor・有効・記録ありを先頭に置く。
export type InvitationStateCategory =
  | "editor-active-recorded"
  | "viewer-active-recorded"
  | "editor-active-missing"
  | "viewer-active-missing"
  | "editor-expired-recorded"
  | "viewer-expired-recorded"
  | "editor-expired-missing"
  | "viewer-expired-missing";

const stateCategoryOrder: Record<InvitationStateCategory, number> = {
  "editor-active-recorded": 0,
  "viewer-active-recorded": 1,
  "editor-active-missing": 2,
  "viewer-active-missing": 3,
  "editor-expired-recorded": 4,
  "viewer-expired-recorded": 5,
  "editor-expired-missing": 6,
  "viewer-expired-missing": 7,
};

function invitationStateCategory(
  invitation: InvitationListItem,
): InvitationStateCategory {
  return `${invitation.role}-${invitation.status}-${
    invitation.createdAt ? "recorded" : "missing"
  }` as InvitationStateCategory;
}

// 🧩 詳細区分（ロール×状態×発行日時記録×ドメイン形状）。
// editor・有効・記録あり・multi を先頭に、状態区分の順へ形状を続ける。
export type InvitationDetailCategory = "editor-active-recorded-multi" | "editor-active-recorded-single" | "viewer-active-recorded-multi" | "viewer-active-recorded-single" | "editor-active-missing-multi" | "editor-active-missing-single" | "viewer-active-missing-multi" | "viewer-active-missing-single" | "editor-expired-recorded-multi" | "editor-expired-recorded-single" | "viewer-expired-recorded-multi" | "viewer-expired-recorded-single" | "editor-expired-missing-multi" | "editor-expired-missing-single" | "viewer-expired-missing-multi" | "viewer-expired-missing-single";

const detailCategoryOrder: Record<InvitationDetailCategory, number> =
  Object.fromEntries(
    ["editor-active-recorded-multi", "editor-active-recorded-single", "viewer-active-recorded-multi", "viewer-active-recorded-single", "editor-active-missing-multi", "editor-active-missing-single", "viewer-active-missing-multi", "viewer-active-missing-single", "editor-expired-recorded-multi", "editor-expired-recorded-single", "viewer-expired-recorded-multi", "viewer-expired-recorded-single", "editor-expired-missing-multi", "editor-expired-missing-single", "viewer-expired-missing-multi", "viewer-expired-missing-single"].map((category, index) => [category, index]),
  ) as Record<InvitationDetailCategory, number>;

function invitationDetailCategory(
  invitation: InvitationListItem,
): InvitationDetailCategory {
  return `${invitationStateCategory(invitation)}-${
    invitationDomainLabels(invitation) >= 3 ? "multi" : "single"
  }` as InvitationDetailCategory;
}

// 🧩 拡張区分（詳細区分×名前の空白の有無）。
// 詳細区分の順に名前の空白あり（spaced）を空白なし（compact）より先に置く。
export type InvitationExtendedCategory = "editor-active-recorded-multi-spaced" | "editor-active-recorded-multi-compact" | "editor-active-recorded-single-spaced" | "editor-active-recorded-single-compact" | "viewer-active-recorded-multi-spaced" | "viewer-active-recorded-multi-compact" | "viewer-active-recorded-single-spaced" | "viewer-active-recorded-single-compact" | "editor-active-missing-multi-spaced" | "editor-active-missing-multi-compact" | "editor-active-missing-single-spaced" | "editor-active-missing-single-compact" | "viewer-active-missing-multi-spaced" | "viewer-active-missing-multi-compact" | "viewer-active-missing-single-spaced" | "viewer-active-missing-single-compact" | "editor-expired-recorded-multi-spaced" | "editor-expired-recorded-multi-compact" | "editor-expired-recorded-single-spaced" | "editor-expired-recorded-single-compact" | "viewer-expired-recorded-multi-spaced" | "viewer-expired-recorded-multi-compact" | "viewer-expired-recorded-single-spaced" | "viewer-expired-recorded-single-compact" | "editor-expired-missing-multi-spaced" | "editor-expired-missing-multi-compact" | "editor-expired-missing-single-spaced" | "editor-expired-missing-single-compact" | "viewer-expired-missing-multi-spaced" | "viewer-expired-missing-multi-compact" | "viewer-expired-missing-single-spaced" | "viewer-expired-missing-single-compact";

const extendedCategoryOrder: Record<InvitationExtendedCategory, number> =
  Object.fromEntries(
    ["editor-active-recorded-multi-spaced", "editor-active-recorded-multi-compact", "editor-active-recorded-single-spaced", "editor-active-recorded-single-compact", "viewer-active-recorded-multi-spaced", "viewer-active-recorded-multi-compact", "viewer-active-recorded-single-spaced", "viewer-active-recorded-single-compact", "editor-active-missing-multi-spaced", "editor-active-missing-multi-compact", "editor-active-missing-single-spaced", "editor-active-missing-single-compact", "viewer-active-missing-multi-spaced", "viewer-active-missing-multi-compact", "viewer-active-missing-single-spaced", "viewer-active-missing-single-compact", "editor-expired-recorded-multi-spaced", "editor-expired-recorded-multi-compact", "editor-expired-recorded-single-spaced", "editor-expired-recorded-single-compact", "viewer-expired-recorded-multi-spaced", "viewer-expired-recorded-multi-compact", "viewer-expired-recorded-single-spaced", "viewer-expired-recorded-single-compact", "editor-expired-missing-multi-spaced", "editor-expired-missing-multi-compact", "editor-expired-missing-single-spaced", "editor-expired-missing-single-compact", "viewer-expired-missing-multi-spaced", "viewer-expired-missing-multi-compact", "viewer-expired-missing-single-spaced", "viewer-expired-missing-single-compact"].map((category, index) => [category, index]),
  ) as Record<InvitationExtendedCategory, number>;

function invitationExtendedCategory(
  invitation: InvitationListItem,
): InvitationExtendedCategory {
  return `${invitationDetailCategory(invitation)}-${
    /\s/.test(invitation.name) ? "spaced" : "compact"
  }` as InvitationExtendedCategory;
}

// 🧩 全区分（拡張区分×@より前のドットの有無）。
// 拡張区分の順に@より前にドットあり（dotted）をドットなし（plain）より先に置く。
export type InvitationFullCategory = "editor-active-recorded-multi-spaced-dotted" | "editor-active-recorded-multi-spaced-plain" | "editor-active-recorded-multi-compact-dotted" | "editor-active-recorded-multi-compact-plain" | "editor-active-recorded-single-spaced-dotted" | "editor-active-recorded-single-spaced-plain" | "editor-active-recorded-single-compact-dotted" | "editor-active-recorded-single-compact-plain" | "viewer-active-recorded-multi-spaced-dotted" | "viewer-active-recorded-multi-spaced-plain" | "viewer-active-recorded-multi-compact-dotted" | "viewer-active-recorded-multi-compact-plain" | "viewer-active-recorded-single-spaced-dotted" | "viewer-active-recorded-single-spaced-plain" | "viewer-active-recorded-single-compact-dotted" | "viewer-active-recorded-single-compact-plain" | "editor-active-missing-multi-spaced-dotted" | "editor-active-missing-multi-spaced-plain" | "editor-active-missing-multi-compact-dotted" | "editor-active-missing-multi-compact-plain" | "editor-active-missing-single-spaced-dotted" | "editor-active-missing-single-spaced-plain" | "editor-active-missing-single-compact-dotted" | "editor-active-missing-single-compact-plain" | "viewer-active-missing-multi-spaced-dotted" | "viewer-active-missing-multi-spaced-plain" | "viewer-active-missing-multi-compact-dotted" | "viewer-active-missing-multi-compact-plain" | "viewer-active-missing-single-spaced-dotted" | "viewer-active-missing-single-spaced-plain" | "viewer-active-missing-single-compact-dotted" | "viewer-active-missing-single-compact-plain" | "editor-expired-recorded-multi-spaced-dotted" | "editor-expired-recorded-multi-spaced-plain" | "editor-expired-recorded-multi-compact-dotted" | "editor-expired-recorded-multi-compact-plain" | "editor-expired-recorded-single-spaced-dotted" | "editor-expired-recorded-single-spaced-plain" | "editor-expired-recorded-single-compact-dotted" | "editor-expired-recorded-single-compact-plain" | "viewer-expired-recorded-multi-spaced-dotted" | "viewer-expired-recorded-multi-spaced-plain" | "viewer-expired-recorded-multi-compact-dotted" | "viewer-expired-recorded-multi-compact-plain" | "viewer-expired-recorded-single-spaced-dotted" | "viewer-expired-recorded-single-spaced-plain" | "viewer-expired-recorded-single-compact-dotted" | "viewer-expired-recorded-single-compact-plain" | "editor-expired-missing-multi-spaced-dotted" | "editor-expired-missing-multi-spaced-plain" | "editor-expired-missing-multi-compact-dotted" | "editor-expired-missing-multi-compact-plain" | "editor-expired-missing-single-spaced-dotted" | "editor-expired-missing-single-spaced-plain" | "editor-expired-missing-single-compact-dotted" | "editor-expired-missing-single-compact-plain" | "viewer-expired-missing-multi-spaced-dotted" | "viewer-expired-missing-multi-spaced-plain" | "viewer-expired-missing-multi-compact-dotted" | "viewer-expired-missing-multi-compact-plain" | "viewer-expired-missing-single-spaced-dotted" | "viewer-expired-missing-single-spaced-plain" | "viewer-expired-missing-single-compact-dotted" | "viewer-expired-missing-single-compact-plain";

const fullCategoryOrder: Record<InvitationFullCategory, number> =
  Object.fromEntries(
    ["editor-active-recorded-multi-spaced-dotted", "editor-active-recorded-multi-spaced-plain", "editor-active-recorded-multi-compact-dotted", "editor-active-recorded-multi-compact-plain", "editor-active-recorded-single-spaced-dotted", "editor-active-recorded-single-spaced-plain", "editor-active-recorded-single-compact-dotted", "editor-active-recorded-single-compact-plain", "viewer-active-recorded-multi-spaced-dotted", "viewer-active-recorded-multi-spaced-plain", "viewer-active-recorded-multi-compact-dotted", "viewer-active-recorded-multi-compact-plain", "viewer-active-recorded-single-spaced-dotted", "viewer-active-recorded-single-spaced-plain", "viewer-active-recorded-single-compact-dotted", "viewer-active-recorded-single-compact-plain", "editor-active-missing-multi-spaced-dotted", "editor-active-missing-multi-spaced-plain", "editor-active-missing-multi-compact-dotted", "editor-active-missing-multi-compact-plain", "editor-active-missing-single-spaced-dotted", "editor-active-missing-single-spaced-plain", "editor-active-missing-single-compact-dotted", "editor-active-missing-single-compact-plain", "viewer-active-missing-multi-spaced-dotted", "viewer-active-missing-multi-spaced-plain", "viewer-active-missing-multi-compact-dotted", "viewer-active-missing-multi-compact-plain", "viewer-active-missing-single-spaced-dotted", "viewer-active-missing-single-spaced-plain", "viewer-active-missing-single-compact-dotted", "viewer-active-missing-single-compact-plain", "editor-expired-recorded-multi-spaced-dotted", "editor-expired-recorded-multi-spaced-plain", "editor-expired-recorded-multi-compact-dotted", "editor-expired-recorded-multi-compact-plain", "editor-expired-recorded-single-spaced-dotted", "editor-expired-recorded-single-spaced-plain", "editor-expired-recorded-single-compact-dotted", "editor-expired-recorded-single-compact-plain", "viewer-expired-recorded-multi-spaced-dotted", "viewer-expired-recorded-multi-spaced-plain", "viewer-expired-recorded-multi-compact-dotted", "viewer-expired-recorded-multi-compact-plain", "viewer-expired-recorded-single-spaced-dotted", "viewer-expired-recorded-single-spaced-plain", "viewer-expired-recorded-single-compact-dotted", "viewer-expired-recorded-single-compact-plain", "editor-expired-missing-multi-spaced-dotted", "editor-expired-missing-multi-spaced-plain", "editor-expired-missing-multi-compact-dotted", "editor-expired-missing-multi-compact-plain", "editor-expired-missing-single-spaced-dotted", "editor-expired-missing-single-spaced-plain", "editor-expired-missing-single-compact-dotted", "editor-expired-missing-single-compact-plain", "viewer-expired-missing-multi-spaced-dotted", "viewer-expired-missing-multi-spaced-plain", "viewer-expired-missing-multi-compact-dotted", "viewer-expired-missing-multi-compact-plain", "viewer-expired-missing-single-spaced-dotted", "viewer-expired-missing-single-spaced-plain", "viewer-expired-missing-single-compact-dotted", "viewer-expired-missing-single-compact-plain"].map((category, index) => [category, index]),
  ) as Record<InvitationFullCategory, number>;

function invitationFullCategory(
  invitation: InvitationListItem,
): InvitationFullCategory {
  return `${invitationExtendedCategory(invitation)}-${
    invitationLocal(invitation).includes(".") ? "dotted" : "plain"
  }` as InvitationFullCategory;
}

// 🧩 完全区分（全区分×ドメインの数字の有無、128区分）。
// 全区分の順にドメインに数字あり（domain-digit）を数字なし（domain-nodigit）より先に置く。
export type InvitationCompleteCategory =
  `${InvitationFullCategory}-domain-${"digit" | "nodigit"}`;

export const INVITATION_COMPLETE_CATEGORIES: InvitationCompleteCategory[] = (
  Object.keys(fullCategoryOrder) as InvitationFullCategory[]
).flatMap((full) => [
  `${full}-domain-digit` as InvitationCompleteCategory,
  `${full}-domain-nodigit` as InvitationCompleteCategory,
]);

function invitationCompleteCategory(
  invitation: InvitationListItem,
): InvitationCompleteCategory {
  return `${invitationFullCategory(invitation)}-domain-${
    /\d/.test(invitationDomain(invitation)) ? "digit" : "nodigit"
  }` as InvitationCompleteCategory;
}

// 🕒 秒（UTC、0〜59）。読めなければ undefined。
function utcSecond(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCSeconds();
}

// 🕒 ミリ秒（UTC、0〜999）。読めなければ undefined。
function utcMillisecond(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMilliseconds();
}

// 🕒 分（UTC、0〜59）。読めなければ undefined。
function utcMinute(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCMinutes();
}

// 🕒 時（UTC、0〜23）。読めなければ undefined。
function utcHour(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCHours();
}

// 🗓️ 曜日（UTC、0=日曜）。読めなければ undefined。
function utcWeekday(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDay();
}

// 🗓️ 日（UTC、1〜31）。読めなければ undefined。
function utcDay(value: string | null): number | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.getUTCDate();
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

// 🔤 名前とメールの合計文字数（コードポイント数）。
function invitationTotalLength(invitation: InvitationListItem): number {
  return textLength(invitation.name) + textLength(invitation.email);
}

// 🔤 名前・@より前・ドメインのうち最長の文字数。
function invitationLongestLength(invitation: InvitationListItem): number {
  return Math.max(
    textLength(invitation.name),
    textLength(invitationLocal(invitation)),
    textLength(invitationDomain(invitation)),
  );
}

// 📧 ドメインのラベル数（ドット区切りの個数）。ドメインなしは 0。
function invitationDomainLabels(invitation: InvitationListItem): number {
  const domain = invitationDomain(invitation);
  return domain ? domain.split(".").length : 0;
}

// 🔤 名前・@より前・ドメインの合計文字数（コードポイント数）。
function invitationCombinedLength(invitation: InvitationListItem): number {
  return (
    textLength(invitation.name) +
    textLength(invitationLocal(invitation)) +
    textLength(invitationDomain(invitation))
  );
}

// 🔤 名前・@より前・ドメインのうち最短の文字数。
function invitationShortestLength(invitation: InvitationListItem): number {
  return Math.min(
    textLength(invitation.name),
    textLength(invitationLocal(invitation)),
    textLength(invitationDomain(invitation)),
  );
}

// 🔤 最長項目と最短項目の文字数差。
function invitationLengthSpread(invitation: InvitationListItem): number {
  return (
    invitationLongestLength(invitation) -
    invitationShortestLength(invitation)
  );
}

// 🔤 名前・@より前・ドメインのうち中央値項目の文字数。
function invitationMedianLength(invitation: InvitationListItem): number {
  return [
    textLength(invitation.name),
    textLength(invitationLocal(invitation)),
    textLength(invitationDomain(invitation)),
  ].sort((left, right) => left - right)[1];
}

// 🔤 名前の単語数（空白区切り。空白だけ・空文字は 0）。
function invitationNameWords(invitation: InvitationListItem): number {
  const name = invitation.name.trim();
  return name ? name.split(/\s+/).length : 0;
}

// 📧 トップレベルドメインの文字数。ドメインが無ければ 0 とする。
function invitationTldLength(invitation: InvitationListItem): number {
  const domain = invitationDomain(invitation);
  return domain ? textLength(domain.split(".").at(-1)!) : 0;
}

// 🔤 @より前の区分数。ドット・アンダースコア・ハイフン・プラスで区切る。
function invitationLocalSegments(invitation: InvitationListItem): number {
  return invitationLocal(invitation)
    .split(/[._+\-]+/)
    .filter(Boolean).length;
}

// 🔤 名前の最長単語の文字数。単語が無ければ 0 とする。
function invitationNameLongestWordLength(
  invitation: InvitationListItem,
): number {
  return Math.max(
    0,
    ...invitation.name
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => textLength(word)),
  );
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
      query.stateCategory &&
      invitationStateCategory(invitation) !== query.stateCategory
    )
      return false;
    if (
      query.excludeStateCategory &&
      invitationStateCategory(invitation) === query.excludeStateCategory
    )
      return false;
    if (
      query.createdWeekday !== undefined &&
      utcWeekday(invitation.createdAt) !== query.createdWeekday
    )
      return false;
    if (
      query.excludeCreatedWeekday !== undefined &&
      utcWeekday(invitation.createdAt) === query.excludeCreatedWeekday
    )
      return false;
    if (
      query.expiresWeekday !== undefined &&
      utcWeekday(invitation.expiresAt) !== query.expiresWeekday
    )
      return false;
    if (
      query.excludeExpiresWeekday !== undefined &&
      utcWeekday(invitation.expiresAt) === query.excludeExpiresWeekday
    )
      return false;
    if (
      query.createdDay !== undefined &&
      utcDay(invitation.createdAt) !== query.createdDay
    )
      return false;
    if (
      query.excludeCreatedDay !== undefined &&
      utcDay(invitation.createdAt) === query.excludeCreatedDay
    )
      return false;
    if (
      query.expiresDay !== undefined &&
      utcDay(invitation.expiresAt) !== query.expiresDay
    )
      return false;
    if (
      query.excludeExpiresDay !== undefined &&
      utcDay(invitation.expiresAt) === query.excludeExpiresDay
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      invitationTotalLength(invitation) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      invitationTotalLength(invitation) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      invitationLongestLength(invitation) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      invitationLongestLength(invitation) > query.maxLongestLength
    )
      return false;
    if (
      query.minDomainLabels !== undefined &&
      invitationDomainLabels(invitation) < query.minDomainLabels
    )
      return false;
    if (
      query.maxDomainLabels !== undefined &&
      invitationDomainLabels(invitation) > query.maxDomainLabels
    )
      return false;
    if (
      query.detailCategory &&
      invitationDetailCategory(invitation) !== query.detailCategory
    )
      return false;
    if (
      query.excludeDetailCategory &&
      invitationDetailCategory(invitation) === query.excludeDetailCategory
    )
      return false;
    if (
      query.createdHour !== undefined &&
      utcHour(invitation.createdAt) !== query.createdHour
    )
      return false;
    if (
      query.excludeCreatedHour !== undefined &&
      utcHour(invitation.createdAt) === query.excludeCreatedHour
    )
      return false;
    if (
      query.expiresHour !== undefined &&
      utcHour(invitation.expiresAt) !== query.expiresHour
    )
      return false;
    if (
      query.excludeExpiresHour !== undefined &&
      utcHour(invitation.expiresAt) === query.excludeExpiresHour
    )
      return false;
    if (
      query.minCombinedLength !== undefined &&
      invitationCombinedLength(invitation) < query.minCombinedLength
    )
      return false;
    if (
      query.maxCombinedLength !== undefined &&
      invitationCombinedLength(invitation) > query.maxCombinedLength
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      invitationShortestLength(invitation) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      invitationShortestLength(invitation) > query.maxShortestLength
    )
      return false;
    if (
      query.extendedCategory &&
      invitationExtendedCategory(invitation) !== query.extendedCategory
    )
      return false;
    if (
      query.excludeExtendedCategory &&
      invitationExtendedCategory(invitation) ===
        query.excludeExtendedCategory
    )
      return false;
    if (
      query.createdMinute !== undefined &&
      utcMinute(invitation.createdAt) !== query.createdMinute
    )
      return false;
    if (
      query.excludeCreatedMinute !== undefined &&
      utcMinute(invitation.createdAt) === query.excludeCreatedMinute
    )
      return false;
    if (
      query.expiresMinute !== undefined &&
      utcMinute(invitation.expiresAt) !== query.expiresMinute
    )
      return false;
    if (
      query.excludeExpiresMinute !== undefined &&
      utcMinute(invitation.expiresAt) === query.excludeExpiresMinute
    )
      return false;
    if (
      query.minLengthSpread !== undefined &&
      invitationLengthSpread(invitation) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      invitationLengthSpread(invitation) > query.maxLengthSpread
    )
      return false;
    if (
      query.fullCategory &&
      invitationFullCategory(invitation) !== query.fullCategory
    )
      return false;
    if (
      query.excludeFullCategory &&
      invitationFullCategory(invitation) === query.excludeFullCategory
    )
      return false;
    if (
      query.createdSecond !== undefined &&
      utcSecond(invitation.createdAt) !== query.createdSecond
    )
      return false;
    if (
      query.excludeCreatedSecond !== undefined &&
      utcSecond(invitation.createdAt) === query.excludeCreatedSecond
    )
      return false;
    if (
      query.expiresSecond !== undefined &&
      utcSecond(invitation.expiresAt) !== query.expiresSecond
    )
      return false;
    if (
      query.excludeExpiresSecond !== undefined &&
      utcSecond(invitation.expiresAt) === query.excludeExpiresSecond
    )
      return false;
    if (
      query.minMedianLength !== undefined &&
      invitationMedianLength(invitation) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      invitationMedianLength(invitation) > query.maxMedianLength
    )
      return false;
    if (
      query.minNameWords !== undefined &&
      invitationNameWords(invitation) < query.minNameWords
    )
      return false;
    if (
      query.maxNameWords !== undefined &&
      invitationNameWords(invitation) > query.maxNameWords
    )
      return false;
    if (
      query.completeCategory &&
      invitationCompleteCategory(invitation) !== query.completeCategory
    )
      return false;
    if (
      query.excludeCompleteCategory &&
      invitationCompleteCategory(invitation) ===
        query.excludeCompleteCategory
    )
      return false;
    if (
      query.createdMillisecond !== undefined &&
      utcMillisecond(invitation.createdAt) !== query.createdMillisecond
    )
      return false;
    if (
      query.excludeCreatedMillisecond !== undefined &&
      utcMillisecond(invitation.createdAt) ===
        query.excludeCreatedMillisecond
    )
      return false;
    if (
      query.expiresMillisecond !== undefined &&
      utcMillisecond(invitation.expiresAt) !== query.expiresMillisecond
    )
      return false;
    if (
      query.excludeExpiresMillisecond !== undefined &&
      utcMillisecond(invitation.expiresAt) ===
        query.excludeExpiresMillisecond
    )
      return false;
    if (
      query.tldLength !== undefined &&
      invitationTldLength(invitation) !== query.tldLength
    )
      return false;
    if (
      query.excludeTldLength !== undefined &&
      invitationTldLength(invitation) === query.excludeTldLength
    )
      return false;
    if (
      query.minLocalSegments !== undefined &&
      invitationLocalSegments(invitation) < query.minLocalSegments
    )
      return false;
    if (
      query.maxLocalSegments !== undefined &&
      invitationLocalSegments(invitation) > query.maxLocalSegments
    )
      return false;
    if (
      query.minNameLongestWordLength !== undefined &&
      invitationNameLongestWordLength(invitation) <
        query.minNameLongestWordLength
    )
      return false;
    if (
      query.maxNameLongestWordLength !== undefined &&
      invitationNameLongestWordLength(invitation) >
        query.maxNameLongestWordLength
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
      case "state-category":
        return (
          stateCategoryOrder[invitationStateCategory(left)] -
            stateCategoryOrder[invitationStateCategory(right)] ||
          compareCreated(left, right, false)
        );
      case "state-category-desc":
        return (
          stateCategoryOrder[invitationStateCategory(right)] -
            stateCategoryOrder[invitationStateCategory(left)] ||
          compareCreated(left, right, false)
        );
      case "created-weekday-asc":
      case "created-weekday-desc":
      case "created-day-asc":
      case "created-day-desc": {
        // 🗓️ 記録なしは向きによらず後ろへ置く。
        const pick = query.sort.startsWith("created-weekday")
          ? utcWeekday
          : utcDay;
        const leftValue = pick(left.createdAt);
        const rightValue = pick(right.createdAt);
        if (leftValue === undefined && rightValue === undefined)
          return compareCreated(left, right, false);
        if (leftValue === undefined) return 1;
        if (rightValue === undefined) return -1;
        return (
          (query.sort.endsWith("-asc")
            ? leftValue - rightValue
            : rightValue - leftValue) || compareCreated(left, right, false)
        );
      }
      case "expires-weekday-asc":
        return (
          (utcWeekday(left.expiresAt) ?? 0) -
            (utcWeekday(right.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-weekday-desc":
        return (
          (utcWeekday(right.expiresAt) ?? 0) -
            (utcWeekday(left.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-day-asc":
        return (
          (utcDay(left.expiresAt) ?? 0) - (utcDay(right.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-day-desc":
        return (
          (utcDay(right.expiresAt) ?? 0) - (utcDay(left.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "total-length-asc":
        return (
          invitationTotalLength(left) - invitationTotalLength(right) ||
          compareText(left.email, right.email)
        );
      case "total-length-desc":
        return (
          invitationTotalLength(right) - invitationTotalLength(left) ||
          compareText(left.email, right.email)
        );
      case "longest-length-asc":
        return (
          invitationLongestLength(left) - invitationLongestLength(right) ||
          compareText(left.email, right.email)
        );
      case "longest-length-desc":
        return (
          invitationLongestLength(right) - invitationLongestLength(left) ||
          compareText(left.email, right.email)
        );
      case "domain-labels-asc":
        return (
          invitationDomainLabels(left) - invitationDomainLabels(right) ||
          compareText(left.email, right.email)
        );
      case "domain-labels-desc":
        return (
          invitationDomainLabels(right) - invitationDomainLabels(left) ||
          compareText(left.email, right.email)
        );
      case "detail-category":
        return (
          detailCategoryOrder[invitationDetailCategory(left)] -
            detailCategoryOrder[invitationDetailCategory(right)] ||
          compareCreated(left, right, false)
        );
      case "detail-category-desc":
        return (
          detailCategoryOrder[invitationDetailCategory(right)] -
            detailCategoryOrder[invitationDetailCategory(left)] ||
          compareCreated(left, right, false)
        );
      case "created-hour-asc":
      case "created-hour-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const leftHour = utcHour(left.createdAt);
        const rightHour = utcHour(right.createdAt);
        if (leftHour === undefined && rightHour === undefined)
          return compareCreated(left, right, false);
        if (leftHour === undefined) return 1;
        if (rightHour === undefined) return -1;
        return (
          (query.sort === "created-hour-asc"
            ? leftHour - rightHour
            : rightHour - leftHour) || compareCreated(left, right, false)
        );
      }
      case "expires-hour-asc":
        return (
          (utcHour(left.expiresAt) ?? 0) - (utcHour(right.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-hour-desc":
        return (
          (utcHour(right.expiresAt) ?? 0) - (utcHour(left.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "combined-length-asc":
        return (
          invitationCombinedLength(left) - invitationCombinedLength(right) ||
          compareText(left.email, right.email)
        );
      case "combined-length-desc":
        return (
          invitationCombinedLength(right) - invitationCombinedLength(left) ||
          compareText(left.email, right.email)
        );
      case "shortest-length-asc":
        return (
          invitationShortestLength(left) - invitationShortestLength(right) ||
          compareText(left.email, right.email)
        );
      case "shortest-length-desc":
        return (
          invitationShortestLength(right) - invitationShortestLength(left) ||
          compareText(left.email, right.email)
        );
      case "extended-category":
        return (
          extendedCategoryOrder[invitationExtendedCategory(left)] -
            extendedCategoryOrder[invitationExtendedCategory(right)] ||
          compareCreated(left, right, false)
        );
      case "extended-category-desc":
        return (
          extendedCategoryOrder[invitationExtendedCategory(right)] -
            extendedCategoryOrder[invitationExtendedCategory(left)] ||
          compareCreated(left, right, false)
        );
      case "created-minute-asc":
      case "created-minute-desc": {
        // 🕒 記録なしは向きによらず後ろへ置く。
        const leftMinute = utcMinute(left.createdAt);
        const rightMinute = utcMinute(right.createdAt);
        if (leftMinute === undefined && rightMinute === undefined)
          return compareCreated(left, right, false);
        if (leftMinute === undefined) return 1;
        if (rightMinute === undefined) return -1;
        return (
          (query.sort === "created-minute-asc"
            ? leftMinute - rightMinute
            : rightMinute - leftMinute) || compareCreated(left, right, false)
        );
      }
      case "expires-minute-asc":
        return (
          (utcMinute(left.expiresAt) ?? 0) -
            (utcMinute(right.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "expires-minute-desc":
        return (
          (utcMinute(right.expiresAt) ?? 0) -
            (utcMinute(left.expiresAt) ?? 0) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      case "length-spread-asc":
        return (
          invitationLengthSpread(left) - invitationLengthSpread(right) ||
          compareText(left.email, right.email)
        );
      case "length-spread-desc":
        return (
          invitationLengthSpread(right) - invitationLengthSpread(left) ||
          compareText(left.email, right.email)
        );
      case "full-category":
        return (
          fullCategoryOrder[invitationFullCategory(left)] -
            fullCategoryOrder[invitationFullCategory(right)] ||
          compareCreated(left, right, false)
        );
      case "full-category-desc":
        return (
          fullCategoryOrder[invitationFullCategory(right)] -
            fullCategoryOrder[invitationFullCategory(left)] ||
          compareCreated(left, right, false)
        );
      case "created-second-asc":
      case "created-second-desc": {
        // 🕒 記録なし・読めない日時は向きによらず後ろへ置く。
        const leftSecond = utcSecond(left.createdAt);
        const rightSecond = utcSecond(right.createdAt);
        if (leftSecond === undefined && rightSecond === undefined)
          return compareCreated(left, right, false);
        if (leftSecond === undefined) return 1;
        if (rightSecond === undefined) return -1;
        return (
          (query.sort === "created-second-asc"
            ? leftSecond - rightSecond
            : rightSecond - leftSecond) || compareCreated(left, right, false)
        );
      }
      case "expires-second-asc":
      case "expires-second-desc": {
        // 🕒 読めない日時は向きによらず後ろへ置く。
        const leftSecond = utcSecond(left.expiresAt);
        const rightSecond = utcSecond(right.expiresAt);
        if (leftSecond === undefined && rightSecond === undefined)
          return left.expiresAt.localeCompare(right.expiresAt);
        if (leftSecond === undefined) return 1;
        if (rightSecond === undefined) return -1;
        return (
          (query.sort === "expires-second-asc"
            ? leftSecond - rightSecond
            : rightSecond - leftSecond) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      }
      case "median-length-asc":
        return (
          invitationMedianLength(left) - invitationMedianLength(right) ||
          compareText(left.email, right.email)
        );
      case "median-length-desc":
        return (
          invitationMedianLength(right) - invitationMedianLength(left) ||
          compareText(left.email, right.email)
        );
      case "name-words-asc":
        return (
          invitationNameWords(left) - invitationNameWords(right) ||
          compareText(left.email, right.email)
        );
      case "name-words-desc":
        return (
          invitationNameWords(right) - invitationNameWords(left) ||
          compareText(left.email, right.email)
        );
      case "complete-category":
        return (
          INVITATION_COMPLETE_CATEGORIES.indexOf(
            invitationCompleteCategory(left),
          ) -
            INVITATION_COMPLETE_CATEGORIES.indexOf(
              invitationCompleteCategory(right),
            ) || compareCreated(left, right, false)
        );
      case "complete-category-desc":
        return (
          INVITATION_COMPLETE_CATEGORIES.indexOf(
            invitationCompleteCategory(right),
          ) -
            INVITATION_COMPLETE_CATEGORIES.indexOf(
              invitationCompleteCategory(left),
            ) || compareCreated(left, right, false)
        );
      case "created-millisecond-asc":
      case "created-millisecond-desc": {
        // 🕒 記録なし・読めない日時は向きによらず後ろへ置く。
        const leftMillisecond = utcMillisecond(left.createdAt);
        const rightMillisecond = utcMillisecond(right.createdAt);
        if (leftMillisecond === undefined && rightMillisecond === undefined)
          return compareCreated(left, right, false);
        if (leftMillisecond === undefined) return 1;
        if (rightMillisecond === undefined) return -1;
        return (
          (query.sort === "created-millisecond-asc"
            ? leftMillisecond - rightMillisecond
            : rightMillisecond - leftMillisecond) ||
          compareCreated(left, right, false)
        );
      }
      case "expires-millisecond-asc":
      case "expires-millisecond-desc": {
        // 🕒 読めない日時は向きによらず後ろへ置く。
        const leftMillisecond = utcMillisecond(left.expiresAt);
        const rightMillisecond = utcMillisecond(right.expiresAt);
        if (leftMillisecond === undefined && rightMillisecond === undefined)
          return left.expiresAt.localeCompare(right.expiresAt);
        if (leftMillisecond === undefined) return 1;
        if (rightMillisecond === undefined) return -1;
        return (
          (query.sort === "expires-millisecond-asc"
            ? leftMillisecond - rightMillisecond
            : rightMillisecond - leftMillisecond) ||
          left.expiresAt.localeCompare(right.expiresAt)
        );
      }
      case "tld-length-asc":
        return (
          invitationTldLength(left) - invitationTldLength(right) ||
          compareText(left.email, right.email)
        );
      case "tld-length-desc":
        return (
          invitationTldLength(right) - invitationTldLength(left) ||
          compareText(left.email, right.email)
        );
      case "local-segments-asc":
        return (
          invitationLocalSegments(left) - invitationLocalSegments(right) ||
          compareText(left.email, right.email)
        );
      case "local-segments-desc":
        return (
          invitationLocalSegments(right) - invitationLocalSegments(left) ||
          compareText(left.email, right.email)
        );
      case "name-longest-word-asc":
        return (
          invitationNameLongestWordLength(left) -
            invitationNameLongestWordLength(right) ||
          compareText(left.email, right.email)
        );
      case "name-longest-word-desc":
        return (
          invitationNameLongestWordLength(right) -
            invitationNameLongestWordLength(left) ||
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
    // 🧩 状態区分（ロール×状態×発行日時記録）の集計。
    stateCategories: (
      [
        "editor-active-recorded",
        "viewer-active-recorded",
        "editor-active-missing",
        "viewer-active-missing",
        "editor-expired-recorded",
        "viewer-expired-recorded",
        "editor-expired-missing",
        "viewer-expired-missing",
      ] as const
    ).map((stateCategory) => ({
      stateCategory,
      count: invitations.filter(
        (invitation) =>
          invitationStateCategory(invitation) === stateCategory,
      ).length,
    })),
    // 🗓️ 発行曜日・期限曜日（UTC、0=日曜）の集計。
    // 記録なし・読めない日時は含めない。
    createdWeekdays: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const weekday = utcWeekday(invitation.createdAt);
        if (weekday !== undefined)
          counts.set(weekday, (counts.get(weekday) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([weekday, count]) => ({ weekday, count }));
    })(),
    expiresWeekdays: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const weekday = utcWeekday(invitation.expiresAt);
        if (weekday !== undefined)
          counts.set(weekday, (counts.get(weekday) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([weekday, count]) => ({ weekday, count }));
    })(),
    // 🗓️ 発行日・期限日（UTC、1〜31）の集計。
    createdDays: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const day = utcDay(invitation.createdAt);
        if (day !== undefined) counts.set(day, (counts.get(day) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([day, count]) => ({ day, count }));
    })(),
    expiresDays: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const day = utcDay(invitation.expiresAt);
        if (day !== undefined) counts.set(day, (counts.get(day) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([day, count]) => ({ day, count }));
    })(),
    // 🧩 詳細区分（ロール×状態×発行日時記録×ドメイン形状）の集計。
    detailCategories: (["editor-active-recorded-multi", "editor-active-recorded-single", "viewer-active-recorded-multi", "viewer-active-recorded-single", "editor-active-missing-multi", "editor-active-missing-single", "viewer-active-missing-multi", "viewer-active-missing-single", "editor-expired-recorded-multi", "editor-expired-recorded-single", "viewer-expired-recorded-multi", "viewer-expired-recorded-single", "editor-expired-missing-multi", "editor-expired-missing-single", "viewer-expired-missing-multi", "viewer-expired-missing-single"] as const).map((category) => ({
      category,
      count: invitations.filter(
        (invitation) => invitationDetailCategory(invitation) === category,
      ).length,
    })),
    // 🕒 発行時・期限時（UTC、0〜23）の集計。
    // 記録なし・読めない日時は含めない。
    createdHours: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const hour = utcHour(invitation.createdAt);
        if (hour !== undefined) counts.set(hour, (counts.get(hour) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([hour, count]) => ({ hour, count }));
    })(),
    expiresHours: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const hour = utcHour(invitation.expiresAt);
        if (hour !== undefined) counts.set(hour, (counts.get(hour) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([hour, count]) => ({ hour, count }));
    })(),
    // 🧩 拡張区分（詳細区分×名前の空白の有無）の集計。
    extendedCategories: (["editor-active-recorded-multi-spaced", "editor-active-recorded-multi-compact", "editor-active-recorded-single-spaced", "editor-active-recorded-single-compact", "viewer-active-recorded-multi-spaced", "viewer-active-recorded-multi-compact", "viewer-active-recorded-single-spaced", "viewer-active-recorded-single-compact", "editor-active-missing-multi-spaced", "editor-active-missing-multi-compact", "editor-active-missing-single-spaced", "editor-active-missing-single-compact", "viewer-active-missing-multi-spaced", "viewer-active-missing-multi-compact", "viewer-active-missing-single-spaced", "viewer-active-missing-single-compact", "editor-expired-recorded-multi-spaced", "editor-expired-recorded-multi-compact", "editor-expired-recorded-single-spaced", "editor-expired-recorded-single-compact", "viewer-expired-recorded-multi-spaced", "viewer-expired-recorded-multi-compact", "viewer-expired-recorded-single-spaced", "viewer-expired-recorded-single-compact", "editor-expired-missing-multi-spaced", "editor-expired-missing-multi-compact", "editor-expired-missing-single-spaced", "editor-expired-missing-single-compact", "viewer-expired-missing-multi-spaced", "viewer-expired-missing-multi-compact", "viewer-expired-missing-single-spaced", "viewer-expired-missing-single-compact"] as const).map((category) => ({
      category,
      count: invitations.filter(
        (invitation) => invitationExtendedCategory(invitation) === category,
      ).length,
    })),
    // 🕒 発行分・期限分（UTC、0〜59）の集計。
    // 記録なし・読めない日時は含めない。
    createdMinutes: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const minute = utcMinute(invitation.createdAt);
        if (minute !== undefined)
          counts.set(minute, (counts.get(minute) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([minute, count]) => ({ minute, count }));
    })(),
    expiresMinutes: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const minute = utcMinute(invitation.expiresAt);
        if (minute !== undefined)
          counts.set(minute, (counts.get(minute) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([minute, count]) => ({ minute, count }));
    })(),
    // 🧩 全区分（拡張区分×@より前のドットの有無）の集計。
    fullCategories: (["editor-active-recorded-multi-spaced-dotted", "editor-active-recorded-multi-spaced-plain", "editor-active-recorded-multi-compact-dotted", "editor-active-recorded-multi-compact-plain", "editor-active-recorded-single-spaced-dotted", "editor-active-recorded-single-spaced-plain", "editor-active-recorded-single-compact-dotted", "editor-active-recorded-single-compact-plain", "viewer-active-recorded-multi-spaced-dotted", "viewer-active-recorded-multi-spaced-plain", "viewer-active-recorded-multi-compact-dotted", "viewer-active-recorded-multi-compact-plain", "viewer-active-recorded-single-spaced-dotted", "viewer-active-recorded-single-spaced-plain", "viewer-active-recorded-single-compact-dotted", "viewer-active-recorded-single-compact-plain", "editor-active-missing-multi-spaced-dotted", "editor-active-missing-multi-spaced-plain", "editor-active-missing-multi-compact-dotted", "editor-active-missing-multi-compact-plain", "editor-active-missing-single-spaced-dotted", "editor-active-missing-single-spaced-plain", "editor-active-missing-single-compact-dotted", "editor-active-missing-single-compact-plain", "viewer-active-missing-multi-spaced-dotted", "viewer-active-missing-multi-spaced-plain", "viewer-active-missing-multi-compact-dotted", "viewer-active-missing-multi-compact-plain", "viewer-active-missing-single-spaced-dotted", "viewer-active-missing-single-spaced-plain", "viewer-active-missing-single-compact-dotted", "viewer-active-missing-single-compact-plain", "editor-expired-recorded-multi-spaced-dotted", "editor-expired-recorded-multi-spaced-plain", "editor-expired-recorded-multi-compact-dotted", "editor-expired-recorded-multi-compact-plain", "editor-expired-recorded-single-spaced-dotted", "editor-expired-recorded-single-spaced-plain", "editor-expired-recorded-single-compact-dotted", "editor-expired-recorded-single-compact-plain", "viewer-expired-recorded-multi-spaced-dotted", "viewer-expired-recorded-multi-spaced-plain", "viewer-expired-recorded-multi-compact-dotted", "viewer-expired-recorded-multi-compact-plain", "viewer-expired-recorded-single-spaced-dotted", "viewer-expired-recorded-single-spaced-plain", "viewer-expired-recorded-single-compact-dotted", "viewer-expired-recorded-single-compact-plain", "editor-expired-missing-multi-spaced-dotted", "editor-expired-missing-multi-spaced-plain", "editor-expired-missing-multi-compact-dotted", "editor-expired-missing-multi-compact-plain", "editor-expired-missing-single-spaced-dotted", "editor-expired-missing-single-spaced-plain", "editor-expired-missing-single-compact-dotted", "editor-expired-missing-single-compact-plain", "viewer-expired-missing-multi-spaced-dotted", "viewer-expired-missing-multi-spaced-plain", "viewer-expired-missing-multi-compact-dotted", "viewer-expired-missing-multi-compact-plain", "viewer-expired-missing-single-spaced-dotted", "viewer-expired-missing-single-spaced-plain", "viewer-expired-missing-single-compact-dotted", "viewer-expired-missing-single-compact-plain"] as const).map((category) => ({
      category,
      count: invitations.filter(
        (invitation) => invitationFullCategory(invitation) === category,
      ).length,
    })),
    // 🕒 発行秒・期限秒（UTC、0〜59）の集計。
    // 記録なし・読めない日時は含めない。
    createdSeconds: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const second = utcSecond(invitation.createdAt);
        if (second !== undefined)
          counts.set(second, (counts.get(second) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([second, count]) => ({ second, count }));
    })(),
    expiresSeconds: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const second = utcSecond(invitation.expiresAt);
        if (second !== undefined)
          counts.set(second, (counts.get(second) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([second, count]) => ({ second, count }));
    })(),
    // 🧩 完全区分（全区分×ドメインの数字の有無）の集計。
    completeCategories: INVITATION_COMPLETE_CATEGORIES.map((category) => ({
      category,
      count: invitations.filter(
        (invitation) => invitationCompleteCategory(invitation) === category,
      ).length,
    })),
    // 🕒 発行ミリ秒・期限ミリ秒（UTC、0〜999）の集計。
    // 記録なし・読めない日時は含めない。
    createdMilliseconds: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const millisecond = utcMillisecond(invitation.createdAt);
        if (millisecond !== undefined)
          counts.set(millisecond, (counts.get(millisecond) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([millisecond, count]) => ({ millisecond, count }));
    })(),
    expiresMilliseconds: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const millisecond = utcMillisecond(invitation.expiresAt);
        if (millisecond !== undefined)
          counts.set(millisecond, (counts.get(millisecond) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([millisecond, count]) => ({ millisecond, count }));
    })(),
    // 📧 トップレベルドメインの文字数の集計。ドメインなしは 0。
    tldLengths: (() => {
      const counts = new Map<number, number>();
      for (const invitation of invitations) {
        const tldLength = invitationTldLength(invitation);
        counts.set(tldLength, (counts.get(tldLength) || 0) + 1);
      }
      return [...counts.entries()]
        .sort(([left], [right]) => left - right)
        .map(([tldLength, count]) => ({ tldLength, count }));
    })(),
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
