// 🖥️ 画面パネル（保存済みレシピ）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeRecipeListFilterCount,
  emptyRecipeListFilters,
  recipeListFilterError,
  recipeListPageSize,
  recipeListPeriodRange,
} from "../recipe-list";
import type { RecipeListPeriod } from "../recipe-list";
import type { AppView } from "../app-view";

export function SavedRecipesSection({ view }: { view: AppView }) {
  const {
    duplicateRecipe,
    importRecipe,
    loadRecipe,
    recipeCounts,
    recipeFilters,
    recipeImportFile,
    recipeImportStatus,
    recipeModuleCounts,
    recipeTagCounts,
    recipeTotal,
    recipeTotalAll,
    recipeVisible,
    savedRecipes,
    setRecipeFilters,
    setRecipeImportFile,
    setRecipeVisible,
    t,
    togglePin,
    updateRecipeFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="saved-recipes-title">
      <div className="section-title">
        <h2 id="saved-recipes-title">SAVED RECIPES</h2>
        <b>{Math.min(recipeVisible, savedRecipes.length)} / {recipeTotal} recipes</b>
      </div>
      <div className="history-tools">
        <input
          id="recipe-search"
          type="search"
          autoComplete="off"
          aria-label={t("レシピ検索")}
          placeholder={t("キーワードで検索")}
          value={recipeFilters.query}
          onChange={(event) =>
            updateRecipeFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("レシピ検索の対象")}
          value={recipeFilters.match}
          onChange={(event) =>
            updateRecipeFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="description">{t("説明だけ")}</option>
          <option value="tag">{t("タグだけ")}</option>
          <option value="module">{t("使用モジュールだけ")}</option>
          <option value="id">{t("IDだけ")}</option>
          <option value="config">{t("ノード設定だけ")}</option>
        </select>
        <select
          aria-label={t("タグで絞り込み")}
          multiple
          value={recipeFilters.tags}
          onChange={(event) =>
            updateRecipeFilters({
              tags: [...event.target.selectedOptions].map(
                (option) => option.value,
              ),
            })
          }
        >
          {recipeTagCounts.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外タグで絞り込み")}
          multiple
          value={recipeFilters.excludeTags}
          onChange={(event) =>
            updateRecipeFilters({
              excludeTags: [...event.target.selectedOptions].map(
                (option) => option.value,
              ),
            })
          }
        >
          {recipeTagCounts.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag}（{entry.count}）
            </option>
          ))}
        </select>
        <label className="pinned-filter">
          <input
            type="checkbox"
            aria-label={t("お気に入りだけ表示")}
            checked={recipeFilters.pinnedOnly}
            onChange={(event) =>
              updateRecipeFilters({ pinnedOnly: event.target.checked })
            }
          />
          {t("お気に入りだけ")}
          {recipeCounts ? `（${recipeCounts.pinned}）` : ""}
        </label>
        <label className="pinned-filter">
          <input
            type="checkbox"
            aria-label={t("お気に入りでないものだけ表示")}
            checked={recipeFilters.unpinnedOnly}
            onChange={(event) =>
              updateRecipeFilters({ unpinnedOnly: event.target.checked })
            }
          />
          {t("お気に入りでないものだけ")}
          {recipeCounts ? `（${recipeCounts.unpinned}）` : ""}
        </label>
        <select
          aria-label={t("使用モジュールで絞り込み")}
          value={recipeFilters.moduleId}
          onChange={(event) =>
            updateRecipeFilters({ moduleId: event.target.value })
          }
        >
          <option value="">{t("モジュールすべて")}</option>
          {recipeModuleCounts.map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外モジュールで絞り込み")}
          value={recipeFilters.excludeModuleId}
          onChange={(event) =>
            updateRecipeFilters({ excludeModuleId: event.target.value })
          }
        >
          <option value="">{t("除外モジュールなし")}</option>
          {recipeModuleCounts.map((entry) => (
            <option key={entry.moduleId} value={entry.moduleId}>
              {entry.moduleId}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの並び順")}
          value={recipeFilters.sort}
          onChange={(event) =>
            updateRecipeFilters({ sort: event.target.value })
          }
        >
          <option value="pinned">{t("お気に入り優先")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="updated-desc">{t("更新の新しい順")}</option>
          <option value="updated-asc">{t("更新の古い順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="steps-asc">{t("ステップの少ない順")}</option>
          <option value="steps-desc">{t("ステップの多い順")}</option>
          <option value="created-desc">{t("作成の新しい順")}</option>
          <option value="created-asc">{t("作成の古い順")}</option>
          <option value="version-desc">{t("版の大きい順")}</option>
          <option value="version-asc">{t("版の小さい順")}</option>
          <option value="tags-asc">{t("タグの少ない順")}</option>
          <option value="tags-desc">{t("タグの多い順")}</option>
          <option value="modules-asc">{t("使用モジュールの少ない順")}</option>
          <option value="modules-desc">{t("使用モジュールの多い順")}</option>
          <option value="timeout-asc">{t("タイムアウトの短い順")}</option>
          <option value="timeout-desc">{t("タイムアウトの長い順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="description-length-asc">
            {t("説明の短い順")}
          </option>
          <option value="description-length-desc">
            {t("説明の長い順")}
          </option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="history-asc">{t("履歴の少ない順")}</option>
          <option value="history-desc">{t("履歴の多い順")}</option>
          <option value="pinned-at-desc">{t("ピン留めの新しい順")}</option>
          <option value="pinned-at-asc">{t("ピン留めの古い順")}</option>
          <option value="unpinned-first">
            {t("お気に入りでないものを優先")}
          </option>
          <option value="lifecycle">{t("レシピ複合区分順")}</option>
          <option value="lifecycle-desc">{t("レシピ複合区分逆順")}</option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="longest-tag-asc">{t("最長タグの短い順")}</option>
          <option value="longest-tag-desc">{t("最長タグの長い順")}</option>
          <option value="config-nodes-asc">
            {t("設定ノードの少ない順")}
          </option>
          <option value="config-nodes-desc">
            {t("設定ノードの多い順")}
          </option>
          <option value="restore-count-asc">{t("復元回数の少ない順")}</option>
          <option value="restore-count-desc">{t("復元回数の多い順")}</option>
          <option value="category">{t("レシピ状態区分順")}</option>
          <option value="category-desc">{t("レシピ状態区分逆順")}</option>
          <option value="created-year-month-asc">{t("作成年月の古い順")}</option>
          <option value="created-year-month-desc">{t("作成年月の新しい順")}</option>
          <option value="updated-year-month-asc">{t("更新年月の古い順")}</option>
          <option value="updated-year-month-desc">{t("更新年月の新しい順")}</option>
          <option value="created-weekday-asc">{t("作成曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("作成曜日の遅い順")}</option>
          <option value="updated-weekday-asc">{t("更新曜日の早い順")}</option>
          <option value="updated-weekday-desc">{t("更新曜日の遅い順")}</option>
          <option value="longest-module-id-asc">{t("最長モジュールIDの短い順")}</option>
          <option value="longest-module-id-desc">{t("最長モジュールIDの長い順")}</option>
          <option value="total-tag-length-asc">{t("タグ合計文字数の少ない順")}</option>
          <option value="total-tag-length-desc">{t("タグ合計文字数の多い順")}</option>
          <option value="config-length-asc">{t("設定文字数の少ない順")}</option>
          <option value="config-length-desc">{t("設定文字数の多い順")}</option>
          <option value="detail-category">{t("レシピ詳細区分順")}</option>
          <option value="detail-category-desc">{t("レシピ詳細区分逆順")}</option>
          <option value="created-day-asc">{t("作成日の早い順")}</option>
          <option value="created-day-desc">{t("作成日の遅い順")}</option>
          <option value="updated-day-asc">{t("更新日の早い順")}</option>
          <option value="updated-day-desc">{t("更新日の遅い順")}</option>
          <option value="total-length-asc">{t("合計文字数の短い順")}</option>
          <option value="total-length-desc">{t("合計文字数の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目文字数の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目文字数の長い順")}</option>
          <option value="extended-category">{t("レシピ拡張区分順")}</option>
          <option value="extended-category-desc">{t("レシピ拡張区分逆順")}</option>
          <option value="created-hour-asc">{t("作成時の早い順")}</option>
          <option value="created-hour-desc">{t("作成時の遅い順")}</option>
          <option value="updated-hour-asc">{t("更新時の早い順")}</option>
          <option value="updated-hour-desc">{t("更新時の遅い順")}</option>
          <option value="shortest-length-asc">{t("最短項目文字数の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目文字数の長い順")}</option>
          <option value="full-category">{t("レシピ全区分順")}</option>
          <option value="full-category-desc">{t("レシピ全区分逆順")}</option>
          <option value="created-minute-asc">{t("作成分の早い順")}</option>
          <option value="created-minute-desc">{t("作成分の遅い順")}</option>
          <option value="updated-minute-asc">{t("更新分の早い順")}</option>
          <option value="updated-minute-desc">{t("更新分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="complete-category">{t("レシピ完全区分順")}</option>
          <option value="complete-category-desc">
            {t("レシピ完全区分逆順")}
          </option>
          <option value="created-second-asc">{t("作成秒の早い順")}</option>
          <option value="created-second-desc">{t("作成秒の遅い順")}</option>
          <option value="updated-second-asc">{t("更新秒の早い順")}</option>
          <option value="updated-second-desc">{t("更新秒の遅い順")}</option>
          <option value="median-length-asc">
            {t("中央値項目文字数の短い順")}
          </option>
          <option value="median-length-desc">
            {t("中央値項目文字数の長い順")}
          </option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          <option value="description-words-asc">
            {t("説明の単語数の少ない順")}
          </option>
          <option value="description-words-desc">
            {t("説明の単語数の多い順")}
          </option>
        </select>
        <select
          aria-label={t("更新期間のプリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateRecipeFilters(
              recipeListPeriodRange(event.target.value as RecipeListPeriod),
            );
          }}
        >
          <option value="">{t("更新期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("更新開始日")}
          type="date"
          value={recipeFilters.updatedFrom}
          onChange={(event) =>
            updateRecipeFilters({ updatedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("更新終了日")}
          type="date"
          value={recipeFilters.updatedTo}
          onChange={(event) =>
            updateRecipeFilters({ updatedTo: event.target.value })
          }
        />
        <select
          aria-label={t("作成期間のプリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            const range = recipeListPeriodRange(
              event.target.value as RecipeListPeriod,
            );
            updateRecipeFilters({
              createdFrom: range.updatedFrom,
              createdTo: range.updatedTo,
            });
          }}
        >
          <option value="">{t("作成期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("作成開始日")}
          type="date"
          value={recipeFilters.createdFrom}
          onChange={(event) =>
            updateRecipeFilters({ createdFrom: event.target.value })
          }
        />
        <input
          aria-label={t("作成終了日")}
          type="date"
          value={recipeFilters.createdTo}
          onChange={(event) =>
            updateRecipeFilters({ createdTo: event.target.value })
          }
        />
        <input
          aria-label={t("ステップ数の下限")}
          placeholder={t("ステップ ≥")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.minSteps}
          onChange={(event) =>
            updateRecipeFilters({ minSteps: event.target.value })
          }
        />
        <input
          aria-label={t("ステップ数の上限")}
          placeholder={t("ステップ ≤")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.maxSteps}
          onChange={(event) =>
            updateRecipeFilters({ maxSteps: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小版")}
          placeholder={t("版 ≥")}
          type="number"
          min="1"
          step="1"
          value={recipeFilters.minVersion}
          onChange={(event) =>
            updateRecipeFilters({ minVersion: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大版")}
          placeholder={t("版 ≤")}
          type="number"
          min="1"
          step="1"
          value={recipeFilters.maxVersion}
          onChange={(event) =>
            updateRecipeFilters({ maxVersion: event.target.value })
          }
        />
        <select
          aria-label={t("タグの有無")}
          value={recipeFilters.hasTags}
          onChange={(event) =>
            updateRecipeFilters({ hasTags: event.target.value })
          }
        >
          <option value="">{t("タグの有無すべて")}</option>
          <option value="true">
            {t("タグあり")}
            {recipeCounts ? `（${recipeCounts.withTags}）` : ""}
          </option>
          <option value="false">
            {t("タグなし")}
            {recipeCounts ? `（${recipeCounts.withoutTags}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("タイムアウト設定")}
          value={recipeFilters.timeout}
          onChange={(event) =>
            updateRecipeFilters({ timeout: event.target.value })
          }
        >
          <option value="">{t("タイムアウトすべて")}</option>
          <option value="set">
            {t("タイムアウト指定あり")}
            {recipeCounts ? `（${recipeCounts.timeout.set}）` : ""}
          </option>
          <option value="unlimited">
            {t("タイムアウト無制限のみ")}
            {recipeCounts ? `（${recipeCounts.timeout.unlimited}）` : ""}
          </option>
          <option value="default">
            {t("サーバー既定のみ")}
            {recipeCounts ? `（${recipeCounts.timeout.default}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("説明の有無")}
          value={recipeFilters.hasDescription}
          onChange={(event) =>
            updateRecipeFilters({ hasDescription: event.target.value })
          }
        >
          <option value="">{t("説明の有無すべて")}</option>
          <option value="true">
            {t("説明あり")}
            {recipeCounts ? `（${recipeCounts.withDescription}）` : ""}
          </option>
          <option value="false">
            {t("説明なし")}
            {recipeCounts ? `（${recipeCounts.withoutDescription}）` : ""}
          </option>
        </select>
        <input
          aria-label={t("レシピの最小タグ数")}
          placeholder={t("タグ数 ≥")}
          type="number"
          min="0"
          max="10"
          step="1"
          value={recipeFilters.minTags}
          onChange={(event) =>
            updateRecipeFilters({ minTags: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大タグ数")}
          placeholder={t("タグ数 ≤")}
          type="number"
          min="0"
          max="10"
          step="1"
          value={recipeFilters.maxTags}
          onChange={(event) =>
            updateRecipeFilters({ maxTags: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小使用モジュール数")}
          placeholder={t("モジュール数 ≥")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.minModules}
          onChange={(event) =>
            updateRecipeFilters({ minModules: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大使用モジュール数")}
          placeholder={t("モジュール数 ≤")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.maxModules}
          onChange={(event) =>
            updateRecipeFilters({ maxModules: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小タイムアウト秒")}
          placeholder={t("タイムアウト秒 ≥")}
          type="number"
          min="0"
          max="3600"
          step="1"
          value={recipeFilters.minTimeoutSec}
          onChange={(event) =>
            updateRecipeFilters({ minTimeoutSec: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大タイムアウト秒")}
          placeholder={t("タイムアウト秒 ≤")}
          type="number"
          min="0"
          max="3600"
          step="1"
          value={recipeFilters.maxTimeoutSec}
          onChange={(event) =>
            updateRecipeFilters({ maxTimeoutSec: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの作成年で絞り込み")}
          value={recipeFilters.createdYear}
          onChange={(event) =>
            updateRecipeFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("作成年すべて")}</option>
          {(recipeCounts?.years.created || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外作成年で絞り込み")}
          value={recipeFilters.excludeCreatedYear}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外作成年なし")}</option>
          {(recipeCounts?.years.created || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの更新年で絞り込み")}
          value={recipeFilters.updatedYear}
          onChange={(event) =>
            updateRecipeFilters({ updatedYear: event.target.value })
          }
        >
          <option value="">{t("更新年すべて")}</option>
          {(recipeCounts?.years.updated || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外更新年で絞り込み")}
          value={recipeFilters.excludeUpdatedYear}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedYear: event.target.value })
          }
        >
          <option value="">{t("除外更新年なし")}</option>
          {(recipeCounts?.years.updated || []).map((entry) => (
            <option key={entry.year} value={entry.year}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("レシピの最小名前文字数")}
          placeholder={t("名前文字数 ≥")}
          type="number"
          min="0"
          max="160"
          step="1"
          value={recipeFilters.minNameLength}
          onChange={(event) =>
            updateRecipeFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大名前文字数")}
          placeholder={t("名前文字数 ≤")}
          type="number"
          min="0"
          max="160"
          step="1"
          value={recipeFilters.maxNameLength}
          onChange={(event) =>
            updateRecipeFilters({ maxNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小説明文字数")}
          placeholder={t("説明文字数 ≥")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.minDescriptionLength}
          onChange={(event) =>
            updateRecipeFilters({
              minDescriptionLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("レシピの最大説明文字数")}
          placeholder={t("説明文字数 ≤")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.maxDescriptionLength}
          onChange={(event) =>
            updateRecipeFilters({
              maxDescriptionLength: event.target.value,
            })
          }
        />
        <select
          aria-label={t("レシピの最新版の由来で絞り込み")}
          value={recipeFilters.lastSource}
          onChange={(event) =>
            updateRecipeFilters({ lastSource: event.target.value })
          }
        >
          <option value="">{t("最新版の由来すべて")}</option>
          <option value="save">
            {t("通常保存")}
            {recipeCounts ? `（${recipeCounts.lastSource.save}）` : ""}
          </option>
          <option value="restore">
            {t("復元")}
            {recipeCounts ? `（${recipeCounts.lastSource.restore}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピの除外最新版の由来で絞り込み")}
          value={recipeFilters.excludeLastSource}
          onChange={(event) =>
            updateRecipeFilters({ excludeLastSource: event.target.value })
          }
        >
          <option value="">{t("除外する由来なし")}</option>
          <option value="save">
            {t("通常保存")}
            {recipeCounts ? `（${recipeCounts.lastSource.save}）` : ""}
          </option>
          <option value="restore">
            {t("復元")}
            {recipeCounts ? `（${recipeCounts.lastSource.restore}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピのモジュール再利用で絞り込み")}
          value={recipeFilters.reusesModule}
          onChange={(event) =>
            updateRecipeFilters({ reusesModule: event.target.value })
          }
        >
          <option value="">{t("モジュール再利用すべて")}</option>
          <option value="true">
            {t("同じモジュールを複数回使う")}
            {recipeCounts ? `（${recipeCounts.moduleReuse.reused}）` : ""}
          </option>
          <option value="false">
            {t("各モジュール1回だけ")}
            {recipeCounts ? `（${recipeCounts.moduleReuse.single}）` : ""}
          </option>
        </select>
        <input
          aria-label={t("レシピの最小履歴件数")}
          placeholder={t("履歴件数 ≥")}
          type="number"
          min="0"
          max="20"
          step="1"
          value={recipeFilters.minHistory}
          onChange={(event) =>
            updateRecipeFilters({ minHistory: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大履歴件数")}
          placeholder={t("履歴件数 ≤")}
          type="number"
          min="0"
          max="20"
          step="1"
          value={recipeFilters.maxHistory}
          onChange={(event) =>
            updateRecipeFilters({ maxHistory: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの複合区分で絞り込み")}
          value={recipeFilters.lifecycle}
          onChange={(event) =>
            updateRecipeFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("レシピ複合区分すべて")}</option>
          <option value="pinned-described">
            {t("お気に入り・説明あり")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.pinnedDescribed}）`
              : ""}
          </option>
          <option value="pinned-undescribed">
            {t("お気に入り・説明なし")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.pinnedUndescribed}）`
              : ""}
          </option>
          <option value="unpinned-described">
            {t("お気に入りでない・説明あり")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.unpinnedDescribed}）`
              : ""}
          </option>
          <option value="unpinned-undescribed">
            {t("お気に入りでない・説明なし")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.unpinnedUndescribed}）`
              : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピの除外複合区分で絞り込み")}
          value={recipeFilters.excludeLifecycle}
          onChange={(event) =>
            updateRecipeFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ複合区分なし")}</option>
          <option value="pinned-described">
            {t("お気に入り・説明あり")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.pinnedDescribed}）`
              : ""}
          </option>
          <option value="pinned-undescribed">
            {t("お気に入り・説明なし")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.pinnedUndescribed}）`
              : ""}
          </option>
          <option value="unpinned-described">
            {t("お気に入りでない・説明あり")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.unpinnedDescribed}）`
              : ""}
          </option>
          <option value="unpinned-undescribed">
            {t("お気に入りでない・説明なし")}
            {recipeCounts
              ? `（${recipeCounts.lifecycles.unpinnedUndescribed}）`
              : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピの作成月で絞り込み")}
          value={recipeFilters.createdMonth}
          onChange={(event) =>
            updateRecipeFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("作成月すべて")}</option>
          {(recipeCounts?.months.created || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外作成月で絞り込み")}
          value={recipeFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外作成月なし")}</option>
          {(recipeCounts?.months.created || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの更新月で絞り込み")}
          value={recipeFilters.updatedMonth}
          onChange={(event) =>
            updateRecipeFilters({ updatedMonth: event.target.value })
          }
        >
          <option value="">{t("更新月すべて")}</option>
          {(recipeCounts?.months.updated || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外更新月で絞り込み")}
          value={recipeFilters.excludeUpdatedMonth}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外更新月なし")}</option>
          {(recipeCounts?.months.updated || []).map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("レシピの最小ID文字数")}
          placeholder={t("ID文字数 ≥")}
          type="number"
          min="0"
          max="120"
          step="1"
          value={recipeFilters.minIdLength}
          onChange={(event) =>
            updateRecipeFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大ID文字数")}
          placeholder={t("ID文字数 ≤")}
          type="number"
          min="0"
          max="120"
          step="1"
          value={recipeFilters.maxIdLength}
          onChange={(event) =>
            updateRecipeFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小最長タグ文字数")}
          placeholder={t("最長タグ文字数 ≥")}
          type="number"
          min="0"
          max="40"
          step="1"
          value={recipeFilters.minLongestTagLength}
          onChange={(event) =>
            updateRecipeFilters({
              minLongestTagLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("レシピの最大最長タグ文字数")}
          placeholder={t("最長タグ文字数 ≤")}
          type="number"
          min="0"
          max="40"
          step="1"
          value={recipeFilters.maxLongestTagLength}
          onChange={(event) =>
            updateRecipeFilters({
              maxLongestTagLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("レシピの最小設定ノード数")}
          placeholder={t("設定ノード数 ≥")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.minConfigNodes}
          onChange={(event) =>
            updateRecipeFilters({ minConfigNodes: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大設定ノード数")}
          placeholder={t("設定ノード数 ≤")}
          type="number"
          min="0"
          max="24"
          step="1"
          value={recipeFilters.maxConfigNodes}
          onChange={(event) =>
            updateRecipeFilters({ maxConfigNodes: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小復元回数")}
          placeholder={t("復元回数 ≥")}
          type="number"
          min="0"
          max="20"
          step="1"
          value={recipeFilters.minRestoreCount}
          onChange={(event) =>
            updateRecipeFilters({ minRestoreCount: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大復元回数")}
          placeholder={t("復元回数 ≤")}
          type="number"
          min="0"
          max="20"
          step="1"
          value={recipeFilters.maxRestoreCount}
          onChange={(event) =>
            updateRecipeFilters({ maxRestoreCount: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの状態区分で絞り込み")}
          value={recipeFilters.category}
          onChange={(event) =>
            updateRecipeFilters({ category: event.target.value })
          }
        >
          <option value="">{t("レシピ状態区分すべて")}</option>
          <option value="pinned-set">
            {t("お気に入り・タイムアウト指定あり")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedSet}）` : ""}
          </option>
          <option value="pinned-unlimited">
            {t("お気に入り・タイムアウト無制限")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedUnlimited}）` : ""}
          </option>
          <option value="pinned-default">
            {t("お気に入り・サーバー既定")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedDefault}）` : ""}
          </option>
          <option value="unpinned-set">
            {t("お気に入りでない・タイムアウト指定あり")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedSet}）` : ""}
          </option>
          <option value="unpinned-unlimited">
            {t("お気に入りでない・タイムアウト無制限")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedUnlimited}）` : ""}
          </option>
          <option value="unpinned-default">
            {t("お気に入りでない・サーバー既定")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedDefault}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピの除外状態区分で絞り込み")}
          value={recipeFilters.excludeCategory}
          onChange={(event) =>
            updateRecipeFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ状態区分なし")}</option>
          <option value="pinned-set">
            {t("お気に入り・タイムアウト指定あり")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedSet}）` : ""}
          </option>
          <option value="pinned-unlimited">
            {t("お気に入り・タイムアウト無制限")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedUnlimited}）` : ""}
          </option>
          <option value="pinned-default">
            {t("お気に入り・サーバー既定")}
            {recipeCounts ? `（${recipeCounts.categories.pinnedDefault}）` : ""}
          </option>
          <option value="unpinned-set">
            {t("お気に入りでない・タイムアウト指定あり")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedSet}）` : ""}
          </option>
          <option value="unpinned-unlimited">
            {t("お気に入りでない・タイムアウト無制限")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedUnlimited}）` : ""}
          </option>
          <option value="unpinned-default">
            {t("お気に入りでない・サーバー既定")}
            {recipeCounts ? `（${recipeCounts.categories.unpinnedDefault}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("レシピの作成年月で絞り込み")}
          value={recipeFilters.createdYearMonth}
          onChange={(event) =>
            updateRecipeFilters({ createdYearMonth: event.target.value })
          }
        >
          <option value="">{t("作成年月すべて")}</option>
          {(recipeCounts?.yearMonths.created || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外作成年月で絞り込み")}
          value={recipeFilters.excludeCreatedYearMonth}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedYearMonth: event.target.value })
          }
        >
          <option value="">{t("除外作成年月なし")}</option>
          {(recipeCounts?.yearMonths.created || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの更新年月で絞り込み")}
          value={recipeFilters.updatedYearMonth}
          onChange={(event) =>
            updateRecipeFilters({ updatedYearMonth: event.target.value })
          }
        >
          <option value="">{t("更新年月すべて")}</option>
          {(recipeCounts?.yearMonths.updated || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの除外更新年月で絞り込み")}
          value={recipeFilters.excludeUpdatedYearMonth}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedYearMonth: event.target.value })
          }
        >
          <option value="">{t("除外更新年月なし")}</option>
          {(recipeCounts?.yearMonths.updated || []).map((entry) => (
            <option key={entry.yearMonth} value={entry.yearMonth}>
              {entry.yearMonth}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("レシピの作成曜日で絞り込み")}
          value={recipeFilters.createdWeekday}
          onChange={(event) =>
            updateRecipeFilters({ createdWeekday: event.target.value })
          }
        >
          <option value="">{t("作成曜日すべて")}</option>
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
            const count = recipeCounts?.weekdays.created.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外作成曜日で絞り込み")}
          value={recipeFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedWeekday: event.target.value })
          }
        >
          <option value="">{t("除外作成曜日なし")}</option>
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
            const count = recipeCounts?.weekdays.created.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの更新曜日で絞り込み")}
          value={recipeFilters.updatedWeekday}
          onChange={(event) =>
            updateRecipeFilters({ updatedWeekday: event.target.value })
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
            const count = recipeCounts?.weekdays.updated.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外更新曜日で絞り込み")}
          value={recipeFilters.excludeUpdatedWeekday}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedWeekday: event.target.value })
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
            const count = recipeCounts?.weekdays.updated.find(
              (entry) => String(entry.weekday) === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("レシピの最小最長モジュールID文字数")}
          placeholder={t("最長モジュールID文字数 ≥")}
          type="number"
          min="0"
          max="120"
          step="1"
          value={recipeFilters.minLongestModuleIdLength}
          onChange={(event) =>
            updateRecipeFilters({ minLongestModuleIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大最長モジュールID文字数")}
          placeholder={t("最長モジュールID文字数 ≤")}
          type="number"
          min="0"
          max="120"
          step="1"
          value={recipeFilters.maxLongestModuleIdLength}
          onChange={(event) =>
            updateRecipeFilters({ maxLongestModuleIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小タグ合計文字数")}
          placeholder={t("タグ合計文字数 ≥")}
          type="number"
          min="0"
          max="400"
          step="1"
          value={recipeFilters.minTotalTagLength}
          onChange={(event) =>
            updateRecipeFilters({ minTotalTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大タグ合計文字数")}
          placeholder={t("タグ合計文字数 ≤")}
          type="number"
          min="0"
          max="400"
          step="1"
          value={recipeFilters.maxTotalTagLength}
          onChange={(event) =>
            updateRecipeFilters({ maxTotalTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小設定文字数")}
          placeholder={t("設定文字数 ≥")}
          type="number"
          min="0"
          max="100000"
          step="1"
          value={recipeFilters.minConfigLength}
          onChange={(event) =>
            updateRecipeFilters({ minConfigLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大設定文字数")}
          placeholder={t("設定文字数 ≤")}
          type="number"
          min="0"
          max="100000"
          step="1"
          value={recipeFilters.maxConfigLength}
          onChange={(event) =>
            updateRecipeFilters({ maxConfigLength: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの詳細区分で絞り込み")}
          value={recipeFilters.detailCategory}
          onChange={(event) =>
            updateRecipeFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("レシピ詳細区分すべて")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).map(([value, label]) => {
            const count = recipeCounts?.detailCategories.find(
              (entry) => entry.value === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外詳細区分で絞り込み")}
          value={recipeFilters.excludeDetailCategory}
          onChange={(event) =>
            updateRecipeFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ詳細区分なし")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).map(([value, label]) => {
            const count = recipeCounts?.detailCategories.find(
              (entry) => entry.value === value,
            )?.count;
            return (
              <option key={value} value={value}>
                {count === undefined ? label : `${label}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの作成日で絞り込み")}
          value={recipeFilters.createdDay}
          onChange={(event) =>
            updateRecipeFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("作成日すべて")}</option>
          {Array.from({ length: 31 }, (_, index) => index + 1).map(
            (day) => {
              const count = recipeCounts?.days.created.find(
                (entry) => entry.day === day,
              )?.count;
              return (
                <option key={day} value={String(day)}>
                  {count === undefined
                    ? `${day}${t("日")}`
                    : `${day}${t("日")}（${count}）`}
                </option>
              );
            },
          )}
        </select>
        <select
          aria-label={t("レシピの除外作成日で絞り込み")}
          value={recipeFilters.excludeCreatedDay}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外作成日なし")}</option>
          {Array.from({ length: 31 }, (_, index) => index + 1).map(
            (day) => {
              const count = recipeCounts?.days.created.find(
                (entry) => entry.day === day,
              )?.count;
              return (
                <option key={day} value={String(day)}>
                  {count === undefined
                    ? `${day}${t("日")}`
                    : `${day}${t("日")}（${count}）`}
                </option>
              );
            },
          )}
        </select>
        <select
          aria-label={t("レシピの更新日で絞り込み")}
          value={recipeFilters.updatedDay}
          onChange={(event) =>
            updateRecipeFilters({ updatedDay: event.target.value })
          }
        >
          <option value="">{t("更新日すべて")}</option>
          {Array.from({ length: 31 }, (_, index) => index + 1).map(
            (day) => {
              const count = recipeCounts?.days.updated.find(
                (entry) => entry.day === day,
              )?.count;
              return (
                <option key={day} value={String(day)}>
                  {count === undefined
                    ? `${day}${t("日")}`
                    : `${day}${t("日")}（${count}）`}
                </option>
              );
            },
          )}
        </select>
        <select
          aria-label={t("レシピの除外更新日で絞り込み")}
          value={recipeFilters.excludeUpdatedDay}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedDay: event.target.value })
          }
        >
          <option value="">{t("除外更新日なし")}</option>
          {Array.from({ length: 31 }, (_, index) => index + 1).map(
            (day) => {
              const count = recipeCounts?.days.updated.find(
                (entry) => entry.day === day,
              )?.count;
              return (
                <option key={day} value={String(day)}>
                  {count === undefined
                    ? `${day}${t("日")}`
                    : `${day}${t("日")}（${count}）`}
                </option>
              );
            },
          )}
        </select>
        <input
          aria-label={t("レシピの最小合計文字数")}
          placeholder={t("合計文字数 ≥")}
          type="number"
          min="0"
          max="780"
          step="1"
          value={recipeFilters.minTotalLength}
          onChange={(event) =>
            updateRecipeFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大合計文字数")}
          placeholder={t("合計文字数 ≤")}
          type="number"
          min="0"
          max="780"
          step="1"
          value={recipeFilters.maxTotalLength}
          onChange={(event) =>
            updateRecipeFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最小最長項目文字数")}
          placeholder={t("最長項目文字数 ≥")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.minLongestLength}
          onChange={(event) =>
            updateRecipeFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大最長項目文字数")}
          placeholder={t("最長項目文字数 ≤")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.maxLongestLength}
          onChange={(event) =>
            updateRecipeFilters({ maxLongestLength: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの拡張区分で絞り込み")}
          value={recipeFilters.extendedCategory}
          onChange={(event) =>
            updateRecipeFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("レシピ拡張区分すべて")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).map(([tagKind, tagLabel]) => {
              const value = `${detail}-${tagKind}`;
              const text = `${label}・${tagLabel}`;
              const count = recipeCounts?.extendedCategories.find(
                (entry) => entry.value === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? text : `${text}（${count}）`}
                </option>
              );
            }),
          )}
        </select>
        <select
          aria-label={t("レシピの除外拡張区分で絞り込み")}
          value={recipeFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateRecipeFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ拡張区分なし")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).map(([tagKind, tagLabel]) => {
              const value = `${detail}-${tagKind}`;
              const text = `${label}・${tagLabel}`;
              const count = recipeCounts?.extendedCategories.find(
                (entry) => entry.value === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? text : `${text}（${count}）`}
                </option>
              );
            }),
          )}
        </select>
        <select
          aria-label={t("レシピの作成時で絞り込み")}
          value={recipeFilters.createdHour}
          onChange={(event) =>
            updateRecipeFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("作成時すべて")}</option>
          {Array.from({ length: 24 }, (_, hour) => hour).map((hour) => {
            const count = recipeCounts?.hours.created.find(
              (entry) => entry.hour === hour,
            )?.count;
            return (
              <option key={hour} value={String(hour)}>
                {count === undefined
                  ? `${hour}${t("時")}`
                  : `${hour}${t("時")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外作成時で絞り込み")}
          value={recipeFilters.excludeCreatedHour}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外作成時なし")}</option>
          {Array.from({ length: 24 }, (_, hour) => hour).map((hour) => {
            const count = recipeCounts?.hours.created.find(
              (entry) => entry.hour === hour,
            )?.count;
            return (
              <option key={hour} value={String(hour)}>
                {count === undefined
                  ? `${hour}${t("時")}`
                  : `${hour}${t("時")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの更新時で絞り込み")}
          value={recipeFilters.updatedHour}
          onChange={(event) =>
            updateRecipeFilters({ updatedHour: event.target.value })
          }
        >
          <option value="">{t("更新時すべて")}</option>
          {Array.from({ length: 24 }, (_, hour) => hour).map((hour) => {
            const count = recipeCounts?.hours.updated.find(
              (entry) => entry.hour === hour,
            )?.count;
            return (
              <option key={hour} value={String(hour)}>
                {count === undefined
                  ? `${hour}${t("時")}`
                  : `${hour}${t("時")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外更新時で絞り込み")}
          value={recipeFilters.excludeUpdatedHour}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedHour: event.target.value })
          }
        >
          <option value="">{t("除外更新時なし")}</option>
          {Array.from({ length: 24 }, (_, hour) => hour).map((hour) => {
            const count = recipeCounts?.hours.updated.find(
              (entry) => entry.hour === hour,
            )?.count;
            return (
              <option key={hour} value={String(hour)}>
                {count === undefined
                  ? `${hour}${t("時")}`
                  : `${hour}${t("時")}（${count}）`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("レシピの最小最短項目文字数")}
          placeholder={t("最短項目文字数 ≥")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.minShortestLength}
          onChange={(event) =>
            updateRecipeFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大最短項目文字数")}
          placeholder={t("最短項目文字数 ≤")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.maxShortestLength}
          onChange={(event) =>
            updateRecipeFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの全区分で絞り込み")}
          value={recipeFilters.fullCategory}
          onChange={(event) =>
            updateRecipeFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("レシピ全区分すべて")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).flatMap(([tagKind, tagLabel]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).map(([spaceKind, spaceLabel]) => {
                const value = `${detail}-${tagKind}-${spaceKind}`;
                const text = `${label}・${tagLabel}・${spaceLabel}`;
                const count = recipeCounts?.fullCategories.find(
                  (entry) => entry.value === value,
                )?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? text : `${text}（${count}）`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("レシピの除外全区分で絞り込み")}
          value={recipeFilters.excludeFullCategory}
          onChange={(event) =>
            updateRecipeFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ全区分なし")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).flatMap(([tagKind, tagLabel]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).map(([spaceKind, spaceLabel]) => {
                const value = `${detail}-${tagKind}-${spaceKind}`;
                const text = `${label}・${tagLabel}・${spaceLabel}`;
                const count = recipeCounts?.fullCategories.find(
                  (entry) => entry.value === value,
                )?.count;
                return (
                  <option key={value} value={value}>
                    {count === undefined ? text : `${text}（${count}）`}
                  </option>
                );
              }),
            ),
          )}
        </select>
        <select
          aria-label={t("レシピの作成分で絞り込み")}
          value={recipeFilters.createdMinute}
          onChange={(event) =>
            updateRecipeFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("作成分すべて")}</option>
          {Array.from({ length: 60 }, (_, minute) => minute).map((minute) => {
            const count = recipeCounts?.minutes.created.find(
              (entry) => entry.minute === minute,
            )?.count;
            return (
              <option key={minute} value={String(minute)}>
                {count === undefined
                  ? `${minute}${t("分")}`
                  : `${minute}${t("分")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外作成分で絞り込み")}
          value={recipeFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外作成分なし")}</option>
          {Array.from({ length: 60 }, (_, minute) => minute).map((minute) => {
            const count = recipeCounts?.minutes.created.find(
              (entry) => entry.minute === minute,
            )?.count;
            return (
              <option key={minute} value={String(minute)}>
                {count === undefined
                  ? `${minute}${t("分")}`
                  : `${minute}${t("分")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの更新分で絞り込み")}
          value={recipeFilters.updatedMinute}
          onChange={(event) =>
            updateRecipeFilters({ updatedMinute: event.target.value })
          }
        >
          <option value="">{t("更新分すべて")}</option>
          {Array.from({ length: 60 }, (_, minute) => minute).map((minute) => {
            const count = recipeCounts?.minutes.updated.find(
              (entry) => entry.minute === minute,
            )?.count;
            return (
              <option key={minute} value={String(minute)}>
                {count === undefined
                  ? `${minute}${t("分")}`
                  : `${minute}${t("分")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外更新分で絞り込み")}
          value={recipeFilters.excludeUpdatedMinute}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外更新分なし")}</option>
          {Array.from({ length: 60 }, (_, minute) => minute).map((minute) => {
            const count = recipeCounts?.minutes.updated.find(
              (entry) => entry.minute === minute,
            )?.count;
            return (
              <option key={minute} value={String(minute)}>
                {count === undefined
                  ? `${minute}${t("分")}`
                  : `${minute}${t("分")}（${count}）`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("レシピの最小文字数差")}
          placeholder={t("文字数差 ≥")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.minLengthSpread}
          onChange={(event) =>
            updateRecipeFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大文字数差")}
          placeholder={t("文字数差 ≤")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.maxLengthSpread}
          onChange={(event) =>
            updateRecipeFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("レシピの完全区分で絞り込み")}
          value={recipeFilters.completeCategory}
          onChange={(event) =>
            updateRecipeFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("レシピ完全区分すべて")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).flatMap(([tagKind, tagLabel]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).flatMap(([spaceKind, spaceLabel]) =>
                (
                  [
                    ["description-spaced", t("説明空白あり")],
                    ["description-compact", t("説明空白なし")],
                  ] as const
                ).map(([descriptionKind, descriptionLabel]) => {
                  const value = `${detail}-${tagKind}-${spaceKind}-${descriptionKind}`;
                  const text = `${label}・${tagLabel}・${spaceLabel}・${descriptionLabel}`;
                  const count = recipeCounts?.completeCategories.find(
                    (entry) => entry.value === value,
                  )?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? text : `${text}（${count}）`}
                    </option>
                  );
                }),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("レシピの除外完全区分で絞り込み")}
          value={recipeFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateRecipeFilters({ excludeCompleteCategory: event.target.value })
          }
        >
          <option value="">{t("除外するレシピ完全区分なし")}</option>
          {(
            [
              ["pinned-set-described", t("お気に入り・タイムアウト指定あり・説明あり")],
              ["pinned-set-undescribed", t("お気に入り・タイムアウト指定あり・説明なし")],
              ["pinned-unlimited-described", t("お気に入り・タイムアウト無制限・説明あり")],
              ["pinned-unlimited-undescribed", t("お気に入り・タイムアウト無制限・説明なし")],
              ["pinned-default-described", t("お気に入り・サーバー既定・説明あり")],
              ["pinned-default-undescribed", t("お気に入り・サーバー既定・説明なし")],
              ["unpinned-set-described", t("お気に入りでない・タイムアウト指定あり・説明あり")],
              ["unpinned-set-undescribed", t("お気に入りでない・タイムアウト指定あり・説明なし")],
              ["unpinned-unlimited-described", t("お気に入りでない・タイムアウト無制限・説明あり")],
              ["unpinned-unlimited-undescribed", t("お気に入りでない・タイムアウト無制限・説明なし")],
              ["unpinned-default-described", t("お気に入りでない・サーバー既定・説明あり")],
              ["unpinned-default-undescribed", t("お気に入りでない・サーバー既定・説明なし")],
            ] as const
          ).flatMap(([detail, label]) =>
            (
              [
                ["tagged", t("タグあり")],
                ["untagged", t("タグなし")],
              ] as const
            ).flatMap(([tagKind, tagLabel]) =>
              (
                [
                  ["spaced", t("名前空白あり")],
                  ["compact", t("名前空白なし")],
                ] as const
              ).flatMap(([spaceKind, spaceLabel]) =>
                (
                  [
                    ["description-spaced", t("説明空白あり")],
                    ["description-compact", t("説明空白なし")],
                  ] as const
                ).map(([descriptionKind, descriptionLabel]) => {
                  const value = `${detail}-${tagKind}-${spaceKind}-${descriptionKind}`;
                  const text = `${label}・${tagLabel}・${spaceLabel}・${descriptionLabel}`;
                  const count = recipeCounts?.completeCategories.find(
                    (entry) => entry.value === value,
                  )?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? text : `${text}（${count}）`}
                    </option>
                  );
                }),
              ),
            ),
          )}
        </select>
        <select
          aria-label={t("レシピの作成秒で絞り込み")}
          value={recipeFilters.createdSecond}
          onChange={(event) =>
            updateRecipeFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("作成秒すべて")}</option>
          {Array.from({ length: 60 }, (_, second) => second).map((second) => {
            const count = recipeCounts?.seconds.created.find(
              (entry) => entry.second === second,
            )?.count;
            return (
              <option key={second} value={String(second)}>
                {count === undefined
                  ? `${second}${t("秒")}`
                  : `${second}${t("秒")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外作成秒で絞り込み")}
          value={recipeFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateRecipeFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外作成秒なし")}</option>
          {Array.from({ length: 60 }, (_, second) => second).map((second) => {
            const count = recipeCounts?.seconds.created.find(
              (entry) => entry.second === second,
            )?.count;
            return (
              <option key={second} value={String(second)}>
                {count === undefined
                  ? `${second}${t("秒")}`
                  : `${second}${t("秒")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの更新秒で絞り込み")}
          value={recipeFilters.updatedSecond}
          onChange={(event) =>
            updateRecipeFilters({ updatedSecond: event.target.value })
          }
        >
          <option value="">{t("更新秒すべて")}</option>
          {Array.from({ length: 60 }, (_, second) => second).map((second) => {
            const count = recipeCounts?.seconds.updated.find(
              (entry) => entry.second === second,
            )?.count;
            return (
              <option key={second} value={String(second)}>
                {count === undefined
                  ? `${second}${t("秒")}`
                  : `${second}${t("秒")}（${count}）`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("レシピの除外更新秒で絞り込み")}
          value={recipeFilters.excludeUpdatedSecond}
          onChange={(event) =>
            updateRecipeFilters({ excludeUpdatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外更新秒なし")}</option>
          {Array.from({ length: 60 }, (_, second) => second).map((second) => {
            const count = recipeCounts?.seconds.updated.find(
              (entry) => entry.second === second,
            )?.count;
            return (
              <option key={second} value={String(second)}>
                {count === undefined
                  ? `${second}${t("秒")}`
                  : `${second}${t("秒")}（${count}）`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("レシピの最小中央値項目文字数")}
          placeholder={t("中央値項目文字数 ≥")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.minMedianLength}
          onChange={(event) =>
            updateRecipeFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの最大中央値項目文字数")}
          placeholder={t("中央値項目文字数 ≤")}
          type="number"
          min="0"
          max="500"
          step="1"
          value={recipeFilters.maxMedianLength}
          onChange={(event) =>
            updateRecipeFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの名前の単語数下限")}
          placeholder={t("名前の単語数 ≥")}
          type="number"
          min="0"
          max="80"
          step="1"
          value={recipeFilters.minNameWords}
          onChange={(event) =>
            updateRecipeFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの名前の単語数上限")}
          placeholder={t("名前の単語数 ≤")}
          type="number"
          min="0"
          max="80"
          step="1"
          value={recipeFilters.maxNameWords}
          onChange={(event) =>
            updateRecipeFilters({ maxNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの説明の単語数下限")}
          placeholder={t("説明の単語数 ≥")}
          type="number"
          min="0"
          max="250"
          step="1"
          value={recipeFilters.minDescriptionWords}
          onChange={(event) =>
            updateRecipeFilters({ minDescriptionWords: event.target.value })
          }
        />
        <input
          aria-label={t("レシピの説明の単語数上限")}
          placeholder={t("説明の単語数 ≤")}
          type="number"
          min="0"
          max="250"
          step="1"
          value={recipeFilters.maxDescriptionWords}
          onChange={(event) =>
            updateRecipeFilters({ maxDescriptionWords: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          disabled={activeRecipeListFilterCount(recipeFilters) === 0}
          onClick={() => setRecipeFilters(emptyRecipeListFilters)}
        >
          {t("条件をクリア")}
          {activeRecipeListFilterCount(recipeFilters) > 0
            ? ` (${activeRecipeListFilterCount(recipeFilters)})`
            : ""}
        </button>
      </div>
      {recipeListFilterError(recipeFilters) && (
        <p className="empty-state" role="alert">
          {recipeListFilterError(recipeFilters) === "period"
            ? t("更新開始日は更新終了日以前にしてください。")
            : recipeListFilterError(recipeFilters) === "created-period"
              ? t("作成開始日は作成終了日以前にしてください。")
              : recipeListFilterError(recipeFilters) === "version"
                ? t("最小版は最大版以下にしてください。")
                : recipeListFilterError(recipeFilters) === "tags"
                  ? t("最小タグ数は最大タグ数以下にしてください。")
                  : recipeListFilterError(recipeFilters) === "modules"
                    ? t(
                        "最小使用モジュール数は最大使用モジュール数以下にしてください。",
                      )
                    : recipeListFilterError(recipeFilters) ===
                        "timeout-range"
                      ? t(
                          "最小タイムアウト秒は最大タイムアウト秒以下にしてください。",
                        )
                      : recipeListFilterError(recipeFilters) === "module"
                        ? t(
                            "使用モジュールと除外モジュールは別のモジュールにしてください。",
                          )
                        : recipeListFilterError(recipeFilters) === "tag"
                          ? t("タグと除外タグは別のタグにしてください。")
                          : recipeListFilterError(recipeFilters) ===
                              "pinned"
                            ? t(
                                "お気に入りだけとお気に入りでないものだけは同時に選べません。",
                              )
                            : recipeListFilterError(recipeFilters) ===
                                "has-tags"
                              ? t(
                                  "タグの有無とタグの条件が矛盾しています。",
                                )
                              : recipeListFilterError(recipeFilters) ===
                                  "timeout-setting"
                                ? t(
                                    "タイムアウト設定とタイムアウト秒の範囲が矛盾しています。",
                                  )
                                : recipeListFilterError(recipeFilters) ===
                                    "name-length"
                                  ? t(
                                      "最小名前文字数は最大名前文字数以下にしてください。",
                                    )
                                  : recipeListFilterError(recipeFilters) ===
                                      "description-length"
                                    ? t(
                                        "最小説明文字数は最大説明文字数以下にしてください。",
                                      )
                                    : recipeListFilterError(
                                          recipeFilters,
                                        ) === "history"
                                      ? t(
                                          "最小履歴件数は最大履歴件数以下にしてください。",
                                        )
                                      : recipeListFilterError(
                                            recipeFilters,
                                          ) === "year"
                                        ? t(
                                            "作成年・更新年とその除外は別の年にしてください。",
                                          )
                                        : recipeListFilterError(
                                              recipeFilters,
                                            ) === "last-source"
                                          ? t(
                                              "最新版の由来と除外する由来は別のものにしてください。",
                                            )
                                          : recipeListFilterError(
                                                recipeFilters,
                                              ) === "has-description"
                                            ? t(
                                                "説明の有無と説明文字数の範囲が矛盾しています。",
                                              )
                                            : recipeListFilterError(
                                                  recipeFilters,
                                                ) === "lifecycle"
                                              ? t(
                                                  "レシピ複合区分とお気に入り・説明の条件が矛盾しています。",
                                                )
                                              : recipeListFilterError(
                                                    recipeFilters,
                                                  ) === "month"
                                                ? t(
                                                    "作成月・更新月とその除外は別の月にしてください。",
                                                  )
                                                : recipeListFilterError(
                                                      recipeFilters,
                                                    ) === "id-length"
                                                  ? t(
                                                      "最小ID文字数は最大ID文字数以下にしてください。",
                                                    )
                                                  : recipeListFilterError(
                                                        recipeFilters,
                                                      ) ===
                                                      "longest-tag-length"
                                                    ? t(
                                                        "最長タグ文字数の範囲とタグの有無が矛盾しています。",
                                                      )
                                                    : recipeListFilterError(
                                                          recipeFilters,
                                                        ) ===
                                                        "config-nodes"
                                                      ? t(
                                                          "最小設定ノード数は最大設定ノード数以下にしてください。",
                                                        )
                                                      : recipeListFilterError(
                                                            recipeFilters,
                                                          ) === "category"
                                                        ? t(
                                                            "レシピ状態区分とお気に入り・タイムアウト・複合区分の条件が矛盾しています。",
                                                          )
                                                        : recipeListFilterError(
                                                              recipeFilters,
                                                            ) ===
                                                            "year-month"
                                                          ? t(
                                                              "作成年月・更新年月とその除外・年・月が矛盾しています。",
                                                            )
                                                          : recipeListFilterError(
                                                                recipeFilters,
                                                              ) ===
                                                              "weekday"
                                                            ? t(
                                                                "作成曜日・更新曜日とその除外は別の曜日にしてください。",
                                                              )
                                                            : recipeListFilterError(
                                                                  recipeFilters,
                                                                ) ===
                                                                "longest-module-id-length"
                                                              ? t(
                                                                  "最長モジュールID文字数の範囲と使用モジュールが矛盾しています。",
                                                                )
                                                              : recipeListFilterError(
                                                                    recipeFilters,
                                                                  ) ===
                                                                  "total-tag-length"
                                                                ? t(
                                                                    "タグ合計文字数の範囲とタグの有無が矛盾しています。",
                                                                  )
                                                                : recipeListFilterError(
                                                                      recipeFilters,
                                                                    ) ===
                                                                    "config-length"
                                                                  ? t(
                                                                      "設定文字数の範囲と設定ノード数が矛盾しています。",
                                                                    )
                                                                  : recipeListFilterError(
                                                                        recipeFilters,
                                                                      ) ===
                                                                      "detail-category"
                                                                    ? t(
                                                                        "レシピ詳細区分とお気に入り・タイムアウト・状態区分・複合区分・説明の条件が矛盾しています。",
                                                                      )
                                                                    : recipeListFilterError(
                                                                          recipeFilters,
                                                                        ) ===
                                                                        "day"
                                                                      ? t(
                                                                          "作成日・更新日とその除外・年月・月が矛盾しています。",
                                                                        )
                                                                      : recipeListFilterError(
                                                                            recipeFilters,
                                                                          ) ===
                                                                          "total-length"
                                                                        ? t(
                                                                            "合計文字数の範囲と名前・説明・IDの文字数範囲が矛盾しています。",
                                                                          )
                                                                        : recipeListFilterError(
                                                                              recipeFilters,
                                                                            ) ===
                                                                            "longest-length"
                                                                          ? t(
                                                                              "最長項目文字数の範囲と名前・説明・IDの文字数範囲が矛盾しています。",
                                                                            )
                                                                          : recipeListFilterError(
                                                                                recipeFilters,
                                                                              ) ===
                                                                              "extended-category"
                                                                            ? t(
                                                                                "レシピ拡張区分とお気に入り・タイムアウト・詳細区分・状態区分・複合区分・説明・タグの条件が矛盾しています。",
                                                                              )
                                                                            : recipeListFilterError(
                                                                                  recipeFilters,
                                                                                ) ===
                                                                                  "hour"
                                                                              ? t(
                                                                                  "作成時・更新時とその除外は別の時にしてください。",
                                                                                )
                                                                              : recipeListFilterError(
                                                                                      recipeFilters,
                                                                                    ) ===
                                                                                      "shortest-length"
                                                                                ? t(
                                                                                    "最短項目文字数の範囲と名前・説明・IDの文字数範囲が矛盾しています。",
                                                                                  )
                                                                                : recipeListFilterError(
                                                                                      recipeFilters,
                                                                                    ) ===
                                                                                      "full-category"
                                                                                  ? t(
                                                                                      "レシピ全区分とお気に入り・タイムアウト・拡張区分・詳細区分・状態区分・複合区分・説明・タグ・名前の条件が矛盾しています。",
                                                                                    )
                                                                                  : recipeListFilterError(
                                                                                        recipeFilters,
                                                                                      ) ===
                                                                                        "minute"
                                                                                    ? t(
                                                                                        "作成分・更新分とその除外は別の分にしてください。",
                                                                                      )
                                                                                    : recipeListFilterError(
                                                                                          recipeFilters,
                                                                                        ) ===
                                                                                          "length-spread"
                                                                                      ? t(
                                                                                          "文字数差の範囲と名前・説明・IDの文字数範囲が矛盾しています。",
                                                                                        )
                                                                                      : recipeListFilterError(
                                                                                          recipeFilters,
                                                                                        ) ===
                                                                                        "complete-category"
                                                                                        ? t(
                                                                                            "レシピ完全区分とお気に入り・タイムアウト・全区分・拡張区分・詳細区分・状態区分・複合区分・説明・タグ・名前の条件が矛盾しています。",
                                                                                          )
                                                                                        : recipeListFilterError(
                                                                                            recipeFilters,
                                                                                          ) === "second"
                                                                                          ? t(
                                                                                              "作成秒・更新秒とその除外は別の秒にしてください。",
                                                                                            )
                                                                                          : recipeListFilterError(
                                                                                              recipeFilters,
                                                                                            ) ===
                                                                                            "median-length"
                                                                                            ? t(
                                                                                                "中央値項目文字数の範囲と名前・説明・IDの文字数範囲が矛盾しています。",
                                                                                              )
                                                                                            : recipeListFilterError(
                                                                                                recipeFilters,
                                                                                              ) ===
                                                                                              "name-words"
                                                                                              ? t(
                                                                                                  "名前の単語数の範囲と名前文字数の範囲が矛盾しています。",
                                                                                                )
                                                                                              : recipeListFilterError(
                                                                                                  recipeFilters,
                                                                                                ) ===
                                                                                                "description-words"
                                                                                                ? t(
                                                                                                    "説明の単語数の範囲と説明の有無・説明文字数の範囲が矛盾しています。",
                                                                                                  )
                                                                                : recipeListFilterError(
                                                                                      recipeFilters,
                                                                                    ) ===
                                                                                      "restore-count"
                                                        ? t(
                                                            "復元回数の範囲と最新版の由来・履歴件数が矛盾しています。",
                                                          )
                                                        : t(
                                                            "ステップ数の下限は上限以下にしてください。",
                                                          )}
        </p>
      )}
      <p className="history-stats" role="status">
        {t("表示 {visible} / 該当 {total} 件（全 {all} 件）", {
          visible: Math.min(recipeVisible, savedRecipes.length),
          total: recipeTotal,
          all: recipeTotalAll,
        })}
      </p>
      <div className="history-tools">
        <input
          aria-label={t("レシピファイル")}
          type="file"
          accept="application/json,.json"
          onChange={(event) =>
            setRecipeImportFile(event.target.files?.[0] || null)
          }
        />
        <button
          type="button"
          className="secondary"
          onClick={importRecipe}
          disabled={!recipeImportFile}
        >
          {t("レシピを取り込む")}
        </button>
      </div>
      {recipeImportStatus && (
        <p className="marketplace-status" role="status">{recipeImportStatus}</p>
      )}
      {savedRecipes.length === 0 ? (
        <p className="empty-state">
          {activeRecipeListFilterCount(recipeFilters) > 0
            ? t("条件に合うレシピはありません。")
            : t("保存したレシピはここに表示されます。")}
        </p>
      ) : (
        <div className="saved-grid">
          {savedRecipes.slice(0, recipeVisible).map((recipe) => (
            <article key={recipe.id} className="saved-card">
              <button type="button" onClick={() => loadRecipe(recipe.id)}>
                <b>{recipe.name}</b>
                <small>
                  {recipe.nodes.length} steps · {recipe.id}
                  {recipe.version ? ` · v${recipe.version}` : ""}
                  {recipe.tags?.length
                    ? ` · ${recipe.tags.map((tag) => `#${tag}`).join(" ")}`
                    : ""}
                  {recipe.timeoutMs !== undefined
                    ? recipe.timeoutMs === 0
                      ? t(" · タイムアウト無制限")
                      : t(" · タイムアウト {seconds}秒", {
                          seconds: recipe.timeoutMs / 1000,
                        })
                    : ""}
                </small>
              </button>
              <button
                type="button"
                className="secondary pin-button"
                aria-pressed={Boolean(recipe.pinned)}
                aria-label={t(
                  recipe.pinned
                    ? t("{name}をお気に入りから外す")
                    : t("{name}をお気に入りにする"),
                  { name: recipe.name },
                )}
                onClick={() => togglePin(recipe)}
              >
                {recipe.pinned ? t("★ お気に入り") : t("☆ お気に入り")}
              </button>
              <button
                type="button"
                className="secondary duplicate-button"
                onClick={() => duplicateRecipe(recipe.id)}
              >
                {t("複製")}
              </button>
              <a
                className="export-link"
                href={`/api/recipes/${encodeURIComponent(recipe.id)}/export`}
              >
                {t("書き出し")}
              </a>
            </article>
          ))}
        </div>
      )}
      {recipeVisible < savedRecipes.length && (
        <div className="history-tools">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              setRecipeVisible((current) => current + recipeListPageSize)
            }
          >
            {t("さらに表示")}
          </button>
        </div>
      )}
    </section>
  );
}
