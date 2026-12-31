// 🖥️ 画面パネル（招待）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeInvitationListFilterCount,
  emptyInvitationListFilters,
  invitationListFilterError,
  invitationListPeriodRange,
} from "../invitation-list";
import type { InvitationListPeriod } from "../invitation-list";
import type { AppView } from "../app-view";

export function InvitationsSection({ view }: { view: AppView }) {
  const {
    dateLocale,
    invitationCategoryCounts,
    invitationCompleteCategoryCounts,
    invitationCreatedCounts,
    invitationCreatedDayCounts,
    invitationCreatedHourCounts,
    invitationCreatedMillisecondCounts,
    invitationCreatedMinuteCounts,
    invitationCreatedMonthCounts,
    invitationCreatedSecondCounts,
    invitationCreatedWeekdayCounts,
    invitationDetailCategoryCounts,
    invitationDomainCounts,
    invitationExpiresDayCounts,
    invitationExpiresHourCounts,
    invitationExpiresMillisecondCounts,
    invitationExpiresMinuteCounts,
    invitationExpiresMonthCounts,
    invitationExpiresSecondCounts,
    invitationExpiresWeekdayCounts,
    invitationExpiryYearCounts,
    invitationExtendedCategoryCounts,
    invitationFilters,
    invitationFullCategoryCounts,
    invitationLifecycleCounts,
    invitationLoadingMore,
    invitationRoleCounts,
    invitationStateCategoryCounts,
    invitationStatus,
    invitationStatusCounts,
    invitationTldLengthCounts,
    invitationTotal,
    invitationTotalAll,
    invitationVisible,
    invitationYearCounts,
    invitations,
    invitationsLoadFailed,
    invitationsLoaded,
    refreshInvitations,
    setInvitationFilters,
    showMoreInvitations,
    t,
    updateInvitationFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="invitations-title">
      <div className="section-title">
        <h2 id="invitations-title">INVITATIONS</h2>
        <b>{invitationTotalAll} invitations</b>
      </div>
      <p className="empty-state">
        {t("未受諾と期限切れの招待をキーワード（空白で複数語、-語で除外）・検索対象・ロール・除外ロール・状態・除外状態・メールドメイン・除外ドメイン・発行年・除外発行年・名前の文字数・複合区分・除外複合区分・期限年・除外期限年・メールの文字数・有効期間・発行日時の記録・記録区分・除外記録区分・発行年月・除外発行年月・期限年月・除外期限年月・@より前とドメインの文字数・状態区分・除外状態区分・発行曜日・除外発行曜日・期限曜日・除外期限曜日・発行日・除外発行日・期限日・除外期限日・名前とメールの合計・最長項目・ドメインのラベル数・詳細区分・除外詳細区分・発行時・除外発行時・期限時・除外期限時・名前と@より前とドメインの合計・最短項目・拡張区分・除外拡張区分・発行分・除外発行分・期限分・除外期限分・文字数差・全区分・除外全区分・発行秒・除外発行秒・期限秒・除外期限秒・中央値項目・名前の単語数・完全区分・除外完全区分・発行ミリ秒・除外発行ミリ秒・期限ミリ秒・除外期限ミリ秒・トップレベルドメインの文字数・除外トップレベルドメインの文字数・@より前の区分数・名前の最長単語・発行期間で絞り込めます（owner のみ）。招待トークンは表示されません。")}
      </p>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("招待検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={invitationFilters.query}
          onChange={(event) =>
            updateInvitationFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("招待検索の対象")}
          value={invitationFilters.match}
          onChange={(event) =>
            updateInvitationFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="email">{t("メールだけ")}</option>
          <option value="domain">{t("ドメインだけ")}</option>
          <option value="role">{t("ロールだけ")}</option>
          <option value="status">{t("状態だけ")}</option>
        </select>
        <select
          aria-label={t("招待のロールで絞り込み")}
          value={invitationFilters.role}
          onChange={(event) =>
            updateInvitationFilters({ role: event.target.value })
          }
        >
          <option value="">{t("ロールすべて")}</option>
          {(["editor", "viewer"] as const).map((role) => {
            const count = invitationRoleCounts.find(
              (entry) => entry.role === role,
            )?.count;
            return (
              <option key={role} value={role}>
                {count === undefined ? role : `${role} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の状態で絞り込み")}
          value={invitationFilters.status}
          onChange={(event) =>
            updateInvitationFilters({ status: event.target.value })
          }
        >
          <option value="">{t("状態すべて")}</option>
          {(["active", "expired"] as const).map((status) => {
            const count = invitationStatusCounts.find(
              (entry) => entry.status === status,
            )?.count;
            const label = status === "active" ? t("有効") : t("期限切れ");
            return (
              <option key={status} value={status}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の除外状態で絞り込み")}
          value={invitationFilters.excludeStatus}
          onChange={(event) =>
            updateInvitationFilters({ excludeStatus: event.target.value })
          }
        >
          <option value="">{t("除外状態なし")}</option>
          {invitationStatusCounts.map((entry) => (
            <option key={entry.status} value={entry.status}>
              {entry.status === "active" ? t("有効") : t("期限切れ")}（
              {entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外ロールで絞り込み")}
          value={invitationFilters.excludeRole}
          onChange={(event) =>
            updateInvitationFilters({ excludeRole: event.target.value })
          }
        >
          <option value="">{t("除外ロールなし")}</option>
          {invitationRoleCounts.map((entry) => (
            <option key={entry.role} value={entry.role}>
              {entry.role}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メールドメインで絞り込み")}
          value={invitationFilters.domain}
          onChange={(event) =>
            updateInvitationFilters({ domain: event.target.value })
          }
        >
          <option value="">{t("ドメインすべて")}</option>
          {invitationDomainCounts.map((entry) => (
            <option key={entry.domain} value={entry.domain}>
              {entry.domain}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外ドメインで絞り込み")}
          value={invitationFilters.excludeDomain}
          onChange={(event) =>
            updateInvitationFilters({ excludeDomain: event.target.value })
          }
        >
          <option value="">{t("除外ドメインなし")}</option>
          {invitationDomainCounts.map((entry) => (
            <option key={entry.domain} value={entry.domain}>
              {entry.domain}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の発行年で絞り込み")}
          value={invitationFilters.createdYear}
          onChange={(event) =>
            updateInvitationFilters({ createdYear: event.target.value })
          }
        >
          <option value="">{t("発行年すべて")}</option>
          {invitationYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行年で絞り込み")}
          value={invitationFilters.excludeCreatedYear}
          onChange={(event) =>
            updateInvitationFilters({
              excludeCreatedYear: event.target.value,
            })
          }
        >
          <option value="">{t("除外発行年なし")}</option>
          {invitationYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の名前の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最小文字数")}
          value={invitationFilters.minNameLength}
          onChange={(event) =>
            updateInvitationFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最大文字数")}
          value={invitationFilters.maxNameLength}
          onChange={(event) =>
            updateInvitationFilters({ maxNameLength: event.target.value })
          }
        />
        <select
          aria-label={t("招待の発行日時の記録で絞り込み")}
          value={invitationFilters.createdRecord}
          onChange={(event) =>
            updateInvitationFilters({ createdRecord: event.target.value })
          }
        >
          <option value="">{t("発行日時の記録すべて")}</option>
          {(["recorded", "missing"] as const).map((record) => {
            const count = invitationCreatedCounts.find(
              (entry) => entry.record === record,
            )?.count;
            const label =
              record === "recorded" ? t("記録あり") : t("記録なし");
            return (
              <option key={record} value={record}>
                {count === undefined ? label : `${label} (${count})`}
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の複合区分で絞り込み")}
          value={invitationFilters.lifecycle}
          onChange={(event) =>
            updateInvitationFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {invitationLifecycleCounts.map((entry) => {
            const label =
              entry.lifecycle === "editor-active"
                ? t("editor・有効")
                : entry.lifecycle === "viewer-active"
                  ? t("viewer・有効")
                  : entry.lifecycle === "editor-expired"
                    ? t("editor・期限切れ")
                    : t("viewer・期限切れ");
            return (
              <option key={entry.lifecycle} value={entry.lifecycle}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の除外複合区分で絞り込み")}
          value={invitationFilters.excludeLifecycle}
          onChange={(event) =>
            updateInvitationFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {invitationLifecycleCounts.map((entry) => {
            const label =
              entry.lifecycle === "editor-active"
                ? t("editor・有効")
                : entry.lifecycle === "viewer-active"
                  ? t("viewer・有効")
                  : entry.lifecycle === "editor-expired"
                    ? t("editor・期限切れ")
                    : t("viewer・期限切れ");
            return (
              <option key={entry.lifecycle} value={entry.lifecycle}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の期限年で絞り込み")}
          value={invitationFilters.expiresYear}
          onChange={(event) =>
            updateInvitationFilters({ expiresYear: event.target.value })
          }
        >
          <option value="">{t("期限年すべて")}</option>
          {invitationExpiryYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限年で絞り込み")}
          value={invitationFilters.excludeExpiresYear}
          onChange={(event) =>
            updateInvitationFilters({
              excludeExpiresYear: event.target.value,
            })
          }
        >
          <option value="">{t("除外期限年なし")}</option>
          {invitationExpiryYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待のメールの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの最小文字数")}
          value={invitationFilters.minEmailLength}
          onChange={(event) =>
            updateInvitationFilters({ minEmailLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待のメールの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの最大文字数")}
          value={invitationFilters.maxEmailLength}
          onChange={(event) =>
            updateInvitationFilters({ maxEmailLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最小有効期間（日）")}
          type="number"
          min="0"
          max="36500"
          placeholder={t("最小有効期間（日）")}
          value={invitationFilters.minValidityDays}
          onChange={(event) =>
            updateInvitationFilters({ minValidityDays: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最大有効期間（日）")}
          type="number"
          min="0"
          max="36500"
          placeholder={t("最大有効期間（日）")}
          value={invitationFilters.maxValidityDays}
          onChange={(event) =>
            updateInvitationFilters({ maxValidityDays: event.target.value })
          }
        />
        <select
          aria-label={t("招待の記録区分で絞り込み")}
          value={invitationFilters.category}
          onChange={(event) =>
            updateInvitationFilters({ category: event.target.value })
          }
        >
          <option value="">{t("記録区分すべて")}</option>
          {invitationCategoryCounts.map((entry) => {
            const label =
              entry.category === "active-recorded"
                ? t("有効・記録あり")
                : entry.category === "active-missing"
                  ? t("有効・記録なし")
                  : entry.category === "expired-recorded"
                    ? t("期限切れ・記録あり")
                    : t("期限切れ・記録なし");
            return (
              <option key={entry.category} value={entry.category}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の除外記録区分で絞り込み")}
          value={invitationFilters.excludeCategory}
          onChange={(event) =>
            updateInvitationFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外記録区分なし")}</option>
          {invitationCategoryCounts.map((entry) => {
            const label =
              entry.category === "active-recorded"
                ? t("有効・記録あり")
                : entry.category === "active-missing"
                  ? t("有効・記録なし")
                  : entry.category === "expired-recorded"
                    ? t("期限切れ・記録あり")
                    : t("期限切れ・記録なし");
            return (
              <option key={entry.category} value={entry.category}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の発行年月で絞り込み")}
          value={invitationFilters.createdMonth}
          onChange={(event) =>
            updateInvitationFilters({ createdMonth: event.target.value })
          }
        >
          <option value="">{t("発行年月すべて")}</option>
          {invitationCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行年月で絞り込み")}
          value={invitationFilters.excludeCreatedMonth}
          onChange={(event) =>
            updateInvitationFilters({
              excludeCreatedMonth: event.target.value,
            })
          }
        >
          <option value="">{t("除外発行年月なし")}</option>
          {invitationCreatedMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の期限年月で絞り込み")}
          value={invitationFilters.expiresMonth}
          onChange={(event) =>
            updateInvitationFilters({ expiresMonth: event.target.value })
          }
        >
          <option value="">{t("期限年月すべて")}</option>
          {invitationExpiresMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限年月で絞り込み")}
          value={invitationFilters.excludeExpiresMonth}
          onChange={(event) =>
            updateInvitationFilters({
              excludeExpiresMonth: event.target.value,
            })
          }
        >
          <option value="">{t("除外期限年月なし")}</option>
          {invitationExpiresMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の@より前の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の最小文字数")}
          value={invitationFilters.minLocalLength}
          onChange={(event) =>
            updateInvitationFilters({ minLocalLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の@より前の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の最大文字数")}
          value={invitationFilters.maxLocalLength}
          onChange={(event) =>
            updateInvitationFilters({ maxLocalLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待のドメインの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ドメインの最小文字数")}
          value={invitationFilters.minDomainLength}
          onChange={(event) =>
            updateInvitationFilters({ minDomainLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待のドメインの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ドメインの最大文字数")}
          value={invitationFilters.maxDomainLength}
          onChange={(event) =>
            updateInvitationFilters({ maxDomainLength: event.target.value })
          }
        />
        <select
          aria-label={t("招待の状態区分で絞り込み")}
          value={invitationFilters.stateCategory}
          onChange={(event) =>
            updateInvitationFilters({ stateCategory: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {invitationStateCategoryCounts.map((entry) => {
            const label =
              entry.stateCategory === "editor-active-recorded"
                ? t("editor・有効・記録あり")
                : entry.stateCategory === "viewer-active-recorded"
                ? t("viewer・有効・記録あり")
                : entry.stateCategory === "editor-active-missing"
                ? t("editor・有効・記録なし")
                : entry.stateCategory === "viewer-active-missing"
                ? t("viewer・有効・記録なし")
                : entry.stateCategory === "editor-expired-recorded"
                ? t("editor・期限切れ・記録あり")
                : entry.stateCategory === "viewer-expired-recorded"
                ? t("viewer・期限切れ・記録あり")
                : entry.stateCategory === "editor-expired-missing"
                ? t("editor・期限切れ・記録なし")
                : t("viewer・期限切れ・記録なし");
            return (
              <option key={entry.stateCategory} value={entry.stateCategory}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の除外状態区分で絞り込み")}
          value={invitationFilters.excludeStateCategory}
          onChange={(event) =>
            updateInvitationFilters({ excludeStateCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {invitationStateCategoryCounts.map((entry) => {
            const label =
              entry.stateCategory === "editor-active-recorded"
                ? t("editor・有効・記録あり")
                : entry.stateCategory === "viewer-active-recorded"
                ? t("viewer・有効・記録あり")
                : entry.stateCategory === "editor-active-missing"
                ? t("editor・有効・記録なし")
                : entry.stateCategory === "viewer-active-missing"
                ? t("viewer・有効・記録なし")
                : entry.stateCategory === "editor-expired-recorded"
                ? t("editor・期限切れ・記録あり")
                : entry.stateCategory === "viewer-expired-recorded"
                ? t("viewer・期限切れ・記録あり")
                : entry.stateCategory === "editor-expired-missing"
                ? t("editor・期限切れ・記録なし")
                : t("viewer・期限切れ・記録なし");
            return (
              <option key={entry.stateCategory} value={entry.stateCategory}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の発行曜日で絞り込み")}
          value={invitationFilters.createdWeekday}
          onChange={(event) =>
            updateInvitationFilters({ createdWeekday: event.target.value })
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
            const count = invitationCreatedWeekdayCounts.find(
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
          aria-label={t("招待の除外発行曜日で絞り込み")}
          value={invitationFilters.excludeCreatedWeekday}
          onChange={(event) =>
            updateInvitationFilters({ excludeCreatedWeekday: event.target.value })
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
            const count = invitationCreatedWeekdayCounts.find(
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
          aria-label={t("招待の期限曜日で絞り込み")}
          value={invitationFilters.expiresWeekday}
          onChange={(event) =>
            updateInvitationFilters({ expiresWeekday: event.target.value })
          }
        >
          <option value="">{t("期限曜日すべて")}</option>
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
            const count = invitationExpiresWeekdayCounts.find(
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
          aria-label={t("招待の除外期限曜日で絞り込み")}
          value={invitationFilters.excludeExpiresWeekday}
          onChange={(event) =>
            updateInvitationFilters({ excludeExpiresWeekday: event.target.value })
          }
        >
          <option value="">{t("除外期限曜日なし")}</option>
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
            const count = invitationExpiresWeekdayCounts.find(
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
          aria-label={t("招待の発行日で絞り込み")}
          value={invitationFilters.createdDay}
          onChange={(event) =>
            updateInvitationFilters({ createdDay: event.target.value })
          }
        >
          <option value="">{t("発行日すべて")}</option>
          {invitationCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行日で絞り込み")}
          value={invitationFilters.excludeCreatedDay}
          onChange={(event) =>
            updateInvitationFilters({ excludeCreatedDay: event.target.value })
          }
        >
          <option value="">{t("除外発行日なし")}</option>
          {invitationCreatedDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の期限日で絞り込み")}
          value={invitationFilters.expiresDay}
          onChange={(event) =>
            updateInvitationFilters({ expiresDay: event.target.value })
          }
        >
          <option value="">{t("期限日すべて")}</option>
          {invitationExpiresDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限日で絞り込み")}
          value={invitationFilters.excludeExpiresDay}
          onChange={(event) =>
            updateInvitationFilters({ excludeExpiresDay: event.target.value })
          }
        >
          <option value="">{t("除外期限日なし")}</option>
          {invitationExpiresDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の名前とメールの合計最小文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最小文字数")}
          value={invitationFilters.minTotalLength}
          onChange={(event) =>
            updateInvitationFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前とメールの合計最大文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最大文字数")}
          value={invitationFilters.maxTotalLength}
          onChange={(event) =>
            updateInvitationFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最長項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最小文字数")}
          value={invitationFilters.minLongestLength}
          onChange={(event) =>
            updateInvitationFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最長項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最大文字数")}
          value={invitationFilters.maxLongestLength}
          onChange={(event) =>
            updateInvitationFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待のドメインの最小ラベル数")}
          type="number"
          min="0"
          max="100"
          placeholder={t("ドメインの最小ラベル数")}
          value={invitationFilters.minDomainLabels}
          onChange={(event) =>
            updateInvitationFilters({ minDomainLabels: event.target.value })
          }
        />
        <input
          aria-label={t("招待のドメインの最大ラベル数")}
          type="number"
          min="0"
          max="100"
          placeholder={t("ドメインの最大ラベル数")}
          value={invitationFilters.maxDomainLabels}
          onChange={(event) =>
            updateInvitationFilters({ maxDomainLabels: event.target.value })
          }
        />
        <select
          aria-label={t("招待の詳細区分で絞り込み")}
          value={invitationFilters.detailCategory}
          onChange={(event) =>
            updateInvitationFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {invitationDetailCategoryCounts.map((entry) => {
            const label =
              entry.category === "editor-active-recorded-multi"
                ? t("editor・有効・記録あり・ラベル3つ以上")
              : entry.category === "editor-active-recorded-single"
                ? t("editor・有効・記録あり・ラベル2つ以下")
              : entry.category === "viewer-active-recorded-multi"
                ? t("viewer・有効・記録あり・ラベル3つ以上")
              : entry.category === "viewer-active-recorded-single"
                ? t("viewer・有効・記録あり・ラベル2つ以下")
              : entry.category === "editor-active-missing-multi"
                ? t("editor・有効・記録なし・ラベル3つ以上")
              : entry.category === "editor-active-missing-single"
                ? t("editor・有効・記録なし・ラベル2つ以下")
              : entry.category === "viewer-active-missing-multi"
                ? t("viewer・有効・記録なし・ラベル3つ以上")
              : entry.category === "viewer-active-missing-single"
                ? t("viewer・有効・記録なし・ラベル2つ以下")
              : entry.category === "editor-expired-recorded-multi"
                ? t("editor・期限切れ・記録あり・ラベル3つ以上")
              : entry.category === "editor-expired-recorded-single"
                ? t("editor・期限切れ・記録あり・ラベル2つ以下")
              : entry.category === "viewer-expired-recorded-multi"
                ? t("viewer・期限切れ・記録あり・ラベル3つ以上")
              : entry.category === "viewer-expired-recorded-single"
                ? t("viewer・期限切れ・記録あり・ラベル2つ以下")
              : entry.category === "editor-expired-missing-multi"
                ? t("editor・期限切れ・記録なし・ラベル3つ以上")
              : entry.category === "editor-expired-missing-single"
                ? t("editor・期限切れ・記録なし・ラベル2つ以下")
              : entry.category === "viewer-expired-missing-multi"
                ? t("viewer・期限切れ・記録なし・ラベル3つ以上")
              : t("viewer・期限切れ・記録なし・ラベル2つ以下");
            return (
              <option key={entry.category} value={entry.category}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の除外詳細区分で絞り込み")}
          value={invitationFilters.excludeDetailCategory}
          onChange={(event) =>
            updateInvitationFilters({ excludeDetailCategory: event.target.value })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {invitationDetailCategoryCounts.map((entry) => {
            const label =
              entry.category === "editor-active-recorded-multi"
                ? t("editor・有効・記録あり・ラベル3つ以上")
              : entry.category === "editor-active-recorded-single"
                ? t("editor・有効・記録あり・ラベル2つ以下")
              : entry.category === "viewer-active-recorded-multi"
                ? t("viewer・有効・記録あり・ラベル3つ以上")
              : entry.category === "viewer-active-recorded-single"
                ? t("viewer・有効・記録あり・ラベル2つ以下")
              : entry.category === "editor-active-missing-multi"
                ? t("editor・有効・記録なし・ラベル3つ以上")
              : entry.category === "editor-active-missing-single"
                ? t("editor・有効・記録なし・ラベル2つ以下")
              : entry.category === "viewer-active-missing-multi"
                ? t("viewer・有効・記録なし・ラベル3つ以上")
              : entry.category === "viewer-active-missing-single"
                ? t("viewer・有効・記録なし・ラベル2つ以下")
              : entry.category === "editor-expired-recorded-multi"
                ? t("editor・期限切れ・記録あり・ラベル3つ以上")
              : entry.category === "editor-expired-recorded-single"
                ? t("editor・期限切れ・記録あり・ラベル2つ以下")
              : entry.category === "viewer-expired-recorded-multi"
                ? t("viewer・期限切れ・記録あり・ラベル3つ以上")
              : entry.category === "viewer-expired-recorded-single"
                ? t("viewer・期限切れ・記録あり・ラベル2つ以下")
              : entry.category === "editor-expired-missing-multi"
                ? t("editor・期限切れ・記録なし・ラベル3つ以上")
              : entry.category === "editor-expired-missing-single"
                ? t("editor・期限切れ・記録なし・ラベル2つ以下")
              : entry.category === "viewer-expired-missing-multi"
                ? t("viewer・期限切れ・記録なし・ラベル3つ以上")
              : t("viewer・期限切れ・記録なし・ラベル2つ以下");
            return (
              <option key={entry.category} value={entry.category}>
                {label}（{entry.count}）
              </option>
            );
          })}
        </select>
        <select
          aria-label={t("招待の発行時で絞り込み")}
          value={invitationFilters.createdHour}
          onChange={(event) =>
            updateInvitationFilters({ createdHour: event.target.value })
          }
        >
          <option value="">{t("発行時すべて")}</option>
          {invitationCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行時で絞り込み")}
          value={invitationFilters.excludeCreatedHour}
          onChange={(event) =>
            updateInvitationFilters({ excludeCreatedHour: event.target.value })
          }
        >
          <option value="">{t("除外発行時なし")}</option>
          {invitationCreatedHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の期限時で絞り込み")}
          value={invitationFilters.expiresHour}
          onChange={(event) =>
            updateInvitationFilters({ expiresHour: event.target.value })
          }
        >
          <option value="">{t("期限時すべて")}</option>
          {invitationExpiresHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限時で絞り込み")}
          value={invitationFilters.excludeExpiresHour}
          onChange={(event) =>
            updateInvitationFilters({ excludeExpiresHour: event.target.value })
          }
        >
          <option value="">{t("除外期限時なし")}</option>
          {invitationExpiresHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の名前と@より前とドメインの合計最小文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（項目別）の最小文字数")}
          value={invitationFilters.minCombinedLength}
          onChange={(event) =>
            updateInvitationFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前と@より前とドメインの合計最大文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（項目別）の最大文字数")}
          value={invitationFilters.maxCombinedLength}
          onChange={(event) =>
            updateInvitationFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最短項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最小文字数")}
          value={invitationFilters.minShortestLength}
          onChange={(event) =>
            updateInvitationFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の最短項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最大文字数")}
          value={invitationFilters.maxShortestLength}
          onChange={(event) =>
            updateInvitationFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("招待の拡張区分で絞り込み")}
          value={invitationFilters.extendedCategory}
          onChange={(event) =>
            updateInvitationFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {(
            [
              ["editor-active-recorded-multi-spaced", t("editor・有効・記録あり・ラベル3つ以上・名前の空白あり")],
              ["editor-active-recorded-multi-compact", t("editor・有効・記録あり・ラベル3つ以上・名前の空白なし")],
              ["editor-active-recorded-single-spaced", t("editor・有効・記録あり・ラベル2つ以下・名前の空白あり")],
              ["editor-active-recorded-single-compact", t("editor・有効・記録あり・ラベル2つ以下・名前の空白なし")],
              ["viewer-active-recorded-multi-spaced", t("viewer・有効・記録あり・ラベル3つ以上・名前の空白あり")],
              ["viewer-active-recorded-multi-compact", t("viewer・有効・記録あり・ラベル3つ以上・名前の空白なし")],
              ["viewer-active-recorded-single-spaced", t("viewer・有効・記録あり・ラベル2つ以下・名前の空白あり")],
              ["viewer-active-recorded-single-compact", t("viewer・有効・記録あり・ラベル2つ以下・名前の空白なし")],
              ["editor-active-missing-multi-spaced", t("editor・有効・記録なし・ラベル3つ以上・名前の空白あり")],
              ["editor-active-missing-multi-compact", t("editor・有効・記録なし・ラベル3つ以上・名前の空白なし")],
              ["editor-active-missing-single-spaced", t("editor・有効・記録なし・ラベル2つ以下・名前の空白あり")],
              ["editor-active-missing-single-compact", t("editor・有効・記録なし・ラベル2つ以下・名前の空白なし")],
              ["viewer-active-missing-multi-spaced", t("viewer・有効・記録なし・ラベル3つ以上・名前の空白あり")],
              ["viewer-active-missing-multi-compact", t("viewer・有効・記録なし・ラベル3つ以上・名前の空白なし")],
              ["viewer-active-missing-single-spaced", t("viewer・有効・記録なし・ラベル2つ以下・名前の空白あり")],
              ["viewer-active-missing-single-compact", t("viewer・有効・記録なし・ラベル2つ以下・名前の空白なし")],
              ["editor-expired-recorded-multi-spaced", t("editor・期限切れ・記録あり・ラベル3つ以上・名前の空白あり")],
              ["editor-expired-recorded-multi-compact", t("editor・期限切れ・記録あり・ラベル3つ以上・名前の空白なし")],
              ["editor-expired-recorded-single-spaced", t("editor・期限切れ・記録あり・ラベル2つ以下・名前の空白あり")],
              ["editor-expired-recorded-single-compact", t("editor・期限切れ・記録あり・ラベル2つ以下・名前の空白なし")],
              ["viewer-expired-recorded-multi-spaced", t("viewer・期限切れ・記録あり・ラベル3つ以上・名前の空白あり")],
              ["viewer-expired-recorded-multi-compact", t("viewer・期限切れ・記録あり・ラベル3つ以上・名前の空白なし")],
              ["viewer-expired-recorded-single-spaced", t("viewer・期限切れ・記録あり・ラベル2つ以下・名前の空白あり")],
              ["viewer-expired-recorded-single-compact", t("viewer・期限切れ・記録あり・ラベル2つ以下・名前の空白なし")],
              ["editor-expired-missing-multi-spaced", t("editor・期限切れ・記録なし・ラベル3つ以上・名前の空白あり")],
              ["editor-expired-missing-multi-compact", t("editor・期限切れ・記録なし・ラベル3つ以上・名前の空白なし")],
              ["editor-expired-missing-single-spaced", t("editor・期限切れ・記録なし・ラベル2つ以下・名前の空白あり")],
              ["editor-expired-missing-single-compact", t("editor・期限切れ・記録なし・ラベル2つ以下・名前の空白なし")],
              ["viewer-expired-missing-multi-spaced", t("viewer・期限切れ・記録なし・ラベル3つ以上・名前の空白あり")],
              ["viewer-expired-missing-multi-compact", t("viewer・期限切れ・記録なし・ラベル3つ以上・名前の空白なし")],
              ["viewer-expired-missing-single-spaced", t("viewer・期限切れ・記録なし・ラベル2つ以下・名前の空白あり")],
              ["viewer-expired-missing-single-compact", t("viewer・期限切れ・記録なし・ラベル2つ以下・名前の空白なし")],
            ] as const
          ).map(([category, label]) => {
            const count = invitationExtendedCategoryCounts.find(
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
          aria-label={t("招待の除外拡張区分で絞り込み")}
          value={invitationFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateInvitationFilters({ excludeExtendedCategory: event.target.value })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {(
            [
              ["editor-active-recorded-multi-spaced", t("editor・有効・記録あり・ラベル3つ以上・名前の空白あり")],
              ["editor-active-recorded-multi-compact", t("editor・有効・記録あり・ラベル3つ以上・名前の空白なし")],
              ["editor-active-recorded-single-spaced", t("editor・有効・記録あり・ラベル2つ以下・名前の空白あり")],
              ["editor-active-recorded-single-compact", t("editor・有効・記録あり・ラベル2つ以下・名前の空白なし")],
              ["viewer-active-recorded-multi-spaced", t("viewer・有効・記録あり・ラベル3つ以上・名前の空白あり")],
              ["viewer-active-recorded-multi-compact", t("viewer・有効・記録あり・ラベル3つ以上・名前の空白なし")],
              ["viewer-active-recorded-single-spaced", t("viewer・有効・記録あり・ラベル2つ以下・名前の空白あり")],
              ["viewer-active-recorded-single-compact", t("viewer・有効・記録あり・ラベル2つ以下・名前の空白なし")],
              ["editor-active-missing-multi-spaced", t("editor・有効・記録なし・ラベル3つ以上・名前の空白あり")],
              ["editor-active-missing-multi-compact", t("editor・有効・記録なし・ラベル3つ以上・名前の空白なし")],
              ["editor-active-missing-single-spaced", t("editor・有効・記録なし・ラベル2つ以下・名前の空白あり")],
              ["editor-active-missing-single-compact", t("editor・有効・記録なし・ラベル2つ以下・名前の空白なし")],
              ["viewer-active-missing-multi-spaced", t("viewer・有効・記録なし・ラベル3つ以上・名前の空白あり")],
              ["viewer-active-missing-multi-compact", t("viewer・有効・記録なし・ラベル3つ以上・名前の空白なし")],
              ["viewer-active-missing-single-spaced", t("viewer・有効・記録なし・ラベル2つ以下・名前の空白あり")],
              ["viewer-active-missing-single-compact", t("viewer・有効・記録なし・ラベル2つ以下・名前の空白なし")],
              ["editor-expired-recorded-multi-spaced", t("editor・期限切れ・記録あり・ラベル3つ以上・名前の空白あり")],
              ["editor-expired-recorded-multi-compact", t("editor・期限切れ・記録あり・ラベル3つ以上・名前の空白なし")],
              ["editor-expired-recorded-single-spaced", t("editor・期限切れ・記録あり・ラベル2つ以下・名前の空白あり")],
              ["editor-expired-recorded-single-compact", t("editor・期限切れ・記録あり・ラベル2つ以下・名前の空白なし")],
              ["viewer-expired-recorded-multi-spaced", t("viewer・期限切れ・記録あり・ラベル3つ以上・名前の空白あり")],
              ["viewer-expired-recorded-multi-compact", t("viewer・期限切れ・記録あり・ラベル3つ以上・名前の空白なし")],
              ["viewer-expired-recorded-single-spaced", t("viewer・期限切れ・記録あり・ラベル2つ以下・名前の空白あり")],
              ["viewer-expired-recorded-single-compact", t("viewer・期限切れ・記録あり・ラベル2つ以下・名前の空白なし")],
              ["editor-expired-missing-multi-spaced", t("editor・期限切れ・記録なし・ラベル3つ以上・名前の空白あり")],
              ["editor-expired-missing-multi-compact", t("editor・期限切れ・記録なし・ラベル3つ以上・名前の空白なし")],
              ["editor-expired-missing-single-spaced", t("editor・期限切れ・記録なし・ラベル2つ以下・名前の空白あり")],
              ["editor-expired-missing-single-compact", t("editor・期限切れ・記録なし・ラベル2つ以下・名前の空白なし")],
              ["viewer-expired-missing-multi-spaced", t("viewer・期限切れ・記録なし・ラベル3つ以上・名前の空白あり")],
              ["viewer-expired-missing-multi-compact", t("viewer・期限切れ・記録なし・ラベル3つ以上・名前の空白なし")],
              ["viewer-expired-missing-single-spaced", t("viewer・期限切れ・記録なし・ラベル2つ以下・名前の空白あり")],
              ["viewer-expired-missing-single-compact", t("viewer・期限切れ・記録なし・ラベル2つ以下・名前の空白なし")],
            ] as const
          ).map(([category, label]) => {
            const count = invitationExtendedCategoryCounts.find(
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
          aria-label={t("招待の発行分で絞り込み")}
          value={invitationFilters.createdMinute}
          onChange={(event) =>
            updateInvitationFilters({ createdMinute: event.target.value })
          }
        >
          <option value="">{t("発行分すべて")}</option>
          {invitationCreatedMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行分で絞り込み")}
          value={invitationFilters.excludeCreatedMinute}
          onChange={(event) =>
            updateInvitationFilters({ excludeCreatedMinute: event.target.value })
          }
        >
          <option value="">{t("除外発行分なし")}</option>
          {invitationCreatedMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の期限分で絞り込み")}
          value={invitationFilters.expiresMinute}
          onChange={(event) =>
            updateInvitationFilters({ expiresMinute: event.target.value })
          }
        >
          <option value="">{t("期限分すべて")}</option>
          {invitationExpiresMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限分で絞り込み")}
          value={invitationFilters.excludeExpiresMinute}
          onChange={(event) =>
            updateInvitationFilters({ excludeExpiresMinute: event.target.value })
          }
        >
          <option value="">{t("除外期限分なし")}</option>
          {invitationExpiresMinuteCounts.map(({ minute, count }) => (
            <option key={minute} value={String(minute)}>
              {`${minute} (${count})`}
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の文字数差の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最小値")}
          value={invitationFilters.minLengthSpread}
          onChange={(event) =>
            updateInvitationFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("招待の文字数差の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最大値")}
          value={invitationFilters.maxLengthSpread}
          onChange={(event) =>
            updateInvitationFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("招待の全区分で絞り込み")}
          value={invitationFilters.fullCategory}
          onChange={(event) =>
            updateInvitationFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {invitationFullCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外全区分で絞り込み")}
          value={invitationFilters.excludeFullCategory}
          onChange={(event) =>
            updateInvitationFilters({
              excludeFullCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {invitationFullCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の発行秒で絞り込み")}
          value={invitationFilters.createdSecond}
          onChange={(event) =>
            updateInvitationFilters({ createdSecond: event.target.value })
          }
        >
          <option value="">{t("発行秒すべて")}</option>
          {invitationCreatedSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {second}
              {t("秒")}（{count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外発行秒で絞り込み")}
          value={invitationFilters.excludeCreatedSecond}
          onChange={(event) =>
            updateInvitationFilters({
              excludeCreatedSecond: event.target.value,
            })
          }
        >
          <option value="">{t("除外発行秒なし")}</option>
          {invitationCreatedSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {second}
              {t("秒")}（{count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の期限秒で絞り込み")}
          value={invitationFilters.expiresSecond}
          onChange={(event) =>
            updateInvitationFilters({ expiresSecond: event.target.value })
          }
        >
          <option value="">{t("期限秒すべて")}</option>
          {invitationExpiresSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {second}
              {t("秒")}（{count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外期限秒で絞り込み")}
          value={invitationFilters.excludeExpiresSecond}
          onChange={(event) =>
            updateInvitationFilters({
              excludeExpiresSecond: event.target.value,
            })
          }
        >
          <option value="">{t("除外期限秒なし")}</option>
          {invitationExpiresSecondCounts.map(({ second, count }) => (
            <option key={second} value={String(second)}>
              {second}
              {t("秒")}（{count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の中央値項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最小文字数")}
          value={invitationFilters.minMedianLength}
          onChange={(event) =>
            updateInvitationFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の中央値項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最大文字数")}
          value={invitationFilters.maxMedianLength}
          onChange={(event) =>
            updateInvitationFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前の単語数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最小値")}
          value={invitationFilters.minNameWords}
          onChange={(event) =>
            updateInvitationFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前の単語数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最大値")}
          value={invitationFilters.maxNameWords}
          onChange={(event) =>
            updateInvitationFilters({ maxNameWords: event.target.value })
          }
        />
        <select
          aria-label={t("招待の完全区分で絞り込み")}
          value={invitationFilters.completeCategory}
          onChange={(event) =>
            updateInvitationFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("完全区分すべて")}</option>
          {invitationCompleteCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外完全区分で絞り込み")}
          value={invitationFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateInvitationFilters({
              excludeCompleteCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外完全区分なし")}</option>
          {invitationCompleteCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の発行ミリ秒で絞り込み")}
          value={invitationFilters.createdMillisecond}
          onChange={(event) =>
            updateInvitationFilters({
              createdMillisecond: event.target.value,
            })
          }
        >
          <option value="">{t("発行ミリ秒すべて")}</option>
          {invitationCreatedMillisecondCounts.map(
            ({ millisecond, count }) => (
              <option key={millisecond} value={String(millisecond)}>
                {millisecond}
                {t("ミリ秒")}（{count}）
              </option>
            ),
          )}
        </select>
        <select
          aria-label={t("招待の除外発行ミリ秒で絞り込み")}
          value={invitationFilters.excludeCreatedMillisecond}
          onChange={(event) =>
            updateInvitationFilters({
              excludeCreatedMillisecond: event.target.value,
            })
          }
        >
          <option value="">{t("除外発行ミリ秒なし")}</option>
          {invitationCreatedMillisecondCounts.map(
            ({ millisecond, count }) => (
              <option key={millisecond} value={String(millisecond)}>
                {millisecond}
                {t("ミリ秒")}（{count}）
              </option>
            ),
          )}
        </select>
        <select
          aria-label={t("招待の期限ミリ秒で絞り込み")}
          value={invitationFilters.expiresMillisecond}
          onChange={(event) =>
            updateInvitationFilters({
              expiresMillisecond: event.target.value,
            })
          }
        >
          <option value="">{t("期限ミリ秒すべて")}</option>
          {invitationExpiresMillisecondCounts.map(
            ({ millisecond, count }) => (
              <option key={millisecond} value={String(millisecond)}>
                {millisecond}
                {t("ミリ秒")}（{count}）
              </option>
            ),
          )}
        </select>
        <select
          aria-label={t("招待の除外期限ミリ秒で絞り込み")}
          value={invitationFilters.excludeExpiresMillisecond}
          onChange={(event) =>
            updateInvitationFilters({
              excludeExpiresMillisecond: event.target.value,
            })
          }
        >
          <option value="">{t("除外期限ミリ秒なし")}</option>
          {invitationExpiresMillisecondCounts.map(
            ({ millisecond, count }) => (
              <option key={millisecond} value={String(millisecond)}>
                {millisecond}
                {t("ミリ秒")}（{count}）
              </option>
            ),
          )}
        </select>
        <select
          aria-label={t("招待のトップレベルドメインの文字数で絞り込み")}
          value={invitationFilters.tldLength}
          onChange={(event) =>
            updateInvitationFilters({ tldLength: event.target.value })
          }
        >
          <option value="">{t("トップレベルドメインの文字数すべて")}</option>
          {invitationTldLengthCounts.map(({ tldLength, count }) => (
            <option key={tldLength} value={String(tldLength)}>
              {tldLength}（{count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("招待の除外トップレベルドメインの文字数で絞り込み")}
          value={invitationFilters.excludeTldLength}
          onChange={(event) =>
            updateInvitationFilters({ excludeTldLength: event.target.value })
          }
        >
          <option value="">{t("除外トップレベルドメインの文字数なし")}</option>
          {invitationTldLengthCounts.map(({ tldLength, count }) => (
            <option key={tldLength} value={String(tldLength)}>
              {tldLength}（{count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("招待の@より前の区分数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の区分数の最小値")}
          value={invitationFilters.minLocalSegments}
          onChange={(event) =>
            updateInvitationFilters({ minLocalSegments: event.target.value })
          }
        />
        <input
          aria-label={t("招待の@より前の区分数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の区分数の最大値")}
          value={invitationFilters.maxLocalSegments}
          onChange={(event) =>
            updateInvitationFilters({ maxLocalSegments: event.target.value })
          }
        />
        <input
          aria-label={t("招待の名前の最長単語の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最小文字数")}
          value={invitationFilters.minNameLongestWordLength}
          onChange={(event) =>
            updateInvitationFilters({
              minNameLongestWordLength: event.target.value,
            })
          }
        />
        <input
          aria-label={t("招待の名前の最長単語の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最大文字数")}
          value={invitationFilters.maxNameLongestWordLength}
          onChange={(event) =>
            updateInvitationFilters({
              maxNameLongestWordLength: event.target.value,
            })
          }
        />
        <select
          aria-label={t("招待の並び順")}
          value={invitationFilters.sort}
          onChange={(event) =>
            updateInvitationFilters({ sort: event.target.value })
          }
        >
          <option value="created-asc">{t("発行の古い順")}</option>
          <option value="created-desc">{t("発行の新しい順")}</option>
          <option value="expires-asc">{t("期限の近い順")}</option>
          <option value="expires-desc">{t("期限の遠い順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="email-asc">{t("メールの昇順")}</option>
          <option value="email-desc">{t("メールの降順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="role">{t("ロール順")}</option>
          <option value="role-desc">{t("ロール逆順")}</option>
          <option value="domain-asc">{t("ドメインの昇順")}</option>
          <option value="domain-desc">{t("ドメインの降順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="email-length-asc">{t("メールの短い順")}</option>
          <option value="email-length-desc">{t("メールの長い順")}</option>
          <option value="active-first">{t("有効の優先")}</option>
          <option value="expired-first">{t("期限切れの優先")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="domain-length-asc">{t("ドメインの短い順")}</option>
          <option value="domain-length-desc">{t("ドメインの長い順")}</option>
          <option value="validity-asc">{t("有効期間の短い順")}</option>
          <option value="validity-desc">{t("有効期間の長い順")}</option>
          <option value="category">{t("記録区分順")}</option>
          <option value="category-desc">{t("記録区分逆順")}</option>
          <option value="created-month-asc">{t("発行年月の古い順")}</option>
          <option value="created-month-desc">{t("発行年月の新しい順")}</option>
          <option value="expires-month-asc">{t("期限年月の古い順")}</option>
          <option value="expires-month-desc">{t("期限年月の新しい順")}</option>
          <option value="local-length-asc">{t("@より前の短い順")}</option>
          <option value="local-length-desc">{t("@より前の長い順")}</option>
          <option value="state-category">{t("状態区分順")}</option>
          <option value="state-category-desc">{t("状態区分逆順")}</option>
          <option value="created-weekday-asc">{t("発行曜日の早い順")}</option>
          <option value="created-weekday-desc">{t("発行曜日の遅い順")}</option>
          <option value="expires-weekday-asc">{t("期限曜日の早い順")}</option>
          <option value="expires-weekday-desc">{t("期限曜日の遅い順")}</option>
          <option value="created-day-asc">{t("発行日の早い順")}</option>
          <option value="created-day-desc">{t("発行日の遅い順")}</option>
          <option value="expires-day-asc">{t("期限日の早い順")}</option>
          <option value="expires-day-desc">{t("期限日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="domain-labels-asc">{t("ドメインのラベル数の少ない順")}</option>
          <option value="domain-labels-desc">{t("ドメインのラベル数の多い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="created-hour-asc">{t("発行時の早い順")}</option>
          <option value="created-hour-desc">{t("発行時の遅い順")}</option>
          <option value="expires-hour-asc">{t("期限時の早い順")}</option>
          <option value="expires-hour-desc">{t("期限時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（項目別）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（項目別）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="created-minute-asc">{t("発行分の早い順")}</option>
          <option value="created-minute-desc">{t("発行分の遅い順")}</option>
          <option value="expires-minute-asc">{t("期限分の早い順")}</option>
          <option value="expires-minute-desc">{t("期限分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="created-second-asc">{t("発行秒の早い順")}</option>
          <option value="created-second-desc">{t("発行秒の遅い順")}</option>
          <option value="expires-second-asc">{t("期限秒の早い順")}</option>
          <option value="expires-second-desc">{t("期限秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">{t("完全区分逆順")}</option>
          <option value="created-millisecond-asc">{t("発行ミリ秒の早い順")}</option>
          <option value="created-millisecond-desc">{t("発行ミリ秒の遅い順")}</option>
          <option value="expires-millisecond-asc">{t("期限ミリ秒の早い順")}</option>
          <option value="expires-millisecond-desc">{t("期限ミリ秒の遅い順")}</option>
          <option value="tld-length-asc">{t("トップレベルドメインの短い順")}</option>
          <option value="tld-length-desc">{t("トップレベルドメインの長い順")}</option>
          <option value="local-segments-asc">{t("@より前の区分数の少ない順")}</option>
          <option value="local-segments-desc">{t("@より前の区分数の多い順")}</option>
          <option value="name-longest-word-asc">{t("名前の最長単語の短い順")}</option>
          <option value="name-longest-word-desc">{t("名前の最長単語の長い順")}</option>
        </select>
        <select
          aria-label={t("招待の発行期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateInvitationFilters(
              invitationListPeriodRange(
                event.target.value as InvitationListPeriod,
              ),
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
          aria-label={t("招待発行開始日")}
          type="date"
          value={invitationFilters.from}
          onChange={(event) =>
            updateInvitationFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("招待発行終了日")}
          type="date"
          value={invitationFilters.to}
          onChange={(event) =>
            updateInvitationFilters({ to: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          onClick={() => void refreshInvitations()}
        >
          {t("招待を検索")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeInvitationListFilterCount(invitationFilters) === 0}
          onClick={() => setInvitationFilters(emptyInvitationListFilters)}
        >
          {t("条件をクリア")}
          {activeInvitationListFilterCount(invitationFilters) > 0
            ? ` (${activeInvitationListFilterCount(invitationFilters)})`
            : ""}
        </button>
      </div>
      {invitationListFilterError(invitationFilters) && (
        <p className="empty-state" role="alert">
          {invitationListFilterError(invitationFilters) === "role"
            ? t("ロールと除外ロールは違うものにしてください。")
            : invitationListFilterError(invitationFilters) === "status"
              ? t("状態と除外状態は違うものにしてください。")
              : invitationListFilterError(invitationFilters) === "domain"
                ? t("ドメインと除外ドメインは違うものにしてください。")
                : invitationListFilterError(invitationFilters) === "year"
                  ? t("発行年と除外発行年は違うものにしてください。")
                  : invitationListFilterError(invitationFilters) ===
                      "nameLength"
                    ? t("名前の最小文字数は最大文字数以下にしてください。")
                    : invitationListFilterError(invitationFilters) ===
                        "lifecycle"
                      ? t("複合区分とロール・状態の条件が矛盾しています。")
                      : invitationListFilterError(invitationFilters) ===
                          "expiresYear"
                        ? t("期限年と除外期限年は違うものにしてください。")
                        : invitationListFilterError(invitationFilters) ===
                            "emailLength"
                          ? t("メールの最小文字数は最大文字数以下にしてください。")
                          : invitationListFilterError(invitationFilters) ===
                              "validity"
                            ? t("有効期間の範囲と発行日時の記録の条件を確認してください。")
                            : invitationListFilterError(invitationFilters) ===
                                "category"
                              ? t("記録区分と状態・発行日時の記録の条件が矛盾しています。")
                              : invitationListFilterError(
                                    invitationFilters,
                                  ) === "createdMonth"
                                ? t("発行年月と発行年・発行日時の記録の条件を確認してください。")
                                : invitationListFilterError(
                                      invitationFilters,
                                    ) === "expiresMonth"
                                  ? t("期限年月と期限年の条件を確認してください。")
                                  : invitationListFilterError(
                                        invitationFilters,
                                      ) === "localLength"
                                    ? t("@より前の最小文字数は最大文字数以下にしてください。")
                                    : invitationListFilterError(
                                          invitationFilters,
                                        ) === "domainLength"
                                      ? t("ドメインの最小文字数は最大文字数以下にしてください。")
                                      : invitationListFilterError(
                                        invitationFilters,
                                      ) === "stateCategory"
                                        ? t("状態区分とロール・状態・発行日時の記録の条件が矛盾しています。")
                                        : invitationListFilterError(
                                          invitationFilters,
                                        ) === "createdWeekday"
                                          ? t("発行曜日と除外発行曜日・発行日時の記録の条件を確認してください。")
                                          : invitationListFilterError(
                                            invitationFilters,
                                          ) === "expiresWeekday"
                                            ? t("期限曜日と除外期限曜日は違うものにしてください。")
                                            : invitationListFilterError(
                                              invitationFilters,
                                            ) === "createdDay"
                                              ? t("発行日と除外発行日・発行年月・発行日時の記録の条件を確認してください。")
                                              : invitationListFilterError(
                                                invitationFilters,
                                              ) === "expiresDay"
                                                ? t("期限日と除外期限日・期限年月の条件を確認してください。")
                                                : invitationListFilterError(
                                                  invitationFilters,
                                                ) === "totalLength"
                                                  ? t("名前とメールの合計文字数の範囲と個別の文字数範囲を確認してください。")
                                                  : invitationListFilterError(
                                                    invitationFilters,
                                                  ) === "longestLength"
                                                    ? t("最長項目の文字数の範囲と個別の文字数範囲を確認してください。")
                                                    : invitationListFilterError(
                                                      invitationFilters,
                                                    ) === "domainLabels"
                                                      ? t("ドメインのラベル数の範囲とドメイン・ドメイン文字数の条件を確認してください。")
                                                      : invitationListFilterError(
                                                        invitationFilters,
                                                      ) === "detailCategory"
                                                        ? t("詳細区分とロール・状態・発行日時の記録・ドメイン形状の条件が矛盾しています。")
                                                        : invitationListFilterError(
                                                          invitationFilters,
                                                        ) === "createdHour"
                                                          ? t("発行時と除外発行時・発行日時の記録の条件を確認してください。")
                                                          : invitationListFilterError(
                                                            invitationFilters,
                                                          ) === "expiresHour"
                                                            ? t("期限時と除外期限時は違うものにしてください。")
                                                            : invitationListFilterError(
                                                              invitationFilters,
                                                            ) === "combinedLength"
                                                              ? t("名前と@より前とドメインの合計文字数の範囲と個別の文字数範囲を確認してください。")
                                                              : invitationListFilterError(
                                                                invitationFilters,
                                                              ) === "shortestLength"
                                                                ? t("最短項目の文字数の範囲と個別の文字数範囲を確認してください。")
                                                                : invitationListFilterError(
                                                                    invitationFilters,
                                                                  ) === "extendedCategory"
                                                                  ? t("拡張区分と詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白の条件が矛盾しています。")
                                                                  : invitationListFilterError(
                                                                      invitationFilters,
                                                                    ) === "createdMinute"
                                                                    ? t("発行分と除外発行分・発行日時の記録の条件を確認してください。")
                                                                    : invitationListFilterError(
                                                                        invitationFilters,
                                                                      ) === "expiresMinute"
                                                                      ? t("期限分と除外期限分は違うものにしてください。")
                                                                      : invitationListFilterError(
                                                                          invitationFilters,
                                                                        ) === "lengthSpread"
                                                                        ? t("文字数差の範囲と個別の文字数範囲を確認してください。")
                                                                        : invitationListFilterError(invitationFilters) === "fullCategory"
                                                                          ? t("全区分と拡張区分・詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白・@より前のドットの条件が矛盾しています。")
                                                                          : invitationListFilterError(invitationFilters) === "createdSecond"
                                                                            ? t("発行秒と除外発行秒・発行日時の記録の条件を確認してください。")
                                                                            : invitationListFilterError(invitationFilters) === "expiresSecond"
                                                                              ? t("期限秒と除外期限秒は違うものにしてください。")
                                                                              : invitationListFilterError(invitationFilters) === "medianLength"
                                                                                ? t("中央値項目の文字数の範囲と個別の文字数範囲を確認してください。")
                                                                                : invitationListFilterError(invitationFilters) === "nameWords"
                                                                                  ? t("名前の単語数の範囲と名前文字数・名前の空白の条件を確認してください。")
                                                                                  : invitationListFilterError(invitationFilters) === "completeCategory"
                                                                                    ? t("完全区分と全区分・拡張区分・詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白・@より前のドット・ドメインの数字の条件が矛盾しています。")
                                                                                    : invitationListFilterError(invitationFilters) === "createdMillisecond"
                                                                                      ? t("発行ミリ秒と除外発行ミリ秒・発行日時の記録の条件を確認してください。")
                                                                                      : invitationListFilterError(invitationFilters) === "expiresMillisecond"
                                                                                        ? t("期限ミリ秒と除外期限ミリ秒は違うものにしてください。")
                                                                                        : invitationListFilterError(invitationFilters) === "tldLength"
                                                                                          ? t("トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の条件を確認してください。")
                                                                                          : invitationListFilterError(invitationFilters) === "localSegments"
                                                                                            ? t("@より前の区分数の範囲と@より前の文字数の条件を確認してください。")
                                                                                            : invitationListFilterError(invitationFilters) === "nameLongestWord"
                                                                                              ? t("名前の最長単語の文字数の範囲と名前文字数・名前の単語数の条件を確認してください。")
                                                                        : t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {invitationStatus && (
        <p className="marketplace-status" role="status">{invitationStatus}</p>
      )}
      {invitationsLoaded && !invitationsLoadFailed && invitations.length === 0 ? (
        <p className="empty-state">
          {activeInvitationListFilterCount(invitationFilters) > 0
            ? t("条件に合う招待はありません。")
            : t("招待はまだありません。")}
        </p>
      ) : invitations.length > 0 ? (
        <>
          <div className="saved-grid">
            {invitations.slice(0, invitationVisible).map((invitation, index) => (
              <article
                key={`${invitation.email}-${invitation.expiresAt}-${index}`}
                className="trigger-card"
              >
                <b>
                  {invitation.name}（{invitation.role}）
                  {invitation.status === "expired" ? t(" · 期限切れ") : ""}
                </b>
                <span>{invitation.email}</span>
                <small>
                  {invitation.createdAt
                    ? t("発行 {date} · ", {
                        date: new Date(invitation.createdAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {t("有効期限 {date}", {
                    date: new Date(invitation.expiresAt).toLocaleString(
                      dateLocale,
                    ),
                  })}
                </small>
              </article>
            ))}
          </div>
          {invitationVisible < invitationTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={invitationLoadingMore}
                onClick={() => void showMoreInvitations()}
              >
                {invitationLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
