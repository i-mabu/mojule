// 🕘 レシピのバージョン履歴検索拡充4のテスト
// 状態区分・保存年月・最長モジュールID／設定文字数の
// 範囲、並び順と集計を固定する。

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
const PORT = 3299;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search4-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search4-recipe",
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
      "2025-06-01T00:00:00.000Z",
      seedRecipe("A", "", [{ id: "in", moduleId: "input.message" }]),
    ),
    seedVersion(
      2,
      "2026-01-02T00:00:00.000Z",
      seedRecipe(
        "Beta",
        "news",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "x" } },
          { id: "fetch", moduleId: "knowledge.fetch", config: {} },
          { id: "out", moduleId: "output.markdown" },
        ],
        0,
        ["ab", "longtag"],
      ),
    ),
    seedVersion(
      3,
      "2026-02-03T00:00:00.000Z",
      seedRecipe(
        "Gamma",
        "desc",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "y" } },
          { id: "ai", moduleId: "ai.respond", config: { tone: "calm" } },
        ],
        5000,
        ["xyz"],
      ),
      { source: "restore", restoredFromVersion: 1 },
    ),
    seedVersion(
      4,
      "2027-01-04T00:00:00.000Z",
      seedRecipe(
        "Delta",
        "x",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "z" } },
          { id: "ai", moduleId: "ai.respond", config: { tone: "warm" } },
          { id: "out", moduleId: "output.markdown", config: { title: "t" } },
        ],
        undefined,
        ["a"],
      ),
      { source: "restore", restoredFromVersion: 2 },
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
const listPath = "/api/recipes/search4-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 4", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      category: "past-limited",
      excludeCategory: "current-default",
      savedYearMonth: "2026-02",
      excludeSavedYearMonth: "2025-06",
      minModuleIdLength: "13",
      maxModuleIdLength: "15",
      minConfigLength: "1",
      maxConfigLength: "6",
      sort: "category",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      category: "past-limited",
      excludeCategory: "current-default",
      savedYearMonth: "2026-02",
      excludeSavedYearMonth: "2025-06",
      minModuleIdLength: "13",
      maxModuleIdLength: "15",
      minConfigLength: "1",
      maxConfigLength: "6",
      sort: "category",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 7);
    for (const [patch, expected] of [
      [{ category: "past-limited", excludeCategory: "past-limited" }, "category"],
      [{ category: "past-limited", state: "current" }, "category"],
      [{ category: "past-limited", timeout: "default" }, "category"],
      [{ category: "past-limited", excludeTimeout: "limited" }, "category"],
      [{ category: "past-limited", lifecycle: "current-save" }, "category"],
      [{ category: "past-default", minTimeoutSeconds: "1" }, "category"],
      [{ category: "past-unlimited", minTimeoutSeconds: "1" }, "category"],
      [
        { savedYearMonth: "2026-02", excludeSavedYearMonth: "2026-02" },
        "savedYearMonth",
      ],
      [{ savedYearMonth: "2026-02", savedYear: "2025" }, "savedYearMonth"],
      [
        { savedYearMonth: "2026-02", excludeSavedMonth: "2" },
        "savedYearMonth",
      ],
      [
        { minModuleIdLength: "15", maxModuleIdLength: "13" },
        "moduleIdLength",
      ],
      [{ maxModules: "0", minModuleIdLength: "1" }, "moduleIdLength"],
      [{ minConfigLength: "6", maxConfigLength: "1" }, "configLength"],
      [{ maxConfigNodes: "0", minConfigLength: "1" }, "configLength"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の状態区分で絞り込み",
      "バージョン履歴の除外状態区分で絞り込み",
      "バージョン履歴の保存年月で絞り込み",
      "バージョン履歴の除外保存年月で絞り込み",
      "バージョン履歴の最小最長モジュールID文字数",
      "バージョン履歴の最大最長モジュールID文字数",
      "バージョン履歴の最小設定文字数",
      "バージョン履歴の最大設定文字数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("状態区分・保存年月・文字数範囲で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.deepEqual(all.body.categories, [
      { category: "current-default", count: 1 },
      { category: "current-unlimited", count: 0 },
      { category: "current-limited", count: 0 },
      { category: "past-default", count: 1 },
      { category: "past-unlimited", count: 1 },
      { category: "past-limited", count: 1 },
    ]);
    assert.deepEqual(all.body.savedYearMonths, [
      { month: "2025-06", count: 1 },
      { month: "2026-01", count: 1 },
      { month: "2026-02", count: 1 },
      { month: "2027-01", count: 1 },
    ]);
    const cases = [
      ["category=past-limited", [3]],
      ["category=current-default", [4]],
      ["excludeCategory=past-default", [4, 3, 2]],
      ["savedYearMonth=2026-01", [2]],
      ["excludeSavedYearMonth=2026-01", [4, 3, 1]],
      ["minModuleIdLength=14", [4, 2]],
      ["maxModuleIdLength=13", [3, 1]],
      ["minConfigLength=5", [4, 3]],
      ["maxConfigLength=1", [2, 1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.categories, all.body.categories, query);
      assert.deepEqual(
        result.body.savedYearMonths,
        all.body.savedYearMonths,
        query,
      );
    }
  });

  it("状態区分・保存年月・文字数順に並べる", async () => {
    const cases = [
      ["category", [4, 1, 2, 3]],
      ["category-desc", [3, 2, 1, 4]],
      ["saved-year-month-asc", [1, 2, 3, 4]],
      ["saved-year-month-desc", [4, 3, 2, 1]],
      ["module-id-length-asc", [3, 1, 4, 2]],
      ["module-id-length-desc", [4, 2, 3, 1]],
      ["config-length-asc", [1, 2, 3, 4]],
      ["config-length-desc", [4, 3, 2, 1]],
    ];
    for (const [sort, expected] of cases) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(versionsOf(result.body), expected, sort);
    }
  });

  it("OpenAPI に新しいパラメータと集計がある", async () => {
    const spec = await api("/api/openapi.json");
    assert.equal(spec.status, 200);
    const operation =
      spec.body.paths["/api/recipes/{id}/versions"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "category",
      "excludeCategory",
      "savedYearMonth",
      "excludeSavedYearMonth",
      "minModuleIdLength",
      "maxModuleIdLength",
      "minConfigLength",
      "maxConfigLength",
    ])
      assert.ok(names.includes(name), name);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "category",
      "category-desc",
      "saved-year-month-asc",
      "saved-year-month-desc",
      "module-id-length-asc",
      "module-id-length-desc",
      "config-length-asc",
      "config-length-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const history = spec.body.components.schemas.RecipeVersionHistory;
    assert.ok(history.required.includes("categories"));
    assert.ok(history.required.includes("savedYearMonths"));
    assert.ok(history.properties.categories);
    assert.ok(history.properties.savedYearMonths);
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "category=past-limited&excludeCategory=past-limited",
      "category=past-limited&state=current",
      "category=past-limited&timeout=default",
      "category=past-limited&excludeTimeout=limited",
      "category=past-limited&lifecycle=current-save",
      "category=past-default&minTimeoutMs=1",
      "category=past-unlimited&minTimeoutMs=1",
      "category=unknown",
      "savedYearMonth=2026-02&excludeSavedYearMonth=2026-02",
      "savedYearMonth=2026-02&savedYear=2025",
      "savedYearMonth=2026-02&excludeSavedMonth=2",
      "savedYearMonth=2026-13",
      "minModuleIdLength=15&maxModuleIdLength=13",
      "maxModules=0&minModuleIdLength=1",
      "minConfigLength=6&maxConfigLength=1",
      "maxConfigNodes=0&minConfigLength=1",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
