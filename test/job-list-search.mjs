// 📋 ジョブ一覧の検索拡充のテスト
// 条件変換・画面接続と、API の複数語・検索対象・除外状態・
// エラーの有無・レシピ・所要時間範囲・関連度順・集計を固定する。
// 専用サーバーへ終了済みジョブを種として入れて確認する。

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
const PORT = 3276;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search-data-"));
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
  actor,
  error,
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
    progress: { percent, stage: status, message: "終了" },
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
        createdAt: "2026-01-01T00:00:00.000Z",
        startedAt: "2026-01-01T00:00:01.000Z",
        finishedAt: "2026-01-01T00:00:03.000Z",
        message: "weekly report draft",
        recipeId: "report-recipe",
        recipeName: "Alpha Report",
        percent: 100,
        actor: { kind: "member", id: "user-1", name: "Alpha User" },
      }),
      seedJob({
        id: "beta-job",
        status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:01.000Z",
        finishedAt: "2026-01-03T00:00:11.000Z",
        message: "weekly summary",
        recipeId: "report-recipe",
        recipeName: "Alpha Report",
        percent: 40,
        actor: { kind: "api_key", id: "key-1", name: "Beta Key" },
        error: { code: "TIMEOUT", message: "timed out" },
      }),
      seedJob({
        id: "gamma-job",
        status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        startedAt: "2026-01-02T00:00:01.000Z",
        finishedAt: "2026-01-02T00:00:02.000Z",
        message: "monthly report",
        recipeId: "gamma-recipe",
        recipeName: "Gamma Recipe",
        percent: 10,
        error: { code: "CANCELLED", message: "cancelled by user" },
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

describe("job list search", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      query: "weekly -summary",
      match: "message",
      excludeStatus: "cancelled",
      errorPresence: "with",
      recipeId: "report-recipe",
      minDurationSeconds: "2",
      maxDurationSeconds: "30",
      sort: "relevance",
    });
    assert.equal(params.get("q"), "weekly -summary");
    assert.equal(params.get("match"), "message");
    assert.equal(params.get("excludeStatus"), "cancelled");
    assert.equal(params.get("hasError"), "true");
    assert.equal(params.get("recipeId"), "report-recipe");
    assert.equal(params.get("minDurationMs"), "2000");
    assert.equal(params.get("maxDurationMs"), "30000");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        match: "recipe",
        excludeStatus: "failed",
        errorPresence: "without",
        recipeId: "report-recipe",
        minDurationSeconds: "1",
        maxDurationSeconds: "9",
      }),
      5,
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        status: "failed",
        excludeStatus: "failed",
      }),
      "status",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        minDurationSeconds: "10",
        maxDurationSeconds: "2",
      }),
      "duration",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブ検索の対象",
      "ジョブの除外状態で絞り込み",
      "ジョブのエラーの有無で絞り込み",
      "ジョブのレシピで絞り込み",
      "ジョブの最小所要時間（秒）",
      "ジョブの最大所要時間（秒）",
      "状態と除外状態は違うものにしてください。",
      "最小所要時間は最大所要時間以下にしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    const multi = await api(`/api/jobs?q=${encodeURIComponent("weekly draft")}`);
    assert.deepEqual(ids(multi.body), ["alpha-job"]);
    const quoted = await api(
      `/api/jobs?q=${encodeURIComponent('"weekly report"')}`,
    );
    assert.deepEqual(ids(quoted.body), ["alpha-job"]);
    const excluded = await api(
      `/api/jobs?q=${encodeURIComponent("report -monthly")}`,
    );
    assert.deepEqual(ids(excluded.body), ["beta-job", "alpha-job"]);
    const byMessage = await api("/api/jobs?q=alpha&match=message");
    assert.deepEqual(ids(byMessage.body), []);
    const byRecipe = await api("/api/jobs?q=alpha&match=recipe");
    assert.deepEqual(ids(byRecipe.body), ["beta-job", "alpha-job"]);
    const byError = await api("/api/jobs?q=timeout&match=error");
    assert.deepEqual(ids(byError.body), ["beta-job"]);
  });

  it("除外状態・エラーの有無・レシピ・所要時間範囲で絞り込む", async () => {
    const excluded = await api("/api/jobs?excludeStatus=cancelled");
    assert.deepEqual(ids(excluded.body), ["beta-job", "alpha-job"]);
    const withError = await api("/api/jobs?hasError=true");
    assert.deepEqual(ids(withError.body), ["beta-job", "gamma-job"]);
    const withoutError = await api("/api/jobs?hasError=false");
    assert.deepEqual(ids(withoutError.body), ["alpha-job"]);
    const byRecipe = await api("/api/jobs?recipeId=report-recipe");
    assert.deepEqual(ids(byRecipe.body), ["beta-job", "alpha-job"]);
    const duration = await api("/api/jobs?minDurationMs=2000&maxDurationMs=5000");
    assert.deepEqual(ids(duration.body), ["alpha-job"]);
    // 📌 集計は絞り込み前の全件から数える。
    assert.deepEqual(duration.body.recipes, [
      { recipeId: "report-recipe", recipeName: "Alpha Report", count: 2 },
      { recipeId: "gamma-recipe", recipeName: "Gamma Recipe", count: 1 },
    ]);
    assert.deepEqual(duration.body.errorPresence, [
      { hasError: true, count: 2 },
      { hasError: false, count: 1 },
    ]);
    assert.equal(duration.body.totalAll, 3);
  });

  it("関連度・レシピ名・進捗順に並べ替え、不正な条件は 400", async () => {
    // ⭐ レシピ名と入力の両方に一致する alpha が先頭になる。
    const relevance = await api("/api/jobs?q=report&sort=relevance");
    assert.deepEqual(ids(relevance.body), [
      "alpha-job",
      "beta-job",
      "gamma-job",
    ]);
    const recipeAsc = await api("/api/jobs?sort=recipe-asc");
    assert.deepEqual(ids(recipeAsc.body), [
      "beta-job",
      "alpha-job",
      "gamma-job",
    ]);
    const recipeDesc = await api("/api/jobs?sort=recipe-desc");
    assert.deepEqual(ids(recipeDesc.body), [
      "gamma-job",
      "beta-job",
      "alpha-job",
    ]);
    const progressDesc = await api("/api/jobs?sort=progress-desc");
    assert.deepEqual(ids(progressDesc.body), [
      "alpha-job",
      "beta-job",
      "gamma-job",
    ]);
    const progressAsc = await api("/api/jobs?sort=progress-asc");
    assert.deepEqual(ids(progressAsc.body), [
      "gamma-job",
      "beta-job",
      "alpha-job",
    ]);

    for (const pathname of [
      "/api/jobs?match=bogus",
      "/api/jobs?status=failed&excludeStatus=failed",
      "/api/jobs?hasError=false&errorCode=TIMEOUT",
      "/api/jobs?minDurationMs=5000&maxDurationMs=1000",
      "/api/jobs?hasError=yes",
      "/api/jobs?bogus=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
