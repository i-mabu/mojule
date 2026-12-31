// 📜 実行履歴の検索拡充9のテスト
// 完全区分（全区分×エラー文の記録の有無）・実行秒とその除外、
// ID・レシピID・実行者名の中央値項目、実行者名・入力の単語数の範囲、
// 完全区分・実行秒・中央値項目・単語数順の並び替え、
// 件数集計と矛盾条件の 400 を固定する。
// 専用サーバーへ実行履歴を種として入れて確認する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { readAppSource, readI18nSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const app = readAppSource(root);
const i18n = readI18nSource(root);
const source = read("client/src/run-history.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeRunHistoryFilterCount,
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
// 🔌 固定ポートは並行実行と衝突するため、空きポートを取る。
const PORT = await new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once("error", reject);
  probe.listen(0, "127.0.0.1", () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search9-data-"));
let child;

function seedRun(id, createdAt, extra = {}) {
  return {
    id,
    recipeId: extra.recipeId || "alpha-flow",
    message: extra.message || `${id} message`,
    createdAt,
    status: extra.status || "success",
    ...(extra.error ? { error: extra.error } : {}),
    ...(extra.errorCode ? { errorCode: extra.errorCode } : {}),
    ...(extra.source ? { source: extra.source } : {}),
    ...(extra.recipeVersion ? { recipeVersion: extra.recipeVersion } : {}),
    ...(extra.actor ? { actor: extra.actor } : {}),
    result: {
      output: { markdown: extra.output || `${id} output` },
      steps: (extra.modules ?? ["input.message"]).map((moduleId) => ({
        moduleId,
        durationMs: 10,
      })),
      mode: extra.mode || "demo",
    },
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      // 📊 通常・成功・デモ・版記録あり・空白あり、11分。文字数差 2。
      seedRun("run-alpha", "2025-01-01T01:11:05.000Z", {
        recipeVersion: 2,
        actor: {
          kind: "member",
          id: "member-1",
          name: "Alice Smith",
          role: "owner",
        },
      }),
      // 📊 通常・成功・LLM・版記録なし・空白なし、22分。文字数差 6。
      seedRun("run-beta", "2026-01-02T02:22:15.000Z", {
        recipeId: "beta-flow",
        message: "one two three",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      // 📊 定期実行・失敗・デモ・版記録あり・空白なし、33分。
      // 実行者名なしで文字数差 9。
      seedRun("run-gamma", "2026-02-03T03:33:25.000Z", {
        recipeId: "beta-flow",
        message: "solo",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
        recipeVersion: 3,
      }),
      // 📊 Webhook・失敗・LLM・版記録なし・空白なし、44分。文字数差 7。
      seedRun("run-delta", "2025-06-04T04:44:35.000Z", {
        recipeId: "gamma-flow",
        message: "a b c d",
        status: "failed",
        error: "limited",
        errorCode: "CONCURRENCY_LIMIT",
        mode: "llm",
        source: "webhook",
        modules: [],
        actor: { kind: "api_key", id: "key-1", name: "Key", role: "editor" },
      }),
    ]),
    "utf8",
  );
  child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: "test",
      MOJULE_LLM_ENABLED: "false",
      MOJULE_MAIL_ENABLED: "false",
      MOJULE_FETCH_ALLOWED_HOSTS: "",
      MOJULE_MARKETPLACE_CATALOG_URL: "",
      MOJULE_NOTIFY_WEBHOOK_URL: "",
      RECIPES_FILE: path.join(dataDir, "recipes.json"),
      RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
      JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
      AUTH_FILE: path.join(dataDir, "auth.json"),
      WEBHOOK_TRIGGERS_FILE: path.join(dataDir, "triggers.json"),
      SCHEDULES_FILE: path.join(dataDir, "schedules.json"),
      AUDIT_LOG_FILE: path.join(dataDir, "audit.json"),
    },
  });
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) break;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    if (attempt === 119) throw new Error("サーバーが起動しませんでした");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
});
after(() => {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
});
async function api(pathname) {
  const response = await fetch(`${base}${pathname}`);
  return { status: response.status, body: await response.json() };
}
const idsOf = (body) => body.runs.map((run) => run.id);

