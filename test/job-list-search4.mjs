// 📋 ジョブ一覧の検索拡充4のテスト
// 条件変換・画面接続と、API の複合区分・投入／開始／終了年月・ID／エラー／進捗メッセージ文字数範囲・並び順・集計を固定する。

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
const PORT = 3295;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search4-data-"));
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
  actor,
  error,
  progressMessage,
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
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    progress: { percent: 50, stage: status, message: progressMessage || "進行中" },
    ...(actor ? { actor } : {}),
    ...(error ? { error } : {}),
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "jobs.json"),
    JSON.stringify([
      seedJob({
        id: "alpha-job",
        status: "completed",
        createdAt: "2025-06-01T00:00:00.000Z",
        startedAt: "2025-06-01T00:00:01.000Z",
        finishedAt: "2025-06-01T00:00:03.000Z",
        message: "hi",
        recipeId: "a-recipe",
        recipeName: "A",
        actor: { kind: "member", id: "user-1", name: "Alpha", role: "owner" },
      }),
      seedJob({
        id: "beta-job",
        status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:05.000Z",
        finishedAt: "2026-01-03T00:00:15.000Z",
        message: "longer message here",
        recipeId: "long-recipe",
        recipeName: "Long Recipe Name",
        actor: { kind: "api_key", id: "key-1", name: "Beta", role: "editor" },
        error: { code: "TIMEOUT", message: "timed out" },
        progressMessage: "a very long progress message",
      }),
      seedJob({
        id: "gamma-job",
        status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        message: "mid msg",
        progressMessage: "x",
        recipeId: "mid-recipe",
        recipeName: "Mid Recipe",
      }),
      seedJob({
        id: "delta-job",
        status: "completed",
        createdAt: "2024-03-01T00:00:00.000Z",
        startedAt: "2024-03-01T00:00:10.000Z",
        message: "x",
        recipeId: "delta-recipe",
        recipeName: "Delta",
        actor: { kind: "member", id: "user-2", name: "Delta", role: "viewer" },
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

describe("job list search 4", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      category: "finished-error",
      excludeCategory: "active-no-error",
      createdMonth: "2026-01",
      excludeCreatedMonth: "2024-03",
      startedMonth: "2026-01",
      excludeStartedMonth: "2025-06",
      finishedMonth: "2026-01",
      excludeFinishedMonth: "2025-06",
      minIdLength: "8",
      maxIdLength: "10",
      minErrorLength: "1",
      maxErrorLength: "20",
      minProgressMessageLength: "2",
      maxProgressMessageLength: "30",
      sort: "category",
    });
    assert.equal(params.get("category"), "finished-error");
    assert.equal(params.get("excludeCategory"), "active-no-error");
    assert.equal(params.get("createdMonth"), "2026-01");
    assert.equal(params.get("excludeCreatedMonth"), "2024-03");
    assert.equal(params.get("startedMonth"), "2026-01");
    assert.equal(params.get("excludeStartedMonth"), "2025-06");
    assert.equal(params.get("finishedMonth"), "2026-01");
    assert.equal(params.get("excludeFinishedMonth"), "2025-06");
    assert.equal(params.get("minIdLength"), "8");
    assert.equal(params.get("maxIdLength"), "10");
    assert.equal(params.get("minErrorLength"), "1");
    assert.equal(params.get("maxErrorLength"), "20");
    assert.equal(params.get("minProgressMessageLength"), "2");
    assert.equal(params.get("maxProgressMessageLength"), "30");
    assert.equal(params.get("sort"), "category");
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        category: "finished-error",
        createdMonth: "2026-01",
        minIdLength: "8",
        maxIdLength: "10",
        sort: "category",
      }),
      4,
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        category: "finished-error",
        excludeCategory: "finished-error",
      }),
      "overlap",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        category: "active-error",
        lifecycle: "finished",
      }),
      "category",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        category: "finished-no-error",
        errorCode: "TIMEOUT",
      }),
      "category",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        createdMonth: "2026-01",
        createdYear: "2025",
      }),
      "overlap",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        startedPresence: "without",
        startedMonth: "2026-01",
      }),
      "presence",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        minErrorLength: "10",
        maxErrorLength: "2",
      }),
      "length",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        errorPresence: "without",
        minErrorLength: "1",
      }),
      "length",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの複合区分で絞り込み",
      "ジョブの除外複合区分で絞り込み",
      "実行中・待機中／エラーなし",
      "終了済み／エラーあり",
      "ジョブの投入年月で絞り込み",
      "ジョブの除外投入年月で絞り込み",
      "ジョブの開始年月で絞り込み",
      "ジョブの除外開始年月で絞り込み",
      "ジョブの終了年月で絞り込み",
      "ジョブの除外終了年月で絞り込み",
      "ジョブの最小ID文字数",
      "ジョブの最大ID文字数",
      "ジョブの最小エラーメッセージ文字数",
      "ジョブの最大エラーメッセージ文字数",
      "ジョブの最小進捗メッセージ文字数",
      "ジョブの最大進捗メッセージ文字数",
      "複合区分順",
      "投入年月の古い順",
      "終了年月の新しい順",
      "エラーメッセージの短い順",
      "進捗メッセージの長い順",
      "複合区分と他の条件が矛盾しています。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複合区分と投入・開始・終了年月で絞り込む", async () => {
    const category = await api("/api/jobs?category=finished-error");
    assert.deepEqual(ids(category.body), ["beta-job"]);
    const noError = await api("/api/jobs?category=finished-no-error");
    assert.deepEqual(ids(noError.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const exclude = await api("/api/jobs?excludeCategory=finished-error");
    assert.deepEqual(ids(exclude.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const created = await api("/api/jobs?createdMonth=2026-01");
    assert.deepEqual(ids(created.body), ["beta-job", "gamma-job"]);
    const excludeCreated = await api(
      "/api/jobs?excludeCreatedMonth=2026-01",
    );
    assert.deepEqual(ids(excludeCreated.body), ["alpha-job", "delta-job"]);
    const started = await api("/api/jobs?startedMonth=2025-06");
    assert.deepEqual(ids(started.body), ["alpha-job"]);
    // 🗓️ 開始記録が無いジョブは除外開始年月では残る。
    const excludeStarted = await api(
      "/api/jobs?excludeStartedMonth=2026-01",
    );
    assert.deepEqual(ids(excludeStarted.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const finished = await api("/api/jobs?finishedMonth=2026-01");
    assert.deepEqual(ids(finished.body), ["beta-job"]);
    const excludeFinished = await api(
      "/api/jobs?excludeFinishedMonth=2026-01",
    );
    assert.deepEqual(ids(excludeFinished.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    // 📌 集計は絞り込み前の全件から数える。
    assert.deepEqual(created.body.categories, [
      { category: "active-no-error", count: 0 },
      { category: "active-error", count: 0 },
      { category: "finished-no-error", count: 3 },
      { category: "finished-error", count: 1 },
    ]);
    assert.deepEqual(created.body.createdMonths, [
      { month: "2026-01", count: 2 },
      { month: "2025-06", count: 1 },
      { month: "2024-03", count: 1 },
    ]);
    assert.deepEqual(created.body.startedMonths, [
      { month: "2026-01", count: 1 },
      { month: "2025-06", count: 1 },
      { month: "2024-03", count: 1 },
    ]);
    assert.deepEqual(created.body.finishedMonths, [
      { month: "2026-01", count: 1 },
      { month: "2025-06", count: 1 },
    ]);
    assert.equal(created.body.totalAll, 4);
  });

  it("ID・エラーメッセージ・進捗メッセージの文字数範囲で絞り込む", async () => {
    const idLength = await api("/api/jobs?minIdLength=9&maxIdLength=9");
    assert.deepEqual(ids(idLength.body), ["gamma-job", "alpha-job", "delta-job"]);
    // ⚠️ エラーが無いジョブは 0 文字として数える。
    const errorLength = await api("/api/jobs?maxErrorLength=0");
    assert.deepEqual(ids(errorLength.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const errorMin = await api("/api/jobs?minErrorLength=1");
    assert.deepEqual(ids(errorMin.body), ["beta-job"]);
    const progress = await api(
      "/api/jobs?minProgressMessageLength=2&maxProgressMessageLength=10",
    );
    assert.deepEqual(ids(progress.body), ["alpha-job", "delta-job"]);
  });

  it("複合区分・年月・文字数順に並べ替え、不正な条件は 400", async () => {
    const category = await api("/api/jobs?sort=category");
    assert.deepEqual(ids(category.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
      "beta-job",
    ]);
    const categoryDesc = await api("/api/jobs?sort=category-desc");
    assert.deepEqual(ids(categoryDesc.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const createdAsc = await api("/api/jobs?sort=created-month-asc");
    assert.deepEqual(ids(createdAsc.body), [
      "delta-job",
      "alpha-job",
      "beta-job",
      "gamma-job",
    ]);
    const createdDesc = await api("/api/jobs?sort=created-month-desc");
    assert.deepEqual(ids(createdDesc.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    // 🗓️ 記録なしは向きによらず後ろへ置く。
    const finishedAsc = await api("/api/jobs?sort=finished-month-asc");
    assert.deepEqual(ids(finishedAsc.body), [
      "alpha-job",
      "beta-job",
      "gamma-job",
      "delta-job",
    ]);
    const finishedDesc = await api("/api/jobs?sort=finished-month-desc");
    assert.deepEqual(ids(finishedDesc.body), [
      "beta-job",
      "alpha-job",
      "gamma-job",
      "delta-job",
    ]);
    const idAsc = await api("/api/jobs?sort=id-length-asc");
    assert.deepEqual(ids(idAsc.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const errorDesc = await api("/api/jobs?sort=error-length-desc");
    assert.deepEqual(ids(errorDesc.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const progressAsc = await api(
      "/api/jobs?sort=progress-message-length-asc",
    );
    assert.deepEqual(ids(progressAsc.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
      "beta-job",
    ]);
    const progressDesc = await api(
      "/api/jobs?sort=progress-message-length-desc",
    );
    assert.deepEqual(ids(progressDesc.body), [
      "beta-job",
      "alpha-job",
      "delta-job",
      "gamma-job",
    ]);

    for (const pathname of [
      "/api/jobs?category=finished-error&excludeCategory=finished-error",
      "/api/jobs?category=active-error&lifecycle=finished",
      "/api/jobs?category=finished-no-error&hasError=true",
      "/api/jobs?category=finished-no-error&errorCode=TIMEOUT",
      "/api/jobs?category=active-no-error&status=completed",
      "/api/jobs?excludeCategory=finished-error&lifecycle=finished&hasError=true",
      "/api/jobs?createdMonth=2026-01&excludeCreatedMonth=2026-01",
      "/api/jobs?createdMonth=2026-01&createdYear=2025",
      "/api/jobs?createdMonth=2026-13",
      "/api/jobs?hasStarted=false&startedMonth=2026-01",
      "/api/jobs?hasFinished=false&finishedMonth=2026-01",
      "/api/jobs?minIdLength=10&maxIdLength=2",
      "/api/jobs?minErrorLength=10&maxErrorLength=2",
      "/api/jobs?hasError=false&minErrorLength=1",
      "/api/jobs?hasError=true&maxErrorLength=0",
      "/api/jobs?category=unknown",
      "/api/jobs?sort=unknown",
      "/api/jobs?bogus=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
