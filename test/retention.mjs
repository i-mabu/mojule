// 🧹 実行履歴の保持期間・件数上限のテスト
// 環境変数でポリシーを変えたサーバーを別に立て、件数上限・期間切れ・
// 無効化（0）・不正値での起動失敗と、整理の記録を固定する。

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
    MOJULE_RUN_RETENTION_MAX: "",
    MOJULE_RUN_RETENTION_DAYS: "",
    ...env,
  };
}

async function startApp(port, env, seedRuns) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-retention-data-"));
  if (seedRuns)
    writeFileSync(
      path.join(dataDir, "runs.json"),
      JSON.stringify(seedRuns),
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

async function runOnce(base, message) {
  const response = await fetch(`${base}/api/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message,
      recipe: {
        id: "retention-flow",
        name: "Retention flow",
        description: "保持ポリシー確認用レシピ",
        nodes: [
          { id: "in", moduleId: "input.message" },
          { id: "out", moduleId: "output.markdown" },
        ],
      },
    }),
  });
  assert.equal(response.status, 200);
  return response.json();
}

async function listRuns(base, query = "") {
  const response = await fetch(`${base}/api/runs${query}`);
  assert.equal(response.status, 200);
  return response.json();
}

function seedRecord(id, message, createdAt) {
  return {
    id,
    recipeId: "retention-flow",
    message,
    createdAt,
    status: "success",
    result: { output: { markdown: message }, steps: [], mode: "demo" },
  };
}

describe("実行履歴の保持期間・件数上限", () => {
  it("件数上限を超えた古い履歴から整理され、記録が残る", async () => {
    const app = await startApp(3230, {
      MOJULE_RUN_RETENTION_MAX: "3",
      MOJULE_RUN_RETENTION_DAYS: "0",
    });
    try {
      assert.equal(app.health.runRetentionMax, 3);
      assert.equal(app.health.runRetentionDays, 0);
      for (let index = 1; index <= 5; index += 1)
        await runOnce(app.base, `保持テスト ${index}`);
      const list = await listRuns(app.base);
      assert.equal(list.total, 3);
      assert.deepEqual(
        list.runs.map((run) => run.message),
        ["保持テスト 5", "保持テスト 4", "保持テスト 3"],
      );
      assert.equal(list.retention.maxRuns, 3);
      assert.equal(list.retention.retentionDays, 0);
      assert.equal(list.retention.totalPruned, 2);
      assert.equal(list.retention.lastPrune.removed, 1);
      assert.equal(list.retention.lastPrune.removedByCount, 1);
      assert.equal(list.retention.lastPrune.removedByAge, 0);
      assert.equal(list.retention.lastPrune.kept, 3);
      // 📊 集計とエクスポートも整理後の履歴だけを対象にする。
      const stats = await (
        await fetch(`${app.base}/api/runs/stats`)
      ).json();
      assert.equal(stats.totals.total, 3);
      const exported = await (
        await fetch(`${app.base}/api/runs/export?format=json`)
      ).json();
      assert.equal(exported.total, 3);
      // 📄 limit は保持上限に合わせて 1000 件まで許し、超えたら 400。
      const wide = await listRuns(app.base, "?limit=1000");
      assert.equal(wide.limit, 1000);
      const tooWide = await fetch(`${app.base}/api/runs?limit=1001`);
      assert.equal(tooWide.status, 400);
    } finally {
      stopApp(app.child);
    }
  });

  it("期間切れは起動時に整理され、件数上限の無効化と併用できる", async () => {
    const now = Date.now();
    const app = await startApp(
      3231,
      { MOJULE_RUN_RETENTION_MAX: "0", MOJULE_RUN_RETENTION_DAYS: "1" },
      [
        seedRecord(
          "old-run",
          "期間切れの履歴",
          new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
        ),
        seedRecord(
          "recent-run",
          "期間内の履歴",
          new Date(now - 60 * 60 * 1000).toISOString(),
        ),
      ],
    );
    try {
      assert.equal(app.health.runRetentionMax, 0);
      assert.equal(app.health.runRetentionDays, 1);
      // 🧹 起動時の整理は非同期のため、反映まで短く待つ。
      let list = await listRuns(app.base);
      // 🧾 履歴本体の書き換えとメタ記録は別ファイルのため、両方の反映を待つ。
      for (
        let attempt = 0;
        attempt < 40 &&
        (list.total !== 1 || list.retention.totalPruned !== 1);
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        list = await listRuns(app.base);
      }
      assert.equal(list.total, 1);
      assert.equal(list.runs[0].message, "期間内の履歴");
      assert.equal(list.retention.totalPruned, 1);
      assert.equal(list.retention.lastPrune.removedByAge, 1);
      assert.equal(list.retention.lastPrune.removedByCount, 0);
    } finally {
      stopApp(app.child);
    }
  });

  it("両方 0 なら無制限で、既定は最新 100 件・期間無制限", async () => {
    const unlimited = await startApp(3232, {
      MOJULE_RUN_RETENTION_MAX: "0",
      MOJULE_RUN_RETENTION_DAYS: "0",
    });
    try {
      for (let index = 1; index <= 5; index += 1)
        await runOnce(unlimited.base, `無制限テスト ${index}`);
      const list = await listRuns(unlimited.base);
      assert.equal(list.total, 5);
      assert.equal(list.retention.totalPruned, 0);
      assert.equal(list.retention.lastPrune, null);
    } finally {
      stopApp(unlimited.child);
    }
    const defaults = await startApp(3233, {
      MOJULE_RUN_RETENTION_MAX: "",
      MOJULE_RUN_RETENTION_DAYS: "",
    });
    try {
      assert.equal(defaults.health.runRetentionMax, 100);
      assert.equal(defaults.health.runRetentionDays, 0);
    } finally {
      stopApp(defaults.child);
    }
  });

  it("不正な保持設定では起動時にエラーで止まる", async () => {
    const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-retention-bad-"));
    const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      env: appEnv(3234, dataDir, { MOJULE_RUN_RETENTION_MAX: "1001" }),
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
    assert.match(stderr, /MOJULE_RUN_RETENTION_MAX/);
  });
});
