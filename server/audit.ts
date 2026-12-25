// 📋 監査ログの保存ストア
// 保存先は AUDIT_LOG_FILE（既定: data/audit.json）。保持は最新 1000 件まで。
// 記録対象は管理操作とログインロックだけに絞り、秘密情報（トークン・パスワード）は
// 呼び出し側でもここでも含めない。閲覧は owner のみ（認可は HTTP 層）。

import { randomUUID } from "node:crypto";
import path from "node:path";
import { createJsonStore } from "./store";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";
import type { User } from "./auth";

const filePath =
  process.env.AUDIT_LOG_FILE ||
  path.resolve(process.cwd(), "data/audit.json");
export const MAX_AUDIT_ENTRIES = 1000;

// 📌 記録する操作の一覧。新しい管理操作を足したらここにも追加する。
export const AUDIT_ACTIONS = [
  "member.invited",
  "member.joined",
  "member.role_changed",
  "member.removed",
  "api_key.created",
  "api_key.revoked",
  "trigger.created",
  "trigger.revoked",
  "schedule.created",
  "schedule.updated",
  "schedule.deleted",
  "backup.exported",
  "backup.restored",
  "recipe.deleted",
  "recipe.restored",
  "recipe.duplicated",
  "recipe.pinned",
  "recipe.unpinned",
  "recipe.exported",
  "recipe.imported",
  "session.revoked",
  "member.password_changed",
  "auth.login_locked",
  "member.totp_enabled",
  "member.totp_disabled",
  "member.totp_recovery_regenerated",
  "member.totp_recovery_used",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditEntry = {
  id: string;
  createdAt: string;
  action: AuditAction;
  // 👤 操作者。AUTH_REQUIRED=false のローカル操作では未ログインのため null。
  actor: { id: string; name: string; role: User["role"] } | null;
  // 🏠 所属ワークスペース。ローカル操作では特定できないため null。
  workspaceId: string | null;
  // 🎯 対象の識別子（メンバー ID・レシピ ID 等）。秘密情報は入れない。
  target?: string;
  // 📝 補足（対象名・変更内容の要約）。秘密情報は入れない。
  detail?: string;
};

const store = createJsonStore<AuditEntry[]>(filePath, () => []);

// 📝 記録はベストエフォートにする。監査ログの書き込み失敗で
// 本来の管理操作まで失敗させない（失敗はサーバーログにだけ残す）。
async function record(
  actor: User | null | undefined,
  action: AuditAction,
  target?: string,
  detail?: string,
  // 🏠 操作者がいない記録（ログインロック等）の宛先ワークスペース。
  // 指定が無ければ操作者の所属、どちらも無ければ null。
  workspaceId?: string | null,
) {
  try {
    await store.serialized(async () => {
      const entries = await store.read();
      entries.push({
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        action,
        actor: actor
          ? { id: actor.id, name: actor.name, role: actor.role }
          : null,
        workspaceId: workspaceId ?? actor?.workspaceId ?? null,
        ...(target ? { target: target.slice(0, 200) } : {}),
        ...(detail ? { detail: detail.slice(0, 500) } : {}),
      });
      // 🧹 保持上限を超えたら古い記録から捨てる。
      await store.write(entries.slice(-MAX_AUDIT_ENTRIES));
    });
  } catch (error) {
    console.error("audit log write failed:", error);
  }
}

// 🔎 監査ログの検索条件。検証は shared/validation.ts 側で行う。
export type AuditFilter = {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべてを対象にする。
  match?: "all" | "action" | "actor" | "target" | "detail" | "id";
  actorId?: string;
  actor?: string;
  excludeActor?: string;
  actorRole?: User["role"] | "local";
  excludeActorRole?: User["role"] | "local";
  action?: AuditAction;
  excludeAction?: AuditAction;
  actionGroup?: string;
  excludeActionGroup?: string;
  // 🏠 ワークスペースの記録か、ローカル操作（ワークスペース不明）か。
  scope?: "workspace" | "local";
  excludeScope?: "workspace" | "local";
  createdYear?: number;
  excludeCreatedYear?: number;
  // 📋 複合区分（記録範囲×対象・補足のそろい具合）と記録月・曜日（UTC）。
  recordKind?: "workspace-complete" | "workspace-partial" | "workspace-bare" | "local-complete" | "local-partial" | "local-bare";
  excludeRecordKind?: "workspace-complete" | "workspace-partial" | "workspace-bare" | "local-complete" | "local-partial" | "local-bare";
  createdMonth?: number;
  excludeCreatedMonth?: number;
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  // 👤 操作者の有無と操作者名の文字数（操作者なしは 0）。
  hasActor?: "yes" | "no";
  minActorNameLength?: number;
  maxActorNameLength?: number;
  // 📋 操作者区分（ロール×対象・補足のそろい具合）と記録年月・記録日（UTC）。
  category?: string;
  excludeCategory?: string;
  createdYearMonth?: string;
  excludeCreatedYearMonth?: string;
  createdDay?: number;
  excludeCreatedDay?: number;
  // 🔢 記録ID・操作者ID・操作種別の文字数（操作者なしは 0）。
  minIdLength?: number;
  maxIdLength?: number;
  minActorIdLength?: number;
  maxActorIdLength?: number;
  minActionLength?: number;
  maxActionLength?: number;
  // 📋 詳細区分（記録範囲×ロール×対象・補足のそろい具合）と記録時（UTC）。
  detailCategory?: string;
  excludeDetailCategory?: string;
  createdHour?: number;
  excludeCreatedHour?: number;
  // 🔢 記録ID・操作者ID・操作種別の合計／最長項目の文字数。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  // 📋 拡張区分（記録範囲×ロール×対象・補足の有無）と記録分（UTC）。
  extendedCategory?: string;
  excludeExtendedCategory?: string;
  createdMinute?: number;
  excludeCreatedMinute?: number;
  // 🔢 記録ID・操作者ID・操作種別の最短項目の文字数。
  minShortestLength?: number;
  maxShortestLength?: number;
  // 📋 全区分（拡張区分×操作者名の空白の有無）と記録秒（UTC）。
  fullCategory?: string;
  excludeFullCategory?: string;
  createdSecond?: number;
  excludeCreatedSecond?: number;
  // 🔢 記録ID・操作者ID・操作種別の最長と最短の文字数差。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 📋 完全区分（全区分×補足の空白の有無）と記録ミリ秒（UTC）、
  // 中央値項目の文字数と操作者名・補足の単語数の範囲。
  completeCategory?: string;
  excludeCompleteCategory?: string;
  createdMillisecond?: number;
  excludeCreatedMillisecond?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minActorNameWords?: number;
  maxActorNameWords?: number;
  minDetailWords?: number;
  maxDetailWords?: number;
  target?: string;
  excludeTarget?: string;
  detail?: string;
  excludeDetail?: string;
  minTargetLength?: number;
  maxTargetLength?: number;
  minDetailLength?: number;
  maxDetailLength?: number;
  hasTarget?: "yes" | "no";
  hasDetail?: "yes" | "no";
  from?: string;
  to?: string;
  order?: "newest" | "oldest";
  sort?:
    | "relevance"
    | "action-asc"
    | "action-desc"
    | "actor-asc"
    | "actor-desc"
    | "target-asc"
    | "target-desc"
    | "detail-asc"
    | "detail-desc"
    | "target-length-asc"
    | "target-length-desc"
    | "detail-length-asc"
    | "detail-length-desc"
    | "workspace-first"
    | "local-first"
    | "record-kind"
    | "record-kind-desc"
    | "actor-length-asc"
    | "actor-length-desc"
    | "id-asc"
    | "id-desc"
    | "category"
    | "category-desc"
    | "created-year-month-asc"
    | "created-year-month-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "actor-id-length-asc"
    | "actor-id-length-desc"
    | "action-length-asc"
    | "action-length-desc"
    | "detail-category"
    | "detail-category-desc"
    | "created-hour-asc"
    | "created-hour-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "full-category"
    | "full-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "complete-category"
    | "complete-category-desc"
    | "created-millisecond-asc"
    | "created-millisecond-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "actor-name-words-asc"
    | "actor-name-words-desc"
    | "detail-words-asc"
    | "detail-words-desc";
  limit?: number;
  offset?: number;
};
function includesKeyword(values: Array<string | undefined>, q: string) {
  return values
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q.toLowerCase());
}

