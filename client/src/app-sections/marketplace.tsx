// 🖥️ 画面パネル（マーケットプレイス）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeMarketplaceListFilterCount,
  emptyMarketplaceListFilters,
  marketplaceListFilterError,
} from "../module-list";
import type { AppView } from "../app-view";

export function MarketplaceSection({ view }: { view: AppView }) {
  const {
    addModule,
    marketAuthors,
    marketCategories,
    marketCounts,
    marketFilters,
    marketLicenses,
    marketStatus,
    marketTags,
    marketTotal,
    marketTotalAll,
    marketVersions,
    marketplace,
    setMarketFilters,
    t,
    updateMarketFilters,
  } = view;
  return (
    <section className="marketplace-panel" aria-labelledby="marketplace-title">
      <div className="section-title">
        <h2 id="marketplace-title">MARKETPLACE</h2>
        <b>{marketplace.length} available modules</b>
      </div>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("マーケットプレイス検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={marketFilters.query}
          onChange={(event) =>
            updateMarketFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイス検索の対象")}
          value={marketFilters.match}
          onChange={(event) =>
            updateMarketFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="description">{t("説明だけ")}</option>
          <option value="id">{t("IDだけ")}</option>
          <option value="category">{t("カテゴリだけ")}</option>
          <option value="tag">{t("タグだけ")}</option>
          <option value="author">{t("作者だけ")}</option>
        </select>
        <select
          aria-label={t("カテゴリで絞り込み")}
          value={marketFilters.category}
          onChange={(event) =>
            updateMarketFilters({ category: event.target.value })
          }
        >
          <option value="">{t("カテゴリすべて")}</option>
          {marketCategories.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {t(entry.category)}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外カテゴリで絞り込み")}
          value={marketFilters.excludeCategory}
          onChange={(event) =>
            updateMarketFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外カテゴリなし")}</option>
          {marketCategories.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {t(entry.category)}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("タグで絞り込み")}
          multiple
          value={marketFilters.tags}
          onChange={(event) =>
            updateMarketFilters({
              tags: [...event.target.selectedOptions].map(
                (option) => option.value,
              ),
            })
          }
        >
          {marketTags.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外タグで絞り込み")}
          multiple
          value={marketFilters.excludeTags}
          onChange={(event) =>
            updateMarketFilters({
              excludeTags: [...event.target.selectedOptions].map(
                (option) => option.value,
              ),
            })
          }
        >
          {marketTags.map((entry) => (
            <option key={entry.tag} value={entry.tag}>
              {entry.tag}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("出所で絞り込み")}
          value={marketFilters.source}
          onChange={(event) =>
            updateMarketFilters({ source: event.target.value })
          }
        >
          <option value="">{t("出所すべて")}</option>
          <option value="bundled">
            {t("同梱")}
            {marketCounts ? `（${marketCounts.source.bundled}）` : ""}
          </option>
          <option value="external">
            {t("外部")}
            {marketCounts ? `（${marketCounts.source.external}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("追加可否で絞り込み")}
          value={marketFilters.available}
          onChange={(event) =>
            updateMarketFilters({ available: event.target.value })
          }
        >
          <option value="">{t("追加可否すべて")}</option>
          <option value="true">
            {t("レシピに追加できるもの")}
            {marketCounts ? `（${marketCounts.available.available}）` : ""}
          </option>
          <option value="false">
            {t("メタデータのみ")}
            {marketCounts
              ? `（${marketCounts.available.unavailable}）`
              : ""}
          </option>
        </select>
        <select
          aria-label={t("作者で絞り込み")}
          value={marketFilters.author}
          onChange={(event) =>
            updateMarketFilters({ author: event.target.value })
          }
        >
          <option value="">{t("作者すべて")}</option>
          {marketAuthors.map((entry) => (
            <option key={entry.author} value={entry.author}>
              {entry.author}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外作者で絞り込み")}
          value={marketFilters.excludeAuthor}
          onChange={(event) =>
            updateMarketFilters({ excludeAuthor: event.target.value })
          }
        >
          <option value="">{t("除外作者なし")}</option>
          {marketAuthors.map((entry) => (
            <option key={entry.author} value={entry.author}>
              {entry.author}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("ライセンスで絞り込み")}
          value={marketFilters.license}
          onChange={(event) =>
            updateMarketFilters({ license: event.target.value })
          }
        >
          <option value="">{t("ライセンスすべて")}</option>
          {marketLicenses.map((entry) => (
            <option key={entry.license} value={entry.license}>
              {entry.license}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外ライセンスで絞り込み")}
          value={marketFilters.excludeLicense}
          onChange={(event) =>
            updateMarketFilters({ excludeLicense: event.target.value })
          }
        >
          <option value="">{t("除外ライセンスなし")}</option>
          {marketLicenses.map((entry) => (
            <option key={entry.license} value={entry.license}>
              {entry.license}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("タグの有無")}
          value={marketFilters.hasTags}
          onChange={(event) =>
            updateMarketFilters({ hasTags: event.target.value })
          }
        >
          <option value="">{t("タグの有無すべて")}</option>
          <option value="true">
            {t("タグあり")}
            {marketCounts ? `（${marketCounts.tags.with}）` : ""}
          </option>
          <option value="false">
            {t("タグなし")}
            {marketCounts ? `（${marketCounts.tags.without}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("版で絞り込み")}
          value={marketFilters.version}
          onChange={(event) =>
            updateMarketFilters({ version: event.target.value })
          }
        >
          <option value="">{t("版すべて")}</option>
          {marketVersions.map((entry) => (
            <option key={entry.version} value={entry.version}>
              {entry.version}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外版で絞り込み")}
          value={marketFilters.excludeVersion}
          onChange={(event) =>
            updateMarketFilters({ excludeVersion: event.target.value })
          }
        >
          <option value="">{t("除外版なし")}</option>
          {marketVersions.map((entry) => (
            <option key={entry.version} value={entry.version}>
              {entry.version}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外出所で絞り込み")}
          value={marketFilters.excludeSource}
          onChange={(event) =>
            updateMarketFilters({ excludeSource: event.target.value })
          }
        >
          <option value="">{t("除外出所なし")}</option>
          <option value="bundled">
            {t("同梱")}
            {marketCounts ? `（${marketCounts.source.bundled}）` : ""}
          </option>
          <option value="external">
            {t("外部")}
            {marketCounts ? `（${marketCounts.source.external}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("対応モジュールの有無")}
          value={marketFilters.hasModuleId}
          onChange={(event) =>
            updateMarketFilters({ hasModuleId: event.target.value })
          }
        >
          <option value="">{t("対応モジュールの有無すべて")}</option>
          <option value="true">
            {t("対応モジュールあり")}
            {marketCounts ? `（${marketCounts.linked.with}）` : ""}
          </option>
          <option value="false">
            {t("対応モジュールなし")}
            {marketCounts ? `（${marketCounts.linked.without}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("必須入力ポートの有無")}
          value={marketFilters.hasRequiredInput}
          onChange={(event) =>
            updateMarketFilters({ hasRequiredInput: event.target.value })
          }
        >
          <option value="">{t("必須入力の有無すべて")}</option>
          <option value="true">
            {t("必須入力あり")}
            {marketCounts ? `（${marketCounts.requiredInput.with}）` : ""}
          </option>
          <option value="false">
            {t("必須入力なし")}
            {marketCounts
              ? `（${marketCounts.requiredInput.without}）`
              : ""}
          </option>
        </select>
        <input
          aria-label={t("マーケットプレイスの最小入力ポート数")}
          placeholder={t("入力ポート数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minInputs}
          onChange={(event) =>
            updateMarketFilters({ minInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大入力ポート数")}
          placeholder={t("入力ポート数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxInputs}
          onChange={(event) =>
            updateMarketFilters({ maxInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小出力ポート数")}
          placeholder={t("出力ポート数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minOutputs}
          onChange={(event) =>
            updateMarketFilters({ minOutputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大出力ポート数")}
          placeholder={t("出力ポート数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxOutputs}
          onChange={(event) =>
            updateMarketFilters({ maxOutputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小必須入力数")}
          placeholder={t("必須入力数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minRequiredInputs}
          onChange={(event) =>
            updateMarketFilters({ minRequiredInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大必須入力数")}
          placeholder={t("必須入力数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxRequiredInputs}
          onChange={(event) =>
            updateMarketFilters({ maxRequiredInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの名前の最小文字数")}
          placeholder={t("名前文字数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minNameLength}
          onChange={(event) =>
            updateMarketFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの名前の最大文字数")}
          placeholder={t("名前文字数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxNameLength}
          onChange={(event) =>
            updateMarketFilters({ maxNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの説明の最小文字数")}
          placeholder={t("説明文字数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ minDescriptionLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの説明の最大文字数")}
          placeholder={t("説明文字数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ maxDescriptionLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小タグ数")}
          placeholder={t("タグ数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minTags}
          onChange={(event) =>
            updateMarketFilters({ minTags: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大タグ数")}
          placeholder={t("タグ数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxTags}
          onChange={(event) =>
            updateMarketFilters({ maxTags: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小ポート数")}
          placeholder={t("ポート数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minPorts}
          onChange={(event) =>
            updateMarketFilters({ minPorts: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大ポート数")}
          placeholder={t("ポート数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxPorts}
          onChange={(event) =>
            updateMarketFilters({ maxPorts: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイスの複合区分で絞り込み")}
          value={marketFilters.profile}
          onChange={(event) =>
            updateMarketFilters({ profile: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス複合区分すべて")}</option>
          <option value="bundled-available">
            {t("同梱・追加できるもの")}
            {marketCounts ? `（${marketCounts.profiles.bundledAvailable}）` : ""}
          </option>
          <option value="bundled-unavailable">
            {t("同梱・メタデータのみ")}
            {marketCounts ? `（${marketCounts.profiles.bundledUnavailable}）` : ""}
          </option>
          <option value="external-available">
            {t("外部・追加できるもの")}
            {marketCounts ? `（${marketCounts.profiles.externalAvailable}）` : ""}
          </option>
          <option value="external-unavailable">
            {t("外部・メタデータのみ")}
            {marketCounts ? `（${marketCounts.profiles.externalUnavailable}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスの除外複合区分で絞り込み")}
          value={marketFilters.excludeProfile}
          onChange={(event) =>
            updateMarketFilters({ excludeProfile: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外複合区分なし")}</option>
          <option value="bundled-available">
            {t("同梱・追加できるもの")}
            {marketCounts ? `（${marketCounts.profiles.bundledAvailable}）` : ""}
          </option>
          <option value="bundled-unavailable">
            {t("同梱・メタデータのみ")}
            {marketCounts ? `（${marketCounts.profiles.bundledUnavailable}）` : ""}
          </option>
          <option value="external-available">
            {t("外部・追加できるもの")}
            {marketCounts ? `（${marketCounts.profiles.externalAvailable}）` : ""}
          </option>
          <option value="external-unavailable">
            {t("外部・メタデータのみ")}
            {marketCounts ? `（${marketCounts.profiles.externalUnavailable}）` : ""}
          </option>
        </select>
        <input
          aria-label={t("マーケットプレイスのIDの最小文字数")}
          placeholder={t("ID文字数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minIdLength}
          onChange={(event) =>
            updateMarketFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスのIDの最大文字数")}
          placeholder={t("ID文字数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxIdLength}
          onChange={(event) =>
            updateMarketFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの作者の最小文字数")}
          placeholder={t("作者文字数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minAuthorLength}
          onChange={(event) =>
            updateMarketFilters({ minAuthorLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの作者の最大文字数")}
          placeholder={t("作者文字数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxAuthorLength}
          onChange={(event) =>
            updateMarketFilters({ maxAuthorLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最長タグの最小文字数")}
          placeholder={t("最長タグ文字数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minLongestTagLength}
          onChange={(event) =>
            updateMarketFilters({ minLongestTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最長タグの最大文字数")}
          placeholder={t("最長タグ文字数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxLongestTagLength}
          onChange={(event) =>
            updateMarketFilters({ maxLongestTagLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小任意入力数")}
          placeholder={t("任意入力数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minOptionalInputs}
          onChange={(event) =>
            updateMarketFilters({ minOptionalInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大任意入力数")}
          placeholder={t("任意入力数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxOptionalInputs}
          onChange={(event) =>
            updateMarketFilters({ maxOptionalInputs: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小textポート数")}
          placeholder={t("textポート数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minTextPorts}
          onChange={(event) =>
            updateMarketFilters({ minTextPorts: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大textポート数")}
          placeholder={t("textポート数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxTextPorts}
          onChange={(event) =>
            updateMarketFilters({ maxTextPorts: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小jsonポート数")}
          placeholder={t("jsonポート数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.minJsonPorts}
          onChange={(event) =>
            updateMarketFilters({ minJsonPorts: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大jsonポート数")}
          placeholder={t("jsonポート数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100"
          value={marketFilters.maxJsonPorts}
          onChange={(event) =>
            updateMarketFilters({ maxJsonPorts: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイスの入出力の形区分で絞り込み")}
          value={marketFilters.shape}
          onChange={(event) =>
            updateMarketFilters({ shape: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス入出力の形区分すべて")}</option>
          <option value="multi-multi">
            {t("入力複数・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.multiMulti}）` : ""}
          </option>
          <option value="multi-single">
            {t("入力複数・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.multiSingle}）` : ""}
          </option>
          <option value="multi-none">
            {t("入力複数・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.multiNone}）` : ""}
          </option>
          <option value="single-multi">
            {t("入力単一・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.singleMulti}）` : ""}
          </option>
          <option value="single-single">
            {t("入力単一・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.singleSingle}）` : ""}
          </option>
          <option value="single-none">
            {t("入力単一・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.singleNone}）` : ""}
          </option>
          <option value="none-multi">
            {t("入力なし・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.noneMulti}）` : ""}
          </option>
          <option value="none-single">
            {t("入力なし・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.noneSingle}）` : ""}
          </option>
          <option value="none-none">
            {t("入力なし・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.noneNone}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスの除外入出力の形区分で絞り込み")}
          value={marketFilters.excludeShape}
          onChange={(event) =>
            updateMarketFilters({ excludeShape: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外入出力の形区分なし")}</option>
          <option value="multi-multi">
            {t("入力複数・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.multiMulti}）` : ""}
          </option>
          <option value="multi-single">
            {t("入力複数・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.multiSingle}）` : ""}
          </option>
          <option value="multi-none">
            {t("入力複数・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.multiNone}）` : ""}
          </option>
          <option value="single-multi">
            {t("入力単一・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.singleMulti}）` : ""}
          </option>
          <option value="single-single">
            {t("入力単一・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.singleSingle}）` : ""}
          </option>
          <option value="single-none">
            {t("入力単一・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.singleNone}）` : ""}
          </option>
          <option value="none-multi">
            {t("入力なし・出力複数")}
            {marketCounts ? `（${marketCounts.shapes.noneMulti}）` : ""}
          </option>
          <option value="none-single">
            {t("入力なし・出力単一")}
            {marketCounts ? `（${marketCounts.shapes.noneSingle}）` : ""}
          </option>
          <option value="none-none">
            {t("入力なし・出力なし")}
            {marketCounts ? `（${marketCounts.shapes.noneNone}）` : ""}
          </option>
        </select>
        <input
          aria-label={t("マーケットプレイスのポート名合計の最小文字数")}
          placeholder={t("ポート名合計 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100000"
          value={marketFilters.minTotalPortNameLength}
          onChange={(event) =>
            updateMarketFilters({ minTotalPortNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスのポート名合計の最大文字数")}
          placeholder={t("ポート名合計 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100000"
          value={marketFilters.maxTotalPortNameLength}
          onChange={(event) =>
            updateMarketFilters({ maxTotalPortNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスのポート説明合計の最小文字数")}
          placeholder={t("ポート説明合計 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100000"
          value={marketFilters.minTotalPortDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ minTotalPortDescriptionLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスのポート説明合計の最大文字数")}
          placeholder={t("ポート説明合計 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="100000"
          value={marketFilters.maxTotalPortDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ maxTotalPortDescriptionLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最長ポート説明の最小文字数")}
          placeholder={t("最長ポート説明 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minLongestPortDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ minLongestPortDescriptionLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最長ポート説明の最大文字数")}
          placeholder={t("最長ポート説明 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxLongestPortDescriptionLength}
          onChange={(event) =>
            updateMarketFilters({ maxLongestPortDescriptionLength: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイスの詳細区分で絞り込み")}
          value={marketFilters.detailCategory}
          onChange={(event) =>
            updateMarketFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス詳細区分すべて")}</option>
          <option value="bundled-available-tagged">
            {t("同梱・追加できる・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledAvailableTagged}）` : ""}
          </option>
          <option value="bundled-available-untagged">
            {t("同梱・追加できる・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledAvailableUntagged}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged">
            {t("同梱・メタデータのみ・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledUnavailableTagged}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged">
            {t("同梱・メタデータのみ・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledUnavailableUntagged}）` : ""}
          </option>
          <option value="external-available-tagged">
            {t("外部・追加できる・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.externalAvailableTagged}）` : ""}
          </option>
          <option value="external-available-untagged">
            {t("外部・追加できる・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.externalAvailableUntagged}）` : ""}
          </option>
          <option value="external-unavailable-tagged">
            {t("外部・メタデータのみ・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.externalUnavailableTagged}）` : ""}
          </option>
          <option value="external-unavailable-untagged">
            {t("外部・メタデータのみ・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.externalUnavailableUntagged}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスの除外詳細区分で絞り込み")}
          value={marketFilters.excludeDetailCategory}
          onChange={(event) =>
            updateMarketFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外詳細区分なし")}</option>
          <option value="bundled-available-tagged">
            {t("同梱・追加できる・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledAvailableTagged}）` : ""}
          </option>
          <option value="bundled-available-untagged">
            {t("同梱・追加できる・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledAvailableUntagged}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged">
            {t("同梱・メタデータのみ・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledUnavailableTagged}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged">
            {t("同梱・メタデータのみ・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.bundledUnavailableUntagged}）` : ""}
          </option>
          <option value="external-available-tagged">
            {t("外部・追加できる・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.externalAvailableTagged}）` : ""}
          </option>
          <option value="external-available-untagged">
            {t("外部・追加できる・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.externalAvailableUntagged}）` : ""}
          </option>
          <option value="external-unavailable-tagged">
            {t("外部・メタデータのみ・タグあり")}
            {marketCounts ? `（${marketCounts.detailCategories.externalUnavailableTagged}）` : ""}
          </option>
          <option value="external-unavailable-untagged">
            {t("外部・メタデータのみ・タグなし")}
            {marketCounts ? `（${marketCounts.detailCategories.externalUnavailableUntagged}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスの拡張区分で絞り込み")}
          value={marketFilters.extendedCategory}
          onChange={(event) =>
            updateMarketFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス拡張区分すべて")}</option>
          <option value="bundled-available-tagged-linked">
            {t("同梱・追加できる・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-tagged-unlinked">
            {t("同梱・追加できる・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-untagged-linked">
            {t("同梱・追加できる・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-untagged-unlinked">
            {t("同梱・追加できる・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged-linked">
            {t("同梱・メタデータのみ・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged-unlinked">
            {t("同梱・メタデータのみ・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged-linked">
            {t("同梱・メタデータのみ・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged-unlinked">
            {t("同梱・メタデータのみ・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-tagged-linked">
            {t("外部・追加できる・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-tagged-unlinked">
            {t("外部・追加できる・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-untagged-linked">
            {t("外部・追加できる・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-untagged-unlinked">
            {t("外部・追加できる・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-tagged-linked">
            {t("外部・メタデータのみ・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-tagged-unlinked">
            {t("外部・メタデータのみ・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-untagged-linked">
            {t("外部・メタデータのみ・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-untagged-unlinked">
            {t("外部・メタデータのみ・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスの除外拡張区分で絞り込み")}
          value={marketFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateMarketFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外拡張区分なし")}</option>
          <option value="bundled-available-tagged-linked">
            {t("同梱・追加できる・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-tagged-unlinked">
            {t("同梱・追加できる・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-untagged-linked">
            {t("同梱・追加できる・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-available-untagged-unlinked">
            {t("同梱・追加できる・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-available-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged-linked">
            {t("同梱・メタデータのみ・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-tagged-unlinked">
            {t("同梱・メタデータのみ・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged-linked">
            {t("同梱・メタデータのみ・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="bundled-unavailable-untagged-unlinked">
            {t("同梱・メタデータのみ・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "bundled-unavailable-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-tagged-linked">
            {t("外部・追加できる・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-tagged-unlinked">
            {t("外部・追加できる・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-untagged-linked">
            {t("外部・追加できる・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-available-untagged-unlinked">
            {t("外部・追加できる・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-available-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-tagged-linked">
            {t("外部・メタデータのみ・タグあり・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-tagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-tagged-unlinked">
            {t("外部・メタデータのみ・タグあり・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-tagged-unlinked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-untagged-linked">
            {t("外部・メタデータのみ・タグなし・対応付けあり")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-untagged-linked")?.count ?? 0}）` : ""}
          </option>
          <option value="external-unavailable-untagged-unlinked">
            {t("外部・メタデータのみ・タグなし・対応付けなし")}
            {marketCounts ? `（${marketCounts.extendedCategories.find((entry) => entry.value === "external-unavailable-untagged-unlinked")?.count ?? 0}）` : ""}
          </option>
        </select>
        <select
          aria-label={t("マーケットプレイスのID区分数で絞り込み")}
          value={marketFilters.idSegments}
          onChange={(event) =>
            updateMarketFilters({ idSegments: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイスID区分数すべて")}</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
            <option key={segments} value={segments}>
              {t("ID {segments} 区分", { segments })}
              {marketCounts ? `（${marketCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの除外ID区分数で絞り込み")}
          value={marketFilters.excludeIdSegments}
          onChange={(event) =>
            updateMarketFilters({ excludeIdSegments: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外ID区分数なし")}</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
            <option key={segments} value={segments}>
              {t("ID {segments} 区分", { segments })}
              {marketCounts ? `（${marketCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
            </option>
          ))}
        </select>
        <input
          aria-label={t("マーケットプレイスの最小最短項目文字数")}
          placeholder={t("最短項目 ≥ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minShortestLength}
          onChange={(event) =>
            updateMarketFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大最短項目文字数")}
          placeholder={t("最短項目 ≤ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxShortestLength}
          onChange={(event) =>
            updateMarketFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイスの全区分で絞り込み")}
          value={marketFilters.fullCategory}
          onChange={(event) =>
            updateMarketFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス全区分すべて")}</option>
          {(
            [
                        ["bundled-available-tagged-linked", t("同梱・追加できる・タグあり・対応付けあり")],
                        ["bundled-available-tagged-unlinked", t("同梱・追加できる・タグあり・対応付けなし")],
                        ["bundled-available-untagged-linked", t("同梱・追加できる・タグなし・対応付けあり")],
                        ["bundled-available-untagged-unlinked", t("同梱・追加できる・タグなし・対応付けなし")],
                        ["bundled-unavailable-tagged-linked", t("同梱・メタデータのみ・タグあり・対応付けあり")],
                        ["bundled-unavailable-tagged-unlinked", t("同梱・メタデータのみ・タグあり・対応付けなし")],
                        ["bundled-unavailable-untagged-linked", t("同梱・メタデータのみ・タグなし・対応付けあり")],
                        ["bundled-unavailable-untagged-unlinked", t("同梱・メタデータのみ・タグなし・対応付けなし")],
                        ["external-available-tagged-linked", t("外部・追加できる・タグあり・対応付けあり")],
                        ["external-available-tagged-unlinked", t("外部・追加できる・タグあり・対応付けなし")],
                        ["external-available-untagged-linked", t("外部・追加できる・タグなし・対応付けあり")],
                        ["external-available-untagged-unlinked", t("外部・追加できる・タグなし・対応付けなし")],
                        ["external-unavailable-tagged-linked", t("外部・メタデータのみ・タグあり・対応付けあり")],
                        ["external-unavailable-tagged-unlinked", t("外部・メタデータのみ・タグあり・対応付けなし")],
                        ["external-unavailable-untagged-linked", t("外部・メタデータのみ・タグなし・対応付けあり")],
                        ["external-unavailable-untagged-unlinked", t("外部・メタデータのみ・タグなし・対応付けなし")],
            ] as const
          ).flatMap(([extended, label]) =>
            (
              [
                ["spaced", t("名前空白あり")],
                ["compact", t("名前空白なし")],
              ] as const
            ).map(([spaceKind, spaceLabel]) => {
              const value = `${extended}-${spaceKind}`;
              const text = `${label}・${spaceLabel}`;
              const count = marketCounts?.fullCategories.find(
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
          aria-label={t("マーケットプレイスの除外全区分で絞り込み")}
          value={marketFilters.excludeFullCategory}
          onChange={(event) =>
            updateMarketFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外全区分なし")}</option>
          {(
            [
                        ["bundled-available-tagged-linked", t("同梱・追加できる・タグあり・対応付けあり")],
                        ["bundled-available-tagged-unlinked", t("同梱・追加できる・タグあり・対応付けなし")],
                        ["bundled-available-untagged-linked", t("同梱・追加できる・タグなし・対応付けあり")],
                        ["bundled-available-untagged-unlinked", t("同梱・追加できる・タグなし・対応付けなし")],
                        ["bundled-unavailable-tagged-linked", t("同梱・メタデータのみ・タグあり・対応付けあり")],
                        ["bundled-unavailable-tagged-unlinked", t("同梱・メタデータのみ・タグあり・対応付けなし")],
                        ["bundled-unavailable-untagged-linked", t("同梱・メタデータのみ・タグなし・対応付けあり")],
                        ["bundled-unavailable-untagged-unlinked", t("同梱・メタデータのみ・タグなし・対応付けなし")],
                        ["external-available-tagged-linked", t("外部・追加できる・タグあり・対応付けあり")],
                        ["external-available-tagged-unlinked", t("外部・追加できる・タグあり・対応付けなし")],
                        ["external-available-untagged-linked", t("外部・追加できる・タグなし・対応付けあり")],
                        ["external-available-untagged-unlinked", t("外部・追加できる・タグなし・対応付けなし")],
                        ["external-unavailable-tagged-linked", t("外部・メタデータのみ・タグあり・対応付けあり")],
                        ["external-unavailable-tagged-unlinked", t("外部・メタデータのみ・タグあり・対応付けなし")],
                        ["external-unavailable-untagged-linked", t("外部・メタデータのみ・タグなし・対応付けあり")],
                        ["external-unavailable-untagged-unlinked", t("外部・メタデータのみ・タグなし・対応付けなし")],
            ] as const
          ).flatMap(([extended, label]) =>
            (
              [
                ["spaced", t("名前空白あり")],
                ["compact", t("名前空白なし")],
              ] as const
            ).map(([spaceKind, spaceLabel]) => {
              const value = `${extended}-${spaceKind}`;
              const text = `${label}・${spaceLabel}`;
              const count = marketCounts?.fullCategories.find(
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
          aria-label={t("マーケットプレイスのID最初の区分の文字数で絞り込み")}
          value={marketFilters.idFirstSegmentLength}
          onChange={(event) =>
            updateMarketFilters({ idFirstSegmentLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイスID最初の区分すべて")}</option>
          {(marketCounts?.idSegmentLengths.first ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("最初の区分 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの除外ID最初の区分の文字数で絞り込み")}
          value={marketFilters.excludeIdFirstSegmentLength}
          onChange={(event) =>
            updateMarketFilters({ excludeIdFirstSegmentLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外ID最初の区分なし")}</option>
          {(marketCounts?.idSegmentLengths.first ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("最初の区分 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスのID最後の区分の文字数で絞り込み")}
          value={marketFilters.idLastSegmentLength}
          onChange={(event) =>
            updateMarketFilters({ idLastSegmentLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイスID最後の区分すべて")}</option>
          {(marketCounts?.idSegmentLengths.last ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("最後の区分 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの除外ID最後の区分の文字数で絞り込み")}
          value={marketFilters.excludeIdLastSegmentLength}
          onChange={(event) =>
            updateMarketFilters({ excludeIdLastSegmentLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外ID最後の区分なし")}</option>
          {(marketCounts?.idSegmentLengths.last ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("最後の区分 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("マーケットプレイスの最小文字数差")}
          placeholder={t("文字数差 ≥ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minLengthSpread}
          onChange={(event) =>
            updateMarketFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大文字数差")}
          placeholder={t("文字数差 ≤ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxLengthSpread}
          onChange={(event) =>
            updateMarketFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("マーケットプレイスの完全区分で絞り込み")}
          value={marketFilters.completeCategory}
          onChange={(event) =>
            updateMarketFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス完全区分すべて")}</option>
          {(
            [
              ["bundled-available-tagged-linked", t("同梱・追加できる・タグあり・対応付けあり")],
              ["bundled-available-tagged-unlinked", t("同梱・追加できる・タグあり・対応付けなし")],
              ["bundled-available-untagged-linked", t("同梱・追加できる・タグなし・対応付けあり")],
              ["bundled-available-untagged-unlinked", t("同梱・追加できる・タグなし・対応付けなし")],
              ["bundled-unavailable-tagged-linked", t("同梱・メタデータのみ・タグあり・対応付けあり")],
              ["bundled-unavailable-tagged-unlinked", t("同梱・メタデータのみ・タグあり・対応付けなし")],
              ["bundled-unavailable-untagged-linked", t("同梱・メタデータのみ・タグなし・対応付けあり")],
              ["bundled-unavailable-untagged-unlinked", t("同梱・メタデータのみ・タグなし・対応付けなし")],
              ["external-available-tagged-linked", t("外部・追加できる・タグあり・対応付けあり")],
              ["external-available-tagged-unlinked", t("外部・追加できる・タグあり・対応付けなし")],
              ["external-available-untagged-linked", t("外部・追加できる・タグなし・対応付けあり")],
              ["external-available-untagged-unlinked", t("外部・追加できる・タグなし・対応付けなし")],
              ["external-unavailable-tagged-linked", t("外部・メタデータのみ・タグあり・対応付けあり")],
              ["external-unavailable-tagged-unlinked", t("外部・メタデータのみ・タグあり・対応付けなし")],
              ["external-unavailable-untagged-linked", t("外部・メタデータのみ・タグなし・対応付けあり")],
              ["external-unavailable-untagged-unlinked", t("外部・メタデータのみ・タグなし・対応付けなし")],
            ] as const
          ).flatMap(([extended, label]) =>
            (
              [
                ["spaced", t("名前空白あり")],
                ["compact", t("名前空白なし")],
              ] as const
            ).flatMap(([spaceKind, spaceLabel]) =>
              (
                [
                  ["spaced", t("説明空白あり")],
                  ["compact", t("説明空白なし")],
                ] as const
              ).map(([descriptionKind, descriptionLabel]) => {
                const value = `${extended}-${spaceKind}-description-${descriptionKind}`;
                const text = `${label}・${spaceLabel}・${descriptionLabel}`;
                const count = marketCounts?.completeCategories.find(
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
          aria-label={t("マーケットプレイスの除外完全区分で絞り込み")}
          value={marketFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateMarketFilters({ excludeCompleteCategory: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外完全区分なし")}</option>
          {(
            [
              ["bundled-available-tagged-linked", t("同梱・追加できる・タグあり・対応付けあり")],
              ["bundled-available-tagged-unlinked", t("同梱・追加できる・タグあり・対応付けなし")],
              ["bundled-available-untagged-linked", t("同梱・追加できる・タグなし・対応付けあり")],
              ["bundled-available-untagged-unlinked", t("同梱・追加できる・タグなし・対応付けなし")],
              ["bundled-unavailable-tagged-linked", t("同梱・メタデータのみ・タグあり・対応付けあり")],
              ["bundled-unavailable-tagged-unlinked", t("同梱・メタデータのみ・タグあり・対応付けなし")],
              ["bundled-unavailable-untagged-linked", t("同梱・メタデータのみ・タグなし・対応付けあり")],
              ["bundled-unavailable-untagged-unlinked", t("同梱・メタデータのみ・タグなし・対応付けなし")],
              ["external-available-tagged-linked", t("外部・追加できる・タグあり・対応付けあり")],
              ["external-available-tagged-unlinked", t("外部・追加できる・タグあり・対応付けなし")],
              ["external-available-untagged-linked", t("外部・追加できる・タグなし・対応付けあり")],
              ["external-available-untagged-unlinked", t("外部・追加できる・タグなし・対応付けなし")],
              ["external-unavailable-tagged-linked", t("外部・メタデータのみ・タグあり・対応付けあり")],
              ["external-unavailable-tagged-unlinked", t("外部・メタデータのみ・タグあり・対応付けなし")],
              ["external-unavailable-untagged-linked", t("外部・メタデータのみ・タグなし・対応付けあり")],
              ["external-unavailable-untagged-unlinked", t("外部・メタデータのみ・タグなし・対応付けなし")],
            ] as const
          ).flatMap(([extended, label]) =>
            (
              [
                ["spaced", t("名前空白あり")],
                ["compact", t("名前空白なし")],
              ] as const
            ).flatMap(([spaceKind, spaceLabel]) =>
              (
                [
                  ["spaced", t("説明空白あり")],
                  ["compact", t("説明空白なし")],
                ] as const
              ).map(([descriptionKind, descriptionLabel]) => {
                const value = `${extended}-${spaceKind}-description-${descriptionKind}`;
                const text = `${label}・${spaceLabel}・${descriptionLabel}`;
                const count = marketCounts?.completeCategories.find(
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
          aria-label={t("マーケットプレイスのカテゴリの文字数で絞り込み")}
          value={marketFilters.categoryLength}
          onChange={(event) =>
            updateMarketFilters({ categoryLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイスカテゴリの文字数すべて")}</option>
          {(marketCounts?.categoryLengths ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("カテゴリ {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの除外カテゴリの文字数で絞り込み")}
          value={marketFilters.excludeCategoryLength}
          onChange={(event) =>
            updateMarketFilters({ excludeCategoryLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外カテゴリの文字数なし")}</option>
          {(marketCounts?.categoryLengths ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("カテゴリ {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの版の文字数で絞り込み")}
          value={marketFilters.versionLength}
          onChange={(event) =>
            updateMarketFilters({ versionLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス版の文字数すべて")}</option>
          {(marketCounts?.versionLengths ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("版 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("マーケットプレイスの除外版の文字数で絞り込み")}
          value={marketFilters.excludeVersionLength}
          onChange={(event) =>
            updateMarketFilters({ excludeVersionLength: event.target.value })
          }
        >
          <option value="">{t("マーケットプレイス除外版の文字数なし")}</option>
          {(marketCounts?.versionLengths ?? []).map((entry) => (
            <option key={entry.length} value={entry.length}>
              {t("版 {length} 文字", { length: entry.length })}
              {`（${entry.count}）`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("マーケットプレイスの最小中央値項目文字数")}
          placeholder={t("中央値項目 ≥ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minMedianLength}
          onChange={(event) =>
            updateMarketFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大中央値項目文字数")}
          placeholder={t("中央値項目 ≤ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxMedianLength}
          onChange={(event) =>
            updateMarketFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの名前の単語数下限")}
          placeholder={t("名前の単語数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minNameWords}
          onChange={(event) =>
            updateMarketFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの名前の単語数上限")}
          placeholder={t("名前の単語数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxNameWords}
          onChange={(event) =>
            updateMarketFilters({ maxNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの説明の単語数下限")}
          placeholder={t("説明の単語数 ≥")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minDescriptionWords}
          onChange={(event) =>
            updateMarketFilters({ minDescriptionWords: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの説明の単語数上限")}
          placeholder={t("説明の単語数 ≤")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxDescriptionWords}
          onChange={(event) =>
            updateMarketFilters({ maxDescriptionWords: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小合計文字数")}
          placeholder={t("合計 ≥ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="30000"
          value={marketFilters.minTotalLength}
          onChange={(event) =>
            updateMarketFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大合計文字数")}
          placeholder={t("合計 ≤ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="30000"
          value={marketFilters.maxTotalLength}
          onChange={(event) =>
            updateMarketFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最小最長項目文字数")}
          placeholder={t("最長項目 ≥ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.minLongestLength}
          onChange={(event) =>
            updateMarketFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("マーケットプレイスの最大最長項目文字数")}
          placeholder={t("最長項目 ≤ 文字")}
          type="number"
          inputMode="numeric"
          min="0"
          max="10000"
          value={marketFilters.maxLongestLength}
          onChange={(event) =>
            updateMarketFilters({ maxLongestLength: event.target.value })
          }
        />
        <select
          aria-label={t("モジュールの並び順")}
          value={marketFilters.sort}
          onChange={(event) =>
            updateMarketFilters({ sort: event.target.value })
          }
        >
          <option value="catalog">{t("カタログ順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="category">{t("カテゴリ順")}</option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="author-asc">{t("作者の昇順")}</option>
          <option value="author-desc">{t("作者の降順")}</option>
          <option value="tags-asc">{t("タグの少ない順")}</option>
          <option value="tags-desc">{t("タグの多い順")}</option>
          <option value="ports-asc">{t("ポートの少ない順")}</option>
          <option value="ports-desc">{t("ポートの多い順")}</option>
          <option value="category-desc">{t("カテゴリ逆順")}</option>
          <option value="license-asc">{t("ライセンスの昇順")}</option>
          <option value="license-desc">{t("ライセンスの降順")}</option>
          <option value="version-asc">{t("版の小さい順")}</option>
          <option value="version-desc">{t("版の大きい順")}</option>
          <option value="inputs-asc">{t("入力ポートの少ない順")}</option>
          <option value="inputs-desc">{t("入力ポートの多い順")}</option>
          <option value="outputs-asc">{t("出力ポートの少ない順")}</option>
          <option value="outputs-desc">{t("出力ポートの多い順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="description-length-asc">{t("説明の短い順")}</option>
          <option value="description-length-desc">
            {t("説明の長い順")}
          </option>
          <option value="required-inputs-asc">
            {t("必須入力の少ない順")}
          </option>
          <option value="required-inputs-desc">
            {t("必須入力の多い順")}
          </option>
          <option value="available-first">
            {t("レシピに追加できるものを優先")}
          </option>
          <option value="unavailable-first">
            {t("メタデータのみを優先")}
          </option>
          <option value="bundled-first">{t("同梱を優先")}</option>
          <option value="external-first">{t("外部を優先")}</option>
          <option value="linked-first">
            {t("対応モジュールありを優先")}
          </option>
          <option value="unlinked-first">
            {t("対応モジュールなしを優先")}
          </option>
          <option value="profile">
            {t("マーケットプレイス複合区分順")}
          </option>
          <option value="profile-desc">
            {t("マーケットプレイス複合区分逆順")}
          </option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="author-length-asc">{t("作者の短い順")}</option>
          <option value="author-length-desc">{t("作者の長い順")}</option>
          <option value="longest-tag-asc">{t("最長タグの短い順")}</option>
          <option value="longest-tag-desc">{t("最長タグの長い順")}</option>
          <option value="optional-inputs-asc">
            {t("任意入力の少ない順")}
          </option>
          <option value="optional-inputs-desc">
            {t("任意入力の多い順")}
          </option>
          <option value="text-ports-asc">
            {t("textポートの少ない順")}
          </option>
          <option value="text-ports-desc">
            {t("textポートの多い順")}
          </option>
          <option value="json-ports-asc">
            {t("jsonポートの少ない順")}
          </option>
          <option value="json-ports-desc">
            {t("jsonポートの多い順")}
          </option>
          <option value="shape">{t("入出力の形区分順")}</option>
          <option value="shape-desc">{t("入出力の形区分逆順")}</option>
          <option value="total-port-name-asc">
            {t("ポート名合計の短い順")}
          </option>
          <option value="total-port-name-desc">
            {t("ポート名合計の長い順")}
          </option>
          <option value="total-port-description-asc">
            {t("ポート説明合計の短い順")}
          </option>
          <option value="total-port-description-desc">
            {t("ポート説明合計の長い順")}
          </option>
          <option value="longest-port-description-asc">
            {t("最長ポート説明の短い順")}
          </option>
          <option value="longest-port-description-desc">
            {t("最長ポート説明の長い順")}
          </option>
          <option value="detail-category">
            {t("マーケットプレイス詳細区分順")}
          </option>
          <option value="detail-category-desc">
            {t("マーケットプレイス詳細区分逆順")}
          </option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">
            {t("最長項目の短い順")}
          </option>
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
          <option value="full-category">
            {t("マーケットプレイス全区分順")}
          </option>
          <option value="full-category-desc">
            {t("マーケットプレイス全区分逆順")}
          </option>
          <option value="id-first-segment-length-asc">
            {t("ID最初の区分の短い順")}
          </option>
          <option value="id-first-segment-length-desc">
            {t("ID最初の区分の長い順")}
          </option>
          <option value="id-last-segment-length-asc">
            {t("ID最後の区分の短い順")}
          </option>
          <option value="id-last-segment-length-desc">
            {t("ID最後の区分の長い順")}
          </option>
          <option value="length-spread-asc">
            {t("文字数差の小さい順")}
          </option>
          <option value="length-spread-desc">
            {t("文字数差の大きい順")}
          </option>
          <option value="complete-category">{t("マーケットプレイス完全区分順")}</option>
          <option value="complete-category-desc">{t("マーケットプレイス完全区分逆順")}</option>
          <option value="category-length-asc">{t("カテゴリの短い順")}</option>
          <option value="category-length-desc">{t("カテゴリの長い順")}</option>
          <option value="version-length-asc">{t("版の短い順")}</option>
          <option value="version-length-desc">{t("版の長い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          <option value="description-words-asc">{t("説明の単語数の少ない順")}</option>
          <option value="description-words-desc">{t("説明の単語数の多い順")}</option>
        </select>
        <button
          type="button"
          className="secondary"
          disabled={activeMarketplaceListFilterCount(marketFilters) === 0}
          onClick={() => setMarketFilters(emptyMarketplaceListFilters)}
        >
          {t("条件をクリア")}
          {activeMarketplaceListFilterCount(marketFilters) > 0
            ? ` (${activeMarketplaceListFilterCount(marketFilters)})`
            : ""}
        </button>
      </div>
      {marketplaceListFilterError(marketFilters) && (
        <p className="empty-state" role="alert">
          {marketplaceListFilterError(marketFilters) === "overlap"
            ? t("条件と除外が重なっています。どちらかを変更してください。")
            : t("最小の数は最大の数以下にしてください。")}
        </p>
      )}
      <p className="history-stats" role="status">
        {t("表示 {visible} / 該当 {total} 件（全 {all} 件）", {
          visible: marketplace.length,
          total: marketTotal,
          all: marketTotalAll,
        })}
      </p>
      {marketplace.length === 0 ? (
        <p className="empty-state">
          {t("条件に合うモジュールはありません。")}
        </p>
      ) : null}
      {marketStatus?.external === "ok" && (
        <p className="marketplace-status" role="status">
          {t(
            t("外部カタログから {count} 件を表示中{rejected}。外部項目はメタデータ表示のみで、コードは実行しません。"),
            {
              count: marketStatus.externalCount,
              rejected:
                marketStatus.rejectedCount > 0
                  ? t("（不正な {count} 件は取り込んでいません）", {
                      count: marketStatus.rejectedCount,
                    })
                  : "",
            },
          )}
        </p>
      )}
      {marketStatus?.external === "failed" && (
        <p className="marketplace-status" role="status">
          {t("外部カタログを取得できなかったため、同梱カタログのみ表示しています。")}
        </p>
      )}
      <div className="marketplace-grid">
        {marketplace.map((module) => {
          const available =
            module.available !== false &&
            Boolean(module.moduleId || module.source !== "external");
          return (
            <article key={`${module.source || "bundled"}:${module.id}`}>
              <div>
                <b>{module.name || module.id}</b>
                <small>
                  {module.source === "external" ? t("外部") : t("同梱")} ·{" "}
                  {module.author || "mojuleagent"} · {module.license || "MIT"}
                  {module.version ? ` · v${module.version}` : ""}
                </small>
              </div>
              <small className="marketplace-id">{module.id}</small>
              <p>{t(module.description)}</p>
              {available ? (
                <button
                  type="button"
                  aria-label={t("{moduleId}をレシピに追加", {
                    moduleId: module.moduleId || module.id,
                  })}
                  onClick={() => addModule(module.moduleId || module.id)}
                >
                  {t("レシピに追加")}
                </button>
              ) : (
                <button type="button" disabled>
                  {t("メタデータのみ（未対応モジュール）")}
                </button>
              )}
            </article>
          );
        })}
      </div>
      </section>
  );
}