describe("run history search expansion 9", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      completeCategory:
        "direct-success-demo-versioned-spaced-without-error",
      excludeCompleteCategory:
        "webhook-failed-llm-unversioned-compact-with-error",
      createdSecond: "5",
      excludeCreatedSecond: "15",
      minMedianLength: "8",
      maxMedianLength: "10",
      minActorNameWords: "1",
      maxActorNameWords: "2",
      minMessageWords: "2",
      maxMessageWords: "4",
      order: "complete-category",
    });
    assert.equal(
      params.get("completeCategory"),
      "direct-success-demo-versioned-spaced-without-error",
    );
    assert.equal(
      params.get("excludeCompleteCategory"),
      "webhook-failed-llm-unversioned-compact-with-error",
    );
    assert.equal(params.get("createdSecond"), "5");
    assert.equal(params.get("excludeCreatedSecond"), "15");
    assert.equal(params.get("minMedianLength"), "8");
    assert.equal(params.get("maxMedianLength"), "10");
    assert.equal(params.get("minActorNameWords"), "1");
    assert.equal(params.get("maxActorNameWords"), "2");
    assert.equal(params.get("minMessageWords"), "2");
    assert.equal(params.get("maxMessageWords"), "4");
    assert.equal(params.get("sort"), "complete-category");
    assert.equal(
      runHistoryParams({
        ...emptyRunHistoryFilters,
        order: "created-second-asc",
      }).get("sort"),
      "created-second-asc",
    );
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        completeCategory:
          "direct-success-demo-versioned-spaced-without-error",
        createdSecond: "5",
        minMedianLength: "8",
        order: "median-length-asc",
      }),
      4,
    );
    for (const filters of [
      {
        completeCategory:
          "direct-success-demo-versioned-spaced-without-error",
        fullCategory: "direct-success-demo-versioned-compact",
      },
      {
        completeCategory:
          "direct-success-demo-versioned-spaced-without-error",
        hasError: "true",
      },
      {
        completeCategory:
          "schedule-failed-demo-versioned-compact-with-error",
        maxErrorLength: "0",
      },
      {
        completeCategory:
          "direct-success-llm-unversioned-compact-without-error",
        minActorNameWords: "2",
      },
      {
        fullCategory: "webhook-failed-llm-unversioned-compact",
        hasError: "true",
        excludeCompleteCategory:
          "webhook-failed-llm-unversioned-compact-with-error",
      },
      { createdSecond: "5", excludeCreatedSecond: "5" },
      { minMedianLength: "11", maxLongestLength: "10" },
      { maxMedianLength: "2", minShortestLength: "3" },
      { minMedianLength: "6", maxTotalLength: "11" },
      { minActorNameWords: "2", maxActorNameLength: "2" },
      { minActorNameWords: "1", actorKind: "unknown" },
      { minMessageWords: "3", maxMessageLength: "4" },
      { maxMessageWords: "0", minMessageLength: "1" },
    ])
      assert.equal(
        runHistoryFilterError({ ...emptyRunHistoryFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minMedianLength: "10",
        maxMedianLength: "8",
      }),
      "medianLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minActorNameWords: "3",
        maxActorNameWords: "1",
      }),
      "actorNameWords",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minMessageWords: "5",
        maxMessageWords: "2",
      }),
      "messageWords",
    );
  });

  it("完全区分・実行秒とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (
          await api(
            "/api/runs?completeCategory=direct-success-demo-versioned-spaced-without-error",
          )
        ).body,
      ),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf(
        (
          await api(
            "/api/runs?excludeCompleteCategory=direct-success-demo-versioned-spaced-without-error",
          )
        ).body,
      ),
      ["run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdSecond=25")).body), [
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedSecond=25")).body),
      ["run-beta", "run-delta", "run-alpha"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdSecond=25");
    assert.equal(stats.body.totals.total, 1);
    const exported = await api(
      "/api/runs/export?format=json&completeCategory=schedule-failed-demo-versioned-compact-with-error",
    );
    assert.equal(exported.body.total, 1);
  });

  it("中央値項目・単語数の範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?minMedianLength=9&maxMedianLength=9")).body),
      ["run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxMedianLength=8")).body),
      ["run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minActorNameWords=2")).body),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxActorNameWords=0")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minMessageWords=3&maxMessageWords=4")).body,
      ),
      ["run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxMessageWords=1")).body),
      ["run-gamma"],
    );
  });

  it("完全区分・実行秒・中央値項目・単語数で並べ替える", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=complete-category")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=complete-category-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-second-asc")).body),
      ["run-alpha", "run-beta", "run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-second-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=median-length-asc")).body),
      ["run-beta", "run-gamma", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=median-length-desc")).body),
      ["run-alpha", "run-gamma", "run-delta", "run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=actor-name-words-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=actor-name-words-desc")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=message-words-asc")).body),
      ["run-gamma", "run-alpha", "run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=message-words-desc")).body),
      ["run-delta", "run-beta", "run-alpha", "run-gamma"],
    );
  });

  it("完全区分・実行秒の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.equal(filtered.body.counts.completeCategories.length, 96);
    assert.deepEqual(
      filtered.body.counts.completeCategories.filter(
        (entry) => entry.count > 0,
      ),
      [
        {
          completeCategory:
            "direct-success-demo-versioned-spaced-without-error",
          count: 1,
        },
        {
          completeCategory:
            "direct-success-llm-unversioned-compact-without-error",
          count: 1,
        },
        {
          completeCategory:
            "webhook-failed-llm-unversioned-compact-with-error",
          count: 1,
        },
        {
          completeCategory:
            "schedule-failed-demo-versioned-compact-with-error",
          count: 1,
        },
      ],
    );
    assert.deepEqual(filtered.body.counts.seconds, [
      { second: 5, count: 1 },
      { second: 15, count: 1 },
      { second: 25, count: 1 },
      { second: 35, count: 1 },
    ]);
    // 🔐 集計へエラー文・入力・出力の値そのものは含めない。
    const counts = JSON.stringify(filtered.body.counts);
    assert.ok(!counts.includes("timed out"));
    assert.ok(!counts.includes("one two three"));
    assert.ok(!counts.includes("run-alpha output"));
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?completeCategory=nope",
      "/api/runs?createdSecond=60",
      "/api/runs?createdSecond=-1",
      "/api/runs?minMedianLength=10&maxMedianLength=8",
      "/api/runs?minActorNameWords=3&maxActorNameWords=1",
      "/api/runs?minMessageWords=5&maxMessageWords=2",
      "/api/runs?completeCategory=direct-success-demo-versioned-spaced-without-error&excludeCompleteCategory=direct-success-demo-versioned-spaced-without-error",
      "/api/runs?createdSecond=5&excludeCreatedSecond=5",
      "/api/runs?completeCategory=direct-success-demo-versioned-spaced-without-error&fullCategory=direct-success-demo-versioned-compact",
      "/api/runs?completeCategory=direct-success-demo-versioned-spaced-without-error&excludeFullCategory=direct-success-demo-versioned-spaced",
      "/api/runs?completeCategory=direct-success-demo-versioned-spaced-without-error&hasError=true",
      "/api/runs?completeCategory=schedule-failed-demo-versioned-compact-with-error&maxErrorLength=0",
      "/api/runs?completeCategory=direct-success-llm-unversioned-compact-without-error&minActorNameWords=2",
      "/api/runs?fullCategory=webhook-failed-llm-unversioned-compact&hasError=true&excludeCompleteCategory=webhook-failed-llm-unversioned-compact-with-error",
      "/api/runs?minMedianLength=11&maxLongestLength=10",
      "/api/runs?maxMedianLength=2&minShortestLength=3",
      "/api/runs?minMedianLength=6&maxTotalLength=11",
      "/api/runs?minActorNameWords=2&maxActorNameLength=2",
      "/api/runs?minActorNameWords=1&actorKind=unknown",
      "/api/runs?minMessageWords=3&maxMessageLength=4",
      "/api/runs?maxMessageWords=0&minMessageLength=1",
      "/api/runs?sort=saved-second-asc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の完全区分で絞り込み/);
    assert.match(app, /実行履歴の除外完全区分で絞り込み/);
    assert.match(app, /実行履歴の実行秒で絞り込み/);
    assert.match(app, /実行履歴の除外実行秒で絞り込み/);
    assert.match(app, /実行履歴の最小中央値項目文字数/);
    assert.match(app, /created-second-asc/);
    assert.match(i18n, /Filter run history by complete state/);
    assert.match(i18n, /Filter run history by run second/);
  });
});
