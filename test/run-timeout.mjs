// ⏱️ レシピ実行タイムアウトのテスト
// 遅いモック LLM を使い、レシピ個別指定・サーバー既定・
// 0 による無効化の優先順位と、履歴・ジョブ・通知・同期応答への
// 残り方を固定する。手動キャンセルは従来どおり履歴に残らない。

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

// 🐢 一定時間待ってから答えるモック LLM。接続が切れても落ちない。
function startSlowLlm(delayMs) {
  const server = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      const timer = setTimeout(() => {
        if (res.destroyed) return;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            choices: [{ message: { content: "遅い回答です" } }],
          }),
        );
      }, delayMs);
      res.on("close", () => clearTimeout(timer));
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, port: server.address().port }),
    );
  });
}

// 🔔 通知の受け取り先。受けた本文をそのまま記録する。
function startNotifyReceiver() {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      received.push(JSON.parse(body || "{}"));
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{}");
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, received, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-timeout-data-"));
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
    description: "タイムアウト確認用",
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
  for (let attempt = 0; attempt < 80; attempt += 1) {
    const { job } = await (await fetch(`${base}/api/jobs/${id}`)).json();
    if (["completed", "failed", "cancelled"].includes(job.status))
      return job;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("ジョブが終了しませんでした");
}

describe("run timeout", () => {
  it("レシピ個別指定で 504 になり、履歴と通知に失敗として残る", async () => {
    const llm = await startSlowLlm(800);
    const notify = await startNotifyReceiver();
    const app = await startApp(3255, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: "test-key",
      OPENAI_BASE_URL: `http://127.0.0.1:${llm.port}/v1`,
      OPENAI_MODEL: "slow-model",
      MOJULE_RUN_TIMEOUT_MS: "",
      MOJULE_NOTIFY_WEBHOOK_URL: `http://127.0.0.1:${notify.port}/hook`,
      MOJULE_NOTIFY_ALLOW_PRIVATE: "true",
    });
    try {
      // 💚 既定は無制限（0）としてヘルスに出る。
      assert.equal(app.health.runTimeoutMs, 0);
      const saved = await postJson(app.base, "/api/recipes", slowRecipe(150));
      assert.equal(saved.status, 201);
      assert.equal(saved.body.recipe.timeoutMs, 150);

      const run = await postJson(app.base, "/api/recipes/slow-recipe/run", {
        message: "こんにちは",
      });
      assert.equal(run.status, 504);
      assert.equal(run.body.error.code, "RUN_TIMEOUT");
      assert.equal(run.body.error.timeoutMs, 150);

      // 📜 履歴には失敗＋errorCode で残り、検索でも拾える。
      const runs = await (
        await fetch(`${app.base}/api/runs?status=failed`)
      ).json();
      assert.equal(runs.total, 1);
      assert.equal(runs.runs[0].errorCode, "TIMEOUT");
      assert.match(runs.runs[0].error, /タイムアウト/);

      // 🔔 失敗通知にも errorCode が付く（少し待って確認）。
      for (let attempt = 0; attempt < 50 && notify.received.length === 0; attempt += 1)
        await new Promise((resolve) => setTimeout(resolve, 100));
      assert.equal(notify.received.length, 1);
      assert.equal(notify.received[0].event, "run.failed");
      assert.equal(notify.received[0].errorCode, "TIMEOUT");

      // 📋 ジョブでは failed＋TIMEOUT になり、キャンセル扱いにならない。
      const job = await postJson(app.base, "/api/jobs", {
        message: "こんにちは",
        recipe: slowRecipe(150),
      });
      assert.equal(job.status, 202);
      const finished = await waitForJob(app.base, job.body.job.id);
      assert.equal(finished.status, "failed");
      assert.equal(finished.error.code, "TIMEOUT");

      // ✅ 範囲外の指定は保存時に 400 で弾く。
      const invalid = await postJson(app.base, "/api/recipes", slowRecipe(50));
      assert.equal(invalid.status, 400);
    } finally {
      stopApp(app.child);
      llm.server.close();
      notify.server.close();
    }
  });

  it("サーバー既定が効き、レシピ側の 0 と長い指定が優先される", async () => {
    const llm = await startSlowLlm(500);
    const app = await startApp(3256, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: "test-key",
      OPENAI_BASE_URL: `http://127.0.0.1:${llm.port}/v1`,
      OPENAI_MODEL: "slow-model",
      MOJULE_RUN_TIMEOUT_MS: "150",
    });
    try {
      assert.equal(app.health.runTimeoutMs, 150);
      // ⏱️ 未指定はサーバー既定でタイムアウトする。
      const byDefault = await postJson(app.base, "/api/run", {
        message: "こんにちは",
        recipe: slowRecipe(undefined),
      });
      assert.equal(byDefault.status, 504);
      assert.equal(byDefault.body.error.timeoutMs, 150);

      // 🚫 レシピ側の 0 は既定を打ち消して無制限になる。
      const disabled = await postJson(app.base, "/api/run", {
        message: "こんにちは",
        recipe: slowRecipe(0),
      });
      assert.equal(disabled.status, 200);
      assert.equal(disabled.body.timeoutMs, 0);

      // ⏳ 既定より長い個別指定も優先される。
      const longer = await postJson(app.base, "/api/run", {
        message: "こんにちは",
        recipe: slowRecipe(5000),
      });
      assert.equal(longer.status, 200);
      assert.equal(longer.body.timeoutMs, 5000);
    } finally {
      stopApp(app.child);
      llm.server.close();
    }
  });

  it("手動キャンセルは従来どおり cancelled で履歴に残らない", async () => {
    const llm = await startSlowLlm(1500);
    const app = await startApp(3257, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: "test-key",
      OPENAI_BASE_URL: `http://127.0.0.1:${llm.port}/v1`,
      OPENAI_MODEL: "slow-model",
      MOJULE_RUN_TIMEOUT_MS: "",
    });
    try {
      const job = await postJson(app.base, "/api/jobs", {
        message: "こんにちは",
        recipe: slowRecipe(10000),
      });
      assert.equal(job.status, 202);
      // ▶️ 実行開始を待ってからキャンセルする。
      await new Promise((resolve) => setTimeout(resolve, 300));
      const cancelled = await postJson(
        app.base,
        `/api/jobs/${job.body.job.id}/cancel`,
        {},
      );
      assert.equal(cancelled.status, 200);
      const finished = await waitForJob(app.base, job.body.job.id);
      assert.equal(finished.status, "cancelled");
      assert.equal(finished.error.code, "CANCELLED");
      // 📜 キャンセルは実行履歴に残らない（従来挙動）。
      const runs = await (await fetch(`${app.base}/api/runs`)).json();
      assert.equal(runs.total, 0);
    } finally {
      stopApp(app.child);
      llm.server.close();
    }
  });
});
