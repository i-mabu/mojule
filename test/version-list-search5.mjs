// 🕘 レシピのバージョン履歴検索拡充5のテスト
// 詳細状態区分・保存曜日／日・合計／最長項目文字数の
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
const PORT = 3300;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search5-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search5-recipe",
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
const listPath = "/api/recipes/search5-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 5", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      detailCategory: "past-restore-limited",
      excludeDetailCategory: "current-restore-default",
      savedWeekday: "2",
      excludeSavedWeekday: "0",
      savedDay: "3",
      excludeSavedDay: "1",
      minTotalLength: "40",
      maxTotalLength: "61",
      minLongestLength: "13",
      maxLongestLength: "15",
      sort: "detail-category",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      detailCategory: "past-restore-limited",
      excludeDetailCategory: "current-restore-default",
      savedWeekday: "2",
      excludeSavedWeekday: "0",
      savedDay: "3",
      excludeSavedDay: "1",
      minTotalLength: "40",
      maxTotalLength: "61",
      minLongestLength: "13",
      maxLongestLength: "15",
      sort: "detail-category",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 9);
    for (const [patch, expected] of [
      [
        {
          detailCategory: "past-restore-limited",
          excludeDetailCategory: "past-restore-limited",
        },
        "detailCategory",
      ],
      [{ detailCategory: "past-restore-limited", state: "current" }, "detailCategory"],
      [{ detailCategory: "past-restore-limited", source: "save" }, "detailCategory"],
      [{ detailCategory: "past-restore-limited", timeout: "default" }, "detailCategory"],
      [
        { detailCategory: "past-restore-limited", lifecycle: "past-save" },
        "detailCategory",
      ],
      [
        { detailCategory: "past-restore-limited", category: "past-default" },
        "detailCategory",
      ],
      [
        { detailCategory: "past-save-default", minTimeoutSeconds: "1" },
        "detailCategory",
      ],
      [
        { detailCategory: "past-save-unlimited", minTimeoutSeconds: "1" },
        "detailCategory",
      ],
      [
        { detailCategory: "past-save-limited", minRestoredFrom: "1" },
        "detailCategory",
      ],
      [{ savedWeekday: "2", excludeSavedWeekday: "2" }, "savedWeekday"],
      [{ savedDay: "3", excludeSavedDay: "3" }, "savedDay"],
      [{ savedDay: "31", savedMonth: "2" }, "savedDay"],
      [{ savedDay: "29", savedYearMonth: "2026-02" }, "savedDay"],
      [{ minTotalLength: "61", maxTotalLength: "40" }, "totalLength"],
      [{ minNameLength: "10", maxTotalLength: "9" }, "totalLength"],
      [{ minLongestLength: "15", maxLongestLength: "13" }, "longestLength"],
      [{ minNameLength: "10", maxLongestLength: "9" }, "longestLength"],
      [{ minLongestLength: "15", maxTotalLength: "14" }, "longestLength"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
      );
    // 🗓️ 年が不明な2月29日はうるう年を許容する。
    assert.equal(
      versionListFilterError({
        ...emptyVersionListFilters,
        savedDay: "29",
        savedMonth: "2",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の詳細状態区分で絞り込み",
      "バージョン履歴の除外詳細状態区分で絞り込み",
      "バージョン履歴の保存曜日で絞り込み",
      "バージョン履歴の除外保存曜日で絞り込み",
      "バージョン履歴の保存日で絞り込み",
      "バージョン履歴の除外保存日で絞り込み",
      "バージョン履歴の最小合計文字数",
      "バージョン履歴の最大合計文字数",
      "バージョン履歴の最小最長項目文字数",
      "バージョン履歴の最大最長項目文字数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細状態区分・保存曜日／日・文字数範囲で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.body.detailCategories.length, 12);
    assert.deepEqual(
      all.body.detailCategories.filter((entry) => entry.count > 0),
      [
        { detailCategory: "current-restore-default", count: 1 },
        { detailCategory: "past-save-default", count: 1 },
        { detailCategory: "past-save-unlimited", count: 1 },
        { detailCategory: "past-restore-limited", count: 1 },
      ],
    );
    assert.deepEqual(all.body.savedWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 1, count: 1 },
      { weekday: 2, count: 1 },
      { weekday: 5, count: 1 },
    ]);
    assert.deepEqual(all.body.savedDays, [
      { day: 1, count: 1 },
      { day: 2, count: 1 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
    ]);
    const cases = [
      ["detailCategory=past-restore-limited", [3]],
      ["detailCategory=current-restore-default", [4]],
      ["excludeDetailCategory=past-save-default", [4, 3, 2]],
      ["savedWeekday=0", [1]],
      ["excludeSavedWeekday=0", [4, 3, 2]],
      ["savedDay=3", [3]],
      ["excludeSavedDay=3", [4, 2, 1]],
      ["minTotalLength=51", [4, 2]],
      ["maxTotalLength=40", [3, 1]],
      ["minLongestLength=15", [4, 2]],
      ["maxLongestLength=13", [3, 1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.detailCategories, all.body.detailCategories, query);
      assert.deepEqual(result.body.savedWeekdays, all.body.savedWeekdays, query);
      assert.deepEqual(result.body.savedDays, all.body.savedDays, query);
    }
  });

  it("詳細状態区分・保存曜日／日・文字数順に並べる", async () => {
    const cases = [
      ["detail-category", [4, 1, 2, 3]],
      ["detail-category-desc", [3, 2, 1, 4]],
      ["saved-weekday-asc", [1, 4, 3, 2]],
      ["saved-weekday-desc", [2, 3, 4, 1]],
      ["saved-day-asc", [1, 2, 3, 4]],
      ["saved-day-desc", [4, 3, 2, 1]],
      ["total-length-asc", [1, 3, 4, 2]],
      ["total-length-desc", [2, 4, 3, 1]],
      ["longest-length-asc", [3, 1, 4, 2]],
      ["longest-length-desc", [4, 2, 3, 1]],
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
      "detailCategory",
      "excludeDetailCategory",
      "savedWeekday",
      "excludeSavedWeekday",
      "savedDay",
      "excludeSavedDay",
      "minTotalLength",
      "maxTotalLength",
      "minLongestLength",
      "maxLongestLength",
    ])
      assert.ok(names.includes(name), name);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "detail-category",
      "detail-category-desc",
      "saved-weekday-asc",
      "saved-weekday-desc",
      "saved-day-asc",
      "saved-day-desc",
      "total-length-asc",
      "total-length-desc",
      "longest-length-asc",
      "longest-length-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const history = spec.body.components.schemas.RecipeVersionHistory;
    for (const name of ["detailCategories", "savedWeekdays", "savedDays"]) {
      assert.ok(history.required.includes(name), name);
      assert.ok(history.properties[name], name);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "detailCategory=past-restore-limited&excludeDetailCategory=past-restore-limited",
      "detailCategory=past-restore-limited&state=current",
      "detailCategory=past-restore-limited&source=save",
      "detailCategory=past-restore-limited&timeout=default",
      "detailCategory=past-restore-limited&lifecycle=past-save",
      "detailCategory=past-restore-limited&category=past-default",
      "detailCategory=past-save-default&minTimeoutMs=1",
      "detailCategory=past-save-unlimited&minTimeoutMs=1",
      "detailCategory=past-save-limited&minRestoredFrom=1",
      "detailCategory=unknown",
      "savedWeekday=2&excludeSavedWeekday=2",
      "savedWeekday=7",
      "savedDay=3&excludeSavedDay=3",
      "savedDay=31&savedMonth=2",
      "savedDay=29&savedYearMonth=2026-02",
      "minTotalLength=61&maxTotalLength=40",
      "minNameLength=10&maxTotalLength=9",
      "minLongestLength=15&maxLongestLength=13",
      "minNameLength=10&maxLongestLength=9",
      "minLongestLength=15&maxTotalLength=14",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
    const leap = await api(`${listPath}?savedDay=29&savedMonth=2`);
    assert.equal(leap.status, 200);
  });
});
