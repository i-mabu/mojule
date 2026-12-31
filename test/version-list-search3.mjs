// 🕘 レシピのバージョン履歴検索拡充3のテスト
// 複合区分・保存月・復元元・設定ノード数・最長タグ文字数の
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
const PORT = 3298;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search3-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search3-recipe",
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
        undefined,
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
        undefined,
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
const listPath = "/api/recipes/search3-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 3", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      lifecycle: "past-save",
      excludeLifecycle: "current-restore",
      savedMonth: "1",
      excludeSavedMonth: "6",
      minRestoredFrom: "1",
      maxRestoredFrom: "2",
      minConfigNodes: "1",
      maxConfigNodes: "3",
      minTagLength: "1",
      maxTagLength: "7",
      sort: "lifecycle",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      lifecycle: "past-save",
      excludeLifecycle: "current-restore",
      savedMonth: "1",
      excludeSavedMonth: "6",
      minRestoredFrom: "1",
      maxRestoredFrom: "2",
      minConfigNodes: "1",
      maxConfigNodes: "3",
      minTagLength: "1",
      maxTagLength: "7",
      sort: "lifecycle",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 8);
    for (const [patch, expected] of [
      [{ lifecycle: "past-save", excludeLifecycle: "past-save" }, "lifecycle"],
      [{ lifecycle: "past-save", state: "current" }, "lifecycle"],
      [{ lifecycle: "past-save", excludeSource: "save" }, "lifecycle"],
      [{ savedMonth: "1", excludeSavedMonth: "1" }, "month"],
      [{ minRestoredFrom: "2", maxRestoredFrom: "1" }, "restoredFrom"],
      [{ source: "save", minRestoredFrom: "1" }, "restoredFrom"],
      [{ lifecycle: "past-save", maxRestoredFrom: "2" }, "restoredFrom"],
      [{ minConfigNodes: "3", maxConfigNodes: "1" }, "configNodes"],
      [{ minTagLength: "7", maxTagLength: "1" }, "tagLength"],
      [{ hasTags: "false", minTagLength: "1" }, "tagLength"],
      [{ hasTags: "true", maxTagLength: "0" }, "tagLength"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の複合区分で絞り込み",
      "バージョン履歴の除外複合区分で絞り込み",
      "バージョン履歴の保存月で絞り込み",
      "バージョン履歴の除外保存月で絞り込み",
      "バージョン履歴の最小復元元",
      "バージョン履歴の最大復元元",
      "バージョン履歴の最小設定ノード数",
      "バージョン履歴の最大設定ノード数",
      "バージョン履歴の最小最長タグ文字数",
      "バージョン履歴の最大最長タグ文字数",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複合区分・保存月・範囲で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.deepEqual(all.body.lifecycles, [
      { lifecycle: "current-save", count: 0 },
      { lifecycle: "current-restore", count: 1 },
      { lifecycle: "past-save", count: 2 },
      { lifecycle: "past-restore", count: 1 },
    ]);
    assert.deepEqual(all.body.months, [
      { month: 1, count: 2 },
      { month: 2, count: 1 },
      { month: 6, count: 1 },
    ]);
    const cases = [
      ["lifecycle=past-save", [2, 1]],
      ["lifecycle=current-restore", [4]],
      ["excludeLifecycle=past-save", [4, 3]],
      ["savedMonth=1", [4, 2]],
      ["excludeSavedMonth=1", [3, 1]],
      ["minRestoredFrom=2", [4]],
      ["maxRestoredFrom=1", [3]],
      ["minConfigNodes=2", [4, 3]],
      ["maxConfigNodes=1", [2, 1]],
      ["minTagLength=3", [3, 2]],
      ["maxTagLength=1", [4, 1]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(result.body.lifecycles, all.body.lifecycles, query);
      assert.deepEqual(result.body.months, all.body.months, query);
    }
  });

  it("複合区分・保存月・復元元・設定ノード・最長タグ順に並べる", async () => {
    const cases = [
      ["lifecycle", [4, 2, 1, 3]],
      ["lifecycle-desc", [3, 2, 1, 4]],
      ["saved-month-asc", [4, 2, 3, 1]],
      ["saved-month-desc", [1, 3, 4, 2]],
      ["restored-from-asc", [3, 4, 2, 1]],
      ["restored-from-desc", [4, 3, 2, 1]],
      ["config-nodes-asc", [1, 2, 3, 4]],
      ["config-nodes-desc", [4, 3, 2, 1]],
      ["tag-length-asc", [1, 4, 3, 2]],
      ["tag-length-desc", [2, 3, 4, 1]],
    ];
    for (const [sort, expected] of cases) {
      const result = await api(`${listPath}?sort=${sort}`);
      assert.equal(result.status, 200, sort);
      assert.deepEqual(versionsOf(result.body), expected, sort);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "lifecycle=past-save&excludeLifecycle=past-save",
      "lifecycle=past-save&state=current",
      "lifecycle=past-save&excludeSource=save",
      "lifecycle=unknown",
      "savedMonth=1&excludeSavedMonth=1",
      "savedMonth=13",
      "minRestoredFrom=2&maxRestoredFrom=1",
      "source=save&minRestoredFrom=1",
      "lifecycle=past-save&maxRestoredFrom=2",
      "minConfigNodes=3&maxConfigNodes=1",
      "minTagLength=7&maxTagLength=1",
      "hasTags=false&minTagLength=1",
      "hasTags=true&maxTagLength=0",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
