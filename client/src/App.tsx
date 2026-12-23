// 🖥️ レシピ編集画面
// Module Registry からモジュールを組み合わせてレシピを作り、
// 同期実行・バックグラウンド実行・保存・履歴参照を行う画面。

import { FormEvent, useEffect, useState } from "react";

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
type RecipeNode = {
  id: string;
  moduleId: string;
  config?: Record<string, string>;
};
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
};
type JobView = {
  id: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  message?: string;
  createdAt?: string;
  finishedAt?: string;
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

export default function App() {
  const [catalog, setCatalog] = useState<CatalogModule[]>(fallbackCatalog);
  const [marketplace, setMarketplace] =
    useState<CatalogModule[]>(fallbackCatalog);
  const [marketQuery, setMarketQuery] = useState("");
  const [marketStatus, setMarketStatus] = useState<MarketplaceStatus | null>(
    null,
  );
  const [message, setMessage] = useState(
    "mojuleagentの考え方を一文で説明してください。",
  );
  const [nodes, setNodes] = useState<RecipeNode[]>(defaultNodes);
  const [context, setContext] = useState(
    "このAIはモジュールを組み合わせて動作します。",
  );
  // 🔀 条件分岐モジュールの設定（真/偽で流すテキストを切り替える）。
  const [branchValue, setBranchValue] = useState("質問");
  const [branchWhenTrue, setBranchWhenTrue] = useState(
    "質問として丁寧に答えてください: {text}",
  );
  const [branchWhenFalse, setBranchWhenFalse] = useState("{text}");
  // 🌐 外部データ取得モジュールの取得先 URL。
  const [fetchUrl, setFetchUrl] = useState("https://example.com/data.txt");
  const [recipeName, setRecipeName] = useState("My first recipe");
  // 🏷️ 保存時に付けるタグ（カンマ区切り）と、一覧の絞り込み条件。
  const [recipeTags, setRecipeTags] = useState("");
  // ⏱️ 実行タイムアウト（秒で入力）。空欄はサーバー既定、0 は無制限。
  const [recipeTimeoutSeconds, setRecipeTimeoutSeconds] = useState("");
  const [savedRecipes, setSavedRecipes] = useState<SavedRecipe[]>([]);
  // 📌 版履歴・トリガー等の選択肢は絞り込みの影響を受けない全件を持つ。
  const [allRecipes, setAllRecipes] = useState<SavedRecipe[]>([]);
  const [recipeQuery, setRecipeQuery] = useState("");
  const [recipeTagFilter, setRecipeTagFilter] = useState("");
  // 📌 お気に入りだけ表示する絞り込み。
  const [recipePinnedOnly, setRecipePinnedOnly] = useState(false);
  const [recipeTagCounts, setRecipeTagCounts] = useState<
    { tag: string; count: number }[]
  >([]);
  const [runHistory, setRunHistory] = useState<RunSummary[]>([]);
  // 📜 履歴の検索条件とレシピ単位の集計。
  const [runQuery, setRunQuery] = useState("");
  const [runStatus, setRunStatus] = useState("");
  const [runMode, setRunMode] = useState("");
  const [runFrom, setRunFrom] = useState("");
  const [runTo, setRunTo] = useState("");
  // 👤 実行者・起動経路・エラー種別での絞り込み。
  const [runActorKind, setRunActorKind] = useState("");
  const [runActor, setRunActor] = useState("");
  const [runSource, setRunSource] = useState("");
  const [runErrorCode, setRunErrorCode] = useState("");
  const [runOrder, setRunOrder] = useState("newest");
  const [runStats, setRunStats] = useState<RecipeStats[]>([]);
  // 🧹 保持ポリシーはサーバー側の設定をそのまま表示する。
  const [runRetention, setRunRetention] = useState<RunRetention | null>(null);
  const [job, setJob] = useState<JobView | null>(null);
  // 📋 ジョブ履歴（完了・失敗・キャンセルの確認用）と状態絞り込み。
  const [jobHistory, setJobHistory] = useState<JobView[]>([]);
  const [jobStatus, setJobStatus] = useState("");
  const [jobRetention, setJobRetention] = useState<JobRetention | null>(null);
  // 🪝 Webhook トリガー管理（対象レシピ・一覧・発行直後のトークン）。
  const [triggerRecipeId, setTriggerRecipeId] = useState("");
  const [triggerName, setTriggerName] = useState("");
  const [triggers, setTriggers] = useState<WebhookTrigger[]>([]);
  // ⏰ 定期実行スケジュール管理（対象レシピ・一覧・登録フォーム）。
  const [scheduleRecipeId, setScheduleRecipeId] = useState("");
  const [scheduleName, setScheduleName] = useState("");
  const [scheduleMessage, setScheduleMessage] = useState("");
  const [scheduleInterval, setScheduleInterval] = useState("60");
  const [schedules, setSchedules] = useState<RecipeSchedule[]>([]);
  // 🕘 バージョン履歴管理（対象レシピ・版一覧・現在の版）。
  const [versionRecipeId, setVersionRecipeId] = useState("");
  const [recipeVersions, setRecipeVersions] = useState<RecipeVersion[]>([]);
  const [currentVersion, setCurrentVersion] = useState(0);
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
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  // 🔎 監査ログの検索条件（判定・絞り込みはサーバー側）。
  const [auditQuery, setAuditQuery] = useState("");
  const [auditActionGroup, setAuditActionGroup] = useState("");
  const [auditActor, setAuditActor] = useState("");
  const [auditActorRole, setAuditActorRole] = useState("");
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [auditOrder, setAuditOrder] = useState("newest");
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
  // 📊 利用状況の集計（期間指定と結果。owner のみ）。
  const [usageFrom, setUsageFrom] = useState("");
  const [usageTo, setUsageTo] = useState("");
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [usageStatus, setUsageStatus] = useState("");
  const [result, setResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // 🧩 Registry は /api/modules から一度だけ取得する。
  // Marketplace の検索結果で上書きすると、検索のたびに Registry まで絞られる。
  useEffect(() => {
    fetch("/api/modules")
      .then((response) => response.json())
      .then((data) => {
        if (data.modules?.length) setCatalog(data.modules);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    // 📌 連続入力時は前の検索を破棄し、古い結果が新しい結果を上書きしないようにする。
    const controller = new AbortController();
    const query = marketQuery ? `?q=${encodeURIComponent(marketQuery)}` : "";
    fetch(`/api/marketplace${query}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setMarketplace(data.modules || []);
        setMarketStatus(data.catalog || null);
      })
      .catch((cause) => {
        if ((cause as Error).name !== "AbortError") {
          setMarketplace(fallbackCatalog);
          setMarketStatus(null);
        }
      });
    return () => controller.abort();
  }, [marketQuery]);

  // 🏷️ 一覧はキーワード・タグで絞り込める。タグ集計は絞り込み前の
  // 全件分が返るため、選択肢は絞り込み中も消えない。
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (recipeQuery.trim()) params.set("q", recipeQuery.trim());
    if (recipeTagFilter) params.set("tag", recipeTagFilter);
    if (recipePinnedOnly) params.set("pinned", "true");
    const query = params.toString() ? `?${params.toString()}` : "";
    fetch(`/api/recipes${query}`, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        setSavedRecipes(data.recipes || []);
        if (!recipeQuery.trim() && !recipeTagFilter && !recipePinnedOnly)
          setAllRecipes(data.recipes || []);
        setRecipeTagCounts(data.tags || []);
      })
      .catch((cause) => {
        if ((cause as Error).name !== "AbortError") setSavedRecipes([]);
      });
    return () => controller.abort();
  }, [recipeQuery, recipeTagFilter, recipePinnedOnly]);
  useEffect(() => {
    refreshHistory();
  }, []);

  function addModule(moduleId: string) {
    // 🔑 採番は更新関数の中で現在の一覧に対して行う。
    // 外側の古い一覧で数えると、削除→再追加や連続クリックで ID が重複し、
    // サーバーに「node ids must be unique」で拒否される。
    setNodes((current) => {
      const used = new Set(current.map((node) => node.id));
      let count =
        current.filter((node) => node.moduleId === moduleId).length + 1;
      let id = `${moduleId}-${count}`;
      while (used.has(id)) {
        count += 1;
        id = `${moduleId}-${count}`;
      }
      return [
        ...current,
        {
          id,
          moduleId,
          ...(moduleId === "text.context" ? { config: { context } } : {}),
          ...(moduleId === "control.branch"
            ? {
                config: {
                  operator: "contains",
                  value: branchValue,
                  whenTrue: branchWhenTrue,
                  whenFalse: branchWhenFalse,
                },
              }
            : {}),
          ...(moduleId === "knowledge.fetch"
            ? { config: { url: fetchUrl } }
            : {}),
        },
      ];
    });
  }
  function removeNode(nodeId: string) {
    setNodes((current) => current.filter((node) => node.id !== nodeId));
  }
  function moveNode(index: number, direction: -1 | 1) {
    setNodes((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }
  function resetRecipe() {
    setNodes(defaultNodes);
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
      description: "ブラウザで作成したレシピ",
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
    try {
      const response = await fetch("/api/recipes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(recipePayload()),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "レシピを保存できませんでした");
      setSavedRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      setAllRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      if (versionRecipeId === data.recipe.id)
        await refreshVersions(data.recipe.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "レシピ保存に失敗しました",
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
        throw new Error(data.error?.message || "複製できませんでした");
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
      setError(cause instanceof Error ? cause.message : "複製に失敗しました");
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
        throw new Error(data.error?.message || "ピン留めできませんでした");
      const apply = (current: SavedRecipe[]) =>
        current
          .map((item) => (item.id === recipe.id ? data.recipe : item))
          .sort(
            (a, b) =>
              Number(b.pinned || false) - Number(a.pinned || false) ||
              (b.updatedAt || "").localeCompare(a.updatedAt || ""),
          );
      setSavedRecipes((current) =>
        recipePinnedOnly && !data.recipe.pinned
          ? current.filter((item) => item.id !== recipe.id)
          : apply(current),
      );
      setAllRecipes(apply);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "ピン留めに失敗しました",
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
        throw new Error("レシピファイルが JSON ではありません");
      }
      const response = await fetch("/api/recipes/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "取り込めませんでした");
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
          ? `取り込みました。ID が既存と重なったため ${data.sourceId} から ${data.recipe.id} へ改名しています。トリガーとスケジュールは含まれていません。`
          : `取り込みました（${data.recipe.id}）。トリガーとスケジュールは含まれていません。`,
      );
      setRecipeImportFile(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "取り込みに失敗しました",
      );
    }
  }
  async function loadRecipe(id: string) {
    try {
      const response = await fetch(`/api/recipes/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "レシピを読み込めませんでした");
      setRecipeName(data.recipe.name);
      setRecipeTags((data.recipe.tags || []).join(", "));
      // ⏱️ タイムアウトも復元する（未指定は空欄＝サーバー既定）。
      setRecipeTimeoutSeconds(
        data.recipe.timeoutMs === undefined
          ? ""
          : String(data.recipe.timeoutMs / 1000),
      );
      setNodes(data.recipe.nodes);
      // 💾 text.context の内容も復元する。復元しないと、読み込んだレシピを
      // 保存・実行し直したときに初期値のコンテキストで上書きしてしまう。
      const savedContext = (data.recipe.nodes as RecipeNode[]).find(
        (node) => node.moduleId === "text.context" && node.config?.context,
      )?.config?.context;
      if (savedContext) setContext(savedContext);
      // 🔀 条件分岐の設定も復元する。
      const savedBranch = (data.recipe.nodes as RecipeNode[]).find(
        (node) => node.moduleId === "control.branch" && node.config,
      )?.config;
      if (savedBranch) {
        if (savedBranch.value) setBranchValue(savedBranch.value);
        if (savedBranch.whenTrue) setBranchWhenTrue(savedBranch.whenTrue);
        if (savedBranch.whenFalse) setBranchWhenFalse(savedBranch.whenFalse);
      }
      // 🌐 外部データ取得の URL も復元する。
      const savedFetchUrl = (data.recipe.nodes as RecipeNode[]).find(
        (node) => node.moduleId === "knowledge.fetch" && node.config?.url,
      )?.config?.url;
      if (savedFetchUrl) setFetchUrl(savedFetchUrl);
      setResult(null);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "レシピ読込に失敗しました",
      );
    }
  }
  // 🕘 版履歴の閲覧と復元。復元可否（owner / editor）はサーバー側で
  // 判定し、ここでは結果を表示するだけにする。
  async function refreshVersions(recipeId: string) {
    if (!recipeId) {
      setRecipeVersions([]);
      setCurrentVersion(0);
      return;
    }
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/versions`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "版履歴を読み込めませんでした");
      setRecipeVersions(data.versions || []);
      setCurrentVersion(data.currentVersion || 0);
    } catch (cause) {
      setRecipeVersions([]);
      setCurrentVersion(0);
      setError(
        cause instanceof Error ? cause.message : "版履歴の読込に失敗しました",
      );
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
        throw new Error(data.error?.message || "復元できませんでした");
      setSavedRecipes((current) => [
        data.recipe,
        ...current.filter((item) => item.id !== data.recipe.id),
      ]);
      await refreshVersions(versionRecipeId);
      await loadRecipe(versionRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "復元に失敗しました",
      );
    }
  }
  // 📜 検索条件はサーバー側で検証・絞り込みする（UI は条件を渡すだけ）。
  function historyParams() {
    const params = new URLSearchParams();
    if (runQuery.trim()) params.set("q", runQuery.trim());
    if (runStatus) params.set("status", runStatus);
    if (runMode) params.set("mode", runMode);
    if (runActorKind) params.set("actorKind", runActorKind);
    if (runActor.trim()) params.set("actor", runActor.trim());
    if (runSource) params.set("source", runSource);
    if (runErrorCode) params.set("errorCode", runErrorCode);
    if (runOrder !== "newest") params.set("order", runOrder);
    if (runFrom) params.set("from", new Date(runFrom).toISOString());
    if (runTo)
      params.set("to", new Date(`${runTo}T23:59:59`).toISOString());
    return params;
  }
  async function refreshHistory() {
    try {
      const params = historyParams();
      const suffix = params.size ? `?${params}` : "";
      const [history, stats] = await Promise.all([
        fetch(`/api/runs${suffix}`).then((response) => response.json()),
        fetch(`/api/runs/stats${suffix}`).then((response) => response.json()),
      ]);
      setRunHistory(history.runs || []);
      setRunRetention(history.retention || null);
      setRunStats(stats.stats || []);
    } catch {
      setRunHistory([]);
      setRunStats([]);
    }
  }
  async function loadRun(id: string) {
    try {
      const response = await fetch(`/api/runs/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "履歴を読み込めませんでした");
      setResult({
        ...data.run.result,
        runId: data.run.id,
        createdAt: data.run.createdAt,
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "履歴読込に失敗しました",
      );
    }
  }
  // 🪝 トリガー管理はサーバー側で owner のみに制限される。
  // ここでは一覧取得・発行・失効を呼ぶだけで、認可は UI に寄せない。
  async function refreshTriggers(recipeId: string) {
    if (!recipeId) {
      setTriggers([]);
      return;
    }
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/triggers`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "トリガーを読み込めませんでした");
      setTriggers(data.triggers || []);
    } catch (cause) {
      setTriggers([]);
      setError(
        cause instanceof Error ? cause.message : "トリガー読込に失敗しました",
      );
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
        throw new Error(data.error?.message || "トリガーを発行できませんでした");
      // 🔐 生トークンは発行直後のこの表示だけ。再表示はできない。
      setIssuedTrigger({ token: data.token, path: data.path });
      setTriggerName("");
      await refreshTriggers(triggerRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "トリガー発行に失敗しました",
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
        throw new Error(data.error?.message || "トリガーを失効できませんでした");
      await refreshTriggers(triggerRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "トリガー失効に失敗しました",
      );
    }
  }
  // ⏰ スケジュール管理はサーバー側で owner のみに制限される。
  // ここでは一覧取得・登録・有効切替・削除を呼ぶだけにする。
  async function refreshSchedules(recipeId: string) {
    if (!recipeId) {
      setSchedules([]);
      return;
    }
    try {
      const response = await fetch(
        `/api/recipes/${encodeURIComponent(recipeId)}/schedules`,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || "スケジュールを読み込めませんでした",
        );
      setSchedules(data.schedules || []);
    } catch (cause) {
      setSchedules([]);
      setError(
        cause instanceof Error
          ? cause.message
          : "スケジュール読込に失敗しました",
      );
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
          data.error?.message || "スケジュールを登録できませんでした",
        );
      setScheduleName("");
      setScheduleMessage("");
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "スケジュール登録に失敗しました",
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
          data.error?.message || "スケジュールを変更できませんでした",
        );
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "スケジュール変更に失敗しました",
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
          data.error?.message || "スケジュールを削除できませんでした",
        );
      await refreshSchedules(scheduleRecipeId);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "スケジュール削除に失敗しました",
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
        throw new Error("バックアップファイルが JSON ではありません");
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
        throw new Error(data.error?.message || "復元できませんでした");
      const report = data.restore;
      setBackupStatus(
        `復元しました（レシピ: 追加 ${report.recipes.imported} / 上書き ${report.recipes.overwritten} / 見送り ${report.recipes.skipped}、スケジュール: 追加 ${report.schedules.imported} / 上書き ${report.schedules.overwritten} / 見送り ${report.schedules.skipped}（すべて無効化済み）、履歴: 追加 ${report.runs.imported} / 上書き ${report.runs.overwritten} / 見送り ${report.runs.skipped}、不正項目 ${report.rejectedCount} 件は取り込んでいません）。メンバー・API キー・トリガーは復元されません。`,
      );
      const recipesResponse = await fetch("/api/recipes");
      const recipesData = await recipesResponse.json();
      setSavedRecipes(recipesData.recipes || []);
      setAllRecipes(recipesData.recipes || []);
      await refreshHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "復元に失敗しました");
    }
  }
  // 🔑 API キーの一覧・発行・失効。スコープ判定はサーバー側で行い、
  // 生のキーは発行直後だけ表示する。
  async function refreshApiKeys() {
    setApiKeyStatus("");
    try {
      const response = await fetch("/api/workspace/api-keys");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "APIキーを取得できませんでした");
      setApiKeys(data.keys || []);
    } catch (cause) {
      setApiKeys([]);
      setApiKeyStatus(
        cause instanceof Error ? cause.message : "APIキー取得に失敗しました",
      );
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
      setError("レート制限は 1〜10000 の整数で指定してください。");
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
        throw new Error(data.error?.message || "APIキーを発行できませんでした");
      setIssuedApiKey(data.token);
      setApiKeyName("");
      setApiKeyRateLimit("");
      await refreshApiKeys();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "APIキー発行に失敗しました",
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
        throw new Error(data.error?.message || "APIキーを失効できませんでした");
      await refreshApiKeys();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "APIキー失効に失敗しました",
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
        throw new Error(data.error?.message || "セッションを取得できませんでした");
      setSessions(data.sessions || []);
      setSessionStatus(
        `有効期限は発行から ${data.sessionTtlDays} 日です（${data.sessions?.length || 0} 件）`,
      );
    } catch (cause) {
      setSessions([]);
      setSessionStatus(
        cause instanceof Error ? cause.message : "セッション取得に失敗しました",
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
        throw new Error(data.error?.message || "セッションを失効できませんでした");
      await refreshSessions();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "セッション失効に失敗しました",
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
        throw new Error(data.error?.message || "他のセッションを失効できませんでした");
      await refreshSessions();
      setSessionStatus(`他のセッション ${data.revoked} 件を失効しました`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "セッション失効に失敗しました",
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
        throw new Error(data.error?.message || "パスワードを変更できませんでした");
      setCurrentPassword("");
      setNewPassword("");
      await refreshSessions();
      setSessionStatus(
        `パスワードを変更し、他のセッション ${data.revokedSessions} 件を失効しました`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "パスワード変更に失敗しました",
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
        throw new Error(data.error?.message || "状態を取得できませんでした");
      setTotpStatus(data);
      setTotpMessage(
        data.enabled
          ? `有効です（リカバリーコード残り ${data.recoveryCodesRemaining} 件）`
          : "無効です",
      );
    } catch (cause) {
      setTotpStatus(null);
      setTotpMessage(
        cause instanceof Error ? cause.message : "状態取得に失敗しました",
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
      throw new Error(data.error?.message || "操作に失敗しました");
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
        "認証アプリへ秘密鍵を登録し、表示された 6 桁コードで有効化してください。秘密鍵はこの画面を離れると再表示されません。",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "設定開始に失敗しました");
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
        "有効化しました。リカバリーコードはこの画面で一度だけ表示されます。安全な場所へ保管してください。",
      );
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "有効化に失敗しました");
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
      setTotpMessage("無効化しました。");
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "無効化に失敗しました");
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
        "リカバリーコードを再発行しました。古いコードは無効です。この画面で一度だけ表示されます。",
      );
      await refreshTotp();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "再発行に失敗しました");
    }
  }
  // 📋 監査ログの取得。owner 以外はサーバーが 403 を返す。
  async function refreshAuditLog() {
    setAuditStatus("");
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (auditQuery.trim()) params.set("q", auditQuery.trim());
      if (auditActionGroup) params.set("actionGroup", auditActionGroup);
      if (auditActor.trim()) params.set("actor", auditActor.trim());
      if (auditActorRole) params.set("actorRole", auditActorRole);
      if (auditFrom) params.set("from", new Date(auditFrom).toISOString());
      if (auditTo)
        params.set("to", new Date(`${auditTo}T23:59:59`).toISOString());
      if (auditOrder !== "newest") params.set("order", auditOrder);
      const response = await fetch(`/api/workspace/audit-log?${params}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "監査ログを取得できませんでした");
      setAuditEntries(data.entries || []);
      setAuditStatus(
        `${data.entries?.length || 0} 件を表示（条件一致 ${data.total} 件）`,
      );
    } catch (cause) {
      setAuditEntries([]);
      setAuditStatus(
        cause instanceof Error ? cause.message : "監査ログの取得に失敗しました",
      );
    }
  }
  // 📊 利用状況の集計取得。owner 以外はサーバーが 403 を返す。
  async function refreshUsage() {
    setUsageStatus("");
    try {
      const params = new URLSearchParams();
      if (usageFrom) params.set("from", new Date(usageFrom).toISOString());
      if (usageTo) params.set("to", new Date(usageTo).toISOString());
      const suffix = params.size ? `?${params}` : "";
      const response = await fetch(`/api/workspace/usage${suffix}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "利用状況を取得できませんでした");
      setUsage(data.usage || null);
      setUsageStatus(
        `全 ${data.usage?.totals?.total || 0} 回の実行を集計しました`,
      );
    } catch (cause) {
      setUsage(null);
      setUsageStatus(
        cause instanceof Error ? cause.message : "利用状況の取得に失敗しました",
      );
    }
  }
  // 📋 ジョブ履歴の取得。状態で絞り込め、保持ポリシーも一緒に表示する。
  async function refreshJobs() {
    try {
      const suffix = jobStatus ? `?status=${jobStatus}` : "";
      const response = await fetch(`/api/jobs${suffix}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error?.message || "ジョブ履歴を取得できませんでした");
      setJobHistory(data.jobs || []);
      setJobRetention(data.retention || null);
    } catch {
      setJobHistory([]);
    }
  }
  async function pollJob(id: string) {
    try {
      const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error?.message || "ジョブ状態を取得できませんでした",
        );
      const current = data.job as JobView;
      setJob(current);
      if (current.status === "completed" && current.result) {
        setResult(current.result);
        await refreshHistory();
      } else if (current.status === "queued" || current.status === "running")
        window.setTimeout(() => void pollJob(id), 700);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "ジョブ状態取得に失敗しました",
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
        throw new Error(data.error?.message || "ジョブを開始できませんでした");
      setJob(data.job);
      watchJob(data.job.id);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "非同期実行に失敗しました",
      );
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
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
        throw new Error(data.error?.message || "レシピ実行に失敗しました");
      setResult(data);
      await refreshHistory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "不明なエラーです");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="mark">m</span>
          <div>
            <strong>mojuleagent</strong>
            <small>compose intelligence from modules</small>
          </div>
        </div>
        <span className="status">standalone MVP</span>
      </header>
      <section className="hero">
        <div>
          <p className="eyebrow">MODULE AGENT</p>
          <h1>
            AIを、<em>組み合わせる</em>
            <br />
            システムへ。
          </h1>
          <p className="lead">
            知識・機能・推論を小さなモジュールとして扱い、目的に合わせてレシピを組み替える独立型エージェントです。
          </p>
        </div>
        <div className="recipe">
          <span>LIVE RECIPE</span>
          <div className="flow">
            {nodes.length === 0 ? (
              <p>モジュールを追加してください</p>
            ) : (
              nodes.map((node, index) => (
                <div className="node" key={node.id}>
                  <b>{node.moduleId}</b>
                  {index < nodes.length - 1 && <i>→</i>}
                </div>
              ))
            )}
          </div>
          <p>
            レジストリの「追加」ボタンから、実行順にモジュールを組み合わせられます。
          </p>
        </div>
      </section>
      <section className="workspace">
        <aside>
          <div className="section-title">
            <span>MODULE REGISTRY</span>
            <b>{catalog.length} modules</b>
          </div>
          {catalog.map((module) => (
            <div className="module" key={module.id}>
              <div>
                <b>{module.id}</b>
                <p>{module.description}</p>
              </div>
              <div className="module-actions">
                <span>{module.category}</span>
                <button type="button" onClick={() => addModule(module.id)}>
                  追加
                </button>
              </div>
            </div>
          ))}
        </aside>
        <form className="runner" onSubmit={submit}>
          <div className="section-title">
            <span>RECIPE BUILDER</span>
            <b>{nodes.length} steps</b>
          </div>
          <div className="recipe-tools">
            <input
              aria-label="レシピ名"
              value={recipeName}
              onChange={(event) => setRecipeName(event.target.value)}
            />
            <input
              aria-label="レシピタグ"
              placeholder="タグ（カンマ区切り）"
              value={recipeTags}
              onChange={(event) => setRecipeTags(event.target.value)}
            />
            <input
              aria-label="実行タイムアウト（秒）"
              placeholder="タイムアウト秒（空欄=既定、0=無制限）"
              type="number"
              min="0"
              max="3600"
              step="0.1"
              value={recipeTimeoutSeconds}
              onChange={(event) =>
                setRecipeTimeoutSeconds(event.target.value)
              }
            />
            <button type="button" className="secondary" onClick={saveRecipe}>
              保存
            </button>
          </div>
          <div className="recipe-editor">
            {nodes.map((node, index) => (
              <div className="editor-node" key={node.id}>
                <small>{String(index + 1).padStart(2, "0")}</small>
                <b>{node.moduleId}</b>
                <button
                  type="button"
                  onClick={() => moveNode(index, -1)}
                  disabled={index === 0}
                  aria-label="上へ"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveNode(index, 1)}
                  disabled={index === nodes.length - 1}
                  aria-label="下へ"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => removeNode(node.id)}
                  aria-label={`${node.moduleId}を削除`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {nodes.some((node) => node.moduleId === "control.branch") && (
            <>
              <label htmlFor="branch-value">
                条件分岐: 入力に含まれる文字列
              </label>
              <input
                id="branch-value"
                value={branchValue}
                onChange={(event) => setBranchValue(event.target.value)}
              />
              <label htmlFor="branch-true">真のときに流すテキスト</label>
              <input
                id="branch-true"
                value={branchWhenTrue}
                onChange={(event) => setBranchWhenTrue(event.target.value)}
              />
              <label htmlFor="branch-false">偽のときに流すテキスト</label>
              <input
                id="branch-false"
                value={branchWhenFalse}
                onChange={(event) => setBranchWhenFalse(event.target.value)}
              />
            </>
          )}
          {nodes.some((node) => node.moduleId === "knowledge.fetch") && (
            <>
              <label htmlFor="fetch-url">
                外部データ取得: URL（許可ドメインのみ）
              </label>
              <input
                id="fetch-url"
                type="url"
                value={fetchUrl}
                onChange={(event) => setFetchUrl(event.target.value)}
              />
            </>
          )}
          {nodes.some((node) => node.moduleId === "text.context") && (
            <>
              <label htmlFor="context">知識モジュールのコンテキスト</label>
              <input
                id="context"
                value={context}
                onChange={(event) => setContext(event.target.value)}
              />
            </>
          )}
          <label htmlFor="message">メッセージ</label>
          <textarea
            id="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="runner-actions">
            <button type="button" className="secondary" onClick={resetRecipe}>
              初期化
            </button>
            <button
              type="button"
              className="secondary"
              onClick={startAsyncJob}
              disabled={
                loading ||
                job?.status === "running" ||
                job?.status === "queued" ||
                nodes.length === 0
              }
            >
              バックグラウンド実行
            </button>
            <button type="submit" disabled={loading || nodes.length === 0}>
              {loading ? "実行中…" : "レシピを実行"}
            </button>
          </div>
          {job && (
            <>
              <p className={`job-status ${job.status}`}>
                JOB {job.status}
                {job.status === "failed" && job.error
                  ? ` · ${job.error.message}`
                  : ""}
              </p>
              {job.progress && (
                <progress
                  className="job-progress"
                  max="100"
                  value={job.progress.percent}
                >
                  {job.progress.percent}%
                </progress>
              )}
            </>
          )}
          {error && <p className="error">{error}</p>}
          {result && (
            <div className="answer">
              <div className="answer-head">
                <span>実行結果</span>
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
      <section className="history-panel">
        <div className="section-title">
          <span>RUN HISTORY</span>
          <b>{runHistory.length} recent runs</b>
        </div>
        <div className="history-tools">
          <input
            aria-label="履歴検索"
            placeholder="キーワードで検索…"
            value={runQuery}
            onChange={(event) => setRunQuery(event.target.value)}
          />
          <select
            aria-label="成否"
            value={runStatus}
            onChange={(event) => setRunStatus(event.target.value)}
          >
            <option value="">成否すべて</option>
            <option value="success">成功</option>
            <option value="failed">失敗</option>
          </select>
          <select
            aria-label="モード"
            value={runMode}
            onChange={(event) => setRunMode(event.target.value)}
          >
            <option value="">モードすべて</option>
            <option value="demo">デモ</option>
            <option value="llm">LLM</option>
          </select>
          <select
            aria-label="実行者の種別"
            value={runActorKind}
            onChange={(event) => setRunActorKind(event.target.value)}
          >
            <option value="">実行者すべて</option>
            <option value="member">メンバー</option>
            <option value="api_key">APIキー</option>
            <option value="webhook">Webhook</option>
            <option value="schedule">定期実行</option>
            <option value="anonymous">未ログイン</option>
            <option value="unknown">不明（旧履歴）</option>
          </select>
          <input
            aria-label="実行者検索"
            placeholder="実行者名・接頭辞…"
            value={runActor}
            onChange={(event) => setRunActor(event.target.value)}
          />
          <select
            aria-label="起動経路"
            value={runSource}
            onChange={(event) => setRunSource(event.target.value)}
          >
            <option value="">経路すべて</option>
            <option value="direct">通常実行</option>
            <option value="webhook">Webhook</option>
            <option value="schedule">定期実行</option>
          </select>
          <select
            aria-label="エラー種別"
            value={runErrorCode}
            onChange={(event) => setRunErrorCode(event.target.value)}
          >
            <option value="">エラー種別すべて</option>
            <option value="TIMEOUT">タイムアウト</option>
            <option value="CONCURRENCY_LIMIT">同時実行上限</option>
          </select>
          <select
            aria-label="履歴の並び順"
            value={runOrder}
            onChange={(event) => setRunOrder(event.target.value)}
          >
            <option value="newest">新しい順</option>
            <option value="oldest">古い順</option>
          </select>
          <input
            aria-label="開始日"
            type="date"
            value={runFrom}
            onChange={(event) => setRunFrom(event.target.value)}
          />
          <input
            aria-label="終了日"
            type="date"
            value={runTo}
            onChange={(event) => setRunTo(event.target.value)}
          />
          <button type="button" className="secondary" onClick={refreshHistory}>
            検索
          </button>
          <a
            className="export-link"
            href={`/api/runs/export?format=json&${historyParams()}`}
          >
            JSON
          </a>
          <a
            className="export-link"
            href={`/api/runs/export?format=csv&${historyParams()}`}
          >
            CSV
          </a>
        </div>
        {runRetention && (
          <p className="empty-state">
            保持:{" "}
            {runRetention.maxRuns > 0
              ? `最新 ${runRetention.maxRuns} 件まで`
              : "件数無制限"}
            {" / "}
            {runRetention.retentionDays > 0
              ? `${runRetention.retentionDays} 日間`
              : "期間無制限"}
            {runRetention.totalPruned > 0 &&
              `（整理で累計 ${runRetention.totalPruned} 件を削除済み）`}
          </p>
        )}
        {runStats.length > 0 && (
          <div className="history-stats">
            {runStats.map((stats) => (
              <span key={stats.recipeId}>
                <b>{stats.recipeId}</b> {stats.total} 回（成功{" "}
                {stats.success} / 失敗 {stats.failed} · 成功率{" "}
                {Math.round(stats.successRate * 100)}% · 平均{" "}
                {stats.averageDurationMs}ms）
              </span>
            ))}
          </div>
        )}
        {runHistory.length === 0 ? (
          <p className="empty-state">実行履歴はここに表示されます。</p>
        ) : (
          <div className="history-grid">
            {runHistory.slice(0, 8).map((run) => (
              <button
                type="button"
                key={run.id}
                onClick={() => loadRun(run.id)}
              >
                <b>
                  {run.recipeId}
                  {run.errorCode === "TIMEOUT"
                    ? "（タイムアウト）"
                    : run.errorCode === "CONCURRENCY_LIMIT"
                      ? "（同時実行上限）"
                      : run.status === "failed"
                        ? "（失敗）"
                        : ""}
                  {run.source === "webhook" ? "（Webhook）" : ""}
                  {run.source === "schedule" ? "（定期実行）" : ""}
                  {run.recipeVersion ? `（v${run.recipeVersion}）` : ""}
                </b>
                <small>
                  {new Date(run.createdAt).toLocaleString("ja-JP")} ·{" "}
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
      </section>
      <section className="history-panel">
        <div className="section-title">
          <span>JOB HISTORY</span>
          <b>{jobHistory.length} jobs</b>
        </div>
        <div className="history-tools">
          <select
            aria-label="ジョブ状態"
            value={jobStatus}
            onChange={(event) => setJobStatus(event.target.value)}
          >
            <option value="">状態すべて</option>
            <option value="completed">完了</option>
            <option value="failed">失敗</option>
            <option value="cancelled">キャンセル</option>
            <option value="queued">実行待ち</option>
            <option value="running">実行中</option>
          </select>
          <button type="button" className="secondary" onClick={refreshJobs}>
            取得
          </button>
        </div>
        {jobRetention && (
          <p className="empty-state">
            終了済みジョブの保持:{" "}
            {jobRetention.maxJobs > 0
              ? `最新 ${jobRetention.maxJobs} 件まで`
              : "件数無制限"}
            {" / "}
            {jobRetention.retentionDays > 0
              ? `${jobRetention.retentionDays} 日間`
              : "期間無制限"}
            {jobRetention.totalPruned > 0 &&
              `（整理で累計 ${jobRetention.totalPruned} 件を削除済み）`}
          </p>
        )}
        {jobHistory.length === 0 ? (
          <p className="empty-state">
            ジョブ履歴は「取得」で表示されます（完了・失敗・キャンセルは再起動後も残ります）。
          </p>
        ) : (
          <div className="history-grid">
            {jobHistory.slice(0, 8).map((item) => (
              <button type="button" key={item.id} onClick={() => setJob(item)}>
                <b>
                  {item.status === "completed"
                    ? "完了"
                    : item.status === "failed"
                      ? "失敗"
                      : item.status === "cancelled"
                        ? "キャンセル"
                        : item.status}
                </b>
                <small>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString("ja-JP")
                    : ""}
                </small>
                <span>{item.error?.message || item.message || ""}</span>
              </button>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>SAVED RECIPES</span>
          <b>{savedRecipes.length} recipes</b>
        </div>
        <div className="history-tools">
          <input
            aria-label="レシピ検索"
            placeholder="キーワードで検索"
            value={recipeQuery}
            onChange={(event) => setRecipeQuery(event.target.value)}
          />
          <select
            aria-label="タグで絞り込み"
            value={recipeTagFilter}
            onChange={(event) => setRecipeTagFilter(event.target.value)}
          >
            <option value="">すべてのタグ</option>
            {recipeTagCounts.map((entry) => (
              <option key={entry.tag} value={entry.tag}>
                {entry.tag}（{entry.count}）
              </option>
            ))}
          </select>
          <label className="pinned-filter">
            <input
              type="checkbox"
              aria-label="お気に入りだけ表示"
              checked={recipePinnedOnly}
              onChange={(event) => setRecipePinnedOnly(event.target.checked)}
            />
            お気に入りだけ
          </label>
        </div>
        <div className="history-tools">
          <input
            aria-label="レシピファイル"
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
            レシピを取り込む
          </button>
        </div>
        {recipeImportStatus && (
          <p className="marketplace-status">{recipeImportStatus}</p>
        )}
        {savedRecipes.length === 0 ? (
          <p className="empty-state">
            {recipeQuery || recipeTagFilter || recipePinnedOnly
              ? "条件に合うレシピはありません。"
              : "保存したレシピはここに表示されます。"}
          </p>
        ) : (
          <div className="saved-grid">
            {savedRecipes.map((recipe) => (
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
                        ? " · タイムアウト無制限"
                        : ` · タイムアウト ${recipe.timeoutMs / 1000}秒`
                      : ""}
                  </small>
                </button>
                <button
                  type="button"
                  className="secondary pin-button"
                  aria-pressed={Boolean(recipe.pinned)}
                  aria-label={`${recipe.name}をお気に入り${recipe.pinned ? "から外す" : "にする"}`}
                  onClick={() => togglePin(recipe)}
                >
                  {recipe.pinned ? "★ お気に入り" : "☆ お気に入り"}
                </button>
                <button
                  type="button"
                  className="secondary duplicate-button"
                  onClick={() => duplicateRecipe(recipe.id)}
                >
                  複製
                </button>
                <a
                  className="export-link"
                  href={`/api/recipes/${encodeURIComponent(recipe.id)}/export`}
                >
                  書き出し
                </a>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>VERSION HISTORY</span>
          <b>{recipeVersions.length} versions</b>
        </div>
        <div className="history-tools">
          <select
            aria-label="版履歴対象レシピ"
            value={versionRecipeId}
            onChange={(event) => {
              setVersionRecipeId(event.target.value);
              void refreshVersions(event.target.value);
            }}
          >
            <option value="">保存済みレシピを選択…</option>
            {allRecipes.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name}（{recipe.id}）
              </option>
            ))}
          </select>
        </div>
        {versionRecipeId && recipeVersions.length === 0 ? (
          <p className="empty-state">このレシピの版履歴はまだありません。</p>
        ) : (
          <div className="saved-grid">
            {recipeVersions.map((entry) => (
              <article key={entry.version} className="trigger-card">
                <b>
                  v{entry.version}
                  {entry.version === currentVersion ? "（現在）" : ""}
                  {entry.source === "restore"
                    ? `（v${entry.restoredFromVersion} から復元）`
                    : ""}
                </b>
                <small>
                  {entry.recipe.name} · {entry.recipe.nodes.length} steps ·{" "}
                  {new Date(entry.savedAt).toLocaleString("ja-JP")}
                </small>
                {entry.version !== currentVersion && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => restoreVersion(entry.version)}
                  >
                    この版へ復元
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>WEBHOOK TRIGGERS</span>
          <b>{triggers.length} triggers</b>
        </div>
        <div className="history-tools">
          <select
            aria-label="トリガー対象レシピ"
            value={triggerRecipeId}
            onChange={(event) => {
              setTriggerRecipeId(event.target.value);
              setIssuedTrigger(null);
              void refreshTriggers(event.target.value);
            }}
          >
            <option value="">保存済みレシピを選択…</option>
            {allRecipes.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name}（{recipe.id}）
              </option>
            ))}
          </select>
          <input
            aria-label="トリガー名"
            placeholder="トリガー名（例: 外部サービス連携）"
            value={triggerName}
            onChange={(event) => setTriggerName(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={issueTrigger}
            disabled={!triggerRecipeId || !triggerName.trim()}
          >
            トークンを発行
          </button>
        </div>
        {issuedTrigger && (
          <p className="marketplace-status">
            発行しました。トークンはこの画面でしか表示されません:{" "}
            <code>{issuedTrigger.token}</code>
            <br />
            実行先: <code>POST {issuedTrigger.path}</code>（Authorization:
            Bearer &lt;トークン&gt;、ボディは {"{ message }"} か任意の JSON）
          </p>
        )}
        {triggerRecipeId && triggers.length === 0 ? (
          <p className="empty-state">
            このレシピのトリガーはまだありません。
          </p>
        ) : (
          <div className="saved-grid">
            {triggers.map((trigger) => (
              <article key={trigger.id} className="trigger-card">
                <b>
                  {trigger.name}
                  {trigger.revokedAt ? "（失効済み）" : ""}
                </b>
                <small>
                  {trigger.prefix}… ·{" "}
                  {new Date(trigger.createdAt).toLocaleString("ja-JP")}
                  {trigger.lastUsedAt
                    ? ` · 最終利用 ${new Date(trigger.lastUsedAt).toLocaleString("ja-JP")}`
                    : ""}
                </small>
                {!trigger.revokedAt && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => revokeTrigger(trigger.id)}
                  >
                    失効
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>SCHEDULES</span>
          <b>{schedules.length} schedules</b>
        </div>
        <div className="history-tools">
          <select
            aria-label="スケジュール対象レシピ"
            value={scheduleRecipeId}
            onChange={(event) => {
              setScheduleRecipeId(event.target.value);
              void refreshSchedules(event.target.value);
            }}
          >
            <option value="">保存済みレシピを選択…</option>
            {allRecipes.map((recipe) => (
              <option key={recipe.id} value={recipe.id}>
                {recipe.name}（{recipe.id}）
              </option>
            ))}
          </select>
          <input
            aria-label="スケジュール名"
            placeholder="スケジュール名（例: 毎時の確認）"
            value={scheduleName}
            onChange={(event) => setScheduleName(event.target.value)}
          />
          <input
            aria-label="定期実行の入力"
            placeholder="実行時の入力メッセージ"
            value={scheduleMessage}
            onChange={(event) => setScheduleMessage(event.target.value)}
          />
          <input
            aria-label="実行間隔（分）"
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
            登録
          </button>
        </div>
        {scheduleRecipeId && schedules.length === 0 ? (
          <p className="empty-state">
            このレシピのスケジュールはまだありません。
          </p>
        ) : (
          <div className="saved-grid">
            {schedules.map((schedule) => (
              <article key={schedule.id} className="trigger-card">
                <b>
                  {schedule.name}
                  {schedule.enabled ? "" : "（無効）"}
                </b>
                <small>
                  {schedule.intervalMinutes} 分ごと · 次回{" "}
                  {new Date(schedule.nextRunAt).toLocaleString("ja-JP")}
                  {schedule.lastRunAt
                    ? ` · 最終実行 ${new Date(schedule.lastRunAt).toLocaleString("ja-JP")}`
                    : ""}
                  {schedule.lastStatus
                    ? ` · ${schedule.lastStatus === "success" ? "成功" : schedule.lastStatus === "failed" ? "失敗" : "見送り"}`
                    : ""}
                </small>
                <span>{schedule.message}</span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => toggleSchedule(schedule)}
                >
                  {schedule.enabled ? "無効化" : "有効化"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => deleteSchedule(schedule.id)}
                >
                  削除
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>API KEYS</span>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          API キーごとにスコープ（権限範囲）を指定して発行できます。
          読み取り（read）・実行（run）・書き込み（write）・管理（admin）の
          4 種で、run / write は read を含み、admin は全権です。
          スコープ未指定で発行した従来のキーは全権のままです。
          レート制限（1 分あたりの回数、1〜10000）を指定したキーだけに
          キー単位の上限が付き、空欄と従来のキーは制限なしです。
          生のキーは発行直後だけ表示されます。
        </p>
        <div className="history-tools">
          <input
            aria-label="APIキー名"
            placeholder="キー名"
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
              {label}
            </label>
          ))}
          <input
            aria-label="APIキーのレート制限（1分あたり、空欄は制限なし）"
            placeholder="上限/分（空欄は制限なし）"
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
            発行
          </button>
          <button type="button" className="secondary" onClick={refreshApiKeys}>
            一覧を表示
          </button>
        </div>
        {issuedApiKey && (
          <p className="marketplace-status">
            発行しました（この表示だけです）: <code>{issuedApiKey}</code>
          </p>
        )}
        {apiKeyStatus && <p className="marketplace-status">{apiKeyStatus}</p>}
        {apiKeys.length > 0 && (
          <div className="saved-grid">
            {apiKeys.map((key) => (
              <article key={key.id} className="trigger-card">
                <b>{key.name}</b>
                <small>
                  {key.prefix}… · スコープ: {key.scopes.join(", ")} ·{" "}
                  {key.rateLimitPerMinute
                    ? `上限 ${key.rateLimitPerMinute} 回/分`
                    : "レート制限なし"}
                  {key.revokedAt ? " · 失効済み" : ""}
                </small>
                <span>
                  発行 {new Date(key.createdAt).toLocaleString("ja-JP")}
                  {key.lastUsedAt
                    ? ` · 最終利用 ${new Date(key.lastUsedAt).toLocaleString("ja-JP")}`
                    : ""}
                </span>
                {!key.revokedAt && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => revokeApiKey(key.id)}
                  >
                    失効
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>SESSIONS</span>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          ログイン中の自分のセッションを確認・失効できます。
          パスワードを変更すると、現在のセッション以外はすべて失効します。
          API キーではセッション管理とパスワード変更はできません。
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshSessions}>
            セッションを表示
          </button>
          <button
            type="button"
            className="secondary"
            onClick={revokeOtherSessions}
          >
            他のセッションをすべて失効
          </button>
          <input
            aria-label="現在のパスワード"
            type="password"
            placeholder="現在のパスワード"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <input
            aria-label="新しいパスワード"
            type="password"
            placeholder="新しいパスワード（8 文字以上）"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={changePassword}
            disabled={!currentPassword || newPassword.length < 8}
          >
            パスワードを変更
          </button>
        </div>
        {sessionStatus && <p className="marketplace-status">{sessionStatus}</p>}
        {sessions.length > 0 && (
          <div className="saved-grid">
            {sessions.map((session) => (
              <article key={session.id} className="trigger-card">
                <b>{session.current ? "現在のセッション" : "セッション"}</b>
                <small>
                  {session.userAgent || "User-Agent 不明"}
                </small>
                <span>
                  {session.createdAt
                    ? `発行 ${new Date(session.createdAt).toLocaleString("ja-JP")} · `
                    : ""}
                  {session.lastUsedAt
                    ? `最終利用 ${new Date(session.lastUsedAt).toLocaleString("ja-JP")} · `
                    : ""}
                  有効期限 {new Date(session.expiresAt).toLocaleString("ja-JP")}
                </span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => revokeSession(session.id)}
                >
                  失効
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>TWO-FACTOR AUTH</span>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          認証アプリの 6 桁コード（TOTP）による二要素認証を任意で
          有効化できます。有効化後はログイン時にパスワードへ加えて
          コード（または 1 回限りのリカバリーコード）が必要です。
          秘密鍵とリカバリーコードは発行直後だけ表示されます。
          API キーでは設定・無効化はできません。
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshTotp}>
            状態を表示
          </button>
          <input
            aria-label="二要素認証用の現在のパスワード"
            type="password"
            placeholder="現在のパスワード"
            value={totpPassword}
            onChange={(event) => setTotpPassword(event.target.value)}
          />
          <input
            aria-label="二要素認証コード"
            placeholder="6 桁コード／リカバリーコード"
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
              設定を開始
            </button>
          )}
          {!totpStatus?.enabled && totpSecret && (
            <button
              type="button"
              className="secondary"
              onClick={enableTotp}
              disabled={!totpCode}
            >
              有効化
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
                リカバリーコードを再発行
              </button>
              <button
                type="button"
                className="secondary"
                onClick={disableTotp}
                disabled={!totpPassword || !totpCode}
              >
                無効化
              </button>
            </>
          )}
        </div>
        {totpMessage && <p className="marketplace-status">{totpMessage}</p>}
        {totpSecret && (
          <p className="empty-state">
            秘密鍵: <code>{totpSecret}</code>
            <br />
            登録 URI: <code>{totpUri}</code>
          </p>
        )}
        {recoveryCodes.length > 0 && (
          <p className="empty-state">
            リカバリーコード:{" "}
            {recoveryCodes.map((code) => (
              <code key={code}>{code} </code>
            ))}
          </p>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>WORKSPACE BACKUP</span>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          レシピ（版履歴含む）・スケジュール・実行履歴・メンバー情報を JSON
          で書き出します。パスワード・セッション・招待・API
          キー・Webhook トリガーは含まれず、復元後も再発行が必要です。
          復元したスケジュールは無効化された状態で取り込まれます。
        </p>
        <div className="history-tools">
          <a className="export-link" href="/api/workspace/backup">
            バックアップをダウンロード
          </a>
          <input
            aria-label="バックアップファイル"
            type="file"
            accept="application/json,.json"
            onChange={(event) =>
              setBackupFile(event.target.files?.[0] || null)
            }
          />
          <select
            aria-label="復元モード"
            value={backupMode}
            onChange={(event) => setBackupMode(event.target.value)}
          >
            <option value="skip">既存を残す（skip）</option>
            <option value="overwrite">既存を上書き（overwrite）</option>
          </select>
          <button
            type="button"
            className="secondary"
            onClick={restoreBackup}
            disabled={!backupFile}
          >
            復元
          </button>
        </div>
        {backupStatus && <p className="marketplace-status">{backupStatus}</p>}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>USAGE</span>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          実行履歴を基に、メンバー別・API
          キー別の利用状況（回数・成否・成功率・平均所要時間）を集計します。
          期間を指定でき、Webhook・定期実行・未ログイン・帰属不明の実行は
          内訳として分けて表示します。トークン等の秘密情報は記録しません。
        </p>
        <div className="history-tools">
          <input
            aria-label="集計開始日時"
            type="datetime-local"
            value={usageFrom}
            onChange={(event) => setUsageFrom(event.target.value)}
          />
          <input
            aria-label="集計終了日時"
            type="datetime-local"
            value={usageTo}
            onChange={(event) => setUsageTo(event.target.value)}
          />
          <button type="button" className="secondary" onClick={refreshUsage}>
            利用状況を表示
          </button>
        </div>
        {usageStatus && <p className="marketplace-status">{usageStatus}</p>}
        {usage && (
          <div className="saved-grid">
            <article className="trigger-card">
              <b>全体</b>
              <span>
                {usage.totals.total} 回（成功 {usage.totals.success} / 失敗{" "}
                {usage.totals.failed} · 成功率{" "}
                {Math.round(usage.totals.successRate * 100)}% · 平均{" "}
                {usage.totals.averageDurationMs}ms）
              </span>
            </article>
            {usage.members.map((member) => (
              <article key={member.userId} className="trigger-card">
                <b>
                  {member.name}
                  {member.role ? `（${member.role}）` : ""}
                </b>
                <span>
                  メンバー · {member.total} 回（成功 {member.success} / 失敗{" "}
                  {member.failed} · 成功率{" "}
                  {Math.round(member.successRate * 100)}% · 平均{" "}
                  {member.averageDurationMs}ms）
                </span>
              </article>
            ))}
            {usage.apiKeys.map((key) => (
              <article key={key.apiKeyId} className="trigger-card">
                <b>
                  {key.name}
                  {key.prefix ? `（${key.prefix}…）` : ""}
                </b>
                <span>
                  API キー · {key.total} 回（成功 {key.success} / 失敗{" "}
                  {key.failed} · 成功率 {Math.round(key.successRate * 100)}%
                  · 平均 {key.averageDurationMs}ms）
                </span>
              </article>
            ))}
            {usage.unattributed.total > 0 && (
              <article className="trigger-card">
                <b>帰属なし</b>
                <span>
                  {usage.unattributed.total} 回（
                  {usage.unattributed.byKind
                    .map((entry) => `${entry.kind} ${entry.total}`)
                    .join(" · ")}
                  ）
                </span>
              </article>
            )}
          </div>
        )}
      </section>
      <section className="saved-panel">
        <div className="section-title">
          <span>AUDIT LOG</span>
          <b>owner only</b>
        </div>
        <p className="empty-state">
          メンバー変更・招待、API キーと Webhook
          トリガーの発行・失効、スケジュール変更、バックアップの書き出し・復元、
          レシピの削除・復元・複製・ピン留め・書き出し・取り込みを記録します（最新 1000
          件まで）。トークンやパスワードは記録しません。
        </p>
        <div className="history-tools">
          <input
            aria-label="監査ログ検索"
            placeholder="操作・対象・補足で検索…"
            value={auditQuery}
            onChange={(event) => setAuditQuery(event.target.value)}
          />
          <select
            aria-label="監査ログの操作分類"
            value={auditActionGroup}
            onChange={(event) => setAuditActionGroup(event.target.value)}
          >
            <option value="">分類すべて</option>
            <option value="member">メンバー</option>
            <option value="api_key">APIキー</option>
            <option value="trigger">トリガー</option>
            <option value="schedule">スケジュール</option>
            <option value="backup">バックアップ</option>
            <option value="recipe">レシピ</option>
            <option value="session">セッション</option>
            <option value="auth">認証</option>
          </select>
          <input
            aria-label="監査ログの操作者検索"
            placeholder="操作者名・ID…"
            value={auditActor}
            onChange={(event) => setAuditActor(event.target.value)}
          />
          <select
            aria-label="監査ログの操作者ロール"
            value={auditActorRole}
            onChange={(event) => setAuditActorRole(event.target.value)}
          >
            <option value="">ロールすべて</option>
            <option value="owner">owner</option>
            <option value="editor">editor</option>
            <option value="viewer">viewer</option>
            <option value="local">ローカル操作</option>
          </select>
          <input
            aria-label="監査ログ開始日"
            type="date"
            value={auditFrom}
            onChange={(event) => setAuditFrom(event.target.value)}
          />
          <input
            aria-label="監査ログ終了日"
            type="date"
            value={auditTo}
            onChange={(event) => setAuditTo(event.target.value)}
          />
          <select
            aria-label="監査ログの並び順"
            value={auditOrder}
            onChange={(event) => setAuditOrder(event.target.value)}
          >
            <option value="newest">新しい順</option>
            <option value="oldest">古い順</option>
          </select>
          <button type="button" className="secondary" onClick={refreshAuditLog}>
            監査ログを検索
          </button>
        </div>
        {auditStatus && <p className="marketplace-status">{auditStatus}</p>}
        {auditEntries.length > 0 && (
          <div className="saved-grid">
            {auditEntries.map((entry) => (
              <article key={entry.id} className="trigger-card">
                <b>{entry.action}</b>
                <small>
                  {new Date(entry.createdAt).toLocaleString("ja-JP")} ·{" "}
                  {entry.actor
                    ? `${entry.actor.name}（${entry.actor.role}）`
                    : "ローカル操作"}
                </small>
                {(entry.target || entry.detail) && (
                  <span>
                    {[entry.target, entry.detail].filter(Boolean).join(" · ")}
                  </span>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="marketplace-panel">
        <div className="section-title">
          <span>MARKETPLACE</span>
          <b>{marketplace.length} available modules</b>
        </div>
        <input
          aria-label="マーケットプレイス検索"
          placeholder="モジュールを検索…"
          value={marketQuery}
          onChange={(event) => setMarketQuery(event.target.value)}
        />
        {marketStatus?.external === "ok" && (
          <p className="marketplace-status">
            外部カタログから {marketStatus.externalCount} 件を表示中
            {marketStatus.rejectedCount > 0 &&
              `（不正な ${marketStatus.rejectedCount} 件は取り込んでいません）`}
            。外部項目はメタデータ表示のみで、コードは実行しません。
          </p>
        )}
        {marketStatus?.external === "failed" && (
          <p className="marketplace-status">
            外部カタログを取得できなかったため、同梱カタログのみ表示しています。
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
                    {module.source === "external" ? "外部" : "同梱"} ·{" "}
                    {module.author || "mojuleagent"} · {module.license || "MIT"}
                    {module.version ? ` · v${module.version}` : ""}
                  </small>
                </div>
                <small className="marketplace-id">{module.id}</small>
                <p>{module.description}</p>
                {available ? (
                  <button
                    type="button"
                    onClick={() => addModule(module.moduleId || module.id)}
                  >
                    レシピに追加
                  </button>
                ) : (
                  <button type="button" disabled>
                    メタデータのみ（未対応モジュール）
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </section>
      <footer>
        独立動作：Node.js + Express + Vite React ／
        モジュールを追加してレシピを組み替えられます
      </footer>
    </main>
  );
}
