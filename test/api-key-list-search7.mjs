// 🔑 APIキー一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立てる。
// 秘密値は応答へ含まれないことも確認する（値は出力しない）。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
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
const source = read("client/src/api-key-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeApiKeyListFilterCount,
  apiKeyListFilterError,
  apiKeyListParams,
  emptyApiKeyListFilters,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3333;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search7-"));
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
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
});
after(() => {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
});
async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers };
}
function sessionCookie(response) {
  return response.headers.get("set-cookie")?.split(";")[0] || "";
}
const names = (body) => body.keys.map((key) => key.name);

describe("api key list search 7", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      extendedCategory: "active-admin-limited-used",
      excludeExtendedCategory: "revoked-read-unlimited-unused",
      createdMinute: "5",
      excludeCreatedMinute: "0",
      minLengthSpread: "10",
      maxLengthSpread: "40",
      sort: "extended-category",
    });
    for (const [name, value] of [
      ["extendedCategory", "active-admin-limited-used"],
      ["excludeExtendedCategory", "revoked-read-unlimited-unused"],
      ["createdMinute", "5"],
      ["excludeCreatedMinute", "0"],
      ["minLengthSpread", "10"],
      ["maxLengthSpread", "40"],
      ["sort", "extended-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        extendedCategory: "active-admin-limited-used",
        excludeExtendedCategory: "revoked-read-unlimited-unused",
        createdMinute: "5",
        excludeCreatedMinute: "0",
        minLengthSpread: "10",
        maxLengthSpread: "40",
      }),
      5,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    for (const [patch, expected] of [
      [
        {
          extendedCategory: "active-admin-limited-used",
          excludeExtendedCategory: "active-admin-limited-used",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          detailCategory: "active-write-limited",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          excludeDetailCategory: "active-admin-limited",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "active-admin-limited-used", status: "revoked" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "active-admin-limited-used", access: "read" },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          rateLimit: "unlimited",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          lifecycle: "active-unused",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          category: "active-unlimited",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-limited-used",
          stateCategory: "admin-unused",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "active-admin-limited-used", usage: "unused" },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "active-admin-unlimited-used",
          minRateLimit: "10",
        },
        "extendedCategory",
      ],
      [
        {
          excludeExtendedCategory: "active-admin-limited-used",
          detailCategory: "active-admin-limited",
          usage: "used",
        },
        "extendedCategory",
      ],
      [
        {
          excludeExtendedCategory: "active-admin-limited-used",
          status: "active",
          access: "admin",
          rateLimit: "limited",
          usage: "used",
        },
        "extendedCategory",
      ],
      [{ createdMinute: "5", excludeCreatedMinute: "5" }, "createdMinute"],
      [{ minLengthSpread: "41", maxLengthSpread: "40" }, "lengthSpread"],
      [{ minLengthSpread: "31", maxLongestLength: "30" }, "lengthSpread"],
      [
        {
          minLengthSpread: "21",
          maxLongestLength: "30",
          minShortestLength: "10",
        },
        "lengthSpread",
      ],
      [
        {
          maxLengthSpread: "5",
          minLongestLength: "20",
          maxShortestLength: "10",
        },
        "lengthSpread",
      ],
      [
        {
          maxLengthSpread: "5",
          minNameLength: "30",
          maxPrefixLength: "10",
          maxIdLength: "10",
        },
        "lengthSpread",
      ],
    ])
      assert.equal(error(patch), expected, JSON.stringify(patch));
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの拡張区分で絞り込み",
      "拡張区分すべて",
      "有効・管理者・制限あり・利用あり",
      "有効・管理者・制限あり・未使用",
      "失効済み・読み取り・制限なし・利用あり",
      "失効済み・読み取り・制限なし・未使用",
      "除外拡張区分で絞り込み",
      "除外拡張区分なし",
      "APIキーの発行分で絞り込み",
      "発行分すべて",
      "除外発行分で絞り込み",
      "除外発行分なし",
      "APIキーの文字数差の最小値",
      "APIキーの文字数差の最大値",
      "拡張区分順",
      "拡張区分逆順",
      "発行分の早い順",
      "発行分の遅い順",
      "文字数差の小さい順",
      "文字数差の大きい順",
      "拡張区分と詳細区分・利用有無・除外拡張区分を確認してください。",
      "発行分と除外発行分を確認してください。",
      "文字数差の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充7の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search7-owner@example.com",
        password: "api-key-search7-pass-1",
        name: "Search7 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Admin", scopes: ["admin"], rateLimitPerMinute: 100 },
      { name: "Beta Write", scopes: ["write"] },
      { name: "Gamma Run", scopes: ["run"], rateLimitPerMinute: 50 },
      { name: "Delta Read", scopes: ["read"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
    // 🕒 Alpha だけ実際に使って利用ありにし、Gamma は失効させる。
    const used = await api("/api/recipes", {
      headers: { authorization: `Bearer ${issued[0].token}` },
    });
    assert.equal(used.status, 200);
    const revoked = await api(`/api/workspace/api-keys/${issued[2].key.id}`, {
      method: "DELETE",
      headers: { cookie },
    });
    assert.equal(revoked.status, 200);

    const all = await api("/api/workspace/api-keys", { headers: { cookie } });
    assert.equal(all.status, 200);
    assert.equal(all.body.extendedCategories.length, 32);
    const extendedCount = (category) =>
      all.body.extendedCategories.find((entry) => entry.category === category)
        .count;
    assert.equal(extendedCount("active-admin-limited-used"), 1);
    assert.equal(extendedCount("active-write-unlimited-unused"), 1);
    assert.equal(extendedCount("revoked-run-limited-unused"), 1);
    assert.equal(extendedCount("active-read-unlimited-unused"), 1);
    assert.equal(
      all.body.extendedCategories.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    assert.equal(
      all.body.createdMinutes.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    // 🧩 拡張区分と除外拡張区分。
    assert.deepEqual(
      names(await get("extendedCategory=active-admin-limited-used")),
      ["Alpha Admin"],
    );
    assert.deepEqual(
      names(await get("excludeExtendedCategory=active-write-unlimited-unused")),
      ["Alpha Admin", "Gamma Run", "Delta Read"],
    );
    // 🗓️ 発行分とその除外（分の境目をまたいでも合計は全件）。
    const minute = new Date(all.body.keys[0].createdAt).getUTCMinutes();
    const sameMinute = (await get(`createdMinute=${minute}`)).total;
    assert.ok(sameMinute >= 1);
    assert.equal(
      (await get(`excludeCreatedMinute=${minute}`)).total,
      4 - sameMinute,
    );
    // 🔤 文字数差の範囲。
    const spread = (key) => {
      const lengths = [key.name, key.prefix, key.id].map(
        (value) => [...value].length,
      );
      return Math.max(...lengths) - Math.min(...lengths);
    };
    const alpha = all.body.keys.find((key) => key.name === "Alpha Admin");
    const bySpread = await get(
      `minLengthSpread=${spread(alpha)}&maxLengthSpread=${spread(alpha)}`,
    );
    assert.ok(names(bySpread).includes("Alpha Admin"));
    assert.ok(bySpread.keys.every((key) => spread(key) === spread(alpha)));

    // ↕️ 拡張区分・発行分・文字数差の並び順。
    assert.deepEqual(names(await get("sort=extended-category")), [
      "Alpha Admin",
      "Beta Write",
      "Delta Read",
      "Gamma Run",
    ]);
    assert.deepEqual(names(await get("sort=extended-category-desc")), [
      "Gamma Run",
      "Delta Read",
      "Beta Write",
      "Alpha Admin",
    ]);
    for (const sort of ["created-minute-asc", "created-minute-desc"])
      assert.equal((await get(`sort=${sort}`)).total, 4, sort);
    const asc = (await get("sort=length-spread-asc")).keys.map(spread);
    assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
    const desc = (await get("sort=length-spread-desc")).keys.map(spread);
    assert.deepEqual(desc, [...desc].sort((a, b) => b - a));

    // ⚠️ 矛盾・不正な条件は 400。
    for (const query of [
      "extendedCategory=active-admin-limited-used&excludeExtendedCategory=active-admin-limited-used",
      "extendedCategory=active-admin-limited-used&detailCategory=active-write-limited",
      "extendedCategory=active-admin-limited-used&status=revoked",
      "extendedCategory=active-admin-limited-used&access=read",
      "extendedCategory=active-admin-limited-used&rateLimit=unlimited",
      "extendedCategory=active-admin-limited-used&lifecycle=active-unused",
      "extendedCategory=active-admin-limited-used&category=active-unlimited",
      "extendedCategory=active-admin-limited-used&stateCategory=admin-unused",
      "extendedCategory=active-admin-limited-used&hasLastUsed=false",
      "extendedCategory=active-admin-unlimited-used&minRateLimit=10",
      "excludeExtendedCategory=active-admin-limited-used&detailCategory=active-admin-limited&hasLastUsed=true",
      "excludeExtendedCategory=active-admin-limited-used&status=active&access=admin&rateLimit=limited&hasLastUsed=true",
      `createdMinute=${minute}&excludeCreatedMinute=${minute}`,
      "createdMinute=60",
      "minLengthSpread=41&maxLengthSpread=40",
      "minLengthSpread=31&maxLongestLength=30",
      "maxLengthSpread=5&minLongestLength=20&maxShortestLength=10",
      "extendedCategory=nope",
      "sort=nope",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
