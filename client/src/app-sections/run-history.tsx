// 🖥️ 画面パネル（実行履歴）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeRunHistoryFilterCount,
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryPeriodRange,
} from "../run-history";
import type { RunHistoryPeriod } from "../run-history";
import type { AppView } from "../app-view";

export function RunHistorySection({ view }: { view: AppView }) {
  const {
    allRecipes,
    dateLocale,
    historyParams,
    loadRun,
    runCompleteCategoryOptions,
    runCountLabel,
    runExtendedCategoryOptions,
    runFilters,
    runFullCategoryOptions,
    runHistory,
    runHistoryCounts,
    runHistoryLoadingMore,
    runHistoryTotal,
    runHistoryTotalAll,
    runHistoryVisible,
    runRetention,
    runStats,
    setRunFilters,
    showMoreRunHistory,
    t,
    updateRunFilters,
  } = view;
  return (
    <section className="history-panel" aria-labelledby="run-history-title">
      <div className="section-title">
        <h2 id="run-history-title">RUN HISTORY</h2>
        <b>
          {Math.min(runHistoryVisible, runHistory.length)} / {runHistoryTotal}{" "}
          / {runHistoryTotalAll} recent runs
        </b>
      </div>
      <div className="history-tools">
        <input
          id="history-search"
          type="search"
          autoComplete="off"
          aria-label={t("履歴検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={runFilters.query}
          onChange={(event) => updateRunFilters({ query: event.target.value })}
        />
        <select
          aria-label={t("実行履歴の検索対象")}
          value={runFilters.match}
          onChange={(event) => updateRunFilters({ match: event.target.value })}
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="id">ID</option>
          <option value="message">{t("入力")}</option>
          <option value="recipe">{t("レシピ")}</option>
          <option value="output">{t("出力")}</option>
          <option value="error">{t("エラー")}</option>
          <option value="actor">{t("実行者")}</option>
          <option value="module">{t("使用モジュール")}</option>
        </select>
        <select
          aria-label={t("レシピで絞り込み")}
          value={runFilters.recipeId}
          onChange={(event) =>
            updateRunFilters({ recipeId: event.target.value })
          }
        >
          <option value="">{t("レシピすべて")}</option>
          {runFilters.recipeId &&
            !allRecipes.some((recipe) => recipe.id === runFilters.recipeId) && (
              <option value={runFilters.recipeId}>{runFilters.recipeId}</option>
            )}
          {allRecipes.map((recipe) => {
            const count = runHistoryCounts?.recipes.find(
              (entry) => entry.recipeId === recipe.id,
            )?.count;
            return (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name} ({recipe.id})
                {count === undefined ? "" : ` (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("実行履歴の除外レシピで絞り込み")}
          value={runFilters.excludeRecipeId}
          onChange={(event) =>
            updateRunFilters({ excludeRecipeId: event.target.value })
          }
        >
          <option value="">{t("除外レシピなし")}</option>
          {runFilters.excludeRecipeId &&
            !allRecipes.some(
              (recipe) => recipe.id === runFilters.excludeRecipeId,
            ) && (
              <option value={runFilters.excludeRecipeId}>
                {runFilters.excludeRecipeId}
              </option>
            )}
          {allRecipes.map((recipe) => {
            const count = runHistoryCounts?.recipes.find(
              (entry) => entry.recipeId === recipe.id,
            )?.count;
            return (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name} ({recipe.id})
                {count === undefined ? "" : ` (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("成否")}
          value={runFilters.status}
          onChange={(event) => updateRunFilters({ status: event.target.value })}
        >
          <option value="">{t("成否すべて")}</option>
          <option value="success">
            {runCountLabel(t("成功"), runHistoryCounts?.statuses, 0)}
          </option>
          <option value="failed">
            {runCountLabel(t("失敗"), runHistoryCounts?.statuses, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外成否で絞り込み")}
          value={runFilters.excludeStatus}
          onChange={(event) =>
            updateRunFilters({ excludeStatus: event.target.value })
          }
        >
          <option value="">{t("除外成否なし")}</option>
          <option value="success">
            {runCountLabel(t("成功"), runHistoryCounts?.statuses, 0)}
          </option>
          <option value="failed">
            {runCountLabel(t("失敗"), runHistoryCounts?.statuses, 1)}
          </option>
        </select>
        <select
          aria-label={t("モード")}
          value={runFilters.mode}
          onChange={(event) => updateRunFilters({ mode: event.target.value })}
        >
          <option value="">{t("モードすべて")}</option>
          <option value="demo">
            {runCountLabel(t("デモ"), runHistoryCounts?.modes, 0)}
          </option>
          <option value="llm">
            {runCountLabel("LLM", runHistoryCounts?.modes, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外モードで絞り込み")}
          value={runFilters.excludeMode}
          onChange={(event) =>
            updateRunFilters({ excludeMode: event.target.value })
          }
        >
          <option value="">{t("除外モードなし")}</option>
          <option value="demo">
            {runCountLabel(t("デモ"), runHistoryCounts?.modes, 0)}
          </option>
          <option value="llm">
            {runCountLabel("LLM", runHistoryCounts?.modes, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行者の種別")}
          value={runFilters.actorKind}
          onChange={(event) =>
            updateRunFilters({ actorKind: event.target.value })
          }
        >
          <option value="">{t("実行者すべて")}</option>
          <option value="member">
            {runCountLabel(t("メンバー"), runHistoryCounts?.actorKinds, 0)}
          </option>
          <option value="api_key">
            {runCountLabel(t("APIキー"), runHistoryCounts?.actorKinds, 1)}
          </option>
          <option value="webhook">
            {runCountLabel("Webhook", runHistoryCounts?.actorKinds, 2)}
          </option>
          <option value="schedule">
            {runCountLabel(t("定期実行"), runHistoryCounts?.actorKinds, 3)}
          </option>
          <option value="anonymous">
            {runCountLabel(t("未ログイン"), runHistoryCounts?.actorKinds, 4)}
          </option>
          <option value="unknown">
            {runCountLabel(t("不明（旧履歴）"), runHistoryCounts?.actorKinds, 5)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外実行者で絞り込み")}
          value={runFilters.excludeActorKind}
          onChange={(event) =>
            updateRunFilters({ excludeActorKind: event.target.value })
          }
        >
          <option value="">{t("除外実行者なし")}</option>
          <option value="member">
            {runCountLabel(t("メンバー"), runHistoryCounts?.actorKinds, 0)}
          </option>
          <option value="api_key">
            {runCountLabel(t("APIキー"), runHistoryCounts?.actorKinds, 1)}
          </option>
          <option value="webhook">
            {runCountLabel("Webhook", runHistoryCounts?.actorKinds, 2)}
          </option>
          <option value="schedule">
            {runCountLabel(t("定期実行"), runHistoryCounts?.actorKinds, 3)}
          </option>
          <option value="anonymous">
            {runCountLabel(t("未ログイン"), runHistoryCounts?.actorKinds, 4)}
          </option>
          <option value="unknown">
            {runCountLabel(t("不明（旧履歴）"), runHistoryCounts?.actorKinds, 5)}
          </option>
        </select>
        <input
          aria-label={t("実行者検索")}
          placeholder={t("実行者名・接頭辞…")}
          value={runFilters.actor}
          onChange={(event) => updateRunFilters({ actor: event.target.value })}
        />
        <select
          aria-label={t("起動経路")}
          value={runFilters.source}
          onChange={(event) => updateRunFilters({ source: event.target.value })}
        >
          <option value="">{t("経路すべて")}</option>
          <option value="direct">
            {runCountLabel(t("通常実行"), runHistoryCounts?.sources, 0)}
          </option>
          <option value="webhook">
            {runCountLabel("Webhook", runHistoryCounts?.sources, 1)}
          </option>
          <option value="schedule">
            {runCountLabel(t("定期実行"), runHistoryCounts?.sources, 2)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外起動経路で絞り込み")}
          value={runFilters.excludeSource}
          onChange={(event) =>
            updateRunFilters({ excludeSource: event.target.value })
          }
        >
          <option value="">{t("除外経路なし")}</option>
          <option value="direct">
            {runCountLabel(t("通常実行"), runHistoryCounts?.sources, 0)}
          </option>
          <option value="webhook">
            {runCountLabel("Webhook", runHistoryCounts?.sources, 1)}
          </option>
          <option value="schedule">
            {runCountLabel(t("定期実行"), runHistoryCounts?.sources, 2)}
          </option>
        </select>
        <select
          aria-label={t("エラー種別")}
          value={runFilters.errorCode}
          onChange={(event) =>
            updateRunFilters({ errorCode: event.target.value })
          }
        >
          <option value="">{t("エラー種別すべて")}</option>
          <option value="TIMEOUT">
            {runCountLabel(t("タイムアウト"), runHistoryCounts?.errorCodes, 0)}
          </option>
          <option value="CONCURRENCY_LIMIT">
            {runCountLabel(t("同時実行上限"), runHistoryCounts?.errorCodes, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外エラー種別で絞り込み")}
          value={runFilters.excludeErrorCode}
          onChange={(event) =>
            updateRunFilters({ excludeErrorCode: event.target.value })
          }
        >
          <option value="">{t("除外エラー種別なし")}</option>
          <option value="TIMEOUT">
            {runCountLabel(t("タイムアウト"), runHistoryCounts?.errorCodes, 0)}
          </option>
          <option value="CONCURRENCY_LIMIT">
            {runCountLabel(t("同時実行上限"), runHistoryCounts?.errorCodes, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴のロールで絞り込み")}
          value={runFilters.role}
          onChange={(event) => updateRunFilters({ role: event.target.value })}
        >
          <option value="">{t("ロールすべて")}</option>
          {runFilters.role &&
            !runHistoryCounts?.roles.some(
              (entry) => entry.role === runFilters.role,
            ) && <option value={runFilters.role}>{runFilters.role}</option>}
          {(runHistoryCounts?.roles || []).map((entry) => (
            <option key={entry.role} value={entry.role}>
              {entry.role} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外ロールで絞り込み")}
          value={runFilters.excludeRole}
          onChange={(event) =>
            updateRunFilters({ excludeRole: event.target.value })
          }
        >
          <option value="">{t("除外ロールなし")}</option>
          {runFilters.excludeRole &&
            !runHistoryCounts?.roles.some(
              (entry) => entry.role === runFilters.excludeRole,
            ) && (
              <option value={runFilters.excludeRole}>
                {runFilters.excludeRole}
              </option>
            )}
          {(runHistoryCounts?.roles || []).map((entry) => (
            <option key={entry.role} value={entry.role}>
              {entry.role} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行年で絞り込み")}
          value={runFilters.createdYear}
          onChange={(event) =>
            updateRunFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("実行年すべて")}</option>
          {runFilters.createdYear &&
            !runHistoryCounts?.years.some(
              (entry) => String(entry.year) === runFilters.createdYear,
            ) && (
              <option value={runFilters.createdYear}>
                {runFilters.createdYear}
              </option>
            )}
          {(runHistoryCounts?.years || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行年で絞り込み")}
          value={runFilters.excludeCreatedYear}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外実行年なし")}</option>
          {runFilters.excludeCreatedYear &&
            !runHistoryCounts?.years.some(
              (entry) => String(entry.year) === runFilters.excludeCreatedYear,
            ) && (
              <option value={runFilters.excludeCreatedYear}>
                {runFilters.excludeCreatedYear}
              </option>
            )}
          {(runHistoryCounts?.years || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の複合区分で絞り込み")}
          value={runFilters.resultKind}
          onChange={(event) =>
            updateRunFilters({ resultKind: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          <option value="success-demo">
            {runCountLabel(t("成功・デモ"), runHistoryCounts?.resultKinds, 0)}
          </option>
          <option value="success-llm">
            {runCountLabel(t("成功・LLM"), runHistoryCounts?.resultKinds, 1)}
          </option>
          <option value="failed-demo">
            {runCountLabel(t("失敗・デモ"), runHistoryCounts?.resultKinds, 2)}
          </option>
          <option value="failed-llm">
            {runCountLabel(t("失敗・LLM"), runHistoryCounts?.resultKinds, 3)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外複合区分で絞り込み")}
          value={runFilters.excludeResultKind}
          onChange={(event) =>
            updateRunFilters({ excludeResultKind: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          <option value="success-demo">
            {runCountLabel(t("成功・デモ"), runHistoryCounts?.resultKinds, 0)}
          </option>
          <option value="success-llm">
            {runCountLabel(t("成功・LLM"), runHistoryCounts?.resultKinds, 1)}
          </option>
          <option value="failed-demo">
            {runCountLabel(t("失敗・デモ"), runHistoryCounts?.resultKinds, 2)}
          </option>
          <option value="failed-llm">
            {runCountLabel(t("失敗・LLM"), runHistoryCounts?.resultKinds, 3)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の実行月で絞り込み")}
          value={runFilters.createdMonth}
          onChange={(event) =>
            updateRunFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("実行月すべて")}</option>
          {runFilters.createdMonth &&
            !runHistoryCounts?.months.some(
              (entry) => String(entry.month) === runFilters.createdMonth,
            ) && (
              <option value={runFilters.createdMonth}>
                {t("{month}月", { month: runFilters.createdMonth })}
              </option>
            )}
          {(runHistoryCounts?.months || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行月で絞り込み")}
          value={runFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外実行月なし")}</option>
          {runFilters.excludeCreatedMonth &&
            !runHistoryCounts?.months.some(
              (entry) =>
                String(entry.month) === runFilters.excludeCreatedMonth,
            ) && (
              <option value={runFilters.excludeCreatedMonth}>
                {t("{month}月", { month: runFilters.excludeCreatedMonth })}
              </option>
            )}
          {(runHistoryCounts?.months || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行区分で絞り込み")}
          value={runFilters.originKind}
          onChange={(event) =>
            updateRunFilters({ originKind: event.target.value })
          }
        >
          <option value="">{t("実行区分すべて")}</option>
          <option value="direct-success">
            {runCountLabel(t("通常・成功"), runHistoryCounts?.originKinds, 0)}
          </option>
          <option value="direct-failed">
            {runCountLabel(t("通常・失敗"), runHistoryCounts?.originKinds, 1)}
          </option>
          <option value="webhook-success">
            {runCountLabel(t("Webhook・成功"), runHistoryCounts?.originKinds, 2)}
          </option>
          <option value="webhook-failed">
            {runCountLabel(t("Webhook・失敗"), runHistoryCounts?.originKinds, 3)}
          </option>
          <option value="schedule-success">
            {runCountLabel(t("定期実行・成功"), runHistoryCounts?.originKinds, 4)}
          </option>
          <option value="schedule-failed">
            {runCountLabel(t("定期実行・失敗"), runHistoryCounts?.originKinds, 5)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外実行区分で絞り込み")}
          value={runFilters.excludeOriginKind}
          onChange={(event) =>
            updateRunFilters({ excludeOriginKind: event.target.value })
          }
        >
          <option value="">{t("除外実行区分なし")}</option>
          <option value="direct-success">
            {runCountLabel(t("通常・成功"), runHistoryCounts?.originKinds, 0)}
          </option>
          <option value="direct-failed">
            {runCountLabel(t("通常・失敗"), runHistoryCounts?.originKinds, 1)}
          </option>
          <option value="webhook-success">
            {runCountLabel(t("Webhook・成功"), runHistoryCounts?.originKinds, 2)}
          </option>
          <option value="webhook-failed">
            {runCountLabel(t("Webhook・失敗"), runHistoryCounts?.originKinds, 3)}
          </option>
          <option value="schedule-success">
            {runCountLabel(t("定期実行・成功"), runHistoryCounts?.originKinds, 4)}
          </option>
          <option value="schedule-failed">
            {runCountLabel(t("定期実行・失敗"), runHistoryCounts?.originKinds, 5)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の実行年月で絞り込み")}
          value={runFilters.createdYearMonth}
          onChange={(event) =>
            updateRunFilters({ createdYearMonth: event.target.value })
          }
        >
          <option value="">{t("実行年月すべて")}</option>
          {runFilters.createdYearMonth &&
            !runHistoryCounts?.yearMonths.some(
              (entry) => entry.yearMonth === runFilters.createdYearMonth,
            ) && (
              <option value={runFilters.createdYearMonth}>
                {runFilters.createdYearMonth}
              </option>
            )}
          {(runHistoryCounts?.yearMonths || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行年月で絞り込み")}
          value={runFilters.excludeCreatedYearMonth}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedYearMonth: event.target.value })
          }
        >
          <option value="">{t("除外実行年月なし")}</option>
          {runFilters.excludeCreatedYearMonth &&
            !runHistoryCounts?.yearMonths.some(
              (entry) => entry.yearMonth === runFilters.excludeCreatedYearMonth,
            ) && (
              <option value={runFilters.excludeCreatedYearMonth}>
                {runFilters.excludeCreatedYearMonth}
              </option>
            )}
          {(runHistoryCounts?.yearMonths || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行曜日で絞り込み")}
          value={runFilters.createdWeekday}
          onChange={(event) =>
            updateRunFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("実行曜日すべて")}</option>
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
            const count = runHistoryCounts?.weekdays.find(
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
          aria-label={t("実行履歴の除外実行曜日で絞り込み")}
          value={runFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外実行曜日なし")}</option>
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
            const count = runHistoryCounts?.weekdays.find(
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
          aria-label={t("実行履歴の詳細区分で絞り込み")}
          value={runFilters.detailCategory}
          onChange={(event) =>
            updateRunFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          <option value="direct-success-demo">
            {runCountLabel(t("通常・成功・デモ"), runHistoryCounts?.detailCategories, 0)}
          </option>
          <option value="direct-success-llm">
            {runCountLabel(t("通常・成功・LLM"), runHistoryCounts?.detailCategories, 1)}
          </option>
          <option value="direct-failed-demo">
            {runCountLabel(t("通常・失敗・デモ"), runHistoryCounts?.detailCategories, 2)}
          </option>
          <option value="direct-failed-llm">
            {runCountLabel(t("通常・失敗・LLM"), runHistoryCounts?.detailCategories, 3)}
          </option>
          <option value="webhook-success-demo">
            {runCountLabel(t("Webhook・成功・デモ"), runHistoryCounts?.detailCategories, 4)}
          </option>
          <option value="webhook-success-llm">
            {runCountLabel(t("Webhook・成功・LLM"), runHistoryCounts?.detailCategories, 5)}
          </option>
          <option value="webhook-failed-demo">
            {runCountLabel(t("Webhook・失敗・デモ"), runHistoryCounts?.detailCategories, 6)}
          </option>
          <option value="webhook-failed-llm">
            {runCountLabel(t("Webhook・失敗・LLM"), runHistoryCounts?.detailCategories, 7)}
          </option>
          <option value="schedule-success-demo">
            {runCountLabel(t("定期実行・成功・デモ"), runHistoryCounts?.detailCategories, 8)}
          </option>
          <option value="schedule-success-llm">
            {runCountLabel(t("定期実行・成功・LLM"), runHistoryCounts?.detailCategories, 9)}
          </option>
          <option value="schedule-failed-demo">
            {runCountLabel(t("定期実行・失敗・デモ"), runHistoryCounts?.detailCategories, 10)}
          </option>
          <option value="schedule-failed-llm">
            {runCountLabel(t("定期実行・失敗・LLM"), runHistoryCounts?.detailCategories, 11)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の除外詳細区分で絞り込み")}
          value={runFilters.excludeDetailCategory}
          onChange={(event) =>
            updateRunFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          <option value="direct-success-demo">
            {runCountLabel(t("通常・成功・デモ"), runHistoryCounts?.detailCategories, 0)}
          </option>
          <option value="direct-success-llm">
            {runCountLabel(t("通常・成功・LLM"), runHistoryCounts?.detailCategories, 1)}
          </option>
          <option value="direct-failed-demo">
            {runCountLabel(t("通常・失敗・デモ"), runHistoryCounts?.detailCategories, 2)}
          </option>
          <option value="direct-failed-llm">
            {runCountLabel(t("通常・失敗・LLM"), runHistoryCounts?.detailCategories, 3)}
          </option>
          <option value="webhook-success-demo">
            {runCountLabel(t("Webhook・成功・デモ"), runHistoryCounts?.detailCategories, 4)}
          </option>
          <option value="webhook-success-llm">
            {runCountLabel(t("Webhook・成功・LLM"), runHistoryCounts?.detailCategories, 5)}
          </option>
          <option value="webhook-failed-demo">
            {runCountLabel(t("Webhook・失敗・デモ"), runHistoryCounts?.detailCategories, 6)}
          </option>
          <option value="webhook-failed-llm">
            {runCountLabel(t("Webhook・失敗・LLM"), runHistoryCounts?.detailCategories, 7)}
          </option>
          <option value="schedule-success-demo">
            {runCountLabel(t("定期実行・成功・デモ"), runHistoryCounts?.detailCategories, 8)}
          </option>
          <option value="schedule-success-llm">
            {runCountLabel(t("定期実行・成功・LLM"), runHistoryCounts?.detailCategories, 9)}
          </option>
          <option value="schedule-failed-demo">
            {runCountLabel(t("定期実行・失敗・デモ"), runHistoryCounts?.detailCategories, 10)}
          </option>
          <option value="schedule-failed-llm">
            {runCountLabel(t("定期実行・失敗・LLM"), runHistoryCounts?.detailCategories, 11)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴の実行日で絞り込み")}
          value={runFilters.createdDay}
          onChange={(event) =>
            updateRunFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("実行日すべて")}</option>
          {(runHistoryCounts?.days || []).map((entry) => (
            <option key={entry.day} value={entry.day}>
              {t("{day}日", { day: entry.day })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行日で絞り込み")}
          value={runFilters.excludeCreatedDay}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外実行日なし")}</option>
          {(runHistoryCounts?.days || []).map((entry) => (
            <option key={entry.day} value={entry.day}>
              {t("{day}日", { day: entry.day })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の拡張区分で絞り込み")}
          value={runFilters.extendedCategory}
          onChange={(event) =>
            updateRunFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {runExtendedCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.extendedCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外拡張区分で絞り込み")}
          value={runFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateRunFilters({
              excludeExtendedCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {runExtendedCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.extendedCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行時で絞り込み")}
          value={runFilters.createdHour}
          onChange={(event) =>
            updateRunFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("実行時すべて")}</option>
          {(runHistoryCounts?.hours || []).map((entry) => (
            <option key={entry.hour} value={entry.hour}>
              {t("{hour}時", { hour: entry.hour })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行時で絞り込み")}
          value={runFilters.excludeCreatedHour}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外実行時なし")}</option>
          {(runHistoryCounts?.hours || []).map((entry) => (
            <option key={entry.hour} value={entry.hour}>
              {t("{hour}時", { hour: entry.hour })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の全区分で絞り込み")}
          value={runFilters.fullCategory}
          onChange={(event) =>
            updateRunFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {runFullCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.fullCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外全区分で絞り込み")}
          value={runFilters.excludeFullCategory}
          onChange={(event) =>
            updateRunFilters({
              excludeFullCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {runFullCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.fullCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行分で絞り込み")}
          value={runFilters.createdMinute}
          onChange={(event) =>
            updateRunFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("実行分すべて")}</option>
          {(runHistoryCounts?.minutes || []).map((entry) => (
            <option key={entry.minute} value={entry.minute}>
              {t("{minute}分", { minute: entry.minute })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行分で絞り込み")}
          value={runFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外実行分なし")}</option>
          {(runHistoryCounts?.minutes || []).map((entry) => (
            <option key={entry.minute} value={entry.minute}>
              {t("{minute}分", { minute: entry.minute })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の完全区分で絞り込み")}
          value={runFilters.completeCategory}
          onChange={(event) =>
            updateRunFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("完全区分すべて")}</option>
          {runCompleteCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.completeCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外完全区分で絞り込み")}
          value={runFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateRunFilters({
              excludeCompleteCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外完全区分なし")}</option>
          {runCompleteCategoryOptions.map((option, index) => (
            <option key={option.value} value={option.value}>
              {runCountLabel(
                option.label,
                runHistoryCounts?.completeCategories,
                index,
              )}
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の実行秒で絞り込み")}
          value={runFilters.createdSecond}
          onChange={(event) =>
            updateRunFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("実行秒すべて")}</option>
          {(runHistoryCounts?.seconds || []).map((entry) => (
            <option key={entry.second} value={entry.second}>
              {t("{second}秒", { second: entry.second })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外実行秒で絞り込み")}
          value={runFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateRunFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外実行秒なし")}</option>
          {(runHistoryCounts?.seconds || []).map((entry) => (
            <option key={entry.second} value={entry.second}>
              {t("{second}秒", { second: entry.second })} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("実行履歴のID文字数下限")}
          placeholder={t("ID ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minIdLength}
          onChange={(event) =>
            updateRunFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のID文字数上限")}
          placeholder={t("ID ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxIdLength}
          onChange={(event) =>
            updateRunFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のレシピID文字数下限")}
          placeholder={t("レシピID ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minRecipeIdLength}
          onChange={(event) =>
            updateRunFilters({ minRecipeIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のレシピID文字数上限")}
          placeholder={t("レシピID ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxRecipeIdLength}
          onChange={(event) =>
            updateRunFilters({ maxRecipeIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の実行者名文字数下限")}
          placeholder={t("実行者名 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minActorNameLength}
          onChange={(event) =>
            updateRunFilters({ minActorNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の実行者名文字数上限")}
          placeholder={t("実行者名 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxActorNameLength}
          onChange={(event) =>
            updateRunFilters({ maxActorNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最小合計文字数")}
          placeholder={t("合計 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minTotalLength}
          onChange={(event) =>
            updateRunFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最大合計文字数")}
          placeholder={t("合計 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxTotalLength}
          onChange={(event) =>
            updateRunFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最小最長項目文字数")}
          placeholder={t("最長 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minLongestLength}
          onChange={(event) =>
            updateRunFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最大最長項目文字数")}
          placeholder={t("最長 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxLongestLength}
          onChange={(event) =>
            updateRunFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最小最短項目文字数")}
          placeholder={t("最短 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minShortestLength}
          onChange={(event) =>
            updateRunFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最大最短項目文字数")}
          placeholder={t("最短 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxShortestLength}
          onChange={(event) =>
            updateRunFilters({ maxShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最小文字数差")}
          placeholder={t("文字数差 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minLengthSpread}
          onChange={(event) =>
            updateRunFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最大文字数差")}
          placeholder={t("文字数差 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxLengthSpread}
          onChange={(event) =>
            updateRunFilters({ maxLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最小中央値項目文字数")}
          placeholder={t("中央値 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minMedianLength}
          onChange={(event) =>
            updateRunFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の最大中央値項目文字数")}
          placeholder={t("中央値 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxMedianLength}
          onChange={(event) =>
            updateRunFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の実行者名の単語数の下限")}
          placeholder={t("実行者名の単語 ≥")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minActorNameWords}
          onChange={(event) =>
            updateRunFilters({ minActorNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の実行者名の単語数の上限")}
          placeholder={t("実行者名の単語 ≤")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxActorNameWords}
          onChange={(event) =>
            updateRunFilters({ maxActorNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の入力の単語数の下限")}
          placeholder={t("入力の単語 ≥")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minMessageWords}
          onChange={(event) =>
            updateRunFilters({ minMessageWords: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の入力の単語数の上限")}
          placeholder={t("入力の単語 ≤")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxMessageWords}
          onChange={(event) =>
            updateRunFilters({ maxMessageWords: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の入力文字数下限")}
          placeholder={t("入力 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minMessageLength}
          onChange={(event) =>
            updateRunFilters({ minMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の入力文字数上限")}
          placeholder={t("入力 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxMessageLength}
          onChange={(event) =>
            updateRunFilters({ maxMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の出力文字数下限")}
          placeholder={t("出力 ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minOutputLength}
          onChange={(event) =>
            updateRunFilters({ minOutputLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の出力文字数上限")}
          placeholder={t("出力 ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxOutputLength}
          onChange={(event) =>
            updateRunFilters({ maxOutputLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のエラー文字数下限")}
          placeholder={t("エラー ≥ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minErrorLength}
          onChange={(event) =>
            updateRunFilters({ minErrorLength: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のエラー文字数上限")}
          placeholder={t("エラー ≤ 文字")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxErrorLength}
          onChange={(event) =>
            updateRunFilters({ maxErrorLength: event.target.value })
          }
        />
        <select
          aria-label={t("実行履歴のエラーの有無で絞り込み")}
          value={runFilters.hasError}
          onChange={(event) =>
            updateRunFilters({ hasError: event.target.value })
          }
        >
          <option value="">{t("エラーの有無すべて")}</option>
          <option value="true">
            {runCountLabel(t("エラーあり"), runHistoryCounts?.errorPresence, 0)}
          </option>
          <option value="false">
            {runCountLabel(t("エラーなし"), runHistoryCounts?.errorPresence, 1)}
          </option>
        </select>
        <select
          aria-label={t("実行履歴のレシピ版の記録で絞り込み")}
          value={runFilters.hasRecipeVersion}
          onChange={(event) =>
            updateRunFilters({ hasRecipeVersion: event.target.value })
          }
        >
          <option value="">{t("レシピ版の記録すべて")}</option>
          <option value="true">
            {runCountLabel(t("版の記録あり"), runHistoryCounts?.versionPresence, 0)}
          </option>
          <option value="false">
            {runCountLabel(t("版の記録なし"), runHistoryCounts?.versionPresence, 1)}
          </option>
        </select>
        <input
          aria-label={t("レシピ版")}
          placeholder={t("版")}
          type="number"
          min="1"
          step="1"
          value={runFilters.recipeVersion}
          onChange={(event) =>
            updateRunFilters({ recipeVersion: event.target.value })
          }
        />
        <input
          aria-label={t("所要時間の下限（ミリ秒）")}
          placeholder={t("所要時間 ≥ ms")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minDurationMs}
          onChange={(event) =>
            updateRunFilters({ minDurationMs: event.target.value })
          }
        />
        <input
          aria-label={t("所要時間の上限（ミリ秒）")}
          placeholder={t("所要時間 ≤ ms")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxDurationMs}
          onChange={(event) =>
            updateRunFilters({ maxDurationMs: event.target.value })
          }
        />
        <select
          aria-label={t("実行履歴の使用モジュールで絞り込み")}
          value={runFilters.moduleId}
          onChange={(event) =>
            updateRunFilters({ moduleId: event.target.value })
          }
        >
          <option value="">{t("使用モジュールすべて")}</option>
          {runFilters.moduleId &&
            !runHistoryCounts?.modules.some(
              (entry) => entry.moduleId === runFilters.moduleId,
            ) && (
              <option value={runFilters.moduleId}>{runFilters.moduleId}</option>
            )}
          {(runHistoryCounts?.modules || []).map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("実行履歴の除外モジュールで絞り込み")}
          value={runFilters.excludeModuleId}
          onChange={(event) =>
            updateRunFilters({ excludeModuleId: event.target.value })
          }
        >
          <option value="">{t("除外モジュールなし")}</option>
          {runFilters.excludeModuleId &&
            !runHistoryCounts?.modules.some(
              (entry) => entry.moduleId === runFilters.excludeModuleId,
            ) && (
              <option value={runFilters.excludeModuleId}>
                {runFilters.excludeModuleId}
              </option>
            )}
          {(runHistoryCounts?.modules || []).map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId} ({entry.count})
            </option>
          ))}
        </select>
        <input
          aria-label={t("実行履歴の使用モジュール種類数の下限")}
          placeholder={t("モジュール種類 ≥")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minModules}
          onChange={(event) =>
            updateRunFilters({ minModules: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴の使用モジュール種類数の上限")}
          placeholder={t("モジュール種類 ≤")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxModules}
          onChange={(event) =>
            updateRunFilters({ maxModules: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のステップ数の下限")}
          placeholder={t("ステップ ≥")}
          type="number"
          min="0"
          step="1"
          value={runFilters.minSteps}
          onChange={(event) =>
            updateRunFilters({ minSteps: event.target.value })
          }
        />
        <input
          aria-label={t("実行履歴のステップ数の上限")}
          placeholder={t("ステップ ≤")}
          type="number"
          min="0"
          step="1"
          value={runFilters.maxSteps}
          onChange={(event) =>
            updateRunFilters({ maxSteps: event.target.value })
          }
        />
        <select
          aria-label={t("履歴の並び順")}
          value={runFilters.order}
          onChange={(event) => updateRunFilters({ order: event.target.value })}
        >
          <option value="newest">{t("新しい順")}</option>
          <option value="oldest">{t("古い順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="duration-desc">{t("所要時間の長い順")}</option>
          <option value="duration-asc">{t("所要時間の短い順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="recipe-asc">{t("レシピ名の昇順")}</option>
          <option value="recipe-desc">{t("レシピ名の降順")}</option>
          <option value="steps-desc">{t("ステップの多い順")}</option>
          <option value="steps-asc">{t("ステップの少ない順")}</option>
          <option value="version-desc">{t("版の大きい順")}</option>
          <option value="version-asc">{t("版の小さい順")}</option>
          <option value="failed-first">{t("失敗を優先")}</option>
          <option value="success-first">{t("成功を優先")}</option>
          <option value="message-length-asc">{t("入力の短い順")}</option>
          <option value="message-length-desc">{t("入力の長い順")}</option>
          <option value="modules-asc">
            {t("使用モジュールの少ない順")}
          </option>
          <option value="modules-desc">
            {t("使用モジュールの多い順")}
          </option>
          <option value="result-kind">{t("複合区分順")}</option>
          <option value="result-kind-desc">{t("複合区分逆順")}</option>
          <option value="output-length-asc">{t("出力の短い順")}</option>
          <option value="output-length-desc">{t("出力の長い順")}</option>
          <option value="error-length-asc">{t("エラーの短い順")}</option>
          <option value="error-length-desc">{t("エラーの長い順")}</option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="origin-kind">{t("実行区分順")}</option>
          <option value="origin-kind-desc">{t("実行区分逆順")}</option>
          <option value="created-year-month-asc">
            {t("実行年月の古い順")}
          </option>
          <option value="created-year-month-desc">
            {t("実行年月の新しい順")}
          </option>
          <option value="created-weekday-asc">{t("実行曜日の早い順")}</option>
          <option value="created-weekday-desc">
            {t("実行曜日の遅い順")}
          </option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="recipe-id-length-asc">
            {t("レシピIDの短い順")}
          </option>
          <option value="recipe-id-length-desc">
            {t("レシピIDの長い順")}
          </option>
          <option value="actor-name-length-asc">
            {t("実行者名の短い順")}
          </option>
          <option value="actor-name-length-desc">
            {t("実行者名の長い順")}
          </option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-day-asc">{t("実行日の早い順")}</option>
          <option value="created-day-desc">{t("実行日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">
            {t("最長項目の長い順")}
          </option>
          <option value="extended-category">
            {t("マーケットプレイス拡張区分順")}
          </option>
          <option value="extended-category-desc">
            {t("マーケットプレイス拡張区分逆順")}
          </option>
          <option value="id-segments-asc">
            {t("ID区分数の少ない順")}
          </option>
          <option value="id-segments-desc">
            {t("ID区分数の多い順")}
          </option>
          <option value="shortest-length-asc">
            {t("最短項目の短い順")}
          </option>
          <option value="shortest-length-desc">
            {t("最短項目の長い順")}
          </option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">
            {t("拡張区分逆順")}
          </option>
          <option value="created-hour-asc">{t("実行時の早い順")}</option>
          <option value="created-hour-desc">{t("実行時の遅い順")}</option>
          <option value="shortest-length-asc">
            {t("最短項目の短い順")}
          </option>
          <option value="shortest-length-desc">
            {t("最短項目の長い順")}
          </option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-minute-asc">{t("実行分の早い順")}</option>
          <option value="created-minute-desc">{t("実行分の遅い順")}</option>
          <option value="length-spread-asc">
            {t("文字数差の小さい順")}
          </option>
          <option value="length-spread-desc">
            {t("文字数差の大きい順")}
          </option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">
            {t("完全区分逆順")}
          </option>
          <option value="created-second-asc">{t("実行秒の早い順")}</option>
          <option value="created-second-desc">{t("実行秒の遅い順")}</option>
          <option value="median-length-asc">
            {t("中央値項目の短い順")}
          </option>
          <option value="median-length-desc">
            {t("中央値項目の長い順")}
          </option>
          <option value="actor-name-words-asc">
            {t("実行者名の単語数の少ない順")}
          </option>
          <option value="actor-name-words-desc">
            {t("実行者名の単語数の多い順")}
          </option>
          <option value="message-words-asc">
            {t("入力の単語数の少ない順")}
          </option>
          <option value="message-words-desc">
            {t("入力の単語数の多い順")}
          </option>
        </select>
        <select
          aria-label={t("期間のプリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateRunFilters(
              runHistoryPeriodRange(
                event.target.value as RunHistoryPeriod,
              ),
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
          aria-label={t("開始日")}
          type="date"
          value={runFilters.from}
          onChange={(event) => updateRunFilters({ from: event.target.value })}
        />
        <input
          aria-label={t("終了日")}
          type="date"
          value={runFilters.to}
          onChange={(event) => updateRunFilters({ to: event.target.value })}
        />
        <button
          type="button"
          className="secondary"
          disabled={activeRunHistoryFilterCount(runFilters) === 0}
          onClick={() => setRunFilters(emptyRunHistoryFilters)}
        >
          {t("条件をクリア")}
          {activeRunHistoryFilterCount(runFilters) > 0
            ? ` (${activeRunHistoryFilterCount(runFilters)})`
            : ""}
        </button>
        <a
          className="export-link"
          aria-label={t("実行履歴をJSONで書き出し")}
          href={`/api/runs/export?format=json&${historyParams()}`}
        >
          JSON
        </a>
        <a
          className="export-link"
          aria-label={t("実行履歴をCSVで書き出し")}
          href={`/api/runs/export?format=csv&${historyParams()}`}
        >
          CSV
        </a>
      </div>
      {runHistoryFilterError(runFilters) && (
        <p className="empty-state" role="alert">
          {runHistoryFilterError(runFilters) === "period"
            ? t("開始日は終了日以前にしてください。")
            : runHistoryFilterError(runFilters) === "steps"
              ? t("ステップ数の下限は上限以下にしてください。")
              : runHistoryFilterError(runFilters) === "messageLength"
                ? t("入力の文字数下限は上限以下にしてください。")
                : runHistoryFilterError(runFilters) === "modules"
                  ? t("使用モジュール種類数の下限は上限以下にしてください。")
                  : runHistoryFilterError(runFilters) === "outputLength"
                    ? t("出力の文字数下限は上限以下にしてください。")
                    : runHistoryFilterError(runFilters) === "errorLength"
                      ? t("エラーの文字数下限は上限以下にしてください。")
                      : runHistoryFilterError(runFilters) === "idLength"
                        ? t("IDの文字数下限は上限以下にしてください。")
                        : runHistoryFilterError(runFilters) ===
                            "recipeIdLength"
                          ? t("レシピIDの文字数下限は上限以下にしてください。")
                          : runHistoryFilterError(runFilters) ===
                              "actorNameLength"
                            ? t("実行者名の文字数下限は上限以下にしてください。")
                            : runHistoryFilterError(runFilters) ===
                                "totalLength"
                              ? t("合計の文字数下限は上限以下にしてください。")
                              : runHistoryFilterError(runFilters) ===
                                  "longestLength"
                                ? t("最長項目の文字数下限は上限以下にしてください。")
                                : runHistoryFilterError(runFilters) ===
                                    "shortestLength"
                                  ? t("最短項目の文字数下限は上限以下にしてください。")
                                  : runHistoryFilterError(runFilters) ===
                                      "lengthSpread"
                                    ? t("文字数差の下限は上限以下にしてください。")
                                    : runHistoryFilterError(runFilters) ===
                                        "medianLength"
                                      ? t("中央値項目の文字数下限は上限以下にしてください。")
                                      : runHistoryFilterError(runFilters) ===
                                          "actorNameWords"
                                        ? t("実行者名の単語数の下限は上限以下にしてください。")
                                        : runHistoryFilterError(runFilters) ===
                                            "messageWords"
                                          ? t("入力の単語数の下限は上限以下にしてください。")
                                          : runHistoryFilterError(runFilters) ===
                                              "createdDay"
                                  ? t("実行日と実行年月の条件を見直してください。")
              : runHistoryFilterError(runFilters) === "overlap"
                ? t("条件と除外条件は別のものにしてください。")
                : t("所要時間の下限は上限以下にしてください。")}
        </p>
      )}
      {runRetention && (
        <p className="empty-state">
          {t("保持: {limit} / {days}{pruned}", {
            limit:
              runRetention.maxRuns > 0
                ? t("最新 {count} 件まで", { count: runRetention.maxRuns })
                : t("件数無制限"),
            days:
              runRetention.retentionDays > 0
                ? t("{days} 日間", { days: runRetention.retentionDays })
                : t("期間無制限"),
            pruned:
              runRetention.totalPruned > 0
                ? t("（整理で累計 {count} 件を削除済み）", {
                    count: runRetention.totalPruned,
                  })
                : "",
          })}
        </p>
      )}
      {runStats.length > 0 && (
        <div className="history-stats">
          {runStats.map((stats) => (
            <span key={stats.recipeId}>
              <b>{stats.recipeId}</b>{" "}
              {t(
                t("{total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）"),
                {
                  total: stats.total,
                  success: stats.success,
                  failed: stats.failed,
                  rate: Math.round(stats.successRate * 100),
                  average: stats.averageDurationMs,
                },
              )}
            </span>
          ))}
        </div>
      )}
      {runHistory.length === 0 ? (
        <p className="empty-state">
          {activeRunHistoryFilterCount(runFilters) > 0
            ? t("条件に合う実行履歴はありません。")
            : t("実行履歴はここに表示されます。")}
        </p>
      ) : (
        <div className="history-grid">
          {runHistory.slice(0, runHistoryVisible).map((run) => (
            <button
              type="button"
              key={run.id}
              onClick={() => loadRun(run.id)}
            >
              <b>
                {run.recipeId}
                {run.errorCode === "TIMEOUT"
                  ? t("（タイムアウト）")
                  : run.errorCode === "CONCURRENCY_LIMIT"
                    ? t("（同時実行上限）")
                    : run.status === "failed"
                      ? t("（失敗）")
                      : ""}
                {run.source === "webhook" ? "（Webhook）" : ""}
                {run.source === "schedule" ? t("（定期実行）") : ""}
                {run.recipeVersion ? `（v${run.recipeVersion}）` : ""}
              </b>
              <small>
                {new Date(run.createdAt).toLocaleString(dateLocale)} ·{" "}
                {run.result.steps?.length || 0} steps
                {run.actor
                  ? ` · ${run.actor.name || run.actor.kind}`
                  : ""}
              </small>
              <span>{run.error || run.message}</span>
            </button>
          ))}
        </div>
      )}
      {runHistoryVisible < runHistoryTotal && (
        <div className="history-tools">
          <button
            type="button"
            className="secondary"
            disabled={runHistoryLoadingMore}
            onClick={() => void showMoreRunHistory()}
          >
            {runHistoryLoadingMore ? t("読み込み中…") : t("さらに表示")}
          </button>
        </div>
      )}
    </section>
  );
}
