// 📊 利用状況の検索拡充3のテスト
// 成否区分・最終実行年・成功数・名前文字数範囲、
// 成否区分・名前文字数・LLM割合順と、不正条件の 400 を固定する。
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
const PORT = 3297;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-search3-data-"));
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
      email: "usage-search3-owner@example.com",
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

describe("usage list search 3", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams({
      ...emptyUsageListFilters,
      outcome: "mixed",
      excludeOutcome: "all-failed",
      lastRunYear: "2026",
      excludeLastRunYear: "2024",
      minSuccess: "1",
      maxSuccess: "3",
      minNameLength: "2",
      maxNameLength: "9",
      sort: "llm-share-desc",
    });
    for (const [key, value] of Object.entries({
      outcome: "mixed",
      excludeOutcome: "all-failed",
      lastRunYear: "2026",
      excludeLastRunYear: "2024",
      minSuccess: "1",
      maxSuccess: "3",
      minNameLength: "2",
      maxNameLength: "9",
      sort: "llm-share-desc",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        outcome: "mixed",
        excludeOutcome: "mixed",
      }),
      "conflict",
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        status: "success",
        outcome: "mixed",
      }),
      "conflict",
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        minSuccess: "3",
        maxSuccess: "1",
      }),
      "range",
    );
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        outcome: "mixed",
        lastRunYear: "2026",
        minSuccess: "1",
        minNameLength: "2",
      }),
      4,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "利用状況の成否区分で絞り込み",
      "利用状況の除外成否区分で絞り込み",
      "利用状況の最終実行年で絞り込み",
      "利用状況の除外最終実行年で絞り込み",
      "利用状況の成功数の下限",
      "利用状況の成功数の上限",
      "利用状況の名前文字数の下限",
      "利用状況の名前文字数の上限",
      "全成功・混在・全失敗の順",
      "LLM割合の高い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("成否区分・最終実行年・成功数・名前文字数で絞り込む", async () => {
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
    assert.deepEqual(await memberIds("outcome=mixed"), ["alice-id"]);
    assert.deepEqual(await apiKeyIds("outcome=all-success"), ["key-one-id"]);
    assert.deepEqual(await memberIds("excludeOutcome=all-success"), [
      "alice-id",
      "bob-id",
    ]);
    assert.deepEqual(await memberIds("lastRunYear=2026"), [
      "alice-id",
      "carol-id",
    ]);
    assert.deepEqual(await memberIds("excludeLastRunYear=2026"), ["bob-id"]);
    assert.deepEqual(await apiKeyIds("excludeLastRunYear=2026"), [
      "key-one-id",
    ]);
    assert.deepEqual(await memberIds("minSuccess=2"), []);
    assert.deepEqual(await apiKeyIds("minSuccess=2"), ["key-one-id"]);
    assert.deepEqual(await memberIds("maxSuccess=0"), ["bob-id"]);
    assert.deepEqual(await memberIds("minNameLength=6"), ["carol-id"]);
    assert.deepEqual(await apiKeyIds("minNameLength=6"), ["key-one-id"]);
    assert.deepEqual(await memberIds("maxNameLength=5"), [
      "alice-id",
      "bob-id",
    ]);
    const counts = (await api(usagePath)).body.usage.counts;
    assert.deepEqual(counts.outcomes, [
      { outcome: "all-success", count: 2 },
      { outcome: "mixed", count: 1 },
      { outcome: "all-failed", count: 1 },
    ]);
    assert.deepEqual(counts.lastRunYears, [
      { year: 2026, count: 2 },
      { year: 2025, count: 1 },
      { year: 2024, count: 1 },
    ]);
  });

  it("成否区分・名前文字数・LLM割合順で並べ替える", async () => {
    for (const [sort, expected] of [
      ["outcome", ["carol-id", "alice-id", "bob-id"]],
      ["outcome-desc", ["bob-id", "alice-id", "carol-id"]],
      ["name-length-asc", ["bob-id", "alice-id", "carol-id"]],
      ["name-length-desc", ["carol-id", "alice-id", "bob-id"]],
      ["llm-share-desc", ["alice-id", "bob-id", "carol-id"]],
      ["llm-share-asc", ["bob-id", "carol-id", "alice-id"]],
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
      "outcome=mixed&excludeOutcome=mixed",
      "lastRunYear=2026&excludeLastRunYear=2026",
      "status=success&outcome=mixed",
      "status=failed&outcome=all-success",
      "excludeStatus=success&outcome=mixed",
      "outcome=all-success&minFailed=1",
      "outcome=mixed&maxFailed=0",
      "outcome=all-failed&minSuccess=1",
      "outcome=all-failed&minSuccessRate=1",
      "outcome=mixed&maxSuccess=0",
      "outcome=all-success&maxSuccessRate=90",
      "outcome=mixed&minSuccessRate=100",
      "minSuccess=3&maxSuccess=1",
      "minNameLength=5&maxNameLength=2",
      "outcome=bad",
      "lastRunYear=1800",
      "unknown=1",
    ]) {
      const result = await api(`${usagePath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