export const audit = {
  record,
  // 📋 既定は新しい順に返す。自分のワークスペースの記録と、
  // ワークスペース不明のローカル操作の記録だけが見える。
  // 検索は保持済み記録の範囲だけを対象にし、保持上限は変えない。
  list: async (workspaceId: string, filter: AuditFilter = {}) => {
    const direction = filter.order === "oldest" ? 1 : -1;
    // 👀 見える範囲の全件。選択肢の件数と全件数はここから数え、
    // 絞り込みで選択肢が消えないようにする。
    const visible = (await store.read()).filter(
      (entry) =>
        entry.workspaceId === workspaceId || entry.workspaceId === null,
    );
    const tally = <T extends string>(keys: T[]) =>
      [...new Set(keys)].map((key) => ({
        key,
        count: keys.filter((item) => item === key).length,
      }));
    // 📋 複合区分は記録範囲と対象・補足のそろい具合の組み合わせ。
    const recordKindOf = (entry: AuditEntry) =>
      `${entry.workspaceId === null ? "local" : "workspace"}-${
        entry.target && entry.detail
          ? "complete"
          : entry.target || entry.detail
            ? "partial"
            : "bare"
      }`;
    // 📋 操作者区分はロール（操作者なしは local）と対象・補足のそろい具合。
    const completenessOf = (entry: AuditEntry) =>
      entry.target && entry.detail
        ? "complete"
        : entry.target || entry.detail
          ? "partial"
          : "bare";
    const categoryOf = (entry: AuditEntry) =>
      `${entry.actor?.role ?? "local"}-${completenessOf(entry)}`;
    const categoryOrder = ["owner", "editor", "viewer", "local"].flatMap(
      (role) =>
        ["complete", "partial", "bare"].map(
          (completeness) => `${role}-${completeness}`,
        ),
    );
    // 📋 詳細区分は記録範囲×ロール×対象・補足のそろい具合。
    // ワークスペースの記録・owner・対象と補足ありを先に並べる。
    const detailCategoryOf = (entry: AuditEntry) =>
      `${entry.workspaceId === null ? "local" : "workspace"}-${categoryOf(entry)}`;
    const detailCategoryOrder = ["workspace", "local"].flatMap((scope) =>
      categoryOrder.map((category) => `${scope}-${category}`),
    );
    // 🕐 記録時は UTC。日時が読めない記録は対象外にする。
    const createdHourOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCHours();
    };
    // 🔢 合計・最長項目は記録ID・操作者ID・操作種別の文字数から数える。
    const itemLengthsOf = (entry: AuditEntry) => [
      [...entry.id].length,
      [...(entry.actor?.id ?? "")].length,
      [...entry.action].length,
    ];
    const totalLengthOf = (entry: AuditEntry) =>
      itemLengthsOf(entry).reduce((sum, length) => sum + length, 0);
    const longestLengthOf = (entry: AuditEntry) =>
      Math.max(...itemLengthsOf(entry));
    const shortestLengthOf = (entry: AuditEntry) =>
      Math.min(...itemLengthsOf(entry));
    const lengthSpreadOf = (entry: AuditEntry) =>
      longestLengthOf(entry) - shortestLengthOf(entry);
    // 📋 拡張区分は記録範囲×ロール×対象・補足の有無の組み合わせ。
    // ワークスペースの記録・owner・対象と補足ありを先に並べる。
    const extendedCategoryOf = (entry: AuditEntry) =>
      `${entry.workspaceId === null ? "local" : "workspace"}-${
        entry.actor?.role ?? "local"
      }-${
        entry.target && entry.detail
          ? "complete"
          : entry.target
            ? "target-only"
            : entry.detail
              ? "detail-only"
              : "bare"
      }`;
    const extendedCategoryOrder = ["workspace", "local"].flatMap((scope) =>
      ["owner", "editor", "viewer", "local"].flatMap((role) =>
        ["complete", "target-only", "detail-only", "bare"].map(
          (kind) => `${scope}-${role}-${kind}`,
        ),
      ),
    );
    // 🕐 記録分は UTC。日時が読めない記録は対象外にする。
    const createdMinuteOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCMinutes();
    };
    // 📋 全区分は拡張区分×操作者名の空白の有無。操作者なしは空白なし。
    const fullCategoryOf = (entry: AuditEntry) =>
      `${extendedCategoryOf(entry)}-${
        /\s/.test(entry.actor?.name ?? "") ? "spaced" : "compact"
      }`;
    const fullCategoryOrder = extendedCategoryOrder.flatMap((extended) =>
      ["spaced", "compact"].map((spacing) => `${extended}-${spacing}`),
    );
    // 🕐 記録秒は UTC。日時が読めない記録は対象外にする。
    const createdSecondOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCSeconds();
    };
    // 📋 完全区分は全区分×補足の空白の有無。補足なしは空白なし。
    // 補足そのものは集計へ含めない。
    const completeCategoryOf = (entry: AuditEntry) =>
      `${fullCategoryOf(entry)}-${
        /\s/.test(entry.detail ?? "") ? "detail-spaced" : "detail-compact"
      }`;
    const completeCategoryOrder = fullCategoryOrder.flatMap((full) =>
      ["detail-spaced", "detail-compact"].map((spacing) => `${full}-${spacing}`),
    );
    // 🕐 記録ミリ秒は UTC。日時が読めない記録は対象外にする。
    const createdMillisecondOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCMilliseconds();
    };
    // 🔢 中央値項目は記録ID・操作者ID・操作種別の真ん中の文字数。
    const medianLengthOf = (entry: AuditEntry) =>
      [...itemLengthsOf(entry)].sort((a, b) => a - b)[1];
    // 🔤 単語数は空白区切りで数える（空白だけは 0）。
    const wordsOf = (value: string) =>
      value.trim() ? value.trim().split(/\s+/).length : 0;
    const actorNameWordsOf = (entry: AuditEntry) =>
      wordsOf(entry.actor?.name ?? "");
    const detailWordsOf = (entry: AuditEntry) => wordsOf(entry.detail ?? "");
    // 🗓️ 記録年月・記録日は UTC。日時が読めない記録は対象外にする。
    const createdYearMonthOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime())
        ? null
        : `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    };
    const createdDayOf = (entry: AuditEntry) => {
      const date = new Date(entry.createdAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCDate();
    };
    const recordKindOrder = [
      "workspace-complete",
      "workspace-partial",
      "workspace-bare",
      "local-complete",
      "local-partial",
      "local-bare",
    ];
    const counts = {
      actionGroups: tally(
        visible.map((entry) => entry.action.split(".")[0]),
      ).map(({ key, count }) => ({ group: key, count })),
      actions: tally(visible.map((entry) => entry.action)).map(
        ({ key, count }) => ({ action: key, count }),
      ),
      actorRoles: tally(
        visible.map((entry) => entry.actor?.role ?? "local"),
      ).map(({ key, count }) => ({ role: key, count })),
      actors: tally(
        visible.flatMap((entry) =>
          entry.actor ? [entry.actor.name, entry.actor.id] : [],
        ),
      )
        .map(({ key, count }) => ({ actor: key, count }))
        .sort((a, b) => b.count - a.count || a.actor.localeCompare(b.actor)),
      hasTarget: (["yes", "no"] as const).map((value) => ({
        value,
        count: visible.filter((entry) =>
          value === "yes" ? Boolean(entry.target) : !entry.target,
        ).length,
      })),
      hasDetail: (["yes", "no"] as const).map((value) => ({
        value,
        count: visible.filter((entry) =>
          value === "yes" ? Boolean(entry.detail) : !entry.detail,
        ).length,
      })),
      years: tally(
        visible.map((entry) => String(new Date(entry.createdAt).getUTCFullYear())),
      )
        .map(({ key, count }) => ({ year: Number(key), count }))
        .sort((a, b) => b.year - a.year),
      scopes: (["workspace", "local"] as const).map((value) => ({
        value,
        count: visible.filter((entry) =>
          value === "local"
            ? entry.workspaceId === null
            : entry.workspaceId !== null,
        ).length,
      })),
      recordKinds: recordKindOrder.map((value) => ({
        value,
        count: visible.filter((entry) => recordKindOf(entry) === value).length,
      })),
      months: tally(
        visible.map((entry) =>
          String(new Date(entry.createdAt).getUTCMonth() + 1),
        ),
      )
        .map(({ key, count }) => ({ month: Number(key), count }))
        .sort((a, b) => a.month - b.month),
      weekdays: tally(
        visible.map((entry) => String(new Date(entry.createdAt).getUTCDay())),
      )
        .map(({ key, count }) => ({ weekday: Number(key), count }))
        .sort((a, b) => a.weekday - b.weekday),
      actorPresence: (["yes", "no"] as const).map((value) => ({
        value,
        count: visible.filter((entry) =>
          value === "yes" ? Boolean(entry.actor) : !entry.actor,
        ).length,
      })),
      categories: categoryOrder.map((value) => ({
        value,
        count: visible.filter((entry) => categoryOf(entry) === value).length,
      })),
      yearMonths: tally(
        visible.flatMap((entry) => {
          const yearMonth = createdYearMonthOf(entry);
          return yearMonth ? [yearMonth] : [];
        }),
      )
        .map(({ key, count }) => ({ yearMonth: key, count }))
        .sort((a, b) => b.yearMonth.localeCompare(a.yearMonth)),
      days: tally(
        visible.flatMap((entry) => {
          const day = createdDayOf(entry);
          return day === null ? [] : [String(day)];
        }),
      )
        .map(({ key, count }) => ({ day: Number(key), count }))
        .sort((a, b) => a.day - b.day),
      detailCategories: detailCategoryOrder.map((value) => ({
        value,
        count: visible.filter(
          (entry) => detailCategoryOf(entry) === value,
        ).length,
      })),
      extendedCategories: extendedCategoryOrder.map((value) => ({
        value,
        count: visible.filter(
          (entry) => extendedCategoryOf(entry) === value,
        ).length,
      })),
      minutes: tally(
        visible.flatMap((entry) => {
          const minute = createdMinuteOf(entry);
          return minute === null ? [] : [String(minute)];
        }),
      )
        .map(({ key, count }) => ({ minute: Number(key), count }))
        .sort((a, b) => a.minute - b.minute),
      fullCategories: fullCategoryOrder.map((value) => ({
        value,
        count: visible.filter((entry) => fullCategoryOf(entry) === value)
          .length,
      })),
      seconds: tally(
        visible.flatMap((entry) => {
          const second = createdSecondOf(entry);
          return second === null ? [] : [String(second)];
        }),
      )
        .map(({ key, count }) => ({ second: Number(key), count }))
        .sort((a, b) => a.second - b.second),
      completeCategories: completeCategoryOrder.map((value) => ({
        value,
        count: visible.filter(
          (entry) => completeCategoryOf(entry) === value,
        ).length,
      })),
      milliseconds: tally(
        visible.flatMap((entry) => {
          const millisecond = createdMillisecondOf(entry);
          return millisecond === null ? [] : [String(millisecond)];
        }),
      )
        .map(({ key, count }) => ({ millisecond: Number(key), count }))
        .sort((a, b) => a.millisecond - b.millisecond),
      hours: tally(
        visible.flatMap((entry) => {
          const hour = createdHourOf(entry);
          return hour === null ? [] : [String(hour)];
        }),
      )
        .map(({ key, count }) => ({ hour: Number(key), count }))
        .sort((a, b) => a.hour - b.hour),
    };
    // 🔎 キーワードは複数語・引用句・除外語として解釈し、対象を選べる。
    const terms = parseKeywordTerms(filter.q);
    const fieldsOf = (entry: AuditEntry): KeywordField[] => {
      const all: KeywordField[] = [
        { kind: "action", value: entry.action.toLowerCase() },
        ...(entry.actor
          ? [
              { kind: "actor", value: entry.actor.name.toLowerCase() },
              { kind: "actor", value: entry.actor.id.toLowerCase() },
              { kind: "actor", value: entry.actor.role.toLowerCase() },
            ]
          : [{ kind: "actor", value: "local" }]),
        ...(entry.target
          ? [{ kind: "target", value: entry.target.toLowerCase() }]
          : []),
        ...(entry.detail
          ? [{ kind: "detail", value: entry.detail.toLowerCase() }]
          : []),
        { kind: "id", value: entry.id.toLowerCase() },
      ];
      return !filter.match || filter.match === "all"
        ? all
        : all.filter((field) => field.kind === filter.match);
    };
    const relevanceWeights = {
      action: 40,
      actor: 30,
      target: 25,
      detail: 15,
      id: 10,
    };
    const entries = visible
      .filter((entry) => !filter.action || entry.action === filter.action)
      .filter(
        (entry) => !filter.excludeAction || entry.action !== filter.excludeAction,
      )
      .filter(
        (entry) =>
          !filter.actionGroup ||
          entry.action.split(".")[0] === filter.actionGroup,
      )
      .filter(
        (entry) =>
          !filter.excludeActionGroup ||
          entry.action.split(".")[0] !== filter.excludeActionGroup,
      )
      .filter(
        (entry) =>
          !filter.scope ||
          (filter.scope === "local"
            ? entry.workspaceId === null
            : entry.workspaceId !== null),
      )
      .filter(
        (entry) =>
          !filter.excludeScope ||
          (filter.excludeScope === "local"
            ? entry.workspaceId !== null
            : entry.workspaceId === null),
      )
      .filter(
        (entry) =>
          !filter.createdYear ||
          new Date(entry.createdAt).getUTCFullYear() === filter.createdYear,
      )
      .filter(
        (entry) =>
          !filter.excludeCreatedYear ||
          new Date(entry.createdAt).getUTCFullYear() !==
            filter.excludeCreatedYear,
      )
      .filter(
        (entry) =>
          !filter.recordKind || recordKindOf(entry) === filter.recordKind,
      )
      .filter(
        (entry) =>
          !filter.excludeRecordKind ||
          recordKindOf(entry) !== filter.excludeRecordKind,
      )
      .filter(
        (entry) =>
          !filter.createdMonth ||
          new Date(entry.createdAt).getUTCMonth() + 1 === filter.createdMonth,
      )
      .filter(
        (entry) =>
          !filter.excludeCreatedMonth ||
          new Date(entry.createdAt).getUTCMonth() + 1 !==
            filter.excludeCreatedMonth,
      )
      .filter(
        (entry) =>
          filter.createdWeekday === undefined ||
          new Date(entry.createdAt).getUTCDay() === filter.createdWeekday,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedWeekday === undefined ||
          new Date(entry.createdAt).getUTCDay() !==
            filter.excludeCreatedWeekday,
      )
      .filter(
        (entry) =>
          !filter.hasActor ||
          (filter.hasActor === "yes" ? Boolean(entry.actor) : !entry.actor),
      )
      .filter(
        (entry) =>
          filter.minActorNameLength === undefined ||
          [...(entry.actor?.name ?? "")].length >= filter.minActorNameLength,
      )
      .filter(
        (entry) =>
          filter.maxActorNameLength === undefined ||
          [...(entry.actor?.name ?? "")].length <= filter.maxActorNameLength,
      )
      .filter(
        (entry) => !filter.category || categoryOf(entry) === filter.category,
      )
      .filter(
        (entry) =>
          !filter.excludeCategory ||
          categoryOf(entry) !== filter.excludeCategory,
      )
      .filter(
        (entry) =>
          !filter.createdYearMonth ||
          createdYearMonthOf(entry) === filter.createdYearMonth,
      )
      .filter(
        (entry) =>
          !filter.excludeCreatedYearMonth ||
          createdYearMonthOf(entry) !== filter.excludeCreatedYearMonth,
      )
      .filter(
        (entry) =>
          filter.createdDay === undefined ||
          createdDayOf(entry) === filter.createdDay,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedDay === undefined ||
          createdDayOf(entry) !== filter.excludeCreatedDay,
      )
      .filter(
        (entry) =>
          filter.minIdLength === undefined ||
          [...entry.id].length >= filter.minIdLength,
      )
      .filter(
        (entry) =>
          filter.maxIdLength === undefined ||
          [...entry.id].length <= filter.maxIdLength,
      )
      .filter(
        (entry) =>
          filter.minActorIdLength === undefined ||
          [...(entry.actor?.id ?? "")].length >= filter.minActorIdLength,
      )
      .filter(
        (entry) =>
          filter.maxActorIdLength === undefined ||
          [...(entry.actor?.id ?? "")].length <= filter.maxActorIdLength,
      )
      .filter(
        (entry) =>
          filter.minActionLength === undefined ||
          [...entry.action].length >= filter.minActionLength,
      )
      .filter(
        (entry) =>
          filter.maxActionLength === undefined ||
          [...entry.action].length <= filter.maxActionLength,
      )
      .filter(
        (entry) =>
          !filter.detailCategory ||
          detailCategoryOf(entry) === filter.detailCategory,
      )
      .filter(
        (entry) =>
          !filter.excludeDetailCategory ||
          detailCategoryOf(entry) !== filter.excludeDetailCategory,
      )
      .filter(
        (entry) =>
          filter.createdHour === undefined ||
          createdHourOf(entry) === filter.createdHour,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedHour === undefined ||
          createdHourOf(entry) !== filter.excludeCreatedHour,
      )
      .filter(
        (entry) =>
          filter.minTotalLength === undefined ||
          totalLengthOf(entry) >= filter.minTotalLength,
      )
      .filter(
        (entry) =>
          filter.maxTotalLength === undefined ||
          totalLengthOf(entry) <= filter.maxTotalLength,
      )
      .filter(
        (entry) =>
          filter.minLongestLength === undefined ||
          longestLengthOf(entry) >= filter.minLongestLength,
      )
      .filter(
        (entry) =>
          filter.maxLongestLength === undefined ||
          longestLengthOf(entry) <= filter.maxLongestLength,
      )
      .filter(
        (entry) =>
          !filter.extendedCategory ||
          extendedCategoryOf(entry) === filter.extendedCategory,
      )
      .filter(
        (entry) =>
          !filter.excludeExtendedCategory ||
          extendedCategoryOf(entry) !== filter.excludeExtendedCategory,
      )
      .filter(
        (entry) =>
          filter.createdMinute === undefined ||
          createdMinuteOf(entry) === filter.createdMinute,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedMinute === undefined ||
          createdMinuteOf(entry) !== filter.excludeCreatedMinute,
      )
      .filter(
        (entry) =>
          filter.minShortestLength === undefined ||
          shortestLengthOf(entry) >= filter.minShortestLength,
      )
      .filter(
        (entry) =>
          filter.maxShortestLength === undefined ||
          shortestLengthOf(entry) <= filter.maxShortestLength,
      )
      .filter(
        (entry) =>
          !filter.fullCategory || fullCategoryOf(entry) === filter.fullCategory,
      )
      .filter(
        (entry) =>
          !filter.excludeFullCategory ||
          fullCategoryOf(entry) !== filter.excludeFullCategory,
      )
      .filter(
        (entry) =>
          filter.createdSecond === undefined ||
          createdSecondOf(entry) === filter.createdSecond,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedSecond === undefined ||
          createdSecondOf(entry) !== filter.excludeCreatedSecond,
      )
      .filter(
        (entry) =>
          filter.minLengthSpread === undefined ||
          lengthSpreadOf(entry) >= filter.minLengthSpread,
      )
      .filter(
        (entry) =>
          filter.maxLengthSpread === undefined ||
          lengthSpreadOf(entry) <= filter.maxLengthSpread,
      )
      .filter(
        (entry) =>
          !filter.completeCategory ||
          completeCategoryOf(entry) === filter.completeCategory,
      )
      .filter(
        (entry) =>
          !filter.excludeCompleteCategory ||
          completeCategoryOf(entry) !== filter.excludeCompleteCategory,
      )
      .filter(
        (entry) =>
          filter.createdMillisecond === undefined ||
          createdMillisecondOf(entry) === filter.createdMillisecond,
      )
      .filter(
        (entry) =>
          filter.excludeCreatedMillisecond === undefined ||
          createdMillisecondOf(entry) !== filter.excludeCreatedMillisecond,
      )
      .filter(
        (entry) =>
          filter.minMedianLength === undefined ||
          medianLengthOf(entry) >= filter.minMedianLength,
      )
      .filter(
        (entry) =>
          filter.maxMedianLength === undefined ||
          medianLengthOf(entry) <= filter.maxMedianLength,
      )
      .filter(
        (entry) =>
          filter.minActorNameWords === undefined ||
          actorNameWordsOf(entry) >= filter.minActorNameWords,
      )
      .filter(
        (entry) =>
          filter.maxActorNameWords === undefined ||
          actorNameWordsOf(entry) <= filter.maxActorNameWords,
      )
      .filter(
        (entry) =>
          filter.minDetailWords === undefined ||
          detailWordsOf(entry) >= filter.minDetailWords,
      )
      .filter(
        (entry) =>
          filter.maxDetailWords === undefined ||
          detailWordsOf(entry) <= filter.maxDetailWords,
      )
      .filter(
        (entry) => !filter.actorId || entry.actor?.id === filter.actorId,
      )
      .filter(
        (entry) =>
          !filter.actorRole ||
          (filter.actorRole === "local"
            ? entry.actor === null
            : entry.actor?.role === filter.actorRole),
      )
      .filter(
        (entry) =>
          !filter.excludeActorRole ||
          (filter.excludeActorRole === "local"
            ? entry.actor !== null
            : entry.actor?.role !== filter.excludeActorRole),
      )
      .filter(
        (entry) =>
          !filter.actor ||
          includesKeyword(
            [
              entry.actor?.id,
              entry.actor?.name,
              entry.actor?.role,
              entry.actor ? undefined : "local",
            ],
            filter.actor,
          ),
      )
      .filter(
        (entry) =>
          !filter.target || includesKeyword([entry.target], filter.target),
      )
      .filter(
        (entry) =>
          !filter.detail || includesKeyword([entry.detail], filter.detail),
      )
      .filter(
        (entry) =>
          !filter.excludeActor ||
          !includesKeyword(
            [
              entry.actor?.id,
              entry.actor?.name,
              entry.actor?.role,
              entry.actor ? undefined : "local",
            ],
            filter.excludeActor,
          ),
      )
      .filter(
        (entry) =>
          !filter.excludeTarget ||
          !includesKeyword([entry.target], filter.excludeTarget),
      )
      .filter(
        (entry) =>
          !filter.excludeDetail ||
          !includesKeyword([entry.detail], filter.excludeDetail),
      )
      .filter(
        (entry) =>
          filter.minTargetLength === undefined ||
          [...(entry.target ?? "")].length >= filter.minTargetLength,
      )
      .filter(
        (entry) =>
          filter.maxTargetLength === undefined ||
          [...(entry.target ?? "")].length <= filter.maxTargetLength,
      )
      .filter(
        (entry) =>
          filter.minDetailLength === undefined ||
          [...(entry.detail ?? "")].length >= filter.minDetailLength,
      )
      .filter(
        (entry) =>
          filter.maxDetailLength === undefined ||
          [...(entry.detail ?? "")].length <= filter.maxDetailLength,
      )
      .filter(
        (entry) =>
          !filter.hasTarget ||
          (filter.hasTarget === "yes"
            ? Boolean(entry.target)
            : !entry.target),
      )
      .filter(
        (entry) =>
          !filter.hasDetail ||
          (filter.hasDetail === "yes"
            ? Boolean(entry.detail)
            : !entry.detail),
      )
      .filter((entry) => !filter.from || entry.createdAt >= filter.from)
      .filter((entry) => !filter.to || entry.createdAt <= filter.to)
      .filter(
        (entry) => terms.length === 0 || keywordTermsMatch(fieldsOf(entry), terms),
      )
      .sort((a, b) => {
        // 🔀 操作・操作者順は同点なら新しい順で安定させる。
        const newest =
          b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
        if (filter.sort === "relevance") {
          const byScore =
            keywordRelevanceScore(fieldsOf(b), terms, relevanceWeights) -
            keywordRelevanceScore(fieldsOf(a), terms, relevanceWeights);
          return byScore || newest;
        }
        if (filter.sort === "target-asc" || filter.sort === "target-desc") {
          // 🎯 対象が無い記録は並びによらず後ろへ置く。
          if (!a.target || !b.target)
            return a.target ? -1 : b.target ? 1 : newest;
          const byTarget = a.target.localeCompare(b.target);
          return (filter.sort === "target-asc" ? byTarget : -byTarget) || newest;
        }
        if (filter.sort === "action-asc")
          return a.action.localeCompare(b.action) || newest;
        if (filter.sort === "action-desc")
          return b.action.localeCompare(a.action) || newest;
        if (filter.sort === "actor-asc" || filter.sort === "actor-desc") {
          // 👤 ローカル操作（操作者なし）は並びによらず後ろへ置く。
          if (!a.actor || !b.actor)
            return a.actor ? -1 : b.actor ? 1 : newest;
          const byActor =
            a.actor.name.localeCompare(b.actor.name) ||
            a.actor.id.localeCompare(b.actor.id);
          return (filter.sort === "actor-asc" ? byActor : -byActor) || newest;
        }
        if (filter.sort === "detail-asc" || filter.sort === "detail-desc") {
          // 📝 補足が無い記録は並びによらず後ろへ置く。
          if (!a.detail || !b.detail)
            return a.detail ? -1 : b.detail ? 1 : newest;
          const byDetail = a.detail.localeCompare(b.detail);
          return (filter.sort === "detail-asc" ? byDetail : -byDetail) || newest;
        }
        if (
          filter.sort === "target-length-asc" ||
          filter.sort === "target-length-desc"
        ) {
          const byLength =
            [...(a.target ?? "")].length - [...(b.target ?? "")].length;
          return (
            (filter.sort === "target-length-asc" ? byLength : -byLength) ||
            newest
          );
        }
        if (
          filter.sort === "detail-length-asc" ||
          filter.sort === "detail-length-desc"
        ) {
          const byLength =
            [...(a.detail ?? "")].length - [...(b.detail ?? "")].length;
          return (
            (filter.sort === "detail-length-asc" ? byLength : -byLength) ||
            newest
          );
        }
        if (
          filter.sort === "record-kind" ||
          filter.sort === "record-kind-desc"
        ) {
          const byKind =
            recordKindOrder.indexOf(recordKindOf(a)) -
            recordKindOrder.indexOf(recordKindOf(b));
          return (filter.sort === "record-kind" ? byKind : -byKind) || newest;
        }
        if (
          filter.sort === "actor-length-asc" ||
          filter.sort === "actor-length-desc"
        ) {
          const byLength =
            [...(a.actor?.name ?? "")].length -
            [...(b.actor?.name ?? "")].length;
          return (
            (filter.sort === "actor-length-asc" ? byLength : -byLength) ||
            newest
          );
        }
        if (filter.sort === "id-asc")
          return a.id.localeCompare(b.id) || newest;
        if (filter.sort === "id-desc")
          return b.id.localeCompare(a.id) || newest;
        if (filter.sort === "category" || filter.sort === "category-desc") {
          const byCategory =
            categoryOrder.indexOf(categoryOf(a)) -
            categoryOrder.indexOf(categoryOf(b));
          return (filter.sort === "category" ? byCategory : -byCategory) || newest;
        }
        if (
          filter.sort === "created-year-month-asc" ||
          filter.sort === "created-year-month-desc"
        ) {
          // 🗓️ 日時が読めない記録は向きによらず後ろへ置く。
          const aYearMonth = createdYearMonthOf(a);
          const bYearMonth = createdYearMonthOf(b);
          if (!aYearMonth || !bYearMonth)
            return aYearMonth ? -1 : bYearMonth ? 1 : newest;
          const byYearMonth = aYearMonth.localeCompare(bYearMonth);
          return (
            (filter.sort === "created-year-month-asc"
              ? byYearMonth
              : -byYearMonth) || newest
          );
        }
        if (
          filter.sort === "created-day-asc" ||
          filter.sort === "created-day-desc"
        ) {
          const aDay = createdDayOf(a);
          const bDay = createdDayOf(b);
          if (aDay === null || bDay === null)
            return aDay !== null ? -1 : bDay !== null ? 1 : newest;
          const byDay = aDay - bDay;
          return (filter.sort === "created-day-asc" ? byDay : -byDay) || newest;
        }
        if (
          filter.sort === "id-length-asc" ||
          filter.sort === "id-length-desc" ||
          filter.sort === "actor-id-length-asc" ||
          filter.sort === "actor-id-length-desc" ||
          filter.sort === "action-length-asc" ||
          filter.sort === "action-length-desc"
        ) {
          const lengthOf = (entry: AuditEntry) =>
            filter.sort?.startsWith("actor-id")
              ? [...(entry.actor?.id ?? "")].length
              : filter.sort?.startsWith("action")
                ? [...entry.action].length
                : [...entry.id].length;
          const byLength = lengthOf(a) - lengthOf(b);
          return (filter.sort.endsWith("-asc") ? byLength : -byLength) || newest;
        }
        if (
          filter.sort === "detail-category" ||
          filter.sort === "detail-category-desc"
        ) {
          const byDetail =
            detailCategoryOrder.indexOf(detailCategoryOf(a)) -
            detailCategoryOrder.indexOf(detailCategoryOf(b));
          return (
            (filter.sort === "detail-category" ? byDetail : -byDetail) ||
            newest
          );
        }
        if (
          filter.sort === "created-hour-asc" ||
          filter.sort === "created-hour-desc"
        ) {
          // 🕐 日時が読めない記録は向きによらず後ろへ置く。
          const aHour = createdHourOf(a);
          const bHour = createdHourOf(b);
          if (aHour === null || bHour === null)
            return aHour !== null ? -1 : bHour !== null ? 1 : newest;
          const byHour = aHour - bHour;
          return (filter.sort === "created-hour-asc" ? byHour : -byHour) || newest;
        }
        if (
          filter.sort === "total-length-asc" ||
          filter.sort === "total-length-desc" ||
          filter.sort === "longest-length-asc" ||
          filter.sort === "longest-length-desc" ||
          filter.sort === "shortest-length-asc" ||
          filter.sort === "shortest-length-desc" ||
          filter.sort === "length-spread-asc" ||
          filter.sort === "length-spread-desc"
        ) {
          const lengthOf = (entry: AuditEntry) =>
            filter.sort?.startsWith("total")
              ? totalLengthOf(entry)
              : filter.sort?.startsWith("shortest")
                ? shortestLengthOf(entry)
                : filter.sort?.startsWith("length-spread")
                  ? lengthSpreadOf(entry)
                  : longestLengthOf(entry);
          const byLength = lengthOf(a) - lengthOf(b);
          return (filter.sort.endsWith("-asc") ? byLength : -byLength) || newest;
        }
        if (
          filter.sort === "extended-category" ||
          filter.sort === "extended-category-desc"
        ) {
          const byExtended =
            extendedCategoryOrder.indexOf(extendedCategoryOf(a)) -
            extendedCategoryOrder.indexOf(extendedCategoryOf(b));
          return (
            (filter.sort === "extended-category" ? byExtended : -byExtended) ||
            newest
          );
        }
        if (
          filter.sort === "created-minute-asc" ||
          filter.sort === "created-minute-desc"
        ) {
          // 🕐 日時が読めない記録は向きによらず後ろへ置く。
          const aMinute = createdMinuteOf(a);
          const bMinute = createdMinuteOf(b);
          if (aMinute === null || bMinute === null)
            return aMinute !== null ? -1 : bMinute !== null ? 1 : newest;
          const byMinute = aMinute - bMinute;
          return (
            (filter.sort === "created-minute-asc" ? byMinute : -byMinute) ||
            newest
          );
        }
        if (
          filter.sort === "full-category" ||
          filter.sort === "full-category-desc"
        ) {
          const byFull =
            fullCategoryOrder.indexOf(fullCategoryOf(a)) -
            fullCategoryOrder.indexOf(fullCategoryOf(b));
          return (filter.sort === "full-category" ? byFull : -byFull) || newest;
        }
        if (
          filter.sort === "created-second-asc" ||
          filter.sort === "created-second-desc"
        ) {
          // 🕐 日時が読めない記録は向きによらず後ろへ置く。
          const aSecond = createdSecondOf(a);
          const bSecond = createdSecondOf(b);
          if (aSecond === null || bSecond === null)
            return aSecond !== null ? -1 : bSecond !== null ? 1 : newest;
          const bySecond = aSecond - bSecond;
          return (
            (filter.sort === "created-second-asc" ? bySecond : -bySecond) ||
            newest
          );
        }
        if (
          filter.sort === "complete-category" ||
          filter.sort === "complete-category-desc"
        ) {
          const byComplete =
            completeCategoryOrder.indexOf(completeCategoryOf(a)) -
            completeCategoryOrder.indexOf(completeCategoryOf(b));
          return (
            (filter.sort === "complete-category" ? byComplete : -byComplete) ||
            newest
          );
        }
        if (
          filter.sort === "created-millisecond-asc" ||
          filter.sort === "created-millisecond-desc"
        ) {
          // 🕐 日時が読めない記録は向きによらず後ろへ置く。
          const aMillisecond = createdMillisecondOf(a);
          const bMillisecond = createdMillisecondOf(b);
          if (aMillisecond === null || bMillisecond === null)
            return aMillisecond !== null ? -1 : bMillisecond !== null ? 1 : newest;
          const byMillisecond = aMillisecond - bMillisecond;
          return (
            (filter.sort === "created-millisecond-asc"
              ? byMillisecond
              : -byMillisecond) || newest
          );
        }
        if (
          filter.sort === "median-length-asc" ||
          filter.sort === "median-length-desc" ||
          filter.sort === "actor-name-words-asc" ||
          filter.sort === "actor-name-words-desc" ||
          filter.sort === "detail-words-asc" ||
          filter.sort === "detail-words-desc"
        ) {
          const valueOf = (entry: AuditEntry) =>
            filter.sort?.startsWith("median")
              ? medianLengthOf(entry)
              : filter.sort?.startsWith("actor-name")
                ? actorNameWordsOf(entry)
                : detailWordsOf(entry);
          const byValue = valueOf(a) - valueOf(b);
          return (filter.sort.endsWith("-asc") ? byValue : -byValue) || newest;
        }
        if (filter.sort === "workspace-first" || filter.sort === "local-first") {
          const rank = (entry: AuditEntry) =>
            entry.workspaceId === null ? 1 : 0;
          const byScope =
            filter.sort === "workspace-first"
              ? rank(a) - rank(b)
              : rank(b) - rank(a);
          return byScope || newest;
        }
        return (
          direction *
          (a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
        );
      });
    const offset = filter.offset ?? 0;
    const limit = filter.limit ?? 100;
    return {
      entries: entries.slice(offset, offset + limit),
      total: entries.length,
      totalAll: visible.length,
      counts,
      limit,
      offset,
    };
  },
};
