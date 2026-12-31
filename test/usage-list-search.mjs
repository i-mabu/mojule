// 📊 利用状況の検索拡充のテスト
// 複数語・引用句・除外語のキーワード、検索対象、除外実行者、
// 起動経路・エラー種別・使用モジュール・回数範囲、関連度などの
// 並び順と、不正条件の 400 を固定する。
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
const PORT = 3279;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search-data-"));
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
        errorCode: "TIMEOUT",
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
      }),
      seedRun({
        id: "r4",
        actor: bob,
        recipeId: "beta-flow",
        createdAt: "2026-01-04T00:00:00.000Z",
        status: "failed",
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
      email: "usage-search-owner@example.com",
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

describe("usage list search", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      query: "alice alpha",
      match: "name",
      excludeActorKind: "anonymous",
      source: "direct",
      errorCode: "TIMEOUT",
      moduleId: " ai.respond ",
      minTotal: "2",
      maxTotal: "5",
      sort: "relevance",
    });
    assert.equal(params.get("q"), "alice alpha");
    assert.equal(params.get("match"), "name");
    assert.equal(params.get("excludeActorKind"), "anonymous");
    assert.equal(params.get("source"), "direct");
    assert.equal(params.get("errorCode"), "TIMEOUT");
    assert.equal(params.get("moduleId"), "ai.respond");
    assert.equal(params.get("minTotal"), "2");
    assert.equal(params.get("maxTotal"), "5");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(usageListParams(emptyUsageListFilters).toString(), "");
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        match: "name",
        excludeActorKind: "anonymous",
        source: "direct",
        errorCode: "TIMEOUT",
        moduleId: "ai.respond",
        minTotal: "2",
        maxTotal: "5",
      }),
      6,
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        actorKind: "member",
        excludeActorKind: "member",
      }),
      "actorKind",
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minTotal: "5",
        maxTotal: "2",
      }),
      "total",
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の検索対象",
      "利用状況の除外実行者で絞り込み",
      "利用状況の起動経路で絞り込み",
      "利用状況のエラー種別で絞り込み",
      "利用状況の使用モジュールで絞り込み",
      "利用状況の回数の下限",
      "利用状況の回数の上限",
      "失敗の多い順",
      "失敗の少ない順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    const multi = await api(`${usagePath}?q=${encodeURIComponent("alice alpha")}`);
    assert.equal(multi.body.usage.totals.total, 2);
    assert.deepEqual(
      multi.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    const phrase = await api(
      `${usagePath}?q=${encodeURIComponent('"Key One"')}`,
    );
    assert.equal(phrase.body.usage.totals.total, 2);
    assert.deepEqual(
      phrase.body.usage.apiKeys.map((entry) => entry.apiKeyId),
      ["key-one-id"],
    );
    const excluded = await api(
      `${usagePath}?q=${encodeURIComponent("alice -beta")}`,
    );
    assert.equal(excluded.body.usage.totals.total, 2);
    const byPrefix = await api(`${usagePath}?q=mk_one&match=prefix`);
    assert.equal(byPrefix.body.usage.totals.total, 2);
    const wrongTarget = await api(`${usagePath}?q=alice&match=prefix`);
    assert.equal(wrongTarget.body.usage.totals.total, 0);
    const byRole = await api(`${usagePath}?q=editor&match=role`);
    assert.equal(byRole.body.usage.totals.total, 3);
  });

  it("除外実行者・起動経路・エラー種別・使用モジュールで絞り込む", async () => {
    const excluded = await api(`${usagePath}?excludeActorKind=member`);
    assert.equal(excluded.body.usage.totals.total, 5);
    assert.deepEqual(excluded.body.usage.members, []);
    const webhook = await api(`${usagePath}?source=webhook`);
    assert.equal(webhook.body.usage.totals.total, 1);
    assert.equal(webhook.body.usage.unattributed.total, 1);
    const timeout = await api(`${usagePath}?errorCode=TIMEOUT`);
    assert.deepEqual(
      timeout.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    const module = await api(`${usagePath}?moduleId=ai.respond`);
    assert.equal(module.body.usage.totals.total, 2);
    // 🔎 選択肢用の集計は期間内の全件から数える。
    const counts = module.body.usage.counts;
    assert.deepEqual(counts.sources, [
      { source: "direct", count: 8 },
      { source: "webhook", count: 1 },
      { source: "schedule", count: 1 },
    ]);
    assert.deepEqual(counts.errorCodes, [
      { errorCode: "TIMEOUT", count: 1 },
      { errorCode: "CONCURRENCY_LIMIT", count: 1 },
    ]);
    assert.equal(
      counts.recipes.find((entry) => entry.recipeId === "alpha-flow").count,
      7,
    );
    assert.equal(
      counts.modules.find((entry) => entry.moduleId === "ai.respond").count,
      2,
    );
  });

  it("回数範囲と関連度・失敗数順で並べ替える", async () => {
    const min = await api(`${usagePath}?minTotal=2`);
    assert.deepEqual(
      min.body.usage.members.map((entry) => entry.userId),
      ["alice-id", "bob-id"],
    );
    assert.deepEqual(
      min.body.usage.apiKeys.map((entry) => entry.apiKeyId),
      ["key-one-id"],
    );
    const max = await api(`${usagePath}?maxTotal=2`);
    assert.deepEqual(
      max.body.usage.members.map((entry) => entry.userId),
      ["bob-id"],
    );
    assert.deepEqual(max.body.usage.counts.members, {
      total: 1,
      totalAll: 2,
    });
    const relevance = await api(`${usagePath}?q=alice&sort=relevance`);
    assert.deepEqual(
      relevance.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    const failedDesc = await api(`${usagePath}?sort=failed-desc`);
    assert.deepEqual(
      failedDesc.body.usage.members.map((entry) => entry.userId),
      ["bob-id", "alice-id"],
    );
    const failedAsc = await api(`${usagePath}?sort=failed-asc`);
    assert.deepEqual(
      failedAsc.body.usage.members.map((entry) => entry.userId),
      ["alice-id", "bob-id"],
    );
  });

  it("不正な条件は 400 で返す", async () => {
    for (const query of [
      "actorKind=member&excludeActorKind=member",
      "minTotal=5&maxTotal=2",
      "match=bogus",
      "source=bogus",
      "errorCode=bogus",
      "minTotal=-1",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
