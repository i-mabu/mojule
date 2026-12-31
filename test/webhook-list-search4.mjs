// 🪝 Webhook 一覧の検索拡充4のテスト
// 条件変換・画面接続と、API の発行・最終利用・失効年月・ID 文字数・
// 並び順・集計を固定する。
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
const PORT = 3303;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search4-"));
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
      // 🔀 有効・利用あり（ID 9文字、発行2025-06、最終利用2025-12）
      seedTrigger({
        id: "a-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T00:00:00.000Z",
        lastUsedAt: "2025-12-31T00:00:00.000Z",
      }),
      // 🔀 有効・未利用（ID 10文字、発行2026-01）
      seedTrigger({
        id: "bb-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      // 🔀 失効済み・利用あり（ID 11文字、発行・最終利用・失効とも2026-01）
      seedTrigger({
        id: "ccc-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T00:00:00.000Z",
        lastUsedAt: "2026-01-04T00:00:00.000Z",
        revokedAt: "2026-01-06T00:00:00.000Z",
      }),
      // 🔀 失効済み・未利用（ID 12文字、発行2025-07、失効2025-08）
      seedTrigger({
        id: "dddd-trigger",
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

describe("webhook list search 4", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      createdMonth: "2026-01",
      excludeCreatedMonth: "2025-06",
      lastUsedMonth: "2026-01",
      excludeLastUsedMonth: "2025-12",
      revokedMonth: "2026-01",
      excludeRevokedMonth: "2025-08",
      minIdLength: "10",
      maxIdLength: "12",
      sort: "created-month-asc",
    });
    assert.equal(params.get("createdMonth"), "2026-01");
    assert.equal(params.get("excludeCreatedMonth"), "2025-06");
    assert.equal(params.get("lastUsedMonth"), "2026-01");
    assert.equal(params.get("excludeLastUsedMonth"), "2025-12");
    assert.equal(params.get("revokedMonth"), "2026-01");
    assert.equal(params.get("excludeRevokedMonth"), "2025-08");
    assert.equal(params.get("minIdLength"), "10");
    assert.equal(params.get("maxIdLength"), "12");
    assert.equal(params.get("sort"), "created-month-asc");
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        createdMonth: "2026-01",
        lastUsedMonth: "2026-01",
        revokedMonth: "2026-01",
        minIdLength: "10",
      }),
      4,
    );
    for (const [filters, error] of [
      [
        { createdMonth: "2026-01", excludeCreatedMonth: "2026-01" },
        "createdMonth",
      ],
      [{ createdMonth: "2026-01", createdYear: "2025" }, "createdMonth"],
      [
        { createdMonth: "2026-01", excludeCreatedYear: "2026" },
        "createdMonth",
      ],
      [
        { lastUsedMonth: "2026-01", excludeLastUsedMonth: "2026-01" },
        "lastUsedMonth",
      ],
      [{ usage: "unused", lastUsedMonth: "2026-01" }, "lastUsedMonth"],
      [
        { revokedMonth: "2026-01", excludeRevokedMonth: "2026-01" },
        "revokedMonth",
      ],
      [{ status: "active", revokedMonth: "2026-01" }, "revokedMonth"],
      [{ minIdLength: "12", maxIdLength: "10" }, "idLength"],
      [{ lifecycle: "active-used", revokedMonth: "2026-01" }, "lifecycle"],
      [
        { lifecycle: "revoked-unused", lastUsedMonth: "2026-01" },
        "lifecycle",
      ],
      [
        {
          status: "active",
          usage: "used",
          excludeLifecycle: "active-used",
        },
        "lifecycle",
      ],
    ]) {
      assert.equal(
        webhookListFilterError({ ...emptyWebhookListFilters, ...filters }),
        error,
      );
    }
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの発行年月で絞り込み",
      "Webhookの除外発行年月で絞り込み",
      "Webhookの最終利用年月で絞り込み",
      "Webhookの除外最終利用年月で絞り込み",
      "Webhookの失効年月で絞り込み",
      "Webhookの除外失効年月で絞り込み",
      "WebhookのID文字数下限",
      "WebhookのID文字数上限",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("発行年月と除外発行年月で絞り込み、集計を返す", async () => {
    const month = await api(`${listPath}?createdMonth=2026-01`);
    assert.deepEqual(ids(month.body), ["bb-trigger", "ccc-trigger"]);
    assert.equal(month.body.totalAll, 4);
    assert.deepEqual(month.body.createdMonths, [
      { month: "2026-01", count: 2 },
      { month: "2025-07", count: 1 },
      { month: "2025-06", count: 1 },
    ]);
    const excluded = await api(`${listPath}?excludeCreatedMonth=2026-01`);
    assert.deepEqual(ids(excluded.body), ["a-trigger", "dddd-trigger"]);
    // 🔐 秘密値は一覧応答に含めない。
    assert.ok(!JSON.stringify(month.body).includes("tokenHash"));
  });

  it("最終利用年月・失効年月とその除外・ID文字数で絞り込む", async () => {
    const lastUsed = await api(`${listPath}?lastUsedMonth=2025-12`);
    assert.deepEqual(ids(lastUsed.body), ["a-trigger"]);
    assert.deepEqual(lastUsed.body.lastUsedMonths, [
      { month: "2026-01", count: 1 },
      { month: "2025-12", count: 1 },
    ]);
    // 🗓️ 未利用は除外最終利用年月では残る。
    const excludedLastUsed = await api(
      `${listPath}?excludeLastUsedMonth=2026-01`,
    );
    assert.deepEqual(ids(excludedLastUsed.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
    ]);
    const revoked = await api(`${listPath}?revokedMonth=2025-08`);
    assert.deepEqual(ids(revoked.body), ["dddd-trigger"]);
    assert.deepEqual(revoked.body.revokedMonths, [
      { month: "2026-01", count: 1 },
      { month: "2025-08", count: 1 },
    ]);
    // 🗓️ 未失効は除外失効年月では残る。
    const excludedRevoked = await api(
      `${listPath}?excludeRevokedMonth=2025-08`,
    );
    assert.deepEqual(ids(excludedRevoked.body), [
      "a-trigger",
      "bb-trigger",
      "ccc-trigger",
    ]);
    const length = await api(`${listPath}?minIdLength=10&maxIdLength=11`);
    assert.deepEqual(ids(length.body), ["bb-trigger", "ccc-trigger"]);
  });

  it("年月とID文字数で並び替える", async () => {
    const createdAsc = await api(`${listPath}?sort=created-month-asc`);
    assert.deepEqual(ids(createdAsc.body), [
      "a-trigger",
      "dddd-trigger",
      "ccc-trigger",
      "bb-trigger",
    ]);
    const createdDesc = await api(`${listPath}?sort=created-month-desc`);
    assert.deepEqual(ids(createdDesc.body), [
      "ccc-trigger",
      "bb-trigger",
      "dddd-trigger",
      "a-trigger",
    ]);
    // 🕒 未利用は最終利用年月の並びで向きによらず後ろ（発行順）。
    const lastUsedAsc = await api(`${listPath}?sort=last-used-month-asc`);
    assert.deepEqual(ids(lastUsedAsc.body), [
      "a-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "bb-trigger",
    ]);
    const lastUsedDesc = await api(`${listPath}?sort=last-used-month-desc`);
    assert.deepEqual(ids(lastUsedDesc.body), [
      "ccc-trigger",
      "a-trigger",
      "dddd-trigger",
      "bb-trigger",
    ]);
    // 🕒 未失効は失効年月の並びで向きによらず後ろ（発行順）。
    const revokedAsc = await api(`${listPath}?sort=revoked-month-asc`);
    assert.deepEqual(ids(revokedAsc.body), [
      "dddd-trigger",
      "ccc-trigger",
      "a-trigger",
      "bb-trigger",
    ]);
    const revokedDesc = await api(`${listPath}?sort=revoked-month-desc`);
    assert.deepEqual(ids(revokedDesc.body), [
      "ccc-trigger",
      "dddd-trigger",
      "a-trigger",
      "bb-trigger",
    ]);
    const idAsc = await api(`${listPath}?sort=id-length-asc`);
    assert.deepEqual(ids(idAsc.body), [
      "a-trigger",
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
    ]);
    const idDesc = await api(`${listPath}?sort=id-length-desc`);
    assert.deepEqual(ids(idDesc.body), [
      "dddd-trigger",
      "ccc-trigger",
      "bb-trigger",
      "a-trigger",
    ]);
  });

  it("不正な条件・矛盾は 400 で返す", async () => {
    for (const query of [
      "createdMonth=2026-01&excludeCreatedMonth=2026-01",
      "createdMonth=2026-13",
      "createdMonth=2026-1",
      "createdMonth=2026-01&createdYear=2025",
      "createdMonth=2026-01&excludeCreatedYear=2026",
      "lastUsedMonth=2026-01&excludeLastUsedMonth=2026-01",
      "usage=unused&lastUsedMonth=2026-01",
      "excludeUsage=used&lastUsedMonth=2026-01",
      "lastUsedMonth=2026-01&lastUsedYear=2025",
      "revokedMonth=2026-01&excludeRevokedMonth=2026-01",
      "status=active&revokedMonth=2026-01",
      "excludeStatus=revoked&revokedMonth=2026-01",
      "revokedMonth=2026-01&excludeRevokedYear=2026",
      "minIdLength=12&maxIdLength=10",
      "minIdLength=-1",
      "lifecycle=active-used&revokedMonth=2026-01",
      "lifecycle=revoked-unused&lastUsedMonth=2026-01",
      "status=active&usage=used&excludeLifecycle=active-used",
      "sort=bogus",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
