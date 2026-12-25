// 🖥️ レシピ編集画面
// Module Registry からモジュールを組み合わせてレシピを作り、
// 同期実行・バックグラウンド実行・保存・履歴参照を行う画面。

import { FormEvent, useEffect, useRef, useState } from "react";
import { initialLocale, localeStorageKey, translate } from "./i18n";
import type { Locale } from "./i18n";
import { applyTheme, initialTheme, themeStorageKey } from "./theme";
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
import type { DraftRecipeNode, RecipeDraftState } from "./draft";
import {
  checkServerConnection,
  initialConnectionState,
  nextConnectionState,
  recoveredNoticeMs,
} from "./connection";
import type { ConnectionEvent, ConnectionState } from "./connection";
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
  activeRunHistoryFilterCount,
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryPageSize,
  runHistoryParams,
  runHistoryPeriodRange,
} from "./run-history";
import type { RunHistoryFilters, RunHistoryPeriod } from "./run-history";
import {
  activeAuditLogFilterCount,
  auditLogActions,
  auditLogFilterError,
  auditLogPageSize,
  auditLogParams,
  auditLogPeriodRange,
  emptyAuditLogFilters,
} from "./audit-log";
import type { AuditLogFilters, AuditLogPeriod } from "./audit-log";
import {
  activeRecipeListFilterCount,
  emptyRecipeListFilters,
  hasRecipeListFilters,
  recipeListFilterError,
  recipeListPageSize,
  recipeListParams,
  recipeListPeriodRange,
} from "./recipe-list";
import type { RecipeListFilters, RecipeListPeriod } from "./recipe-list";
import {
  activeMarketplaceListFilterCount,
  activeModuleListFilterCount,
  emptyMarketplaceListFilters,
  emptyModuleListFilters,
  marketplaceListFilterError,
  marketplaceListParams,
  moduleListFilterError,
  moduleListParams,
} from "./module-list";
import type {
  MarketplaceListFilters,
  ModuleListFilters,
} from "./module-list";
import {
  activeMemberListFilterCount,
  emptyMemberListFilters,
  memberListFilterError,
  memberListPageSize,
  memberListParams,
  memberListPeriodRange,
} from "./member-list";
import type { MemberListFilters, MemberListPeriod } from "./member-list";
import {
  activeApiKeyListFilterCount,
  apiKeyListFilterError,
  apiKeyListPageSize,
  apiKeyListParams,
  apiKeyListPeriodRange,
  emptyApiKeyListFilters,
} from "./api-key-list";
import type { ApiKeyListFilters, ApiKeyListPeriod } from "./api-key-list";
import {
  activeInvitationListFilterCount,
  emptyInvitationListFilters,
  invitationListFilterError,
  invitationListPageSize,
  invitationListParams,
  invitationListPeriodRange,
} from "./invitation-list";
import type {
  InvitationListFilters,
  InvitationListPeriod,
} from "./invitation-list";
import {
  activeJobListFilterCount,
  emptyJobListFilters,
  jobListFilterError,
  jobListPageSize,
  jobListParams,
  jobListPeriodRange,
} from "./job-list";
import type { JobListFilters, JobListPeriod } from "./job-list";
import {
  activeScheduleListFilterCount,
  emptyScheduleListFilters,
  scheduleListFilterError,
  scheduleListPageSize,
  scheduleListParams,
  scheduleListPeriodRange,
} from "./schedule-list";
import type {
  ScheduleListFilters,
  ScheduleListPeriod,
} from "./schedule-list";
import {
  activeWebhookListFilterCount,
  emptyWebhookListFilters,
  webhookListFilterError,
  webhookListPageSize,
  webhookListParams,
  webhookListPeriodRange,
} from "./webhook-list";
import type {
  WebhookListFilters,
  WebhookListPeriod,
} from "./webhook-list";
import {
  activeUsageListFilterCount,
  emptyUsageListFilters,
  usageListFilterError,
  usageListPageSize,
  usageListParams,
  usageListPeriodRange,
} from "./usage-list";
import type { UsageListFilters, UsageListPeriod } from "./usage-list";
import {
  activeVersionListFilterCount,
  emptyVersionListFilters,
  versionListFilterError,
  versionListPageSize,
  versionListParams,
  versionListPeriodRange,
} from "./version-list";
import type { VersionListFilters, VersionListPeriod } from "./version-list";

// ⏳ 検索入力のデバウンス
// 1 文字ごとの再取得を避け、入力が止まってから検索する。
// 初期値はそのまま使うため、最初の表示は遅らせない。
function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

