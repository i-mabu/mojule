// 📊 利用状況の検索拡充6のテスト
// 詳細区分・最終／最初の実行時・最短項目文字数、
// 詳細区分・最終／最初の実行時・最短項目順と、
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
const PORT = 3320;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search6-data-"));
let child;
let ownerCookie = "";

function seedRun(overrides) {
  return {
    recipeId: "alpha-flow",
    message: "種の実行",
    createdAt: "2026-01-01T03:00:00.000Z",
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
      seedRun({ id: "r1", actor: alice, createdAt: "2026-01-01T03:00:00.000Z" }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T15:00:00.000Z",
        status: "failed",
        error: "timeout detail",
        result: { output: { markdown: "ng" }, steps: [{ durationMs: 300 }], mode: "llm" },
      }),
      seedRun({ id: "r3", actor: bob, createdAt: "2025-06-01T03:00:00.000Z", status: "failed" }),
      seedRun({ id: "r4", actor: bob, createdAt: "2025-06-02T09:00:00.000Z", status: "failed" }),
      seedRun({
        id: "r5",
        actor: keyOne,
        createdAt: "2024-03-01T21:00:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r6",
        actor: keyOne,
        createdAt: "2024-03-02T21:00:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r7",
        actor: { kind: "member", id: "carol-id", name: "CarolLong", role: "viewer" },
        createdAt: "2026-02-01T09:00:00.000Z",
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
      email: "usage-search6-owner@example.com",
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

describe("usage list search 6", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      detailCategory: "member-failed-llm-multiple",
      excludeDetailCategory: "api-key-clean-llm-multiple",
      lastRunHour: "15",
      excludeLastRunHour: "9",
      firstRunHour: "3",
      excludeFirstRunHour: "21",
      minShortestLength: "5",
      maxShortestLength: "7",
      sort: "detail-category",
    });
    for (const [key, value] of Object.entries({
      detailCategory: "member-failed-llm-multiple",
      excludeDetailCategory: "api-key-clean-llm-multiple",
      lastRunHour: "15",
      excludeLastRunHour: "9",
      firstRunHour: "3",
      excludeFirstRunHour: "21",
      minShortestLength: "5",
      maxShortestLength: "7",
      sort: "detail-category",
    }))
      assert.equal(params.get(key), value, key);
    for (const filters of [
      { detailCategory: "member-clean-demo-single", excludeDetailCategory: "member-clean-demo-single" },
      { detailCategory: "member-clean-demo-single", actorKind: "api_key" },
      { detailCategory: "api-key-clean-llm-multiple", excludeActorKind: "api_key" },
      { detailCategory: "member-clean-demo-single", stateCategory: "failed-demo-single" },
      { detailCategory: "member-clean-demo-single", excludeStateCategory: "clean-demo-single" },
      { detailCategory: "member-clean-demo-single", outcome: "mixed" },
      { detailCategory: "member-failed-llm-multiple", mode: "demo" },
      { excludeDetailCategory: "member-clean-llm-multiple", actorKind: "member", outcome: "all-success", mode: "llm", minTotal: "2" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "state-category",
        JSON.stringify(filters),
      );
    for (const filters of [
      { lastRunHour: "15", excludeLastRunHour: "15" },
      { firstRunHour: "3", excludeFirstRunHour: "3" },
      { minShortestLength: "8", maxNameLength: "7" },
      { minShortestLength: "11", maxTotalLength: "30" },
      { minShortestLength: "8", maxLongestLength: "7" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minShortestLength: "7",
        maxShortestLength: "5",
      }),
      "range",
    );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        detailCategory: "member-failed-llm-multiple",
        lastRunHour: "15",
        firstRunHour: "3",
        minShortestLength: "5",
      }),
      4,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の詳細区分で絞り込み",
      "利用状況の除外詳細区分で絞り込み",
      "利用状況の最終実行時で絞り込み",
      "利用状況の除外最終実行時で絞り込み",
      "利用状況の最初の実行時で絞り込み",
      "利用状況の除外最初の実行時で絞り込み",
      "利用状況の最短項目文字数の下限",
      "利用状況の最短項目文字数の上限",
      "メンバー・失敗なし・LLMあり・2回以上",
      "APIキー・失敗あり・LLMなし・1回",
      "詳細区分順",
      "最終実行時の早い順",
      "最初の実行時の早い順",
      "最短項目の短い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細区分・最終／最初の実行時・最短項目文字数で絞り込む", async () => {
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
    assert.deepEqual(await memberIds("detailCategory=member-failed-llm-multiple"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("detailCategory=api-key-clean-llm-multiple"), ["key-one-id"]);
    assert.deepEqual(await memberIds("detailCategory=api-key-clean-llm-multiple"), []);
    assert.deepEqual(await memberIds("excludeDetailCategory=member-clean-demo-single"), ["alice-id", "bob-id"]);
    assert.deepEqual(await apiKeyIds("excludeDetailCategory=member-clean-demo-single"), ["key-one-id"]);
    assert.deepEqual(await memberIds("lastRunHour=15"), ["alice-id"]);
    assert.deepEqual(await memberIds("lastRunHour=9"), ["bob-id", "carol-id"]);
    assert.deepEqual(await memberIds("excludeLastRunHour=9"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("lastRunHour=21"), ["key-one-id"]);
    assert.deepEqual(await memberIds("firstRunHour=3"), ["alice-id", "bob-id"]);
    assert.deepEqual(await memberIds("excludeFirstRunHour=3"), ["carol-id"]);
    assert.deepEqual(await apiKeyIds("firstRunHour=21"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minShortestLength=5"), ["alice-id", "carol-id"]);
    assert.deepEqual(await memberIds("maxShortestLength=5"), ["alice-id", "bob-id"]);
    assert.deepEqual(await apiKeyIds("minShortestLength=7"), ["key-one-id"]);
    const counts = (await api(usagePath)).body.usage.counts;
    assert.equal(counts.detailCategories.length, 16);
    assert.deepEqual(
      counts.detailCategories.filter((entry) => entry.count > 0),
      [
        { detailCategory: "member-clean-demo-single", count: 1 },
        { detailCategory: "member-failed-llm-multiple", count: 1 },
        { detailCategory: "member-failed-demo-multiple", count: 1 },
        { detailCategory: "api-key-clean-llm-multiple", count: 1 },
      ],
    );
    assert.deepEqual(counts.lastRunHours, [
      { hour: 9, count: 2 },
      { hour: 15, count: 1 },
      { hour: 21, count: 1 },
    ]);
    assert.deepEqual(counts.firstRunHours, [
      { hour: 3, count: 2 },
      { hour: 9, count: 1 },
      { hour: 21, count: 1 },
    ]);
    const openapi = await api("/api/openapi.json");
    const params = openapi.body.paths["/api/workspace/usage"].get.parameters.map(
      (entry) => entry.name,
    );
    for (const name of ["detailCategory", "excludeDetailCategory", "lastRunHour", "excludeLastRunHour", "firstRunHour", "excludeFirstRunHour", "minShortestLength", "maxShortestLength"])
      assert.ok(params.includes(name), name);
    const summary = openapi.body.components.schemas.UsageSummary;
    for (const name of ["detailCategories", "lastRunHours", "firstRunHours"])
      assert.ok(summary.properties.counts.required.includes(name), name);
  });

  it("詳細区分・最終／最初の実行時・最短項目順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["detail-category", ["carol-id", "alice-id", "bob-id"]],
      ["detail-category-desc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-hour-asc", ["bob-id", "carol-id", "alice-id"]],
      ["last-run-hour-desc", ["alice-id", "bob-id", "carol-id"]],
      ["first-run-hour-asc", ["alice-id", "bob-id", "carol-id"]],
      ["first-run-hour-desc", ["carol-id", "alice-id", "bob-id"]],
      ["shortest-length-asc", ["bob-id", "alice-id", "carol-id"]],
      ["shortest-length-desc", ["carol-id", "alice-id", "bob-id"]],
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
      "detailCategory=member-clean-demo-single&excludeDetailCategory=member-clean-demo-single",
      "detailCategory=member-clean-demo-single&actorKind=api_key",
      "detailCategory=api-key-clean-llm-multiple&excludeActorKind=api_key",
      "detailCategory=member-clean-demo-single&stateCategory=failed-demo-single",
      "detailCategory=member-clean-demo-single&excludeStateCategory=clean-demo-single",
      "detailCategory=member-clean-demo-single&outcome=mixed",
      "detailCategory=member-failed-llm-multiple&mode=demo",
      "excludeDetailCategory=member-clean-llm-multiple&actorKind=member&outcome=all-success&mode=llm&minTotal=2",
      "lastRunHour=15&excludeLastRunHour=15",
      "firstRunHour=3&excludeFirstRunHour=3",
      "minShortestLength=8&maxNameLength=7",
      "minShortestLength=11&maxTotalLength=30",
      "minShortestLength=8&maxLongestLength=7",
      "minShortestLength=7&maxShortestLength=5",
      "detailCategory=bad",
      "lastRunHour=24",
      "firstRunHour=-1",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
