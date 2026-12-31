// 📋 ジョブ一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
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
  jobListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3266;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-filter-data-"));
let child;

function seedJob({ id, status, createdAt, startedAt, finishedAt, message, recipeName, actor, error }) {
  return {
    id,
    recipe: {
      id: `${id}-recipe`,
      name: recipeName,
      description: "絞り込み確認用",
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
    progress: { percent: 100, stage: status, message: "終了" },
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
        message: "alpha message",
        recipeName: "Alpha Recipe",
        actor: { kind: "member", id: "user-1", name: "Alpha User" },
      }),
      seedJob({
        id: "beta-job",
        status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:01.000Z",
        finishedAt: "2026-01-03T00:00:11.000Z",
        message: "beta message",
        recipeName: "Beta Recipe",
        actor: { kind: "api_key", id: "key-1", name: "Beta Key" },
        error: { code: "TIMEOUT", message: "timed out" },
      }),
      seedJob({
        id: "gamma-job",
        status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        startedAt: "2026-01-02T00:00:01.000Z",
        finishedAt: "2026-01-02T00:00:02.000Z",
        message: "gamma message",
        recipeName: "Gamma Recipe",
        error: { code: "CANCELLED", message: "cancelled" },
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

describe("job list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = jobListParams(
      {
        ...emptyJobListFilters,
        query: "  alpha  ",
        status: "failed",
        errorCode: "TIMEOUT",
        actorKind: "api_key",
        sort: "duration-desc",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("status"), "failed");
    assert.equal(params.get("errorCode"), "TIMEOUT");
    assert.equal(params.get("actorKind"), "api_key");
    assert.equal(params.get("sort"), "duration-desc");
    assert.ok(params.get("createdFrom"));
    assert.ok(params.get("createdTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeJobListFilterCount(emptyJobListFilters), 0);
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        query: "x",
        status: "failed",
        errorCode: "TIMEOUT",
        actorKind: "member",
        sort: "created-asc",
        from: "2026-01-01",
        to: "2026-01-02",
      }),
      6,
    );
    assert.deepEqual(jobListPeriodRange("last7", new Date(2026, 0, 8, 12)), {
      from: "2026-01-02",
      to: "2026-01-08",
    });
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブ検索",
      "ジョブの状態で絞り込み",
      "ジョブのエラー種別で絞り込み",
      "ジョブの実行者で絞り込み",
      "ジョブの並び順",
      "ジョブの投入期間プリセット",
      "条件に合うジョブはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("jobListParams(filters"));
    assert.ok(app.includes("refreshJobs(debouncedJobFilters)"));
  });

  it("ジョブ一覧 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api("/api/jobs");
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    assert.ok(all.body.retention);
    // 📌 条件なしは従来どおり投入の新しい順。レシピ本体は含めない。
    assert.deepEqual(
      all.body.jobs.map((job) => job.id),
      ["beta-job", "gamma-job", "alpha-job"],
    );
    assert.equal(all.body.jobs[0].recipeName, "Beta Recipe");
    assert.equal(all.body.jobs[0].recipeId, "beta-job-recipe");
    assert.ok(!("recipe" in all.body.jobs[0]));
    assert.deepEqual(
      all.body.statuses.filter((entry) => entry.count > 0),
      [
        { status: "completed", count: 1 },
        { status: "failed", count: 1 },
        { status: "cancelled", count: 1 },
      ],
    );
    assert.deepEqual(
      all.body.errorCodes.filter((entry) => entry.count > 0),
      [
        { errorCode: "CANCELLED", count: 1 },
        { errorCode: "TIMEOUT", count: 1 },
      ],
    );
    assert.deepEqual(
      all.body.actorKinds.filter((entry) => entry.count > 0),
      [
        { actorKind: "member", count: 1 },
        { actorKind: "api_key", count: 1 },
        { actorKind: "unknown", count: 1 },
      ],
    );

    const byKeyword = await api("/api/jobs?q=alpha%20recipe");
    assert.deepEqual(
      byKeyword.body.jobs.map((job) => job.id),
      ["alpha-job"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.statuses, all.body.statuses);

    const byStatus = await api("/api/jobs?status=failed");
    assert.deepEqual(
      byStatus.body.jobs.map((job) => job.id),
      ["beta-job"],
    );
    const byError = await api("/api/jobs?errorCode=CANCELLED");
    assert.deepEqual(
      byError.body.jobs.map((job) => job.id),
      ["gamma-job"],
    );
    const byActor = await api("/api/jobs?actorKind=unknown");
    assert.deepEqual(
      byActor.body.jobs.map((job) => job.id),
      ["gamma-job"],
    );

    const sorted = await api("/api/jobs?sort=duration-desc");
    assert.deepEqual(
      sorted.body.jobs.map((job) => job.id),
      ["beta-job", "alpha-job", "gamma-job"],
    );
    const statusSorted = await api("/api/jobs?sort=status");
    assert.deepEqual(
      statusSorted.body.jobs.map((job) => job.id),
      ["beta-job", "alpha-job", "gamma-job"],
    );

    const createdRange = await api(
      "/api/jobs?createdFrom=2026-01-02T00:00:00.000Z&createdTo=2026-01-02T23:59:59.000Z",
    );
    assert.deepEqual(
      createdRange.body.jobs.map((job) => job.id),
      ["gamma-job"],
    );
    const finishedRange = await api(
      "/api/jobs?finishedFrom=2026-01-03T00:00:00.000Z",
    );
    assert.deepEqual(
      finishedRange.body.jobs.map((job) => job.id),
      ["beta-job"],
    );

    const page = await api("/api/jobs?limit=1&offset=1");
    assert.equal(page.body.jobs.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api("/api/jobs?status=done");
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/jobs?bogus=1");
    assert.equal(unknown.status, 400);
    const reversed = await api(
      "/api/jobs?createdFrom=2026-01-03T00:00:00.000Z&createdTo=2026-01-01T00:00:00.000Z",
    );
    assert.equal(reversed.status, 400);
  });
});
