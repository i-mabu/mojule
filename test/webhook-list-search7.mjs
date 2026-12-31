// 🪝 Webhook 一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の拡張区分・発行・最終利用・失効の分・
// 文字数差・並び順・集計を固定する。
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
const PORT = 3337;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search7-"));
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
      // 🧩 有効・利用あり・同名あり・同接頭辞あり・名前の空白なし（文字数差11、発行11分・最終利用22分）
      seedTrigger({
        id: "a-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T05:11:00.000Z",
        lastUsedAt: "2025-12-31T06:22:00.000Z",
      }),
      // 🧩 有効・未利用・同名なし・同接頭辞なし・名前の空白あり（文字数差4、発行33分）
      seedTrigger({
        id: "bb-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T03:33:00.000Z",
      }),
      // 🧩 失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし（文字数差8、発行44分・最終利用55分・失効6分）
      seedTrigger({
        id: "ccc-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T02:44:00.000Z",
        lastUsedAt: "2026-01-04T07:55:00.000Z",
        revokedAt: "2026-01-06T08:06:00.000Z",
      }),
      // 🧩 失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり（文字数差9、発行7分・失効18分）
      seedTrigger({
        id: "dddd-trigger",
        name: "Delta x",
        prefix: "wh_delta00000000",
        createdAt: "2025-07-01T01:07:00.000Z",
        revokedAt: "2025-08-01T09:18:00.000Z",
      }),
      // 🧩 有効・未利用・同名あり・同接頭辞あり・名前の空白なし（文字数差11、発行29分）
      seedTrigger({
        id: "e-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2026-02-02T04:29:00.000Z",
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

describe("webhook list search 7", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
      excludeExtendedCategory: "revoked-unused-name-solo-prefix-solo-spaced",
      createdMinute: "33",
      excludeCreatedMinute: "11",
      lastUsedMinute: "22",
      excludeLastUsedMinute: "55",
      revokedMinute: "6",
      excludeRevokedMinute: "18",
      minLengthSpread: "4",
      maxLengthSpread: "11",
      sort: "extended-category",
    });
    for (const [name, value] of [
      ["extendedCategory", "active-unused-name-solo-prefix-solo-spaced"],
      ["excludeExtendedCategory", "revoked-unused-name-solo-prefix-solo-spaced"],
      ["createdMinute", "33"],
      ["excludeCreatedMinute", "11"],
      ["lastUsedMinute", "22"],
      ["excludeLastUsedMinute", "55"],
      ["revokedMinute", "6"],
      ["excludeRevokedMinute", "18"],
      ["minLengthSpread", "4"],
      ["maxLengthSpread", "11"],
      ["sort", "extended-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
        createdMinute: "33",
        lastUsedMinute: "22",
        minLengthSpread: "4",
      }),
      4,
    );
    for (const [filters, error] of [
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          excludeExtendedCategory:
            "active-used-name-shared-prefix-shared-compact",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          status: "revoked",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          usage: "unused",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          lifecycle: "active-unused",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          stateCategory: "active-used-solo",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          detailCategory: "active-used-name-solo-prefix-solo",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
          lastUsedMinute: "1",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-used-name-solo-prefix-solo-compact",
          revokedMinute: "1",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
          maxNameLength: "1",
        },
        "extended-category",
      ],
      [
        {
          detailCategory: "active-used-name-shared-prefix-shared",
          excludeExtendedCategory:
            "active-used-name-shared-prefix-shared-compact",
          maxNameLength: "1",
        },
        "extended-category",
      ],
      [{ createdMinute: "1", excludeCreatedMinute: "1" }, "created-minute"],
      [{ usage: "unused", lastUsedMinute: "1" }, "last-used-minute"],
      [
        { lastUsedMinute: "1", excludeLastUsedMinute: "1" },
        "last-used-minute",
      ],
      [{ lifecycle: "revoked-unused", lastUsedMinute: "1" }, "last-used-minute"],
      [{ status: "active", revokedMinute: "1" }, "revoked-minute"],
      [{ revokedMinute: "1", excludeRevokedMinute: "1" }, "revoked-minute"],
      [{ lifecycle: "active-used", revokedMinute: "1" }, "revoked-minute"],
      [{ minLengthSpread: "12", maxLengthSpread: "4" }, "length-spread"],
      [{ minLengthSpread: "12", maxCombinedLength: "10" }, "length-spread"],
      [{ minNameLength: "10", maxNameLength: "10", maxLengthSpread: "0", maxPrefixLength: "2" }, "length-spread"],
      [{ minLongestLength: "10", maxShortestLength: "2", maxLengthSpread: "3" }, "length-spread"],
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
      "Webhookの拡張区分で絞り込み",
      "Webhookの除外拡張区分で絞り込み",
      "Webhookの発行分で絞り込み",
      "Webhookの除外発行分で絞り込み",
      "Webhookの最終利用分で絞り込み",
      "Webhookの除外最終利用分で絞り込み",
      "Webhookの失効分で絞り込み",
      "Webhookの除外失効分で絞り込み",
      "Webhookの文字数差の最小値",
      "Webhookの文字数差の最大値",
      "有効・利用あり・同名あり・同接頭辞あり・名前の空白あり",
      "失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし",
      "発行分の早い順",
      "最終利用分の遅い順",
      "失効分の早い順",
      "文字数差の小さい順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("拡張区分と除外拡張区分で絞り込み、集計を返す", async () => {
    const category = await api(
      `${listPath}?extendedCategory=active-unused-name-solo-prefix-solo-spaced`,
    );
    assert.deepEqual(ids(category.body), ["bb-trigger"]);
    assert.equal(category.body.totalAll, 5);
    assert.equal(category.body.extendedCategories.length, 32);
    assert.deepEqual(
      category.body.extendedCategories.filter((entry) => entry.count > 0),
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          count: 1,
        },
        {
          extendedCategory: "active-unused-name-shared-prefix-shared-compact",
          count: 1,
        },
        {
          extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
          count: 1,
        },
        {
          extendedCategory: "revoked-used-name-solo-prefix-solo-compact",
          count: 1,
        },
        {
          extendedCategory: "revoked-unused-name-solo-prefix-solo-spaced",
          count: 1,
        },
      ],
    );
    const excluded = await api(
      `${listPath}?excludeExtendedCategory=active-unused-name-solo-prefix-solo-spaced`,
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

  it("発行・最終利用・失効の分で絞り込む", async () => {
    const created = await api(`${listPath}?createdMinute=11`);
    assert.deepEqual(ids(created.body), ["a-trigger"]);
    assert.deepEqual(created.body.createdMinutes, [
      { minute: 7, count: 1 },
      { minute: 11, count: 1 },
      { minute: 29, count: 1 },
      { minute: 33, count: 1 },
      { minute: 44, count: 1 },
    ]);
    const excludedCreated = await api(`${listPath}?excludeCreatedMinute=11`);
    assert.deepEqual(ids(excludedCreated.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const lastUsed = await api(`${listPath}?lastUsedMinute=22`);
    assert.deepEqual(ids(lastUsed.body), ["a-trigger"]);
    assert.deepEqual(lastUsed.body.lastUsedMinutes, [
      { minute: 22, count: 1 },
      { minute: 55, count: 1 },
    ]);
    // 🕐 未利用は除外最終利用分では残る。
    const excludedLastUsed = await api(`${listPath}?excludeLastUsedMinute=22`);
    assert.deepEqual(ids(excludedLastUsed.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const revoked = await api(`${listPath}?revokedMinute=6`);
    assert.deepEqual(ids(revoked.body), ["ccc-trigger"]);
    assert.deepEqual(revoked.body.revokedMinutes, [
      { minute: 6, count: 1 },
      { minute: 18, count: 1 },
    ]);
    // 🕐 未失効は除外失効分では残る。
    const excludedRevoked = await api(`${listPath}?excludeRevokedMinute=6`);
    assert.deepEqual(ids(excludedRevoked.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
  });

  it("文字数差で絞り込む", async () => {
    const range = await api(
      `${listPath}?minLengthSpread=8&maxLengthSpread=9`,
    );
    assert.deepEqual(ids(range.body), ["ccc-trigger", "dddd-trigger"]);
    const min = await api(`${listPath}?minLengthSpread=11`);
    assert.deepEqual(ids(min.body), ["a-trigger", "e-trigger"]);
    const max = await api(`${listPath}?maxLengthSpread=4`);
    assert.deepEqual(ids(max.body), ["bb-trigger"]);
  });

  it("拡張区分・分・文字数差の並び順で並べ替える", async () => {
    for (const [sort, expected] of [
      [
        "extended-category",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "extended-category-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger", "a-trigger"],
      ],
      [
        "created-minute-asc",
        ["dddd-trigger", "a-trigger", "e-trigger", "bb-trigger", "ccc-trigger"],
      ],
      [
        "created-minute-desc",
        ["ccc-trigger", "bb-trigger", "e-trigger", "a-trigger", "dddd-trigger"],
      ],
      [
        "last-used-minute-asc",
        ["a-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "last-used-minute-desc",
        ["ccc-trigger", "a-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-minute-asc",
        ["ccc-trigger", "dddd-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-minute-desc",
        ["dddd-trigger", "ccc-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "length-spread-asc",
        ["bb-trigger", "ccc-trigger", "dddd-trigger", "a-trigger", "e-trigger"],
      ],
      [
        "length-spread-desc",
        ["a-trigger", "e-trigger", "dddd-trigger", "ccc-trigger", "bb-trigger"],
      ],
    ]) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(ids(result.body), expected, sort);
    }
  });

  it("矛盾する条件と未知パラメータは 400 で返す", async () => {
    for (const query of [
      "extendedCategory=active-used-name-shared-prefix-shared-compact&excludeExtendedCategory=active-used-name-shared-prefix-shared-compact",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&status=revoked",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&usage=unused",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&lifecycle=active-unused",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&stateCategory=active-used-solo",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&detailCategory=active-used-name-solo-prefix-solo",
      "extendedCategory=active-unused-name-solo-prefix-solo-spaced&lastUsedMinute=1",
      "extendedCategory=active-used-name-solo-prefix-solo-compact&revokedMinute=1",
      "extendedCategory=active-unused-name-solo-prefix-solo-spaced&maxNameLength=1",
      "detailCategory=active-used-name-shared-prefix-shared&excludeExtendedCategory=active-used-name-shared-prefix-shared-compact&maxNameLength=1",
      "createdMinute=1&excludeCreatedMinute=1",
      "createdMinute=60",
      "usage=unused&lastUsedMinute=1",
      "lastUsedMinute=1&excludeLastUsedMinute=1",
      "lifecycle=revoked-unused&lastUsedMinute=1",
      "status=active&revokedMinute=1",
      "revokedMinute=1&excludeRevokedMinute=1",
      "lifecycle=active-used&revokedMinute=1",
      "minLengthSpread=12&maxLengthSpread=4",
      "minLengthSpread=12&maxCombinedLength=10",
      "minLengthSpread=1001",
      "extendedCategory=unknown",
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
      "extendedCategory",
      "excludeExtendedCategory",
      "createdMinute",
      "excludeCreatedMinute",
      "lastUsedMinute",
      "excludeLastUsedMinute",
      "revokedMinute",
      "excludeRevokedMinute",
      "minLengthSpread",
      "maxLengthSpread",
    ]) {
      assert.ok(names.includes(name), name);
    }
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "extended-category",
      "extended-category-desc",
      "created-minute-asc",
      "last-used-minute-desc",
      "revoked-minute-asc",
      "length-spread-asc",
      "length-spread-desc",
    ]) {
      assert.ok(sort.schema.enum.includes(value), value);
    }
    const schema =
      operation.responses["200"].content["application/json"].schema;
    for (const name of [
      "extendedCategories",
      "createdMinutes",
      "lastUsedMinutes",
      "revokedMinutes",
    ]) {
      assert.ok(schema.required.includes(name), name);
      assert.ok(schema.properties[name], name);
    }
  });
});
