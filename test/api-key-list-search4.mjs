// 🔑 APIキー一覧の検索拡充4のテスト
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
const PORT = 3301;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search4-"));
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

describe("api key list search 4", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      category: "active-limited",
      excludeCategory: "revoked-unlimited",
      createdMonth: "2026-12",
      excludeCreatedMonth: "2026-11",
      lastUsedMonth: "2026-12",
      excludeLastUsedMonth: "2026-10",
      revokedMonth: "2026-12",
      excludeRevokedMonth: "2026-09",
      minPrefixLength: "4",
      maxPrefixLength: "12",
      minIdLength: "8",
      maxIdLength: "40",
      sort: "category",
    });
    for (const [name, value] of [
      ["category", "active-limited"],
      ["excludeCategory", "revoked-unlimited"],
      ["createdMonth", "2026-12"],
      ["excludeCreatedMonth", "2026-11"],
      ["lastUsedMonth", "2026-12"],
      ["excludeLastUsedMonth", "2026-10"],
      ["revokedMonth", "2026-12"],
      ["excludeRevokedMonth", "2026-09"],
      ["minPrefixLength", "4"],
      ["maxPrefixLength", "12"],
      ["minIdLength", "8"],
      ["maxIdLength", "40"],
      ["sort", "category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        category: "active-limited",
        excludeCategory: "revoked-unlimited",
        createdMonth: "2026-12",
        excludeCreatedMonth: "2026-11",
        lastUsedMonth: "2026-12",
        excludeLastUsedMonth: "2026-10",
        revokedMonth: "2026-12",
        excludeRevokedMonth: "2026-09",
        minPrefixLength: "4",
        minIdLength: "8",
      }),
      10,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    assert.equal(
      error({ category: "active-limited", excludeCategory: "active-limited" }),
      "category",
    );
    assert.equal(
      error({ category: "revoked-limited", status: "active" }),
      "category",
    );
    assert.equal(
      error({ category: "active-unlimited", rateLimit: "limited" }),
      "category",
    );
    assert.equal(
      error({ category: "active-limited", rateLimit: "unlimited" }),
      "category",
    );
    assert.equal(
      error({ category: "revoked-limited", lifecycle: "active-used" }),
      "category",
    );
    assert.equal(
      error({ category: "active-unlimited", minRateLimit: "10" }),
      "category",
    );
    assert.equal(
      error({ createdMonth: "2026-12", excludeCreatedMonth: "2026-12" }),
      "createdMonth",
    );
    assert.equal(
      error({ createdMonth: "2026-12", createdYear: "2025" }),
      "createdMonth",
    );
    assert.equal(
      error({ createdMonth: "2026-12", excludeCreatedYear: "2026" }),
      "createdMonth",
    );
    assert.equal(
      error({ lastUsedMonth: "2026-12", excludeLastUsedMonth: "2026-12" }),
      "lastUsedMonth",
    );
    assert.equal(
      error({ usage: "unused", lastUsedMonth: "2026-12" }),
      "lastUsedMonth",
    );
    assert.equal(
      error({ revokedMonth: "2026-12", excludeRevokedMonth: "2026-12" }),
      "revokedMonth",
    );
    assert.equal(
      error({ status: "active", revokedMonth: "2026-12" }),
      "revokedMonth",
    );
    assert.equal(
      error({ minPrefixLength: "9", maxPrefixLength: "4" }),
      "prefixLength",
    );
    assert.equal(error({ minIdLength: "9", maxIdLength: "4" }), "idLength");
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの制限区分で絞り込み",
      "制限区分すべて",
      "有効・制限あり",
      "有効・制限なし",
      "失効済み・制限あり",
      "失効済み・制限なし",
      "除外制限区分で絞り込み",
      "除外制限区分なし",
      "APIキーの発行年月で絞り込み",
      "発行年月すべて",
      "除外発行年月で絞り込み",
      "除外発行年月なし",
      "APIキーの最終利用年月で絞り込み",
      "最終利用年月すべて",
      "除外最終利用年月で絞り込み",
      "除外最終利用年月なし",
      "APIキーの失効年月で絞り込み",
      "失効年月すべて",
      "除外失効年月で絞り込み",
      "除外失効年月なし",
      "APIキーの接頭辞の最小文字数",
      "APIキーの接頭辞の最大文字数",
      "APIキーのIDの最小文字数",
      "APIキーのIDの最大文字数",
      "複合区分逆順",
      "制限区分順",
      "制限区分逆順",
      "発行年月の古い順",
      "発行年月の新しい順",
      "接頭辞の短い順",
      "接頭辞の長い順",
      "IDの短い順",
      "IDの長い順",
      "制限区分と状態・レート制限・除外制限区分を確認してください。",
      "発行年月と除外発行年月・発行年を確認してください。",
      "最終利用年月と除外最終利用年月・利用有無を確認してください。",
      "失効年月と除外失効年月・状態を確認してください。",
      "接頭辞の文字数の範囲を確認してください。",
      "IDの文字数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充4の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search4-owner@example.com",
        password: "password-123",
        name: "Search4 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Limited", scopes: ["read"], rateLimitPerMinute: 10 },
      { name: "Beta Unlimited", scopes: ["write"] },
      { name: "Gamma Limited", scopes: ["admin"], rateLimitPerMinute: 100 },
      { name: "Delta Unlimited", scopes: ["run"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🕒 Alpha と Gamma だけ実際に使って最終利用を記録する。
    for (const index of [0, 2]) {
      const used = await api("/api/recipes", {
        headers: { authorization: `Bearer ${issued[index].token}` },
      });
      assert.equal(used.status, 200);
    }
    // 🚫 Gamma（制限あり）と Delta（制限なし）を失効させる。
    for (const index of [2, 3]) {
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
    const month = all.body.keys[0].createdAt.slice(0, 7);
    assert.deepEqual(all.body.categories, [
      { category: "active-limited", count: 1 },
      { category: "active-unlimited", count: 1 },
      { category: "revoked-limited", count: 1 },
      { category: "revoked-unlimited", count: 1 },
    ]);
    assert.deepEqual(all.body.createdMonths, [{ month, count: 4 }]);
    assert.deepEqual(all.body.lastUsedMonths, [{ month, count: 2 }]);
    assert.deepEqual(all.body.revokedMonths, [{ month, count: 2 }]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    // 🧩 制限区分と除外制限区分。
    assert.deepEqual(names(await get("category=revoked-limited")), [
      "Gamma Limited",
    ]);
    assert.deepEqual(names(await get("excludeCategory=active-unlimited")), [
      "Alpha Limited",
      "Gamma Limited",
      "Delta Unlimited",
    ]);
    // 🗓️ 発行年月・最終利用年月・失効年月とその除外。
    assert.equal((await get(`createdMonth=${month}`)).total, 4);
    assert.equal((await get(`excludeCreatedMonth=${month}`)).total, 0);
    assert.deepEqual(names(await get(`lastUsedMonth=${month}`)), [
      "Alpha Limited",
      "Gamma Limited",
    ]);
    assert.deepEqual(names(await get(`excludeLastUsedMonth=${month}`)), [
      "Beta Unlimited",
      "Delta Unlimited",
    ]);
    assert.deepEqual(names(await get(`revokedMonth=${month}`)), [
      "Gamma Limited",
      "Delta Unlimited",
    ]);
    assert.deepEqual(names(await get(`excludeRevokedMonth=${month}`)), [
      "Alpha Limited",
      "Beta Unlimited",
    ]);
    // 🔤 接頭辞とIDの文字数範囲（実際の長さで固定する）。
    const alpha = all.body.keys.find((key) => key.name === "Alpha Limited");
    const prefixLength = [...alpha.prefix].length;
    const byPrefix = await get(
      `minPrefixLength=${prefixLength}&maxPrefixLength=${prefixLength}`,
    );
    assert.ok(names(byPrefix).includes("Alpha Limited"));
    assert.ok(
      byPrefix.keys.every((key) => [...key.prefix].length === prefixLength),
    );
    const idLength = [...alpha.id].length;
    const byId = await get(`minIdLength=${idLength}&maxIdLength=${idLength}`);
    assert.ok(names(byId).includes("Alpha Limited"));
    assert.ok(byId.keys.every((key) => [...key.id].length === idLength));

    // ↕️ 複合区分逆順・制限区分・発行年月・文字数の並び順。
    assert.deepEqual(names(await get("sort=lifecycle-desc")), [
      "Delta Unlimited",
      "Gamma Limited",
      "Beta Unlimited",
      "Alpha Limited",
    ]);
    assert.deepEqual(names(await get("sort=category")), [
      "Alpha Limited",
      "Beta Unlimited",
      "Gamma Limited",
      "Delta Unlimited",
    ]);
    assert.deepEqual(names(await get("sort=category-desc")), [
      "Delta Unlimited",
      "Gamma Limited",
      "Beta Unlimited",
      "Alpha Limited",
    ]);
    assert.equal((await get("sort=created-month-asc")).total, 4);
    assert.equal((await get("sort=created-month-desc")).total, 4);
    for (const [sort, field] of [
      ["prefix-length-asc", "prefix"],
      ["id-length-asc", "id"],
    ]) {
      const lengths = (await get(`sort=${sort}`)).keys.map(
        (key) => [...key[field]].length,
      );
      assert.deepEqual(lengths, [...lengths].sort((a, b) => a - b), sort);
    }
    for (const [sort, field] of [
      ["prefix-length-desc", "prefix"],
      ["id-length-desc", "id"],
    ]) {
      const lengths = (await get(`sort=${sort}`)).keys.map(
        (key) => [...key[field]].length,
      );
      assert.deepEqual(lengths, [...lengths].sort((a, b) => b - a), sort);
    }

    // ⚠️ 矛盾・不正な条件は 400。
    for (const query of [
      "category=active-limited&excludeCategory=active-limited",
      "category=revoked-limited&status=active",
      "category=active-unlimited&rateLimit=limited",
      "category=active-limited&rateLimit=unlimited",
      "category=revoked-limited&lifecycle=active-used",
      "category=active-unlimited&minRateLimit=10",
      `createdMonth=${month}&excludeCreatedMonth=${month}`,
      `createdMonth=${month}&createdYear=2000`,
      `createdMonth=${month}&excludeCreatedYear=${month.slice(0, 4)}`,
      `lastUsedMonth=${month}&excludeLastUsedMonth=${month}`,
      `hasLastUsed=false&lastUsedMonth=${month}`,
      `revokedMonth=${month}&excludeRevokedMonth=${month}`,
      `status=active&revokedMonth=${month}`,
      "createdMonth=2026-13",
      "lastUsedMonth=nope",
      "minPrefixLength=9&maxPrefixLength=4",
      "minIdLength=9&maxIdLength=4",
      "category=nope",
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
