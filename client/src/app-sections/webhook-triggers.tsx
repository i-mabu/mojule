// 🖥️ 画面パネル（Webhook トリガー）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeWebhookListFilterCount,
  emptyWebhookListFilters,
  webhookListFilterError,
  webhookListPeriodRange,
} from "../webhook-list";
import type { WebhookListPeriod } from "../webhook-list";
import type { AppView } from "../app-view";

export function WebhookTriggersSection({ view }: { view: AppView }) {
  const {
    allRecipes,
    dateLocale,
    issueTrigger,
    issuedTrigger,
    refreshTriggers,
    revokeTrigger,
    setIssuedTrigger,
    setTriggerName,
    setTriggerRecipeId,
    setWebhookFilters,
    showMoreTriggers,
    t,
    triggerCreatedDayCounts,
    triggerCreatedHourCounts,
    triggerCreatedMinuteCounts,
    triggerCreatedMonthCounts,
    triggerCreatedSecondCounts,
    triggerCreatedWeekdayCounts,
    triggerDetailCategoryCounts,
    triggerExtendedCategoryCounts,
    triggerFullCategoryCounts,
    triggerLastUsedDayCounts,
    triggerLastUsedHourCounts,
    triggerLastUsedMinuteCounts,
    triggerLastUsedMonthCounts,
    triggerLastUsedSecondCounts,
    triggerLastUsedWeekdayCounts,
    triggerLastUsedYearCounts,
    triggerLifecycleCounts,
    triggerLoadingMore,
    triggerName,
    triggerRecipeId,
    triggerRevokedDayCounts,
    triggerRevokedHourCounts,
    triggerRevokedMinuteCounts,
    triggerRevokedMonthCounts,
    triggerRevokedSecondCounts,
    triggerRevokedWeekdayCounts,
    triggerRevokedYearCounts,
    triggerStateCategoryCounts,
    triggerStatusCounts,
    triggerTotal,
    triggerTotalAll,
    triggerUsageCounts,
    triggerVisible,
    triggerYearCounts,
    triggers,
    triggersLoadFailed,
    triggersLoaded,
    updateWebhookFilters,
    webhookFilters,
    webhookListStatus,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="webhook-triggers-title">
      <div className="section-title">
        <h2 id="webhook-triggers-title">WEBHOOK TRIGGERS</h2>
        <b>{triggerTotalAll} triggers</b>
      </div>
      <div className="history-tools">
        <select
          aria-label={t("トリガー対象レシピ")}
          value={triggerRecipeId}
          onChange={(event) => {
            setTriggerRecipeId(event.target.value);
            setIssuedTrigger(null);
            void refreshTriggers(event.target.value);
          }}
        >
          <option value="">{t("保存済みレシピを選択…")}</option>
          {allRecipes.map((recipe) => (
            <option key={recipe.id} value={recipe.id}>
              {recipe.name}（{recipe.id}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("トリガー名")}
          placeholder={t("トリガー名（例: 外部サービス連携）")}
          value={triggerName}
          onChange={(event) => setTriggerName(event.target.value)}
        />
        <button
          type="button"
          className="secondary"
          onClick={issueTrigger}
          disabled={!triggerRecipeId || !triggerName.trim()}
        >
          {t("トークンを発行")}
        </button>
      </div>
      {issuedTrigger && (
        <p className="marketplace-status" role="status">
          {t("発行しました。トークンはこの画面でしか表示されません: ")}
          <code>{issuedTrigger.token}</code>
          <br />
          {t("実行先: ")}
          <code>POST {issuedTrigger.path}</code>
          {t("（Authorization: Bearer <トークン>、ボディは { message } か任意の JSON）")}
        </p>
      )}
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("Webhook検索")}
          placeholder={t("名前・接頭辞・ID・状態…")}
          value={webhookFilters.query}
          onChange={(event) =>
            updateWebhookFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの検索対象")}
          value={webhookFilters.match}
          onChange={(event) =>
            updateWebhookFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前")}</option>
          <option value="prefix">{t("公開接頭辞")}</option>
          <option value="id">ID</option>
          <option value="status">{t("状態")}</option>
          <option value="usage">{t("利用有無")}</option>
        </select>
        <select
          aria-label={t("Webhookの状態で絞り込み")}
          value={webhookFilters.status}
          onChange={(event) =>
            updateWebhookFilters({ status: event.target.value })
          }
        >
          <option value="">{t("状態すべて")}</option>
          {(["active", "revoked"] as const).map((status) => {
            const count = triggerStatusCounts.find(
              (entry) => entry.status === status,
            )?.count;
            const label = status === "active" ? t("有効") : t("失効済み");
            return (
              <option key={status} value={status}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外状態で絞り込み")}
          value={webhookFilters.excludeStatus}
          onChange={(event) =>
            updateWebhookFilters({ excludeStatus: event.target.value })
          }
        >
          <option value="">{t("除外状態なし")}</option>
          {(["active", "revoked"] as const).map((status) => {
            const count = triggerStatusCounts.find(
              (entry) => entry.status === status,
            )?.count;
            const label = status === "active" ? t("有効") : t("失効済み");
            return (
              <option key={status} value={status}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの利用有無で絞り込み")}
          value={webhookFilters.usage}
          onChange={(event) =>
            updateWebhookFilters({ usage: event.target.value })
          }
        >
          <option value="">{t("利用有無すべて")}</option>
          {(["used", "unused"] as const).map((usage) => {
            const count = triggerUsageCounts.find(
              (entry) => entry.usage === usage,
            )?.count;
            const label = usage === "used" ? t("利用あり") : t("未利用");
            return (
              <option key={usage} value={usage}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外利用有無で絞り込み")}
          value={webhookFilters.excludeUsage}
          onChange={(event) =>
            updateWebhookFilters({ excludeUsage: event.target.value })
          }
        >
          <option value="">{t("除外利用有無なし")}</option>
          {(["used", "unused"] as const).map((usage) => {
            const count = triggerUsageCounts.find(
              (entry) => entry.usage === usage,
            )?.count;
            const label = usage === "used" ? t("利用あり") : t("未利用");
            return (
              <option key={usage} value={usage}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの複合区分で絞り込み")}
          value={webhookFilters.lifecycle}
          onChange={(event) =>
            updateWebhookFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              ["active-used", t("有効・利用あり")],
              ["active-unused", t("有効・未利用")],
              ["revoked-used", t("失効済み・利用あり")],
              ["revoked-unused", t("失効済み・未利用")],
            ] as const
          ).map(([lifecycle, label]) => {
            const count = triggerLifecycleCounts.find(
              (entry) => entry.lifecycle === lifecycle,
            )?.count;
            return (
              <option key={lifecycle} value={lifecycle}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外複合区分で絞り込み")}
          value={webhookFilters.excludeLifecycle}
          onChange={(event) =>
            updateWebhookFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              ["active-used", t("有効・利用あり")],
              ["active-unused", t("有効・未利用")],
              ["revoked-used", t("失効済み・利用あり")],
              ["revoked-unused", t("失効済み・未利用")],
            ] as const
          ).map(([lifecycle, label]) => {
            const count = triggerLifecycleCounts.find(
              (entry) => entry.lifecycle === lifecycle,
            )?.count;
            return (
              <option key={lifecycle} value={lifecycle}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行年で絞り込み")}
          value={webhookFilters.createdYear}
          onChange={(event) =>
            updateWebhookFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("発行年すべて")}</option>
          {triggerYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行年で絞り込み")}
          value={webhookFilters.excludeCreatedYear}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外発行年なし")}</option>
          {triggerYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの名前文字数下限")}
          type="number"
          min="0"
          placeholder={t("名前 ≥ 文字")}
          value={webhookFilters.minNameLength}
          onChange={(event) =>
            updateWebhookFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの名前文字数上限")}
          type="number"
          min="0"
          placeholder={t("名前 ≤ 文字")}
          value={webhookFilters.maxNameLength}
          onChange={(event) =>
            updateWebhookFilters({ maxNameLength: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの最終利用年で絞り込み")}
          value={webhookFilters.lastUsedYear}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedYear: event.target.value })
          }
        >
          <option value="">{t("最終利用年すべて")}</option>
          {triggerLastUsedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用年で絞り込み")}
          value={webhookFilters.excludeLastUsedYear}
          onChange={(event) =>
            updateWebhookFilters({
              excludeLastUsedYear: event.target.value,
            })
          }
        >
          <option value="">{t("除外最終利用年なし")}</option>
          {triggerLastUsedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効年で絞り込み")}
          value={webhookFilters.revokedYear}
          onChange={(event) =>
            updateWebhookFilters({ revokedYear: event.target.value })
          }
        >
          <option value="">{t("失効年すべて")}</option>
          {triggerRevokedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効年で絞り込み")}
          value={webhookFilters.excludeRevokedYear}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedYear: event.target.value })
          }
        >
          <option value="">{t("除外失効年なし")}</option>
          {triggerRevokedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの公開接頭辞文字数下限")}
          type="number"
          min="0"
          placeholder={t("接頭辞 ≥ 文字")}
          value={webhookFilters.minPrefixLength}
          onChange={(event) =>
            updateWebhookFilters({ minPrefixLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの公開接頭辞文字数上限")}
          type="number"
          min="0"
          placeholder={t("接頭辞 ≤ 文字")}
          value={webhookFilters.maxPrefixLength}
          onChange={(event) =>
            updateWebhookFilters({ maxPrefixLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの有効期間下限")}
          type="number"
          min="0"
          placeholder={t("有効期間 ≥ 日")}
          value={webhookFilters.minLifetimeDays}
          onChange={(event) =>
            updateWebhookFilters({ minLifetimeDays: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの有効期間上限")}
          type="number"
          min="0"
          placeholder={t("有効期間 ≤ 日")}
          value={webhookFilters.maxLifetimeDays}
          onChange={(event) =>
            updateWebhookFilters({ maxLifetimeDays: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの発行年月で絞り込み")}
          value={webhookFilters.createdMonth}
          onChange={(event) =>
            updateWebhookFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("発行年月すべて")}</option>
          {triggerCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行年月で絞り込み")}
          value={webhookFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外発行年月なし")}</option>
          {triggerCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの最終利用年月で絞り込み")}
          value={webhookFilters.lastUsedMonth}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedMonth: event.target.value })
          }
        >
          <option value="">{t("最終利用年月すべて")}</option>
          {triggerLastUsedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用年月で絞り込み")}
          value={webhookFilters.excludeLastUsedMonth}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedMonth: event.target.value })
          }
        >
          <option value="">{t("除外最終利用年月なし")}</option>
          {triggerLastUsedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効年月で絞り込み")}
          value={webhookFilters.revokedMonth}
          onChange={(event) =>
            updateWebhookFilters({ revokedMonth: event.target.value })
          }
        >
          <option value="">{t("失効年月すべて")}</option>
          {triggerRevokedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効年月で絞り込み")}
          value={webhookFilters.excludeRevokedMonth}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedMonth: event.target.value })
          }
        >
          <option value="">{t("除外失効年月なし")}</option>
          {triggerRevokedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("WebhookのID文字数下限")}
          type="number"
          min="0"
          placeholder={t("ID ≥ 文字")}
          value={webhookFilters.minIdLength}
          onChange={(event) =>
            updateWebhookFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("WebhookのID文字数上限")}
          type="number"
          min="0"
          placeholder={t("ID ≤ 文字")}
          value={webhookFilters.maxIdLength}
          onChange={(event) =>
            updateWebhookFilters({ maxIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの状態区分で絞り込み")}
          value={webhookFilters.stateCategory}
          onChange={(event) =>
            updateWebhookFilters({ stateCategory: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {(
            [
              ["active-used-shared", t("有効・利用あり・同名あり")],
              ["active-used-solo", t("有効・利用あり・同名なし")],
              ["active-unused-shared", t("有効・未利用・同名あり")],
              ["active-unused-solo", t("有効・未利用・同名なし")],
              ["revoked-used-shared", t("失効済み・利用あり・同名あり")],
              ["revoked-used-solo", t("失効済み・利用あり・同名なし")],
              ["revoked-unused-shared", t("失効済み・未利用・同名あり")],
              ["revoked-unused-solo", t("失効済み・未利用・同名なし")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = triggerStateCategoryCounts.find(
              (entry) => entry.stateCategory === stateCategory,
            )?.count;
            return (
              <option key={stateCategory} value={stateCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外状態区分で絞り込み")}
          value={webhookFilters.excludeStateCategory}
          onChange={(event) =>
            updateWebhookFilters({ excludeStateCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {(
            [
              ["active-used-shared", t("有効・利用あり・同名あり")],
              ["active-used-solo", t("有効・利用あり・同名なし")],
              ["active-unused-shared", t("有効・未利用・同名あり")],
              ["active-unused-solo", t("有効・未利用・同名なし")],
              ["revoked-used-shared", t("失効済み・利用あり・同名あり")],
              ["revoked-used-solo", t("失効済み・利用あり・同名なし")],
              ["revoked-unused-shared", t("失効済み・未利用・同名あり")],
              ["revoked-unused-solo", t("失効済み・未利用・同名なし")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = triggerStateCategoryCounts.find(
              (entry) => entry.stateCategory === stateCategory,
            )?.count;
            return (
              <option key={stateCategory} value={stateCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行曜日で絞り込み")}
          value={webhookFilters.createdWeekday}
          onChange={(event) =>
            updateWebhookFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("発行曜日すべて")}</option>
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
            const count = triggerCreatedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外発行曜日で絞り込み")}
          value={webhookFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外発行曜日なし")}</option>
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
            const count = triggerCreatedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの最終利用曜日で絞り込み")}
          value={webhookFilters.lastUsedWeekday}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedWeekday: event.target.value })
          }
        >
          <option value="">{t("最終利用曜日すべて")}</option>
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
            const count = triggerLastUsedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用曜日で絞り込み")}
          value={webhookFilters.excludeLastUsedWeekday}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外最終利用曜日なし")}</option>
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
            const count = triggerLastUsedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの失効曜日で絞り込み")}
          value={webhookFilters.revokedWeekday}
          onChange={(event) =>
            updateWebhookFilters({ revokedWeekday: event.target.value })
          }
        >
          <option value="">{t("失効曜日すべて")}</option>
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
            const count = triggerRevokedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外失効曜日で絞り込み")}
          value={webhookFilters.excludeRevokedWeekday}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外失効曜日なし")}</option>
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
            const count = triggerRevokedWeekdayCounts.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行日で絞り込み")}
          value={webhookFilters.createdDay}
          onChange={(event) =>
            updateWebhookFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("発行日すべて")}</option>
          {triggerCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行日で絞り込み")}
          value={webhookFilters.excludeCreatedDay}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外発行日なし")}</option>
          {triggerCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの最終利用日で絞り込み")}
          value={webhookFilters.lastUsedDay}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedDay: event.target.value })
          }
        >
          <option value="">{t("最終利用日すべて")}</option>
          {triggerLastUsedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用日で絞り込み")}
          value={webhookFilters.excludeLastUsedDay}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedDay: event.target.value })
          }
        >
          <option value="">{t("除外最終利用日なし")}</option>
          {triggerLastUsedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効日で絞り込み")}
          value={webhookFilters.revokedDay}
          onChange={(event) =>
            updateWebhookFilters({ revokedDay: event.target.value })
          }
        >
          <option value="">{t("失効日すべて")}</option>
          {triggerRevokedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効日で絞り込み")}
          value={webhookFilters.excludeRevokedDay}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedDay: event.target.value })
          }
        >
          <option value="">{t("除外失効日なし")}</option>
          {triggerRevokedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの最小合計文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計文字数 ≥")}
          value={webhookFilters.minTotalLength}
          onChange={(event) =>
            updateWebhookFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大合計文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計文字数 ≤")}
          value={webhookFilters.maxTotalLength}
          onChange={(event) =>
            updateWebhookFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最小最長項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目文字数 ≥")}
          value={webhookFilters.minLongestLength}
          onChange={(event) =>
            updateWebhookFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大最長項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目文字数 ≤")}
          value={webhookFilters.maxLongestLength}
          onChange={(event) =>
            updateWebhookFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最小レシピID文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("レシピID文字数 ≥")}
          value={webhookFilters.minRecipeIdLength}
          onChange={(event) =>
            updateWebhookFilters({ minRecipeIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大レシピID文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("レシピID文字数 ≤")}
          value={webhookFilters.maxRecipeIdLength}
          onChange={(event) =>
            updateWebhookFilters({ maxRecipeIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの詳細区分で絞り込み")}
          value={webhookFilters.detailCategory}
          onChange={(event) =>
            updateWebhookFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared", t("有効・利用あり・同名あり・同接頭辞あり")],
              ["active-used-name-shared-prefix-solo", t("有効・利用あり・同名あり・同接頭辞なし")],
              ["active-used-name-solo-prefix-shared", t("有効・利用あり・同名なし・同接頭辞あり")],
              ["active-used-name-solo-prefix-solo", t("有効・利用あり・同名なし・同接頭辞なし")],
              ["active-unused-name-shared-prefix-shared", t("有効・未利用・同名あり・同接頭辞あり")],
              ["active-unused-name-shared-prefix-solo", t("有効・未利用・同名あり・同接頭辞なし")],
              ["active-unused-name-solo-prefix-shared", t("有効・未利用・同名なし・同接頭辞あり")],
              ["active-unused-name-solo-prefix-solo", t("有効・未利用・同名なし・同接頭辞なし")],
              ["revoked-used-name-shared-prefix-shared", t("失効済み・利用あり・同名あり・同接頭辞あり")],
              ["revoked-used-name-shared-prefix-solo", t("失効済み・利用あり・同名あり・同接頭辞なし")],
              ["revoked-used-name-solo-prefix-shared", t("失効済み・利用あり・同名なし・同接頭辞あり")],
              ["revoked-used-name-solo-prefix-solo", t("失効済み・利用あり・同名なし・同接頭辞なし")],
              ["revoked-unused-name-shared-prefix-shared", t("失効済み・未利用・同名あり・同接頭辞あり")],
              ["revoked-unused-name-shared-prefix-solo", t("失効済み・未利用・同名あり・同接頭辞なし")],
              ["revoked-unused-name-solo-prefix-shared", t("失効済み・未利用・同名なし・同接頭辞あり")],
              ["revoked-unused-name-solo-prefix-solo", t("失効済み・未利用・同名なし・同接頭辞なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = triggerDetailCategoryCounts.find(
              (entry) => entry.detailCategory === detailCategory,
            )?.count;
            return (
              <option key={detailCategory} value={detailCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外詳細区分で絞り込み")}
          value={webhookFilters.excludeDetailCategory}
          onChange={(event) =>
            updateWebhookFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared", t("有効・利用あり・同名あり・同接頭辞あり")],
              ["active-used-name-shared-prefix-solo", t("有効・利用あり・同名あり・同接頭辞なし")],
              ["active-used-name-solo-prefix-shared", t("有効・利用あり・同名なし・同接頭辞あり")],
              ["active-used-name-solo-prefix-solo", t("有効・利用あり・同名なし・同接頭辞なし")],
              ["active-unused-name-shared-prefix-shared", t("有効・未利用・同名あり・同接頭辞あり")],
              ["active-unused-name-shared-prefix-solo", t("有効・未利用・同名あり・同接頭辞なし")],
              ["active-unused-name-solo-prefix-shared", t("有効・未利用・同名なし・同接頭辞あり")],
              ["active-unused-name-solo-prefix-solo", t("有効・未利用・同名なし・同接頭辞なし")],
              ["revoked-used-name-shared-prefix-shared", t("失効済み・利用あり・同名あり・同接頭辞あり")],
              ["revoked-used-name-shared-prefix-solo", t("失効済み・利用あり・同名あり・同接頭辞なし")],
              ["revoked-used-name-solo-prefix-shared", t("失効済み・利用あり・同名なし・同接頭辞あり")],
              ["revoked-used-name-solo-prefix-solo", t("失効済み・利用あり・同名なし・同接頭辞なし")],
              ["revoked-unused-name-shared-prefix-shared", t("失効済み・未利用・同名あり・同接頭辞あり")],
              ["revoked-unused-name-shared-prefix-solo", t("失効済み・未利用・同名あり・同接頭辞なし")],
              ["revoked-unused-name-solo-prefix-shared", t("失効済み・未利用・同名なし・同接頭辞あり")],
              ["revoked-unused-name-solo-prefix-solo", t("失効済み・未利用・同名なし・同接頭辞なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = triggerDetailCategoryCounts.find(
              (entry) => entry.detailCategory === detailCategory,
            )?.count;
            return (
              <option key={detailCategory} value={detailCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行時で絞り込み")}
          value={webhookFilters.createdHour}
          onChange={(event) =>
            updateWebhookFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("発行時すべて")}</option>
          {triggerCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行時で絞り込み")}
          value={webhookFilters.excludeCreatedHour}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外発行時なし")}</option>
          {triggerCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの最終利用時で絞り込み")}
          value={webhookFilters.lastUsedHour}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedHour: event.target.value })
          }
        >
          <option value="">{t("最終利用時すべて")}</option>
          {triggerLastUsedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用時で絞り込み")}
          value={webhookFilters.excludeLastUsedHour}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedHour: event.target.value })
          }
        >
          <option value="">{t("除外最終利用時なし")}</option>
          {triggerLastUsedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効時で絞り込み")}
          value={webhookFilters.revokedHour}
          onChange={(event) =>
            updateWebhookFilters({ revokedHour: event.target.value })
          }
        >
          <option value="">{t("失効時すべて")}</option>
          {triggerRevokedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効時で絞り込み")}
          value={webhookFilters.excludeRevokedHour}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedHour: event.target.value })
          }
        >
          <option value="">{t("除外失効時なし")}</option>
          {triggerRevokedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの最小合計（レシピID含む）文字数")}
          type="number"
          min="0"
          max="4000"
          placeholder={t("合計（ID含む）文字数 ≥")}
          value={webhookFilters.minCombinedLength}
          onChange={(event) =>
            updateWebhookFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大合計（レシピID含む）文字数")}
          type="number"
          min="0"
          max="4000"
          placeholder={t("合計（ID含む）文字数 ≤")}
          value={webhookFilters.maxCombinedLength}
          onChange={(event) =>
            updateWebhookFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最小最短項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目文字数 ≥")}
          value={webhookFilters.minShortestLength}
          onChange={(event) =>
            updateWebhookFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大最短項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目文字数 ≤")}
          value={webhookFilters.maxShortestLength}
          onChange={(event) =>
            updateWebhookFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの拡張区分で絞り込み")}
          value={webhookFilters.extendedCategory}
          onChange={(event) =>
            updateWebhookFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared-spaced", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
              ["active-used-name-shared-prefix-shared-compact", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
              ["active-used-name-shared-prefix-solo-spaced", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
              ["active-used-name-shared-prefix-solo-compact", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
              ["active-used-name-solo-prefix-shared-spaced", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
              ["active-used-name-solo-prefix-shared-compact", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
              ["active-used-name-solo-prefix-solo-spaced", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
              ["active-used-name-solo-prefix-solo-compact", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
              ["active-unused-name-shared-prefix-shared-spaced", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり")],
              ["active-unused-name-shared-prefix-shared-compact", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし")],
              ["active-unused-name-shared-prefix-solo-spaced", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり")],
              ["active-unused-name-shared-prefix-solo-compact", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし")],
              ["active-unused-name-solo-prefix-shared-spaced", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり")],
              ["active-unused-name-solo-prefix-shared-compact", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし")],
              ["active-unused-name-solo-prefix-solo-spaced", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり")],
              ["active-unused-name-solo-prefix-solo-compact", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし")],
              ["revoked-used-name-shared-prefix-shared-spaced", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
              ["revoked-used-name-shared-prefix-shared-compact", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
              ["revoked-used-name-shared-prefix-solo-spaced", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
              ["revoked-used-name-shared-prefix-solo-compact", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
              ["revoked-used-name-solo-prefix-shared-spaced", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
              ["revoked-used-name-solo-prefix-shared-compact", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
              ["revoked-used-name-solo-prefix-solo-spaced", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
              ["revoked-used-name-solo-prefix-solo-compact", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
              ["revoked-unused-name-shared-prefix-shared-spaced", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり")],
              ["revoked-unused-name-shared-prefix-shared-compact", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし")],
              ["revoked-unused-name-shared-prefix-solo-spaced", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり")],
              ["revoked-unused-name-shared-prefix-solo-compact", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし")],
              ["revoked-unused-name-solo-prefix-shared-spaced", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり")],
              ["revoked-unused-name-solo-prefix-shared-compact", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし")],
              ["revoked-unused-name-solo-prefix-solo-spaced", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり")],
              ["revoked-unused-name-solo-prefix-solo-compact", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = triggerExtendedCategoryCounts.find(
              (entry) => entry.extendedCategory === extendedCategory,
            )?.count;
            return (
              <option key={extendedCategory} value={extendedCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外拡張区分で絞り込み")}
          value={webhookFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateWebhookFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared-spaced", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
              ["active-used-name-shared-prefix-shared-compact", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
              ["active-used-name-shared-prefix-solo-spaced", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
              ["active-used-name-shared-prefix-solo-compact", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
              ["active-used-name-solo-prefix-shared-spaced", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
              ["active-used-name-solo-prefix-shared-compact", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
              ["active-used-name-solo-prefix-solo-spaced", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
              ["active-used-name-solo-prefix-solo-compact", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
              ["active-unused-name-shared-prefix-shared-spaced", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり")],
              ["active-unused-name-shared-prefix-shared-compact", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし")],
              ["active-unused-name-shared-prefix-solo-spaced", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり")],
              ["active-unused-name-shared-prefix-solo-compact", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし")],
              ["active-unused-name-solo-prefix-shared-spaced", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり")],
              ["active-unused-name-solo-prefix-shared-compact", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし")],
              ["active-unused-name-solo-prefix-solo-spaced", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり")],
              ["active-unused-name-solo-prefix-solo-compact", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし")],
              ["revoked-used-name-shared-prefix-shared-spaced", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
              ["revoked-used-name-shared-prefix-shared-compact", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
              ["revoked-used-name-shared-prefix-solo-spaced", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
              ["revoked-used-name-shared-prefix-solo-compact", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
              ["revoked-used-name-solo-prefix-shared-spaced", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
              ["revoked-used-name-solo-prefix-shared-compact", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
              ["revoked-used-name-solo-prefix-solo-spaced", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
              ["revoked-used-name-solo-prefix-solo-compact", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
              ["revoked-unused-name-shared-prefix-shared-spaced", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり")],
              ["revoked-unused-name-shared-prefix-shared-compact", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし")],
              ["revoked-unused-name-shared-prefix-solo-spaced", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり")],
              ["revoked-unused-name-shared-prefix-solo-compact", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし")],
              ["revoked-unused-name-solo-prefix-shared-spaced", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり")],
              ["revoked-unused-name-solo-prefix-shared-compact", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし")],
              ["revoked-unused-name-solo-prefix-solo-spaced", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり")],
              ["revoked-unused-name-solo-prefix-solo-compact", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = triggerExtendedCategoryCounts.find(
              (entry) => entry.extendedCategory === extendedCategory,
            )?.count;
            return (
              <option key={extendedCategory} value={extendedCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行分で絞り込み")}
          value={webhookFilters.createdMinute}
          onChange={(event) =>
            updateWebhookFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("発行分すべて")}</option>
          {triggerCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行分で絞り込み")}
          value={webhookFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外発行分なし")}</option>
          {triggerCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの最終利用分で絞り込み")}
          value={webhookFilters.lastUsedMinute}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedMinute: event.target.value })
          }
        >
          <option value="">{t("最終利用分すべて")}</option>
          {triggerLastUsedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用分で絞り込み")}
          value={webhookFilters.excludeLastUsedMinute}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedMinute: event.target.value })
          }
        >
          <option value="">{t("除外最終利用分なし")}</option>
          {triggerLastUsedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効分で絞り込み")}
          value={webhookFilters.revokedMinute}
          onChange={(event) =>
            updateWebhookFilters({ revokedMinute: event.target.value })
          }
        >
          <option value="">{t("失効分すべて")}</option>
          {triggerRevokedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効分で絞り込み")}
          value={webhookFilters.excludeRevokedMinute}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedMinute: event.target.value })
          }
        >
          <option value="">{t("除外失効分なし")}</option>
          {triggerRevokedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの文字数差の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最小値")}
          value={webhookFilters.minLengthSpread}
          onChange={(event) =>
            updateWebhookFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの文字数差の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最大値")}
          value={webhookFilters.maxLengthSpread}
          onChange={(event) =>
            updateWebhookFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの全区分で絞り込み")}
          value={webhookFilters.fullCategory}
          onChange={(event) =>
            updateWebhookFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared-spaced-prefix-digit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-shared-spaced-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-shared-compact-prefix-digit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-shared-compact-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-solo-spaced-prefix-digit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-solo-spaced-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-solo-compact-prefix-digit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-solo-compact-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-shared-spaced-prefix-digit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-shared-spaced-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-shared-compact-prefix-digit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-shared-compact-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-solo-spaced-prefix-digit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-solo-spaced-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-solo-compact-prefix-digit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-solo-compact-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-shared-spaced-prefix-digit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-shared-spaced-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-shared-compact-prefix-digit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-shared-compact-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-solo-spaced-prefix-digit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-solo-spaced-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-solo-compact-prefix-digit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-solo-compact-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-shared-spaced-prefix-digit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-shared-spaced-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-shared-compact-prefix-digit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-shared-compact-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-solo-spaced-prefix-digit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-solo-spaced-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-solo-compact-prefix-digit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-solo-compact-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-shared-spaced-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-shared-spaced-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-shared-compact-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-shared-compact-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-solo-spaced-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-solo-spaced-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-solo-compact-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-solo-compact-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-shared-spaced-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-shared-spaced-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-shared-compact-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-shared-compact-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-solo-spaced-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-solo-spaced-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-solo-compact-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-solo-compact-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-shared-spaced-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-shared-spaced-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-shared-compact-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-shared-compact-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-solo-spaced-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-solo-spaced-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-solo-compact-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-solo-compact-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-shared-spaced-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-shared-spaced-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-shared-compact-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-shared-compact-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-solo-spaced-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-solo-spaced-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-solo-compact-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-solo-compact-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = triggerFullCategoryCounts.find(
              (entry) => entry.fullCategory === fullCategory,
            )?.count;
            return (
              <option key={fullCategory} value={fullCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの除外全区分で絞り込み")}
          value={webhookFilters.excludeFullCategory}
          onChange={(event) =>
            updateWebhookFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {(
            [
              ["active-used-name-shared-prefix-shared-spaced-prefix-digit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-shared-spaced-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-shared-compact-prefix-digit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-shared-compact-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-solo-spaced-prefix-digit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-solo-spaced-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-shared-prefix-solo-compact-prefix-digit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-shared-prefix-solo-compact-prefix-nodigit", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-shared-spaced-prefix-digit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-shared-spaced-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-shared-compact-prefix-digit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-shared-compact-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-solo-spaced-prefix-digit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-solo-spaced-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-used-name-solo-prefix-solo-compact-prefix-digit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-used-name-solo-prefix-solo-compact-prefix-nodigit", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-shared-spaced-prefix-digit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-shared-spaced-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-shared-compact-prefix-digit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-shared-compact-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-solo-spaced-prefix-digit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-solo-spaced-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-shared-prefix-solo-compact-prefix-digit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-shared-prefix-solo-compact-prefix-nodigit", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-shared-spaced-prefix-digit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-shared-spaced-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-shared-compact-prefix-digit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-shared-compact-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-solo-spaced-prefix-digit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-solo-spaced-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["active-unused-name-solo-prefix-solo-compact-prefix-digit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["active-unused-name-solo-prefix-solo-compact-prefix-nodigit", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-shared-spaced-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-shared-spaced-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-shared-compact-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-shared-compact-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-solo-spaced-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-solo-spaced-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-shared-prefix-solo-compact-prefix-digit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-shared-prefix-solo-compact-prefix-nodigit", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-shared-spaced-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-shared-spaced-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-shared-compact-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-shared-compact-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-solo-spaced-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-solo-spaced-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-used-name-solo-prefix-solo-compact-prefix-digit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-used-name-solo-prefix-solo-compact-prefix-nodigit", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-shared-spaced-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-shared-spaced-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-shared-compact-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-shared-compact-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-solo-spaced-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-solo-spaced-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-shared-prefix-solo-compact-prefix-digit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-shared-prefix-solo-compact-prefix-nodigit", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-shared-spaced-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-shared-spaced-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-shared-compact-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-shared-compact-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-solo-spaced-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-solo-spaced-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり・接頭辞の数字なし")],
              ["revoked-unused-name-solo-prefix-solo-compact-prefix-digit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字あり")],
              ["revoked-unused-name-solo-prefix-solo-compact-prefix-nodigit", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = triggerFullCategoryCounts.find(
              (entry) => entry.fullCategory === fullCategory,
            )?.count;
            return (
              <option key={fullCategory} value={fullCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("Webhookの発行秒で絞り込み")}
          value={webhookFilters.createdSecond}
          onChange={(event) =>
            updateWebhookFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("発行秒すべて")}</option>
          {triggerCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外発行秒で絞り込み")}
          value={webhookFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateWebhookFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外発行秒なし")}</option>
          {triggerCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの最終利用秒で絞り込み")}
          value={webhookFilters.lastUsedSecond}
          onChange={(event) =>
            updateWebhookFilters({ lastUsedSecond: event.target.value })
          }
        >
          <option value="">{t("最終利用秒すべて")}</option>
          {triggerLastUsedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外最終利用秒で絞り込み")}
          value={webhookFilters.excludeLastUsedSecond}
          onChange={(event) =>
            updateWebhookFilters({ excludeLastUsedSecond: event.target.value })
          }
        >
          <option value="">{t("除外最終利用秒なし")}</option>
          {triggerLastUsedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの失効秒で絞り込み")}
          value={webhookFilters.revokedSecond}
          onChange={(event) =>
            updateWebhookFilters({ revokedSecond: event.target.value })
          }
        >
          <option value="">{t("失効秒すべて")}</option>
          {triggerRevokedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Webhookの除外失効秒で絞り込み")}
          value={webhookFilters.excludeRevokedSecond}
          onChange={(event) =>
            updateWebhookFilters({ excludeRevokedSecond: event.target.value })
          }
        >
          <option value="">{t("除外失効秒なし")}</option>
          {triggerRevokedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("Webhookの最小中央値項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目文字数 ≥")}
          value={webhookFilters.minMedianLength}
          onChange={(event) =>
            updateWebhookFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの最大中央値項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目文字数 ≤")}
          value={webhookFilters.maxMedianLength}
          onChange={(event) =>
            updateWebhookFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの名前の単語数の下限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数 ≥")}
          value={webhookFilters.minNameWords}
          onChange={(event) =>
            updateWebhookFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("Webhookの名前の単語数の上限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数 ≤")}
          value={webhookFilters.maxNameWords}
          onChange={(event) =>
            updateWebhookFilters({ maxNameWords: event.target.value })
          }
        />
        <select
          aria-label={t("Webhookの並び順")}
          value={webhookFilters.sort}
          onChange={(event) =>
            updateWebhookFilters({ sort: event.target.value })
          }
        >
          <option value="registered">{t("Webhook発行順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="created-desc">{t("発行の新しい順")}</option>
          <option value="created-asc">{t("発行の古い順")}</option>
          <option value="last-used-desc">{t("最終利用の新しい順")}</option>
          <option value="last-used-asc">{t("最終利用の古い順")}</option>
          <option value="status">{t("有効なもの優先")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="prefix-asc">{t("公開接頭辞の昇順")}</option>
          <option value="prefix-desc">{t("公開接頭辞の降順")}</option>
          <option value="revoked-first">{t("失効済み優先")}</option>
          <option value="used-first">{t("利用あり優先")}</option>
          <option value="unused-first">{t("未利用優先")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="id-asc">ID {t("昇順")}</option>
          <option value="id-desc">ID {t("降順")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="revoked-desc">{t("失効の新しい順")}</option>
          <option value="revoked-asc">{t("失効の古い順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="prefix-length-asc">
            {t("公開接頭辞の短い順")}
          </option>
          <option value="prefix-length-desc">
            {t("公開接頭辞の長い順")}
          </option>
          <option value="lifetime-asc">{t("有効期間の短い順")}</option>
          <option value="lifetime-desc">{t("有効期間の長い順")}</option>
          <option value="created-month-asc">
            {t("発行年月の古い順")}
          </option>
          <option value="created-month-desc">
            {t("発行年月の新しい順")}
          </option>
          <option value="last-used-month-asc">
            {t("最終利用年月の古い順")}
          </option>
          <option value="last-used-month-desc">
            {t("最終利用年月の新しい順")}
          </option>
          <option value="revoked-month-asc">
            {t("失効年月の古い順")}
          </option>
          <option value="revoked-month-desc">
            {t("失効年月の新しい順")}
          </option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="state-category">{t("状態区分順")}</option>
          <option value="state-category-desc">{t("状態区分逆順")}</option>
          <option value="created-weekday-asc">{t("発行曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("発行曜日の遅い順")}</option>
          <option value="last-used-weekday-asc">{t("最終利用曜日の早い順")}</option>
          <option value="last-used-weekday-desc">{t("最終利用曜日の遅い順")}</option>
          <option value="revoked-weekday-asc">{t("失効曜日の早い順")}</option>
          <option value="revoked-weekday-desc">{t("失効曜日の遅い順")}</option>
          <option value="created-day-asc">{t("発行日の早い順")}</option>
          <option value="created-day-desc">{t("発行日の遅い順")}</option>
          <option value="last-used-day-asc">{t("最終利用日の早い順")}</option>
          <option value="last-used-day-desc">{t("最終利用日の遅い順")}</option>
          <option value="revoked-day-asc">{t("失効日の早い順")}</option>
          <option value="revoked-day-desc">{t("失効日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="recipe-id-length-asc">{t("レシピIDの短い順")}</option>
          <option value="recipe-id-length-desc">{t("レシピIDの長い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("発行時の早い順")}</option>
          <option value="created-hour-desc">{t("発行時の遅い順")}</option>
          <option value="last-used-hour-asc">{t("最終利用時の早い順")}</option>
          <option value="last-used-hour-desc">{t("最終利用時の遅い順")}</option>
          <option value="revoked-hour-asc">{t("失効時の早い順")}</option>
          <option value="revoked-hour-desc">{t("失効時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("発行分の早い順")}</option>
          <option value="created-minute-desc">{t("発行分の遅い順")}</option>
          <option value="last-used-minute-asc">{t("最終利用分の早い順")}</option>
          <option value="last-used-minute-desc">{t("最終利用分の遅い順")}</option>
          <option value="revoked-minute-asc">{t("失効分の早い順")}</option>
          <option value="revoked-minute-desc">{t("失効分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-second-asc">{t("発行秒の早い順")}</option>
          <option value="created-second-desc">{t("発行秒の遅い順")}</option>
          <option value="last-used-second-asc">{t("最終利用秒の早い順")}</option>
          <option value="last-used-second-desc">{t("最終利用秒の遅い順")}</option>
          <option value="revoked-second-asc">{t("失効秒の早い順")}</option>
          <option value="revoked-second-desc">{t("失効秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
        </select>
        <select
          aria-label={t("Webhookの発行期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateWebhookFilters(
              webhookListPeriodRange(
                event.target.value as WebhookListPeriod,
              ),
            );
          }}
        >
          <option value="">{t("発行期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="past7">{t("過去7日")}</option>
          <option value="past30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("Webhook発行開始日")}
          type="date"
          value={webhookFilters.from}
          onChange={(event) =>
            updateWebhookFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("Webhook発行終了日")}
          type="date"
          value={webhookFilters.to}
          onChange={(event) =>
            updateWebhookFilters({ to: event.target.value })
          }
        />
        <input
          aria-label={t("Webhook最終利用開始日")}
          type="date"
          value={webhookFilters.lastFrom}
          onChange={(event) =>
            updateWebhookFilters({ lastFrom: event.target.value })
          }
        />
        <input
          aria-label={t("Webhook最終利用終了日")}
          type="date"
          value={webhookFilters.lastTo}
          onChange={(event) =>
            updateWebhookFilters({ lastTo: event.target.value })
          }
        />
        <input
          aria-label={t("Webhook失効開始日")}
          type="date"
          value={webhookFilters.revokedFrom}
          onChange={(event) =>
            updateWebhookFilters({ revokedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("Webhook失効終了日")}
          type="date"
          value={webhookFilters.revokedTo}
          onChange={(event) =>
            updateWebhookFilters({ revokedTo: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          disabled={!triggerRecipeId}
          onClick={() => void refreshTriggers(triggerRecipeId)}
        >
          {t("取得")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeWebhookListFilterCount(webhookFilters) === 0}
          onClick={() => setWebhookFilters(emptyWebhookListFilters)}
        >
          {t("条件をクリア")}
          {activeWebhookListFilterCount(webhookFilters) > 0
            ? ` (${activeWebhookListFilterCount(webhookFilters)})`
            : ""}
        </button>
      </div>
      {webhookListFilterError(webhookFilters) && (
        <p className="empty-state" role="alert">
          {webhookListFilterError(webhookFilters) === "status"
            ? t("状態と除外状態は別のものにしてください。")
            : webhookListFilterError(webhookFilters) === "usage"
              ? t("利用有無と除外利用有無は別のものにしてください。")
              : webhookListFilterError(webhookFilters) === "lifecycle"
                ? t("複合区分と状態・利用有無・期間の条件が矛盾しています。")
                : webhookListFilterError(webhookFilters) === "year"
                  ? t("発行年と除外発行年は別のものにしてください。")
                  : webhookListFilterError(webhookFilters) === "nameLength"
                    ? t("名前文字数の下限は上限以下にしてください。")
                    : webhookListFilterError(webhookFilters) ===
                        "lastUsedYear"
                      ? t(
                          "最終利用年と除外最終利用年は別のものにし、未利用とは組み合わせないでください。",
                        )
                      : webhookListFilterError(webhookFilters) ===
                          "revokedYear"
                        ? t(
                            "失効年と除外失効年は別のものにし、有効なものとは組み合わせないでください。",
                          )
                        : webhookListFilterError(webhookFilters) ===
                            "prefixLength"
                          ? t(
                              "公開接頭辞文字数の下限は上限以下にしてください。",
                            )
                          : webhookListFilterError(webhookFilters) ===
                              "lifetime"
                            ? t(
                                "有効期間の下限は上限以下にし、有効なものとは組み合わせないでください。",
                              )
                            : webhookListFilterError(webhookFilters) ===
                                "createdMonth"
                              ? t(
                                  "発行年月と除外発行年月・発行年の条件を見直してください。",
                                )
                              : webhookListFilterError(webhookFilters) ===
                                  "lastUsedMonth"
                                ? t(
                                    "最終利用年月と除外最終利用年月・最終利用年・未利用の条件を見直してください。",
                                  )
                                : webhookListFilterError(webhookFilters) ===
                                    "revokedMonth"
                                  ? t(
                                      "失効年月と除外失効年月・失効年・有効なものの条件を見直してください。",
                                    )
                                  : webhookListFilterError(webhookFilters) ===
                                      "idLength"
                                    ? t(
                                        "IDの文字数下限は上限以下にしてください。",
                                      )
                                    : webhookListFilterError(
                                          webhookFilters,
                                        ) === "state-category"
                                      ? t(
                                          "状態区分と他の条件が矛盾しています。",
                                        )
                                      : webhookListFilterError(
                                            webhookFilters,
                                          ) === "weekday"
                                        ? t(
                                            "曜日と除外曜日・利用有無・状態の条件を見直してください。",
                                          )
                                        : webhookListFilterError(
                                              webhookFilters,
                                            ) === "day"
                                          ? t(
                                              "日と除外日・年月・利用有無・状態の条件を見直してください。",
                                            )
                                          : webhookListFilterError(
                                                webhookFilters,
                                              ) === "totalLength"
                                            ? t(
                                                "合計文字数の範囲と個別の文字数範囲を見直してください。",
                                              )
                                            : webhookListFilterError(
                                                  webhookFilters,
                                                ) === "longestLength"
                                              ? t(
                                                  "最長項目文字数の範囲と個別の文字数範囲を見直してください。",
                                                )
                                              : webhookListFilterError(
                                                    webhookFilters,
                                                  ) === "recipeIdLength"
                                                ? t(
                                                    "レシピID文字数の下限は上限以下にしてください。",
                                                  )
                                                : webhookListFilterError(
                                                      webhookFilters,
                                                    ) === "detail-category"
                                                  ? t(
                                                      "詳細区分と他の条件が矛盾しています。",
                                                    )
                                                  : webhookListFilterError(
                                                        webhookFilters,
                                                      ) === "hour"
                                                    ? t(
                                                        "時と除外時・利用有無・状態の条件を見直してください。",
                                                      )
                                                    : webhookListFilterError(
                                                          webhookFilters,
                                                        ) === "combinedLength"
                                                      ? t(
                                                          "合計（ID含む）文字数の範囲と個別の文字数範囲を見直してください。",
                                                        )
                                                      : webhookListFilterError(
                                                            webhookFilters,
                                                          ) ===
                                                          "shortestLength"
                                                        ? t(
                                                            "最短項目文字数の範囲と個別の文字数範囲を見直してください。",
                                                          )
                                                        : webhookListFilterError(
                                                              webhookFilters,
                                                            ) ===
                                                            "extended-category"
                                                          ? t(
                                                              "拡張区分と他の条件が矛盾しています。",
                                                            )
                                                          : webhookListFilterError(
                                                                webhookFilters,
                                                              ) ===
                                                              "created-minute"
                                                            ? t(
                                                                "発行分と除外発行分は違うものにしてください。",
                                                              )
                                                            : webhookListFilterError(
                                                                  webhookFilters,
                                                                ) ===
                                                                "last-used-minute"
                                                              ? t(
                                                                  "最終利用分と除外最終利用分・利用有無の条件を見直してください。",
                                                                )
                                                              : webhookListFilterError(
                                                                    webhookFilters,
                                                                  ) ===
                                                                  "revoked-minute"
                                                                ? t(
                                                                    "失効分と除外失効分・状態の条件を見直してください。",
                                                                  )
                                                                : webhookListFilterError(
                                                                      webhookFilters,
                                                                    ) ===
                                                                    "length-spread"
                                                                  ? t(
                                                                      "文字数差の範囲と個別の文字数範囲を確認してください。",
                                                                    )
                                                                  : webhookListFilterError(
                                                                        webhookFilters,
                                                                      ) ===
                                                                      "full-category"
                                                                    ? t(
                                                                        "全区分と他の条件が矛盾しています。",
                                                                      )
                                                                    : webhookListFilterError(
                                                                          webhookFilters,
                                                                        ) ===
                                                                        "created-second"
                                                                      ? t(
                                                                          "発行秒と除外発行秒は違うものにしてください。",
                                                                        )
                                                                      : webhookListFilterError(
                                                                            webhookFilters,
                                                                          ) ===
                                                                          "last-used-second"
                                                                        ? t(
                                                                            "最終利用秒と除外最終利用秒・利用有無の条件を見直してください。",
                                                                          )
                                                                        : webhookListFilterError(
                                                                              webhookFilters,
                                                                            ) ===
                                                                            "revoked-second"
                                                                          ? t(
                                                                              "失効秒と除外失効秒・状態の条件を見直してください。",
                                                                            )
                                                                          : webhookListFilterError(
                                                                                webhookFilters,
                                                                              ) ===
                                                                              "medianLength"
                                                                            ? t(
                                                                                "中央値項目文字数の範囲と個別の文字数範囲を見直してください。",
                                                                              )
                                                                            : webhookListFilterError(
                                                                                  webhookFilters,
                                                                                ) ===
                                                                                "nameWords"
                                                                              ? t(
                                                                                  "名前の単語数の範囲と名前文字数・名前の空白の条件を確認してください。",
                                                                                )
                                                                              : t(
                                                    "開始日は終了日以前にしてください。",
                                                  )}
        </p>
      )}
      {webhookListStatus && (
        <p className="marketplace-status" role="status">
          {webhookListStatus}
        </p>
      )}
      {triggerRecipeId &&
      triggersLoaded &&
      !triggersLoadFailed &&
      triggers.length === 0 ? (
        <p className="empty-state">
          {activeWebhookListFilterCount(webhookFilters) > 0
            ? t("条件に合うWebhookはありません。")
            : t("このレシピのトリガーはまだありません。")}
        </p>
      ) : triggers.length > 0 ? (
        <>
          <div className="saved-grid">
            {triggers.slice(0, triggerVisible).map((trigger) => (
              <article key={trigger.id} className="trigger-card">
                <b>
                  {trigger.name}
                  {trigger.revokedAt ? t("（失効済み）") : ""}
                </b>
                <small>
                  {trigger.prefix}… ·{" "}
                  {new Date(trigger.createdAt).toLocaleString(dateLocale)}
                  {trigger.lastUsedAt
                    ? t(" · 最終利用 {date}", {
                        date: new Date(trigger.lastUsedAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                </small>
                {!trigger.revokedAt && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => revokeTrigger(trigger.id)}
                  >
                    {t("失効")}
                  </button>
                )}
              </article>
            ))}
          </div>
          {triggerVisible < triggerTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={triggerLoadingMore}
                onClick={() => void showMoreTriggers()}
              >
                {triggerLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
