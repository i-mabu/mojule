// 🪝 Webhook 一覧の検索拡充3のテスト
// 条件変換・画面接続と、API の最終利用年・失効年・公開接頭辞の
// 文字数・有効期間・並び順・集計を固定する。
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
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3296;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search3-"));
let child;

function seedTrigger(overrides) {
  return {
    recipeId: "search-recipe",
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
      // 🔀 有効・利用あり（接頭辞4文字、最終利用2025年）
      seedTrigger({
        id: "alpha-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T00:00:00.000Z",
        lastUsedAt: "2025-12-31T00:00:00.000Z",
      }),
      // 🔀 有効・未利用（接頭辞10文字）
      seedTrigger({
        id: "beta-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      // 🔀 失効済み・利用あり（接頭辞12文字、有効期間4日、失効2026年）
      seedTrigger({
        id: "gamma-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T00:00:00.000Z",
        lastUsedAt: "2026-01-04T00:00:00.000Z",
        revokedAt: "2026-01-06T00:00:00.000Z",
      }),
      // 🔀 失効済み・未利用（接頭辞16文字、有効期間31日、失効2025年）
      seedTrigger({
        id: "delta-trigger",
        name: "Delta x",
        prefix: "wh_delta00000000",
        createdAt: "2025-07-01T00:00:00.000Z",
        revokedAt: "2025-08-01T00:00:00.000Z",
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
      id: "search-recipe",
      name: "Search recipe",
      description: "検索確認用",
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
const listPath = "/api/recipes/search-recipe/triggers";
const ids = (body) => body.triggers.map((trigger) => trigger.id);

describe("webhook list search 3", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      lastUsedYear: "2026",
      excludeLastUsedYear: "2025",
      revokedYear: "2026",
      excludeRevokedYear: "2025",
      minPrefixLength: "10",
      maxPrefixLength: "16",
      minLifetimeDays: "1",
      maxLifetimeDays: "30",
      sort: "lifetime-asc",
    });
    assert.equal(params.get("lastUsedYear"), "2026");
    assert.equal(params.get("excludeLastUsedYear"), "2025");
    assert.equal(params.get("revokedYear"), "2026");
    assert.equal(params.get("excludeRevokedYear"), "2025");
    assert.equal(params.get("minPrefixLength"), "10");
    assert.equal(params.get("maxPrefixLength"), "16");
    assert.equal(params.get("minLifetimeDays"), "1");
    assert.equal(params.get("maxLifetimeDays"), "30");
    assert.equal(params.get("sort"), "lifetime-asc");
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        lastUsedYear: "2026",
        revokedYear: "2026",
        minPrefixLength: "10",
        minLifetimeDays: "1",
      }),
      4,
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lastUsedYear: "2026",
        excludeLastUsedYear: "2026",
      }),
      "lastUsedYear",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        usage: "unused",
        lastUsedYear: "2026",
      }),
      "lastUsedYear",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        revokedYear: "2026",
        excludeRevokedYear: "2026",
      }),
      "revokedYear",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        status: "active",
        revokedYear: "2026",
      }),
      "revokedYear",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        minPrefixLength: "16",
        maxPrefixLength: "10",
      }),
      "prefixLength",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        minLifetimeDays: "30",
        maxLifetimeDays: "1",
      }),
      "lifetime",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        status: "active",
        minLifetimeDays: "1",
      }),
      "lifetime",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lifecycle: "active-used",
        revokedYear: "2026",
      }),
      "lifecycle",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lifecycle: "revoked-unused",
        lastUsedYear: "2026",
      }),
      "lifecycle",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの最終利用年で絞り込み",
      "Webhookの除外最終利用年で絞り込み",
      "Webhookの失効年で絞り込み",
      "Webhookの除外失効年で絞り込み",
      "Webhookの公開接頭辞文字数下限",
      "Webhookの公開接頭辞文字数上限",
      "Webhookの有効期間下限",
      "Webhookの有効期間上限",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("最終利用年と除外最終利用年で絞り込み、集計を返す", async () => {
    const year = await api(`${listPath}?lastUsedYear=2026`);
    assert.deepEqual(ids(year.body), ["gamma-trigger"]);
    assert.equal(year.body.totalAll, 4);
    assert.deepEqual(year.body.lastUsedYears, [
      { year: 2026, count: 1 },
      { year: 2025, count: 1 },
    ]);
    // 🗓️ 未利用は除外最終利用年では残る。
    const excluded = await api(`${listPath}?excludeLastUsedYear=2026`);
    assert.deepEqual(ids(excluded.body), [
      "alpha-trigger",
      "beta-trigger",
      "delta-trigger",
    ]);
    // 🔐 秘密値は一覧応答に含めない。
    assert.ok(!JSON.stringify(year.body).includes("tokenHash"));
  });

  it("失効年・除外失効年・接頭辞文字数・有効期間で絞り込む", async () => {
    const year = await api(`${listPath}?revokedYear=2025`);
    assert.deepEqual(ids(year.body), ["delta-trigger"]);
    assert.deepEqual(year.body.revokedYears, [
      { year: 2026, count: 1 },
      { year: 2025, count: 1 },
    ]);
    // 🗓️ 未失効は除外失効年では残る。
    const excluded = await api(`${listPath}?excludeRevokedYear=2025`);
    assert.deepEqual(ids(excluded.body), [
      "alpha-trigger",
      "beta-trigger",
      "gamma-trigger",
    ]);
    const length = await api(
      `${listPath}?minPrefixLength=10&maxPrefixLength=12`,
    );
    assert.deepEqual(ids(length.body), ["beta-trigger", "gamma-trigger"]);
    const lifetime = await api(
      `${listPath}?minLifetimeDays=1&maxLifetimeDays=30`,
    );
    assert.deepEqual(ids(lifetime.body), ["gamma-trigger"]);
    const longLifetime = await api(`${listPath}?minLifetimeDays=31`);
    assert.deepEqual(ids(longLifetime.body), ["delta-trigger"]);
  });

  it("複合区分逆順・接頭辞文字数・有効期間で並び替える", async () => {
    const lifecycleDesc = await api(`${listPath}?sort=lifecycle-desc`);
    assert.deepEqual(ids(lifecycleDesc.body), [
      "delta-trigger",
      "gamma-trigger",
      "beta-trigger",
      "alpha-trigger",
    ]);
    const prefixAsc = await api(`${listPath}?sort=prefix-length-asc`);
    assert.deepEqual(ids(prefixAsc.body), [
      "alpha-trigger",
      "beta-trigger",
      "gamma-trigger",
      "delta-trigger",
    ]);
    const prefixDesc = await api(`${listPath}?sort=prefix-length-desc`);
    assert.deepEqual(ids(prefixDesc.body), [
      "delta-trigger",
      "gamma-trigger",
      "beta-trigger",
      "alpha-trigger",
    ]);
    // ⏳ 未失効は有効期間の並びで向きによらず後ろ（発行順）。
    const lifetimeAsc = await api(`${listPath}?sort=lifetime-asc`);
    assert.deepEqual(ids(lifetimeAsc.body), [
      "gamma-trigger",
      "delta-trigger",
      "alpha-trigger",
      "beta-trigger",
    ]);
    const lifetimeDesc = await api(`${listPath}?sort=lifetime-desc`);
    assert.deepEqual(ids(lifetimeDesc.body), [
      "delta-trigger",
      "gamma-trigger",
      "alpha-trigger",
      "beta-trigger",
    ]);
  });

  it("不正な条件・矛盾は 400 で返す", async () => {
    for (const query of [
      "lastUsedYear=2026&excludeLastUsedYear=2026",
      "lastUsedYear=1800",
      "usage=unused&lastUsedYear=2026",
      "excludeUsage=used&lastUsedYear=2026",
      "revokedYear=2026&excludeRevokedYear=2026",
      "status=active&revokedYear=2026",
      "excludeStatus=revoked&revokedYear=2026",
      "minPrefixLength=16&maxPrefixLength=10",
      "minPrefixLength=-1",
      "minLifetimeDays=30&maxLifetimeDays=1",
      "status=active&minLifetimeDays=1",
      "lifecycle=active-used&revokedYear=2026",
      "lifecycle=active-used&minLifetimeDays=1",
      "lifecycle=revoked-unused&lastUsedYear=2026",
      "sort=bogus",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
