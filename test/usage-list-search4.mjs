// 📊 利用状況の検索拡充4のテスト
// 複合区分・最終実行年月・ID文字数・LLM割合範囲、
// 複合区分・最終実行年月・ID文字数順と、不正条件の 400 を固定する。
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
const PORT = 3304;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search4-data-"));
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
      email: "usage-search4-owner@example.com",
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

describe("usage list search 4", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      category: "mixed-mixed-mode",
      excludeCategory: "all-failed-demo-only",
      lastRunMonth: "2026-01",
      excludeLastRunMonth: "2024-03",
      minIdLength: "6",
      maxIdLength: "10",
      minLlmShare: "10",
      maxLlmShare: "90",
      sort: "category",
    });
    for (const [key, value] of Object.entries({
      category: "mixed-mixed-mode",
      excludeCategory: "all-failed-demo-only",
      lastRunMonth: "2026-01",
      excludeLastRunMonth: "2024-03",
      minIdLength: "6",
      maxIdLength: "10",
      minLlmShare: "10",
      maxLlmShare: "90",
      sort: "category",
    }))
      assert.equal(params.get(key), value, key);
    for (const filters of [
      { category: "mixed-mixed-mode", excludeCategory: "mixed-mixed-mode" },
      { category: "mixed-mixed-mode", outcome: "all-success" },
      { category: "all-success-llm-only", mode: "demo" },
      { category: "all-success-demo-only", minLlmShare: "1" },
      { excludeCategory: "all-success-llm-only", outcome: "all-success", mode: "llm" },
      { lastRunMonth: "2026-01", lastRunYear: "2025" },
      { lastRunMonth: "2026-01", excludeLastRunMonth: "2026-01" },
      { mode: "demo", minLlmShare: "1" },
    ])
      assert.equal(
        usageListFilterError({ ...emptyUsageListFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minIdLength: "9",
        maxIdLength: "2",
      }),
      "range",
    );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        category: "mixed-mixed-mode",
        lastRunMonth: "2026-01",
        minIdLength: "6",
        minLlmShare: "10",
      }),
      4,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の複合区分で絞り込み",
      "利用状況の除外複合区分で絞り込み",
      "利用状況の最終実行年月で絞り込み",
      "利用状況の除外最終実行年月で絞り込み",
      "利用状況のID文字数の下限",
      "利用状況のID文字数の上限",
      "利用状況のLLM割合の下限",
      "利用状況のLLM割合の上限",
      "全成功・LLMのみ",
      "複合区分順",
      "最終実行年月の古い順",
      "IDの短い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複合区分・最終実行年月・ID文字数・LLM割合で絞り込む", async () => {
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
    assert.deepEqual(await memberIds("category=mixed-mixed-mode"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("category=all-success-llm-only"), ["key-one-id"]);
    assert.deepEqual(await memberIds("excludeCategory=all-success-demo-only"), ["alice-id", "bob-id"]);
    assert.deepEqual(await memberIds("lastRunMonth=2026-01"), ["alice-id"]);
    assert.deepEqual(await memberIds("excludeLastRunMonth=2026-02"), ["alice-id", "bob-id"]);
    assert.deepEqual(await apiKeyIds("lastRunMonth=2024-03"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minIdLength=8"), ["alice-id", "carol-id"]);
    assert.deepEqual(await memberIds("maxIdLength=6"), ["bob-id"]);
    assert.deepEqual(await apiKeyIds("minIdLength=10"), ["key-one-id"]);
    assert.deepEqual(await memberIds("minLlmShare=1"), ["alice-id"]);
    assert.deepEqual(await memberIds("maxLlmShare=0"), ["bob-id", "carol-id"]);
    assert.deepEqual(await apiKeyIds("minLlmShare=100"), ["key-one-id"]);
    const counts = (await api(usagePath)).body.usage.counts;
    assert.deepEqual(
      counts.categories.filter((entry) => entry.count > 0),
      [
        { category: "all-success-llm-only", count: 1 },
        { category: "all-success-demo-only", count: 1 },
        { category: "mixed-mixed-mode", count: 1 },
        { category: "all-failed-demo-only", count: 1 },
      ],
    );
    assert.equal(counts.categories.length, 9);
    assert.deepEqual(counts.lastRunMonths, [
      { month: "2026-02", count: 1 },
      { month: "2026-01", count: 1 },
      { month: "2025-06", count: 1 },
      { month: "2024-03", count: 1 },
    ]);
    const openapi = await api("/api/openapi.json");
    const params = openapi.body.paths["/api/workspace/usage"].get.parameters.map(
      (entry) => entry.name,
    );
    for (const name of ["category", "excludeCategory", "lastRunMonth", "excludeLastRunMonth", "minIdLength", "maxIdLength", "minLlmShare", "maxLlmShare"])
      assert.ok(params.includes(name), name);
  });

  it("複合区分・最終実行年月・ID文字数順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["category", ["carol-id", "alice-id", "bob-id"]],
      ["category-desc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-month-asc", ["bob-id", "alice-id", "carol-id"]],
      ["last-run-month-desc", ["carol-id", "alice-id", "bob-id"]],
      ["id-length-asc", ["bob-id", "alice-id", "carol-id"]],
      ["id-length-desc", ["alice-id", "carol-id", "bob-id"]],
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
      "category=mixed-mixed-mode&excludeCategory=mixed-mixed-mode",
      "lastRunMonth=2026-01&excludeLastRunMonth=2026-01",
      "category=mixed-mixed-mode&outcome=all-success",
      "category=mixed-mixed-mode&excludeOutcome=mixed",
      "category=all-success-llm-only&mode=demo",
      "category=all-success-demo-only&excludeMode=demo",
      "category=all-success-demo-only&minLlmShare=1",
      "category=all-success-llm-only&maxLlmShare=90",
      "category=mixed-mixed-mode&minLlmShare=100",
      "excludeCategory=all-success-llm-only&outcome=all-success&mode=llm",
      "lastRunMonth=2026-01&lastRunYear=2025",
      "lastRunMonth=2026-01&excludeLastRunYear=2026",
      "mode=demo&minLlmShare=1",
      "mode=llm&maxLlmShare=90",
      "minIdLength=9&maxIdLength=2",
      "minLlmShare=90&maxLlmShare=10",
      "category=bad",
      "lastRunMonth=2026-13",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
