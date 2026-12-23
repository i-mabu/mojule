// 🌐 外部データ取得モジュールテスト
// モックの外部サーバーを立て、実接続なしで取得と SSRF 拒否を検証する。
// 許可ドメイン未設定では無効、許可外ドメイン・プライベート宛て・
// リダイレクト先のすり替え・サイズ超過・バイナリはすべて拒否される。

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
const SECRET = "fetch-secret-token-do-not-leak";

// 🧪 外部データ源のモック。リダイレクト・巨大応答・バイナリも返す。
function startMockSource() {
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(req.url);
    const port = server.address().port;
    if (req.url.startsWith("/data.txt")) {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.end("外部データの本文です。");
    } else if (req.url === "/redirect-self") {
      res.writeHead(302, { location: `http://127.0.0.1:${port}/data.txt` });
      res.end();
    } else if (req.url === "/redirect-away") {
      res.writeHead(302, { location: "http://example.com/data.txt" });
      res.end();
    } else if (req.url === "/big") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("x".repeat(4096));
    } else if (req.url === "/binary") {
      res.writeHead(200, { "content-type": "application/octet-stream" });
      res.end(Buffer.from([0x00, 0x01, 0x02]));
    } else {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, hits, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-fetch-data-"));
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
      MOJULE_FETCH_ALLOW_PRIVATE: "false",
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

async function runFetch(base, url) {
  const response = await fetch(`${base}/api/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      message: "要約してください",
      recipe: {
        id: "fetch-flow",
        name: "Fetch flow",
        description: "外部データ取得の確認用レシピ",
        nodes: [
          { id: "in", moduleId: "input.message" },
          { id: "fetch", moduleId: "knowledge.fetch", config: { url } },
          { id: "out", moduleId: "output.markdown" },
        ],
      },
    }),
  });
  return { status: response.status, body: await response.json() };
}

describe("knowledge.fetch", () => {
  it("許可ドメインのテキストを取得して入力へ付加する", async () => {
    const mock = await startMockSource();
    const app = await startApp(3216, {
      MOJULE_FETCH_ALLOWED_HOSTS: "127.0.0.1",
      MOJULE_FETCH_ALLOW_PRIVATE: "true",
      MOJULE_FETCH_MAX_BYTES: "1024",
    });
    try {
      assert.equal(app.health.fetch, "enabled");
      assert.equal(app.health.fetchAllowedHostCount, 1);
      const { status, body } = await runFetch(
        app.base,
        `http://127.0.0.1:${mock.port}/data.txt?token=${SECRET}`,
      );
      assert.equal(status, 200);
      assert.ok(body.output.markdown.includes("外部データの本文です。"));
      assert.ok(body.output.markdown.includes("要約してください"));
      const step = body.steps.find(
        (entry) => entry.moduleId === "knowledge.fetch",
      );
      assert.equal(step.output.status, 200);
      // 🔐 クエリ（トークン等）は取得元表示にも履歴にも残さない。
      assert.ok(!step.output.source.includes(SECRET));
      assert.ok(!JSON.stringify(body).includes(SECRET));

      // 🚫 許可外ドメインは取得前に拒否される。
      const away = await runFetch(app.base, "http://example.com/data.txt");
      assert.notEqual(away.status, 200);
      assert.ok(!JSON.stringify(away.body).includes(SECRET));

      // 🚫 リダイレクト先が許可外なら追わない。
      const redirected = await runFetch(
        app.base,
        `http://127.0.0.1:${mock.port}/redirect-away`,
      );
      assert.notEqual(redirected.status, 200);

      // 🚫 サイズ上限とバイナリ応答は拒否される。
      const big = await runFetch(
        app.base,
        `http://127.0.0.1:${mock.port}/big`,
      );
      assert.notEqual(big.status, 200);
      const binary = await runFetch(
        app.base,
        `http://127.0.0.1:${mock.port}/binary`,
      );
      assert.notEqual(binary.status, 200);

      // 🚫 認証情報入り URL と http/https 以外は検証で弾かれる。
      const validate = async (url) => {
        const response = await fetch(`${app.base}/api/recipes/validate`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id: "fetch-validate",
            name: "Fetch validate",
            description: "URL 検証用",
            nodes: [
              { id: "in", moduleId: "input.message" },
              { id: "fetch", moduleId: "knowledge.fetch", config: { url } },
            ],
          }),
        });
        return { status: response.status, body: await response.json() };
      };
      const credentialed = await validate(
        `http://user:${SECRET}@127.0.0.1:${mock.port}/data.txt`,
      );
      assert.equal(credentialed.status, 422);
      assert.ok(
        credentialed.body.issues.some((issue) =>
          /credentials/.test(issue),
        ),
      );
      const scheme = await validate("file:///etc/passwd");
      assert.equal(scheme.status, 422);
    } finally {
      stopApp(app.child);
      mock.server.close();
    }
  });

  it("許可ドメイン未設定では無効で、プライベート宛ては拒否される", async () => {
    const mock = await startMockSource();
    // 💡 既定（許可リスト空）ではモジュール自体がエラーになる。
    const disabled = await startApp(3217, {});
    try {
      assert.equal(disabled.health.fetch, "disabled");
      assert.equal(disabled.health.fetchAllowedHostCount, 0);
      const { status } = await runFetch(
        disabled.base,
        `http://127.0.0.1:${mock.port}/data.txt`,
      );
      assert.notEqual(status, 200);
      assert.equal(mock.hits.length, 0);
    } finally {
      stopApp(disabled.child);
    }

    // 💡 許可ドメインに載っていても、プライベート宛ては既定で拒否する。
    const guarded = await startApp(3218, {
      MOJULE_FETCH_ALLOWED_HOSTS: "127.0.0.1",
    });
    try {
      assert.equal(guarded.health.fetch, "enabled");
      const direct = await runFetch(
        guarded.base,
        `http://127.0.0.1:${mock.port}/data.txt`,
      );
      assert.notEqual(direct.status, 200);
      assert.equal(mock.hits.length, 0);
    } finally {
      stopApp(guarded.child);
      mock.server.close();
    }
  });
});
