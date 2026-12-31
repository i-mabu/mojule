// 🔑 APIキー一覧の検索拡充2のテスト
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
const PORT = 3283;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search2-"));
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

describe("api key list search 2", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      createdYear: "2026",
      excludeCreatedYear: "2025",
      minScopes: "2",
      maxScopes: "4",
      minNameLength: "3",
      maxNameLength: "20",
      revokedFrom: "2026-01-02",
      revokedTo: "2026-01-03",
      sort: "prefix-asc",
    });
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("minScopes"), "2");
    assert.equal(params.get("maxScopes"), "4");
    assert.equal(params.get("minNameLength"), "3");
    assert.equal(params.get("maxNameLength"), "20");
    assert.ok(params.get("revokedFrom"));
    assert.ok(params.get("revokedTo"));
    assert.equal(params.get("sort"), "prefix-asc");
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾・逆転の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        createdYear: "2026",
        excludeCreatedYear: "2025",
        minScopes: "1",
        maxScopes: "3",
        minNameLength: "2",
        revokedFrom: "2026-01-01",
      }),
      5,
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        createdYear: "2026",
        excludeCreatedYear: "2026",
      }),
      "createdYear",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        minScopes: "3",
        maxScopes: "1",
      }),
      "scopes",
    );
    assert.equal(
      apiKeyListFilterError({ ...emptyApiKeyListFilters, maxScopes: "5" }),
      "scopes",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        minNameLength: "10",
        maxNameLength: "2",
      }),
      "nameLength",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        status: "active",
        revokedFrom: "2026-01-01",
      }),
      "revokedPeriod",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        revokedFrom: "2026-01-03",
        revokedTo: "2026-01-02",
      }),
      "revokedPeriod",
    );
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの発行年で絞り込み",
      "発行年すべて",
      "除外発行年で絞り込み",
      "除外発行年なし",
      "APIキーのスコープ数の下限",
      "スコープ数下限",
      "APIキーのスコープ数の上限",
      "スコープ数上限",
      "APIキーの名前の最小文字数",
      "APIキーの名前の最大文字数",
      "APIキー失効開始日",
      "APIキー失効終了日",
      "接頭辞の昇順",
      "接頭辞の降順",
      "失効済みを優先",
      "有効を優先",
      "発行年と除外発行年は違うものにしてください。",
      "スコープ数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充2の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search2-owner@example.com",
        password: "password-123",
        name: "Search2 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "A", scopes: ["read"] },
      { name: "Beta Writer", scopes: ["write"] },
      { name: "Gamma Admin Key", scopes: ["admin"] },
      { name: "Delta", scopes: ["run", "write"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🚫 Beta だけ失効させる。
    const revoked = await api(
      `/api/workspace/api-keys/${issued[1].key.id}`,
      { method: "DELETE", headers: { cookie } },
    );
    assert.equal(revoked.status, 200);

    const all = await api("/api/workspace/api-keys", { headers: { cookie } });
    assert.equal(all.status, 200);
    const year = new Date(all.body.keys[0].createdAt).getUTCFullYear();
    assert.deepEqual(all.body.years, [{ year, count: 4 }]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    // 🗓️ 発行年と除外発行年。
    const byYear = await api(`/api/workspace/api-keys?createdYear=${year}`, {
      headers: { cookie },
    });
    assert.equal(byYear.body.total, 4);
    const excludedYear = await api(
      `/api/workspace/api-keys?excludeCreatedYear=${year}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludedYear.body), []);

    // 🔑 スコープ数の範囲。admin は全スコープ（4）として数える。
    const scopes = await api(
      "/api/workspace/api-keys?minScopes=2&maxScopes=4",
      { headers: { cookie } },
    );
    assert.deepEqual(names(scopes.body), [
      "Beta Writer",
      "Gamma Admin Key",
      "Delta",
    ]);
    const oneScope = await api("/api/workspace/api-keys?maxScopes=1", {
      headers: { cookie },
    });
    assert.deepEqual(names(oneScope.body), ["A"]);

    // 🔤 名前の文字数の範囲。
    const nameLength = await api(
      "/api/workspace/api-keys?minNameLength=5&maxNameLength=11",
      { headers: { cookie } },
    );
    assert.deepEqual(names(nameLength.body), ["Beta Writer", "Delta"]);

    // 🚫 失効期間。未失効は期間指定で除く。
    const revokedPeriod = await api(
      `/api/workspace/api-keys?revokedFrom=${encodeURIComponent(
        new Date(Date.now() - 60_000).toISOString(),
      )}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(revokedPeriod.body), ["Beta Writer"]);

    // ↕️ 接頭辞・名前文字数・失効／有効優先の並び順。
    const prefixAsc = await api("/api/workspace/api-keys?sort=prefix-asc", {
      headers: { cookie },
    });
    const prefixes = prefixAsc.body.keys.map((key) => key.prefix);
    assert.deepEqual(prefixes, [...prefixes].sort((a, b) => a.localeCompare(b, "ja", { sensitivity: "base" })));
    const prefixDesc = await api("/api/workspace/api-keys?sort=prefix-desc", {
      headers: { cookie },
    });
    assert.deepEqual(names(prefixDesc.body), [...names(prefixAsc.body)].reverse());
    const shortest = await api(
      "/api/workspace/api-keys?sort=name-length-asc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(shortest.body), [
      "A",
      "Delta",
      "Beta Writer",
      "Gamma Admin Key",
    ]);
    const longest = await api(
      "/api/workspace/api-keys?sort=name-length-desc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(longest.body), [...names(shortest.body)].reverse());
    const revokedFirst = await api(
      "/api/workspace/api-keys?sort=revoked-first",
      { headers: { cookie } },
    );
    assert.equal(revokedFirst.body.keys[0].name, "Beta Writer");
    const activeFirst = await api(
      "/api/workspace/api-keys?sort=active-first",
      { headers: { cookie } },
    );
    assert.equal(activeFirst.body.keys.at(-1).name, "Beta Writer");

    // ⚠️ 矛盾・逆転・不正な条件は 400。
    for (const query of [
      `createdYear=${year}&excludeCreatedYear=${year}`,
      "minScopes=3&maxScopes=1",
      "maxScopes=5",
      "minNameLength=10&maxNameLength=2",
      "status=active&revokedFrom=2026-01-01T00:00:00.000Z",
      "revokedFrom=2026-01-03T00:00:00.000Z&revokedTo=2026-01-02T00:00:00.000Z",
      "createdYear=1800",
      "sort=nope",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
