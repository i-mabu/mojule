// 🖥️ 画面パネル（API キー）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeApiKeyListFilterCount,
  apiKeyListFilterError,
  apiKeyListPeriodRange,
  emptyApiKeyListFilters,
} from "../api-key-list";
import type { ApiKeyListPeriod } from "../api-key-list";
import { apiKeyScopeOptions } from "../app-model";
import type { AppView } from "../app-view";

export function ApiKeysSection({ view }: { view: AppView }) {
  const {
    apiKeyAccessCounts,
    apiKeyCategoryCounts,
    apiKeyCompleteCategoryCounts,
    apiKeyCreatedDayCounts,
    apiKeyCreatedHourCounts,
    apiKeyCreatedMillisecondCounts,
    apiKeyCreatedMinuteCounts,
    apiKeyCreatedMonthCounts,
    apiKeyCreatedSecondCounts,
    apiKeyCreatedWeekdayCounts,
    apiKeyDetailCategoryCounts,
    apiKeyExtendedCategoryCounts,
    apiKeyFilters,
    apiKeyFullCategoryCounts,
    apiKeyLastUsedMonthCounts,
    apiKeyLastUsedYearCounts,
    apiKeyLifecycleCounts,
    apiKeyLoadingMore,
    apiKeyName,
    apiKeyPrefixSuffixLengthCounts,
    apiKeyRateLimit,
    apiKeyRateLimitCounts,
    apiKeyRevokedMonthCounts,
    apiKeyRevokedYearCounts,
    apiKeyScopeCounts,
    apiKeyScopes,
    apiKeyStateCategoryCounts,
    apiKeyStatus,
    apiKeyStatusCounts,
    apiKeyTotal,
    apiKeyTotalAll,
    apiKeyUsageCounts,
    apiKeyVisible,
    apiKeyYearCounts,
    apiKeys,
    apiKeysLoadFailed,
    apiKeysLoaded,
    createApiKey,
    dateLocale,
    issuedApiKey,
    refreshApiKeys,
    revokeApiKey,
    setApiKeyFilters,
    setApiKeyName,
    setApiKeyRateLimit,
    setApiKeyScopes,
    showMoreApiKeys,
    t,
    updateApiKeyFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="api-keys-title">
      <div className="section-title">
        <h2 id="api-keys-title">API KEYS</h2>
        <b>{apiKeyTotalAll} keys · owner only</b>
      </div>
      <p className="empty-state">
        {t("API キーごとにスコープ（権限範囲）を指定して発行できます。 読み取り（read）・実行（run）・書き込み（write）・管理（admin）の 4 種で、run / write は read を含み、admin は全権です。 スコープ未指定で発行した従来のキーは全権のままです。 レート制限（1 分あたりの回数、1〜10000）を指定したキーだけに キー単位の上限が付き、空欄と従来のキーは制限なしです。 生のキーは発行直後だけ表示されます。")}
      </p>
      <div className="history-tools">
        <input
          aria-label={t("APIキー名")}
          placeholder={t("キー名")}
          value={apiKeyName}
          onChange={(event) => setApiKeyName(event.target.value)}
        />
        {apiKeyScopeOptions.map(({ scope, label }) => (
          <label key={scope}>
            <input
              type="checkbox"
              checked={apiKeyScopes.includes(scope)}
              onChange={(event) =>
                setApiKeyScopes((current) =>
                  event.target.checked
                    ? [...current, scope]
                    : current.filter((item) => item !== scope),
                )
              }
            />
            {t(label)}
          </label>
        ))}
        <input
          aria-label={t("APIキーのレート制限（1分あたり、空欄は制限なし）")}
          placeholder={t("上限/分（空欄は制限なし）")}
          inputMode="numeric"
          value={apiKeyRateLimit}
          onChange={(event) => setApiKeyRateLimit(event.target.value)}
        />
        <button
          type="button"
          className="secondary"
          onClick={createApiKey}
          disabled={!apiKeyName.trim() || apiKeyScopes.length === 0}
        >
          {t("発行")}
        </button>
        <button type="button" className="secondary" onClick={() => void refreshApiKeys()}>
          {t("一覧を表示")}
        </button>
      </div>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("APIキー検索")}
          placeholder={t("名前・接頭辞・ID・スコープ…")}
          value={apiKeyFilters.query}
          onChange={(event) =>
            updateApiKeyFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("APIキー検索の対象")}
          value={apiKeyFilters.match}
          onChange={(event) =>
            updateApiKeyFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="prefix">{t("接頭辞だけ")}</option>
          <option value="id">{t("IDだけ")}</option>
          <option value="scope">{t("スコープだけ")}</option>
        </select>
        <select
          aria-label={t("APIキーのスコープで絞り込み")}
          value={apiKeyFilters.scope}
          onChange={(event) =>
            updateApiKeyFilters({ scope: event.target.value })
          }
        >
          <option value="">{t("スコープすべて")}</option>
          {apiKeyScopeOptions.map(({ scope }) => {
            const count = apiKeyScopeCounts.find(
              (entry) => entry.scope === scope,
            )?.count;
            return (
              <option key={scope} value={scope}>
                {count === undefined ? scope : `${scope} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("除外スコープで絞り込み")}
          value={apiKeyFilters.excludeScope}
          onChange={(event) =>
            updateApiKeyFilters({ excludeScope: event.target.value })
          }
        >
          <option value="">{t("除外スコープなし")}</option>
          {apiKeyScopeOptions.map(({ scope }) => {
            const count = apiKeyScopeCounts.find(
              (entry) => entry.scope === scope,
            )?.count;
            return (
              <option key={scope} value={scope}>
                {count === undefined ? scope : `${scope} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("APIキーの状態で絞り込み")}
          value={apiKeyFilters.status}
          onChange={(event) =>
            updateApiKeyFilters({ status: event.target.value })
          }
        >
          <option value="">{t("状態すべて")}</option>
          {(["active", "revoked"] as const).map((status) => {
            const count = apiKeyStatusCounts.find(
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
          aria-label={t("APIキーのレート制限で絞り込み")}
          value={apiKeyFilters.rateLimit}
          onChange={(event) =>
            updateApiKeyFilters({ rateLimit: event.target.value })
          }
        >
          <option value="">{t("レート制限すべて")}</option>
          {(["limited", "unlimited"] as const).map((rateLimit) => {
            const count = apiKeyRateLimitCounts.find(
              (entry) => entry.rateLimit === rateLimit,
            )?.count;
            const label =
              rateLimit === "limited"
                ? t("レート制限あり")
                : t("レート制限なし");
            return (
              <option key={rateLimit} value={rateLimit}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <input
          aria-label={t("APIキーのレート制限の下限")}
          placeholder={t("下限/分")}
          inputMode="numeric"
          value={apiKeyFilters.minRateLimit}
          onChange={(event) =>
            updateApiKeyFilters({ minRateLimit: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのレート制限の上限")}
          placeholder={t("上限/分")}
          inputMode="numeric"
          value={apiKeyFilters.maxRateLimit}
          onChange={(event) =>
            updateApiKeyFilters({ maxRateLimit: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの利用有無で絞り込み")}
          value={apiKeyFilters.usage}
          onChange={(event) =>
            updateApiKeyFilters({ usage: event.target.value })
          }
        >
          <option value="">{t("利用有無すべて")}</option>
          {(["used", "unused"] as const).map((usage) => {
            const count = apiKeyUsageCounts.find(
              (entry) => entry.usage === usage,
            )?.count;
            const label =
              usage === "used" ? t("利用あり") : t("未使用");
            return (
              <option key={usage} value={usage}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("APIキーの並び順")}
          value={apiKeyFilters.sort}
          onChange={(event) =>
            updateApiKeyFilters({ sort: event.target.value })
          }
        >
          <option value="created-asc">{t("発行の古い順")}</option>
          <option value="created-desc">{t("発行の新しい順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="last-used-desc">{t("最終利用の新しい順")}</option>
          <option value="last-used-asc">{t("最終利用の古い順")}</option>
          <option value="rate-limit-asc">{t("レート制限の小さい順")}</option>
          <option value="rate-limit-desc">{t("レート制限の大きい順")}</option>
          <option value="scopes-asc">{t("スコープの少ない順")}</option>
          <option value="scopes-desc">{t("スコープの多い順")}</option>
          <option value="prefix-asc">{t("接頭辞の昇順")}</option>
          <option value="prefix-desc">{t("接頭辞の降順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="revoked-first">{t("失効済みを優先")}</option>
          <option value="active-first">{t("有効を優先")}</option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="revoked-desc">{t("失効の新しい順")}</option>
          <option value="revoked-asc">{t("失効の古い順")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="access-desc">{t("権限の強い順")}</option>
          <option value="access-asc">{t("権限の弱い順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="category">{t("制限区分順")}</option>
          <option value="category-desc">{t("制限区分逆順")}</option>
          <option value="created-month-asc">{t("発行年月の古い順")}</option>
          <option value="created-month-desc">{t("発行年月の新しい順")}</option>
          <option value="prefix-length-asc">{t("接頭辞の短い順")}</option>
          <option value="prefix-length-desc">{t("接頭辞の長い順")}</option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="state-category">{t("状態区分順")}</option>
          <option value="state-category-desc">{t("状態区分逆順")}</option>
          <option value="created-weekday-asc">{t("発行曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("発行曜日の遅い順")}</option>
          <option value="created-day-asc">{t("発行日の早い順")}</option>
          <option value="created-day-desc">{t("発行日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="scope-length-asc">{t("スコープ名合計の短い順")}</option>
          <option value="scope-length-desc">{t("スコープ名合計の長い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("発行時の早い順")}</option>
          <option value="created-hour-desc">{t("発行時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("発行分の早い順")}</option>
          <option value="created-minute-desc">{t("発行分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-second-asc">{t("発行秒の早い順")}</option>
          <option value="created-second-desc">{t("発行秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">{t("完全区分逆順")}</option>
          <option value="created-millisecond-asc">{t("発行ミリ秒の早い順")}</option>
          <option value="created-millisecond-desc">{t("発行ミリ秒の遅い順")}</option>
          <option value="prefix-suffix-length-asc">{t("接頭辞の末尾区画の短い順")}</option>
          <option value="prefix-suffix-length-desc">{t("接頭辞の末尾区画の長い順")}</option>
          <option value="prefix-segments-asc">{t("接頭辞の区分数の少ない順")}</option>
          <option value="prefix-segments-desc">{t("接頭辞の区分数の多い順")}</option>
          <option value="combined-words-asc">{t("名前と接頭辞の単語数の少ない順")}</option>
          <option value="combined-words-desc">{t("名前と接頭辞の単語数の多い順")}</option>
          <option value="name-longest-word-asc">{t("名前の最長単語の短い順")}</option>
          <option value="name-longest-word-desc">{t("名前の最長単語の長い順")}</option>
        </select>
        <select
          aria-label={t("APIキーの発行期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateApiKeyFilters(
              apiKeyListPeriodRange(event.target.value as ApiKeyListPeriod),
            );
          }}
        >
          <option value="">{t("発行期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("APIキー発行開始日")}
          type="date"
          value={apiKeyFilters.from}
          onChange={(event) =>
            updateApiKeyFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("APIキー発行終了日")}
          type="date"
          value={apiKeyFilters.to}
          onChange={(event) =>
            updateApiKeyFilters({ to: event.target.value })
          }
        />
        <input
          aria-label={t("APIキー最終利用開始日")}
          type="date"
          value={apiKeyFilters.lastUsedFrom}
          onChange={(event) =>
            updateApiKeyFilters({ lastUsedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("APIキー最終利用終了日")}
          type="date"
          value={apiKeyFilters.lastUsedTo}
          onChange={(event) =>
            updateApiKeyFilters({ lastUsedTo: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの発行年で絞り込み")}
          value={apiKeyFilters.createdYear}
          onChange={(event) =>
            updateApiKeyFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("発行年すべて")}</option>
          {apiKeyYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行年で絞り込み")}
          value={apiKeyFilters.excludeCreatedYear}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedYear: event.target.value })
          }
        >
          <option value="">{t("除外発行年なし")}</option>
          {apiKeyYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーのスコープ数の下限")}
          placeholder={t("スコープ数下限")}
          inputMode="numeric"
          value={apiKeyFilters.minScopes}
          onChange={(event) =>
            updateApiKeyFilters({ minScopes: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのスコープ数の上限")}
          placeholder={t("スコープ数上限")}
          inputMode="numeric"
          value={apiKeyFilters.maxScopes}
          onChange={(event) =>
            updateApiKeyFilters({ maxScopes: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の最小文字数")}
          placeholder={t("名前の最小文字数")}
          inputMode="numeric"
          value={apiKeyFilters.minNameLength}
          onChange={(event) =>
            updateApiKeyFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の最大文字数")}
          placeholder={t("名前の最大文字数")}
          inputMode="numeric"
          value={apiKeyFilters.maxNameLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキー失効開始日")}
          type="date"
          value={apiKeyFilters.revokedFrom}
          onChange={(event) =>
            updateApiKeyFilters({ revokedFrom: event.target.value })
          }
        />
        <input
          aria-label={t("APIキー失効終了日")}
          type="date"
          value={apiKeyFilters.revokedTo}
          onChange={(event) =>
            updateApiKeyFilters({ revokedTo: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの複合区分で絞り込み")}
          value={apiKeyFilters.lifecycle}
          onChange={(event) =>
            updateApiKeyFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {(
            [
              ["active-used", t("有効・利用あり")],
              ["active-unused", t("有効・未使用")],
              ["revoked-used", t("失効済み・利用あり")],
              ["revoked-unused", t("失効済み・未使用")],
            ] as const
          ).map(([lifecycle, label]) => {
            const count = apiKeyLifecycleCounts.find(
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
          aria-label={t("除外複合区分で絞り込み")}
          value={apiKeyFilters.excludeLifecycle}
          onChange={(event) =>
            updateApiKeyFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {(
            [
              ["active-used", t("有効・利用あり")],
              ["active-unused", t("有効・未使用")],
              ["revoked-used", t("失効済み・利用あり")],
              ["revoked-unused", t("失効済み・未使用")],
            ] as const
          ).map(([lifecycle, label]) => {
            const count = apiKeyLifecycleCounts.find(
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
          aria-label={t("APIキーの権限区分で絞り込み")}
          value={apiKeyFilters.access}
          onChange={(event) =>
            updateApiKeyFilters({ access: event.target.value })
          }
        >
          <option value="">{t("権限区分すべて")}</option>
          {(
            [
              ["admin", t("管理者")],
              ["write", t("書き込み")],
              ["run", t("実行")],
              ["read", t("読み取りのみ")],
            ] as const
          ).map(([access, label]) => {
            const count = apiKeyAccessCounts.find(
              (entry) => entry.access === access,
            )?.count;
            return (
              <option key={access} value={access}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("除外権限区分で絞り込み")}
          value={apiKeyFilters.excludeAccess}
          onChange={(event) =>
            updateApiKeyFilters({ excludeAccess: event.target.value })
          }
        >
          <option value="">{t("除外権限区分なし")}</option>
          {(
            [
              ["admin", t("管理者")],
              ["write", t("書き込み")],
              ["run", t("実行")],
              ["read", t("読み取りのみ")],
            ] as const
          ).map(([access, label]) => {
            const count = apiKeyAccessCounts.find(
              (entry) => entry.access === access,
            )?.count;
            return (
              <option key={access} value={access}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("APIキーの最終利用年で絞り込み")}
          value={apiKeyFilters.lastUsedYear}
          onChange={(event) =>
            updateApiKeyFilters({ lastUsedYear: event.target.value })
          }
        >
          <option value="">{t("最終利用年すべて")}</option>
          {apiKeyLastUsedYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外最終利用年で絞り込み")}
          value={apiKeyFilters.excludeLastUsedYear}
          onChange={(event) =>
            updateApiKeyFilters({ excludeLastUsedYear: event.target.value })
          }
        >
          <option value="">{t("除外最終利用年なし")}</option>
          {apiKeyLastUsedYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの失効年で絞り込み")}
          value={apiKeyFilters.revokedYear}
          onChange={(event) =>
            updateApiKeyFilters({ revokedYear: event.target.value })
          }
        >
          <option value="">{t("失効年すべて")}</option>
          {apiKeyRevokedYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外失効年で絞り込み")}
          value={apiKeyFilters.excludeRevokedYear}
          onChange={(event) =>
            updateApiKeyFilters({ excludeRevokedYear: event.target.value })
          }
        >
          <option value="">{t("除外失効年なし")}</option>
          {apiKeyRevokedYearCounts.map(({ year, count }) => (
            <option key={year} value={year}>
              {`${year} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの制限区分で絞り込み")}
          value={apiKeyFilters.category}
          onChange={(event) =>
            updateApiKeyFilters({ category: event.target.value })
          }
        >
          <option value="">{t("制限区分すべて")}</option>
          {(
            [
              ["active-limited", t("有効・制限あり")],
              ["active-unlimited", t("有効・制限なし")],
              ["revoked-limited", t("失効済み・制限あり")],
              ["revoked-unlimited", t("失効済み・制限なし")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyCategoryCounts.find(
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
          aria-label={t("除外制限区分で絞り込み")}
          value={apiKeyFilters.excludeCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外制限区分なし")}</option>
          {(
            [
              ["active-limited", t("有効・制限あり")],
              ["active-unlimited", t("有効・制限なし")],
              ["revoked-limited", t("失効済み・制限あり")],
              ["revoked-unlimited", t("失効済み・制限なし")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyCategoryCounts.find(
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
          aria-label={t("APIキーの発行年月で絞り込み")}
          value={apiKeyFilters.createdMonth}
          onChange={(event) =>
            updateApiKeyFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("発行年月すべて")}</option>
          {apiKeyCreatedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行年月で絞り込み")}
          value={apiKeyFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedMonth: event.target.value })
          }
        >
          <option value="">{t("除外発行年月なし")}</option>
          {apiKeyCreatedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの最終利用年月で絞り込み")}
          value={apiKeyFilters.lastUsedMonth}
          onChange={(event) =>
            updateApiKeyFilters({ lastUsedMonth: event.target.value })
          }
        >
          <option value="">{t("最終利用年月すべて")}</option>
          {apiKeyLastUsedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外最終利用年月で絞り込み")}
          value={apiKeyFilters.excludeLastUsedMonth}
          onChange={(event) =>
            updateApiKeyFilters({ excludeLastUsedMonth: event.target.value })
          }
        >
          <option value="">{t("除外最終利用年月なし")}</option>
          {apiKeyLastUsedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの失効年月で絞り込み")}
          value={apiKeyFilters.revokedMonth}
          onChange={(event) =>
            updateApiKeyFilters({ revokedMonth: event.target.value })
          }
        >
          <option value="">{t("失効年月すべて")}</option>
          {apiKeyRevokedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外失効年月で絞り込み")}
          value={apiKeyFilters.excludeRevokedMonth}
          onChange={(event) =>
            updateApiKeyFilters({ excludeRevokedMonth: event.target.value })
          }
        >
          <option value="">{t("除外失効年月なし")}</option>
          {apiKeyRevokedMonthCounts.map(({ month, count }) => (
            <option key={month} value={month}>
              {`${month} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの接頭辞の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("接頭辞文字数下限")}
          value={apiKeyFilters.minPrefixLength}
          onChange={(event) =>
            updateApiKeyFilters({ minPrefixLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの接頭辞の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("接頭辞文字数上限")}
          value={apiKeyFilters.maxPrefixLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxPrefixLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのIDの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ID文字数下限")}
          value={apiKeyFilters.minIdLength}
          onChange={(event) =>
            updateApiKeyFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのIDの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ID文字数上限")}
          value={apiKeyFilters.maxIdLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxIdLength: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの状態区分で絞り込み")}
          value={apiKeyFilters.stateCategory}
          onChange={(event) =>
            updateApiKeyFilters({ stateCategory: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {(
            [
              ["admin-used", t("管理者・利用あり")],
              ["admin-unused", t("管理者・未使用")],
              ["write-used", t("書き込み・利用あり")],
              ["write-unused", t("書き込み・未使用")],
              ["run-used", t("実行・利用あり")],
              ["run-unused", t("実行・未使用")],
              ["read-used", t("読み取り・利用あり")],
              ["read-unused", t("読み取り・未使用")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyStateCategoryCounts.find(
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
          aria-label={t("除外状態区分で絞り込み")}
          value={apiKeyFilters.excludeStateCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeStateCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {(
            [
              ["admin-used", t("管理者・利用あり")],
              ["admin-unused", t("管理者・未使用")],
              ["write-used", t("書き込み・利用あり")],
              ["write-unused", t("書き込み・未使用")],
              ["run-used", t("実行・利用あり")],
              ["run-unused", t("実行・未使用")],
              ["read-used", t("読み取り・利用あり")],
              ["read-unused", t("読み取り・未使用")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyStateCategoryCounts.find(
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
          aria-label={t("APIキーの発行曜日で絞り込み")}
          value={apiKeyFilters.createdWeekday}
          onChange={(event) =>
            updateApiKeyFilters({ createdWeekday: event.target.value })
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
            const count = apiKeyCreatedWeekdayCounts.find(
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
          aria-label={t("除外発行曜日で絞り込み")}
          value={apiKeyFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedWeekday: event.target.value })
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
            const count = apiKeyCreatedWeekdayCounts.find(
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
          aria-label={t("APIキーの発行日で絞り込み")}
          value={apiKeyFilters.createdDay}
          onChange={(event) =>
            updateApiKeyFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("発行日すべて")}</option>
          {apiKeyCreatedDayCounts.map(({ day, count }) => (
            <option key={day} value={String(day)}>
              {`${day} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行日で絞り込み")}
          value={apiKeyFilters.excludeCreatedDay}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外発行日なし")}</option>
          {apiKeyCreatedDayCounts.map(({ day, count }) => (
            <option key={day} value={String(day)}>
              {`${day} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの名前と接頭辞の合計最小文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最小文字数")}
          value={apiKeyFilters.minTotalLength}
          onChange={(event) =>
            updateApiKeyFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前と接頭辞の合計最大文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最大文字数")}
          value={apiKeyFilters.maxTotalLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの最長項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最小文字数")}
          value={apiKeyFilters.minLongestLength}
          onChange={(event) =>
            updateApiKeyFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの最長項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最大文字数")}
          value={apiKeyFilters.maxLongestLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのスコープ名合計の最小文字数")}
          type="number"
          min="0"
          max="100"
          placeholder={t("スコープ名合計の最小文字数")}
          value={apiKeyFilters.minScopeLength}
          onChange={(event) =>
            updateApiKeyFilters({ minScopeLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーのスコープ名合計の最大文字数")}
          type="number"
          min="0"
          max="100"
          placeholder={t("スコープ名合計の最大文字数")}
          value={apiKeyFilters.maxScopeLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxScopeLength: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの詳細区分で絞り込み")}
          value={apiKeyFilters.detailCategory}
          onChange={(event) =>
            updateApiKeyFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {(
            [
              ["active-admin-limited", t("有効・管理者・制限あり")],
              ["active-admin-unlimited", t("有効・管理者・制限なし")],
              ["active-write-limited", t("有効・書き込み・制限あり")],
              ["active-write-unlimited", t("有効・書き込み・制限なし")],
              ["active-run-limited", t("有効・実行・制限あり")],
              ["active-run-unlimited", t("有効・実行・制限なし")],
              ["active-read-limited", t("有効・読み取り・制限あり")],
              ["active-read-unlimited", t("有効・読み取り・制限なし")],
              ["revoked-admin-limited", t("失効済み・管理者・制限あり")],
              ["revoked-admin-unlimited", t("失効済み・管理者・制限なし")],
              ["revoked-write-limited", t("失効済み・書き込み・制限あり")],
              ["revoked-write-unlimited", t("失効済み・書き込み・制限なし")],
              ["revoked-run-limited", t("失効済み・実行・制限あり")],
              ["revoked-run-unlimited", t("失効済み・実行・制限なし")],
              ["revoked-read-limited", t("失効済み・読み取り・制限あり")],
              ["revoked-read-unlimited", t("失効済み・読み取り・制限なし")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyDetailCategoryCounts.find(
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
          aria-label={t("除外詳細区分で絞り込み")}
          value={apiKeyFilters.excludeDetailCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {(
            [
              ["active-admin-limited", t("有効・管理者・制限あり")],
              ["active-admin-unlimited", t("有効・管理者・制限なし")],
              ["active-write-limited", t("有効・書き込み・制限あり")],
              ["active-write-unlimited", t("有効・書き込み・制限なし")],
              ["active-run-limited", t("有効・実行・制限あり")],
              ["active-run-unlimited", t("有効・実行・制限なし")],
              ["active-read-limited", t("有効・読み取り・制限あり")],
              ["active-read-unlimited", t("有効・読み取り・制限なし")],
              ["revoked-admin-limited", t("失効済み・管理者・制限あり")],
              ["revoked-admin-unlimited", t("失効済み・管理者・制限なし")],
              ["revoked-write-limited", t("失効済み・書き込み・制限あり")],
              ["revoked-write-unlimited", t("失効済み・書き込み・制限なし")],
              ["revoked-run-limited", t("失効済み・実行・制限あり")],
              ["revoked-run-unlimited", t("失効済み・実行・制限なし")],
              ["revoked-read-limited", t("失効済み・読み取り・制限あり")],
              ["revoked-read-unlimited", t("失効済み・読み取り・制限なし")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyDetailCategoryCounts.find(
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
          aria-label={t("APIキーの発行時で絞り込み")}
          value={apiKeyFilters.createdHour}
          onChange={(event) =>
            updateApiKeyFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("発行時すべて")}</option>
          {apiKeyCreatedHourCounts.map(({ hour, count }) => (
            <option key={hour} value={String(hour)}>
              {`${hour} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行時で絞り込み")}
          value={apiKeyFilters.excludeCreatedHour}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外発行時なし")}</option>
          {apiKeyCreatedHourCounts.map(({ hour, count }) => (
            <option key={hour} value={String(hour)}>
              {`${hour} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの名前と接頭辞とIDの合計最小文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（ID含む）の最小文字数")}
          value={apiKeyFilters.minCombinedLength}
          onChange={(event) =>
            updateApiKeyFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前と接頭辞とIDの合計最大文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（ID含む）の最大文字数")}
          value={apiKeyFilters.maxCombinedLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの最短項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最小文字数")}
          value={apiKeyFilters.minShortestLength}
          onChange={(event) =>
            updateApiKeyFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの最短項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最大文字数")}
          value={apiKeyFilters.maxShortestLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの拡張区分で絞り込み")}
          value={apiKeyFilters.extendedCategory}
          onChange={(event) =>
            updateApiKeyFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["active-admin-limited-used", t("有効・管理者・制限あり・利用あり")],
              ["active-admin-limited-unused", t("有効・管理者・制限あり・未使用")],
              ["active-admin-unlimited-used", t("有効・管理者・制限なし・利用あり")],
              ["active-admin-unlimited-unused", t("有効・管理者・制限なし・未使用")],
              ["active-write-limited-used", t("有効・書き込み・制限あり・利用あり")],
              ["active-write-limited-unused", t("有効・書き込み・制限あり・未使用")],
              ["active-write-unlimited-used", t("有効・書き込み・制限なし・利用あり")],
              ["active-write-unlimited-unused", t("有効・書き込み・制限なし・未使用")],
              ["active-run-limited-used", t("有効・実行・制限あり・利用あり")],
              ["active-run-limited-unused", t("有効・実行・制限あり・未使用")],
              ["active-run-unlimited-used", t("有効・実行・制限なし・利用あり")],
              ["active-run-unlimited-unused", t("有効・実行・制限なし・未使用")],
              ["active-read-limited-used", t("有効・読み取り・制限あり・利用あり")],
              ["active-read-limited-unused", t("有効・読み取り・制限あり・未使用")],
              ["active-read-unlimited-used", t("有効・読み取り・制限なし・利用あり")],
              ["active-read-unlimited-unused", t("有効・読み取り・制限なし・未使用")],
              ["revoked-admin-limited-used", t("失効済み・管理者・制限あり・利用あり")],
              ["revoked-admin-limited-unused", t("失効済み・管理者・制限あり・未使用")],
              ["revoked-admin-unlimited-used", t("失効済み・管理者・制限なし・利用あり")],
              ["revoked-admin-unlimited-unused", t("失効済み・管理者・制限なし・未使用")],
              ["revoked-write-limited-used", t("失効済み・書き込み・制限あり・利用あり")],
              ["revoked-write-limited-unused", t("失効済み・書き込み・制限あり・未使用")],
              ["revoked-write-unlimited-used", t("失効済み・書き込み・制限なし・利用あり")],
              ["revoked-write-unlimited-unused", t("失効済み・書き込み・制限なし・未使用")],
              ["revoked-run-limited-used", t("失効済み・実行・制限あり・利用あり")],
              ["revoked-run-limited-unused", t("失効済み・実行・制限あり・未使用")],
              ["revoked-run-unlimited-used", t("失効済み・実行・制限なし・利用あり")],
              ["revoked-run-unlimited-unused", t("失効済み・実行・制限なし・未使用")],
              ["revoked-read-limited-used", t("失効済み・読み取り・制限あり・利用あり")],
              ["revoked-read-limited-unused", t("失効済み・読み取り・制限あり・未使用")],
              ["revoked-read-unlimited-used", t("失効済み・読み取り・制限なし・利用あり")],
              ["revoked-read-unlimited-unused", t("失効済み・読み取り・制限なし・未使用")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyExtendedCategoryCounts.find(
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
          aria-label={t("除外拡張区分で絞り込み")}
          value={apiKeyFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["active-admin-limited-used", t("有効・管理者・制限あり・利用あり")],
              ["active-admin-limited-unused", t("有効・管理者・制限あり・未使用")],
              ["active-admin-unlimited-used", t("有効・管理者・制限なし・利用あり")],
              ["active-admin-unlimited-unused", t("有効・管理者・制限なし・未使用")],
              ["active-write-limited-used", t("有効・書き込み・制限あり・利用あり")],
              ["active-write-limited-unused", t("有効・書き込み・制限あり・未使用")],
              ["active-write-unlimited-used", t("有効・書き込み・制限なし・利用あり")],
              ["active-write-unlimited-unused", t("有効・書き込み・制限なし・未使用")],
              ["active-run-limited-used", t("有効・実行・制限あり・利用あり")],
              ["active-run-limited-unused", t("有効・実行・制限あり・未使用")],
              ["active-run-unlimited-used", t("有効・実行・制限なし・利用あり")],
              ["active-run-unlimited-unused", t("有効・実行・制限なし・未使用")],
              ["active-read-limited-used", t("有効・読み取り・制限あり・利用あり")],
              ["active-read-limited-unused", t("有効・読み取り・制限あり・未使用")],
              ["active-read-unlimited-used", t("有効・読み取り・制限なし・利用あり")],
              ["active-read-unlimited-unused", t("有効・読み取り・制限なし・未使用")],
              ["revoked-admin-limited-used", t("失効済み・管理者・制限あり・利用あり")],
              ["revoked-admin-limited-unused", t("失効済み・管理者・制限あり・未使用")],
              ["revoked-admin-unlimited-used", t("失効済み・管理者・制限なし・利用あり")],
              ["revoked-admin-unlimited-unused", t("失効済み・管理者・制限なし・未使用")],
              ["revoked-write-limited-used", t("失効済み・書き込み・制限あり・利用あり")],
              ["revoked-write-limited-unused", t("失効済み・書き込み・制限あり・未使用")],
              ["revoked-write-unlimited-used", t("失効済み・書き込み・制限なし・利用あり")],
              ["revoked-write-unlimited-unused", t("失効済み・書き込み・制限なし・未使用")],
              ["revoked-run-limited-used", t("失効済み・実行・制限あり・利用あり")],
              ["revoked-run-limited-unused", t("失効済み・実行・制限あり・未使用")],
              ["revoked-run-unlimited-used", t("失効済み・実行・制限なし・利用あり")],
              ["revoked-run-unlimited-unused", t("失効済み・実行・制限なし・未使用")],
              ["revoked-read-limited-used", t("失効済み・読み取り・制限あり・利用あり")],
              ["revoked-read-limited-unused", t("失効済み・読み取り・制限あり・未使用")],
              ["revoked-read-unlimited-used", t("失効済み・読み取り・制限なし・利用あり")],
              ["revoked-read-unlimited-unused", t("失効済み・読み取り・制限なし・未使用")],
            ] as const
          ).map(([category, label]) => {
            const count = apiKeyExtendedCategoryCounts.find(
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
          aria-label={t("APIキーの発行分で絞り込み")}
          value={apiKeyFilters.createdMinute}
          onChange={(event) =>
            updateApiKeyFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("発行分すべて")}</option>
          {apiKeyCreatedMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行分で絞り込み")}
          value={apiKeyFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外発行分なし")}</option>
          {apiKeyCreatedMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの文字数差の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最小値")}
          value={apiKeyFilters.minLengthSpread}
          onChange={(event) =>
            updateApiKeyFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの文字数差の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最大値")}
          value={apiKeyFilters.maxLengthSpread}
          onChange={(event) =>
            updateApiKeyFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの全区分で絞り込み")}
          value={apiKeyFilters.fullCategory}
          onChange={(event) =>
            updateApiKeyFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {apiKeyFullCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの除外全区分で絞り込み")}
          value={apiKeyFilters.excludeFullCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeFullCategory: event.target.value })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {apiKeyFullCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの発行秒で絞り込み")}
          value={apiKeyFilters.createdSecond}
          onChange={(event) =>
            updateApiKeyFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("発行秒すべて")}</option>
          {apiKeyCreatedSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {`${second} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外発行秒で絞り込み")}
          value={apiKeyFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedSecond: event.target.value })
          }
        >
          <option value="">{t("除外発行秒なし")}</option>
          {apiKeyCreatedSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {`${second} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの中央値項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最小文字数")}
          value={apiKeyFilters.minMedianLength}
          onChange={(event) =>
            updateApiKeyFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの中央値項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最大文字数")}
          value={apiKeyFilters.maxMedianLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の単語数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最小値")}
          value={apiKeyFilters.minNameWords}
          onChange={(event) =>
            updateApiKeyFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の単語数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最大値")}
          value={apiKeyFilters.maxNameWords}
          onChange={(event) =>
            updateApiKeyFilters({ maxNameWords: event.target.value })
          }
        />
        <select
          aria-label={t("APIキーの完全区分で絞り込み")}
          value={apiKeyFilters.completeCategory}
          onChange={(event) =>
            updateApiKeyFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("完全区分すべて")}</option>
          {apiKeyCompleteCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの除外完全区分で絞り込み")}
          value={apiKeyFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCompleteCategory: event.target.value })
          }
        >
          <option value="">{t("除外完全区分なし")}</option>
          {apiKeyCompleteCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの発行ミリ秒で絞り込み")}
          value={apiKeyFilters.createdMillisecond}
          onChange={(event) =>
            updateApiKeyFilters({ createdMillisecond: event.target.value })
          }
        >
          <option value="">{t("発行ミリ秒すべて")}</option>
          {apiKeyCreatedMillisecondCounts.map((entry) => (
            <option key={entry.millisecond} value={String(entry.millisecond)}>
              {entry.millisecond}{t("ミリ秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの除外発行ミリ秒で絞り込み")}
          value={apiKeyFilters.excludeCreatedMillisecond}
          onChange={(event) =>
            updateApiKeyFilters({ excludeCreatedMillisecond: event.target.value })
          }
        >
          <option value="">{t("除外発行ミリ秒なし")}</option>
          {apiKeyCreatedMillisecondCounts.map((entry) => (
            <option key={entry.millisecond} value={String(entry.millisecond)}>
              {entry.millisecond}{t("ミリ秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの接頭辞の末尾区画の文字数で絞り込み")}
          value={apiKeyFilters.prefixSuffixLength}
          onChange={(event) =>
            updateApiKeyFilters({ prefixSuffixLength: event.target.value })
          }
        >
          <option value="">{t("接頭辞の末尾区画の文字数すべて")}</option>
          {apiKeyPrefixSuffixLengthCounts.map((entry) => (
            <option
              key={entry.prefixSuffixLength}
              value={String(entry.prefixSuffixLength)}
            >
              {entry.prefixSuffixLength}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("APIキーの除外接頭辞の末尾区画の文字数で絞り込み")}
          value={apiKeyFilters.excludePrefixSuffixLength}
          onChange={(event) =>
            updateApiKeyFilters({ excludePrefixSuffixLength: event.target.value })
          }
        >
          <option value="">{t("除外接頭辞の末尾区画の文字数なし")}</option>
          {apiKeyPrefixSuffixLengthCounts.map((entry) => (
            <option
              key={entry.prefixSuffixLength}
              value={String(entry.prefixSuffixLength)}
            >
              {entry.prefixSuffixLength}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("APIキーの接頭辞の区分数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("接頭辞の区分数の最小値")}
          value={apiKeyFilters.minPrefixSegments}
          onChange={(event) =>
            updateApiKeyFilters({ minPrefixSegments: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの接頭辞の区分数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("接頭辞の区分数の最大値")}
          value={apiKeyFilters.maxPrefixSegments}
          onChange={(event) =>
            updateApiKeyFilters({ maxPrefixSegments: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前と接頭辞の単語数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前と接頭辞の単語数の最小値")}
          value={apiKeyFilters.minCombinedWords}
          onChange={(event) =>
            updateApiKeyFilters({ minCombinedWords: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前と接頭辞の単語数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前と接頭辞の単語数の最大値")}
          value={apiKeyFilters.maxCombinedWords}
          onChange={(event) =>
            updateApiKeyFilters({ maxCombinedWords: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の最長単語の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最小文字数")}
          value={apiKeyFilters.minNameLongestWordLength}
          onChange={(event) =>
            updateApiKeyFilters({ minNameLongestWordLength: event.target.value })
          }
        />
        <input
          aria-label={t("APIキーの名前の最長単語の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最大文字数")}
          value={apiKeyFilters.maxNameLongestWordLength}
          onChange={(event) =>
            updateApiKeyFilters({ maxNameLongestWordLength: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          onClick={() => void refreshApiKeys()}
        >
          {t("APIキーを検索")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeApiKeyListFilterCount(apiKeyFilters) === 0}
          onClick={() => setApiKeyFilters(emptyApiKeyListFilters)}
        >
          {t("条件をクリア")}
          {activeApiKeyListFilterCount(apiKeyFilters) > 0
            ? ` (${activeApiKeyListFilterCount(apiKeyFilters)})`
            : ""}
        </button>
      </div>
      {apiKeyListFilterError(apiKeyFilters) && (
        <p className="empty-state" role="alert">
          {apiKeyListFilterError(apiKeyFilters) === "scope"
            ? t("スコープと除外スコープは違うものにしてください。")
            : apiKeyListFilterError(apiKeyFilters) === "rateLimit"
              ? t("レート制限の範囲を確認してください。")
              : apiKeyListFilterError(apiKeyFilters) === "createdYear"
                ? t("発行年と除外発行年は違うものにしてください。")
                : apiKeyListFilterError(apiKeyFilters) === "scopes"
                  ? t("スコープ数の範囲を確認してください。")
                  : apiKeyListFilterError(apiKeyFilters) === "nameLength"
                    ? t("名前の最小文字数は最大文字数以下にしてください。")
                    : apiKeyListFilterError(apiKeyFilters) === "lifecycle"
                      ? t("複合区分と状態・利用有無・除外複合区分を確認してください。")
                      : apiKeyListFilterError(apiKeyFilters) === "access"
                        ? t("権限区分と除外権限区分は違うものにしてください。")
                        : apiKeyListFilterError(apiKeyFilters) ===
                            "lastUsedYear"
                          ? t("最終利用年と除外最終利用年・利用有無を確認してください。")
                          : apiKeyListFilterError(apiKeyFilters) ===
                              "revokedYear"
                            ? t("失効年と除外失効年・状態を確認してください。")
                            : apiKeyListFilterError(apiKeyFilters) ===
                                "category"
                              ? t("制限区分と状態・レート制限・除外制限区分を確認してください。")
                              : apiKeyListFilterError(apiKeyFilters) ===
                                  "createdMonth"
                                ? t("発行年月と除外発行年月・発行年を確認してください。")
                                : apiKeyListFilterError(apiKeyFilters) ===
                                    "lastUsedMonth"
                                  ? t("最終利用年月と除外最終利用年月・利用有無を確認してください。")
                                  : apiKeyListFilterError(apiKeyFilters) ===
                                      "revokedMonth"
                                    ? t("失効年月と除外失効年月・状態を確認してください。")
                                    : apiKeyListFilterError(
                                          apiKeyFilters,
                                        ) === "prefixLength"
                                      ? t("接頭辞の文字数の範囲を確認してください。")
                                      : apiKeyListFilterError(
                                            apiKeyFilters,
                                          ) === "idLength"
                                        ? t("IDの文字数の範囲を確認してください。")
                                        : apiKeyListFilterError(
                                              apiKeyFilters,
                                            ) === "stateCategory"
                                          ? t("状態区分と権限区分・利用有無・除外状態区分を確認してください。")
                                          : apiKeyListFilterError(
                                                apiKeyFilters,
                                              ) === "createdWeekday"
                                            ? t("発行曜日と除外発行曜日を確認してください。")
                                            : apiKeyListFilterError(
                                                  apiKeyFilters,
                                                ) === "createdDay"
                                              ? t("発行日と除外発行日・発行年月を確認してください。")
                                              : apiKeyListFilterError(
                                                    apiKeyFilters,
                                                  ) === "totalLength"
                                                ? t("合計の文字数の範囲を確認してください。")
                                                : apiKeyListFilterError(
                                                      apiKeyFilters,
                                                    ) === "longestLength"
                                                  ? t("最長項目の文字数の範囲を確認してください。")
                                                  : apiKeyListFilterError(
                                                        apiKeyFilters,
                                                      ) === "detailCategory"
                                                    ? t("詳細区分と状態・権限区分・レート制限・除外詳細区分を確認してください。")
                                                    : apiKeyListFilterError(apiKeyFilters) === "createdHour"
                                                      ? t("発行時と除外発行時を確認してください。")
                                                      : apiKeyListFilterError(apiKeyFilters) === "combinedLength"
                                                        ? t("合計（ID含む）の文字数の範囲を確認してください。")
                                                        : apiKeyListFilterError(apiKeyFilters) === "shortestLength"
                                                          ? t("最短項目の文字数の範囲を確認してください。")
                                                          : apiKeyListFilterError(apiKeyFilters) === "extendedCategory"
                                                            ? t("拡張区分と詳細区分・利用有無・除外拡張区分を確認してください。")
                                                            : apiKeyListFilterError(apiKeyFilters) === "createdMinute"
                                                              ? t("発行分と除外発行分を確認してください。")
                                                              : apiKeyListFilterError(apiKeyFilters) === "lengthSpread"
                                                                ? t("文字数差の範囲を確認してください。")
                                                                : apiKeyListFilterError(apiKeyFilters) === "fullCategory"
? t("全区分と拡張区分・名前の空白・除外全区分を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "createdSecond"
? t("発行秒と除外発行秒を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "medianLength"
? t("中央値項目の文字数の範囲を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "nameWords"
? t("名前の単語数の範囲を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "completeCategory"
? t("完全区分と全区分・接頭辞の数字・除外完全区分を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "millisecond"
? t("発行ミリ秒と除外発行ミリ秒を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "prefixSuffixLength"
? t("接頭辞の末尾区画の文字数を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "prefixSegments"
? t("接頭辞の区分数の範囲を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "combinedWords"
? t("名前と接頭辞の単語数の範囲を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "nameLongestWord"
? t("名前の最長単語の文字数の範囲を確認してください。")
: apiKeyListFilterError(apiKeyFilters) === "scopeLength"
                                                    ? t("スコープ名合計の文字数の範囲を確認してください。")
                                                    : t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {issuedApiKey && (
        <p className="marketplace-status" role="status">
          {t("発行しました（この表示だけです）: ")}{" "}
          <code>{issuedApiKey}</code>
        </p>
      )}
      {apiKeyStatus && <p className="marketplace-status" role="status">{apiKeyStatus}</p>}
      {apiKeysLoaded && !apiKeysLoadFailed && apiKeys.length === 0 ? (
        <p className="empty-state">
          {activeApiKeyListFilterCount(apiKeyFilters) > 0
            ? t("条件に合うAPIキーはありません。")
            : t("APIキーはまだありません。")}
        </p>
      ) : apiKeys.length > 0 ? (
        <>
        <div className="saved-grid">
          {apiKeys.slice(0, apiKeyVisible).map((key) => (
            <article key={key.id} className="trigger-card">
              <b>{key.name}</b>
              <small>
                {key.prefix}… ·{" "}
                {t("スコープ: {scopes}", {
                  scopes: key.scopes.join(", "),
                })}{" "}
                ·{" "}
                {key.rateLimitPerMinute
                  ? t("上限 {count} 回/分", {
                      count: key.rateLimitPerMinute,
                    })
                  : t("レート制限なし")}
                {key.revokedAt ? t(" · 失効済み") : ""}
              </small>
              <span>
                {t("発行 {date}", {
                  date: new Date(key.createdAt).toLocaleString(dateLocale),
                })}
                {key.lastUsedAt
                  ? t(" · 最終利用 {date}", {
                      date: new Date(key.lastUsedAt).toLocaleString(
                        dateLocale,
                      ),
                    })
                  : ""}
              </span>
              {!key.revokedAt && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => revokeApiKey(key.id)}
                >
                  {t("失効")}
                </button>
              )}
            </article>
          ))}
        </div>
        {apiKeyVisible < apiKeyTotal && (
          <div className="history-tools">
            <button
              type="button"
              className="secondary"
              disabled={apiKeyLoadingMore}
              onClick={() => void showMoreApiKeys()}
            >
              {apiKeyLoadingMore ? t("読み込み中…") : t("さらに表示")}
            </button>
          </div>
        )}
        </>
      ) : null}
    </section>
  );
}
