// 🪝 Webhook 一覧の検索拡充のテスト
// 複数語・引用句・除外語のキーワード、検索対象、除外状態・除外利用有無、
// 失効期間、関連度などの並び順と、不正条件の 400 を固定する。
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
const PORT = 3278;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search-data-"));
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
        name: "Gamma alpha",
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

describe("webhook list search", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      query: " alpha -beta ",
      match: "name",
      excludeStatus: "revoked",
      excludeUsage: "unused",
      sort: "relevance",
      lastFrom: "2026-01-01",
      lastTo: "2026-01-31",
    });
    assert.equal(params.get("q"), "alpha -beta");
    assert.equal(params.get("match"), "name");
    assert.equal(params.get("excludeStatus"), "revoked");
    assert.equal(params.get("excludeUsage"), "unused");
    assert.equal(params.get("sort"), "relevance");
    assert.ok(params.get("lastUsedFrom"));
    assert.ok(params.get("lastUsedTo"));
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        match: "prefix",
        excludeStatus: "revoked",
        lastFrom: "2026-01-01",
      }),
      3,
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        status: "active",
        excludeStatus: "active",
      }),
      "status",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        usage: "used",
        excludeUsage: "used",
      }),
      "usage",
    );
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        lastFrom: "2026-01-31",
        lastTo: "2026-01-01",
      }),
      "lastUsed",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの検索対象",
      "Webhookの除外状態で絞り込み",
      "Webhookの除外利用有無で絞り込み",
      "Webhook最終利用開始日",
      "Webhook最終利用終了日",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    const multi = await api(
      `${listPath}?q=${encodeURIComponent("alpha hook")}`,
    );
    assert.deepEqual(ids(multi.body), ["alpha-trigger"]);
    const phrase = await api(
      `${listPath}?q=${encodeURIComponent('"gamma alpha"')}`,
    );
    assert.deepEqual(ids(phrase.body), ["gamma-trigger"]);
    const negated = await api(
      `${listPath}?q=${encodeURIComponent("hook -beta")}`,
    );
    assert.deepEqual(ids(negated.body), ["alpha-trigger"]);
    const byName = await api(`${listPath}?q=alpha&match=name`);
    assert.deepEqual(ids(byName.body), ["alpha-trigger", "gamma-trigger"]);
    const byPrefix = await api(`${listPath}?q=alpha&match=prefix`);
    assert.deepEqual(ids(byPrefix.body), ["alpha-trigger"]);
    const byStatus = await api(`${listPath}?q=revoked&match=status`);
    assert.deepEqual(ids(byStatus.body), ["beta-trigger"]);
    // 🔐 秘密値は一覧応答に含めない。
    assert.ok(!JSON.stringify(multi.body).includes("tokenHash"));
  });

  it("除外状態・除外利用有無・失効期間で絞り込む", async () => {
    const excludeStatus = await api(`${listPath}?excludeStatus=revoked`);
    assert.deepEqual(ids(excludeStatus.body), [
      "alpha-trigger",
      "gamma-trigger",
    ]);
    assert.equal(excludeStatus.body.totalAll, 3);
    const excludeUsage = await api(`${listPath}?excludeUsage=unused`);
    assert.deepEqual(ids(excludeUsage.body), [
      "alpha-trigger",
      "beta-trigger",
    ]);
    const revokedRange = await api(
      `${listPath}?revokedFrom=2026-01-05T00:00:00.000Z&revokedTo=2026-01-05T23:59:59.000Z`,
    );
    assert.deepEqual(ids(revokedRange.body), ["beta-trigger"]);
  });

  it("関連度・接頭辞・優先順で並び替える", async () => {
    const relevance = await api(`${listPath}?q=alpha&sort=relevance`);
    // ⭐ 名前と接頭辞の両方に一致する alpha が先に来る。
    assert.deepEqual(ids(relevance.body), ["alpha-trigger", "gamma-trigger"]);
    const prefixDesc = await api(`${listPath}?sort=prefix-desc`);
    assert.deepEqual(ids(prefixDesc.body), [
      "gamma-trigger",
      "beta-trigger",
      "alpha-trigger",
    ]);
    const revokedFirst = await api(`${listPath}?sort=revoked-first`);
    assert.equal(ids(revokedFirst.body)[0], "beta-trigger");
    const unusedFirst = await api(`${listPath}?sort=unused-first`);
    assert.equal(ids(unusedFirst.body)[0], "gamma-trigger");
    const usedFirst = await api(`${listPath}?sort=used-first`);
    assert.equal(ids(usedFirst.body).at(-1), "gamma-trigger");
  });

  it("不正な条件・矛盾は 400 で返す", async () => {
    for (const query of [
      "match=bogus",
      "status=active&excludeStatus=active",
      "usage=used&excludeUsage=used",
      "usage=unused&lastUsedFrom=2026-01-01T00:00:00.000Z",
      "status=active&revokedFrom=2026-01-01T00:00:00.000Z",
      "revokedFrom=2026-01-06T00:00:00.000Z&revokedTo=2026-01-05T00:00:00.000Z",
      "sort=bogus",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
