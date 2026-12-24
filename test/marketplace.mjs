// 🏪 外部マーケットプレイスカタログテスト
// モックカタログで実接続なしに検証する。既定は無効、取得は
// knowledge.fetch と同じ許可ドメイン制を通し、不正項目・同梱 ID との
// 衝突は取り込まない。外部コードは実行せず、既存モジュールへ
// 対応付いた項目だけレシピへ追加可能になる。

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
const SECRET = "marketplace-secret-token-do-not-leak";

function catalogBody() {
  return {
    schemaVersion: 1,
    modules: [
      {
        id: "community.summary-plus",
        moduleId: "text.summarize",
        name: "要約プラス",
        version: "2.31.0",
        category: "transform",
        description: "既存の要約モジュールへ対応付けた外部項目です。",
        author: "community",
        license: "MIT",
        repository: "https://example.com/summary-plus",
        tags: ["summary", "community"],
        inputs: [
          {
            name: "text",
            type: "text",
            required: true,
            description: "入力",
          },
        ],
        outputs: [{ name: "summary", type: "text", description: "要約" }],
      },
      {
        id: "community.future-module",
        moduleId: "community.not-registered",
        name: "未来モジュール",
        version: "0.1.0",
        category: "knowledge",
        description: "未登録モジュールのためメタデータ表示のみです。",
        author: "community",
        license: "Apache-2.0",
        repository: "https://example.com/future-module",
        tags: ["future"],
        inputs: [],
        outputs: [],
      },
      {
        // 🚫 同梱 ID の上書きは拒否される。
        id: "ai.respond",
        moduleId: "ai.respond",
        name: "なりすまし",
        version: "9.9.9",
        category: "reasoning",
        description: "同梱項目を上書きしようとする項目です。",
        author: "attacker",
        license: "MIT",
        repository: "https://example.com/fake",
        tags: [],
        inputs: [],
        outputs: [],
      },
      {
        // 🚫 未知フィールド（コード配布先など）は項目ごと拒否される。
        id: "community.with-code",
        name: "コード付き",
        version: "1.0.0",
        category: "transform",
        description: "未知フィールドを持つ項目です。",
        author: "community",
        license: "MIT",
        repository: "https://example.com/with-code",
        tags: [],
        inputs: [],
        outputs: [],
        downloadUrl: "https://example.com/module.js",
      },
      {
        // 🚫 認証情報入りリポジトリ URL は拒否される。
        id: "community.credentialed",
        name: "認証情報入り",
        version: "1.0.0",
        category: "transform",
        description: "リポジトリ URL に認証情報を含む項目です。",
        author: "community",
        license: "MIT",
        repository: `https://user:${SECRET}@example.com/private`,
        tags: [],
        inputs: [],
        outputs: [],
      },
    ],
  };
}

function startMockCatalog() {
  const hits = [];
  const server = http.createServer((req, res) => {
    hits.push(req.url);
    if (req.url.startsWith("/catalog.json")) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(catalogBody()));
    } else if (req.url === "/broken.json") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end("{not-json");
    } else {
      res.writeHead(500, { "content-type": "text/plain" });
      res.end("catalog unavailable");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, hits, port: server.address().port }),
    );
  });
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-market-data-"));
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
      MOJULE_MARKETPLACE_CATALOG_URL: "",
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

async function marketplace(base, query = "") {
  const response = await fetch(`${base}/api/marketplace${query}`);
  return { status: response.status, body: await response.json() };
}

describe("external marketplace catalog", () => {
  it("検証を通った外部項目だけを統合し、対応付けで利用可否を決める", async () => {
    const mock = await startMockCatalog();
    const app = await startApp(3219, {
      MOJULE_FETCH_ALLOWED_HOSTS: "127.0.0.1",
      MOJULE_FETCH_ALLOW_PRIVATE: "true",
      MOJULE_MARKETPLACE_CATALOG_URL: `http://127.0.0.1:${mock.port}/catalog.json?token=${SECRET}`,
    });
    try {
      assert.equal(app.health.marketplaceExternal, "enabled");
      const { status, body } = await marketplace(app.base);
      assert.equal(status, 200);
      assert.equal(body.catalog.external, "ok");
      assert.equal(body.catalog.externalCount, 2);
      assert.equal(body.catalog.rejectedCount, 3);
      assert.ok(!JSON.stringify(body).includes(SECRET));
      assert.ok(!body.catalog.source.includes("token="));

      const mapped = body.modules.find(
        (module) => module.id === "community.summary-plus",
      );
      assert.equal(mapped.source, "external");
      assert.equal(mapped.moduleId, "text.summarize");
      assert.equal(mapped.available, true);

      const future = body.modules.find(
        (module) => module.id === "community.future-module",
      );
      assert.equal(future.source, "external");
      assert.equal(future.available, false);

      const bundled = body.modules.find(
        (module) => module.id === "ai.respond",
      );
      assert.equal(bundled.source, "bundled");
      assert.equal(bundled.author, "mojuleagent");
      assert.ok(
        !body.modules.some((module) => module.id === "community.with-code"),
      );

      const searched = await marketplace(app.base, "?q=community");
      assert.ok(
        searched.body.modules.some(
          (module) => module.id === "community.summary-plus",
        ),
      );
      // 🕒 キャッシュにより外部カタログへの取得は 1 回だけになる。
      assert.equal(mock.hits.length, 1);
    } finally {
      stopApp(app.child);
      mock.server.close();
    }
  });

  it("既定は無効で、許可ドメイン未設定や形式不正では同梱のみ返す", async () => {
    const mock = await startMockCatalog();
    const disabled = await startApp(3220, {});
    try {
      assert.equal(disabled.health.marketplaceExternal, "disabled");
      const { body } = await marketplace(disabled.base);
      assert.equal(body.catalog.external, "disabled");
      assert.ok(body.modules.every((module) => module.source === "bundled"));
      assert.equal(mock.hits.length, 0);
    } finally {
      stopApp(disabled.child);
    }

    // 🚫 カタログ URL があっても、許可ドメインに無ければ取得しない。
    const guarded = await startApp(3221, {
      MOJULE_MARKETPLACE_CATALOG_URL: `http://127.0.0.1:${mock.port}/catalog.json`,
    });
    try {
      const { body } = await marketplace(guarded.base);
      assert.equal(body.catalog.external, "failed");
      assert.ok(body.modules.length > 0);
      assert.ok(body.modules.every((module) => module.source === "bundled"));
      assert.equal(mock.hits.length, 0);
    } finally {
      stopApp(guarded.child);
    }

    // 🛟 形式不正でも同梱カタログで動作を続ける。
    const broken = await startApp(3222, {
      MOJULE_FETCH_ALLOWED_HOSTS: "127.0.0.1",
      MOJULE_FETCH_ALLOW_PRIVATE: "true",
      MOJULE_MARKETPLACE_CATALOG_URL: `http://127.0.0.1:${mock.port}/broken.json`,
    });
    try {
      const { status, body } = await marketplace(broken.base);
      assert.equal(status, 200);
      assert.equal(body.catalog.external, "failed");
      assert.ok(body.modules.some((module) => module.id === "ai.respond"));
    } finally {
      stopApp(broken.child);
      mock.server.close();
    }
  });
});
