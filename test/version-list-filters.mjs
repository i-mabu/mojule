// 🕘 レシピのバージョン履歴の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 専用サーバーへ版履歴つきレシピを種として入れて確認する。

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
  versionListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3270;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-filter-data-"));
let child;

function seedRecipe(name, tags, moduleIds) {
  return {
    id: "filter-recipe",
    name,
    description: `${name} description`,
    tags,
    nodes: moduleIds.map((moduleId, index) => ({
      id: `node-${index}`,
      moduleId,
    })),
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
      seedRecipe("Alpha recipe", ["daily"], ["input.message", "output.markdown"]),
    ),
    seedVersion(
      2,
      "2026-01-02T00:00:00.000Z",
      seedRecipe("Beta recipe", ["daily", "news"], [
        "input.message",
        "knowledge.fetch",
        "output.markdown",
      ]),
    ),
    seedVersion(
      3,
      "2026-01-03T00:00:00.000Z",
      seedRecipe("Gamma recipe", ["news"], ["input.message", "ai.respond"]),
    ),
    seedVersion(
      4,
      "2026-01-04T00:00:00.000Z",
      seedRecipe("Alpha recipe", ["daily"], ["input.message", "output.markdown"]),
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
      {
        id: "other-recipe",
        name: "Other recipe",
        description: "other",
        tags: [],
        nodes: [{ id: "in", moduleId: "input.message" }],
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
        version: 1,
        pinned: false,
        history: [
          {
            version: 1,
            savedAt: "2026-01-01T00:00:00.000Z",
            source: "save",
            recipe: {
              id: "other-recipe",
              name: "Other recipe",
              description: "other",
              tags: [],
              nodes: [{ id: "in", moduleId: "input.message" }],
            },
          },
        ],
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
const listPath = "/api/recipes/filter-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = versionListParams(
      {
        ...emptyVersionListFilters,
        query: "  alpha  ",
        source: "restore",
        state: "current",
        moduleId: "output.markdown",
        tag: "daily",
        sort: "saved-asc",
        from: "2026-01-01",
        to: "2026-01-03",
        minVersion: "2",
        maxVersion: "4",
        minSteps: "2",
        maxSteps: "3",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("source"), "restore");
    assert.equal(params.get("state"), "current");
    assert.equal(params.get("moduleId"), "output.markdown");
    assert.equal(params.get("tag"), "daily");
    assert.equal(params.get("sort"), "saved-asc");
    assert.ok(params.get("savedFrom"));
    assert.ok(params.get("savedTo"));
    assert.equal(params.get("minVersion"), "2");
    assert.equal(params.get("maxVersion"), "4");
    assert.equal(params.get("minSteps"), "2");
    assert.equal(params.get("maxSteps"), "3");
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(versionListParams(emptyVersionListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeVersionListFilterCount(emptyVersionListFilters), 0);
    assert.equal(
      activeVersionListFilterCount({
        ...emptyVersionListFilters,
        query: "x",
        source: "save",
        state: "past",
        moduleId: "ai.respond",
        tag: "news",
        sort: "name-asc",
        from: "2026-01-01",
        to: "2026-01-02",
        minVersion: "1",
        maxVersion: "3",
        minSteps: "2",
        maxSteps: "3",
      }),
      9,
    );
    assert.deepEqual(
      versionListPeriodRange("past7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-02", to: "2026-01-08" },
    );
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        minVersion: "3",
        maxVersion: "2",
      }),
      "version",
    );
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        minSteps: "3",
        maxSteps: "2",
      }),
      "steps",
    );
    assert.equal(versionListFilterError(emptyVersionListFilters), null);
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴検索",
      "バージョン履歴の種別で絞り込み",
      "バージョン履歴の現在・過去で絞り込み",
      "バージョン履歴の使用モジュールで絞り込み",
      "バージョン履歴のタグで絞り込み",
      "バージョン履歴の並び順",
      "バージョン履歴の保存期間プリセット",
      "条件に合うバージョンはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("versionListParams(filters"));
    assert.ok(
      app.includes("refreshVersions(versionRecipeId, debouncedVersionFilters)"),
    );
  });

  it("版履歴 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.status, 200);
    assert.equal(all.body.recipeId, "filter-recipe");
    assert.equal(all.body.currentVersion, 4);
    assert.equal(all.body.total, 4);
    assert.equal(all.body.totalAll, 4);
    // 📌 条件なしは従来どおり版の新しい順で、他レシピ分は含めない。
    assert.deepEqual(versionsOf(all.body), [4, 3, 2, 1]);
    assert.deepEqual(all.body.sources, [
      { source: "save", count: 3 },
      { source: "restore", count: 1 },
    ]);
    assert.deepEqual(all.body.states, [
      { state: "current", count: 1 },
      { state: "past", count: 3 },
    ]);
    assert.deepEqual(all.body.modules, [
      { moduleId: "input.message", count: 4 },
      { moduleId: "output.markdown", count: 3 },
      { moduleId: "ai.respond", count: 1 },
      { moduleId: "knowledge.fetch", count: 1 },
    ]);
    assert.deepEqual(all.body.tags, [
      { tag: "daily", count: 3 },
      { tag: "news", count: 2 },
    ]);

    const byKeyword = await api(`${listPath}?q=beta`);
    assert.deepEqual(versionsOf(byKeyword.body), [2]);
    assert.equal(byKeyword.body.totalAll, 4);
    assert.deepEqual(byKeyword.body.sources, all.body.sources);

    const bySource = await api(`${listPath}?source=restore`);
    assert.deepEqual(versionsOf(bySource.body), [4]);
    const byState = await api(`${listPath}?state=past`);
    assert.deepEqual(versionsOf(byState.body), [3, 2, 1]);
    const byModule = await api(`${listPath}?moduleId=knowledge.fetch`);
    assert.deepEqual(versionsOf(byModule.body), [2]);
    const byTag = await api(`${listPath}?tag=NEWS`);
    assert.deepEqual(versionsOf(byTag.body), [3, 2]);

    const byPeriod = await api(
      `${listPath}?savedFrom=2026-01-02T00:00:00.000Z&savedTo=2026-01-03T23:59:59.000Z`,
    );
    assert.deepEqual(versionsOf(byPeriod.body), [3, 2]);
    const byVersionRange = await api(`${listPath}?minVersion=2&maxVersion=3`);
    assert.deepEqual(versionsOf(byVersionRange.body), [3, 2]);
    const bySteps = await api(`${listPath}?minSteps=3&maxSteps=3`);
    assert.deepEqual(versionsOf(bySteps.body), [2]);

    const nameSorted = await api(`${listPath}?sort=name-asc`);
    assert.deepEqual(versionsOf(nameSorted.body), [4, 1, 2, 3]);
    const stepsSorted = await api(`${listPath}?sort=steps-desc`);
    assert.deepEqual(versionsOf(stepsSorted.body), [2, 4, 3, 1]);
    const currentFirst = await api(`${listPath}?sort=current`);
    assert.deepEqual(versionsOf(currentFirst.body), [4, 3, 2, 1]);
    const oldestFirst = await api(`${listPath}?sort=version-asc`);
    assert.deepEqual(versionsOf(oldestFirst.body), [1, 2, 3, 4]);

    const paged = await api(`${listPath}?limit=2&offset=1`);
    assert.deepEqual(versionsOf(paged.body), [3, 2]);
    assert.equal(paged.body.total, 4);
  });

  it("不正な条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "source=unknown",
      "state=unknown",
      "sort=unknown",
      "minVersion=3&maxVersion=2",
      "minSteps=3&maxSteps=2",
      "savedFrom=2026-01-03T00:00:00.000Z&savedTo=2026-01-02T00:00:00.000Z",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
    const missing = await api("/api/recipes/missing-recipe/versions?q=x");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.code, "RECIPE_NOT_FOUND");
  });
});
