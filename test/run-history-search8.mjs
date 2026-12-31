// 📜 実行履歴の検索拡充8のテスト
// 全区分（拡張区分×実行者名の空白の有無）・実行分とその除外、
// ID・レシピID・実行者名の最長と最短の文字数差の範囲、
// 全区分・実行分・文字数差順の並び替え、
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
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search8-data-"));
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
      seedRun("run-alpha", "2025-01-01T01:11:00.000Z", {
        recipeVersion: 2,
        actor: {
          kind: "member",
          id: "member-1",
          name: "Alice Smith",
          role: "owner",
        },
      }),
      // 📊 通常・成功・LLM・版記録なし・空白なし、22分。文字数差 6。
      seedRun("run-beta", "2026-01-02T02:22:00.000Z", {
        recipeId: "beta-flow",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      // 📊 定期実行・失敗・デモ・版記録あり・空白なし、33分。
      // 実行者名なしで文字数差 9。
      seedRun("run-gamma", "2026-02-03T03:33:00.000Z", {
        recipeId: "beta-flow",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
        recipeVersion: 3,
      }),
      // 📊 Webhook・失敗・LLM・版記録なし・空白なし、44分。文字数差 7。
      seedRun("run-delta", "2025-06-04T04:44:00.000Z", {
        recipeId: "gamma-flow",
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

describe("run history search expansion 8", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      fullCategory: "direct-success-demo-versioned-spaced",
      excludeFullCategory: "webhook-failed-llm-unversioned-compact",
      createdMinute: "11",
      excludeCreatedMinute: "22",
      minLengthSpread: "2",
      maxLengthSpread: "7",
      order: "full-category",
    });
    assert.equal(
      params.get("fullCategory"),
      "direct-success-demo-versioned-spaced",
    );
    assert.equal(
      params.get("excludeFullCategory"),
      "webhook-failed-llm-unversioned-compact",
    );
    assert.equal(params.get("createdMinute"), "11");
    assert.equal(params.get("excludeCreatedMinute"), "22");
    assert.equal(params.get("minLengthSpread"), "2");
    assert.equal(params.get("maxLengthSpread"), "7");
    assert.equal(params.get("sort"), "full-category");
    assert.equal(
      runHistoryParams({
        ...emptyRunHistoryFilters,
        order: "created-minute-asc",
      }).get("sort"),
      "created-minute-asc",
    );
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        fullCategory: "direct-success-demo-versioned-spaced",
        createdMinute: "11",
        minLengthSpread: "2",
        order: "length-spread-asc",
      }),
      4,
    );
    for (const filters of [
      {
        fullCategory: "direct-success-demo-versioned-spaced",
        extendedCategory: "direct-success-demo-unversioned",
      },
      {
        fullCategory: "direct-success-demo-versioned-spaced",
        mode: "llm",
      },
      {
        fullCategory: "direct-success-demo-versioned-spaced",
        actorKind: "unknown",
      },
      {
        fullCategory: "direct-success-demo-versioned-spaced",
        maxActorNameLength: "0",
      },
      {
        extendedCategory: "webhook-failed-llm-unversioned",
        actorKind: "anonymous",
        excludeFullCategory: "webhook-failed-llm-unversioned-compact",
      },
      { createdMinute: "11", excludeCreatedMinute: "11" },
      { minLengthSpread: "8", maxLongestLength: "7" },
      { minLengthSpread: "5", minShortestLength: "3", maxTotalLength: "13" },
      { maxLengthSpread: "2", minIdLength: "9", maxActorNameLength: "3" },
      { maxLengthSpread: "1", minLongestLength: "9", maxShortestLength: "3" },
    ])
      assert.equal(
        runHistoryFilterError({ ...emptyRunHistoryFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minLengthSpread: "8",
        maxLengthSpread: "7",
      }),
      "lengthSpread",
    );
  });

  it("全区分・実行分とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (
          await api(
            "/api/runs?fullCategory=direct-success-demo-versioned-spaced",
          )
        ).body,
      ),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf(
        (
          await api(
            "/api/runs?excludeFullCategory=direct-success-demo-versioned-spaced",
          )
        ).body,
      ),
      ["run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdMinute=33")).body), [
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedMinute=33")).body),
      ["run-beta", "run-delta", "run-alpha"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdMinute=33");
    assert.equal(stats.body.totals.total, 1);
    const exported = await api(
      "/api/runs/export?format=json&fullCategory=schedule-failed-demo-versioned-compact",
    );
    assert.equal(exported.body.total, 1);
  });

  it("文字数差の範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minLengthSpread=6&maxLengthSpread=7")).body,
      ),
      ["run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxLengthSpread=2")).body),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minLengthSpread=9")).body),
      ["run-gamma"],
    );
  });

  it("全区分・実行分・文字数差で並べ替える", async () => {
    assert.deepEqual(idsOf((await api("/api/runs?sort=full-category")).body), [
      "run-alpha",
      "run-beta",
      "run-delta",
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=full-category-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-minute-asc")).body),
      ["run-alpha", "run-beta", "run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-minute-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=length-spread-asc")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=length-spread-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
  });

  it("全区分・実行分の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.equal(filtered.body.counts.fullCategories.length, 48);
    assert.deepEqual(
      filtered.body.counts.fullCategories.filter((entry) => entry.count > 0),
      [
        { fullCategory: "direct-success-demo-versioned-spaced", count: 1 },
        { fullCategory: "direct-success-llm-unversioned-compact", count: 1 },
        { fullCategory: "webhook-failed-llm-unversioned-compact", count: 1 },
        { fullCategory: "schedule-failed-demo-versioned-compact", count: 1 },
      ],
    );
    assert.deepEqual(filtered.body.counts.minutes, [
      { minute: 11, count: 1 },
      { minute: 22, count: 1 },
      { minute: 33, count: 1 },
      { minute: 44, count: 1 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?fullCategory=nope",
      "/api/runs?createdMinute=60",
      "/api/runs?createdMinute=-1",
      "/api/runs?minLengthSpread=8&maxLengthSpread=7",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&excludeFullCategory=direct-success-demo-versioned-spaced",
      "/api/runs?createdMinute=11&excludeCreatedMinute=11",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&extendedCategory=direct-success-demo-unversioned",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&excludeExtendedCategory=direct-success-demo-versioned",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&detailCategory=direct-success-llm",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&source=webhook",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&hasRecipeVersion=false",
      "/api/runs?fullCategory=direct-success-demo-unversioned-spaced&recipeVersion=2",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&actorKind=unknown",
      "/api/runs?fullCategory=direct-success-demo-versioned-spaced&maxActorNameLength=0",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&actorKind=anonymous&excludeFullCategory=webhook-failed-llm-unversioned-compact",
      "/api/runs?minLengthSpread=8&maxLongestLength=7",
      "/api/runs?minLengthSpread=5&minShortestLength=3&maxTotalLength=13",
      "/api/runs?maxLengthSpread=2&minIdLength=9&maxActorNameLength=3",
      "/api/runs?maxLengthSpread=1&minLongestLength=9&maxShortestLength=3",
      "/api/runs?sort=saved-minute-asc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の全区分で絞り込み/);
    assert.match(app, /実行履歴の除外全区分で絞り込み/);
    assert.match(app, /実行履歴の実行分で絞り込み/);
    assert.match(app, /実行履歴の除外実行分で絞り込み/);
    assert.match(app, /実行履歴の最小文字数差/);
    assert.match(app, /created-minute-asc/);
    assert.match(i18n, /Filter run history by full state/);
    assert.match(i18n, /Filter run history by run minute/);
  });
});
