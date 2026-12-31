// 📊 利用状況の検索拡充2のテスト
// 除外条件、ロール、エラー文・版記録の有無、集計値範囲、
// 成功数・モード数順と、不正条件の 400 を固定する。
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
const PORT = 3285;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search2-data-"));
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
      seedRun({
        id: "r1",
        actor: alice,
        result: {
          output: { markdown: "ok" },
          steps: [{ moduleId: "input.message", durationMs: 100 }],
          mode: "demo",
        },
      }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T00:00:00.000Z",
        status: "failed",
        error: "timeout detail",
        errorCode: "TIMEOUT",
        recipeVersion: 2,
        result: {
          output: { markdown: "ng" },
          steps: [{ moduleId: "ai.respond", durationMs: 300 }],
          mode: "llm",
        },
      }),
      seedRun({
        id: "r3",
        actor: alice,
        recipeId: "beta-flow",
        createdAt: "2026-01-03T00:00:00.000Z",
        recipeVersion: 3,
      }),
      seedRun({
        id: "r4",
        actor: bob,
        recipeId: "beta-flow",
        createdAt: "2026-01-04T00:00:00.000Z",
        status: "failed",
        error: "busy detail",
        errorCode: "CONCURRENCY_LIMIT",
        result: {
          output: { markdown: "ng" },
          steps: [{ moduleId: "ai.respond", durationMs: 50 }],
          mode: "demo",
        },
      }),
      seedRun({
        id: "r5",
        actor: bob,
        createdAt: "2026-01-05T00:00:00.000Z",
        status: "failed",
      }),
      seedRun({
        id: "r6",
        actor: keyOne,
        createdAt: "2026-01-06T00:00:00.000Z",
      }),
      seedRun({
        id: "r7",
        actor: keyOne,
        recipeId: "gamma-flow",
        createdAt: "2026-01-07T00:00:00.000Z",
      }),
      seedRun({
        id: "r8",
        actor: { kind: "anonymous" },
        createdAt: "2026-01-08T00:00:00.000Z",
      }),
      seedRun({
        id: "r9",
        source: "webhook",
        triggerId: "trigger-id",
        createdAt: "2026-01-09T00:00:00.000Z",
      }),
      seedRun({
        id: "r10",
        source: "schedule",
        scheduleId: "schedule-id",
        createdAt: "2026-01-10T00:00:00.000Z",
      }),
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
      email: "usage-search2-owner@example.com",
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

describe("usage list search 2", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      excludeStatus: "failed",
      excludeMode: "llm",
      excludeRecipeId: "beta-flow",
      excludeSource: "webhook",
      excludeModuleId: "ai.respond",
      role: "editor",
      excludeRole: "viewer",
      hasError: "true",
      hasRecipeVersion: "true",
      recipeVersion: "2",
      minFailed: "1",
      maxFailed: "3",
      minSuccessRate: "50",
      maxSuccessRate: "90",
      minAverageDurationMs: "100",
      maxAverageDurationMs: "500",
      sort: "success-desc",
    });
    for (const [key, value] of Object.entries({
      excludeStatus: "failed",
      excludeMode: "llm",
      excludeRecipeId: "beta-flow",
      excludeSource: "webhook",
      excludeModuleId: "ai.respond",
      role: "editor",
      excludeRole: "viewer",
      hasError: "true",
      hasRecipeVersion: "true",
      recipeVersion: "2",
      minFailed: "1",
      maxFailed: "3",
      minSuccessRate: "50",
      maxSuccessRate: "90",
      minAverageDurationMs: "100",
      maxAverageDurationMs: "500",
      sort: "success-desc",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        status: "failed",
        excludeStatus: "failed",
      }),
      "conflict",
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minSuccessRate: "90",
        maxSuccessRate: "50",
      }),
      "range",
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の除外成否で絞り込み",
      "利用状況の除外モードで絞り込み",
      "利用状況の除外レシピで絞り込み",
      "利用状況の除外起動経路で絞り込み",
      "利用状況の除外モジュールで絞り込み",
      "利用状況のロールで絞り込み",
      "利用状況の除外ロールで絞り込み",
      "利用状況のエラー文の有無で絞り込み",
      "利用状況のレシピ版記録の有無で絞り込み",
      "利用状況の失敗数の下限",
      "利用状況の成功率の下限",
      "利用状況の平均所要時間の下限",
      "成功の多い順",
      "LLM実行の多い順",
      "デモ実行の多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("除外条件・ロール・有無・版で絞り込む", async () => {
    const cases = [
      ["excludeStatus=failed", 7],
      ["excludeMode=llm", 9],
      ["excludeRecipeId=beta-flow", 8],
      ["excludeSource=webhook", 9],
      ["excludeModuleId=ai.respond", 8],
      ["role=editor", 3],
      ["excludeRole=editor", 7],
      ["hasError=true", 2],
      ["hasError=false", 8],
      ["hasRecipeVersion=true", 2],
      ["hasRecipeVersion=false", 8],
      ["recipeVersion=2", 1],
    ];
    for (const [query, total] of cases) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.equal(result.body.usage.totals.total, total, query);
    }
    const counts = (await api(usagePath)).body.usage.counts;
    assert.deepEqual(counts.roles, [
      { role: "editor", count: 3 },
      { role: "viewer", count: 2 },
    ]);
    assert.deepEqual(counts.errorPresence, [
      { hasError: true, count: 2 },
      { hasError: false, count: 8 },
    ]);
    assert.deepEqual(counts.versionPresence, [
      { hasRecipeVersion: true, count: 2 },
      { hasRecipeVersion: false, count: 8 },
    ]);
  });

  it("集計値範囲と成功数・モード数順で並べ替える", async () => {
    const failed = await api(`${usagePath}?minFailed=2`);
    assert.deepEqual(
      failed.body.usage.members.map((entry) => entry.userId),
      ["bob-id"],
    );
    const rate = await api(`${usagePath}?minSuccessRate=60&maxSuccessRate=70`);
    assert.deepEqual(
      rate.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    const duration = await api(
      `${usagePath}?minAverageDurationMs=150&maxAverageDurationMs=200`,
    );
    assert.deepEqual(
      duration.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    for (const [sort, expected] of [
      ["success-desc", ["alice-id", "bob-id"]],
      ["success-asc", ["bob-id", "alice-id"]],
      ["llm-desc", ["alice-id", "bob-id"]],
      ["llm-asc", ["bob-id", "alice-id"]],
      ["demo-desc", ["alice-id", "bob-id"]],
      ["demo-asc", ["alice-id", "bob-id"]],
    ]) {
      const result = await api(`${usagePath}?sort=${sort}`);
      assert.deepEqual(
        result.body.usage.members.map((entry) => entry.userId),
        expected,
        sort,
      );
    }
  });

  it("不正な条件は 400 で返す", async () => {
    for (const query of [
      "status=failed&excludeStatus=failed",
      "mode=llm&excludeMode=llm",
      "source=webhook&excludeSource=webhook",
      "recipeId=alpha-flow&excludeRecipeId=alpha-flow",
      "moduleId=ai.respond&excludeModuleId=ai.respond",
      "role=editor&excludeRole=editor",
      "hasError=false&errorCode=TIMEOUT",
      "hasRecipeVersion=false&recipeVersion=2",
      "minFailed=3&maxFailed=1",
      "minSuccessRate=90&maxSuccessRate=50",
      "minSuccessRate=101",
      "minAverageDurationMs=500&maxAverageDurationMs=100",
      "hasError=yes",
      "recipeVersion=0",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
