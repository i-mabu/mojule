// 🔑 APIキー一覧の検索拡充8のテスト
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
const PORT = 3342;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search8-"));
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

describe("api key list search 8", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      fullCategory: "active-admin-limited-used-spaced",
      excludeFullCategory: "revoked-read-unlimited-unused-compact",
      createdSecond: "5",
      excludeCreatedSecond: "0",
      minMedianLength: "3",
      maxMedianLength: "30",
      minNameWords: "1",
      maxNameWords: "3",
      sort: "full-category",
    });
    for (const [name, value] of [
      ["fullCategory", "active-admin-limited-used-spaced"],
      ["excludeFullCategory", "revoked-read-unlimited-unused-compact"],
      ["createdSecond", "5"],
      ["excludeCreatedSecond", "0"],
      ["minMedianLength", "3"],
      ["maxMedianLength", "30"],
      ["minNameWords", "1"],
      ["maxNameWords", "3"],
      ["sort", "full-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        fullCategory: "active-admin-limited-used-spaced",
        excludeFullCategory: "revoked-read-unlimited-unused-compact",
        createdSecond: "5",
        excludeCreatedSecond: "0",
        minMedianLength: "3",
        maxMedianLength: "30",
        minNameWords: "1",
        maxNameWords: "3",
      }),
      6,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    for (const [patch, expected] of [
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          excludeFullCategory: "active-admin-limited-used-spaced",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          extendedCategory: "active-write-limited-used",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          excludeExtendedCategory: "active-admin-limited-used",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          detailCategory: "active-write-limited",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "active-admin-limited-used-spaced", status: "revoked" },
        "fullCategory",
      ],
      [
        { fullCategory: "active-admin-limited-used-spaced", access: "read" },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          rateLimit: "unlimited",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          lifecycle: "active-unused",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          category: "active-unlimited",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-limited-used-spaced",
          stateCategory: "admin-unused",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "active-admin-limited-used-spaced", usage: "unused" },
        "fullCategory",
      ],
      [
        {
          fullCategory: "active-admin-unlimited-used-spaced",
          minRateLimit: "10",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "active-admin-limited-used-spaced", maxNameWords: "1" },
        "fullCategory",
      ],
      [
        { fullCategory: "active-admin-limited-used-compact", minNameWords: "2" },
        "fullCategory",
      ],
      [
        {
          excludeFullCategory: "active-admin-limited-used-spaced",
          extendedCategory: "active-admin-limited-used",
          minNameWords: "2",
        },
        "fullCategory",
      ],
      [
        {
          excludeFullCategory: "active-admin-limited-used-compact",
          status: "active",
          access: "admin",
          rateLimit: "limited",
          usage: "used",
          maxNameWords: "1",
        },
        "fullCategory",
      ],
      [{ createdSecond: "5", excludeCreatedSecond: "5" }, "createdSecond"],
      [{ minMedianLength: "31", maxMedianLength: "30" }, "medianLength"],
      [{ minMedianLength: "31", maxLongestLength: "30" }, "medianLength"],
      [{ maxMedianLength: "5", minShortestLength: "10" }, "medianLength"],
      [
        {
          minMedianLength: "25",
          maxNameLength: "10",
          maxPrefixLength: "20",
          maxIdLength: "30",
        },
        "medianLength",
      ],
      [
        {
          maxMedianLength: "5",
          minNameLength: "10",
          minPrefixLength: "20",
          minIdLength: "30",
        },
        "medianLength",
      ],
      [{ minNameWords: "3", maxNameWords: "2" }, "nameWords"],
      [{ minNameWords: "3", maxNameLength: "4" }, "nameWords"],
      [{ maxNameWords: "0", minNameLength: "1" }, "nameWords"],
    ])
      assert.equal(error(patch), expected, JSON.stringify(patch));
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの全区分で絞り込み",
      "全区分すべて",
      "APIキーの除外全区分で絞り込み",
      "除外全区分なし",
      "APIキーの発行秒で絞り込み",
      "発行秒すべて",
      "除外発行秒で絞り込み",
      "除外発行秒なし",
      "APIキーの中央値項目の最小文字数",
      "APIキーの中央値項目の最大文字数",
      "中央値項目の最小文字数",
      "中央値項目の最大文字数",
      "APIキーの名前の単語数の最小値",
      "APIキーの名前の単語数の最大値",
      "名前の単語数の最小値",
      "名前の単語数の最大値",
      "全区分順",
      "全区分逆順",
      "発行秒の早い順",
      "発行秒の遅い順",
      "中央値項目の短い順",
      "中央値項目の長い順",
      "名前の単語数の少ない順",
      "名前の単語数の多い順",
      "全区分と拡張区分・名前の空白・除外全区分を確認してください。",
      "発行秒と除外発行秒を確認してください。",
      "中央値項目の文字数の範囲を確認してください。",
      "名前の単語数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充8の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search8-owner@example.com",
        password: "api-key-search8-pass-1",
        name: "Search8 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { name: "Alpha Admin", scopes: ["admin"], rateLimitPerMinute: 100 },
      { name: "Beta", scopes: ["write"] },
      { name: "Gamma Run", scopes: ["run"], rateLimitPerMinute: 50 },
      { name: "DeltaRead", scopes: ["read"] },
    ]) {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body);
    }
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
    assert.equal(all.body.fullCategories.length, 64);
    const fullCount = (category) =>
      all.body.fullCategories.find((entry) => entry.category === category)
        .count;
    assert.equal(fullCount("active-admin-limited-used-spaced"), 1);
    assert.equal(fullCount("active-write-unlimited-unused-compact"), 1);
    assert.equal(fullCount("revoked-run-limited-unused-spaced"), 1);
    assert.equal(fullCount("active-read-unlimited-unused-compact"), 1);
    assert.equal(
      all.body.fullCategories.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    assert.equal(
      all.body.createdSeconds.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    // 🔐 秘密値（キー本体・ダイジェスト）は一覧・集計に含まれない。
    for (const item of issued)
      assert.ok(!JSON.stringify(all.body).includes(item.token));
    for (const key of all.body.keys) {
      assert.ok(!("token" in key));
      assert.ok(!("tokenHash" in key));
      assert.ok(!("hash" in key));
      assert.ok(!("digest" in key));
    }

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    assert.deepEqual(
      names(await get("fullCategory=active-admin-limited-used-spaced")),
      ["Alpha Admin"],
    );
    assert.deepEqual(
      names(
        await get("excludeFullCategory=active-write-unlimited-unused-compact"),
      ),
      ["Alpha Admin", "Gamma Run", "DeltaRead"],
    );
    const second = new Date(all.body.keys[0].createdAt).getUTCSeconds();
    const sameSecond = (await get(`createdSecond=${second}`)).total;
    assert.ok(sameSecond >= 1);
    assert.equal(
      (await get(`excludeCreatedSecond=${second}`)).total,
      4 - sameSecond,
    );
    const median = (key) => {
      const lengths = [key.name, key.prefix, key.id]
        .map((value) => [...value].length)
        .sort((a, b) => a - b);
      return lengths[1];
    };
    const alpha = all.body.keys.find((key) => key.name === "Alpha Admin");
    const byMedian = await get(
      `minMedianLength=${median(alpha)}&maxMedianLength=${median(alpha)}`,
    );
    assert.ok(names(byMedian).includes("Alpha Admin"));
    assert.ok(byMedian.keys.every((key) => median(key) === median(alpha)));
    assert.deepEqual(names(await get("minNameWords=2")), [
      "Alpha Admin",
      "Gamma Run",
    ]);
    assert.deepEqual(names(await get("maxNameWords=1")), ["Beta", "DeltaRead"]);

    assert.deepEqual(names(await get("sort=full-category")), [
      "Alpha Admin",
      "Beta",
      "DeltaRead",
      "Gamma Run",
    ]);
    assert.deepEqual(names(await get("sort=full-category-desc")), [
      "Gamma Run",
      "DeltaRead",
      "Beta",
      "Alpha Admin",
    ]);
    for (const sort of ["created-second-asc", "created-second-desc"])
      assert.equal((await get(`sort=${sort}`)).total, 4, sort);
    const medianAsc = (await get("sort=median-length-asc")).keys.map(median);
    assert.deepEqual(medianAsc, [...medianAsc].sort((a, b) => a - b));
    const medianDesc = (await get("sort=median-length-desc")).keys.map(median);
    assert.deepEqual(medianDesc, [...medianDesc].sort((a, b) => b - a));
    const words = (key) => key.name.trim().split(/\s+/).length;
    const wordsAsc = (await get("sort=name-words-asc")).keys.map(words);
    assert.deepEqual(wordsAsc, [...wordsAsc].sort((a, b) => a - b));
    const wordsDesc = (await get("sort=name-words-desc")).keys.map(words);
    assert.deepEqual(wordsDesc, [...wordsDesc].sort((a, b) => b - a));

    for (const query of [
      "fullCategory=active-admin-limited-used-spaced&excludeFullCategory=active-admin-limited-used-spaced",
      "fullCategory=active-admin-limited-used-spaced&extendedCategory=active-write-limited-used",
      "fullCategory=active-admin-limited-used-spaced&excludeExtendedCategory=active-admin-limited-used",
      "fullCategory=active-admin-limited-used-spaced&detailCategory=active-write-limited",
      "fullCategory=active-admin-limited-used-spaced&status=revoked",
      "fullCategory=active-admin-limited-used-spaced&access=read",
      "fullCategory=active-admin-limited-used-spaced&rateLimit=unlimited",
      "fullCategory=active-admin-limited-used-spaced&lifecycle=active-unused",
      "fullCategory=active-admin-limited-used-spaced&category=active-unlimited",
      "fullCategory=active-admin-limited-used-spaced&stateCategory=admin-unused",
      "fullCategory=active-admin-limited-used-spaced&hasLastUsed=false",
      "fullCategory=active-admin-unlimited-used-spaced&minRateLimit=10",
      "fullCategory=active-admin-limited-used-spaced&maxNameWords=1",
      "fullCategory=active-admin-limited-used-compact&minNameWords=2",
      "excludeFullCategory=active-admin-limited-used-spaced&extendedCategory=active-admin-limited-used&minNameWords=2",
      "excludeFullCategory=active-admin-limited-used-compact&status=active&access=admin&rateLimit=limited&hasLastUsed=true&maxNameWords=1",
      `createdSecond=${second}&excludeCreatedSecond=${second}`,
      "createdSecond=60",
      "minMedianLength=31&maxMedianLength=30",
      "minMedianLength=31&maxLongestLength=30",
      "maxMedianLength=5&minShortestLength=10",
      "minNameWords=3&maxNameWords=2",
      "minNameWords=3&maxNameLength=4",
      "maxNameWords=0&minNameLength=1",
      "fullCategory=nope",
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
