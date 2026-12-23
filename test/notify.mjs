// 🔔 実行結果の Webhook 通知テスト
// モックの受信サーバーを立て、実接続なしで送信内容を検証する。
// 既定は無効、失敗のみが対象で、入力・出力・秘密情報は含めない。
// 送信失敗やプライベート宛て拒否でも実行結果は壊れない。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdtempSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const SECRET = "notify-secret-do-not-leak";
const MESSAGE = "通知本文に入れてはいけない入力です";

// 🧪 通知の受信モック。受け取ったヘッダーと本文を記録する。
function startReceiver() {
  const received = [];
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      received.push({
        url: req.url,
        headers: req.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
      res.writeHead(204);
      res.end();
    });
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, received, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-notify-data-"));
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "test",
      MOJULE_LLM_ENABLED: "false",
      MOJULE_MAIL_ENABLED: "false",
      MOJULE_FETCH_ALLOWED_HOSTS: "",
      MOJULE_NOTIFY_WEBHOOK_URL: "",
      MOJULE_NOTIFY_ALLOW_PRIVATE: "false",
      RECIPES_FILE: path.join(dataDir, "recipes.json"),
      RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
      JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
      AUTH_FILE: path.join(dataDir, "auth.json"),
      WEBHOOK_TRIGGERS_FILE: path.join(dataDir, "triggers.json"),
      SCHEDULES_FILE: path.join(dataDir, "schedules.json"),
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

// 🏃 成功するレシピと、外部取得無効で必ず失敗するレシピを実行する。
async function runRecipe(base, failing) {
  const response = await fetch(`${base}/api/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message: MESSAGE,
      recipe: {
        id: failing ? "notify-failing" : "notify-ok",
        name: "Notify flow",
        description: "通知確認用レシピ",
        nodes: failing
          ? [
              { id: "in", moduleId: "input.message" },
              {
                id: "fetch",
                moduleId: "knowledge.fetch",
                config: { url: "https://example.com/data.txt" },
              },
              { id: "out", moduleId: "output.markdown" },
            ]
          : [
              { id: "in", moduleId: "input.message" },
              { id: "out", moduleId: "output.markdown" },
            ],
      },
    }),
  });
  return { status: response.status, body: await response.json() };
}

// ⏳ 通知は待たずに送られるため、受信を短く待ってから数える。
async function waitReceived(received, count) {
  for (let attempt = 0; attempt < 40 && received.length < count; attempt += 1)
    await new Promise((resolve) => setTimeout(resolve, 100));
  return received;
}

describe("run notification webhook", () => {
  it("失敗だけを署名付きで通知し、入力と秘密情報を含めない", async () => {
    const receiver = await startReceiver();
    const app = await startApp(3226, {
      MOJULE_NOTIFY_WEBHOOK_URL: `http://127.0.0.1:${receiver.port}/hook?token=${SECRET}`,
      MOJULE_NOTIFY_ALLOW_PRIVATE: "true",
      MOJULE_NOTIFY_WEBHOOK_SECRET: SECRET,
    });
    try {
      assert.equal(app.health.notify, "enabled");
      assert.equal(app.health.notifyEvents, "failed");
      // 💡 URL やシークレットは health に出さない。
      assert.ok(!JSON.stringify(app.health).includes(SECRET));

      const ok = await runRecipe(app.base, false);
      assert.equal(ok.status, 200);
      const failed = await runRecipe(app.base, true);
      assert.notEqual(failed.status, 200);

      await waitReceived(receiver.received, 1);
      // 💡 成功は対象外なので、届くのは失敗の 1 件だけ。
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.equal(receiver.received.length, 1);
      const [delivery] = receiver.received;
      assert.equal(delivery.headers["x-mojule-event"], "run.failed");
      const payload = JSON.parse(delivery.body);
      assert.equal(payload.event, "run.failed");
      assert.equal(payload.status, "failed");
      assert.equal(payload.recipeId, "notify-failing");
      assert.equal(payload.source, "manual");
      assert.equal(payload.mode, "demo");
      assert.ok(payload.runId);
      assert.ok(payload.error);
      // 🔐 入力メッセージとシークレットは本文に含めない。
      assert.ok(!delivery.body.includes(MESSAGE));
      assert.ok(!delivery.body.includes(SECRET));
      // 🔐 署名は本文の HMAC-SHA256 と一致する。
      const expected = `sha256=${createHmac("sha256", SECRET)
        .update(delivery.body)
        .digest("hex")}`;
      assert.equal(delivery.headers["x-mojule-signature"], expected);
    } finally {
      stopApp(app.child);
      receiver.server.close();
    }
  });

  it("all では成功も通知し、未設定では無効で何も送らない", async () => {
    const receiver = await startReceiver();
    const all = await startApp(3227, {
      MOJULE_NOTIFY_WEBHOOK_URL: `http://127.0.0.1:${receiver.port}/hook`,
      MOJULE_NOTIFY_ALLOW_PRIVATE: "true",
      MOJULE_NOTIFY_EVENTS: "all",
    });
    try {
      assert.equal(all.health.notifyEvents, "all");
      const ok = await runRecipe(all.base, false);
      assert.equal(ok.status, 200);
      await waitReceived(receiver.received, 1);
      assert.equal(receiver.received.length, 1);
      const payload = JSON.parse(receiver.received[0].body);
      assert.equal(payload.event, "run.succeeded");
      assert.equal(payload.status, "success");
      assert.equal(payload.runId, ok.body.runId);
      assert.ok(!receiver.received[0].body.includes(MESSAGE));
    } finally {
      stopApp(all.child);
    }

    const disabled = await startApp(3228, {});
    try {
      assert.equal(disabled.health.notify, "disabled");
      const failed = await runRecipe(disabled.base, true);
      assert.notEqual(failed.status, 200);
      await new Promise((resolve) => setTimeout(resolve, 300));
      assert.equal(receiver.received.length, 1);
    } finally {
      stopApp(disabled.child);
      receiver.server.close();
    }
  });

  it("プライベート宛ては既定で拒否され、実行結果は壊れない", async () => {
    const receiver = await startReceiver();
    // 💡 ALLOW_PRIVATE なしでは 127.0.0.1 宛てを送らない（SSRF 対策）。
    const guarded = await startApp(3229, {
      MOJULE_NOTIFY_WEBHOOK_URL: `http://127.0.0.1:${receiver.port}/hook`,
    });
    try {
      assert.equal(guarded.health.notify, "enabled");
      const failed = await runRecipe(guarded.base, true);
      assert.notEqual(failed.status, 200);
      const ok = await runRecipe(guarded.base, false);
      assert.equal(ok.status, 200);
      await new Promise((resolve) => setTimeout(resolve, 500));
      assert.equal(receiver.received.length, 0);
      // 📜 失敗は従来どおり履歴に残る。
      const runs = await (
        await fetch(`${guarded.base}/api/runs?status=failed`)
      ).json();
      assert.equal(runs.total, 1);
    } finally {
      stopApp(guarded.child);
      receiver.server.close();
    }
  });
});
