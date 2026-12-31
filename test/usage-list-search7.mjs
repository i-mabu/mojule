// 📊 利用状況の検索拡充7のテスト
// 拡張区分・最終／最初の実行分・文字数差、
// 拡張区分・最終／最初の実行分・文字数差順と、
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
const PORT = 3338;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search7-data-"));
let child;
let ownerCookie = "";

function seedRun(overrides) {
  return {
    recipeId: "alpha-flow",
    message: "種の実行",
    createdAt: "2026-01-01T03:05:00.000Z",
    status: "success",
    result: {
      output: { markdown: "ok" },
      steps: [{ durationMs: 100 }],
      mode: "demo",
    },
    ...overrides,
  };
}
const alice = { kind: "member", id: "alice-id", name: "Alice Smith", role: "editor" };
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
      seedRun({ id: "r1", actor: alice, createdAt: "2026-01-01T03:05:00.000Z" }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T15:45:00.000Z",
        status: "failed",
        error: "timeout detail",
        result: { output: { markdown: "ng" }, steps: [{ durationMs: 300 }], mode: "llm" },
      }),
      seedRun({ id: "r3", actor: bob, createdAt: "2025-06-01T03:15:00.000Z", status: "failed" }),
      seedRun({ id: "r4", actor: bob, createdAt: "2025-06-02T09:25:00.000Z", status: "failed" }),
      seedRun({
        id: "r5",
        actor: keyOne,
        createdAt: "2024-03-01T21:35:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r6",
        actor: keyOne,
        createdAt: "2024-03-02T21:35:00.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r7",
        actor: { kind: "member", id: "carol-id", name: "CarolLong", role: "viewer" },
        createdAt: "2026-02-01T09:55:00.000Z",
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
      email: "usage-search7-owner@example.com",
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

describe("usage list search 7", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      extendedCategory: "member-failed-llm-multiple-spaced",
      excludeExtendedCategory: "api-key-clean-llm-multiple-compact",
      lastRunMinute: "45",
      excludeLastRunMinute: "25",
      firstRunMinute: "5",
      excludeFirstRunMinute: "15",
      minLengthSpread: "3",
      maxLengthSpread: "6",
      sort: "extended-category",
    });
    for (const [key, value] of Object.entries({
      extendedCategory: "member-failed-llm-multiple-spaced",
      excludeExtendedCategory: "api-key-clean-llm-multiple-compact",
      lastRunMinute: "45",
      excludeLastRunMinute: "25",
      firstRunMinute: "5",
      excludeFirstRunMinute: "15",
      minLengthSpread: "3",
      maxLengthSpread: "6",
      sort: "extended-category",
    }))
      assert.equal(params.get(key), value, key);
    for (const filters of [
      { extendedCategory: "member-clean-demo-single-compact", excludeExtendedCategory: "member-clean-demo-single-compact" },
      { extendedCategory: "member-clean-demo-single-compact", detailCategory: "member-failed-demo-single" },
      { extendedCategory: "member-clean-demo-single-compact", actorKind: "api_key" },
      { extendedCategory: "member-clean-demo-single-compact", stateCategory: "failed-demo-single" },
      { extendedCategory: "member-clean-demo-single-spaced", maxNameLength: "1" },
      { excludeExtendedCategory: "member-clean-demo-single-compact", detailCategory: "member-clean-demo-single", maxNameLength: "1" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "state-category",
        JSON.stringify(filters),
      );
    for (const filters of [
      { lastRunMinute: "45", excludeLastRunMinute: "45" },
      { firstRunMinute: "5", excludeFirstRunMinute: "5" },
      { minLengthSpread: "31", maxTotalLength: "30" },
      { minLengthSpread: "10", minShortestLength: "5", maxTotalLength: "24" },
      { minLengthSpread: "8", maxLongestLength: "7" },
      { maxLengthSpread: "4", minNameLength: "10", maxIdLength: "5" },
      { maxLengthSpread: "4", minLongestLength: "10", maxShortestLength: "5" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minLengthSpread: "7",
        maxLengthSpread: "5",
      }),
      "range",
    );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        extendedCategory: "member-failed-llm-multiple-spaced",
        lastRunMinute: "45",
        firstRunMinute: "5",
        minLengthSpread: "3",
      }),
      4,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の拡張区分で絞り込み",
      "利用状況の除外拡張区分で絞り込み",
      "利用状況の最終実行分で絞り込み",
      "利用状況の除外最終実行分で絞り込み",
      "利用状況の最初の実行分で絞り込み",
      "利用状況の除外最初の実行分で絞り込み",
      "利用状況の文字数差の下限",
      "利用状況の文字数差の上限",
      "メンバー・失敗あり・LLMあり・2回以上・空白あり",
      "APIキー・失敗なし・LLMあり・2回以上・空白なし",
      "拡張区分順",
      "最終実行分の早い順",
      "最初の実行分の早い順",
      "文字数差の小さい順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("拡張区分・最終／最初の実行分・文字数差で絞り込む", async () => {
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
    assert.deepEqual(await memberIds("extendedCategory=member-failed-llm-multiple-spaced"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("extendedCategory=api-key-clean-llm-multiple-spaced"), ["key-one-id"]);
    assert.deepEqual(await memberIds("extendedCategory=api-key-clean-llm-multiple-spaced"), []);
    assert.deepEqual(await memberIds("excludeExtendedCategory=member-clean-demo-single-compact"), ["alice-id", "bob-id"]);
    assert.deepEqual(await apiKeyIds("excludeExtendedCategory=member-clean-demo-single-compact"), ["key-one-id"]);
    assert.deepEqual(await memberIds("lastRunMinute=45"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeLastRunMinute=25"), ["alice-id", "carol-id"]);
    assert.deepEqual(await apiKeyIds("lastRunMinute=35"), ["key-one-id"]);
    assert.deepEqual(await memberIds("firstRunMinute=5"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeFirstRunMinute=5"), ["bob-id", "carol-id"]);
    assert.deepEqual(await apiKeyIds("firstRunMinute=35"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minLengthSpread=5"), ["alice-id"]);
    assert.deepEqual(await memberIds("maxLengthSpread=3"), ["bob-id", "carol-id"]);
    assert.deepEqual(await apiKeyIds("maxLengthSpread=3"), ["key-one-id"]);
    const counts = (await api(usagePath)).body.usage.counts;
    assert.equal(counts.extendedCategories.length, 32);
    assert.deepEqual(
      counts.extendedCategories.filter((entry) => entry.count > 0),
      [
        { extendedCategory: "member-clean-demo-single-compact", count: 1 },
        { extendedCategory: "member-failed-llm-multiple-spaced", count: 1 },
        { extendedCategory: "member-failed-demo-multiple-compact", count: 1 },
        { extendedCategory: "api-key-clean-llm-multiple-spaced", count: 1 },
      ],
    );
    assert.deepEqual(counts.lastRunMinutes, [
      { minute: 25, count: 1 },
      { minute: 35, count: 1 },
      { minute: 45, count: 1 },
      { minute: 55, count: 1 },
    ]);
    assert.deepEqual(counts.firstRunMinutes, [
      { minute: 5, count: 1 },
      { minute: 15, count: 1 },
      { minute: 35, count: 1 },
      { minute: 55, count: 1 },
    ]);
    const openapi = await api("/api/openapi.json");
    const params = openapi.body.paths["/api/workspace/usage"].get.parameters.map(
      (entry) => entry.name,
    );
    for (const name of ["extendedCategory", "excludeExtendedCategory", "lastRunMinute", "excludeLastRunMinute", "firstRunMinute", "excludeFirstRunMinute", "minLengthSpread", "maxLengthSpread"])
      assert.ok(params.includes(name), name);
    const summary = openapi.body.components.schemas.UsageSummary;
    for (const name of ["extendedCategories", "lastRunMinutes", "firstRunMinutes"])
      assert.ok(summary.properties.counts.required.includes(name), name);
  });

  it("拡張区分・最終／最初の実行分・文字数差順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["extended-category", ["carol-id", "alice-id", "bob-id"]],
      ["extended-category-desc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-minute-asc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-minute-desc", ["carol-id", "alice-id", "bob-id"]],
      ["first-run-minute-asc", ["alice-id", "bob-id", "carol-id"]],
      ["first-run-minute-desc", ["carol-id", "bob-id", "alice-id"]],
      ["length-spread-asc", ["bob-id", "carol-id", "alice-id"]],
      ["length-spread-desc", ["alice-id", "bob-id", "carol-id"]],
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
      "extendedCategory=member-clean-demo-single-compact&excludeExtendedCategory=member-clean-demo-single-compact",
      "extendedCategory=member-clean-demo-single-compact&detailCategory=member-failed-demo-single",
      "extendedCategory=member-clean-demo-single-compact&actorKind=api_key",
      "extendedCategory=member-clean-demo-single-compact&stateCategory=failed-demo-single",
      "extendedCategory=member-clean-demo-single-spaced&maxNameLength=1",
      "excludeExtendedCategory=member-clean-demo-single-compact&detailCategory=member-clean-demo-single&maxNameLength=1",
      "lastRunMinute=45&excludeLastRunMinute=45",
      "firstRunMinute=5&excludeFirstRunMinute=5",
      "minLengthSpread=31&maxTotalLength=30",
      "minLengthSpread=10&minShortestLength=5&maxTotalLength=24",
      "minLengthSpread=8&maxLongestLength=7",
      "maxLengthSpread=4&minNameLength=10&maxIdLength=5",
      "maxLengthSpread=4&minLongestLength=10&maxShortestLength=5",
      "minLengthSpread=7&maxLengthSpread=5",
      "extendedCategory=bad",
      "lastRunMinute=60",
      "firstRunMinute=-1",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
