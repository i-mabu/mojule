// 🖥️ レシピ編集画面の状態と操作
// Module Registry からモジュールを組み合わせてレシピを作り、
// 同期実行・バックグラウンド実行・保存・履歴参照を行う画面の本体。
// 表示は app-sections 配下のパネルが担い、ここでは状態・取得・操作だけを持つ。

import {
  FormEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  initialLocale,
  localeStorageKey,
  translate,
} from "./i18n";
import type { Locale } from "./i18n";
import {
  applyTheme,
  initialTheme,
  themeStorageKey,
} from "./theme";
import type { Theme } from "./theme";
import {
  applyDensity,
  densityStorageKey,
  initialDensity,
  nextDensity,
} from "./density";
import type { Density } from "./density";
import { shortcutAction } from "./shortcuts";
import {
  createEditorHistory,
  recordEditorHistory,
  redoEditorHistory,
  undoEditorHistory,
} from "./editor-history";
import type { EditorHistory } from "./editor-history";
import {
  clearDraft,
  draftAutosaveDelayMs,
  loadDraft,
  sameDraftState,
  saveDraft,
} from "./draft";
import {
  checkServerConnection,
  initialConnectionState,
  nextConnectionState,
  recoveredNoticeMs,
} from "./connection";
import type {
  ConnectionEvent,
  ConnectionState,
} from "./connection";
import { isStandaloneDisplay } from "./pwa";
import type { BeforeInstallPromptEvent } from "./pwa";
import {
  currentNotificationPermission,
  initialNotificationEnabled,
  notificationStorageKey,
  requestNotificationPermission,
  shouldNotifyRun,
  showRunNotification,
} from "./notifications";
import type {
  BrowserNotificationPermission,
  RunNotificationOutcome,
} from "./notifications";
import {
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryPageSize,
  runHistoryParams,
} from "./run-history";
import type { RunHistoryFilters } from "./run-history";
import {
  auditLogFilterError,
  auditLogPageSize,
  auditLogParams,
  emptyAuditLogFilters,
} from "./audit-log";
import type { AuditLogFilters } from "./audit-log";
import {
  emptyRecipeListFilters,
  hasRecipeListFilters,
  recipeListPageSize,
  recipeListParams,
} from "./recipe-list";
import type { RecipeListFilters } from "./recipe-list";
import {
  emptyMarketplaceListFilters,
  emptyModuleListFilters,
  marketplaceListParams,
  moduleListParams,
} from "./module-list";
import type {
  MarketplaceListFilters,
  ModuleListFilters,
} from "./module-list";
import {
  emptyMemberListFilters,
  memberListFilterError,
  memberListPageSize,
  memberListParams,
} from "./member-list";
import type { MemberListFilters } from "./member-list";
import {
  apiKeyListFilterError,
  apiKeyListPageSize,
  apiKeyListParams,
  emptyApiKeyListFilters,
} from "./api-key-list";
import type { ApiKeyListFilters } from "./api-key-list";
import {
  emptyInvitationListFilters,
  invitationListFilterError,
  invitationListPageSize,
  invitationListParams,
} from "./invitation-list";
import type { InvitationListFilters } from "./invitation-list";
import {
  emptyJobListFilters,
  jobListFilterError,
  jobListPageSize,
  jobListParams,
} from "./job-list";
import type { JobListFilters } from "./job-list";
import {
  emptyScheduleListFilters,
  scheduleListFilterError,
  scheduleListPageSize,
  scheduleListParams,
} from "./schedule-list";
import type { ScheduleListFilters } from "./schedule-list";
import {
  emptyWebhookListFilters,
  webhookListFilterError,
  webhookListPageSize,
  webhookListParams,
} from "./webhook-list";
import type { WebhookListFilters } from "./webhook-list";
import {
  emptyUsageListFilters,
  usageListFilterError,
  usageListPageSize,
  usageListParams,
} from "./usage-list";
import type { UsageListFilters } from "./usage-list";
import {
  emptyVersionListFilters,
  versionListFilterError,
  versionListPageSize,
  versionListParams,
} from "./version-list";
import type { VersionListFilters } from "./version-list";
import {
  defaultNodes,
  fallbackCatalog,
  useDebouncedValue,
} from "./app-model";
import type {
  ApiKeyScope,
  ApiKeyView,
  AuditEntry,
  CatalogModule,
  DraftStatus,
  JobRetention,
  JobView,
  MarketplaceListCounts,
  MarketplaceStatus,
  ModuleListCounts,
  RecipeEditorState,
  RecipeListCounts,
  RecipeNode,
  RecipeSchedule,
  RecipeStats,
  RecipeVersion,
  RunHistoryCounts,
  RunResult,
  RunRetention,
  RunSummary,
  SavedRecipe,
  SessionView,
  TotpStatus,
  UsageSummary,
  WebhookTrigger,
  WorkspaceInvitation,
  WorkspaceMember,
} from "./app-model";

