// 📜 実行履歴の検索拡充のテスト
// 使用モジュール・ステップ数での絞り込み、所要時間・ステップ数順、
// 選択肢の件数集計と全件数が、既存条件と併せて効くことを固定する。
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
const PORT = 3271;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search-data-"));
let child;

function seedRun(id, createdAt, steps, extra = {}) {
  return {
    id,
    recipeId: extra.recipeId || "search-flow",
    message: `${id} message`,
    createdAt,
    status: extra.status || "success",
    ...(extra.error ? { error: extra.error } : {}),
    ...(extra.errorCode ? { errorCode: extra.errorCode } : {}),
    ...(extra.source ? { source: extra.source } : {}),
    ...(extra.actor ? { actor: extra.actor } : {}),
    result: {
      output: { markdown: `${id} output` },
      steps: steps.map(([moduleId, durationMs]) => ({ moduleId, durationMs })),
      mode: extra.mode || "demo",
    },
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      seedRun("run-short", "2026-01-01T00:00:00.000Z", [
        ["input.message", 10],
        ["output.markdown", 20],
      ]),
      seedRun(
        "run-long",
        "2026-01-02T00:00:00.000Z",
        [
          ["input.message", 100],
          ["knowledge.fetch", 300],
          ["ai.respond", 100],
          ["output.markdown", 0],
        ],
        { mode: "llm", actor: { kind: "member", id: "member-1", name: "A" } },
      ),
      seedRun(
        "run-timeout",
        "2026-01-03T00:00:00.000Z",
        [
          ["input.message", 50],
          ["knowledge.fetch", 50],
          ["knowledge.fetch", 50],
        ],
        {
          status: "failed",
          error: "timed out",
          errorCode: "TIMEOUT",
          source: "schedule",
          recipeId: "other-flow",
        },
      ),
      seedRun("run-empty", "2026-01-04T00:00:00.000Z", []),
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

describe("run history search expansion", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      moduleId: "knowledge.fetch",
      minSteps: "2",
      maxSteps: "4",
      order: "duration-desc",
    });
    assert.equal(params.get("moduleId"), "knowledge.fetch");
    assert.equal(params.get("minSteps"), "2");
    assert.equal(params.get("maxSteps"), "4");
    assert.equal(params.get("sort"), "duration-desc");
    assert.equal(params.get("order"), null);
    // 📌 従来の新旧は order のまま送り、既定は送らない。
    assert.equal(
      runHistoryParams({ ...emptyRunHistoryFilters, order: "oldest" }).get(
        "order",
      ),
      "oldest",
    );
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        moduleId: "ai.respond",
        minSteps: "1",
        order: "steps-asc",
      }),
      3,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minSteps: "5",
        maxSteps: "2",
      }),
      "steps",
    );
  });

  it("使用モジュール・ステップ数で絞り込み、キーワードでもモジュールを探せる", async () => {
    const byModule = await api("/api/runs?moduleId=knowledge.fetch");
    assert.equal(byModule.status, 200);
    assert.deepEqual(idsOf(byModule.body), ["run-timeout", "run-long"]);
    assert.equal(byModule.body.total, 2);
    assert.equal(byModule.body.totalAll, 4);

    const bySteps = await api("/api/runs?minSteps=2&maxSteps=3");
    assert.deepEqual(idsOf(bySteps.body), ["run-timeout", "run-short"]);

    const byKeyword = await api("/api/runs?q=ai.respond");
    assert.deepEqual(idsOf(byKeyword.body), ["run-long"]);

    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?moduleId=knowledge.fetch");
    assert.equal(stats.body.totals.total, 2);
    const exported = await api(
      "/api/runs/export?format=json&moduleId=knowledge.fetch",
    );
    assert.equal(exported.body.total, 2);
  });

  it("所要時間・ステップ数で並べ替え、同点は新しい順にする", async () => {
    const durationDesc = await api("/api/runs?sort=duration-desc");
    assert.deepEqual(idsOf(durationDesc.body), [
      "run-long",
      "run-timeout",
      "run-short",
      "run-empty",
    ]);
    const durationAsc = await api("/api/runs?sort=duration-asc");
    assert.deepEqual(idsOf(durationAsc.body), [
      "run-empty",
      "run-short",
      "run-timeout",
      "run-long",
    ]);
    const stepsDesc = await api("/api/runs?sort=steps-desc");
    assert.deepEqual(idsOf(stepsDesc.body), [
      "run-long",
      "run-timeout",
      "run-short",
      "run-empty",
    ]);
    const stepsAsc = await api("/api/runs?sort=steps-asc");
    assert.deepEqual(idsOf(stepsAsc.body), [
      "run-empty",
      "run-short",
      "run-timeout",
      "run-long",
    ]);
    // 📌 sort 指定時は従来の order より優先する。
    const both = await api("/api/runs?order=oldest&sort=duration-desc");
    assert.equal(idsOf(both.body)[0], "run-long");
  });

  it("選択肢の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 4);
    const counts = filtered.body.counts;
    assert.deepEqual(counts.statuses, [
      { status: "success", count: 3 },
      { status: "failed", count: 1 },
    ]);
    assert.deepEqual(counts.modes, [
      { mode: "demo", count: 3 },
      { mode: "llm", count: 1 },
    ]);
    assert.deepEqual(counts.sources, [
      { source: "direct", count: 3 },
      { source: "webhook", count: 0 },
      { source: "schedule", count: 1 },
    ]);
    assert.equal(
      counts.actorKinds.find((entry) => entry.kind === "member").count,
      1,
    );
    assert.equal(
      counts.actorKinds.find((entry) => entry.kind === "unknown").count,
      2,
    );
    assert.deepEqual(counts.errorCodes, [
      { errorCode: "TIMEOUT", count: 1 },
      { errorCode: "CONCURRENCY_LIMIT", count: 0 },
    ]);
    assert.deepEqual(counts.recipes, [
      { recipeId: "search-flow", count: 3 },
      { recipeId: "other-flow", count: 1 },
    ]);
    // 🧩 同じモジュールの複数ステップは 1 件として数える。
    assert.deepEqual(counts.modules, [
      { moduleId: "input.message", count: 3 },
      { moduleId: "knowledge.fetch", count: 2 },
      { moduleId: "output.markdown", count: 2 },
      { moduleId: "ai.respond", count: 1 },
    ]);
  });

  it("不正な新条件は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?moduleId=Bad%20Module",
      "/api/runs?minSteps=5&maxSteps=2",
      "/api/runs?minSteps=-1",
      "/api/runs?sort=name-asc",
      "/api/runs?unknown=1",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の使用モジュールで絞り込み/);
    assert.match(app, /実行履歴のステップ数の下限/);
    assert.match(app, /実行履歴のステップ数の上限/);
    assert.match(app, /ステップ数の下限は上限以下にしてください/);
    assert.match(app, /runHistoryTotalAll/);
    assert.match(app, /runHistoryCounts/);
    assert.match(i18n, /Filter run history by module used/);
    assert.match(i18n, /Minimum steps in run history/);
  });
});
