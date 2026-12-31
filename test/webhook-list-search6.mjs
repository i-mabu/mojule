// 🪝 Webhook 一覧の検索拡充6のテスト
// 条件変換・画面接続と、API の詳細区分・発行・最終利用・失効の時・
// 合計（レシピ ID 含む）・最短項目文字数・並び順・集計を固定する。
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
const PORT = 3318;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search6-"));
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
      // 🧩 有効・利用あり・同名あり・同接頭辞あり（合計28、最短2、発行5時・最終利用6時）
      seedTrigger({
        id: "a-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T05:00:00.000Z",
        lastUsedAt: "2025-12-31T06:00:00.000Z",
      }),
      // 🧩 有効・未利用・同名なし・同接頭辞なし（合計42、最短9、発行3時）
      seedTrigger({
        id: "bb-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T03:00:00.000Z",
      }),
      // 🧩 失効済み・利用あり・同名なし・同接頭辞なし（合計41、最短5、発行2時・最終利用7時・失効8時）
      seedTrigger({
        id: "ccc-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T02:00:00.000Z",
        lastUsedAt: "2026-01-04T07:00:00.000Z",
        revokedAt: "2026-01-06T08:00:00.000Z",
      }),
      // 🧩 失効済み・未利用・同名なし・同接頭辞なし（合計48、最短7、発行1時・失効9時）
      seedTrigger({
        id: "dddd-trigger",
        name: "Delta x",
        prefix: "wh_delta00000000",
        createdAt: "2025-07-01T01:00:00.000Z",
        revokedAt: "2025-08-01T09:00:00.000Z",
      }),
      // 🧩 有効・未利用・同名あり・同接頭辞あり（合計28、最短2、発行4時）
      seedTrigger({
        id: "e-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2026-02-02T04:00:00.000Z",
      }),
      // 🧩 別レシピの同名・同接頭辞は判定に数えない。
      seedTrigger({
        id: "other-trigger",
        recipeId: "other-recipe",
        name: "Beta hook",
        prefix: "wh_beta000",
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

describe("webhook list search 6", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      detailCategory: "active-used-name-shared-prefix-shared",
      excludeDetailCategory: "revoked-unused-name-solo-prefix-solo",
      createdHour: "5",
      excludeCreatedHour: "3",
      lastUsedHour: "6",
      excludeLastUsedHour: "7",
      revokedHour: "8",
      excludeRevokedHour: "9",
      minCombinedLength: "28",
      maxCombinedLength: "48",
      minShortestLength: "2",
      maxShortestLength: "9",
      sort: "detail-category",
    });
    for (const [name, value] of [
      ["detailCategory", "active-used-name-shared-prefix-shared"],
      ["excludeDetailCategory", "revoked-unused-name-solo-prefix-solo"],
      ["createdHour", "5"],
      ["excludeCreatedHour", "3"],
      ["lastUsedHour", "6"],
      ["excludeLastUsedHour", "7"],
      ["revokedHour", "8"],
      ["excludeRevokedHour", "9"],
      ["minCombinedLength", "28"],
      ["maxCombinedLength", "48"],
      ["minShortestLength", "2"],
      ["maxShortestLength", "9"],
      ["sort", "detail-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        detailCategory: "active-used-name-shared-prefix-shared",
        createdHour: "5",
        lastUsedHour: "6",
        minCombinedLength: "28",
        minShortestLength: "2",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          excludeDetailCategory: "active-used-name-shared-prefix-shared",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          status: "revoked",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          usage: "unused",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          lifecycle: "active-unused",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          stateCategory: "active-used-solo",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-unused-name-solo-prefix-solo",
          lastUsedHour: "1",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "active-used-name-solo-prefix-solo",
          revokedHour: "1",
        },
        "detail-category",
      ],
      [{ createdHour: "1", excludeCreatedHour: "1" }, "hour"],
      [{ usage: "unused", lastUsedHour: "1" }, "hour"],
      [{ status: "active", revokedHour: "1" }, "hour"],
      [{ lifecycle: "active-used", revokedHour: "1" }, "lifecycle"],
      [{ lifecycle: "revoked-unused", lastUsedHour: "1" }, "lifecycle"],
      [{ minNameLength: "10", maxCombinedLength: "5" }, "combinedLength"],
      [{ minCombinedLength: "50", maxCombinedLength: "40" }, "combinedLength"],
      [{ minNameLength: "10", maxShortestLength: "5" }, "shortestLength"],
      [{ minShortestLength: "20", maxCombinedLength: "10" }, "shortestLength"],
    ]) {
      assert.equal(
        webhookListFilterError({ ...emptyWebhookListFilters, ...filters }),
        error,
        JSON.stringify(filters),
      );
    }
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの詳細区分で絞り込み",
      "Webhookの除外詳細区分で絞り込み",
      "Webhookの発行時で絞り込み",
      "Webhookの除外発行時で絞り込み",
      "Webhookの最終利用時で絞り込み",
      "Webhookの除外最終利用時で絞り込み",
      "Webhookの失効時で絞り込み",
      "Webhookの除外失効時で絞り込み",
      "Webhookの最小合計（レシピID含む）文字数",
      "Webhookの最大合計（レシピID含む）文字数",
      "Webhookの最小最短項目文字数",
      "Webhookの最大最短項目文字数",
      "有効・利用あり・同名あり・同接頭辞あり",
      "失効済み・未利用・同名なし・同接頭辞なし",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細区分と除外詳細区分で絞り込み、集計を返す", async () => {
    const category = await api(
      `${listPath}?detailCategory=active-unused-name-shared-prefix-shared`,
    );
    assert.deepEqual(ids(category.body), ["e-trigger"]);
    assert.equal(category.body.totalAll, 5);
    assert.equal(category.body.detailCategories.length, 16);
    assert.deepEqual(
      category.body.detailCategories.filter((entry) => entry.count > 0),
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          count: 1,
        },
        {
          detailCategory: "active-unused-name-shared-prefix-shared",
          count: 1,
        },
        {
          detailCategory: "active-unused-name-solo-prefix-solo",
          count: 1,
        },
        {
          detailCategory: "revoked-used-name-solo-prefix-solo",
          count: 1,
        },
        {
          detailCategory: "revoked-unused-name-solo-prefix-solo",
          count: 1,
        },
      ],
    );
    const excluded = await api(
      `${listPath}?excludeDetailCategory=active-unused-name-solo-prefix-solo`,
    );
    assert.deepEqual(ids(excluded.body), [
      "a-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    // 🔐 秘密値は一覧応答にも集計にも含めない。
    assert.ok(!JSON.stringify(category.body).includes("tokenHash"));
  });

  it("発行・最終利用・失効の時で絞り込む", async () => {
    const created = await api(`${listPath}?createdHour=5`);
    assert.deepEqual(ids(created.body), ["a-trigger"]);
    assert.deepEqual(created.body.createdHours, [
      { hour: 1, count: 1 },
      { hour: 2, count: 1 },
      { hour: 3, count: 1 },
      { hour: 4, count: 1 },
      { hour: 5, count: 1 },
    ]);
    const excludedCreated = await api(`${listPath}?excludeCreatedHour=5`);
    assert.deepEqual(ids(excludedCreated.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const lastUsed = await api(`${listPath}?lastUsedHour=6`);
    assert.deepEqual(ids(lastUsed.body), ["a-trigger"]);
    assert.deepEqual(lastUsed.body.lastUsedHours, [
      { hour: 6, count: 1 },
      { hour: 7, count: 1 },
    ]);
    // 🕐 未利用は除外最終利用時では残る。
    const excludedLastUsed = await api(`${listPath}?excludeLastUsedHour=6`);
    assert.deepEqual(ids(excludedLastUsed.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const revoked = await api(`${listPath}?revokedHour=8`);
    assert.deepEqual(ids(revoked.body), ["ccc-trigger"]);
    assert.deepEqual(revoked.body.revokedHours, [
      { hour: 8, count: 1 },
      { hour: 9, count: 1 },
    ]);
    // 🕐 未失効は除外失効時では残る。
    const excludedRevoked = await api(`${listPath}?excludeRevokedHour=8`);
    assert.deepEqual(ids(excludedRevoked.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
  });

  it("合計（レシピ ID 含む）と最短項目の文字数で絞り込む", async () => {
    const combined = await api(
      `${listPath}?minCombinedLength=28&maxCombinedLength=41`,
    );
    assert.deepEqual(ids(combined.body), [
      "a-trigger",
      "ccc-trigger",
      "e-trigger",
    ]);
    const shortest = await api(`${listPath}?minShortestLength=5`);
    assert.deepEqual(ids(shortest.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
    ]);
    const shortestMax = await api(`${listPath}?maxShortestLength=2`);
    assert.deepEqual(ids(shortestMax.body), ["a-trigger", "e-trigger"]);
  });

  it("詳細区分・時・合計・最短項目の並び順で並べ替える", async () => {
    for (const [sort, expected] of [
      [
        "detail-category",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "detail-category-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger", "a-trigger"],
      ],
      [
        "created-hour-asc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger", "a-trigger"],
      ],
      [
        "created-hour-desc",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "last-used-hour-asc",
        ["a-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "last-used-hour-desc",
        ["ccc-trigger", "a-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-hour-asc",
        ["ccc-trigger", "dddd-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-hour-desc",
        ["dddd-trigger", "ccc-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "combined-length-asc",
        ["a-trigger", "e-trigger", "ccc-trigger", "bb-trigger", "dddd-trigger"],
      ],
      [
        "combined-length-desc",
        ["dddd-trigger", "bb-trigger", "ccc-trigger", "a-trigger", "e-trigger"],
      ],
      [
        "shortest-length-asc",
        ["a-trigger", "e-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger"],
      ],
      [
        "shortest-length-desc",
        ["bb-trigger", "dddd-trigger", "ccc-trigger", "a-trigger", "e-trigger"],
      ],
    ]) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(ids(result.body), expected, sort);
    }
  });

  it("矛盾する条件と未知パラメータは 400 で返す", async () => {
    for (const query of [
      "detailCategory=active-used-name-shared-prefix-shared&excludeDetailCategory=active-used-name-shared-prefix-shared",
      "detailCategory=active-used-name-shared-prefix-shared&status=revoked",
      "detailCategory=active-used-name-shared-prefix-shared&usage=unused",
      "detailCategory=active-used-name-shared-prefix-shared&lifecycle=active-unused",
      "detailCategory=active-used-name-shared-prefix-shared&stateCategory=active-used-solo",
      "detailCategory=active-unused-name-solo-prefix-solo&lastUsedHour=1",
      "detailCategory=active-used-name-solo-prefix-solo&revokedHour=1",
      "createdHour=1&excludeCreatedHour=1",
      "createdHour=24",
      "usage=unused&lastUsedHour=1",
      "status=active&revokedHour=1",
      "lifecycle=active-used&revokedHour=1",
      "lifecycle=revoked-unused&lastUsedHour=1",
      "minCombinedLength=50&maxCombinedLength=40",
      "minNameLength=10&maxCombinedLength=5",
      "minShortestLength=20&maxShortestLength=10",
      "minNameLength=10&maxShortestLength=5",
      "detailCategory=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });

  it("OpenAPI に新しいクエリと応答項目がある", async () => {
    const spec = await api("/api/openapi.json");
    const operation =
      spec.body.paths["/api/recipes/{id}/triggers"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "detailCategory",
      "excludeDetailCategory",
      "createdHour",
      "excludeCreatedHour",
      "lastUsedHour",
      "excludeLastUsedHour",
      "revokedHour",
      "excludeRevokedHour",
      "minCombinedLength",
      "maxCombinedLength",
      "minShortestLength",
      "maxShortestLength",
    ]) {
      assert.ok(names.includes(name), name);
    }
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "detail-category",
      "created-hour-asc",
      "last-used-hour-desc",
      "revoked-hour-asc",
      "combined-length-desc",
      "shortest-length-asc",
    ]) {
      assert.ok(sort.schema.enum.includes(value), value);
    }
    const schema =
      operation.responses["200"].content["application/json"].schema;
    for (const name of [
      "detailCategories",
      "createdHours",
      "lastUsedHours",
      "revokedHours",
    ]) {
      assert.ok(schema.required.includes(name), name);
      assert.ok(schema.properties[name], name);
    }
  });
});
