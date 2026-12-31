// 🖥️ 画面パネル（バックアップ・利用状況）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import {
  activeUsageListFilterCount,
  emptyUsageListFilters,
  usageListFilterError,
  usageListPeriodRange,
} from "../usage-list";
import type { UsageListPeriod } from "../usage-list";
import type { AppView } from "../app-view";

export function BackupUsageSection({ view }: { view: AppView }) {
  const {
    backupFile,
    backupMode,
    backupStatus,
    refreshUsage,
    restoreBackup,
    setBackupFile,
    setBackupMode,
    setUsageFilters,
    showMoreUsage,
    t,
    updateUsageFilters,
    usage,
    usageFilters,
    usageLoadFailed,
    usageLoaded,
    usageLoadingMore,
    usageStatus,
    usageVisible,
  } = view;
  return (
    <>
      <section className="saved-panel" aria-labelledby="workspace-backup-title">
        <div className="section-title">
          <h2 id="workspace-backup-title">WORKSPACE BACKUP</h2>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          {t("レシピ（版履歴含む）・スケジュール・実行履歴・メンバー情報を JSON で書き出します。パスワード・セッション・招待・API キー・Webhook トリガーは含まれず、復元後も再発行が必要です。 復元したスケジュールは無効化された状態で取り込まれます。")}
        </p>
        <div className="history-tools">
          <a className="export-link" href="/api/workspace/backup">
            {t("バックアップをダウンロード")}
          </a>
          <input
            aria-label={t("バックアップファイル")}
            type="file"
            accept="application/json,.json"
            onChange={(event) =>
              setBackupFile(event.target.files?.[0] || null)
            }
          />
          <select
            aria-label={t("復元モード")}
            value={backupMode}
            onChange={(event) => setBackupMode(event.target.value)}
          >
            <option value="skip">{t("既存を残す（skip）")}</option>
            <option value="overwrite">{t("既存を上書き（overwrite）")}</option>
          </select>
          <button
            type="button"
            className="secondary"
            onClick={restoreBackup}
            disabled={!backupFile}
          >
            {t("復元")}
          </button>
        </div>
        {backupStatus && <p className="marketplace-status" role="status">{backupStatus}</p>}
      </section>
      <section className="saved-panel" aria-labelledby="usage-title">
        <div className="section-title">
          <h2 id="usage-title">USAGE</h2>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          {t("実行履歴を基に、メンバー別・API キー別の利用状況（回数・成否・成功率・平均所要時間）を集計します。 期間を指定でき、Webhook・定期実行・未ログイン・帰属不明の実行は 内訳として分けて表示します。トークン等の秘密情報は記録しません。")}
        </p>
        <div className="history-tools">
          <input
            type="search"
            autoComplete="off"
            aria-label={t("利用状況検索")}
            placeholder={t("名前・接頭辞・ID・レシピ…")}
            value={usageFilters.query}
            onChange={(event) =>
              updateUsageFilters({ query: event.target.value })
            }
          />
          <select
            aria-label={t("利用状況の検索対象")}
            value={usageFilters.match}
            onChange={(event) =>
              updateUsageFilters({ match: event.target.value })
            }
          >
            <option value="all">{t("すべて")}</option>
            <option value="name">{t("名前")}</option>
            <option value="prefix">{t("公開接頭辞")}</option>
            <option value="id">ID</option>
            <option value="recipe">{t("レシピ")}</option>
            <option value="role">{t("ロール")}</option>
          </select>
          <select
            aria-label={t("利用状況の実行者で絞り込み")}
            value={usageFilters.actorKind}
            onChange={(event) =>
              updateUsageFilters({ actorKind: event.target.value })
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
            ).map((kind) => {
              const count = usage?.counts.actorKinds.find(
                (entry) => entry.kind === kind,
              )?.count;
              const label =
                kind === "member"
                  ? t("メンバー")
                  : kind === "api_key"
                    ? t("APIキー")
                    : kind === "webhook"
                      ? "Webhook"
                      : kind === "schedule"
                        ? t("定期実行")
                        : kind === "anonymous"
                          ? t("未ログイン")
                          : t("不明");
              return (
                <option key={kind} value={kind}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("利用状況の除外実行者で絞り込み")}
            value={usageFilters.excludeActorKind}
            onChange={(event) =>
              updateUsageFilters({ excludeActorKind: event.target.value })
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
            ).map((kind) => {
              const count = usage?.counts.actorKinds.find(
                (entry) => entry.kind === kind,
              )?.count;
              const label =
                kind === "member"
                  ? t("メンバー")
                  : kind === "api_key"
                    ? t("APIキー")
                    : kind === "webhook"
                      ? "Webhook"
                      : kind === "schedule"
                        ? t("定期実行")
                        : kind === "anonymous"
                          ? t("未ログイン")
                          : t("不明");
              return (
                <option key={kind} value={kind}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("利用状況の成否で絞り込み")}
            value={usageFilters.status}
            onChange={(event) =>
              updateUsageFilters({ status: event.target.value })
            }
          >
            <option value="">{t("成否すべて")}</option>
            {(["success", "failed"] as const).map((status) => {
              const count = usage?.counts.statuses.find(
                (entry) => entry.status === status,
              )?.count;
              const label = status === "success" ? t("成功") : t("失敗");
              return (
                <option key={status} value={status}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("利用状況のモードで絞り込み")}
            value={usageFilters.mode}
            onChange={(event) =>
              updateUsageFilters({ mode: event.target.value })
            }
          >
            <option value="">{t("モードすべて")}</option>
            {(["demo", "llm"] as const).map((mode) => {
              const count = usage?.counts.modes.find(
                (entry) => entry.mode === mode,
              )?.count;
              return (
                <option key={mode} value={mode}>
                  {count === undefined ? mode : `${mode} (${count})`}
                </option>
              );
            })}
          </select>
          <input
            type="search"
            autoComplete="off"
            aria-label={t("利用状況のレシピIDで絞り込み")}
            placeholder={t("レシピID")}
            value={usageFilters.recipeId}
            onChange={(event) =>
              updateUsageFilters({ recipeId: event.target.value })
            }
          />
          <select
            aria-label={t("利用状況の起動経路で絞り込み")}
            value={usageFilters.source}
            onChange={(event) =>
              updateUsageFilters({ source: event.target.value })
            }
          >
            <option value="">{t("経路すべて")}</option>
            {(["direct", "webhook", "schedule"] as const).map((source) => {
              const count = usage?.counts.sources?.find(
                (entry) => entry.source === source,
              )?.count;
              const label =
                source === "direct"
                  ? t("通常実行")
                  : source === "webhook"
                    ? "Webhook"
                    : t("定期実行");
              return (
                <option key={source} value={source}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("利用状況のエラー種別で絞り込み")}
            value={usageFilters.errorCode}
            onChange={(event) =>
              updateUsageFilters({ errorCode: event.target.value })
            }
          >
            <option value="">{t("エラー種別すべて")}</option>
            {(["TIMEOUT", "CONCURRENCY_LIMIT"] as const).map((errorCode) => {
              const count = usage?.counts.errorCodes?.find(
                (entry) => entry.errorCode === errorCode,
              )?.count;
              const label =
                errorCode === "TIMEOUT"
                  ? t("タイムアウト")
                  : t("同時実行上限");
              return (
                <option key={errorCode} value={errorCode}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("利用状況の使用モジュールで絞り込み")}
            value={usageFilters.moduleId}
            onChange={(event) =>
              updateUsageFilters({ moduleId: event.target.value })
            }
          >
            <option value="">{t("使用モジュールすべて")}</option>
            {(usage?.counts.modules || []).map((entry) => (
              <option key={entry.moduleId} value={entry.moduleId}>
                {`${entry.moduleId} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("利用状況の回数の下限")}
            type="number"
            min="0"
            placeholder={t("回数の下限")}
            value={usageFilters.minTotal}
            onChange={(event) =>
              updateUsageFilters({ minTotal: event.target.value })
            }
          />
          <input
            aria-label={t("利用状況の回数の上限")}
            type="number"
            min="0"
            placeholder={t("回数の上限")}
            value={usageFilters.maxTotal}
            onChange={(event) =>
              updateUsageFilters({ maxTotal: event.target.value })
            }
          />
          <select aria-label={t("利用状況の除外成否で絞り込み")} value={usageFilters.excludeStatus} onChange={(e)=>updateUsageFilters({excludeStatus:e.target.value})}>
            <option value="">{t("除外成否なし")}</option>
            {(["success","failed"] as const).map((status)=>{const count=usage?.counts.statuses.find((x)=>x.status===status)?.count;const label=status==="success"?t("成功"):t("失敗");return <option key={status} value={status}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外モードで絞り込み")} value={usageFilters.excludeMode} onChange={(e)=>updateUsageFilters({excludeMode:e.target.value})}>
            <option value="">{t("除外モードなし")}</option>
            {(["demo","llm"] as const).map((mode)=>{const count=usage?.counts.modes.find((x)=>x.mode===mode)?.count;return <option key={mode} value={mode}>{count===undefined?mode:`${mode} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外レシピで絞り込み")} value={usageFilters.excludeRecipeId} onChange={(e)=>updateUsageFilters({excludeRecipeId:e.target.value})}>
            <option value="">{t("除外レシピなし")}</option>
            {(usage?.counts.recipes||[]).map((entry)=><option key={entry.recipeId} value={entry.recipeId}>{`${entry.recipeId} (${entry.count})`}</option>)}
          </select>
          <select aria-label={t("利用状況の除外起動経路で絞り込み")} value={usageFilters.excludeSource} onChange={(e)=>updateUsageFilters({excludeSource:e.target.value})}>
            <option value="">{t("除外経路なし")}</option>
            {(["direct","webhook","schedule"] as const).map((source)=>{const count=usage?.counts.sources?.find((x)=>x.source===source)?.count;const label=source==="direct"?t("通常実行"):source==="webhook"?"Webhook":t("定期実行");return <option key={source} value={source}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外モジュールで絞り込み")} value={usageFilters.excludeModuleId} onChange={(e)=>updateUsageFilters({excludeModuleId:e.target.value})}>
            <option value="">{t("除外モジュールなし")}</option>
            {(usage?.counts.modules||[]).map((entry)=><option key={entry.moduleId} value={entry.moduleId}>{`${entry.moduleId} (${entry.count})`}</option>)}
          </select>
          <select aria-label={t("利用状況のロールで絞り込み")} value={usageFilters.role} onChange={(e)=>updateUsageFilters({role:e.target.value})}>
            <option value="">{t("ロールすべて")}</option>
            {(usage?.counts.roles||[]).map((entry)=><option key={entry.role} value={entry.role}>{`${entry.role} (${entry.count})`}</option>)}
          </select>
          <select aria-label={t("利用状況の除外ロールで絞り込み")} value={usageFilters.excludeRole} onChange={(e)=>updateUsageFilters({excludeRole:e.target.value})}>
            <option value="">{t("除外ロールなし")}</option>
            {(usage?.counts.roles||[]).map((entry)=><option key={entry.role} value={entry.role}>{`${entry.role} (${entry.count})`}</option>)}
          </select>
          <select aria-label={t("利用状況のエラー文の有無で絞り込み")} value={usageFilters.hasError} onChange={(e)=>updateUsageFilters({hasError:e.target.value})}>
            <option value="">{t("エラー文の有無すべて")}</option>
            {([true,false] as const).map((hasError)=>{const count=usage?.counts.errorPresence?.find((x)=>x.hasError===hasError)?.count;const label=hasError?t("エラー文あり"):t("エラー文なし");return <option key={String(hasError)} value={String(hasError)}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況のレシピ版記録の有無で絞り込み")} value={usageFilters.hasRecipeVersion} onChange={(e)=>updateUsageFilters({hasRecipeVersion:e.target.value})}>
            <option value="">{t("版記録の有無すべて")}</option>
            {([true,false] as const).map((hasRecipeVersion)=>{const count=usage?.counts.versionPresence?.find((x)=>x.hasRecipeVersion===hasRecipeVersion)?.count;const label=hasRecipeVersion?t("版記録あり"):t("版記録なし");return <option key={String(hasRecipeVersion)} value={String(hasRecipeVersion)}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <input aria-label={t("利用状況のレシピ版で絞り込み")} type="number" min="1" placeholder={t("レシピ版")} value={usageFilters.recipeVersion} onChange={(e)=>updateUsageFilters({recipeVersion:e.target.value})} />
          <input aria-label={t("利用状況の失敗数の下限")} type="number" min="0" placeholder={t("失敗数の下限")} value={usageFilters.minFailed} onChange={(e)=>updateUsageFilters({minFailed:e.target.value})} />
          <input aria-label={t("利用状況の失敗数の上限")} type="number" min="0" placeholder={t("失敗数の上限")} value={usageFilters.maxFailed} onChange={(e)=>updateUsageFilters({maxFailed:e.target.value})} />
          <input aria-label={t("利用状況の成功率の下限")} type="number" min="0" max="100" placeholder={t("成功率の下限（%）")} value={usageFilters.minSuccessRate} onChange={(e)=>updateUsageFilters({minSuccessRate:e.target.value})} />
          <input aria-label={t("利用状況の成功率の上限")} type="number" min="0" max="100" placeholder={t("成功率の上限（%）")} value={usageFilters.maxSuccessRate} onChange={(e)=>updateUsageFilters({maxSuccessRate:e.target.value})} />
          <input aria-label={t("利用状況の平均所要時間の下限")} type="number" min="0" placeholder={t("平均所要時間の下限（ms）")} value={usageFilters.minAverageDurationMs} onChange={(e)=>updateUsageFilters({minAverageDurationMs:e.target.value})} />
          <input aria-label={t("利用状況の平均所要時間の上限")} type="number" min="0" placeholder={t("平均所要時間の上限（ms）")} value={usageFilters.maxAverageDurationMs} onChange={(e)=>updateUsageFilters({maxAverageDurationMs:e.target.value})} />
          <select aria-label={t("利用状況の成否区分で絞り込み")} value={usageFilters.outcome} onChange={(e)=>updateUsageFilters({outcome:e.target.value})}>
            <option value="">{t("成否区分すべて")}</option>
            {([["all-success",t("全成功")],["mixed",t("成功と失敗の混在")],["all-failed",t("全失敗")]] as const).map(([outcome,label])=>{const count=usage?.counts.outcomes?.find((x)=>x.outcome===outcome)?.count;return <option key={outcome} value={outcome}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外成否区分で絞り込み")} value={usageFilters.excludeOutcome} onChange={(e)=>updateUsageFilters({excludeOutcome:e.target.value})}>
            <option value="">{t("除外成否区分なし")}</option>
            {([["all-success",t("全成功")],["mixed",t("成功と失敗の混在")],["all-failed",t("全失敗")]] as const).map(([outcome,label])=>{const count=usage?.counts.outcomes?.find((x)=>x.outcome===outcome)?.count;return <option key={outcome} value={outcome}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行年で絞り込み")} value={usageFilters.lastRunYear} onChange={(e)=>updateUsageFilters({lastRunYear:e.target.value})}>
            <option value="">{t("最終実行年すべて")}</option>
            {usageFilters.lastRunYear && !(usage?.counts.lastRunYears||[]).some((x)=>String(x.year)===usageFilters.lastRunYear) && <option value={usageFilters.lastRunYear}>{usageFilters.lastRunYear}</option>}
            {(usage?.counts.lastRunYears||[]).map((entry)=><option key={entry.year} value={entry.year}>{entry.year} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行年で絞り込み")} value={usageFilters.excludeLastRunYear} onChange={(e)=>updateUsageFilters({excludeLastRunYear:e.target.value})}>
            <option value="">{t("除外最終実行年なし")}</option>
            {usageFilters.excludeLastRunYear && !(usage?.counts.lastRunYears||[]).some((x)=>String(x.year)===usageFilters.excludeLastRunYear) && <option value={usageFilters.excludeLastRunYear}>{usageFilters.excludeLastRunYear}</option>}
            {(usage?.counts.lastRunYears||[]).map((entry)=><option key={entry.year} value={entry.year}>{entry.year} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況の成功数の下限")} type="number" min="0" placeholder={t("成功数の下限")} value={usageFilters.minSuccess} onChange={(e)=>updateUsageFilters({minSuccess:e.target.value})} />
          <input aria-label={t("利用状況の成功数の上限")} type="number" min="0" placeholder={t("成功数の上限")} value={usageFilters.maxSuccess} onChange={(e)=>updateUsageFilters({maxSuccess:e.target.value})} />
          <input aria-label={t("利用状況の名前文字数の下限")} type="number" min="0" placeholder={t("名前文字数の下限")} value={usageFilters.minNameLength} onChange={(e)=>updateUsageFilters({minNameLength:e.target.value})} />
          <input aria-label={t("利用状況の名前文字数の上限")} type="number" min="0" placeholder={t("名前文字数の上限")} value={usageFilters.maxNameLength} onChange={(e)=>updateUsageFilters({maxNameLength:e.target.value})} />
          <select aria-label={t("利用状況の複合区分で絞り込み")} value={usageFilters.category} onChange={(e)=>updateUsageFilters({category:e.target.value})}>
            <option value="">{t("複合区分すべて")}</option>
            {([["all-success-llm-only",t("全成功・LLMのみ")],["all-success-mixed-mode",t("全成功・LLMとデモの混在")],["all-success-demo-only",t("全成功・デモのみ")],["mixed-llm-only",t("成功と失敗の混在・LLMのみ")],["mixed-mixed-mode",t("成功と失敗の混在・LLMとデモの混在")],["mixed-demo-only",t("成功と失敗の混在・デモのみ")],["all-failed-llm-only",t("全失敗・LLMのみ")],["all-failed-mixed-mode",t("全失敗・LLMとデモの混在")],["all-failed-demo-only",t("全失敗・デモのみ")]] as const).map(([category,label])=>{const count=usage?.counts.categories?.find((x)=>x.category===category)?.count;return <option key={category} value={category}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外複合区分で絞り込み")} value={usageFilters.excludeCategory} onChange={(e)=>updateUsageFilters({excludeCategory:e.target.value})}>
            <option value="">{t("除外複合区分なし")}</option>
            {([["all-success-llm-only",t("全成功・LLMのみ")],["all-success-mixed-mode",t("全成功・LLMとデモの混在")],["all-success-demo-only",t("全成功・デモのみ")],["mixed-llm-only",t("成功と失敗の混在・LLMのみ")],["mixed-mixed-mode",t("成功と失敗の混在・LLMとデモの混在")],["mixed-demo-only",t("成功と失敗の混在・デモのみ")],["all-failed-llm-only",t("全失敗・LLMのみ")],["all-failed-mixed-mode",t("全失敗・LLMとデモの混在")],["all-failed-demo-only",t("全失敗・デモのみ")]] as const).map(([category,label])=>{const count=usage?.counts.categories?.find((x)=>x.category===category)?.count;return <option key={category} value={category}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行年月で絞り込み")} value={usageFilters.lastRunMonth} onChange={(e)=>updateUsageFilters({lastRunMonth:e.target.value})}>
            <option value="">{t("最終実行年月すべて")}</option>
            {usageFilters.lastRunMonth && !(usage?.counts.lastRunMonths||[]).some((x)=>x.month===usageFilters.lastRunMonth) && <option value={usageFilters.lastRunMonth}>{usageFilters.lastRunMonth}</option>}
            {(usage?.counts.lastRunMonths||[]).map((entry)=><option key={entry.month} value={entry.month}>{entry.month} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行年月で絞り込み")} value={usageFilters.excludeLastRunMonth} onChange={(e)=>updateUsageFilters({excludeLastRunMonth:e.target.value})}>
            <option value="">{t("除外最終実行年月なし")}</option>
            {usageFilters.excludeLastRunMonth && !(usage?.counts.lastRunMonths||[]).some((x)=>x.month===usageFilters.excludeLastRunMonth) && <option value={usageFilters.excludeLastRunMonth}>{usageFilters.excludeLastRunMonth}</option>}
            {(usage?.counts.lastRunMonths||[]).map((entry)=><option key={entry.month} value={entry.month}>{entry.month} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況のID文字数の下限")} type="number" min="0" placeholder={t("ID文字数の下限")} value={usageFilters.minIdLength} onChange={(e)=>updateUsageFilters({minIdLength:e.target.value})} />
          <input aria-label={t("利用状況のID文字数の上限")} type="number" min="0" placeholder={t("ID文字数の上限")} value={usageFilters.maxIdLength} onChange={(e)=>updateUsageFilters({maxIdLength:e.target.value})} />
          <input aria-label={t("利用状況のLLM割合の下限")} type="number" min="0" max="100" placeholder={t("LLM割合の下限（%）")} value={usageFilters.minLlmShare} onChange={(e)=>updateUsageFilters({minLlmShare:e.target.value})} />
          <input aria-label={t("利用状況のLLM割合の上限")} type="number" min="0" max="100" placeholder={t("LLM割合の上限（%）")} value={usageFilters.maxLlmShare} onChange={(e)=>updateUsageFilters({maxLlmShare:e.target.value})} />
          <select aria-label={t("利用状況の詳細状態区分で絞り込み")} value={usageFilters.stateCategory} onChange={(e)=>updateUsageFilters({stateCategory:e.target.value})}>
            <option value="">{t("詳細状態区分すべて")}</option>
            {([["clean-llm-multiple",t("失敗なし・LLMあり・2回以上")],["clean-llm-single",t("失敗なし・LLMあり・1回")],["clean-demo-multiple",t("失敗なし・LLMなし・2回以上")],["clean-demo-single",t("失敗なし・LLMなし・1回")],["failed-llm-multiple",t("失敗あり・LLMあり・2回以上")],["failed-llm-single",t("失敗あり・LLMあり・1回")],["failed-demo-multiple",t("失敗あり・LLMなし・2回以上")],["failed-demo-single",t("失敗あり・LLMなし・1回")]] as const).map(([stateCategory,label])=>{const count=usage?.counts.stateCategories?.find((x)=>x.stateCategory===stateCategory)?.count;return <option key={stateCategory} value={stateCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外詳細状態区分で絞り込み")} value={usageFilters.excludeStateCategory} onChange={(e)=>updateUsageFilters({excludeStateCategory:e.target.value})}>
            <option value="">{t("除外詳細状態区分なし")}</option>
            {([["clean-llm-multiple",t("失敗なし・LLMあり・2回以上")],["clean-llm-single",t("失敗なし・LLMあり・1回")],["clean-demo-multiple",t("失敗なし・LLMなし・2回以上")],["clean-demo-single",t("失敗なし・LLMなし・1回")],["failed-llm-multiple",t("失敗あり・LLMあり・2回以上")],["failed-llm-single",t("失敗あり・LLMあり・1回")],["failed-demo-multiple",t("失敗あり・LLMなし・2回以上")],["failed-demo-single",t("失敗あり・LLMなし・1回")]] as const).map(([stateCategory,label])=>{const count=usage?.counts.stateCategories?.find((x)=>x.stateCategory===stateCategory)?.count;return <option key={stateCategory} value={stateCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行曜日で絞り込み")} value={usageFilters.lastRunWeekday} onChange={(e)=>updateUsageFilters({lastRunWeekday:e.target.value})}>
            <option value="">{t("最終実行曜日すべて")}</option>
            {([["0",t("日曜")],["1",t("月曜")],["2",t("火曜")],["3",t("水曜")],["4",t("木曜")],["5",t("金曜")],["6",t("土曜")]] as const).map(([weekday,label])=>{const count=usage?.counts.lastRunWeekdays?.find((x)=>String(x.weekday)===weekday)?.count;return <option key={weekday} value={weekday}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外最終実行曜日で絞り込み")} value={usageFilters.excludeLastRunWeekday} onChange={(e)=>updateUsageFilters({excludeLastRunWeekday:e.target.value})}>
            <option value="">{t("除外最終実行曜日なし")}</option>
            {([["0",t("日曜")],["1",t("月曜")],["2",t("火曜")],["3",t("水曜")],["4",t("木曜")],["5",t("金曜")],["6",t("土曜")]] as const).map(([weekday,label])=>{const count=usage?.counts.lastRunWeekdays?.find((x)=>String(x.weekday)===weekday)?.count;return <option key={weekday} value={weekday}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行日で絞り込み")} value={usageFilters.lastRunDay} onChange={(e)=>updateUsageFilters({lastRunDay:e.target.value})}>
            <option value="">{t("最終実行日すべて")}</option>
            {usageFilters.lastRunDay && !(usage?.counts.lastRunDays||[]).some((x)=>String(x.day)===usageFilters.lastRunDay) && <option value={usageFilters.lastRunDay}>{usageFilters.lastRunDay}</option>}
            {(usage?.counts.lastRunDays||[]).map((entry)=><option key={entry.day} value={entry.day}>{entry.day} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行日で絞り込み")} value={usageFilters.excludeLastRunDay} onChange={(e)=>updateUsageFilters({excludeLastRunDay:e.target.value})}>
            <option value="">{t("除外最終実行日なし")}</option>
            {usageFilters.excludeLastRunDay && !(usage?.counts.lastRunDays||[]).some((x)=>String(x.day)===usageFilters.excludeLastRunDay) && <option value={usageFilters.excludeLastRunDay}>{usageFilters.excludeLastRunDay}</option>}
            {(usage?.counts.lastRunDays||[]).map((entry)=><option key={entry.day} value={entry.day}>{entry.day} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況の合計文字数の下限")} type="number" min="0" placeholder={t("合計文字数の下限")} value={usageFilters.minTotalLength} onChange={(e)=>updateUsageFilters({minTotalLength:e.target.value})} />
          <input aria-label={t("利用状況の合計文字数の上限")} type="number" min="0" placeholder={t("合計文字数の上限")} value={usageFilters.maxTotalLength} onChange={(e)=>updateUsageFilters({maxTotalLength:e.target.value})} />
          <input aria-label={t("利用状況の最長項目文字数の下限")} type="number" min="0" placeholder={t("最長項目文字数の下限")} value={usageFilters.minLongestLength} onChange={(e)=>updateUsageFilters({minLongestLength:e.target.value})} />
          <input aria-label={t("利用状況の最長項目文字数の上限")} type="number" min="0" placeholder={t("最長項目文字数の上限")} value={usageFilters.maxLongestLength} onChange={(e)=>updateUsageFilters({maxLongestLength:e.target.value})} />
          <input aria-label={t("利用状況のLLM回数の下限")} type="number" min="0" placeholder={t("LLM回数の下限")} value={usageFilters.minLlmCount} onChange={(e)=>updateUsageFilters({minLlmCount:e.target.value})} />
          <input aria-label={t("利用状況のLLM回数の上限")} type="number" min="0" placeholder={t("LLM回数の上限")} value={usageFilters.maxLlmCount} onChange={(e)=>updateUsageFilters({maxLlmCount:e.target.value})} />
          <input aria-label={t("利用状況のデモ回数の下限")} type="number" min="0" placeholder={t("デモ回数の下限")} value={usageFilters.minDemoCount} onChange={(e)=>updateUsageFilters({minDemoCount:e.target.value})} />
          <input aria-label={t("利用状況のデモ回数の上限")} type="number" min="0" placeholder={t("デモ回数の上限")} value={usageFilters.maxDemoCount} onChange={(e)=>updateUsageFilters({maxDemoCount:e.target.value})} />
          <select aria-label={t("利用状況の詳細区分で絞り込み")} value={usageFilters.detailCategory} onChange={(e)=>updateUsageFilters({detailCategory:e.target.value})}>
            <option value="">{t("詳細区分すべて")}</option>
            {([["member-clean-llm-multiple",t("メンバー・失敗なし・LLMあり・2回以上")],["member-clean-llm-single",t("メンバー・失敗なし・LLMあり・1回")],["member-clean-demo-multiple",t("メンバー・失敗なし・LLMなし・2回以上")],["member-clean-demo-single",t("メンバー・失敗なし・LLMなし・1回")],["member-failed-llm-multiple",t("メンバー・失敗あり・LLMあり・2回以上")],["member-failed-llm-single",t("メンバー・失敗あり・LLMあり・1回")],["member-failed-demo-multiple",t("メンバー・失敗あり・LLMなし・2回以上")],["member-failed-demo-single",t("メンバー・失敗あり・LLMなし・1回")],["api-key-clean-llm-multiple",t("APIキー・失敗なし・LLMあり・2回以上")],["api-key-clean-llm-single",t("APIキー・失敗なし・LLMあり・1回")],["api-key-clean-demo-multiple",t("APIキー・失敗なし・LLMなし・2回以上")],["api-key-clean-demo-single",t("APIキー・失敗なし・LLMなし・1回")],["api-key-failed-llm-multiple",t("APIキー・失敗あり・LLMあり・2回以上")],["api-key-failed-llm-single",t("APIキー・失敗あり・LLMあり・1回")],["api-key-failed-demo-multiple",t("APIキー・失敗あり・LLMなし・2回以上")],["api-key-failed-demo-single",t("APIキー・失敗あり・LLMなし・1回")]] as const).map(([detailCategory,label])=>{const count=usage?.counts.detailCategories?.find((x)=>x.detailCategory===detailCategory)?.count;return <option key={detailCategory} value={detailCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外詳細区分で絞り込み")} value={usageFilters.excludeDetailCategory} onChange={(e)=>updateUsageFilters({excludeDetailCategory:e.target.value})}>
            <option value="">{t("除外詳細区分なし")}</option>
            {([["member-clean-llm-multiple",t("メンバー・失敗なし・LLMあり・2回以上")],["member-clean-llm-single",t("メンバー・失敗なし・LLMあり・1回")],["member-clean-demo-multiple",t("メンバー・失敗なし・LLMなし・2回以上")],["member-clean-demo-single",t("メンバー・失敗なし・LLMなし・1回")],["member-failed-llm-multiple",t("メンバー・失敗あり・LLMあり・2回以上")],["member-failed-llm-single",t("メンバー・失敗あり・LLMあり・1回")],["member-failed-demo-multiple",t("メンバー・失敗あり・LLMなし・2回以上")],["member-failed-demo-single",t("メンバー・失敗あり・LLMなし・1回")],["api-key-clean-llm-multiple",t("APIキー・失敗なし・LLMあり・2回以上")],["api-key-clean-llm-single",t("APIキー・失敗なし・LLMあり・1回")],["api-key-clean-demo-multiple",t("APIキー・失敗なし・LLMなし・2回以上")],["api-key-clean-demo-single",t("APIキー・失敗なし・LLMなし・1回")],["api-key-failed-llm-multiple",t("APIキー・失敗あり・LLMあり・2回以上")],["api-key-failed-llm-single",t("APIキー・失敗あり・LLMあり・1回")],["api-key-failed-demo-multiple",t("APIキー・失敗あり・LLMなし・2回以上")],["api-key-failed-demo-single",t("APIキー・失敗あり・LLMなし・1回")]] as const).map(([detailCategory,label])=>{const count=usage?.counts.detailCategories?.find((x)=>x.detailCategory===detailCategory)?.count;return <option key={detailCategory} value={detailCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行時で絞り込み")} value={usageFilters.lastRunHour} onChange={(e)=>updateUsageFilters({lastRunHour:e.target.value})}>
            <option value="">{t("最終実行時すべて")}</option>
            {usageFilters.lastRunHour && !(usage?.counts.lastRunHours||[]).some((x)=>String(x.hour)===usageFilters.lastRunHour) && <option value={usageFilters.lastRunHour}>{usageFilters.lastRunHour}</option>}
            {(usage?.counts.lastRunHours||[]).map((entry)=><option key={entry.hour} value={entry.hour}>{entry.hour} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行時で絞り込み")} value={usageFilters.excludeLastRunHour} onChange={(e)=>updateUsageFilters({excludeLastRunHour:e.target.value})}>
            <option value="">{t("除外最終実行時なし")}</option>
            {usageFilters.excludeLastRunHour && !(usage?.counts.lastRunHours||[]).some((x)=>String(x.hour)===usageFilters.excludeLastRunHour) && <option value={usageFilters.excludeLastRunHour}>{usageFilters.excludeLastRunHour}</option>}
            {(usage?.counts.lastRunHours||[]).map((entry)=><option key={entry.hour} value={entry.hour}>{entry.hour} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の最初の実行時で絞り込み")} value={usageFilters.firstRunHour} onChange={(e)=>updateUsageFilters({firstRunHour:e.target.value})}>
            <option value="">{t("最初の実行時すべて")}</option>
            {usageFilters.firstRunHour && !(usage?.counts.firstRunHours||[]).some((x)=>String(x.hour)===usageFilters.firstRunHour) && <option value={usageFilters.firstRunHour}>{usageFilters.firstRunHour}</option>}
            {(usage?.counts.firstRunHours||[]).map((entry)=><option key={entry.hour} value={entry.hour}>{entry.hour} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最初の実行時で絞り込み")} value={usageFilters.excludeFirstRunHour} onChange={(e)=>updateUsageFilters({excludeFirstRunHour:e.target.value})}>
            <option value="">{t("除外最初の実行時なし")}</option>
            {usageFilters.excludeFirstRunHour && !(usage?.counts.firstRunHours||[]).some((x)=>String(x.hour)===usageFilters.excludeFirstRunHour) && <option value={usageFilters.excludeFirstRunHour}>{usageFilters.excludeFirstRunHour}</option>}
            {(usage?.counts.firstRunHours||[]).map((entry)=><option key={entry.hour} value={entry.hour}>{entry.hour} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況の最短項目文字数の下限")} type="number" min="0" placeholder={t("最短項目文字数の下限")} value={usageFilters.minShortestLength} onChange={(e)=>updateUsageFilters({minShortestLength:e.target.value})} />
          <input aria-label={t("利用状況の最短項目文字数の上限")} type="number" min="0" placeholder={t("最短項目文字数の上限")} value={usageFilters.maxShortestLength} onChange={(e)=>updateUsageFilters({maxShortestLength:e.target.value})} />
          <select aria-label={t("利用状況の拡張区分で絞り込み")} value={usageFilters.extendedCategory} onChange={(e)=>updateUsageFilters({extendedCategory:e.target.value})}>
            <option value="">{t("拡張区分すべて")}</option>
            {([["member-clean-llm-multiple-spaced",t("メンバー・失敗なし・LLMあり・2回以上・空白あり")],["member-clean-llm-multiple-compact",t("メンバー・失敗なし・LLMあり・2回以上・空白なし")],["member-clean-llm-single-spaced",t("メンバー・失敗なし・LLMあり・1回・空白あり")],["member-clean-llm-single-compact",t("メンバー・失敗なし・LLMあり・1回・空白なし")],["member-clean-demo-multiple-spaced",t("メンバー・失敗なし・LLMなし・2回以上・空白あり")],["member-clean-demo-multiple-compact",t("メンバー・失敗なし・LLMなし・2回以上・空白なし")],["member-clean-demo-single-spaced",t("メンバー・失敗なし・LLMなし・1回・空白あり")],["member-clean-demo-single-compact",t("メンバー・失敗なし・LLMなし・1回・空白なし")],["member-failed-llm-multiple-spaced",t("メンバー・失敗あり・LLMあり・2回以上・空白あり")],["member-failed-llm-multiple-compact",t("メンバー・失敗あり・LLMあり・2回以上・空白なし")],["member-failed-llm-single-spaced",t("メンバー・失敗あり・LLMあり・1回・空白あり")],["member-failed-llm-single-compact",t("メンバー・失敗あり・LLMあり・1回・空白なし")],["member-failed-demo-multiple-spaced",t("メンバー・失敗あり・LLMなし・2回以上・空白あり")],["member-failed-demo-multiple-compact",t("メンバー・失敗あり・LLMなし・2回以上・空白なし")],["member-failed-demo-single-spaced",t("メンバー・失敗あり・LLMなし・1回・空白あり")],["member-failed-demo-single-compact",t("メンバー・失敗あり・LLMなし・1回・空白なし")],["api-key-clean-llm-multiple-spaced",t("APIキー・失敗なし・LLMあり・2回以上・空白あり")],["api-key-clean-llm-multiple-compact",t("APIキー・失敗なし・LLMあり・2回以上・空白なし")],["api-key-clean-llm-single-spaced",t("APIキー・失敗なし・LLMあり・1回・空白あり")],["api-key-clean-llm-single-compact",t("APIキー・失敗なし・LLMあり・1回・空白なし")],["api-key-clean-demo-multiple-spaced",t("APIキー・失敗なし・LLMなし・2回以上・空白あり")],["api-key-clean-demo-multiple-compact",t("APIキー・失敗なし・LLMなし・2回以上・空白なし")],["api-key-clean-demo-single-spaced",t("APIキー・失敗なし・LLMなし・1回・空白あり")],["api-key-clean-demo-single-compact",t("APIキー・失敗なし・LLMなし・1回・空白なし")],["api-key-failed-llm-multiple-spaced",t("APIキー・失敗あり・LLMあり・2回以上・空白あり")],["api-key-failed-llm-multiple-compact",t("APIキー・失敗あり・LLMあり・2回以上・空白なし")],["api-key-failed-llm-single-spaced",t("APIキー・失敗あり・LLMあり・1回・空白あり")],["api-key-failed-llm-single-compact",t("APIキー・失敗あり・LLMあり・1回・空白なし")],["api-key-failed-demo-multiple-spaced",t("APIキー・失敗あり・LLMなし・2回以上・空白あり")],["api-key-failed-demo-multiple-compact",t("APIキー・失敗あり・LLMなし・2回以上・空白なし")],["api-key-failed-demo-single-spaced",t("APIキー・失敗あり・LLMなし・1回・空白あり")],["api-key-failed-demo-single-compact",t("APIキー・失敗あり・LLMなし・1回・空白なし")],] as const).map(([extendedCategory,label])=>{const count=usage?.counts.extendedCategories?.find((x)=>x.extendedCategory===extendedCategory)?.count;return <option key={extendedCategory} value={extendedCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外拡張区分で絞り込み")} value={usageFilters.excludeExtendedCategory} onChange={(e)=>updateUsageFilters({excludeExtendedCategory:e.target.value})}>
            <option value="">{t("除外拡張区分なし")}</option>
            {([["member-clean-llm-multiple-spaced",t("メンバー・失敗なし・LLMあり・2回以上・空白あり")],["member-clean-llm-multiple-compact",t("メンバー・失敗なし・LLMあり・2回以上・空白なし")],["member-clean-llm-single-spaced",t("メンバー・失敗なし・LLMあり・1回・空白あり")],["member-clean-llm-single-compact",t("メンバー・失敗なし・LLMあり・1回・空白なし")],["member-clean-demo-multiple-spaced",t("メンバー・失敗なし・LLMなし・2回以上・空白あり")],["member-clean-demo-multiple-compact",t("メンバー・失敗なし・LLMなし・2回以上・空白なし")],["member-clean-demo-single-spaced",t("メンバー・失敗なし・LLMなし・1回・空白あり")],["member-clean-demo-single-compact",t("メンバー・失敗なし・LLMなし・1回・空白なし")],["member-failed-llm-multiple-spaced",t("メンバー・失敗あり・LLMあり・2回以上・空白あり")],["member-failed-llm-multiple-compact",t("メンバー・失敗あり・LLMあり・2回以上・空白なし")],["member-failed-llm-single-spaced",t("メンバー・失敗あり・LLMあり・1回・空白あり")],["member-failed-llm-single-compact",t("メンバー・失敗あり・LLMあり・1回・空白なし")],["member-failed-demo-multiple-spaced",t("メンバー・失敗あり・LLMなし・2回以上・空白あり")],["member-failed-demo-multiple-compact",t("メンバー・失敗あり・LLMなし・2回以上・空白なし")],["member-failed-demo-single-spaced",t("メンバー・失敗あり・LLMなし・1回・空白あり")],["member-failed-demo-single-compact",t("メンバー・失敗あり・LLMなし・1回・空白なし")],["api-key-clean-llm-multiple-spaced",t("APIキー・失敗なし・LLMあり・2回以上・空白あり")],["api-key-clean-llm-multiple-compact",t("APIキー・失敗なし・LLMあり・2回以上・空白なし")],["api-key-clean-llm-single-spaced",t("APIキー・失敗なし・LLMあり・1回・空白あり")],["api-key-clean-llm-single-compact",t("APIキー・失敗なし・LLMあり・1回・空白なし")],["api-key-clean-demo-multiple-spaced",t("APIキー・失敗なし・LLMなし・2回以上・空白あり")],["api-key-clean-demo-multiple-compact",t("APIキー・失敗なし・LLMなし・2回以上・空白なし")],["api-key-clean-demo-single-spaced",t("APIキー・失敗なし・LLMなし・1回・空白あり")],["api-key-clean-demo-single-compact",t("APIキー・失敗なし・LLMなし・1回・空白なし")],["api-key-failed-llm-multiple-spaced",t("APIキー・失敗あり・LLMあり・2回以上・空白あり")],["api-key-failed-llm-multiple-compact",t("APIキー・失敗あり・LLMあり・2回以上・空白なし")],["api-key-failed-llm-single-spaced",t("APIキー・失敗あり・LLMあり・1回・空白あり")],["api-key-failed-llm-single-compact",t("APIキー・失敗あり・LLMあり・1回・空白なし")],["api-key-failed-demo-multiple-spaced",t("APIキー・失敗あり・LLMなし・2回以上・空白あり")],["api-key-failed-demo-multiple-compact",t("APIキー・失敗あり・LLMなし・2回以上・空白なし")],["api-key-failed-demo-single-spaced",t("APIキー・失敗あり・LLMなし・1回・空白あり")],["api-key-failed-demo-single-compact",t("APIキー・失敗あり・LLMなし・1回・空白なし")],] as const).map(([extendedCategory,label])=>{const count=usage?.counts.extendedCategories?.find((x)=>x.extendedCategory===extendedCategory)?.count;return <option key={extendedCategory} value={extendedCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行分で絞り込み")} value={usageFilters.lastRunMinute} onChange={(e)=>updateUsageFilters({lastRunMinute:e.target.value})}>
            <option value="">{t("最終実行分すべて")}</option>
            {usageFilters.lastRunMinute && !(usage?.counts.lastRunMinutes||[]).some((x)=>String(x.minute)===usageFilters.lastRunMinute) && <option value={usageFilters.lastRunMinute}>{usageFilters.lastRunMinute}</option>}
            {(usage?.counts.lastRunMinutes||[]).map((entry)=><option key={entry.minute} value={entry.minute}>{entry.minute} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行分で絞り込み")} value={usageFilters.excludeLastRunMinute} onChange={(e)=>updateUsageFilters({excludeLastRunMinute:e.target.value})}>
            <option value="">{t("除外最終実行分なし")}</option>
            {usageFilters.excludeLastRunMinute && !(usage?.counts.lastRunMinutes||[]).some((x)=>String(x.minute)===usageFilters.excludeLastRunMinute) && <option value={usageFilters.excludeLastRunMinute}>{usageFilters.excludeLastRunMinute}</option>}
            {(usage?.counts.lastRunMinutes||[]).map((entry)=><option key={entry.minute} value={entry.minute}>{entry.minute} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の最初の実行分で絞り込み")} value={usageFilters.firstRunMinute} onChange={(e)=>updateUsageFilters({firstRunMinute:e.target.value})}>
            <option value="">{t("最初の実行分すべて")}</option>
            {usageFilters.firstRunMinute && !(usage?.counts.firstRunMinutes||[]).some((x)=>String(x.minute)===usageFilters.firstRunMinute) && <option value={usageFilters.firstRunMinute}>{usageFilters.firstRunMinute}</option>}
            {(usage?.counts.firstRunMinutes||[]).map((entry)=><option key={entry.minute} value={entry.minute}>{entry.minute} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最初の実行分で絞り込み")} value={usageFilters.excludeFirstRunMinute} onChange={(e)=>updateUsageFilters({excludeFirstRunMinute:e.target.value})}>
            <option value="">{t("除外最初の実行分なし")}</option>
            {usageFilters.excludeFirstRunMinute && !(usage?.counts.firstRunMinutes||[]).some((x)=>String(x.minute)===usageFilters.excludeFirstRunMinute) && <option value={usageFilters.excludeFirstRunMinute}>{usageFilters.excludeFirstRunMinute}</option>}
            {(usage?.counts.firstRunMinutes||[]).map((entry)=><option key={entry.minute} value={entry.minute}>{entry.minute} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況の文字数差の下限")} type="number" min="0" placeholder={t("文字数差の下限")} value={usageFilters.minLengthSpread} onChange={(e)=>updateUsageFilters({minLengthSpread:e.target.value})} />
          <input aria-label={t("利用状況の文字数差の上限")} type="number" min="0" placeholder={t("文字数差の上限")} value={usageFilters.maxLengthSpread} onChange={(e)=>updateUsageFilters({maxLengthSpread:e.target.value})} />
          <select aria-label={t("利用状況の全区分で絞り込み")} value={usageFilters.fullCategory} onChange={(e)=>updateUsageFilters({fullCategory:e.target.value})}>
            <option value="">{t("全区分すべて")}</option>
            {([["member-clean-llm-multiple-spaced-detail-recorded",t("メンバー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-clean-llm-multiple-spaced-detail-missing",t("メンバー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-clean-llm-multiple-compact-detail-recorded",t("メンバー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-clean-llm-multiple-compact-detail-missing",t("メンバー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-clean-llm-single-spaced-detail-recorded",t("メンバー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["member-clean-llm-single-spaced-detail-missing",t("メンバー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["member-clean-llm-single-compact-detail-recorded",t("メンバー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["member-clean-llm-single-compact-detail-missing",t("メンバー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["member-clean-demo-multiple-spaced-detail-recorded",t("メンバー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-clean-demo-multiple-spaced-detail-missing",t("メンバー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-clean-demo-multiple-compact-detail-recorded",t("メンバー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-clean-demo-multiple-compact-detail-missing",t("メンバー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-clean-demo-single-spaced-detail-recorded",t("メンバー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["member-clean-demo-single-spaced-detail-missing",t("メンバー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["member-clean-demo-single-compact-detail-recorded",t("メンバー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["member-clean-demo-single-compact-detail-missing",t("メンバー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["member-failed-llm-multiple-spaced-detail-recorded",t("メンバー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-failed-llm-multiple-spaced-detail-missing",t("メンバー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-failed-llm-multiple-compact-detail-recorded",t("メンバー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-failed-llm-multiple-compact-detail-missing",t("メンバー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-failed-llm-single-spaced-detail-recorded",t("メンバー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["member-failed-llm-single-spaced-detail-missing",t("メンバー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["member-failed-llm-single-compact-detail-recorded",t("メンバー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["member-failed-llm-single-compact-detail-missing",t("メンバー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["member-failed-demo-multiple-spaced-detail-recorded",t("メンバー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-failed-demo-multiple-spaced-detail-missing",t("メンバー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-failed-demo-multiple-compact-detail-recorded",t("メンバー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-failed-demo-multiple-compact-detail-missing",t("メンバー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-failed-demo-single-spaced-detail-recorded",t("メンバー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["member-failed-demo-single-spaced-detail-missing",t("メンバー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["member-failed-demo-single-compact-detail-recorded",t("メンバー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["member-failed-demo-single-compact-detail-missing",t("メンバー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-llm-multiple-spaced-detail-recorded",t("APIキー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-llm-multiple-spaced-detail-missing",t("APIキー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-llm-multiple-compact-detail-recorded",t("APIキー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-llm-multiple-compact-detail-missing",t("APIキー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-llm-single-spaced-detail-recorded",t("APIキー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-llm-single-spaced-detail-missing",t("APIキー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-llm-single-compact-detail-recorded",t("APIキー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-llm-single-compact-detail-missing",t("APIキー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-demo-multiple-spaced-detail-recorded",t("APIキー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-demo-multiple-spaced-detail-missing",t("APIキー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-demo-multiple-compact-detail-recorded",t("APIキー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-demo-multiple-compact-detail-missing",t("APIキー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-demo-single-spaced-detail-recorded",t("APIキー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-demo-single-spaced-detail-missing",t("APIキー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-demo-single-compact-detail-recorded",t("APIキー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-demo-single-compact-detail-missing",t("APIキー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-llm-multiple-spaced-detail-recorded",t("APIキー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-llm-multiple-spaced-detail-missing",t("APIキー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-llm-multiple-compact-detail-recorded",t("APIキー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-llm-multiple-compact-detail-missing",t("APIキー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-llm-single-spaced-detail-recorded",t("APIキー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-llm-single-spaced-detail-missing",t("APIキー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-llm-single-compact-detail-recorded",t("APIキー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-llm-single-compact-detail-missing",t("APIキー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-demo-multiple-spaced-detail-recorded",t("APIキー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-demo-multiple-spaced-detail-missing",t("APIキー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-demo-multiple-compact-detail-recorded",t("APIキー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-demo-multiple-compact-detail-missing",t("APIキー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-demo-single-spaced-detail-recorded",t("APIキー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-demo-single-spaced-detail-missing",t("APIキー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-demo-single-compact-detail-recorded",t("APIキー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-demo-single-compact-detail-missing",t("APIキー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],] as const).map(([fullCategory,label])=>{const count=usage?.counts.fullCategories?.find((x)=>x.fullCategory===fullCategory)?.count;return <option key={fullCategory} value={fullCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の除外全区分で絞り込み")} value={usageFilters.excludeFullCategory} onChange={(e)=>updateUsageFilters({excludeFullCategory:e.target.value})}>
            <option value="">{t("除外全区分なし")}</option>
            {([["member-clean-llm-multiple-spaced-detail-recorded",t("メンバー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-clean-llm-multiple-spaced-detail-missing",t("メンバー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-clean-llm-multiple-compact-detail-recorded",t("メンバー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-clean-llm-multiple-compact-detail-missing",t("メンバー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-clean-llm-single-spaced-detail-recorded",t("メンバー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["member-clean-llm-single-spaced-detail-missing",t("メンバー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["member-clean-llm-single-compact-detail-recorded",t("メンバー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["member-clean-llm-single-compact-detail-missing",t("メンバー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["member-clean-demo-multiple-spaced-detail-recorded",t("メンバー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-clean-demo-multiple-spaced-detail-missing",t("メンバー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-clean-demo-multiple-compact-detail-recorded",t("メンバー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-clean-demo-multiple-compact-detail-missing",t("メンバー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-clean-demo-single-spaced-detail-recorded",t("メンバー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["member-clean-demo-single-spaced-detail-missing",t("メンバー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["member-clean-demo-single-compact-detail-recorded",t("メンバー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["member-clean-demo-single-compact-detail-missing",t("メンバー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["member-failed-llm-multiple-spaced-detail-recorded",t("メンバー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-failed-llm-multiple-spaced-detail-missing",t("メンバー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-failed-llm-multiple-compact-detail-recorded",t("メンバー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-failed-llm-multiple-compact-detail-missing",t("メンバー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-failed-llm-single-spaced-detail-recorded",t("メンバー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["member-failed-llm-single-spaced-detail-missing",t("メンバー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["member-failed-llm-single-compact-detail-recorded",t("メンバー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["member-failed-llm-single-compact-detail-missing",t("メンバー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["member-failed-demo-multiple-spaced-detail-recorded",t("メンバー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["member-failed-demo-multiple-spaced-detail-missing",t("メンバー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["member-failed-demo-multiple-compact-detail-recorded",t("メンバー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["member-failed-demo-multiple-compact-detail-missing",t("メンバー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["member-failed-demo-single-spaced-detail-recorded",t("メンバー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["member-failed-demo-single-spaced-detail-missing",t("メンバー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["member-failed-demo-single-compact-detail-recorded",t("メンバー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["member-failed-demo-single-compact-detail-missing",t("メンバー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-llm-multiple-spaced-detail-recorded",t("APIキー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-llm-multiple-spaced-detail-missing",t("APIキー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-llm-multiple-compact-detail-recorded",t("APIキー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-llm-multiple-compact-detail-missing",t("APIキー・失敗なし・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-llm-single-spaced-detail-recorded",t("APIキー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-llm-single-spaced-detail-missing",t("APIキー・失敗なし・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-llm-single-compact-detail-recorded",t("APIキー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-llm-single-compact-detail-missing",t("APIキー・失敗なし・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-demo-multiple-spaced-detail-recorded",t("APIキー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-demo-multiple-spaced-detail-missing",t("APIキー・失敗なし・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-demo-multiple-compact-detail-recorded",t("APIキー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-demo-multiple-compact-detail-missing",t("APIキー・失敗なし・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-clean-demo-single-spaced-detail-recorded",t("APIキー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-clean-demo-single-spaced-detail-missing",t("APIキー・失敗なし・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-clean-demo-single-compact-detail-recorded",t("APIキー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-clean-demo-single-compact-detail-missing",t("APIキー・失敗なし・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-llm-multiple-spaced-detail-recorded",t("APIキー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-llm-multiple-spaced-detail-missing",t("APIキー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-llm-multiple-compact-detail-recorded",t("APIキー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-llm-multiple-compact-detail-missing",t("APIキー・失敗あり・LLMあり・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-llm-single-spaced-detail-recorded",t("APIキー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-llm-single-spaced-detail-missing",t("APIキー・失敗あり・LLMあり・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-llm-single-compact-detail-recorded",t("APIキー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-llm-single-compact-detail-missing",t("APIキー・失敗あり・LLMあり・1回・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-demo-multiple-spaced-detail-recorded",t("APIキー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-demo-multiple-spaced-detail-missing",t("APIキー・失敗あり・LLMなし・2回以上・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-demo-multiple-compact-detail-recorded",t("APIキー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-demo-multiple-compact-detail-missing",t("APIキー・失敗あり・LLMなし・2回以上・空白なし・ロール／接頭辞の記録なし")],["api-key-failed-demo-single-spaced-detail-recorded",t("APIキー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録あり")],["api-key-failed-demo-single-spaced-detail-missing",t("APIキー・失敗あり・LLMなし・1回・空白あり・ロール／接頭辞の記録なし")],["api-key-failed-demo-single-compact-detail-recorded",t("APIキー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録あり")],["api-key-failed-demo-single-compact-detail-missing",t("APIキー・失敗あり・LLMなし・1回・空白なし・ロール／接頭辞の記録なし")],] as const).map(([fullCategory,label])=>{const count=usage?.counts.fullCategories?.find((x)=>x.fullCategory===fullCategory)?.count;return <option key={fullCategory} value={fullCategory}>{count===undefined?label:`${label} (${count})`}</option>;})}
          </select>
          <select aria-label={t("利用状況の最終実行秒で絞り込み")} value={usageFilters.lastRunSecond} onChange={(e)=>updateUsageFilters({lastRunSecond:e.target.value})}>
            <option value="">{t("最終実行秒すべて")}</option>
            {usageFilters.lastRunSecond && !(usage?.counts.lastRunSeconds||[]).some((x)=>String(x.second)===usageFilters.lastRunSecond) && <option value={usageFilters.lastRunSecond}>{usageFilters.lastRunSecond}</option>}
            {(usage?.counts.lastRunSeconds||[]).map((entry)=><option key={entry.second} value={entry.second}>{entry.second} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最終実行秒で絞り込み")} value={usageFilters.excludeLastRunSecond} onChange={(e)=>updateUsageFilters({excludeLastRunSecond:e.target.value})}>
            <option value="">{t("除外最終実行秒なし")}</option>
            {usageFilters.excludeLastRunSecond && !(usage?.counts.lastRunSeconds||[]).some((x)=>String(x.second)===usageFilters.excludeLastRunSecond) && <option value={usageFilters.excludeLastRunSecond}>{usageFilters.excludeLastRunSecond}</option>}
            {(usage?.counts.lastRunSeconds||[]).map((entry)=><option key={entry.second} value={entry.second}>{entry.second} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の最初の実行秒で絞り込み")} value={usageFilters.firstRunSecond} onChange={(e)=>updateUsageFilters({firstRunSecond:e.target.value})}>
            <option value="">{t("最初の実行秒すべて")}</option>
            {usageFilters.firstRunSecond && !(usage?.counts.firstRunSeconds||[]).some((x)=>String(x.second)===usageFilters.firstRunSecond) && <option value={usageFilters.firstRunSecond}>{usageFilters.firstRunSecond}</option>}
            {(usage?.counts.firstRunSeconds||[]).map((entry)=><option key={entry.second} value={entry.second}>{entry.second} ({entry.count})</option>)}
          </select>
          <select aria-label={t("利用状況の除外最初の実行秒で絞り込み")} value={usageFilters.excludeFirstRunSecond} onChange={(e)=>updateUsageFilters({excludeFirstRunSecond:e.target.value})}>
            <option value="">{t("除外最初の実行秒なし")}</option>
            {usageFilters.excludeFirstRunSecond && !(usage?.counts.firstRunSeconds||[]).some((x)=>String(x.second)===usageFilters.excludeFirstRunSecond) && <option value={usageFilters.excludeFirstRunSecond}>{usageFilters.excludeFirstRunSecond}</option>}
            {(usage?.counts.firstRunSeconds||[]).map((entry)=><option key={entry.second} value={entry.second}>{entry.second} ({entry.count})</option>)}
          </select>
          <input aria-label={t("利用状況の中央値項目文字数の下限")} type="number" min="0" placeholder={t("中央値項目文字数の下限")} value={usageFilters.minMedianLength} onChange={(e)=>updateUsageFilters({minMedianLength:e.target.value})} />
          <input aria-label={t("利用状況の中央値項目文字数の上限")} type="number" min="0" placeholder={t("中央値項目文字数の上限")} value={usageFilters.maxMedianLength} onChange={(e)=>updateUsageFilters({maxMedianLength:e.target.value})} />
          <input aria-label={t("利用状況の名前の単語数の下限")} type="number" min="0" placeholder={t("名前の単語数の下限")} value={usageFilters.minNameWords} onChange={(e)=>updateUsageFilters({minNameWords:e.target.value})} />
          <input aria-label={t("利用状況の名前の単語数の上限")} type="number" min="0" placeholder={t("名前の単語数の上限")} value={usageFilters.maxNameWords} onChange={(e)=>updateUsageFilters({maxNameWords:e.target.value})} />
          <select
            aria-label={t("利用状況の並び順")}
            value={usageFilters.sort}
            onChange={(event) =>
              updateUsageFilters({ sort: event.target.value })
            }
          >
            <option value="relevance">{t("関連度の高い順")}</option>
            <option value="total-desc">{t("回数の多い順")}</option>
            <option value="total-asc">{t("回数の少ない順")}</option>
            <option value="name-asc">{t("名前の昇順")}</option>
            <option value="name-desc">{t("名前の降順")}</option>
            <option value="success-rate-desc">{t("成功率の高い順")}</option>
            <option value="success-rate-asc">{t("成功率の低い順")}</option>
            <option value="duration-desc">{t("平均所要時間の長い順")}</option>
            <option value="duration-asc">{t("平均所要時間の短い順")}</option>
            <option value="last-run-desc">{t("最終実行の新しい順")}</option>
            <option value="last-run-asc">{t("最終実行の古い順")}</option>
            <option value="failed-desc">{t("失敗の多い順")}</option>
            <option value="failed-asc">{t("失敗の少ない順")}</option>
            <option value="success-desc">{t("成功の多い順")}</option>
            <option value="success-asc">{t("成功の少ない順")}</option>
            <option value="llm-desc">{t("LLM実行の多い順")}</option>
            <option value="llm-asc">{t("LLM実行の少ない順")}</option>
            <option value="demo-desc">{t("デモ実行の多い順")}</option>
            <option value="demo-asc">{t("デモ実行の少ない順")}</option>
            <option value="outcome">{t("全成功・混在・全失敗の順")}</option>
            <option value="outcome-desc">{t("全失敗・混在・全成功の順")}</option>
            <option value="name-length-asc">{t("名前の短い順")}</option>
            <option value="name-length-desc">{t("名前の長い順")}</option>
            <option value="llm-share-desc">{t("LLM割合の高い順")}</option>
            <option value="llm-share-asc">{t("LLM割合の低い順")}</option>
            <option value="category">{t("複合区分順")}</option>
            <option value="category-desc">{t("複合区分逆順")}</option>
            <option value="last-run-month-asc">{t("最終実行年月の古い順")}</option>
            <option value="last-run-month-desc">{t("最終実行年月の新しい順")}</option>
            <option value="id-length-asc">{t("IDの短い順")}</option>
            <option value="id-length-desc">{t("IDの長い順")}</option>
            <option value="state-category">{t("状態区分順")}</option>
            <option value="state-category-desc">{t("状態区分逆順")}</option>
            <option value="last-run-weekday-asc">{t("最終実行曜日の早い順")}</option>
            <option value="last-run-weekday-desc">{t("最終実行曜日の遅い順")}</option>
            <option value="last-run-day-asc">{t("最終実行日の早い順")}</option>
            <option value="last-run-day-desc">{t("最終実行日の遅い順")}</option>
            <option value="total-length-asc">{t("合計の短い順")}</option>
            <option value="total-length-desc">{t("合計の長い順")}</option>
            <option value="longest-length-asc">{t("最長項目の短い順")}</option>
            <option value="longest-length-desc">{t("最長項目の長い順")}</option>
            <option value="detail-category">{t("詳細区分順")}</option>
            <option value="detail-category-desc">{t("詳細区分逆順")}</option>
            <option value="last-run-hour-asc">{t("最終実行時の早い順")}</option>
            <option value="last-run-hour-desc">{t("最終実行時の遅い順")}</option>
            <option value="first-run-hour-asc">{t("最初の実行時の早い順")}</option>
            <option value="first-run-hour-desc">{t("最初の実行時の遅い順")}</option>
            <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
            <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
            <option value="extended-category">{t("拡張区分順")}</option>
            <option value="extended-category-desc">{t("拡張区分逆順")}</option>
            <option value="last-run-minute-asc">{t("最終実行分の早い順")}</option>
            <option value="last-run-minute-desc">{t("最終実行分の遅い順")}</option>
            <option value="first-run-minute-asc">{t("最初の実行分の早い順")}</option>
            <option value="first-run-minute-desc">{t("最初の実行分の遅い順")}</option>
            <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
            <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
            <option value="full-category">{t("全区分順")}</option>
            <option value="full-category-desc">{t("全区分逆順")}</option>
            <option value="last-run-second-asc">{t("最終実行秒の早い順")}</option>
            <option value="last-run-second-desc">{t("最終実行秒の遅い順")}</option>
            <option value="first-run-second-asc">{t("最初の実行秒の早い順")}</option>
            <option value="first-run-second-desc">{t("最初の実行秒の遅い順")}</option>
            <option value="median-length-asc">{t("中央値項目の短い順")}</option>
            <option value="median-length-desc">{t("中央値項目の長い順")}</option>
            <option value="name-words-asc">{t("名前の単語数の少ない順")}</option>
            <option value="name-words-desc">{t("名前の単語数の多い順")}</option>
          </select>
          <select
            aria-label={t("利用状況の期間プリセット")}
            value=""
            onChange={(event) => {
              if (!event.target.value) return;
              updateUsageFilters(
                usageListPeriodRange(event.target.value as UsageListPeriod),
              );
            }}
          >
            <option value="">{t("集計期間プリセット")}</option>
            <option value="today">{t("今日")}</option>
            <option value="past7">{t("過去7日")}</option>
            <option value="past30">{t("過去30日")}</option>
            <option value="all">{t("期間すべて")}</option>
          </select>
          <input
            aria-label={t("集計開始日時")}
            type="datetime-local"
            value={usageFilters.from}
            onChange={(event) =>
              updateUsageFilters({ from: event.target.value })
            }
          />
          <input
            aria-label={t("集計終了日時")}
            type="datetime-local"
            value={usageFilters.to}
            onChange={(event) =>
              updateUsageFilters({ to: event.target.value })
            }
          />
          <button
            type="button"
            className="secondary"
            onClick={() => void refreshUsage()}
          >
            {t("利用状況を表示")}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={activeUsageListFilterCount(usageFilters) === 0}
            onClick={() => setUsageFilters(emptyUsageListFilters)}
          >
            {t("条件をクリア")}
            {activeUsageListFilterCount(usageFilters) > 0
              ? ` (${activeUsageListFilterCount(usageFilters)})`
              : ""}
          </button>
        </div>
        {usageListFilterError(usageFilters) && (
          <p className="empty-state" role="alert">
            {usageListFilterError(usageFilters) === "actorKind"
              ? t("実行者と除外実行者は別の種別にしてください。")
              : usageListFilterError(usageFilters) === "total"
                ? t("回数の下限は上限以下にしてください。")
                : usageListFilterError(usageFilters) === "state-category"
                  ? t("状態区分と他の条件が矛盾しています。")
                : usageListFilterError(usageFilters) === "conflict"
                  ? t("条件と除外条件は別の値にしてください。")
                  : usageListFilterError(usageFilters) === "range"
                    ? t("範囲の下限は上限以下にしてください。")
                    : t("開始日は終了日以前にしてください。")}
          </p>
        )}
        {usageStatus && <p className="marketplace-status" role="status">{usageStatus}</p>}
        {usage && (
          <div className="saved-grid">
            <article className="trigger-card">
              <b>{t("全体")}</b>
              <span>
                {t(
                  t("{total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）"),
                  {
                    total: usage.totals.total,
                    success: usage.totals.success,
                    failed: usage.totals.failed,
                    rate: Math.round(usage.totals.successRate * 100),
                    average: usage.totals.averageDurationMs,
                  },
                )}
              </span>
            </article>
            {usage.members.slice(0, usageVisible).map((member) => (
              <article key={member.userId} className="trigger-card">
                <b>
                  {member.name}
                  {member.role ? `（${member.role}）` : ""}
                </b>
                <span>
                  {t(
                    t("メンバー · {total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）"),
                    {
                      total: member.total,
                      success: member.success,
                      failed: member.failed,
                      rate: Math.round(member.successRate * 100),
                      average: member.averageDurationMs,
                    },
                  )}
                </span>
              </article>
            ))}
            {usage.apiKeys
              .slice(0, Math.max(0, usageVisible - usage.members.length))
              .map((key) => (
              <article key={key.apiKeyId} className="trigger-card">
                <b>
                  {key.name}
                  {key.prefix ? `（${key.prefix}…）` : ""}
                </b>
                <span>
                  {t(
                    t("API キー · {total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）"),
                    {
                      total: key.total,
                      success: key.success,
                      failed: key.failed,
                      rate: Math.round(key.successRate * 100),
                      average: key.averageDurationMs,
                    },
                  )}
                </span>
              </article>
            ))}
            {usage.unattributed.total > 0 && (
              <article className="trigger-card">
                <b>{t("帰属なし")}</b>
                <span>
                  {t("{total} 回（{breakdown}）", {
                    total: usage.unattributed.total,
                    breakdown: usage.unattributed.byKind
                      .map((entry) => `${entry.kind} ${entry.total}`)
                      .join(" · "),
                  })}
                </span>
              </article>
            )}
          </div>
        )}
        {usageLoaded &&
        !usageLoadFailed &&
        usage &&
        usage.members.length + usage.apiKeys.length === 0 &&
        usage.unattributed.total === 0 ? (
          <p className="empty-state">
            {activeUsageListFilterCount(usageFilters) > 0
              ? t("条件に合う利用状況はありません。")
              : t("利用状況はまだありません。")}
          </p>
        ) : null}
        {usage &&
          usageVisible <
            usage.counts.members.total + usage.counts.apiKeys.total && (
            <button
              type="button"
              className="secondary"
              disabled={usageLoadingMore}
              onClick={() => void showMoreUsage()}
            >
              {t("さらに表示")}
            </button>
          )}
      </section>
    </>
  );
}
