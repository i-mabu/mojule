// 🤖 LLM フォールバックテスト
// モックの OpenAI 互換サーバーを立て、実接続なしで切り替えを検証する。
// 主モデル失敗時に予備モデル／予備接続先へ切り替わり、
// 応答モデルが履歴に残り、API キーがどこにも出ないことを固定する。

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
const SECRET = "test-secret-key-do-not-leak";

// 🧪 モデル名で成否を切り替えるモック。受け取ったモデルと認証ヘッダーを記録する。
function startMockLlm(okModels) {
  const received = [];
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
    });
    req.on("end", () => {
      const parsed = JSON.parse(body || "{}");
      received.push({
        model: parsed.model,
        authorization: req.headers.authorization,
      });
      if (!okModels.includes(parsed.model)) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "mock failure" }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          choices: [
            { message: { content: `${parsed.model} の回答です` } },
          ],
        }),
      );
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, received, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-llm-data-"));
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "test",
      MOJULE_MAIL_ENABLED: "false",
      RECIPES_FILE: path.join(dataDir, "recipes.json"),
      RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
      JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
      AUTH_FILE: path.join(dataDir, "auth.json"),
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

async function ask(base) {
  const response = await fetch(`${base}/api/ask`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "こんにちは" }),
  });
  return { status: response.status, body: await response.json() };
}

describe("llm fallback", () => {
  it("主モデル失敗時に予備モデルへ切り替わり、履歴にモデルが残る", async () => {
    const mock = await startMockLlm(["backup-model"]);
    const app = await startApp(3213, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: SECRET,
      OPENAI_BASE_URL: `http://127.0.0.1:${mock.port}/v1`,
      OPENAI_MODEL: "primary-model",
      MOJULE_LLM_FALLBACK_MODELS: "backup-model",
    });
    try {
      assert.equal(app.health.llm, "enabled");
      assert.equal(app.health.llmModel, "primary-model");
      assert.equal(app.health.llmFallbackCount, 1);
      const { status, body } = await ask(app.base);
      assert.equal(status, 200);
      assert.equal(body.mode, "llm");
      assert.ok(body.answer.includes("backup-model"));
      assert.deepEqual(
        mock.received.map((entry) => entry.model),
        ["primary-model", "backup-model"],
      );
      // 🔐 キーはモックへの認証ヘッダーにだけ使われ、応答・履歴には出ない。
      assert.ok(
        mock.received.every(
          (entry) => entry.authorization === `Bearer ${SECRET}`,
        ),
      );
      assert.ok(!JSON.stringify(body).includes(SECRET));
      const detail = await (
        await fetch(`${app.base}/api/runs/${body.runId}`)
      ).json();
      const step = detail.run.result.steps.find(
        (entry) => entry.moduleId === "ai.respond",
      );
      assert.equal(step.output.model, "backup-model");
      assert.equal(step.output.fallback, true);
      assert.ok(!JSON.stringify(detail).includes(SECRET));
    } finally {
      stopApp(app.child);
      mock.server.close();
    }
  });

  it("別接続先への切り替えと、全失敗時のエラーにキーを含めない", async () => {
    const primary = await startMockLlm([]);
    const fallback = await startMockLlm(["other-model"]);
    const app = await startApp(3214, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: SECRET,
      OPENAI_BASE_URL: `http://127.0.0.1:${primary.port}/v1`,
      OPENAI_MODEL: "primary-model",
      MOJULE_LLM_FALLBACK_BASE_URL: `http://127.0.0.1:${fallback.port}/v1`,
      MOJULE_LLM_FALLBACK_MODEL: "other-model",
    });
    try {
      const { status, body } = await ask(app.base);
      assert.equal(status, 200);
      assert.ok(body.answer.includes("other-model"));
      assert.ok(!JSON.stringify(body).includes(SECRET));
    } finally {
      stopApp(app.child);
      primary.server.close();
      fallback.server.close();
    }

    const dead = await startMockLlm([]);
    const failing = await startApp(3215, {
      MOJULE_LLM_ENABLED: "true",
      OPENAI_API_KEY: SECRET,
      OPENAI_BASE_URL: `http://127.0.0.1:${dead.port}/v1`,
      OPENAI_MODEL: "primary-model",
      MOJULE_LLM_FALLBACK_MODELS: "backup-model",
    });
    try {
      const { status, body } = await ask(failing.base);
      assert.notEqual(status, 200);
      assert.ok(!JSON.stringify(body).includes(SECRET));
    } finally {
      stopApp(failing.child);
      dead.server.close();
    }
  });
});
