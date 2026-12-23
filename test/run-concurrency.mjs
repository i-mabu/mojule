// 🚦 同時実行数の上限のテスト
// 遅いモック LLM を使い、上限超過分の待機（FIFO）、待機枠超過の
// 拒否（429・履歴・ジョブ）、待機中キャンセル、0 による無効化を
// 固定する。待機中は実行タイムアウトを数え始めないことも確認する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

// 🐢 一定時間待ってから答えるモック LLM。同時に何件来ているか数える。
function startSlowLlm(delayMs) {
  const stats = { current: 0, max: 0 };
  const server = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      stats.current += 1;
      stats.max = Math.max(stats.max, stats.current);
      const timer = setTimeout(() => {
        stats.current -= 1;
        if (res.destroyed) return;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            choices: [{ message: { content: "遅い回答です" } }],
          }),
        );
      }, delayMs);
      res.on("close", () => {
        clearTimeout(timer);
      });
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, stats, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-concurrency-data-"));
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "test",
      MOJULE_MAIL_ENABLED: "false",
      MOJULE_NOTIFY_WEBHOOK_URL: "",
      RECIPES_FILE: path.join(dataDir, "recipes.json"),
      RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
      JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
      AUTH_FILE: path.join(dataDir, "auth.json"),
      WEBHOOK_TRIGGERS_FILE: path.join(dataDir, "triggers.json"),
      SCHEDULES_FILE: path.join(dataDir, "schedules.json"),
      AUDIT_LOG_FILE: path.join(dataDir, "audit.json"),
      ...env,
    },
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

function slowRecipe(timeoutMs) {
  return {
    id: "slow-recipe",
    name: "遅いレシピ",
    description: "同時実行上限の確認用",
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
    nodes: [
      { id: "input", moduleId: "input.message" },
      { id: "respond", moduleId: "ai.respond" },
      { id: "output", moduleId: "output.markdown" },
    ],
  };
}

async function postJson(base, pathname, body) {
  const response = await fetch(`${base}${pathname}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

async function waitForJob(base, id) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const { job } = await (await fetch(`${base}/api/jobs/${id}`)).json();
    if (["completed", "failed", "cancelled"].includes(job.status))
      return job;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("ジョブが終了しませんでした");
}

function llmEnv(llm) {
  return {
    MOJULE_LLM_ENABLED: "true",
    OPENAI_API_KEY: "test-key",
    OPENAI_BASE_URL: `http://127.0.0.1:${llm.port}/v1`,
    OPENAI_MODEL: "slow-model",
  };
}

describe("run concurrency", () => {
  it("上限を超えた分は待機し、待機枠を超えた分は 429 で拒否される", async () => {
    const llm = await startSlowLlm(700);
    const app = await startApp(3258, {
      ...llmEnv(llm),
      MOJULE_RUN_CONCURRENCY: "1",
      MOJULE_RUN_QUEUE_MAX: "1",
    });
    try {
      // 💚 ヘルスに上限と現在の実行・待機数が出る。
      assert.deepEqual(app.health.runConcurrency, {
        limit: 1,
        queueMax: 1,
        active: 0,
        queued: 0,
      });
      const run = () =>
        postJson(app.base, "/api/run", {
          message: "こんにちは",
          recipe: slowRecipe(),
        });
      const results = await Promise.all([run(), run(), run()]);
      const statuses = results.map((result) => result.status).sort();
      // ▶️ 1 件実行＋1 件待機して成功、残り 1 件は拒否される。
      assert.deepEqual(statuses, [200, 200, 429]);
      const rejected = results.find((result) => result.status === 429);
      assert.equal(rejected.body.error.code, "RUN_CONCURRENCY_LIMITED");
      assert.equal(rejected.body.error.limit, 1);
      assert.equal(rejected.body.error.queueMax, 1);
      // 🚦 LLM へ同時に届いたのは 1 件だけ。
      assert.equal(llm.stats.max, 1);
      // 📜 拒否分は失敗＋errorCode で履歴に残る。
      const runs = await (
        await fetch(`${app.base}/api/runs?status=failed`)
      ).json();
      assert.equal(runs.total, 1);
      assert.equal(runs.runs[0].errorCode, "CONCURRENCY_LIMIT");
    } finally {
      stopApp(app.child);
      llm.server.close();
    }
  });

  it("待機中はタイムアウトを数えず、待機中キャンセルは履歴に残らない", async () => {
    const llm = await startSlowLlm(600);
    const app = await startApp(3259, {
      ...llmEnv(llm),
      MOJULE_RUN_CONCURRENCY: "1",
      MOJULE_RUN_QUEUE_MAX: "5",
    });
    try {
      // ⏱️ 先行ジョブが枠を握る間、後続は待機する。後続の
      // タイムアウト（900ms）は待機 600ms を含めると実行 600ms と
      // 合わせて超えるが、待機中は数えないため成功する。
      const first = await postJson(app.base, "/api/jobs", {
        message: "こんにちは",
        recipe: slowRecipe(),
      });
      const second = await postJson(app.base, "/api/run", {
        message: "こんにちは",
        recipe: slowRecipe(900),
      });
      assert.equal(second.status, 200);
      const finishedFirst = await waitForJob(app.base, first.body.job.id);
      assert.equal(finishedFirst.status, "completed");

      // ⏹️ 待機中のジョブをキャンセルすると cancelled になり、
      // 実行履歴には残らない（手動キャンセルの従来挙動）。
      const blocker = await postJson(app.base, "/api/jobs", {
        message: "こんにちは",
        recipe: slowRecipe(),
      });
      const waiting = await postJson(app.base, "/api/jobs", {
        message: "こんにちは",
        recipe: slowRecipe(),
      });
      await new Promise((resolve) => setTimeout(resolve, 200));
      await postJson(app.base, `/api/jobs/${waiting.body.job.id}/cancel`, {});
      const cancelled = await waitForJob(app.base, waiting.body.job.id);
      assert.equal(cancelled.status, "cancelled");
      const finishedBlocker = await waitForJob(
        app.base,
        blocker.body.job.id,
      );
      assert.equal(finishedBlocker.status, "completed");
      const runs = await (await fetch(`${app.base}/api/runs`)).json();
      // 📜 成功 3 件だけが残り、キャンセル分は残らない。
      assert.equal(runs.total, 3);
    } finally {
      stopApp(app.child);
      llm.server.close();
    }
  });

  it("0 で無効化でき、既定は同時 4 件・待機 20 件", async () => {
    const llm = await startSlowLlm(500);
    const unlimited = await startApp(3260, {
      ...llmEnv(llm),
      MOJULE_RUN_CONCURRENCY: "0",
    });
    try {
      assert.equal(unlimited.health.runConcurrency.limit, 0);
      const run = () =>
        postJson(unlimited.base, "/api/run", {
          message: "こんにちは",
          recipe: slowRecipe(),
        });
      const results = await Promise.all([run(), run(), run()]);
      assert.deepEqual(
        results.map((result) => result.status),
        [200, 200, 200],
      );
      // 🚦 無制限では 3 件同時に LLM へ届く。
      assert.equal(llm.stats.max, 3);
    } finally {
      stopApp(unlimited.child);
    }
    const defaults = await startApp(3261, {
      ...llmEnv(llm),
      MOJULE_RUN_CONCURRENCY: "",
      MOJULE_RUN_QUEUE_MAX: "",
    });
    try {
      assert.deepEqual(defaults.health.runConcurrency, {
        limit: 4,
        queueMax: 20,
        active: 0,
        queued: 0,
      });
    } finally {
      stopApp(defaults.child);
      llm.server.close();
    }
  });
});
