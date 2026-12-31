// 🕘 レシピのバージョン履歴検索のテスト
// 複数語・引用句・除外語と検索対象、除外条件、説明・タグの有無、
// タイムアウト設定、タグ数範囲、関連度などの並び順と集計を固定する。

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
const source = read("client/src/version-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeVersionListFilterCount,
  emptyVersionListFilters,
  versionListFilterError,
  versionListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3280;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search-data-"));
let child;

function seedRecipe(name, description, tags, nodes, timeoutMs) {
  return {
    id: "search-recipe",
    name,
    description,
    tags,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    nodes,
  };
}
function seedVersion(version, savedAt, recipe, overrides = {}) {
  return { version, savedAt, source: "save", recipe, ...overrides };
}

before(async () => {
  const history = [
    seedVersion(
      1,
      "2026-01-01T00:00:00.000Z",
      seedRecipe("Alpha recipe", "daily summary", ["daily"], [
        { id: "in", moduleId: "input.message", config: { prompt: "morning brief" } },
        { id: "out", moduleId: "output.markdown" },
      ]),
    ),
    seedVersion(
      2,
      "2026-01-02T00:00:00.000Z",
      seedRecipe("Beta recipe", "", ["daily", "news"], [
        { id: "in", moduleId: "input.message" },
        { id: "fetch", moduleId: "knowledge.fetch" },
        { id: "out", moduleId: "output.markdown" },
      ], 0),
    ),
    seedVersion(
      3,
      "2026-01-03T00:00:00.000Z",
      seedRecipe("Gamma recipe", "news digest", ["news"], [
        { id: "in", moduleId: "input.message" },
        { id: "ai", moduleId: "ai.respond", config: { style: "morning brief" } },
      ], 5000),
    ),
    seedVersion(
      4,
      "2026-01-04T00:00:00.000Z",
      seedRecipe("Alpha recipe", "daily summary", [], [
        { id: "in", moduleId: "input.message", config: { prompt: "evening brief" } },
        { id: "out", moduleId: "output.markdown" },
      ], 1000),
      { source: "restore", restoredFromVersion: 1 },
    ),
  ];
  writeFileSync(
    path.join(dataDir, "recipes.json"),
    JSON.stringify([
      {
        ...history[3].recipe,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-04T00:00:00.000Z",
        version: 4,
        pinned: false,
        history,
      },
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
const listPath = "/api/recipes/search-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = versionListParams({
      ...emptyVersionListFilters,
      query: 'alpha "daily summary" -beta',
      match: "name",
      excludeSource: "restore",
      excludeState: "current",
      excludeModuleId: "knowledge.fetch",
      excludeTag: "news",
      hasDescription: "true",
      hasTags: "true",
      timeout: "limited",
      minTags: "1",
      maxTags: "2",
      sort: "relevance",
    });
    assert.equal(params.get("q"), 'alpha "daily summary" -beta');
    assert.equal(params.get("match"), "name");
    assert.equal(params.get("excludeSource"), "restore");
    assert.equal(params.get("excludeState"), "current");
    assert.equal(params.get("excludeModuleId"), "knowledge.fetch");
    assert.equal(params.get("excludeTag"), "news");
    assert.equal(params.get("hasDescription"), "true");
    assert.equal(params.get("hasTags"), "true");
    assert.equal(params.get("timeout"), "limited");
    assert.equal(params.get("minTags"), "1");
    assert.equal(params.get("maxTags"), "2");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(
      activeVersionListFilterCount({
        ...emptyVersionListFilters,
        match: "name",
        excludeSource: "restore",
        timeout: "limited",
        minTags: "1",
      }),
      4,
    );
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        source: "save",
        excludeSource: "save",
      }),
      "source",
    );
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        minTags: "2",
        maxTags: "1",
      }),
      "tags",
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の検索対象",
      "バージョン履歴の除外種別で絞り込み",
      "バージョン履歴の除外現在・過去で絞り込み",
      "バージョン履歴の除外モジュールで絞り込み",
      "バージョン履歴の除外タグで絞り込み",
      "バージョン履歴の説明の有無で絞り込み",
      "バージョン履歴のタグの有無で絞り込み",
      "バージョン履歴のタイムアウト設定で絞り込み",
      "バージョン履歴の最小タグ数",
      "バージョン履歴の最大タグ数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    const multi = await api(
      `${listPath}?q=${encodeURIComponent('alpha "daily summary"')}`,
    );
    assert.deepEqual(versionsOf(multi.body), [4, 1]);
    const excluded = await api(
      `${listPath}?q=${encodeURIComponent("recipe -beta")}`,
    );
    assert.deepEqual(versionsOf(excluded.body), [4, 3, 1]);
    const byName = await api(`${listPath}?q=alpha&match=name`);
    assert.deepEqual(versionsOf(byName.body), [4, 1]);
    const nameMiss = await api(`${listPath}?q=daily&match=name`);
    assert.deepEqual(versionsOf(nameMiss.body), []);
    const byConfig = await api(
      `${listPath}?q=${encodeURIComponent('"morning brief"')}&match=config`,
    );
    assert.deepEqual(versionsOf(byConfig.body), [3, 1]);
    const byRestored = await api(`${listPath}?q=v1&match=restored`);
    assert.deepEqual(versionsOf(byRestored.body), [4]);
    const byVersion = await api(`${listPath}?q=v2&match=version`);
    assert.deepEqual(versionsOf(byVersion.body), [2]);
  });

  it("除外条件・有無・タイムアウト・タグ数で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.deepEqual(all.body.descriptions, [
      { hasDescription: true, count: 3 },
      { hasDescription: false, count: 1 },
    ]);
    assert.deepEqual(all.body.tagPresence, [
      { hasTags: true, count: 3 },
      { hasTags: false, count: 1 },
    ]);
    assert.deepEqual(all.body.timeouts, [
      { timeout: "default", count: 1 },
      { timeout: "unlimited", count: 1 },
      { timeout: "limited", count: 2 },
    ]);

    const cases = [
      ["excludeSource=restore", [3, 2, 1]],
      ["excludeState=current", [3, 2, 1]],
      ["excludeModuleId=knowledge.fetch", [4, 3, 1]],
      ["excludeTag=news", [4, 1]],
      ["hasDescription=false", [2]],
      ["hasTags=false", [4]],
      ["timeout=default", [1]],
      ["timeout=unlimited", [2]],
      ["timeout=limited", [4, 3]],
      ["minTags=2&maxTags=2", [2]],
      ["minTags=1&maxTags=1", [3, 1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.timeouts, all.body.timeouts, query);
    }
  });

  it("関連度・タグ数・タイムアウト順に並べる", async () => {
    const relevance = await api(`${listPath}?q=alpha&sort=relevance`);
    assert.deepEqual(versionsOf(relevance.body), [4, 1]);
    const tagsAsc = await api(`${listPath}?sort=tags-asc`);
    assert.deepEqual(versionsOf(tagsAsc.body), [4, 3, 1, 2]);
    const tagsDesc = await api(`${listPath}?sort=tags-desc`);
    assert.deepEqual(versionsOf(tagsDesc.body), [2, 3, 1, 4]);
    const timeoutAsc = await api(`${listPath}?sort=timeout-asc`);
    assert.deepEqual(versionsOf(timeoutAsc.body), [2, 4, 3, 1]);
    const timeoutDesc = await api(`${listPath}?sort=timeout-desc`);
    assert.deepEqual(versionsOf(timeoutDesc.body), [3, 4, 2, 1]);
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "match=unknown",
      "excludeSource=unknown",
      "source=save&excludeSource=save",
      "state=current&excludeState=current",
      "moduleId=ai.respond&excludeModuleId=ai.respond",
      "tag=news&excludeTag=NEWS",
      "hasTags=false&tag=news",
      "hasTags=false&minTags=1",
      "minTags=2&maxTags=1",
      "timeout=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
