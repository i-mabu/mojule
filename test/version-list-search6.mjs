// 🕘 レシピのバージョン履歴検索拡充6のテスト
// 拡張区分・保存時・最短項目文字数の範囲、並び順と集計を固定する。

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
const PORT = 3326;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search6-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search6-recipe",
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
      "2025-06-01T05:00:00.000Z",
      seedRecipe("A", "", [{ id: "in", moduleId: "input.message" }]),
    ),
    seedVersion(
      2,
      "2026-01-02T13:00:00.000Z",
      seedRecipe(
        "Beta",
        "news",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "xx" } },
          { id: "fetch", moduleId: "knowledge.fetch", config: {} },
          { id: "out", moduleId: "output.markdown" },
        ],
        0,
        ["ab", "longtag"],
      ),
    ),
    seedVersion(
      3,
      "2026-02-03T09:00:00.000Z",
      seedRecipe(
        "Gamma",
        "desc",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "yyy" } },
          { id: "ai", moduleId: "ai.respond", config: { tone: "calm" } },
        ],
        5000,
        ["xyz"],
      ),
      { source: "restore", restoredFromVersion: 1 },
    ),
    seedVersion(
      4,
      "2027-01-04T21:00:00.000Z",
      seedRecipe(
        "Delta",
        "x",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "zz" } },
          { id: "ai", moduleId: "ai.respond", config: { tone: "warm" } },
          { id: "out", moduleId: "output.markdown", config: { title: "tttt" } },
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
        createdAt: "2025-06-01T05:00:00.000Z",
        updatedAt: "2027-01-04T21:00:00.000Z",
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
const listPath = "/api/recipes/search6-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 6", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      extendedCategory: "past-restore-limited-described",
      excludeExtendedCategory: "current-restore-default-described",
      savedHour: "9",
      excludeSavedHour: "5",
      minShortestLength: "1",
      maxShortestLength: "2",
      sort: "extended-category",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      extendedCategory: "past-restore-limited-described",
      excludeExtendedCategory: "current-restore-default-described",
      savedHour: "9",
      excludeSavedHour: "5",
      minShortestLength: "1",
      maxShortestLength: "2",
      sort: "extended-category",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 6);
    for (const [patch, expected] of [
      [
        {
          extendedCategory: "past-restore-limited-described",
          excludeExtendedCategory: "past-restore-limited-described",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-restore-limited-described", state: "current" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-restore-limited-described", source: "save" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-restore-limited-described", timeout: "default" },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "past-restore-limited-described",
          detailCategory: "past-restore-default",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "past-restore-limited-described",
          hasDescription: "false",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-save-default-plain", hasDescription: "true" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-save-default-described", minTimeoutSeconds: "1" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-save-unlimited-described", minTimeoutSeconds: "1" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "past-save-limited-described", minRestoredFrom: "1" },
        "extendedCategory",
      ],
      [
        {
          detailCategory: "past-save-default",
          hasDescription: "false",
          excludeExtendedCategory: "past-save-default-plain",
        },
        "extendedCategory",
      ],
      [{ savedHour: "9", excludeSavedHour: "9" }, "savedHour"],
      [{ minShortestLength: "3", maxShortestLength: "2" }, "shortestLength"],
      [{ minShortestLength: "3", maxLongestLength: "2" }, "shortestLength"],
      [{ minShortestLength: "3", maxNameLength: "2" }, "shortestLength"],
      [{ maxShortestLength: "0", hasDescription: "true" }, "shortestLength"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の拡張区分で絞り込み",
      "バージョン履歴の除外拡張区分で絞り込み",
      "バージョン履歴の保存時で絞り込み",
      "バージョン履歴の除外保存時で絞り込み",
      "バージョン履歴の最小最短項目文字数",
      "バージョン履歴の最大最短項目文字数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("拡張区分・保存時・最短項目文字数で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.body.extendedCategories.length, 24);
    assert.deepEqual(
      all.body.extendedCategories.filter((entry) => entry.count > 0),
      [
        { extendedCategory: "current-restore-default-described", count: 1 },
        { extendedCategory: "past-save-default-plain", count: 1 },
        { extendedCategory: "past-save-unlimited-described", count: 1 },
        { extendedCategory: "past-restore-limited-described", count: 1 },
      ],
    );
    assert.deepEqual(all.body.savedHours, [
      { hour: 5, count: 1 },
      { hour: 9, count: 1 },
      { hour: 13, count: 1 },
      { hour: 21, count: 1 },
    ]);
    const cases = [
      ["extendedCategory=past-save-default-plain", [1]],
      ["extendedCategory=current-restore-default-described", [4]],
      ["excludeExtendedCategory=past-save-default-plain", [4, 3, 2]],
      ["savedHour=13", [2]],
      ["excludeSavedHour=13", [4, 3, 1]],
      ["minShortestLength=2", [3, 2]],
      ["maxShortestLength=1", [4, 1]],
      ["minShortestLength=1&maxShortestLength=2", [4, 2]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(
        result.body.extendedCategories,
        all.body.extendedCategories,
        query,
      );
      assert.deepEqual(result.body.savedHours, all.body.savedHours, query);
    }
  });

  it("拡張区分・保存時・最短項目順に並べる", async () => {
    const cases = [
      ["extended-category", [4, 1, 2, 3]],
      ["extended-category-desc", [3, 2, 1, 4]],
      ["saved-hour-asc", [1, 3, 2, 4]],
      ["saved-hour-desc", [4, 2, 3, 1]],
      ["shortest-length-asc", [1, 4, 2, 3]],
      ["shortest-length-desc", [3, 2, 4, 1]],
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
    const operation = spec.body.paths["/api/recipes/{id}/versions"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "extendedCategory",
      "excludeExtendedCategory",
      "savedHour",
      "excludeSavedHour",
      "minShortestLength",
      "maxShortestLength",
    ])
      assert.ok(names.includes(name), name);
    const extended = operation.parameters.find(
      (parameter) => parameter.name === "extendedCategory",
    );
    assert.equal(extended.schema.enum.length, 24);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "extended-category",
      "extended-category-desc",
      "saved-hour-asc",
      "saved-hour-desc",
      "shortest-length-asc",
      "shortest-length-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const history = spec.body.components.schemas.RecipeVersionHistory;
    for (const name of ["extendedCategories", "savedHours"]) {
      assert.ok(history.required.includes(name), name);
      assert.ok(history.properties[name], name);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "extendedCategory=past-restore-limited-described&excludeExtendedCategory=past-restore-limited-described",
      "extendedCategory=past-restore-limited-described&state=current",
      "extendedCategory=past-restore-limited-described&source=save",
      "extendedCategory=past-restore-limited-described&timeout=default",
      "extendedCategory=past-restore-limited-described&detailCategory=past-restore-default",
      "extendedCategory=past-restore-limited-described&hasDescription=false",
      "extendedCategory=past-save-default-plain&hasDescription=true",
      "extendedCategory=past-save-default-described&minTimeoutMs=1",
      "extendedCategory=past-save-unlimited-described&minTimeoutMs=1",
      "extendedCategory=past-save-limited-described&minRestoredFrom=1",
      "detailCategory=past-save-default&hasDescription=false&excludeExtendedCategory=past-save-default-plain",
      "extendedCategory=unknown",
      "savedHour=9&excludeSavedHour=9",
      "savedHour=24",
      "minShortestLength=3&maxShortestLength=2",
      "minShortestLength=3&maxLongestLength=2",
      "minShortestLength=3&maxNameLength=2",
      "maxShortestLength=0&hasDescription=true",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
