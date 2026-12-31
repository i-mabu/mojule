// 🔑 APIキー一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立てる。
// 秘密値は応答へ含まれないことも確認する（値は出力しない）。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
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
const source = read("client/src/api-key-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeApiKeyListFilterCount,
  apiKeyListFilterError,
  apiKeyListParams,
  apiKeyListPeriodRange,
  emptyApiKeyListFilters,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3264;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-keys-data-"));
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
async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers };
}
function sessionCookie(response) {
  return response.headers.get("set-cookie")?.split(";")[0] || "";
}

describe("api key list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams(
      {
        ...emptyApiKeyListFilters,
        query: "  alpha  ",
        scope: "write",
        status: "active",
        rateLimit: "limited",
        sort: "name-desc",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("scope"), "write");
    assert.equal(params.get("status"), "active");
    assert.equal(params.get("rateLimit"), "limited");
    assert.equal(params.get("sort"), "name-desc");
    assert.ok(params.get("createdFrom"));
    assert.ok(params.get("createdTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeApiKeyListFilterCount(emptyApiKeyListFilters), 0);
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        query: "x",
        scope: "read",
        status: "revoked",
        rateLimit: "unlimited",
        sort: "created-desc",
        from: "2026-01-01",
        to: "2026-01-02",
      }),
      6,
    );
    assert.deepEqual(apiKeyListPeriodRange("last7", new Date(2026, 0, 8, 12)), {
      from: "2026-01-02",
      to: "2026-01-08",
    });
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキー検索",
      "APIキーのスコープで絞り込み",
      "APIキーの状態で絞り込み",
      "APIキーのレート制限で絞り込み",
      "APIキーの並び順",
      "APIキーの発行期間プリセット",
      "条件に合うAPIキーはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("apiKeyListParams(filters"));
    assert.ok(app.includes("refreshApiKeys(debouncedApiKeyFilters)"));
  });

  it("APIキー一覧 API が絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-filter-owner@example.com",
        password: "password-123",
        name: "Key Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Reader", scopes: ["read"] },
      { name: "Beta Writer", scopes: ["write"], rateLimitPerMinute: 5 },
      { name: "Gamma Admin", scopes: ["admin"], rateLimitPerMinute: 10 },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    const revoked = await api(
      `/api/workspace/api-keys/${issued[2].key.id}`,
      { method: "DELETE", headers: { cookie } },
    );
    assert.equal(revoked.status, 200);

    const all = await api("/api/workspace/api-keys", { headers: { cookie } });
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    assert.deepEqual(all.body.statuses, [
      { status: "active", count: 2 },
      { status: "revoked", count: 1 },
    ]);
    assert.deepEqual(
      all.body.scopes.find((entry) => entry.scope === "admin"),
      { scope: "admin", count: 1 },
    );
    // 📌 条件なしは従来どおり発行の古い順で、秘密値は含まない。
    assert.equal(all.body.keys[0].name, "Alpha Reader");
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    const byKeyword = await api("/api/workspace/api-keys?q=beta", {
      headers: { cookie },
    });
    assert.deepEqual(
      byKeyword.body.keys.map((key) => key.name),
      ["Beta Writer"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.scopes, all.body.scopes);

    const byScope = await api("/api/workspace/api-keys?scope=write", {
      headers: { cookie },
    });
    assert.deepEqual(
      byScope.body.keys.map((key) => key.name),
      ["Beta Writer", "Gamma Admin"],
    );

    const byStatus = await api("/api/workspace/api-keys?status=active", {
      headers: { cookie },
    });
    assert.deepEqual(
      byStatus.body.keys.map((key) => key.name),
      ["Alpha Reader", "Beta Writer"],
    );

    const limited = await api("/api/workspace/api-keys?rateLimit=limited", {
      headers: { cookie },
    });
    assert.deepEqual(
      limited.body.keys.map((key) => key.name),
      ["Beta Writer", "Gamma Admin"],
    );
    const unlimited = await api(
      "/api/workspace/api-keys?rateLimit=unlimited",
      { headers: { cookie } },
    );
    assert.deepEqual(
      unlimited.body.keys.map((key) => key.name),
      ["Alpha Reader"],
    );

    const sorted = await api("/api/workspace/api-keys?sort=name-desc", {
      headers: { cookie },
    });
    assert.deepEqual(
      sorted.body.keys.map((key) => key.name),
      ["Gamma Admin", "Beta Writer", "Alpha Reader"],
    );

    const page = await api("/api/workspace/api-keys?limit=1&offset=1", {
      headers: { cookie },
    });
    assert.equal(page.body.keys.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api("/api/workspace/api-keys?status=nope", {
      headers: { cookie },
    });
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/workspace/api-keys?bogus=1", {
      headers: { cookie },
    });
    assert.equal(unknown.status, 400);
  });
});
