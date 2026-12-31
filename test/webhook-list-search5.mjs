// 🪝 Webhook 一覧の検索拡充5のテスト
// 条件変換・画面接続と、API の状態区分・発行・最終利用・失効の曜日／日・
// 合計・最長項目・レシピ ID 文字数・並び順・集計を固定する。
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
const PORT = 3317;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search5-"));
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
      // 🧩 有効・利用あり・同名あり（合計15、最長9、発行2025-06-01日曜・1日）
      seedTrigger({
        id: "a-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T00:00:00.000Z",
        lastUsedAt: "2025-12-31T00:00:00.000Z",
      }),
      // 🧩 有効・未利用・同名なし（合計29、最長10、発行2026-01-03土曜・3日）
      seedTrigger({
        id: "bb-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      // 🧩 失効済み・利用あり・同名なし（合計28、最長12、発行2026-01-02金曜・2日）
      seedTrigger({
        id: "ccc-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T00:00:00.000Z",
        lastUsedAt: "2026-01-04T00:00:00.000Z",
        revokedAt: "2026-01-06T00:00:00.000Z",
      }),
      // 🧩 失効済み・未利用・同名なし（合計35、最長16、発行2025-07-01火曜・1日）
      seedTrigger({
        id: "dddd-trigger",
        name: "Delta x",
        prefix: "wh_delta00000000",
        createdAt: "2025-07-01T00:00:00.000Z",
        revokedAt: "2025-08-01T00:00:00.000Z",
      }),
      // 🧩 有効・未利用・同名あり（合計15、最長9、発行2026-02-02月曜・2日）
      seedTrigger({
        id: "e-trigger",
        name: "Al",
        prefix: "wh_e",
        createdAt: "2026-02-02T00:00:00.000Z",
      }),
      // 🧩 別レシピの同名は同名判定に数えない。
      seedTrigger({
        id: "other-trigger",
        recipeId: "other-recipe",
        name: "Beta hook",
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

describe("webhook list search 5", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      stateCategory: "active-used-shared",
      excludeStateCategory: "revoked-unused-solo",
      createdWeekday: "0",
      excludeCreatedWeekday: "6",
      lastUsedWeekday: "3",
      excludeLastUsedWeekday: "0",
      revokedWeekday: "2",
      excludeRevokedWeekday: "5",
      createdDay: "1",
      excludeCreatedDay: "3",
      lastUsedDay: "31",
      excludeLastUsedDay: "4",
      revokedDay: "6",
      excludeRevokedDay: "1",
      minTotalLength: "15",
      maxTotalLength: "35",
      minLongestLength: "9",
      maxLongestLength: "16",
      minRecipeIdLength: "13",
      maxRecipeIdLength: "13",
      sort: "state-category",
    });
    for (const [name, value] of [
      ["stateCategory", "active-used-shared"],
      ["excludeStateCategory", "revoked-unused-solo"],
      ["createdWeekday", "0"],
      ["excludeCreatedWeekday", "6"],
      ["lastUsedWeekday", "3"],
      ["excludeLastUsedWeekday", "0"],
      ["revokedWeekday", "2"],
      ["excludeRevokedWeekday", "5"],
      ["createdDay", "1"],
      ["excludeCreatedDay", "3"],
      ["lastUsedDay", "31"],
      ["excludeLastUsedDay", "4"],
      ["revokedDay", "6"],
      ["excludeRevokedDay", "1"],
      ["minTotalLength", "15"],
      ["maxTotalLength", "35"],
      ["minLongestLength", "9"],
      ["maxLongestLength", "16"],
      ["minRecipeIdLength", "13"],
      ["maxRecipeIdLength", "13"],
      ["sort", "state-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        stateCategory: "active-used-shared",
        createdWeekday: "0",
        lastUsedDay: "31",
        minTotalLength: "15",
        minRecipeIdLength: "13",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          stateCategory: "active-used-shared",
          excludeStateCategory: "active-used-shared",
        },
        "state-category",
      ],
      [
        { stateCategory: "active-used-shared", status: "revoked" },
        "state-category",
      ],
      [
        { stateCategory: "active-used-shared", usage: "unused" },
        "state-category",
      ],
      [
        { stateCategory: "active-used-shared", lifecycle: "active-unused" },
        "state-category",
      ],
      [
        {
          stateCategory: "active-used-shared",
          excludeLifecycle: "active-used",
        },
        "state-category",
      ],
      [
        { stateCategory: "active-unused-solo", lastUsedWeekday: "1" },
        "state-category",
      ],
      [
        { stateCategory: "active-used-solo", revokedDay: "1" },
        "state-category",
      ],
      [{ createdWeekday: "1", excludeCreatedWeekday: "1" }, "weekday"],
      [{ usage: "unused", lastUsedWeekday: "1" }, "weekday"],
      [{ status: "active", revokedWeekday: "1" }, "weekday"],
      [{ createdDay: "1", excludeCreatedDay: "1" }, "day"],
      [{ createdMonth: "2026-02", createdDay: "31" }, "day"],
      [{ usage: "unused", lastUsedDay: "1" }, "day"],
      [{ status: "active", revokedDay: "1" }, "day"],
      [{ lifecycle: "active-used", revokedDay: "1" }, "lifecycle"],
      [{ lifecycle: "revoked-unused", lastUsedWeekday: "1" }, "lifecycle"],
      [{ minNameLength: "10", maxTotalLength: "5" }, "totalLength"],
      [{ minTotalLength: "30", maxTotalLength: "20" }, "totalLength"],
      [{ minNameLength: "10", maxLongestLength: "5" }, "longestLength"],
      [{ minLongestLength: "20", maxTotalLength: "10" }, "longestLength"],
      [
        { minRecipeIdLength: "20", maxRecipeIdLength: "10" },
        "recipeIdLength",
      ],
    ]) {
      assert.equal(
        webhookListFilterError({ ...emptyWebhookListFilters, ...filters }),
        error,
        JSON.stringify(filters),
      );
    }
    // 🗓️ 2月29日はうるう年を許容して矛盾にしない。
    assert.equal(
      webhookListFilterError({
        ...emptyWebhookListFilters,
        createdMonth: "2026-02",
        createdDay: "29",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "Webhookの状態区分で絞り込み",
      "Webhookの除外状態区分で絞り込み",
      "Webhookの発行曜日で絞り込み",
      "Webhookの除外発行曜日で絞り込み",
      "Webhookの最終利用曜日で絞り込み",
      "Webhookの除外最終利用曜日で絞り込み",
      "Webhookの失効曜日で絞り込み",
      "Webhookの除外失効曜日で絞り込み",
      "Webhookの発行日で絞り込み",
      "Webhookの除外発行日で絞り込み",
      "Webhookの最終利用日で絞り込み",
      "Webhookの除外最終利用日で絞り込み",
      "Webhookの失効日で絞り込み",
      "Webhookの除外失効日で絞り込み",
      "Webhookの最小合計文字数",
      "Webhookの最大合計文字数",
      "Webhookの最小最長項目文字数",
      "Webhookの最大最長項目文字数",
      "Webhookの最小レシピID文字数",
      "Webhookの最大レシピID文字数",
      "有効・利用あり・同名あり",
      "失効済み・未利用・同名なし",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("状態区分と除外状態区分で絞り込み、集計を返す", async () => {
    const category = await api(
      `${listPath}?stateCategory=active-unused-shared`,
    );
    assert.deepEqual(ids(category.body), ["e-trigger"]);
    assert.equal(category.body.totalAll, 5);
    assert.deepEqual(category.body.stateCategories, [
      { stateCategory: "active-used-shared", count: 1 },
      { stateCategory: "active-used-solo", count: 0 },
      { stateCategory: "active-unused-shared", count: 1 },
      { stateCategory: "active-unused-solo", count: 1 },
      { stateCategory: "revoked-used-shared", count: 0 },
      { stateCategory: "revoked-used-solo", count: 1 },
      { stateCategory: "revoked-unused-shared", count: 0 },
      { stateCategory: "revoked-unused-solo", count: 1 },
    ]);
    const excluded = await api(
      `${listPath}?excludeStateCategory=active-unused-solo`,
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

  it("発行・最終利用・失効の曜日と日で絞り込む", async () => {
    const createdWeekday = await api(`${listPath}?createdWeekday=0`);
    assert.deepEqual(ids(createdWeekday.body), ["a-trigger"]);
    assert.deepEqual(createdWeekday.body.createdWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 1, count: 1 },
      { weekday: 2, count: 1 },
      { weekday: 5, count: 1 },
      { weekday: 6, count: 1 },
    ]);
    const excludedCreatedWeekday = await api(
      `${listPath}?excludeCreatedWeekday=0`,
    );
    assert.deepEqual(ids(excludedCreatedWeekday.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const lastUsedWeekday = await api(`${listPath}?lastUsedWeekday=0`);
    assert.deepEqual(ids(lastUsedWeekday.body), ["ccc-trigger"]);
    assert.deepEqual(lastUsedWeekday.body.lastUsedWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 3, count: 1 },
    ]);
    // 🗓️ 未利用は除外最終利用曜日では残る。
    const excludedLastUsedWeekday = await api(
      `${listPath}?excludeLastUsedWeekday=0`,
    );
    assert.deepEqual(ids(excludedLastUsedWeekday.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const revokedWeekday = await api(`${listPath}?revokedWeekday=5`);
    assert.deepEqual(ids(revokedWeekday.body), ["dddd-trigger"]);
    assert.deepEqual(revokedWeekday.body.revokedWeekdays, [
      { weekday: 2, count: 1 },
      { weekday: 5, count: 1 },
    ]);
    // 🗓️ 未失効は除外失効曜日では残る。
    const excludedRevokedWeekday = await api(
      `${listPath}?excludeRevokedWeekday=5`,
    );
    assert.deepEqual(ids(excludedRevokedWeekday.body), [
      "a-trigger",
      "bb-trigger",
      "ccc-trigger",
      "e-trigger",
    ]);
    const createdDay = await api(`${listPath}?createdDay=1`);
    assert.deepEqual(ids(createdDay.body), ["a-trigger", "dddd-trigger"]);
    assert.deepEqual(createdDay.body.createdDays, [
      { day: 1, count: 2 },
      { day: 2, count: 2 },
      { day: 3, count: 1 },
    ]);
    const lastUsedDay = await api(`${listPath}?lastUsedDay=31`);
    assert.deepEqual(ids(lastUsedDay.body), ["a-trigger"]);
    assert.deepEqual(lastUsedDay.body.lastUsedDays, [
      { day: 4, count: 1 },
      { day: 31, count: 1 },
    ]);
    const revokedDay = await api(`${listPath}?revokedDay=6`);
    assert.deepEqual(ids(revokedDay.body), ["ccc-trigger"]);
    assert.deepEqual(revokedDay.body.revokedDays, [
      { day: 1, count: 1 },
      { day: 6, count: 1 },
    ]);
    const excludedRevokedDay = await api(`${listPath}?excludeRevokedDay=6`);
    assert.deepEqual(ids(excludedRevokedDay.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
  });

  it("合計・最長項目・レシピ ID 文字数で絞り込む", async () => {
    const total = await api(`${listPath}?minTotalLength=28&maxTotalLength=29`);
    assert.deepEqual(ids(total.body), ["bb-trigger", "ccc-trigger"]);
    const longest = await api(`${listPath}?minLongestLength=12`);
    assert.deepEqual(ids(longest.body), ["ccc-trigger", "dddd-trigger"]);
    const recipeId = await api(
      `${listPath}?minRecipeIdLength=13&maxRecipeIdLength=13`,
    );
    assert.equal(recipeId.body.total, 5);
    const none = await api(`${listPath}?minRecipeIdLength=14`);
    assert.equal(none.body.total, 0);
    assert.equal(none.body.totalAll, 5);
  });

  it("状態区分・曜日・日・文字数で並び替える", async () => {
    const cases = [
      [
        "state-category",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "state-category-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger", "a-trigger"],
      ],
      [
        "created-weekday-asc",
        ["a-trigger", "e-trigger", "dddd-trigger", "ccc-trigger", "bb-trigger"],
      ],
      [
        "created-weekday-desc",
        ["bb-trigger", "ccc-trigger", "dddd-trigger", "e-trigger", "a-trigger"],
      ],
      // 🕒 未利用は最終利用曜日の並びで向きによらず後ろ（発行順）。
      [
        "last-used-weekday-asc",
        ["ccc-trigger", "a-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "last-used-weekday-desc",
        ["a-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      // 🕒 未失効は失効曜日の並びで向きによらず後ろ（発行順）。
      [
        "revoked-weekday-asc",
        ["ccc-trigger", "dddd-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-weekday-desc",
        ["dddd-trigger", "ccc-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "created-day-asc",
        ["a-trigger", "dddd-trigger", "ccc-trigger", "e-trigger", "bb-trigger"],
      ],
      [
        "created-day-desc",
        ["bb-trigger", "ccc-trigger", "e-trigger", "a-trigger", "dddd-trigger"],
      ],
      [
        "last-used-day-asc",
        ["ccc-trigger", "a-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "last-used-day-desc",
        ["a-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-day-asc",
        ["dddd-trigger", "ccc-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-day-desc",
        ["ccc-trigger", "dddd-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "total-length-asc",
        ["a-trigger", "e-trigger", "ccc-trigger", "bb-trigger", "dddd-trigger"],
      ],
      [
        "total-length-desc",
        ["dddd-trigger", "bb-trigger", "ccc-trigger", "a-trigger", "e-trigger"],
      ],
      [
        "longest-length-asc",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "longest-length-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "a-trigger", "e-trigger"],
      ],
      // 🔤 レシピ ID は全件同じ長さなので発行順になる。
      [
        "recipe-id-length-asc",
        ["a-trigger", "dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "recipe-id-length-desc",
        ["a-trigger", "dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger"],
      ],
    ];
    for (const [sort, expected] of cases) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(ids(result.body), expected, sort);
    }
  });

  it("OpenAPI に新しい条件と集計が載る", async () => {
    const spec = await api("/api/openapi.json");
    const operation = spec.body.paths["/api/recipes/{id}/triggers"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "stateCategory",
      "excludeStateCategory",
      "createdWeekday",
      "lastUsedWeekday",
      "revokedWeekday",
      "createdDay",
      "lastUsedDay",
      "revokedDay",
      "minTotalLength",
      "minLongestLength",
      "minRecipeIdLength",
    ]) {
      assert.ok(names.includes(name), name);
    }
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    assert.ok(sort.schema.enum.includes("state-category"));
    assert.ok(sort.schema.enum.includes("recipe-id-length-desc"));
    const required =
      operation.responses["200"].content["application/json"].schema.required;
    for (const name of [
      "stateCategories",
      "createdWeekdays",
      "lastUsedWeekdays",
      "revokedWeekdays",
      "createdDays",
      "lastUsedDays",
      "revokedDays",
    ]) {
      assert.ok(required.includes(name), name);
    }
  });

  it("不正な条件・矛盾は 400 で返す", async () => {
    for (const query of [
      "stateCategory=active-used-shared&excludeStateCategory=active-used-shared",
      "stateCategory=active-used-shared&status=revoked",
      "stateCategory=active-used-shared&usage=unused",
      "stateCategory=active-used-shared&lifecycle=active-unused",
      "stateCategory=active-used-shared&excludeLifecycle=active-used",
      "stateCategory=active-unused-solo&lastUsedWeekday=1",
      "stateCategory=active-used-solo&revokedDay=1",
      "stateCategory=bogus",
      "createdWeekday=7",
      "createdWeekday=1&excludeCreatedWeekday=1",
      "usage=unused&lastUsedWeekday=1",
      "excludeUsage=used&lastUsedDay=1",
      "status=active&revokedWeekday=1",
      "excludeStatus=revoked&revokedDay=1",
      "createdDay=32",
      "createdDay=31&createdMonth=2026-02",
      "lastUsedDay=30&lastUsedMonth=2026-02",
      "lifecycle=active-used&revokedDay=1",
      "lifecycle=revoked-unused&lastUsedWeekday=1",
      "minTotalLength=30&maxTotalLength=20",
      "minNameLength=10&maxTotalLength=5",
      "minTotalLength=100&maxNameLength=1&maxPrefixLength=1&maxIdLength=1",
      "minNameLength=10&maxLongestLength=5",
      "minLongestLength=20&maxTotalLength=10",
      "minRecipeIdLength=20&maxRecipeIdLength=10",
      "sort=bogus",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
    // 🗓️ 2月29日はうるう年を許容する。
    const leap = await api(`${listPath}?createdMonth=2026-02&createdDay=29`);
    assert.equal(leap.status, 200);
  });
});
