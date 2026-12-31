// 🖥️ 画面パネル（監査ログ）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeAuditLogFilterCount,
  auditLogActions,
  auditLogFilterError,
  auditLogPeriodRange,
  emptyAuditLogFilters,
} from "../audit-log";
import type { AuditLogPeriod } from "../audit-log";
import type { AppView } from "../app-view";

export function AuditLogSection({ view }: { view: AppView }) {
  const {
    auditCounts,
    auditEntries,
    auditFilters,
    auditLoadFailed,
    auditLoaded,
    auditLoadingMore,
    auditStatus,
    auditTotal,
    auditVisible,
    dateLocale,
    refreshAuditLog,
    setAuditFilters,
    showMoreAuditLog,
    t,
    updateAuditFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="audit-log-title">
      <div className="section-title">
        <h2 id="audit-log-title">AUDIT LOG</h2>
        <b>owner only</b>
      </div>
      <p className="empty-state">
        {t("メンバー変更・招待、API キーと Webhook トリガーの発行・失効、スケジュール変更、バックアップの書き出し・復元、 レシピの削除・復元・複製・ピン留め・書き出し・取り込みを記録します（最新 1000 件まで）。トークンやパスワードは記録しません。")}
      </p>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログ検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={auditFilters.query}
          onChange={(event) =>
            updateAuditFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログ検索の対象")}
          value={auditFilters.match}
          onChange={(event) =>
            updateAuditFilters({ match: event.target.value })
          }
        >
          <option value="">{t("検索対象すべて")}</option>
          <option value="action">{t("操作だけ")}</option>
          <option value="actor">{t("操作者だけ")}</option>
          <option value="target">{t("対象だけ")}</option>
          <option value="detail">{t("補足だけ")}</option>
          <option value="id">{t("記録IDだけ")}</option>
        </select>
        <select
          aria-label={t("監査ログの操作分類")}
          value={auditFilters.actionGroup}
          onChange={(event) =>
            updateAuditFilters({ actionGroup: event.target.value })
          }
        >
          <option value="">{t("分類すべて")}</option>
          {(
            [
              ["member", t("メンバー")],
              ["api_key", t("APIキー")],
              ["trigger", t("トリガー")],
              ["schedule", t("スケジュール")],
              ["backup", t("バックアップ")],
              ["recipe", t("レシピ")],
              ["session", t("セッション")],
              ["auth", t("認証")],
            ] as const
          ).map(([group, label]) => {
            const count = auditCounts?.actionGroups.find(
              (entry) => entry.group === group,
            )?.count;
            return (
              <option key={group} value={group}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの操作種別")}
          value={auditFilters.action}
          onChange={(event) =>
            updateAuditFilters({ action: event.target.value })
          }
        >
          <option value="">{t("操作すべて")}</option>
          {auditLogActions
            .filter(
              (action) =>
                !auditFilters.actionGroup ||
                action.startsWith(`${auditFilters.actionGroup}.`),
            )
            .map((action) => {
              const count = auditCounts?.actions.find(
                (entry) => entry.action === action,
              )?.count;
              return (
                <option key={action} value={action}>
                  {count === undefined ? action : `${action} (${count})`}
                </option>
              );
            })}
        </select>
        <select
          aria-label={t("監査ログの除外操作分類")}
          value={auditFilters.excludeActionGroup}
          onChange={(event) =>
            updateAuditFilters({ excludeActionGroup: event.target.value })
          }
        >
          <option value="">{t("除外分類なし")}</option>
          {(
            [
              ["member", t("メンバー")],
              ["api_key", t("APIキー")],
              ["trigger", t("トリガー")],
              ["schedule", t("スケジュール")],
              ["backup", t("バックアップ")],
              ["recipe", t("レシピ")],
              ["session", t("セッション")],
              ["auth", t("認証")],
            ] as const
          ).map(([group, label]) => {
            const count = auditCounts?.actionGroups.find(
              (entry) => entry.group === group,
            )?.count;
            return (
              <option key={group} value={group}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外操作種別")}
          value={auditFilters.excludeAction}
          onChange={(event) =>
            updateAuditFilters({ excludeAction: event.target.value })
          }
        >
          <option value="">{t("除外操作なし")}</option>
          {auditLogActions.map((action) => {
            const count = auditCounts?.actions.find(
              (entry) => entry.action === action,
            )?.count;
            return (
              <option key={action} value={action}>
                {count === undefined ? action : `${action} (${count})`}
              </option>
            );
          })}
        </select>
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの操作者検索")}
          placeholder={t("操作者名・ID…")}
          list="audit-actor-suggestions"
          value={auditFilters.actor}
          onChange={(event) =>
            updateAuditFilters({ actor: event.target.value })
          }
        />
        <datalist id="audit-actor-suggestions">
          {[
            ...new Set([
              ...(auditCounts?.actors.map((entry) => entry.actor) || []),
              ...auditEntries.flatMap((entry) =>
                entry.actor ? [entry.actor.name, entry.actor.id] : [],
              ),
            ]),
          ].map((actor) => (
            <option key={actor} value={actor} />
          ))}
        </datalist>
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの除外操作者検索")}
          placeholder={t("除外する操作者名・ID…")}
          value={auditFilters.excludeActor}
          onChange={(event) =>
            updateAuditFilters({ excludeActor: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの操作者ロール")}
          value={auditFilters.actorRole}
          onChange={(event) =>
            updateAuditFilters({ actorRole: event.target.value })
          }
        >
          <option value="">{t("ロールすべて")}</option>
          {(
            [
              ["owner", "owner"],
              ["editor", "editor"],
              ["viewer", "viewer"],
              ["local", t("ローカル操作")],
            ] as const
          ).map(([role, label]) => {
            const count = auditCounts?.actorRoles.find(
              (entry) => entry.role === role,
            )?.count;
            const text = label;
            return (
              <option key={role} value={role}>
                {count === undefined ? text : `${text} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外操作者ロール")}
          value={auditFilters.excludeActorRole}
          onChange={(event) =>
            updateAuditFilters({ excludeActorRole: event.target.value })
          }
        >
          <option value="">{t("除外ロールなし")}</option>
          {(
            [
              ["owner", "owner"],
              ["editor", "editor"],
              ["viewer", "viewer"],
              ["local", t("ローカル操作")],
            ] as const
          ).map(([role, label]) => {
            const count = auditCounts?.actorRoles.find(
              (entry) => entry.role === role,
            )?.count;
            return (
              <option key={role} value={role}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの記録範囲")}
          value={auditFilters.scope}
          onChange={(event) =>
            updateAuditFilters({ scope: event.target.value })
          }
        >
          <option value="">{t("記録範囲すべて")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).map(([scope, label]) => {
            const count = auditCounts?.scopes.find(
              (entry) => entry.value === scope,
            )?.count;
            return (
              <option key={scope} value={scope}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外記録範囲")}
          value={auditFilters.excludeScope}
          onChange={(event) =>
            updateAuditFilters({ excludeScope: event.target.value })
          }
        >
          <option value="">{t("除外記録範囲なし")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).map(([scope, label]) => {
            const count = auditCounts?.scopes.find(
              (entry) => entry.value === scope,
            )?.count;
            return (
              <option key={scope} value={scope}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの記録年")}
          value={auditFilters.createdYear}
          onChange={(event) =>
            updateAuditFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("記録年すべて")}</option>
          {auditFilters.createdYear &&
            !(auditCounts?.years || []).some(
              (entry) => String(entry.year) === auditFilters.createdYear,
            ) && (
              <option value={auditFilters.createdYear}>
                {auditFilters.createdYear}
              </option>
            )}
          {(auditCounts?.years || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録年")}
          value={auditFilters.excludeCreatedYear}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外記録年なし")}</option>
          {auditFilters.excludeCreatedYear &&
            !(auditCounts?.years || []).some(
              (entry) =>
                String(entry.year) === auditFilters.excludeCreatedYear,
            ) && (
              <option value={auditFilters.excludeCreatedYear}>
                {auditFilters.excludeCreatedYear}
              </option>
            )}
          {(auditCounts?.years || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの複合区分")}
          value={auditFilters.recordKind}
          onChange={(event) =>
            updateAuditFilters({ recordKind: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              ["workspace-complete", t("ワークスペース・対象と補足あり")],
              ["workspace-partial", t("ワークスペース・対象か補足のみ")],
              ["workspace-bare", t("ワークスペース・対象と補足なし")],
              ["local-complete", t("ローカル・対象と補足あり")],
              ["local-partial", t("ローカル・対象か補足のみ")],
              ["local-bare", t("ローカル・対象と補足なし")],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.recordKinds.find((entry) => entry.value === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外複合区分")}
          value={auditFilters.excludeRecordKind}
          onChange={(event) =>
            updateAuditFilters({ excludeRecordKind: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              ["workspace-complete", t("ワークスペース・対象と補足あり")],
              ["workspace-partial", t("ワークスペース・対象か補足のみ")],
              ["workspace-bare", t("ワークスペース・対象と補足なし")],
              ["local-complete", t("ローカル・対象と補足あり")],
              ["local-partial", t("ローカル・対象か補足のみ")],
              ["local-bare", t("ローカル・対象と補足なし")],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.recordKinds.find((entry) => entry.value === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの記録月")}
          value={auditFilters.createdMonth}
          onChange={(event) =>
            updateAuditFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("記録月すべて")}</option>
          {auditFilters.createdMonth &&
            !(auditCounts?.months || []).some(
              (entry) => String(entry.month) === auditFilters.createdMonth,
            ) && (
              <option value={auditFilters.createdMonth}>
                {t("{month}月", { month: auditFilters.createdMonth })}
              </option>
            )}
          {(auditCounts?.months || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録月")}
          value={auditFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外記録月なし")}</option>
          {auditFilters.excludeCreatedMonth &&
            !(auditCounts?.months || []).some(
              (entry) => String(entry.month) === auditFilters.excludeCreatedMonth,
            ) && (
              <option value={auditFilters.excludeCreatedMonth}>
                {t("{month}月", { month: auditFilters.excludeCreatedMonth })}
              </option>
            )}
          {(auditCounts?.months || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの記録曜日")}
          value={auditFilters.createdWeekday}
          onChange={(event) =>
            updateAuditFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("記録曜日すべて")}</option>
          {(
            [
              ["0", t("日曜")],
              ["1", t("月曜")],
              ["2", t("火曜")],
              ["3", t("水曜")],
              ["4", t("木曜")],
              ["5", t("金曜")],
              ["6", t("土曜")],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.weekdays.find((entry) => String(entry.weekday) === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外記録曜日")}
          value={auditFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外記録曜日なし")}</option>
          {(
            [
              ["0", t("日曜")],
              ["1", t("月曜")],
              ["2", t("火曜")],
              ["3", t("水曜")],
              ["4", t("木曜")],
              ["5", t("金曜")],
              ["6", t("土曜")],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.weekdays.find((entry) => String(entry.weekday) === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの操作者の有無")}
          value={auditFilters.hasActor}
          onChange={(event) =>
            updateAuditFilters({ hasActor: event.target.value })
          }
        >
          <option value="">{t("操作者の有無すべて")}</option>
          {(
            [
              ["yes", t("操作者あり")],
              ["no", t("操作者なし")],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.actorPresence.find((entry) => entry.value === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("監査ログの操作者名文字数下限")}
          placeholder={t("操作者名 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minActorNameLength}
          onChange={(event) =>
            updateAuditFilters({ minActorNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作者名文字数上限")}
          placeholder={t("操作者名 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxActorNameLength}
          onChange={(event) =>
            updateAuditFilters({ maxActorNameLength: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの操作者区分")}
          value={auditFilters.category}
          onChange={(event) =>
            updateAuditFilters({ category: event.target.value })
          }
        >
          <option value="">{t("操作者区分すべて")}</option>
          {(
            [
              ["owner-complete", `owner・${t("対象と補足あり")}`],
              ["owner-partial", `owner・${t("対象か補足のみ")}`],
              ["owner-bare", `owner・${t("対象と補足なし")}`],
              ["editor-complete", `editor・${t("対象と補足あり")}`],
              ["editor-partial", `editor・${t("対象か補足のみ")}`],
              ["editor-bare", `editor・${t("対象と補足なし")}`],
              ["viewer-complete", `viewer・${t("対象と補足あり")}`],
              ["viewer-partial", `viewer・${t("対象か補足のみ")}`],
              ["viewer-bare", `viewer・${t("対象と補足なし")}`],
              ["local-complete", `${t("ローカル操作")}・${t("対象と補足あり")}`],
              ["local-partial", `${t("ローカル操作")}・${t("対象か補足のみ")}`],
              ["local-bare", `${t("ローカル操作")}・${t("対象と補足なし")}`],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.categories.find((entry) => entry.value === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの除外操作者区分")}
          value={auditFilters.excludeCategory}
          onChange={(event) =>
            updateAuditFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外操作者区分なし")}</option>
          {(
            [
              ["owner-complete", `owner・${t("対象と補足あり")}`],
              ["owner-partial", `owner・${t("対象か補足のみ")}`],
              ["owner-bare", `owner・${t("対象と補足なし")}`],
              ["editor-complete", `editor・${t("対象と補足あり")}`],
              ["editor-partial", `editor・${t("対象か補足のみ")}`],
              ["editor-bare", `editor・${t("対象と補足なし")}`],
              ["viewer-complete", `viewer・${t("対象と補足あり")}`],
              ["viewer-partial", `viewer・${t("対象か補足のみ")}`],
              ["viewer-bare", `viewer・${t("対象と補足なし")}`],
              ["local-complete", `${t("ローカル操作")}・${t("対象と補足あり")}`],
              ["local-partial", `${t("ローカル操作")}・${t("対象か補足のみ")}`],
              ["local-bare", `${t("ローカル操作")}・${t("対象と補足なし")}`],
            ] as const
          ).map(([value, label]) => {
            const count = auditCounts?.categories.find((entry) => entry.value === value)?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの記録年月")}
          value={auditFilters.createdYearMonth}
          onChange={(event) =>
            updateAuditFilters({ createdYearMonth: event.target.value })
          }
        >
          <option value="">{t("記録年月すべて")}</option>
          {auditFilters.createdYearMonth &&
            !(auditCounts?.yearMonths || []).some(
              (entry) => entry.yearMonth === auditFilters.createdYearMonth,
            ) && (
              <option value={auditFilters.createdYearMonth}>
                {auditFilters.createdYearMonth}
              </option>
            )}
          {(auditCounts?.yearMonths || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録年月")}
          value={auditFilters.excludeCreatedYearMonth}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedYearMonth: event.target.value })
          }
        >
          <option value="">{t("除外記録年月なし")}</option>
          {auditFilters.excludeCreatedYearMonth &&
            !(auditCounts?.yearMonths || []).some(
              (entry) => entry.yearMonth === auditFilters.excludeCreatedYearMonth,
            ) && (
              <option value={auditFilters.excludeCreatedYearMonth}>
                {auditFilters.excludeCreatedYearMonth}
              </option>
            )}
          {(auditCounts?.yearMonths || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの記録日")}
          value={auditFilters.createdDay}
          onChange={(event) =>
            updateAuditFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("記録日すべて")}</option>
          {auditFilters.createdDay &&
            !(auditCounts?.days || []).some(
              (entry) => String(entry.day) === auditFilters.createdDay,
            ) && (
              <option value={auditFilters.createdDay}>
                {t("{day}日", { day: auditFilters.createdDay })}
              </option>
            )}
          {(auditCounts?.days || []).map((entry) => (
            <option key={entry.day} value={entry.day}>
              {t("{day}日", { day: entry.day })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録日")}
          value={auditFilters.excludeCreatedDay}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外記録日なし")}</option>
          {auditFilters.excludeCreatedDay &&
            !(auditCounts?.days || []).some(
              (entry) => String(entry.day) === auditFilters.excludeCreatedDay,
            ) && (
              <option value={auditFilters.excludeCreatedDay}>
                {t("{day}日", { day: auditFilters.excludeCreatedDay })}
              </option>
            )}
          {(auditCounts?.days || []).map((entry) => (
            <option key={entry.day} value={entry.day}>
              {t("{day}日", { day: entry.day })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("監査ログの記録ID文字数下限")}
          placeholder={t("記録ID ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minIdLength}
          onChange={(event) =>
            updateAuditFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの記録ID文字数上限")}
          placeholder={t("記録ID ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxIdLength}
          onChange={(event) =>
            updateAuditFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作者ID文字数下限")}
          placeholder={t("操作者ID ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minActorIdLength}
          onChange={(event) =>
            updateAuditFilters({ minActorIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作者ID文字数上限")}
          placeholder={t("操作者ID ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxActorIdLength}
          onChange={(event) =>
            updateAuditFilters({ maxActorIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作種別文字数下限")}
          placeholder={t("操作種別 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minActionLength}
          onChange={(event) =>
            updateAuditFilters({ minActionLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作種別文字数上限")}
          placeholder={t("操作種別 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxActionLength}
          onChange={(event) =>
            updateAuditFilters({ maxActionLength: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの詳細区分")}
          value={auditFilters.detailCategory}
          onChange={(event) =>
            updateAuditFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["partial", t("対象か補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).map(([completeness, completenessLabel]) => {
                const value = `${scope}-${role}-${completeness}`;
                const label = `${scopeLabel}・${roleLabel}・${completenessLabel}`;
                const count = auditCounts?.detailCategories.find((entry) => entry.value === value)?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの除外詳細区分")}
          value={auditFilters.excludeDetailCategory}
          onChange={(event) =>
            updateAuditFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["partial", t("対象か補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).map(([completeness, completenessLabel]) => {
                const value = `${scope}-${role}-${completeness}`;
                const label = `${scopeLabel}・${roleLabel}・${completenessLabel}`;
                const count = auditCounts?.detailCategories.find((entry) => entry.value === value)?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの記録時")}
          value={auditFilters.createdHour}
          onChange={(event) =>
            updateAuditFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("記録時すべて")}</option>
          {auditFilters.createdHour &&
            !(auditCounts?.hours || []).some(
              (entry) => String(entry.hour) === auditFilters.createdHour,
            ) && (
              <option value={auditFilters.createdHour}>
                {t("{hour}時", { hour: auditFilters.createdHour })}
              </option>
            )}
          {(auditCounts?.hours || []).map((entry) => (
            <option key={entry.hour} value={entry.hour}>
              {t("{hour}時", { hour: entry.hour })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録時")}
          value={auditFilters.excludeCreatedHour}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外記録時なし")}</option>
          {auditFilters.excludeCreatedHour &&
            !(auditCounts?.hours || []).some(
              (entry) => String(entry.hour) === auditFilters.excludeCreatedHour,
            ) && (
              <option value={auditFilters.excludeCreatedHour}>
                {t("{hour}時", { hour: auditFilters.excludeCreatedHour })}
              </option>
            )}
          {(auditCounts?.hours || []).map((entry) => (
            <option key={entry.hour} value={entry.hour}>
              {t("{hour}時", { hour: entry.hour })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("監査ログの合計文字数下限")}
          placeholder={t("合計 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minTotalLength}
          onChange={(event) =>
            updateAuditFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの合計文字数上限")}
          placeholder={t("合計 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxTotalLength}
          onChange={(event) =>
            updateAuditFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの最長項目文字数下限")}
          placeholder={t("最長項目 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minLongestLength}
          onChange={(event) =>
            updateAuditFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの最長項目文字数上限")}
          placeholder={t("最長項目 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxLongestLength}
          onChange={(event) =>
            updateAuditFilters({ maxLongestLength: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの拡張区分")}
          value={auditFilters.extendedCategory}
          onChange={(event) =>
            updateAuditFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).map(([kind, kindLabel]) => {
                const value = `${scope}-${role}-${kind}`;
                const label = `${scopeLabel}・${roleLabel}・${kindLabel}`;
                const count = auditCounts?.extendedCategories.find((entry) => entry.value === value)?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの除外拡張区分")}
          value={auditFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateAuditFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).map(([kind, kindLabel]) => {
                const value = `${scope}-${role}-${kind}`;
                const label = `${scopeLabel}・${roleLabel}・${kindLabel}`;
                const count = auditCounts?.extendedCategories.find((entry) => entry.value === value)?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの記録分")}
          value={auditFilters.createdMinute}
          onChange={(event) =>
            updateAuditFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("記録分すべて")}</option>
          {auditFilters.createdMinute &&
            !(auditCounts?.minutes || []).some(
              (entry) => String(entry.minute) === auditFilters.createdMinute,
            ) && (
              <option value={auditFilters.createdMinute}>
                {t("{minute}分", { minute: auditFilters.createdMinute })}
              </option>
            )}
          {(auditCounts?.minutes || []).map((entry) => (
            <option key={entry.minute} value={entry.minute}>
              {t("{minute}分", { minute: entry.minute })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録分")}
          value={auditFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外記録分なし")}</option>
          {auditFilters.excludeCreatedMinute &&
            !(auditCounts?.minutes || []).some(
              (entry) => String(entry.minute) === auditFilters.excludeCreatedMinute,
            ) && (
              <option value={auditFilters.excludeCreatedMinute}>
                {t("{minute}分", { minute: auditFilters.excludeCreatedMinute })}
              </option>
            )}
          {(auditCounts?.minutes || []).map((entry) => (
            <option key={entry.minute} value={entry.minute}>
              {t("{minute}分", { minute: entry.minute })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("監査ログの最短項目文字数下限")}
          placeholder={t("最短項目 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minShortestLength}
          onChange={(event) =>
            updateAuditFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの最短項目文字数上限")}
          placeholder={t("最短項目 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxShortestLength}
          onChange={(event) =>
            updateAuditFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの全区分")}
          value={auditFilters.fullCategory}
          onChange={(event) =>
            updateAuditFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).flatMap(([kind, kindLabel]) =>
                (
                  [
                    ["spaced", t("操作者名に空白あり")],
                    ["compact", t("操作者名に空白なし")],
                  ] as const
                ).map(([spacing, spacingLabel]) => {
                  const value = `${scope}-${role}-${kind}-${spacing}`;
                  const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}`;
                  const count = auditCounts?.fullCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの除外全区分")}
          value={auditFilters.excludeFullCategory}
          onChange={(event) =>
            updateAuditFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).flatMap(([kind, kindLabel]) =>
                (
                  [
                    ["spaced", t("操作者名に空白あり")],
                    ["compact", t("操作者名に空白なし")],
                  ] as const
                ).map(([spacing, spacingLabel]) => {
                  const value = `${scope}-${role}-${kind}-${spacing}`;
                  const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}`;
                  const count = auditCounts?.fullCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの記録秒")}
          value={auditFilters.createdSecond}
          onChange={(event) =>
            updateAuditFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("記録秒すべて")}</option>
          {auditFilters.createdSecond &&
            !(auditCounts?.seconds || []).some(
              (entry) => String(entry.second) === auditFilters.createdSecond,
            ) && (
              <option value={auditFilters.createdSecond}>
                {t("{second}秒", { second: auditFilters.createdSecond })}
              </option>
            )}
          {(auditCounts?.seconds || []).map((entry) => (
            <option key={entry.second} value={entry.second}>
              {t("{second}秒", { second: entry.second })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録秒")}
          value={auditFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外記録秒なし")}</option>
          {auditFilters.excludeCreatedSecond &&
            !(auditCounts?.seconds || []).some(
              (entry) =>
                String(entry.second) === auditFilters.excludeCreatedSecond,
            ) && (
              <option value={auditFilters.excludeCreatedSecond}>
                {t("{second}秒", { second: auditFilters.excludeCreatedSecond })}
              </option>
            )}
          {(auditCounts?.seconds || []).map((entry) => (
            <option key={entry.second} value={entry.second}>
              {t("{second}秒", { second: entry.second })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("監査ログの文字数差下限")}
          placeholder={t("文字数差 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minLengthSpread}
          onChange={(event) =>
            updateAuditFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの文字数差上限")}
          placeholder={t("文字数差 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxLengthSpread}
          onChange={(event) =>
            updateAuditFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの完全区分")}
          value={auditFilters.completeCategory}
          onChange={(event) =>
            updateAuditFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("完全区分すべて")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).flatMap(([kind, kindLabel]) =>
                (
                  [
                    ["spaced", t("操作者名に空白あり")],
                    ["compact", t("操作者名に空白なし")],
                  ] as const
                ).flatMap(([spacing, spacingLabel]) =>
                  (
                    [
                      ["detail-spaced", t("補足に空白あり")],
                      ["detail-compact", t("補足に空白なし")],
                    ] as const
                  ).map(([detailSpacing, detailSpacingLabel]) => {
                    const value = `${scope}-${role}-${kind}-${spacing}-${detailSpacing}`;
                    const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}・${detailSpacingLabel}`;
                    const count = auditCounts?.completeCategories.find((entry) => entry.value === value)?.count;
                    return (
                      <option key={value} value={value}>
                        {count === undefined ? label : `${label} (${count})`}
                      </option>
                    );
                  }),
                ),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの除外完全区分")}
          value={auditFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateAuditFilters({ excludeCompleteCategory: event.target.value })
          }
        >
          <option value="">{t("除外完全区分なし")}</option>
          {(
            [
              ["workspace", t("ワークスペースの記録")],
              ["local", t("ローカル操作の記録")],
            ] as const
          ).flatMap(([scope, scopeLabel]) =>
            (
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).flatMap(([role, roleLabel]) =>
              (
                [
                  ["complete", t("対象と補足あり")],
                  ["target-only", t("対象のみ")],
                  ["detail-only", t("補足のみ")],
                  ["bare", t("対象と補足なし")],
                ] as const
              ).flatMap(([kind, kindLabel]) =>
                (
                  [
                    ["spaced", t("操作者名に空白あり")],
                    ["compact", t("操作者名に空白なし")],
                  ] as const
                ).flatMap(([spacing, spacingLabel]) =>
                  (
                    [
                      ["detail-spaced", t("補足に空白あり")],
                      ["detail-compact", t("補足に空白なし")],
                    ] as const
                  ).map(([detailSpacing, detailSpacingLabel]) => {
                    const value = `${scope}-${role}-${kind}-${spacing}-${detailSpacing}`;
                    const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}・${detailSpacingLabel}`;
                    const count = auditCounts?.completeCategories.find((entry) => entry.value === value)?.count;
                    return (
                      <option key={value} value={value}>
                        {count === undefined ? label : `${label} (${count})`}
                      </option>
                    );
                  }),
                ),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("監査ログの記録ミリ秒")}
          value={auditFilters.createdMillisecond}
          onChange={(event) =>
            updateAuditFilters({ createdMillisecond: event.target.value })
          }
        >
          <option value="">{t("記録ミリ秒すべて")}</option>
          {auditFilters.createdMillisecond &&
            !(auditCounts?.milliseconds || []).some(
              (entry) => String(entry.millisecond) === auditFilters.createdMillisecond,
            ) && (
              <option value={auditFilters.createdMillisecond}>
                {t("{millisecond}ミリ秒", { millisecond: auditFilters.createdMillisecond })}
              </option>
            )}
          {(auditCounts?.milliseconds || []).map((entry) => (
            <option key={entry.millisecond} value={entry.millisecond}>
              {t("{millisecond}ミリ秒", { millisecond: entry.millisecond })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("監査ログの除外記録ミリ秒")}
          value={auditFilters.excludeCreatedMillisecond}
          onChange={(event) =>
            updateAuditFilters({ excludeCreatedMillisecond: event.target.value })
          }
        >
          <option value="">{t("除外記録ミリ秒なし")}</option>
          {auditFilters.excludeCreatedMillisecond &&
            !(auditCounts?.milliseconds || []).some(
              (entry) => String(entry.millisecond) === auditFilters.excludeCreatedMillisecond,
            ) && (
              <option value={auditFilters.excludeCreatedMillisecond}>
                {t("{millisecond}ミリ秒", { millisecond: auditFilters.excludeCreatedMillisecond })}
              </option>
            )}
          {(auditCounts?.milliseconds || []).map((entry) => (
            <option key={entry.millisecond} value={entry.millisecond}>
              {t("{millisecond}ミリ秒", { millisecond: entry.millisecond })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("監査ログの中央値項目文字数下限")}
          placeholder={t("中央値項目 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minMedianLength}
          onChange={(event) =>
            updateAuditFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの中央値項目文字数上限")}
          placeholder={t("中央値項目 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxMedianLength}
          onChange={(event) =>
            updateAuditFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作者名の単語数下限")}
          placeholder={t("操作者名の単語数 ≥")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minActorNameWords}
          onChange={(event) =>
            updateAuditFilters({ minActorNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの操作者名の単語数上限")}
          placeholder={t("操作者名の単語数 ≤")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxActorNameWords}
          onChange={(event) =>
            updateAuditFilters({ maxActorNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの補足の単語数下限")}
          placeholder={t("補足の単語数 ≥")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minDetailWords}
          onChange={(event) =>
            updateAuditFilters({ minDetailWords: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの補足の単語数上限")}
          placeholder={t("補足の単語数 ≤")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxDetailWords}
          onChange={(event) =>
            updateAuditFilters({ maxDetailWords: event.target.value })
          }
        />
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの対象検索")}
          placeholder={t("対象ID・メール…")}
          value={auditFilters.target}
          onChange={(event) =>
            updateAuditFilters({ target: event.target.value })
          }
        />
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの補足検索")}
          placeholder={t("補足で検索…")}
          value={auditFilters.detail}
          onChange={(event) =>
            updateAuditFilters({ detail: event.target.value })
          }
        />
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの除外対象検索")}
          placeholder={t("除外する対象ID・メール…")}
          value={auditFilters.excludeTarget}
          onChange={(event) =>
            updateAuditFilters({ excludeTarget: event.target.value })
          }
        />
        <input
          type="search"
          autoComplete="off"
          aria-label={t("監査ログの除外補足検索")}
          placeholder={t("除外する補足…")}
          value={auditFilters.excludeDetail}
          onChange={(event) =>
            updateAuditFilters({ excludeDetail: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの対象文字数下限")}
          placeholder={t("対象 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minTargetLength}
          onChange={(event) =>
            updateAuditFilters({ minTargetLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの対象文字数上限")}
          placeholder={t("対象 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxTargetLength}
          onChange={(event) =>
            updateAuditFilters({ maxTargetLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの補足文字数下限")}
          placeholder={t("補足 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.minDetailLength}
          onChange={(event) =>
            updateAuditFilters({ minDetailLength: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログの補足文字数上限")}
          placeholder={t("補足 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={auditFilters.maxDetailLength}
          onChange={(event) =>
            updateAuditFilters({ maxDetailLength: event.target.value })
          }
        />
        <select
          aria-label={t("監査ログの対象の有無")}
          value={auditFilters.hasTarget}
          onChange={(event) =>
            updateAuditFilters({ hasTarget: event.target.value })
          }
        >
          <option value="">{t("対象の有無すべて")}</option>
          {(["yes", "no"] as const).map((value) => {
            const count = auditCounts?.hasTarget.find(
              (entry) => entry.value === value,
            )?.count;
            const label = value === "yes" ? t("対象あり") : t("対象なし");
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの補足の有無")}
          value={auditFilters.hasDetail}
          onChange={(event) =>
            updateAuditFilters({ hasDetail: event.target.value })
          }
        >
          <option value="">{t("補足の有無すべて")}</option>
          {(["yes", "no"] as const).map((value) => {
            const count = auditCounts?.hasDetail.find(
              (entry) => entry.value === value,
            )?.count;
            const label = value === "yes" ? t("補足あり") : t("補足なし");
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("監査ログの並び順")}
          value={auditFilters.order}
          onChange={(event) =>
            updateAuditFilters({ order: event.target.value })
          }
        >
          <option value="newest">{t("新しい順")}</option>
          <option value="oldest">{t("古い順")}</option>
          <option value="action-asc">{t("操作種別の昇順")}</option>
          <option value="action-desc">{t("操作種別の降順")}</option>
          <option value="actor-asc">{t("操作者名の昇順")}</option>
          <option value="actor-desc">{t("操作者名の降順")}</option>
          <option value="target-asc">{t("対象の昇順")}</option>
          <option value="target-desc">{t("対象の降順")}</option>
          <option value="detail-asc">{t("補足の昇順")}</option>
          <option value="detail-desc">{t("補足の降順")}</option>
          <option value="target-length-asc">{t("対象の短い順")}</option>
          <option value="target-length-desc">{t("対象の長い順")}</option>
          <option value="detail-length-asc">{t("補足の短い順")}</option>
          <option value="detail-length-desc">{t("補足の長い順")}</option>
          <option value="workspace-first">{t("ワークスペースの記録優先")}</option>
          <option value="local-first">{t("ローカル操作の記録優先")}</option>
          <option value="record-kind">{t("複合区分順")}</option>
          <option value="record-kind-desc">{t("複合区分逆順")}</option>
          <option value="actor-length-asc">{t("操作者名の短い順")}</option>
          <option value="actor-length-desc">{t("操作者名の長い順")}</option>
          <option value="id-asc">{t("記録IDの昇順")}</option>
          <option value="id-desc">{t("記録IDの降順")}</option>
          <option value="category">{t("操作者区分順")}</option>
          <option value="category-desc">{t("操作者区分逆順")}</option>
          <option value="created-year-month-asc">{t("記録年月の古い順")}</option>
          <option value="created-year-month-desc">{t("記録年月の新しい順")}</option>
          <option value="created-day-asc">{t("記録日の早い順")}</option>
          <option value="created-day-desc">{t("記録日の遅い順")}</option>
          <option value="id-length-asc">{t("記録IDの短い順")}</option>
          <option value="id-length-desc">{t("記録IDの長い順")}</option>
          <option value="actor-id-length-asc">{t("操作者IDの短い順")}</option>
          <option value="actor-id-length-desc">{t("操作者IDの長い順")}</option>
          <option value="action-length-asc">{t("操作種別の短い順")}</option>
          <option value="action-length-desc">{t("操作種別の長い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("記録時の早い順")}</option>
          <option value="created-hour-desc">{t("記録時の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("記録分の早い順")}</option>
          <option value="created-minute-desc">{t("記録分の遅い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">{t("完全区分逆順")}</option>
          <option value="created-millisecond-asc">{t("記録ミリ秒の早い順")}</option>
          <option value="created-millisecond-desc">{t("記録ミリ秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="actor-name-words-asc">{t("操作者名の単語数の少ない順")}</option>
          <option value="actor-name-words-desc">{t("操作者名の単語数の多い順")}</option>
          <option value="detail-words-asc">{t("補足の単語数の少ない順")}</option>
          <option value="detail-words-desc">{t("補足の単語数の多い順")}</option>
        </select>
        <select
          aria-label={t("監査ログの期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateAuditFilters(
              auditLogPeriodRange(event.target.value as AuditLogPeriod),
            );
          }}
        >
          <option value="">{t("期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("監査ログ開始日")}
          type="date"
          value={auditFilters.from}
          onChange={(event) =>
            updateAuditFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("監査ログ終了日")}
          type="date"
          value={auditFilters.to}
          onChange={(event) => updateAuditFilters({ to: event.target.value })}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => void refreshAuditLog()}
        >
          {t("監査ログを検索")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeAuditLogFilterCount(auditFilters) === 0}
          onClick={() => setAuditFilters(emptyAuditLogFilters)}
        >
          {t("条件をクリア")}
          {activeAuditLogFilterCount(auditFilters) > 0
            ? ` (${activeAuditLogFilterCount(auditFilters)})`
            : ""}
        </button>
      </div>
      {auditLogFilterError(auditFilters) && (
        <p className="empty-state" role="alert">
          {auditLogFilterError(auditFilters) === "period"
            ? t("開始日は終了日以前にしてください。")
            : t("条件と除外が重なっています。どちらかを変更してください。")}
        </p>
      )}
      {auditStatus && <p className="marketplace-status" role="status">{auditStatus}</p>}
      {auditLoaded && !auditLoadFailed && auditEntries.length === 0 ? (
        <p className="empty-state">
          {activeAuditLogFilterCount(auditFilters) > 0
            ? t("条件に合う監査ログはありません。")
            : t("監査ログはまだありません。")}
        </p>
      ) : auditEntries.length > 0 ? (
        <>
          <div className="saved-grid">
            {auditEntries.slice(0, auditVisible).map((entry) => (
              <article key={entry.id} className="trigger-card">
                <b>{entry.action}</b>
                <small>
                  {new Date(entry.createdAt).toLocaleString(dateLocale)} ·{" "}
                  {entry.actor
                    ? `${entry.actor.name}（${entry.actor.role}）`
                    : t("ローカル操作")}
                </small>
                {(entry.target || entry.detail) && (
                  <span>
                    {[entry.target, entry.detail].filter(Boolean).join(" · ")}
                  </span>
                )}
              </article>
            ))}
          </div>
          {auditVisible < auditTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={auditLoadingMore}
                onClick={() => void showMoreAuditLog()}
              >
                {auditLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
