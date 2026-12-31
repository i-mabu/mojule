// 📜 実行履歴の検索拡充7のテスト
// 拡張区分（詳細区分×レシピ版記録の有無）・実行時とその除外、
// ID・レシピID・実行者名の最短項目の文字数範囲、
// 拡張区分・実行時・最短項目順の並び替え、
// 件数集計と矛盾条件の 400 を固定する。
// 専用サーバーへ実行履歴を種として入れて確認する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
const PORT = 3331;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search7-data-"));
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
      // 📊 通常・成功・デモ・版記録あり、1時。最短 5 文字。
      seedRun("run-alpha", "2025-01-01T01:00:00.000Z", {
        recipeVersion: 2,
        actor: { kind: "member", id: "member-1", name: "Alice", role: "owner" },
      }),
      // 📊 通常・成功・LLM・版記録なし、2時。最短 3 文字。
      seedRun("run-beta", "2026-01-02T02:00:00.000Z", {
        recipeId: "beta-flow",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      // 📊 定期実行・失敗・デモ・版記録あり、3時。
      // 実行者名なしで最短 0 文字。
      seedRun("run-gamma", "2026-02-03T03:00:00.000Z", {
        recipeId: "beta-flow",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
        recipeVersion: 3,
      }),
      // 📊 Webhook・失敗・LLM・版記録なし、4時。最短 3 文字。
      seedRun("run-delta", "2025-06-04T04:00:00.000Z", {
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

describe("run history search expansion 7", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      extendedCategory: "webhook-failed-llm-unversioned",
      excludeExtendedCategory: "direct-success-demo-versioned",
      createdHour: "4",
      excludeCreatedHour: "1",
      minShortestLength: "3",
      maxShortestLength: "5",
      order: "extended-category",
    });
    assert.equal(
      params.get("extendedCategory"),
      "webhook-failed-llm-unversioned",
    );
    assert.equal(
      params.get("excludeExtendedCategory"),
      "direct-success-demo-versioned",
    );
    assert.equal(params.get("createdHour"), "4");
    assert.equal(params.get("excludeCreatedHour"), "1");
    assert.equal(params.get("minShortestLength"), "3");
    assert.equal(params.get("maxShortestLength"), "5");
    assert.equal(params.get("sort"), "extended-category");
    assert.equal(
      runHistoryParams({
        ...emptyRunHistoryFilters,
        order: "created-hour-asc",
      }).get("sort"),
      "created-hour-asc",
    );
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        extendedCategory: "webhook-failed-llm-unversioned",
        createdHour: "4",
        minShortestLength: "3",
        order: "shortest-length-asc",
      }),
      4,
    );
    for (const filters of [
      {
        extendedCategory: "webhook-failed-llm-unversioned",
        mode: "demo",
      },
      {
        extendedCategory: "webhook-failed-llm-unversioned",
        detailCategory: "direct-failed-llm",
      },
      {
        extendedCategory: "webhook-failed-llm-unversioned",
        hasRecipeVersion: "true",
      },
      {
        extendedCategory: "webhook-failed-llm-unversioned",
        recipeVersion: "2",
      },
      {
        detailCategory: "webhook-failed-llm",
        hasRecipeVersion: "false",
        excludeExtendedCategory: "webhook-failed-llm-unversioned",
      },
      { createdHour: "4", excludeCreatedHour: "4" },
      { minActorNameLength: "2", minShortestLength: "3", maxActorNameLength: "2" },
      { minShortestLength: "2", actorKind: "unknown" },
    ])
      assert.equal(
        runHistoryFilterError({ ...emptyRunHistoryFilters, ...filters }),
        "overlap",
        JSON.stringify(filters),
      );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minShortestLength: "6",
        maxShortestLength: "5",
      }),
      "shortestLength",
    );
  });

  it("拡張区分・実行時とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?extendedCategory=direct-success-llm-unversioned"))
          .body,
      ),
      ["run-beta"],
    );
    assert.deepEqual(
      idsOf(
        (
          await api(
            "/api/runs?excludeExtendedCategory=direct-success-demo-versioned",
          )
        ).body,
      ),
      ["run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdHour=3")).body), [
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedHour=3")).body),
      ["run-beta", "run-delta", "run-alpha"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdHour=3");
    assert.equal(stats.body.totals.total, 1);
    const exported = await api(
      "/api/runs/export?format=json&extendedCategory=schedule-failed-demo-versioned",
    );
    assert.equal(exported.body.total, 1);
  });

  it("最短項目の文字数範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minShortestLength=3&maxShortestLength=3")).body,
      ),
      ["run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxShortestLength=0")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minShortestLength=5")).body),
      ["run-alpha"],
    );
  });

  it("拡張区分・実行時・最短項目で並べ替える", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=extended-category")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=extended-category-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-hour-asc")).body),
      ["run-alpha", "run-beta", "run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-hour-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=shortest-length-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=shortest-length-desc")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
  });

  it("拡張区分・実行時の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.equal(filtered.body.counts.extendedCategories.length, 24);
    assert.deepEqual(
      filtered.body.counts.extendedCategories.filter(
        (entry) => entry.count > 0,
      ),
      [
        { extendedCategory: "direct-success-demo-versioned", count: 1 },
        { extendedCategory: "direct-success-llm-unversioned", count: 1 },
        { extendedCategory: "webhook-failed-llm-unversioned", count: 1 },
        { extendedCategory: "schedule-failed-demo-versioned", count: 1 },
      ],
    );
    assert.deepEqual(filtered.body.counts.hours, [
      { hour: 1, count: 1 },
      { hour: 2, count: 1 },
      { hour: 3, count: 1 },
      { hour: 4, count: 1 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?extendedCategory=nope",
      "/api/runs?createdHour=24",
      "/api/runs?createdHour=-1",
      "/api/runs?minShortestLength=6&maxShortestLength=5",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&excludeExtendedCategory=webhook-failed-llm-unversioned",
      "/api/runs?createdHour=4&excludeCreatedHour=4",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&source=direct",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&detailCategory=direct-failed-llm",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&excludeDetailCategory=webhook-failed-llm",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&hasRecipeVersion=true",
      "/api/runs?extendedCategory=webhook-failed-llm-unversioned&recipeVersion=2",
      "/api/runs?detailCategory=webhook-failed-llm&hasRecipeVersion=false&excludeExtendedCategory=webhook-failed-llm-unversioned",
      "/api/runs?minShortestLength=3&maxActorNameLength=2",
      "/api/runs?minShortestLength=9&maxTotalLength=20",
      "/api/runs?minShortestLength=2&actorKind=unknown",
      "/api/runs?sort=saved-hour-asc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の拡張区分で絞り込み/);
    assert.match(app, /実行履歴の除外拡張区分で絞り込み/);
    assert.match(app, /実行履歴の実行時で絞り込み/);
    assert.match(app, /実行履歴の除外実行時で絞り込み/);
    assert.match(app, /実行履歴の最小最短項目文字数/);
    assert.match(app, /created-hour-asc/);
    assert.match(i18n, /Filter run history by extended state/);
    assert.match(i18n, /Filter run history by run hour/);
  });
});
