// 🖥️ 画面パネル（版履歴）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeVersionListFilterCount,
  emptyVersionListFilters,
  versionListFilterError,
  versionListPeriodRange,
} from "../version-list";
import type { VersionListPeriod } from "../version-list";
import type { AppView } from "../app-view";

export function VersionHistorySection({ view }: { view: AppView }) {
  const {
    allRecipes,
    currentVersion,
    dateLocale,
    recipeVersions,
    refreshVersions,
    restoreVersion,
    setVersionFilters,
    setVersionRecipeId,
    showMoreVersions,
    t,
    updateVersionFilters,
    versionCategoryCounts,
    versionCompleteCategoryCounts,
    versionDescriptionCounts,
    versionDetailCategoryCounts,
    versionExtendedCategoryCounts,
    versionFilters,
    versionFullCategoryCounts,
    versionLifecycleCounts,
    versionListStatus,
    versionLoadingMore,
    versionModuleCounts,
    versionMonthCounts,
    versionRecipeId,
    versionSavedDayCounts,
    versionSavedHourCounts,
    versionSavedMinuteCounts,
    versionSavedSecondCounts,
    versionSavedWeekdayCounts,
    versionSavedYearMonthCounts,
    versionSourceCounts,
    versionStateCounts,
    versionTagCounts,
    versionTagPresenceCounts,
    versionTimeoutCounts,
    versionTotal,
    versionTotalAll,
    versionVisible,
    versionYearCounts,
    versionsLoadFailed,
    versionsLoaded,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="version-history-title">
      <div className="section-title">
        <h2 id="version-history-title">VERSION HISTORY</h2>
        <b>{versionTotalAll} versions</b>
      </div>
      <div className="history-tools">
        <select
          aria-label={t("版履歴対象レシピ")}
          value={versionRecipeId}
          onChange={(event) => {
            setVersionRecipeId(event.target.value);
            void refreshVersions(event.target.value);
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
          type="search"
          autoComplete="off"
          aria-label={t("バージョン履歴検索")}
          placeholder={t("版番号・名前・タグ・モジュール…")}
          value={versionFilters.query}
          onChange={(event) =>
            updateVersionFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("バージョン履歴の検索対象")}
          value={versionFilters.match}
          onChange={(event) =>
            updateVersionFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="version">{t("版番号だけ")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="description">{t("説明だけ")}</option>
          <option value="tag">{t("タグだけ")}</option>
          <option value="module">{t("使用モジュールだけ")}</option>
          <option value="source">{t("種別だけ")}</option>
          <option value="state">{t("現在・過去だけ")}</option>
          <option value="restored">{t("復元元だけ")}</option>
          <option value="config">{t("ノード設定だけ")}</option>
        </select>
        <select
          aria-label={t("バージョン履歴の種別で絞り込み")}
          value={versionFilters.source}
          onChange={(event) =>
            updateVersionFilters({ source: event.target.value })
          }
        >
          <option value="">{t("種別すべて")}</option>
          {(["save", "restore"] as const).map((source) => {
            const count = versionSourceCounts.find(
              (entry) => entry.source === source,
            )?.count;
            const label = source === "save" ? t("通常保存") : t("復元");
            return (
              <option key={source} value={source}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の現在・過去で絞り込み")}
          value={versionFilters.state}
          onChange={(event) =>
            updateVersionFilters({ state: event.target.value })
          }
        >
          <option value="">{t("現在・過去すべて")}</option>
          {(["current", "past"] as const).map((state) => {
            const count = versionStateCounts.find(
              (entry) => entry.state === state,
            )?.count;
            const label = state === "current" ? t("現在の版") : t("過去の版");
            return (
              <option key={state} value={state}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の除外種別で絞り込み")}
          value={versionFilters.excludeSource}
          onChange={(event) =>
            updateVersionFilters({ excludeSource: event.target.value })
          }
        >
          <option value="">{t("除外種別なし")}</option>
          {(["save", "restore"] as const).map((source) => {
            const count = versionSourceCounts.find(
              (entry) => entry.source === source,
            )?.count;
            const label = source === "save" ? t("通常保存") : t("復元");
            return (
              <option key={source} value={source}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の除外現在・過去で絞り込み")}
          value={versionFilters.excludeState}
          onChange={(event) =>
            updateVersionFilters({ excludeState: event.target.value })
          }
        >
          <option value="">{t("除外現在・過去なし")}</option>
          {(["current", "past"] as const).map((state) => {
            const count = versionStateCounts.find(
              (entry) => entry.state === state,
            )?.count;
            const label = state === "current" ? t("現在の版") : t("過去の版");
            return (
              <option key={state} value={state}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の使用モジュールで絞り込み")}
          value={versionFilters.moduleId}
          onChange={(event) =>
            updateVersionFilters({ moduleId: event.target.value })
          }
        >
          <option value="">{t("使用モジュールすべて")}</option>
          {versionModuleCounts.map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴のタグで絞り込み")}
          value={versionFilters.tag}
          onChange={(event) =>
            updateVersionFilters({ tag: event.target.value })
          }
        >
          <option value="">{t("タグすべて")}</option>
          {versionTagCounts.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の除外モジュールで絞り込み")}
          value={versionFilters.excludeModuleId}
          onChange={(event) =>
            updateVersionFilters({ excludeModuleId: event.target.value })
          }
        >
          <option value="">{t("除外モジュールなし")}</option>
          {versionModuleCounts.map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の除外タグで絞り込み")}
          value={versionFilters.excludeTag}
          onChange={(event) =>
            updateVersionFilters({ excludeTag: event.target.value })
          }
        >
          <option value="">{t("除外タグなし")}</option>
          {versionTagCounts.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の説明の有無で絞り込み")}
          value={versionFilters.hasDescription}
          onChange={(event) =>
            updateVersionFilters({ hasDescription: event.target.value })
          }
        >
          <option value="">{t("説明の有無すべて")}</option>
          {([true, false] as const).map((hasDescription) => {
            const count = versionDescriptionCounts.find(
              (entry) => entry.hasDescription === hasDescription,
            )?.count;
            const label = hasDescription ? t("説明あり") : t("説明なし");
            return (
              <option key={String(hasDescription)} value={String(hasDescription)}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴のタグの有無で絞り込み")}
          value={versionFilters.hasTags}
          onChange={(event) =>
            updateVersionFilters({ hasTags: event.target.value })
          }
        >
          <option value="">{t("タグの有無すべて")}</option>
          {([true, false] as const).map((hasTags) => {
            const count = versionTagPresenceCounts.find(
              (entry) => entry.hasTags === hasTags,
            )?.count;
            const label = hasTags ? t("タグあり") : t("タグなし");
            return (
              <option key={String(hasTags)} value={String(hasTags)}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴のタイムアウト設定で絞り込み")}
          value={versionFilters.timeout}
          onChange={(event) =>
            updateVersionFilters({ timeout: event.target.value })
          }
        >
          <option value="">{t("タイムアウトすべて")}</option>
          {(["default", "unlimited", "limited"] as const).map((timeout) => {
            const count = versionTimeoutCounts.find(
              (entry) => entry.timeout === timeout,
            )?.count;
            const label =
              timeout === "default"
                ? t("サーバー既定のみ")
                : timeout === "unlimited"
                  ? t("タイムアウト無制限のみ")
                  : t("タイムアウト指定あり");
            return (
              <option key={timeout} value={timeout}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の除外タイムアウト設定で絞り込み")}
          value={versionFilters.excludeTimeout}
          onChange={(event) =>
            updateVersionFilters({ excludeTimeout: event.target.value })
          }
        >
          <option value="">{t("除外タイムアウトなし")}</option>
          {(["default", "unlimited", "limited"] as const).map((timeout) => {
            const count = versionTimeoutCounts.find(
              (entry) => entry.timeout === timeout,
            )?.count;
            const label =
              timeout === "default"
                ? t("サーバー既定のみ")
                : timeout === "unlimited"
                  ? t("タイムアウト無制限のみ")
                  : t("タイムアウト指定あり");
            return (
              <option key={timeout} value={timeout}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の保存年で絞り込み")}
          value={versionFilters.savedYear}
          onChange={(event) =>
            updateVersionFilters({ savedYear: event.target.value })
          }
        >
          <option value="">{t("保存年すべて")}</option>
          {versionYearCounts.map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の除外保存年で絞り込み")}
          value={versionFilters.excludeSavedYear}
          onChange={(event) =>
            updateVersionFilters({ excludeSavedYear: event.target.value })
          }
        >
          <option value="">{t("除外保存年なし")}</option>
          {versionYearCounts.map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の複合区分で絞り込み")}
          value={versionFilters.lifecycle}
          onChange={(event) =>
            updateVersionFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              "current-save",
              "current-restore",
              "past-save",
              "past-restore",
            ] as const
          ).map((lifecycle) => {
            const count = versionLifecycleCounts.find(
              (entry) => entry.lifecycle === lifecycle,
            )?.count;
            const text =
              lifecycle === "current-save"
                ? t("現在の版・通常保存")
                : lifecycle === "current-restore"
                  ? t("現在の版・復元")
                  : lifecycle === "past-save"
                    ? t("過去の版・通常保存")
                    : t("過去の版・復元");
            return (
              <option key={lifecycle} value={lifecycle}>
                {count === undefined ? text : `${text} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の除外複合区分で絞り込み")}
          value={versionFilters.excludeLifecycle}
          onChange={(event) =>
            updateVersionFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              "current-save",
              "current-restore",
              "past-save",
              "past-restore",
            ] as const
          ).map((lifecycle) => {
            const count = versionLifecycleCounts.find(
              (entry) => entry.lifecycle === lifecycle,
            )?.count;
            const text =
              lifecycle === "current-save"
                ? t("現在の版・通常保存")
                : lifecycle === "current-restore"
                  ? t("現在の版・復元")
                  : lifecycle === "past-save"
                    ? t("過去の版・通常保存")
                    : t("過去の版・復元");
            return (
              <option key={lifecycle} value={lifecycle}>
                {count === undefined ? text : `${text} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の保存月で絞り込み")}
          value={versionFilters.savedMonth}
          onChange={(event) =>
            updateVersionFilters({ savedMonth: event.target.value })
          }
        >
          <option value="">{t("保存月すべて")}</option>
          {versionMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の除外保存月で絞り込み")}
          value={versionFilters.excludeSavedMonth}
          onChange={(event) =>
            updateVersionFilters({ excludeSavedMonth: event.target.value })
          }
        >
          <option value="">{t("除外保存月なし")}</option>
          {versionMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {t("{month}月", { month: entry.month })} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の状態区分で絞り込み")}
          value={versionFilters.category}
          onChange={(event) =>
            updateVersionFilters({ category: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {(
            [
              "current-default",
              "current-unlimited",
              "current-limited",
              "past-default",
              "past-unlimited",
              "past-limited",
            ] as const
          ).map((category) => {
            const count = versionCategoryCounts.find(
              (entry) => entry.category === category,
            )?.count;
            const text =
              category === "current-default"
                ? t("現在の版・サーバー既定")
                : category === "current-unlimited"
                  ? t("現在の版・無制限")
                  : category === "current-limited"
                    ? t("現在の版・指定あり")
                    : category === "past-default"
                      ? t("過去の版・サーバー既定")
                      : category === "past-unlimited"
                        ? t("過去の版・無制限")
                        : t("過去の版・指定あり");
            return (
              <option key={category} value={category}>
                {count === undefined ? text : `${text} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の除外状態区分で絞り込み")}
          value={versionFilters.excludeCategory}
          onChange={(event) =>
            updateVersionFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {(
            [
              "current-default",
              "current-unlimited",
              "current-limited",
              "past-default",
              "past-unlimited",
              "past-limited",
            ] as const
          ).map((category) => {
            const count = versionCategoryCounts.find(
              (entry) => entry.category === category,
            )?.count;
            const text =
              category === "current-default"
                ? t("現在の版・サーバー既定")
                : category === "current-unlimited"
                  ? t("現在の版・無制限")
                  : category === "current-limited"
                    ? t("現在の版・指定あり")
                    : category === "past-default"
                      ? t("過去の版・サーバー既定")
                      : category === "past-unlimited"
                        ? t("過去の版・無制限")
                        : t("過去の版・指定あり");
            return (
              <option key={category} value={category}>
                {count === undefined ? text : `${text} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("バージョン履歴の保存年月で絞り込み")}
          value={versionFilters.savedYearMonth}
          onChange={(event) =>
            updateVersionFilters({ savedYearMonth: event.target.value })
          }
        >
          <option value="">{t("保存年月すべて")}</option>
          {versionSavedYearMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month} ({entry.count})
            </option>
          ))}
        </select>
        <select
          aria-label={t("バージョン履歴の除外保存年月で絞り込み")}
          value={versionFilters.excludeSavedYearMonth}
          onChange={(event) =>
            updateVersionFilters({
              excludeSavedYearMonth: event.target.value,
            })
          }
        >
          <option value="">{t("除外保存年月なし")}</option>
          {versionSavedYearMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month} ({entry.count})
            </option>
          ))}
        </select>
        {(
          [
            ["detailCategory", t("バージョン履歴の詳細状態区分で絞り込み"), t("詳細状態区分すべて")],
            ["excludeDetailCategory", t("バージョン履歴の除外詳細状態区分で絞り込み"), t("除外詳細状態区分なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {(
              [
                ["current-save-default", t("現在の版・通常保存・サーバー既定")],
                ["current-save-unlimited", t("現在の版・通常保存・無制限")],
                ["current-save-limited", t("現在の版・通常保存・指定あり")],
                ["current-restore-default", t("現在の版・復元・サーバー既定")],
                ["current-restore-unlimited", t("現在の版・復元・無制限")],
                ["current-restore-limited", t("現在の版・復元・指定あり")],
                ["past-save-default", t("過去の版・通常保存・サーバー既定")],
                ["past-save-unlimited", t("過去の版・通常保存・無制限")],
                ["past-save-limited", t("過去の版・通常保存・指定あり")],
                ["past-restore-default", t("過去の版・復元・サーバー既定")],
                ["past-restore-unlimited", t("過去の版・復元・無制限")],
                ["past-restore-limited", t("過去の版・復元・指定あり")],
              ] as const
            ).map(([detailCategory, text]) => {
              const count = versionDetailCategoryCounts.find(
                (entry) => entry.detailCategory === detailCategory,
              )?.count;
              return (
                <option key={detailCategory} value={detailCategory}>
                  {count === undefined ? text : `${text} (${count})`}
                </option>
              );
            })}
          </select>
        ))}
        {(
          [
            ["savedWeekday", t("バージョン履歴の保存曜日で絞り込み"), t("保存曜日すべて")],
            ["excludeSavedWeekday", t("バージョン履歴の除外保存曜日で絞り込み"), t("除外保存曜日なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {versionSavedWeekdayCounts.map((entry) => (
              <option key={entry.weekday} value={entry.weekday}>
                {
                  [t("日曜"), t("月曜"), t("火曜"), t("水曜"), t("木曜"), t("金曜"), t("土曜")][
                    entry.weekday
                  ]
                }{" "}
                ({entry.count})
              </option>
            ))}
          </select>
        ))}
        {(
          [
            ["savedDay", t("バージョン履歴の保存日で絞り込み"), t("保存日すべて")],
            ["excludeSavedDay", t("バージョン履歴の除外保存日で絞り込み"), t("除外保存日なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {versionSavedDayCounts.map((entry) => (
              <option key={entry.day} value={entry.day}>
                {t("{day}日", { day: entry.day })} ({entry.count})
              </option>
            ))}
          </select>
        ))}
        {(
          [
            ["extendedCategory", t("バージョン履歴の拡張区分で絞り込み"), t("拡張区分すべて")],
            ["excludeExtendedCategory", t("バージョン履歴の除外拡張区分で絞り込み"), t("除外拡張区分なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {(
              [
                ["current-save-default", t("現在の版・通常保存・サーバー既定")],
                ["current-save-unlimited", t("現在の版・通常保存・無制限")],
                ["current-save-limited", t("現在の版・通常保存・指定あり")],
                ["current-restore-default", t("現在の版・復元・サーバー既定")],
                ["current-restore-unlimited", t("現在の版・復元・無制限")],
                ["current-restore-limited", t("現在の版・復元・指定あり")],
                ["past-save-default", t("過去の版・通常保存・サーバー既定")],
                ["past-save-unlimited", t("過去の版・通常保存・無制限")],
                ["past-save-limited", t("過去の版・通常保存・指定あり")],
                ["past-restore-default", t("過去の版・復元・サーバー既定")],
                ["past-restore-unlimited", t("過去の版・復元・無制限")],
                ["past-restore-limited", t("過去の版・復元・指定あり")],
              ] as const
            ).flatMap(([detailCategory, text]) =>
              (
                [
                  ["described", t("説明あり")],
                  ["plain", t("説明なし")],
                ] as const
              ).map(([description, descriptionText]) => {
                const extendedCategory = `${detailCategory}-${description}`;
                const count = versionExtendedCategoryCounts.find(
                  (entry) => entry.extendedCategory === extendedCategory,
                )?.count;
                const label = `${text}・${descriptionText}`;
                return (
                  <option key={extendedCategory} value={extendedCategory}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              }),
            )}
          </select>
        ))}
        {(
          [
            ["savedHour", t("バージョン履歴の保存時で絞り込み"), t("保存時すべて")],
            ["excludeSavedHour", t("バージョン履歴の除外保存時で絞り込み"), t("除外保存時なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {versionSavedHourCounts.map((entry) => (
              <option key={entry.hour} value={entry.hour}>
                {t("{hour}時", { hour: entry.hour })} ({entry.count})
              </option>
            ))}
          </select>
        ))}
        {(
          [
            ["fullCategory", t("バージョン履歴の全区分で絞り込み"), t("全区分すべて")],
            ["excludeFullCategory", t("バージョン履歴の除外全区分で絞り込み"), t("除外全区分なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {(
              [
                ["current-save-default", t("現在の版・通常保存・サーバー既定")],
                ["current-save-unlimited", t("現在の版・通常保存・無制限")],
                ["current-save-limited", t("現在の版・通常保存・指定あり")],
                ["current-restore-default", t("現在の版・復元・サーバー既定")],
                ["current-restore-unlimited", t("現在の版・復元・無制限")],
                ["current-restore-limited", t("現在の版・復元・指定あり")],
                ["past-save-default", t("過去の版・通常保存・サーバー既定")],
                ["past-save-unlimited", t("過去の版・通常保存・無制限")],
                ["past-save-limited", t("過去の版・通常保存・指定あり")],
                ["past-restore-default", t("過去の版・復元・サーバー既定")],
                ["past-restore-unlimited", t("過去の版・復元・無制限")],
                ["past-restore-limited", t("過去の版・復元・指定あり")],
              ] as const
            ).flatMap(([detailCategory, text]) =>
              (
                [
                  ["described", t("説明あり")],
                  ["plain", t("説明なし")],
                ] as const
              ).flatMap(([description, descriptionText]) =>
                (
                  [
                    ["spaced", t("名前の空白あり")],
                    ["compact", t("名前の空白なし")],
                  ] as const
                ).map(([spacing, spacingText]) => {
                  const fullCategory = `${detailCategory}-${description}-${spacing}`;
                  const count = versionFullCategoryCounts.find(
                    (entry) => entry.fullCategory === fullCategory,
                  )?.count;
                  const label = `${text}・${descriptionText}・${spacingText}`;
                  return (
                    <option key={fullCategory} value={fullCategory}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
        ))}
        {(
          [
            ["savedMinute", t("バージョン履歴の保存分で絞り込み"), t("保存分すべて")],
            ["excludeSavedMinute", t("バージョン履歴の除外保存分で絞り込み"), t("除外保存分なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {versionSavedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={entry.minute}>
                {t("{minute}分", { minute: entry.minute })} ({entry.count})
              </option>
            ))}
          </select>
        ))}
        {(
          [
            ["completeCategory", t("バージョン履歴の完全区分で絞り込み"), t("完全区分すべて")],
            ["excludeCompleteCategory", t("バージョン履歴の除外完全区分で絞り込み"), t("除外完全区分なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {(
              [
                ["current-save-default", t("現在の版・通常保存・サーバー既定")],
                ["current-save-unlimited", t("現在の版・通常保存・無制限")],
                ["current-save-limited", t("現在の版・通常保存・指定あり")],
                ["current-restore-default", t("現在の版・復元・サーバー既定")],
                ["current-restore-unlimited", t("現在の版・復元・無制限")],
                ["current-restore-limited", t("現在の版・復元・指定あり")],
                ["past-save-default", t("過去の版・通常保存・サーバー既定")],
                ["past-save-unlimited", t("過去の版・通常保存・無制限")],
                ["past-save-limited", t("過去の版・通常保存・指定あり")],
                ["past-restore-default", t("過去の版・復元・サーバー既定")],
                ["past-restore-unlimited", t("過去の版・復元・無制限")],
                ["past-restore-limited", t("過去の版・復元・指定あり")],
              ] as const
            ).flatMap(([detailCategory, text]) =>
              (
                [
                  ["described", t("説明あり")],
                  ["plain", t("説明なし")],
                ] as const
              ).flatMap(([description, descriptionText]) =>
                (
                  [
                    ["spaced", t("名前の空白あり")],
                    ["compact", t("名前の空白なし")],
                  ] as const
                ).flatMap(([spacing, spacingText]) =>
                  (
                    [
                      ["tagged", t("タグあり")],
                      ["untagged", t("タグなし")],
                    ] as const
                  ).map(([tagging, taggingText]) => {
                    const completeCategory = `${detailCategory}-${description}-${spacing}-${tagging}`;
                    const count = versionCompleteCategoryCounts.find(
                      (entry) =>
                        entry.completeCategory === completeCategory,
                    )?.count;
                    const label = `${text}・${descriptionText}・${spacingText}・${taggingText}`;
                    return (
                      <option key={completeCategory} value={completeCategory}>
                        {count === undefined ? label : `${label} (${count})`}
                      </option>
                    );
                  }),
                ),
              ),
            )}
          </select>
        ))}
        {(
          [
            ["savedSecond", t("バージョン履歴の保存秒で絞り込み"), t("保存秒すべて")],
            ["excludeSavedSecond", t("バージョン履歴の除外保存秒で絞り込み"), t("除外保存秒なし")],
          ] as const
        ).map(([field, label, emptyLabel]) => (
          <select
            key={field}
            aria-label={label}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          >
            <option value="">{emptyLabel}</option>
            {versionSavedSecondCounts.map((entry) => (
              <option key={entry.second} value={entry.second}>
                {t("{second}秒", { second: entry.second })} ({entry.count})
              </option>
            ))}
          </select>
        ))}
        <select
          aria-label={t("バージョン履歴の並び順")}
          value={versionFilters.sort}
          onChange={(event) =>
            updateVersionFilters({ sort: event.target.value })
          }
        >
          <option value="version-desc">{t("版の新しい順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="version-asc">{t("版の古い順")}</option>
          <option value="saved-desc">{t("保存の新しい順")}</option>
          <option value="saved-asc">{t("保存の古い順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="steps-asc">{t("ステップの少ない順")}</option>
          <option value="steps-desc">{t("ステップの多い順")}</option>
          <option value="current">{t("現在の版を優先")}</option>
          <option value="tags-asc">{t("タグの少ない順")}</option>
          <option value="tags-desc">{t("タグの多い順")}</option>
          <option value="timeout-asc">{t("タイムアウトの短い順")}</option>
          <option value="timeout-desc">{t("タイムアウトの長い順")}</option>
          <option value="modules-asc">{t("使用モジュールの少ない順")}</option>
          <option value="modules-desc">{t("使用モジュールの多い順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="description-length-asc">
            {t("説明の短い順")}
          </option>
          <option value="description-length-desc">
            {t("説明の長い順")}
          </option>
          <option value="restored-first">{t("復元した版を優先")}</option>
          <option value="past-first">{t("過去の版を優先")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="saved-month-asc">{t("保存月の早い順")}</option>
          <option value="saved-month-desc">{t("保存月の遅い順")}</option>
          <option value="restored-from-asc">{t("復元元の小さい順")}</option>
          <option value="restored-from-desc">{t("復元元の大きい順")}</option>
          <option value="config-nodes-asc">
            {t("設定ノードの少ない順")}
          </option>
          <option value="config-nodes-desc">
            {t("設定ノードの多い順")}
          </option>
          <option value="tag-length-asc">{t("最長タグの短い順")}</option>
          <option value="tag-length-desc">{t("最長タグの長い順")}</option>
          <option value="category">{t("状態区分順")}</option>
          <option value="category-desc">{t("状態区分逆順")}</option>
          <option value="saved-year-month-asc">
            {t("保存年月の古い順")}
          </option>
          <option value="saved-year-month-desc">
            {t("保存年月の新しい順")}
          </option>
          <option value="module-id-length-asc">
            {t("最長モジュールIDの短い順")}
          </option>
          <option value="module-id-length-desc">
            {t("最長モジュールIDの長い順")}
          </option>
          <option value="config-length-asc">
            {t("設定文字数の少ない順")}
          </option>
          <option value="config-length-desc">
            {t("設定文字数の多い順")}
          </option>
          <option value="detail-category">{t("詳細状態区分順")}</option>
          <option value="detail-category-desc">
            {t("詳細状態区分逆順")}
          </option>
          <option value="saved-weekday-asc">
            {t("保存曜日の早い順")}
          </option>
          <option value="saved-weekday-desc">
            {t("保存曜日の遅い順")}
          </option>
          <option value="saved-day-asc">{t("保存日の早い順")}</option>
          <option value="saved-day-desc">{t("保存日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">
            {t("最長項目の短い順")}
          </option>
          <option value="longest-length-desc">
            {t("最長項目の長い順")}
          </option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">
            {t("拡張区分逆順")}
          </option>
          <option value="saved-hour-asc">{t("保存時の早い順")}</option>
          <option value="saved-hour-desc">{t("保存時の遅い順")}</option>
          <option value="shortest-length-asc">
            {t("最短項目の短い順")}
          </option>
          <option value="shortest-length-desc">
            {t("最短項目の長い順")}
          </option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="saved-minute-asc">{t("保存分の早い順")}</option>
          <option value="saved-minute-desc">{t("保存分の遅い順")}</option>
          <option value="length-spread-asc">
            {t("文字数差の小さい順")}
          </option>
          <option value="length-spread-desc">
            {t("文字数差の大きい順")}
          </option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">{t("完全区分逆順")}</option>
          <option value="saved-second-asc">{t("保存秒の早い順")}</option>
          <option value="saved-second-desc">{t("保存秒の遅い順")}</option>
          <option value="median-length-asc">
            {t("中央値項目の短い順")}
          </option>
          <option value="median-length-desc">
            {t("中央値項目の長い順")}
          </option>
          <option value="name-words-asc">
            {t("名前の単語数の少ない順")}
          </option>
          <option value="name-words-desc">
            {t("名前の単語数の多い順")}
          </option>
          <option value="description-words-asc">
            {t("説明の単語数の少ない順")}
          </option>
          <option value="description-words-desc">
            {t("説明の単語数の多い順")}
          </option>
        </select>
        <select
          aria-label={t("バージョン履歴の保存期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateVersionFilters(
              versionListPeriodRange(
                event.target.value as VersionListPeriod,
              ),
            );
          }}
        >
          <option value="">{t("保存期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="past7">{t("過去7日")}</option>
          <option value="past30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("バージョン履歴保存開始日")}
          type="date"
          value={versionFilters.from}
          onChange={(event) =>
            updateVersionFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴保存終了日")}
          type="date"
          value={versionFilters.to}
          onChange={(event) =>
            updateVersionFilters({ to: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小版")}
          type="number"
          min="1"
          placeholder={t("最小版")}
          value={versionFilters.minVersion}
          onChange={(event) =>
            updateVersionFilters({ minVersion: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大版")}
          type="number"
          min="1"
          placeholder={t("最大版")}
          value={versionFilters.maxVersion}
          onChange={(event) =>
            updateVersionFilters({ maxVersion: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小ステップ数")}
          type="number"
          min="0"
          max="24"
          placeholder={t("最小ステップ")}
          value={versionFilters.minSteps}
          onChange={(event) =>
            updateVersionFilters({ minSteps: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大ステップ数")}
          type="number"
          min="0"
          max="24"
          placeholder={t("最大ステップ")}
          value={versionFilters.maxSteps}
          onChange={(event) =>
            updateVersionFilters({ maxSteps: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小タグ数")}
          type="number"
          min="0"
          max="10"
          placeholder={t("最小タグ数")}
          value={versionFilters.minTags}
          onChange={(event) =>
            updateVersionFilters({ minTags: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大タグ数")}
          type="number"
          min="0"
          max="10"
          placeholder={t("最大タグ数")}
          value={versionFilters.maxTags}
          onChange={(event) =>
            updateVersionFilters({ maxTags: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小モジュール数")}
          type="number"
          min="0"
          max="24"
          placeholder={t("最小モジュール数")}
          value={versionFilters.minModules}
          onChange={(event) =>
            updateVersionFilters({ minModules: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大モジュール数")}
          type="number"
          min="0"
          max="24"
          placeholder={t("最大モジュール数")}
          value={versionFilters.maxModules}
          onChange={(event) =>
            updateVersionFilters({ maxModules: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小タイムアウト秒")}
          type="number"
          min="0"
          placeholder={t("最小タイムアウト秒")}
          value={versionFilters.minTimeoutSeconds}
          onChange={(event) =>
            updateVersionFilters({ minTimeoutSeconds: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大タイムアウト秒")}
          type="number"
          min="0"
          placeholder={t("最大タイムアウト秒")}
          value={versionFilters.maxTimeoutSeconds}
          onChange={(event) =>
            updateVersionFilters({ maxTimeoutSeconds: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小名前文字数")}
          type="number"
          min="0"
          placeholder={t("最小名前文字数")}
          value={versionFilters.minNameLength}
          onChange={(event) =>
            updateVersionFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大名前文字数")}
          type="number"
          min="0"
          placeholder={t("最大名前文字数")}
          value={versionFilters.maxNameLength}
          onChange={(event) =>
            updateVersionFilters({ maxNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小説明文字数")}
          type="number"
          min="0"
          placeholder={t("最小説明文字数")}
          value={versionFilters.minDescriptionLength}
          onChange={(event) =>
            updateVersionFilters({
              minDescriptionLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大説明文字数")}
          type="number"
          min="0"
          placeholder={t("最大説明文字数")}
          value={versionFilters.maxDescriptionLength}
          onChange={(event) =>
            updateVersionFilters({
              maxDescriptionLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小復元元")}
          type="number"
          min="1"
          placeholder={t("最小復元元")}
          value={versionFilters.minRestoredFrom}
          onChange={(event) =>
            updateVersionFilters({ minRestoredFrom: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大復元元")}
          type="number"
          min="1"
          placeholder={t("最大復元元")}
          value={versionFilters.maxRestoredFrom}
          onChange={(event) =>
            updateVersionFilters({ maxRestoredFrom: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小設定ノード数")}
          type="number"
          min="0" max="24"
          placeholder={t("最小設定ノード数")}
          value={versionFilters.minConfigNodes}
          onChange={(event) =>
            updateVersionFilters({ minConfigNodes: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大設定ノード数")}
          type="number"
          min="0" max="24"
          placeholder={t("最大設定ノード数")}
          value={versionFilters.maxConfigNodes}
          onChange={(event) =>
            updateVersionFilters({ maxConfigNodes: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小最長タグ文字数")}
          type="number"
          min="0" max="40"
          placeholder={t("最小最長タグ文字数")}
          value={versionFilters.minTagLength}
          onChange={(event) =>
            updateVersionFilters({ minTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大最長タグ文字数")}
          type="number"
          min="0" max="40"
          placeholder={t("最大最長タグ文字数")}
          value={versionFilters.maxTagLength}
          onChange={(event) =>
            updateVersionFilters({ maxTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小最長モジュールID文字数")}
          type="number"
          min="0" max="200"
          placeholder={t("最小最長モジュールID文字数")}
          value={versionFilters.minModuleIdLength}
          onChange={(event) =>
            updateVersionFilters({ minModuleIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大最長モジュールID文字数")}
          type="number"
          min="0" max="200"
          placeholder={t("最大最長モジュールID文字数")}
          value={versionFilters.maxModuleIdLength}
          onChange={(event) =>
            updateVersionFilters({ maxModuleIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最小設定文字数")}
          type="number"
          min="0"
          placeholder={t("最小設定文字数")}
          value={versionFilters.minConfigLength}
          onChange={(event) =>
            updateVersionFilters({ minConfigLength: event.target.value })
          }
        />
        <input
          aria-label={t("バージョン履歴の最大設定文字数")}
          type="number"
          min="0"
          placeholder={t("最大設定文字数")}
          value={versionFilters.maxConfigLength}
          onChange={(event) =>
            updateVersionFilters({ maxConfigLength: event.target.value })
          }
        />
        {(
          [
            ["minTotalLength", t("バージョン履歴の最小合計文字数"), t("最小合計文字数")],
            ["maxTotalLength", t("バージョン履歴の最大合計文字数"), t("最大合計文字数")],
            ["minLongestLength", t("バージョン履歴の最小最長項目文字数"), t("最小最長項目文字数")],
            ["maxLongestLength", t("バージョン履歴の最大最長項目文字数"), t("最大最長項目文字数")],
            ["minShortestLength", t("バージョン履歴の最小最短項目文字数"), t("最小最短項目文字数")],
            ["maxShortestLength", t("バージョン履歴の最大最短項目文字数"), t("最大最短項目文字数")],
            ["minLengthSpread", t("バージョン履歴の文字数差の下限"), t("文字数差の下限")],
            ["maxLengthSpread", t("バージョン履歴の文字数差の上限"), t("文字数差の上限")],
            ["minMedianLength", t("バージョン履歴の中央値項目文字数の下限"), t("中央値項目文字数の下限")],
            ["maxMedianLength", t("バージョン履歴の中央値項目文字数の上限"), t("中央値項目文字数の上限")],
            ["minNameWords", t("バージョン履歴の名前の単語数の下限"), t("名前の単語数の下限")],
            ["maxNameWords", t("バージョン履歴の名前の単語数の上限"), t("名前の単語数の上限")],
            ["minDescriptionWords", t("バージョン履歴の説明の単語数の下限"), t("説明の単語数の下限")],
            ["maxDescriptionWords", t("バージョン履歴の説明の単語数の上限"), t("説明の単語数の上限")],
          ] as const
        ).map(([field, label, placeholder]) => (
          <input
            key={field}
            aria-label={label}
            type="number"
            min="0"
            placeholder={placeholder}
            value={versionFilters[field]}
            onChange={(event) =>
              updateVersionFilters({ [field]: event.target.value })
            }
          />
        ))}
        <button
          type="button"
          className="secondary"
          disabled={!versionRecipeId}
          onClick={() => void refreshVersions(versionRecipeId)}
        >
          {t("取得")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeVersionListFilterCount(versionFilters) === 0}
          onClick={() => setVersionFilters(emptyVersionListFilters)}
        >
          {t("条件をクリア")}
          {activeVersionListFilterCount(versionFilters) > 0
            ? ` (${activeVersionListFilterCount(versionFilters)})`
            : ""}
        </button>
      </div>
      {versionListFilterError(versionFilters) === "period" && (
        <p className="empty-state" role="alert">
          {t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "version" && (
        <p className="empty-state" role="alert">
          {t("最小版は最大版以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "steps" && (
        <p className="empty-state" role="alert">
          {t("最小ステップ数は最大ステップ数以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "tags" && (
        <p className="empty-state" role="alert">
          {t("最小タグ数は最大タグ数以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "source" && (
        <p className="empty-state" role="alert">
          {t("種別と除外種別は別の種別にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "state" && (
        <p className="empty-state" role="alert">
          {t("現在・過去と除外現在・過去は別の状態にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "module" && (
        <p className="empty-state" role="alert">
          {t("使用モジュールと除外モジュールは別のモジュールにしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "tag" && (
        <p className="empty-state" role="alert">
          {t("タグと除外タグは別のタグにしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "timeout" && (
        <p className="empty-state" role="alert">
          {t("タイムアウト設定と除外タイムアウト設定は別の設定にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "year" && (
        <p className="empty-state" role="alert">
          {t("保存年と除外保存年は別の年にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "modules" && (
        <p className="empty-state" role="alert">
          {t("最小モジュール数は最大モジュール数以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "timeoutRange" && (
        <p className="empty-state" role="alert">
          {t("タイムアウト秒の範囲と設定を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "nameLength" && (
        <p className="empty-state" role="alert">
          {t("最小名前文字数は最大名前文字数以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "descriptionLength" && (
        <p className="empty-state" role="alert">
          {t("説明文字数の範囲と説明の有無を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "lifecycle" && (
        <p className="empty-state" role="alert">
          {t("複合区分と現在／過去・種別の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "month" && (
        <p className="empty-state" role="alert">
          {t("保存月と除外保存月は別の月にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "restoredFrom" && (
        <p className="empty-state" role="alert">
          {t("復元元の範囲と種別・複合区分を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "configNodes" && (
        <p className="empty-state" role="alert">
          {t("最小設定ノード数は最大設定ノード数以下にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "tagLength" && (
        <p className="empty-state" role="alert">
          {t("最長タグ文字数の範囲とタグの有無を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "category" && (
        <p className="empty-state" role="alert">
          {t("状態区分と現在／過去・タイムアウト設定・複合区分の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedYearMonth" && (
        <p className="empty-state" role="alert">
          {t("保存年月と除外保存年月・保存年・保存月の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "moduleIdLength" && (
        <p className="empty-state" role="alert">
          {t("最長モジュールID文字数の範囲とモジュール数の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "configLength" && (
        <p className="empty-state" role="alert">
          {t("設定文字数の範囲と設定ノード数の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "detailCategory" && (
        <p className="empty-state" role="alert">
          {t("状態区分と他の条件が矛盾しています。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedWeekday" && (
        <p className="empty-state" role="alert">
          {t("保存曜日と除外保存曜日は別の曜日にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedDay" && (
        <p className="empty-state" role="alert">
          {t("保存日と除外保存日・保存年月の条件を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "totalLength" && (
        <p className="empty-state" role="alert">
          {t("合計文字数の範囲と個別の文字数範囲を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "longestLength" && (
        <p className="empty-state" role="alert">
          {t("最長項目文字数の範囲と個別の文字数範囲を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "extendedCategory" && (
        <p className="empty-state" role="alert">
          {t("拡張区分と他の条件が矛盾しています。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedHour" && (
        <p className="empty-state" role="alert">
          {t("保存時と除外保存時は別の時にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "shortestLength" && (
        <p className="empty-state" role="alert">
          {t("最短項目文字数の範囲と個別の文字数範囲を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "fullCategory" && (
        <p className="empty-state" role="alert">
          {t("全区分と他の条件が矛盾しています。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedMinute" && (
        <p className="empty-state" role="alert">
          {t("保存分と除外保存分は別の分にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "lengthSpread" && (
        <p className="empty-state" role="alert">
          {t("文字数差の範囲と個別の文字数範囲を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "completeCategory" && (
        <p className="empty-state" role="alert">
          {t("完全区分と他の条件が矛盾しています。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "savedSecond" && (
        <p className="empty-state" role="alert">
          {t("保存秒と除外保存秒は別の秒にしてください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "medianLength" && (
        <p className="empty-state" role="alert">
          {t("中央値項目文字数の範囲と個別の文字数範囲を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "nameWords" && (
        <p className="empty-state" role="alert">
          {t("名前の単語数の範囲と名前文字数・名前の空白を見直してください。")}
        </p>
      )}
      {versionListFilterError(versionFilters) === "descriptionWords" && (
        <p className="empty-state" role="alert">
          {t("説明の単語数の範囲と説明文字数・説明の有無を見直してください。")}
        </p>
      )}
      {versionListStatus && (
        <p className="marketplace-status" role="status">
          {versionListStatus}
        </p>
      )}
      {versionRecipeId &&
      versionsLoaded &&
      !versionsLoadFailed &&
      recipeVersions.length === 0 ? (
        <p className="empty-state">
          {activeVersionListFilterCount(versionFilters) > 0
            ? t("条件に合うバージョンはありません。")
            : t("このレシピの版履歴はまだありません。")}
        </p>
      ) : recipeVersions.length > 0 ? (
        <>
          <div className="saved-grid">
            {recipeVersions.slice(0, versionVisible).map((entry) => (
              <article key={entry.version} className="trigger-card">
                <b>
                  v{entry.version}
                  {entry.version === currentVersion ? t("（現在）") : ""}
                  {entry.source === "restore"
                    ? t("（v{version} から復元）", {
                        version: entry.restoredFromVersion ?? "",
                      })
                    : ""}
                </b>
                <small>
                  {entry.recipe.name} · {entry.recipe.nodes.length} steps ·{" "}
                  {new Date(entry.savedAt).toLocaleString(dateLocale)}
                </small>
                {entry.version !== currentVersion && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => restoreVersion(entry.version)}
                  >
                    {t("この版へ復元")}
                  </button>
                )}
              </article>
            ))}
          </div>
          {versionVisible < versionTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={versionLoadingMore}
                onClick={() => void showMoreVersions()}
              >
                {versionLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