type CatalogModule = {
  id: string;
  moduleId?: string;
  name?: string;
  version?: string;
  category: string;
  description: string;
  author?: string;
  license?: string;
  repository?: string;
  tags?: string[];
  source?: "bundled" | "external";
  available?: boolean;
};
type MarketplaceStatus = {
  external: "disabled" | "ok" | "failed";
  externalCount: number;
  rejectedCount: number;
};
type RecipeNode = DraftRecipeNode;
type SavedRecipe = {
  id: string;
  name: string;
  description: string;
  // 🏷️ 整理・検索用のタグ。
  tags?: string[];
  // ⏱️ 実行タイムアウト（ミリ秒）。省略時はサーバー既定、0 は無制限。
  timeoutMs?: number;
  nodes: RecipeNode[];
  updatedAt?: string;
  // 🕘 保存済みレシピの現在の版。
  version?: number;
  // 📌 ワークスペース共有のお気に入り（ピン留め）。
  pinned?: boolean;
};
// 🔢 レシピ一覧の選択肢の件数（絞り込み前の全件から数える）。
type RecipeListCounts = {
  pinned: number;
  unpinned: number;
  withTags: number;
  withoutTags: number;
  withDescription: number;
  withoutDescription: number;
  timeout: { set: number; unlimited: number; default: number };
  years: {
    created: { year: number; count: number }[];
    updated: { year: number; count: number }[];
  };
  lastSource: { save: number; restore: number };
  moduleReuse: { reused: number; single: number };
  lifecycles: {
    pinnedDescribed: number;
    pinnedUndescribed: number;
    unpinnedDescribed: number;
    unpinnedUndescribed: number;
  };
  months: {
    created: { month: number; count: number }[];
    updated: { month: number; count: number }[];
  };
  categories: {
    pinnedSet: number;
    pinnedUnlimited: number;
    pinnedDefault: number;
    unpinnedSet: number;
    unpinnedUnlimited: number;
    unpinnedDefault: number;
  };
  yearMonths: {
    created: { yearMonth: string; count: number }[];
    updated: { yearMonth: string; count: number }[];
  };
  weekdays: {
    created: { weekday: number; count: number }[];
    updated: { weekday: number; count: number }[];
  };
  detailCategories: { value: string; count: number }[];
  days: {
    created: { day: number; count: number }[];
    updated: { day: number; count: number }[];
  };
  extendedCategories: { value: string; count: number }[];
  hours: {
    created: { hour: number; count: number }[];
    updated: { hour: number; count: number }[];
  };
};
// 🔢 モジュール一覧の選択肢の件数（絞り込み前の全件から数える）。
type ModuleListCounts = {
  shapes: {
    multiMulti: number;
    multiSingle: number;
    multiNone: number;
    singleMulti: number;
    singleSingle: number;
    singleNone: number;
    noneMulti: number;
    noneSingle: number;
    noneNone: number;
  };
  detailCategories: {
    requiredJsonText: number;
    requiredJsonNoText: number;
    requiredNoJsonText: number;
    requiredNoJsonNoText: number;
    optionalJsonText: number;
    optionalJsonNoText: number;
    optionalNoJsonText: number;
    optionalNoJsonNoText: number;
  };
  extendedCategories: { value: string; count: number }[];
  idSegments: { segments: number; count: number }[];
  profiles: {
    requiredJson: number;
    requiredText: number;
    optionalJson: number;
    optionalText: number;
  };
  portTypes: { text: number; json: number };
  requiredInput: { with: number; without: number };
  inputPortTypes: { text: number; json: number };
  outputPortTypes: { text: number; json: number };
};
// 🔢 マーケットプレイスの選択肢の件数（絞り込み前の全件から数える）。
type MarketplaceListCounts = {
  shapes: {
    multiMulti: number;
    multiSingle: number;
    multiNone: number;
    singleMulti: number;
    singleSingle: number;
    singleNone: number;
    noneMulti: number;
    noneSingle: number;
    noneNone: number;
  };
  source: { bundled: number; external: number };
  available: { available: number; unavailable: number };
  tags: { with: number; without: number };
  linked: { with: number; without: number };
  requiredInput: { with: number; without: number };
  detailCategories: {
    bundledAvailableTagged: number;
    bundledAvailableUntagged: number;
    bundledUnavailableTagged: number;
    bundledUnavailableUntagged: number;
    externalAvailableTagged: number;
    externalAvailableUntagged: number;
    externalUnavailableTagged: number;
    externalUnavailableUntagged: number;
  };
  extendedCategories: { value: string; count: number }[];
  idSegments: { segments: number; count: number }[];
  profiles: {
    bundledAvailable: number;
    bundledUnavailable: number;
    externalAvailable: number;
    externalUnavailable: number;
  };
};
type RecipeVersion = {
  version: number;
  savedAt: string;
  source: "save" | "restore";
  restoredFromVersion?: number;
  recipe: SavedRecipe;
};
type RunStep = {
  moduleId: string;
  durationMs: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
};
type RunResult = {
  output?: { markdown?: string };
  mode?: "demo" | "llm";
  steps?: RunStep[];
  runId?: string;
  createdAt?: string;
};
type RunSummary = {
  id: string;
  recipeId: string;
  message: string;
  createdAt: string;
  status?: "success" | "failed";
  error?: string;
  // ⏱️ タイムアウト失敗の識別。
  errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  source?: "webhook" | "schedule";
  // 👤 実行者の識別情報（秘密情報は含まない）。
  actor?: {
    kind: string;
    id?: string;
    name?: string;
    prefix?: string;
    role?: string;
  };
  // 🕘 保存済みレシピの実行では実行時点の版が残る。
  recipeVersion?: number;
  result: RunResult;
};
// 🧹 実行履歴の保持ポリシーと整理の記録（0 はその上限の無効化）。
type RunRetention = {
  maxRuns: number;
  retentionDays: number;
  totalPruned: number;
  lastPrune: {
    at: string;
    removed: number;
    removedByAge: number;
    removedByCount: number;
    kept: number;
  } | null;
};
// 🔎 履歴の選択肢件数。絞り込み前の全件からサーバーが数える。
type RunHistoryCounts = {
  statuses: { status: string; count: number }[];
  modes: { mode: string; count: number }[];
  sources: { source: string; count: number }[];
  actorKinds: { kind: string; count: number }[];
  errorCodes: { errorCode: string; count: number }[];
  recipes: { recipeId: string; count: number }[];
  modules: { moduleId: string; count: number }[];
  errorPresence: { hasError: boolean; count: number }[];
  versionPresence: { hasRecipeVersion: boolean; count: number }[];
  roles: { role: string; count: number }[];
  years: { year: number; count: number }[];
  resultKinds: { resultKind: string; count: number }[];
  months: { month: number; count: number }[];
  originKinds: { originKind: string; count: number }[];
  yearMonths: { yearMonth: string; count: number }[];
  weekdays: { weekday: number; count: number }[];
  detailCategories: { detailCategory: string; count: number }[];
  days: { day: number; count: number }[];
  extendedCategories: { extendedCategory: string; count: number }[];
  hours: { hour: number; count: number }[];
  fullCategories: { fullCategory: string; count: number }[];
  minutes: { minute: number; count: number }[];
};
type RecipeStats = {
  recipeId: string;
  total: number;
  success: number;
  failed: number;
  successRate: number;
  lastRunAt: string;
  averageDurationMs: number;
};
type WebhookTrigger = {
  id: string;
  recipeId: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
type RecipeSchedule = {
  id: string;
  recipeId: string;
  name: string;
  message: string;
  intervalMinutes: number;
  enabled: boolean;
  nextRunAt: string;
  lastRunAt?: string;
  lastStatus?: "success" | "failed" | "skipped";
};
// 🔑 API キーのスコープ（権限範囲）。判定はサーバー側で行う。
type ApiKeyScope = "read" | "run" | "write" | "admin";
type ApiKeyView = {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  // ⏱️ 1 分あたりの上限。null は制限なし。
  rateLimitPerMinute: number | null;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
const apiKeyScopeOptions: { scope: ApiKeyScope; label: string }[] = [
  { scope: "read", label: "読み取り（read）" },
  { scope: "run", label: "実行（run、読み取り含む）" },
  { scope: "write", label: "書き込み（write、読み取り含む）" },
  { scope: "admin", label: "管理（admin、全権）" },
];
// 🪪 自分のセッション（認可はサーバー側で判定し、API キーでは扱えない）。
type SessionView = {
  id: string;
  current: boolean;
  createdAt: string | null;
  lastUsedAt: string | null;
  expiresAt: string;
  userAgent: string | null;
};
// 🔐 二要素認証の状態（秘密鍵・リカバリーコードは含まない）。
type TotpStatus = {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesRemaining: number;
  setupPending: boolean;
};
// ✉️ 招待一覧の公開形。トークン等の秘密値は含まれない。
type WorkspaceInvitation = {
  email: string;
  name: string;
  role: "editor" | "viewer";
  createdAt: string | null;
  expiresAt: string;
  status: "active" | "expired";
};
type WorkspaceMember = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "editor" | "viewer";
  createdAt: string;
};
type AuditEntry = {
  id: string;
  createdAt: string;
  action: string;
  actor: { id: string; name: string; role: string } | null;
  target?: string;
  detail?: string;
};
// 📊 利用状況の集計（owner のみ。認可はサーバー側で判定）。
type UsageBucket = {
  total: number;
  success: number;
  failed: number;
  successRate: number;
  averageDurationMs: number;
  lastRunAt: string | null;
  modes: { demo: number; llm: number };
};
type UsageSummary = {
  period: { from: string | null; to: string | null };
  totals: UsageBucket;
  members: Array<
    UsageBucket & { userId: string; name: string; role: string | null }
  >;
  apiKeys: Array<
    UsageBucket & { apiKeyId: string; name: string; prefix: string | null }
  >;
  unattributed: UsageBucket & {
    byKind: Array<{ kind: string; total: number }>;
  };
  counts: {
    members: { total: number; totalAll: number };
    apiKeys: { total: number; totalAll: number };
    actorKinds: Array<{ kind: string; count: number }>;
    statuses: Array<{ status: string; count: number }>;
    modes: Array<{ mode: string; count: number }>;
    sources?: Array<{ source: string; count: number }>;
    errorCodes?: Array<{ errorCode: string; count: number }>;
    recipes?: Array<{ recipeId: string; count: number }>;
    modules?: Array<{ moduleId: string; count: number }>;
    roles?: Array<{ role: string; count: number }>;
    errorPresence?: Array<{ hasError: boolean; count: number }>;
    versionPresence?: Array<{
      hasRecipeVersion: boolean;
      count: number;
    }>;
    outcomes?: Array<{ outcome: string; count: number }>;
    lastRunYears?: Array<{ year: number; count: number }>;
    categories?: Array<{ category: string; count: number }>;
    lastRunMonths?: Array<{ month: string; count: number }>;
    stateCategories?: Array<{ stateCategory: string; count: number }>;
    lastRunWeekdays?: Array<{ weekday: number; count: number }>;
    lastRunDays?: Array<{ day: number; count: number }>;
    detailCategories?: Array<{ detailCategory: string; count: number }>;
    lastRunHours?: Array<{ hour: number; count: number }>;
    firstRunHours?: Array<{ hour: number; count: number }>;
    extendedCategories?: Array<{
      extendedCategory: string;
      count: number;
    }>;
    lastRunMinutes?: Array<{ minute: number; count: number }>;
    firstRunMinutes?: Array<{ minute: number; count: number }>;
  };
};
type JobView = {
  id: string;
  recipeId?: string;
  recipeName?: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  message?: string;
  createdAt?: string;
  startedAt?: string;
  finishedAt?: string;
  actor?: { kind: string; name?: string };
  progress?: { percent: number; stage: string; message: string };
  result?: RunResult;
  error?: { code: string; message: string };
};
// 🧹 終了済みジョブの保持ポリシーと整理の記録（0 はその上限の無効化）。
type JobRetention = {
  maxJobs: number;
  retentionDays: number;
  totalPruned: number;
  lastPrune: { at: string; removed: number; kept: number } | null;
};

// 📋 API 未接続時のフォールバック表示（標準レシピの 4 モジュール）。
const fallbackCatalog: CatalogModule[] = [
  {
    id: "input.message",
    category: "入力",
    description: "ユーザーの指示を受け取る",
  },
  {
    id: "text.context",
    category: "知識",
    description: "背景コンテキストを追加する",
  },
  {
    id: "ai.respond",
    category: "推論",
    description: "LLMまたはデモエンジンで回答する",
  },
  {
    id: "output.markdown",
    category: "出力",
    description: "結果を表示用テキストにする",
  },
];
const defaultNodes: RecipeNode[] = [
  { id: "input-1", moduleId: "input.message" },
  { id: "respond-1", moduleId: "ai.respond" },
  { id: "output-1", moduleId: "output.markdown" },
];
// ↩️ 取り消し・やり直しと下書き自動保存の対象になる編集中の
// レシピ状態。保存済みデータではなく画面の入力だけを持ち、
// 実行用メッセージはレシピの一部ではないため含めない。
type RecipeEditorState = RecipeDraftState;
// 💾 下書きの状態表示。復元できたか・保存できたかが分かるようにする。
type DraftStatus =
  | { kind: "clean" | "pending" | "invalid" | "unavailable" }
  | { kind: "saved" | "restored"; savedAt: string };

export default function App() {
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

  return (
    <div className="shell">
      {/* ♿ キーボード操作でヘッダーの切替を飛ばして本文へ移れるようにする */}
      <a className="skip-link" href="#main-content">
        {t("本文へスキップ")}
      </a>
      <header className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true">
            m
          </span>
          <div>
            <strong>mojuleagent</strong>
            <small>compose intelligence from modules</small>
          </div>
        </div>
        <span className="status">standalone MVP</span>
        <div
          className="display-switches"
          role="group"
          aria-label={t("表示設定")}
        >
          {installPrompt && (
            <button
              type="button"
              className="shortcut-button"
              onClick={() => void installToHomeScreen()}
            >
              {t("ホーム画面に追加")}
            </button>
          )}
          <button
            type="button"
            className="shortcut-button"
            aria-pressed={notificationsEnabled}
            disabled={notificationPermission === "unsupported"}
            title={t(
              "画面を離れている間に実行が終わったらブラウザ通知で知らせます",
            )}
            onClick={() => void toggleNotifications()}
          >
            {notificationPermission === "unsupported"
              ? t("完了通知は未対応")
              : notificationPermission === "denied" && !notificationsEnabled
                ? t("完了通知がブロックされています")
                : notificationsEnabled
                  ? t("完了通知オン")
                  : t("完了通知を有効化")}
          </button>
          <button
            type="button"
            className="shortcut-button"
            aria-haspopup="dialog"
            aria-expanded={shortcutsOpen}
            aria-keyshortcuts="?"
            title={t("ショートカット一覧を開く")}
            onClick={openShortcuts}
          >
            {t("ショートカット")}
          </button>
          <label className="theme-switch">
            {t("テーマ")}
            <select
              aria-label={t("テーマ")}
              value={theme}
              onChange={(event) => setTheme(event.target.value as Theme)}
            >
              <option value="light">{t("ライト")}</option>
              <option value="dark">{t("ダーク")}</option>
            </select>
          </label>
          <label className="density-switch">
            {t("表示密度")}
            <select
              aria-label={t("表示密度")}
              value={density}
              onChange={(event) =>
                setDensity(event.target.value as Density)
              }
            >
              <option value="spacious">{t("ゆったり")}</option>
              <option value="standard">{t("標準")}</option>
              <option value="compact">{t("コンパクト")}</option>
            </select>
          </label>
          <label className="locale-switch">
            {t("表示言語")}
            <select
              aria-label={t("表示言語")}
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
            >
              <option value="ja">日本語</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </header>
      {connection !== "online" && (
        <div
          className={`connection-banner connection-${connection}`}
          role={connection === "offline" ? "alert" : "status"}
          aria-live={connection === "offline" ? "assertive" : "polite"}
        >
          <p>
            {connection === "offline"
              ? t(
                  "接続が切れています。編集と下書きの自動保存は続けられますが、保存・実行・一覧の更新は接続が戻るまでできません。",
                )
              : connection === "checking"
                ? t("接続を確認しています…")
                : t("接続が戻りました。一覧を読み直しています。")}
          </p>
          {connection === "offline" && (
            <button type="button" onClick={() => void verifyConnection()}>
              {t("再試行")}
            </button>
          )}
        </div>
      )}
      {shortcutsOpen && (
        <div
          className="shortcut-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeShortcuts();
          }}
        >
          <div
            className="shortcut-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcut-title"
            aria-describedby="shortcut-description"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              event.preventDefault();
              event.currentTarget
                .querySelector<HTMLButtonElement>("button")
                ?.focus();
            }}
          >
            <div className="shortcut-dialog-head">
              <h2 id="shortcut-title">{t("キーボードショートカット")}</h2>
              <button type="button" autoFocus onClick={closeShortcuts}>
                {t("閉じる")}
              </button>
            </div>
            <p id="shortcut-description">
              {t("入力中は通常のキー入力を優先し、Ctrl / Cmd 付きの実行・保存と、レシピ編集欄での取り消し・やり直しだけが効きます。")}
            </p>
            <dl className="shortcut-list">
              {shortcutRows.map((row) => (
                <div key={`${row.keys}-${row.description}`}>
                  <dt>
                    <kbd>{row.keys}</kbd>
                  </dt>
                  <dd>{row.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
      <main id="main-content" tabIndex={-1}>
        <section className="hero" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">MODULE AGENT</p>
          <h1 id="page-title">
            {t("AIを、")}
            <em>{t("組み合わせる")}</em>
            <br />
            {t("システムへ。")}
          </h1>
          <p className="lead">
            {t("知識・機能・推論を小さなモジュールとして扱い、目的に合わせてレシピを組み替える独立型エージェントです。")}
          </p>
        </div>
        <div className="recipe" aria-labelledby="live-recipe-title">
          <h2 id="live-recipe-title">LIVE RECIPE</h2>
          <ol className="flow">
            {nodes.length === 0 ? (
              <li className="flow-empty">{t("モジュールを追加してください")}</li>
            ) : (
              nodes.map((node, index) => (
                <li className="node" key={node.id}>
                  <b>{node.moduleId}</b>
                  {index < nodes.length - 1 && <i aria-hidden="true">→</i>}
                </li>
              ))
            )}
          </ol>
          <p>
            {t("レジストリの「追加」ボタンから、実行順にモジュールを組み合わせられます。")}
          </p>
        </div>
        </section>
        <section className="workspace" aria-label={t("レシピ作成")}>
          <aside aria-labelledby="module-registry-title">
          <div className="section-title">
            <h2 id="module-registry-title">MODULE REGISTRY</h2>
            <b>{visibleCatalog.length} modules</b>
          </div>
          <div className="history-tools">
            <input
              type="search"
              autoComplete="off"
              aria-label={t("モジュール検索")}
              placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
              value={moduleFilters.query}
              onChange={(event) =>
                updateModuleFilters({ query: event.target.value })
              }
            />
            <select
              aria-label={t("モジュール検索の対象")}
              value={moduleFilters.match}
              onChange={(event) =>
                updateModuleFilters({ match: event.target.value })
              }
            >
              <option value="all">{t("検索対象すべて")}</option>
              <option value="name">{t("名前だけ")}</option>
              <option value="description">{t("説明だけ")}</option>
              <option value="id">{t("IDだけ")}</option>
              <option value="category">{t("カテゴリだけ")}</option>
              <option value="port">{t("ポートだけ")}</option>
            </select>
            <select
              aria-label={t("カテゴリで絞り込み")}
              value={moduleFilters.category}
              onChange={(event) =>
                updateModuleFilters({ category: event.target.value })
              }
            >
              <option value="">{t("カテゴリすべて")}</option>
              {moduleCategories.map((entry) => (
                <option key={entry.category} value={entry.category}>
                  {t(entry.category)}（{entry.count}）
                </option>
              ))}
            </select>
            <select
              aria-label={t("除外カテゴリで絞り込み")}
              value={moduleFilters.excludeCategory}
              onChange={(event) =>
                updateModuleFilters({ excludeCategory: event.target.value })
              }
            >
              <option value="">{t("除外カテゴリなし")}</option>
              {moduleCategories.map((entry) => (
                <option key={entry.category} value={entry.category}>
                  {t(entry.category)}（{entry.count}）
                </option>
              ))}
            </select>
            <select
              aria-label={t("ポート型で絞り込み")}
              value={moduleFilters.portType}
              onChange={(event) =>
                updateModuleFilters({ portType: event.target.value })
              }
            >
              <option value="">{t("ポート型すべて")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.portTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.portTypes.json}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("除外ポート型で絞り込み")}
              value={moduleFilters.excludePortType}
              onChange={(event) =>
                updateModuleFilters({ excludePortType: event.target.value })
              }
            >
              <option value="">{t("除外ポート型なし")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.portTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.portTypes.json}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("必須入力ポートの有無")}
              value={moduleFilters.hasRequiredInput}
              onChange={(event) =>
                updateModuleFilters({ hasRequiredInput: event.target.value })
              }
            >
              <option value="">{t("必須入力の有無すべて")}</option>
              <option value="true">
                {t("必須入力あり")}
                {moduleCounts ? `（${moduleCounts.requiredInput.with}）` : ""}
              </option>
              <option value="false">
                {t("必須入力なし")}
                {moduleCounts
                  ? `（${moduleCounts.requiredInput.without}）`
                  : ""}
              </option>
            </select>
            <select
              aria-label={t("版で絞り込み")}
              value={moduleFilters.version}
              onChange={(event) =>
                updateModuleFilters({ version: event.target.value })
              }
            >
              <option value="">{t("版すべて")}</option>
              {moduleVersions.map((entry) => (
                <option key={entry.version} value={entry.version}>
                  {entry.version}（{entry.count}）
                </option>
              ))}
            </select>
            <select
              aria-label={t("除外版で絞り込み")}
              value={moduleFilters.excludeVersion}
              onChange={(event) =>
                updateModuleFilters({ excludeVersion: event.target.value })
              }
            >
              <option value="">{t("除外版なし")}</option>
              {moduleVersions.map((entry) => (
                <option key={entry.version} value={entry.version}>
                  {entry.version}（{entry.count}）
                </option>
              ))}
            </select>
            <select
              aria-label={t("入力ポート型で絞り込み")}
              value={moduleFilters.inputPortType}
              onChange={(event) =>
                updateModuleFilters({ inputPortType: event.target.value })
              }
            >
              <option value="">{t("入力ポート型すべて")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.inputPortTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.inputPortTypes.json}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("除外入力ポート型で絞り込み")}
              value={moduleFilters.excludeInputPortType}
              onChange={(event) =>
                updateModuleFilters({ excludeInputPortType: event.target.value })
              }
            >
              <option value="">{t("除外入力ポート型なし")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.inputPortTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.inputPortTypes.json}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("出力ポート型で絞り込み")}
              value={moduleFilters.outputPortType}
              onChange={(event) =>
                updateModuleFilters({ outputPortType: event.target.value })
              }
            >
              <option value="">{t("出力ポート型すべて")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.outputPortTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.outputPortTypes.json}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("除外出力ポート型で絞り込み")}
              value={moduleFilters.excludeOutputPortType}
              onChange={(event) =>
                updateModuleFilters({ excludeOutputPortType: event.target.value })
              }
            >
              <option value="">{t("除外出力ポート型なし")}</option>
              <option value="text">
                text{moduleCounts ? `（${moduleCounts.outputPortTypes.text}）` : ""}
              </option>
              <option value="json">
                json{moduleCounts ? `（${moduleCounts.outputPortTypes.json}）` : ""}
              </option>
            </select>
            <input
              aria-label={t("モジュールの最小必須入力数")}
              placeholder={t("必須入力数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minRequiredInputs}
              onChange={(event) =>
                updateModuleFilters({ minRequiredInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大必須入力数")}
              placeholder={t("必須入力数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxRequiredInputs}
              onChange={(event) =>
                updateModuleFilters({ maxRequiredInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの名前の最小文字数")}
              placeholder={t("名前文字数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minNameLength}
              onChange={(event) =>
                updateModuleFilters({ minNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの名前の最大文字数")}
              placeholder={t("名前文字数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxNameLength}
              onChange={(event) =>
                updateModuleFilters({ maxNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの説明の最小文字数")}
              placeholder={t("説明文字数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ minDescriptionLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの説明の最大文字数")}
              placeholder={t("説明文字数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ maxDescriptionLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小ポート数")}
              placeholder={t("ポート数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minPorts}
              onChange={(event) =>
                updateModuleFilters({ minPorts: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大ポート数")}
              placeholder={t("ポート数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxPorts}
              onChange={(event) =>
                updateModuleFilters({ maxPorts: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小入力ポート数")}
              placeholder={t("入力ポート数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minInputs}
              onChange={(event) =>
                updateModuleFilters({ minInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大入力ポート数")}
              placeholder={t("入力ポート数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxInputs}
              onChange={(event) =>
                updateModuleFilters({ maxInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小出力ポート数")}
              placeholder={t("出力ポート数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minOutputs}
              onChange={(event) =>
                updateModuleFilters({ minOutputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大出力ポート数")}
              placeholder={t("出力ポート数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxOutputs}
              onChange={(event) =>
                updateModuleFilters({ maxOutputs: event.target.value })
              }
            />
            <select
              aria-label={t("モジュールの複合区分で絞り込み")}
              value={moduleFilters.profile}
              onChange={(event) =>
                updateModuleFilters({ profile: event.target.value })
              }
            >
              <option value="">{t("モジュール複合区分すべて")}</option>
              <option value="required-json">
                {t("必須入力あり・JSONポートあり")}
                {moduleCounts ? `（${moduleCounts.profiles.requiredJson}）` : ""}
              </option>
              <option value="required-text">
                {t("必須入力あり・JSONポートなし")}
                {moduleCounts ? `（${moduleCounts.profiles.requiredText}）` : ""}
              </option>
              <option value="optional-json">
                {t("必須入力なし・JSONポートあり")}
                {moduleCounts ? `（${moduleCounts.profiles.optionalJson}）` : ""}
              </option>
              <option value="optional-text">
                {t("必須入力なし・JSONポートなし")}
                {moduleCounts ? `（${moduleCounts.profiles.optionalText}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールの除外複合区分で絞り込み")}
              value={moduleFilters.excludeProfile}
              onChange={(event) =>
                updateModuleFilters({ excludeProfile: event.target.value })
              }
            >
              <option value="">{t("モジュール除外複合区分なし")}</option>
              <option value="required-json">
                {t("必須入力あり・JSONポートあり")}
                {moduleCounts ? `（${moduleCounts.profiles.requiredJson}）` : ""}
              </option>
              <option value="required-text">
                {t("必須入力あり・JSONポートなし")}
                {moduleCounts ? `（${moduleCounts.profiles.requiredText}）` : ""}
              </option>
              <option value="optional-json">
                {t("必須入力なし・JSONポートあり")}
                {moduleCounts ? `（${moduleCounts.profiles.optionalJson}）` : ""}
              </option>
              <option value="optional-text">
                {t("必須入力なし・JSONポートなし")}
                {moduleCounts ? `（${moduleCounts.profiles.optionalText}）` : ""}
              </option>
            </select>
            <input
              aria-label={t("モジュールのIDの最小文字数")}
              placeholder={t("ID文字数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minIdLength}
              onChange={(event) =>
                updateModuleFilters({ minIdLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールのIDの最大文字数")}
              placeholder={t("ID文字数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxIdLength}
              onChange={(event) =>
                updateModuleFilters({ maxIdLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最長ポート名の最小文字数")}
              placeholder={t("最長ポート名 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minLongestPortNameLength}
              onChange={(event) =>
                updateModuleFilters({ minLongestPortNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最長ポート名の最大文字数")}
              placeholder={t("最長ポート名 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxLongestPortNameLength}
              onChange={(event) =>
                updateModuleFilters({ maxLongestPortNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小任意入力数")}
              placeholder={t("任意入力数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minOptionalInputs}
              onChange={(event) =>
                updateModuleFilters({ minOptionalInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大任意入力数")}
              placeholder={t("任意入力数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxOptionalInputs}
              onChange={(event) =>
                updateModuleFilters({ maxOptionalInputs: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小textポート数")}
              placeholder={t("textポート数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minTextPorts}
              onChange={(event) =>
                updateModuleFilters({ minTextPorts: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大textポート数")}
              placeholder={t("textポート数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxTextPorts}
              onChange={(event) =>
                updateModuleFilters({ maxTextPorts: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小jsonポート数")}
              placeholder={t("jsonポート数 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.minJsonPorts}
              onChange={(event) =>
                updateModuleFilters({ minJsonPorts: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大jsonポート数")}
              placeholder={t("jsonポート数 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100"
              value={moduleFilters.maxJsonPorts}
              onChange={(event) =>
                updateModuleFilters({ maxJsonPorts: event.target.value })
              }
            />
            <select
              aria-label={t("モジュールの入出力の形区分で絞り込み")}
              value={moduleFilters.shape}
              onChange={(event) =>
                updateModuleFilters({ shape: event.target.value })
              }
            >
              <option value="">{t("モジュール入出力の形区分すべて")}</option>
              <option value="multi-multi">
                {t("入力複数・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.multiMulti}）` : ""}
              </option>
              <option value="multi-single">
                {t("入力複数・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.multiSingle}）` : ""}
              </option>
              <option value="multi-none">
                {t("入力複数・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.multiNone}）` : ""}
              </option>
              <option value="single-multi">
                {t("入力単一・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.singleMulti}）` : ""}
              </option>
              <option value="single-single">
                {t("入力単一・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.singleSingle}）` : ""}
              </option>
              <option value="single-none">
                {t("入力単一・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.singleNone}）` : ""}
              </option>
              <option value="none-multi">
                {t("入力なし・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.noneMulti}）` : ""}
              </option>
              <option value="none-single">
                {t("入力なし・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.noneSingle}）` : ""}
              </option>
              <option value="none-none">
                {t("入力なし・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.noneNone}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールの除外入出力の形区分で絞り込み")}
              value={moduleFilters.excludeShape}
              onChange={(event) =>
                updateModuleFilters({ excludeShape: event.target.value })
              }
            >
              <option value="">{t("モジュール除外入出力の形区分なし")}</option>
              <option value="multi-multi">
                {t("入力複数・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.multiMulti}）` : ""}
              </option>
              <option value="multi-single">
                {t("入力複数・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.multiSingle}）` : ""}
              </option>
              <option value="multi-none">
                {t("入力複数・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.multiNone}）` : ""}
              </option>
              <option value="single-multi">
                {t("入力単一・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.singleMulti}）` : ""}
              </option>
              <option value="single-single">
                {t("入力単一・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.singleSingle}）` : ""}
              </option>
              <option value="single-none">
                {t("入力単一・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.singleNone}）` : ""}
              </option>
              <option value="none-multi">
                {t("入力なし・出力複数")}
                {moduleCounts ? `（${moduleCounts.shapes.noneMulti}）` : ""}
              </option>
              <option value="none-single">
                {t("入力なし・出力単一")}
                {moduleCounts ? `（${moduleCounts.shapes.noneSingle}）` : ""}
              </option>
              <option value="none-none">
                {t("入力なし・出力なし")}
                {moduleCounts ? `（${moduleCounts.shapes.noneNone}）` : ""}
              </option>
            </select>
            <input
              aria-label={t("モジュールのポート名合計の最小文字数")}
              placeholder={t("ポート名合計 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100000"
              value={moduleFilters.minTotalPortNameLength}
              onChange={(event) =>
                updateModuleFilters({ minTotalPortNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールのポート名合計の最大文字数")}
              placeholder={t("ポート名合計 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100000"
              value={moduleFilters.maxTotalPortNameLength}
              onChange={(event) =>
                updateModuleFilters({ maxTotalPortNameLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールのポート説明合計の最小文字数")}
              placeholder={t("ポート説明合計 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100000"
              value={moduleFilters.minTotalPortDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ minTotalPortDescriptionLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールのポート説明合計の最大文字数")}
              placeholder={t("ポート説明合計 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="100000"
              value={moduleFilters.maxTotalPortDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ maxTotalPortDescriptionLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最長ポート説明の最小文字数")}
              placeholder={t("最長ポート説明 ≥")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minLongestPortDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ minLongestPortDescriptionLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最長ポート説明の最大文字数")}
              placeholder={t("最長ポート説明 ≤")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxLongestPortDescriptionLength}
              onChange={(event) =>
                updateModuleFilters({ maxLongestPortDescriptionLength: event.target.value })
              }
            />
            <select
              aria-label={t("モジュールの詳細区分で絞り込み")}
              value={moduleFilters.detailCategory}
              onChange={(event) =>
                updateModuleFilters({ detailCategory: event.target.value })
              }
            >
              <option value="">{t("モジュール詳細区分すべて")}</option>
              <option value="required-json-text">
                {t("必須入力あり・JSONあり・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonText}）` : ""}
              </option>
              <option value="required-json-notext">
                {t("必須入力あり・JSONあり・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonNoText}）` : ""}
              </option>
              <option value="required-nojson-text">
                {t("必須入力あり・JSONなし・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonText}）` : ""}
              </option>
              <option value="required-nojson-notext">
                {t("必須入力あり・JSONなし・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonNoText}）` : ""}
              </option>
              <option value="optional-json-text">
                {t("必須入力なし・JSONあり・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonText}）` : ""}
              </option>
              <option value="optional-json-notext">
                {t("必須入力なし・JSONあり・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonNoText}）` : ""}
              </option>
              <option value="optional-nojson-text">
                {t("必須入力なし・JSONなし・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonText}）` : ""}
              </option>
              <option value="optional-nojson-notext">
                {t("必須入力なし・JSONなし・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonNoText}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールの除外詳細区分で絞り込み")}
              value={moduleFilters.excludeDetailCategory}
              onChange={(event) =>
                updateModuleFilters({ excludeDetailCategory: event.target.value })
              }
            >
              <option value="">{t("モジュール除外詳細区分なし")}</option>
              <option value="required-json-text">
                {t("必須入力あり・JSONあり・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonText}）` : ""}
              </option>
              <option value="required-json-notext">
                {t("必須入力あり・JSONあり・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredJsonNoText}）` : ""}
              </option>
              <option value="required-nojson-text">
                {t("必須入力あり・JSONなし・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonText}）` : ""}
              </option>
              <option value="required-nojson-notext">
                {t("必須入力あり・JSONなし・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.requiredNoJsonNoText}）` : ""}
              </option>
              <option value="optional-json-text">
                {t("必須入力なし・JSONあり・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonText}）` : ""}
              </option>
              <option value="optional-json-notext">
                {t("必須入力なし・JSONあり・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalJsonNoText}）` : ""}
              </option>
              <option value="optional-nojson-text">
                {t("必須入力なし・JSONなし・textあり")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonText}）` : ""}
              </option>
              <option value="optional-nojson-notext">
                {t("必須入力なし・JSONなし・textなし")}
                {moduleCounts ? `（${moduleCounts.detailCategories.optionalNoJsonNoText}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールの拡張区分で絞り込み")}
              value={moduleFilters.extendedCategory}
              onChange={(event) =>
                updateModuleFilters({ extendedCategory: event.target.value })
              }
            >
              <option value="">{t("モジュール拡張区分すべて")}</option>
              <option value="required-json-text-described">
                {t("必須入力あり・JSONあり・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-text-plain">
                {t("必須入力あり・JSONあり・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-notext-described">
                {t("必須入力あり・JSONあり・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-notext-plain">
                {t("必須入力あり・JSONあり・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-text-described">
                {t("必須入力あり・JSONなし・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-text-plain">
                {t("必須入力あり・JSONなし・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-notext-described">
                {t("必須入力あり・JSONなし・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-notext-plain">
                {t("必須入力あり・JSONなし・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-text-described">
                {t("必須入力なし・JSONあり・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-text-plain">
                {t("必須入力なし・JSONあり・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-notext-described">
                {t("必須入力なし・JSONあり・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-notext-plain">
                {t("必須入力なし・JSONあり・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-text-described">
                {t("必須入力なし・JSONなし・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-text-plain">
                {t("必須入力なし・JSONなし・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-notext-described">
                {t("必須入力なし・JSONなし・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-notext-plain">
                {t("必須入力なし・JSONなし・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-plain")?.count ?? 0}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールの除外拡張区分で絞り込み")}
              value={moduleFilters.excludeExtendedCategory}
              onChange={(event) =>
                updateModuleFilters({ excludeExtendedCategory: event.target.value })
              }
            >
              <option value="">{t("モジュール除外拡張区分なし")}</option>
              <option value="required-json-text-described">
                {t("必須入力あり・JSONあり・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-text-plain">
                {t("必須入力あり・JSONあり・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-notext-described">
                {t("必須入力あり・JSONあり・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-json-notext-plain">
                {t("必須入力あり・JSONあり・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-json-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-text-described">
                {t("必須入力あり・JSONなし・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-text-plain">
                {t("必須入力あり・JSONなし・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-notext-described">
                {t("必須入力あり・JSONなし・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="required-nojson-notext-plain">
                {t("必須入力あり・JSONなし・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "required-nojson-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-text-described">
                {t("必須入力なし・JSONあり・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-text-plain">
                {t("必須入力なし・JSONあり・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-notext-described">
                {t("必須入力なし・JSONあり・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-json-notext-plain">
                {t("必須入力なし・JSONあり・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-json-notext-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-text-described">
                {t("必須入力なし・JSONなし・textあり・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-text-plain">
                {t("必須入力なし・JSONなし・textあり・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-text-plain")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-notext-described">
                {t("必須入力なし・JSONなし・textなし・説明あり")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-described")?.count ?? 0}）` : ""}
              </option>
              <option value="optional-nojson-notext-plain">
                {t("必須入力なし・JSONなし・textなし・説明なし")}
                {moduleCounts ? `（${moduleCounts.extendedCategories.find((entry) => entry.value === "optional-nojson-notext-plain")?.count ?? 0}）` : ""}
              </option>
            </select>
            <select
              aria-label={t("モジュールのID区分数で絞り込み")}
              value={moduleFilters.idSegments}
              onChange={(event) =>
                updateModuleFilters({ idSegments: event.target.value })
              }
            >
              <option value="">{t("モジュールID区分数すべて")}</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
                <option key={segments} value={segments}>
                  {t("ID {segments} 区分", { segments })}
                  {moduleCounts ? `（${moduleCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
                </option>
              ))}
            </select>
            <select
              aria-label={t("モジュールの除外ID区分数で絞り込み")}
              value={moduleFilters.excludeIdSegments}
              onChange={(event) =>
                updateModuleFilters({ excludeIdSegments: event.target.value })
              }
            >
              <option value="">{t("モジュール除外ID区分数なし")}</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((segments) => (
                <option key={segments} value={segments}>
                  {t("ID {segments} 区分", { segments })}
                  {moduleCounts ? `（${moduleCounts.idSegments.find((entry) => entry.segments === segments)?.count ?? 0}）` : ""}
                </option>
              ))}
            </select>
            <input
              aria-label={t("モジュールの最小最短項目文字数")}
              placeholder={t("最短項目 ≥ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minShortestLength}
              onChange={(event) =>
                updateModuleFilters({ minShortestLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大最短項目文字数")}
              placeholder={t("最短項目 ≤ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxShortestLength}
              onChange={(event) =>
                updateModuleFilters({ maxShortestLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小合計文字数")}
              placeholder={t("合計 ≥ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="30000"
              value={moduleFilters.minTotalLength}
              onChange={(event) =>
                updateModuleFilters({ minTotalLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大合計文字数")}
              placeholder={t("合計 ≤ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="30000"
              value={moduleFilters.maxTotalLength}
              onChange={(event) =>
                updateModuleFilters({ maxTotalLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最小最長項目文字数")}
              placeholder={t("最長項目 ≥ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.minLongestLength}
              onChange={(event) =>
                updateModuleFilters({ minLongestLength: event.target.value })
              }
            />
            <input
              aria-label={t("モジュールの最大最長項目文字数")}
              placeholder={t("最長項目 ≤ 文字")}
              type="number"
              inputMode="numeric"
              min="0"
              max="10000"
              value={moduleFilters.maxLongestLength}
              onChange={(event) =>
                updateModuleFilters({ maxLongestLength: event.target.value })
              }
            />
            <label className="pinned-filter">
              <input
                type="checkbox"
                aria-label={t("編集中のモジュールだけ表示")}
                checked={moduleFilters.inRecipeOnly}
                onChange={(event) =>
                  updateModuleFilters({ inRecipeOnly: event.target.checked })
                }
              />
              {t("編集中だけ")}
            </label>
            <select
              aria-label={t("モジュールの並び順")}
              value={moduleFilters.sort}
              onChange={(event) =>
                updateModuleFilters({ sort: event.target.value })
              }
            >
              <option value="registry">{t("登録順")}</option>
              <option value="relevance">{t("関連度の高い順")}</option>
              <option value="name-asc">{t("名前の昇順")}</option>
              <option value="name-desc">{t("名前の降順")}</option>
              <option value="category">{t("カテゴリ順")}</option>
              <option value="id-asc">{t("IDの昇順")}</option>
              <option value="id-desc">{t("IDの降順")}</option>
              <option value="ports-asc">{t("ポートの少ない順")}</option>
              <option value="ports-desc">{t("ポートの多い順")}</option>
              <option value="inputs-asc">{t("入力ポートの少ない順")}</option>
              <option value="inputs-desc">{t("入力ポートの多い順")}</option>
              <option value="outputs-asc">{t("出力ポートの少ない順")}</option>
              <option value="outputs-desc">{t("出力ポートの多い順")}</option>
              <option value="category-desc">{t("カテゴリ逆順")}</option>
              <option value="version-asc">{t("版の小さい順")}</option>
              <option value="version-desc">{t("版の大きい順")}</option>
              <option value="name-length-asc">{t("名前の短い順")}</option>
              <option value="name-length-desc">{t("名前の長い順")}</option>
              <option value="description-length-asc">
                {t("説明の短い順")}
              </option>
              <option value="description-length-desc">
                {t("説明の長い順")}
              </option>
              <option value="required-inputs-asc">
                {t("必須入力の少ない順")}
              </option>
              <option value="required-inputs-desc">
                {t("必須入力の多い順")}
              </option>
              <option value="required-first">{t("必須入力ありを優先")}</option>
              <option value="optional-first">{t("必須入力なしを優先")}</option>
              <option value="profile">{t("モジュール複合区分順")}</option>
              <option value="profile-desc">{t("モジュール複合区分逆順")}</option>
              <option value="id-length-asc">{t("IDの短い順")}</option>
              <option value="id-length-desc">{t("IDの長い順")}</option>
              <option value="longest-port-name-asc">
                {t("最長ポート名の短い順")}
              </option>
              <option value="longest-port-name-desc">
                {t("最長ポート名の長い順")}
              </option>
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
                {t("モジュール詳細区分順")}
              </option>
              <option value="detail-category-desc">
                {t("モジュール詳細区分逆順")}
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
                {t("モジュール拡張区分順")}
              </option>
              <option value="extended-category-desc">
                {t("モジュール拡張区分逆順")}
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
            </select>
            <button
              type="button"
              className="secondary"
              disabled={activeModuleListFilterCount(moduleFilters) === 0}
              onClick={() => setModuleFilters(emptyModuleListFilters)}
            >
              {t("条件をクリア")}
              {activeModuleListFilterCount(moduleFilters) > 0
                ? ` (${activeModuleListFilterCount(moduleFilters)})`
                : ""}
            </button>
          </div>
          {moduleListFilterError(moduleFilters) && (
            <p className="empty-state" role="alert">
              {moduleListFilterError(moduleFilters) === "overlap"
                ? t("条件と除外が重なっています。どちらかを変更してください。")
                : t("最小ポート数は最大ポート数以下にしてください。")}
            </p>
          )}
          <p className="history-stats" role="status">
            {t("表示 {visible} / 該当 {total} 件（全 {all} 件）", {
              visible: visibleCatalog.length,
              total: moduleTotal,
              all: moduleTotalAll,
            })}
          </p>
          {visibleCatalog.length === 0 ? (
            <p className="empty-state">
              {t("条件に合うモジュールはありません。")}
            </p>
          ) : null}
          {visibleCatalog.map((module) => (
            <div className="module" key={module.id}>
              <div>
                <b>{module.id}</b>
                <p>{t(module.description)}</p>
              </div>
              <div className="module-actions">
                <span>{t(module.category)}</span>
                <button
                  type="button"
                  aria-label={t("{moduleId}を追加", { moduleId: module.id })}
                  onClick={() => addModule(module.id)}
                >
                  {t("追加")}
                </button>
              </div>
            </div>
          ))}
        </aside>
        <form
            className="runner"
            aria-labelledby="recipe-builder-title"
            aria-busy={loading}
            onSubmit={submit}
          >
          <div className="section-title">
            <h2 id="recipe-builder-title">RECIPE BUILDER</h2>
            <b>{nodes.length} steps</b>
          </div>
          <div className="recipe-tools" data-recipe-editor="true">
            <input
              aria-label={t("レシピ名")}
              value={recipeName}
              onChange={(event) =>
                updateEditorField("recipeName", event.target.value)
              }
            />
            <input
              aria-label={t("レシピタグ")}
              placeholder={t("タグ（カンマ区切り）")}
              value={recipeTags}
              onChange={(event) =>
                updateEditorField("recipeTags", event.target.value)
              }
            />
            <input
              aria-label={t("実行タイムアウト（秒）")}
              placeholder={t("タイムアウト秒（空欄=既定、0=無制限）")}
              type="number"
              inputMode="decimal"
              min="0"
              max="3600"
              step="0.1"
              value={recipeTimeoutSeconds}
              onChange={(event) =>
                updateEditorField("recipeTimeoutSeconds", event.target.value)
              }
            />
            <button
              type="button"
              className="secondary"
              aria-keyshortcuts="Control+Z Meta+Z"
              title={t("レシピ編集を取り消す")}
              onClick={undoRecipeEdit}
              disabled={editorHistory.past.length === 0}
            >
              {t("取り消し")}
            </button>
            <button
              type="button"
              className="secondary"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y Meta+Y"
              title={t("レシピ編集をやり直す")}
              onClick={redoRecipeEdit}
              disabled={editorHistory.future.length === 0}
            >
              {t("やり直し")}
            </button>
            <button
              type="button"
              className="secondary"
              aria-keyshortcuts="Control+S Meta+S"
              onClick={saveRecipe}
            >
              {t("保存")}
            </button>
          </div>
          <div className="draft-status" role="status" aria-live="polite">
            <span>{draftStatusText}</span>
            {(draftStatus.kind === "pending" ||
              draftStatus.kind === "saved" ||
              draftStatus.kind === "restored" ||
              draftStatus.kind === "unavailable") && (
              <button
                type="button"
                className="secondary"
                onClick={discardDraft}
              >
                {t("下書きを破棄")}
              </button>
            )}
          </div>
          <ol className="recipe-editor" data-recipe-editor="true">
            {nodes.map((node, index) => (
              <li className="editor-node" key={node.id}>
                <small>{String(index + 1).padStart(2, "0")}</small>
                <b>{node.moduleId}</b>
                <button
                  type="button"
                  onClick={() => moveNode(index, -1)}
                  disabled={index === 0}
                  aria-label={t("{moduleId}を上へ移動", {
                    moduleId: node.moduleId,
                  })}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  onClick={() => moveNode(index, 1)}
                  disabled={index === nodes.length - 1}
                  aria-label={t("{moduleId}を下へ移動", {
                    moduleId: node.moduleId,
                  })}
                >
                  <span aria-hidden="true">↓</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeNode(node.id)}
                  aria-label={t("{moduleId}を削除", { moduleId: node.moduleId })}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ol>
          {nodes.some((node) => node.moduleId === "control.branch") && (
            <>
              <label htmlFor="branch-value">
                {t("条件分岐: 入力に含まれる文字列")}
              </label>
              <input
                id="branch-value"
                data-recipe-editor="true"
                value={branchValue}
                onChange={(event) =>
                  updateEditorField("branchValue", event.target.value)
                }
              />
              <label htmlFor="branch-true">{t("真のときに流すテキスト")}</label>
              <input
                id="branch-true"
                data-recipe-editor="true"
                value={branchWhenTrue}
                onChange={(event) =>
                  updateEditorField("branchWhenTrue", event.target.value)
                }
              />
              <label htmlFor="branch-false">{t("偽のときに流すテキスト")}</label>
              <input
                id="branch-false"
                data-recipe-editor="true"
                value={branchWhenFalse}
                onChange={(event) =>
                  updateEditorField("branchWhenFalse", event.target.value)
                }
              />
            </>
          )}
          {nodes.some((node) => node.moduleId === "knowledge.fetch") && (
            <>
              <label htmlFor="fetch-url">
                {t("外部データ取得: URL（許可ドメインのみ）")}
              </label>
              <input
                id="fetch-url"
                data-recipe-editor="true"
                type="url"
                value={fetchUrl}
                onChange={(event) =>
                  updateEditorField("fetchUrl", event.target.value)
                }
              />
            </>
          )}
          {nodes.some((node) => node.moduleId === "text.context") && (
            <>
              <label htmlFor="context">{t("知識モジュールのコンテキスト")}</label>
              <input
                id="context"
                data-recipe-editor="true"
                value={context}
                onChange={(event) =>
                  updateEditorField("context", event.target.value)
                }
              />
            </>
          )}
          <label htmlFor="message">{t("メッセージ")}</label>
          <textarea
            id="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="runner-actions">
            <button type="button" className="secondary" onClick={resetRecipe}>
              {t("初期化")}
            </button>
            <button
              type="button"
              className="secondary"
              aria-keyshortcuts="Control+Shift+Enter Meta+Shift+Enter"
              onClick={startAsyncJob}
              disabled={
                loading ||
                job?.status === "running" ||
                job?.status === "queued" ||
                nodes.length === 0
              }
            >
              {t("バックグラウンド実行")}
            </button>
            <button
              type="submit"
              aria-keyshortcuts="Control+Enter Meta+Enter"
              disabled={loading || nodes.length === 0}
            >
              {loading ? t("実行中…") : t("レシピを実行")}
            </button>
          </div>
          {job && (
            <>
              <p
                className={`job-status ${job.status}`}
                role="status"
                aria-live="polite"
              >
                JOB {job.status}
                {job.status === "failed" && job.error
                  ? ` · ${job.error.message}`
                  : ""}
              </p>
              {job.progress && (
                <progress
                  className="job-progress"
                  aria-label={t("ジョブの進捗")}
                  aria-valuetext={`${job.progress.percent}%`}
                  max="100"
                  value={job.progress.percent}
                >
                  {job.progress.percent}%
                </progress>
              )}
            </>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {result && (
            <div className="answer" aria-live="polite">
              <div className="answer-head">
                <span>{t("実行結果")}</span>
                <small>
                  {result.mode === "demo"
                    ? "LOCAL DEMO"
                    : "OPENAI-COMPATIBLE LLM"}
                </small>
              </div>
              <p>{result.output?.markdown}</p>
              {result.runId && (
                <small className="run-id">RUN {result.runId}</small>
              )}
              {result.steps && (
                <div className="step-list">
                  {result.steps.map((step, index) => (
                    <span key={`${step.moduleId}-${index}`}>
                      <b>
                        {step.moduleId} · {step.durationMs}ms
                      </b>
                      <small>{JSON.stringify(step.output || {})}</small>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>
      </section>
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
      <section className="saved-panel" aria-labelledby="webhook-triggers-title">
        <div className="section-title">
          <h2 id="webhook-triggers-title">WEBHOOK TRIGGERS</h2>
          <b>{triggerTotalAll} triggers</b>
        </div>
        <div className="history-tools">
          <select
            aria-label={t("トリガー対象レシピ")}
            value={triggerRecipeId}
            onChange={(event) => {
              setTriggerRecipeId(event.target.value);
              setIssuedTrigger(null);
              void refreshTriggers(event.target.value);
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
            aria-label={t("トリガー名")}
            placeholder={t("トリガー名（例: 外部サービス連携）")}
            value={triggerName}
            onChange={(event) => setTriggerName(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={issueTrigger}
            disabled={!triggerRecipeId || !triggerName.trim()}
          >
            {t("トークンを発行")}
          </button>
        </div>
        {issuedTrigger && (
          <p className="marketplace-status" role="status">
            {t("発行しました。トークンはこの画面でしか表示されません: ")}
            <code>{issuedTrigger.token}</code>
            <br />
            {t("実行先: ")}
            <code>POST {issuedTrigger.path}</code>
            {t("（Authorization: Bearer <トークン>、ボディは { message } か任意の JSON）")}
          </p>
        )}
        <div className="history-tools">
          <input
            type="search"
            autoComplete="off"
            aria-label={t("Webhook検索")}
            placeholder={t("名前・接頭辞・ID・状態…")}
            value={webhookFilters.query}
            onChange={(event) =>
              updateWebhookFilters({ query: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの検索対象")}
            value={webhookFilters.match}
            onChange={(event) =>
              updateWebhookFilters({ match: event.target.value })
            }
          >
            <option value="all">{t("検索対象すべて")}</option>
            <option value="name">{t("名前")}</option>
            <option value="prefix">{t("公開接頭辞")}</option>
            <option value="id">ID</option>
            <option value="status">{t("状態")}</option>
            <option value="usage">{t("利用有無")}</option>
          </select>
          <select
            aria-label={t("Webhookの状態で絞り込み")}
            value={webhookFilters.status}
            onChange={(event) =>
              updateWebhookFilters({ status: event.target.value })
            }
          >
            <option value="">{t("状態すべて")}</option>
            {(["active", "revoked"] as const).map((status) => {
              const count = triggerStatusCounts.find(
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
            aria-label={t("Webhookの除外状態で絞り込み")}
            value={webhookFilters.excludeStatus}
            onChange={(event) =>
              updateWebhookFilters({ excludeStatus: event.target.value })
            }
          >
            <option value="">{t("除外状態なし")}</option>
            {(["active", "revoked"] as const).map((status) => {
              const count = triggerStatusCounts.find(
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
            aria-label={t("Webhookの利用有無で絞り込み")}
            value={webhookFilters.usage}
            onChange={(event) =>
              updateWebhookFilters({ usage: event.target.value })
            }
          >
            <option value="">{t("利用有無すべて")}</option>
            {(["used", "unused"] as const).map((usage) => {
              const count = triggerUsageCounts.find(
                (entry) => entry.usage === usage,
              )?.count;
              const label = usage === "used" ? t("利用あり") : t("未利用");
              return (
                <option key={usage} value={usage}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("Webhookの除外利用有無で絞り込み")}
            value={webhookFilters.excludeUsage}
            onChange={(event) =>
              updateWebhookFilters({ excludeUsage: event.target.value })
            }
          >
            <option value="">{t("除外利用有無なし")}</option>
            {(["used", "unused"] as const).map((usage) => {
              const count = triggerUsageCounts.find(
                (entry) => entry.usage === usage,
              )?.count;
              const label = usage === "used" ? t("利用あり") : t("未利用");
              return (
                <option key={usage} value={usage}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("Webhookの複合区分で絞り込み")}
            value={webhookFilters.lifecycle}
            onChange={(event) =>
              updateWebhookFilters({ lifecycle: event.target.value })
            }
          >
            <option value="">{t("複合区分すべて")}</option>
            {(
              [
                ["active-used", t("有効・利用あり")],
                ["active-unused", t("有効・未利用")],
                ["revoked-used", t("失効済み・利用あり")],
                ["revoked-unused", t("失効済み・未利用")],
              ] as const
            ).map(([lifecycle, label]) => {
              const count = triggerLifecycleCounts.find(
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
            aria-label={t("Webhookの除外複合区分で絞り込み")}
            value={webhookFilters.excludeLifecycle}
            onChange={(event) =>
              updateWebhookFilters({ excludeLifecycle: event.target.value })
            }
          >
            <option value="">{t("除外複合区分なし")}</option>
            {(
              [
                ["active-used", t("有効・利用あり")],
                ["active-unused", t("有効・未利用")],
                ["revoked-used", t("失効済み・利用あり")],
                ["revoked-unused", t("失効済み・未利用")],
              ] as const
            ).map(([lifecycle, label]) => {
              const count = triggerLifecycleCounts.find(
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
            aria-label={t("Webhookの発行年で絞り込み")}
            value={webhookFilters.createdYear}
            onChange={(event) =>
              updateWebhookFilters({ createdYear: event.target.value })
            }
          >
            <option value="">{t("発行年すべて")}</option>
            {triggerYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外発行年で絞り込み")}
            value={webhookFilters.excludeCreatedYear}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedYear: event.target.value })
            }
          >
            <option value="">{t("除外発行年なし")}</option>
            {triggerYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Webhookの名前文字数下限")}
            type="number"
            min="0"
            placeholder={t("名前 ≥ 文字")}
            value={webhookFilters.minNameLength}
            onChange={(event) =>
              updateWebhookFilters({ minNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの名前文字数上限")}
            type="number"
            min="0"
            placeholder={t("名前 ≤ 文字")}
            value={webhookFilters.maxNameLength}
            onChange={(event) =>
              updateWebhookFilters({ maxNameLength: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの最終利用年で絞り込み")}
            value={webhookFilters.lastUsedYear}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedYear: event.target.value })
            }
          >
            <option value="">{t("最終利用年すべて")}</option>
            {triggerLastUsedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外最終利用年で絞り込み")}
            value={webhookFilters.excludeLastUsedYear}
            onChange={(event) =>
              updateWebhookFilters({
                excludeLastUsedYear: event.target.value,
              })
            }
          >
            <option value="">{t("除外最終利用年なし")}</option>
            {triggerLastUsedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの失効年で絞り込み")}
            value={webhookFilters.revokedYear}
            onChange={(event) =>
              updateWebhookFilters({ revokedYear: event.target.value })
            }
          >
            <option value="">{t("失効年すべて")}</option>
            {triggerRevokedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外失効年で絞り込み")}
            value={webhookFilters.excludeRevokedYear}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedYear: event.target.value })
            }
          >
            <option value="">{t("除外失効年なし")}</option>
            {triggerRevokedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Webhookの公開接頭辞文字数下限")}
            type="number"
            min="0"
            placeholder={t("接頭辞 ≥ 文字")}
            value={webhookFilters.minPrefixLength}
            onChange={(event) =>
              updateWebhookFilters({ minPrefixLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの公開接頭辞文字数上限")}
            type="number"
            min="0"
            placeholder={t("接頭辞 ≤ 文字")}
            value={webhookFilters.maxPrefixLength}
            onChange={(event) =>
              updateWebhookFilters({ maxPrefixLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの有効期間下限")}
            type="number"
            min="0"
            placeholder={t("有効期間 ≥ 日")}
            value={webhookFilters.minLifetimeDays}
            onChange={(event) =>
              updateWebhookFilters({ minLifetimeDays: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの有効期間上限")}
            type="number"
            min="0"
            placeholder={t("有効期間 ≤ 日")}
            value={webhookFilters.maxLifetimeDays}
            onChange={(event) =>
              updateWebhookFilters({ maxLifetimeDays: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの発行年月で絞り込み")}
            value={webhookFilters.createdMonth}
            onChange={(event) =>
              updateWebhookFilters({ createdMonth: event.target.value })
            }
          >
            <option value="">{t("発行年月すべて")}</option>
            {triggerCreatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外発行年月で絞り込み")}
            value={webhookFilters.excludeCreatedMonth}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedMonth: event.target.value })
            }
          >
            <option value="">{t("除外発行年月なし")}</option>
            {triggerCreatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの最終利用年月で絞り込み")}
            value={webhookFilters.lastUsedMonth}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedMonth: event.target.value })
            }
          >
            <option value="">{t("最終利用年月すべて")}</option>
            {triggerLastUsedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外最終利用年月で絞り込み")}
            value={webhookFilters.excludeLastUsedMonth}
            onChange={(event) =>
              updateWebhookFilters({ excludeLastUsedMonth: event.target.value })
            }
          >
            <option value="">{t("除外最終利用年月なし")}</option>
            {triggerLastUsedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの失効年月で絞り込み")}
            value={webhookFilters.revokedMonth}
            onChange={(event) =>
              updateWebhookFilters({ revokedMonth: event.target.value })
            }
          >
            <option value="">{t("失効年月すべて")}</option>
            {triggerRevokedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外失効年月で絞り込み")}
            value={webhookFilters.excludeRevokedMonth}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedMonth: event.target.value })
            }
          >
            <option value="">{t("除外失効年月なし")}</option>
            {triggerRevokedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("WebhookのID文字数下限")}
            type="number"
            min="0"
            placeholder={t("ID ≥ 文字")}
            value={webhookFilters.minIdLength}
            onChange={(event) =>
              updateWebhookFilters({ minIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("WebhookのID文字数上限")}
            type="number"
            min="0"
            placeholder={t("ID ≤ 文字")}
            value={webhookFilters.maxIdLength}
            onChange={(event) =>
              updateWebhookFilters({ maxIdLength: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの状態区分で絞り込み")}
            value={webhookFilters.stateCategory}
            onChange={(event) =>
              updateWebhookFilters({ stateCategory: event.target.value })
            }
          >
            <option value="">{t("状態区分すべて")}</option>
            {(
              [
                ["active-used-shared", t("有効・利用あり・同名あり")],
                ["active-used-solo", t("有効・利用あり・同名なし")],
                ["active-unused-shared", t("有効・未利用・同名あり")],
                ["active-unused-solo", t("有効・未利用・同名なし")],
                ["revoked-used-shared", t("失効済み・利用あり・同名あり")],
                ["revoked-used-solo", t("失効済み・利用あり・同名なし")],
                ["revoked-unused-shared", t("失効済み・未利用・同名あり")],
                ["revoked-unused-solo", t("失効済み・未利用・同名なし")],
              ] as const
            ).map(([stateCategory, label]) => {
              const count = triggerStateCategoryCounts.find(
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
            aria-label={t("Webhookの除外状態区分で絞り込み")}
            value={webhookFilters.excludeStateCategory}
            onChange={(event) =>
              updateWebhookFilters({ excludeStateCategory: event.target.value })
            }
          >
            <option value="">{t("除外状態区分なし")}</option>
            {(
              [
                ["active-used-shared", t("有効・利用あり・同名あり")],
                ["active-used-solo", t("有効・利用あり・同名なし")],
                ["active-unused-shared", t("有効・未利用・同名あり")],
                ["active-unused-solo", t("有効・未利用・同名なし")],
                ["revoked-used-shared", t("失効済み・利用あり・同名あり")],
                ["revoked-used-solo", t("失効済み・利用あり・同名なし")],
                ["revoked-unused-shared", t("失効済み・未利用・同名あり")],
                ["revoked-unused-solo", t("失効済み・未利用・同名なし")],
              ] as const
            ).map(([stateCategory, label]) => {
              const count = triggerStateCategoryCounts.find(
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
            aria-label={t("Webhookの発行曜日で絞り込み")}
            value={webhookFilters.createdWeekday}
            onChange={(event) =>
              updateWebhookFilters({ createdWeekday: event.target.value })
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
              const count = triggerCreatedWeekdayCounts.find(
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
            aria-label={t("Webhookの除外発行曜日で絞り込み")}
            value={webhookFilters.excludeCreatedWeekday}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedWeekday: event.target.value })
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
              const count = triggerCreatedWeekdayCounts.find(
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
            aria-label={t("Webhookの最終利用曜日で絞り込み")}
            value={webhookFilters.lastUsedWeekday}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedWeekday: event.target.value })
            }
          >
            <option value="">{t("最終利用曜日すべて")}</option>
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
              const count = triggerLastUsedWeekdayCounts.find(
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
            aria-label={t("Webhookの除外最終利用曜日で絞り込み")}
            value={webhookFilters.excludeLastUsedWeekday}
            onChange={(event) =>
              updateWebhookFilters({ excludeLastUsedWeekday: event.target.value })
            }
          >
            <option value="">{t("除外最終利用曜日なし")}</option>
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
              const count = triggerLastUsedWeekdayCounts.find(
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
            aria-label={t("Webhookの失効曜日で絞り込み")}
            value={webhookFilters.revokedWeekday}
            onChange={(event) =>
              updateWebhookFilters({ revokedWeekday: event.target.value })
            }
          >
            <option value="">{t("失効曜日すべて")}</option>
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
              const count = triggerRevokedWeekdayCounts.find(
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
            aria-label={t("Webhookの除外失効曜日で絞り込み")}
            value={webhookFilters.excludeRevokedWeekday}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedWeekday: event.target.value })
            }
          >
            <option value="">{t("除外失効曜日なし")}</option>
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
              const count = triggerRevokedWeekdayCounts.find(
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
            aria-label={t("Webhookの発行日で絞り込み")}
            value={webhookFilters.createdDay}
            onChange={(event) =>
              updateWebhookFilters({ createdDay: event.target.value })
            }
          >
            <option value="">{t("発行日すべて")}</option>
            {triggerCreatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外発行日で絞り込み")}
            value={webhookFilters.excludeCreatedDay}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedDay: event.target.value })
            }
          >
            <option value="">{t("除外発行日なし")}</option>
            {triggerCreatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの最終利用日で絞り込み")}
            value={webhookFilters.lastUsedDay}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedDay: event.target.value })
            }
          >
            <option value="">{t("最終利用日すべて")}</option>
            {triggerLastUsedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外最終利用日で絞り込み")}
            value={webhookFilters.excludeLastUsedDay}
            onChange={(event) =>
              updateWebhookFilters({ excludeLastUsedDay: event.target.value })
            }
          >
            <option value="">{t("除外最終利用日なし")}</option>
            {triggerLastUsedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの失効日で絞り込み")}
            value={webhookFilters.revokedDay}
            onChange={(event) =>
              updateWebhookFilters({ revokedDay: event.target.value })
            }
          >
            <option value="">{t("失効日すべて")}</option>
            {triggerRevokedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外失効日で絞り込み")}
            value={webhookFilters.excludeRevokedDay}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedDay: event.target.value })
            }
          >
            <option value="">{t("除外失効日なし")}</option>
            {triggerRevokedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Webhookの最小合計文字数")}
            type="number"
            min="0"
            max="3000"
            placeholder={t("合計文字数 ≥")}
            value={webhookFilters.minTotalLength}
            onChange={(event) =>
              updateWebhookFilters({ minTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最大合計文字数")}
            type="number"
            min="0"
            max="3000"
            placeholder={t("合計文字数 ≤")}
            value={webhookFilters.maxTotalLength}
            onChange={(event) =>
              updateWebhookFilters({ maxTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最小最長項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最長項目文字数 ≥")}
            value={webhookFilters.minLongestLength}
            onChange={(event) =>
              updateWebhookFilters({ minLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最大最長項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最長項目文字数 ≤")}
            value={webhookFilters.maxLongestLength}
            onChange={(event) =>
              updateWebhookFilters({ maxLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最小レシピID文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("レシピID文字数 ≥")}
            value={webhookFilters.minRecipeIdLength}
            onChange={(event) =>
              updateWebhookFilters({ minRecipeIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最大レシピID文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("レシピID文字数 ≤")}
            value={webhookFilters.maxRecipeIdLength}
            onChange={(event) =>
              updateWebhookFilters({ maxRecipeIdLength: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの詳細区分で絞り込み")}
            value={webhookFilters.detailCategory}
            onChange={(event) =>
              updateWebhookFilters({ detailCategory: event.target.value })
            }
          >
            <option value="">{t("詳細区分すべて")}</option>
            {(
              [
                ["active-used-name-shared-prefix-shared", t("有効・利用あり・同名あり・同接頭辞あり")],
                ["active-used-name-shared-prefix-solo", t("有効・利用あり・同名あり・同接頭辞なし")],
                ["active-used-name-solo-prefix-shared", t("有効・利用あり・同名なし・同接頭辞あり")],
                ["active-used-name-solo-prefix-solo", t("有効・利用あり・同名なし・同接頭辞なし")],
                ["active-unused-name-shared-prefix-shared", t("有効・未利用・同名あり・同接頭辞あり")],
                ["active-unused-name-shared-prefix-solo", t("有効・未利用・同名あり・同接頭辞なし")],
                ["active-unused-name-solo-prefix-shared", t("有効・未利用・同名なし・同接頭辞あり")],
                ["active-unused-name-solo-prefix-solo", t("有効・未利用・同名なし・同接頭辞なし")],
                ["revoked-used-name-shared-prefix-shared", t("失効済み・利用あり・同名あり・同接頭辞あり")],
                ["revoked-used-name-shared-prefix-solo", t("失効済み・利用あり・同名あり・同接頭辞なし")],
                ["revoked-used-name-solo-prefix-shared", t("失効済み・利用あり・同名なし・同接頭辞あり")],
                ["revoked-used-name-solo-prefix-solo", t("失効済み・利用あり・同名なし・同接頭辞なし")],
                ["revoked-unused-name-shared-prefix-shared", t("失効済み・未利用・同名あり・同接頭辞あり")],
                ["revoked-unused-name-shared-prefix-solo", t("失効済み・未利用・同名あり・同接頭辞なし")],
                ["revoked-unused-name-solo-prefix-shared", t("失効済み・未利用・同名なし・同接頭辞あり")],
                ["revoked-unused-name-solo-prefix-solo", t("失効済み・未利用・同名なし・同接頭辞なし")],
              ] as const
            ).map(([detailCategory, label]) => {
              const count = triggerDetailCategoryCounts.find(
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
            aria-label={t("Webhookの除外詳細区分で絞り込み")}
            value={webhookFilters.excludeDetailCategory}
            onChange={(event) =>
              updateWebhookFilters({ excludeDetailCategory: event.target.value })
            }
          >
            <option value="">{t("除外詳細区分なし")}</option>
            {(
              [
                ["active-used-name-shared-prefix-shared", t("有効・利用あり・同名あり・同接頭辞あり")],
                ["active-used-name-shared-prefix-solo", t("有効・利用あり・同名あり・同接頭辞なし")],
                ["active-used-name-solo-prefix-shared", t("有効・利用あり・同名なし・同接頭辞あり")],
                ["active-used-name-solo-prefix-solo", t("有効・利用あり・同名なし・同接頭辞なし")],
                ["active-unused-name-shared-prefix-shared", t("有効・未利用・同名あり・同接頭辞あり")],
                ["active-unused-name-shared-prefix-solo", t("有効・未利用・同名あり・同接頭辞なし")],
                ["active-unused-name-solo-prefix-shared", t("有効・未利用・同名なし・同接頭辞あり")],
                ["active-unused-name-solo-prefix-solo", t("有効・未利用・同名なし・同接頭辞なし")],
                ["revoked-used-name-shared-prefix-shared", t("失効済み・利用あり・同名あり・同接頭辞あり")],
                ["revoked-used-name-shared-prefix-solo", t("失効済み・利用あり・同名あり・同接頭辞なし")],
                ["revoked-used-name-solo-prefix-shared", t("失効済み・利用あり・同名なし・同接頭辞あり")],
                ["revoked-used-name-solo-prefix-solo", t("失効済み・利用あり・同名なし・同接頭辞なし")],
                ["revoked-unused-name-shared-prefix-shared", t("失効済み・未利用・同名あり・同接頭辞あり")],
                ["revoked-unused-name-shared-prefix-solo", t("失効済み・未利用・同名あり・同接頭辞なし")],
                ["revoked-unused-name-solo-prefix-shared", t("失効済み・未利用・同名なし・同接頭辞あり")],
                ["revoked-unused-name-solo-prefix-solo", t("失効済み・未利用・同名なし・同接頭辞なし")],
              ] as const
            ).map(([detailCategory, label]) => {
              const count = triggerDetailCategoryCounts.find(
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
            aria-label={t("Webhookの発行時で絞り込み")}
            value={webhookFilters.createdHour}
            onChange={(event) =>
              updateWebhookFilters({ createdHour: event.target.value })
            }
          >
            <option value="">{t("発行時すべて")}</option>
            {triggerCreatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外発行時で絞り込み")}
            value={webhookFilters.excludeCreatedHour}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedHour: event.target.value })
            }
          >
            <option value="">{t("除外発行時なし")}</option>
            {triggerCreatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの最終利用時で絞り込み")}
            value={webhookFilters.lastUsedHour}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedHour: event.target.value })
            }
          >
            <option value="">{t("最終利用時すべて")}</option>
            {triggerLastUsedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外最終利用時で絞り込み")}
            value={webhookFilters.excludeLastUsedHour}
            onChange={(event) =>
              updateWebhookFilters({ excludeLastUsedHour: event.target.value })
            }
          >
            <option value="">{t("除外最終利用時なし")}</option>
            {triggerLastUsedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの失効時で絞り込み")}
            value={webhookFilters.revokedHour}
            onChange={(event) =>
              updateWebhookFilters({ revokedHour: event.target.value })
            }
          >
            <option value="">{t("失効時すべて")}</option>
            {triggerRevokedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外失効時で絞り込み")}
            value={webhookFilters.excludeRevokedHour}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedHour: event.target.value })
            }
          >
            <option value="">{t("除外失効時なし")}</option>
            {triggerRevokedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Webhookの最小合計（レシピID含む）文字数")}
            type="number"
            min="0"
            max="4000"
            placeholder={t("合計（ID含む）文字数 ≥")}
            value={webhookFilters.minCombinedLength}
            onChange={(event) =>
              updateWebhookFilters({ minCombinedLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最大合計（レシピID含む）文字数")}
            type="number"
            min="0"
            max="4000"
            placeholder={t("合計（ID含む）文字数 ≤")}
            value={webhookFilters.maxCombinedLength}
            onChange={(event) =>
              updateWebhookFilters({ maxCombinedLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最小最短項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最短項目文字数 ≥")}
            value={webhookFilters.minShortestLength}
            onChange={(event) =>
              updateWebhookFilters({ minShortestLength: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの最大最短項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最短項目文字数 ≤")}
            value={webhookFilters.maxShortestLength}
            onChange={(event) =>
              updateWebhookFilters({ maxShortestLength: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの拡張区分で絞り込み")}
            value={webhookFilters.extendedCategory}
            onChange={(event) =>
              updateWebhookFilters({ extendedCategory: event.target.value })
            }
          >
            <option value="">{t("拡張区分すべて")}</option>
            {(
              [
                ["active-used-name-shared-prefix-shared-spaced", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
                ["active-used-name-shared-prefix-shared-compact", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
                ["active-used-name-shared-prefix-solo-spaced", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
                ["active-used-name-shared-prefix-solo-compact", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
                ["active-used-name-solo-prefix-shared-spaced", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
                ["active-used-name-solo-prefix-shared-compact", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
                ["active-used-name-solo-prefix-solo-spaced", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
                ["active-used-name-solo-prefix-solo-compact", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
                ["active-unused-name-shared-prefix-shared-spaced", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり")],
                ["active-unused-name-shared-prefix-shared-compact", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし")],
                ["active-unused-name-shared-prefix-solo-spaced", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり")],
                ["active-unused-name-shared-prefix-solo-compact", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし")],
                ["active-unused-name-solo-prefix-shared-spaced", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり")],
                ["active-unused-name-solo-prefix-shared-compact", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし")],
                ["active-unused-name-solo-prefix-solo-spaced", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり")],
                ["active-unused-name-solo-prefix-solo-compact", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし")],
                ["revoked-used-name-shared-prefix-shared-spaced", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
                ["revoked-used-name-shared-prefix-shared-compact", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
                ["revoked-used-name-shared-prefix-solo-spaced", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
                ["revoked-used-name-shared-prefix-solo-compact", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
                ["revoked-used-name-solo-prefix-shared-spaced", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
                ["revoked-used-name-solo-prefix-shared-compact", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
                ["revoked-used-name-solo-prefix-solo-spaced", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
                ["revoked-used-name-solo-prefix-solo-compact", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
                ["revoked-unused-name-shared-prefix-shared-spaced", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり")],
                ["revoked-unused-name-shared-prefix-shared-compact", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし")],
                ["revoked-unused-name-shared-prefix-solo-spaced", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり")],
                ["revoked-unused-name-shared-prefix-solo-compact", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし")],
                ["revoked-unused-name-solo-prefix-shared-spaced", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり")],
                ["revoked-unused-name-solo-prefix-shared-compact", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし")],
                ["revoked-unused-name-solo-prefix-solo-spaced", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり")],
                ["revoked-unused-name-solo-prefix-solo-compact", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし")],
              ] as const
            ).map(([extendedCategory, label]) => {
              const count = triggerExtendedCategoryCounts.find(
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
            aria-label={t("Webhookの除外拡張区分で絞り込み")}
            value={webhookFilters.excludeExtendedCategory}
            onChange={(event) =>
              updateWebhookFilters({ excludeExtendedCategory: event.target.value })
            }
          >
            <option value="">{t("除外拡張区分なし")}</option>
            {(
              [
                ["active-used-name-shared-prefix-shared-spaced", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
                ["active-used-name-shared-prefix-shared-compact", t("有効・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
                ["active-used-name-shared-prefix-solo-spaced", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
                ["active-used-name-shared-prefix-solo-compact", t("有効・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
                ["active-used-name-solo-prefix-shared-spaced", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
                ["active-used-name-solo-prefix-shared-compact", t("有効・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
                ["active-used-name-solo-prefix-solo-spaced", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
                ["active-used-name-solo-prefix-solo-compact", t("有効・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
                ["active-unused-name-shared-prefix-shared-spaced", t("有効・未利用・同名あり・同接頭辞あり・名前の空白あり")],
                ["active-unused-name-shared-prefix-shared-compact", t("有効・未利用・同名あり・同接頭辞あり・名前の空白なし")],
                ["active-unused-name-shared-prefix-solo-spaced", t("有効・未利用・同名あり・同接頭辞なし・名前の空白あり")],
                ["active-unused-name-shared-prefix-solo-compact", t("有効・未利用・同名あり・同接頭辞なし・名前の空白なし")],
                ["active-unused-name-solo-prefix-shared-spaced", t("有効・未利用・同名なし・同接頭辞あり・名前の空白あり")],
                ["active-unused-name-solo-prefix-shared-compact", t("有効・未利用・同名なし・同接頭辞あり・名前の空白なし")],
                ["active-unused-name-solo-prefix-solo-spaced", t("有効・未利用・同名なし・同接頭辞なし・名前の空白あり")],
                ["active-unused-name-solo-prefix-solo-compact", t("有効・未利用・同名なし・同接頭辞なし・名前の空白なし")],
                ["revoked-used-name-shared-prefix-shared-spaced", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白あり")],
                ["revoked-used-name-shared-prefix-shared-compact", t("失効済み・利用あり・同名あり・同接頭辞あり・名前の空白なし")],
                ["revoked-used-name-shared-prefix-solo-spaced", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白あり")],
                ["revoked-used-name-shared-prefix-solo-compact", t("失効済み・利用あり・同名あり・同接頭辞なし・名前の空白なし")],
                ["revoked-used-name-solo-prefix-shared-spaced", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白あり")],
                ["revoked-used-name-solo-prefix-shared-compact", t("失効済み・利用あり・同名なし・同接頭辞あり・名前の空白なし")],
                ["revoked-used-name-solo-prefix-solo-spaced", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白あり")],
                ["revoked-used-name-solo-prefix-solo-compact", t("失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし")],
                ["revoked-unused-name-shared-prefix-shared-spaced", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白あり")],
                ["revoked-unused-name-shared-prefix-shared-compact", t("失効済み・未利用・同名あり・同接頭辞あり・名前の空白なし")],
                ["revoked-unused-name-shared-prefix-solo-spaced", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白あり")],
                ["revoked-unused-name-shared-prefix-solo-compact", t("失効済み・未利用・同名あり・同接頭辞なし・名前の空白なし")],
                ["revoked-unused-name-solo-prefix-shared-spaced", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白あり")],
                ["revoked-unused-name-solo-prefix-shared-compact", t("失効済み・未利用・同名なし・同接頭辞あり・名前の空白なし")],
                ["revoked-unused-name-solo-prefix-solo-spaced", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり")],
                ["revoked-unused-name-solo-prefix-solo-compact", t("失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし")],
              ] as const
            ).map(([extendedCategory, label]) => {
              const count = triggerExtendedCategoryCounts.find(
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
            aria-label={t("Webhookの発行分で絞り込み")}
            value={webhookFilters.createdMinute}
            onChange={(event) =>
              updateWebhookFilters({ createdMinute: event.target.value })
            }
          >
            <option value="">{t("発行分すべて")}</option>
            {triggerCreatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外発行分で絞り込み")}
            value={webhookFilters.excludeCreatedMinute}
            onChange={(event) =>
              updateWebhookFilters({ excludeCreatedMinute: event.target.value })
            }
          >
            <option value="">{t("除外発行分なし")}</option>
            {triggerCreatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの最終利用分で絞り込み")}
            value={webhookFilters.lastUsedMinute}
            onChange={(event) =>
              updateWebhookFilters({ lastUsedMinute: event.target.value })
            }
          >
            <option value="">{t("最終利用分すべて")}</option>
            {triggerLastUsedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外最終利用分で絞り込み")}
            value={webhookFilters.excludeLastUsedMinute}
            onChange={(event) =>
              updateWebhookFilters({ excludeLastUsedMinute: event.target.value })
            }
          >
            <option value="">{t("除外最終利用分なし")}</option>
            {triggerLastUsedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの失効分で絞り込み")}
            value={webhookFilters.revokedMinute}
            onChange={(event) =>
              updateWebhookFilters({ revokedMinute: event.target.value })
            }
          >
            <option value="">{t("失効分すべて")}</option>
            {triggerRevokedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Webhookの除外失効分で絞り込み")}
            value={webhookFilters.excludeRevokedMinute}
            onChange={(event) =>
              updateWebhookFilters({ excludeRevokedMinute: event.target.value })
            }
          >
            <option value="">{t("除外失効分なし")}</option>
            {triggerRevokedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Webhookの文字数差の最小値")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("文字数差の最小値")}
            value={webhookFilters.minLengthSpread}
            onChange={(event) =>
              updateWebhookFilters({ minLengthSpread: event.target.value })
            }
          />
          <input
            aria-label={t("Webhookの文字数差の最大値")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("文字数差の最大値")}
            value={webhookFilters.maxLengthSpread}
            onChange={(event) =>
              updateWebhookFilters({ maxLengthSpread: event.target.value })
            }
          />
          <select
            aria-label={t("Webhookの並び順")}
            value={webhookFilters.sort}
            onChange={(event) =>
              updateWebhookFilters({ sort: event.target.value })
            }
          >
            <option value="registered">{t("Webhook発行順")}</option>
            <option value="name-asc">{t("名前の昇順")}</option>
            <option value="name-desc">{t("名前の降順")}</option>
            <option value="created-desc">{t("発行の新しい順")}</option>
            <option value="created-asc">{t("発行の古い順")}</option>
            <option value="last-used-desc">{t("最終利用の新しい順")}</option>
            <option value="last-used-asc">{t("最終利用の古い順")}</option>
            <option value="status">{t("有効なもの優先")}</option>
            <option value="relevance">{t("関連度の高い順")}</option>
            <option value="prefix-asc">{t("公開接頭辞の昇順")}</option>
            <option value="prefix-desc">{t("公開接頭辞の降順")}</option>
            <option value="revoked-first">{t("失効済み優先")}</option>
            <option value="used-first">{t("利用あり優先")}</option>
            <option value="unused-first">{t("未利用優先")}</option>
            <option value="name-length-asc">{t("名前の短い順")}</option>
            <option value="name-length-desc">{t("名前の長い順")}</option>
            <option value="id-asc">ID {t("昇順")}</option>
            <option value="id-desc">ID {t("降順")}</option>
            <option value="lifecycle">{t("複合区分順")}</option>
            <option value="revoked-desc">{t("失効の新しい順")}</option>
            <option value="revoked-asc">{t("失効の古い順")}</option>
            <option value="lifecycle-desc">{t("複合区分逆順")}</option>
            <option value="prefix-length-asc">
              {t("公開接頭辞の短い順")}
            </option>
            <option value="prefix-length-desc">
              {t("公開接頭辞の長い順")}
            </option>
            <option value="lifetime-asc">{t("有効期間の短い順")}</option>
            <option value="lifetime-desc">{t("有効期間の長い順")}</option>
            <option value="created-month-asc">
              {t("発行年月の古い順")}
            </option>
            <option value="created-month-desc">
              {t("発行年月の新しい順")}
            </option>
            <option value="last-used-month-asc">
              {t("最終利用年月の古い順")}
            </option>
            <option value="last-used-month-desc">
              {t("最終利用年月の新しい順")}
            </option>
            <option value="revoked-month-asc">
              {t("失効年月の古い順")}
            </option>
            <option value="revoked-month-desc">
              {t("失効年月の新しい順")}
            </option>
            <option value="id-length-asc">{t("IDの短い順")}</option>
            <option value="id-length-desc">{t("IDの長い順")}</option>
            <option value="state-category">{t("状態区分順")}</option>
            <option value="state-category-desc">{t("状態区分逆順")}</option>
            <option value="created-weekday-asc">{t("発行曜日の早い順")}</option>
            <option value="created-weekday-desc">{t("発行曜日の遅い順")}</option>
            <option value="last-used-weekday-asc">{t("最終利用曜日の早い順")}</option>
            <option value="last-used-weekday-desc">{t("最終利用曜日の遅い順")}</option>
            <option value="revoked-weekday-asc">{t("失効曜日の早い順")}</option>
            <option value="revoked-weekday-desc">{t("失効曜日の遅い順")}</option>
            <option value="created-day-asc">{t("発行日の早い順")}</option>
            <option value="created-day-desc">{t("発行日の遅い順")}</option>
            <option value="last-used-day-asc">{t("最終利用日の早い順")}</option>
            <option value="last-used-day-desc">{t("最終利用日の遅い順")}</option>
            <option value="revoked-day-asc">{t("失効日の早い順")}</option>
            <option value="revoked-day-desc">{t("失効日の遅い順")}</option>
            <option value="total-length-asc">{t("合計の短い順")}</option>
            <option value="total-length-desc">{t("合計の長い順")}</option>
            <option value="longest-length-asc">{t("最長項目の短い順")}</option>
            <option value="longest-length-desc">{t("最長項目の長い順")}</option>
            <option value="recipe-id-length-asc">{t("レシピIDの短い順")}</option>
            <option value="recipe-id-length-desc">{t("レシピIDの長い順")}</option>
            <option value="detail-category">{t("詳細区分順")}</option>
            <option value="detail-category-desc">{t("詳細区分逆順")}</option>
            <option value="created-hour-asc">{t("発行時の早い順")}</option>
            <option value="created-hour-desc">{t("発行時の遅い順")}</option>
            <option value="last-used-hour-asc">{t("最終利用時の早い順")}</option>
            <option value="last-used-hour-desc">{t("最終利用時の遅い順")}</option>
            <option value="revoked-hour-asc">{t("失効時の早い順")}</option>
            <option value="revoked-hour-desc">{t("失効時の遅い順")}</option>
            <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
            <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
            <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
            <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
            <option value="extended-category">{t("拡張区分順")}</option>
            <option value="extended-category-desc">{t("拡張区分逆順")}</option>
            <option value="created-minute-asc">{t("発行分の早い順")}</option>
            <option value="created-minute-desc">{t("発行分の遅い順")}</option>
            <option value="last-used-minute-asc">{t("最終利用分の早い順")}</option>
            <option value="last-used-minute-desc">{t("最終利用分の遅い順")}</option>
            <option value="revoked-minute-asc">{t("失効分の早い順")}</option>
            <option value="revoked-minute-desc">{t("失効分の遅い順")}</option>
            <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
            <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          </select>
          <select
            aria-label={t("Webhookの発行期間プリセット")}
            value=""
            onChange={(event) => {
              if (!event.target.value) return;
              updateWebhookFilters(
                webhookListPeriodRange(
                  event.target.value as WebhookListPeriod,
                ),
              );
            }}
          >
            <option value="">{t("発行期間プリセット")}</option>
            <option value="today">{t("今日")}</option>
            <option value="past7">{t("過去7日")}</option>
            <option value="past30">{t("過去30日")}</option>
            <option value="all">{t("期間すべて")}</option>
          </select>
          <input
            aria-label={t("Webhook発行開始日")}
            type="date"
            value={webhookFilters.from}
            onChange={(event) =>
              updateWebhookFilters({ from: event.target.value })
            }
          />
          <input
            aria-label={t("Webhook発行終了日")}
            type="date"
            value={webhookFilters.to}
            onChange={(event) =>
              updateWebhookFilters({ to: event.target.value })
            }
          />
          <input
            aria-label={t("Webhook最終利用開始日")}
            type="date"
            value={webhookFilters.lastFrom}
            onChange={(event) =>
              updateWebhookFilters({ lastFrom: event.target.value })
            }
          />
          <input
            aria-label={t("Webhook最終利用終了日")}
            type="date"
            value={webhookFilters.lastTo}
            onChange={(event) =>
              updateWebhookFilters({ lastTo: event.target.value })
            }
          />
          <input
            aria-label={t("Webhook失効開始日")}
            type="date"
            value={webhookFilters.revokedFrom}
            onChange={(event) =>
              updateWebhookFilters({ revokedFrom: event.target.value })
            }
          />
          <input
            aria-label={t("Webhook失効終了日")}
            type="date"
            value={webhookFilters.revokedTo}
            onChange={(event) =>
              updateWebhookFilters({ revokedTo: event.target.value })
            }
          />
          <button
            type="button"
            className="secondary"
            disabled={!triggerRecipeId}
            onClick={() => void refreshTriggers(triggerRecipeId)}
          >
            {t("取得")}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={activeWebhookListFilterCount(webhookFilters) === 0}
            onClick={() => setWebhookFilters(emptyWebhookListFilters)}
          >
            {t("条件をクリア")}
            {activeWebhookListFilterCount(webhookFilters) > 0
              ? ` (${activeWebhookListFilterCount(webhookFilters)})`
              : ""}
          </button>
        </div>
        {webhookListFilterError(webhookFilters) && (
          <p className="empty-state" role="alert">
            {webhookListFilterError(webhookFilters) === "status"
              ? t("状態と除外状態は別のものにしてください。")
              : webhookListFilterError(webhookFilters) === "usage"
                ? t("利用有無と除外利用有無は別のものにしてください。")
                : webhookListFilterError(webhookFilters) === "lifecycle"
                  ? t("複合区分と状態・利用有無・期間の条件が矛盾しています。")
                  : webhookListFilterError(webhookFilters) === "year"
                    ? t("発行年と除外発行年は別のものにしてください。")
                    : webhookListFilterError(webhookFilters) === "nameLength"
                      ? t("名前文字数の下限は上限以下にしてください。")
                      : webhookListFilterError(webhookFilters) ===
                          "lastUsedYear"
                        ? t(
                            "最終利用年と除外最終利用年は別のものにし、未利用とは組み合わせないでください。",
                          )
                        : webhookListFilterError(webhookFilters) ===
                            "revokedYear"
                          ? t(
                              "失効年と除外失効年は別のものにし、有効なものとは組み合わせないでください。",
                            )
                          : webhookListFilterError(webhookFilters) ===
                              "prefixLength"
                            ? t(
                                "公開接頭辞文字数の下限は上限以下にしてください。",
                              )
                            : webhookListFilterError(webhookFilters) ===
                                "lifetime"
                              ? t(
                                  "有効期間の下限は上限以下にし、有効なものとは組み合わせないでください。",
                                )
                              : webhookListFilterError(webhookFilters) ===
                                  "createdMonth"
                                ? t(
                                    "発行年月と除外発行年月・発行年の条件を見直してください。",
                                  )
                                : webhookListFilterError(webhookFilters) ===
                                    "lastUsedMonth"
                                  ? t(
                                      "最終利用年月と除外最終利用年月・最終利用年・未利用の条件を見直してください。",
                                    )
                                  : webhookListFilterError(webhookFilters) ===
                                      "revokedMonth"
                                    ? t(
                                        "失効年月と除外失効年月・失効年・有効なものの条件を見直してください。",
                                      )
                                    : webhookListFilterError(webhookFilters) ===
                                        "idLength"
                                      ? t(
                                          "IDの文字数下限は上限以下にしてください。",
                                        )
                                      : webhookListFilterError(
                                            webhookFilters,
                                          ) === "state-category"
                                        ? t(
                                            "状態区分と他の条件が矛盾しています。",
                                          )
                                        : webhookListFilterError(
                                              webhookFilters,
                                            ) === "weekday"
                                          ? t(
                                              "曜日と除外曜日・利用有無・状態の条件を見直してください。",
                                            )
                                          : webhookListFilterError(
                                                webhookFilters,
                                              ) === "day"
                                            ? t(
                                                "日と除外日・年月・利用有無・状態の条件を見直してください。",
                                              )
                                            : webhookListFilterError(
                                                  webhookFilters,
                                                ) === "totalLength"
                                              ? t(
                                                  "合計文字数の範囲と個別の文字数範囲を見直してください。",
                                                )
                                              : webhookListFilterError(
                                                    webhookFilters,
                                                  ) === "longestLength"
                                                ? t(
                                                    "最長項目文字数の範囲と個別の文字数範囲を見直してください。",
                                                  )
                                                : webhookListFilterError(
                                                      webhookFilters,
                                                    ) === "recipeIdLength"
                                                  ? t(
                                                      "レシピID文字数の下限は上限以下にしてください。",
                                                    )
                                                  : webhookListFilterError(
                                                        webhookFilters,
                                                      ) === "detail-category"
                                                    ? t(
                                                        "詳細区分と他の条件が矛盾しています。",
                                                      )
                                                    : webhookListFilterError(
                                                          webhookFilters,
                                                        ) === "hour"
                                                      ? t(
                                                          "時と除外時・利用有無・状態の条件を見直してください。",
                                                        )
                                                      : webhookListFilterError(
                                                            webhookFilters,
                                                          ) === "combinedLength"
                                                        ? t(
                                                            "合計（ID含む）文字数の範囲と個別の文字数範囲を見直してください。",
                                                          )
                                                        : webhookListFilterError(
                                                              webhookFilters,
                                                            ) ===
                                                            "shortestLength"
                                                          ? t(
                                                              "最短項目文字数の範囲と個別の文字数範囲を見直してください。",
                                                            )
                                                          : webhookListFilterError(
                                                                webhookFilters,
                                                              ) ===
                                                              "extended-category"
                                                            ? t(
                                                                "拡張区分と他の条件が矛盾しています。",
                                                              )
                                                            : webhookListFilterError(
                                                                  webhookFilters,
                                                                ) ===
                                                                "created-minute"
                                                              ? t(
                                                                  "発行分と除外発行分は違うものにしてください。",
                                                                )
                                                              : webhookListFilterError(
                                                                    webhookFilters,
                                                                  ) ===
                                                                  "last-used-minute"
                                                                ? t(
                                                                    "最終利用分と除外最終利用分・利用有無の条件を見直してください。",
                                                                  )
                                                                : webhookListFilterError(
                                                                      webhookFilters,
                                                                    ) ===
                                                                    "revoked-minute"
                                                                  ? t(
                                                                      "失効分と除外失効分・状態の条件を見直してください。",
                                                                    )
                                                                  : webhookListFilterError(
                                                                        webhookFilters,
                                                                      ) ===
                                                                      "length-spread"
                                                                    ? t(
                                                                        "文字数差の範囲と個別の文字数範囲を確認してください。",
                                                                      )
                                                                    : t(
                                                      "開始日は終了日以前にしてください。",
                                                    )}
          </p>
        )}
        {webhookListStatus && (
          <p className="marketplace-status" role="status">
            {webhookListStatus}
          </p>
        )}
        {triggerRecipeId &&
        triggersLoaded &&
        !triggersLoadFailed &&
        triggers.length === 0 ? (
          <p className="empty-state">
            {activeWebhookListFilterCount(webhookFilters) > 0
              ? t("条件に合うWebhookはありません。")
              : t("このレシピのトリガーはまだありません。")}
          </p>
        ) : triggers.length > 0 ? (
          <>
            <div className="saved-grid">
              {triggers.slice(0, triggerVisible).map((trigger) => (
                <article key={trigger.id} className="trigger-card">
                  <b>
                    {trigger.name}
                    {trigger.revokedAt ? t("（失効済み）") : ""}
                  </b>
                  <small>
                    {trigger.prefix}… ·{" "}
                    {new Date(trigger.createdAt).toLocaleString(dateLocale)}
                    {trigger.lastUsedAt
                      ? t(" · 最終利用 {date}", {
                          date: new Date(trigger.lastUsedAt).toLocaleString(
                            dateLocale,
                          ),
                        })
                      : ""}
                  </small>
                  {!trigger.revokedAt && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => revokeTrigger(trigger.id)}
                    >
                      {t("失効")}
                    </button>
                  )}
                </article>
              ))}
            </div>
            {triggerVisible < triggerTotal && (
              <div className="history-tools">
                <button
                  type="button"
                  className="secondary"
                  disabled={triggerLoadingMore}
                  onClick={() => void showMoreTriggers()}
                >
                  {triggerLoadingMore ? t("読み込み中…") : t("さらに表示")}
                </button>
              </div>
            )}
          </>
        ) : null}
      </section>
      <section className="saved-panel" aria-labelledby="schedules-title">
        <div className="section-title">
          <h2 id="schedules-title">SCHEDULES</h2>
          <b>{scheduleTotalAll} schedules</b>
        </div>
        <div className="history-tools">
          <select
            aria-label={t("スケジュール対象レシピ")}
            value={scheduleRecipeId}
            onChange={(event) => {
              setScheduleRecipeId(event.target.value);
              void refreshSchedules(event.target.value);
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
            aria-label={t("スケジュール名")}
            placeholder={t("スケジュール名（例: 毎時の確認）")}
            value={scheduleName}
            onChange={(event) => setScheduleName(event.target.value)}
          />
          <input
            aria-label={t("定期実行の入力")}
            placeholder={t("実行時の入力メッセージ")}
            value={scheduleMessage}
            onChange={(event) => setScheduleMessage(event.target.value)}
          />
          <input
            aria-label={t("実行間隔（分）")}
            type="number"
            min="1"
            max="10080"
            value={scheduleInterval}
            onChange={(event) => setScheduleInterval(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={createSchedule}
            disabled={
              !scheduleRecipeId ||
              !scheduleName.trim() ||
              !scheduleMessage.trim()
            }
          >
            {t("登録")}
          </button>
        </div>
        <div className="history-tools">
          <input
            type="search"
            autoComplete="off"
            aria-label={t("スケジュール検索")}
            placeholder={t("名前・入力・最終結果…")}
            value={scheduleFilters.query}
            onChange={(event) =>
              updateScheduleFilters({ query: event.target.value })
            }
          />
          <select
            aria-label={t("スケジュールの検索対象")}
            value={scheduleFilters.match}
            onChange={(event) =>
              updateScheduleFilters({ match: event.target.value })
            }
          >
            <option value="all">{t("検索対象すべて")}</option>
            <option value="id">ID</option>
            <option value="name">{t("名前")}</option>
            <option value="message">{t("入力")}</option>
            <option value="status">{t("最終結果")}</option>
            <option value="error">{t("エラー")}</option>
            <option value="state">{t("有効状態")}</option>
          </select>
          <select
            aria-label={t("スケジュールの有効状態で絞り込み")}
            value={scheduleFilters.enabled}
            onChange={(event) =>
              updateScheduleFilters({ enabled: event.target.value })
            }
          >
            <option value="">{t("有効状態すべて")}</option>
            {([true, false] as const).map((enabled) => {
              const count = scheduleEnabledCounts.find(
                (entry) => entry.enabled === enabled,
              )?.count;
              const label = enabled ? t("有効") : t("無効");
              return (
                <option key={String(enabled)} value={String(enabled)}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの最終結果で絞り込み")}
            value={scheduleFilters.lastStatus}
            onChange={(event) =>
              updateScheduleFilters({ lastStatus: event.target.value })
            }
          >
            <option value="">{t("最終結果すべて")}</option>
            {(["success", "failed", "skipped", "none"] as const).map(
              (status) => {
                const count = scheduleLastStatusCounts.find(
                  (entry) => entry.status === status,
                )?.count;
                const label =
                  status === "success"
                    ? t("成功")
                    : status === "failed"
                      ? t("失敗")
                      : status === "skipped"
                        ? t("見送り")
                        : t("未実行");
                return (
                  <option key={status} value={status}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              },
            )}
          </select>
          <select
            aria-label={t("スケジュールの除外最終結果で絞り込み")}
            value={scheduleFilters.excludeLastStatus}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastStatus: event.target.value })
            }
          >
            <option value="">{t("除外最終結果なし")}</option>
            {(["success", "failed", "skipped", "none"] as const).map(
              (status) => {
                const count = scheduleLastStatusCounts.find(
                  (entry) => entry.status === status,
                )?.count;
                const label =
                  status === "success"
                    ? t("成功")
                    : status === "failed"
                      ? t("失敗")
                      : status === "skipped"
                        ? t("見送り")
                        : t("未実行");
                return (
                  <option key={status} value={status}>
                    {count === undefined ? label : `${label} (${count})`}
                  </option>
                );
              },
            )}
          </select>
          <select
            aria-label={t("スケジュールのエラーの有無で絞り込み")}
            value={scheduleFilters.errorPresence}
            onChange={(event) =>
              updateScheduleFilters({ errorPresence: event.target.value })
            }
          >
            <option value="">{t("エラーの有無すべて")}</option>
            {(
              [
                ["with", true, t("エラーあり")],
                ["without", false, t("エラーなし")],
              ] as const
            ).map(([value, hasError, label]) => {
              const count = scheduleErrorPresenceCounts.find(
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
            aria-label={t("スケジュールの期限状態で絞り込み")}
            value={scheduleFilters.dueState}
            onChange={(event) =>
              updateScheduleFilters({ dueState: event.target.value })
            }
          >
            <option value="">{t("期限状態すべて")}</option>
            {(
              [
                ["overdue", t("期限切れ（有効）")],
                ["upcoming", t("今後実行（有効）")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleDueStateCounts.find(
                (entry) => entry.dueState === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの除外期限状態で絞り込み")}
            value={scheduleFilters.excludeDueState}
            onChange={(event) =>
              updateScheduleFilters({ excludeDueState: event.target.value })
            }
          >
            <option value="">{t("除外期限状態なし")}</option>
            {(
              [
                ["overdue", t("期限切れ（有効）")],
                ["upcoming", t("今後実行（有効）")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleDueStateCounts.find(
                (entry) => entry.dueState === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの間隔帯で絞り込み")}
            value={scheduleFilters.intervalBand}
            onChange={(event) =>
              updateScheduleFilters({ intervalBand: event.target.value })
            }
          >
            <option value="">{t("間隔帯すべて")}</option>
            {(
              [
                ["hourly", t("1時間以内ごと")],
                ["daily", t("1日以内ごと")],
                ["weekly", t("1日超ごと")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleIntervalBandCounts.find(
                (entry) => entry.band === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの除外間隔帯で絞り込み")}
            value={scheduleFilters.excludeIntervalBand}
            onChange={(event) =>
              updateScheduleFilters({
                excludeIntervalBand: event.target.value,
              })
            }
          >
            <option value="">{t("除外間隔帯なし")}</option>
            {(
              [
                ["hourly", t("1時間以内ごと")],
                ["daily", t("1日以内ごと")],
                ["weekly", t("1日超ごと")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleIntervalBandCounts.find(
                (entry) => entry.band === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの最終実行の有無で絞り込み")}
            value={scheduleFilters.runPresence}
            onChange={(event) =>
              updateScheduleFilters({ runPresence: event.target.value })
            }
          >
            <option value="">{t("最終実行の有無すべて")}</option>
            {(
              [
                ["with", true, t("最終実行あり")],
                ["without", false, t("最終実行なし")],
              ] as const
            ).map(([value, hasLastRun, label]) => {
              const count = scheduleRunPresenceCounts.find(
                (entry) => entry.hasLastRun === hasLastRun,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの登録年で絞り込み")}
            value={scheduleFilters.createdYear}
            onChange={(event) =>
              updateScheduleFilters({ createdYear: event.target.value })
            }
          >
            <option value="">{t("登録年すべて")}</option>
            {scheduleYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外登録年で絞り込み")}
            value={scheduleFilters.excludeCreatedYear}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedYear: event.target.value })
            }
          >
            <option value="">{t("除外登録年なし")}</option>
            {scheduleYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの複合区分で絞り込み")}
            value={scheduleFilters.lifecycle}
            onChange={(event) =>
              updateScheduleFilters({ lifecycle: event.target.value })
            }
          >
            <option value="">{t("複合区分すべて")}</option>
            {(
              [
                ["enabled-overdue", t("有効・期限切れ")],
                ["enabled-upcoming", t("有効・今後実行")],
                ["disabled", t("無効")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleLifecycleCounts.find(
                (entry) => entry.lifecycle === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの除外複合区分で絞り込み")}
            value={scheduleFilters.excludeLifecycle}
            onChange={(event) =>
              updateScheduleFilters({ excludeLifecycle: event.target.value })
            }
          >
            <option value="">{t("除外複合区分なし")}</option>
            {(
              [
                ["enabled-overdue", t("有効・期限切れ")],
                ["enabled-upcoming", t("有効・今後実行")],
                ["disabled", t("無効")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleLifecycleCounts.find(
                (entry) => entry.lifecycle === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの更新年で絞り込み")}
            value={scheduleFilters.updatedYear}
            onChange={(event) =>
              updateScheduleFilters({ updatedYear: event.target.value })
            }
          >
            <option value="">{t("更新年すべて")}</option>
            {scheduleUpdatedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外更新年で絞り込み")}
            value={scheduleFilters.excludeUpdatedYear}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedYear: event.target.value })
            }
          >
            <option value="">{t("除外更新年なし")}</option>
            {scheduleUpdatedYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの最終実行年で絞り込み")}
            value={scheduleFilters.lastRunYear}
            onChange={(event) =>
              updateScheduleFilters({ lastRunYear: event.target.value })
            }
          >
            <option value="">{t("最終実行年すべて")}</option>
            {scheduleLastRunYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外最終実行年で絞り込み")}
            value={scheduleFilters.excludeLastRunYear}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunYear: event.target.value })
            }
          >
            <option value="">{t("除外最終実行年なし")}</option>
            {scheduleLastRunYearCounts.map((entry) => (
              <option key={entry.year} value={String(entry.year)}>
                {`${entry.year} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの変更記録の有無で絞り込み")}
            value={scheduleFilters.editedPresence}
            onChange={(event) =>
              updateScheduleFilters({ editedPresence: event.target.value })
            }
          >
            <option value="">{t("変更記録の有無すべて")}</option>
            {(
              [
                ["with", true, t("変更記録あり")],
                ["without", false, t("変更記録なし")],
              ] as const
            ).map(([value, edited, label]) => {
              const count = scheduleEditedPresenceCounts.find(
                (entry) => entry.edited === edited,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの状態区分で絞り込み")}
            value={scheduleFilters.category}
            onChange={(event) =>
              updateScheduleFilters({ category: event.target.value })
            }
          >
            <option value="">{t("状態区分すべて")}</option>
            {(
              [
                ["enabled-no-error", t("有効・エラーなし")],
                ["enabled-error", t("有効・エラーあり")],
                ["disabled-no-error", t("無効・エラーなし")],
                ["disabled-error", t("無効・エラーあり")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleCategoryCounts.find(
                (entry) => entry.category === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの除外状態区分で絞り込み")}
            value={scheduleFilters.excludeCategory}
            onChange={(event) =>
              updateScheduleFilters({ excludeCategory: event.target.value })
            }
          >
            <option value="">{t("除外状態区分なし")}</option>
            {(
              [
                ["enabled-no-error", t("有効・エラーなし")],
                ["enabled-error", t("有効・エラーあり")],
                ["disabled-no-error", t("無効・エラーなし")],
                ["disabled-error", t("無効・エラーあり")],
              ] as const
            ).map(([value, label]) => {
              const count = scheduleCategoryCounts.find(
                (entry) => entry.category === value,
              )?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("スケジュールの登録年月で絞り込み")}
            value={scheduleFilters.createdMonth}
            onChange={(event) =>
              updateScheduleFilters({ createdMonth: event.target.value })
            }
          >
            <option value="">{t("登録年月すべて")}</option>
            {scheduleCreatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外登録年月で絞り込み")}
            value={scheduleFilters.excludeCreatedMonth}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedMonth: event.target.value })
            }
          >
            <option value="">{t("除外登録年月なし")}</option>
            {scheduleCreatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの更新年月で絞り込み")}
            value={scheduleFilters.updatedMonth}
            onChange={(event) =>
              updateScheduleFilters({ updatedMonth: event.target.value })
            }
          >
            <option value="">{t("更新年月すべて")}</option>
            {scheduleUpdatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外更新年月で絞り込み")}
            value={scheduleFilters.excludeUpdatedMonth}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedMonth: event.target.value })
            }
          >
            <option value="">{t("除外更新年月なし")}</option>
            {scheduleUpdatedMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの最終実行年月で絞り込み")}
            value={scheduleFilters.lastRunMonth}
            onChange={(event) =>
              updateScheduleFilters({ lastRunMonth: event.target.value })
            }
          >
            <option value="">{t("最終実行年月すべて")}</option>
            {scheduleLastRunMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外最終実行年月で絞り込み")}
            value={scheduleFilters.excludeLastRunMonth}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunMonth: event.target.value })
            }
          >
            <option value="">{t("除外最終実行年月なし")}</option>
            {scheduleLastRunMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの次回年月で絞り込み")}
            value={scheduleFilters.nextMonth}
            onChange={(event) =>
              updateScheduleFilters({ nextMonth: event.target.value })
            }
          >
            <option value="">{t("次回年月すべて")}</option>
            {scheduleNextMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外次回年月で絞り込み")}
            value={scheduleFilters.excludeNextMonth}
            onChange={(event) =>
              updateScheduleFilters({ excludeNextMonth: event.target.value })
            }
          >
            <option value="">{t("除外次回年月なし")}</option>
            {scheduleNextMonthCounts.map((entry) => (
              <option key={entry.month} value={entry.month}>
                {`${entry.month} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの詳細状態区分で絞り込み")}
            value={scheduleFilters.stateCategory}
            onChange={(event) =>
              updateScheduleFilters({ stateCategory: event.target.value })
            }
          >
            <option value="">{t("詳細状態区分すべて")}</option>
            {(
              [
                ["enabled-no-error-run", t("有効／エラーなし／最終実行あり")],
                ["enabled-no-error-no-run", t("有効／エラーなし／最終実行なし")],
                ["enabled-error-run", t("有効／エラーあり／最終実行あり")],
                ["enabled-error-no-run", t("有効／エラーあり／最終実行なし")],
                ["disabled-no-error-run", t("無効／エラーなし／最終実行あり")],
                ["disabled-no-error-no-run", t("無効／エラーなし／最終実行なし")],
                ["disabled-error-run", t("無効／エラーあり／最終実行あり")],
                ["disabled-error-no-run", t("無効／エラーあり／最終実行なし")],
              ] as const
            ).map(([stateCategory, label]) => {
              const count = scheduleStateCategoryCounts.find(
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
            aria-label={t("スケジュールの除外詳細状態区分で絞り込み")}
            value={scheduleFilters.excludeStateCategory}
            onChange={(event) =>
              updateScheduleFilters({ excludeStateCategory: event.target.value })
            }
          >
            <option value="">{t("除外詳細状態区分なし")}</option>
            {(
              [
                ["enabled-no-error-run", t("有効／エラーなし／最終実行あり")],
                ["enabled-no-error-no-run", t("有効／エラーなし／最終実行なし")],
                ["enabled-error-run", t("有効／エラーあり／最終実行あり")],
                ["enabled-error-no-run", t("有効／エラーあり／最終実行なし")],
                ["disabled-no-error-run", t("無効／エラーなし／最終実行あり")],
                ["disabled-no-error-no-run", t("無効／エラーなし／最終実行なし")],
                ["disabled-error-run", t("無効／エラーあり／最終実行あり")],
                ["disabled-error-no-run", t("無効／エラーあり／最終実行なし")],
              ] as const
            ).map(([stateCategory, label]) => {
              const count = scheduleStateCategoryCounts.find(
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
            aria-label={t("スケジュールの登録曜日で絞り込み")}
            value={scheduleFilters.createdWeekday}
            onChange={(event) =>
              updateScheduleFilters({ createdWeekday: event.target.value })
            }
          >
            <option value="">{t("登録曜日すべて")}</option>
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
              const count = scheduleCreatedWeekdayCounts.find(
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
            aria-label={t("スケジュールの除外登録曜日で絞り込み")}
            value={scheduleFilters.excludeCreatedWeekday}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedWeekday: event.target.value })
            }
          >
            <option value="">{t("除外登録曜日なし")}</option>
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
              const count = scheduleCreatedWeekdayCounts.find(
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
            aria-label={t("スケジュールの更新曜日で絞り込み")}
            value={scheduleFilters.updatedWeekday}
            onChange={(event) =>
              updateScheduleFilters({ updatedWeekday: event.target.value })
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
              const count = scheduleUpdatedWeekdayCounts.find(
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
            aria-label={t("スケジュールの除外更新曜日で絞り込み")}
            value={scheduleFilters.excludeUpdatedWeekday}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedWeekday: event.target.value })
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
              const count = scheduleUpdatedWeekdayCounts.find(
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
            aria-label={t("スケジュールの最終実行曜日で絞り込み")}
            value={scheduleFilters.lastRunWeekday}
            onChange={(event) =>
              updateScheduleFilters({ lastRunWeekday: event.target.value })
            }
          >
            <option value="">{t("最終実行曜日すべて")}</option>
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
              const count = scheduleLastRunWeekdayCounts.find(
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
            aria-label={t("スケジュールの除外最終実行曜日で絞り込み")}
            value={scheduleFilters.excludeLastRunWeekday}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunWeekday: event.target.value })
            }
          >
            <option value="">{t("除外最終実行曜日なし")}</option>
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
              const count = scheduleLastRunWeekdayCounts.find(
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
            aria-label={t("スケジュールの次回曜日で絞り込み")}
            value={scheduleFilters.nextWeekday}
            onChange={(event) =>
              updateScheduleFilters({ nextWeekday: event.target.value })
            }
          >
            <option value="">{t("次回曜日すべて")}</option>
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
              const count = scheduleNextWeekdayCounts.find(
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
            aria-label={t("スケジュールの除外次回曜日で絞り込み")}
            value={scheduleFilters.excludeNextWeekday}
            onChange={(event) =>
              updateScheduleFilters({ excludeNextWeekday: event.target.value })
            }
          >
            <option value="">{t("除外次回曜日なし")}</option>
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
              const count = scheduleNextWeekdayCounts.find(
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
            aria-label={t("スケジュールの登録日で絞り込み")}
            value={scheduleFilters.createdDay}
            onChange={(event) =>
              updateScheduleFilters({ createdDay: event.target.value })
            }
          >
            <option value="">{t("登録日すべて")}</option>
            {scheduleCreatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外登録日で絞り込み")}
            value={scheduleFilters.excludeCreatedDay}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedDay: event.target.value })
            }
          >
            <option value="">{t("除外登録日なし")}</option>
            {scheduleCreatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの更新日で絞り込み")}
            value={scheduleFilters.updatedDay}
            onChange={(event) =>
              updateScheduleFilters({ updatedDay: event.target.value })
            }
          >
            <option value="">{t("更新日すべて")}</option>
            {scheduleUpdatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外更新日で絞り込み")}
            value={scheduleFilters.excludeUpdatedDay}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedDay: event.target.value })
            }
          >
            <option value="">{t("除外更新日なし")}</option>
            {scheduleUpdatedDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの最終実行日で絞り込み")}
            value={scheduleFilters.lastRunDay}
            onChange={(event) =>
              updateScheduleFilters({ lastRunDay: event.target.value })
            }
          >
            <option value="">{t("最終実行日すべて")}</option>
            {scheduleLastRunDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外最終実行日で絞り込み")}
            value={scheduleFilters.excludeLastRunDay}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunDay: event.target.value })
            }
          >
            <option value="">{t("除外最終実行日なし")}</option>
            {scheduleLastRunDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの次回日で絞り込み")}
            value={scheduleFilters.nextDay}
            onChange={(event) =>
              updateScheduleFilters({ nextDay: event.target.value })
            }
          >
            <option value="">{t("次回日すべて")}</option>
            {scheduleNextDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外次回日で絞り込み")}
            value={scheduleFilters.excludeNextDay}
            onChange={(event) =>
              updateScheduleFilters({ excludeNextDay: event.target.value })
            }
          >
            <option value="">{t("除外次回日なし")}</option>
            {scheduleNextDayCounts.map((entry) => (
              <option key={entry.day} value={String(entry.day)}>
                {`${entry.day} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("スケジュールの最小合計文字数")}
            type="number"
            min="0"
            max="26000"
            placeholder={t("合計文字数 ≥")}
            value={scheduleFilters.minTotalLength}
            onChange={(event) =>
              updateScheduleFilters({ minTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最大合計文字数")}
            type="number"
            min="0"
            max="26000"
            placeholder={t("合計文字数 ≤")}
            value={scheduleFilters.maxTotalLength}
            onChange={(event) =>
              updateScheduleFilters({ maxTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最小最長項目文字数")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("最長項目文字数 ≥")}
            value={scheduleFilters.minLongestLength}
            onChange={(event) =>
              updateScheduleFilters({ minLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最大最長項目文字数")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("最長項目文字数 ≤")}
            value={scheduleFilters.maxLongestLength}
            onChange={(event) =>
              updateScheduleFilters({ maxLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最小レシピID文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("レシピID文字数 ≥")}
            value={scheduleFilters.minRecipeIdLength}
            onChange={(event) =>
              updateScheduleFilters({ minRecipeIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最大レシピID文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("レシピID文字数 ≤")}
            value={scheduleFilters.maxRecipeIdLength}
            onChange={(event) =>
              updateScheduleFilters({ maxRecipeIdLength: event.target.value })
            }
          />
          <select
            aria-label={t("スケジュールの詳細区分で絞り込み")}
            value={scheduleFilters.detailCategory}
            onChange={(event) =>
              updateScheduleFilters({ detailCategory: event.target.value })
            }
          >
            <option value="">{t("詳細区分すべて")}</option>
            {(
              [
                ["enabled-no-error-run-edited", t("有効／エラーなし／最終実行あり／変更記録あり")],
                ["enabled-no-error-run-unedited", t("有効／エラーなし／最終実行あり／変更記録なし")],
                ["enabled-no-error-no-run-edited", t("有効／エラーなし／最終実行なし／変更記録あり")],
                ["enabled-no-error-no-run-unedited", t("有効／エラーなし／最終実行なし／変更記録なし")],
                ["enabled-error-run-edited", t("有効／エラーあり／最終実行あり／変更記録あり")],
                ["enabled-error-run-unedited", t("有効／エラーあり／最終実行あり／変更記録なし")],
                ["enabled-error-no-run-edited", t("有効／エラーあり／最終実行なし／変更記録あり")],
                ["enabled-error-no-run-unedited", t("有効／エラーあり／最終実行なし／変更記録なし")],
                ["disabled-no-error-run-edited", t("無効／エラーなし／最終実行あり／変更記録あり")],
                ["disabled-no-error-run-unedited", t("無効／エラーなし／最終実行あり／変更記録なし")],
                ["disabled-no-error-no-run-edited", t("無効／エラーなし／最終実行なし／変更記録あり")],
                ["disabled-no-error-no-run-unedited", t("無効／エラーなし／最終実行なし／変更記録なし")],
                ["disabled-error-run-edited", t("無効／エラーあり／最終実行あり／変更記録あり")],
                ["disabled-error-run-unedited", t("無効／エラーあり／最終実行あり／変更記録なし")],
                ["disabled-error-no-run-edited", t("無効／エラーあり／最終実行なし／変更記録あり")],
                ["disabled-error-no-run-unedited", t("無効／エラーあり／最終実行なし／変更記録なし")],
              ] as const
            ).map(([detailCategory, label]) => {
              const count = scheduleDetailCategoryCounts.find(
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
            aria-label={t("スケジュールの除外詳細区分で絞り込み")}
            value={scheduleFilters.excludeDetailCategory}
            onChange={(event) =>
              updateScheduleFilters({ excludeDetailCategory: event.target.value })
            }
          >
            <option value="">{t("除外詳細区分なし")}</option>
            {(
              [
                ["enabled-no-error-run-edited", t("有効／エラーなし／最終実行あり／変更記録あり")],
                ["enabled-no-error-run-unedited", t("有効／エラーなし／最終実行あり／変更記録なし")],
                ["enabled-no-error-no-run-edited", t("有効／エラーなし／最終実行なし／変更記録あり")],
                ["enabled-no-error-no-run-unedited", t("有効／エラーなし／最終実行なし／変更記録なし")],
                ["enabled-error-run-edited", t("有効／エラーあり／最終実行あり／変更記録あり")],
                ["enabled-error-run-unedited", t("有効／エラーあり／最終実行あり／変更記録なし")],
                ["enabled-error-no-run-edited", t("有効／エラーあり／最終実行なし／変更記録あり")],
                ["enabled-error-no-run-unedited", t("有効／エラーあり／最終実行なし／変更記録なし")],
                ["disabled-no-error-run-edited", t("無効／エラーなし／最終実行あり／変更記録あり")],
                ["disabled-no-error-run-unedited", t("無効／エラーなし／最終実行あり／変更記録なし")],
                ["disabled-no-error-no-run-edited", t("無効／エラーなし／最終実行なし／変更記録あり")],
                ["disabled-no-error-no-run-unedited", t("無効／エラーなし／最終実行なし／変更記録なし")],
                ["disabled-error-run-edited", t("無効／エラーあり／最終実行あり／変更記録あり")],
                ["disabled-error-run-unedited", t("無効／エラーあり／最終実行あり／変更記録なし")],
                ["disabled-error-no-run-edited", t("無効／エラーあり／最終実行なし／変更記録あり")],
                ["disabled-error-no-run-unedited", t("無効／エラーあり／最終実行なし／変更記録なし")],
              ] as const
            ).map(([detailCategory, label]) => {
              const count = scheduleDetailCategoryCounts.find(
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
            aria-label={t("スケジュールの登録時で絞り込み")}
            value={scheduleFilters.createdHour}
            onChange={(event) =>
              updateScheduleFilters({ createdHour: event.target.value })
            }
          >
            <option value="">{t("登録時すべて")}</option>
            {scheduleCreatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外登録時で絞り込み")}
            value={scheduleFilters.excludeCreatedHour}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedHour: event.target.value })
            }
          >
            <option value="">{t("除外登録時なし")}</option>
            {scheduleCreatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの更新時で絞り込み")}
            value={scheduleFilters.updatedHour}
            onChange={(event) =>
              updateScheduleFilters({ updatedHour: event.target.value })
            }
          >
            <option value="">{t("更新時すべて")}</option>
            {scheduleUpdatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外更新時で絞り込み")}
            value={scheduleFilters.excludeUpdatedHour}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedHour: event.target.value })
            }
          >
            <option value="">{t("除外更新時なし")}</option>
            {scheduleUpdatedHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの最終実行時で絞り込み")}
            value={scheduleFilters.lastRunHour}
            onChange={(event) =>
              updateScheduleFilters({ lastRunHour: event.target.value })
            }
          >
            <option value="">{t("最終実行時すべて")}</option>
            {scheduleLastRunHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外最終実行時で絞り込み")}
            value={scheduleFilters.excludeLastRunHour}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunHour: event.target.value })
            }
          >
            <option value="">{t("除外最終実行時なし")}</option>
            {scheduleLastRunHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの次回時で絞り込み")}
            value={scheduleFilters.nextHour}
            onChange={(event) =>
              updateScheduleFilters({ nextHour: event.target.value })
            }
          >
            <option value="">{t("次回時すべて")}</option>
            {scheduleNextHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外次回時で絞り込み")}
            value={scheduleFilters.excludeNextHour}
            onChange={(event) =>
              updateScheduleFilters({ excludeNextHour: event.target.value })
            }
          >
            <option value="">{t("除外次回時なし")}</option>
            {scheduleNextHourCounts.map((entry) => (
              <option key={entry.hour} value={String(entry.hour)}>
                {`${entry.hour} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("スケジュールの最小合計（レシピID含む）文字数")}
            type="number"
            min="0"
            max="27000"
            placeholder={t("合計（ID含む）文字数 ≥")}
            value={scheduleFilters.minCombinedLength}
            onChange={(event) =>
              updateScheduleFilters({ minCombinedLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最大合計（レシピID含む）文字数")}
            type="number"
            min="0"
            max="27000"
            placeholder={t("合計（ID含む）文字数 ≤")}
            value={scheduleFilters.maxCombinedLength}
            onChange={(event) =>
              updateScheduleFilters({ maxCombinedLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最小最短項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最短項目文字数 ≥")}
            value={scheduleFilters.minShortestLength}
            onChange={(event) =>
              updateScheduleFilters({ minShortestLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの最大最短項目文字数")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("最短項目文字数 ≤")}
            value={scheduleFilters.maxShortestLength}
            onChange={(event) =>
              updateScheduleFilters({ maxShortestLength: event.target.value })
            }
          />
          <select
            aria-label={t("スケジュールの拡張区分で絞り込み")}
            value={scheduleFilters.extendedCategory}
            onChange={(event) =>
              updateScheduleFilters({ extendedCategory: event.target.value })
            }
          >
            <option value="">{t("拡張区分すべて")}</option>
            {(
              [
                ["enabled-no-error-run-edited-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
                ["enabled-no-error-run-edited-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
                ["enabled-no-error-run-unedited-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
                ["enabled-no-error-run-unedited-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
                ["enabled-no-error-no-run-edited-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
                ["enabled-no-error-no-run-edited-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
                ["enabled-no-error-no-run-unedited-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
                ["enabled-no-error-no-run-unedited-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
                ["enabled-error-run-edited-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
                ["enabled-error-run-edited-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
                ["enabled-error-run-unedited-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
                ["enabled-error-run-unedited-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
                ["enabled-error-no-run-edited-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
                ["enabled-error-no-run-edited-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
                ["enabled-error-no-run-unedited-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
                ["enabled-error-no-run-unedited-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
                ["disabled-no-error-run-edited-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
                ["disabled-no-error-run-edited-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
                ["disabled-no-error-run-unedited-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
                ["disabled-no-error-run-unedited-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
                ["disabled-no-error-no-run-edited-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
                ["disabled-no-error-no-run-edited-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
                ["disabled-no-error-no-run-unedited-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
                ["disabled-no-error-no-run-unedited-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
                ["disabled-error-run-edited-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
                ["disabled-error-run-edited-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
                ["disabled-error-run-unedited-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
                ["disabled-error-run-unedited-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
                ["disabled-error-no-run-edited-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
                ["disabled-error-no-run-edited-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
                ["disabled-error-no-run-unedited-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
                ["disabled-error-no-run-unedited-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
              ] as const
            ).map(([extendedCategory, label]) => {
              const count = scheduleExtendedCategoryCounts.find(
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
            aria-label={t("スケジュールの除外拡張区分で絞り込み")}
            value={scheduleFilters.excludeExtendedCategory}
            onChange={(event) =>
              updateScheduleFilters({ excludeExtendedCategory: event.target.value })
            }
          >
            <option value="">{t("除外拡張区分なし")}</option>
            {(
              [
                ["enabled-no-error-run-edited-spaced", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
                ["enabled-no-error-run-edited-compact", t("有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
                ["enabled-no-error-run-unedited-spaced", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
                ["enabled-no-error-run-unedited-compact", t("有効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
                ["enabled-no-error-no-run-edited-spaced", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
                ["enabled-no-error-no-run-edited-compact", t("有効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
                ["enabled-no-error-no-run-unedited-spaced", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
                ["enabled-no-error-no-run-unedited-compact", t("有効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
                ["enabled-error-run-edited-spaced", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
                ["enabled-error-run-edited-compact", t("有効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
                ["enabled-error-run-unedited-spaced", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
                ["enabled-error-run-unedited-compact", t("有効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
                ["enabled-error-no-run-edited-spaced", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
                ["enabled-error-no-run-edited-compact", t("有効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
                ["enabled-error-no-run-unedited-spaced", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
                ["enabled-error-no-run-unedited-compact", t("有効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
                ["disabled-no-error-run-edited-spaced", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白あり")],
                ["disabled-no-error-run-edited-compact", t("無効／エラーなし／最終実行あり／変更記録あり／入力の空白なし")],
                ["disabled-no-error-run-unedited-spaced", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白あり")],
                ["disabled-no-error-run-unedited-compact", t("無効／エラーなし／最終実行あり／変更記録なし／入力の空白なし")],
                ["disabled-no-error-no-run-edited-spaced", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり")],
                ["disabled-no-error-no-run-edited-compact", t("無効／エラーなし／最終実行なし／変更記録あり／入力の空白なし")],
                ["disabled-no-error-no-run-unedited-spaced", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白あり")],
                ["disabled-no-error-no-run-unedited-compact", t("無効／エラーなし／最終実行なし／変更記録なし／入力の空白なし")],
                ["disabled-error-run-edited-spaced", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白あり")],
                ["disabled-error-run-edited-compact", t("無効／エラーあり／最終実行あり／変更記録あり／入力の空白なし")],
                ["disabled-error-run-unedited-spaced", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白あり")],
                ["disabled-error-run-unedited-compact", t("無効／エラーあり／最終実行あり／変更記録なし／入力の空白なし")],
                ["disabled-error-no-run-edited-spaced", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白あり")],
                ["disabled-error-no-run-edited-compact", t("無効／エラーあり／最終実行なし／変更記録あり／入力の空白なし")],
                ["disabled-error-no-run-unedited-spaced", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白あり")],
                ["disabled-error-no-run-unedited-compact", t("無効／エラーあり／最終実行なし／変更記録なし／入力の空白なし")],
              ] as const
            ).map(([extendedCategory, label]) => {
              const count = scheduleExtendedCategoryCounts.find(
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
            aria-label={t("スケジュールの登録分で絞り込み")}
            value={scheduleFilters.createdMinute}
            onChange={(event) =>
              updateScheduleFilters({ createdMinute: event.target.value })
            }
          >
            <option value="">{t("登録分すべて")}</option>
            {scheduleCreatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外登録分で絞り込み")}
            value={scheduleFilters.excludeCreatedMinute}
            onChange={(event) =>
              updateScheduleFilters({ excludeCreatedMinute: event.target.value })
            }
          >
            <option value="">{t("除外登録分なし")}</option>
            {scheduleCreatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの更新分で絞り込み")}
            value={scheduleFilters.updatedMinute}
            onChange={(event) =>
              updateScheduleFilters({ updatedMinute: event.target.value })
            }
          >
            <option value="">{t("更新分すべて")}</option>
            {scheduleUpdatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外更新分で絞り込み")}
            value={scheduleFilters.excludeUpdatedMinute}
            onChange={(event) =>
              updateScheduleFilters({ excludeUpdatedMinute: event.target.value })
            }
          >
            <option value="">{t("除外更新分なし")}</option>
            {scheduleUpdatedMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの最終実行分で絞り込み")}
            value={scheduleFilters.lastRunMinute}
            onChange={(event) =>
              updateScheduleFilters({ lastRunMinute: event.target.value })
            }
          >
            <option value="">{t("最終実行分すべて")}</option>
            {scheduleLastRunMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外最終実行分で絞り込み")}
            value={scheduleFilters.excludeLastRunMinute}
            onChange={(event) =>
              updateScheduleFilters({ excludeLastRunMinute: event.target.value })
            }
          >
            <option value="">{t("除外最終実行分なし")}</option>
            {scheduleLastRunMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの次回分で絞り込み")}
            value={scheduleFilters.nextMinute}
            onChange={(event) =>
              updateScheduleFilters({ nextMinute: event.target.value })
            }
          >
            <option value="">{t("次回分すべて")}</option>
            {scheduleNextMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <select
            aria-label={t("スケジュールの除外次回分で絞り込み")}
            value={scheduleFilters.excludeNextMinute}
            onChange={(event) =>
              updateScheduleFilters({ excludeNextMinute: event.target.value })
            }
          >
            <option value="">{t("除外次回分なし")}</option>
            {scheduleNextMinuteCounts.map((entry) => (
              <option key={entry.minute} value={String(entry.minute)}>
                {`${entry.minute} (${entry.count})`}
              </option>
            ))}
          </select>
          <input
            aria-label={t("スケジュールの文字数差の最小値")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("文字数差の最小値")}
            value={scheduleFilters.minLengthSpread}
            onChange={(event) =>
              updateScheduleFilters({ minLengthSpread: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールの文字数差の最大値")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("文字数差の最大値")}
            value={scheduleFilters.maxLengthSpread}
            onChange={(event) =>
              updateScheduleFilters({ maxLengthSpread: event.target.value })
            }
          />
          <select
            aria-label={t("スケジュールの並び順")}
            value={scheduleFilters.sort}
            onChange={(event) =>
              updateScheduleFilters({ sort: event.target.value })
            }
          >
            <option value="registered">{t("スケジュール登録順")}</option>
            <option value="name-asc">{t("名前の昇順")}</option>
            <option value="name-desc">{t("名前の降順")}</option>
            <option value="interval-asc">{t("間隔の短い順")}</option>
            <option value="interval-desc">{t("間隔の長い順")}</option>
            <option value="next-asc">{t("次回の近い順")}</option>
            <option value="next-desc">{t("次回の遠い順")}</option>
            <option value="last-run-desc">{t("最終実行の新しい順")}</option>
            <option value="last-run-asc">{t("最終実行の古い順")}</option>
            <option value="created-desc">{t("登録の新しい順")}</option>
            <option value="created-asc">{t("登録の古い順")}</option>
            <option value="enabled">{t("有効なもの優先")}</option>
            <option value="relevance">{t("関連度の高い順")}</option>
            <option value="updated-desc">{t("更新の新しい順")}</option>
            <option value="updated-asc">{t("更新の古い順")}</option>
            <option value="message-asc">{t("入力の昇順")}</option>
            <option value="message-desc">{t("入力の降順")}</option>
            <option value="disabled">{t("無効なもの優先")}</option>
            <option value="overdue-first">{t("期限切れ優先")}</option>
            <option value="name-length-asc">{t("名前の短い順")}</option>
            <option value="name-length-desc">{t("名前の長い順")}</option>
            <option value="message-length-asc">{t("入力の短い順")}</option>
            <option value="message-length-desc">{t("入力の長い順")}</option>
            <option value="lifecycle">{t("複合区分順")}</option>
            <option value="lifecycle-desc">{t("複合区分逆順")}</option>
            <option value="id-asc">{t("IDの昇順")}</option>
            <option value="id-desc">{t("IDの降順")}</option>
            <option value="error-length-asc">{t("エラーの短い順")}</option>
            <option value="error-length-desc">{t("エラーの長い順")}</option>
            <option value="edited-first">{t("変更記録あり優先")}</option>
            <option value="unedited-first">{t("変更記録なし優先")}</option>
            <option value="category">{t("状態区分順")}</option>
            <option value="category-desc">{t("状態区分逆順")}</option>
            <option value="created-month-asc">{t("登録年月の古い順")}</option>
            <option value="created-month-desc">{t("登録年月の新しい順")}</option>
            <option value="updated-month-asc">{t("更新年月の古い順")}</option>
            <option value="updated-month-desc">{t("更新年月の新しい順")}</option>
            <option value="last-run-month-asc">
              {t("最終実行年月の古い順")}
            </option>
            <option value="last-run-month-desc">
              {t("最終実行年月の新しい順")}
            </option>
            <option value="next-month-asc">{t("次回年月の古い順")}</option>
            <option value="next-month-desc">{t("次回年月の新しい順")}</option>
            <option value="id-length-asc">{t("IDの短い順")}</option>
            <option value="id-length-desc">{t("IDの長い順")}</option>
            <option value="state-category">{t("詳細状態区分順")}</option>
            <option value="state-category-desc">{t("詳細状態区分逆順")}</option>
            <option value="created-weekday-asc">{t("登録曜日の早い順")}</option>
            <option value="created-weekday-desc">{t("登録曜日の遅い順")}</option>
            <option value="updated-weekday-asc">{t("更新曜日の早い順")}</option>
            <option value="updated-weekday-desc">{t("更新曜日の遅い順")}</option>
            <option value="last-run-weekday-asc">{t("最終実行曜日の早い順")}</option>
            <option value="last-run-weekday-desc">{t("最終実行曜日の遅い順")}</option>
            <option value="next-weekday-asc">{t("次回曜日の早い順")}</option>
            <option value="next-weekday-desc">{t("次回曜日の遅い順")}</option>
            <option value="created-day-asc">{t("登録日の早い順")}</option>
            <option value="created-day-desc">{t("登録日の遅い順")}</option>
            <option value="updated-day-asc">{t("更新日の早い順")}</option>
            <option value="updated-day-desc">{t("更新日の遅い順")}</option>
            <option value="last-run-day-asc">{t("最終実行日の早い順")}</option>
            <option value="last-run-day-desc">{t("最終実行日の遅い順")}</option>
            <option value="next-day-asc">{t("次回日の早い順")}</option>
            <option value="next-day-desc">{t("次回日の遅い順")}</option>
            <option value="total-length-asc">{t("合計の短い順")}</option>
            <option value="total-length-desc">{t("合計の長い順")}</option>
            <option value="longest-length-asc">{t("最長項目の短い順")}</option>
            <option value="longest-length-desc">{t("最長項目の長い順")}</option>
            <option value="recipe-id-length-asc">{t("レシピIDの短い順")}</option>
            <option value="recipe-id-length-desc">{t("レシピIDの長い順")}</option>
            <option value="detail-category">{t("詳細区分順")}</option>
            <option value="detail-category-desc">{t("詳細区分逆順")}</option>
            <option value="created-hour-asc">{t("登録時の早い順")}</option>
            <option value="created-hour-desc">{t("登録時の遅い順")}</option>
            <option value="updated-hour-asc">{t("更新時の早い順")}</option>
            <option value="updated-hour-desc">{t("更新時の遅い順")}</option>
            <option value="last-run-hour-asc">{t("最終実行時の早い順")}</option>
            <option value="last-run-hour-desc">{t("最終実行時の遅い順")}</option>
            <option value="next-hour-asc">{t("次回時の早い順")}</option>
            <option value="next-hour-desc">{t("次回時の遅い順")}</option>
            <option value="combined-length-asc">{t("合計（ID含む）の短い順")}</option>
            <option value="combined-length-desc">{t("合計（ID含む）の長い順")}</option>
            <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
            <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
            <option value="extended-category">{t("拡張区分順")}</option>
            <option value="extended-category-desc">{t("拡張区分逆順")}</option>
            <option value="created-minute-asc">{t("登録分の早い順")}</option>
            <option value="created-minute-desc">{t("登録分の遅い順")}</option>
            <option value="updated-minute-asc">{t("更新分の早い順")}</option>
            <option value="updated-minute-desc">{t("更新分の遅い順")}</option>
            <option value="last-run-minute-asc">{t("最終実行分の早い順")}</option>
            <option value="last-run-minute-desc">{t("最終実行分の遅い順")}</option>
            <option value="next-minute-asc">{t("次回分の早い順")}</option>
            <option value="next-minute-desc">{t("次回分の遅い順")}</option>
            <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
            <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          </select>
          <input
            aria-label={t("間隔の下限（分）")}
            type="number"
            min="1"
            max="10080"
            placeholder={t("間隔 ≥ 分")}
            value={scheduleFilters.minInterval}
            onChange={(event) =>
              updateScheduleFilters({ minInterval: event.target.value })
            }
          />
          <input
            aria-label={t("間隔の上限（分）")}
            type="number"
            min="1"
            max="10080"
            placeholder={t("間隔 ≤ 分")}
            value={scheduleFilters.maxInterval}
            onChange={(event) =>
              updateScheduleFilters({ maxInterval: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュール名の文字数下限")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("名前 ≥ 文字")}
            value={scheduleFilters.minNameLength}
            onChange={(event) =>
              updateScheduleFilters({ minNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュール名の文字数上限")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("名前 ≤ 文字")}
            value={scheduleFilters.maxNameLength}
            onChange={(event) =>
              updateScheduleFilters({ maxNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュール入力の文字数下限")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("入力 ≥ 文字")}
            value={scheduleFilters.minMessageLength}
            onChange={(event) =>
              updateScheduleFilters({ minMessageLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュール入力の文字数上限")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("入力 ≤ 文字")}
            value={scheduleFilters.maxMessageLength}
            onChange={(event) =>
              updateScheduleFilters({ maxMessageLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールエラーの文字数下限")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("エラー ≥ 文字")}
            value={scheduleFilters.minErrorLength}
            onChange={(event) =>
              updateScheduleFilters({ minErrorLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールエラーの文字数上限")}
            type="number"
            min="0"
            max="12000"
            placeholder={t("エラー ≤ 文字")}
            value={scheduleFilters.maxErrorLength}
            onChange={(event) =>
              updateScheduleFilters({ maxErrorLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールIDの文字数下限")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("ID ≥ 文字")}
            value={scheduleFilters.minIdLength}
            onChange={(event) =>
              updateScheduleFilters({ minIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュールIDの文字数上限")}
            type="number"
            min="0"
            max="1000"
            placeholder={t("ID ≤ 文字")}
            value={scheduleFilters.maxIdLength}
            onChange={(event) =>
              updateScheduleFilters({ maxIdLength: event.target.value })
            }
          />
          <select
            aria-label={t("スケジュールの次回期間プリセット")}
            value=""
            onChange={(event) => {
              if (!event.target.value) return;
              updateScheduleFilters(
                scheduleListPeriodRange(
                  event.target.value as ScheduleListPeriod,
                ),
              );
            }}
          >
            <option value="">{t("次回期間プリセット")}</option>
            <option value="today">{t("今日")}</option>
            <option value="next7">{t("今後7日")}</option>
            <option value="next30">{t("今後30日")}</option>
            <option value="all">{t("期間すべて")}</option>
          </select>
          <input
            aria-label={t("スケジュール次回開始日")}
            type="date"
            value={scheduleFilters.from}
            onChange={(event) =>
              updateScheduleFilters({ from: event.target.value })
            }
          />
          <input
            aria-label={t("スケジュール次回終了日")}
            type="date"
            value={scheduleFilters.to}
            onChange={(event) =>
              updateScheduleFilters({ to: event.target.value })
            }
          />
          <button
            type="button"
            className="secondary"
            disabled={!scheduleRecipeId}
            onClick={() => void refreshSchedules()}
          >
            {t("取得")}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={activeScheduleListFilterCount(scheduleFilters) === 0}
            onClick={() => setScheduleFilters(emptyScheduleListFilters)}
          >
            {t("条件をクリア")}
            {activeScheduleListFilterCount(scheduleFilters) > 0
              ? ` (${activeScheduleListFilterCount(scheduleFilters)})`
              : ""}
          </button>
        </div>
        {scheduleListFilterError(scheduleFilters) && (
          <p className="empty-state" role="alert">
            {scheduleListFilterError(scheduleFilters) === "interval"
              ? t("間隔の下限は上限以下にしてください。")
              : scheduleListFilterError(scheduleFilters) === "status"
                ? t("最終結果と除外最終結果は別のものにしてください。")
                : scheduleListFilterError(scheduleFilters) === "due"
                  ? t("期限状態は有効なスケジュールだけが対象です。")
                  : scheduleListFilterError(scheduleFilters) === "band"
                    ? t("間隔帯と除外間隔帯は別のものにしてください。")
                    : scheduleListFilterError(scheduleFilters) === "year"
                      ? t("登録年と除外登録年は別のものにしてください。")
                      : scheduleListFilterError(scheduleFilters) ===
                          "nameLength"
                        ? t("名前の文字数下限は上限以下にしてください。")
                        : scheduleListFilterError(scheduleFilters) ===
                            "messageLength"
                          ? t("入力の文字数下限は上限以下にしてください。")
                          : scheduleListFilterError(scheduleFilters) === "run"
                            ? t("最終実行なしと最終結果は両立しません。")
                            : scheduleListFilterError(scheduleFilters) ===
                                "lifecycle"
                              ? t("複合区分と有効状態・期限状態の条件を見直してください。")
                              : scheduleListFilterError(scheduleFilters) ===
                                  "updatedYear"
                                ? t("更新年と除外更新年は別のものにしてください。")
                                : scheduleListFilterError(scheduleFilters) ===
                                    "lastRunYear"
                                  ? t("最終実行年と除外最終実行年・最終実行の有無の条件を見直してください。")
                                  : scheduleListFilterError(
                                        scheduleFilters,
                                      ) === "errorLength"
                                    ? t("エラーの文字数範囲とエラーの有無の条件を見直してください。")
                                    : scheduleListFilterError(
                                          scheduleFilters,
                                        ) === "category"
                                      ? t("状態区分と有効状態・エラー・複合区分の条件を見直してください。")
                                      : scheduleListFilterError(
                                            scheduleFilters,
                                          ) === "createdMonth"
                                        ? t("登録年月と除外登録年月・登録年の条件を見直してください。")
                                        : scheduleListFilterError(
                                              scheduleFilters,
                                            ) === "updatedMonth"
                                          ? t("更新年月と除外更新年月・更新年の条件を見直してください。")
                                          : scheduleListFilterError(
                                                scheduleFilters,
                                              ) === "lastRunMonth"
                                            ? t("最終実行年月と除外最終実行年月・最終実行年・最終実行の有無の条件を見直してください。")
                                            : scheduleListFilterError(
                                                  scheduleFilters,
                                                ) === "nextMonth"
                                              ? t("次回年月と除外次回年月は別のものにしてください。")
                                              : scheduleListFilterError(
                                                    scheduleFilters,
                                                  ) === "idLength"
                                                ? t("IDの文字数下限は上限以下にしてください。")
                                                : scheduleListFilterError(
                                                      scheduleFilters,
                                                    ) === "state-category"
                                                  ? t("詳細状態区分と他の条件が矛盾しています。")
                                                  : scheduleListFilterError(
                                                        scheduleFilters,
                                                      ) === "weekday"
                                                    ? t("曜日と除外曜日・最終実行の有無の条件を見直してください。")
                                                    : scheduleListFilterError(
                                                          scheduleFilters,
                                                        ) === "day"
                                                      ? t("日と除外日・年月・最終実行の有無の条件を見直してください。")
                                                      : scheduleListFilterError(
                                                            scheduleFilters,
                                                          ) === "totalLength"
                                                        ? t("合計文字数の範囲と個別の文字数範囲を見直してください。")
                                                        : scheduleListFilterError(
                                                              scheduleFilters,
                                                            ) ===
                                                            "longestLength"
                                                          ? t("最長項目文字数の範囲と個別の文字数範囲を見直してください。")
                                                          : scheduleListFilterError(
                                                                scheduleFilters,
                                                              ) ===
                                                              "recipeIdLength"
                                                            ? t("レシピIDの文字数下限は上限以下にしてください。")
                                                            : scheduleListFilterError(
                                                                  scheduleFilters,
                                                                ) ===
                                                                "detail-category"
                                                              ? t("詳細区分と他の条件が矛盾しています。")
                                                              : scheduleListFilterError(
                                                                    scheduleFilters,
                                                                  ) === "hour"
                                                                ? t("時と除外時・最終実行の有無の条件を見直してください。")
                                                                : scheduleListFilterError(
                                                                      scheduleFilters,
                                                                    ) ===
                                                                    "combinedLength"
                                                                  ? t("合計（ID含む）文字数の範囲と個別の文字数範囲を見直してください。")
                                                                  : scheduleListFilterError(
                                                                        scheduleFilters,
                                                                      ) ===
                                                                      "shortestLength"
                                                                    ? t("最短項目文字数の範囲と個別の文字数範囲を見直してください。")
                                                                    : scheduleListFilterError(
                                                                        scheduleFilters,
                                                                      ) ===
                                                                      "extended-category"
                                                                      ? t("拡張区分と他の条件が矛盾しています。")
                                                                      : scheduleListFilterError(
                                                                          scheduleFilters,
                                                                        ) ===
                                                                        "created-minute"
                                                                        ? t("登録分と除外登録分は違うものにしてください。")
                                                                        : scheduleListFilterError(
                                                                            scheduleFilters,
                                                                          ) ===
                                                                          "updated-minute"
                                                                          ? t("更新分と除外更新分は違うものにしてください。")
                                                                          : scheduleListFilterError(
                                                                              scheduleFilters,
                                                                            ) ===
                                                                            "last-run-minute"
                                                                            ? t("最終実行分と除外最終実行分・最終実行の有無の条件を見直してください。")
                                                                            : scheduleListFilterError(
                                                                                scheduleFilters,
                                                                              ) ===
                                                                              "next-minute"
                                                                              ? t("次回分と除外次回分は違うものにしてください。")
                                                                              : scheduleListFilterError(
                                                                                  scheduleFilters,
                                                                                ) ===
                                                                                "length-spread"
                                                                                ? t("文字数差の範囲と個別の文字数範囲を確認してください。")
                                                                                : t("開始日は終了日以前にしてください。")}
          </p>
        )}
        {scheduleListStatus && (
          <p className="marketplace-status" role="status">
            {scheduleListStatus}
          </p>
        )}
        {scheduleRecipeId &&
        schedulesLoaded &&
        !schedulesLoadFailed &&
        schedules.length === 0 ? (
          <p className="empty-state">
            {activeScheduleListFilterCount(scheduleFilters) > 0
              ? t("条件に合うスケジュールはありません。")
              : t("このレシピのスケジュールはまだありません。")}
          </p>
        ) : schedules.length > 0 ? (
          <>
            <div className="saved-grid">
              {schedules.slice(0, scheduleVisible).map((schedule) => (
                <article key={schedule.id} className="trigger-card">
                  <b>
                    {schedule.name}
                    {schedule.enabled ? "" : t("（無効）")}
                  </b>
                  <small>
                    {t("{minutes} 分ごと · 次回 {date}", {
                      minutes: schedule.intervalMinutes,
                      date: new Date(schedule.nextRunAt).toLocaleString(
                        dateLocale,
                      ),
                    })}
                    {schedule.lastRunAt
                      ? t(" · 最終実行 {date}", {
                          date: new Date(schedule.lastRunAt).toLocaleString(
                            dateLocale,
                          ),
                        })
                      : ""}
                    {schedule.lastStatus
                      ? ` · ${schedule.lastStatus === "success" ? t("成功") : schedule.lastStatus === "failed" ? t("失敗") : t("見送り")}`
                      : ""}
                  </small>
                  <span>{schedule.message}</span>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => toggleSchedule(schedule)}
                  >
                    {schedule.enabled ? t("無効化") : t("有効化")}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => deleteSchedule(schedule.id)}
                  >
                    {t("削除")}
                  </button>
                </article>
              ))}
            </div>
            {scheduleVisible < scheduleTotal && (
              <div className="history-tools">
                <button
                  type="button"
                  className="secondary"
                  disabled={scheduleLoadingMore}
                  onClick={() => void showMoreSchedules()}
                >
                  {scheduleLoadingMore ? t("読み込み中…") : t("さらに表示")}
                </button>
              </div>
            )}
          </>
        ) : null}
      </section>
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
      <section className="saved-panel" aria-labelledby="sessions-title">
        <div className="section-title">
          <h2 id="sessions-title">SESSIONS</h2>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          {t("ログイン中の自分のセッションを確認・失効できます。 パスワードを変更すると、現在のセッション以外はすべて失効します。 API キーではセッション管理とパスワード変更はできません。")}
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshSessions}>
            {t("セッションを表示")}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={revokeOtherSessions}
          >
            {t("他のセッションをすべて失効")}
          </button>
          <input
            aria-label={t("現在のパスワード")}
            type="password"
            autoComplete="current-password"
            placeholder={t("現在のパスワード")}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <input
            aria-label={t("新しいパスワード")}
            type="password"
            autoComplete="new-password"
            placeholder={t("新しいパスワード（8 文字以上）")}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={changePassword}
            disabled={!currentPassword || newPassword.length < 8}
          >
            {t("パスワードを変更")}
          </button>
        </div>
        {sessionStatus && <p className="marketplace-status" role="status">{sessionStatus}</p>}
        {sessions.length > 0 && (
          <div className="saved-grid">
            {sessions.map((session) => (
              <article key={session.id} className="trigger-card">
                <b>
                  {session.current
                    ? t("現在のセッション")
                    : t("セッション")}
                </b>
                <small>{session.userAgent || t("User-Agent 不明")}</small>
                <span>
                  {session.createdAt
                    ? t("発行 {date} · ", {
                        date: new Date(session.createdAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {session.lastUsedAt
                    ? t("最終利用 {date} · ", {
                        date: new Date(session.lastUsedAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {t("有効期限 {date}", {
                    date: new Date(session.expiresAt).toLocaleString(
                      dateLocale,
                    ),
                  })}
                </span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => revokeSession(session.id)}
                >
                  {t("失効")}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel" aria-labelledby="two-factor-auth-title">
        <div className="section-title">
          <h2 id="two-factor-auth-title">TWO-FACTOR AUTH</h2>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          {t("認証アプリの 6 桁コード（TOTP）による二要素認証を任意で 有効化できます。有効化後はログイン時にパスワードへ加えて コード（または 1 回限りのリカバリーコード）が必要です。 秘密鍵とリカバリーコードは発行直後だけ表示されます。 API キーでは設定・無効化はできません。")}
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshTotp}>
            {t("状態を表示")}
          </button>
          <input
            aria-label={t("二要素認証用の現在のパスワード")}
            type="password"
            autoComplete="current-password"
            placeholder={t("現在のパスワード")}
            value={totpPassword}
            onChange={(event) => setTotpPassword(event.target.value)}
          />
          <input
            aria-label={t("二要素認証コード")}
            autoComplete="one-time-code"
            inputMode="numeric"
            placeholder={t("6 桁コード／リカバリーコード")}
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value)}
          />
          {!totpStatus?.enabled && (
            <button
              type="button"
              className="secondary"
              onClick={beginTotpSetup}
              disabled={!totpPassword}
            >
              {t("設定を開始")}
            </button>
          )}
          {!totpStatus?.enabled && totpSecret && (
            <button
              type="button"
              className="secondary"
              onClick={enableTotp}
              disabled={!totpCode}
            >
              {t("有効化")}
            </button>
          )}
          {totpStatus?.enabled && (
            <>
              <button
                type="button"
                className="secondary"
                onClick={regenerateRecoveryCodes}
                disabled={!totpPassword || !totpCode}
              >
                {t("リカバリーコードを再発行")}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={disableTotp}
                disabled={!totpPassword || !totpCode}
              >
                {t("無効化")}
              </button>
            </>
          )}
        </div>
        {totpMessage && <p className="marketplace-status" role="status">{totpMessage}</p>}
        {totpSecret && (
          <p className="empty-state">
            {t("秘密鍵: ")} <code>{totpSecret}</code>
            <br />
            {t("登録 URI: ")} <code>{totpUri}</code>
          </p>
        )}
        {recoveryCodes.length > 0 && (
          <p className="empty-state">
            {t("リカバリーコード: ")}{" "}
            {recoveryCodes.map((code) => (
              <code key={code}>{code} </code>
            ))}
          </p>
        )}
      </section>
      <section className="saved-panel" aria-labelledby="members-title">
        <div className="section-title">
          <h2 id="members-title">MEMBERS</h2>
          <b>{memberTotalAll} members</b>
        </div>
        <p className="empty-state">
          {t("ワークスペースのメンバーをキーワード（空白で複数語、-語で除外）・検索対象・ロール・除外ロール・メールドメイン・除外ドメイン・参加年・除外参加年・名前の文字数・参加月・除外参加月・メールと@より前の文字数・権限区分・除外権限区分・複合区分・除外複合区分・参加年月・除外参加年月・IDとドメインの文字数・状態区分・除外状態区分・参加曜日・除外参加曜日・参加日・除外参加日・名前とメールの合計・最長項目・ドメインのラベル数・詳細区分・除外詳細区分・参加時・除外参加時・名前とメールとIDの合計・最短項目・参加期間で絞り込めます。")}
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
      <section className="saved-panel" aria-labelledby="invitations-title">
        <div className="section-title">
          <h2 id="invitations-title">INVITATIONS</h2>
          <b>{invitationTotalAll} invitations</b>
        </div>
        <p className="empty-state">
          {t("未受諾と期限切れの招待をキーワード（空白で複数語、-語で除外）・検索対象・ロール・除外ロール・状態・除外状態・メールドメイン・除外ドメイン・発行年・除外発行年・名前の文字数・複合区分・除外複合区分・期限年・除外期限年・メールの文字数・有効期間・発行日時の記録・記録区分・除外記録区分・発行年月・除外発行年月・期限年月・除外期限年月・@より前とドメインの文字数・状態区分・除外状態区分・発行曜日・除外発行曜日・期限曜日・除外期限曜日・発行日・除外発行日・期限日・除外期限日・名前とメールの合計・最長項目・ドメインのラベル数・詳細区分・除外詳細区分・発行時・除外発行時・期限時・除外期限時・名前と@より前とドメインの合計・最短項目・拡張区分・除外拡張区分・発行分・除外発行分・期限分・除外期限分・文字数差・発行期間で絞り込めます（owner のみ）。招待トークンは表示されません。")}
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
      <section className="saved-panel" aria-labelledby="audit-log-title">
        <div className="section-title">
          <h2 id="audit-log-title">AUDIT LOG</h2>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          {t("メンバー変更・招待、API キーと Webhook トリガーの発行・失効、スケジュール変更、バックアップの書き出し・復元、 レシピの削除・復元・複製・ピン留め・書き出し・取り込みを記録します（最新 1000 件まで）。トークンやパスワードは記録しません。")}
        </p>
        <div className="history-tools">
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログ検索")}
            placeholder={t("キーワードで検索（空白で複数語、-語で除外）")}
            value={auditFilters.query}
            onChange={(event) =>
              updateAuditFilters({ query: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログ検索の対象")}
            value={auditFilters.match}
            onChange={(event) =>
              updateAuditFilters({ match: event.target.value })
            }
          >
            <option value="">{t("検索対象すべて")}</option>
            <option value="action">{t("操作だけ")}</option>
            <option value="actor">{t("操作者だけ")}</option>
            <option value="target">{t("対象だけ")}</option>
            <option value="detail">{t("補足だけ")}</option>
            <option value="id">{t("記録IDだけ")}</option>
          </select>
          <select
            aria-label={t("監査ログの操作分類")}
            value={auditFilters.actionGroup}
            onChange={(event) =>
              updateAuditFilters({ actionGroup: event.target.value })
            }
          >
            <option value="">{t("分類すべて")}</option>
            {(
              [
                ["member", t("メンバー")],
                ["api_key", t("APIキー")],
                ["trigger", t("トリガー")],
                ["schedule", t("スケジュール")],
                ["backup", t("バックアップ")],
                ["recipe", t("レシピ")],
                ["session", t("セッション")],
                ["auth", t("認証")],
              ] as const
            ).map(([group, label]) => {
              const count = auditCounts?.actionGroups.find(
                (entry) => entry.group === group,
              )?.count;
              return (
                <option key={group} value={group}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの操作種別")}
            value={auditFilters.action}
            onChange={(event) =>
              updateAuditFilters({ action: event.target.value })
            }
          >
            <option value="">{t("操作すべて")}</option>
            {auditLogActions
              .filter(
                (action) =>
                  !auditFilters.actionGroup ||
                  action.startsWith(`${auditFilters.actionGroup}.`),
              )
              .map((action) => {
                const count = auditCounts?.actions.find(
                  (entry) => entry.action === action,
                )?.count;
                return (
                  <option key={action} value={action}>
                    {count === undefined ? action : `${action} (${count})`}
                  </option>
                );
              })}
          </select>
          <select
            aria-label={t("監査ログの除外操作分類")}
            value={auditFilters.excludeActionGroup}
            onChange={(event) =>
              updateAuditFilters({ excludeActionGroup: event.target.value })
            }
          >
            <option value="">{t("除外分類なし")}</option>
            {(
              [
                ["member", t("メンバー")],
                ["api_key", t("APIキー")],
                ["trigger", t("トリガー")],
                ["schedule", t("スケジュール")],
                ["backup", t("バックアップ")],
                ["recipe", t("レシピ")],
                ["session", t("セッション")],
                ["auth", t("認証")],
              ] as const
            ).map(([group, label]) => {
              const count = auditCounts?.actionGroups.find(
                (entry) => entry.group === group,
              )?.count;
              return (
                <option key={group} value={group}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外操作種別")}
            value={auditFilters.excludeAction}
            onChange={(event) =>
              updateAuditFilters({ excludeAction: event.target.value })
            }
          >
            <option value="">{t("除外操作なし")}</option>
            {auditLogActions.map((action) => {
              const count = auditCounts?.actions.find(
                (entry) => entry.action === action,
              )?.count;
              return (
                <option key={action} value={action}>
                  {count === undefined ? action : `${action} (${count})`}
                </option>
              );
            })}
          </select>
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの操作者検索")}
            placeholder={t("操作者名・ID…")}
            list="audit-actor-suggestions"
            value={auditFilters.actor}
            onChange={(event) =>
              updateAuditFilters({ actor: event.target.value })
            }
          />
          <datalist id="audit-actor-suggestions">
            {[
              ...new Set([
                ...(auditCounts?.actors.map((entry) => entry.actor) || []),
                ...auditEntries.flatMap((entry) =>
                  entry.actor ? [entry.actor.name, entry.actor.id] : [],
                ),
              ]),
            ].map((actor) => (
              <option key={actor} value={actor} />
            ))}
          </datalist>
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの除外操作者検索")}
            placeholder={t("除外する操作者名・ID…")}
            value={auditFilters.excludeActor}
            onChange={(event) =>
              updateAuditFilters({ excludeActor: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの操作者ロール")}
            value={auditFilters.actorRole}
            onChange={(event) =>
              updateAuditFilters({ actorRole: event.target.value })
            }
          >
            <option value="">{t("ロールすべて")}</option>
            {(
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).map(([role, label]) => {
              const count = auditCounts?.actorRoles.find(
                (entry) => entry.role === role,
              )?.count;
              const text = label;
              return (
                <option key={role} value={role}>
                  {count === undefined ? text : `${text} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外操作者ロール")}
            value={auditFilters.excludeActorRole}
            onChange={(event) =>
              updateAuditFilters({ excludeActorRole: event.target.value })
            }
          >
            <option value="">{t("除外ロールなし")}</option>
            {(
              [
                ["owner", "owner"],
                ["editor", "editor"],
                ["viewer", "viewer"],
                ["local", t("ローカル操作")],
              ] as const
            ).map(([role, label]) => {
              const count = auditCounts?.actorRoles.find(
                (entry) => entry.role === role,
              )?.count;
              return (
                <option key={role} value={role}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの記録範囲")}
            value={auditFilters.scope}
            onChange={(event) =>
              updateAuditFilters({ scope: event.target.value })
            }
          >
            <option value="">{t("記録範囲すべて")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).map(([scope, label]) => {
              const count = auditCounts?.scopes.find(
                (entry) => entry.value === scope,
              )?.count;
              return (
                <option key={scope} value={scope}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外記録範囲")}
            value={auditFilters.excludeScope}
            onChange={(event) =>
              updateAuditFilters({ excludeScope: event.target.value })
            }
          >
            <option value="">{t("除外記録範囲なし")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).map(([scope, label]) => {
              const count = auditCounts?.scopes.find(
                (entry) => entry.value === scope,
              )?.count;
              return (
                <option key={scope} value={scope}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの記録年")}
            value={auditFilters.createdYear}
            onChange={(event) =>
              updateAuditFilters({ createdYear: event.target.value })
            }
          >
            <option value="">{t("記録年すべて")}</option>
            {auditFilters.createdYear &&
              !(auditCounts?.years || []).some(
                (entry) => String(entry.year) === auditFilters.createdYear,
              ) && (
                <option value={auditFilters.createdYear}>
                  {auditFilters.createdYear}
                </option>
              )}
            {(auditCounts?.years || []).map((entry) => (
              <option key={entry.year} value={entry.year}>
                {entry.year} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録年")}
            value={auditFilters.excludeCreatedYear}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedYear: event.target.value })
            }
          >
            <option value="">{t("除外記録年なし")}</option>
            {auditFilters.excludeCreatedYear &&
              !(auditCounts?.years || []).some(
                (entry) =>
                  String(entry.year) === auditFilters.excludeCreatedYear,
              ) && (
                <option value={auditFilters.excludeCreatedYear}>
                  {auditFilters.excludeCreatedYear}
                </option>
              )}
            {(auditCounts?.years || []).map((entry) => (
              <option key={entry.year} value={entry.year}>
                {entry.year} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの複合区分")}
            value={auditFilters.recordKind}
            onChange={(event) =>
              updateAuditFilters({ recordKind: event.target.value })
            }
          >
            <option value="">{t("複合区分すべて")}</option>
            {(
              [
                ["workspace-complete", t("ワークスペース・対象と補足あり")],
                ["workspace-partial", t("ワークスペース・対象か補足のみ")],
                ["workspace-bare", t("ワークスペース・対象と補足なし")],
                ["local-complete", t("ローカル・対象と補足あり")],
                ["local-partial", t("ローカル・対象か補足のみ")],
                ["local-bare", t("ローカル・対象と補足なし")],
              ] as const
            ).map(([value, label]) => {
              const count = auditCounts?.recordKinds.find((entry) => entry.value === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外複合区分")}
            value={auditFilters.excludeRecordKind}
            onChange={(event) =>
              updateAuditFilters({ excludeRecordKind: event.target.value })
            }
          >
            <option value="">{t("除外複合区分なし")}</option>
            {(
              [
                ["workspace-complete", t("ワークスペース・対象と補足あり")],
                ["workspace-partial", t("ワークスペース・対象か補足のみ")],
                ["workspace-bare", t("ワークスペース・対象と補足なし")],
                ["local-complete", t("ローカル・対象と補足あり")],
                ["local-partial", t("ローカル・対象か補足のみ")],
                ["local-bare", t("ローカル・対象と補足なし")],
              ] as const
            ).map(([value, label]) => {
              const count = auditCounts?.recordKinds.find((entry) => entry.value === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの記録月")}
            value={auditFilters.createdMonth}
            onChange={(event) =>
              updateAuditFilters({ createdMonth: event.target.value })
            }
          >
            <option value="">{t("記録月すべて")}</option>
            {auditFilters.createdMonth &&
              !(auditCounts?.months || []).some(
                (entry) => String(entry.month) === auditFilters.createdMonth,
              ) && (
                <option value={auditFilters.createdMonth}>
                  {t("{month}月", { month: auditFilters.createdMonth })}
                </option>
              )}
            {(auditCounts?.months || []).map((entry) => (
              <option key={entry.month} value={entry.month}>
                {t("{month}月", { month: entry.month })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録月")}
            value={auditFilters.excludeCreatedMonth}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedMonth: event.target.value })
            }
          >
            <option value="">{t("除外記録月なし")}</option>
            {auditFilters.excludeCreatedMonth &&
              !(auditCounts?.months || []).some(
                (entry) => String(entry.month) === auditFilters.excludeCreatedMonth,
              ) && (
                <option value={auditFilters.excludeCreatedMonth}>
                  {t("{month}月", { month: auditFilters.excludeCreatedMonth })}
                </option>
              )}
            {(auditCounts?.months || []).map((entry) => (
              <option key={entry.month} value={entry.month}>
                {t("{month}月", { month: entry.month })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの記録曜日")}
            value={auditFilters.createdWeekday}
            onChange={(event) =>
              updateAuditFilters({ createdWeekday: event.target.value })
            }
          >
            <option value="">{t("記録曜日すべて")}</option>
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
              const count = auditCounts?.weekdays.find((entry) => String(entry.weekday) === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外記録曜日")}
            value={auditFilters.excludeCreatedWeekday}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedWeekday: event.target.value })
            }
          >
            <option value="">{t("除外記録曜日なし")}</option>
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
              const count = auditCounts?.weekdays.find((entry) => String(entry.weekday) === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの操作者の有無")}
            value={auditFilters.hasActor}
            onChange={(event) =>
              updateAuditFilters({ hasActor: event.target.value })
            }
          >
            <option value="">{t("操作者の有無すべて")}</option>
            {(
              [
                ["yes", t("操作者あり")],
                ["no", t("操作者なし")],
              ] as const
            ).map(([value, label]) => {
              const count = auditCounts?.actorPresence.find((entry) => entry.value === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <input
            aria-label={t("監査ログの操作者名文字数下限")}
            placeholder={t("操作者名 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minActorNameLength}
            onChange={(event) =>
              updateAuditFilters({ minActorNameLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの操作者名文字数上限")}
            placeholder={t("操作者名 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxActorNameLength}
            onChange={(event) =>
              updateAuditFilters({ maxActorNameLength: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの操作者区分")}
            value={auditFilters.category}
            onChange={(event) =>
              updateAuditFilters({ category: event.target.value })
            }
          >
            <option value="">{t("操作者区分すべて")}</option>
            {(
              [
                ["owner-complete", `owner・${t("対象と補足あり")}`],
                ["owner-partial", `owner・${t("対象か補足のみ")}`],
                ["owner-bare", `owner・${t("対象と補足なし")}`],
                ["editor-complete", `editor・${t("対象と補足あり")}`],
                ["editor-partial", `editor・${t("対象か補足のみ")}`],
                ["editor-bare", `editor・${t("対象と補足なし")}`],
                ["viewer-complete", `viewer・${t("対象と補足あり")}`],
                ["viewer-partial", `viewer・${t("対象か補足のみ")}`],
                ["viewer-bare", `viewer・${t("対象と補足なし")}`],
                ["local-complete", `${t("ローカル操作")}・${t("対象と補足あり")}`],
                ["local-partial", `${t("ローカル操作")}・${t("対象か補足のみ")}`],
                ["local-bare", `${t("ローカル操作")}・${t("対象と補足なし")}`],
              ] as const
            ).map(([value, label]) => {
              const count = auditCounts?.categories.find((entry) => entry.value === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの除外操作者区分")}
            value={auditFilters.excludeCategory}
            onChange={(event) =>
              updateAuditFilters({ excludeCategory: event.target.value })
            }
          >
            <option value="">{t("除外操作者区分なし")}</option>
            {(
              [
                ["owner-complete", `owner・${t("対象と補足あり")}`],
                ["owner-partial", `owner・${t("対象か補足のみ")}`],
                ["owner-bare", `owner・${t("対象と補足なし")}`],
                ["editor-complete", `editor・${t("対象と補足あり")}`],
                ["editor-partial", `editor・${t("対象か補足のみ")}`],
                ["editor-bare", `editor・${t("対象と補足なし")}`],
                ["viewer-complete", `viewer・${t("対象と補足あり")}`],
                ["viewer-partial", `viewer・${t("対象か補足のみ")}`],
                ["viewer-bare", `viewer・${t("対象と補足なし")}`],
                ["local-complete", `${t("ローカル操作")}・${t("対象と補足あり")}`],
                ["local-partial", `${t("ローカル操作")}・${t("対象か補足のみ")}`],
                ["local-bare", `${t("ローカル操作")}・${t("対象と補足なし")}`],
              ] as const
            ).map(([value, label]) => {
              const count = auditCounts?.categories.find((entry) => entry.value === value)?.count;
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの記録年月")}
            value={auditFilters.createdYearMonth}
            onChange={(event) =>
              updateAuditFilters({ createdYearMonth: event.target.value })
            }
          >
            <option value="">{t("記録年月すべて")}</option>
            {auditFilters.createdYearMonth &&
              !(auditCounts?.yearMonths || []).some(
                (entry) => entry.yearMonth === auditFilters.createdYearMonth,
              ) && (
                <option value={auditFilters.createdYearMonth}>
                  {auditFilters.createdYearMonth}
                </option>
              )}
            {(auditCounts?.yearMonths || []).map((entry) => (
              <option key={entry.yearMonth} value={entry.yearMonth}>
                {entry.yearMonth} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録年月")}
            value={auditFilters.excludeCreatedYearMonth}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedYearMonth: event.target.value })
            }
          >
            <option value="">{t("除外記録年月なし")}</option>
            {auditFilters.excludeCreatedYearMonth &&
              !(auditCounts?.yearMonths || []).some(
                (entry) => entry.yearMonth === auditFilters.excludeCreatedYearMonth,
              ) && (
                <option value={auditFilters.excludeCreatedYearMonth}>
                  {auditFilters.excludeCreatedYearMonth}
                </option>
              )}
            {(auditCounts?.yearMonths || []).map((entry) => (
              <option key={entry.yearMonth} value={entry.yearMonth}>
                {entry.yearMonth} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの記録日")}
            value={auditFilters.createdDay}
            onChange={(event) =>
              updateAuditFilters({ createdDay: event.target.value })
            }
          >
            <option value="">{t("記録日すべて")}</option>
            {auditFilters.createdDay &&
              !(auditCounts?.days || []).some(
                (entry) => String(entry.day) === auditFilters.createdDay,
              ) && (
                <option value={auditFilters.createdDay}>
                  {t("{day}日", { day: auditFilters.createdDay })}
                </option>
              )}
            {(auditCounts?.days || []).map((entry) => (
              <option key={entry.day} value={entry.day}>
                {t("{day}日", { day: entry.day })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録日")}
            value={auditFilters.excludeCreatedDay}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedDay: event.target.value })
            }
          >
            <option value="">{t("除外記録日なし")}</option>
            {auditFilters.excludeCreatedDay &&
              !(auditCounts?.days || []).some(
                (entry) => String(entry.day) === auditFilters.excludeCreatedDay,
              ) && (
                <option value={auditFilters.excludeCreatedDay}>
                  {t("{day}日", { day: auditFilters.excludeCreatedDay })}
                </option>
              )}
            {(auditCounts?.days || []).map((entry) => (
              <option key={entry.day} value={entry.day}>
                {t("{day}日", { day: entry.day })} ({entry.count})
              </option>
            ))}
          </select>
          <input
            aria-label={t("監査ログの記録ID文字数下限")}
            placeholder={t("記録ID ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minIdLength}
            onChange={(event) =>
              updateAuditFilters({ minIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの記録ID文字数上限")}
            placeholder={t("記録ID ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxIdLength}
            onChange={(event) =>
              updateAuditFilters({ maxIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの操作者ID文字数下限")}
            placeholder={t("操作者ID ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minActorIdLength}
            onChange={(event) =>
              updateAuditFilters({ minActorIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの操作者ID文字数上限")}
            placeholder={t("操作者ID ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxActorIdLength}
            onChange={(event) =>
              updateAuditFilters({ maxActorIdLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの操作種別文字数下限")}
            placeholder={t("操作種別 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minActionLength}
            onChange={(event) =>
              updateAuditFilters({ minActionLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの操作種別文字数上限")}
            placeholder={t("操作種別 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxActionLength}
            onChange={(event) =>
              updateAuditFilters({ maxActionLength: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの詳細区分")}
            value={auditFilters.detailCategory}
            onChange={(event) =>
              updateAuditFilters({ detailCategory: event.target.value })
            }
          >
            <option value="">{t("詳細区分すべて")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["partial", t("対象か補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).map(([completeness, completenessLabel]) => {
                  const value = `${scope}-${role}-${completeness}`;
                  const label = `${scopeLabel}・${roleLabel}・${completenessLabel}`;
                  const count = auditCounts?.detailCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの除外詳細区分")}
            value={auditFilters.excludeDetailCategory}
            onChange={(event) =>
              updateAuditFilters({ excludeDetailCategory: event.target.value })
            }
          >
            <option value="">{t("除外詳細区分なし")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["partial", t("対象か補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).map(([completeness, completenessLabel]) => {
                  const value = `${scope}-${role}-${completeness}`;
                  const label = `${scopeLabel}・${roleLabel}・${completenessLabel}`;
                  const count = auditCounts?.detailCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの記録時")}
            value={auditFilters.createdHour}
            onChange={(event) =>
              updateAuditFilters({ createdHour: event.target.value })
            }
          >
            <option value="">{t("記録時すべて")}</option>
            {auditFilters.createdHour &&
              !(auditCounts?.hours || []).some(
                (entry) => String(entry.hour) === auditFilters.createdHour,
              ) && (
                <option value={auditFilters.createdHour}>
                  {t("{hour}時", { hour: auditFilters.createdHour })}
                </option>
              )}
            {(auditCounts?.hours || []).map((entry) => (
              <option key={entry.hour} value={entry.hour}>
                {t("{hour}時", { hour: entry.hour })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録時")}
            value={auditFilters.excludeCreatedHour}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedHour: event.target.value })
            }
          >
            <option value="">{t("除外記録時なし")}</option>
            {auditFilters.excludeCreatedHour &&
              !(auditCounts?.hours || []).some(
                (entry) => String(entry.hour) === auditFilters.excludeCreatedHour,
              ) && (
                <option value={auditFilters.excludeCreatedHour}>
                  {t("{hour}時", { hour: auditFilters.excludeCreatedHour })}
                </option>
              )}
            {(auditCounts?.hours || []).map((entry) => (
              <option key={entry.hour} value={entry.hour}>
                {t("{hour}時", { hour: entry.hour })} ({entry.count})
              </option>
            ))}
          </select>
          <input
            aria-label={t("監査ログの合計文字数下限")}
            placeholder={t("合計 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minTotalLength}
            onChange={(event) =>
              updateAuditFilters({ minTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの合計文字数上限")}
            placeholder={t("合計 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxTotalLength}
            onChange={(event) =>
              updateAuditFilters({ maxTotalLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの最長項目文字数下限")}
            placeholder={t("最長項目 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minLongestLength}
            onChange={(event) =>
              updateAuditFilters({ minLongestLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの最長項目文字数上限")}
            placeholder={t("最長項目 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxLongestLength}
            onChange={(event) =>
              updateAuditFilters({ maxLongestLength: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの拡張区分")}
            value={auditFilters.extendedCategory}
            onChange={(event) =>
              updateAuditFilters({ extendedCategory: event.target.value })
            }
          >
            <option value="">{t("拡張区分すべて")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["target-only", t("対象のみ")],
                    ["detail-only", t("補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).map(([kind, kindLabel]) => {
                  const value = `${scope}-${role}-${kind}`;
                  const label = `${scopeLabel}・${roleLabel}・${kindLabel}`;
                  const count = auditCounts?.extendedCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの除外拡張区分")}
            value={auditFilters.excludeExtendedCategory}
            onChange={(event) =>
              updateAuditFilters({ excludeExtendedCategory: event.target.value })
            }
          >
            <option value="">{t("除外拡張区分なし")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["target-only", t("対象のみ")],
                    ["detail-only", t("補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).map(([kind, kindLabel]) => {
                  const value = `${scope}-${role}-${kind}`;
                  const label = `${scopeLabel}・${roleLabel}・${kindLabel}`;
                  const count = auditCounts?.extendedCategories.find((entry) => entry.value === value)?.count;
                  return (
                    <option key={value} value={value}>
                      {count === undefined ? label : `${label} (${count})`}
                    </option>
                  );
                }),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの記録分")}
            value={auditFilters.createdMinute}
            onChange={(event) =>
              updateAuditFilters({ createdMinute: event.target.value })
            }
          >
            <option value="">{t("記録分すべて")}</option>
            {auditFilters.createdMinute &&
              !(auditCounts?.minutes || []).some(
                (entry) => String(entry.minute) === auditFilters.createdMinute,
              ) && (
                <option value={auditFilters.createdMinute}>
                  {t("{minute}分", { minute: auditFilters.createdMinute })}
                </option>
              )}
            {(auditCounts?.minutes || []).map((entry) => (
              <option key={entry.minute} value={entry.minute}>
                {t("{minute}分", { minute: entry.minute })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録分")}
            value={auditFilters.excludeCreatedMinute}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedMinute: event.target.value })
            }
          >
            <option value="">{t("除外記録分なし")}</option>
            {auditFilters.excludeCreatedMinute &&
              !(auditCounts?.minutes || []).some(
                (entry) => String(entry.minute) === auditFilters.excludeCreatedMinute,
              ) && (
                <option value={auditFilters.excludeCreatedMinute}>
                  {t("{minute}分", { minute: auditFilters.excludeCreatedMinute })}
                </option>
              )}
            {(auditCounts?.minutes || []).map((entry) => (
              <option key={entry.minute} value={entry.minute}>
                {t("{minute}分", { minute: entry.minute })} ({entry.count})
              </option>
            ))}
          </select>
          <input
            aria-label={t("監査ログの最短項目文字数下限")}
            placeholder={t("最短項目 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minShortestLength}
            onChange={(event) =>
              updateAuditFilters({ minShortestLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの最短項目文字数上限")}
            placeholder={t("最短項目 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxShortestLength}
            onChange={(event) =>
              updateAuditFilters({ maxShortestLength: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの全区分")}
            value={auditFilters.fullCategory}
            onChange={(event) =>
              updateAuditFilters({ fullCategory: event.target.value })
            }
          >
            <option value="">{t("全区分すべて")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["target-only", t("対象のみ")],
                    ["detail-only", t("補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).flatMap(([kind, kindLabel]) =>
                  (
                    [
                      ["spaced", t("操作者名に空白あり")],
                      ["compact", t("操作者名に空白なし")],
                    ] as const
                  ).map(([spacing, spacingLabel]) => {
                    const value = `${scope}-${role}-${kind}-${spacing}`;
                    const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}`;
                    const count = auditCounts?.fullCategories.find((entry) => entry.value === value)?.count;
                    return (
                      <option key={value} value={value}>
                        {count === undefined ? label : `${label} (${count})`}
                      </option>
                    );
                  }),
                ),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの除外全区分")}
            value={auditFilters.excludeFullCategory}
            onChange={(event) =>
              updateAuditFilters({ excludeFullCategory: event.target.value })
            }
          >
            <option value="">{t("除外全区分なし")}</option>
            {(
              [
                ["workspace", t("ワークスペースの記録")],
                ["local", t("ローカル操作の記録")],
              ] as const
            ).flatMap(([scope, scopeLabel]) =>
              (
                [
                  ["owner", "owner"],
                  ["editor", "editor"],
                  ["viewer", "viewer"],
                  ["local", t("ローカル操作")],
                ] as const
              ).flatMap(([role, roleLabel]) =>
                (
                  [
                    ["complete", t("対象と補足あり")],
                    ["target-only", t("対象のみ")],
                    ["detail-only", t("補足のみ")],
                    ["bare", t("対象と補足なし")],
                  ] as const
                ).flatMap(([kind, kindLabel]) =>
                  (
                    [
                      ["spaced", t("操作者名に空白あり")],
                      ["compact", t("操作者名に空白なし")],
                    ] as const
                  ).map(([spacing, spacingLabel]) => {
                    const value = `${scope}-${role}-${kind}-${spacing}`;
                    const label = `${scopeLabel}・${roleLabel}・${kindLabel}・${spacingLabel}`;
                    const count = auditCounts?.fullCategories.find((entry) => entry.value === value)?.count;
                    return (
                      <option key={value} value={value}>
                        {count === undefined ? label : `${label} (${count})`}
                      </option>
                    );
                  }),
                ),
              ),
            )}
          </select>
          <select
            aria-label={t("監査ログの記録秒")}
            value={auditFilters.createdSecond}
            onChange={(event) =>
              updateAuditFilters({ createdSecond: event.target.value })
            }
          >
            <option value="">{t("記録秒すべて")}</option>
            {auditFilters.createdSecond &&
              !(auditCounts?.seconds || []).some(
                (entry) => String(entry.second) === auditFilters.createdSecond,
              ) && (
                <option value={auditFilters.createdSecond}>
                  {t("{second}秒", { second: auditFilters.createdSecond })}
                </option>
              )}
            {(auditCounts?.seconds || []).map((entry) => (
              <option key={entry.second} value={entry.second}>
                {t("{second}秒", { second: entry.second })} ({entry.count})
              </option>
            ))}
          </select>
          <select
            aria-label={t("監査ログの除外記録秒")}
            value={auditFilters.excludeCreatedSecond}
            onChange={(event) =>
              updateAuditFilters({ excludeCreatedSecond: event.target.value })
            }
          >
            <option value="">{t("除外記録秒なし")}</option>
            {auditFilters.excludeCreatedSecond &&
              !(auditCounts?.seconds || []).some(
                (entry) =>
                  String(entry.second) === auditFilters.excludeCreatedSecond,
              ) && (
                <option value={auditFilters.excludeCreatedSecond}>
                  {t("{second}秒", { second: auditFilters.excludeCreatedSecond })}
                </option>
              )}
            {(auditCounts?.seconds || []).map((entry) => (
              <option key={entry.second} value={entry.second}>
                {t("{second}秒", { second: entry.second })} ({entry.count})
              </option>
            ))}
          </select>
          <input
            aria-label={t("監査ログの文字数差下限")}
            placeholder={t("文字数差 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minLengthSpread}
            onChange={(event) =>
              updateAuditFilters({ minLengthSpread: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの文字数差上限")}
            placeholder={t("文字数差 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxLengthSpread}
            onChange={(event) =>
              updateAuditFilters({ maxLengthSpread: event.target.value })
            }
          />
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの対象検索")}
            placeholder={t("対象ID・メール…")}
            value={auditFilters.target}
            onChange={(event) =>
              updateAuditFilters({ target: event.target.value })
            }
          />
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの補足検索")}
            placeholder={t("補足で検索…")}
            value={auditFilters.detail}
            onChange={(event) =>
              updateAuditFilters({ detail: event.target.value })
            }
          />
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの除外対象検索")}
            placeholder={t("除外する対象ID・メール…")}
            value={auditFilters.excludeTarget}
            onChange={(event) =>
              updateAuditFilters({ excludeTarget: event.target.value })
            }
          />
          <input
            type="search"
            autoComplete="off"
            aria-label={t("監査ログの除外補足検索")}
            placeholder={t("除外する補足…")}
            value={auditFilters.excludeDetail}
            onChange={(event) =>
              updateAuditFilters({ excludeDetail: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの対象文字数下限")}
            placeholder={t("対象 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minTargetLength}
            onChange={(event) =>
              updateAuditFilters({ minTargetLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの対象文字数上限")}
            placeholder={t("対象 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxTargetLength}
            onChange={(event) =>
              updateAuditFilters({ maxTargetLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの補足文字数下限")}
            placeholder={t("補足 ≥ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.minDetailLength}
            onChange={(event) =>
              updateAuditFilters({ minDetailLength: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログの補足文字数上限")}
            placeholder={t("補足 ≤ 文字")}
            type="number"
            min="0"
            step="1"
            value={auditFilters.maxDetailLength}
            onChange={(event) =>
              updateAuditFilters({ maxDetailLength: event.target.value })
            }
          />
          <select
            aria-label={t("監査ログの対象の有無")}
            value={auditFilters.hasTarget}
            onChange={(event) =>
              updateAuditFilters({ hasTarget: event.target.value })
            }
          >
            <option value="">{t("対象の有無すべて")}</option>
            {(["yes", "no"] as const).map((value) => {
              const count = auditCounts?.hasTarget.find(
                (entry) => entry.value === value,
              )?.count;
              const label = value === "yes" ? t("対象あり") : t("対象なし");
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの補足の有無")}
            value={auditFilters.hasDetail}
            onChange={(event) =>
              updateAuditFilters({ hasDetail: event.target.value })
            }
          >
            <option value="">{t("補足の有無すべて")}</option>
            {(["yes", "no"] as const).map((value) => {
              const count = auditCounts?.hasDetail.find(
                (entry) => entry.value === value,
              )?.count;
              const label = value === "yes" ? t("補足あり") : t("補足なし");
              return (
                <option key={value} value={value}>
                  {count === undefined ? label : `${label} (${count})`}
                </option>
              );
            })}
          </select>
          <select
            aria-label={t("監査ログの並び順")}
            value={auditFilters.order}
            onChange={(event) =>
              updateAuditFilters({ order: event.target.value })
            }
          >
            <option value="newest">{t("新しい順")}</option>
            <option value="oldest">{t("古い順")}</option>
            <option value="action-asc">{t("操作種別の昇順")}</option>
            <option value="action-desc">{t("操作種別の降順")}</option>
            <option value="actor-asc">{t("操作者名の昇順")}</option>
            <option value="actor-desc">{t("操作者名の降順")}</option>
            <option value="target-asc">{t("対象の昇順")}</option>
            <option value="target-desc">{t("対象の降順")}</option>
            <option value="detail-asc">{t("補足の昇順")}</option>
            <option value="detail-desc">{t("補足の降順")}</option>
            <option value="target-length-asc">{t("対象の短い順")}</option>
            <option value="target-length-desc">{t("対象の長い順")}</option>
            <option value="detail-length-asc">{t("補足の短い順")}</option>
            <option value="detail-length-desc">{t("補足の長い順")}</option>
            <option value="workspace-first">{t("ワークスペースの記録優先")}</option>
            <option value="local-first">{t("ローカル操作の記録優先")}</option>
            <option value="record-kind">{t("複合区分順")}</option>
            <option value="record-kind-desc">{t("複合区分逆順")}</option>
            <option value="actor-length-asc">{t("操作者名の短い順")}</option>
            <option value="actor-length-desc">{t("操作者名の長い順")}</option>
            <option value="id-asc">{t("記録IDの昇順")}</option>
            <option value="id-desc">{t("記録IDの降順")}</option>
            <option value="category">{t("操作者区分順")}</option>
            <option value="category-desc">{t("操作者区分逆順")}</option>
            <option value="created-year-month-asc">{t("記録年月の古い順")}</option>
            <option value="created-year-month-desc">{t("記録年月の新しい順")}</option>
            <option value="created-day-asc">{t("記録日の早い順")}</option>
            <option value="created-day-desc">{t("記録日の遅い順")}</option>
            <option value="id-length-asc">{t("記録IDの短い順")}</option>
            <option value="id-length-desc">{t("記録IDの長い順")}</option>
            <option value="actor-id-length-asc">{t("操作者IDの短い順")}</option>
            <option value="actor-id-length-desc">{t("操作者IDの長い順")}</option>
            <option value="action-length-asc">{t("操作種別の短い順")}</option>
            <option value="action-length-desc">{t("操作種別の長い順")}</option>
            <option value="detail-category">{t("詳細区分順")}</option>
            <option value="detail-category-desc">{t("詳細区分逆順")}</option>
            <option value="created-hour-asc">{t("記録時の早い順")}</option>
            <option value="created-hour-desc">{t("記録時の遅い順")}</option>
            <option value="total-length-asc">{t("合計の短い順")}</option>
            <option value="total-length-desc">{t("合計の長い順")}</option>
            <option value="longest-length-asc">{t("最長項目の短い順")}</option>
            <option value="longest-length-desc">{t("最長項目の長い順")}</option>
            <option value="extended-category">{t("拡張区分順")}</option>
            <option value="extended-category-desc">{t("拡張区分逆順")}</option>
            <option value="created-minute-asc">{t("記録分の早い順")}</option>
            <option value="created-minute-desc">{t("記録分の遅い順")}</option>
            <option value="shortest-length-asc">{t("最短項目の短い順")}</option>
            <option value="shortest-length-desc">{t("最短項目の長い順")}</option>
            <option value="full-category">{t("全区分順")}</option>
            <option value="full-category-desc">{t("全区分逆順")}</option>
            <option value="created-second-asc">{t("記録秒の早い順")}</option>
            <option value="created-second-desc">{t("記録秒の遅い順")}</option>
            <option value="length-spread-asc">{t("文字数差の小さい順")}</option>
            <option value="length-spread-desc">{t("文字数差の大きい順")}</option>
          </select>
          <select
            aria-label={t("監査ログの期間プリセット")}
            value=""
            onChange={(event) => {
              if (!event.target.value) return;
              updateAuditFilters(
                auditLogPeriodRange(event.target.value as AuditLogPeriod),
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
            aria-label={t("監査ログ開始日")}
            type="date"
            value={auditFilters.from}
            onChange={(event) =>
              updateAuditFilters({ from: event.target.value })
            }
          />
          <input
            aria-label={t("監査ログ終了日")}
            type="date"
            value={auditFilters.to}
            onChange={(event) => updateAuditFilters({ to: event.target.value })}
          />
          <button
            type="button"
            className="secondary"
            onClick={() => void refreshAuditLog()}
          >
            {t("監査ログを検索")}
          </button>
          <button
            type="button"
            className="secondary"
            disabled={activeAuditLogFilterCount(auditFilters) === 0}
            onClick={() => setAuditFilters(emptyAuditLogFilters)}
          >
            {t("条件をクリア")}
            {activeAuditLogFilterCount(auditFilters) > 0
              ? ` (${activeAuditLogFilterCount(auditFilters)})`
              : ""}
          </button>
        </div>
        {auditLogFilterError(auditFilters) && (
          <p className="empty-state" role="alert">
            {auditLogFilterError(auditFilters) === "period"
              ? t("開始日は終了日以前にしてください。")
              : t("条件と除外が重なっています。どちらかを変更してください。")}
          </p>
        )}
        {auditStatus && <p className="marketplace-status" role="status">{auditStatus}</p>}
        {auditLoaded && !auditLoadFailed && auditEntries.length === 0 ? (
          <p className="empty-state">
            {activeAuditLogFilterCount(auditFilters) > 0
              ? t("条件に合う監査ログはありません。")
              : t("監査ログはまだありません。")}
          </p>
        ) : auditEntries.length > 0 ? (
          <>
            <div className="saved-grid">
              {auditEntries.slice(0, auditVisible).map((entry) => (
                <article key={entry.id} className="trigger-card">
                  <b>{entry.action}</b>
                  <small>
                    {new Date(entry.createdAt).toLocaleString(dateLocale)} ·{" "}
                    {entry.actor
                      ? `${entry.actor.name}（${entry.actor.role}）`
                      : t("ローカル操作")}
                  </small>
                  {(entry.target || entry.detail) && (
                    <span>
                      {[entry.target, entry.detail].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </article>
              ))}
            </div>
            {auditVisible < auditTotal && (
              <div className="history-tools">
                <button
                  type="button"
                  className="secondary"
                  disabled={auditLoadingMore}
                  onClick={() => void showMoreAuditLog()}
                >
                  {auditLoadingMore ? t("読み込み中…") : t("さらに表示")}
                </button>
              </div>
            )}
          </>
        ) : null}
      </section>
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
      </main>
      <footer>
        {t("独立動作：Node.js + Express + Vite React ／ モジュールを追加してレシピを組み替えられます")}
      </footer>
    </div>
  );
}
