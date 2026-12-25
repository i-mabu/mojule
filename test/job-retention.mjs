// 📋 ジョブの保持・整理とキャンセル履歴のテスト
// 環境変数でポリシーを変えたサーバーを別に立て、件数上限・期間切れ・
// 終了済みジョブ（完了・失敗・キャンセル）の再起動後の確認と、
// 状態絞り込み・不正値での起動失敗を固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

function appEnv(port, dataDir, env) {
  return {
    ...process.env,
    PORT: String(port),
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
    MOJULE_JOB_RETENTION_MAX: "",
    MOJULE_JOB_RETENTION_DAYS: "",
    ...env,
  };
}

async function startApp(port, env, seedJobs) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-data-"));
  if (seedJobs)
    writeFileSync(
      path.join(dataDir, "jobs.json"),
      JSON.stringify(seedJobs),
      "utf8",
    );
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: appEnv(port, dataDir, env),
  });
  const base = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return { child, base, health: await response.json() };
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  stopApp(child);
  throw new Error("サーバーが起動しませんでした");
}

function stopApp(child) {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
}

const recipe = {
  id: "job-retention-flow",
  name: "Job retention flow",
  description: "ジョブ保持ポリシー確認用レシピ",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

async function enqueue(base, message) {
  const response = await fetch(`${base}/api/jobs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, recipe }),
  });
  assert.equal(response.status, 202);
  return (await response.json()).job;
}

async function listJobs(base, query = "") {
  const response = await fetch(`${base}/api/jobs${query}`);
  assert.equal(response.status, 200);
  return response.json();
}

// ⏳ 終了・整理・保存は非同期のため、条件がそろうまで短く待つ。
async function waitForJobs(base, predicate, query = "") {
  let list = await listJobs(base, query);
  for (let attempt = 0; attempt < 60 && !predicate(list); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    list = await listJobs(base, query);
  }
  return list;
}

function seedJob(id, status, finishedAt, message) {
  return {
    id,
    recipe,
    message,
    status,
    createdAt: finishedAt,
    finishedAt,
    progress: { percent: 100, stage: status, message: "終了" },
    ...(status === "cancelled" || status === "failed"
      ? {
          error: {
            code: status === "cancelled" ? "CANCELLED" : "UPSTREAM_ERROR",
            message: status === "cancelled" ? "キャンセルされました。" : "失敗",
          },
        }
      : {}),
  };
}

describe("ジョブの保持・整理とキャンセル履歴", () => {
  it("件数上限を超えた古い終了済みジョブから整理され、記録が残る", async () => {
    const app = await startApp(3250, {
      MOJULE_JOB_RETENTION_MAX: "3",
      MOJULE_JOB_RETENTION_DAYS: "0",
    });
    try {
      assert.equal(app.health.jobRetentionMax, 3);
      assert.equal(app.health.jobRetentionDays, 0);
      for (let index = 1; index <= 5; index += 1)
        await enqueue(app.base, `ジョブ保持テスト ${index}`);
      const list = await waitForJobs(
        app.base,
        (current) =>
          current.total === 3 &&
          current.jobs.every((job) => job.status === "completed") &&
          current.retention.totalPruned === 2,
      );
      assert.deepEqual(
        list.jobs.map((job) => job.message),
        ["ジョブ保持テスト 5", "ジョブ保持テスト 4", "ジョブ保持テスト 3"],
      );
      assert.equal(list.retention.maxJobs, 3);
      assert.equal(list.retention.retentionDays, 0);
      assert.equal(list.retention.lastPrune.removedByCount, 1);
      assert.equal(list.retention.lastPrune.removedByAge, 0);
      assert.equal(list.retention.lastPrune.kept, 3);
      // 🔎 状態で絞り込め、不正な条件は 400。
      const completed = await listJobs(app.base, "?status=completed");
      assert.equal(completed.total, 3);
      const cancelled = await listJobs(app.base, "?status=cancelled");
      assert.equal(cancelled.total, 0);
      const invalid = await fetch(`${app.base}/api/jobs?status=done`);
      assert.equal(invalid.status, 400);
      assert.equal((await invalid.json()).error.code, "INVALID_QUERY");
      const unknown = await fetch(`${app.base}/api/jobs?foo=1`);
      assert.equal(unknown.status, 400);
    } finally {
      stopApp(app.child);
    }
  });

  it("同じ時刻に終了したジョブは投入の新しい順に残る", async () => {
    // 🕒 保存ファイルは終了の新しい順で、時刻は全件同刻にする。
    // 同刻の並びが投入順で決まらないと、古いジョブが上限内に残る。
    const finishedAt = new Date().toISOString();
    const app = await startApp(
      3254,
      { MOJULE_JOB_RETENTION_MAX: "3", MOJULE_JOB_RETENTION_DAYS: "0" },
      [5, 4, 3, 2, 1].map((index) =>
        seedJob(
          `same-time-job-${index}`,
          "completed",
          finishedAt,
          `ジョブ保持テスト ${index}`,
        ),
      ),
    );
    try {
      const list = await waitForJobs(
        app.base,
        (current) =>
          current.total === 3 && current.retention.totalPruned === 2,
      );
      assert.deepEqual(
        list.jobs.map((job) => job.message),
        ["ジョブ保持テスト 5", "ジョブ保持テスト 4", "ジョブ保持テスト 3"],
      );
    } finally {
      stopApp(app.child);
    }
  });

  it("キャンセル・失敗は再起動後も確認でき、期間切れは起動時に整理される", async () => {
    const now = Date.now();
    const recent = new Date(now - 60 * 60 * 1000).toISOString();
    const old = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
    const app = await startApp(
      3251,
      { MOJULE_JOB_RETENTION_MAX: "0", MOJULE_JOB_RETENTION_DAYS: "1" },
      [
        seedJob("cancelled-job", "cancelled", recent, "キャンセルしたジョブ"),
        seedJob("failed-job", "failed", recent, "失敗したジョブ"),
        seedJob("old-job", "completed", old, "期間切れのジョブ"),
        // 🧹 形の違うレコードは取り込まない。
        { id: "broken-job", status: "completed" },
      ],
    );
    try {
      assert.equal(app.health.jobRetentionMax, 0);
      assert.equal(app.health.jobRetentionDays, 1);
      const list = await waitForJobs(
        app.base,
        (current) =>
          current.total === 2 && current.retention.totalPruned === 1,
      );
      assert.equal(list.retention.lastPrune.removedByAge, 1);
      // 📋 キャンセル・失敗は状態絞り込みと個別取得で確認できる。
      const cancelled = await listJobs(app.base, "?status=cancelled");
      assert.equal(cancelled.total, 1);
      assert.equal(cancelled.jobs[0].error.code, "CANCELLED");
      const failed = await fetch(`${app.base}/api/jobs/failed-job`);
      assert.equal(failed.status, 200);
      assert.equal((await failed.json()).job.status, "failed");
      const pruned = await fetch(`${app.base}/api/jobs/old-job`);
      assert.equal(pruned.status, 404);
      // 🔁 再起動後に戻ったキャンセル済みジョブも再実行できる。
      const retry = await fetch(`${app.base}/api/jobs/cancelled-job/retry`, {
        method: "POST",
      });
      assert.equal(retry.status, 202);
      const retried = await waitForJobs(
        app.base,
        (current) =>
          current.jobs.some(
            (job) =>
              job.message === "キャンセルしたジョブ" &&
              job.status === "completed",
          ),
      );
      assert.ok(retried.jobs.length >= 3);
    } finally {
      stopApp(app.child);
    }
  });

  it("既定は終了済み最新 100 件・期間無制限で、不正な設定では起動時に止まる", async () => {
    const defaults = await startApp(3252, {});
    try {
      assert.equal(defaults.health.jobRetentionMax, 100);
      assert.equal(defaults.health.jobRetentionDays, 0);
      const list = await listJobs(defaults.base);
      assert.equal(list.retention.maxJobs, 100);
      assert.equal(list.retention.totalPruned, 0);
      assert.equal(list.retention.lastPrune, null);
    } finally {
      stopApp(defaults.child);
    }
    const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-bad-"));
    const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: appEnv(3253, dataDir, { MOJULE_JOB_RETENTION_MAX: "1001" }),
    });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    const exitCode = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        resolve(null);
      }, 15000);
      child.on("exit", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
    });
    assert.notEqual(exitCode, 0);
    assert.match(stderr, /MOJULE_JOB_RETENTION_MAX/);
  });
});
