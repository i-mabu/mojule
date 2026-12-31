// 🪝 Webhook 一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 専用サーバーへ対象レシピのトリガーを種として入れて確認する。
// 種のハッシュはダミーで、応答に秘密値が含まれないことも確かめる。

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
const source = read("client/src/webhook-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeWebhookListFilterCount,
  emptyWebhookListFilters,
  webhookListFilterError,
  webhookListParams,
  webhookListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3268;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-filter-data-"));
let child;

function seedTrigger(overrides) {
  return {
    recipeId: "filter-recipe",
    prefix: "wh_dummy0000",
    tokenHash: "0".repeat(64),
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "triggers.json"),
    JSON.stringify([
      seedTrigger({
        id: "alpha-trigger",
        name: "Alpha hook",
        prefix: "wh_alpha0000",
        createdAt: "2026-01-01T00:00:00.000Z",
        lastUsedAt: "2026-01-02T00:00:00.000Z",
      }),
      seedTrigger({
        id: "beta-trigger",
        name: "Beta hook",
        prefix: "wh_beta00000",
        createdAt: "2026-01-03T00:00:00.000Z",
        lastUsedAt: "2026-01-04T00:00:00.000Z",
        revokedAt: "2026-01-05T00:00:00.000Z",
      }),
      seedTrigger({
        id: "gamma-trigger",
        name: "Gamma hook",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T00:00:00.000Z",
      }),
      seedTrigger({
        id: "other-trigger",
        recipeId: "other-recipe",
        name: "Other hook",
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
  const saved = await fetch(`${base}/api/recipes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "filter-recipe",
      name: "Filter recipe",
      description: "絞り込み確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    }),
  });
  assert.equal(saved.status, 201);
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
  const response = await fetch(`${base}${pathname}`);
  return { status: response.status, body: await response.json() };
}
const listPath = "/api/recipes/filter-recipe/triggers";

describe("webhook list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = webhookListParams(
      {
        ...emptyWebhookListFilters,
        query: "  alpha  ",
        status: "active",
        usage: "used",
        sort: "last-used-desc",
        from: "2026-01-01",
        to: "2026-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("status"), "active");
    assert.equal(params.get("usage"), "used");
    assert.equal(params.get("sort"), "last-used-desc");
    assert.ok(params.get("createdFrom"));
    assert.ok(params.get("createdTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(webhookListParams(emptyWebhookListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeWebhookListFilterCount(emptyWebhookListFilters), 0);
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        query: "x",
        status: "active",
        usage: "unused",
        sort: "name-asc",
        from: "2026-01-01",
        to: "2026-01-02",
      }),
      5,
    );
    assert.deepEqual(
      webhookListPeriodRange("past7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-02", to: "2026-01-08" },
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
    assert.equal(webhookListFilterError(emptyWebhookListFilters), null);
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhook検索",
      "Webhookの状態で絞り込み",
      "Webhookの利用有無で絞り込み",
      "Webhookの並び順",
      "Webhookの発行期間プリセット",
      "条件に合うWebhookはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("webhookListParams(filters"));
    assert.ok(
      app.includes("refreshTriggers(triggerRecipeId, debouncedWebhookFilters)"),
    );
  });

  it("Webhook 一覧 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    // 📌 条件なしは従来どおり発行順で、他レシピ分は含めない。
    assert.deepEqual(
      all.body.triggers.map((trigger) => trigger.id),
      ["alpha-trigger", "beta-trigger", "gamma-trigger"],
    );
    assert.deepEqual(all.body.statuses, [
      { status: "active", count: 2 },
      { status: "revoked", count: 1 },
    ]);
    assert.deepEqual(all.body.usages, [
      { usage: "used", count: 2 },
      { usage: "unused", count: 1 },
    ]);
    // 🔐 秘密値は一覧応答に含めない。
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    const byKeyword = await api(`${listPath}?q=wh_beta`);
    assert.deepEqual(
      byKeyword.body.triggers.map((trigger) => trigger.id),
      ["beta-trigger"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.statuses, all.body.statuses);

    const byStatus = await api(`${listPath}?status=revoked`);
    assert.deepEqual(
      byStatus.body.triggers.map((trigger) => trigger.id),
      ["beta-trigger"],
    );
    const byUsage = await api(`${listPath}?usage=unused`);
    assert.deepEqual(
      byUsage.body.triggers.map((trigger) => trigger.id),
      ["gamma-trigger"],
    );

    const nameSorted = await api(`${listPath}?sort=name-desc`);
    assert.deepEqual(
      nameSorted.body.triggers.map((trigger) => trigger.id),
      ["gamma-trigger", "beta-trigger", "alpha-trigger"],
    );
    const lastUsedSorted = await api(`${listPath}?sort=last-used-desc`);
    assert.deepEqual(
      lastUsedSorted.body.triggers.map((trigger) => trigger.id),
      ["beta-trigger", "alpha-trigger", "gamma-trigger"],
    );
    const statusSorted = await api(`${listPath}?sort=status`);
    assert.deepEqual(
      statusSorted.body.triggers.map((trigger) => trigger.id),
      ["alpha-trigger", "gamma-trigger", "beta-trigger"],
    );

    const createdRange = await api(
      `${listPath}?createdFrom=2026-01-02T00:00:00.000Z&createdTo=2026-01-02T23:59:59.000Z`,
    );
    assert.deepEqual(
      createdRange.body.triggers.map((trigger) => trigger.id),
      ["gamma-trigger"],
    );
    const lastUsedRange = await api(
      `${listPath}?lastUsedFrom=2099-01-01T00:00:00.000Z`,
    );
    assert.deepEqual(lastUsedRange.body.triggers, []);

    const page = await api(`${listPath}?limit=1&offset=1`);
    assert.equal(page.body.triggers.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api(`${listPath}?status=done`);
    assert.equal(invalid.status, 400);
    const unknown = await api(`${listPath}?bogus=1`);
    assert.equal(unknown.status, 400);
    const reversed = await api(
      `${listPath}?createdFrom=2026-01-03T00:00:00.000Z&createdTo=2026-01-02T00:00:00.000Z`,
    );
    assert.equal(reversed.status, 400);
  });
});
