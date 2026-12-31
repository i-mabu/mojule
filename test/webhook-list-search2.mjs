// 🪝 Webhook 一覧の検索拡充2のテスト
// 条件変換・画面接続と、API の複合区分・発行年・名前文字数・
// 失効期間・並び順・集計を固定する。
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
const PORT = 3284;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search2-"));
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
      // 🔀 有効・利用あり（2025年、名前2文字）
      seedTrigger({
        id: "alpha-trigger",
        name: "Al",
        prefix: "wh_alpha0000",
        createdAt: "2025-06-01T00:00:00.000Z",
        lastUsedAt: "2026-01-02T00:00:00.000Z",
      }),
      // 🔀 有効・未利用（2026年、名前9文字）
      seedTrigger({
        id: "beta-trigger",
        name: "Beta hook",
        prefix: "wh_beta00000",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      // 🔀 失効済み・利用あり（2026年、名前5文字）
      seedTrigger({
        id: "gamma-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T00:00:00.000Z",
        lastUsedAt: "2026-01-04T00:00:00.000Z",
        revokedAt: "2026-01-06T00:00:00.000Z",
      }),
      // 🔀 失効済み・未利用（2025年、名前7文字）
      seedTrigger({
        id: "delta-trigger",
        name: "Delta x",
        prefix: "wh_delta0000",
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

describe("webhook list search 2", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      lifecycle: "active-unused",
      excludeLifecycle: "revoked-used",
      createdYear: "2026",
      excludeCreatedYear: "2025",
      minNameLength: "3",
      maxNameLength: "9",
      sort: "lifecycle",
      revokedFrom: "2026-01-01",
      revokedTo: "2026-01-31",
    });
    assert.equal(params.get("lifecycle"), "active-unused");
    assert.equal(params.get("excludeLifecycle"), "revoked-used");
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("minNameLength"), "3");
    assert.equal(params.get("maxNameLength"), "9");
    assert.equal(params.get("sort"), "lifecycle");
    assert.ok(params.get("revokedFrom"));
    assert.ok(params.get("revokedTo"));
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        lifecycle: "active-used",
        createdYear: "2026",
        minNameLength: "2",
        revokedFrom: "2026-01-01",
      }),
      4,
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lifecycle: "active-used",
        status: "revoked",
      }),
      "lifecycle",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lifecycle: "active-unused",
        lastFrom: "2026-01-01",
      }),
      "lifecycle",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        createdYear: "2026",
        excludeCreatedYear: "2026",
      }),
      "year",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        minNameLength: "9",
        maxNameLength: "3",
      }),
      "nameLength",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        revokedFrom: "2026-01-31",
        revokedTo: "2026-01-01",
      }),
      "revoked",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの複合区分で絞り込み",
      "Webhookの除外複合区分で絞り込み",
      "Webhookの発行年で絞り込み",
      "Webhookの除外発行年で絞り込み",
      "Webhookの名前文字数下限",
      "Webhookの名前文字数上限",
      "Webhook失効開始日",
      "Webhook失効終了日",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複合区分と除外複合区分で絞り込み、集計を返す", async () => {
    const activeUnused = await api(`${listPath}?lifecycle=active-unused`);
    assert.deepEqual(ids(activeUnused.body), ["beta-trigger"]);
    assert.equal(activeUnused.body.totalAll, 4);
    assert.deepEqual(activeUnused.body.lifecycles, [
      { lifecycle: "active-used", count: 1 },
      { lifecycle: "active-unused", count: 1 },
      { lifecycle: "revoked-used", count: 1 },
      { lifecycle: "revoked-unused", count: 1 },
    ]);
    const excluded = await api(
      `${listPath}?excludeLifecycle=revoked-unused`,
    );
    assert.deepEqual(ids(excluded.body), [
      "alpha-trigger",
      "beta-trigger",
      "gamma-trigger",
    ]);
    // 🔐 秘密値は一覧応答に含めない。
    assert.ok(!JSON.stringify(activeUnused.body).includes("tokenHash"));
  });

  it("発行年・除外発行年・名前文字数・失効期間で絞り込む", async () => {
    const year = await api(`${listPath}?createdYear=2025`);
    assert.deepEqual(ids(year.body), ["alpha-trigger", "delta-trigger"]);
    assert.deepEqual(year.body.years, [
      { year: 2026, count: 2 },
      { year: 2025, count: 2 },
    ]);
    const excludeYear = await api(`${listPath}?excludeCreatedYear=2025`);
    assert.deepEqual(ids(excludeYear.body), [
      "beta-trigger",
      "gamma-trigger",
    ]);
    const length = await api(
      `${listPath}?minNameLength=5&maxNameLength=7`,
    );
    assert.deepEqual(ids(length.body), ["gamma-trigger", "delta-trigger"]);
    const revokedRange = await api(
      `${listPath}?revokedFrom=2026-01-01T00:00:00.000Z&revokedTo=2026-01-31T23:59:59.000Z`,
    );
    assert.deepEqual(ids(revokedRange.body), ["gamma-trigger"]);
  });

  it("名前文字数・ID・複合区分・失効日時で並び替える", async () => {
    const lengthAsc = await api(`${listPath}?sort=name-length-asc`);
    assert.deepEqual(ids(lengthAsc.body), [
      "alpha-trigger",
      "gamma-trigger",
      "delta-trigger",
      "beta-trigger",
    ]);
    const lengthDesc = await api(`${listPath}?sort=name-length-desc`);
    assert.deepEqual(ids(lengthDesc.body), [
      "beta-trigger",
      "delta-trigger",
      "gamma-trigger",
      "alpha-trigger",
    ]);
    const idDesc = await api(`${listPath}?sort=id-desc`);
    assert.deepEqual(ids(idDesc.body), [
      "gamma-trigger",
      "delta-trigger",
      "beta-trigger",
      "alpha-trigger",
    ]);
    const lifecycle = await api(`${listPath}?sort=lifecycle`);
    assert.deepEqual(ids(lifecycle.body), [
      "alpha-trigger",
      "beta-trigger",
      "gamma-trigger",
      "delta-trigger",
    ]);
    const revokedDesc = await api(`${listPath}?sort=revoked-desc`);
    assert.deepEqual(ids(revokedDesc.body), [
      "gamma-trigger",
      "delta-trigger",
      "alpha-trigger",
      "beta-trigger",
    ]);
    const revokedAsc = await api(`${listPath}?sort=revoked-asc`);
    assert.deepEqual(ids(revokedAsc.body), [
      "delta-trigger",
      "gamma-trigger",
      "alpha-trigger",
      "beta-trigger",
    ]);
  });

  it("不正な条件・矛盾は 400 で返す", async () => {
    for (const query of [
      "lifecycle=bogus",
      "lifecycle=active-used&excludeLifecycle=active-used",
      "lifecycle=active-used&status=revoked",
      "lifecycle=active-used&usage=unused",
      "lifecycle=active-used&excludeStatus=active",
      "lifecycle=active-unused&lastUsedFrom=2026-01-01T00:00:00.000Z",
      "lifecycle=active-used&revokedFrom=2026-01-01T00:00:00.000Z",
      "createdYear=2026&excludeCreatedYear=2026",
      "createdYear=1800",
      "minNameLength=9&maxNameLength=3",
      "minNameLength=-1",
      "sort=bogus",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
