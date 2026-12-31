// 🔑 APIキー一覧の検索拡充9のテスト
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
const PORT = 3351;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-api-key-search9-"));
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
const segments = (key) => key.prefix.split(/[_.+\-]+/).filter(Boolean);
const suffixLength = (key) => {
  const parts = segments(key);
  return parts.length ? [...parts[parts.length - 1]].length : 0;
};
const nameWords = (key) =>
  key.name.trim() ? key.name.trim().split(/\s+/).length : 0;
const combinedWords = (key) => nameWords(key) + segments(key).length;
const longestWord = (key) =>
  key.name.trim()
    ? Math.max(...key.name.trim().split(/\s+/).map((w) => [...w].length))
    : 0;

describe("api key list search 9", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = apiKeyListParams({
      ...emptyApiKeyListFilters,
      completeCategory: "active-admin-limited-used-spaced-prefix-digit",
      excludeCompleteCategory:
        "revoked-read-unlimited-unused-compact-prefix-nodigit",
      createdMillisecond: "5",
      excludeCreatedMillisecond: "0",
      prefixSuffixLength: "3",
      excludePrefixSuffixLength: "7",
      minPrefixSegments: "1",
      maxPrefixSegments: "3",
      minCombinedWords: "2",
      maxCombinedWords: "5",
      minNameLongestWordLength: "3",
      maxNameLongestWordLength: "6",
      sort: "complete-category",
    });
    for (const [name, value] of [
      ["completeCategory", "active-admin-limited-used-spaced-prefix-digit"],
      [
        "excludeCompleteCategory",
        "revoked-read-unlimited-unused-compact-prefix-nodigit",
      ],
      ["createdMillisecond", "5"],
      ["excludeCreatedMillisecond", "0"],
      ["prefixSuffixLength", "3"],
      ["excludePrefixSuffixLength", "7"],
      ["minPrefixSegments", "1"],
      ["maxPrefixSegments", "3"],
      ["minCombinedWords", "2"],
      ["maxCombinedWords", "5"],
      ["minNameLongestWordLength", "3"],
      ["maxNameLongestWordLength", "6"],
      ["sort", "complete-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(apiKeyListParams(emptyApiKeyListFilters).toString(), "");
    assert.equal(
      activeApiKeyListFilterCount({
        ...emptyApiKeyListFilters,
        completeCategory: "active-admin-limited-used-spaced-prefix-digit",
        excludeCompleteCategory:
          "revoked-read-unlimited-unused-compact-prefix-nodigit",
        createdMillisecond: "5",
        excludeCreatedMillisecond: "0",
        prefixSuffixLength: "3",
        excludePrefixSuffixLength: "7",
        minPrefixSegments: "1",
        maxPrefixSegments: "3",
        minCombinedWords: "2",
        maxCombinedWords: "5",
        minNameLongestWordLength: "3",
        maxNameLongestWordLength: "6",
      }),
      9,
    );
    const error = (patch) =>
      apiKeyListFilterError({ ...emptyApiKeyListFilters, ...patch });
    for (const [patch, expected] of [
      [
        {
          completeCategory: "active-admin-limited-used-spaced-prefix-digit",
          excludeCompleteCategory:
            "active-admin-limited-used-spaced-prefix-digit",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "active-admin-limited-used-spaced-prefix-digit",
          fullCategory: "active-write-limited-used-spaced",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "active-admin-limited-used-spaced-prefix-digit",
          status: "revoked",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "active-admin-limited-used-spaced-prefix-digit",
          access: "read",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "active-admin-limited-used-spaced-prefix-digit",
          maxPrefixLength: "0",
        },
        "completeCategory",
      ],
      [
        {
          excludeCompleteCategory:
            "active-admin-limited-used-compact-prefix-nodigit",
          fullCategory: "active-admin-limited-used-compact",
          maxPrefixLength: "0",
        },
        "completeCategory",
      ],
      [
        { createdMillisecond: "5", excludeCreatedMillisecond: "5" },
        "millisecond",
      ],
      [
        { prefixSuffixLength: "3", excludePrefixSuffixLength: "3" },
        "prefixSuffixLength",
      ],
      [
        { prefixSuffixLength: "7", maxPrefixLength: "5" },
        "prefixSuffixLength",
      ],
      [{ minPrefixSegments: "3", maxPrefixSegments: "2" }, "prefixSegments"],
      [{ minPrefixSegments: "3", maxPrefixLength: "4" }, "prefixSegments"],
      [{ minCombinedWords: "5", maxCombinedWords: "4" }, "combinedWords"],
      [
        { minCombinedWords: "5", maxNameWords: "2", maxPrefixSegments: "2" },
        "combinedWords",
      ],
      [
        { minNameLongestWordLength: "7", maxNameLongestWordLength: "6" },
        "nameLongestWord",
      ],
      [{ minNameLongestWordLength: "7", maxNameLength: "6" }, "nameLongestWord"],
      [{ minNameLongestWordLength: "1", maxNameWords: "0" }, "nameLongestWord"],
    ])
      assert.equal(error(patch), expected, JSON.stringify(patch));
    assert.equal(apiKeyListFilterError(emptyApiKeyListFilters), null);
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "APIキーの完全区分で絞り込み",
      "APIキーの除外完全区分で絞り込み",
      "APIキーの発行ミリ秒で絞り込み",
      "発行ミリ秒すべて",
      "APIキーの除外発行ミリ秒で絞り込み",
      "除外発行ミリ秒なし",
      "APIキーの接頭辞の末尾区画の文字数で絞り込み",
      "接頭辞の末尾区画の文字数すべて",
      "APIキーの除外接頭辞の末尾区画の文字数で絞り込み",
      "除外接頭辞の末尾区画の文字数なし",
      "APIキーの接頭辞の区分数の最小値",
      "APIキーの接頭辞の区分数の最大値",
      "接頭辞の区分数の最小値",
      "接頭辞の区分数の最大値",
      "APIキーの名前と接頭辞の単語数の最小値",
      "APIキーの名前と接頭辞の単語数の最大値",
      "名前と接頭辞の単語数の最小値",
      "名前と接頭辞の単語数の最大値",
      "APIキーの名前の最長単語の最小文字数",
      "APIキーの名前の最長単語の最大文字数",
      "発行ミリ秒の早い順",
      "発行ミリ秒の遅い順",
      "接頭辞の末尾区画の短い順",
      "接頭辞の末尾区画の長い順",
      "接頭辞の区分数の少ない順",
      "接頭辞の区分数の多い順",
      "名前と接頭辞の単語数の少ない順",
      "名前と接頭辞の単語数の多い順",
      "完全区分と全区分・接頭辞の数字・除外完全区分を確認してください。",
      "発行ミリ秒と除外発行ミリ秒を確認してください。",
      "接頭辞の末尾区画の文字数を確認してください。",
      "接頭辞の区分数の範囲を確認してください。",
      "名前と接頭辞の単語数の範囲を確認してください。",
      "名前の最長単語の文字数の範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("APIキー一覧 API が検索拡充9の絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "api-key-search9-owner@example.com",
        password: "api-key-search9-pass-1",
        name: "Search9 Owner",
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
    // 🧩 完全区分は全区分×接頭辞の数字の有無で128区分。
    assert.equal(all.body.completeCategories.length, 128);
    assert.equal(
      all.body.completeCategories.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    assert.equal(
      all.body.createdMilliseconds.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    assert.equal(
      all.body.prefixSuffixLengths.reduce((sum, e) => sum + e.count, 0),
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
    const alpha = all.body.keys.find((key) => key.name === "Alpha Admin");
    const alphaComplete = `active-admin-limited-used-spaced-prefix-${
      /\d/.test(alpha.prefix) ? "digit" : "nodigit"
    }`;
    assert.equal(
      all.body.completeCategories.find((e) => e.category === alphaComplete)
        .count,
      1,
    );

    const get = async (query) => {
      const response = await api(`/api/workspace/api-keys?${query}`, {
        headers: { cookie },
      });
      assert.equal(response.status, 200, query);
      return response.body;
    };
    // 🧩 集計は絞り込み前の全件から数える。
    const filtered = await get(`completeCategory=${alphaComplete}`);
    assert.deepEqual(names(filtered), ["Alpha Admin"]);
    assert.equal(
      filtered.completeCategories.reduce((sum, e) => sum + e.count, 0),
      4,
    );
    assert.equal((await get(`excludeCompleteCategory=${alphaComplete}`)).total, 3);
    const millisecond = new Date(alpha.createdAt).getUTCMilliseconds();
    const sameMillisecond = (await get(`createdMillisecond=${millisecond}`)).total;
    assert.ok(sameMillisecond >= 1);
    assert.equal(
      (await get(`excludeCreatedMillisecond=${millisecond}`)).total,
      4 - sameMillisecond,
    );
    const suffix = suffixLength(alpha);
    const bySuffix = await get(`prefixSuffixLength=${suffix}`);
    assert.ok(names(bySuffix).includes("Alpha Admin"));
    assert.ok(bySuffix.keys.every((key) => suffixLength(key) === suffix));
    assert.equal(
      (await get(`excludePrefixSuffixLength=${suffix}`)).total,
      4 - bySuffix.total,
    );
    const segmentCount = segments(alpha).length;
    const bySegments = await get(
      `minPrefixSegments=${segmentCount}&maxPrefixSegments=${segmentCount}`,
    );
    assert.ok(names(bySegments).includes("Alpha Admin"));
    assert.ok(
      bySegments.keys.every((key) => segments(key).length === segmentCount),
    );
    const combined = combinedWords(alpha);
    const byCombined = await get(
      `minCombinedWords=${combined}&maxCombinedWords=${combined}`,
    );
    assert.ok(names(byCombined).includes("Alpha Admin"));
    assert.ok(byCombined.keys.every((key) => combinedWords(key) === combined));
    assert.deepEqual(names(await get("minNameLongestWordLength=6")), [
      "DeltaRead",
    ]);
    assert.deepEqual(names(await get("maxNameLongestWordLength=5")), [
      "Alpha Admin",
      "Beta",
      "Gamma Run",
    ]);

    const completeAsc = names(await get("sort=complete-category"));
    assert.equal(completeAsc.length, 4);
    assert.deepEqual(names(await get("sort=complete-category-desc")), [
      ...completeAsc,
    ].reverse());
    for (const sort of [
      "created-millisecond-asc",
      "created-millisecond-desc",
      "prefix-suffix-length-asc",
      "prefix-suffix-length-desc",
      "prefix-segments-asc",
      "prefix-segments-desc",
      "combined-words-asc",
      "combined-words-desc",
      "name-longest-word-asc",
      "name-longest-word-desc",
    ])
      assert.equal((await get(`sort=${sort}`)).total, 4, sort);
    const suffixAsc = (await get("sort=prefix-suffix-length-asc")).keys.map(
      suffixLength,
    );
    assert.deepEqual(suffixAsc, [...suffixAsc].sort((a, b) => a - b));
    const combinedDesc = (await get("sort=combined-words-desc")).keys.map(
      combinedWords,
    );
    assert.deepEqual(combinedDesc, [...combinedDesc].sort((a, b) => b - a));
    const longestAsc = (await get("sort=name-longest-word-asc")).keys.map(
      longestWord,
    );
    assert.deepEqual(longestAsc, [...longestAsc].sort((a, b) => a - b));

    for (const query of [
      `completeCategory=${alphaComplete}&excludeCompleteCategory=${alphaComplete}`,
      `completeCategory=${alphaComplete}&fullCategory=active-write-limited-used-spaced`,
      `completeCategory=${alphaComplete}&status=revoked`,
      `completeCategory=${alphaComplete}&access=read`,
      "completeCategory=active-admin-limited-used-spaced-prefix-digit&maxPrefixLength=0",
      "completeCategory=nope",
      `createdMillisecond=${millisecond}&excludeCreatedMillisecond=${millisecond}`,
      "createdMillisecond=1000",
      `prefixSuffixLength=${suffix}&excludePrefixSuffixLength=${suffix}`,
      "prefixSuffixLength=7&maxPrefixLength=5",
      "minPrefixSegments=3&maxPrefixSegments=2",
      "minPrefixSegments=3&maxPrefixLength=4",
      "minCombinedWords=5&maxCombinedWords=4",
      "minCombinedWords=5&maxNameWords=2&maxPrefixSegments=2",
      "minNameLongestWordLength=7&maxNameLongestWordLength=6",
      "minNameLongestWordLength=7&maxNameLength=6",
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
