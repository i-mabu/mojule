// 📊 利用状況の集計の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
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
const PORT = 3269;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-usage-filter-data-"));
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
      seedRun({ id: "r1", actor: alice }),
      seedRun({
        id: "r2",
        actor: alice,
        createdAt: "2026-01-02T00:00:00.000Z",
        status: "failed",
        result: {
          output: { markdown: "ng" },
          steps: [{ durationMs: 300 }],
          mode: "llm",
        },
      }),
      seedRun({
        id: "r3",
        actor: bob,
        recipeId: "beta-flow",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      seedRun({
        id: "r4",
        actor: keyOne,
        createdAt: "2026-01-04T00:00:00.000Z",
      }),
      seedRun({
        id: "r5",
        actor: { kind: "anonymous" },
        createdAt: "2026-01-05T00:00:00.000Z",
      }),
      seedRun({
        id: "r6",
        source: "webhook",
        triggerId: "trigger-id",
        createdAt: "2026-01-06T00:00:00.000Z",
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
      email: "usage-filter-owner@example.com",
      password: "usage-filter-password",
      name: "Usage Filter Owner",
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

describe("usage list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = usageListParams(
      {
        ...emptyUsageListFilters,
        query: "  alice  ",
        actorKind: "member",
        status: "failed",
        mode: "llm",
        recipeId: " alpha-flow ",
        sort: "name-asc",
        from: "2026-01-01T00:00",
        to: "2026-01-03T23:59",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alice");
    assert.equal(params.get("actorKind"), "member");
    assert.equal(params.get("status"), "failed");
    assert.equal(params.get("mode"), "llm");
    assert.equal(params.get("recipeId"), "alpha-flow");
    assert.equal(params.get("sort"), "name-asc");
    assert.ok(params.get("from"));
    assert.ok(params.get("to"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(usageListParams(emptyUsageListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeUsageListFilterCount(emptyUsageListFilters), 0);
    assert.equal(
      activeUsageListFilterCount({
        ...emptyUsageListFilters,
        query: "x",
        actorKind: "member",
        status: "success",
        mode: "demo",
        recipeId: "alpha-flow",
        sort: "name-asc",
        from: "2026-01-01T00:00",
        to: "2026-01-02T00:00",
      }),
      7,
    );
    assert.deepEqual(
      usageListPeriodRange("past7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-02T00:00", to: "2026-01-08T23:59" },
    );
    assert.equal(
      usageListFilterError({
        ...emptyUsageListFilters,
        from: "2026-01-03T00:00",
        to: "2026-01-02T00:00",
      }),
      "period",
    );
    assert.equal(usageListFilterError(emptyUsageListFilters), null);
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "利用状況検索",
      "利用状況の実行者で絞り込み",
      "利用状況の成否で絞り込み",
      "利用状況のモードで絞り込み",
      "利用状況のレシピIDで絞り込み",
      "利用状況の並び順",
      "利用状況の期間プリセット",
      "条件に合う利用状況はありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("usageListParams(filters"));
    assert.ok(app.includes("refreshUsage(debouncedUsageFilters)"));
  });

  it("利用状況 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api(usagePath);
    assert.equal(all.status, 200);
    const summary = all.body.usage;
    assert.equal(summary.totals.total, 6);
    // 📌 条件なしは従来どおり回数の多い順。
    assert.deepEqual(
      summary.members.map((entry) => entry.userId),
      ["alice-id", "bob-id"],
    );
    assert.deepEqual(summary.counts.members, { total: 2, totalAll: 2 });
    assert.deepEqual(summary.counts.apiKeys, { total: 1, totalAll: 1 });
    assert.deepEqual(summary.counts.statuses, [
      { status: "success", count: 5 },
      { status: "failed", count: 1 },
    ]);
    assert.deepEqual(summary.counts.modes, [
      { mode: "demo", count: 5 },
      { mode: "llm", count: 1 },
    ]);
    assert.equal(
      summary.counts.actorKinds.find((entry) => entry.kind === "member")
        .count,
      3,
    );

    const byKeyword = await api(`${usagePath}?q=mk_one`);
    assert.equal(byKeyword.body.usage.totals.total, 1);
    assert.deepEqual(
      byKeyword.body.usage.apiKeys.map((entry) => entry.apiKeyId),
      ["key-one-id"],
    );
    assert.deepEqual(byKeyword.body.usage.members, []);
    // 🔎 選択肢用の集計は絞り込みで消えない。
    assert.deepEqual(
      byKeyword.body.usage.counts.statuses,
      summary.counts.statuses,
    );
    assert.deepEqual(byKeyword.body.usage.counts.members, {
      total: 0,
      totalAll: 2,
    });

    const byKind = await api(`${usagePath}?actorKind=webhook`);
    assert.equal(byKind.body.usage.totals.total, 1);
    assert.equal(byKind.body.usage.unattributed.total, 1);
    const byStatus = await api(`${usagePath}?status=failed`);
    assert.deepEqual(
      byStatus.body.usage.members.map((entry) => entry.userId),
      ["alice-id"],
    );
    assert.equal(byStatus.body.usage.members[0].successRate, 0);
    const byMode = await api(`${usagePath}?mode=llm`);
    assert.equal(byMode.body.usage.totals.total, 1);
    const byRecipe = await api(`${usagePath}?recipeId=beta-flow`);
    assert.deepEqual(
      byRecipe.body.usage.members.map((entry) => entry.userId),
      ["bob-id"],
    );

    const nameSorted = await api(`${usagePath}?sort=name-desc`);
    assert.deepEqual(
      nameSorted.body.usage.members.map((entry) => entry.userId),
      ["bob-id", "alice-id"],
    );
    const rateSorted = await api(`${usagePath}?sort=success-rate-desc`);
    assert.deepEqual(
      rateSorted.body.usage.members.map((entry) => entry.userId),
      ["bob-id", "alice-id"],
    );
    const lastRunSorted = await api(`${usagePath}?sort=last-run-asc`);
    assert.deepEqual(
      lastRunSorted.body.usage.members.map((entry) => entry.userId),
      ["alice-id", "bob-id"],
    );

    const period = await api(
      `${usagePath}?from=2026-01-03T00:00:00.000Z&to=2026-01-03T23:59:59.000Z`,
    );
    assert.equal(period.body.usage.totals.total, 1);
    assert.deepEqual(period.body.usage.counts.members, {
      total: 1,
      totalAll: 1,
    });

    const page = await api(`${usagePath}?limit=1&offset=1`);
    assert.deepEqual(
      page.body.usage.members.map((entry) => entry.userId),
      ["bob-id"],
    );
    assert.deepEqual(page.body.usage.apiKeys, []);
    assert.deepEqual(page.body.usage.counts.members, {
      total: 2,
      totalAll: 2,
    });

    const invalid = await api(`${usagePath}?status=done`);
    assert.equal(invalid.status, 400);
    const unknown = await api(`${usagePath}?bogus=1`);
    assert.equal(unknown.status, 400);
    const reversed = await api(
      `${usagePath}?from=2026-01-03T00:00:00.000Z&to=2026-01-02T00:00:00.000Z`,
    );
    assert.equal(reversed.status, 400);
  });
});
