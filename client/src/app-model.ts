// 🧩 画面の型と初期値
// レシピ編集画面で共有する型・フォールバックカタログ・初期ノードと、
// 検索入力のデバウンス用フック。状態そのものは app-view が持つ。

import { useEffect, useState } from "react";
import type { DraftRecipeNode, RecipeDraftState } from "./draft";

import type { VersionListFilters, VersionListPeriod } from "./version-list";

// ⏳ 検索入力のデバウンス
// 1 文字ごとの再取得を避け、入力が止まってから検索する。
// 初期値はそのまま使うため、最初の表示は遅らせない。
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export type CatalogModule = {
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
export type MarketplaceStatus = {
  external: "disabled" | "ok" | "failed";
  externalCount: number;
  rejectedCount: number;
};
export type RecipeNode = DraftRecipeNode;
export type SavedRecipe = {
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
export type RecipeListCounts = {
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
  fullCategories: { value: string; count: number }[];
  minutes: {
    created: { minute: number; count: number }[];
    updated: { minute: number; count: number }[];
  };
  completeCategories: { value: string; count: number }[];
  seconds: {
    created: { second: number; count: number }[];
    updated: { second: number; count: number }[];
  };
};
// 🔢 モジュール一覧の選択肢の件数（絞り込み前の全件から数える）。
export type ModuleListCounts = {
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
  fullCategories: { value: string; count: number }[];
  idSegmentLengths: {
    first: { length: number; count: number }[];
    last: { length: number; count: number }[];
  };
  completeCategories: { value: string; count: number }[];
  categoryLengths: { length: number; count: number }[];
  versionLengths: { length: number; count: number }[];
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
export type MarketplaceListCounts = {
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
  fullCategories: { value: string; count: number }[];
  idSegmentLengths: {
    first: { length: number; count: number }[];
    last: { length: number; count: number }[];
  };
  completeCategories: { value: string; count: number }[];
  categoryLengths: { length: number; count: number }[];
  versionLengths: { length: number; count: number }[];
  profiles: {
    bundledAvailable: number;
    bundledUnavailable: number;
    externalAvailable: number;
    externalUnavailable: number;
  };
};
export type RecipeVersion = {
  version: number;
  savedAt: string;
  source: "save" | "restore";
  restoredFromVersion?: number;
  recipe: SavedRecipe;
};
export type RunStep = {
  moduleId: string;
  durationMs: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
};
export type RunResult = {
  output?: { markdown?: string };
  mode?: "demo" | "llm";
  steps?: RunStep[];
  runId?: string;
  createdAt?: string;
};
export type RunSummary = {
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
export type RunRetention = {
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
export type RunHistoryCounts = {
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
  completeCategories: { completeCategory: string; count: number }[];
  seconds: { second: number; count: number }[];
};
export type RecipeStats = {
  recipeId: string;
  total: number;
  success: number;
  failed: number;
  successRate: number;
  lastRunAt: string;
  averageDurationMs: number;
};
export type WebhookTrigger = {
  id: string;
  recipeId: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
export type RecipeSchedule = {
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
export type ApiKeyScope = "read" | "run" | "write" | "admin";
export type ApiKeyView = {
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
export const apiKeyScopeOptions: { scope: ApiKeyScope; label: string }[] = [
  { scope: "read", label: "読み取り（read）" },
  { scope: "run", label: "実行（run、読み取り含む）" },
  { scope: "write", label: "書き込み（write、読み取り含む）" },
  { scope: "admin", label: "管理（admin、全権）" },
];
// 🪪 自分のセッション（認可はサーバー側で判定し、API キーでは扱えない）。
export type SessionView = {
  id: string;
  current: boolean;
  createdAt: string | null;
  lastUsedAt: string | null;
  expiresAt: string;
  userAgent: string | null;
};
// 🔐 二要素認証の状態（秘密鍵・リカバリーコードは含まない）。
export type TotpStatus = {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesRemaining: number;
  setupPending: boolean;
};
// ✉️ 招待一覧の公開形。トークン等の秘密値は含まれない。
export type WorkspaceInvitation = {
  email: string;
  name: string;
  role: "editor" | "viewer";
  createdAt: string | null;
  expiresAt: string;
  status: "active" | "expired";
};
export type WorkspaceMember = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "editor" | "viewer";
  createdAt: string;
};
export type AuditEntry = {
  id: string;
  createdAt: string;
  action: string;
  actor: { id: string; name: string; role: string } | null;
  target?: string;
  detail?: string;
};
// 📊 利用状況の集計（owner のみ。認可はサーバー側で判定）。
export type UsageBucket = {
  total: number;
  success: number;
  failed: number;
  successRate: number;
  averageDurationMs: number;
  lastRunAt: string | null;
  modes: { demo: number; llm: number };
};
export type UsageSummary = {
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
    fullCategories?: Array<{ fullCategory: string; count: number }>;
    lastRunSeconds?: Array<{ second: number; count: number }>;
    firstRunSeconds?: Array<{ second: number; count: number }>;
  };
};
export type JobView = {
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
export type JobRetention = {
  maxJobs: number;
  retentionDays: number;
  totalPruned: number;
  lastPrune: { at: string; removed: number; kept: number } | null;
};

// 📋 API 未接続時のフォールバック表示（標準レシピの 4 モジュール）。
export const fallbackCatalog: CatalogModule[] = [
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
export const defaultNodes: RecipeNode[] = [
  { id: "input-1", moduleId: "input.message" },
  { id: "respond-1", moduleId: "ai.respond" },
  { id: "output-1", moduleId: "output.markdown" },
];
// ↩️ 取り消し・やり直しと下書き自動保存の対象になる編集中の
// レシピ状態。保存済みデータではなく画面の入力だけを持ち、
// 実行用メッセージはレシピの一部ではないため含めない。
export type RecipeEditorState = RecipeDraftState;
// 💾 下書きの状態表示。復元できたか・保存できたかが分かるようにする。
export type DraftStatus =
  | { kind: "clean" | "pending" | "invalid" | "unavailable" }
  | { kind: "saved" | "restored"; savedAt: string };
