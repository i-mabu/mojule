// 📜 実行履歴の検索拡充4のテスト
// 複合区分・実行月とその除外、出力・エラー文字数の範囲、
// 複合区分・出力長・エラー長・ID順の並び替え、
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
const PORT = 3299;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search4-data-"));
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
      seedRun("run-alpha", "2025-01-01T00:00:00.000Z", {
        message: "hi",
        output: "aa",
        modules: ["input.message", "input.message", "ai.respond"],
        actor: { kind: "member", id: "member-1", name: "Alice", role: "owner" },
      }),
      seedRun("run-beta", "2026-01-02T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "weekly summary report",
        mode: "llm",
        output: "bbbbbbbb",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      seedRun("run-gamma", "2026-02-03T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "monthly report",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        output: "cccc",
        source: "schedule",
        modules: ["input.message", "ai.respond", "output.markdown"],
      }),
      seedRun("run-delta", "2025-06-04T00:00:00.000Z", {
        recipeId: "gamma-flow",
        message: "x",
        status: "failed",
        error: "limited",
        errorCode: "CONCURRENCY_LIMIT",
        mode: "llm",
        output: "d",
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

describe("run history search expansion 4", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      resultKind: "failed-llm",
      excludeResultKind: "success-demo",
      createdMonth: "2",
      excludeCreatedMonth: "1",
      minOutputLength: "2",
      maxOutputLength: "8",
      minErrorLength: "1",
      maxErrorLength: "9",
      order: "output-length-desc",
    });
    assert.equal(params.get("resultKind"), "failed-llm");
    assert.equal(params.get("excludeResultKind"), "success-demo");
    assert.equal(params.get("createdMonth"), "2");
    assert.equal(params.get("excludeCreatedMonth"), "1");
    assert.equal(params.get("minOutputLength"), "2");
    assert.equal(params.get("maxOutputLength"), "8");
    assert.equal(params.get("minErrorLength"), "1");
    assert.equal(params.get("maxErrorLength"), "9");
    assert.equal(params.get("sort"), "output-length-desc");
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        resultKind: "failed-llm",
        createdMonth: "2",
        minOutputLength: "2",
        order: "id-asc",
      }),
      4,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        resultKind: "failed-llm",
        status: "success",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        createdMonth: "2",
        excludeCreatedMonth: "2",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minOutputLength: "10",
        maxOutputLength: "2",
      }),
      "outputLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        hasError: "false",
        minErrorLength: "1",
      }),
      "overlap",
    );
  });

  it("複合区分・実行月とその除外で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?resultKind=failed-llm")).body),
      ["run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeResultKind=success-demo")).body),
      ["run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdMonth=1")).body), [
      "run-beta",
      "run-alpha",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedMonth=1")).body),
      ["run-gamma", "run-delta"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?createdMonth=1");
    assert.equal(stats.body.totals.total, 2);
    const exported = await api(
      "/api/runs/export?format=json&resultKind=success-llm",
    );
    assert.equal(exported.body.total, 1);
  });

  it("出力・エラー文字数の範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minOutputLength=2&maxOutputLength=4")).body,
      ),
      ["run-gamma", "run-alpha"],
    );
    // ⚠️ エラーが無い実行は 0 文字として数える。
    assert.deepEqual(
      idsOf((await api("/api/runs?minErrorLength=0&maxErrorLength=0")).body),
      ["run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?minErrorLength=8")).body),
      ["run-gamma"],
    );
  });

  it("複合区分・出力長・エラー長・IDで並べ替える", async () => {
    assert.deepEqual(idsOf((await api("/api/runs?sort=result-kind")).body), [
      "run-alpha",
      "run-beta",
      "run-gamma",
      "run-delta",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=result-kind-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=output-length-asc")).body),
      ["run-delta", "run-alpha", "run-gamma", "run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=output-length-desc")).body),
      ["run-beta", "run-gamma", "run-alpha", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=error-length-asc")).body),
      ["run-beta", "run-alpha", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=error-length-desc")).body),
      ["run-gamma", "run-delta", "run-beta", "run-alpha"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?sort=id-asc")).body), [
      "run-alpha",
      "run-beta",
      "run-delta",
      "run-gamma",
    ]);
    assert.deepEqual(idsOf((await api("/api/runs?sort=id-desc")).body), [
      "run-gamma",
      "run-delta",
      "run-beta",
      "run-alpha",
    ]);
  });

  it("複合区分・実行月の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.deepEqual(filtered.body.counts.resultKinds, [
      { resultKind: "success-demo", count: 1 },
      { resultKind: "success-llm", count: 1 },
      { resultKind: "failed-demo", count: 1 },
      { resultKind: "failed-llm", count: 1 },
    ]);
    assert.deepEqual(filtered.body.counts.months, [
      { month: 1, count: 2 },
      { month: 2, count: 1 },
      { month: 6, count: 1 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?resultKind=nope",
      "/api/runs?createdMonth=13",
      "/api/runs?minOutputLength=10&maxOutputLength=2",
      "/api/runs?minErrorLength=10&maxErrorLength=2",
      "/api/runs?resultKind=failed-llm&excludeResultKind=failed-llm",
      "/api/runs?createdMonth=2&excludeCreatedMonth=2",
      "/api/runs?resultKind=failed-llm&status=success",
      "/api/runs?resultKind=failed-llm&excludeMode=llm",
      "/api/runs?hasError=false&minErrorLength=1",
      "/api/runs?hasError=true&maxErrorLength=0",
      "/api/runs?sort=progress-desc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の複合区分で絞り込み/);
    assert.match(app, /実行履歴の除外複合区分で絞り込み/);
    assert.match(app, /実行履歴の実行月で絞り込み/);
    assert.match(app, /実行履歴の出力文字数下限/);
    assert.match(app, /実行履歴のエラー文字数下限/);
    assert.match(i18n, /Filter run history by combined state/);
    assert.match(i18n, /Filter run history by run month/);
  });
});
