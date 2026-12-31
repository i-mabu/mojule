// 📜 実行履歴の検索拡充5のテスト
// 実行区分・実行年月・実行曜日とその除外、
// ID・レシピID・実行者名の文字数範囲、
// 実行区分・年月・曜日・文字数順の並び替え、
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
const PORT = 3305;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search5-data-"));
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
      // 🗓️ 2025-01-01 は水曜（UTC）。
      seedRun("run-alpha", "2025-01-01T00:00:00.000Z", {
        actor: { kind: "member", id: "member-1", name: "Alice", role: "owner" },
      }),
      // 🗓️ 2026-01-02 は金曜（UTC）。
      seedRun("run-beta", "2026-01-02T00:00:00.000Z", {
        recipeId: "beta-flow",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      // 🗓️ 2026-02-03 は火曜（UTC）。実行者名の記録は無い。
      seedRun("run-gamma", "2026-02-03T00:00:00.000Z", {
        recipeId: "beta-flow",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
      }),
      // 🗓️ 2025-06-04 は水曜（UTC）。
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

describe("run history search expansion 5", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      originKind: "webhook-failed",
      excludeOriginKind: "direct-success",
      createdYearMonth: "2026-02",
      excludeCreatedYearMonth: "2025-01",
      createdWeekday: "3",
      excludeCreatedWeekday: "5",
      minIdLength: "9",
      maxIdLength: "12",
      minRecipeIdLength: "10",
      maxRecipeIdLength: "12",
      minActorNameLength: "1",
      maxActorNameLength: "5",
      order: "origin-kind",
    });
    assert.equal(params.get("originKind"), "webhook-failed");
    assert.equal(params.get("excludeOriginKind"), "direct-success");
    assert.equal(params.get("createdYearMonth"), "2026-02");
    assert.equal(params.get("excludeCreatedYearMonth"), "2025-01");
    assert.equal(params.get("createdWeekday"), "3");
    assert.equal(params.get("excludeCreatedWeekday"), "5");
    assert.equal(params.get("minIdLength"), "9");
    assert.equal(params.get("maxIdLength"), "12");
    assert.equal(params.get("minRecipeIdLength"), "10");
    assert.equal(params.get("maxRecipeIdLength"), "12");
    assert.equal(params.get("minActorNameLength"), "1");
    assert.equal(params.get("maxActorNameLength"), "5");
    assert.equal(params.get("sort"), "origin-kind");
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        originKind: "webhook-failed",
        createdYearMonth: "2026-02",
        createdWeekday: "3",
        minIdLength: "9",
        order: "id-length-asc",
      }),
      5,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        originKind: "webhook-failed",
        source: "direct",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        createdYearMonth: "2026-02",
        createdMonth: "1",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        createdWeekday: "3",
        excludeCreatedWeekday: "3",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minIdLength: "10",
        maxIdLength: "2",
      }),
      "idLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minActorNameLength: "1",
        actorKind: "unknown",
      }),
      "overlap",
    );
  });

  it("実行区分・実行年月・実行曜日とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?originKind=direct-success")).body),
      ["run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeOriginKind=direct-success")).body),
      ["run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?createdYearMonth=2026-01")).body),
      ["run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedYearMonth=2026-01")).body),
      ["run-gamma", "run-delta", "run-alpha"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdWeekday=3")).body), [
      "run-delta",
      "run-alpha",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedWeekday=3")).body),
      ["run-gamma", "run-beta"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdWeekday=3");
    assert.equal(stats.body.totals.total, 2);
    const exported = await api(
      "/api/runs/export?format=json&originKind=schedule-failed",
    );
    assert.equal(exported.body.total, 1);
  });

  it("ID・レシピID・実行者名の文字数範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?minIdLength=9&maxIdLength=9")).body),
      ["run-gamma", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minRecipeIdLength=10")).body),
      ["run-delta", "run-alpha"],
    );
    // 👤 実行者名の記録が無い実行は 0 文字として数える。
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minActorNameLength=0&maxActorNameLength=0"))
          .body,
      ),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minActorNameLength=5")).body),
      ["run-alpha"],
    );
  });

  it("実行区分・年月・曜日・文字数で並べ替える", async () => {
    assert.deepEqual(idsOf((await api("/api/runs?sort=origin-kind")).body), [
      "run-beta",
      "run-alpha",
      "run-delta",
      "run-gamma",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=origin-kind-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-year-month-asc")).body),
      ["run-alpha", "run-delta", "run-beta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-year-month-desc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-weekday-asc")).body),
      ["run-gamma", "run-delta", "run-alpha", "run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=created-weekday-desc")).body),
      ["run-beta", "run-delta", "run-alpha", "run-gamma"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?sort=id-length-asc")).body), [
      "run-beta",
      "run-gamma",
      "run-delta",
      "run-alpha",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=id-length-desc")).body),
      ["run-gamma", "run-delta", "run-alpha", "run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=recipe-id-length-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=actor-name-length-asc")).body),
      ["run-gamma", "run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=actor-name-length-desc")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
  });

  it("実行区分・年月・曜日の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.deepEqual(filtered.body.counts.originKinds, [
      { originKind: "direct-success", count: 2 },
      { originKind: "direct-failed", count: 0 },
      { originKind: "webhook-success", count: 0 },
      { originKind: "webhook-failed", count: 1 },
      { originKind: "schedule-success", count: 0 },
      { originKind: "schedule-failed", count: 1 },
    ]);
    assert.deepEqual(filtered.body.counts.yearMonths, [
      { yearMonth: "2025-01", count: 1 },
      { yearMonth: "2025-06", count: 1 },
      { yearMonth: "2026-01", count: 1 },
      { yearMonth: "2026-02", count: 1 },
    ]);
    assert.deepEqual(filtered.body.counts.weekdays, [
      { weekday: 2, count: 1 },
      { weekday: 3, count: 2 },
      { weekday: 5, count: 1 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?originKind=nope",
      "/api/runs?createdYearMonth=2026-13",
      "/api/runs?createdWeekday=7",
      "/api/runs?minIdLength=10&maxIdLength=2",
      "/api/runs?minRecipeIdLength=10&maxRecipeIdLength=2",
      "/api/runs?minActorNameLength=10&maxActorNameLength=2",
      "/api/runs?originKind=webhook-failed&excludeOriginKind=webhook-failed",
      "/api/runs?createdYearMonth=2026-02&excludeCreatedYearMonth=2026-02",
      "/api/runs?createdWeekday=3&excludeCreatedWeekday=3",
      "/api/runs?originKind=webhook-failed&source=direct",
      "/api/runs?originKind=webhook-failed&excludeStatus=failed",
      "/api/runs?createdYearMonth=2026-02&createdYear=2025",
      "/api/runs?createdYearMonth=2026-02&createdMonth=1",
      "/api/runs?createdYearMonth=2026-02&excludeCreatedMonth=2",
      "/api/runs?minActorNameLength=1&actorKind=unknown",
      "/api/runs?sort=progress-desc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の実行区分で絞り込み/);
    assert.match(app, /実行履歴の除外実行区分で絞り込み/);
    assert.match(app, /実行履歴の実行年月で絞り込み/);
    assert.match(app, /実行履歴の実行曜日で絞り込み/);
    assert.match(app, /実行履歴のID文字数下限/);
    assert.match(app, /実行履歴の実行者名文字数下限/);
    assert.match(i18n, /Filter run history by origin state/);
    assert.match(i18n, /Filter run history by run year-month/);
    assert.match(i18n, /Filter run history by run weekday/);
  });
});
