// 📋 ジョブ一覧の検索拡充2のテスト
// 条件変換・画面接続と、API の除外条件・進捗段階・進捗率／
// 待ち時間範囲・開始期間・実行中／終了済み・キャンセル要求・
// 並び順・集計を固定する。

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
const source = read("client/src/job-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeJobListFilterCount,
  emptyJobListFilters,
  jobListFilterError,
  jobListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3283;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search2-data-"));
let child;

function seedJob({
  id,
  status,
  createdAt,
  startedAt,
  finishedAt,
  message,
  recipeId,
  recipeName,
  percent,
  stage,
  actor,
  error,
  cancelRequested,
}) {
  return {
    id,
    recipe: {
      id: recipeId,
      name: recipeName,
      description: "検索確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    },
    message,
    status,
    createdAt,
    startedAt,
    finishedAt,
    progress: { percent, stage, message: "終了" },
    ...(actor ? { actor } : {}),
    ...(error ? { error } : {}),
    ...(cancelRequested ? { cancelRequested } : {}),
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "jobs.json"),
    JSON.stringify([
      seedJob({
        id: "alpha-job",
        status: "completed",
        createdAt: "2026-01-01T00:00:00.000Z",
        startedAt: "2026-01-01T00:00:01.000Z",
        finishedAt: "2026-01-01T00:00:03.000Z",
        message: "weekly report",
        recipeId: "report-recipe",
        recipeName: "Alpha Report",
        percent: 100,
        stage: "completed",
        actor: { kind: "member", id: "user-1", name: "Alpha User" },
      }),
      seedJob({
        id: "beta-job",
        status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:05.000Z",
        finishedAt: "2026-01-03T00:00:15.000Z",
        message: "monthly summary",
        recipeId: "report-recipe",
        recipeName: "Alpha Report",
        percent: 40,
        stage: "recording",
        actor: { kind: "api_key", id: "key-1", name: "Beta Key" },
        error: { code: "TIMEOUT", message: "timed out" },
        cancelRequested: true,
      }),
      seedJob({
        id: "gamma-job",
        status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        startedAt: "2026-01-02T00:00:00.000Z",
        finishedAt: "2026-01-02T00:00:01.000Z",
        message: "daily note",
        recipeId: "gamma-recipe",
        recipeName: "Gamma Recipe",
        percent: 10,
        stage: "cancelled",
        error: { code: "CANCELLED", message: "cancelled by user" },
      }),
      seedJob({
        id: "delta-job",
        status: "completed",
        createdAt: "2026-01-04T00:00:00.000Z",
        startedAt: "2026-01-04T00:00:10.000Z",
        finishedAt: "2026-01-04T00:00:20.000Z",
        message: "aardvark memo",
        recipeId: "delta-recipe",
        recipeName: "Delta Recipe",
        percent: 80,
        stage: "completed",
        actor: { kind: "member", id: "user-2", name: "Delta User" },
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
      MOJULE_JOB_RETENTION_MAX: "0",
      MOJULE_JOB_RETENTION_DAYS: "0",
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
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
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
const ids = (body) => body.jobs.map((job) => job.id);

describe("job list search 2", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      excludeErrorCode: "TIMEOUT",
      excludeActorKind: "api_key",
      excludeRecipeId: "gamma-recipe",
      stage: "completed",
      excludeStage: "cancelled",
      minProgress: "50",
      maxProgress: "100",
      minWaitSeconds: "1",
      maxWaitSeconds: "10",
      lifecycle: "finished",
      cancelRequest: "not-requested",
      sort: "wait-desc",
      startedFrom: "2026-01-01",
      startedTo: "2026-01-31",
    });
    assert.equal(params.get("excludeErrorCode"), "TIMEOUT");
    assert.equal(params.get("excludeActorKind"), "api_key");
    assert.equal(params.get("excludeRecipeId"), "gamma-recipe");
    assert.equal(params.get("stage"), "completed");
    assert.equal(params.get("excludeStage"), "cancelled");
    assert.equal(params.get("minProgress"), "50");
    assert.equal(params.get("maxProgress"), "100");
    assert.equal(params.get("minWaitMs"), "1000");
    assert.equal(params.get("maxWaitMs"), "10000");
    assert.equal(params.get("lifecycle"), "finished");
    assert.equal(params.get("cancelRequested"), "false");
    assert.equal(params.get("sort"), "wait-desc");
    assert.ok(params.get("startedFrom"));
    assert.ok(params.get("startedTo"));
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        excludeErrorCode: "TIMEOUT",
        stage: "completed",
        minProgress: "1",
        maxProgress: "99",
        lifecycle: "finished",
        startedFrom: "2026-01-01",
      }),
      5,
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        stage: "completed",
        excludeStage: "completed",
      }),
      "overlap",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        minProgress: "90",
        maxProgress: "10",
      }),
      "progress",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        minWaitSeconds: "9",
        maxWaitSeconds: "1",
      }),
      "wait",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        lifecycle: "active",
        status: "completed",
      }),
      "lifecycle",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        startedFrom: "2026-02-01",
        startedTo: "2026-01-01",
      }),
      "started-period",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの除外エラー種別で絞り込み",
      "ジョブの除外実行者で絞り込み",
      "ジョブの除外レシピで絞り込み",
      "ジョブの進捗段階で絞り込み",
      "ジョブの除外進捗段階で絞り込み",
      "ジョブの最小進捗率",
      "ジョブの最大進捗率",
      "ジョブの最小待ち時間（秒）",
      "ジョブの最大待ち時間（秒）",
      "ジョブの実行中・終了済みで絞り込み",
      "ジョブのキャンセル要求で絞り込み",
      "ジョブ開始開始日",
      "ジョブ開始終了日",
      "条件と除外条件は違うものにしてください。",
      "最小進捗率は最大進捗率以下にしてください。",
      "最小待ち時間は最大待ち時間以下にしてください。",
      "実行中・終了済みと状態の条件が矛盾しています。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("除外条件・進捗段階・進捗率と待ち時間の範囲で絞り込む", async () => {
    const excluded = await api(
      "/api/jobs?excludeErrorCode=TIMEOUT&excludeActorKind=unknown&excludeRecipeId=gamma-recipe",
    );
    assert.deepEqual(ids(excluded.body), ["delta-job", "alpha-job"]);
    const stage = await api("/api/jobs?stage=completed");
    assert.deepEqual(ids(stage.body), ["delta-job", "alpha-job"]);
    const excludeStage = await api("/api/jobs?excludeStage=completed");
    assert.deepEqual(ids(excludeStage.body), ["beta-job", "gamma-job"]);
    const progress = await api("/api/jobs?minProgress=50&maxProgress=90");
    assert.deepEqual(ids(progress.body), ["delta-job"]);
    const wait = await api("/api/jobs?minWaitMs=1000&maxWaitMs=5000");
    assert.deepEqual(ids(wait.body), ["beta-job", "alpha-job"]);
    // 📌 集計は絞り込み前の全件から数える。
    assert.deepEqual(wait.body.stages, [
      { stage: "queued", count: 0 },
      { stage: "running", count: 0 },
      { stage: "recording", count: 1 },
      { stage: "completed", count: 2 },
      { stage: "failed", count: 0 },
      { stage: "cancelled", count: 1 },
    ]);
    assert.deepEqual(wait.body.lifecycles, [
      { lifecycle: "active", count: 0 },
      { lifecycle: "finished", count: 4 },
    ]);
    assert.deepEqual(wait.body.cancelRequests, [
      { cancelRequested: true, count: 1 },
      { cancelRequested: false, count: 3 },
    ]);
    assert.equal(wait.body.totalAll, 4);
  });

  it("開始期間・実行中／終了済み・キャンセル要求で絞り込む", async () => {
    const started = await api(
      "/api/jobs?startedFrom=2026-01-02T00:00:00.000Z&startedTo=2026-01-03T23:59:59.000Z",
    );
    assert.deepEqual(ids(started.body), ["beta-job", "gamma-job"]);
    const finished = await api("/api/jobs?lifecycle=finished");
    assert.equal(finished.body.total, 4);
    const active = await api("/api/jobs?lifecycle=active");
    assert.deepEqual(ids(active.body), []);
    const requested = await api("/api/jobs?cancelRequested=true");
    assert.deepEqual(ids(requested.body), ["beta-job"]);
    const notRequested = await api("/api/jobs?cancelRequested=false");
    assert.deepEqual(ids(notRequested.body), [
      "delta-job",
      "gamma-job",
      "alpha-job",
    ]);
  });

  it("開始・待ち時間・入力・進捗段階順に並べ替え、不正な条件は 400", async () => {
    const startedDesc = await api("/api/jobs?sort=started-desc");
    assert.deepEqual(ids(startedDesc.body), [
      "delta-job",
      "beta-job",
      "gamma-job",
      "alpha-job",
    ]);
    const startedAsc = await api("/api/jobs?sort=started-asc");
    assert.deepEqual(ids(startedAsc.body), [
      "alpha-job",
      "gamma-job",
      "beta-job",
      "delta-job",
    ]);
    const waitDesc = await api("/api/jobs?sort=wait-desc");
    assert.deepEqual(ids(waitDesc.body), [
      "delta-job",
      "beta-job",
      "alpha-job",
      "gamma-job",
    ]);
    const waitAsc = await api("/api/jobs?sort=wait-asc");
    assert.deepEqual(ids(waitAsc.body), [
      "gamma-job",
      "alpha-job",
      "beta-job",
      "delta-job",
    ]);
    const messageAsc = await api("/api/jobs?sort=message-asc");
    assert.deepEqual(ids(messageAsc.body), [
      "delta-job",
      "gamma-job",
      "beta-job",
      "alpha-job",
    ]);
    const messageDesc = await api("/api/jobs?sort=message-desc");
    assert.deepEqual(ids(messageDesc.body), [
      "alpha-job",
      "beta-job",
      "gamma-job",
      "delta-job",
    ]);
    const stage = await api("/api/jobs?sort=stage");
    assert.deepEqual(ids(stage.body), [
      "beta-job",
      "delta-job",
      "alpha-job",
      "gamma-job",
    ]);

    for (const pathname of [
      "/api/jobs?errorCode=TIMEOUT&excludeErrorCode=TIMEOUT",
      "/api/jobs?actorKind=member&excludeActorKind=member",
      "/api/jobs?recipeId=report-recipe&excludeRecipeId=report-recipe",
      "/api/jobs?stage=completed&excludeStage=completed",
      "/api/jobs?minProgress=90&maxProgress=10",
      "/api/jobs?minWaitMs=5000&maxWaitMs=1000",
      "/api/jobs?lifecycle=active&status=completed",
      "/api/jobs?lifecycle=finished&status=running",
      "/api/jobs?startedFrom=2026-02-01T00:00:00.000Z&startedTo=2026-01-01T00:00:00.000Z",
      "/api/jobs?stage=bogus",
      "/api/jobs?cancelRequested=yes",
      "/api/jobs?bogus=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
