// 🖥️ 画面パネル（ジョブ履歴）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeJobListFilterCount,
  emptyJobListFilters,
  jobListFilterError,
  jobListPeriodRange,
} from "../job-list";
import type { JobListPeriod } from "../job-list";
import type { AppView } from "../app-view";

export function JobHistorySection({ view }: { view: AppView }) {
  const {
    dateLocale,
    jobActorCounts,
    jobActorRoleCounts,
    jobCancelRequestCounts,
    jobCategoryCounts,
    jobCreatedDayCounts,
    jobCreatedHourCounts,
    jobCreatedMinuteCounts,
    jobCreatedMonthCounts,
    jobCreatedSecondCounts,
    jobCreatedWeekdayCounts,
    jobDetailCategoryCounts,
    jobErrorCounts,
    jobErrorPresenceCounts,
    jobExtendedCategoryCounts,
    jobFilters,
    jobFinishedDayCounts,
    jobFinishedHourCounts,
    jobFinishedMinuteCounts,
    jobFinishedMonthCounts,
    jobFinishedPresenceCounts,
    jobFinishedSecondCounts,
    jobFinishedWeekdayCounts,
    jobFullCategoryCounts,
    jobHistory,
    jobLifecycleCounts,
    jobListStatus,
    jobLoadingMore,
    jobRecipeCounts,
    jobRetention,
    jobStageCounts,
    jobStartedDayCounts,
    jobStartedHourCounts,
    jobStartedMinuteCounts,
    jobStartedMonthCounts,
    jobStartedPresenceCounts,
    jobStartedSecondCounts,
    jobStartedWeekdayCounts,
    jobStateCategoryCounts,
    jobStatusCounts,
    jobTotal,
    jobTotalAll,
    jobVisible,
    jobYearCounts,
    jobsLoadFailed,
    jobsLoaded,
    refreshJobs,
    setJob,
    setJobFilters,
    showMoreJobs,
    t,
    updateJobFilters,
  } = view;
  return (
    <section className="history-panel" aria-labelledby="job-history-title">
      <div className="section-title">
        <h2 id="job-history-title">JOB HISTORY</h2>
        <b>{jobTotalAll} jobs</b>
      </div>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("ジョブ検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={jobFilters.query}
          onChange={(event) =>
            updateJobFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブ検索の対象")}
          value={jobFilters.match}
          onChange={(event) =>
            updateJobFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="id">{t("IDだけ")}</option>
          <option value="message">{t("入力だけ")}</option>
          <option value="recipe">{t("レシピだけ")}</option>
          <option value="status">{t("状態だけ")}</option>
          <option value="error">{t("エラーだけ")}</option>
          <option value="actor">{t("実行者だけ")}</option>
          <option value="progress">{t("進捗だけ")}</option>
        </select>
        <select
          aria-label={t("ジョブの状態で絞り込み")}
          value={jobFilters.status}
          onChange={(event) =>
            updateJobFilters({ status: event.target.value })
          }
        >
          <option value="">{t("状態すべて")}</option>
          {(
            ["queued", "running", "completed", "failed", "cancelled"] as const
          ).map((status) => {
            const count = jobStatusCounts.find(
              (entry) => entry.status === status,
            )?.count;
            const label =
              status === "completed"
                ? t("完了")
                : status === "failed"
                  ? t("失敗")
                  : status === "cancelled"
                    ? t("キャンセル")
                    : status === "queued"
                      ? t("実行待ち")
                      : t("実行中");
            return (
              <option key={status} value={status}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブのエラー種別で絞り込み")}
          value={jobFilters.errorCode}
          onChange={(event) =>
            updateJobFilters({ errorCode: event.target.value })
          }
        >
          <option value="">{t("エラーすべて")}</option>
          {(
            [
              "CANCELLED",
              "INVALID_RECIPE",
              "UPSTREAM_ERROR",
              "TIMEOUT",
              "CONCURRENCY_LIMIT",
            ] as const
          ).map((errorCode) => {
            const count = jobErrorCounts.find(
              (entry) => entry.errorCode === errorCode,
            )?.count;
            return (
              <option key={errorCode} value={errorCode}>
                {count === undefined
                  ? errorCode
                  : `${errorCode} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの実行者で絞り込み")}
          value={jobFilters.actorKind}
          onChange={(event) =>
            updateJobFilters({ actorKind: event.target.value })
          }
        >
          <option value="">{t("実行者すべて")}</option>
          {(
            [
              "member",
              "api_key",
              "webhook",
              "schedule",
              "anonymous",
              "unknown",
            ] as const
          ).map((actorKind) => {
            const count = jobActorCounts.find(
              (entry) => entry.actorKind === actorKind,
            )?.count;
            const label =
              actorKind === "member"
                ? t("メンバー")
                : actorKind === "api_key"
                  ? t("APIキー")
                  : actorKind === "webhook"
                    ? "Webhook"
                    : actorKind === "schedule"
                      ? t("定期実行")
                      : actorKind === "anonymous"
                        ? t("未ログイン")
                        : t("不明（旧履歴）");
            return (
              <option key={actorKind} value={actorKind}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外状態で絞り込み")}
          value={jobFilters.excludeStatus}
          onChange={(event) =>
            updateJobFilters({ excludeStatus: event.target.value })
          }
        >
          <option value="">{t("除外状態なし")}</option>
          {(
            ["queued", "running", "completed", "failed", "cancelled"] as const
          ).map((status) => {
            const count = jobStatusCounts.find(
              (entry) => entry.status === status,
            )?.count;
            const label =
              status === "completed"
                ? t("完了")
                : status === "failed"
                  ? t("失敗")
                  : status === "cancelled"
                    ? t("キャンセル")
                    : status === "queued"
                      ? t("実行待ち")
                      : t("実行中");
            return (
              <option key={status} value={status}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブのエラーの有無で絞り込み")}
          value={jobFilters.errorPresence}
          onChange={(event) =>
            updateJobFilters({ errorPresence: event.target.value })
          }
        >
          <option value="">{t("エラーの有無すべて")}</option>
          {(
            [
              ["with", true, t("エラーあり")],
              ["without", false, t("エラーなし")],
            ] as const
          ).map(([value, hasError, label]) => {
            const count = jobErrorPresenceCounts.find(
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
          aria-label={t("ジョブのレシピで絞り込み")}
          value={jobFilters.recipeId}
          onChange={(event) =>
            updateJobFilters({ recipeId: event.target.value })
          }
        >
          <option value="">{t("レシピすべて")}</option>
          {jobRecipeCounts.map((entry) => (
            <option key={entry.recipeId} value={entry.recipeId}>
              {`${entry.recipeName} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外エラー種別で絞り込み")}
          value={jobFilters.excludeErrorCode}
          onChange={(event) =>
            updateJobFilters({ excludeErrorCode: event.target.value })
          }
        >
          <option value="">{t("除外エラーなし")}</option>
          {(
            [
              "CANCELLED",
              "INVALID_RECIPE",
              "UPSTREAM_ERROR",
              "TIMEOUT",
              "CONCURRENCY_LIMIT",
            ] as const
          ).map((errorCode) => {
            const count = jobErrorCounts.find(
              (entry) => entry.errorCode === errorCode,
            )?.count;
            return (
              <option key={errorCode} value={errorCode}>
                {count === undefined
                  ? errorCode
                  : `${errorCode} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外実行者で絞り込み")}
          value={jobFilters.excludeActorKind}
          onChange={(event) =>
            updateJobFilters({ excludeActorKind: event.target.value })
          }
        >
          <option value="">{t("除外実行者なし")}</option>
          {(
            [
              "member",
              "api_key",
              "webhook",
              "schedule",
              "anonymous",
              "unknown",
            ] as const
          ).map((actorKind) => {
            const count = jobActorCounts.find(
              (entry) => entry.actorKind === actorKind,
            )?.count;
            const label =
              actorKind === "member"
                ? t("メンバー")
                : actorKind === "api_key"
                  ? t("APIキー")
                  : actorKind === "webhook"
                    ? "Webhook"
                    : actorKind === "schedule"
                      ? t("定期実行")
                      : actorKind === "anonymous"
                        ? t("未ログイン")
                        : t("不明（旧履歴）");
            return (
              <option key={actorKind} value={actorKind}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外レシピで絞り込み")}
          value={jobFilters.excludeRecipeId}
          onChange={(event) =>
            updateJobFilters({ excludeRecipeId: event.target.value })
          }
        >
          <option value="">{t("除外レシピなし")}</option>
          {jobRecipeCounts.map((entry) => (
            <option key={entry.recipeId} value={entry.recipeId}>
              {`${entry.recipeName} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの進捗段階で絞り込み")}
          value={jobFilters.stage}
          onChange={(event) =>
            updateJobFilters({ stage: event.target.value })
          }
        >
          <option value="">{t("進捗段階すべて")}</option>
          {(
            [
              "queued",
              "running",
              "recording",
              "completed",
              "failed",
              "cancelled",
            ] as const
          ).map((stage) => {
            const count = jobStageCounts.find(
              (entry) => entry.stage === stage,
            )?.count;
            return (
              <option key={stage} value={stage}>
                {count === undefined ? stage : `${stage} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外進捗段階で絞り込み")}
          value={jobFilters.excludeStage}
          onChange={(event) =>
            updateJobFilters({ excludeStage: event.target.value })
          }
        >
          <option value="">{t("除外進捗段階なし")}</option>
          {(
            [
              "queued",
              "running",
              "recording",
              "completed",
              "failed",
              "cancelled",
            ] as const
          ).map((stage) => {
            const count = jobStageCounts.find(
              (entry) => entry.stage === stage,
            )?.count;
            return (
              <option key={stage} value={stage}>
                {count === undefined ? stage : `${stage} (${count})`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("ジョブの最小進捗率")}
          type="number"
          min="0"
          max="100"
          placeholder={t("進捗率 ≥")}
          value={jobFilters.minProgress}
          onChange={(event) =>
            updateJobFilters({ minProgress: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大進捗率")}
          type="number"
          min="0"
          max="100"
          placeholder={t("進捗率 ≤")}
          value={jobFilters.maxProgress}
          onChange={(event) =>
            updateJobFilters({ maxProgress: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小待ち時間（秒）")}
          type="number"
          min="0"
          placeholder={t("待ち時間（秒）≥")}
          value={jobFilters.minWaitSeconds}
          onChange={(event) =>
            updateJobFilters({ minWaitSeconds: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大待ち時間（秒）")}
          type="number"
          min="0"
          placeholder={t("待ち時間（秒）≤")}
          value={jobFilters.maxWaitSeconds}
          onChange={(event) =>
            updateJobFilters({ maxWaitSeconds: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの実行中・終了済みで絞り込み")}
          value={jobFilters.lifecycle}
          onChange={(event) =>
            updateJobFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("実行中・終了済みすべて")}</option>
          {(
            [
              ["active", t("実行中・待機中")],
              ["finished", t("終了済み")],
            ] as const
          ).map(([lifecycle, label]) => {
            const count = jobLifecycleCounts.find(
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
          aria-label={t("ジョブのキャンセル要求で絞り込み")}
          value={jobFilters.cancelRequest}
          onChange={(event) =>
            updateJobFilters({ cancelRequest: event.target.value })
          }
        >
          <option value="">{t("キャンセル要求すべて")}</option>
          {(
            [
              ["requested", true, t("キャンセル要求あり")],
              ["not-requested", false, t("キャンセル要求なし")],
            ] as const
          ).map(([value, cancelRequested, label]) => {
            const count = jobCancelRequestCounts.find(
              (entry) => entry.cancelRequested === cancelRequested,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの投入年で絞り込み")}
          value={jobFilters.createdYear}
          onChange={(event) =>
            updateJobFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("投入年すべて")}</option>
          {jobYearCounts.map((entry) => (
            <option key={entry.year} value={entry.year}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入年で絞り込み")}
          value={jobFilters.excludeCreatedYear}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外投入年なし")}</option>
          {jobYearCounts.map((entry) => (
            <option key={entry.year} value={entry.year}>
              {`${entry.year} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの実行者ロールで絞り込み")}
          value={jobFilters.actorRole}
          onChange={(event) =>
            updateJobFilters({ actorRole: event.target.value })
          }
        >
          <option value="">{t("実行者ロールすべて")}</option>
          {jobActorRoleCounts.map((entry) => (
            <option key={entry.role} value={entry.role}>
              {`${entry.role} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外実行者ロールで絞り込み")}
          value={jobFilters.excludeActorRole}
          onChange={(event) =>
            updateJobFilters({ excludeActorRole: event.target.value })
          }
        >
          <option value="">{t("除外実行者ロールなし")}</option>
          {jobActorRoleCounts.map((entry) => (
            <option key={entry.role} value={entry.role}>
              {`${entry.role} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの最小入力文字数")}
          type="number"
          min="0"
          placeholder={t("入力文字数 ≥")}
          value={jobFilters.minMessageLength}
          onChange={(event) =>
            updateJobFilters({ minMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大入力文字数")}
          type="number"
          min="0"
          placeholder={t("入力文字数 ≤")}
          value={jobFilters.maxMessageLength}
          onChange={(event) =>
            updateJobFilters({ maxMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小レシピ名文字数")}
          type="number"
          min="0"
          placeholder={t("レシピ名文字数 ≥")}
          value={jobFilters.minRecipeNameLength}
          onChange={(event) =>
            updateJobFilters({ minRecipeNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大レシピ名文字数")}
          type="number"
          min="0"
          placeholder={t("レシピ名文字数 ≤")}
          value={jobFilters.maxRecipeNameLength}
          onChange={(event) =>
            updateJobFilters({ maxRecipeNameLength: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの開始記録の有無で絞り込み")}
          value={jobFilters.startedPresence}
          onChange={(event) =>
            updateJobFilters({ startedPresence: event.target.value })
          }
        >
          <option value="">{t("開始記録すべて")}</option>
          {(
            [
              ["with", true, t("開始記録あり")],
              ["without", false, t("開始記録なし")],
            ] as const
          ).map(([value, hasStarted, label]) => {
            const count = jobStartedPresenceCounts.find(
              (entry) => entry.hasStarted === hasStarted,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの終了記録の有無で絞り込み")}
          value={jobFilters.finishedPresence}
          onChange={(event) =>
            updateJobFilters({ finishedPresence: event.target.value })
          }
        >
          <option value="">{t("終了記録すべて")}</option>
          {(
            [
              ["with", true, t("終了記録あり")],
              ["without", false, t("終了記録なし")],
            ] as const
          ).map(([value, hasFinished, label]) => {
            const count = jobFinishedPresenceCounts.find(
              (entry) => entry.hasFinished === hasFinished,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの複合区分で絞り込み")}
          value={jobFilters.category}
          onChange={(event) =>
            updateJobFilters({ category: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              ["active-no-error", t("実行中・待機中／エラーなし")],
              ["active-error", t("実行中・待機中／エラーあり")],
              ["finished-no-error", t("終了済み／エラーなし")],
              ["finished-error", t("終了済み／エラーあり")],
            ] as const
          ).map(([category, label]) => {
            const count = jobCategoryCounts.find(
              (entry) => entry.category === category,
            )?.count;
            return (
              <option key={category} value={category}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外複合区分で絞り込み")}
          value={jobFilters.excludeCategory}
          onChange={(event) =>
            updateJobFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              ["active-no-error", t("実行中・待機中／エラーなし")],
              ["active-error", t("実行中・待機中／エラーあり")],
              ["finished-no-error", t("終了済み／エラーなし")],
              ["finished-error", t("終了済み／エラーあり")],
            ] as const
          ).map(([category, label]) => {
            const count = jobCategoryCounts.find(
              (entry) => entry.category === category,
            )?.count;
            return (
              <option key={category} value={category}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの投入年月で絞り込み")}
          value={jobFilters.createdMonth}
          onChange={(event) =>
            updateJobFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("投入年月すべて")}</option>
          {jobCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入年月で絞り込み")}
          value={jobFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外投入年月なし")}</option>
          {jobCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの開始年月で絞り込み")}
          value={jobFilters.startedMonth}
          onChange={(event) =>
            updateJobFilters({ startedMonth: event.target.value })
          }
        >
          <option value="">{t("開始年月すべて")}</option>
          {jobStartedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外開始年月で絞り込み")}
          value={jobFilters.excludeStartedMonth}
          onChange={(event) =>
            updateJobFilters({ excludeStartedMonth: event.target.value })
          }
        >
          <option value="">{t("除外開始年月なし")}</option>
          {jobStartedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの終了年月で絞り込み")}
          value={jobFilters.finishedMonth}
          onChange={(event) =>
            updateJobFilters({ finishedMonth: event.target.value })
          }
        >
          <option value="">{t("終了年月すべて")}</option>
          {jobFinishedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外終了年月で絞り込み")}
          value={jobFilters.excludeFinishedMonth}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedMonth: event.target.value })
          }
        >
          <option value="">{t("除外終了年月なし")}</option>
          {jobFinishedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {`${entry.month} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの最小ID文字数")}
          type="number"
          min="0"
          placeholder={t("ID文字数 ≥")}
          value={jobFilters.minIdLength}
          onChange={(event) =>
            updateJobFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大ID文字数")}
          type="number"
          min="0"
          placeholder={t("ID文字数 ≤")}
          value={jobFilters.maxIdLength}
          onChange={(event) =>
            updateJobFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小エラーメッセージ文字数")}
          type="number"
          min="0"
          placeholder={t("エラーメッセージ文字数 ≥")}
          value={jobFilters.minErrorLength}
          onChange={(event) =>
            updateJobFilters({ minErrorLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大エラーメッセージ文字数")}
          type="number"
          min="0"
          placeholder={t("エラーメッセージ文字数 ≤")}
          value={jobFilters.maxErrorLength}
          onChange={(event) =>
            updateJobFilters({ maxErrorLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小進捗メッセージ文字数")}
          type="number"
          min="0"
          placeholder={t("進捗メッセージ文字数 ≥")}
          value={jobFilters.minProgressMessageLength}
          onChange={(event) =>
            updateJobFilters({ minProgressMessageLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大進捗メッセージ文字数")}
          type="number"
          min="0"
          placeholder={t("進捗メッセージ文字数 ≤")}
          value={jobFilters.maxProgressMessageLength}
          onChange={(event) =>
            updateJobFilters({ maxProgressMessageLength: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの状態区分で絞り込み")}
          value={jobFilters.stateCategory}
          onChange={(event) =>
            updateJobFilters({ stateCategory: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {(
            [
              ["active-no-error-no-cancel", t("実行中・待機中／エラーなし／キャンセル要求なし")],
              ["active-no-error-cancel-requested", t("実行中・待機中／エラーなし／キャンセル要求あり")],
              ["active-error-no-cancel", t("実行中・待機中／エラーあり／キャンセル要求なし")],
              ["active-error-cancel-requested", t("実行中・待機中／エラーあり／キャンセル要求あり")],
              ["finished-no-error-no-cancel", t("終了済み／エラーなし／キャンセル要求なし")],
              ["finished-no-error-cancel-requested", t("終了済み／エラーなし／キャンセル要求あり")],
              ["finished-error-no-cancel", t("終了済み／エラーあり／キャンセル要求なし")],
              ["finished-error-cancel-requested", t("終了済み／エラーあり／キャンセル要求あり")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = jobStateCategoryCounts.find(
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
          aria-label={t("ジョブの除外状態区分で絞り込み")}
          value={jobFilters.excludeStateCategory}
          onChange={(event) =>
            updateJobFilters({ excludeStateCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {(
            [
              ["active-no-error-no-cancel", t("実行中・待機中／エラーなし／キャンセル要求なし")],
              ["active-no-error-cancel-requested", t("実行中・待機中／エラーなし／キャンセル要求あり")],
              ["active-error-no-cancel", t("実行中・待機中／エラーあり／キャンセル要求なし")],
              ["active-error-cancel-requested", t("実行中・待機中／エラーあり／キャンセル要求あり")],
              ["finished-no-error-no-cancel", t("終了済み／エラーなし／キャンセル要求なし")],
              ["finished-no-error-cancel-requested", t("終了済み／エラーなし／キャンセル要求あり")],
              ["finished-error-no-cancel", t("終了済み／エラーあり／キャンセル要求なし")],
              ["finished-error-cancel-requested", t("終了済み／エラーあり／キャンセル要求あり")],
            ] as const
          ).map(([stateCategory, label]) => {
            const count = jobStateCategoryCounts.find(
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
          aria-label={t("ジョブの投入曜日で絞り込み")}
          value={jobFilters.createdWeekday}
          onChange={(event) =>
            updateJobFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("投入曜日すべて")}</option>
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
            const count = jobCreatedWeekdayCounts.find(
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
          aria-label={t("ジョブの除外投入曜日で絞り込み")}
          value={jobFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外投入曜日なし")}</option>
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
            const count = jobCreatedWeekdayCounts.find(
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
          aria-label={t("ジョブの開始曜日で絞り込み")}
          value={jobFilters.startedWeekday}
          onChange={(event) =>
            updateJobFilters({ startedWeekday: event.target.value })
          }
        >
          <option value="">{t("開始曜日すべて")}</option>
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
            const count = jobStartedWeekdayCounts.find(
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
          aria-label={t("ジョブの除外開始曜日で絞り込み")}
          value={jobFilters.excludeStartedWeekday}
          onChange={(event) =>
            updateJobFilters({ excludeStartedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外開始曜日なし")}</option>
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
            const count = jobStartedWeekdayCounts.find(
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
          aria-label={t("ジョブの終了曜日で絞り込み")}
          value={jobFilters.finishedWeekday}
          onChange={(event) =>
            updateJobFilters({ finishedWeekday: event.target.value })
          }
        >
          <option value="">{t("終了曜日すべて")}</option>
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
            const count = jobFinishedWeekdayCounts.find(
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
          aria-label={t("ジョブの除外終了曜日で絞り込み")}
          value={jobFilters.excludeFinishedWeekday}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外終了曜日なし")}</option>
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
            const count = jobFinishedWeekdayCounts.find(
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
          aria-label={t("ジョブの投入日で絞り込み")}
          value={jobFilters.createdDay}
          onChange={(event) =>
            updateJobFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("投入日すべて")}</option>
          {jobCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入日で絞り込み")}
          value={jobFilters.excludeCreatedDay}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外投入日なし")}</option>
          {jobCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの開始日で絞り込み")}
          value={jobFilters.startedDay}
          onChange={(event) =>
            updateJobFilters({ startedDay: event.target.value })
          }
        >
          <option value="">{t("開始日すべて")}</option>
          {jobStartedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外開始日で絞り込み")}
          value={jobFilters.excludeStartedDay}
          onChange={(event) =>
            updateJobFilters({ excludeStartedDay: event.target.value })
          }
        >
          <option value="">{t("除外開始日なし")}</option>
          {jobStartedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの終了日で絞り込み")}
          value={jobFilters.finishedDay}
          onChange={(event) =>
            updateJobFilters({ finishedDay: event.target.value })
          }
        >
          <option value="">{t("終了日すべて")}</option>
          {jobFinishedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外終了日で絞り込み")}
          value={jobFilters.excludeFinishedDay}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedDay: event.target.value })
          }
        >
          <option value="">{t("除外終了日なし")}</option>
          {jobFinishedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {`${entry.day} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの最小合計文字数")}
          type="number"
          min="0"
          placeholder={t("合計文字数 ≥")}
          value={jobFilters.minTotalLength}
          onChange={(event) =>
            updateJobFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大合計文字数")}
          type="number"
          min="0"
          placeholder={t("合計文字数 ≤")}
          value={jobFilters.maxTotalLength}
          onChange={(event) =>
            updateJobFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小最長項目文字数")}
          type="number"
          min="0"
          placeholder={t("最長項目文字数 ≥")}
          value={jobFilters.minLongestLength}
          onChange={(event) =>
            updateJobFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大最長項目文字数")}
          type="number"
          min="0"
          placeholder={t("最長項目文字数 ≤")}
          value={jobFilters.maxLongestLength}
          onChange={(event) =>
            updateJobFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小レシピID文字数")}
          type="number"
          min="0"
          placeholder={t("レシピID文字数 ≥")}
          value={jobFilters.minRecipeIdLength}
          onChange={(event) =>
            updateJobFilters({ minRecipeIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大レシピID文字数")}
          type="number"
          min="0"
          placeholder={t("レシピID文字数 ≤")}
          value={jobFilters.maxRecipeIdLength}
          onChange={(event) =>
            updateJobFilters({ maxRecipeIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの詳細区分で絞り込み")}
          value={jobFilters.detailCategory}
          onChange={(event) =>
            updateJobFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり")],
              ["active-no-error-no-cancel-no-actor", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし")],
              ["active-no-error-cancel-requested-actor", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり")],
              ["active-no-error-cancel-requested-no-actor", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし")],
              ["active-error-no-cancel-actor", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり")],
              ["active-error-no-cancel-no-actor", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし")],
              ["active-error-cancel-requested-actor", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり")],
              ["active-error-cancel-requested-no-actor", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし")],
              ["finished-no-error-no-cancel-actor", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり")],
              ["finished-no-error-no-cancel-no-actor", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし")],
              ["finished-no-error-cancel-requested-actor", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり")],
              ["finished-no-error-cancel-requested-no-actor", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし")],
              ["finished-error-no-cancel-actor", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり")],
              ["finished-error-no-cancel-no-actor", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし")],
              ["finished-error-cancel-requested-actor", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり")],
              ["finished-error-cancel-requested-no-actor", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = jobDetailCategoryCounts.find(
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
          aria-label={t("ジョブの除外詳細区分で絞り込み")}
          value={jobFilters.excludeDetailCategory}
          onChange={(event) =>
            updateJobFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり")],
              ["active-no-error-no-cancel-no-actor", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし")],
              ["active-no-error-cancel-requested-actor", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり")],
              ["active-no-error-cancel-requested-no-actor", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし")],
              ["active-error-no-cancel-actor", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり")],
              ["active-error-no-cancel-no-actor", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし")],
              ["active-error-cancel-requested-actor", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり")],
              ["active-error-cancel-requested-no-actor", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし")],
              ["finished-no-error-no-cancel-actor", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり")],
              ["finished-no-error-no-cancel-no-actor", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし")],
              ["finished-no-error-cancel-requested-actor", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり")],
              ["finished-no-error-cancel-requested-no-actor", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし")],
              ["finished-error-no-cancel-actor", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり")],
              ["finished-error-no-cancel-no-actor", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし")],
              ["finished-error-cancel-requested-actor", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり")],
              ["finished-error-cancel-requested-no-actor", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし")],
            ] as const
          ).map(([detailCategory, label]) => {
            const count = jobDetailCategoryCounts.find(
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
          aria-label={t("ジョブの投入時で絞り込み")}
          value={jobFilters.createdHour}
          onChange={(event) =>
            updateJobFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("投入時すべて")}</option>
          {jobCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入時で絞り込み")}
          value={jobFilters.excludeCreatedHour}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外投入時なし")}</option>
          {jobCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの開始時で絞り込み")}
          value={jobFilters.startedHour}
          onChange={(event) =>
            updateJobFilters({ startedHour: event.target.value })
          }
        >
          <option value="">{t("開始時すべて")}</option>
          {jobStartedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外開始時で絞り込み")}
          value={jobFilters.excludeStartedHour}
          onChange={(event) =>
            updateJobFilters({ excludeStartedHour: event.target.value })
          }
        >
          <option value="">{t("除外開始時なし")}</option>
          {jobStartedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの終了時で絞り込み")}
          value={jobFilters.finishedHour}
          onChange={(event) =>
            updateJobFilters({ finishedHour: event.target.value })
          }
        >
          <option value="">{t("終了時すべて")}</option>
          {jobFinishedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外終了時で絞り込み")}
          value={jobFilters.excludeFinishedHour}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedHour: event.target.value })
          }
        >
          <option value="">{t("除外終了時なし")}</option>
          {jobFinishedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {`${entry.hour} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの入力とレシピ名とIDとレシピIDの合計最小文字数")}
          type="number"
          min="0"
          placeholder={t("合計（ID含む）文字数 ≥")}
          value={jobFilters.minCombinedLength}
          onChange={(event) =>
            updateJobFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの入力とレシピ名とIDとレシピIDの合計最大文字数")}
          type="number"
          min="0"
          placeholder={t("合計（ID含む）文字数 ≤")}
          value={jobFilters.maxCombinedLength}
          onChange={(event) =>
            updateJobFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最短項目の最小文字数")}
          type="number"
          min="0"
          placeholder={t("最短項目文字数 ≥")}
          value={jobFilters.minShortestLength}
          onChange={(event) =>
            updateJobFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最短項目の最大文字数")}
          type="number"
          min="0"
          placeholder={t("最短項目文字数 ≤")}
          value={jobFilters.maxShortestLength}
          onChange={(event) =>
            updateJobFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの拡張区分で絞り込み")}
          value={jobFilters.extendedCategory}
          onChange={(event) =>
            updateJobFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["active-no-error-no-cancel-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["active-no-error-no-cancel-no-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["active-no-error-no-cancel-no-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["active-no-error-cancel-requested-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["active-no-error-cancel-requested-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["active-no-error-cancel-requested-no-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["active-no-error-cancel-requested-no-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["active-error-no-cancel-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["active-error-no-cancel-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["active-error-no-cancel-no-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["active-error-no-cancel-no-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["active-error-cancel-requested-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["active-error-cancel-requested-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["active-error-cancel-requested-no-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["active-error-cancel-requested-no-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["finished-no-error-no-cancel-actor-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["finished-no-error-no-cancel-actor-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["finished-no-error-no-cancel-no-actor-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["finished-no-error-no-cancel-no-actor-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["finished-no-error-cancel-requested-actor-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["finished-no-error-cancel-requested-actor-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["finished-error-no-cancel-actor-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["finished-error-no-cancel-actor-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["finished-error-no-cancel-no-actor-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["finished-error-no-cancel-no-actor-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["finished-error-cancel-requested-actor-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["finished-error-cancel-requested-actor-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["finished-error-cancel-requested-no-actor-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["finished-error-cancel-requested-no-actor-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = jobExtendedCategoryCounts.find(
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
          aria-label={t("ジョブの除外拡張区分で絞り込み")}
          value={jobFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateJobFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["active-no-error-no-cancel-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["active-no-error-no-cancel-no-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["active-no-error-no-cancel-no-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["active-no-error-cancel-requested-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["active-no-error-cancel-requested-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["active-no-error-cancel-requested-no-actor-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["active-no-error-cancel-requested-no-actor-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["active-error-no-cancel-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["active-error-no-cancel-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["active-error-no-cancel-no-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["active-error-no-cancel-no-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["active-error-cancel-requested-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["active-error-cancel-requested-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["active-error-cancel-requested-no-actor-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["active-error-cancel-requested-no-actor-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["finished-no-error-no-cancel-actor-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["finished-no-error-no-cancel-actor-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["finished-no-error-no-cancel-no-actor-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["finished-no-error-no-cancel-no-actor-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["finished-no-error-cancel-requested-actor-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["finished-no-error-cancel-requested-actor-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし")],
              ["finished-error-no-cancel-actor-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり")],
              ["finished-error-no-cancel-actor-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし")],
              ["finished-error-no-cancel-no-actor-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり")],
              ["finished-error-no-cancel-no-actor-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし")],
              ["finished-error-cancel-requested-actor-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり")],
              ["finished-error-cancel-requested-actor-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし")],
              ["finished-error-cancel-requested-no-actor-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり")],
              ["finished-error-cancel-requested-no-actor-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし")],
            ] as const
          ).map(([extendedCategory, label]) => {
            const count = jobExtendedCategoryCounts.find(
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
          aria-label={t("ジョブの投入分で絞り込み")}
          value={jobFilters.createdMinute}
          onChange={(event) =>
            updateJobFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("投入分すべて")}</option>
          {jobCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入分で絞り込み")}
          value={jobFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外投入分なし")}</option>
          {jobCreatedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの開始分で絞り込み")}
          value={jobFilters.startedMinute}
          onChange={(event) =>
            updateJobFilters({ startedMinute: event.target.value })
          }
        >
          <option value="">{t("開始分すべて")}</option>
          {jobStartedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外開始分で絞り込み")}
          value={jobFilters.excludeStartedMinute}
          onChange={(event) =>
            updateJobFilters({ excludeStartedMinute: event.target.value })
          }
        >
          <option value="">{t("除外開始分なし")}</option>
          {jobStartedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの終了分で絞り込み")}
          value={jobFilters.finishedMinute}
          onChange={(event) =>
            updateJobFilters({ finishedMinute: event.target.value })
          }
        >
          <option value="">{t("終了分すべて")}</option>
          {jobFinishedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外終了分で絞り込み")}
          value={jobFilters.excludeFinishedMinute}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedMinute: event.target.value })
          }
        >
          <option value="">{t("除外終了分なし")}</option>
          {jobFinishedMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {`${entry.minute} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの文字数差の最小値")}
          type="number"
          min="0"
          placeholder={t("文字数差の最小値")}
          value={jobFilters.minLengthSpread}
          onChange={(event) =>
            updateJobFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの文字数差の最大値")}
          type="number"
          min="0"
          placeholder={t("文字数差の最大値")}
          value={jobFilters.maxLengthSpread}
          onChange={(event) =>
            updateJobFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの全区分で絞り込み")}
          value={jobFilters.fullCategory}
          onChange={(event) =>
            updateJobFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-no-cancel-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-no-cancel-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-no-cancel-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-no-cancel-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-no-cancel-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-no-cancel-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-no-cancel-no-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-no-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-error-no-cancel-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-error-no-cancel-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-error-no-cancel-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-error-no-cancel-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-error-no-cancel-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-error-no-cancel-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-error-no-cancel-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-error-no-cancel-no-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-error-cancel-requested-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-error-cancel-requested-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-error-cancel-requested-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-error-cancel-requested-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-error-cancel-requested-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-error-cancel-requested-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-error-cancel-requested-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-error-cancel-requested-no-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-no-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-no-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-no-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-no-cancel-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-no-cancel-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-no-cancel-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-no-cancel-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-no-cancel-no-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-no-cancel-no-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-no-cancel-no-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-no-cancel-no-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-cancel-requested-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-cancel-requested-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-cancel-requested-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-cancel-requested-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-cancel-requested-no-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-cancel-requested-no-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-cancel-requested-no-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-cancel-requested-no-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = jobFullCategoryCounts.find(
              (entry) => entry.category === fullCategory,
            )?.count;
            return (
              <option key={fullCategory} value={fullCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの除外全区分で絞り込み")}
          value={jobFilters.excludeFullCategory}
          onChange={(event) =>
            updateJobFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {(
            [
              ["active-no-error-no-cancel-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-no-cancel-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-no-cancel-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-no-cancel-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-no-cancel-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-no-cancel-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-no-cancel-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-no-cancel-no-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-no-error-cancel-requested-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-no-error-cancel-requested-no-actor-compact-recipe-compact", t("実行中・待機中／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-error-no-cancel-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-error-no-cancel-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-error-no-cancel-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-error-no-cancel-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-error-no-cancel-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-error-no-cancel-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-error-no-cancel-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-error-no-cancel-no-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["active-error-cancel-requested-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["active-error-cancel-requested-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["active-error-cancel-requested-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["active-error-cancel-requested-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["active-error-cancel-requested-no-actor-spaced-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["active-error-cancel-requested-no-actor-spaced-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["active-error-cancel-requested-no-actor-compact-recipe-spaced", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["active-error-cancel-requested-no-actor-compact-recipe-compact", t("実行中・待機中／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-no-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-no-cancel-no-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-no-cancel-no-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-spaced-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-spaced-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-no-error-cancel-requested-no-actor-compact-recipe-spaced", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-no-error-cancel-requested-no-actor-compact-recipe-compact", t("終了済み／エラーなし／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-no-cancel-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-no-cancel-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-no-cancel-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-no-cancel-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-no-cancel-no-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-no-cancel-no-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-no-cancel-no-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-no-cancel-no-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求なし／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-cancel-requested-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-cancel-requested-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-cancel-requested-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-cancel-requested-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録あり／入力の空白なし／レシピ名の空白なし")],
              ["finished-error-cancel-requested-no-actor-spaced-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白あり")],
              ["finished-error-cancel-requested-no-actor-spaced-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白あり／レシピ名の空白なし")],
              ["finished-error-cancel-requested-no-actor-compact-recipe-spaced", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白あり")],
              ["finished-error-cancel-requested-no-actor-compact-recipe-compact", t("終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし")],
            ] as const
          ).map(([fullCategory, label]) => {
            const count = jobFullCategoryCounts.find(
              (entry) => entry.category === fullCategory,
            )?.count;
            return (
              <option key={fullCategory} value={fullCategory}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("ジョブの投入秒で絞り込み")}
          value={jobFilters.createdSecond}
          onChange={(event) =>
            updateJobFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("投入秒すべて")}</option>
          {jobCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外投入秒で絞り込み")}
          value={jobFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateJobFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外投入秒なし")}</option>
          {jobCreatedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの開始秒で絞り込み")}
          value={jobFilters.startedSecond}
          onChange={(event) =>
            updateJobFilters({ startedSecond: event.target.value })
          }
        >
          <option value="">{t("開始秒すべて")}</option>
          {jobStartedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外開始秒で絞り込み")}
          value={jobFilters.excludeStartedSecond}
          onChange={(event) =>
            updateJobFilters({ excludeStartedSecond: event.target.value })
          }
        >
          <option value="">{t("除外開始秒なし")}</option>
          {jobStartedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの終了秒で絞り込み")}
          value={jobFilters.finishedSecond}
          onChange={(event) =>
            updateJobFilters({ finishedSecond: event.target.value })
          }
        >
          <option value="">{t("終了秒すべて")}</option>
          {jobFinishedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("ジョブの除外終了秒で絞り込み")}
          value={jobFilters.excludeFinishedSecond}
          onChange={(event) =>
            updateJobFilters({ excludeFinishedSecond: event.target.value })
          }
        >
          <option value="">{t("除外終了秒なし")}</option>
          {jobFinishedSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {`${entry.second} (${entry.count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("ジョブの中央値項目の最小文字数")}
          type="number"
          min="0"
          placeholder={t("中央値項目文字数 ≥")}
          value={jobFilters.minMedianLength}
          onChange={(event) =>
            updateJobFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの中央値項目の最大文字数")}
          type="number"
          min="0"
          placeholder={t("中央値項目文字数 ≤")}
          value={jobFilters.maxMedianLength}
          onChange={(event) =>
            updateJobFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの入力の単語数の最小値")}
          type="number"
          min="0"
          placeholder={t("入力の単語数 ≥")}
          value={jobFilters.minMessageWords}
          onChange={(event) =>
            updateJobFilters({ minMessageWords: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの入力の単語数の最大値")}
          type="number"
          min="0"
          placeholder={t("入力の単語数 ≤")}
          value={jobFilters.maxMessageWords}
          onChange={(event) =>
            updateJobFilters({ maxMessageWords: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最小所要時間（秒）")}
          type="number"
          min="0"
          placeholder={t("所要時間（秒）≥")}
          value={jobFilters.minDurationSeconds}
          onChange={(event) =>
            updateJobFilters({ minDurationSeconds: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブの最大所要時間（秒）")}
          type="number"
          min="0"
          placeholder={t("所要時間（秒）≤")}
          value={jobFilters.maxDurationSeconds}
          onChange={(event) =>
            updateJobFilters({ maxDurationSeconds: event.target.value })
          }
        />
        <select
          aria-label={t("ジョブの並び順")}
          value={jobFilters.sort}
          onChange={(event) =>
            updateJobFilters({ sort: event.target.value })
          }
        >
          <option value="created-desc">{t("投入の新しい順")}</option>
          <option value="created-asc">{t("投入の古い順")}</option>
          <option value="finished-desc">{t("終了の新しい順")}</option>
          <option value="finished-asc">{t("終了の古い順")}</option>
          <option value="status">{t("状態順")}</option>
          <option value="duration-desc">{t("所要時間の長い順")}</option>
          <option value="duration-asc">{t("所要時間の短い順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="recipe-asc">{t("レシピ名の昇順")}</option>
          <option value="recipe-desc">{t("レシピ名の降順")}</option>
          <option value="progress-desc">{t("進捗の高い順")}</option>
          <option value="progress-asc">{t("進捗の低い順")}</option>
          <option value="started-desc">{t("開始の新しい順")}</option>
          <option value="started-asc">{t("開始の古い順")}</option>
          <option value="wait-desc">{t("待ち時間の長い順")}</option>
          <option value="wait-asc">{t("待ち時間の短い順")}</option>
          <option value="message-asc">{t("入力の昇順")}</option>
          <option value="message-desc">{t("入力の降順")}</option>
          <option value="message-length-asc">{t("入力の短い順")}</option>
          <option value="message-length-desc">{t("入力の長い順")}</option>
          <option value="recipe-name-length-asc">
            {t("レシピ名の短い順")}
          </option>
          <option value="recipe-name-length-desc">
            {t("レシピ名の長い順")}
          </option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="active-first">{t("実行中・待機中を優先")}</option>
          <option value="finished-first">{t("終了済みを優先")}</option>
          <option value="error-first">{t("エラーありを優先")}</option>
          <option value="no-error-first">{t("エラーなしを優先")}</option>
          <option value="stage">{t("進捗段階順")}</option>
          <option value="category">{t("複合区分順")}</option>
          <option value="category-desc">{t("複合区分逆順")}</option>
          <option value="created-month-asc">{t("投入年月の古い順")}</option>
          <option value="created-month-desc">{t("投入年月の新しい順")}</option>
          <option value="started-month-asc">{t("開始年月の古い順")}</option>
          <option value="started-month-desc">{t("開始年月の新しい順")}</option>
          <option value="finished-month-asc">{t("終了年月の古い順")}</option>
          <option value="finished-month-desc">
            {t("終了年月の新しい順")}
          </option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="error-length-asc">
            {t("エラーメッセージの短い順")}
          </option>
          <option value="error-length-desc">
            {t("エラーメッセージの長い順")}
          </option>
          <option value="progress-message-length-asc">
            {t("進捗メッセージの短い順")}
          </option>
          <option value="progress-message-length-desc">
            {t("進捗メッセージの長い順")}
          </option>
          <option value="state-category">{t("状態区分順")}</option>
          <option value="state-category-desc">{t("状態区分逆順")}</option>
          <option value="created-weekday-asc">{t("投入曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("投入曜日の遅い順")}</option>
          <option value="started-weekday-asc">{t("開始曜日の早い順")}</option>
          <option value="started-weekday-desc">{t("開始曜日の遅い順")}</option>
          <option value="finished-weekday-asc">{t("終了曜日の早い順")}</option>
          <option value="finished-weekday-desc">{t("終了曜日の遅い順")}</option>
          <option value="created-day-asc">{t("投入日の早い順")}</option>
          <option value="created-day-desc">{t("投入日の遅い順")}</option>
          <option value="started-day-asc">{t("開始日の早い順")}</option>
          <option value="started-day-desc">{t("開始日の遅い順")}</option>
          <option value="finished-day-asc">{t("終了日の早い順")}</option>
          <option value="finished-day-desc">{t("終了日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="recipe-id-length-asc">{t("レシピIDの短い順")}</option>
          <option value="recipe-id-length-desc">{t("レシピIDの長い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("投入時の早い順")}</option>
          <option value="created-hour-desc">{t("投入時の遅い順")}</option>
          <option value="started-hour-asc">{t("開始時の早い順")}</option>
          <option value="started-hour-desc">{t("開始時の遅い順")}</option>
          <option value="finished-hour-asc">{t("終了時の早い順")}</option>
          <option value="finished-hour-desc">{t("終了時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("投入分の早い順")}</option>
          <option value="created-minute-desc">{t("投入分の遅い順")}</option>
          <option value="started-minute-asc">{t("開始分の早い順")}</option>
          <option value="started-minute-desc">{t("開始分の遅い順")}</option>
          <option value="finished-minute-asc">{t("終了分の早い順")}</option>
          <option value="finished-minute-desc">{t("終了分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-second-asc">{t("投入秒の早い順")}</option>
          <option value="created-second-desc">{t("投入秒の遅い順")}</option>
          <option value="started-second-asc">{t("開始秒の早い順")}</option>
          <option value="started-second-desc">{t("開始秒の遅い順")}</option>
          <option value="finished-second-asc">{t("終了秒の早い順")}</option>
          <option value="finished-second-desc">{t("終了秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="message-words-asc">{t("入力の単語数の少ない順")}</option>
          <option value="message-words-desc">{t("入力の単語数の多い順")}</option>
        </select>
        <select
          aria-label={t("ジョブの投入期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateJobFilters(
              jobListPeriodRange(event.target.value as JobListPeriod),
            );
          }}
        >
          <option value="">{t("投入期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("ジョブ投入開始日")}
          type="date"
          value={jobFilters.from}
          onChange={(event) =>
            updateJobFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブ投入終了日")}
          type="date"
          value={jobFilters.to}
          onChange={(event) => updateJobFilters({ to: event.target.value })}
        />
        <input
          aria-label={t("ジョブ開始開始日")}
          type="date"
          value={jobFilters.startedFrom}
          onChange={(event) =>
            updateJobFilters({ startedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブ開始終了日")}
          type="date"
          value={jobFilters.startedTo}
          onChange={(event) =>
            updateJobFilters({ startedTo: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブ終了開始日")}
          type="date"
          value={jobFilters.finishedFrom}
          onChange={(event) =>
            updateJobFilters({ finishedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("ジョブ終了終了日")}
          type="date"
          value={jobFilters.finishedTo}
          onChange={(event) =>
            updateJobFilters({ finishedTo: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          onClick={() => void refreshJobs()}
        >
          {t("取得")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeJobListFilterCount(jobFilters) === 0}
          onClick={() => setJobFilters(emptyJobListFilters)}
        >
          {t("条件をクリア")}
          {activeJobListFilterCount(jobFilters) > 0
            ? ` (${activeJobListFilterCount(jobFilters)})`
            : ""}
        </button>
      </div>
      {jobListFilterError(jobFilters) && (
        <p className="empty-state" role="alert">
          {jobListFilterError(jobFilters) === "status"
            ? t("状態と除外状態は違うものにしてください。")
            : jobListFilterError(jobFilters) === "duration"
              ? t("最小所要時間は最大所要時間以下にしてください。")
              : jobListFilterError(jobFilters) === "started-period"
                ? t("開始期間の開始日は終了日以前にしてください。")
                : jobListFilterError(jobFilters) === "overlap"
                  ? t("条件と除外条件は違うものにしてください。")
                  : jobListFilterError(jobFilters) === "progress"
                    ? t("最小進捗率は最大進捗率以下にしてください。")
                    : jobListFilterError(jobFilters) === "wait"
                      ? t("最小待ち時間は最大待ち時間以下にしてください。")
                      : jobListFilterError(jobFilters) === "lifecycle"
                        ? t("実行中・終了済みと状態の条件が矛盾しています。")
                        : jobListFilterError(jobFilters) ===
                            "finished-period"
                          ? t("終了期間の開始日は終了日以前にしてください。")
                          : jobListFilterError(jobFilters) === "length"
                            ? t("最小文字数は最大文字数以下にしてください。")
                            : jobListFilterError(jobFilters) === "presence"
                              ? t("開始・終了記録の有無と他の条件が矛盾しています。")
                              : jobListFilterError(jobFilters) === "category"
                                ? t("複合区分と他の条件が矛盾しています。")
                                : jobListFilterError(jobFilters) ===
                                    "state-category"
                                  ? t("状態区分と他の条件が矛盾しています。")
                                  : jobListFilterError(jobFilters) ===
                                      "detail-category"
                                    ? t("詳細区分と他の条件が矛盾しています。")
                                    : jobListFilterError(jobFilters) ===
                                        "extended-category"
                                      ? t("拡張区分と他の条件が矛盾しています。")
                                      : jobListFilterError(jobFilters) ===
                                          "created-minute"
                                        ? t("投入分と除外投入分は違うものにしてください。")
                                        : jobListFilterError(jobFilters) ===
                                            "started-minute"
                                          ? t("開始分と除外開始分・開始記録の条件を確認してください。")
                                          : jobListFilterError(
                                                jobFilters,
                                              ) === "finished-minute"
                                            ? t("終了分と除外終了分・終了記録の条件を確認してください。")
                                            : jobListFilterError(
                                                  jobFilters,
                                                ) === "length-spread"
                                              ? t("文字数差の範囲と個別の文字数範囲を確認してください。")
                                              : jobListFilterError(
                                                    jobFilters,
                                                  ) === "full-category"
                                                ? t("全区分と他の条件が矛盾しています。")
                                                : jobListFilterError(
                                                      jobFilters,
                                                    ) === "created-second"
                                                  ? t("投入秒と除外投入秒は違うものにしてください。")
                                                  : jobListFilterError(
                                                        jobFilters,
                                                      ) === "started-second"
                                                    ? t("開始秒と除外開始秒・開始記録の条件を確認してください。")
                                                    : jobListFilterError(
                                                          jobFilters,
                                                        ) ===
                                                        "finished-second"
                                                      ? t("終了秒と除外終了秒・終了記録の条件を確認してください。")
                                                      : jobListFilterError(
                                                            jobFilters,
                                                          ) ===
                                                          "median-length"
                                                        ? t("中央値項目の文字数の範囲と個別の文字数範囲を確認してください。")
                                                        : jobListFilterError(
                                                              jobFilters,
                                                            ) ===
                                                            "message-words"
                                                          ? t("入力の単語数の範囲と入力文字数・入力の空白の条件を確認してください。")
                              : t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {jobListStatus && (
        <p className="marketplace-status" role="status">{jobListStatus}</p>
      )}
      {jobRetention && (
        <p className="empty-state">
          {t("終了済みジョブの保持: {limit} / {days}{pruned}", {
            limit:
              jobRetention.maxJobs > 0
                ? t("最新 {count} 件まで", { count: jobRetention.maxJobs })
                : t("件数無制限"),
            days:
              jobRetention.retentionDays > 0
                ? t("{days} 日間", { days: jobRetention.retentionDays })
                : t("期間無制限"),
            pruned:
              jobRetention.totalPruned > 0
                ? t("（整理で累計 {count} 件を削除済み）", {
                    count: jobRetention.totalPruned,
                  })
                : "",
          })}
        </p>
      )}
      {!jobsLoaded ? (
        <p className="empty-state">
          {t("ジョブ履歴は「取得」で表示されます（完了・失敗・キャンセルは再起動後も残ります）。")}
        </p>
      ) : !jobsLoadFailed && jobHistory.length === 0 ? (
        <p className="empty-state">
          {activeJobListFilterCount(jobFilters) > 0
            ? t("条件に合うジョブはありません。")
            : t("ジョブはまだありません。")}
        </p>
      ) : jobHistory.length > 0 ? (
        <>
          <div className="history-grid">
            {jobHistory.slice(0, jobVisible).map((item) => (
              <button type="button" key={item.id} onClick={() => setJob(item)}>
                <b>
                  {item.status === "completed"
                    ? t("完了")
                    : item.status === "failed"
                      ? t("失敗")
                      : item.status === "cancelled"
                        ? t("キャンセル")
                        : item.status === "queued"
                          ? t("実行待ち")
                          : t("実行中")}
                </b>
                <small>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString(dateLocale)
                    : ""}
                  {item.recipeName ? ` · ${item.recipeName}` : ""}
                </small>
                <span>{item.error?.message || item.message || ""}</span>
              </button>
            ))}
          </div>
          {jobVisible < jobTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={jobLoadingMore}
                onClick={() => void showMoreJobs()}
              >
                {jobLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
