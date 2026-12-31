// 🔑 APIキー一覧の検索拡充のテスト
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
  emptyApiKeyListFilters,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3274;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search-"));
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
const names = (body) => body.keys.map((key) => key.name);

describe("api key list search", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      query: '  alpha -beta "gamma delta" ',
      match: "name",
      excludeScope: "admin",
      minRateLimit: "5",
      maxRateLimit: "50",
      usage: "used",
      sort: "relevance",
      lastUsedFrom: "2026-01-02",
      lastUsedTo: "2026-01-03",
    });
    assert.equal(params.get("q"), 'alpha -beta "gamma delta"');
    assert.equal(params.get("match"), "name");
    assert.equal(params.get("excludeScope"), "admin");
    assert.equal(params.get("minRateLimit"), "5");
    assert.equal(params.get("maxRateLimit"), "50");
    assert.equal(params.get("hasLastUsed"), "true");
    assert.equal(params.get("sort"), "relevance");
    assert.ok(params.get("lastUsedFrom"));
    assert.ok(params.get("lastUsedTo"));
    assert.equal(
      apiKeyListParams({ ...emptyApiKeyListFilters, usage: "unused" }).get(
        "hasLastUsed",
      ),
      "false",
    );
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾・逆転の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        match: "prefix",
        excludeScope: "write",
        minRateLimit: "1",
        maxRateLimit: "9",
        usage: "unused",
        lastUsedFrom: "2026-01-01",
      }),
      5,
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        scope: "read",
        excludeScope: "read",
      }),
      "scope",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        minRateLimit: "50",
        maxRateLimit: "5",
      }),
      "rateLimit",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        rateLimit: "unlimited",
        minRateLimit: "5",
      }),
      "rateLimit",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        usage: "unused",
        lastUsedFrom: "2026-01-01",
      }),
      "lastUsedPeriod",
    );
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキー検索の対象",
      "除外スコープで絞り込み",
      "APIキーのレート制限の下限",
      "APIキーのレート制限の上限",
      "APIキーの利用有無で絞り込み",
      "APIキー最終利用開始日",
      "APIキー最終利用終了日",
      "スコープと除外スコープは違うものにしてください。",
      "レート制限の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search-owner@example.com",
        password: "password-123",
        name: "Search Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Reader", scopes: ["read"] },
      { name: "Beta Writer", scopes: ["write"], rateLimitPerMinute: 5 },
      { name: "Gamma Admin", scopes: ["admin"], rateLimitPerMinute: 50 },
      {
        name: "Delta Runner",
        scopes: ["run", "write"],
        rateLimitPerMinute: 20,
      },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🕒 Alpha だけ実際に使って最終利用を記録する。
    const used = await api("/api/recipes", {
      headers: { authorization: `Bearer ${issued[0].token}` },
    });
    assert.equal(used.status, 200);

    // ⏳ 最終利用の記録は非同期なので、反映されるまで少し待つ。
    let all;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      all = await api("/api/workspace/api-keys", { headers: { cookie } });
      if (all.body.usages?.[0]?.count === 1) break;
      await new Promise((resolve) => setTimeout(resolve, 125));
    }
    assert.equal(all.status, 200);
    assert.deepEqual(all.body.rateLimits, [
      { rateLimit: "limited", count: 3 },
      { rateLimit: "unlimited", count: 1 },
    ]);
    assert.deepEqual(all.body.usages, [
      { usage: "used", count: 1 },
      { usage: "unused", count: 3 },
    ]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    // 🔎 複数語はすべて含むもの、-語は除外、引用句はそのままの並び。
    const multi = await api(
      `/api/workspace/api-keys?q=${encodeURIComponent("beta writer")}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(multi.body), ["Beta Writer"]);
    const negated = await api(
      `/api/workspace/api-keys?q=${encodeURIComponent("write -beta")}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(negated.body), ["Gamma Admin", "Delta Runner"]);
    const quoted = await api(
      `/api/workspace/api-keys?q=${encodeURIComponent('"gamma admin"')}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(quoted.body), ["Gamma Admin"]);

    // 🎯 検索対象を名前だけにするとスコープ語では当たらない。
    const byScopeWord = await api("/api/workspace/api-keys?q=admin", {
      headers: { cookie },
    });
    assert.deepEqual(names(byScopeWord.body), ["Gamma Admin"]);
    const nameOnly = await api(
      "/api/workspace/api-keys?q=admin&match=name",
      { headers: { cookie } },
    );
    assert.deepEqual(names(nameOnly.body), ["Gamma Admin"]);
    const scopeOnly = await api(
      "/api/workspace/api-keys?q=writer&match=scope",
      { headers: { cookie } },
    );
    assert.deepEqual(names(scopeOnly.body), []);

    // 🚫 除外スコープ。admin は全スコープを持つので write 除外で消える。
    const excluded = await api(
      "/api/workspace/api-keys?excludeScope=write",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excluded.body), ["Alpha Reader"]);

    // ⏱️ レート制限の値の範囲。制限なしは範囲指定で除く。
    const ranged = await api(
      "/api/workspace/api-keys?minRateLimit=10&maxRateLimit=50",
      { headers: { cookie } },
    );
    assert.deepEqual(names(ranged.body), ["Gamma Admin", "Delta Runner"]);

    // 🕒 利用有無と最終利用期間。
    const usedOnly = await api("/api/workspace/api-keys?hasLastUsed=true", {
      headers: { cookie },
    });
    assert.deepEqual(names(usedOnly.body), ["Alpha Reader"]);
    const unusedOnly = await api(
      "/api/workspace/api-keys?hasLastUsed=false",
      { headers: { cookie } },
    );
    assert.deepEqual(names(unusedOnly.body), [
      "Beta Writer",
      "Gamma Admin",
      "Delta Runner",
    ]);
    const recent = await api(
      `/api/workspace/api-keys?lastUsedFrom=${encodeURIComponent(
        new Date(Date.now() - 60_000).toISOString(),
      )}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(recent.body), ["Alpha Reader"]);

    // ↕️ 関連度・レート制限・スコープ数の並び順。
    const relevance = await api(
      "/api/workspace/api-keys?q=reader&sort=relevance",
      { headers: { cookie } },
    );
    assert.deepEqual(names(relevance.body), ["Alpha Reader"]);
    const rateAsc = await api(
      "/api/workspace/api-keys?sort=rate-limit-asc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(rateAsc.body), [
      "Beta Writer",
      "Delta Runner",
      "Gamma Admin",
      "Alpha Reader",
    ]);
    const rateDesc = await api(
      "/api/workspace/api-keys?sort=rate-limit-desc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(rateDesc.body), [
      "Gamma Admin",
      "Delta Runner",
      "Beta Writer",
      "Alpha Reader",
    ]);
    const scopesDesc = await api("/api/workspace/api-keys?sort=scopes-desc", {
      headers: { cookie },
    });
    assert.equal(scopesDesc.body.keys[0].name, "Gamma Admin");
    assert.equal(scopesDesc.body.keys.at(-1).name, "Alpha Reader");

    // ⚠️ 矛盾・逆転・不正な条件は 400。
    for (const query of [
      "scope=read&excludeScope=read",
      "minRateLimit=50&maxRateLimit=5",
      "rateLimit=unlimited&minRateLimit=5",
      "hasLastUsed=false&lastUsedFrom=2026-01-01T00:00:00.000Z",
      "match=nope",
      "hasLastUsed=yes",
      "minRateLimit=0",
      "sort=nope",
    ]) {
      const invalid = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
