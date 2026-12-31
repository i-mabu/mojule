// 📊 利用状況の検索拡充5のテスト
// 詳細状態区分・最終実行曜日／日・合計／最長項目文字数・
// LLM／デモ回数範囲、詳細状態区分・最終実行曜日／日・合計／最長項目順と、
// 不正条件の 400 を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立て、
// 実行履歴を種として入れて確認する。秘密値は扱わない。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
const source = read("client/src/usage-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeUsageListFilterCount,
  emptyUsageListFilters,
  usageListFilterError,
  usageListParams,
  usageListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3318;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search5-data-"));
let child;
let ownerCookie = "";

function seedRun(overrides) {
  return {
    recipeId: "alpha-flow",
    message: "種の実行",
    createdAt: "2026-01-01T00:00:00.000Z",
    status: "success",
    result: {
      output: { markdown: "ok" },
      steps: [{ durationMs: 100 }],
      mode: "demo",
    },
    ...overrides,
  };
}
const alice = { kind: "member", id: "alice-id", name: "Alice", role: "editor" };
const bob = { kind: "member", id: "bob-id", name: "Bob", role: "viewer" };
const keyOne = {
  kind: "api_key",
  id: "key-one-id",
  name: "Key One",
  prefix: "mk_one0000",
};

before(async () => {
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      seedRun({ id: "r1", actor: alice, createdAt: "2026-01-01T00:00:00.000Z" }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T00:00:00.000Z",
        status: "failed",
        error: "timeout detail",
        result: { output: { markdown: "ng" }, steps: [{ durationMs: 300 }], mode: "llm" },
      }),
      seedRun({ id: "r3", actor: bob, createdAt: "2025-06-01T00:00:00.000Z", status: "failed" }),
      seedRun({ id: "r4", actor: bob, createdAt: "2025-06-02T00:00:00.000Z", status: "failed" }),
      seedRun({
        id: "r5",
        actor: keyOne,
        createdAt: "2024-03-01T00:00:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r6",
        actor: keyOne,
        createdAt: "2024-03-02T00:00:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r7",
        actor: { kind: "member", id: "carol-id", name: "CarolLong", role: "viewer" },
        createdAt: "2026-02-01T00:00:00.000Z",
      }),
      seedRun({ id: "r8", actor: { kind: "anonymous" }, createdAt: "2026-02-02T00:00:00.000Z" }),
    ]),
    "utf8",
  );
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
      if (response.ok) break;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    if (attempt === 119) throw new Error("サーバーが起動しませんでした");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const registered = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "usage-search5-owner@example.com",
      password: "usage-filter-password",
      name: "Usage Search Owner",
    }),
  });
  assert.equal(registered.status, 201);
  const cookies =
    typeof registered.headers.getSetCookie === "function"
      ? registered.headers.getSetCookie()
      : [registered.headers.get("set-cookie")].filter(Boolean);
  ownerCookie = cookies[0].split(";")[0];
});
after(() => {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
});
async function api(pathname) {
  const response = await fetch(`${base}${pathname}`, {
    headers: { cookie: ownerCookie },
  });
  return { status: response.status, body: await response.json() };
}
const usagePath = "/api/workspace/usage";

