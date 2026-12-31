// 🖥️ 画面パネル（メンバー）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeMemberListFilterCount,
  emptyMemberListFilters,
  memberListFilterError,
  memberListPeriodRange,
} from "../member-list";
import type { MemberListPeriod } from "../member-list";
import type { AppView } from "../app-view";

export function MembersSection({ view }: { view: AppView }) {
  const {
    dateLocale,
    memberCategoryCounts,
    memberCompleteCategoryCounts,
    memberDayCounts,
    memberDetailCategoryCounts,
    memberDomainCounts,
    memberExtendedCategoryCounts,
    memberFilters,
    memberFullCategoryCounts,
    memberHourCounts,
    memberLifecycleCounts,
    memberLoadingMore,
    memberMillisecondCounts,
    memberMinuteCounts,
    memberMonthCounts,
    memberPrivilegeCounts,
    memberRoleCounts,
    memberSecondCounts,
    memberStatus,
    memberTldLengthCounts,
    memberTotal,
    memberTotalAll,
    memberVisible,
    memberWeekdayCounts,
    memberYearCounts,
    memberYearMonthCounts,
    members,
    membersLoadFailed,
    membersLoaded,
    refreshMembers,
    setMemberFilters,
    showMoreMembers,
    t,
    updateMemberFilters,
  } = view;
  return (
    <section className="saved-panel" aria-labelledby="members-title">
      <div className="section-title">
        <h2 id="members-title">MEMBERS</h2>
        <b>{memberTotalAll} members</b>
      </div>
      <p className="empty-state">
        {t("ワークスペースのメンバーをキーワード（空白で複数語、-語で除外）・検索対象・ロール・除外ロール・メールドメイン・除外ドメイン・参加年・除外参加年・名前の文字数・参加月・除外参加月・メールと@より前の文字数・権限区分・除外権限区分・複合区分・除外複合区分・参加年月・除外参加年月・IDとドメインの文字数・状態区分・除外状態区分・参加曜日・除外参加曜日・参加日・除外参加日・名前とメールの合計・最長項目・ドメインのラベル数・詳細区分・除外詳細区分・参加時・除外参加時・名前とメールとIDの合計・最短項目・拡張区分・除外拡張区分・参加分・除外参加分・文字数差・全区分・除外全区分・参加秒・除外参加秒・中央値項目・名前の単語数・完全区分・除外完全区分・参加ミリ秒・除外参加ミリ秒・トップレベルドメインの文字数・除外・@より前の区分数・メールの単語数・名前の最長単語の文字数・参加期間で絞り込めます。")}
      </p>
      <div className="history-tools">
        <input
          type="search"
          autoComplete="off"
          aria-label={t("メンバー検索")}
          placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
          value={memberFilters.query}
          onChange={(event) =>
            updateMemberFilters({ query: event.target.value })
          }
        />
        <select
          aria-label={t("メンバー検索の対象")}
          value={memberFilters.match}
          onChange={(event) =>
            updateMemberFilters({ match: event.target.value })
          }
        >
          <option value="all">{t("検索対象すべて")}</option>
          <option value="name">{t("名前だけ")}</option>
          <option value="email">{t("メールだけ")}</option>
          <option value="domain">{t("ドメインだけ")}</option>
          <option value="id">{t("IDだけ")}</option>
          <option value="role">{t("ロールだけ")}</option>
        </select>
        <select
          aria-label={t("メンバーのロールで絞り込み")}
          value={memberFilters.role}
          onChange={(event) =>
            updateMemberFilters({ role: event.target.value })
          }
        >
          <option value="">{t("ロールすべて")}</option>
          {(["owner", "editor", "viewer"] as const).map((role) => {
            const count = memberRoleCounts.find(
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
          aria-label={t("除外ロールで絞り込み")}
          value={memberFilters.excludeRole}
          onChange={(event) =>
            updateMemberFilters({ excludeRole: event.target.value })
          }
        >
          <option value="">{t("除外ロールなし")}</option>
          {memberRoleCounts.map((entry) => (
            <option key={entry.role} value={entry.role}>
              {entry.role}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メールドメインで絞り込み")}
          value={memberFilters.domain}
          onChange={(event) =>
            updateMemberFilters({ domain: event.target.value })
          }
        >
          <option value="">{t("ドメインすべて")}</option>
          {memberDomainCounts.map((entry) => (
            <option key={entry.domain} value={entry.domain}>
              {entry.domain}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外ドメインで絞り込み")}
          value={memberFilters.excludeDomain}
          onChange={(event) =>
            updateMemberFilters({ excludeDomain: event.target.value })
          }
        >
          <option value="">{t("除外ドメインなし")}</option>
          {memberDomainCounts.map((entry) => (
            <option key={entry.domain} value={entry.domain}>
              {entry.domain}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加年で絞り込み")}
          value={memberFilters.joinedYear}
          onChange={(event) =>
            updateMemberFilters({ joinedYear: event.target.value })
          }
        >
          <option value="">{t("参加年すべて")}</option>
          {memberYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加年で絞り込み")}
          value={memberFilters.excludeJoinedYear}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedYear: event.target.value })
          }
        >
          <option value="">{t("除外参加年なし")}</option>
          {memberYearCounts.map((entry) => (
            <option key={entry.year} value={String(entry.year)}>
              {entry.year}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの名前の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最小文字数")}
          value={memberFilters.minNameLength}
          onChange={(event) =>
            updateMemberFilters({ minNameLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最大文字数")}
          value={memberFilters.maxNameLength}
          onChange={(event) =>
            updateMemberFilters({ maxNameLength: event.target.value })
          }
        />
        <select
          aria-label={t("参加月で絞り込み")}
          value={memberFilters.joinedMonth}
          onChange={(event) =>
            updateMemberFilters({ joinedMonth: event.target.value })
          }
        >
          <option value="">{t("参加月すべて")}</option>
          {memberMonthCounts.map((entry) => (
            <option key={entry.month} value={String(entry.month)}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加月で絞り込み")}
          value={memberFilters.excludeJoinedMonth}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedMonth: event.target.value })
          }
        >
          <option value="">{t("除外参加月なし")}</option>
          {memberMonthCounts.map((entry) => (
            <option key={entry.month} value={String(entry.month)}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーのメールの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの最小文字数")}
          value={memberFilters.minEmailLength}
          onChange={(event) =>
            updateMemberFilters({ minEmailLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのメールの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの最大文字数")}
          value={memberFilters.maxEmailLength}
          onChange={(event) =>
            updateMemberFilters({ maxEmailLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの@より前の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の最小文字数")}
          value={memberFilters.minLocalLength}
          onChange={(event) =>
            updateMemberFilters({ minLocalLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの@より前の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の最大文字数")}
          value={memberFilters.maxLocalLength}
          onChange={(event) =>
            updateMemberFilters({ maxLocalLength: event.target.value })
          }
        />
        <select
          aria-label={t("権限区分で絞り込み")}
          value={memberFilters.privilege}
          onChange={(event) =>
            updateMemberFilters({ privilege: event.target.value })
          }
        >
          <option value="">{t("権限区分すべて")}</option>
          {memberPrivilegeCounts.map((entry) => (
            <option key={entry.privilege} value={entry.privilege}>
              {entry.privilege}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外権限区分で絞り込み")}
          value={memberFilters.excludePrivilege}
          onChange={(event) =>
            updateMemberFilters({ excludePrivilege: event.target.value })
          }
        >
          <option value="">{t("除外権限区分なし")}</option>
          {memberPrivilegeCounts.map((entry) => (
            <option key={entry.privilege} value={entry.privilege}>
              {entry.privilege}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの複合区分で絞り込み")}
          value={memberFilters.lifecycle}
          onChange={(event) =>
            updateMemberFilters({ lifecycle: event.target.value })
          }
        >
          <option value="">{t("複合区分すべて")}</option>
          {memberLifecycleCounts.map((entry) => (
            <option key={entry.lifecycle} value={entry.lifecycle}>
              {entry.lifecycle}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外複合区分で絞り込み")}
          value={memberFilters.excludeLifecycle}
          onChange={(event) =>
            updateMemberFilters({ excludeLifecycle: event.target.value })
          }
        >
          <option value="">{t("除外複合区分なし")}</option>
          {memberLifecycleCounts.map((entry) => (
            <option key={entry.lifecycle} value={entry.lifecycle}>
              {entry.lifecycle}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加年月で絞り込み")}
          value={memberFilters.joinedYearMonth}
          onChange={(event) =>
            updateMemberFilters({ joinedYearMonth: event.target.value })
          }
        >
          <option value="">{t("参加年月すべて")}</option>
          {memberYearMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加年月で絞り込み")}
          value={memberFilters.excludeJoinedYearMonth}
          onChange={(event) =>
            updateMemberFilters({
              excludeJoinedYearMonth: event.target.value,
            })
          }
        >
          <option value="">{t("除外参加年月なし")}</option>
          {memberYearMonthCounts.map((entry) => (
            <option key={entry.month} value={entry.month}>
              {entry.month}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーのIDの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("IDの最小文字数")}
          value={memberFilters.minIdLength}
          onChange={(event) =>
            updateMemberFilters({ minIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのIDの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("IDの最大文字数")}
          value={memberFilters.maxIdLength}
          onChange={(event) =>
            updateMemberFilters({ maxIdLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのドメインの最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ドメインの最小文字数")}
          value={memberFilters.minDomainLength}
          onChange={(event) =>
            updateMemberFilters({ minDomainLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのドメインの最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("ドメインの最大文字数")}
          value={memberFilters.maxDomainLength}
          onChange={(event) =>
            updateMemberFilters({ maxDomainLength: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの状態区分で絞り込み")}
          value={memberFilters.category}
          onChange={(event) =>
            updateMemberFilters({ category: event.target.value })
          }
        >
          <option value="">{t("状態区分すべて")}</option>
          {memberCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外状態区分で絞り込み")}
          value={memberFilters.excludeCategory}
          onChange={(event) =>
            updateMemberFilters({ excludeCategory: event.target.value })
          }
        >
          <option value="">{t("除外状態区分なし")}</option>
          {memberCategoryCounts.map((entry) => (
            <option key={entry.category} value={entry.category}>
              {entry.category}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加曜日で絞り込み")}
          value={memberFilters.joinedWeekday}
          onChange={(event) =>
            updateMemberFilters({ joinedWeekday: event.target.value })
          }
        >
          <option value="">{t("参加曜日すべて")}</option>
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
            const count = memberWeekdayCounts.find(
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
          aria-label={t("除外参加曜日で絞り込み")}
          value={memberFilters.excludeJoinedWeekday}
          onChange={(event) =>
            updateMemberFilters({
              excludeJoinedWeekday: event.target.value,
            })
          }
        >
          <option value="">{t("除外参加曜日なし")}</option>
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
            const count = memberWeekdayCounts.find(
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
          aria-label={t("参加日で絞り込み")}
          value={memberFilters.joinedDay}
          onChange={(event) =>
            updateMemberFilters({ joinedDay: event.target.value })
          }
        >
          <option value="">{t("参加日すべて")}</option>
          {memberDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加日で絞り込み")}
          value={memberFilters.excludeJoinedDay}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedDay: event.target.value })
          }
        >
          <option value="">{t("除外参加日なし")}</option>
          {memberDayCounts.map((entry) => (
            <option key={entry.day} value={String(entry.day)}>
              {entry.day}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの名前とメールの合計最小文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最小文字数")}
          value={memberFilters.minTotalLength}
          onChange={(event) =>
            updateMemberFilters({ minTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前とメールの合計最大文字数")}
          type="number"
          min="0"
          max="2000"
          placeholder={t("合計の最大文字数")}
          value={memberFilters.maxTotalLength}
          onChange={(event) =>
            updateMemberFilters({ maxTotalLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの最長項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最小文字数")}
          value={memberFilters.minLongestLength}
          onChange={(event) =>
            updateMemberFilters({ minLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの最長項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最長項目の最大文字数")}
          value={memberFilters.maxLongestLength}
          onChange={(event) =>
            updateMemberFilters({ maxLongestLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのドメインの最小ラベル数")}
          type="number"
          min="0"
          max="253"
          placeholder={t("ドメインの最小ラベル数")}
          value={memberFilters.minDomainLabels}
          onChange={(event) =>
            updateMemberFilters({ minDomainLabels: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのドメインの最大ラベル数")}
          type="number"
          min="0"
          max="253"
          placeholder={t("ドメインの最大ラベル数")}
          value={memberFilters.maxDomainLabels}
          onChange={(event) =>
            updateMemberFilters({ maxDomainLabels: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの詳細区分で絞り込み")}
          value={memberFilters.detailCategory}
          onChange={(event) =>
            updateMemberFilters({ detailCategory: event.target.value })
          }
        >
          <option value="">{t("詳細区分すべて")}</option>
          {memberDetailCategoryCounts.map((entry) => (
            <option key={entry.detailCategory} value={entry.detailCategory}>
              {entry.detailCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外詳細区分で絞り込み")}
          value={memberFilters.excludeDetailCategory}
          onChange={(event) =>
            updateMemberFilters({
              excludeDetailCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外詳細区分なし")}</option>
          {memberDetailCategoryCounts.map((entry) => (
            <option key={entry.detailCategory} value={entry.detailCategory}>
              {entry.detailCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加時で絞り込み")}
          value={memberFilters.joinedHour}
          onChange={(event) =>
            updateMemberFilters({ joinedHour: event.target.value })
          }
        >
          <option value="">{t("参加時すべて")}</option>
          {memberHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}
              {t("時")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加時で絞り込み")}
          value={memberFilters.excludeJoinedHour}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedHour: event.target.value })
          }
        >
          <option value="">{t("除外参加時なし")}</option>
          {memberHourCounts.map((entry) => (
            <option key={entry.hour} value={String(entry.hour)}>
              {entry.hour}
              {t("時")}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの名前とメールとIDの合計最小文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（ID含む）の最小文字数")}
          value={memberFilters.minCombinedLength}
          onChange={(event) =>
            updateMemberFilters({ minCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前とメールとIDの合計最大文字数")}
          type="number"
          min="0"
          max="3000"
          placeholder={t("合計（ID含む）の最大文字数")}
          value={memberFilters.maxCombinedLength}
          onChange={(event) =>
            updateMemberFilters({ maxCombinedLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの最短項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最小文字数")}
          value={memberFilters.minShortestLength}
          onChange={(event) =>
            updateMemberFilters({ minShortestLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの最短項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("最短項目の最大文字数")}
          value={memberFilters.maxShortestLength}
          onChange={(event) =>
            updateMemberFilters({ maxShortestLength: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの拡張区分で絞り込み")}
          value={memberFilters.extendedCategory}
          onChange={(event) =>
            updateMemberFilters({ extendedCategory: event.target.value })
          }
        >
          <option value="">{t("拡張区分すべて")}</option>
          {memberExtendedCategoryCounts.map((entry) => (
            <option key={entry.extendedCategory} value={entry.extendedCategory}>
              {entry.extendedCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外拡張区分で絞り込み")}
          value={memberFilters.excludeExtendedCategory}
          onChange={(event) =>
            updateMemberFilters({
              excludeExtendedCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外拡張区分なし")}</option>
          {memberExtendedCategoryCounts.map((entry) => (
            <option key={entry.extendedCategory} value={entry.extendedCategory}>
              {entry.extendedCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加分で絞り込み")}
          value={memberFilters.joinedMinute}
          onChange={(event) =>
            updateMemberFilters({ joinedMinute: event.target.value })
          }
        >
          <option value="">{t("参加分すべて")}</option>
          {memberMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {entry.minute}
              {t("分")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加分で絞り込み")}
          value={memberFilters.excludeJoinedMinute}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedMinute: event.target.value })
          }
        >
          <option value="">{t("除外参加分なし")}</option>
          {memberMinuteCounts.map((entry) => (
            <option key={entry.minute} value={String(entry.minute)}>
              {entry.minute}
              {t("分")}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの文字数差の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最小値")}
          value={memberFilters.minLengthSpread}
          onChange={(event) =>
            updateMemberFilters({ minLengthSpread: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの文字数差の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("文字数差の最大値")}
          value={memberFilters.maxLengthSpread}
          onChange={(event) =>
            updateMemberFilters({ maxLengthSpread: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの全区分で絞り込み")}
          value={memberFilters.fullCategory}
          onChange={(event) =>
            updateMemberFilters({ fullCategory: event.target.value })
          }
        >
          <option value="">{t("全区分すべて")}</option>
          {memberFullCategoryCounts.map((entry) => (
            <option key={entry.fullCategory} value={entry.fullCategory}>
              {entry.fullCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外全区分で絞り込み")}
          value={memberFilters.excludeFullCategory}
          onChange={(event) =>
            updateMemberFilters({
              excludeFullCategory: event.target.value,
            })
          }
        >
          <option value="">{t("除外全区分なし")}</option>
          {memberFullCategoryCounts.map((entry) => (
            <option key={entry.fullCategory} value={entry.fullCategory}>
              {entry.fullCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加秒で絞り込み")}
          value={memberFilters.joinedSecond}
          onChange={(event) =>
            updateMemberFilters({ joinedSecond: event.target.value })
          }
        >
          <option value="">{t("参加秒すべて")}</option>
          {memberSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {entry.second}
              {t("秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加秒で絞り込み")}
          value={memberFilters.excludeJoinedSecond}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedSecond: event.target.value })
          }
        >
          <option value="">{t("除外参加秒なし")}</option>
          {memberSecondCounts.map((entry) => (
            <option key={entry.second} value={String(entry.second)}>
              {entry.second}
              {t("秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの中央値項目の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最小文字数")}
          value={memberFilters.minMedianLength}
          onChange={(event) =>
            updateMemberFilters({ minMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの中央値項目の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("中央値項目の最大文字数")}
          value={memberFilters.maxMedianLength}
          onChange={(event) =>
            updateMemberFilters({ maxMedianLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前の単語数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最小値")}
          value={memberFilters.minNameWords}
          onChange={(event) =>
            updateMemberFilters({ minNameWords: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前の単語数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の単語数の最大値")}
          value={memberFilters.maxNameWords}
          onChange={(event) =>
            updateMemberFilters({ maxNameWords: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの完全区分で絞り込み")}
          value={memberFilters.completeCategory}
          onChange={(event) =>
            updateMemberFilters({ completeCategory: event.target.value })
          }
        >
          <option value="">{t("完全区分すべて")}</option>
          {memberCompleteCategoryCounts.map((entry) => (
            <option key={entry.completeCategory} value={entry.completeCategory}>
              {entry.completeCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外完全区分で絞り込み")}
          value={memberFilters.excludeCompleteCategory}
          onChange={(event) =>
            updateMemberFilters({ excludeCompleteCategory: event.target.value })
          }
        >
          <option value="">{t("除外完全区分なし")}</option>
          {memberCompleteCategoryCounts.map((entry) => (
            <option key={entry.completeCategory} value={entry.completeCategory}>
              {entry.completeCategory}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("参加ミリ秒で絞り込み")}
          value={memberFilters.joinedMillisecond}
          onChange={(event) =>
            updateMemberFilters({ joinedMillisecond: event.target.value })
          }
        >
          <option value="">{t("参加ミリ秒すべて")}</option>
          {memberMillisecondCounts.map((entry) => (
            <option key={entry.millisecond} value={String(entry.millisecond)}>
              {entry.millisecond}{t("ミリ秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("除外参加ミリ秒で絞り込み")}
          value={memberFilters.excludeJoinedMillisecond}
          onChange={(event) =>
            updateMemberFilters({ excludeJoinedMillisecond: event.target.value })
          }
        >
          <option value="">{t("除外参加ミリ秒なし")}</option>
          {memberMillisecondCounts.map((entry) => (
            <option key={entry.millisecond} value={String(entry.millisecond)}>
              {entry.millisecond}{t("ミリ秒")}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーのトップレベルドメインの文字数で絞り込み")}
          value={memberFilters.tldLength}
          onChange={(event) =>
            updateMemberFilters({ tldLength: event.target.value })
          }
        >
          <option value="">{t("トップレベルドメインの文字数すべて")}</option>
          {memberTldLengthCounts.map((entry) => (
            <option key={entry.tldLength} value={String(entry.tldLength)}>
              {entry.tldLength}（{entry.count}）
            </option>
          ))}
        </select>
        <select
          aria-label={t("メンバーの除外トップレベルドメインの文字数で絞り込み")}
          value={memberFilters.excludeTldLength}
          onChange={(event) =>
            updateMemberFilters({ excludeTldLength: event.target.value })
          }
        >
          <option value="">{t("除外トップレベルドメインの文字数なし")}</option>
          {memberTldLengthCounts.map((entry) => (
            <option key={entry.tldLength} value={String(entry.tldLength)}>
              {entry.tldLength}（{entry.count}）
            </option>
          ))}
        </select>
        <input
          aria-label={t("メンバーの@より前の区分数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の区分数の最小値")}
          value={memberFilters.minLocalSegments}
          onChange={(event) =>
            updateMemberFilters({ minLocalSegments: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの@より前の区分数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("@より前の区分数の最大値")}
          value={memberFilters.maxLocalSegments}
          onChange={(event) =>
            updateMemberFilters({ maxLocalSegments: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのメールの単語数の最小値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの単語数の最小値")}
          value={memberFilters.minEmailWords}
          onChange={(event) =>
            updateMemberFilters({ minEmailWords: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーのメールの単語数の最大値")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("メールの単語数の最大値")}
          value={memberFilters.maxEmailWords}
          onChange={(event) =>
            updateMemberFilters({ maxEmailWords: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前の最長単語の最小文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最小文字数")}
          value={memberFilters.minNameLongestWordLength}
          onChange={(event) =>
            updateMemberFilters({ minNameLongestWordLength: event.target.value })
          }
        />
        <input
          aria-label={t("メンバーの名前の最長単語の最大文字数")}
          type="number"
          min="0"
          max="1000"
          placeholder={t("名前の最長単語の最大文字数")}
          value={memberFilters.maxNameLongestWordLength}
          onChange={(event) =>
            updateMemberFilters({ maxNameLongestWordLength: event.target.value })
          }
        />
        <select
          aria-label={t("メンバーの並び順")}
          value={memberFilters.sort}
          onChange={(event) =>
            updateMemberFilters({ sort: event.target.value })
          }
        >
          <option value="joined-asc">{t("参加の古い順")}</option>
          <option value="joined-desc">{t("参加の新しい順")}</option>
          <option value="name-asc">{t("名前の昇順")}</option>
          <option value="name-desc">{t("名前の降順")}</option>
          <option value="relevance">{t("関連度の高い順")}</option>
          <option value="email-asc">{t("メールの昇順")}</option>
          <option value="email-desc">{t("メールの降順")}</option>
          <option value="role">{t("ロール順")}</option>
          <option value="role-desc">{t("ロール逆順")}</option>
          <option value="domain-asc">{t("ドメインの昇順")}</option>
          <option value="domain-desc">{t("ドメインの降順")}</option>
          <option value="name-length-asc">{t("名前の短い順")}</option>
          <option value="name-length-desc">{t("名前の長い順")}</option>
          <option value="email-length-asc">{t("メールの短い順")}</option>
          <option value="email-length-desc">{t("メールの長い順")}</option>
          <option value="id-asc">{t("IDの昇順")}</option>
          <option value="id-desc">{t("IDの降順")}</option>
          <option value="local-length-asc">{t("@より前の短い順")}</option>
          <option value="local-length-desc">{t("@より前の長い順")}</option>
          <option value="manager-first">{t("管理側を優先")}</option>
          <option value="viewer-first">{t("閲覧側を優先")}</option>
          <option value="joined-month-asc">{t("参加月の早い順")}</option>
          <option value="joined-month-desc">{t("参加月の遅い順")}</option>
          <option value="lifecycle">{t("複合区分順")}</option>
          <option value="lifecycle-desc">{t("複合区分逆順")}</option>
          <option value="joined-year-month-asc">
            {t("参加年月の早い順")}
          </option>
          <option value="joined-year-month-desc">
            {t("参加年月の遅い順")}
          </option>
          <option value="id-length-asc">{t("IDの短い順")}</option>
          <option value="id-length-desc">{t("IDの長い順")}</option>
          <option value="domain-length-asc">{t("ドメインの短い順")}</option>
          <option value="domain-length-desc">{t("ドメインの長い順")}</option>
          <option value="category">{t("状態区分順")}</option>
          <option value="category-desc">{t("状態区分逆順")}</option>
          <option value="joined-weekday-asc">{t("参加曜日の早い順")}</option>
          <option value="joined-weekday-desc">{t("参加曜日の遅い順")}</option>
          <option value="joined-day-asc">{t("参加日の早い順")}</option>
          <option value="joined-day-desc">{t("参加日の遅い順")}</option>
          <option value="total-length-asc">{t("合計の短い順")}</option>
          <option value="total-length-desc">{t("合計の長い順")}</option>
          <option value="longest-length-asc">{t("最長項目の短い順")}</option>
          <option value="longest-length-desc">{t("最長項目の長い順")}</option>
          <option value="domain-labels-asc">{t("ドメインのラベル数の少ない順")}</option>
          <option value="domain-labels-desc">{t("ドメインのラベル数の多い順")}</option>
          <option value="detail-category">{t("詳細区分順")}</option>
          <option value="detail-category-desc">{t("詳細区分逆順")}</option>
          <option value="joined-hour-asc">{t("参加時の早い順")}</option>
          <option value="joined-hour-desc">{t("参加時の遅い順")}</option>
          <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
          <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
          <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
          <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
          <option value="extended-category">{t("拡張区分順")}</option>
          <option value="extended-category-desc">{t("拡張区分逆順")}</option>
          <option value="joined-minute-asc">{t("参加分の早い順")}</option>
          <option value="joined-minute-desc">{t("参加分の遅い順")}</option>
          <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
          <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          <option value="full-category">{t("全区分順")}</option>
          <option value="full-category-desc">{t("全区分逆順")}</option>
          <option value="joined-second-asc">{t("参加秒の早い順")}</option>
          <option value="joined-second-desc">{t("参加秒の遅い順")}</option>
          <option value="median-length-asc">{t("中央値項目の短い順")}</option>
          <option value="median-length-desc">{t("中央値項目の長い順")}</option>
          <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
          <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          <option value="complete-category">{t("完全区分順")}</option>
          <option value="complete-category-desc">{t("完全区分逆順")}</option>
          <option value="joined-millisecond-asc">{t("参加ミリ秒の早い順")}</option>
          <option value="joined-millisecond-desc">{t("参加ミリ秒の遅い順")}</option>
          <option value="tld-length-asc">{t("トップレベルドメインの短い順")}</option>
          <option value="tld-length-desc">{t("トップレベルドメインの長い順")}</option>
          <option value="local-segments-asc">{t("@より前の区分数の少ない順")}</option>
          <option value="local-segments-desc">{t("@より前の区分数の多い順")}</option>
          <option value="email-words-asc">{t("メールの単語数の少ない順")}</option>
          <option value="email-words-desc">{t("メールの単語数の多い順")}</option>
          <option value="name-longest-word-asc">{t("名前の最長単語の短い順")}</option>
          <option value="name-longest-word-desc">{t("名前の最長単語の長い順")}</option>
        </select>
        <select
          aria-label={t("メンバーの参加期間プリセット")}
          value=""
          onChange={(event) => {
            if (!event.target.value) return;
            updateMemberFilters(
              memberListPeriodRange(event.target.value as MemberListPeriod),
            );
          }}
        >
          <option value="">{t("参加期間プリセット")}</option>
          <option value="today">{t("今日")}</option>
          <option value="last7">{t("過去7日")}</option>
          <option value="last30">{t("過去30日")}</option>
          <option value="all">{t("期間すべて")}</option>
        </select>
        <input
          aria-label={t("メンバー参加開始日")}
          type="date"
          value={memberFilters.from}
          onChange={(event) =>
            updateMemberFilters({ from: event.target.value })
          }
        />
        <input
          aria-label={t("メンバー参加終了日")}
          type="date"
          value={memberFilters.to}
          onChange={(event) =>
            updateMemberFilters({ to: event.target.value })
          }
        />
        <button
          type="button"
          className="secondary"
          onClick={() => void refreshMembers()}
        >
          {t("メンバーを検索")}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={activeMemberListFilterCount(memberFilters) === 0}
          onClick={() => setMemberFilters(emptyMemberListFilters)}
        >
          {t("条件をクリア")}
          {activeMemberListFilterCount(memberFilters) > 0
            ? ` (${activeMemberListFilterCount(memberFilters)})`
            : ""}
        </button>
      </div>
      {memberListFilterError(memberFilters) && (
        <p className="empty-state" role="alert">
          {memberListFilterError(memberFilters) === "role"
            ? t("ロールと除外ロールは違うものにしてください。")
            : memberListFilterError(memberFilters) === "domain"
              ? t("ドメインと除外ドメインは違うものにしてください。")
              : memberListFilterError(memberFilters) === "year"
                ? t("参加年と除外参加年は違うものにしてください。")
                : memberListFilterError(memberFilters) === "nameLength"
                  ? t("名前の最小文字数は最大文字数以下にしてください。")
                  : memberListFilterError(memberFilters) === "month"
                    ? t("参加月と除外参加月は違うものにしてください。")
                    : memberListFilterError(memberFilters) === "emailLength"
                      ? t("メールの最小文字数は最大文字数以下にしてください。")
                      : memberListFilterError(memberFilters) ===
                          "localLength"
                        ? t("@より前の最小文字数は最大文字数以下にしてください。")
                        : memberListFilterError(memberFilters) ===
                            "privilege"
                          ? t("権限区分・除外権限区分・ロールは矛盾しない組み合わせにしてください。")
                          : memberListFilterError(memberFilters) ===
                              "lifecycle"
                            ? t("複合区分・除外複合区分・権限区分・ロールは矛盾しない組み合わせにしてください。")
                            : memberListFilterError(memberFilters) ===
                                "yearMonth"
                              ? t("参加年月・除外参加年月・参加年・参加月は矛盾しない組み合わせにしてください。")
                              : memberListFilterError(memberFilters) ===
                                  "idLength"
                                ? t("IDの最小文字数は最大文字数以下にしてください。")
                                : memberListFilterError(memberFilters) ===
                                    "domainLength"
                                  ? t("ドメインの最小文字数は最大文字数以下にしてください。")
                                  : memberListFilterError(memberFilters) ===
                                      "category"
                                    ? t("状態区分・除外状態区分・ロール・権限区分・複合区分は矛盾しない組み合わせにしてください。")
                                    : memberListFilterError(memberFilters) ===
                                        "weekday"
                                      ? t("参加曜日と除外参加曜日は違うものにしてください。")
                                      : memberListFilterError(
                                            memberFilters,
                                          ) === "day"
                                        ? t("参加日・除外参加日・参加月は矛盾しない組み合わせにしてください。")
                                        : memberListFilterError(
                                              memberFilters,
                                            ) === "totalLength"
                                          ? t("名前とメールの合計文字数の範囲は矛盾しない組み合わせにしてください。")
                                          : memberListFilterError(
                                                memberFilters,
                                              ) === "longestLength"
                                            ? t("最長項目の文字数の範囲は矛盾しない組み合わせにしてください。")
                                            : memberListFilterError(
                                                  memberFilters,
                                                ) === "domainLabels"
                                              ? t("ドメインのラベル数の範囲は矛盾しない組み合わせにしてください。")
                                              : memberListFilterError(
                                                    memberFilters,
                                                  ) === "detailCategory"
                                                ? t("詳細区分・除外詳細区分・ロール・状態区分・ドメイン形状は矛盾しない組み合わせにしてください。")
                                                : memberListFilterError(
                                                      memberFilters,
                                                    ) === "hour"
                                                  ? t("参加時と除外参加時は違うものにしてください。")
                                                  : memberListFilterError(
                                                        memberFilters,
                                                      ) === "combinedLength"
                                                    ? t("名前とメールとIDの合計文字数の範囲は矛盾しない組み合わせにしてください。")
                                                    : memberListFilterError(
                                                          memberFilters,
                                                        ) === "shortestLength"
                                                      ? t("最短項目の文字数の範囲は矛盾しない組み合わせにしてください。")
                                                      : memberListFilterError(
                                                            memberFilters,
                                                          ) ===
                                                          "extendedCategory"
                                                        ? t("拡張区分・除外拡張区分・詳細区分・名前の空白は矛盾しない組み合わせにしてください。")
                                                        : memberListFilterError(
                                                              memberFilters,
                                                            ) === "minute"
                                                          ? t("参加分と除外参加分は違うものにしてください。")
                                                          : memberListFilterError(
                                                                memberFilters,
                                                              ) ===
                                                              "lengthSpread"
                                                            ? t("文字数差の範囲は矛盾しない組み合わせにしてください。")
                                                            : memberListFilterError(
                                                                  memberFilters,
                                                                ) ===
                                                                "fullCategory"
                                                              ? t("全区分・除外全区分・拡張区分・@より前のドットは矛盾しない組み合わせにしてください。")
                                                              : memberListFilterError(
                                                                    memberFilters,
                                                                  ) ===
                                                                  "second"
                                                                ? t("参加秒と除外参加秒は違うものにしてください。")
                                                                : memberListFilterError(
                                                                      memberFilters,
                                                                    ) ===
                                                                    "medianLength"
                                                                  ? t("中央値項目の文字数の範囲は矛盾しない組み合わせにしてください。")
                                                                  : memberListFilterError(
                                                                        memberFilters,
                                                                      ) ===
                                                                      "nameWords"
                                                                    ? t("名前の単語数の範囲は矛盾しない組み合わせにしてください。")
                                                                    : memberListFilterError(memberFilters) === "completeCategory"
                                                                      ? t("完全区分・除外完全区分・全区分・ドメインの数字は矛盾しない組み合わせにしてください。")
                                                                    : memberListFilterError(memberFilters) === "millisecond"
                                                                      ? t("参加ミリ秒と除外参加ミリ秒は違うものにしてください。")
                                                                    : memberListFilterError(memberFilters) === "tldLength"
                                                                      ? t("トップレベルドメインの文字数は矛盾しない組み合わせにしてください。")
                                                                    : memberListFilterError(memberFilters) === "localSegments"
                                                                      ? t("@より前の区分数の範囲は矛盾しない組み合わせにしてください。")
                                                                    : memberListFilterError(memberFilters) === "emailWords"
                                                                      ? t("メールの単語数の範囲は矛盾しない組み合わせにしてください。")
                                                                    : memberListFilterError(memberFilters) === "nameLongestWord"
                                                                      ? t("名前の最長単語の文字数の範囲は矛盾しない組み合わせにしてください。")
                                                                      : t("開始日は終了日以前にしてください。")}
        </p>
      )}
      {memberStatus && (
        <p className="marketplace-status" role="status">{memberStatus}</p>
      )}
      {membersLoaded && !membersLoadFailed && members.length === 0 ? (
        <p className="empty-state">
          {activeMemberListFilterCount(memberFilters) > 0
            ? t("条件に合うメンバーはいません。")
            : t("メンバーはまだいません。")}
        </p>
      ) : members.length > 0 ? (
        <>
          <div className="saved-grid">
            {members.slice(0, memberVisible).map((member) => (
              <article key={member.id} className="trigger-card">
                <b>
                  {member.name}（{member.role}）
                </b>
                <span>{member.email}</span>
                <small>
                  {t("参加: {date}", {
                    date: new Date(member.createdAt).toLocaleDateString(
                      dateLocale,
                    ),
                  })}
                </small>
              </article>
            ))}
          </div>
          {memberVisible < memberTotal && (
            <div className="history-tools">
              <button
                type="button"
                className="secondary"
                disabled={memberLoadingMore}
                onClick={() => void showMoreMembers()}
              >
                {memberLoadingMore ? t("読み込み中…") : t("さらに表示")}
              </button>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
