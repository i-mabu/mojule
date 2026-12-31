// 🔑 APIキー一覧の検索拡充3のテスト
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
const PORT = 3292;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search3-"));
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

describe("api key list search 3", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      lifecycle: "active-used",
      excludeLifecycle: "revoked-unused",
      access: "admin",
      excludeAccess: "read",
      lastUsedYear: "2026",
      excludeLastUsedYear: "2025",
      revokedYear: "2026",
      excludeRevokedYear: "2024",
      sort: "access-desc",
    });
    assert.equal(params.get("lifecycle"), "active-used");
    assert.equal(params.get("excludeLifecycle"), "revoked-unused");
    assert.equal(params.get("access"), "admin");
    assert.equal(params.get("excludeAccess"), "read");
    assert.equal(params.get("lastUsedYear"), "2026");
    assert.equal(params.get("excludeLastUsedYear"), "2025");
    assert.equal(params.get("revokedYear"), "2026");
    assert.equal(params.get("excludeRevokedYear"), "2024");
    assert.equal(params.get("sort"), "access-desc");
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        lifecycle: "active-used",
        excludeLifecycle: "revoked-unused",
        access: "admin",
        excludeAccess: "read",
        lastUsedYear: "2026",
        excludeLastUsedYear: "2025",
        revokedYear: "2026",
        excludeRevokedYear: "2024",
      }),
      8,
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        lifecycle: "active-used",
        excludeLifecycle: "active-used",
      }),
      "lifecycle",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        lifecycle: "revoked-used",
        status: "active",
      }),
      "lifecycle",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        lifecycle: "active-unused",
        usage: "used",
      }),
      "lifecycle",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        access: "admin",
        excludeAccess: "admin",
      }),
      "access",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        lastUsedYear: "2026",
        excludeLastUsedYear: "2026",
      }),
      "lastUsedYear",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        usage: "unused",
        lastUsedYear: "2026",
      }),
      "lastUsedYear",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        revokedYear: "2026",
        excludeRevokedYear: "2026",
      }),
      "revokedYear",
    );
    assert.equal(
      apiKeyListFilterError({
        ...emptyApiKeyListFilters,
        status: "active",
        revokedYear: "2026",
      }),
      "revokedYear",
    );
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの複合区分で絞り込み",
      "複合区分すべて",
      "有効・利用あり",
      "有効・未使用",
      "失効済み・利用あり",
      "失効済み・未使用",
      "除外複合区分で絞り込み",
      "除外複合区分なし",
      "APIキーの権限区分で絞り込み",
      "権限区分すべて",
      "読み取りのみ",
      "除外権限区分で絞り込み",
      "除外権限区分なし",
      "APIキーの最終利用年で絞り込み",
      "最終利用年すべて",
      "除外最終利用年で絞り込み",
      "除外最終利用年なし",
      "APIキーの失効年で絞り込み",
      "失効年すべて",
      "除外失効年で絞り込み",
      "除外失効年なし",
      "IDの昇順",
      "IDの降順",
      "失効の新しい順",
      "失効の古い順",
      "複合区分順",
      "権限の強い順",
      "権限の弱い順",
      "複合区分と状態・利用有無・除外複合区分を確認してください。",
      "権限区分と除外権限区分は違うものにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充3の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search3-owner@example.com",
        password: "password-123",
        name: "Search3 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Read", scopes: ["read"] },
      { name: "Beta Writer", scopes: ["write"] },
      { name: "Gamma Admin", scopes: ["admin"] },
      { name: "Delta Runner", scopes: ["run"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🕒 Alpha と Beta だけ実際に使って最終利用を記録する。
    for (const index of [0, 1]) {
      const used = await api("/api/recipes", {
        headers: { authorization: `Bearer ${issued[index].token}` },
      });
      assert.equal(used.status, 200);
    }
    // 🚫 Beta（利用あり）と Delta（未使用）を失効させる。
    for (const index of [1, 3]) {
      const revoked = await api(
        `/api/workspace/api-keys/${issued[index].key.id}`,
        { method: "DELETE", headers: { cookie } },
      );
      assert.equal(revoked.status, 200);
    }

    // ⏳ 最終利用の記録は非同期なので、反映されるまで少し待つ。
    let all;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      all = await api("/api/workspace/api-keys", { headers: { cookie } });
      if (all.body.usages?.[0]?.count === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 125));
    }
    assert.equal(all.status, 200);
    const year = new Date().getUTCFullYear();
    assert.deepEqual(all.body.lifecycles, [
      { lifecycle: "active-used", count: 1 },
      { lifecycle: "active-unused", count: 1 },
      { lifecycle: "revoked-used", count: 1 },
      { lifecycle: "revoked-unused", count: 1 },
    ]);
    assert.deepEqual(all.body.accesses, [
      { access: "admin", count: 1 },
      { access: "write", count: 1 },
      { access: "run", count: 1 },
      { access: "read", count: 1 },
    ]);
    assert.deepEqual(all.body.lastUsedYears, [{ year, count: 2 }]);
    assert.deepEqual(all.body.revokedYears, [{ year, count: 2 }]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    // 🔀 複合区分と除外複合区分。
    const lifecycle = await api(
      "/api/workspace/api-keys?lifecycle=revoked-used",
      { headers: { cookie } },
    );
    assert.deepEqual(names(lifecycle.body), ["Beta Writer"]);
    const excludeLifecycle = await api(
      "/api/workspace/api-keys?excludeLifecycle=active-unused",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeLifecycle.body), [
      "Alpha Read",
      "Beta Writer",
      "Delta Runner",
    ]);

    // 🛡️ 権限区分と除外権限区分。write / run は read を含んでも区分は強い方。
    const access = await api("/api/workspace/api-keys?access=write", {
      headers: { cookie },
    });
    assert.deepEqual(names(access.body), ["Beta Writer"]);
    const excludeAccess = await api(
      "/api/workspace/api-keys?excludeAccess=admin",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeAccess.body), [
      "Alpha Read",
      "Beta Writer",
      "Delta Runner",
    ]);

    // 🗓️ 最終利用年・失効年とその除外。記録が無いキーは除外年で残る。
    const lastUsedYear = await api(
      `/api/workspace/api-keys?lastUsedYear=${year}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(lastUsedYear.body), ["Alpha Read", "Beta Writer"]);
    const excludeLastUsedYear = await api(
      `/api/workspace/api-keys?excludeLastUsedYear=${year}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeLastUsedYear.body), [
      "Gamma Admin",
      "Delta Runner",
    ]);
    const revokedYear = await api(
      `/api/workspace/api-keys?revokedYear=${year}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(revokedYear.body), ["Beta Writer", "Delta Runner"]);
    const excludeRevokedYear = await api(
      `/api/workspace/api-keys?excludeRevokedYear=${year}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeRevokedYear.body), [
      "Alpha Read",
      "Gamma Admin",
    ]);

    // ↕️ ID・失効日時・複合区分・権限区分の並び順。
    const idAsc = await api("/api/workspace/api-keys?sort=id-asc", {
      headers: { cookie },
    });
    const ids = idAsc.body.keys.map((key) => key.id);
    assert.deepEqual(ids, [...ids].sort());
    const idDesc = await api("/api/workspace/api-keys?sort=id-desc", {
      headers: { cookie },
    });
    assert.deepEqual(names(idDesc.body), [...names(idAsc.body)].reverse());
    const revokedDesc = await api(
      "/api/workspace/api-keys?sort=revoked-desc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(revokedDesc.body), [
      "Delta Runner",
      "Beta Writer",
      "Alpha Read",
      "Gamma Admin",
    ]);
    const revokedAsc = await api("/api/workspace/api-keys?sort=revoked-asc", {
      headers: { cookie },
    });
    assert.deepEqual(names(revokedAsc.body), [
      "Beta Writer",
      "Delta Runner",
      "Alpha Read",
      "Gamma Admin",
    ]);
    const lifecycleSort = await api(
      "/api/workspace/api-keys?sort=lifecycle",
      { headers: { cookie } },
    );
    assert.deepEqual(names(lifecycleSort.body), [
      "Alpha Read",
      "Gamma Admin",
      "Beta Writer",
      "Delta Runner",
    ]);
    const accessDesc = await api(
      "/api/workspace/api-keys?sort=access-desc",
      { headers: { cookie } },
    );
    assert.deepEqual(names(accessDesc.body), [
      "Gamma Admin",
      "Beta Writer",
      "Delta Runner",
      "Alpha Read",
    ]);
    const accessAsc = await api("/api/workspace/api-keys?sort=access-asc", {
      headers: { cookie },
    });
    assert.deepEqual(names(accessAsc.body), [...names(accessDesc.body)].reverse());

    // ⚠️ 矛盾・不正な条件は 400。
    for (const query of [
      "lifecycle=active-used&excludeLifecycle=active-used",
      "lifecycle=revoked-used&status=active",
      "lifecycle=active-unused&hasLastUsed=true",
      "access=admin&excludeAccess=admin",
      `lastUsedYear=${year}&excludeLastUsedYear=${year}`,
      `hasLastUsed=false&lastUsedYear=${year}`,
      `revokedYear=${year}&excludeRevokedYear=${year}`,
      `status=active&revokedYear=${year}`,
      "lifecycle=nope",
      "access=nope",
      "lastUsedYear=1800",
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
