// 🖥️ 画面パネル（スケジュール）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeScheduleListFilterCount,
  emptyScheduleListFilters,
  scheduleListFilterError,
  scheduleListPeriodRange,
} from "../schedule-list";
import type { ScheduleListPeriod } from "../schedule-list";
import type { AppView } from "../app-view";

export function SchedulesSection({ view }: { view: AppView }) {
  const {
    allRecipes,
    createSchedule,
    dateLocale,
    deleteSchedule,
    refreshSchedules,
    scheduleCategoryCounts,
    scheduleCreatedDayCounts,
    scheduleCreatedHourCounts,
    scheduleCreatedMinuteCounts,
    scheduleCreatedMonthCounts,
    scheduleCreatedSecondCounts,
    scheduleCreatedWeekdayCounts,
    scheduleDetailCategoryCounts,
    scheduleDueStateCounts,
    scheduleEditedPresenceCounts,
    scheduleEnabledCounts,
    scheduleErrorPresenceCounts,
    scheduleExtendedCategoryCounts,
    scheduleFilters,
    scheduleFullCategoryCounts,
    scheduleInterval,
    scheduleIntervalBandCounts,
    scheduleLastRunDayCounts,
    scheduleLastRunHourCounts,
    scheduleLastRunMinuteCounts,
    scheduleLastRunMonthCounts,
    scheduleLastRunSecondCounts,
    scheduleLastRunWeekdayCounts,
    scheduleLastRunYearCounts,
    scheduleLastStatusCounts,
    scheduleLifecycleCounts,
    scheduleListStatus,
    scheduleLoadingMore,
    scheduleMessage,
    scheduleName,
    scheduleNextDayCounts,
    scheduleNextHourCounts,
    scheduleNextMinuteCounts,
    scheduleNextMonthCounts,
    scheduleNextSecondCounts,
    scheduleNextWeekdayCounts,
    scheduleRecipeId,
    scheduleRunPresenceCounts,
    scheduleStateCategoryCounts,
    scheduleTotal,
    scheduleTotalAll,
    scheduleUpdatedDayCounts,
    scheduleUpdatedHourCounts,
    scheduleUpdatedMinuteCounts,
    scheduleUpdatedMonthCounts,
    scheduleUpdatedSecondCounts,
    scheduleUpdatedWeekdayCounts,
    scheduleUpdatedYearCounts,
    scheduleVisible,
    scheduleYearCounts,
    schedules,
    schedulesLoadFailed,
    schedulesLoaded,
    setScheduleFilters,
    setScheduleInterval,
    setScheduleMessage,
    setScheduleName,
    setScheduleRecipeId,
    showMoreSchedules,
    t,
    toggleSchedule,
    updateScheduleFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="schedules-title">
      <div className="section-title">
        <h2 id="schedules-title">SCHEDULES</h2>
        <b>{scheduleTotalAll} schedules</b>
      </div>
      <div className="history-tools">
        <select
          aria-label={t("スケジュール対象レシピ")}
          value={scheduleRecipeId}
          onChange={(event) => {
            setScheduleRecipeId(event.target.value);
            void refreshSchedules(event.target.value);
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
          aria-label={t("スケジュール名")}
          placeholder={t("スケジュール名（例: 毎時の確認）")}
          value={scheduleName}
          onChange={(event) => setScheduleName(event.target.value)}
        />
        <input
          aria-label={t("定期実行の入力")}
          placeholder={t("実行時の入力メッセージ")}
          value={scheduleMessage}
          onChange={(event) => setScheduleMessage(event.target.value)}
        />
        <input
          aria-label={t("実行間隔（分）")}
          type="number"
          min="1"
          max="10080"
          value={scheduleInterval}
          onChange={(event) => setScheduleInterval(event.target.value)}
        />
        <button
          type="button"
          className="secondary"
          onClick={createSchedule}
          disabled={
            !scheduleRecipeId ||
            !scheduleName.trim() ||
            !scheduleMessage.trim()
          }
        >
          {t("登録")}
        </button>
      </div>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("スケジュール検索")}
          placeholder={t("名前・入力・最終結果…")}
          value={scheduleFilters.query}
          onChange={(event) =>
            updateScheduleFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの検索対象")}
          value={scheduleFilters.match}
          onChange={(event) =>
            updateScheduleFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="id">ID</option>
          <option value="name">{t("名前")}</option>
          <option value="message">{t("入力")}</option>
          <option value="status">{t("最終結果")}</option>
          <option value="error">{t("エラー")}</option>
          <option value="state">{t("有効状態")}</option>
        </select>
        <select
          aria-label={t("スケジュールの有効状態で絞り込み")}
          value={scheduleFilters.enabled}
          onChange={(event) =>
            updateScheduleFilters({ enabled: event.target.value })
          }
        >
          <option value="">{t("有効状態すべて")}</option>
          {([true, false] as const).map((enabled) => {
            const count = scheduleEnabledCounts.find(
              (entry) => entry.enabled === enabled,
            )?.count;
            const label = enabled ? t("有効") : t("無効");
            return (
              <option key={String(enabled)} value={String(enabled)}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの最終結果で絞り込み")}
          value={scheduleFilters.lastStatus}
          onChange={(event) =>
            updateScheduleFilters({ lastStatus: event.target.value })
          }
        >
          <option value="">{t("最終結果すべて")}</option>
          {(["success", "failed", "skipped", "none"] as const).map(
            (status) => {
              const count = scheduleLastStatusCounts.find(
                (entry) => entry.status === status,
              )?.count;
              const label =
                status === "success"
                  ? t("成功")
                  : status === "failed"
                    ? t("失敗")
                    : status === "skipped"
                      ? t("見送り")
                      : t("未実行");
              return (
                <option key={status} value={status}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            },
          )}
        </select>
        <select
          aria-label={t("スケジュールの除外最終結果で絞り込み")}
          value={scheduleFilters.excludeLastStatus}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastStatus: event.target.value })
          }
        >
          <option value="">{t("除外最終結果なし")}</option>
          {(["success", "failed", "skipped", "none"] as const).map(
            (status) => {
              const count = scheduleLastStatusCounts.find(
                (entry) => entry.status === status,
              )?.count;
              const label =
                status === "success"
                  ? t("成功")
                  : status === "failed"
                    ? t("失敗")
                    : status === "skipped"
                      ? t("見送り")
                      : t("未実行");
              return (
                <option key={status} value={status}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            },
          )}
        </select>
        <select
          aria-label={t("スケジュールのエラーの有無で絞り込み")}
          value={scheduleFilters.errorPresence}
          onChange={(event) =>
            updateScheduleFilters({ errorPresence: event.target.value })
          }
        >
          <option value="">{t("エラーの有無すべて")}</option>
          {(
            [
              ["with", true, t("エラーあり")],
              ["without", false, t("エラーなし")],
            ] as const
          ).map(([value, hasError, label]) => {
            const count = scheduleErrorPresenceCounts.find(
              (entry) => entry.hasError === hasError,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの期限状態で絞り込み")}
          value={scheduleFilters.dueState}
          onChange={(event) =>
            updateScheduleFilters({ dueState: event.target.value })
          }
        >
          <option value="">{t("期限状態すべて")}</option>
          {(
            [
              ["overdue", t("期限切れ（有効）")],
              ["upcoming", t("今後実行（有効）")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleDueStateCounts.find(
              (entry) => entry.dueState === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの除外期限状態で絞り込み")}
          value={scheduleFilters.excludeDueState}
          onChange={(event) =>
            updateScheduleFilters({ excludeDueState: event.target.value })
          }
        >
          <option value="">{t("除外期限状態なし")}</option>
          {(
            [
              ["overdue", t("期限切れ（有効）")],
              ["upcoming", t("今後実行（有効）")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleDueStateCounts.find(
              (entry) => entry.dueState === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの間隔帯で絞り込み")}
          value={scheduleFilters.intervalBand}
          onChange={(event) =>
            updateScheduleFilters({ intervalBand: event.target.value })
          }
        >
          <option value="">{t("間隔帯すべて")}</option>
          {(
            [
              ["hourly", t("1時間以内ごと")],
              ["daily", t("1日以内ごと")],
              ["weekly", t("1日超ごと")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleIntervalBandCounts.find(
              (entry) => entry.band === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの除外間隔帯で絞り込み")}
          value={scheduleFilters.excludeIntervalBand}
          onChange={(event) =>
            updateScheduleFilters({
              excludeIntervalBand: event.target.value,
            })
          }
        >
          <option value="">{t("除外間隔帯なし")}</option>
          {(
            [
              ["hourly", t("1時間以内ごと")],
              ["daily", t("1日以内ごと")],
              ["weekly", t("1日超ごと")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleIntervalBandCounts.find(
              (entry) => entry.band === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの最終実行の有無で絞り込み")}
          value={scheduleFilters.runPresence}
          onChange={(event) =>
            updateScheduleFilters({ runPresence: event.target.value })
          }
        >
          <option value="">{t("最終実行の有無すべて")}</option>
          {(
            [
              ["with", true, t("最終実行あり")],
              ["without", false, t("最終実行なし")],
            ] as const
          ).map(([value, hasLastRun, label]) => {
            const count = scheduleRunPresenceCounts.find(
              (entry) => entry.hasLastRun === hasLastRun,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの登録年で絞り込み")}
          value={scheduleFilters.createdYear}
          onChange={(event) =>
            updateScheduleFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("登録年すべて")}</option>
          {scheduleYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録年で絞り込み")}
          value={scheduleFilters.excludeCreatedYear}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外登録年なし")}</option>
          {scheduleYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの複合区分で絞り込み")}
          value={scheduleFilters.lifecycle}
          onChange={(event) =>
            updateScheduleFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              ["enabled-overdue", t("有効・期限切れ")],
              ["enabled-upcoming", t("有効・今後実行")],
              ["disabled", t("無効")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleLifecycleCounts.find(
              (entry) => entry.lifecycle === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの除外複合区分で絞り込み")}
          value={scheduleFilters.excludeLifecycle}
          onChange={(event) =>
            updateScheduleFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              ["enabled-overdue", t("有効・期限切れ")],
              ["enabled-upcoming", t("有効・今後実行")],
              ["disabled", t("無効")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleLifecycleCounts.find(
              (entry) => entry.lifecycle === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの更新年で絞り込み")}
          value={scheduleFilters.updatedYear}
          onChange={(event) =>
            updateScheduleFilters({ updatedYear: event.target.value })
          }
        >
          <option value="">{t("更新年すべて")}</option>
          {scheduleUpdatedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新年で絞り込み")}
          value={scheduleFilters.excludeUpdatedYear}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedYear: event.target.value })
          }
        >
          <option value="">{t("除外更新年なし")}</option>
          {scheduleUpdatedYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行年で絞り込み")}
          value={scheduleFilters.lastRunYear}
          onChange={(event) =>
            updateScheduleFilters({ lastRunYear: event.target.value })
          }
        >
          <option value="">{t("最終実行年すべて")}</option>
          {scheduleLastRunYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行年で絞り込み")}
          value={scheduleFilters.excludeLastRunYear}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunYear: event.target.value })
          }
        >
          <option value="">{t("除外最終実行年なし")}</option>
          {scheduleLastRunYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの変更記録の有無で絞り込み")}
          value={scheduleFilters.editedPresence}
          onChange={(event) =>
            updateScheduleFilters({ editedPresence: event.target.value })
          }
        >
          <option value="">{t("変更記録の有無すべて")}</option>
          {(
            [
              ["with", true, t("変更記録あり")],
              ["without", false, t("変更記録なし")],
            ] as const
          ).map(([value, edited, label]) => {
            const count = scheduleEditedPresenceCounts.find(
              (entry) => entry.edited === edited,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの状態区分で絞り込み")}
          value={scheduleFilters.category}
          onChange={(event) =>
            updateScheduleFilters({ category: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {(
            [
              ["enabled-no-error", t("有効・エラーなし")],
              ["enabled-error", t("有効・エラーあり")],
              ["disabled-no-error", t("無効・エラーなし")],
              ["disabled-error", t("無効・エラーあり")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleCategoryCounts.find(
              (entry) => entry.category === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの除外状態区分で絞り込み")}
          value={scheduleFilters.excludeCategory}
          onChange={(event) =>
            updateScheduleFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {(
            [
              ["enabled-no-error", t("有効・エラーなし")],
              ["enabled-error", t("有効・エラーあり")],
              ["disabled-no-error", t("無効・エラーなし")],
              ["disabled-error", t("無効・エラーあり")],
            ] as const
          ).map(([value, label]) => {
            const count = scheduleCategoryCounts.find(
              (entry) => entry.category === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("スケジュールの登録年月で絞り込み")}
          value={scheduleFilters.createdMonth}
          onChange={(event) =>
            updateScheduleFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("登録年月すべて")}</option>
          {scheduleCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録年月で絞り込み")}
          value={scheduleFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外登録年月なし")}</option>
          {scheduleCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの更新年月で絞り込み")}
          value={scheduleFilters.updatedMonth}
          onChange={(event) =>
            updateScheduleFilters({ updatedMonth: event.target.value })
          }
        >
          <option value="">{t("更新年月すべて")}</option>
          {scheduleUpdatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新年月で絞り込み")}
          value={scheduleFilters.excludeUpdatedMonth}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外更新年月なし")}</option>
          {scheduleUpdatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行年月で絞り込み")}
          value={scheduleFilters.lastRunMonth}
          onChange={(event) =>
            updateScheduleFilters({ lastRunMonth: event.target.value })
          }
        >
          <option value="">{t("最終実行年月すべて")}</option>
          {scheduleLastRunMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行年月で絞り込み")}
          value={scheduleFilters.excludeLastRunMonth}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunMonth: event.target.value })
          }
        >
          <option value="">{t("除外最終実行年月なし")}</option>
          {scheduleLastRunMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの次回年月で絞り込み")}
          value={scheduleFilters.nextMonth}
          onChange={(event) =>
            updateScheduleFilters({ nextMonth: event.target.value })
          }
        >
          <option value="">{t("次回年月すべて")}</option>
          {scheduleNextMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外次回年月で絞り込み")}
          value={scheduleFilters.excludeNextMonth}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextMonth: event.target.value })
          }
        >
          <option value="">{t("除外次回年月なし")}</option>
          {scheduleNextMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの詳細状態区分で絞り込み")}
          value={scheduleFilters.stateCategory}
          onChange={(event) =>
            updateScheduleFilters({ stateCategory: event.target.value })
          }
        >
          <option value="">{t("詳細状態区分すべて")}</option>
          {(
            [
              ["enabled-no-error-run", t("有効／エラーなし／最終実行あり")],
              ["enabled-no-error-no-run", t("有効／エラーなし／最終実行なし")],
              ["enabled-error-run", t("有効／エラーあり／最終実行あり")],
              ["enabled-error-no-run", t("有効／エラーあり／最終実行なし")],
              ["disabled-no-error-run", t("無効／エラーなし／最終実行あり")],
              ["disabled-no-error-no-run", t("無効／エラーなし／最終実行なし")],
              ["disabled-error-run", t("無効／エラーあり／最終実行あり")],
              ["disabled-error-no-run", t("無効／エラーあり／最終実行なし")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = scheduleStateCategoryCounts.find(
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
          aria-label={t("スケジュールの除外詳細状態区分で絞り込み")}
          value={scheduleFilters.excludeStateCategory}
          onChange={(event) =>
            updateScheduleFilters({ excludeStateCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細状態区分なし")}</option>
          {(
            [
              ["enabled-no-error-run", t("有効／エラーなし／最終実行あり")],
              ["enabled-no-error-no-run", t("有効／エラーなし／最終実行なし")],
              ["enabled-error-run", t("有効／エラーあり／最終実行あり")],
              ["enabled-error-no-run", t("有効／エラーあり／最終実行なし")],
              ["disabled-no-error-run", t("無効／エラーなし／最終実行あり")],
              ["disabled-no-error-no-run", t("無効／エラーなし／最終実行なし")],
              ["disabled-error-run", t("無効／エラーあり／最終実行あり")],
              ["disabled-error-no-run", t("無効／エラーあり／最終実行なし")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = scheduleStateCategoryCounts.find(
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
          aria-label={t("スケジュールの登録曜日で絞り込み")}
          value={scheduleFilters.createdWeekday}
          onChange={(event) =>
            updateScheduleFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("登録曜日すべて")}</option>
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
            const count = scheduleCreatedWeekdayCounts.find(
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
          aria-label={t("スケジュールの除外登録曜日で絞り込み")}
          value={scheduleFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外登録曜日なし")}</option>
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
            const count = scheduleCreatedWeekdayCounts.find(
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
          aria-label={t("スケジュールの更新曜日で絞り込み")}
          value={scheduleFilters.updatedWeekday}
          onChange={(event) =>
            updateScheduleFilters({ updatedWeekday: event.target.value })
          }
        >
          <option value="">{t("更新曜日すべて")}</option>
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
            const count = scheduleUpdatedWeekdayCounts.find(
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
          aria-label={t("スケジュールの除外更新曜日で絞り込み")}
          value={scheduleFilters.excludeUpdatedWeekday}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外更新曜日なし")}</option>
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
            const count = scheduleUpdatedWeekdayCounts.find(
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
          aria-label={t("スケジュールの最終実行曜日で絞り込み")}
          value={scheduleFilters.lastRunWeekday}
          onChange={(event) =>
            updateScheduleFilters({ lastRunWeekday: event.target.value })
          }
        >
          <option value="">{t("最終実行曜日すべて")}</option>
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
            const count = scheduleLastRunWeekdayCounts.find(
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
          aria-label={t("スケジュールの除外最終実行曜日で絞り込み")}
          value={scheduleFilters.excludeLastRunWeekday}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunWeekday: event.target.value })
          }
        >
          <option value="">{t("除外最終実行曜日なし")}</option>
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
            const count = scheduleLastRunWeekdayCounts.find(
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
          aria-label={t("スケジュールの次回曜日で絞り込み")}
          value={scheduleFilters.nextWeekday}
          onChange={(event) =>
            updateScheduleFilters({ nextWeekday: event.target.value })
          }
        >
          <option value="">{t("次回曜日すべて")}</option>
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
            const count = scheduleNextWeekdayCounts.find(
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
          aria-label={t("スケジュールの除外次回曜日で絞り込み")}
          value={scheduleFilters.excludeNextWeekday}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextWeekday: event.target.value })
          }
        >
          <option value="">{t("除外次回曜日なし")}</option>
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
            const count = scheduleNextWeekdayCounts.find(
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
          aria-label={t("スケジュールの登録日で絞り込み")}
          value={scheduleFilters.createdDay}
          onChange={(event) =>
            updateScheduleFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("登録日すべて")}</option>
          {scheduleCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録日で絞り込み")}
          value={scheduleFilters.excludeCreatedDay}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外登録日なし")}</option>
          {scheduleCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの更新日で絞り込み")}
          value={scheduleFilters.updatedDay}
          onChange={(event) =>
            updateScheduleFilters({ updatedDay: event.target.value })
          }
        >
          <option value="">{t("更新日すべて")}</option>
          {scheduleUpdatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新日で絞り込み")}
          value={scheduleFilters.excludeUpdatedDay}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedDay: event.target.value })
          }
        >
          <option value="">{t("除外更新日なし")}</option>
          {scheduleUpdatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行日で絞り込み")}
          value={scheduleFilters.lastRunDay}
          onChange={(event) =>
            updateScheduleFilters({ lastRunDay: event.target.value })
          }
        >
          <option value="">{t("最終実行日すべて")}</option>
          {scheduleLastRunDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行日で絞り込み")}
          value={scheduleFilters.excludeLastRunDay}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunDay: event.target.value })
          }
        >
          <option value="">{t("除外最終実行日なし")}</option>
          {scheduleLastRunDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの次回日で絞り込み")}
          value={scheduleFilters.nextDay}
          onChange={(event) =>
            updateScheduleFilters({ nextDay: event.target.value })
          }
        >
          <option value="">{t("次回日すべて")}</option>
          {scheduleNextDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外次回日で絞り込み")}
          value={scheduleFilters.excludeNextDay}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextDay: event.target.value })
          }
        >
          <option value="">{t("除外次回日なし")}</option>
          {scheduleNextDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("スケジュールの最小合計文字数")}
          type="number"
          min="0"
          max="26000"
          placeholder={t("合計文字数 ≥")}
          value={scheduleFilters.minTotalLength}
          onChange={(event) =>
            updateScheduleFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最大合計文字数")}
          type="number"
          min="0"
          max="26000"
          placeholder={t("合計文字数 ≤")}
          value={scheduleFilters.maxTotalLength}
          onChange={(event) =>
            updateScheduleFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最小最長項目文字数")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("最長項目文字数 ≥")}
          value={scheduleFilters.minLongestLength}
          onChange={(event) =>
            updateScheduleFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最大最長項目文字数")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("最長項目文字数 ≤")}
          value={scheduleFilters.maxLongestLength}
          onChange={(event) =>
            updateScheduleFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最小レシピID文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("レシピID文字数 ≥")}
          value={scheduleFilters.minRecipeIdLength}
          onChange={(event) =>
            updateScheduleFilters({ minRecipeIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最大レシピID文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("レシピID文字数 ≤")}
          value={scheduleFilters.maxRecipeIdLength}
          onChange={(event) =>
            updateScheduleFilters({ maxRecipeIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの詳細区分で絞り込み")}
          value={scheduleFilters.detailCategory}
          onChange={(event) =>
            updateScheduleFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {(
            [
              ["enabled-no-error-run-edited", t("有効／エラーなし／最終実行あり／変更記録あり")],
              ["enabled-no-error-run-unedited", t("有効／エラーなし／最終実行あり／変更記録なし")],
              ["enabled-no-error-no-run-edited", t("有効／エラーなし／最終実行なし／変更記録あり")],
              ["enabled-no-error-no-run-unedited", t("有効／エラーなし／最終実行なし／変更記録なし")],
              ["enabled-error-run-edited", t("有効／エラーあり／最終実行あり／変更記録あり")],
              ["enabled-error-run-unedited", t("有効／エラーあり／最終実行あり／変更記録なし")],
              ["enabled-error-no-run-edited", t("有効／エラーあり／最終実行なし／変更記録あり")],
              ["enabled-error-no-run-unedited", t("有効／エラーあり／最終実行なし／変更記録なし")],
              ["disabled-no-error-run-edited", t("無効／エラーなし／最終実行あり／変更記録あり")],
              ["disabled-no-error-run-unedited", t("無効／エラーなし／最終実行あり／変更記録なし")],
              ["disabled-no-error-no-run-edited", t("無効／エラーなし／最終実行なし／変更記録あり")],
              ["disabled-no-error-no-run-unedited", t("無効／エラーなし／最終実行なし／変更記録なし")],
              ["disabled-error-run-edited", t("無効／エラーあり／最終実行あり／変更記録あり")],
              ["disabled-error-run-unedited", t("無効／エラーあり／最終実行あり／変更記録なし")],
              ["disabled-error-no-run-edited", t("無効／エラーあり／最終実行なし／変更記録あり")],
              ["disabled-error-no-run-unedited", t("無効／エラーあり／最終実行なし／変更記録なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = scheduleDetailCategoryCounts.find(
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
          aria-label={t("スケジュールの除外詳細区分で絞り込み")}
          value={scheduleFilters.excludeDetailCategory}
          onChange={(event) =>
            updateScheduleFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {(
            [
              ["enabled-no-error-run-edited", t("有効／エラーなし／最終実行あり／変更記録あり")],
              ["enabled-no-error-run-unedited", t("有効／エラーなし／最終実行あり／変更記録なし")],
              ["enabled-no-error-no-run-edited", t("有効／エラーなし／最終実行なし／変更記録あり")],
              ["enabled-no-error-no-run-unedited", t("有効／エラーなし／最終実行なし／変更記録なし")],
              ["enabled-error-run-edited", t("有効／エラーあり／最終実行あり／変更記録あり")],
              ["enabled-error-run-unedited", t("有効／エラーあり／最終実行あり／変更記録なし")],
              ["enabled-error-no-run-edited", t("有効／エラーあり／最終実行なし／変更記録あり")],
              ["enabled-error-no-run-unedited", t("有効／エラーあり／最終実行なし／変更記録なし")],
              ["disabled-no-error-run-edited", t("無効／エラーなし／最終実行あり／変更記録あり")],
              ["disabled-no-error-run-unedited", t("無効／エラーなし／最終実行あり／変更記録なし")],
              ["disabled-no-error-no-run-edited", t("無効／エラーなし／最終実行なし／変更記録あり")],
              ["disabled-no-error-no-run-unedited", t("無効／エラーなし／最終実行なし／変更記録なし")],
              ["disabled-error-run-edited", t("無効／エラーあり／最終実行あり／変更記録あり")],
              ["disabled-error-run-unedited", t("無効／エラーあり／最終実行あり／変更記録なし")],
              ["disabled-error-no-run-edited", t("無効／エラーあり／最終実行なし／変更記録あり")],
              ["disabled-error-no-run-unedited", t("無効／エラーあり／最終実行なし／変更記録なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = scheduleDetailCategoryCounts.find(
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
          aria-label={t("スケジュールの登録時で絞り込み")}
          value={scheduleFilters.createdHour}
          onChange={(event) =>
            updateScheduleFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("登録時すべて")}</option>
          {scheduleCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録時で絞り込み")}
          value={scheduleFilters.excludeCreatedHour}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外登録時なし")}</option>
          {scheduleCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの更新時で絞り込み")}
          value={scheduleFilters.updatedHour}
          onChange={(event) =>
            updateScheduleFilters({ updatedHour: event.target.value })
          }
        >
          <option value="">{t("更新時すべて")}</option>
          {scheduleUpdatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新時で絞り込み")}
          value={scheduleFilters.excludeUpdatedHour}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedHour: event.target.value })
          }
        >
          <option value="">{t("除外更新時なし")}</option>
          {scheduleUpdatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行時で絞り込み")}
          value={scheduleFilters.lastRunHour}
          onChange={(event) =>
            updateScheduleFilters({ lastRunHour: event.target.value })
          }
        >
          <option value="">{t("最終実行時すべて")}</option>
          {scheduleLastRunHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行時で絞り込み")}
          value={scheduleFilters.excludeLastRunHour}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunHour: event.target.value })
          }
        >
          <option value="">{t("除外最終実行時なし")}</option>
          {scheduleLastRunHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの次回時で絞り込み")}
          value={scheduleFilters.nextHour}
          onChange={(event) =>
            updateScheduleFilters({ nextHour: event.target.value })
          }
        >
          <option value="">{t("次回時すべて")}</option>
          {scheduleNextHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外次回時で絞り込み")}
          value={scheduleFilters.excludeNextHour}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextHour: event.target.value })
          }
        >
          <option value="">{t("除外次回時なし")}</option>
          {scheduleNextHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("スケジュールの最小合計（レシピID含む）文字数")}
          type="number"
          min="0"
          max="27000"
          placeholder={t("合計（ID含む）文字数 ≥")}
          value={scheduleFilters.minCombinedLength}
          onChange={(event) =>
            updateScheduleFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最大合計（レシピID含む）文字数")}
          type="number"
          min="0"
          max="27000"
          placeholder={t("合計（ID含む）文字数 ≤")}
          value={scheduleFilters.maxCombinedLength}
          onChange={(event) =>
            updateScheduleFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最小最短項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目文字数 ≥")}
          value={scheduleFilters.minShortestLength}
          onChange={(event) =>
            updateScheduleFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの最大最短項目文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目文字数 ≤")}
          value={scheduleFilters.maxShortestLength}
          onChange={(event) =>
            updateScheduleFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの拡張区分で絞り込み")}
          value={scheduleFilters.extendedCategory}
          onChange={(event) =>
            updateScheduleFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["enabled-no-error-run-edited-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
              ["enabled-no-error-run-edited-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
              ["enabled-no-error-run-unedited-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
              ["enabled-no-error-run-unedited-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
              ["enabled-no-error-no-run-edited-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
              ["enabled-no-error-no-run-edited-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
              ["enabled-no-error-no-run-unedited-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
              ["enabled-no-error-no-run-unedited-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
              ["enabled-error-run-edited-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
              ["enabled-error-run-edited-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
              ["enabled-error-run-unedited-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
              ["enabled-error-run-unedited-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
              ["enabled-error-no-run-edited-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
              ["enabled-error-no-run-edited-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
              ["enabled-error-no-run-unedited-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
              ["enabled-error-no-run-unedited-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
              ["disabled-no-error-run-edited-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
              ["disabled-no-error-run-edited-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
              ["disabled-no-error-run-unedited-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
              ["disabled-no-error-run-unedited-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
              ["disabled-no-error-no-run-edited-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
              ["disabled-no-error-no-run-edited-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
              ["disabled-no-error-no-run-unedited-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
              ["disabled-no-error-no-run-unedited-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
              ["disabled-error-run-edited-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
              ["disabled-error-run-edited-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
              ["disabled-error-run-unedited-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
              ["disabled-error-run-unedited-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
              ["disabled-error-no-run-edited-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
              ["disabled-error-no-run-edited-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
              ["disabled-error-no-run-unedited-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
              ["disabled-error-no-run-unedited-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = scheduleExtendedCategoryCounts.find(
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
          aria-label={t("スケジュールの除外拡張区分で絞り込み")}
          value={scheduleFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateScheduleFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["enabled-no-error-run-edited-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
              ["enabled-no-error-run-edited-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
              ["enabled-no-error-run-unedited-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
              ["enabled-no-error-run-unedited-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
              ["enabled-no-error-no-run-edited-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
              ["enabled-no-error-no-run-edited-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
              ["enabled-no-error-no-run-unedited-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
              ["enabled-no-error-no-run-unedited-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
              ["enabled-error-run-edited-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
              ["enabled-error-run-edited-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
              ["enabled-error-run-unedited-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
              ["enabled-error-run-unedited-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
              ["enabled-error-no-run-edited-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
              ["enabled-error-no-run-edited-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
              ["enabled-error-no-run-unedited-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
              ["enabled-error-no-run-unedited-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
              ["disabled-no-error-run-edited-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
              ["disabled-no-error-run-edited-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
              ["disabled-no-error-run-unedited-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
              ["disabled-no-error-run-unedited-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
              ["disabled-no-error-no-run-edited-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
              ["disabled-no-error-no-run-edited-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
              ["disabled-no-error-no-run-unedited-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
              ["disabled-no-error-no-run-unedited-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
              ["disabled-error-run-edited-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
              ["disabled-error-run-edited-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
              ["disabled-error-run-unedited-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
              ["disabled-error-run-unedited-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
              ["disabled-error-no-run-edited-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
              ["disabled-error-no-run-edited-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
              ["disabled-error-no-run-unedited-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
              ["disabled-error-no-run-unedited-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = scheduleExtendedCategoryCounts.find(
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
          aria-label={t("スケジュールの登録分で絞り込み")}
          value={scheduleFilters.createdMinute}
          onChange={(event) =>
            updateScheduleFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("登録分すべて")}</option>
          {scheduleCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録分で絞り込み")}
          value={scheduleFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外登録分なし")}</option>
          {scheduleCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの更新分で絞り込み")}
          value={scheduleFilters.updatedMinute}
          onChange={(event) =>
            updateScheduleFilters({ updatedMinute: event.target.value })
          }
        >
          <option value="">{t("更新分すべて")}</option>
          {scheduleUpdatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新分で絞り込み")}
          value={scheduleFilters.excludeUpdatedMinute}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外更新分なし")}</option>
          {scheduleUpdatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行分で絞り込み")}
          value={scheduleFilters.lastRunMinute}
          onChange={(event) =>
            updateScheduleFilters({ lastRunMinute: event.target.value })
          }
        >
          <option value="">{t("最終実行分すべて")}</option>
          {scheduleLastRunMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行分で絞り込み")}
          value={scheduleFilters.excludeLastRunMinute}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunMinute: event.target.value })
          }
        >
          <option value="">{t("除外最終実行分なし")}</option>
          {scheduleLastRunMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの次回分で絞り込み")}
          value={scheduleFilters.nextMinute}
          onChange={(event) =>
            updateScheduleFilters({ nextMinute: event.target.value })
          }
        >
          <option value="">{t("次回分すべて")}</option>
          {scheduleNextMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外次回分で絞り込み")}
          value={scheduleFilters.excludeNextMinute}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextMinute: event.target.value })
          }
        >
          <option value="">{t("除外次回分なし")}</option>
          {scheduleNextMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("スケジュールの文字数差の最小値")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("文字数差の最小値")}
          value={scheduleFilters.minLengthSpread}
          onChange={(event) =>
            updateScheduleFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの文字数差の最大値")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("文字数差の最大値")}
          value={scheduleFilters.maxLengthSpread}
          onChange={(event) =>
            updateScheduleFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの全区分で絞り込み")}
          value={scheduleFilters.fullCategory}
          onChange={(event) =>
            updateScheduleFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {(
            [
              ["enabled-no-error-run-edited-spaced-name-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-run-edited-spaced-name-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-run-edited-compact-name-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-run-edited-compact-name-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-run-unedited-spaced-name-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-run-unedited-spaced-name-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-run-unedited-compact-name-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-run-unedited-compact-name-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-no-run-edited-spaced-name-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-no-run-edited-spaced-name-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-no-run-edited-compact-name-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-no-run-edited-compact-name-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-no-run-unedited-spaced-name-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-no-run-unedited-spaced-name-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-no-run-unedited-compact-name-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-no-run-unedited-compact-name-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-error-run-edited-spaced-name-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-error-run-edited-spaced-name-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-error-run-edited-compact-name-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-error-run-edited-compact-name-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-error-run-unedited-spaced-name-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-error-run-unedited-spaced-name-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-error-run-unedited-compact-name-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-error-run-unedited-compact-name-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-error-no-run-edited-spaced-name-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-error-no-run-edited-spaced-name-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-error-no-run-edited-compact-name-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-error-no-run-edited-compact-name-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-error-no-run-unedited-spaced-name-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-error-no-run-unedited-spaced-name-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-error-no-run-unedited-compact-name-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-error-no-run-unedited-compact-name-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-run-edited-spaced-name-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-run-edited-spaced-name-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-run-edited-compact-name-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-run-edited-compact-name-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-run-unedited-spaced-name-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-run-unedited-spaced-name-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-run-unedited-compact-name-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-run-unedited-compact-name-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-no-run-edited-spaced-name-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-no-run-edited-spaced-name-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-no-run-edited-compact-name-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-no-run-edited-compact-name-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-no-run-unedited-spaced-name-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-no-run-unedited-spaced-name-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-no-run-unedited-compact-name-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-no-run-unedited-compact-name-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-error-run-edited-spaced-name-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-error-run-edited-spaced-name-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-error-run-edited-compact-name-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-error-run-edited-compact-name-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-error-run-unedited-spaced-name-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-error-run-unedited-spaced-name-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-error-run-unedited-compact-name-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-error-run-unedited-compact-name-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-error-no-run-edited-spaced-name-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-error-no-run-edited-spaced-name-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-error-no-run-edited-compact-name-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-error-no-run-edited-compact-name-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-error-no-run-unedited-spaced-name-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-error-no-run-unedited-spaced-name-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-error-no-run-unedited-compact-name-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-error-no-run-unedited-compact-name-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = scheduleFullCategoryCounts.find(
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
          aria-label={t("スケジュールの除外全区分で絞り込み")}
          value={scheduleFilters.excludeFullCategory}
          onChange={(event) =>
            updateScheduleFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {(
            [
              ["enabled-no-error-run-edited-spaced-name-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-run-edited-spaced-name-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-run-edited-compact-name-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-run-edited-compact-name-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-run-unedited-spaced-name-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-run-unedited-spaced-name-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-run-unedited-compact-name-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-run-unedited-compact-name-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-no-run-edited-spaced-name-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-no-run-edited-spaced-name-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-no-run-edited-compact-name-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-no-run-edited-compact-name-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-no-error-no-run-unedited-spaced-name-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-no-error-no-run-unedited-spaced-name-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-no-error-no-run-unedited-compact-name-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-no-error-no-run-unedited-compact-name-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-error-run-edited-spaced-name-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-error-run-edited-spaced-name-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-error-run-edited-compact-name-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-error-run-edited-compact-name-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-error-run-unedited-spaced-name-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-error-run-unedited-spaced-name-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-error-run-unedited-compact-name-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-error-run-unedited-compact-name-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["enabled-error-no-run-edited-spaced-name-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["enabled-error-no-run-edited-spaced-name-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["enabled-error-no-run-edited-compact-name-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["enabled-error-no-run-edited-compact-name-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["enabled-error-no-run-unedited-spaced-name-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["enabled-error-no-run-unedited-spaced-name-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["enabled-error-no-run-unedited-compact-name-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["enabled-error-no-run-unedited-compact-name-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-run-edited-spaced-name-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-run-edited-spaced-name-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-run-edited-compact-name-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-run-edited-compact-name-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-run-unedited-spaced-name-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-run-unedited-spaced-name-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-run-unedited-compact-name-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-run-unedited-compact-name-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-no-run-edited-spaced-name-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-no-run-edited-spaced-name-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-no-run-edited-compact-name-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-no-run-edited-compact-name-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-no-error-no-run-unedited-spaced-name-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-no-error-no-run-unedited-spaced-name-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-no-error-no-run-unedited-compact-name-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-no-error-no-run-unedited-compact-name-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-error-run-edited-spaced-name-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-error-run-edited-spaced-name-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-error-run-edited-compact-name-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-error-run-edited-compact-name-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-error-run-unedited-spaced-name-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-error-run-unedited-spaced-name-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-error-run-unedited-compact-name-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-error-run-unedited-compact-name-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし／名前の空白なし")],
              ["disabled-error-no-run-edited-spaced-name-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり")],
              ["disabled-error-no-run-edited-spaced-name-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり／名前の空白なし")],
              ["disabled-error-no-run-edited-compact-name-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白あり")],
              ["disabled-error-no-run-edited-compact-name-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし／名前の空白なし")],
              ["disabled-error-no-run-unedited-spaced-name-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白あり")],
              ["disabled-error-no-run-unedited-spaced-name-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり／名前の空白なし")],
              ["disabled-error-no-run-unedited-compact-name-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白あり")],
              ["disabled-error-no-run-unedited-compact-name-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし／名前の空白なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = scheduleFullCategoryCounts.find(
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
          aria-label={t("スケジュールの登録秒で絞り込み")}
          value={scheduleFilters.createdSecond}
          onChange={(event) =>
            updateScheduleFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("登録秒すべて")}</option>
          {scheduleCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外登録秒で絞り込み")}
          value={scheduleFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateScheduleFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外登録秒なし")}</option>
          {scheduleCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの更新秒で絞り込み")}
          value={scheduleFilters.updatedSecond}
          onChange={(event) =>
            updateScheduleFilters({ updatedSecond: event.target.value })
          }
        >
          <option value="">{t("更新秒すべて")}</option>
          {scheduleUpdatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外更新秒で絞り込み")}
          value={scheduleFilters.excludeUpdatedSecond}
          onChange={(event) =>
            updateScheduleFilters({ excludeUpdatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外更新秒なし")}</option>
          {scheduleUpdatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの最終実行秒で絞り込み")}
          value={scheduleFilters.lastRunSecond}
          onChange={(event) =>
            updateScheduleFilters({ lastRunSecond: event.target.value })
          }
        >
          <option value="">{t("最終実行秒すべて")}</option>
          {scheduleLastRunSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外最終実行秒で絞り込み")}
          value={scheduleFilters.excludeLastRunSecond}
          onChange={(event) =>
            updateScheduleFilters({ excludeLastRunSecond: event.target.value })
          }
        >
          <option value="">{t("除外最終実行秒なし")}</option>
          {scheduleLastRunSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの次回秒で絞り込み")}
          value={scheduleFilters.nextSecond}
          onChange={(event) =>
            updateScheduleFilters({ nextSecond: event.target.value })
          }
        >
          <option value="">{t("次回秒すべて")}</option>
          {scheduleNextSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("スケジュールの除外次回秒で絞り込み")}
          value={scheduleFilters.excludeNextSecond}
          onChange={(event) =>
            updateScheduleFilters({ excludeNextSecond: event.target.value })
          }
        >
          <option value="">{t("除外次回秒なし")}</option>
          {scheduleNextSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("スケジュールの中央値項目の最小文字数")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("中央値項目文字数 ≥")}
          value={scheduleFilters.minMedianLength}
          onChange={(event) =>
            updateScheduleFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの中央値項目の最大文字数")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("中央値項目文字数 ≤")}
          value={scheduleFilters.maxMedianLength}
          onChange={(event) =>
            updateScheduleFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの入力の単語数の最小値")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("入力の単語数 ≥")}
          value={scheduleFilters.minMessageWords}
          onChange={(event) =>
            updateScheduleFilters({ minMessageWords: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールの入力の単語数の最大値")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("入力の単語数 ≤")}
          value={scheduleFilters.maxMessageWords}
          onChange={(event) =>
            updateScheduleFilters({ maxMessageWords: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの並び順")}
          value={scheduleFilters.sort}
          onChange={(event) =>
            updateScheduleFilters({ sort: event.target.value })
          }
        >
          <option value="registered">{t("スケジュール登録順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="interval-asc">{t("間隔の短い順")}</option>
          <option value="interval-desc">{t("間隔の長い順")}</option>
          <option value="next-asc">{t("次回の近い順")}</option>
          <option value="next-desc">{t("次回の遠い順")}</option>
          <option value="last-run-desc">{t("最終実行の新しい順")}</option>
          <option value="last-run-asc">{t("最終実行の古い順")}</option>
          <option value="created-desc">{t("登録の新しい順")}</option>
          <option value="created-asc">{t("登録の古い順")}</option>
          <option value="enabled">{t("有効なもの優先")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="updated-desc">{t("更新の新しい順")}</option>
          <option value="updated-asc">{t("更新の古い順")}</option>
          <option value="message-asc">{t("入力の昇順")}</option>
          <option value="message-desc">{t("入力の降順")}</option>
          <option value="disabled">{t("無効なもの優先")}</option>
          <option value="overdue-first">{t("期限切れ優先")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="message-length-asc">{t("入力の短い順")}</option>
          <option value="message-length-desc">{t("入力の長い順")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="error-length-asc">{t("エラーの短い順")}</option>
          <option value="error-length-desc">{t("エラーの長い順")}</option>
          <option value="edited-first">{t("変更記録あり優先")}</option>
          <option value="unedited-first">{t("変更記録なし優先")}</option>
          <option value="category">{t("状態区分順")}</option>
          <option value="category-desc">{t("状態区分逆順")}</option>
          <option value="created-month-asc">{t("登録年月の古い順")}</option>
          <option value="created-month-desc">{t("登録年月の新しい順")}</option>
          <option value="updated-month-asc">{t("更新年月の古い順")}</option>
          <option value="updated-month-desc">{t("更新年月の新しい順")}</option>
          <option value="last-run-month-asc">
            {t("最終実行年月の古い順")}
          </option>
          <option value="last-run-month-desc">
            {t("最終実行年月の新しい順")}
          </option>
          <option value="next-month-asc">{t("次回年月の古い順")}</option>
          <option value="next-month-desc">{t("次回年月の新しい順")}</option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="state-category">{t("詳細状態区分順")}</option>
          <option value="state-category-desc">{t("詳細状態区分逆順")}</option>
          <option value="created-weekday-asc">{t("登録曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("登録曜日の遅い順")}</option>
          <option value="updated-weekday-asc">{t("更新曜日の早い順")}</option>
          <option value="updated-weekday-desc">{t("更新曜日の遅い順")}</option>
          <option value="last-run-weekday-asc">{t("最終実行曜日の早い順")}</option>
          <option value="last-run-weekday-desc">{t("最終実行曜日の遅い順")}</option>
          <option value="next-weekday-asc">{t("次回曜日の早い順")}</option>
          <option value="next-weekday-desc">{t("次回曜日の遅い順")}</option>
          <option value="created-day-asc">{t("登録日の早い順")}</option>
          <option value="created-day-desc">{t("登録日の遅い順")}</option>
          <option value="updated-day-asc">{t("更新日の早い順")}</option>
          <option value="updated-day-desc">{t("更新日の遅い順")}</option>
          <option value="last-run-day-asc">{t("最終実行日の早い順")}</option>
          <option value="last-run-day-desc">{t("最終実行日の遅い順")}</option>
          <option value="next-day-asc">{t("次回日の早い順")}</option>
          <option value="next-day-desc">{t("次回日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="recipe-id-length-asc">{t("レシピIDの短い順")}</option>
          <option value="recipe-id-length-desc">{t("レシピIDの長い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("登録時の早い順")}</option>
          <option value="created-hour-desc">{t("登録時の遅い順")}</option>
          <option value="updated-hour-asc">{t("更新時の早い順")}</option>
          <option value="updated-hour-desc">{t("更新時の遅い順")}</option>
          <option value="last-run-hour-asc">{t("最終実行時の早い順")}</option>
          <option value="last-run-hour-desc">{t("最終実行時の遅い順")}</option>
          <option value="next-hour-asc">{t("次回時の早い順")}</option>
          <option value="next-hour-desc">{t("次回時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("登録分の早い順")}</option>
          <option value="created-minute-desc">{t("登録分の遅い順")}</option>
          <option value="updated-minute-asc">{t("更新分の早い順")}</option>
          <option value="updated-minute-desc">{t("更新分の遅い順")}</option>
          <option value="last-run-minute-asc">{t("最終実行分の早い順")}</option>
          <option value="last-run-minute-desc">{t("最終実行分の遅い順")}</option>
          <option value="next-minute-asc">{t("次回分の早い順")}</option>
          <option value="next-minute-desc">{t("次回分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-second-asc">{t("登録秒の早い順")}</option>
          <option value="created-second-desc">{t("登録秒の遅い順")}</option>
          <option value="updated-second-asc">{t("更新秒の早い順")}</option>
          <option value="updated-second-desc">{t("更新秒の遅い順")}</option>
          <option value="last-run-second-asc">{t("最終実行秒の早い順")}</option>
          <option value="last-run-second-desc">{t("最終実行秒の遅い順")}</option>
          <option value="next-second-asc">{t("次回秒の早い順")}</option>
          <option value="next-second-desc">{t("次回秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="message-words-asc">{t("入力の単語数の少ない順")}</option>
          <option value="message-words-desc">{t("入力の単語数の多い順")}</option>
        </select>
        <input
          aria-label={t("間隔の下限（分）")}
          type="number"
          min="1"
          max="10080"
          placeholder={t("間隔 ≥ 分")}
          value={scheduleFilters.minInterval}
          onChange={(event) =>
            updateScheduleFilters({ minInterval: event.target.value })
          }
        />
        <input
          aria-label={t("間隔の上限（分）")}
          type="number"
          min="1"
          max="10080"
          placeholder={t("間隔 ≤ 分")}
          value={scheduleFilters.maxInterval}
          onChange={(event) =>
            updateScheduleFilters({ maxInterval: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュール名の文字数下限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前 ≥ 文字")}
          value={scheduleFilters.minNameLength}
          onChange={(event) =>
            updateScheduleFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュール名の文字数上限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前 ≤ 文字")}
          value={scheduleFilters.maxNameLength}
          onChange={(event) =>
            updateScheduleFilters({ maxNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュール入力の文字数下限")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("入力 ≥ 文字")}
          value={scheduleFilters.minMessageLength}
          onChange={(event) =>
            updateScheduleFilters({ minMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュール入力の文字数上限")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("入力 ≤ 文字")}
          value={scheduleFilters.maxMessageLength}
          onChange={(event) =>
            updateScheduleFilters({ maxMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールエラーの文字数下限")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("エラー ≥ 文字")}
          value={scheduleFilters.minErrorLength}
          onChange={(event) =>
            updateScheduleFilters({ minErrorLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールエラーの文字数上限")}
          type="number"
          min="0"
          max="12000"
          placeholder={t("エラー ≤ 文字")}
          value={scheduleFilters.maxErrorLength}
          onChange={(event) =>
            updateScheduleFilters({ maxErrorLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールIDの文字数下限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ID ≥ 文字")}
          value={scheduleFilters.minIdLength}
          onChange={(event) =>
            updateScheduleFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュールIDの文字数上限")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ID ≤ 文字")}
          value={scheduleFilters.maxIdLength}
          onChange={(event) =>
            updateScheduleFilters({ maxIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("スケジュールの次回期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateScheduleFilters(
              scheduleListPeriodRange(
                event.target.value as ScheduleListPeriod,
              ),
            );
          }}
        >
          <option value="">{t("次回期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="next7">{t("今後7日")}</option>
          <option value="next30">{t("今後30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("スケジュール次回開始日")}
          type="date"
          value={scheduleFilters.from}
          onChange={(event) =>
            updateScheduleFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("スケジュール次回終了日")}
          type="date"
          value={scheduleFilters.to}
          onChange={(event) =>
            updateScheduleFilters({ to: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          disabled={!scheduleRecipeId}
          onClick={() => void refreshSchedules()}
        >
          {t("取得")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeScheduleListFilterCount(scheduleFilters) === 0}
          onClick={() => setScheduleFilters(emptyScheduleListFilters)}
        >
          {t("条件をクリア")}
          {activeScheduleListFilterCount(scheduleFilters) > 0
            ? ` (${activeScheduleListFilterCount(scheduleFilters)})`
            : ""}
        </button>
      </div>
      {scheduleListFilterError(scheduleFilters) && (
        <p className="empty-state" role="alert">
          {scheduleListFilterError(scheduleFilters) === "interval"
            ? t("間隔の下限は上限以下にしてください。")
            : scheduleListFilterError(scheduleFilters) === "status"
              ? t("最終結果と除外最終結果は別のものにしてください。")
              : scheduleListFilterError(scheduleFilters) === "due"
                ? t("期限状態は有効なスケジュールだけが対象です。")
                : scheduleListFilterError(scheduleFilters) === "band"
                  ? t("間隔帯と除外間隔帯は別のものにしてください。")
                  : scheduleListFilterError(scheduleFilters) === "year"
                    ? t("登録年と除外登録年は別のものにしてください。")
                    : scheduleListFilterError(scheduleFilters) ===
                        "nameLength"
                      ? t("名前の文字数下限は上限以下にしてください。")
                      : scheduleListFilterError(scheduleFilters) ===
                          "messageLength"
                        ? t("入力の文字数下限は上限以下にしてください。")
                        : scheduleListFilterError(scheduleFilters) === "run"
                          ? t("最終実行なしと最終結果は両立しません。")
                          : scheduleListFilterError(scheduleFilters) ===
                              "lifecycle"
                            ? t("複合区分と有効状態・期限状態の条件を見直してください。")
                            : scheduleListFilterError(scheduleFilters) ===
                                "updatedYear"
                              ? t("更新年と除外更新年は別のものにしてください。")
                              : scheduleListFilterError(scheduleFilters) ===
                                  "lastRunYear"
                                ? t("最終実行年と除外最終実行年・最終実行の有無の条件を見直してください。")
                                : scheduleListFilterError(
                                      scheduleFilters,
                                    ) === "errorLength"
                                  ? t("エラーの文字数範囲とエラーの有無の条件を見直してください。")
                                  : scheduleListFilterError(
                                        scheduleFilters,
                                      ) === "category"
                                    ? t("状態区分と有効状態・エラー・複合区分の条件を見直してください。")
                                    : scheduleListFilterError(
                                          scheduleFilters,
                                        ) === "createdMonth"
                                      ? t("登録年月と除外登録年月・登録年の条件を見直してください。")
                                      : scheduleListFilterError(
                                            scheduleFilters,
                                          ) === "updatedMonth"
                                        ? t("更新年月と除外更新年月・更新年の条件を見直してください。")
                                        : scheduleListFilterError(
                                              scheduleFilters,
                                            ) === "lastRunMonth"
                                          ? t("最終実行年月と除外最終実行年月・最終実行年・最終実行の有無の条件を見直してください。")
                                          : scheduleListFilterError(
                                                scheduleFilters,
                                              ) === "nextMonth"
                                            ? t("次回年月と除外次回年月は別のものにしてください。")
                                            : scheduleListFilterError(
                                                  scheduleFilters,
                                                ) === "idLength"
                                              ? t("IDの文字数下限は上限以下にしてください。")
                                              : scheduleListFilterError(
                                                    scheduleFilters,
                                                  ) === "state-category"
                                                ? t("詳細状態区分と他の条件が矛盾しています。")
                                                : scheduleListFilterError(
                                                      scheduleFilters,
                                                    ) === "weekday"
                                                  ? t("曜日と除外曜日・最終実行の有無の条件を見直してください。")
                                                  : scheduleListFilterError(
                                                        scheduleFilters,
                                                      ) === "day"
                                                    ? t("日と除外日・年月・最終実行の有無の条件を見直してください。")
                                                    : scheduleListFilterError(
                                                          scheduleFilters,
                                                        ) === "totalLength"
                                                      ? t("合計文字数の範囲と個別の文字数範囲を見直してください。")
                                                      : scheduleListFilterError(
                                                            scheduleFilters,
                                                          ) ===
                                                          "longestLength"
                                                        ? t("最長項目文字数の範囲と個別の文字数範囲を見直してください。")
                                                        : scheduleListFilterError(
                                                              scheduleFilters,
                                                            ) ===
                                                            "recipeIdLength"
                                                          ? t("レシピIDの文字数下限は上限以下にしてください。")
                                                          : scheduleListFilterError(
                                                                scheduleFilters,
                                                              ) ===
                                                              "detail-category"
                                                            ? t("詳細区分と他の条件が矛盾しています。")
                                                            : scheduleListFilterError(
                                                                  scheduleFilters,
                                                                ) === "hour"
                                                              ? t("時と除外時・最終実行の有無の条件を見直してください。")
                                                              : scheduleListFilterError(
                                                                    scheduleFilters,
                                                                  ) ===
                                                                  "combinedLength"
                                                                ? t("合計（ID含む）文字数の範囲と個別の文字数範囲を見直してください。")
                                                                : scheduleListFilterError(
                                                                      scheduleFilters,
                                                                    ) ===
                                                                    "shortestLength"
                                                                  ? t("最短項目文字数の範囲と個別の文字数範囲を見直してください。")
                                                                  : scheduleListFilterError(
                                                                      scheduleFilters,
                                                                    ) ===
                                                                    "extended-category"
                                                                    ? t("拡張区分と他の条件が矛盾しています。")
                                                                    : scheduleListFilterError(
                                                                        scheduleFilters,
                                                                      ) ===
                                                                      "created-minute"
                                                                      ? t("登録分と除外登録分は違うものにしてください。")
                                                                      : scheduleListFilterError(
                                                                          scheduleFilters,
                                                                        ) ===
                                                                        "updated-minute"
                                                                        ? t("更新分と除外更新分は違うものにしてください。")
                                                                        : scheduleListFilterError(
                                                                            scheduleFilters,
                                                                          ) ===
                                                                          "last-run-minute"
                                                                          ? t("最終実行分と除外最終実行分・最終実行の有無の条件を見直してください。")
                                                                          : scheduleListFilterError(
                                                                              scheduleFilters,
                                                                            ) ===
                                                                            "next-minute"
                                                                            ? t("次回分と除外次回分は違うものにしてください。")
                                                                            : scheduleListFilterError(
                                                                                scheduleFilters,
                                                                              ) ===
                                                                              "length-spread"
                                                                              ? t("文字数差の範囲と個別の文字数範囲を確認してください。")
                                                                              : scheduleListFilterError(
                                                                                    scheduleFilters,
                                                                                  ) ===
                                                                                  "full-category"
                                                                                ? t("全区分と他の条件が矛盾しています。")
                                                                                : scheduleListFilterError(
                                                                                      scheduleFilters,
                                                                                    ) ===
                                                                                    "created-second"
                                                                                  ? t("登録秒と除外登録秒は違うものにしてください。")
                                                                                  : scheduleListFilterError(
                                                                                        scheduleFilters,
                                                                                      ) ===
                                                                                      "updated-second"
                                                                                    ? t("更新秒と除外更新秒は違うものにしてください。")
                                                                                    : scheduleListFilterError(
                                                                                          scheduleFilters,
                                                                                        ) ===
                                                                                        "last-run-second"
                                                                                      ? t("最終実行秒と除外最終実行秒・最終実行の有無の条件を見直してください。")
                                                                                      : scheduleListFilterError(
                                                                                            scheduleFilters,
                                                                                          ) ===
                                                                                          "next-second"
                                                                                        ? t("次回秒と除外次回秒は違うものにしてください。")
                                                                                        : scheduleListFilterError(
                                                                                              scheduleFilters,
                                                                                            ) ===
                                                                                            "median-length"
                                                                                          ? t("中央値項目文字数の範囲と個別の文字数範囲を見直してください。")
                                                                                          : scheduleListFilterError(
                                                                                                scheduleFilters,
                                                                                              ) ===
                                                                                              "message-words"
                                                                                            ? t("入力の単語数の範囲と入力文字数・入力の空白の条件を確認してください。")
                                                                                            : t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {scheduleListStatus && (
        <p className="marketplace-status" role="status">
          {scheduleListStatus}
        </p>
      )}
      {scheduleRecipeId &&
      schedulesLoaded &&
      !schedulesLoadFailed &&
      schedules.length === 0 ? (
        <p className="empty-state">
          {activeScheduleListFilterCount(scheduleFilters) > 0
            ? t("条件に合うスケジュールはありません。")
            : t("このレシピのスケジュールはまだありません。")}
        </p>
      ) : schedules.length > 0 ? (
        <>
          <div className="saved-grid">
            {schedules.slice(0, scheduleVisible).map((schedule) => (
              <article key={schedule.id} className="trigger-card">
                <b>
                  {schedule.name}
                  {schedule.enabled ? "" : t("（無効）")}
                </b>
                <small>
                  {t("{minutes} 分ごと · 次回 {date}", {
                    minutes: schedule.intervalMinutes,
                    date: new Date(schedule.nextRunAt).toLocaleString(
                      dateLocale,
                    ),
                  })}
                  {schedule.lastRunAt
                    ? t(" · 最終実行 {date}", {
                        date: new Date(schedule.lastRunAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {schedule.lastStatus
                    ? ` · ${schedule.lastStatus === "success" ? t("成功") : schedule.lastStatus === "failed" ? t("失敗") : t("見送り")}`
                    : ""}
                </small>
                <span>{schedule.message}</span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => toggleSchedule(schedule)}
                >
                  {schedule.enabled ? t("無効化") : t("有効化")}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => deleteSchedule(schedule.id)}
                >
                  {t("削除")}
                </button>
              </article>
            ))}
          </div>
          {scheduleVisible < scheduleTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={scheduleLoadingMore}
                onClick={() => void showMoreSchedules()}
              >
                {scheduleLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
