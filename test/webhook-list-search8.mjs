// 🪝 Webhook 一覧の検索拡充8のテスト
// 条件変換・画面接続と、API の全区分・発行・最終利用・失効の秒・
// 中央値項目・名前の単語数・並び順・集計を固定する。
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
const PORT = 3346;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-webhooks-search8-"));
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
      // 🧩 有効・利用あり・同名あり・同接頭辞あり・名前の空白なし（接頭辞の数字なし、中央値4、単語1、発行5秒・最終利用15秒）
      seedTrigger({
        id: "a-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2025-06-01T05:11:05.000Z",
        lastUsedAt: "2025-12-31T06:22:15.000Z",
      }),
      // 🧩 有効・未利用・同名なし・同接頭辞なし・名前の空白あり（接頭辞の数字あり、中央値10、単語2、発行25秒）
      seedTrigger({
        id: "bb-trigger",
        name: "Beta hook",
        prefix: "wh_beta000",
        createdAt: "2026-01-03T03:33:25.000Z",
      }),
      // 🧩 失効済み・利用あり・同名なし・同接頭辞なし・名前の空白なし（接頭辞の数字あり、中央値11、単語1、発行35秒・最終利用45秒・失効55秒）
      seedTrigger({
        id: "ccc-trigger",
        name: "Gamma",
        prefix: "wh_gamma0000",
        createdAt: "2026-01-02T02:44:35.000Z",
        lastUsedAt: "2026-01-04T07:55:45.000Z",
        revokedAt: "2026-01-06T08:06:55.000Z",
      }),
      // 🧩 失効済み・未利用・同名なし・同接頭辞なし・名前の空白あり（接頭辞の数字あり、中央値12、単語2、発行10秒・失効20秒）
      seedTrigger({
        id: "dddd-trigger",
        name: "Delta x",
        prefix: "wh_delta00000000",
        createdAt: "2025-07-01T01:07:10.000Z",
        revokedAt: "2025-08-01T09:18:20.000Z",
      }),
      // 🧩 有効・未利用・同名あり・同接頭辞あり・名前の空白なし（接頭辞の数字なし、中央値4、単語1、発行30秒）
      seedTrigger({
        id: "e-trigger",
        name: "Al",
        prefix: "wh_a",
        createdAt: "2026-02-02T04:29:30.000Z",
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

describe("webhook list search 8", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = webhookListParams({
      ...emptyWebhookListFilters,
      fullCategory:
        "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
      excludeFullCategory:
        "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit",
      createdSecond: "25",
      excludeCreatedSecond: "5",
      lastUsedSecond: "15",
      excludeLastUsedSecond: "45",
      revokedSecond: "55",
      excludeRevokedSecond: "20",
      minMedianLength: "4",
      maxMedianLength: "12",
      minNameWords: "1",
      maxNameWords: "2",
      sort: "full-category",
    });
    for (const [name, value] of [
      [
        "fullCategory",
        "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
      ],
      [
        "excludeFullCategory",
        "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit",
      ],
      ["createdSecond", "25"],
      ["excludeCreatedSecond", "5"],
      ["lastUsedSecond", "15"],
      ["excludeLastUsedSecond", "45"],
      ["revokedSecond", "55"],
      ["excludeRevokedSecond", "20"],
      ["minMedianLength", "4"],
      ["maxMedianLength", "12"],
      ["minNameWords", "1"],
      ["maxNameWords", "2"],
      ["sort", "full-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeWebhookListFilterCount({
        ...emptyWebhookListFilters,
        fullCategory:
          "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
        createdSecond: "25",
        lastUsedSecond: "15",
        minMedianLength: "4",
        minNameWords: "1",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          excludeFullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          extendedCategory: "active-unused-name-shared-prefix-shared-compact",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          status: "revoked",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          usage: "unused",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          lifecycle: "active-unused",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
          lastUsedSecond: "1",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-solo-prefix-solo-compact-prefix-digit",
          revokedSecond: "1",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
          maxNameWords: "0",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          minNameWords: "2",
        },
        "full-category",
      ],
      [
        {
          fullCategory:
            "active-used-name-solo-prefix-solo-compact-prefix-digit",
          maxPrefixLength: "0",
        },
        "full-category",
      ],
      [
        {
          extendedCategory: "active-used-name-shared-prefix-shared-compact",
          excludeFullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          maxPrefixLength: "0",
        },
        "full-category",
      ],
      [{ createdSecond: "1", excludeCreatedSecond: "1" }, "created-second"],
      [{ usage: "unused", lastUsedSecond: "1" }, "last-used-second"],
      [
        { lastUsedSecond: "1", excludeLastUsedSecond: "1" },
        "last-used-second",
      ],
      [
        { lifecycle: "revoked-unused", lastUsedSecond: "1" },
        "last-used-second",
      ],
      [{ status: "active", revokedSecond: "1" }, "revoked-second"],
      [{ revokedSecond: "1", excludeRevokedSecond: "1" }, "revoked-second"],
      [{ lifecycle: "active-used", revokedSecond: "1" }, "revoked-second"],
      [{ minMedianLength: "12", maxMedianLength: "4" }, "medianLength"],
      [{ minMedianLength: "12", maxCombinedLength: "10" }, "medianLength"],
      [
        {
          maxMedianLength: "2",
          minNameLength: "10",
          minPrefixLength: "10",
          minIdLength: "10",
        },
        "medianLength",
      ],
      [{ minNameWords: "3", maxNameWords: "1" }, "nameWords"],
      [{ minNameWords: "2", maxNameLength: "2" }, "nameWords"],
      [
        {
          minNameWords: "2",
          extendedCategory: "active-used-name-solo-prefix-solo-compact",
        },
        "extended-category",
      ],
      [
        {
          maxNameWords: "0",
          extendedCategory: "active-unused-name-solo-prefix-solo-spaced",
        },
        "extended-category",
      ],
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
      "Webhookの全区分で絞り込み",
      "Webhookの除外全区分で絞り込み",
      "Webhookの発行秒で絞り込み",
      "Webhookの除外発行秒で絞り込み",
      "Webhookの最終利用秒で絞り込み",
      "Webhookの除外最終利用秒で絞り込み",
      "Webhookの失効秒で絞り込み",
      "Webhookの除外失効秒で絞り込み",
      "Webhookの最小中央値項目文字数",
      "Webhookの最大中央値項目文字数",
      "Webhookの名前の単語数の下限",
      "Webhookの名前の単語数の上限",
      "有効・利用あり・同名あり・同接頭辞あり・名前の空白あり・接頭辞の数字あり",
      "失効済み・未利用・同名なし・同接頭辞なし・名前の空白なし・接頭辞の数字なし",
      "全区分順",
      "発行秒の早い順",
      "最終利用秒の遅い順",
      "失効秒の早い順",
      "中央値項目の短い順",
      "名前の単語数の多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("全区分と除外全区分で絞り込み、集計を返す", async () => {
    const category = await api(
      `${listPath}?fullCategory=active-unused-name-solo-prefix-solo-spaced-prefix-digit`,
    );
    assert.deepEqual(ids(category.body), ["bb-trigger"]);
    assert.equal(category.body.totalAll, 5);
    assert.equal(category.body.fullCategories.length, 64);
    assert.deepEqual(
      category.body.fullCategories.filter((entry) => entry.count > 0),
      [
        {
          fullCategory:
            "active-used-name-shared-prefix-shared-compact-prefix-nodigit",
          count: 1,
        },
        {
          fullCategory:
            "active-unused-name-shared-prefix-shared-compact-prefix-nodigit",
          count: 1,
        },
        {
          fullCategory:
            "active-unused-name-solo-prefix-solo-spaced-prefix-digit",
          count: 1,
        },
        {
          fullCategory:
            "revoked-used-name-solo-prefix-solo-compact-prefix-digit",
          count: 1,
        },
        {
          fullCategory:
            "revoked-unused-name-solo-prefix-solo-spaced-prefix-digit",
          count: 1,
        },
      ],
    );
    const excluded = await api(
      `${listPath}?excludeFullCategory=active-unused-name-solo-prefix-solo-spaced-prefix-digit`,
    );
    assert.deepEqual(ids(excluded.body), [
      "a-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    // 🔐 秘密値は一覧応答にも集計にも含めない。
    assert.ok(!JSON.stringify(category.body).includes("tokenHash"));
    assert.ok(!JSON.stringify(category.body).includes("0".repeat(64)));
  });

  it("発行・最終利用・失効の秒で絞り込む", async () => {
    const created = await api(`${listPath}?createdSecond=5`);
    assert.deepEqual(ids(created.body), ["a-trigger"]);
    assert.deepEqual(created.body.createdSeconds, [
      { second: 5, count: 1 },
      { second: 10, count: 1 },
      { second: 25, count: 1 },
      { second: 30, count: 1 },
      { second: 35, count: 1 },
    ]);
    const excludedCreated = await api(`${listPath}?excludeCreatedSecond=5`);
    assert.deepEqual(ids(excludedCreated.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const lastUsed = await api(`${listPath}?lastUsedSecond=15`);
    assert.deepEqual(ids(lastUsed.body), ["a-trigger"]);
    assert.deepEqual(lastUsed.body.lastUsedSeconds, [
      { second: 15, count: 1 },
      { second: 45, count: 1 },
    ]);
    // 🕒 未利用は除外最終利用秒では残る。
    const excludedLastUsed = await api(`${listPath}?excludeLastUsedSecond=15`);
    assert.deepEqual(ids(excludedLastUsed.body), [
      "bb-trigger",
      "ccc-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
    const revoked = await api(`${listPath}?revokedSecond=55`);
    assert.deepEqual(ids(revoked.body), ["ccc-trigger"]);
    assert.deepEqual(revoked.body.revokedSeconds, [
      { second: 20, count: 1 },
      { second: 55, count: 1 },
    ]);
    // 🕒 未失効は除外失効秒では残る。
    const excludedRevoked = await api(`${listPath}?excludeRevokedSecond=55`);
    assert.deepEqual(ids(excludedRevoked.body), [
      "a-trigger",
      "bb-trigger",
      "dddd-trigger",
      "e-trigger",
    ]);
  });

  it("中央値項目と名前の単語数で絞り込む", async () => {
    const range = await api(
      `${listPath}?minMedianLength=10&maxMedianLength=11`,
    );
    assert.deepEqual(ids(range.body), ["bb-trigger", "ccc-trigger"]);
    const min = await api(`${listPath}?minMedianLength=12`);
    assert.deepEqual(ids(min.body), ["dddd-trigger"]);
    const max = await api(`${listPath}?maxMedianLength=4`);
    assert.deepEqual(ids(max.body), ["a-trigger", "e-trigger"]);
    const words = await api(`${listPath}?minNameWords=2`);
    assert.deepEqual(ids(words.body), ["bb-trigger", "dddd-trigger"]);
    const oneWord = await api(`${listPath}?maxNameWords=1`);
    assert.deepEqual(ids(oneWord.body), [
      "a-trigger",
      "ccc-trigger",
      "e-trigger",
    ]);
  });

  it("全区分・秒・中央値項目・単語数の並び順で並べ替える", async () => {
    for (const [sort, expected] of [
      [
        "full-category",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "full-category-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "e-trigger", "a-trigger"],
      ],
      [
        "created-second-asc",
        ["a-trigger", "dddd-trigger", "bb-trigger", "e-trigger", "ccc-trigger"],
      ],
      [
        "created-second-desc",
        ["ccc-trigger", "e-trigger", "bb-trigger", "dddd-trigger", "a-trigger"],
      ],
      [
        "last-used-second-asc",
        ["a-trigger", "ccc-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "last-used-second-desc",
        ["ccc-trigger", "a-trigger", "dddd-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-second-asc",
        ["dddd-trigger", "ccc-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "revoked-second-desc",
        ["ccc-trigger", "dddd-trigger", "a-trigger", "bb-trigger", "e-trigger"],
      ],
      [
        "median-length-asc",
        ["a-trigger", "e-trigger", "bb-trigger", "ccc-trigger", "dddd-trigger"],
      ],
      [
        "median-length-desc",
        ["dddd-trigger", "ccc-trigger", "bb-trigger", "a-trigger", "e-trigger"],
      ],
      [
        "name-words-asc",
        ["a-trigger", "ccc-trigger", "e-trigger", "dddd-trigger", "bb-trigger"],
      ],
      [
        "name-words-desc",
        ["dddd-trigger", "bb-trigger", "a-trigger", "ccc-trigger", "e-trigger"],
      ],
    ]) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(ids(result.body), expected, sort);
    }
  });

  it("矛盾する条件と未知パラメータは 400 で返す", async () => {
    for (const query of [
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&excludeFullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit",
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&extendedCategory=active-unused-name-shared-prefix-shared-compact",
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&status=revoked",
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&usage=unused",
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&lifecycle=active-unused",
      "fullCategory=active-unused-name-solo-prefix-solo-spaced-prefix-digit&lastUsedSecond=1",
      "fullCategory=active-used-name-solo-prefix-solo-compact-prefix-digit&revokedSecond=1",
      "fullCategory=active-unused-name-solo-prefix-solo-spaced-prefix-digit&maxNameWords=0",
      "fullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&minNameWords=2",
      "fullCategory=active-used-name-solo-prefix-solo-compact-prefix-digit&maxPrefixLength=0",
      "extendedCategory=active-used-name-shared-prefix-shared-compact&excludeFullCategory=active-used-name-shared-prefix-shared-compact-prefix-nodigit&maxPrefixLength=0",
      "createdSecond=1&excludeCreatedSecond=1",
      "createdSecond=60",
      "usage=unused&lastUsedSecond=1",
      "lastUsedSecond=1&excludeLastUsedSecond=1",
      "lifecycle=revoked-unused&lastUsedSecond=1",
      "status=active&revokedSecond=1",
      "revokedSecond=1&excludeRevokedSecond=1",
      "lifecycle=active-used&revokedSecond=1",
      "minMedianLength=12&maxMedianLength=4",
      "minMedianLength=12&maxCombinedLength=10",
      "maxMedianLength=2&minNameLength=10&minPrefixLength=10&minIdLength=10",
      "minMedianLength=1001",
      "minNameWords=3&maxNameWords=1",
      "minNameWords=2&maxNameLength=2",
      "minNameWords=2&extendedCategory=active-used-name-solo-prefix-solo-compact",
      "maxNameWords=0&extendedCategory=active-unused-name-solo-prefix-solo-spaced",
      "fullCategory=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });

  it("OpenAPI に新しいクエリと応答項目がある", async () => {
    const spec = await api("/api/openapi.json");
    const operation = spec.body.paths["/api/recipes/{id}/triggers"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "fullCategory",
      "excludeFullCategory",
      "createdSecond",
      "excludeCreatedSecond",
      "lastUsedSecond",
      "excludeLastUsedSecond",
      "revokedSecond",
      "excludeRevokedSecond",
      "minMedianLength",
      "maxMedianLength",
      "minNameWords",
      "maxNameWords",
    ]) {
      assert.ok(names.includes(name), name);
    }
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "full-category",
      "full-category-desc",
      "created-second-asc",
      "last-used-second-desc",
      "revoked-second-asc",
      "median-length-asc",
      "median-length-desc",
      "name-words-asc",
      "name-words-desc",
    ]) {
      assert.ok(sort.schema.enum.includes(value), value);
    }
    const schema =
      operation.responses["200"].content["application/json"].schema;
    for (const name of [
      "fullCategories",
      "createdSeconds",
      "lastUsedSeconds",
      "revokedSeconds",
    ]) {
      assert.ok(schema.required.includes(name), name);
      assert.ok(schema.properties[name], name);
    }
  });
});
