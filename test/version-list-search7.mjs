// 🕘 レシピのバージョン履歴検索拡充7のテスト
// 全区分・保存分・文字数差の範囲、並び順と集計を固定する。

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
const PORT = 3339;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search7-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search7-recipe",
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
      "2025-06-01T05:10:00.000Z",
      seedRecipe("A", "", [{ id: "in", moduleId: "input.message" }]),
    ),
    seedVersion(
      2,
      "2026-01-02T13:20:00.000Z",
      seedRecipe(
        "Beta News",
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
      "2026-02-03T09:30:00.000Z",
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
      "2027-01-04T21:40:00.000Z",
      seedRecipe(
        "Delta Force",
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
        createdAt: "2025-06-01T05:10:00.000Z",
        updatedAt: "2027-01-04T21:40:00.000Z",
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
const listPath = "/api/recipes/search7-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 7", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      fullCategory: "past-restore-limited-described-compact",
      excludeFullCategory: "current-restore-default-described-spaced",
      savedMinute: "30",
      excludeSavedMinute: "10",
      minLengthSpread: "11",
      maxLengthSpread: "13",
      sort: "full-category",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      fullCategory: "past-restore-limited-described-compact",
      excludeFullCategory: "current-restore-default-described-spaced",
      savedMinute: "30",
      excludeSavedMinute: "10",
      minLengthSpread: "11",
      maxLengthSpread: "13",
      sort: "full-category",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 6);
    for (const [patch, expected] of [
      [
        {
          fullCategory: "past-restore-limited-described-compact",
          excludeFullCategory: "past-restore-limited-described-compact",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "past-restore-limited-described-compact", state: "current" },
        "fullCategory",
      ],
      [
        {
          fullCategory: "past-restore-limited-described-compact",
          extendedCategory: "past-restore-limited-plain",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "past-restore-limited-described-compact",
          excludeExtendedCategory: "past-restore-limited-described",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "past-save-default-plain-spaced", maxNameLength: "1" },
        "fullCategory",
      ],
      [
        { fullCategory: "past-save-default-described-compact", minTimeoutSeconds: "1" },
        "fullCategory",
      ],
      [
        { fullCategory: "past-save-limited-described-compact", minRestoredFrom: "1" },
        "fullCategory",
      ],
      [
        {
          extendedCategory: "past-save-default-plain",
          maxNameLength: "1",
          excludeFullCategory: "past-save-default-plain-compact",
        },
        "fullCategory",
      ],
      [{ savedMinute: "30", excludeSavedMinute: "30" }, "savedMinute"],
      [{ minLengthSpread: "14", maxLengthSpread: "13" }, "lengthSpread"],
      [{ minLengthSpread: "14", maxLongestLength: "13" }, "lengthSpread"],
      [{ minLengthSpread: "5", minShortestLength: "3", maxTotalLength: "10" }, "lengthSpread"],
      [{ maxLengthSpread: "2", minLongestLength: "5", maxShortestLength: "2" }, "lengthSpread"],
      [{ maxLengthSpread: "2", minNameLength: "5", maxDescriptionLength: "2" }, "lengthSpread"],
      [{ maxLengthSpread: "0", hasDescription: "false" }, "lengthSpread"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の全区分で絞り込み",
      "バージョン履歴の除外全区分で絞り込み",
      "バージョン履歴の保存分で絞り込み",
      "バージョン履歴の除外保存分で絞り込み",
      "バージョン履歴の文字数差の下限",
      "バージョン履歴の文字数差の上限",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("全区分・保存分・文字数差で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.body.fullCategories.length, 48);
    assert.deepEqual(
      all.body.fullCategories.filter((entry) => entry.count > 0),
      [
        { fullCategory: "current-restore-default-described-spaced", count: 1 },
        { fullCategory: "past-save-default-plain-compact", count: 1 },
        { fullCategory: "past-save-unlimited-described-spaced", count: 1 },
        { fullCategory: "past-restore-limited-described-compact", count: 1 },
      ],
    );
    assert.deepEqual(all.body.savedMinutes, [
      { minute: 10, count: 1 },
      { minute: 20, count: 1 },
      { minute: 30, count: 1 },
      { minute: 40, count: 1 },
    ]);
    const cases = [
      ["fullCategory=past-save-default-plain-compact", [1]],
      ["fullCategory=current-restore-default-described-spaced", [4]],
      ["excludeFullCategory=past-save-default-plain-compact", [4, 3, 2]],
      ["savedMinute=30", [3]],
      ["excludeSavedMinute=30", [4, 2, 1]],
      ["minLengthSpread=14", [4]],
      ["maxLengthSpread=10", [3]],
      ["minLengthSpread=11&maxLengthSpread=13", [2, 1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.fullCategories, all.body.fullCategories, query);
      assert.deepEqual(result.body.savedMinutes, all.body.savedMinutes, query);
    }
  });

  it("全区分・保存分・文字数差順に並べる", async () => {
    const cases = [
      ["full-category", [4, 1, 2, 3]],
      ["full-category-desc", [3, 2, 1, 4]],
      ["saved-minute-asc", [1, 2, 3, 4]],
      ["saved-minute-desc", [4, 3, 2, 1]],
      ["length-spread-asc", [3, 2, 1, 4]],
      ["length-spread-desc", [4, 2, 1, 3]],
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
      "fullCategory",
      "excludeFullCategory",
      "savedMinute",
      "excludeSavedMinute",
      "minLengthSpread",
      "maxLengthSpread",
    ])
      assert.ok(names.includes(name), name);
    const full = operation.parameters.find(
      (parameter) => parameter.name === "fullCategory",
    );
    assert.equal(full.schema.enum.length, 48);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "full-category",
      "full-category-desc",
      "saved-minute-asc",
      "saved-minute-desc",
      "length-spread-asc",
      "length-spread-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const history = spec.body.components.schemas.RecipeVersionHistory;
    for (const name of ["fullCategories", "savedMinutes"]) {
      assert.ok(history.required.includes(name), name);
      assert.ok(history.properties[name], name);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "fullCategory=past-restore-limited-described-compact&excludeFullCategory=past-restore-limited-described-compact",
      "fullCategory=past-restore-limited-described-compact&state=current",
      "fullCategory=past-restore-limited-described-compact&extendedCategory=past-restore-limited-plain",
      "fullCategory=past-restore-limited-described-compact&excludeExtendedCategory=past-restore-limited-described",
      "fullCategory=past-save-default-plain-spaced&maxNameLength=1",
      "fullCategory=past-save-default-described-compact&minTimeoutMs=1",
      "fullCategory=past-save-limited-described-compact&minRestoredFrom=1",
      "extendedCategory=past-save-default-plain&maxNameLength=1&excludeFullCategory=past-save-default-plain-compact",
      "fullCategory=unknown",
      "savedMinute=30&excludeSavedMinute=30",
      "savedMinute=60",
      "minLengthSpread=14&maxLengthSpread=13",
      "minLengthSpread=14&maxLongestLength=13",
      "minLengthSpread=5&minShortestLength=3&maxTotalLength=10",
      "maxLengthSpread=2&minLongestLength=5&maxShortestLength=2",
      "maxLengthSpread=2&minNameLength=5&maxDescriptionLength=2",
      "maxLengthSpread=0&hasDescription=false",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
