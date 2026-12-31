// 📜 実行履歴の検索拡充6のテスト
// 詳細区分（起動経路×成否×モード）・実行日とその除外、
// ID・レシピID・実行者名の合計／最長項目の文字数範囲、
// 詳細区分・実行日・合計／最長項目順の並び替え、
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
const PORT = 3319;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search6-data-"));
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
      // 📊 通常・成功・デモ、1日。合計 24 文字、最長 10 文字。
      seedRun("run-alpha", "2025-01-01T00:00:00.000Z", {
        actor: { kind: "member", id: "member-1", name: "Alice", role: "owner" },
      }),
      // 📊 通常・成功・LLM、2日。合計 20 文字、最長 9 文字。
      seedRun("run-beta", "2026-01-02T00:00:00.000Z", {
        recipeId: "beta-flow",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      // 📊 定期実行・失敗・デモ、3日。実行者名なしで合計 18 文字、最長 9 文字。
      seedRun("run-gamma", "2026-02-03T00:00:00.000Z", {
        recipeId: "beta-flow",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
      }),
      // 📊 Webhook・失敗・LLM、4日。合計 22 文字、最長 10 文字。
      seedRun("run-delta", "2025-06-04T00:00:00.000Z", {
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

describe("run history search expansion 6", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      detailCategory: "webhook-failed-llm",
      excludeDetailCategory: "direct-success-demo",
      createdDay: "4",
      excludeCreatedDay: "1",
      minTotalLength: "20",
      maxTotalLength: "24",
      minLongestLength: "9",
      maxLongestLength: "10",
      order: "detail-category",
    });
    assert.equal(params.get("detailCategory"), "webhook-failed-llm");
    assert.equal(params.get("excludeDetailCategory"), "direct-success-demo");
    assert.equal(params.get("createdDay"), "4");
    assert.equal(params.get("excludeCreatedDay"), "1");
    assert.equal(params.get("minTotalLength"), "20");
    assert.equal(params.get("maxTotalLength"), "24");
    assert.equal(params.get("minLongestLength"), "9");
    assert.equal(params.get("maxLongestLength"), "10");
    assert.equal(params.get("sort"), "detail-category");
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        detailCategory: "webhook-failed-llm",
        createdDay: "4",
        minTotalLength: "20",
        order: "total-length-asc",
      }),
      4,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        detailCategory: "webhook-failed-llm",
        mode: "demo",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        detailCategory: "webhook-failed-llm",
        originKind: "direct-failed",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        detailCategory: "webhook-failed-llm",
        excludeResultKind: "failed-llm",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        createdDay: "4",
        excludeCreatedDay: "4",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        createdDay: "31",
        createdYearMonth: "2026-02",
      }),
      "createdDay",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minTotalLength: "25",
        maxTotalLength: "20",
      }),
      "totalLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minLongestLength: "11",
        maxLongestLength: "10",
      }),
      "longestLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minIdLength: "10",
        maxTotalLength: "5",
      }),
      "overlap",
    );
  });

  it("詳細区分・実行日とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?detailCategory=direct-success-llm")).body),
      ["run-beta"],
    );
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?excludeDetailCategory=direct-success-demo"))
          .body,
      ),
      ["run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdDay=3")).body), [
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedDay=3")).body),
      ["run-beta", "run-delta", "run-alpha"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdDay=3");
    assert.equal(stats.body.totals.total, 1);
    const exported = await api(
      "/api/runs/export?format=json&detailCategory=schedule-failed-demo",
    );
    assert.equal(exported.body.total, 1);
  });

  it("合計・最長項目の文字数範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minTotalLength=20&maxTotalLength=22")).body,
      ),
      ["run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxTotalLength=18")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minLongestLength=10&maxLongestLength=10"))
          .body,
      ),
      ["run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?maxLongestLength=9")).body),
      ["run-gamma", "run-beta"],
    );
  });

  it("詳細区分・実行日・合計／最長項目で並べ替える", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=detail-category")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=detail-category-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-day-asc")).body),
      ["run-alpha", "run-beta", "run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-day-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=total-length-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=total-length-desc")).body),
      ["run-alpha", "run-delta", "run-beta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=longest-length-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=longest-length-desc")).body),
      ["run-delta", "run-alpha", "run-gamma", "run-beta"],
    );
  });

  it("詳細区分・実行日の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.deepEqual(filtered.body.counts.detailCategories, [
      { detailCategory: "direct-success-demo", count: 1 },
      { detailCategory: "direct-success-llm", count: 1 },
      { detailCategory: "direct-failed-demo", count: 0 },
      { detailCategory: "direct-failed-llm", count: 0 },
      { detailCategory: "webhook-success-demo", count: 0 },
      { detailCategory: "webhook-success-llm", count: 0 },
      { detailCategory: "webhook-failed-demo", count: 0 },
      { detailCategory: "webhook-failed-llm", count: 1 },
      { detailCategory: "schedule-success-demo", count: 0 },
      { detailCategory: "schedule-success-llm", count: 0 },
      { detailCategory: "schedule-failed-demo", count: 1 },
      { detailCategory: "schedule-failed-llm", count: 0 },
    ]);
    assert.deepEqual(filtered.body.counts.days, [
      { day: 1, count: 1 },
      { day: 2, count: 1 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?detailCategory=nope",
      "/api/runs?createdDay=0",
      "/api/runs?createdDay=32",
      "/api/runs?minTotalLength=25&maxTotalLength=20",
      "/api/runs?minLongestLength=11&maxLongestLength=10",
      "/api/runs?detailCategory=webhook-failed-llm&excludeDetailCategory=webhook-failed-llm",
      "/api/runs?createdDay=4&excludeCreatedDay=4",
      "/api/runs?detailCategory=webhook-failed-llm&source=direct",
      "/api/runs?detailCategory=webhook-failed-llm&excludeStatus=failed",
      "/api/runs?detailCategory=webhook-failed-llm&mode=demo",
      "/api/runs?detailCategory=webhook-failed-llm&originKind=direct-failed",
      "/api/runs?detailCategory=webhook-failed-llm&excludeResultKind=failed-llm",
      "/api/runs?createdDay=31&createdYearMonth=2026-02",
      "/api/runs?createdDay=30&createdMonth=2&createdYear=2025",
      "/api/runs?minIdLength=10&maxTotalLength=5",
      "/api/runs?minTotalLength=31&maxLongestLength=10",
      "/api/runs?sort=progress-desc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の詳細区分で絞り込み/);
    assert.match(app, /実行履歴の除外詳細区分で絞り込み/);
    assert.match(app, /実行履歴の実行日で絞り込み/);
    assert.match(app, /実行履歴の除外実行日で絞り込み/);
    assert.match(app, /実行履歴の最小合計文字数/);
    assert.match(app, /実行履歴の最小最長項目文字数/);
    assert.match(i18n, /Filter run history by detailed state/);
    assert.match(i18n, /Filter run history by run day/);
  });
});
