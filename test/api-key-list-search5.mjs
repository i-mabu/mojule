// 🔑 APIキー一覧の検索拡充5のテスト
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
const PORT = 3309;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search5-"));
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

describe("api key list search 5", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      stateCategory: "admin-used",
      excludeStateCategory: "read-unused",
      createdWeekday: "4",
      excludeCreatedWeekday: "0",
      createdDay: "24",
      excludeCreatedDay: "1",
      minTotalLength: "10",
      maxTotalLength: "40",
      minLongestLength: "8",
      maxLongestLength: "36",
      minScopeLength: "3",
      maxScopeLength: "17",
      sort: "state-category",
    });
    for (const [name, value] of [
      ["stateCategory", "admin-used"],
      ["excludeStateCategory", "read-unused"],
      ["createdWeekday", "4"],
      ["excludeCreatedWeekday", "0"],
      ["createdDay", "24"],
      ["excludeCreatedDay", "1"],
      ["minTotalLength", "10"],
      ["maxTotalLength", "40"],
      ["minLongestLength", "8"],
      ["maxLongestLength", "36"],
      ["minScopeLength", "3"],
      ["maxScopeLength", "17"],
      ["sort", "state-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
  });

  it("有効な条件数と矛盾の判定を返す", () => {
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        stateCategory: "admin-used",
        excludeStateCategory: "read-unused",
        createdWeekday: "4",
        excludeCreatedWeekday: "0",
        createdDay: "24",
        excludeCreatedDay: "1",
        minTotalLength: "10",
        minLongestLength: "8",
        minScopeLength: "3",
      }),
      9,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    assert.equal(
      error({
        stateCategory: "admin-used",
        excludeStateCategory: "admin-used",
      }),
      "stateCategory",
    );
    assert.equal(
      error({ stateCategory: "admin-used", access: "read" }),
      "stateCategory",
    );
    assert.equal(
      error({ stateCategory: "admin-used", excludeAccess: "admin" }),
      "stateCategory",
    );
    assert.equal(
      error({ stateCategory: "admin-used", usage: "unused" }),
      "stateCategory",
    );
    assert.equal(
      error({ stateCategory: "admin-used", lifecycle: "active-unused" }),
      "stateCategory",
    );
    assert.equal(
      error({
        excludeStateCategory: "admin-used",
        access: "admin",
        usage: "used",
      }),
      "stateCategory",
    );
    assert.equal(
      error({ createdWeekday: "4", excludeCreatedWeekday: "4" }),
      "createdWeekday",
    );
    assert.equal(
      error({ createdDay: "24", excludeCreatedDay: "24" }),
      "createdDay",
    );
    assert.equal(
      error({ createdDay: "31", createdMonth: "2026-02" }),
      "createdDay",
    );
    assert.equal(
      error({ minTotalLength: "41", maxTotalLength: "40" }),
      "totalLength",
    );
    assert.equal(
      error({ minNameLength: "41", maxTotalLength: "40" }),
      "totalLength",
    );
    assert.equal(
      error({ minLongestLength: "37", maxLongestLength: "36" }),
      "longestLength",
    );
    assert.equal(
      error({ minIdLength: "37", maxLongestLength: "36" }),
      "longestLength",
    );
    assert.equal(
      error({ minScopeLength: "18", maxScopeLength: "17" }),
      "scopeLength",
    );
    assert.equal(
      error({ maxScopes: "1", minScopeLength: "6" }),
      "scopeLength",
    );
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの状態区分で絞り込み",
      "状態区分すべて",
      "管理者・利用あり",
      "管理者・未使用",
      "書き込み・利用あり",
      "書き込み・未使用",
      "実行・利用あり",
      "実行・未使用",
      "読み取り・利用あり",
      "読み取り・未使用",
      "除外状態区分で絞り込み",
      "除外状態区分なし",
      "APIキーの発行曜日で絞り込み",
      "発行曜日すべて",
      "除外発行曜日で絞り込み",
      "除外発行曜日なし",
      "APIキーの発行日で絞り込み",
      "発行日すべて",
      "除外発行日で絞り込み",
      "除外発行日なし",
      "APIキーの名前と接頭辞の合計最小文字数",
      "APIキーの名前と接頭辞の合計最大文字数",
      "APIキーの最長項目の最小文字数",
      "APIキーの最長項目の最大文字数",
      "APIキーのスコープ名合計の最小文字数",
      "APIキーのスコープ名合計の最大文字数",
      "状態区分順",
      "状態区分逆順",
      "発行曜日の早い順",
      "発行曜日の遅い順",
      "発行日の早い順",
      "発行日の遅い順",
      "合計の短い順",
      "合計の長い順",
      "最長項目の短い順",
      "最長項目の長い順",
      "スコープ名合計の短い順",
      "スコープ名合計の長い順",
      "状態区分と権限区分・利用有無・除外状態区分を確認してください。",
      "発行曜日と除外発行曜日を確認してください。",
      "発行日と除外発行日・発行年月を確認してください。",
      "合計の文字数の範囲を確認してください。",
      "最長項目の文字数の範囲を確認してください。",
      "スコープ名合計の文字数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充5の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search5-owner@example.com",
        password: "password-123",
        name: "Search5 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Admin", scopes: ["admin"] },
      { name: "Beta Write", scopes: ["write"] },
      { name: "Gamma Run", scopes: ["run"] },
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
    // 🕒 Alpha と Gamma だけ実際に使って最終利用を記録する。
    for (const index of [0, 2]) {
      const used = await api("/api/recipes", {
        headers: { authorization: `Bearer ${issued[index].token}` },
      });
      assert.equal(used.status, 200);
    }

    // ⏳ 最終利用の記録は非同期なので、反映されるまで少し待つ。
    let all;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      all = await api("/api/workspace/api-keys", { headers: { cookie } });
      if (all.body.usages?.[0]?.count === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 125));
    }
    assert.equal(all.status, 200);
    const created = new Date(all.body.keys[0].createdAt);
    const weekday = created.getUTCDay();
    const day = created.getUTCDate();
    assert.deepEqual(all.body.stateCategories, [
      { category: "admin-used", count: 1 },
      { category: "admin-unused", count: 0 },
      { category: "write-used", count: 0 },
      { category: "write-unused", count: 1 },
      { category: "run-used", count: 1 },
      { category: "run-unused", count: 0 },
      { category: "read-used", count: 0 },
      { category: "read-unused", count: 1 },
    ]);
    assert.equal(all.body.createdWeekdays.length, 7);
    assert.equal(
      all.body.createdWeekdays.find((entry) => entry.weekday === weekday)
        .count,
      4,
    );
    assert.deepEqual(all.body.createdDays, [{ day, count: 4 }]);
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    // 🧭 状態区分と除外状態区分。
    assert.deepEqual(names(await get("stateCategory=run-used")), [
      "Gamma Run",
    ]);
    assert.deepEqual(names(await get("excludeStateCategory=write-unused")), [
      "Alpha Admin",
      "Gamma Run",
      "Delta Read",
    ]);
    // 🗓️ 発行曜日・発行日とその除外。
    assert.equal((await get(`createdWeekday=${weekday}`)).total, 4);
    assert.equal(
      (await get(`excludeCreatedWeekday=${weekday}`)).total,
      0,
    );
    assert.equal((await get(`createdDay=${day}`)).total, 4);
    assert.equal((await get(`excludeCreatedDay=${day}`)).total, 0);
    // 🔤 合計・最長項目・スコープ名合計の文字数範囲。
    const alpha = all.body.keys.find((key) => key.name === "Alpha Admin");
    const total = [...alpha.name].length + [...alpha.prefix].length;
    const byTotal = await get(
      `minTotalLength=${total}&maxTotalLength=${total}`,
    );
    assert.ok(names(byTotal).includes("Alpha Admin"));
    assert.ok(
      byTotal.keys.every(
        (key) => [...key.name].length + [...key.prefix].length === total,
      ),
    );
    const longest = Math.max(
      [...alpha.name].length,
      [...alpha.prefix].length,
      [...alpha.id].length,
    );
    const byLongest = await get(
      `minLongestLength=${longest}&maxLongestLength=${longest}`,
    );
    assert.ok(names(byLongest).includes("Alpha Admin"));
    // 🔑 admin は全スコープとして記録されるため合計は最長になる。
    const scopeLength = alpha.scopes.reduce(
      (sum, scope) => sum + [...scope].length,
      0,
    );
    const byScope = await get(
      `minScopeLength=${scopeLength}&maxScopeLength=${scopeLength}`,
    );
    assert.deepEqual(names(byScope), ["Alpha Admin"]);

    // ↕️ 状態区分・発行曜日・発行日・文字数の並び順。
    assert.deepEqual(names(await get("sort=state-category")), [
      "Alpha Admin",
      "Beta Write",
      "Gamma Run",
      "Delta Read",
    ]);
    assert.deepEqual(names(await get("sort=state-category-desc")), [
      "Delta Read",
      "Gamma Run",
      "Beta Write",
      "Alpha Admin",
    ]);
    for (const sort of [
      "created-weekday-asc",
      "created-weekday-desc",
      "created-day-asc",
      "created-day-desc",
    ])
      assert.equal((await get(`sort=${sort}`)).total, 4, sort);
    const measure = {
      "total-length": (key) =>
        [...key.name].length + [...key.prefix].length,
      "longest-length": (key) =>
        Math.max(
          [...key.name].length,
          [...key.prefix].length,
          [...key.id].length,
        ),
      "scope-length": (key) =>
        key.scopes.reduce((sum, scope) => sum + [...scope].length, 0),
    };
    for (const [sort, fn] of Object.entries(measure)) {
      const asc = (await get(`sort=${sort}-asc`)).keys.map(fn);
      assert.deepEqual(asc, [...asc].sort((a, b) => a - b), sort);
      const desc = (await get(`sort=${sort}-desc`)).keys.map(fn);
      assert.deepEqual(desc, [...desc].sort((a, b) => b - a), sort);
    }

    // ⚠️ 矛盾・不正な条件は 400。
    for (const query of [
      "stateCategory=admin-used&excludeStateCategory=admin-used",
      "stateCategory=admin-used&access=read",
      "stateCategory=admin-used&excludeAccess=admin",
      "stateCategory=admin-used&hasLastUsed=false",
      "stateCategory=admin-used&lifecycle=active-unused",
      "excludeStateCategory=admin-used&access=admin&hasLastUsed=true",
      `createdWeekday=${weekday}&excludeCreatedWeekday=${weekday}`,
      `createdDay=${day}&excludeCreatedDay=${day}`,
      "createdDay=31&createdMonth=2026-02",
      "minTotalLength=41&maxTotalLength=40",
      "minNameLength=41&maxTotalLength=40",
      "minLongestLength=37&maxLongestLength=36",
      "minIdLength=37&maxLongestLength=36",
      "minScopeLength=18&maxScopeLength=17",
      "maxScopes=1&minScopeLength=6",
      "stateCategory=nope",
      "createdWeekday=7",
      "createdDay=0",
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