describe("usage list search 5", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      stateCategory: "failed-llm-multiple",
      excludeStateCategory: "clean-demo-single",
      lastRunWeekday: "5",
      excludeLastRunWeekday: "0",
      lastRunDay: "2",
      excludeLastRunDay: "1",
      minTotalLength: "15",
      maxTotalLength: "30",
      minLongestLength: "6",
      maxLongestLength: "10",
      minLlmCount: "1",
      maxLlmCount: "5",
      minDemoCount: "0",
      maxDemoCount: "5",
      sort: "state-category",
    });
    for (const [key, value] of Object.entries({
      stateCategory: "failed-llm-multiple",
      excludeStateCategory: "clean-demo-single",
      lastRunWeekday: "5",
      excludeLastRunWeekday: "0",
      lastRunDay: "2",
      excludeLastRunDay: "1",
      minTotalLength: "15",
      maxTotalLength: "30",
      minLongestLength: "6",
      maxLongestLength: "10",
      minLlmCount: "1",
      maxLlmCount: "5",
      minDemoCount: "0",
      maxDemoCount: "5",
      sort: "state-category",
    }))
      assert.equal(params.get(key), value, key);
    for (const filters of [
      { stateCategory: "clean-demo-single", excludeStateCategory: "clean-demo-single" },
      { stateCategory: "clean-demo-single", outcome: "mixed" },
      { stateCategory: "failed-llm-multiple", mode: "demo" },
      { stateCategory: "clean-demo-single", minTotal: "2" },
      { stateCategory: "clean-llm-multiple", maxTotal: "1" },
      { excludeStateCategory: "clean-llm-multiple", outcome: "all-success", mode: "llm", minTotal: "2" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "state-category",
        JSON.stringify(filters),
      );
    for (const filters of [
      { lastRunWeekday: "5", excludeLastRunWeekday: "5" },
      { lastRunDay: "31", lastRunMonth: "2026-02" },
      { mode: "demo", minLlmCount: "1" },
      { category: "mixed-mixed-mode", maxDemoCount: "0" },
      { minTotalLength: "31", maxLongestLength: "10" },
      { minLongestLength: "11", maxTotalLength: "10" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    for (const filters of [
      { minTotalLength: "30", maxTotalLength: "10" },
      { minLlmCount: "5", maxLlmCount: "1" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "range",
        JSON.stringify(filters),
      );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        stateCategory: "failed-llm-multiple",
        lastRunWeekday: "5",
        lastRunDay: "2",
        minTotalLength: "15",
        minLlmCount: "1",
      }),
      5,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の詳細状態区分で絞り込み",
      "利用状況の除外詳細状態区分で絞り込み",
      "利用状況の最終実行曜日で絞り込み",
      "利用状況の除外最終実行曜日で絞り込み",
      "利用状況の最終実行日で絞り込み",
      "利用状況の除外最終実行日で絞り込み",
      "利用状況の合計文字数の下限",
      "利用状況の合計文字数の上限",
      "利用状況の最長項目文字数の下限",
      "利用状況の最長項目文字数の上限",
      "利用状況のLLM回数の下限",
      "利用状況のLLM回数の上限",
      "利用状況のデモ回数の下限",
      "利用状況のデモ回数の上限",
      "失敗なし・LLMあり・2回以上",
      "状態区分順",
      "最終実行曜日の早い順",
      "最終実行日の早い順",
      "合計の短い順",
      "最長項目の短い順",
      "状態区分と他の条件が矛盾しています。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細状態区分・最終実行曜日／日・文字数・モード回数で絞り込む", async () => {
    const memberIds = async (query) => {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 200, query);
      return result.body.usage.members.map((entry) => entry.userId);
    };
    const apiKeyIds = async (query) => {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 200, query);
      return result.body.usage.apiKeys.map((entry) => entry.apiKeyId);
    };
    assert.deepEqual(await memberIds("stateCategory=failed-llm-multiple"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("stateCategory=clean-llm-multiple"), ["key-one-id"]);
    assert.deepEqual(await memberIds("excludeStateCategory=clean-demo-single"), ["alice-id", "bob-id"]);
    assert.deepEqual(await memberIds("lastRunWeekday=5"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeLastRunWeekday=0"), ["alice-id", "bob-id"]);
    assert.deepEqual(await apiKeyIds("lastRunWeekday=6"), ["key-one-id"]);
    assert.deepEqual(await memberIds("lastRunDay=1"), ["carol-id"]);
    assert.deepEqual(await memberIds("excludeLastRunDay=2"), ["carol-id"]);
    assert.deepEqual(await memberIds("minTotalLength=19"), ["alice-id", "carol-id"]);
    assert.deepEqual(await memberIds("maxTotalLength=15"), ["bob-id"]);
    assert.deepEqual(await apiKeyIds("minTotalLength=27"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minLongestLength=8"), ["alice-id", "carol-id"]);
    assert.deepEqual(await memberIds("maxLongestLength=6"), ["bob-id"]);
    assert.deepEqual(await memberIds("minLlmCount=1"), ["alice-id"]);
    assert.deepEqual(await memberIds("maxLlmCount=0"), ["bob-id", "carol-id"]);
    assert.deepEqual(await apiKeyIds("minLlmCount=2"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minDemoCount=2"), ["bob-id"]);
    assert.deepEqual(await memberIds("maxDemoCount=1"), ["alice-id", "carol-id"]);
    const counts = (await api(usagePath)).body.usage.counts;
    assert.equal(counts.stateCategories.length, 8);
    assert.deepEqual(
      counts.stateCategories.filter((entry) => entry.count > 0),
      [
        { stateCategory: "clean-llm-multiple", count: 1 },
        { stateCategory: "clean-demo-single", count: 1 },
        { stateCategory: "failed-llm-multiple", count: 1 },
        { stateCategory: "failed-demo-multiple", count: 1 },
      ],
    );
    assert.deepEqual(counts.lastRunWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 1, count: 1 },
      { weekday: 5, count: 1 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(counts.lastRunDays, [
      { day: 1, count: 1 },
      { day: 2, count: 3 },
    ]);
    const openapi = await api("/api/openapi.json");
    const params = openapi.body.paths["/api/workspace/usage"].get.parameters.map(
      (entry) => entry.name,
    );
    for (const name of ["stateCategory", "excludeStateCategory", "lastRunWeekday", "excludeLastRunWeekday", "lastRunDay", "excludeLastRunDay", "minTotalLength", "maxTotalLength", "minLongestLength", "maxLongestLength", "minLlmCount", "maxLlmCount", "minDemoCount", "maxDemoCount"])
      assert.ok(params.includes(name), name);
    const summary = openapi.body.components.schemas.UsageSummary;
    for (const name of ["stateCategories", "lastRunWeekdays", "lastRunDays"])
      assert.ok(summary.properties.counts.required.includes(name), name);
  });

  it("詳細状態区分・最終実行曜日／日・合計／最長項目順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["state-category", ["carol-id", "alice-id", "bob-id"]],
      ["state-category-desc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-weekday-asc", ["carol-id", "bob-id", "alice-id"]],
      ["last-run-weekday-desc", ["alice-id", "bob-id", "carol-id"]],
      ["last-run-day-asc", ["carol-id", "alice-id", "bob-id"]],
      ["last-run-day-desc", ["alice-id", "bob-id", "carol-id"]],
      ["total-length-asc", ["bob-id", "alice-id", "carol-id"]],
      ["total-length-desc", ["carol-id", "alice-id", "bob-id"]],
      ["longest-length-asc", ["bob-id", "alice-id", "carol-id"]],
      ["longest-length-desc", ["carol-id", "alice-id", "bob-id"]],
    ]) {
      const result = await api(`${usagePath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(
        result.body.usage.members.map((entry) => entry.userId),
        expected,
        sort,
      );
    }
  });

  it("不正な条件は 400 で返す", async () => {
    for (const query of [
      "stateCategory=clean-demo-single&excludeStateCategory=clean-demo-single",
      "stateCategory=clean-demo-single&outcome=mixed",
      "stateCategory=failed-llm-multiple&mode=demo",
      "stateCategory=clean-demo-single&minTotal=2",
      "stateCategory=clean-llm-multiple&maxTotal=1",
      "excludeStateCategory=clean-llm-multiple&outcome=all-success&mode=llm&minTotal=2",
      "lastRunWeekday=5&excludeLastRunWeekday=5",
      "lastRunDay=2&excludeLastRunDay=2",
      "lastRunDay=31&lastRunMonth=2026-02",
      "mode=demo&minLlmCount=1",
      "category=mixed-mixed-mode&maxDemoCount=0",
      "minTotalLength=31&maxLongestLength=10",
      "minLongestLength=11&maxTotalLength=10",
      "minTotalLength=30&maxTotalLength=10",
      "minLlmCount=5&maxLlmCount=1",
      "stateCategory=bad",
      "lastRunWeekday=7",
      "lastRunDay=32",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
