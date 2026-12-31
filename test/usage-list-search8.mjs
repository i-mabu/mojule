// 📊 利用状況の検索拡充8のテスト
// 全区分・最終／最初の実行秒・中央値項目文字数・名前の単語数、
// 全区分・最終／最初の実行秒・中央値項目・名前の単語数順と、
// 不正条件の 400 を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立て、
// 実行履歴を種として入れて確認する。秘密値は一覧・集計に含めない。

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
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3347;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search8-data-"));
let child;
let ownerCookie = "";

function seedRun(overrides) {
  return {
    recipeId: "alpha-flow",
    message: "種の実行",
    createdAt: "2026-01-01T03:05:07.000Z",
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
const carol = { kind: "member", id: "carol-id", name: "CarolLong" };
const dave = { kind: "member", id: "dave-id", name: "Dave Long Name", role: "admin" };
const keyOne = {
  kind: "api_key",
  id: "key-one-id",
  name: "Key One",
  prefix: "mk_one0000",
};
const keyTwo = { kind: "api_key", id: "k2", name: "Solo" };

before(async () => {
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      seedRun({ id: "r1", actor: alice, createdAt: "2026-01-01T03:05:07.000Z" }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T15:45:47.000Z",
        status: "failed",
        error: "秘密マーカーXYZ",
        message: "秘密マーカーXYZ",
        result: { output: { markdown: "ng" }, steps: [{ durationMs: 300 }], mode: "llm" },
      }),
      seedRun({ id: "r3", actor: bob, createdAt: "2025-06-01T03:15:17.000Z", status: "failed" }),
      seedRun({ id: "r4", actor: bob, createdAt: "2025-06-02T09:25:27.000Z", status: "failed" }),
      seedRun({
        id: "r5",
        actor: keyOne,
        createdAt: "2024-03-01T21:35:35.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({
        id: "r6",
        actor: keyOne,
        createdAt: "2024-03-02T21:35:45.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({ id: "r7", actor: carol, createdAt: "2026-02-01T09:55:57.000Z" }),
      seedRun({
        id: "r8",
        actor: dave,
        createdAt: "2026-03-01T10:10:10.000Z",
        result: { output: { markdown: "ok" }, steps: [{ durationMs: 100 }], mode: "llm" },
      }),
      seedRun({ id: "r9", actor: keyTwo, createdAt: "2026-04-01T01:02:03.000Z", status: "failed" }),
      seedRun({ id: "r10", actor: { kind: "anonymous" }, createdAt: "2026-02-02T00:00:00.000Z" }),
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
      email: "usage-search8-owner@example.com",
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

describe("usage list search 8", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      fullCategory: "member-failed-llm-multiple-spaced-detail-recorded",
      excludeFullCategory: "api-key-clean-llm-multiple-spaced-detail-recorded",
      lastRunSecond: "47",
      excludeLastRunSecond: "27",
      firstRunSecond: "7",
      excludeFirstRunSecond: "17",
      minMedianLength: "6",
      maxMedianLength: "8",
      minNameWords: "1",
      maxNameWords: "2",
      sort: "full-category",
    });
    for (const [key, value] of Object.entries({
      fullCategory: "member-failed-llm-multiple-spaced-detail-recorded",
      excludeFullCategory: "api-key-clean-llm-multiple-spaced-detail-recorded",
      lastRunSecond: "47",
      excludeLastRunSecond: "27",
      firstRunSecond: "7",
      excludeFirstRunSecond: "17",
      minMedianLength: "6",
      maxMedianLength: "8",
      minNameWords: "1",
      maxNameWords: "2",
      sort: "full-category",
    }))
      assert.equal(params.get(key), value, key);
    for (const filters of [
      { fullCategory: "member-clean-demo-single-compact-detail-missing", excludeFullCategory: "member-clean-demo-single-compact-detail-missing" },
      { fullCategory: "member-clean-demo-single-compact-detail-missing", extendedCategory: "member-failed-demo-single-compact" },
      { fullCategory: "member-clean-demo-single-compact-detail-missing", detailCategory: "member-failed-demo-single" },
      { fullCategory: "member-clean-demo-single-spaced-detail-missing", maxNameWords: "0" },
      { fullCategory: "member-clean-demo-single-compact-detail-missing", minNameWords: "2" },
      { fullCategory: "api-key-clean-llm-multiple-spaced-detail-recorded", role: "editor" },
      { fullCategory: "member-clean-demo-single-compact-detail-missing", role: "editor" },
      { excludeFullCategory: "member-clean-llm-single-spaced-detail-recorded", detailCategory: "member-clean-llm-single", minNameWords: "2", role: "admin" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "state-category",
        JSON.stringify(filters),
      );
    for (const filters of [
      { lastRunSecond: "47", excludeLastRunSecond: "47" },
      { firstRunSecond: "7", excludeFirstRunSecond: "7" },
      { minMedianLength: "31", maxTotalLength: "30" },
      { minMedianLength: "9", maxLongestLength: "8" },
      { minMedianLength: "9", maxNameLength: "8", maxIdLength: "8", maxLongestLength: "8" },
      { maxMedianLength: "4", minShortestLength: "5" },
      { maxMedianLength: "4", minNameLength: "5", minIdLength: "5", minShortestLength: "5" },
      { minMedianLength: "10", maxShortestLength: "5", maxLengthSpread: "4" },
      { minNameWords: "3", maxNameLength: "4" },
      { minNameWords: "2", extendedCategory: "member-clean-demo-single-compact" },
      { maxNameWords: "0", extendedCategory: "member-clean-demo-single-spaced" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    for (const filters of [
      { minMedianLength: "7", maxMedianLength: "5" },
      { minNameWords: "3", maxNameWords: "2" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "range",
        JSON.stringify(filters),
      );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        fullCategory: "member-failed-llm-multiple-spaced-detail-recorded",
        lastRunSecond: "47",
        firstRunSecond: "7",
        minMedianLength: "6",
        minNameWords: "1",
      }),
      5,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の全区分で絞り込み",
      "利用状況の除外全区分で絞り込み",
      "利用状況の最終実行秒で絞り込み",
      "利用状況の除外最終実行秒で絞り込み",
      "利用状況の最初の実行秒で絞り込み",
      "利用状況の除外最初の実行秒で絞り込み",
      "利用状況の中央値項目文字数の下限",
      "利用状況の中央値項目文字数の上限",
      "利用状況の名前の単語数の下限",
      "利用状況の名前の単語数の上限",
      "メンバー・失敗あり・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり",
      "APIキー・失敗なし・LLMあり・2回以上・空白あり・ロール／接頭辞の記録あり",
      "全区分順",
      "最終実行秒の早い順",
      "最初の実行秒の早い順",
      "中央値項目の短い順",
      "名前の単語数の少ない順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("全区分・最終／最初の実行秒・中央値項目・名前の単語数で絞り込む", async () => {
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
    assert.deepEqual(await memberIds("fullCategory=member-failed-llm-multiple-spaced-detail-recorded"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("fullCategory=api-key-clean-llm-multiple-spaced-detail-recorded"), ["key-one-id"]);
    assert.deepEqual(await memberIds("fullCategory=api-key-clean-llm-multiple-spaced-detail-recorded"), []);
    assert.deepEqual(await memberIds("excludeFullCategory=member-clean-demo-single-compact-detail-missing"), ["alice-id", "bob-id", "dave-id"]);
    assert.deepEqual(await apiKeyIds("excludeFullCategory=member-clean-demo-single-compact-detail-missing"), ["key-one-id", "k2"]);
    assert.deepEqual(await memberIds("lastRunSecond=47"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeLastRunSecond=27"), ["alice-id", "carol-id", "dave-id"]);
    assert.deepEqual(await apiKeyIds("lastRunSecond=45"), ["key-one-id"]);
    assert.deepEqual(await memberIds("firstRunSecond=7"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeFirstRunSecond=7"), ["bob-id", "carol-id", "dave-id"]);
    assert.deepEqual(await apiKeyIds("firstRunSecond=35"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minMedianLength=8"), ["alice-id", "carol-id"]);
    assert.deepEqual(await memberIds("maxMedianLength=7"), ["bob-id", "dave-id"]);
    assert.deepEqual(await apiKeyIds("minMedianLength=10"), ["key-one-id"]);
    assert.deepEqual(await apiKeyIds("maxMedianLength=2"), ["k2"]);
    assert.deepEqual(await memberIds("minNameWords=2"), ["alice-id", "dave-id"]);
    assert.deepEqual(await memberIds("maxNameWords=1"), ["bob-id", "carol-id"]);
    const all = await api(usagePath);
    assert.ok(!JSON.stringify(all.body).includes("秘密マーカーXYZ"));
    const counts = all.body.usage.counts;
    assert.equal(counts.fullCategories.length, 64);
    assert.deepEqual(
      counts.fullCategories.filter((entry) => entry.count > 0),
      [
        { fullCategory: "member-clean-llm-single-spaced-detail-recorded", count: 1 },
        { fullCategory: "member-clean-demo-single-compact-detail-missing", count: 1 },
        { fullCategory: "member-failed-llm-multiple-spaced-detail-recorded", count: 1 },
        { fullCategory: "member-failed-demo-multiple-compact-detail-recorded", count: 1 },
        { fullCategory: "api-key-clean-llm-multiple-spaced-detail-recorded", count: 1 },
        { fullCategory: "api-key-failed-demo-single-compact-detail-missing", count: 1 },
      ],
    );
    assert.deepEqual(counts.lastRunSeconds, [
      { second: 3, count: 1 },
      { second: 10, count: 1 },
      { second: 27, count: 1 },
      { second: 45, count: 1 },
      { second: 47, count: 1 },
      { second: 57, count: 1 },
    ]);
    assert.deepEqual(counts.firstRunSeconds, [
      { second: 3, count: 1 },
      { second: 7, count: 1 },
      { second: 10, count: 1 },
      { second: 17, count: 1 },
      { second: 35, count: 1 },
      { second: 57, count: 1 },
    ]);
    const openapi = await api("/api/openapi.json");
    const params = openapi.body.paths["/api/workspace/usage"].get.parameters.map(
      (entry) => entry.name,
    );
    for (const name of ["fullCategory", "excludeFullCategory", "lastRunSecond", "excludeLastRunSecond", "firstRunSecond", "excludeFirstRunSecond", "minMedianLength", "maxMedianLength", "minNameWords", "maxNameWords"])
      assert.ok(params.includes(name), name);
    const summary = openapi.body.components.schemas.UsageSummary;
    for (const name of ["fullCategories", "lastRunSeconds", "firstRunSeconds"])
      assert.ok(summary.properties.counts.required.includes(name), name);
  });

  it("全区分・最終／最初の実行秒・中央値項目・名前の単語数順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["full-category", ["dave-id", "carol-id", "alice-id", "bob-id"]],
      ["full-category-desc", ["bob-id", "alice-id", "carol-id", "dave-id"]],
      ["last-run-second-asc", ["dave-id", "bob-id", "alice-id", "carol-id"]],
      ["last-run-second-desc", ["carol-id", "alice-id", "bob-id", "dave-id"]],
      ["first-run-second-asc", ["alice-id", "dave-id", "bob-id", "carol-id"]],
      ["first-run-second-desc", ["carol-id", "bob-id", "dave-id", "alice-id"]],
      ["median-length-asc", ["bob-id", "dave-id", "alice-id", "carol-id"]],
      ["median-length-desc", ["alice-id", "carol-id", "dave-id", "bob-id"]],
      ["name-words-asc", ["bob-id", "carol-id", "alice-id", "dave-id"]],
      ["name-words-desc", ["dave-id", "alice-id", "bob-id", "carol-id"]],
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
      "fullCategory=member-clean-demo-single-compact-detail-missing&excludeFullCategory=member-clean-demo-single-compact-detail-missing",
      "fullCategory=member-clean-demo-single-compact-detail-missing&extendedCategory=member-failed-demo-single-compact",
      "fullCategory=member-clean-demo-single-compact-detail-missing&detailCategory=member-failed-demo-single",
      "fullCategory=member-clean-demo-single-spaced-detail-missing&maxNameWords=0",
      "fullCategory=member-clean-demo-single-compact-detail-missing&minNameWords=2",
      "fullCategory=api-key-clean-llm-multiple-spaced-detail-recorded&role=editor",
      "fullCategory=member-clean-demo-single-compact-detail-missing&role=editor",
      "excludeFullCategory=member-clean-llm-single-spaced-detail-recorded&detailCategory=member-clean-llm-single&minNameWords=2&role=admin",
      "lastRunSecond=47&excludeLastRunSecond=47",
      "firstRunSecond=7&excludeFirstRunSecond=7",
      "minMedianLength=31&maxTotalLength=30",
      "minMedianLength=9&maxLongestLength=8",
      "minMedianLength=9&maxNameLength=8&maxIdLength=8&maxLongestLength=8",
      "maxMedianLength=4&minShortestLength=5",
      "maxMedianLength=4&minNameLength=5&minIdLength=5&minShortestLength=5",
      "minMedianLength=10&maxShortestLength=5&maxLengthSpread=4",
      "minNameWords=3&maxNameLength=4",
      "minNameWords=2&extendedCategory=member-clean-demo-single-compact",
      "maxNameWords=0&extendedCategory=member-clean-demo-single-spaced",
      "minMedianLength=7&maxMedianLength=5",
      "minNameWords=3&maxNameWords=2",
      "fullCategory=bad",
      "lastRunSecond=60",
      "firstRunSecond=-1",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