// 📌 画面全体の状態と操作をまとめて返す。パネル側は AppView 型で受け取る。
export function useAppView() {
  // 🌐 表示言語。既定は従来どおり日本語で、選択はこのブラウザにだけ
  // 保存する。API へは渡さず、画面側だけで完結させる。
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const t = (text: string, params?: Record<string, string | number>) =>
    translate(locale, text, params);
  const dateLocale = locale === "ja" ? "ja-JP" : "en-US";
  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      window.localStorage.setItem(localeStorageKey, locale);
    } catch {
      // 💾 保存できない環境でも表示の切替自体は効かせる。
    }
  }, [locale]);
  // 🎨 テーマ。既定は従来どおりライトで、選択はこのブラウザにだけ
  // 保存する。API へは渡さず、画面側だけで完結させる。
  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => {
    applyTheme(theme);
    try {
      window.localStorage.setItem(themeStorageKey, theme);
    } catch {
      // 💾 保存できない環境でも表示の切替自体は効かせる。
    }
  }, [theme]);
  // 📏 表示密度。既定は従来どおり標準で、選択はこのブラウザにだけ
  // 保存する。API へは渡さず、画面側だけで完結させる。
  const [density, setDensity] = useState<Density>(initialDensity);
  useEffect(() => {
    applyDensity(density);
    try {
      window.localStorage.setItem(densityStorageKey, density);
    } catch {
      // 💾 保存できない環境でも表示の切替自体は効かせる。
    }
  }, [density]);
  // 🔔 実行完了のブラウザ通知。既定は無効で、許可した人だけに
  // 画面を離れている間の完了・失敗・キャンセルを知らせる。
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    () =>
      initialNotificationEnabled() &&
      currentNotificationPermission() === "granted",
  );
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(currentNotificationPermission);
  const notificationsEnabledRef = useRef(notificationsEnabled);
  const localeRef = useRef(locale);
  useEffect(() => {
    notificationsEnabledRef.current = notificationsEnabled;
    try {
      window.localStorage.setItem(
        notificationStorageKey,
        String(notificationsEnabled),
      );
    } catch {
      // 💾 保存できない環境でも今回の切替自体は効かせる。
    }
  }, [notificationsEnabled]);
  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);
  async function toggleNotifications() {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);
    setNotificationsEnabled(permission === "granted");
  }
  function notifyRun(outcome: RunNotificationOutcome, id?: string) {
    if (
      !shouldNotifyRun({
        enabled: notificationsEnabledRef.current,
        permission: currentNotificationPermission(),
        visibilityState: document.visibilityState,
        hasFocus: document.hasFocus(),
      })
    )
      return;
    const body =
      outcome === "completed"
        ? translate(localeRef.current, "レシピの実行が完了しました")
        : outcome === "failed"
          ? translate(localeRef.current, "レシピの実行が失敗しました")
          : translate(localeRef.current, "レシピの実行がキャンセルされました");
    void showRunNotification({
      title: "mojuleagent",
      body,
      tag: id ? `mojule-run-${id}` : "mojule-run",
    });
  }
  // 📌 同じジョブの終了を SSE とポーリングの両方で通知しない。
  const notifiedJobIdsRef = useRef(new Set<string>());
  function notifyJob(current: JobView) {
    if (
      current.status !== "completed" &&
      current.status !== "failed" &&
      current.status !== "cancelled"
    )
      return;
    if (notifiedJobIdsRef.current.has(current.id)) return;
    notifiedJobIdsRef.current.add(current.id);
    notifyRun(current.status, current.id);
  }
  // 📡 接続状態。切断中も編集と下書き保存は止めず、復帰は既存の
  // health 確認を通ってから知らせる。API 契約は変えない。
  const [connection, setConnection] = useState<ConnectionState>(() =>
    initialConnectionState(window.navigator.onLine),
  );
  const connectionRef = useRef(connection);
  const [connectionRefresh, setConnectionRefresh] = useState(0);
  // 📱 ホーム画面への追加。ブラウザが提案できる場合だけボタンを出し、
  // 既に追加済み（standalone 表示）なら出さない。
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    if (
      isStandaloneDisplay(
        undefined,
        (window.navigator as { standalone?: boolean }).standalone,
      )
    )
      return;
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);
  async function installToHomeScreen() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }
  function updateConnection(event: ConnectionEvent) {
    const next = nextConnectionState(connectionRef.current, event);
    connectionRef.current = next;
    setConnection(next);
    return next;
  }
  async function verifyConnection() {
    if (updateConnection("retry") !== "checking") return;
    const reachable = await checkServerConnection();
    if (updateConnection(reachable ? "health-ok" : "health-failed") ===
        "recovered") {
      // 🔄 復帰後は古い一覧を残さず、通常の取得経路で読み直す。
      setConnectionRefresh((current) => current + 1);
    }
  }
  useEffect(() => {
    const onOffline = () => updateConnection("browser-offline");
    const onOnline = () => void verifyConnection();
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
    // 📌 判定は ref の現在値を使うため、購読は一度だけでよい。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (connection !== "recovered") return;
    const timer = window.setTimeout(
      () => updateConnection("recovered-expired"),
      recoveredNoticeMs,
    );
    return () => window.clearTimeout(timer);
    // 📌 復帰通知だけを期限で消す。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection]);
  const [catalog, setCatalog] = useState<CatalogModule[]>(fallbackCatalog);
  // 🧩 モジュール一覧の絞り込み条件。判定はサーバー側で行い、
  // 「編集中だけ」は編集中レシピを知る画面側で重ねる。
  const [moduleFilters, setModuleFilters] = useState<ModuleListFilters>(
    emptyModuleListFilters,
  );
  const debouncedModuleFilters = useDebouncedValue(moduleFilters, 200);
  const [moduleCategories, setModuleCategories] = useState<
    { category: string; count: number }[]
  >([]);
  const [moduleVersions, setModuleVersions] = useState<
    { version: string; count: number }[]
  >([]);
  const [moduleCounts, setModuleCounts] =
    useState<ModuleListCounts | null>(null);
  const [moduleTotal, setModuleTotal] = useState(0);
  const [moduleTotalAll, setModuleTotalAll] = useState(0);
  const [marketplace, setMarketplace] =
    useState<CatalogModule[]>(fallbackCatalog);
  const [marketFilters, setMarketFilters] =
    useState<MarketplaceListFilters>(emptyMarketplaceListFilters);
  const debouncedMarketFilters = useDebouncedValue(marketFilters, 200);
  const [marketCategories, setMarketCategories] = useState<
    { category: string; count: number }[]
  >([]);
  const [marketTags, setMarketTags] = useState<
    { tag: string; count: number }[]
  >([]);
  const [marketAuthors, setMarketAuthors] = useState<
    { author: string; count: number }[]
  >([]);
  const [marketLicenses, setMarketLicenses] = useState<
    { license: string; count: number }[]
  >([]);
  const [marketVersions, setMarketVersions] = useState<
    { version: string; count: number }[]
  >([]);
  const [marketCounts, setMarketCounts] =
    useState<MarketplaceListCounts | null>(null);
  const [marketTotal, setMarketTotal] = useState(0);
  const [marketTotalAll, setMarketTotalAll] = useState(0);
  const [marketStatus, setMarketStatus] = useState<MarketplaceStatus | null>(
    null,
  );
  const [message, setMessage] = useState(
    t("mojuleagentの考え方を一文で説明してください。"),
  );
  // ↩️ レシピ編集の状態と、その取り消し・やり直し履歴。
  // 履歴は画面のメモリだけに持ち、保存・実行の API は変えない。
  const [defaultEditorState] = useState<RecipeEditorState>(() => ({
    nodes: defaultNodes.map((node) => ({ ...node })),
    recipeName: "My first recipe",
    // 🏷️ 保存時に付けるタグ（カンマ区切り）。
    recipeTags: "",
    // ⏱️ 実行タイムアウト（秒で入力）。空欄はサーバー既定、0 は無制限。
    recipeTimeoutSeconds: "",
    context: t("このAIはモジュールを組み合わせて動作します。"),
    // 🔀 条件分岐モジュールの設定（真/偽で流すテキストを切り替える）。
    branchValue: t("質問"),
    branchWhenTrue: t("質問として丁寧に答えてください: {text}"),
    branchWhenFalse: "{text}",
    // 🌐 外部データ取得モジュールの取得先 URL。
    fetchUrl: "https://example.com/data.txt",
  }));
  // 💾 下書きはこのブラウザ内だけから読み取る。形を検証できた
  // 未保存の編集だけを復元し、保存済みレシピ自体は変えない。
  const [initialDraft] = useState(() => loadDraft(window.localStorage));
  const [draftBaseState, setDraftBaseState] = useState<RecipeEditorState>(
    () =>
      initialDraft.status === "restored"
        ? initialDraft.draft.baseState
        : defaultEditorState,
  );
  const [draftStatus, setDraftStatus] = useState<DraftStatus>(() =>
    initialDraft.status === "restored"
      ? { kind: "restored", savedAt: initialDraft.draft.savedAt }
      : initialDraft.status === "invalid"
        ? { kind: "invalid" }
        : initialDraft.status === "unavailable"
          ? { kind: "unavailable" }
          : { kind: "clean" },
  );
  const [editorHistory, setEditorHistory] = useState<
    EditorHistory<RecipeEditorState>
  >(() =>
    createEditorHistory(
      initialDraft.status === "restored"
        ? initialDraft.draft.state
        : defaultEditorState,
    ),
  );
  const editorHistoryRef = useRef(editorHistory);
  const {
    nodes,
    recipeName,
    recipeTags,
    recipeTimeoutSeconds,
    context,
    branchValue,
    branchWhenTrue,
    branchWhenFalse,
    fetchUrl,
  } = editorHistory.present;
  // ↩️ 履歴の現在値を ref と state の両方へ反映する。
  // 連続クリックでも古い状態を基に記録しないよう ref を正にする。
  function commitEditorHistory(next: EditorHistory<RecipeEditorState>) {
    editorHistoryRef.current = next;
    setEditorHistory(next);
  }
  // ↩️ 編集を 1 件として記録する。同じ入力欄への連続入力は
  // editor-history 側で短時間のまとめ対象になる。
  function updateEditor(
    next: RecipeEditorState,
    coalesceKey?: string,
  ) {
    const current = editorHistoryRef.current;
    if (JSON.stringify(next) === JSON.stringify(current.present)) return;
    commitEditorHistory(
      recordEditorHistory(current, next, { coalesceKey }),
    );
  }
  function updateEditorField<K extends keyof RecipeEditorState>(
    field: K,
    value: RecipeEditorState[K],
  ) {
    updateEditor(
      { ...editorHistoryRef.current.present, [field]: value },
      field,
    );
  }
  function undoRecipeEdit() {
    commitEditorHistory(undoEditorHistory(editorHistoryRef.current));
  }
  function redoRecipeEdit() {
    commitEditorHistory(redoEditorHistory(editorHistoryRef.current));
  }
  // 💾 下書きの自動保存。保存・読み込み時点の状態（draftBaseState）と
  // 異なる編集だけを、入力が止まってからこのブラウザ内へ保存する。
  // サーバーへは送らず、保存済みレシピや API 契約は変えない。
  const draftBaseStateRef = useRef(draftBaseState);
  draftBaseStateRef.current = draftBaseState;
  const lastAutosavedDraftRef = useRef<string | null>(
    initialDraft.status === "restored"
      ? JSON.stringify({
          baseState: initialDraft.draft.baseState,
          state: initialDraft.draft.state,
        })
      : null,
  );
  const draftEffectStartedRef = useRef(false);
  useEffect(() => {
    const present = editorHistory.present;
    const firstEffect = !draftEffectStartedRef.current;
    draftEffectStartedRef.current = true;
    if (sameDraftState(present, draftBaseState)) {
      // 🧹 保存・読み込み時点へ戻ったら下書きは不要になる。
      // 壊れた下書きの通知だけは最初の表示で消さない。
      clearDraft(window.localStorage);
      lastAutosavedDraftRef.current = null;
      setDraftStatus((current) =>
        firstEffect && current.kind === "invalid"
          ? current
          : { kind: "clean" },
      );
      return;
    }
    const fingerprint = JSON.stringify({
      baseState: draftBaseState,
      state: present,
    });
    if (fingerprint === lastAutosavedDraftRef.current) return;
    setDraftStatus({ kind: "pending" });
    const timer = window.setTimeout(() => {
      const savedAt = saveDraft(
        window.localStorage,
        draftBaseState,
        present,
      );
      if (savedAt) {
        lastAutosavedDraftRef.current = fingerprint;
        setDraftStatus({ kind: "saved", savedAt });
      } else {
        setDraftStatus({ kind: "unavailable" });
      }
    }, draftAutosaveDelayMs);
    return () => window.clearTimeout(timer);
  }, [editorHistory.present, draftBaseState]);
  // 💾 画面を閉じる・隠す直前にも、待ち時間中の下書きを保存する。
  useEffect(() => {
    const flushDraft = () => {
      const present = editorHistoryRef.current.present;
      const baseState = draftBaseStateRef.current;
      if (sameDraftState(present, baseState)) return;
      const fingerprint = JSON.stringify({ baseState, state: present });
      if (fingerprint === lastAutosavedDraftRef.current) return;
      const savedAt = saveDraft(window.localStorage, baseState, present);
      if (savedAt) lastAutosavedDraftRef.current = fingerprint;
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") flushDraft();
    };
    window.addEventListener("pagehide", flushDraft);
    document.addEventListener("visibilitychange", flushWhenHidden);
    return () => {
      window.removeEventListener("pagehide", flushDraft);
      document.removeEventListener("visibilitychange", flushWhenHidden);
    };
  }, []);
  // 🧹 下書きを破棄して保存・読み込み時点の状態へ戻す。
  // 編集 1 件として記録するため、取り消しで下書きへ戻れる。
  function discardDraft() {
    clearDraft(window.localStorage);
    lastAutosavedDraftRef.current = null;
    updateEditor(draftBaseState);
    setDraftStatus({ kind: "clean" });
  }
  const draftSavedTime =
    draftStatus.kind === "saved" || draftStatus.kind === "restored"
      ? new Date(draftStatus.savedAt).toLocaleString(dateLocale)
      : "";
  const draftStatusText =
    draftStatus.kind === "restored"
      ? t(
          "ブラウザ内の下書きを復元しました（{time}に自動保存）。保存済みレシピは変更されていません。",
          { time: draftSavedTime },
        )
      : draftStatus.kind === "saved"
        ? t(
            "下書きを自動保存しました（{time}）。このブラウザ内だけに保存され、再読み込み時に復元されます。",
            { time: draftSavedTime },
          )
        : draftStatus.kind === "pending"
          ? t("下書きを自動保存しています…")
          : draftStatus.kind === "invalid"
            ? t("保存されていた下書きを復元できなかったため破棄しました。")
            : draftStatus.kind === "unavailable"
              ? t(
                  "下書きを自動保存できませんでした。このブラウザでは復元できません。",
                )
              : t(
                  "未保存の下書きはありません。下書きはこのブラウザ内だけに自動保存されます。",
                );
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  // 📌 版履歴・トリガー等の選択肢は絞り込みの影響を受けない全件を持つ。
  const [allRecipes, setAllRecipes] = useState<SavedRecipe[]>([]);
  // 📚 レシピ一覧の絞り込み条件。判定はサーバー側で行う。
  const [recipeFilters, setRecipeFilters] = useState<RecipeListFilters>(
    emptyRecipeListFilters,
  );
  const debouncedRecipeFilters = useDebouncedValue(recipeFilters, 200);
  const [recipeTagCounts, setRecipeTagCounts] = useState<
    { tag: string; count: number }[]
  >([]);
  const [recipeModuleCounts, setRecipeModuleCounts] = useState<
    { moduleId: string; count: number }[]
  >([]);
  const [recipeCounts, setRecipeCounts] = useState<RecipeListCounts | null>(
    null,
  );
  const [recipeTotal, setRecipeTotal] = useState(0);
  const [recipeTotalAll, setRecipeTotalAll] = useState(0);
  const [recipeVisible, setRecipeVisible] = useState(recipeListPageSize);
  const [runHistory, setRunHistory] = useState<RunSummary[]>([]);
  // 📜 履歴の検索条件とレシピ単位の集計。条件変更は自動で反映する。
  const [runFilters, setRunFilters] =
    useState<RunHistoryFilters>(emptyRunHistoryFilters);
  const debouncedRunFilters = useDebouncedValue(runFilters, 300);
  const [runHistoryTotal, setRunHistoryTotal] = useState(0);
  const [runHistoryTotalAll, setRunHistoryTotalAll] = useState(0);
  const [runHistoryCounts, setRunHistoryCounts] =
    useState<RunHistoryCounts | null>(null);
  const [runHistoryVisible, setRunHistoryVisible] =
    useState(runHistoryPageSize);
  const [runHistoryLoadingMore, setRunHistoryLoadingMore] = useState(false);
  const runHistoryRequestRef = useRef(0);
  const [runStats, setRunStats] = useState<RecipeStats[]>([]);
  // 🧹 保持ポリシーはサーバー側の設定をそのまま表示する。
  const [runRetention, setRunRetention] = useState<RunRetention | null>(null);
  const [job, setJob] = useState<JobView | null>(null);
  // 📋 ジョブ履歴（完了・失敗・キャンセルの確認用）と絞り込み。
  // 初回は手動取得にし、一度取得した後は条件変更を自動で反映する。
  const [jobHistory, setJobHistory] = useState<JobView[]>([]);
  const [jobFilters, setJobFilters] =
    useState<JobListFilters>(emptyJobListFilters);
  const debouncedJobFilters = useDebouncedValue(jobFilters, 300);
  const [jobsLoaded, setJobsLoaded] = useState(false);
  const [jobsLoadFailed, setJobsLoadFailed] = useState(false);
  const [jobTotal, setJobTotal] = useState(0);
  const [jobTotalAll, setJobTotalAll] = useState(0);
  const [jobStatusCounts, setJobStatusCounts] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [jobErrorCounts, setJobErrorCounts] = useState<
    Array<{ errorCode: string; count: number }>
  >([]);
  const [jobActorCounts, setJobActorCounts] = useState<
    Array<{ actorKind: string; count: number }>
  >([]);
  const [jobRecipeCounts, setJobRecipeCounts] = useState<
    Array<{ recipeId: string; recipeName: string; count: number }>
  >([]);
  const [jobErrorPresenceCounts, setJobErrorPresenceCounts] = useState<
    Array<{ hasError: boolean; count: number }>
  >([]);
  const [jobStageCounts, setJobStageCounts] = useState<
    Array<{ stage: string; count: number }>
  >([]);
  const [jobLifecycleCounts, setJobLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [jobCancelRequestCounts, setJobCancelRequestCounts] = useState<
    Array<{ cancelRequested: boolean; count: number }>
  >([]);
  const [jobYearCounts, setJobYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [jobActorRoleCounts, setJobActorRoleCounts] = useState<
    Array<{ role: string; count: number }>
  >([]);
  const [jobStartedPresenceCounts, setJobStartedPresenceCounts] = useState<
    Array<{ hasStarted: boolean; count: number }>
  >([]);
  const [jobFinishedPresenceCounts, setJobFinishedPresenceCounts] = useState<
    Array<{ hasFinished: boolean; count: number }>
  >([]);
  const [jobCategoryCounts, setJobCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [jobCreatedMonthCounts, setJobCreatedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [jobStartedMonthCounts, setJobStartedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [jobFinishedMonthCounts, setJobFinishedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [jobStateCategoryCounts, setJobStateCategoryCounts] = useState<
    Array<{ stateCategory: string; count: number }>
  >([]);
  const [jobCreatedWeekdayCounts, setJobCreatedWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [jobStartedWeekdayCounts, setJobStartedWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [jobFinishedWeekdayCounts, setJobFinishedWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [jobCreatedDayCounts, setJobCreatedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [jobStartedDayCounts, setJobStartedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [jobFinishedDayCounts, setJobFinishedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [jobDetailCategoryCounts, setJobDetailCategoryCounts] = useState<
    Array<{ detailCategory: string; count: number }>
  >([]);
  const [jobCreatedHourCounts, setJobCreatedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [jobStartedHourCounts, setJobStartedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [jobFinishedHourCounts, setJobFinishedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [jobExtendedCategoryCounts, setJobExtendedCategoryCounts] = useState<
    Array<{ extendedCategory: string; count: number }>
  >([]);
  const [jobCreatedMinuteCounts, setJobCreatedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [jobStartedMinuteCounts, setJobStartedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [jobFinishedMinuteCounts, setJobFinishedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [jobFullCategoryCounts, setJobFullCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [jobCreatedSecondCounts, setJobCreatedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [jobStartedSecondCounts, setJobStartedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [jobFinishedSecondCounts, setJobFinishedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [jobVisible, setJobVisible] = useState(jobListPageSize);
  const [jobLoadingMore, setJobLoadingMore] = useState(false);
  const [jobListStatus, setJobListStatus] = useState("");
  const jobRequestRef = useRef(0);
  const jobSkipNextAutoRef = useRef(false);
  const [jobRetention, setJobRetention] = useState<JobRetention | null>(null);
  // 🪝 Webhook トリガー管理（対象レシピ・一覧・発行直後のトークン）。
  const [triggerRecipeId, setTriggerRecipeId] = useState("");
  const [triggerName, setTriggerName] = useState("");
  const [triggers, setTriggers] = useState<WebhookTrigger[]>([]);
  // 🔎 Webhook 一覧の絞り込み。対象レシピを選んで一度取得した後は
  // 条件変更を自動で反映する。
  const [webhookFilters, setWebhookFilters] =
    useState<WebhookListFilters>(emptyWebhookListFilters);
  const debouncedWebhookFilters = useDebouncedValue(webhookFilters, 300);
  const [triggersLoaded, setTriggersLoaded] = useState(false);
  const [triggersLoadFailed, setTriggersLoadFailed] = useState(false);
  const [triggerTotal, setTriggerTotal] = useState(0);
  const [triggerTotalAll, setTriggerTotalAll] = useState(0);
  const [triggerStatusCounts, setTriggerStatusCounts] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [triggerUsageCounts, setTriggerUsageCounts] = useState<
    Array<{ usage: string; count: number }>
  >([]);
  const [triggerLifecycleCounts, setTriggerLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [triggerYearCounts, setTriggerYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [triggerLastUsedYearCounts, setTriggerLastUsedYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [triggerRevokedYearCounts, setTriggerRevokedYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [triggerCreatedMonthCounts, setTriggerCreatedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [triggerLastUsedMonthCounts, setTriggerLastUsedMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [triggerRevokedMonthCounts, setTriggerRevokedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [triggerStateCategoryCounts, setTriggerStateCategoryCounts] =
    useState<Array<{ stateCategory: string; count: number }>>([]);
  const [triggerCreatedWeekdayCounts, setTriggerCreatedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [triggerLastUsedWeekdayCounts, setTriggerLastUsedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [triggerRevokedWeekdayCounts, setTriggerRevokedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [triggerCreatedDayCounts, setTriggerCreatedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [triggerLastUsedDayCounts, setTriggerLastUsedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [triggerRevokedDayCounts, setTriggerRevokedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [triggerDetailCategoryCounts, setTriggerDetailCategoryCounts] =
    useState<Array<{ detailCategory: string; count: number }>>([]);
  const [triggerCreatedHourCounts, setTriggerCreatedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [triggerLastUsedHourCounts, setTriggerLastUsedHourCounts] =
    useState<Array<{ hour: number; count: number }>>([]);
  const [triggerRevokedHourCounts, setTriggerRevokedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [triggerExtendedCategoryCounts, setTriggerExtendedCategoryCounts] =
    useState<Array<{ extendedCategory: string; count: number }>>([]);
  const [triggerCreatedMinuteCounts, setTriggerCreatedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [triggerLastUsedMinuteCounts, setTriggerLastUsedMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [triggerRevokedMinuteCounts, setTriggerRevokedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [triggerFullCategoryCounts, setTriggerFullCategoryCounts] =
    useState<Array<{ fullCategory: string; count: number }>>([]);
  const [triggerCreatedSecondCounts, setTriggerCreatedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [triggerLastUsedSecondCounts, setTriggerLastUsedSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [triggerRevokedSecondCounts, setTriggerRevokedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [triggerVisible, setTriggerVisible] = useState(webhookListPageSize);
  const [triggerLoadingMore, setTriggerLoadingMore] = useState(false);
  const [webhookListStatus, setWebhookListStatus] = useState("");
  const triggerRequestRef = useRef(0);
  const triggerSkipNextAutoRef = useRef(false);
  // ⏰ 定期実行スケジュール管理（対象レシピ・一覧・登録フォーム）。
  const [scheduleRecipeId, setScheduleRecipeId] = useState("");
  const [scheduleName, setScheduleName] = useState("");
  const [scheduleMessage, setScheduleMessage] = useState("");
  const [scheduleInterval, setScheduleInterval] = useState("60");
  const [schedules, setSchedules] = useState<RecipeSchedule[]>([]);
  // 🔎 スケジュール一覧の絞り込み。対象レシピを選んで一度取得した後は
  // 条件変更を自動で反映する。
  const [scheduleFilters, setScheduleFilters] =
    useState<ScheduleListFilters>(emptyScheduleListFilters);
  const debouncedScheduleFilters = useDebouncedValue(scheduleFilters, 300);
  const [schedulesLoaded, setSchedulesLoaded] = useState(false);
  const [schedulesLoadFailed, setSchedulesLoadFailed] = useState(false);
  const [scheduleTotal, setScheduleTotal] = useState(0);
  const [scheduleTotalAll, setScheduleTotalAll] = useState(0);
  const [scheduleEnabledCounts, setScheduleEnabledCounts] = useState<
    Array<{ enabled: boolean; count: number }>
  >([]);
  const [scheduleLastStatusCounts, setScheduleLastStatusCounts] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [scheduleErrorPresenceCounts, setScheduleErrorPresenceCounts] =
    useState<Array<{ hasError: boolean; count: number }>>([]);
  const [scheduleDueStateCounts, setScheduleDueStateCounts] = useState<
    Array<{ dueState: string; count: number }>
  >([]);
  const [scheduleIntervalBandCounts, setScheduleIntervalBandCounts] =
    useState<Array<{ band: string; count: number }>>([]);
  const [scheduleRunPresenceCounts, setScheduleRunPresenceCounts] = useState<
    Array<{ hasLastRun: boolean; count: number }>
  >([]);
  const [scheduleYearCounts, setScheduleYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [scheduleLifecycleCounts, setScheduleLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [scheduleUpdatedYearCounts, setScheduleUpdatedYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [scheduleLastRunYearCounts, setScheduleLastRunYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [scheduleEditedPresenceCounts, setScheduleEditedPresenceCounts] =
    useState<Array<{ edited: boolean; count: number }>>([]);
  const [scheduleCategoryCounts, setScheduleCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [scheduleCreatedMonthCounts, setScheduleCreatedMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [scheduleUpdatedMonthCounts, setScheduleUpdatedMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [scheduleLastRunMonthCounts, setScheduleLastRunMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [scheduleNextMonthCounts, setScheduleNextMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [scheduleStateCategoryCounts, setScheduleStateCategoryCounts] =
    useState<Array<{ stateCategory: string; count: number }>>([]);
  const [scheduleCreatedWeekdayCounts, setScheduleCreatedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [scheduleUpdatedWeekdayCounts, setScheduleUpdatedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [scheduleLastRunWeekdayCounts, setScheduleLastRunWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [scheduleNextWeekdayCounts, setScheduleNextWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [scheduleCreatedDayCounts, setScheduleCreatedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [scheduleUpdatedDayCounts, setScheduleUpdatedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [scheduleLastRunDayCounts, setScheduleLastRunDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [scheduleNextDayCounts, setScheduleNextDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [scheduleDetailCategoryCounts, setScheduleDetailCategoryCounts] =
    useState<Array<{ detailCategory: string; count: number }>>([]);
  const [scheduleCreatedHourCounts, setScheduleCreatedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [scheduleUpdatedHourCounts, setScheduleUpdatedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [scheduleLastRunHourCounts, setScheduleLastRunHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [scheduleNextHourCounts, setScheduleNextHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [scheduleExtendedCategoryCounts, setScheduleExtendedCategoryCounts] =
    useState<Array<{ extendedCategory: string; count: number }>>([]);
  const [scheduleCreatedMinuteCounts, setScheduleCreatedMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [scheduleUpdatedMinuteCounts, setScheduleUpdatedMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [scheduleLastRunMinuteCounts, setScheduleLastRunMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [scheduleNextMinuteCounts, setScheduleNextMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [scheduleFullCategoryCounts, setScheduleFullCategoryCounts] =
    useState<Array<{ fullCategory: string; count: number }>>([]);
  const [scheduleCreatedSecondCounts, setScheduleCreatedSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [scheduleUpdatedSecondCounts, setScheduleUpdatedSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [scheduleLastRunSecondCounts, setScheduleLastRunSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [scheduleNextSecondCounts, setScheduleNextSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [scheduleVisible, setScheduleVisible] =
    useState(scheduleListPageSize);
  const [scheduleLoadingMore, setScheduleLoadingMore] = useState(false);
  const [scheduleListStatus, setScheduleListStatus] = useState("");
  const scheduleRequestRef = useRef(0);
  const scheduleSkipNextAutoRef = useRef(false);
  // 🕘 バージョン履歴管理（対象レシピ・版一覧・現在の版）。
  const [versionRecipeId, setVersionRecipeId] = useState("");
  const [recipeVersions, setRecipeVersions] = useState<RecipeVersion[]>([]);
  const [currentVersion, setCurrentVersion] = useState(0);
  // 🔎 バージョン履歴の絞り込み。対象レシピを選んで一度取得した後は
  // 条件変更を自動で反映する。
  const [versionFilters, setVersionFilters] =
    useState<VersionListFilters>(emptyVersionListFilters);
  const debouncedVersionFilters = useDebouncedValue(versionFilters, 300);
  const [versionsLoaded, setVersionsLoaded] = useState(false);
  const [versionsLoadFailed, setVersionsLoadFailed] = useState(false);
  const [versionTotal, setVersionTotal] = useState(0);
  const [versionTotalAll, setVersionTotalAll] = useState(0);
  const [versionSourceCounts, setVersionSourceCounts] = useState<
    Array<{ source: string; count: number }>
  >([]);
  const [versionStateCounts, setVersionStateCounts] = useState<
    Array<{ state: string; count: number }>
  >([]);
  const [versionModuleCounts, setVersionModuleCounts] = useState<
    Array<{ moduleId: string; count: number }>
  >([]);
  const [versionTagCounts, setVersionTagCounts] = useState<
    Array<{ tag: string; count: number }>
  >([]);
  const [versionDescriptionCounts, setVersionDescriptionCounts] = useState<
    Array<{ hasDescription: boolean; count: number }>
  >([]);
  const [versionTagPresenceCounts, setVersionTagPresenceCounts] = useState<
    Array<{ hasTags: boolean; count: number }>
  >([]);
  const [versionTimeoutCounts, setVersionTimeoutCounts] = useState<
    Array<{ timeout: string; count: number }>
  >([]);
  const [versionYearCounts, setVersionYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [versionLifecycleCounts, setVersionLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [versionMonthCounts, setVersionMonthCounts] = useState<
    Array<{ month: number; count: number }>
  >([]);
  const [versionCategoryCounts, setVersionCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [versionSavedYearMonthCounts, setVersionSavedYearMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [versionDetailCategoryCounts, setVersionDetailCategoryCounts] =
    useState<Array<{ detailCategory: string; count: number }>>([]);
  const [versionSavedWeekdayCounts, setVersionSavedWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [versionSavedDayCounts, setVersionSavedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [versionExtendedCategoryCounts, setVersionExtendedCategoryCounts] =
    useState<Array<{ extendedCategory: string; count: number }>>([]);
  const [versionSavedHourCounts, setVersionSavedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [versionFullCategoryCounts, setVersionFullCategoryCounts] = useState<
    Array<{ fullCategory: string; count: number }>
  >([]);
  const [versionSavedMinuteCounts, setVersionSavedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [versionCompleteCategoryCounts, setVersionCompleteCategoryCounts] =
    useState<Array<{ completeCategory: string; count: number }>>([]);
  const [versionSavedSecondCounts, setVersionSavedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [versionVisible, setVersionVisible] = useState(versionListPageSize);
  const [versionLoadingMore, setVersionLoadingMore] = useState(false);
  const [versionListStatus, setVersionListStatus] = useState("");
  const versionRequestRef = useRef(0);
  const versionSkipNextAutoRef = useRef(false);
  const [issuedTrigger, setIssuedTrigger] = useState<{
    token: string;
    path: string;
  } | null>(null);
  // 📤 レシピ単体の取り込み（認可はサーバー側で判定）。
  const [recipeImportFile, setRecipeImportFile] = useState<File | null>(null);
  const [recipeImportStatus, setRecipeImportStatus] = useState("");
  // 💾 ワークスペースのバックアップ／復元（owner のみ、サーバー側で判定）。
  const [backupMode, setBackupMode] = useState("skip");
  const [backupFile, setBackupFile] = useState<File | null>(null);
  const [backupStatus, setBackupStatus] = useState("");
  // 📋 監査ログ（owner のみ。認可はサーバー側で判定し、403 はそのまま伝える）。
  // 🔑 API キー管理（owner のみ。認可はサーバー側で判定）。
  const [apiKeys, setApiKeys] = useState<ApiKeyView[]>([]);
  const [apiKeyName, setApiKeyName] = useState("");
  const [apiKeyScopes, setApiKeyScopes] = useState<ApiKeyScope[]>([
    "read",
    "run",
  ]);
  // ⏱️ 発行時のレート制限（空欄は制限なし）。判定はサーバー側で行う。
  const [apiKeyRateLimit, setApiKeyRateLimit] = useState("");
  const [issuedApiKey, setIssuedApiKey] = useState<string | null>(null);
  const [apiKeyStatus, setApiKeyStatus] = useState("");
  // 🔎 APIキー一覧の絞り込み。初回は手動取得にし、owner 以外へ
  // 取得失敗を先回りして出さない。
  const [apiKeyFilters, setApiKeyFilters] =
    useState<ApiKeyListFilters>(emptyApiKeyListFilters);
  const debouncedApiKeyFilters = useDebouncedValue(apiKeyFilters, 300);
  const [apiKeysLoaded, setApiKeysLoaded] = useState(false);
  const [apiKeysLoadFailed, setApiKeysLoadFailed] = useState(false);
  const [apiKeyTotal, setApiKeyTotal] = useState(0);
  const [apiKeyTotalAll, setApiKeyTotalAll] = useState(0);
  const [apiKeyScopeCounts, setApiKeyScopeCounts] = useState<
    Array<{ scope: string; count: number }>
  >([]);
  const [apiKeyStatusCounts, setApiKeyStatusCounts] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [apiKeyRateLimitCounts, setApiKeyRateLimitCounts] = useState<
    Array<{ rateLimit: string; count: number }>
  >([]);
  const [apiKeyUsageCounts, setApiKeyUsageCounts] = useState<
    Array<{ usage: string; count: number }>
  >([]);
  const [apiKeyYearCounts, setApiKeyYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [apiKeyLifecycleCounts, setApiKeyLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [apiKeyAccessCounts, setApiKeyAccessCounts] = useState<
    Array<{ access: string; count: number }>
  >([]);
  const [apiKeyLastUsedYearCounts, setApiKeyLastUsedYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [apiKeyRevokedYearCounts, setApiKeyRevokedYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [apiKeyCategoryCounts, setApiKeyCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [apiKeyCreatedMonthCounts, setApiKeyCreatedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [apiKeyLastUsedMonthCounts, setApiKeyLastUsedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [apiKeyRevokedMonthCounts, setApiKeyRevokedMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [apiKeyStateCategoryCounts, setApiKeyStateCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [apiKeyCreatedWeekdayCounts, setApiKeyCreatedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [apiKeyCreatedDayCounts, setApiKeyCreatedDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [apiKeyDetailCategoryCounts, setApiKeyDetailCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [apiKeyCreatedHourCounts, setApiKeyCreatedHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [apiKeyExtendedCategoryCounts, setApiKeyExtendedCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [apiKeyCreatedMinuteCounts, setApiKeyCreatedMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [apiKeyFullCategoryCounts, setApiKeyFullCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [apiKeyCreatedSecondCounts, setApiKeyCreatedSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [apiKeyCompleteCategoryCounts, setApiKeyCompleteCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [apiKeyCreatedMillisecondCounts, setApiKeyCreatedMillisecondCounts] =
    useState<Array<{ millisecond: number; count: number }>>([]);
  const [apiKeyPrefixSuffixLengthCounts, setApiKeyPrefixSuffixLengthCounts] =
    useState<Array<{ prefixSuffixLength: number; count: number }>>([]);
  const [apiKeyVisible, setApiKeyVisible] = useState(apiKeyListPageSize);
  const [apiKeyLoadingMore, setApiKeyLoadingMore] = useState(false);
  const apiKeyRequestRef = useRef(0);
  const apiKeySkipNextAutoRef = useRef(false);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  // 🔎 監査ログの検索条件（判定・絞り込みはサーバー側）。
  // 📌 初回は手動取得にし、owner 以外へ取得失敗を先回りして出さない。
  // 一度取得したら、条件変更はデバウンス後に自動で反映する。
  const [auditFilters, setAuditFilters] =
    useState<AuditLogFilters>(emptyAuditLogFilters);
  const debouncedAuditFilters = useDebouncedValue(auditFilters, 300);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [auditLoadFailed, setAuditLoadFailed] = useState(false);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditTotalAll, setAuditTotalAll] = useState(0);
  // 🔢 選択肢の件数。絞り込み前の全件からサーバーが数える。
  const [auditCounts, setAuditCounts] = useState<{
    actionGroups: Array<{ group: string; count: number }>;
    actions: Array<{ action: string; count: number }>;
    actorRoles: Array<{ role: string; count: number }>;
    actors: Array<{ actor: string; count: number }>;
    hasTarget: Array<{ value: string; count: number }>;
    hasDetail: Array<{ value: string; count: number }>;
    scopes: Array<{ value: string; count: number }>;
    years: Array<{ year: number; count: number }>;
    recordKinds: Array<{ value: string; count: number }>;
    months: Array<{ month: number; count: number }>;
    weekdays: Array<{ weekday: number; count: number }>;
    actorPresence: Array<{ value: string; count: number }>;
    categories: Array<{ value: string; count: number }>;
    yearMonths: Array<{ yearMonth: string; count: number }>;
    days: Array<{ day: number; count: number }>;
    detailCategories: Array<{ value: string; count: number }>;
    hours: Array<{ hour: number; count: number }>;
    extendedCategories: Array<{ value: string; count: number }>;
    minutes: Array<{ minute: number; count: number }>;
    fullCategories: Array<{ value: string; count: number }>;
    seconds: Array<{ second: number; count: number }>;
    completeCategories: Array<{ value: string; count: number }>;
    milliseconds: Array<{ millisecond: number; count: number }>;
  } | null>(null);
  const [auditVisible, setAuditVisible] = useState(auditLogPageSize);
  const [auditLoadingMore, setAuditLoadingMore] = useState(false);
  const auditRequestRef = useRef(0);
  const auditSkipNextAutoRef = useRef(false);
  // 👥 メンバー一覧。初回は手動取得にし、未ログイン時の失敗を先回りして出さない。
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [memberFilters, setMemberFilters] =
    useState<MemberListFilters>(emptyMemberListFilters);
  const debouncedMemberFilters = useDebouncedValue(memberFilters, 300);
  const [membersLoaded, setMembersLoaded] = useState(false);
  const [membersLoadFailed, setMembersLoadFailed] = useState(false);
  const [memberTotal, setMemberTotal] = useState(0);
  const [memberTotalAll, setMemberTotalAll] = useState(0);
  const [memberRoleCounts, setMemberRoleCounts] = useState<
    Array<{ role: string; count: number }>
  >([]);
  const [memberDomainCounts, setMemberDomainCounts] = useState<
    Array<{ domain: string; count: number }>
  >([]);
  const [memberYearCounts, setMemberYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [memberMonthCounts, setMemberMonthCounts] = useState<
    Array<{ month: number; count: number }>
  >([]);
  const [memberPrivilegeCounts, setMemberPrivilegeCounts] = useState<
    Array<{ privilege: string; count: number }>
  >([]);
  const [memberLifecycleCounts, setMemberLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [memberYearMonthCounts, setMemberYearMonthCounts] = useState<
    Array<{ month: string; count: number }>
  >([]);
  const [memberCategoryCounts, setMemberCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [memberWeekdayCounts, setMemberWeekdayCounts] = useState<
    Array<{ weekday: number; count: number }>
  >([]);
  const [memberDayCounts, setMemberDayCounts] = useState<
    Array<{ day: number; count: number }>
  >([]);
  const [memberDetailCategoryCounts, setMemberDetailCategoryCounts] =
    useState<Array<{ detailCategory: string; count: number }>>([]);
  const [memberHourCounts, setMemberHourCounts] = useState<
    Array<{ hour: number; count: number }>
  >([]);
  const [memberExtendedCategoryCounts, setMemberExtendedCategoryCounts] =
    useState<Array<{ extendedCategory: string; count: number }>>([]);
  const [memberMinuteCounts, setMemberMinuteCounts] = useState<
    Array<{ minute: number; count: number }>
  >([]);
  const [memberFullCategoryCounts, setMemberFullCategoryCounts] =
    useState<Array<{ fullCategory: string; count: number }>>([]);
  const [memberSecondCounts, setMemberSecondCounts] = useState<
    Array<{ second: number; count: number }>
  >([]);
  const [memberCompleteCategoryCounts, setMemberCompleteCategoryCounts] =
    useState<Array<{ completeCategory: string; count: number }>>([]);
  const [memberMillisecondCounts, setMemberMillisecondCounts] = useState<
    Array<{ millisecond: number; count: number }>
  >([]);
  const [memberTldLengthCounts, setMemberTldLengthCounts] = useState<
    Array<{ tldLength: number; count: number }>
  >([]);
  const [memberVisible, setMemberVisible] = useState(memberListPageSize);
  const [memberLoadingMore, setMemberLoadingMore] = useState(false);
  const [memberStatus, setMemberStatus] = useState("");
  const memberRequestRef = useRef(0);
  const memberSkipNextAutoRef = useRef(false);
  // ✉️ 招待一覧（owner のみ）。初回は手動取得にし、owner 以外へ
  // 取得失敗を先回りして出さない。
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [invitationFilters, setInvitationFilters] =
    useState<InvitationListFilters>(emptyInvitationListFilters);
  const debouncedInvitationFilters = useDebouncedValue(invitationFilters, 300);
  const [invitationsLoaded, setInvitationsLoaded] = useState(false);
  const [invitationsLoadFailed, setInvitationsLoadFailed] = useState(false);
  const [invitationTotal, setInvitationTotal] = useState(0);
  const [invitationTotalAll, setInvitationTotalAll] = useState(0);
  const [invitationRoleCounts, setInvitationRoleCounts] = useState<
    Array<{ role: string; count: number }>
  >([]);
  const [invitationStatusCounts, setInvitationStatusCounts] = useState<
    Array<{ status: string; count: number }>
  >([]);
  const [invitationDomainCounts, setInvitationDomainCounts] = useState<
    Array<{ domain: string; count: number }>
  >([]);
  const [invitationCreatedCounts, setInvitationCreatedCounts] = useState<
    Array<{ record: string; count: number }>
  >([]);
  const [invitationYearCounts, setInvitationYearCounts] = useState<
    Array<{ year: number; count: number }>
  >([]);
  const [invitationLifecycleCounts, setInvitationLifecycleCounts] = useState<
    Array<{ lifecycle: string; count: number }>
  >([]);
  const [invitationExpiryYearCounts, setInvitationExpiryYearCounts] =
    useState<Array<{ year: number; count: number }>>([]);
  const [invitationCategoryCounts, setInvitationCategoryCounts] = useState<
    Array<{ category: string; count: number }>
  >([]);
  const [invitationCreatedMonthCounts, setInvitationCreatedMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [invitationExpiresMonthCounts, setInvitationExpiresMonthCounts] =
    useState<Array<{ month: string; count: number }>>([]);
  const [invitationStateCategoryCounts, setInvitationStateCategoryCounts] =
    useState<Array<{ stateCategory: string; count: number }>>([]);
  const [invitationCreatedWeekdayCounts, setInvitationCreatedWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [invitationExpiresWeekdayCounts, setInvitationExpiresWeekdayCounts] =
    useState<Array<{ weekday: number; count: number }>>([]);
  const [invitationCreatedDayCounts, setInvitationCreatedDayCounts] =
    useState<Array<{ day: number; count: number }>>([]);
  const [invitationExpiresDayCounts, setInvitationExpiresDayCounts] =
    useState<Array<{ day: number; count: number }>>([]);
  const [invitationDetailCategoryCounts, setInvitationDetailCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [invitationCreatedHourCounts, setInvitationCreatedHourCounts] =
    useState<Array<{ hour: number; count: number }>>([]);
  const [invitationExpiresHourCounts, setInvitationExpiresHourCounts] =
    useState<Array<{ hour: number; count: number }>>([]);
  const [invitationExtendedCategoryCounts, setInvitationExtendedCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [invitationCreatedMinuteCounts, setInvitationCreatedMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [invitationExpiresMinuteCounts, setInvitationExpiresMinuteCounts] =
    useState<Array<{ minute: number; count: number }>>([]);
  const [invitationFullCategoryCounts, setInvitationFullCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [invitationCreatedSecondCounts, setInvitationCreatedSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [invitationExpiresSecondCounts, setInvitationExpiresSecondCounts] =
    useState<Array<{ second: number; count: number }>>([]);
  const [invitationCompleteCategoryCounts, setInvitationCompleteCategoryCounts] =
    useState<Array<{ category: string; count: number }>>([]);
  const [invitationCreatedMillisecondCounts, setInvitationCreatedMillisecondCounts] =
    useState<Array<{ millisecond: number; count: number }>>([]);
  const [invitationExpiresMillisecondCounts, setInvitationExpiresMillisecondCounts] =
    useState<Array<{ millisecond: number; count: number }>>([]);
  const [invitationTldLengthCounts, setInvitationTldLengthCounts] = useState<
    Array<{ tldLength: number; count: number }>
  >([]);
  const [invitationVisible, setInvitationVisible] =
    useState(invitationListPageSize);
  const [invitationLoadingMore, setInvitationLoadingMore] = useState(false);
  const [invitationStatus, setInvitationStatus] = useState("");
  const invitationRequestRef = useRef(0);
  const invitationSkipNextAutoRef = useRef(false);
  // 🪪 セッション管理とパスワード変更（本人・Cookie セッションのみ）。
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [sessionStatus, setSessionStatus] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  // 🔐 二要素認証（本人・Cookie セッションのみ。秘密鍵と
  // リカバリーコードは発行直後だけ画面に保持する）。
  const [totpStatus, setTotpStatus] = useState<TotpStatus | null>(null);
  const [totpPassword, setTotpPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [totpSecret, setTotpSecret] = useState("");
  const [totpUri, setTotpUri] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [totpMessage, setTotpMessage] = useState("");
  const [auditStatus, setAuditStatus] = useState("");
  // 📊 利用状況の集計（絞り込み条件と結果。owner のみ）。
  // 初回は手動で取得し、一度取得した後は条件変更を自動で反映する。
  const [usageFilters, setUsageFilters] =
    useState<UsageListFilters>(emptyUsageListFilters);
  const debouncedUsageFilters = useDebouncedValue(usageFilters, 300);
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [usageLoaded, setUsageLoaded] = useState(false);
  const [usageLoadFailed, setUsageLoadFailed] = useState(false);
  const [usageVisible, setUsageVisible] = useState(usageListPageSize);
  const [usageLoadingMore, setUsageLoadingMore] = useState(false);
  const [usageStatus, setUsageStatus] = useState("");
  const usageRequestRef = useRef(0);
  const usageSkipNextAutoRef = useRef(false);
  // ⌨️ ショートカット一覧の表示状態と、閉じたときのフォーカス復帰先。
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutReturnFocus = useRef<HTMLElement | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // 🧩 Registry は /api/modules から条件つきで取得する。
  // Marketplace の検索結果で上書きすると、検索のたびに Registry まで絞られる。
  // カテゴリ集計は絞り込み前の全件分が返るため、選択肢は消えない。
  useEffect(() => {
    const controller = new AbortController();
    const params = moduleListParams(debouncedModuleFilters);
    const query = params.toString() ? `?${params.toString()}` : "";
    fetch(`/api/modules${query}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setCatalog(data.modules || []);
        setModuleCategories(data.categories || []);
        setModuleVersions(data.versions || []);
        setModuleCounts(data.counts || null);
        setModuleTotal(data.total ?? (data.modules || []).length);
        setModuleTotalAll(data.totalAll ?? data.total ?? 0);
      })
      .catch((cause) => {
        if ((cause as Error).name !== "AbortError") setCatalog([]);
      });
    return () => controller.abort();
  }, [debouncedModuleFilters, connectionRefresh]);

  useEffect(() => {
    // 📌 連続入力時は前の検索を破棄し、古い結果が新しい結果を上書きしないようにする。
    const controller = new AbortController();
    const params = marketplaceListParams(debouncedMarketFilters);
    const query = params.toString() ? `?${params.toString()}` : "";
    fetch(`/api/marketplace${query}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setMarketplace(data.modules || []);
        setMarketStatus(data.catalog || null);
        setMarketCategories(data.categories || []);
        setMarketTags(data.tags || []);
        setMarketAuthors(data.authors || []);
        setMarketLicenses(data.licenses || []);
        setMarketVersions(data.versions || []);
        setMarketCounts(data.counts || null);
        setMarketTotal(data.total ?? (data.modules || []).length);
        setMarketTotalAll(data.totalAll ?? data.total ?? 0);
      })
      .catch((cause) => {
        if ((cause as Error).name !== "AbortError") {
          setMarketplace(fallbackCatalog);
          setMarketStatus(null);
        }
      });
    return () => controller.abort();
  }, [debouncedMarketFilters, connectionRefresh]);

  // 🏷️ 一覧はキーワード・タグ等で絞り込める。タグ・モジュール集計は
  // 絞り込み前の全件分が返るため、選択肢は絞り込み中も消えない。
  useEffect(() => {
    setRecipeVisible(recipeListPageSize);
  }, [debouncedRecipeFilters]);
  useEffect(() => {
    const controller = new AbortController();
    const params = recipeListParams(debouncedRecipeFilters);
    const query = params.toString() ? `?${params.toString()}` : "";
    fetch(`/api/recipes${query}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setSavedRecipes(data.recipes || []);
        if (!hasRecipeListFilters(debouncedRecipeFilters))
          setAllRecipes(data.recipes || []);
        setRecipeTagCounts(data.tags || []);
        setRecipeModuleCounts(data.modules || []);
        setRecipeCounts(data.counts || null);
        setRecipeTotal(data.total ?? (data.recipes || []).length);
        setRecipeTotalAll(data.totalAll ?? data.total ?? 0);
      })
      .catch((cause) => {
        if ((cause as Error).name !== "AbortError") setSavedRecipes([]);
      });
    return () => controller.abort();
  }, [debouncedRecipeFilters, connectionRefresh]);
  useEffect(() => {
    // 📌 条件変更と接続復帰のどちらでも読み直す。入力はデバウンス済み。
    void refreshHistory(debouncedRunFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionRefresh, debouncedRunFilters]);
  useEffect(() => {
    // 📌 監査ログは初回取得後だけ自動反映し、未取得時の 403 表示を避ける。
    if (!auditLoaded) return;
    if (auditSkipNextAutoRef.current) {
      auditSkipNextAutoRef.current = false;
      return;
    }
    void refreshAuditLog(debouncedAuditFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditLoaded, connectionRefresh, debouncedAuditFilters]);
  useEffect(() => {
    // 📌 APIキー一覧は初回取得後だけ自動反映する。
    if (!apiKeysLoaded) return;
    if (apiKeySkipNextAutoRef.current) {
      apiKeySkipNextAutoRef.current = false;
      return;
    }
    void refreshApiKeys(debouncedApiKeyFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKeysLoaded, connectionRefresh, debouncedApiKeyFilters]);
  useEffect(() => {
    // 📌 メンバー一覧は初回取得後だけ自動反映する。
    if (!membersLoaded) return;
    if (memberSkipNextAutoRef.current) {
      memberSkipNextAutoRef.current = false;
      return;
    }
    void refreshMembers(debouncedMemberFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [membersLoaded, connectionRefresh, debouncedMemberFilters]);
  useEffect(() => {
    // 📌 ジョブ一覧は初回取得後だけ自動反映する。
    if (!jobsLoaded) return;
    if (jobSkipNextAutoRef.current) {
      jobSkipNextAutoRef.current = false;
      return;
    }
    void refreshJobs(debouncedJobFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobsLoaded, connectionRefresh, debouncedJobFilters]);
  useEffect(() => {
    // 📌 Webhook 一覧は対象レシピの初回取得後だけ自動反映する。
    if (!triggersLoaded || !triggerRecipeId) return;
    if (triggerSkipNextAutoRef.current) {
      triggerSkipNextAutoRef.current = false;
      return;
    }
    void refreshTriggers(triggerRecipeId, debouncedWebhookFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [triggersLoaded, connectionRefresh, debouncedWebhookFilters]);
  useEffect(() => {
    // 📌 スケジュール一覧は対象レシピの初回取得後だけ自動反映する。
    if (!schedulesLoaded || !scheduleRecipeId) return;
    if (scheduleSkipNextAutoRef.current) {
      scheduleSkipNextAutoRef.current = false;
      return;
    }
    void refreshSchedules(scheduleRecipeId, debouncedScheduleFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedulesLoaded, connectionRefresh, debouncedScheduleFilters]);
  useEffect(() => {
    // 📌 バージョン履歴は対象レシピの初回取得後だけ自動反映する。
    if (!versionsLoaded || !versionRecipeId) return;
    if (versionSkipNextAutoRef.current) {
      versionSkipNextAutoRef.current = false;
      return;
    }
    void refreshVersions(versionRecipeId, debouncedVersionFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionsLoaded, connectionRefresh, debouncedVersionFilters]);
  useEffect(() => {
    // 📌 招待一覧は初回取得後だけ自動反映する。
    if (!invitationsLoaded) return;
    if (invitationSkipNextAutoRef.current) {
      invitationSkipNextAutoRef.current = false;
      return;
    }
    void refreshInvitations(debouncedInvitationFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationsLoaded, connectionRefresh, debouncedInvitationFilters]);
  useEffect(() => {
    // 📌 利用状況は初回取得後だけ自動反映する。
    if (!usageLoaded) return;
    if (usageSkipNextAutoRef.current) {
      usageSkipNextAutoRef.current = false;
      return;
    }
    void refreshUsage(debouncedUsageFilters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usageLoaded, connectionRefresh, debouncedUsageFilters]);

  function addModule(moduleId: string) {
    // 🔑 採番は現在の編集状態に対して行う。外側の古い一覧で数えると、
    // 削除→再追加や連続クリックで ID が重複し、サーバーに
    // 「node ids must be unique」で拒否される。
    const current = editorHistoryRef.current.present;
    const used = new Set(current.nodes.map((node) => node.id));
    let count =
      current.nodes.filter((node) => node.moduleId === moduleId).length + 1;
    let id = `${moduleId}-${count}`;
    while (used.has(id)) {
      count += 1;
      id = `${moduleId}-${count}`;
    }
    updateEditor({
      ...current,
      nodes: [
        ...current.nodes,
        {
          id,
          moduleId,
          ...(moduleId === "text.context"
            ? { config: { context: current.context } }
            : {}),
          ...(moduleId === "control.branch"
            ? {
                config: {
                  operator: "contains",
                  value: current.branchValue,
                  whenTrue: current.branchWhenTrue,
                  whenFalse: current.branchWhenFalse,
                },
              }
            : {}),
          ...(moduleId === "knowledge.fetch"
            ? { config: { url: current.fetchUrl } }
            : {}),
        },
      ],
    });
  }
  function removeNode(nodeId: string) {
    const current = editorHistoryRef.current.present;
    updateEditor({
      ...current,
      nodes: current.nodes.filter((node) => node.id !== nodeId),
    });
  }
  function moveNode(index: number, direction: -1 | 1) {
    const current = editorHistoryRef.current.present;
    const target = index + direction;
    if (target < 0 || target >= current.nodes.length) return;
    const next = [...current.nodes];
    [next[index], next[target]] = [next[target], next[index]];
    updateEditor({ ...current, nodes: next });
  }
  function updateRecipeFilters(patch: Partial<RecipeListFilters>) {
    setRecipeFilters((current) => ({ ...current, ...patch }));
  }
  function updateModuleFilters(patch: Partial<ModuleListFilters>) {
    setModuleFilters((current) => ({ ...current, ...patch }));
  }
  function updateMarketFilters(patch: Partial<MarketplaceListFilters>) {
    setMarketFilters((current) => ({ ...current, ...patch }));
  }
  // 🧩 「編集中だけ」は編集中レシピを知る画面側で重ねる。
  const visibleCatalog = moduleFilters.inRecipeOnly
    ? catalog.filter((module) =>
        nodes.some((node) => node.moduleId === module.id),
      )
    : catalog;
  function resetRecipe() {
    const current = editorHistoryRef.current.present;
    updateEditor({
      ...current,
      nodes: defaultNodes.map((node) => ({ ...node })),
    });
    setResult(null);
  }
  function recipePayload(): SavedRecipe {
    const name = recipeName.trim() || "Untitled recipe";
    // 🔑 slug 化で情報が落ちる名前には決定的ハッシュを付ける。
    // 付けないと別々のレシピが同じ ID になり、黙って上書きされてしまう。
    // 同じ名前なら同じ ID になり、従来どおり更新として保存できる。
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    let hash = 0;
    for (const char of name)
      hash = (hash * 31 + (char.codePointAt(0) || 0)) >>> 0;
    const id =
      slug && slug === name.toLowerCase().replace(/\s+/g, "-")
        ? slug
        : `${slug || "recipe"}-${hash.toString(36)}`;
    return {
      id,
      name,
      description: t("ブラウザで作成したレシピ"),
      tags: recipeTags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      // ⏱️ 空欄なら省略してサーバー既定に任せ、入力があれば
      // 秒からミリ秒へ換算する（0 は無制限の明示指定）。
      ...(recipeTimeoutSeconds.trim() === ""
        ? {}
        : {
            timeoutMs: Math.round(
              Number(recipeTimeoutSeconds) * 1000,
            ),
          }),
      nodes: nodes.map((node) =>
        node.moduleId === "text.context"
          ? { ...node, config: { context } }
          : node.moduleId === "control.branch"
            ? {
                ...node,
                config: {
                  operator: "contains",
                  value: branchValue,
                  whenTrue: branchWhenTrue,
                  whenFalse: branchWhenFalse,
                },
              }
            : node.moduleId === "knowledge.fetch"
              ? { ...node, config: { url: fetchUrl } }
              : node,
      ),
    };
  }
  async function saveRecipe() {
    setError("");
    // 💾 保存した時点の編集状態を下書きの基準にする。保存中に
    // 続けた編集は、基準と異なる分だけ下書きとして残る。
    const savingState = editorHistoryRef.current.present;
    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(recipePayload()),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("レシピを保存できませんでした"));
      setSavedRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      setAllRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      setDraftBaseState(savingState);
      if (versionRecipeId === data.recipe.id)
        await refreshVersions(data.recipe.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("レシピ保存に失敗しました"),
      );
    }
  }
  // 📄 レシピの複製。認可（owner / editor）はサーバー側で判定し、
  // ここでは結果を一覧へ反映するだけにする。複製先は新しい ID・
  // 第 1 版で、版履歴・トリガー・スケジュールは引き継がれない。
  async function duplicateRecipe(id: string) {
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(id)}/duplicate`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("複製できませんでした"));
      setSavedRecipes((current) => [data.recipe, ...current]);
      setAllRecipes((current) => [data.recipe, ...current]);
      if (data.recipe.tags?.length)
        setRecipeTagCounts((current) => {
          const counts = new Map(current.map((entry) => [entry.tag, entry.count]));
          for (const tag of data.recipe.tags)
            counts.set(tag, (counts.get(tag) || 0) + 1);
          return [...counts.entries()]
            .map(([tag, count]) => ({ tag, count }))
            .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
        });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("複製に失敗しました"));
    }
  }
  // 📌 お気に入り（ピン留め）の付け外し。ワークスペース共有で、認可
  // （owner / editor）はサーバー側で判定する。結果はお気に入り優先・
  // 更新日時の新しい順に並べ直して一覧へ反映する。
  async function togglePin(recipe: SavedRecipe) {
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipe.id)}/pin`,
        {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ pinned: !recipe.pinned }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("ピン留めできませんでした"));
      const apply = (current: SavedRecipe[]) =>
        current
          .map((item) => (item.id === recipe.id ? data.recipe : item))
          .sort(
            (a, b) =>
              Number(b.pinned || false) - Number(a.pinned || false) ||
              (b.updatedAt || "").localeCompare(a.updatedAt || ""),
          );
      setSavedRecipes((current) =>
        recipeFilters.pinnedOnly && !data.recipe.pinned
          ? current.filter((item) => item.id !== recipe.id)
          : apply(current),
      );
      setAllRecipes(apply);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("ピン留めに失敗しました"),
      );
    }
  }
  // 📥 レシピ単体の取り込み。ファイルはブラウザで読み、JSON として送る。
  // 検証・認可・ID 衝突時の改名はすべてサーバー側で行う。
  async function importRecipe() {
    if (!recipeImportFile) return;
    setError("");
    setRecipeImportStatus("");
    try {
      const text = await recipeImportFile.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error(t("レシピファイルが JSON ではありません"));
      }
      const response = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("取り込めませんでした"));
      setSavedRecipes((current) => [data.recipe, ...current]);
      setAllRecipes((current) => [data.recipe, ...current]);
      if (data.recipe.tags?.length)
        setRecipeTagCounts((current) => {
          const counts = new Map(
            current.map((entry) => [entry.tag, entry.count]),
          );
          for (const tag of data.recipe.tags)
            counts.set(tag, (counts.get(tag) || 0) + 1);
          return [...counts.entries()]
            .map(([tag, count]) => ({ tag, count }))
            .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
        });
      setRecipeImportStatus(
        data.renamed
          ? t(
              t("取り込みました。ID が既存と重なったため {sourceId} から {recipeId} へ改名しています。トリガーとスケジュールは含まれていません。"),
              { sourceId: data.sourceId, recipeId: data.recipe.id },
            )
          : t(
              t("取り込みました（{recipeId}）。トリガーとスケジュールは含まれていません。"),
              { recipeId: data.recipe.id },
            ),
      );
      setRecipeImportFile(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("取り込みに失敗しました"),
      );
    }
  }
  async function loadRecipe(id: string) {
    try {
      const response = await fetch(`/api/recipes/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("レシピを読み込めませんでした"));
      // ↩️ 読み込みも編集 1 件として記録し、直前の編集へ戻せるようにする。
      // 保存済みデータ自体は変えない。
      const current = editorHistoryRef.current.present;
      const loadedNodes = (data.recipe.nodes as RecipeNode[]).map((node) => ({
        ...node,
        ...(node.config ? { config: { ...node.config } } : {}),
      }));
      // 💾 text.context の内容も復元する。復元しないと、読み込んだレシピを
      // 保存・実行し直したときに初期値のコンテキストで上書きしてしまう。
      const savedContext = loadedNodes.find(
        (node) => node.moduleId === "text.context" && node.config?.context,
      )?.config?.context;
      // 🔀 条件分岐の設定も復元する。
      const savedBranch = loadedNodes.find(
        (node) => node.moduleId === "control.branch" && node.config,
      )?.config;
      // 🌐 外部データ取得の URL も復元する。
      const savedFetchUrl = loadedNodes.find(
        (node) => node.moduleId === "knowledge.fetch" && node.config?.url,
      )?.config?.url;
      const loadedState: RecipeEditorState = {
        ...current,
        recipeName: data.recipe.name,
        recipeTags: (data.recipe.tags || []).join(", "),
        // ⏱️ タイムアウトも復元する（未指定は空欄＝サーバー既定）。
        recipeTimeoutSeconds:
          data.recipe.timeoutMs === undefined
            ? ""
            : String(data.recipe.timeoutMs / 1000),
        nodes: loadedNodes,
        ...(savedContext ? { context: savedContext } : {}),
        ...(savedBranch?.value ? { branchValue: savedBranch.value } : {}),
        ...(savedBranch?.whenTrue
          ? { branchWhenTrue: savedBranch.whenTrue }
          : {}),
        ...(savedBranch?.whenFalse
          ? { branchWhenFalse: savedBranch.whenFalse }
          : {}),
        ...(savedFetchUrl ? { fetchUrl: savedFetchUrl } : {}),
      };
      // 💾 読み込んだ状態を下書きの基準にし、直前の下書きは消す。
      // 取り消しで直前の編集へ戻れば、その分は再び下書きになる。
      setDraftBaseState(loadedState);
      updateEditor(loadedState);
      setResult(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("レシピ読込に失敗しました"),
      );
    }
  }
  // 🕘 版履歴の閲覧と復元。復元可否（owner / editor）はサーバー側で
  // 判定し、ここでは結果を表示するだけにする。
  function updateVersionFilters(patch: Partial<VersionListFilters>) {
    setVersionFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshVersions(
    recipeId: string,
    filters = versionFilters,
  ) {
    if (!recipeId) {
      versionRequestRef.current += 1;
      setRecipeVersions([]);
      setCurrentVersion(0);
      setVersionsLoaded(false);
      setVersionsLoadFailed(false);
      setVersionTotal(0);
      setVersionTotalAll(0);
      setVersionSourceCounts([]);
      setVersionStateCounts([]);
      setVersionModuleCounts([]);
      setVersionTagCounts([]);
      setVersionDescriptionCounts([]);
      setVersionTagPresenceCounts([]);
      setVersionTimeoutCounts([]);
      setVersionYearCounts([]);
      setVersionLifecycleCounts([]);
      setVersionMonthCounts([]);
      setVersionCategoryCounts([]);
      setVersionSavedYearMonthCounts([]);
      setVersionDetailCategoryCounts([]);
      setVersionSavedWeekdayCounts([]);
      setVersionSavedDayCounts([]);
      setVersionExtendedCategoryCounts([]);
      setVersionSavedHourCounts([]);
      setVersionVisible(versionListPageSize);
      setVersionListStatus("");
      return;
    }
    if (versionListFilterError(filters)) return;
    const requestId = ++versionRequestRef.current;
    setVersionListStatus("");
    try {
      const params = versionListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/versions?${params}`,
      );
      const data = await response.json();
      if (requestId !== versionRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("版履歴を読み込めませんでした"));
      setRecipeVersions(data.versions || []);
      setCurrentVersion(data.currentVersion || 0);
      setVersionTotal(data.total ?? data.versions?.length ?? 0);
      setVersionTotalAll(data.totalAll ?? data.total ?? 0);
      setVersionSourceCounts(data.sources || []);
      setVersionStateCounts(data.states || []);
      setVersionModuleCounts(data.modules || []);
      setVersionTagCounts(data.tags || []);
      setVersionDescriptionCounts(data.descriptions || []);
      setVersionTagPresenceCounts(data.tagPresence || []);
      setVersionTimeoutCounts(data.timeouts || []);
      setVersionYearCounts(data.years || []);
      setVersionLifecycleCounts(data.lifecycles || []);
      setVersionMonthCounts(data.months || []);
      setVersionCategoryCounts(data.categories || []);
      setVersionSavedYearMonthCounts(data.savedYearMonths || []);
      setVersionDetailCategoryCounts(data.detailCategories || []);
      setVersionSavedWeekdayCounts(data.savedWeekdays || []);
      setVersionSavedDayCounts(data.savedDays || []);
      setVersionExtendedCategoryCounts(data.extendedCategories || []);
      setVersionSavedHourCounts(data.savedHours || []);
      setVersionFullCategoryCounts(data.fullCategories || []);
      setVersionSavedMinuteCounts(data.savedMinutes || []);
      setVersionCompleteCategoryCounts(data.completeCategories || []);
      setVersionSavedSecondCounts(data.savedSeconds || []);
      setVersionVisible(versionListPageSize);
      if (!versionsLoaded) versionSkipNextAutoRef.current = true;
      setVersionsLoaded(true);
      setVersionsLoadFailed(false);
      setVersionListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(versionListPageSize, data.versions?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== versionRequestRef.current) return;
      setRecipeVersions([]);
      setCurrentVersion(0);
      setVersionTotal(0);
      setVersionsLoadFailed(true);
      setVersionListStatus(
        cause instanceof Error
          ? cause.message
          : t("版履歴の読込に失敗しました"),
      );
      setError(
        cause instanceof Error ? cause.message : t("版履歴の読込に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreVersions() {
    const nextVisible = versionVisible + versionListPageSize;
    if (nextVisible <= recipeVersions.length || recipeVersions.length >= versionTotal) {
      setVersionVisible(nextVisible);
      setVersionListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, versionTotal),
          total: versionTotal,
          totalAll: versionTotalAll,
        }),
      );
      return;
    }
    setVersionLoadingMore(true);
    try {
      const params = versionListParams(versionFilters, {
        limit: 100,
        offset: recipeVersions.length,
      });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(versionRecipeId)}/versions?${params}`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("版履歴を読み込めませんでした"));
      setRecipeVersions((current) => [...current, ...(data.versions || [])]);
      setCurrentVersion(data.currentVersion ?? currentVersion);
      setVersionTotal(data.total ?? versionTotal);
      setVersionTotalAll(data.totalAll ?? versionTotalAll);
      setVersionSourceCounts(data.sources || versionSourceCounts);
      setVersionStateCounts(data.states || versionStateCounts);
      setVersionModuleCounts(data.modules || versionModuleCounts);
      setVersionTagCounts(data.tags || versionTagCounts);
      setVersionDescriptionCounts(
        data.descriptions || versionDescriptionCounts,
      );
      setVersionTagPresenceCounts(
        data.tagPresence || versionTagPresenceCounts,
      );
      setVersionTimeoutCounts(data.timeouts || versionTimeoutCounts);
      setVersionYearCounts(data.years || versionYearCounts);
      setVersionLifecycleCounts(
        data.lifecycles || versionLifecycleCounts,
      );
      setVersionMonthCounts(data.months || versionMonthCounts);
      setVersionCategoryCounts(data.categories || versionCategoryCounts);
      setVersionSavedYearMonthCounts(
        data.savedYearMonths || versionSavedYearMonthCounts,
      );
      setVersionDetailCategoryCounts(
        data.detailCategories || versionDetailCategoryCounts,
      );
      setVersionSavedWeekdayCounts(
        data.savedWeekdays || versionSavedWeekdayCounts,
      );
      setVersionSavedDayCounts(data.savedDays || versionSavedDayCounts);
      setVersionExtendedCategoryCounts(
        data.extendedCategories || versionExtendedCategoryCounts,
      );
      setVersionSavedHourCounts(data.savedHours || versionSavedHourCounts);
      setVersionFullCategoryCounts(
        data.fullCategories || versionFullCategoryCounts,
      );
      setVersionSavedMinuteCounts(
        data.savedMinutes || versionSavedMinuteCounts,
      );
      setVersionCompleteCategoryCounts(
        data.completeCategories || versionCompleteCategoryCounts,
      );
      setVersionSavedSecondCounts(
        data.savedSeconds || versionSavedSecondCounts,
      );
      setVersionVisible(nextVisible);
      setVersionListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? versionTotal),
          total: data.total ?? versionTotal,
          totalAll: data.totalAll ?? versionTotalAll,
        }),
      );
    } catch (cause) {
      setVersionListStatus(
        cause instanceof Error
          ? cause.message
          : t("版履歴の読込に失敗しました"),
      );
    } finally {
      setVersionLoadingMore(false);
    }
  }
  async function restoreVersion(version: number) {
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(versionRecipeId)}/versions/${version}/restore`,
        { method: "POST" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("復元できませんでした"));
      setSavedRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      await refreshVersions(versionRecipeId);
      await loadRecipe(versionRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("復元に失敗しました"),
      );
    }
  }
  // 📜 検索条件はサーバー側で検証・絞り込みする（UI は条件を渡すだけ）。
  function historyParams(filters = runFilters) {
    return runHistoryParams(filters);
  }
  function updateRunFilters(patch: Partial<RunHistoryFilters>) {
    setRunFilters((current) => ({ ...current, ...patch }));
  }
  // 🔎 選択肢の件数表示。集計が届くまでは名前だけを出す。
  function runCountLabel(
    label: string,
    entries: { count: number }[] | undefined,
    index: number,
  ) {
    const count = entries?.[index]?.count;
    return count === undefined ? label : `${label} (${count})`;
  }
  // 📊 拡張区分の選択肢。詳細区分の順に版の記録あり・なしを並べる。
  const runExtendedCategoryOptions = (
    [
      ["direct-success-demo", t("通常・成功・デモ")],
      ["direct-success-llm", t("通常・成功・LLM")],
      ["direct-failed-demo", t("通常・失敗・デモ")],
      ["direct-failed-llm", t("通常・失敗・LLM")],
      ["webhook-success-demo", t("Webhook・成功・デモ")],
      ["webhook-success-llm", t("Webhook・成功・LLM")],
      ["webhook-failed-demo", t("Webhook・失敗・デモ")],
      ["webhook-failed-llm", t("Webhook・失敗・LLM")],
      ["schedule-success-demo", t("定期実行・成功・デモ")],
      ["schedule-success-llm", t("定期実行・成功・LLM")],
      ["schedule-failed-demo", t("定期実行・失敗・デモ")],
      ["schedule-failed-llm", t("定期実行・失敗・LLM")],
    ] as const
  ).flatMap(([detailCategory, label]) => [
    {
      value: `${detailCategory}-versioned`,
      label: `${label}・${t("版の記録あり")}`,
    },
    {
      value: `${detailCategory}-unversioned`,
      label: `${label}・${t("版の記録なし")}`,
    },
  ]);
  // 📊 全区分の選択肢。拡張区分の順に実行者名の空白あり・なしを並べる。
  const runFullCategoryOptions = runExtendedCategoryOptions.flatMap(
    (option) => [
      {
        value: `${option.value}-spaced`,
        label: `${option.label}・${t("実行者名の空白あり")}`,
      },
      {
        value: `${option.value}-compact`,
        label: `${option.label}・${t("実行者名の空白なし")}`,
      },
    ],
  );
  // 📊 完全区分の選択肢。全区分の順にエラー文の記録あり・なしを並べる。
  const runCompleteCategoryOptions = runFullCategoryOptions.flatMap(
    (option) => [
      {
        value: `${option.value}-with-error`,
        label: `${option.label}・${t("エラー文の記録あり")}`,
      },
      {
        value: `${option.value}-without-error`,
        label: `${option.label}・${t("エラー文の記録なし")}`,
      },
    ],
  );
  async function refreshHistory(filters = runFilters) {
    if (runHistoryFilterError(filters)) return;
    const requestId = ++runHistoryRequestRef.current;
    try {
      const params = runHistoryParams(filters, {
        limit: 100,
        offset: 0,
      });
      const suffix = `?${params}`;
      const statsParams = historyParams(filters);
      const statsSuffix = statsParams.size ? `?${statsParams}` : "";
      const [history, stats] = await Promise.all([
        fetch(`/api/runs${suffix}`).then((response) => response.json()),
        fetch(`/api/runs/stats${statsSuffix}`).then((response) =>
          response.json(),
        ),
      ]);
      if (requestId !== runHistoryRequestRef.current) return;
      setRunHistory(history.runs || []);
      setRunHistoryTotal(history.total ?? history.runs?.length ?? 0);
      setRunHistoryTotalAll(history.totalAll ?? history.total ?? 0);
      if (history.counts) setRunHistoryCounts(history.counts);
      setRunHistoryVisible(runHistoryPageSize);
      setRunRetention(history.retention || null);
      setRunStats(stats.stats || []);
    } catch {
      if (requestId !== runHistoryRequestRef.current) return;
      setRunHistory([]);
      setRunHistoryTotal(0);
      setRunStats([]);
    }
  }
  // 📄 取得済みを広げ、足りなければ既存 API の offset で次を読む。
  async function showMoreRunHistory() {
    const nextVisible = runHistoryVisible + runHistoryPageSize;
    if (nextVisible <= runHistory.length || runHistory.length >= runHistoryTotal) {
      setRunHistoryVisible(nextVisible);
      return;
    }
    setRunHistoryLoadingMore(true);
    try {
      const params = runHistoryParams(runFilters, {
        limit: 100,
        offset: runHistory.length,
      });
      const history = await fetch(`/api/runs?${params}`).then((response) =>
        response.json(),
      );
      setRunHistory((current) => [...current, ...(history.runs || [])]);
      setRunHistoryTotal(history.total ?? runHistoryTotal);
      setRunHistoryTotalAll(history.totalAll ?? runHistoryTotalAll);
      if (history.counts) setRunHistoryCounts(history.counts);
      setRunHistoryVisible(nextVisible);
    } catch {
      // 📌 追加取得に失敗しても、表示中の履歴はそのまま残す。
    } finally {
      setRunHistoryLoadingMore(false);
    }
  }
  async function loadRun(id: string) {
    try {
      const response = await fetch(`/api/runs/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("履歴を読み込めませんでした"));
      setResult({
        ...data.run.result,
        runId: data.run.id,
        createdAt: data.run.createdAt,
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("履歴読込に失敗しました"),
      );
    }
  }
  // 🪝 トリガー管理はサーバー側で owner のみに制限される。
  // ここでは一覧取得・発行・失効を呼ぶだけで、認可は UI に寄せない。
  function updateWebhookFilters(patch: Partial<WebhookListFilters>) {
    setWebhookFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshTriggers(
    recipeId: string,
    filters = webhookFilters,
  ) {
    if (!recipeId) {
      triggerRequestRef.current += 1;
      setTriggers([]);
      setTriggersLoaded(false);
      setTriggersLoadFailed(false);
      setTriggerTotal(0);
      setTriggerTotalAll(0);
      setTriggerStatusCounts([]);
      setTriggerUsageCounts([]);
      setTriggerLifecycleCounts([]);
      setTriggerYearCounts([]);
      setTriggerLastUsedYearCounts([]);
      setTriggerRevokedYearCounts([]);
      setTriggerCreatedMonthCounts([]);
      setTriggerLastUsedMonthCounts([]);
      setTriggerRevokedMonthCounts([]);
      setTriggerStateCategoryCounts([]);
      setTriggerCreatedWeekdayCounts([]);
      setTriggerLastUsedWeekdayCounts([]);
      setTriggerRevokedWeekdayCounts([]);
      setTriggerCreatedDayCounts([]);
      setTriggerLastUsedDayCounts([]);
      setTriggerRevokedDayCounts([]);
      setTriggerDetailCategoryCounts([]);
      setTriggerCreatedHourCounts([]);
      setTriggerLastUsedHourCounts([]);
      setTriggerRevokedHourCounts([]);
      setTriggerExtendedCategoryCounts([]);
      setTriggerCreatedMinuteCounts([]);
      setTriggerLastUsedMinuteCounts([]);
      setTriggerRevokedMinuteCounts([]);
      setTriggerFullCategoryCounts([]);
      setTriggerCreatedSecondCounts([]);
      setTriggerLastUsedSecondCounts([]);
      setTriggerRevokedSecondCounts([]);
      setTriggerVisible(webhookListPageSize);
      setWebhookListStatus("");
      return;
    }
    if (webhookListFilterError(filters)) return;
    const requestId = ++triggerRequestRef.current;
    setWebhookListStatus("");
    try {
      const params = webhookListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/triggers?${params}`,
      );
      const data = await response.json();
      if (requestId !== triggerRequestRef.current) return;
      if (!response.ok)
        throw new Error(
          data.error?.message || t("トリガーを読み込めませんでした"),
        );
      setTriggers(data.triggers || []);
      setTriggerTotal(data.total ?? data.triggers?.length ?? 0);
      setTriggerTotalAll(data.totalAll ?? data.total ?? 0);
      setTriggerStatusCounts(data.statuses || []);
      setTriggerUsageCounts(data.usages || []);
      setTriggerLifecycleCounts(data.lifecycles || []);
      setTriggerYearCounts(data.years || []);
      setTriggerLastUsedYearCounts(data.lastUsedYears || []);
      setTriggerRevokedYearCounts(data.revokedYears || []);
      setTriggerCreatedMonthCounts(data.createdMonths || []);
      setTriggerLastUsedMonthCounts(data.lastUsedMonths || []);
      setTriggerRevokedMonthCounts(data.revokedMonths || []);
      setTriggerStateCategoryCounts(data.stateCategories || []);
      setTriggerCreatedWeekdayCounts(data.createdWeekdays || []);
      setTriggerLastUsedWeekdayCounts(data.lastUsedWeekdays || []);
      setTriggerRevokedWeekdayCounts(data.revokedWeekdays || []);
      setTriggerCreatedDayCounts(data.createdDays || []);
      setTriggerLastUsedDayCounts(data.lastUsedDays || []);
      setTriggerRevokedDayCounts(data.revokedDays || []);
      setTriggerDetailCategoryCounts(data.detailCategories || []);
      setTriggerCreatedHourCounts(data.createdHours || []);
      setTriggerLastUsedHourCounts(data.lastUsedHours || []);
      setTriggerRevokedHourCounts(data.revokedHours || []);
      setTriggerExtendedCategoryCounts(data.extendedCategories || []);
      setTriggerCreatedMinuteCounts(data.createdMinutes || []);
      setTriggerLastUsedMinuteCounts(data.lastUsedMinutes || []);
      setTriggerRevokedMinuteCounts(data.revokedMinutes || []);
      setTriggerFullCategoryCounts(data.fullCategories || []);
      setTriggerCreatedSecondCounts(data.createdSeconds || []);
      setTriggerLastUsedSecondCounts(data.lastUsedSeconds || []);
      setTriggerRevokedSecondCounts(data.revokedSeconds || []);
      setTriggerVisible(webhookListPageSize);
      if (!triggersLoaded) triggerSkipNextAutoRef.current = true;
      setTriggersLoaded(true);
      setTriggersLoadFailed(false);
      setWebhookListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(webhookListPageSize, data.triggers?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== triggerRequestRef.current) return;
      setTriggers([]);
      setTriggerTotal(0);
      setTriggersLoadFailed(true);
      setWebhookListStatus(
        cause instanceof Error
          ? cause.message
          : t("トリガー読込に失敗しました"),
      );
      setError(
        cause instanceof Error
          ? cause.message
          : t("トリガー読込に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreTriggers() {
    const nextVisible = triggerVisible + webhookListPageSize;
    if (nextVisible <= triggers.length || triggers.length >= triggerTotal) {
      setTriggerVisible(nextVisible);
      setWebhookListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, triggerTotal),
          total: triggerTotal,
          totalAll: triggerTotalAll,
        }),
      );
      return;
    }
    setTriggerLoadingMore(true);
    try {
      const params = webhookListParams(webhookFilters, {
        limit: 100,
        offset: triggers.length,
      });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(triggerRecipeId)}/triggers?${params}`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("トリガーを読み込めませんでした"),
        );
      setTriggers((current) => [...current, ...(data.triggers || [])]);
      setTriggerTotal(data.total ?? triggerTotal);
      setTriggerTotalAll(data.totalAll ?? triggerTotalAll);
      setTriggerStatusCounts(data.statuses || triggerStatusCounts);
      setTriggerUsageCounts(data.usages || triggerUsageCounts);
      setTriggerLifecycleCounts(data.lifecycles || triggerLifecycleCounts);
      setTriggerYearCounts(data.years || triggerYearCounts);
      setTriggerLastUsedYearCounts(
        data.lastUsedYears || triggerLastUsedYearCounts,
      );
      setTriggerRevokedYearCounts(
        data.revokedYears || triggerRevokedYearCounts,
      );
      setTriggerCreatedMonthCounts(
        data.createdMonths || triggerCreatedMonthCounts,
      );
      setTriggerLastUsedMonthCounts(
        data.lastUsedMonths || triggerLastUsedMonthCounts,
      );
      setTriggerRevokedMonthCounts(
        data.revokedMonths || triggerRevokedMonthCounts,
      );
      setTriggerStateCategoryCounts(
        data.stateCategories || triggerStateCategoryCounts,
      );
      setTriggerCreatedWeekdayCounts(
        data.createdWeekdays || triggerCreatedWeekdayCounts,
      );
      setTriggerLastUsedWeekdayCounts(
        data.lastUsedWeekdays || triggerLastUsedWeekdayCounts,
      );
      setTriggerRevokedWeekdayCounts(
        data.revokedWeekdays || triggerRevokedWeekdayCounts,
      );
      setTriggerCreatedDayCounts(data.createdDays || triggerCreatedDayCounts);
      setTriggerLastUsedDayCounts(
        data.lastUsedDays || triggerLastUsedDayCounts,
      );
      setTriggerRevokedDayCounts(data.revokedDays || triggerRevokedDayCounts);
      setTriggerDetailCategoryCounts(
        data.detailCategories || triggerDetailCategoryCounts,
      );
      setTriggerCreatedHourCounts(
        data.createdHours || triggerCreatedHourCounts,
      );
      setTriggerLastUsedHourCounts(
        data.lastUsedHours || triggerLastUsedHourCounts,
      );
      setTriggerRevokedHourCounts(
        data.revokedHours || triggerRevokedHourCounts,
      );
      setTriggerExtendedCategoryCounts(
        data.extendedCategories || triggerExtendedCategoryCounts,
      );
      setTriggerCreatedMinuteCounts(
        data.createdMinutes || triggerCreatedMinuteCounts,
      );
      setTriggerLastUsedMinuteCounts(
        data.lastUsedMinutes || triggerLastUsedMinuteCounts,
      );
      setTriggerRevokedMinuteCounts(
        data.revokedMinutes || triggerRevokedMinuteCounts,
      );
      setTriggerFullCategoryCounts(
        data.fullCategories || triggerFullCategoryCounts,
      );
      setTriggerCreatedSecondCounts(
        data.createdSeconds || triggerCreatedSecondCounts,
      );
      setTriggerLastUsedSecondCounts(
        data.lastUsedSeconds || triggerLastUsedSecondCounts,
      );
      setTriggerRevokedSecondCounts(
        data.revokedSeconds || triggerRevokedSecondCounts,
      );
      setTriggerVisible(nextVisible);
      setWebhookListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? triggerTotal),
          total: data.total ?? triggerTotal,
          totalAll: data.totalAll ?? triggerTotalAll,
        }),
      );
    } catch (cause) {
      setWebhookListStatus(
        cause instanceof Error
          ? cause.message
          : t("トリガー読込に失敗しました"),
      );
    } finally {
      setTriggerLoadingMore(false);
    }
  }
  async function issueTrigger() {
    if (!triggerRecipeId || !triggerName.trim()) return;
    setError("");
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(triggerRecipeId)}/triggers`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: triggerName.trim() }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("トリガーを発行できませんでした"));
      // 🔐 生トークンは発行直後のこの表示だけ。再表示はできない。
      setIssuedTrigger({ token: data.token, path: data.path });
      setTriggerName("");
      await refreshTriggers(triggerRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("トリガー発行に失敗しました"),
      );
    }
  }
  async function revokeTrigger(triggerId: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(triggerRecipeId)}/triggers/${encodeURIComponent(triggerId)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("トリガーを失効できませんでした"));
      await refreshTriggers(triggerRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("トリガー失効に失敗しました"),
      );
    }
  }
  // ⏰ スケジュール管理はサーバー側で owner のみに制限される。
  // ここでは一覧取得・登録・有効切替・削除を呼ぶだけにする。
  function updateScheduleFilters(patch: Partial<ScheduleListFilters>) {
    setScheduleFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshSchedules(
    recipeId = scheduleRecipeId,
    filters = scheduleFilters,
  ) {
    if (!recipeId) {
      scheduleRequestRef.current += 1;
      setSchedules([]);
      setSchedulesLoaded(false);
      setSchedulesLoadFailed(false);
      setScheduleTotal(0);
      setScheduleTotalAll(0);
      setScheduleEnabledCounts([]);
      setScheduleLastStatusCounts([]);
      setScheduleErrorPresenceCounts([]);
      setScheduleDueStateCounts([]);
      setScheduleIntervalBandCounts([]);
      setScheduleRunPresenceCounts([]);
      setScheduleYearCounts([]);
      setScheduleLifecycleCounts([]);
      setScheduleUpdatedYearCounts([]);
      setScheduleLastRunYearCounts([]);
      setScheduleEditedPresenceCounts([]);
      setScheduleCategoryCounts([]);
      setScheduleCreatedMonthCounts([]);
      setScheduleUpdatedMonthCounts([]);
      setScheduleLastRunMonthCounts([]);
      setScheduleNextMonthCounts([]);
      setScheduleVisible(scheduleListPageSize);
      setScheduleListStatus("");
      return;
    }
    if (scheduleListFilterError(filters)) return;
    const requestId = ++scheduleRequestRef.current;
    setScheduleListStatus("");
    try {
      const params = scheduleListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/schedules?${params}`,
      );
      const data = await response.json();
      if (requestId !== scheduleRequestRef.current) return;
      if (!response.ok)
        throw new Error(
          data.error?.message || t("スケジュールを読み込めませんでした"),
        );
      setSchedules(data.schedules || []);
      setScheduleTotal(data.total ?? data.schedules?.length ?? 0);
      setScheduleTotalAll(data.totalAll ?? data.total ?? 0);
      setScheduleEnabledCounts(data.enabledStates || []);
      setScheduleLastStatusCounts(data.lastStatuses || []);
      setScheduleErrorPresenceCounts(data.errorPresence || []);
      setScheduleDueStateCounts(data.dueStates || []);
      setScheduleIntervalBandCounts(data.intervalBands || []);
      setScheduleRunPresenceCounts(data.runPresence || []);
      setScheduleYearCounts(data.years || []);
      setScheduleLifecycleCounts(data.lifecycles || []);
      setScheduleUpdatedYearCounts(data.updatedYears || []);
      setScheduleLastRunYearCounts(data.lastRunYears || []);
      setScheduleEditedPresenceCounts(data.editedPresence || []);
      setScheduleCategoryCounts(data.categories || []);
      setScheduleCreatedMonthCounts(data.createdMonths || []);
      setScheduleUpdatedMonthCounts(data.updatedMonths || []);
      setScheduleLastRunMonthCounts(data.lastRunMonths || []);
      setScheduleNextMonthCounts(data.nextMonths || []);
      setScheduleStateCategoryCounts(data.stateCategories || []);
      setScheduleCreatedWeekdayCounts(data.createdWeekdays || []);
      setScheduleUpdatedWeekdayCounts(data.updatedWeekdays || []);
      setScheduleLastRunWeekdayCounts(data.lastRunWeekdays || []);
      setScheduleNextWeekdayCounts(data.nextWeekdays || []);
      setScheduleCreatedDayCounts(data.createdDays || []);
      setScheduleUpdatedDayCounts(data.updatedDays || []);
      setScheduleLastRunDayCounts(data.lastRunDays || []);
      setScheduleNextDayCounts(data.nextDays || []);
      setScheduleDetailCategoryCounts(data.detailCategories || []);
      setScheduleCreatedHourCounts(data.createdHours || []);
      setScheduleUpdatedHourCounts(data.updatedHours || []);
      setScheduleLastRunHourCounts(data.lastRunHours || []);
      setScheduleNextHourCounts(data.nextHours || []);
      setScheduleExtendedCategoryCounts(data.extendedCategories || []);
      setScheduleCreatedMinuteCounts(data.createdMinutes || []);
      setScheduleUpdatedMinuteCounts(data.updatedMinutes || []);
      setScheduleLastRunMinuteCounts(data.lastRunMinutes || []);
      setScheduleNextMinuteCounts(data.nextMinutes || []);
      setScheduleFullCategoryCounts(data.fullCategories || []);
      setScheduleCreatedSecondCounts(data.createdSeconds || []);
      setScheduleUpdatedSecondCounts(data.updatedSeconds || []);
      setScheduleLastRunSecondCounts(data.lastRunSeconds || []);
      setScheduleNextSecondCounts(data.nextSeconds || []);
      setScheduleVisible(scheduleListPageSize);
      if (!schedulesLoaded) scheduleSkipNextAutoRef.current = true;
      setSchedulesLoaded(true);
      setSchedulesLoadFailed(false);
      setScheduleListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(scheduleListPageSize, data.schedules?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== scheduleRequestRef.current) return;
      setSchedules([]);
      setScheduleTotal(0);
      setSchedulesLoadFailed(true);
      setScheduleListStatus(
        cause instanceof Error
          ? cause.message
          : t("スケジュール読込に失敗しました"),
      );
      setError(
        cause instanceof Error
          ? cause.message
          : t("スケジュール読込に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreSchedules() {
    const nextVisible = scheduleVisible + scheduleListPageSize;
    if (nextVisible <= schedules.length || schedules.length >= scheduleTotal) {
      setScheduleVisible(nextVisible);
      setScheduleListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, scheduleTotal),
          total: scheduleTotal,
          totalAll: scheduleTotalAll,
        }),
      );
      return;
    }
    setScheduleLoadingMore(true);
    try {
      const params = scheduleListParams(scheduleFilters, {
        limit: 100,
        offset: schedules.length,
      });
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(scheduleRecipeId)}/schedules?${params}`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("スケジュールを読み込めませんでした"),
        );
      setSchedules((current) => [...current, ...(data.schedules || [])]);
      setScheduleTotal(data.total ?? scheduleTotal);
      setScheduleTotalAll(data.totalAll ?? scheduleTotalAll);
      setScheduleEnabledCounts(data.enabledStates || scheduleEnabledCounts);
      setScheduleLastStatusCounts(
        data.lastStatuses || scheduleLastStatusCounts,
      );
      setScheduleErrorPresenceCounts(
        data.errorPresence || scheduleErrorPresenceCounts,
      );
      setScheduleDueStateCounts(data.dueStates || scheduleDueStateCounts);
      setScheduleIntervalBandCounts(
        data.intervalBands || scheduleIntervalBandCounts,
      );
      setScheduleRunPresenceCounts(
        data.runPresence || scheduleRunPresenceCounts,
      );
      setScheduleYearCounts(data.years || scheduleYearCounts);
      setScheduleLifecycleCounts(data.lifecycles || scheduleLifecycleCounts);
      setScheduleUpdatedYearCounts(
        data.updatedYears || scheduleUpdatedYearCounts,
      );
      setScheduleLastRunYearCounts(
        data.lastRunYears || scheduleLastRunYearCounts,
      );
      setScheduleEditedPresenceCounts(
        data.editedPresence || scheduleEditedPresenceCounts,
      );
      setScheduleCategoryCounts(data.categories || scheduleCategoryCounts);
      setScheduleCreatedMonthCounts(
        data.createdMonths || scheduleCreatedMonthCounts,
      );
      setScheduleUpdatedMonthCounts(
        data.updatedMonths || scheduleUpdatedMonthCounts,
      );
      setScheduleLastRunMonthCounts(
        data.lastRunMonths || scheduleLastRunMonthCounts,
      );
      setScheduleNextMonthCounts(data.nextMonths || scheduleNextMonthCounts);
      setScheduleStateCategoryCounts(
        data.stateCategories || scheduleStateCategoryCounts,
      );
      setScheduleCreatedWeekdayCounts(
        data.createdWeekdays || scheduleCreatedWeekdayCounts,
      );
      setScheduleUpdatedWeekdayCounts(
        data.updatedWeekdays || scheduleUpdatedWeekdayCounts,
      );
      setScheduleLastRunWeekdayCounts(
        data.lastRunWeekdays || scheduleLastRunWeekdayCounts,
      );
      setScheduleNextWeekdayCounts(
        data.nextWeekdays || scheduleNextWeekdayCounts,
      );
      setScheduleCreatedDayCounts(data.createdDays || scheduleCreatedDayCounts);
      setScheduleUpdatedDayCounts(data.updatedDays || scheduleUpdatedDayCounts);
      setScheduleLastRunDayCounts(data.lastRunDays || scheduleLastRunDayCounts);
      setScheduleNextDayCounts(data.nextDays || scheduleNextDayCounts);
      setScheduleDetailCategoryCounts(
        data.detailCategories || scheduleDetailCategoryCounts,
      );
      setScheduleCreatedHourCounts(data.createdHours || scheduleCreatedHourCounts);
      setScheduleUpdatedHourCounts(data.updatedHours || scheduleUpdatedHourCounts);
      setScheduleLastRunHourCounts(data.lastRunHours || scheduleLastRunHourCounts);
      setScheduleNextHourCounts(data.nextHours || scheduleNextHourCounts);
      setScheduleExtendedCategoryCounts(
        data.extendedCategories || scheduleExtendedCategoryCounts,
      );
      setScheduleCreatedMinuteCounts(
        data.createdMinutes || scheduleCreatedMinuteCounts,
      );
      setScheduleUpdatedMinuteCounts(
        data.updatedMinutes || scheduleUpdatedMinuteCounts,
      );
      setScheduleLastRunMinuteCounts(
        data.lastRunMinutes || scheduleLastRunMinuteCounts,
      );
      setScheduleNextMinuteCounts(
        data.nextMinutes || scheduleNextMinuteCounts,
      );
      setScheduleFullCategoryCounts(
        data.fullCategories || scheduleFullCategoryCounts,
      );
      setScheduleCreatedSecondCounts(
        data.createdSeconds || scheduleCreatedSecondCounts,
      );
      setScheduleUpdatedSecondCounts(
        data.updatedSeconds || scheduleUpdatedSecondCounts,
      );
      setScheduleLastRunSecondCounts(
        data.lastRunSeconds || scheduleLastRunSecondCounts,
      );
      setScheduleNextSecondCounts(
        data.nextSeconds || scheduleNextSecondCounts,
      );
      setScheduleVisible(nextVisible);
      setScheduleListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? scheduleTotal),
          total: data.total ?? scheduleTotal,
          totalAll: data.totalAll ?? scheduleTotalAll,
        }),
      );
    } catch (cause) {
      setScheduleListStatus(
        cause instanceof Error
          ? cause.message
          : t("スケジュール読込に失敗しました"),
      );
    } finally {
      setScheduleLoadingMore(false);
    }
  }
  async function createSchedule() {
    const intervalMinutes = Number(scheduleInterval);
    if (
      !scheduleRecipeId ||
      !scheduleName.trim() ||
      !scheduleMessage.trim() ||
      !Number.isInteger(intervalMinutes)
    )
      return;
    setError("");
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(scheduleRecipeId)}/schedules`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            name: scheduleName.trim(),
            message: scheduleMessage.trim(),
            intervalMinutes,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("スケジュールを登録できませんでした"),
        );
      setScheduleName("");
      setScheduleMessage("");
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("スケジュール登録に失敗しました"),
      );
    }
  }
  async function toggleSchedule(schedule: RecipeSchedule) {
    setError("");
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(scheduleRecipeId)}/schedules/${encodeURIComponent(schedule.id)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ enabled: !schedule.enabled }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("スケジュールを変更できませんでした"),
        );
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("スケジュール変更に失敗しました"),
      );
    }
  }
  async function deleteSchedule(scheduleId: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(scheduleRecipeId)}/schedules/${encodeURIComponent(scheduleId)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("スケジュールを削除できませんでした"),
        );
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : t("スケジュール削除に失敗しました"),
      );
    }
  }
  // 💾 バックアップ復元。ファイルはブラウザで読み、JSON として送る。
  // 検証・認可・衝突の扱いはすべてサーバー側で行う。
  async function restoreBackup() {
    if (!backupFile) return;
    setError("");
    setBackupStatus("");
    try {
      const text = await backupFile.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error(t("バックアップファイルが JSON ではありません"));
      }
      const response = await fetch(
        `/api/workspace/restore?mode=${backupMode}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(parsed),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("復元できませんでした"));
      const report = data.restore;
      setBackupStatus(
        t(
          t("復元しました（レシピ: 追加 {recipesImported} / 上書き {recipesOverwritten} / 見送り {recipesSkipped}、スケジュール: 追加 {schedulesImported} / 上書き {schedulesOverwritten} / 見送り {schedulesSkipped}（すべて無効化済み）、履歴: 追加 {runsImported} / 上書き {runsOverwritten} / 見送り {runsSkipped}、不正項目 {rejected} 件は取り込んでいません）。メンバー・API キー・トリガーは復元されません。"),
          {
            recipesImported: report.recipes.imported,
            recipesOverwritten: report.recipes.overwritten,
            recipesSkipped: report.recipes.skipped,
            schedulesImported: report.schedules.imported,
            schedulesOverwritten: report.schedules.overwritten,
            schedulesSkipped: report.schedules.skipped,
            runsImported: report.runs.imported,
            runsOverwritten: report.runs.overwritten,
            runsSkipped: report.runs.skipped,
            rejected: report.rejectedCount,
          },
        ),
      );
      const recipesResponse = await fetch("/api/recipes");
      const recipesData = await recipesResponse.json();
      setSavedRecipes(recipesData.recipes || []);
      setAllRecipes(recipesData.recipes || []);
      await refreshHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("復元に失敗しました"));
    }
  }
  // 🔑 API キーの一覧・発行・失効。スコープ判定はサーバー側で行い、
  // 生のキーは発行直後だけ表示する。
  function updateApiKeyFilters(patch: Partial<ApiKeyListFilters>) {
    setApiKeyFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshApiKeys(filters = apiKeyFilters) {
    if (apiKeyListFilterError(filters)) return;
    const requestId = ++apiKeyRequestRef.current;
    setApiKeyStatus("");
    try {
      const params = apiKeyListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/workspace/api-keys?${params}`);
      const data = await response.json();
      if (requestId !== apiKeyRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("APIキーを取得できませんでした"));
      setApiKeys(data.keys || []);
      setApiKeyTotal(data.total ?? data.keys?.length ?? 0);
      setApiKeyTotalAll(data.totalAll ?? data.total ?? 0);
      setApiKeyScopeCounts(data.scopes || []);
      setApiKeyStatusCounts(data.statuses || []);
      setApiKeyRateLimitCounts(data.rateLimits || []);
      setApiKeyUsageCounts(data.usages || []);
      setApiKeyYearCounts(data.years || []);
      setApiKeyLifecycleCounts(data.lifecycles || []);
      setApiKeyAccessCounts(data.accesses || []);
      setApiKeyLastUsedYearCounts(data.lastUsedYears || []);
      setApiKeyRevokedYearCounts(data.revokedYears || []);
      setApiKeyCategoryCounts(data.categories || []);
      setApiKeyCreatedMonthCounts(data.createdMonths || []);
      setApiKeyLastUsedMonthCounts(data.lastUsedMonths || []);
      setApiKeyRevokedMonthCounts(data.revokedMonths || []);
      setApiKeyStateCategoryCounts(data.stateCategories || []);
      setApiKeyCreatedWeekdayCounts(data.createdWeekdays || []);
      setApiKeyCreatedDayCounts(data.createdDays || []);
      setApiKeyDetailCategoryCounts(data.detailCategories || []);
      setApiKeyCreatedHourCounts(data.createdHours || []);
      setApiKeyExtendedCategoryCounts(data.extendedCategories || []);
      setApiKeyCreatedMinuteCounts(data.createdMinutes || []);
      setApiKeyFullCategoryCounts(data.fullCategories || []);
      setApiKeyCreatedSecondCounts(data.createdSeconds || []);
      setApiKeyCompleteCategoryCounts(data.completeCategories || []);
      setApiKeyCreatedMillisecondCounts(data.createdMilliseconds || []);
      setApiKeyPrefixSuffixLengthCounts(data.prefixSuffixLengths || []);
      setApiKeyVisible(apiKeyListPageSize);
      if (!apiKeysLoaded) apiKeySkipNextAutoRef.current = true;
      setApiKeysLoaded(true);
      setApiKeysLoadFailed(false);
      setApiKeyStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(apiKeyListPageSize, data.keys?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== apiKeyRequestRef.current) return;
      setApiKeys([]);
      setApiKeyTotal(0);
      setApiKeysLoadFailed(true);
      setApiKeyStatus(
        cause instanceof Error ? cause.message : t("APIキー取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreApiKeys() {
    const nextVisible = apiKeyVisible + apiKeyListPageSize;
    if (nextVisible <= apiKeys.length || apiKeys.length >= apiKeyTotal) {
      setApiKeyVisible(nextVisible);
      setApiKeyStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, apiKeyTotal),
          total: apiKeyTotal,
          totalAll: apiKeyTotalAll,
        }),
      );
      return;
    }
    setApiKeyLoadingMore(true);
    try {
      const params = apiKeyListParams(apiKeyFilters, {
        limit: 100,
        offset: apiKeys.length,
      });
      const response = await fetch(`/api/workspace/api-keys?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("APIキーを取得できませんでした"));
      setApiKeys((current) => [...current, ...(data.keys || [])]);
      setApiKeyTotal(data.total ?? apiKeyTotal);
      setApiKeyTotalAll(data.totalAll ?? apiKeyTotalAll);
      setApiKeyScopeCounts(data.scopes || apiKeyScopeCounts);
      setApiKeyStatusCounts(data.statuses || apiKeyStatusCounts);
      setApiKeyRateLimitCounts(data.rateLimits || apiKeyRateLimitCounts);
      setApiKeyUsageCounts(data.usages || apiKeyUsageCounts);
      setApiKeyYearCounts(data.years || apiKeyYearCounts);
      setApiKeyLifecycleCounts(data.lifecycles || apiKeyLifecycleCounts);
      setApiKeyAccessCounts(data.accesses || apiKeyAccessCounts);
      setApiKeyLastUsedYearCounts(
        data.lastUsedYears || apiKeyLastUsedYearCounts,
      );
      setApiKeyRevokedYearCounts(data.revokedYears || apiKeyRevokedYearCounts);
      setApiKeyCategoryCounts(data.categories || apiKeyCategoryCounts);
      setApiKeyCreatedMonthCounts(
        data.createdMonths || apiKeyCreatedMonthCounts,
      );
      setApiKeyLastUsedMonthCounts(
        data.lastUsedMonths || apiKeyLastUsedMonthCounts,
      );
      setApiKeyRevokedMonthCounts(
        data.revokedMonths || apiKeyRevokedMonthCounts,
      );
      setApiKeyStateCategoryCounts(
        data.stateCategories || apiKeyStateCategoryCounts,
      );
      setApiKeyCreatedWeekdayCounts(
        data.createdWeekdays || apiKeyCreatedWeekdayCounts,
      );
      setApiKeyCreatedDayCounts(data.createdDays || apiKeyCreatedDayCounts);
      setApiKeyDetailCategoryCounts(
        data.detailCategories || apiKeyDetailCategoryCounts,
      );
      setApiKeyCreatedHourCounts(
        data.createdHours || apiKeyCreatedHourCounts,
      );
      setApiKeyExtendedCategoryCounts(
        data.extendedCategories || apiKeyExtendedCategoryCounts,
      );
      setApiKeyCreatedMinuteCounts(
        data.createdMinutes || apiKeyCreatedMinuteCounts,
      );
      setApiKeyFullCategoryCounts(
        data.fullCategories || apiKeyFullCategoryCounts,
      );
      setApiKeyCreatedSecondCounts(
        data.createdSeconds || apiKeyCreatedSecondCounts,
      );
      setApiKeyCompleteCategoryCounts(
        data.completeCategories || apiKeyCompleteCategoryCounts,
      );
      setApiKeyCreatedMillisecondCounts(
        data.createdMilliseconds || apiKeyCreatedMillisecondCounts,
      );
      setApiKeyPrefixSuffixLengthCounts(
        data.prefixSuffixLengths || apiKeyPrefixSuffixLengthCounts,
      );
      setApiKeyVisible(nextVisible);
      setApiKeyStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? apiKeyTotal),
          total: data.total ?? apiKeyTotal,
          totalAll: data.totalAll ?? apiKeyTotalAll,
        }),
      );
    } catch (cause) {
      setApiKeyStatus(
        cause instanceof Error ? cause.message : t("APIキー取得に失敗しました"),
      );
    } finally {
      setApiKeyLoadingMore(false);
    }
  }
  async function createApiKey() {
    if (!apiKeyName.trim() || apiKeyScopes.length === 0) return;
    // ⏱️ 空欄は未指定（制限なし）。数値の検証はサーバー側でも行う。
    const rateLimitPerMinute = apiKeyRateLimit.trim()
      ? Number(apiKeyRateLimit.trim())
      : undefined;
    if (
      rateLimitPerMinute !== undefined &&
      (!Number.isInteger(rateLimitPerMinute) ||
        rateLimitPerMinute < 1 ||
        rateLimitPerMinute > 10000)
    ) {
      setError(t("レート制限は 1〜10000 の整数で指定してください。"));
      return;
    }
    setError("");
    try {
      const response = await fetch("/api/workspace/api-keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: apiKeyName.trim(),
          scopes: apiKeyScopes,
          ...(rateLimitPerMinute === undefined
            ? {}
            : { rateLimitPerMinute }),
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("APIキーを発行できませんでした"));
      setIssuedApiKey(data.token);
      setApiKeyName("");
      setApiKeyRateLimit("");
      await refreshApiKeys();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("APIキー発行に失敗しました"),
      );
    }
  }
  async function revokeApiKey(id: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/workspace/api-keys/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("APIキーを失効できませんでした"));
      await refreshApiKeys();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("APIキー失効に失敗しました"),
      );
    }
  }
  // 🪪 自分のセッション一覧・失効とパスワード変更。
  // 未ログインや API キー認証ではサーバーが 401 を返す。
  async function refreshSessions() {
    setSessionStatus("");
    try {
      const response = await fetch("/api/auth/sessions");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("セッションを取得できませんでした"));
      setSessions(data.sessions || []);
      setSessionStatus(
        t("有効期限は発行から {days} 日です（{count} 件）", {
          days: data.sessionTtlDays,
          count: data.sessions?.length || 0,
        }),
      );
    } catch (cause) {
      setSessions([]);
      setSessionStatus(
        cause instanceof Error ? cause.message : t("セッション取得に失敗しました"),
      );
    }
  }
  async function revokeSession(id: string) {
    setError("");
    try {
      const response = await fetch(
        `/api/auth/sessions/${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("セッションを失効できませんでした"));
      await refreshSessions();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("セッション失効に失敗しました"),
      );
    }
  }
  async function revokeOtherSessions() {
    setError("");
    try {
      const response = await fetch("/api/auth/sessions/revoke-others", {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("他のセッションを失効できませんでした"));
      await refreshSessions();
      setSessionStatus(
        t("他のセッション {count} 件を失効しました", {
          count: data.revoked,
        }),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("セッション失効に失敗しました"),
      );
    }
  }
  async function changePassword() {
    if (!currentPassword || newPassword.length < 8) return;
    setError("");
    try {
      const response = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("パスワードを変更できませんでした"));
      setCurrentPassword("");
      setNewPassword("");
      await refreshSessions();
      setSessionStatus(
        t(
          t("パスワードを変更し、他のセッション {count} 件を失効しました"),
          { count: data.revokedSessions },
        ),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("パスワード変更に失敗しました"),
      );
    }
  }
  // 🔐 二要素認証の状態取得と設定・有効化・無効化・再発行。
  // 認可とコード判定はサーバー側で行う。
  async function refreshTotp() {
    try {
      const response = await fetch("/api/auth/totp");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("状態を取得できませんでした"));
      setTotpStatus(data);
      setTotpMessage(
        data.enabled
          ? t("有効です（リカバリーコード残り {count} 件）", {
              count: data.recoveryCodesRemaining,
            })
          : t("無効です"),
      );
    } catch (cause) {
      setTotpStatus(null);
      setTotpMessage(
        cause instanceof Error ? cause.message : t("状態取得に失敗しました"),
      );
    }
  }
  async function totpRequest(path: string, body: unknown) {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok)
      throw new Error(data.error?.message || t("操作に失敗しました"));
    return data;
  }
  async function beginTotpSetup() {
    setError("");
    try {
      const data = await totpRequest("/api/auth/totp/setup", {
        password: totpPassword,
      });
      setTotpSecret(data.secret);
      setTotpUri(data.otpauthUri);
      setRecoveryCodes([]);
      setTotpMessage(
        t("認証アプリへ秘密鍵を登録し、表示された 6 桁コードで有効化してください。秘密鍵はこの画面を離れると再表示されません。"),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("設定開始に失敗しました"));
    }
  }
  async function enableTotp() {
    setError("");
    try {
      const data = await totpRequest("/api/auth/totp/enable", {
        code: totpCode,
      });
      setRecoveryCodes(data.recoveryCodes || []);
      setTotpSecret("");
      setTotpUri("");
      setTotpCode("");
      setTotpMessage(
        t("有効化しました。リカバリーコードはこの画面で一度だけ表示されます。安全な場所へ保管してください。"),
      );
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("有効化に失敗しました"));
    }
  }
  async function disableTotp() {
    setError("");
    try {
      await totpRequest("/api/auth/totp/disable", {
        password: totpPassword,
        code: totpCode,
      });
      setRecoveryCodes([]);
      setTotpCode("");
      setTotpMessage(t("無効化しました。"));
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("無効化に失敗しました"));
    }
  }
  async function regenerateRecoveryCodes() {
    setError("");
    try {
      const data = await totpRequest("/api/auth/totp/recovery-codes", {
        password: totpPassword,
        code: totpCode,
      });
      setRecoveryCodes(data.recoveryCodes || []);
      setTotpCode("");
      setTotpMessage(
        t("リカバリーコードを再発行しました。古いコードは無効です。この画面で一度だけ表示されます。"),
      );
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("再発行に失敗しました"));
    }
  }
  // 📋 監査ログの取得。owner 以外はサーバーが 403 を返す。
  function updateAuditFilters(patch: Partial<AuditLogFilters>) {
    setAuditFilters((current) => {
      const next = { ...current, ...patch };
      // 📌 分類を変えたら、分類外の操作種別は残さない。
      if (
        patch.actionGroup !== undefined &&
        next.action &&
        next.actionGroup &&
        !next.action.startsWith(`${next.actionGroup}.`)
      )
        next.action = "";
      return next;
    });
  }
  async function refreshAuditLog(filters = auditFilters) {
    if (auditLogFilterError(filters)) return;
    const requestId = ++auditRequestRef.current;
    setAuditStatus("");
    try {
      const params = auditLogParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/workspace/audit-log?${params}`);
      const data = await response.json();
      if (requestId !== auditRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("監査ログを取得できませんでした"));
      setAuditEntries(data.entries || []);
      setAuditTotal(data.total ?? data.entries?.length ?? 0);
      setAuditTotalAll(data.totalAll ?? data.total ?? 0);
      setAuditCounts(data.counts ?? null);
      setAuditVisible(auditLogPageSize);
      if (!auditLoaded) auditSkipNextAutoRef.current = true;
      setAuditLoaded(true);
      setAuditLoadFailed(false);
      setAuditStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(auditLogPageSize, data.entries?.length || 0),
          total: data.total,
          totalAll: data.totalAll ?? data.total,
        }),
      );
    } catch (cause) {
      if (requestId !== auditRequestRef.current) return;
      setAuditEntries([]);
      setAuditTotal(0);
      setAuditTotalAll(0);
      setAuditCounts(null);
      setAuditLoadFailed(true);
      setAuditStatus(
        cause instanceof Error ? cause.message : t("監査ログの取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ既存 API の offset で次を読む。
  async function showMoreAuditLog() {
    const nextVisible = auditVisible + auditLogPageSize;
    if (nextVisible <= auditEntries.length || auditEntries.length >= auditTotal) {
      setAuditVisible(nextVisible);
      setAuditStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, auditTotal),
          total: auditTotal,
          totalAll: auditTotalAll,
        }),
      );
      return;
    }
    setAuditLoadingMore(true);
    try {
      const params = auditLogParams(auditFilters, {
        limit: 100,
        offset: auditEntries.length,
      });
      const response = await fetch(`/api/workspace/audit-log?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("監査ログを取得できませんでした"));
      setAuditEntries((current) => [...current, ...(data.entries || [])]);
      setAuditTotal(data.total ?? auditTotal);
      setAuditTotalAll(data.totalAll ?? auditTotalAll);
      if (data.counts) setAuditCounts(data.counts);
      setAuditVisible(nextVisible);
      setAuditStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? auditTotal),
          total: data.total ?? auditTotal,
          totalAll: data.totalAll ?? auditTotalAll,
        }),
      );
    } catch (cause) {
      setAuditStatus(
        cause instanceof Error ? cause.message : t("監査ログの取得に失敗しました"),
      );
    } finally {
      setAuditLoadingMore(false);
    }
  }
  // 👥 メンバー一覧の取得。認可と絞り込みはサーバー側で判定する。
  function updateMemberFilters(patch: Partial<MemberListFilters>) {
    setMemberFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshMembers(filters = memberFilters) {
    if (memberListFilterError(filters)) return;
    const requestId = ++memberRequestRef.current;
    setMemberStatus("");
    try {
      const params = memberListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/workspace/members?${params}`);
      const data = await response.json();
      if (requestId !== memberRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("メンバー一覧を取得できませんでした"));
      setMembers(data.members || []);
      setMemberTotal(data.total ?? data.members?.length ?? 0);
      setMemberTotalAll(data.totalAll ?? data.total ?? 0);
      setMemberRoleCounts(data.roles || []);
      setMemberDomainCounts(data.domains || []);
      setMemberYearCounts(data.years || []);
      setMemberMonthCounts(data.months || []);
      setMemberPrivilegeCounts(data.privileges || []);
      setMemberLifecycleCounts(data.lifecycles || []);
      setMemberYearMonthCounts(data.yearMonths || []);
      setMemberCategoryCounts(data.categories || []);
      setMemberWeekdayCounts(data.weekdays || []);
      setMemberDayCounts(data.days || []);
      setMemberDetailCategoryCounts(data.detailCategories || []);
      setMemberHourCounts(data.hours || []);
      setMemberExtendedCategoryCounts(data.extendedCategories || []);
      setMemberMinuteCounts(data.minutes || []);
      setMemberFullCategoryCounts(data.fullCategories || []);
      setMemberSecondCounts(data.seconds || []);
      setMemberCompleteCategoryCounts(data.completeCategories || []);
      setMemberMillisecondCounts(data.milliseconds || []);
      setMemberTldLengthCounts(data.tldLengths || []);
      setMemberVisible(memberListPageSize);
      if (!membersLoaded) memberSkipNextAutoRef.current = true;
      setMembersLoaded(true);
      setMembersLoadFailed(false);
      setMemberStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(memberListPageSize, data.members?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== memberRequestRef.current) return;
      setMembers([]);
      setMemberTotal(0);
      setMembersLoadFailed(true);
      setMemberStatus(
        cause instanceof Error ? cause.message : t("メンバー一覧の取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreMembers() {
    const nextVisible = memberVisible + memberListPageSize;
    if (nextVisible <= members.length || members.length >= memberTotal) {
      setMemberVisible(nextVisible);
      setMemberStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, memberTotal),
          total: memberTotal,
          totalAll: memberTotalAll,
        }),
      );
      return;
    }
    setMemberLoadingMore(true);
    try {
      const params = memberListParams(memberFilters, {
        limit: 100,
        offset: members.length,
      });
      const response = await fetch(`/api/workspace/members?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("メンバー一覧を取得できませんでした"));
      setMembers((current) => [...current, ...(data.members || [])]);
      setMemberTotal(data.total ?? memberTotal);
      setMemberTotalAll(data.totalAll ?? memberTotalAll);
      setMemberRoleCounts(data.roles || memberRoleCounts);
      setMemberDomainCounts(data.domains || memberDomainCounts);
      setMemberYearCounts(data.years || memberYearCounts);
      setMemberMonthCounts(data.months || memberMonthCounts);
      setMemberPrivilegeCounts(data.privileges || memberPrivilegeCounts);
      setMemberLifecycleCounts(data.lifecycles || memberLifecycleCounts);
      setMemberYearMonthCounts(data.yearMonths || memberYearMonthCounts);
      setMemberCategoryCounts(data.categories || memberCategoryCounts);
      setMemberWeekdayCounts(data.weekdays || memberWeekdayCounts);
      setMemberDayCounts(data.days || memberDayCounts);
      setMemberDetailCategoryCounts(
        data.detailCategories || memberDetailCategoryCounts,
      );
      setMemberHourCounts(data.hours || memberHourCounts);
      setMemberExtendedCategoryCounts(
        data.extendedCategories || memberExtendedCategoryCounts,
      );
      setMemberMinuteCounts(data.minutes || memberMinuteCounts);
      setMemberFullCategoryCounts(
        data.fullCategories || memberFullCategoryCounts,
      );
      setMemberSecondCounts(data.seconds || memberSecondCounts);
      setMemberCompleteCategoryCounts(
        data.completeCategories || memberCompleteCategoryCounts,
      );
      setMemberMillisecondCounts(
        data.milliseconds || memberMillisecondCounts,
      );
      setMemberTldLengthCounts(data.tldLengths || memberTldLengthCounts);
      setMemberVisible(nextVisible);
      setMemberStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? memberTotal),
          total: data.total ?? memberTotal,
          totalAll: data.totalAll ?? memberTotalAll,
        }),
      );
    } catch (cause) {
      setMemberStatus(
        cause instanceof Error ? cause.message : t("メンバー一覧の取得に失敗しました"),
      );
    } finally {
      setMemberLoadingMore(false);
    }
  }
  // ✉️ 招待一覧の取得。認可と絞り込みはサーバー側で判定する。
  function updateInvitationFilters(patch: Partial<InvitationListFilters>) {
    setInvitationFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshInvitations(filters = invitationFilters) {
    if (invitationListFilterError(filters)) return;
    const requestId = ++invitationRequestRef.current;
    setInvitationStatus("");
    try {
      const params = invitationListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/workspace/invitations?${params}`);
      const data = await response.json();
      if (requestId !== invitationRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("招待一覧を取得できませんでした"));
      setInvitations(data.invitations || []);
      setInvitationTotal(data.total ?? data.invitations?.length ?? 0);
      setInvitationTotalAll(data.totalAll ?? data.total ?? 0);
      setInvitationRoleCounts(data.roles || []);
      setInvitationStatusCounts(data.statuses || []);
      setInvitationDomainCounts(data.domains || []);
      setInvitationCreatedCounts(data.createdRecords || []);
      setInvitationYearCounts(data.years || []);
      setInvitationLifecycleCounts(data.lifecycles || []);
      setInvitationExpiryYearCounts(data.expiryYears || []);
      setInvitationCategoryCounts(data.categories || []);
      setInvitationCreatedMonthCounts(data.createdMonths || []);
      setInvitationExpiresMonthCounts(data.expiresMonths || []);
      setInvitationStateCategoryCounts(data.stateCategories || []);
      setInvitationCreatedWeekdayCounts(data.createdWeekdays || []);
      setInvitationExpiresWeekdayCounts(data.expiresWeekdays || []);
      setInvitationCreatedDayCounts(data.createdDays || []);
      setInvitationExpiresDayCounts(data.expiresDays || []);
      setInvitationDetailCategoryCounts(data.detailCategories || []);
      setInvitationCreatedHourCounts(data.createdHours || []);
      setInvitationExpiresHourCounts(data.expiresHours || []);
      setInvitationExtendedCategoryCounts(data.extendedCategories || []);
      setInvitationCreatedMinuteCounts(data.createdMinutes || []);
      setInvitationExpiresMinuteCounts(data.expiresMinutes || []);
      setInvitationFullCategoryCounts(data.fullCategories || []);
      setInvitationCreatedSecondCounts(data.createdSeconds || []);
      setInvitationExpiresSecondCounts(data.expiresSeconds || []);
      setInvitationCompleteCategoryCounts(data.completeCategories || []);
      setInvitationCreatedMillisecondCounts(data.createdMilliseconds || []);
      setInvitationExpiresMillisecondCounts(data.expiresMilliseconds || []);
      setInvitationTldLengthCounts(data.tldLengths || []);
      setInvitationVisible(invitationListPageSize);
      if (!invitationsLoaded) invitationSkipNextAutoRef.current = true;
      setInvitationsLoaded(true);
      setInvitationsLoadFailed(false);
      setInvitationStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(invitationListPageSize, data.invitations?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== invitationRequestRef.current) return;
      setInvitations([]);
      setInvitationTotal(0);
      setInvitationsLoadFailed(true);
      setInvitationStatus(
        cause instanceof Error ? cause.message : t("招待一覧の取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreInvitations() {
    const nextVisible = invitationVisible + invitationListPageSize;
    if (nextVisible <= invitations.length || invitations.length >= invitationTotal) {
      setInvitationVisible(nextVisible);
      setInvitationStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, invitationTotal),
          total: invitationTotal,
          totalAll: invitationTotalAll,
        }),
      );
      return;
    }
    setInvitationLoadingMore(true);
    try {
      const params = invitationListParams(invitationFilters, {
        limit: 100,
        offset: invitations.length,
      });
      const response = await fetch(`/api/workspace/invitations?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("招待一覧を取得できませんでした"));
      setInvitations((current) => [...current, ...(data.invitations || [])]);
      setInvitationTotal(data.total ?? invitationTotal);
      setInvitationTotalAll(data.totalAll ?? invitationTotalAll);
      setInvitationRoleCounts(data.roles || invitationRoleCounts);
      setInvitationStatusCounts(data.statuses || invitationStatusCounts);
      setInvitationDomainCounts(data.domains || invitationDomainCounts);
      setInvitationCreatedCounts(
        data.createdRecords || invitationCreatedCounts,
      );
      setInvitationYearCounts(data.years || invitationYearCounts);
      setInvitationLifecycleCounts(
        data.lifecycles || invitationLifecycleCounts,
      );
      setInvitationExpiryYearCounts(
        data.expiryYears || invitationExpiryYearCounts,
      );
      setInvitationCategoryCounts(
        data.categories || invitationCategoryCounts,
      );
      setInvitationCreatedMonthCounts(
        data.createdMonths || invitationCreatedMonthCounts,
      );
      setInvitationExpiresMonthCounts(
        data.expiresMonths || invitationExpiresMonthCounts,
      );
      setInvitationStateCategoryCounts(
        data.stateCategories || invitationStateCategoryCounts,
      );
      setInvitationCreatedWeekdayCounts(
        data.createdWeekdays || invitationCreatedWeekdayCounts,
      );
      setInvitationExpiresWeekdayCounts(
        data.expiresWeekdays || invitationExpiresWeekdayCounts,
      );
      setInvitationCreatedDayCounts(
        data.createdDays || invitationCreatedDayCounts,
      );
      setInvitationExpiresDayCounts(
        data.expiresDays || invitationExpiresDayCounts,
      );
      setInvitationDetailCategoryCounts(
        data.detailCategories || invitationDetailCategoryCounts,
      );
      setInvitationCreatedHourCounts(
        data.createdHours || invitationCreatedHourCounts,
      );
      setInvitationExpiresHourCounts(
        data.expiresHours || invitationExpiresHourCounts,
      );
      setInvitationExtendedCategoryCounts(
        data.extendedCategories || invitationExtendedCategoryCounts,
      );
      setInvitationCreatedMinuteCounts(
        data.createdMinutes || invitationCreatedMinuteCounts,
      );
      setInvitationExpiresMinuteCounts(
        data.expiresMinutes || invitationExpiresMinuteCounts,
      );
      setInvitationFullCategoryCounts(
        data.fullCategories || invitationFullCategoryCounts,
      );
      setInvitationCreatedSecondCounts(
        data.createdSeconds || invitationCreatedSecondCounts,
      );
      setInvitationExpiresSecondCounts(
        data.expiresSeconds || invitationExpiresSecondCounts,
      );
      setInvitationCompleteCategoryCounts(
        data.completeCategories || invitationCompleteCategoryCounts,
      );
      setInvitationCreatedMillisecondCounts(
        data.createdMilliseconds || invitationCreatedMillisecondCounts,
      );
      setInvitationExpiresMillisecondCounts(
        data.expiresMilliseconds || invitationExpiresMillisecondCounts,
      );
      setInvitationTldLengthCounts(
        data.tldLengths || invitationTldLengthCounts,
      );
      setInvitationVisible(nextVisible);
      setInvitationStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? invitationTotal),
          total: data.total ?? invitationTotal,
          totalAll: data.totalAll ?? invitationTotalAll,
        }),
      );
    } catch (cause) {
      setInvitationStatus(
        cause instanceof Error ? cause.message : t("招待一覧の取得に失敗しました"),
      );
    } finally {
      setInvitationLoadingMore(false);
    }
  }
  // 📊 利用状況の集計取得。owner 以外はサーバーが 403 を返す。
  function updateUsageFilters(patch: Partial<UsageListFilters>) {
    setUsageFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshUsage(filters = usageFilters) {
    if (usageListFilterError(filters)) return;
    const requestId = ++usageRequestRef.current;
    setUsageStatus("");
    try {
      const params = usageListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/workspace/usage?${params}`);
      const data = await response.json();
      if (requestId !== usageRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("利用状況を取得できませんでした"));
      const summary = (data.usage || null) as UsageSummary | null;
      setUsage(summary);
      setUsageVisible(usageListPageSize);
      if (!usageLoaded) usageSkipNextAutoRef.current = true;
      setUsageLoaded(true);
      setUsageLoadFailed(false);
      const entryTotal =
        (summary?.counts.members.total || 0) +
        (summary?.counts.apiKeys.total || 0);
      const entryTotalAll =
        (summary?.counts.members.totalAll || 0) +
        (summary?.counts.apiKeys.totalAll || 0);
      setUsageStatus(
        t(
          "{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件 · 全 {count} 回の実行を集計）",
          {
            shown: Math.min(
              usageListPageSize,
              (summary?.members.length || 0) + (summary?.apiKeys.length || 0),
            ),
            total: entryTotal,
            totalAll: entryTotalAll,
            count: summary?.totals.total || 0,
          },
        ),
      );
    } catch (cause) {
      if (requestId !== usageRequestRef.current) return;
      setUsage(null);
      setUsageLoadFailed(true);
      setUsageStatus(
        cause instanceof Error ? cause.message : t("利用状況の取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  // offset はメンバー・API キーの各一覧へ同じ値を適用する。
  async function showMoreUsage() {
    if (!usage) return;
    const entryTotal =
      usage.counts.members.total + usage.counts.apiKeys.total;
    const fetched = usage.members.length + usage.apiKeys.length;
    const nextVisible = usageVisible + usageListPageSize;
    if (nextVisible <= fetched || fetched >= entryTotal) {
      setUsageVisible(nextVisible);
      setUsageStatus(
        t(
          "{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件 · 全 {count} 回の実行を集計）",
          {
            shown: Math.min(nextVisible, entryTotal),
            total: entryTotal,
            totalAll:
              usage.counts.members.totalAll + usage.counts.apiKeys.totalAll,
            count: usage.totals.total,
          },
        ),
      );
      return;
    }
    setUsageLoadingMore(true);
    try {
      const offset = Math.max(usage.members.length, usage.apiKeys.length);
      const params = usageListParams(usageFilters, { limit: 100, offset });
      const response = await fetch(`/api/workspace/usage?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("利用状況を取得できませんでした"));
      const summary = data.usage as UsageSummary;
      setUsage((current) =>
        current
          ? {
              ...summary,
              members: [...current.members, ...summary.members],
              apiKeys: [...current.apiKeys, ...summary.apiKeys],
            }
          : summary,
      );
      setUsageVisible(nextVisible);
      setUsageStatus(
        t(
          "{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件 · 全 {count} 回の実行を集計）",
          {
            shown: Math.min(nextVisible, entryTotal),
            total: entryTotal,
            totalAll:
              summary.counts.members.totalAll +
              summary.counts.apiKeys.totalAll,
            count: summary.totals.total,
          },
        ),
      );
    } catch (cause) {
      setUsageStatus(
        cause instanceof Error ? cause.message : t("利用状況の取得に失敗しました"),
      );
    } finally {
      setUsageLoadingMore(false);
    }
  }
  // 📋 ジョブ履歴の取得。絞り込みはサーバー側で判定し、
  // 保持ポリシーも一緒に表示する。
  function updateJobFilters(patch: Partial<JobListFilters>) {
    setJobFilters((current) => ({ ...current, ...patch }));
  }
  async function refreshJobs(filters = jobFilters) {
    if (jobListFilterError(filters)) return;
    const requestId = ++jobRequestRef.current;
    setJobListStatus("");
    try {
      const params = jobListParams(filters, { limit: 100, offset: 0 });
      const response = await fetch(`/api/jobs?${params}`);
      const data = await response.json();
      if (requestId !== jobRequestRef.current) return;
      if (!response.ok)
        throw new Error(data.error?.message || t("ジョブ履歴を取得できませんでした"));
      setJobHistory(data.jobs || []);
      setJobTotal(data.total ?? data.jobs?.length ?? 0);
      setJobTotalAll(data.totalAll ?? data.total ?? 0);
      setJobStatusCounts(data.statuses || []);
      setJobErrorCounts(data.errorCodes || []);
      setJobActorCounts(data.actorKinds || []);
      setJobRecipeCounts(data.recipes || []);
      setJobErrorPresenceCounts(data.errorPresence || []);
      setJobStageCounts(data.stages || []);
      setJobLifecycleCounts(data.lifecycles || []);
      setJobCancelRequestCounts(data.cancelRequests || []);
      setJobYearCounts(data.years || []);
      setJobActorRoleCounts(data.actorRoles || []);
      setJobStartedPresenceCounts(data.startedPresence || []);
      setJobFinishedPresenceCounts(data.finishedPresence || []);
      setJobCategoryCounts(data.categories || []);
      setJobCreatedMonthCounts(data.createdMonths || []);
      setJobStartedMonthCounts(data.startedMonths || []);
      setJobFinishedMonthCounts(data.finishedMonths || []);
      setJobStateCategoryCounts(data.stateCategories || []);
      setJobCreatedWeekdayCounts(data.createdWeekdays || []);
      setJobStartedWeekdayCounts(data.startedWeekdays || []);
      setJobFinishedWeekdayCounts(data.finishedWeekdays || []);
      setJobCreatedDayCounts(data.createdDays || []);
      setJobStartedDayCounts(data.startedDays || []);
      setJobFinishedDayCounts(data.finishedDays || []);
      setJobDetailCategoryCounts(data.detailCategories || []);
      setJobCreatedHourCounts(data.createdHours || []);
      setJobStartedHourCounts(data.startedHours || []);
      setJobFinishedHourCounts(data.finishedHours || []);
      setJobExtendedCategoryCounts(data.extendedCategories || []);
      setJobCreatedMinuteCounts(data.createdMinutes || []);
      setJobStartedMinuteCounts(data.startedMinutes || []);
      setJobFinishedMinuteCounts(data.finishedMinutes || []);
      setJobFullCategoryCounts(data.fullCategories || []);
      setJobCreatedSecondCounts(data.createdSeconds || []);
      setJobStartedSecondCounts(data.startedSeconds || []);
      setJobFinishedSecondCounts(data.finishedSeconds || []);
      setJobRetention(data.retention || null);
      setJobVisible(jobListPageSize);
      if (!jobsLoaded) jobSkipNextAutoRef.current = true;
      setJobsLoaded(true);
      setJobsLoadFailed(false);
      setJobListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(jobListPageSize, data.jobs?.length || 0),
          total: data.total,
          totalAll: data.totalAll,
        }),
      );
    } catch (cause) {
      if (requestId !== jobRequestRef.current) return;
      setJobHistory([]);
      setJobTotal(0);
      setJobsLoadFailed(true);
      setJobListStatus(
        cause instanceof Error ? cause.message : t("ジョブ履歴の取得に失敗しました"),
      );
    }
  }
  // 📄 取得済みを広げ、足りなければ API の offset で次を読む。
  async function showMoreJobs() {
    const nextVisible = jobVisible + jobListPageSize;
    if (nextVisible <= jobHistory.length || jobHistory.length >= jobTotal) {
      setJobVisible(nextVisible);
      setJobListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, jobTotal),
          total: jobTotal,
          totalAll: jobTotalAll,
        }),
      );
      return;
    }
    setJobLoadingMore(true);
    try {
      const params = jobListParams(jobFilters, {
        limit: 100,
        offset: jobHistory.length,
      });
      const response = await fetch(`/api/jobs?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("ジョブ履歴を取得できませんでした"));
      setJobHistory((current) => [...current, ...(data.jobs || [])]);
      setJobTotal(data.total ?? jobTotal);
      setJobTotalAll(data.totalAll ?? jobTotalAll);
      setJobStatusCounts(data.statuses || jobStatusCounts);
      setJobErrorCounts(data.errorCodes || jobErrorCounts);
      setJobActorCounts(data.actorKinds || jobActorCounts);
      setJobRecipeCounts(data.recipes || jobRecipeCounts);
      setJobErrorPresenceCounts(data.errorPresence || jobErrorPresenceCounts);
      setJobStageCounts(data.stages || jobStageCounts);
      setJobLifecycleCounts(data.lifecycles || jobLifecycleCounts);
      setJobCancelRequestCounts(
        data.cancelRequests || jobCancelRequestCounts,
      );
      setJobCategoryCounts(data.categories || jobCategoryCounts);
      setJobCreatedMonthCounts(data.createdMonths || jobCreatedMonthCounts);
      setJobStartedMonthCounts(data.startedMonths || jobStartedMonthCounts);
      setJobFinishedMonthCounts(
        data.finishedMonths || jobFinishedMonthCounts,
      );
      setJobStateCategoryCounts(
        data.stateCategories || jobStateCategoryCounts,
      );
      setJobCreatedWeekdayCounts(
        data.createdWeekdays || jobCreatedWeekdayCounts,
      );
      setJobStartedWeekdayCounts(
        data.startedWeekdays || jobStartedWeekdayCounts,
      );
      setJobFinishedWeekdayCounts(
        data.finishedWeekdays || jobFinishedWeekdayCounts,
      );
      setJobCreatedDayCounts(data.createdDays || jobCreatedDayCounts);
      setJobStartedDayCounts(data.startedDays || jobStartedDayCounts);
      setJobFinishedDayCounts(data.finishedDays || jobFinishedDayCounts);
      setJobDetailCategoryCounts(
        data.detailCategories || jobDetailCategoryCounts,
      );
      setJobCreatedHourCounts(data.createdHours || jobCreatedHourCounts);
      setJobStartedHourCounts(data.startedHours || jobStartedHourCounts);
      setJobFinishedHourCounts(data.finishedHours || jobFinishedHourCounts);
      setJobExtendedCategoryCounts(
        data.extendedCategories || jobExtendedCategoryCounts,
      );
      setJobCreatedMinuteCounts(
        data.createdMinutes || jobCreatedMinuteCounts,
      );
      setJobStartedMinuteCounts(
        data.startedMinutes || jobStartedMinuteCounts,
      );
      setJobFinishedMinuteCounts(
        data.finishedMinutes || jobFinishedMinuteCounts,
      );
      setJobFullCategoryCounts(
        data.fullCategories || jobFullCategoryCounts,
      );
      setJobCreatedSecondCounts(
        data.createdSeconds || jobCreatedSecondCounts,
      );
      setJobStartedSecondCounts(
        data.startedSeconds || jobStartedSecondCounts,
      );
      setJobFinishedSecondCounts(
        data.finishedSeconds || jobFinishedSecondCounts,
      );
      setJobRetention(data.retention || jobRetention);
      setJobVisible(nextVisible);
      setJobListStatus(
        t("{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）", {
          shown: Math.min(nextVisible, data.total ?? jobTotal),
          total: data.total ?? jobTotal,
          totalAll: data.totalAll ?? jobTotalAll,
        }),
      );
    } catch (cause) {
      setJobListStatus(
        cause instanceof Error ? cause.message : t("ジョブ履歴の取得に失敗しました"),
      );
    } finally {
      setJobLoadingMore(false);
    }
  }
  async function pollJob(id: string) {
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || t("ジョブ状態を取得できませんでした"),
        );
      const current = data.job as JobView;
      setJob(current);
      notifyJob(current);
      if (current.status === "completed" && current.result) {
        setResult(current.result);
        await refreshHistory();
      } else if (current.status === "queued" || current.status === "running")
        window.setTimeout(() => void pollJob(id), 700);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : t("ジョブ状態取得に失敗しました"),
      );
    }
  }
  function watchJob(id: string) {
    const source = new EventSource(
      `/api/jobs/${encodeURIComponent(id)}/events`,
    );
    source.onmessage = (event) => {
      const current = JSON.parse(event.data) as JobView;
      setJob(current);
      notifyJob(current);
      if (current.status === "completed" && current.result) {
        setResult(current.result);
        source.close();
        void refreshHistory();
      } else if (current.status === "failed" || current.status === "cancelled") {
        source.close();
        void refreshJobs();
      }
    };
    // 📡 SSE が使えない環境ではポーリングへ切り替える。
    source.onerror = () => {
      source.close();
      void pollJob(id);
    };
  }
  async function startAsyncJob() {
    if (!message.trim() || nodes.length === 0) return;
    setError("");
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, recipe: recipePayload() }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || t("ジョブを開始できませんでした"));
      setJob(data.job);
      watchJob(data.job.id);
    } catch (cause) {
      notifyRun("failed");
      setError(
        cause instanceof Error ? cause.message : t("非同期実行に失敗しました"),
      );
    }
  }
  async function runRecipe() {
    if (!message.trim() || loading || nodes.length === 0) return;
    setLoading(true);
    setError("");
    const recipe = recipePayload();
    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, recipe }),
      });
      const data = (await response.json()) as RunResult & {
        error?: { message?: string };
      };
      // ⚠️ サーバーのエラーは { error: { code, message } } 形式。
      // data.error 自体を Error に渡すと "[object Object]" と表示される。
      if (!response.ok)
        throw new Error(data.error?.message || t("レシピ実行に失敗しました"));
      setResult(data);
      notifyRun("completed", data.runId);
      await refreshHistory();
    } catch (cause) {
      notifyRun("failed");
      setError(cause instanceof Error ? cause.message : t("不明なエラーです"));
    } finally {
      setLoading(false);
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    void runRecipe();
  }
  // ⌨️ 一覧を開くときは現在のフォーカスを覚え、閉じたらそこへ戻す。
  function openShortcuts() {
    shortcutReturnFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setShortcutsOpen(true);
  }
  function closeShortcuts() {
    setShortcutsOpen(false);
    shortcutReturnFocus.current?.focus();
  }
  function focusShortcutTarget(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    target.focus({ preventScroll: true });
  }
  // ⌨️ 判定は shortcuts.ts に集約し、ここでは画面操作へ振り分ける。
  // 入力中は Ctrl / Cmd 付きの実行・保存と Esc 以外を受け付けない。
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const action = shortcutAction(event);
      if (!action) return;
      if (action === "close-help" && !shortcutsOpen) return;
      event.preventDefault();
      // 📌 一覧表示中は閉じる操作だけを受け付け、背後の画面を操作しない。
      if (
        shortcutsOpen &&
        action !== "close-help" &&
        action !== "toggle-help"
      )
        return;
      switch (action) {
        case "toggle-help":
          if (shortcutsOpen) closeShortcuts();
          else openShortcuts();
          break;
        case "close-help":
          closeShortcuts();
          break;
        case "run":
          void runRecipe();
          break;
        case "run-background":
          if (!loading && job?.status !== "running" && job?.status !== "queued")
            void startAsyncJob();
          break;
        case "save":
          void saveRecipe();
          break;
        case "undo-recipe":
          undoRecipeEdit();
          break;
        case "redo-recipe":
          redoRecipeEdit();
          break;
        case "focus-message":
          focusShortcutTarget("message");
          break;
        case "focus-recipe-search":
          focusShortcutTarget("recipe-search");
          break;
        case "focus-history-search":
          focusShortcutTarget("history-search");
          break;
        case "toggle-theme":
          setTheme((current) => (current === "dark" ? "light" : "dark"));
          break;
        case "cycle-density":
          setDensity((current) => nextDensity(current));
          break;
        case "toggle-locale":
          setLocale((current) => (current === "ja" ? "en" : "ja"));
          break;
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
  const shortcutRows: { keys: string; description: string }[] = [
    { keys: "?", description: t("ショートカット一覧を開く") },
    { keys: "Ctrl / Cmd + /", description: t("ショートカット一覧を開く") },
    { keys: "Esc", description: t("ショートカット一覧を閉じる") },
    { keys: "Ctrl / Cmd + Enter", description: t("レシピを実行") },
    {
      keys: "Ctrl / Cmd + Shift + Enter",
      description: t("バックグラウンド実行"),
    },
    { keys: "Ctrl / Cmd + S", description: t("レシピを保存") },
    {
      keys: "Ctrl / Cmd + Z",
      description: t("レシピ編集を取り消す"),
    },
    {
      keys: "Ctrl / Cmd + Shift + Z / Ctrl / Cmd + Y",
      description: t("レシピ編集をやり直す"),
    },
    { keys: "Alt + M", description: t("メッセージへ移動") },
    { keys: "Alt + R", description: t("保存済みレシピ検索へ移動") },
    { keys: "Alt + H / /", description: t("実行履歴検索へ移動") },
    { keys: "Alt + T", description: t("テーマを切り替える") },
    { keys: "Alt + D", description: t("表示密度を切り替える") },
    { keys: "Alt + L", description: t("表示言語を切り替える") },
  ];

  return {
    addModule,
    allRecipes,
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
    auditCounts,
    auditEntries,
    auditFilters,
    auditLoadFailed,
    auditLoaded,
    auditLoadingMore,
    auditStatus,
    auditTotal,
    auditVisible,
    backupFile,
    backupMode,
    backupStatus,
    beginTotpSetup,
    branchValue,
    branchWhenFalse,
    branchWhenTrue,
    changePassword,
    closeShortcuts,
    connection,
    context,
    createApiKey,
    createSchedule,
    currentPassword,
    currentVersion,
    dateLocale,
    deleteSchedule,
    density,
    disableTotp,
    discardDraft,
    draftStatus,
    draftStatusText,
    duplicateRecipe,
    editorHistory,
    enableTotp,
    error,
    fetchUrl,
    historyParams,
    importRecipe,
    installPrompt,
    installToHomeScreen,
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
    issueTrigger,
    issuedApiKey,
    issuedTrigger,
    job,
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
    loadRecipe,
    loadRun,
    loading,
    locale,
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
    message,
    moduleCategories,
    moduleCounts,
    moduleFilters,
    moduleTotal,
    moduleTotalAll,
    moduleVersions,
    moveNode,
    newPassword,
    nodes,
    notificationPermission,
    notificationsEnabled,
    openShortcuts,
    recipeCounts,
    recipeFilters,
    recipeImportFile,
    recipeImportStatus,
    recipeModuleCounts,
    recipeName,
    recipeTagCounts,
    recipeTags,
    recipeTimeoutSeconds,
    recipeTotal,
    recipeTotalAll,
    recipeVersions,
    recipeVisible,
    recoveryCodes,
    redoRecipeEdit,
    refreshApiKeys,
    refreshAuditLog,
    refreshInvitations,
    refreshJobs,
    refreshMembers,
    refreshSchedules,
    refreshSessions,
    refreshTotp,
    refreshTriggers,
    refreshUsage,
    refreshVersions,
    regenerateRecoveryCodes,
    removeNode,
    resetRecipe,
    restoreBackup,
    restoreVersion,
    result,
    revokeApiKey,
    revokeOtherSessions,
    revokeSession,
    revokeTrigger,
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
    saveRecipe,
    savedRecipes,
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
    sessionStatus,
    sessions,
    setApiKeyFilters,
    setApiKeyName,
    setApiKeyRateLimit,
    setApiKeyScopes,
    setAuditFilters,
    setBackupFile,
    setBackupMode,
    setCurrentPassword,
    setDensity,
    setInvitationFilters,
    setIssuedTrigger,
    setJob,
    setJobFilters,
    setLocale,
    setMarketFilters,
    setMemberFilters,
    setMessage,
    setModuleFilters,
    setNewPassword,
    setRecipeFilters,
    setRecipeImportFile,
    setRecipeVisible,
    setRunFilters,
    setScheduleFilters,
    setScheduleInterval,
    setScheduleMessage,
    setScheduleName,
    setScheduleRecipeId,
    setTheme,
    setTotpCode,
    setTotpPassword,
    setTriggerName,
    setTriggerRecipeId,
    setUsageFilters,
    setVersionFilters,
    setVersionRecipeId,
    setWebhookFilters,
    shortcutRows,
    shortcutsOpen,
    showMoreApiKeys,
    showMoreAuditLog,
    showMoreInvitations,
    showMoreJobs,
    showMoreMembers,
    showMoreRunHistory,
    showMoreSchedules,
    showMoreTriggers,
    showMoreUsage,
    showMoreVersions,
    startAsyncJob,
    submit,
    t,
    theme,
    toggleNotifications,
    togglePin,
    toggleSchedule,
    totpCode,
    totpMessage,
    totpPassword,
    totpSecret,
    totpStatus,
    totpUri,
    triggerCreatedDayCounts,
    triggerCreatedHourCounts,
    triggerCreatedMinuteCounts,
    triggerCreatedMonthCounts,
    triggerCreatedSecondCounts,
    triggerCreatedWeekdayCounts,
    triggerDetailCategoryCounts,
    triggerExtendedCategoryCounts,
    triggerFullCategoryCounts,
    triggerLastUsedDayCounts,
    triggerLastUsedHourCounts,
    triggerLastUsedMinuteCounts,
    triggerLastUsedMonthCounts,
    triggerLastUsedSecondCounts,
    triggerLastUsedWeekdayCounts,
    triggerLastUsedYearCounts,
    triggerLifecycleCounts,
    triggerLoadingMore,
    triggerName,
    triggerRecipeId,
    triggerRevokedDayCounts,
    triggerRevokedHourCounts,
    triggerRevokedMinuteCounts,
    triggerRevokedMonthCounts,
    triggerRevokedSecondCounts,
    triggerRevokedWeekdayCounts,
    triggerRevokedYearCounts,
    triggerStateCategoryCounts,
    triggerStatusCounts,
    triggerTotal,
    triggerTotalAll,
    triggerUsageCounts,
    triggerVisible,
    triggerYearCounts,
    triggers,
    triggersLoadFailed,
    triggersLoaded,
    undoRecipeEdit,
    updateApiKeyFilters,
    updateAuditFilters,
    updateEditorField,
    updateInvitationFilters,
    updateJobFilters,
    updateMarketFilters,
    updateMemberFilters,
    updateModuleFilters,
    updateRecipeFilters,
    updateRunFilters,
    updateScheduleFilters,
    updateUsageFilters,
    updateVersionFilters,
    updateWebhookFilters,
    usage,
    usageFilters,
    usageLoadFailed,
    usageLoaded,
    usageLoadingMore,
    usageStatus,
    usageVisible,
    verifyConnection,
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
    visibleCatalog,
    webhookFilters,
    webhookListStatus,
  };
}

// 📌 パネルへ渡す画面状態の型。実体は useAppView の戻り値から決まる。
export type AppView = ReturnType<typeof useAppView>;
