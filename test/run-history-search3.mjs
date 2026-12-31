// 📜 実行履歴の検索拡充3のテスト
// 除外レシピ・除外エラー種別・除外モジュール、ロール・実行年と
// その除外、入力文字数・使用モジュール種類数の範囲、
// 失敗／成功優先・入力長・モジュール種類数順の並び替え、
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
const PORT = 3286;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search3-data-"));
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
        modules: ["input.message", "input.message", "ai.respond"],
        actor: { kind: "member", id: "member-1", name: "Alice", role: "owner" },
      }),
      seedRun("run-beta", "2026-01-02T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "weekly summary report",
        mode: "llm",
        actor: { kind: "member", id: "member-2", name: "Bob", role: "editor" },
      }),
      seedRun("run-gamma", "2026-01-03T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "monthly report",
        status: "failed",
        error: "timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
        modules: ["input.message", "ai.respond", "output.markdown"],
      }),
      seedRun("run-delta", "2025-06-04T00:00:00.000Z", {
        recipeId: "gamma-flow",
        message: "x",
        status: "failed",
        error: "limited",
        errorCode: "CONCURRENCY_LIMIT",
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

describe("run history search expansion 3", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      excludeRecipeId: "beta-flow",
      excludeErrorCode: "TIMEOUT",
      role: "editor",
      excludeRole: "owner",
      createdYear: "2026",
      excludeCreatedYear: "2025",
      minMessageLength: "2",
      maxMessageLength: "20",
      excludeModuleId: "ai.respond",
      minModules: "1",
      maxModules: "2",
      order: "failed-first",
    });
    assert.equal(params.get("excludeRecipeId"), "beta-flow");
    assert.equal(params.get("excludeErrorCode"), "TIMEOUT");
    assert.equal(params.get("role"), "editor");
    assert.equal(params.get("excludeRole"), "owner");
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("minMessageLength"), "2");
    assert.equal(params.get("maxMessageLength"), "20");
    assert.equal(params.get("excludeModuleId"), "ai.respond");
    assert.equal(params.get("minModules"), "1");
    assert.equal(params.get("maxModules"), "2");
    assert.equal(params.get("sort"), "failed-first");
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        excludeRecipeId: "beta-flow",
        role: "editor",
        createdYear: "2026",
        order: "modules-desc",
      }),
      4,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        recipeId: "beta-flow",
        excludeRecipeId: "beta-flow",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minMessageLength: "10",
        maxMessageLength: "2",
      }),
      "messageLength",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        minModules: "3",
        maxModules: "1",
      }),
      "modules",
    );
  });

  it("除外レシピ・除外エラー種別・除外モジュールで絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeRecipeId=beta-flow")).body),
      ["run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeErrorCode=TIMEOUT")).body),
      ["run-beta", "run-delta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeModuleId=ai.respond")).body),
      ["run-beta", "run-delta"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?excludeRecipeId=beta-flow");
    assert.equal(stats.body.totals.total, 2);
    const exported = await api(
      "/api/runs/export?format=json&excludeModuleId=ai.respond",
    );
    assert.equal(exported.body.total, 2);
  });

  it("ロール・実行年とその除外で絞り込む", async () => {
    assert.deepEqual(idsOf((await api("/api/runs?role=editor")).body), [
      "run-beta",
      "run-delta",
    ]);
    // 📌 ロールの記録が無い実行は除外ロールでは残る。
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeRole=editor")).body),
      ["run-gamma", "run-alpha"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?createdYear=2026")).body), [
      "run-gamma",
      "run-beta",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeCreatedYear=2026")).body),
      ["run-delta", "run-alpha"],
    );
  });

  it("入力文字数・使用モジュール種類数の範囲で絞り込む", async () => {
    assert.deepEqual(
      idsOf(
        (await api("/api/runs?minMessageLength=2&maxMessageLength=14")).body,
      ),
      ["run-gamma", "run-alpha"],
    );
    // 🧩 同じモジュールの複数ステップは種類数では 1 件。
    assert.deepEqual(
      idsOf((await api("/api/runs?minModules=2&maxModules=2")).body),
      ["run-alpha"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?maxModules=0")).body), [
      "run-delta",
    ]);
  });

  it("失敗／成功優先・入力長・モジュール種類数で並べ替える", async () => {
    assert.deepEqual(idsOf((await api("/api/runs?sort=failed-first")).body), [
      "run-gamma",
      "run-delta",
      "run-beta",
      "run-alpha",
    ]);
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=success-first")).body),
      ["run-beta", "run-alpha", "run-gamma", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=message-length-asc")).body),
      ["run-delta", "run-alpha", "run-gamma", "run-beta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=message-length-desc")).body),
      ["run-beta", "run-gamma", "run-alpha", "run-delta"],
    );
    assert.deepEqual(idsOf((await api("/api/runs?sort=modules-asc")).body), [
      "run-delta",
      "run-beta",
      "run-alpha",
      "run-gamma",
    ]);
    assert.deepEqual(idsOf((await api("/api/runs?sort=modules-desc")).body), [
      "run-gamma",
      "run-alpha",
      "run-beta",
      "run-delta",
    ]);
  });

  it("ロール・実行年の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 2);
    assert.equal(filtered.body.totalAll, 4);
    assert.deepEqual(filtered.body.counts.roles, [
      { role: "editor", count: 2 },
      { role: "owner", count: 1 },
    ]);
    assert.deepEqual(filtered.body.counts.years, [
      { year: 2026, count: 2 },
      { year: 2025, count: 2 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?excludeErrorCode=NOPE",
      "/api/runs?createdYear=1800",
      "/api/runs?minMessageLength=10&maxMessageLength=2",
      "/api/runs?minModules=3&maxModules=1",
      "/api/runs?recipeId=beta-flow&excludeRecipeId=beta-flow",
      "/api/runs?errorCode=TIMEOUT&excludeErrorCode=TIMEOUT",
      "/api/runs?moduleId=ai.respond&excludeModuleId=ai.respond",
      "/api/runs?role=editor&excludeRole=editor",
      "/api/runs?createdYear=2026&excludeCreatedYear=2026",
      "/api/runs?hasError=false&excludeErrorCode=TIMEOUT",
      "/api/runs?sort=progress-desc",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の除外レシピで絞り込み/);
    assert.match(app, /実行履歴の除外エラー種別で絞り込み/);
    assert.match(app, /実行履歴のロールで絞り込み/);
    assert.match(app, /実行履歴の実行年で絞り込み/);
    assert.match(app, /実行履歴の除外モジュールで絞り込み/);
    assert.match(i18n, /Filter run history by excluded recipe/);
    assert.match(i18n, /Filter run history by run year/);
  });
});
