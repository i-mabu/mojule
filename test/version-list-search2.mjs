// 🕘 レシピのバージョン履歴検索拡充2のテスト
// 除外タイムアウト・保存年／除外保存年・モジュール種類数・
// タイムアウト値・名前／説明文字数の範囲、並び順と集計を固定する。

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
const PORT = 3281;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search2-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs) {
  return {
    id: "search2-recipe",
    name,
    description,
    tags: [],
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
      "2025-06-01T00:00:00.000Z",
      seedRecipe("A", "", [{ id: "in", moduleId: "input.message" }]),
    ),
    seedVersion(
      2,
      "2026-01-02T00:00:00.000Z",
      seedRecipe(
        "Beta recipe",
        "news",
        [
          { id: "in", moduleId: "input.message" },
          { id: "fetch", moduleId: "knowledge.fetch" },
          { id: "fetch2", moduleId: "knowledge.fetch" },
          { id: "out", moduleId: "output.markdown" },
        ],
        0,
      ),
    ),
    seedVersion(
      3,
      "2026-02-03T00:00:00.000Z",
      seedRecipe(
        "Gamma",
        "longer description",
        [
          { id: "in", moduleId: "input.message" },
          { id: "ai", moduleId: "ai.respond" },
        ],
        5000,
      ),
      { source: "restore", restoredFromVersion: 1 },
    ),
    seedVersion(
      4,
      "2027-01-04T00:00:00.000Z",
      seedRecipe(
        "Delta long name",
        "x",
        [
          { id: "in", moduleId: "input.message" },
          { id: "out", moduleId: "output.markdown" },
        ],
        1000,
      ),
    ),
  ];
  writeFileSync(
    path.join(dataDir, "recipes.json"),
    JSON.stringify([
      {
        ...history[3].recipe,
        createdAt: "2025-06-01T00:00:00.000Z",
        updatedAt: "2027-01-04T00:00:00.000Z",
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
const listPath = "/api/recipes/search2-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 2", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = versionListParams({
      ...emptyVersionListFilters,
      excludeTimeout: "default",
      savedYear: "2026",
      excludeSavedYear: "2025",
      minModules: "2",
      maxModules: "3",
      minTimeoutSeconds: "1",
      maxTimeoutSeconds: "5",
      minNameLength: "5",
      maxNameLength: "15",
      minDescriptionLength: "1",
      maxDescriptionLength: "18",
      sort: "modules-desc",
    });
    assert.equal(params.get("excludeTimeout"), "default");
    assert.equal(params.get("savedYear"), "2026");
    assert.equal(params.get("excludeSavedYear"), "2025");
    assert.equal(params.get("minModules"), "2");
    assert.equal(params.get("maxModules"), "3");
    assert.equal(params.get("minTimeoutMs"), "1000");
    assert.equal(params.get("maxTimeoutMs"), "5000");
    assert.equal(params.get("minNameLength"), "5");
    assert.equal(params.get("maxNameLength"), "15");
    assert.equal(params.get("minDescriptionLength"), "1");
    assert.equal(params.get("maxDescriptionLength"), "18");
    assert.equal(params.get("sort"), "modules-desc");
    assert.equal(
      activeVersionListFilterCount({
        ...emptyVersionListFilters,
        excludeTimeout: "default",
        savedYear: "2026",
        minModules: "2",
        minTimeoutSeconds: "1",
      }),
      4,
    );
    for (const [filters, expected] of [
      [{ timeout: "limited", excludeTimeout: "limited" }, "timeout"],
      [{ savedYear: "2026", excludeSavedYear: "2026" }, "year"],
      [{ minModules: "3", maxModules: "2" }, "modules"],
      [{ minTimeoutSeconds: "5", maxTimeoutSeconds: "1" }, "timeoutRange"],
      [{ timeout: "default", minTimeoutSeconds: "1" }, "timeoutRange"],
      [{ timeout: "unlimited", minTimeoutSeconds: "1" }, "timeoutRange"],
      [{ minNameLength: "9", maxNameLength: "1" }, "nameLength"],
      [
        { minDescriptionLength: "9", maxDescriptionLength: "1" },
        "descriptionLength",
      ],
      [
        { hasDescription: "false", minDescriptionLength: "1" },
        "descriptionLength",
      ],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...filters }),
        expected,
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の除外タイムアウト設定で絞り込み",
      "バージョン履歴の保存年で絞り込み",
      "バージョン履歴の除外保存年で絞り込み",
      "バージョン履歴の最小モジュール数",
      "バージョン履歴の最大モジュール数",
      "バージョン履歴の最小タイムアウト秒",
      "バージョン履歴の最大タイムアウト秒",
      "バージョン履歴の最小名前文字数",
      "バージョン履歴の最大名前文字数",
      "バージョン履歴の最小説明文字数",
      "バージョン履歴の最大説明文字数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("除外タイムアウト・保存年・範囲で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.deepEqual(all.body.years, [
      { year: 2027, count: 1 },
      { year: 2026, count: 2 },
      { year: 2025, count: 1 },
    ]);
    const cases = [
      ["excludeTimeout=default", [4, 3, 2]],
      ["excludeTimeout=limited", [2, 1]],
      ["savedYear=2026", [3, 2]],
      ["excludeSavedYear=2026", [4, 1]],
      ["minModules=3&maxModules=3", [2]],
      ["minModules=2&maxModules=2", [4, 3]],
      ["minTimeoutMs=1000&maxTimeoutMs=5000", [4, 3]],
      ["minTimeoutMs=0&maxTimeoutMs=0", [2]],
      ["minNameLength=11&maxNameLength=15", [4, 2]],
      ["minDescriptionLength=4&maxDescriptionLength=18", [3, 2]],
      ["maxDescriptionLength=0", [1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.years, all.body.years, query);
    }
  });

  it("モジュール数・文字数・優先順に並べる", async () => {
    const cases = [
      ["modules-asc", [1, 4, 3, 2]],
      ["modules-desc", [2, 4, 3, 1]],
      ["name-length-asc", [1, 3, 2, 4]],
      ["name-length-desc", [4, 2, 3, 1]],
      ["description-length-asc", [1, 4, 2, 3]],
      ["description-length-desc", [3, 2, 4, 1]],
      ["restored-first", [3, 4, 2, 1]],
      ["past-first", [3, 2, 1, 4]],
    ];
    for (const [sort, expected] of cases) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(versionsOf(result.body), expected, sort);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "timeout=limited&excludeTimeout=limited",
      "excludeTimeout=unknown",
      "savedYear=2026&excludeSavedYear=2026",
      "savedYear=abc",
      "minModules=3&maxModules=2",
      "minTimeoutMs=5000&maxTimeoutMs=1000",
      "timeout=default&minTimeoutMs=1000",
      "timeout=unlimited&minTimeoutMs=1000",
      "minNameLength=9&maxNameLength=1",
      "minDescriptionLength=9&maxDescriptionLength=1",
      "hasDescription=false&minDescriptionLength=1",
      "hasDescription=true&maxDescriptionLength=0",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
