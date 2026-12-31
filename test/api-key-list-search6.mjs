// 🔑 APIキー一覧の検索拡充6のテスト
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
const PORT = 3322;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search6-"));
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

describe("api key list search 6", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      detailCategory: "active-admin-limited",
      excludeDetailCategory: "revoked-read-unlimited",
      createdHour: "9",
      excludeCreatedHour: "0",
      minCombinedLength: "20",
      maxCombinedLength: "80",
      minShortestLength: "4",
      maxShortestLength: "12",
      sort: "detail-category",
    });
    for (const [name, value] of [
      ["detailCategory", "active-admin-limited"],
      ["excludeDetailCategory", "revoked-read-unlimited"],
      ["createdHour", "9"],
      ["excludeCreatedHour", "0"],
      ["minCombinedLength", "20"],
      ["maxCombinedLength", "80"],
      ["minShortestLength", "4"],
      ["maxShortestLength", "12"],
      ["sort", "detail-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        detailCategory: "active-admin-limited",
        excludeDetailCategory: "revoked-read-unlimited",
        createdHour: "9",
        excludeCreatedHour: "0",
        minCombinedLength: "20",
        minShortestLength: "4",
      }),
      6,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    assert.equal(
      error({
        detailCategory: "active-admin-limited",
        excludeDetailCategory: "active-admin-limited",
      }),
      "detailCategory",
    );
    assert.equal(
      error({ detailCategory: "active-admin-limited", status: "revoked" }),
      "detailCategory",
    );
    assert.equal(
      error({ detailCategory: "active-admin-limited", access: "read" }),
      "detailCategory",
    );
    assert.equal(
      error({
        detailCategory: "active-admin-limited",
        excludeAccess: "admin",
      }),
      "detailCategory",
    );
    assert.equal(
      error({ detailCategory: "active-admin-limited", rateLimit: "unlimited" }),
      "detailCategory",
    );
    assert.equal(
      error({
        detailCategory: "active-admin-limited",
        category: "active-unlimited",
      }),
      "detailCategory",
    );
    assert.equal(
      error({
        detailCategory: "active-admin-unlimited",
        minRateLimit: "10",
      }),
      "detailCategory",
    );
    assert.equal(
      error({
        excludeDetailCategory: "active-admin-limited",
        status: "active",
        access: "admin",
        rateLimit: "limited",
      }),
      "detailCategory",
    );
    assert.equal(
      error({ createdHour: "9", excludeCreatedHour: "9" }),
      "createdHour",
    );
    assert.equal(
      error({ minCombinedLength: "81", maxCombinedLength: "80" }),
      "combinedLength",
    );
    assert.equal(
      error({ minIdLength: "81", maxCombinedLength: "80" }),
      "combinedLength",
    );
    assert.equal(
      error({ minCombinedLength: "100", maxLongestLength: "30" }),
      "combinedLength",
    );
    assert.equal(
      error({ minShortestLength: "13", maxShortestLength: "12" }),
      "shortestLength",
    );
    assert.equal(
      error({ minShortestLength: "13", maxNameLength: "12" }),
      "shortestLength",
    );
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの詳細区分で絞り込み",
      "詳細区分すべて",
      "有効・管理者・制限あり",
      "有効・管理者・制限なし",
      "有効・書き込み・制限あり",
      "有効・書き込み・制限なし",
      "有効・実行・制限あり",
      "有効・実行・制限なし",
      "有効・読み取り・制限あり",
      "有効・読み取り・制限なし",
      "失効済み・管理者・制限あり",
      "失効済み・管理者・制限なし",
      "失効済み・書き込み・制限あり",
      "失効済み・書き込み・制限なし",
      "失効済み・実行・制限あり",
      "失効済み・実行・制限なし",
      "失効済み・読み取り・制限あり",
      "失効済み・読み取り・制限なし",
      "除外詳細区分で絞り込み",
      "除外詳細区分なし",
      "APIキーの発行時で絞り込み",
      "発行時すべて",
      "除外発行時で絞り込み",
      "除外発行時なし",
      "APIキーの名前と接頭辞とIDの合計最小文字数",
      "APIキーの名前と接頭辞とIDの合計最大文字数",
      "APIキーの最短項目の最小文字数",
      "APIキーの最短項目の最大文字数",
      "詳細区分順",
      "詳細区分逆順",
      "発行時の早い順",
      "発行時の遅い順",
      "合計（ID含む）の短い順",
      "合計（ID含む）の長い順",
      "最短項目の短い順",
      "最短項目の長い順",
      "詳細区分と状態・権限区分・レート制限・除外詳細区分を確認してください。",
      "発行時と除外発行時を確認してください。",
      "合計（ID含む）の文字数の範囲を確認してください。",
      "最短項目の文字数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充6の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search6-owner@example.com",
        password: "password-1234",
        name: "Search6 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Admin", scopes: ["admin"], rateLimitPerMinute: 100 },
      { name: "Beta Write", scopes: ["write"] },
      { name: "Gamma Run", scopes: ["run"], rateLimitPerMinute: 50 },
      { name: "Delta Read", scopes: ["read"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🚫 Gamma だけ失効させ、詳細区分の状態側も分ける。
    const revoked = await api(
      `/api/workspace/api-keys/${issued[2].key.id}`,
      { method: "DELETE", headers: { cookie } },
    );
    assert.equal(revoked.status, 200);

    const all = await api("/api/workspace/api-keys", { headers: { cookie } });
    assert.equal(all.status, 200);
    const hour = new Date(all.body.keys[0].createdAt).getUTCHours();
    assert.equal(all.body.detailCategories.length, 16);
    const detailCount = (category) =>
      all.body.detailCategories.find((entry) => entry.category === category)
        .count;
    assert.equal(detailCount("active-admin-limited"), 1);
    assert.equal(detailCount("active-write-unlimited"), 1);
    assert.equal(detailCount("revoked-run-limited"), 1);
    assert.equal(detailCount("active-read-unlimited"), 1);
    assert.deepEqual(all.body.createdHours, [{ hour, count: 4 }]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    // 🧭 詳細区分と除外詳細区分。
    assert.deepEqual(names(await get("detailCategory=revoked-run-limited")), [
      "Gamma Run",
    ]);
    assert.deepEqual(
      names(await get("excludeDetailCategory=active-write-unlimited")),
      ["Alpha Admin", "Gamma Run", "Delta Read"],
    );
    // 🗓️ 発行時とその除外。
    assert.equal((await get(`createdHour=${hour}`)).total, 4);
    assert.equal((await get(`excludeCreatedHour=${hour}`)).total, 0);
    // 🔤 合計（ID含む）・最短項目の文字数範囲。
    const alpha = all.body.keys.find((key) => key.name === "Alpha Admin");
    const combined =
      [...alpha.name].length + [...alpha.prefix].length + [...alpha.id].length;
    const byCombined = await get(
      `minCombinedLength=${combined}&maxCombinedLength=${combined}`,
    );
    assert.ok(names(byCombined).includes("Alpha Admin"));
    assert.ok(
      byCombined.keys.every(
        (key) =>
          [...key.name].length + [...key.prefix].length + [...key.id].length ===
          combined,
      ),
    );
    const shortest = Math.min(
      [...alpha.name].length,
      [...alpha.prefix].length,
      [...alpha.id].length,
    );
    const byShortest = await get(
      `minShortestLength=${shortest}&maxShortestLength=${shortest}`,
    );
    assert.ok(names(byShortest).includes("Alpha Admin"));

    // ↕️ 詳細区分・発行時・文字数の並び順。
    assert.deepEqual(names(await get("sort=detail-category")), [
      "Alpha Admin",
      "Beta Write",
      "Delta Read",
      "Gamma Run",
    ]);
    assert.deepEqual(names(await get("sort=detail-category-desc")), [
      "Gamma Run",
      "Delta Read",
      "Beta Write",
      "Alpha Admin",
    ]);
    for (const sort of ["created-hour-asc", "created-hour-desc"])
      assert.equal((await get(`sort=${sort}`)).total, 4, sort);
    const measure = {
      "combined-length": (key) =>
        [...key.name].length + [...key.prefix].length + [...key.id].length,
      "shortest-length": (key) =>
        Math.min(
          [...key.name].length,
          [...key.prefix].length,
          [...key.id].length,
        ),
    };
    for (const [sort, fn] of Object.entries(measure)) {
      const asc = (await get(`sort=${sort}-asc`)).keys.map(fn);
      assert.deepEqual(asc, [...asc].sort((a, b) => a - b), sort);
      const desc = (await get(`sort=${sort}-desc`)).keys.map(fn);
      assert.deepEqual(desc, [...desc].sort((a, b) => b - a), sort);
    }

    // ⚠️ 矛盾・不正な条件は 400。
    for (const query of [
      "detailCategory=active-admin-limited&excludeDetailCategory=active-admin-limited",
      "detailCategory=active-admin-limited&status=revoked",
      "detailCategory=active-admin-limited&access=read",
      "detailCategory=active-admin-limited&excludeAccess=admin",
      "detailCategory=active-admin-limited&rateLimit=unlimited",
      "detailCategory=active-admin-limited&category=active-unlimited",
      "detailCategory=active-admin-unlimited&minRateLimit=10",
      "excludeDetailCategory=active-admin-limited&status=active&access=admin&rateLimit=limited",
      `createdHour=${hour}&excludeCreatedHour=${hour}`,
      "minCombinedLength=81&maxCombinedLength=80",
      "minIdLength=81&maxCombinedLength=80",
      "minCombinedLength=100&maxLongestLength=30",
      "minShortestLength=13&maxShortestLength=12",
      "minShortestLength=13&maxNameLength=12",
      "detailCategory=nope",
      "createdHour=24",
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
