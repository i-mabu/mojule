// 🕘 レシピのバージョン履歴検索拡充8のテスト
// 完全区分・保存秒・中央値項目・名前／説明の単語数の範囲、並び順と集計を固定する。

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
const PORT = 3348;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-versions-search8-"));
let child;

function seedRecipe(name, description, nodes, timeoutMs, tags = []) {
  return {
    id: "search8-recipe",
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
      "2025-06-01T05:10:11.000Z",
      seedRecipe("A", "", [{ id: "in", moduleId: "input.message" }]),
    ),
    seedVersion(
      2,
      "2026-01-02T13:20:22.000Z",
      seedRecipe(
        "Beta News",
        "news today",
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
      "2026-02-03T09:30:33.000Z",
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
      "2027-01-04T21:40:44.000Z",
      seedRecipe(
        "Delta Force",
        "x y z",
        [
          { id: "in", moduleId: "input.message", config: { prompt: "zz" } },
          { id: "ai", moduleId: "ai.respond", config: { tone: "warm" } },
          { id: "out", moduleId: "output.markdown", config: { title: "secret-config-value" } },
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
        createdAt: "2025-06-01T05:10:11.000Z",
        updatedAt: "2027-01-04T21:40:44.000Z",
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
const listPath = "/api/recipes/search8-recipe/versions";
const versionsOf = (body) => body.versions.map((entry) => entry.version);

describe("version list search 8", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const filters = {
      ...emptyVersionListFilters,
      completeCategory: "past-restore-limited-described-compact-tagged",
      excludeCompleteCategory:
        "current-restore-default-described-spaced-tagged",
      savedSecond: "33",
      excludeSavedSecond: "11",
      minMedianLength: "4",
      maxMedianLength: "9",
      minNameWords: "1",
      maxNameWords: "2",
      minDescriptionWords: "1",
      maxDescriptionWords: "2",
      sort: "complete-category",
    };
    const params = versionListParams(filters);
    for (const [key, value] of Object.entries({
      completeCategory: "past-restore-limited-described-compact-tagged",
      excludeCompleteCategory:
        "current-restore-default-described-spaced-tagged",
      savedSecond: "33",
      excludeSavedSecond: "11",
      minMedianLength: "4",
      maxMedianLength: "9",
      minNameWords: "1",
      maxNameWords: "2",
      minDescriptionWords: "1",
      maxDescriptionWords: "2",
      sort: "complete-category",
    }))
      assert.equal(params.get(key), value, key);
    assert.equal(activeVersionListFilterCount(filters), 8);
    for (const [patch, expected] of [
      [
        {
          completeCategory: "past-restore-limited-described-compact-tagged",
          excludeCompleteCategory:
            "past-restore-limited-described-compact-tagged",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-restore-limited-described-compact-tagged",
          state: "current",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-restore-limited-described-compact-tagged",
          fullCategory: "past-restore-limited-described-spaced",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-restore-limited-described-compact-tagged",
          hasTags: "false",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-save-default-plain-compact-untagged",
          minTags: "1",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-save-default-plain-spaced-untagged",
          maxNameWords: "1",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-save-default-described-compact-tagged",
          minTimeoutSeconds: "1",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory: "past-save-limited-described-compact-tagged",
          minRestoredFrom: "1",
        },
        "completeCategory",
      ],
      [
        {
          fullCategory: "past-save-default-plain-compact",
          hasTags: "false",
          excludeCompleteCategory:
            "past-save-default-plain-compact-untagged",
        },
        "completeCategory",
      ],
      [{ savedSecond: "33", excludeSavedSecond: "33" }, "savedSecond"],
      [{ minMedianLength: "10", maxMedianLength: "9" }, "medianLength"],
      [{ minMedianLength: "10", maxLongestLength: "9" }, "medianLength"],
      [{ maxMedianLength: "3", minShortestLength: "4" }, "medianLength"],
      [{ minNameWords: "3", maxNameWords: "2" }, "nameWords"],
      [{ minNameWords: "2", maxNameLength: "2" }, "nameWords"],
      [
        {
          minNameWords: "2",
          fullCategory: "past-save-default-plain-compact",
        },
        "nameWords",
      ],
      [
        { minDescriptionWords: "3", maxDescriptionWords: "2" },
        "descriptionWords",
      ],
      [{ minDescriptionWords: "1", hasDescription: "false" }, "descriptionWords"],
      [{ maxDescriptionWords: "0", hasDescription: "true" }, "descriptionWords"],
    ])
      assert.equal(
        versionListFilterError({ ...emptyVersionListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "バージョン履歴の完全区分で絞り込み",
      "バージョン履歴の除外完全区分で絞り込み",
      "バージョン履歴の保存秒で絞り込み",
      "バージョン履歴の除外保存秒で絞り込み",
      "バージョン履歴の中央値項目文字数の下限",
      "バージョン履歴の中央値項目文字数の上限",
      "バージョン履歴の名前の単語数の下限",
      "バージョン履歴の名前の単語数の上限",
      "バージョン履歴の説明の単語数の下限",
      "バージョン履歴の説明の単語数の上限",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("完全区分・保存秒・中央値・単語数で絞り込み集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.body.completeCategories.length, 96);
    assert.deepEqual(
      all.body.completeCategories.filter((entry) => entry.count > 0),
      [
        {
          completeCategory:
            "current-restore-default-described-spaced-tagged",
          count: 1,
        },
        {
          completeCategory: "past-save-default-plain-compact-untagged",
          count: 1,
        },
        {
          completeCategory:
            "past-save-unlimited-described-spaced-tagged",
          count: 1,
        },
        {
          completeCategory:
            "past-restore-limited-described-compact-tagged",
          count: 1,
        },
      ],
    );
    assert.deepEqual(all.body.savedSeconds, [
      { second: 11, count: 1 },
      { second: 22, count: 1 },
      { second: 33, count: 1 },
      { second: 44, count: 1 },
    ]);
    // 🔐 集計には設定文字列などの値そのものを含めない。
    const aggregates = JSON.stringify({
      completeCategories: all.body.completeCategories,
      savedSeconds: all.body.savedSeconds,
      fullCategories: all.body.fullCategories,
      savedMinutes: all.body.savedMinutes,
    });
    assert.ok(!aggregates.includes("secret-config-value"));
    const cases = [
      ["completeCategory=past-save-default-plain-compact-untagged", [1]],
      [
        "completeCategory=current-restore-default-described-spaced-tagged",
        [4],
      ],
      [
        "excludeCompleteCategory=past-save-default-plain-compact-untagged",
        [4, 3, 2],
      ],
      ["savedSecond=33", [3]],
      ["excludeSavedSecond=33", [4, 2, 1]],
      ["minMedianLength=9", [4, 2]],
      ["maxMedianLength=4", [3, 1]],
      ["minMedianLength=4&maxMedianLength=9", [3, 2]],
      ["minNameWords=2", [4, 2]],
      ["maxNameWords=1", [3, 1]],
      ["minDescriptionWords=2", [4, 2]],
      ["maxDescriptionWords=1", [3, 1]],
      ["minDescriptionWords=1&maxDescriptionWords=2", [3, 2]],
    ];
    for (const [query, expected] of cases) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 200, query);
      assert.deepEqual(versionsOf(result.body), expected, query);
      assert.equal(result.body.totalAll, 4, query);
      assert.deepEqual(
        result.body.completeCategories,
        all.body.completeCategories,
        query,
      );
      assert.deepEqual(result.body.savedSeconds, all.body.savedSeconds, query);
    }
  });

  it("完全区分・保存秒・中央値・単語数順に並べる", async () => {
    const cases = [
      ["complete-category", [4, 1, 2, 3]],
      ["complete-category-desc", [3, 2, 1, 4]],
      ["saved-second-asc", [1, 2, 3, 4]],
      ["saved-second-desc", [4, 3, 2, 1]],
      ["median-length-asc", [1, 3, 2, 4]],
      ["median-length-desc", [4, 2, 3, 1]],
      ["name-words-asc", [3, 1, 4, 2]],
      ["name-words-desc", [4, 2, 3, 1]],
      ["description-words-asc", [1, 3, 2, 4]],
      ["description-words-desc", [4, 2, 3, 1]],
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
      "completeCategory",
      "excludeCompleteCategory",
      "savedSecond",
      "excludeSavedSecond",
      "minMedianLength",
      "maxMedianLength",
      "minNameWords",
      "maxNameWords",
      "minDescriptionWords",
      "maxDescriptionWords",
    ])
      assert.ok(names.includes(name), name);
    const complete = operation.parameters.find(
      (parameter) => parameter.name === "completeCategory",
    );
    assert.equal(complete.schema.enum.length, 96);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "complete-category",
      "complete-category-desc",
      "saved-second-asc",
      "saved-second-desc",
      "median-length-asc",
      "median-length-desc",
      "name-words-asc",
      "name-words-desc",
      "description-words-asc",
      "description-words-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const history = spec.body.components.schemas.RecipeVersionHistory;
    for (const name of ["completeCategories", "savedSeconds"]) {
      assert.ok(history.required.includes(name), name);
      assert.ok(history.properties[name], name);
    }
  });

  it("矛盾する条件・未知パラメータは 400 になる", async () => {
    for (const query of [
      "completeCategory=past-restore-limited-described-compact-tagged&excludeCompleteCategory=past-restore-limited-described-compact-tagged",
      "completeCategory=past-restore-limited-described-compact-tagged&state=current",
      "completeCategory=past-restore-limited-described-compact-tagged&fullCategory=past-restore-limited-described-spaced",
      "completeCategory=past-restore-limited-described-compact-tagged&hasTags=false",
      "completeCategory=past-save-default-plain-compact-untagged&minTags=1",
      "completeCategory=past-save-default-plain-spaced-untagged&maxNameWords=1",
      "completeCategory=past-save-default-described-compact-tagged&minTimeoutMs=1",
      "completeCategory=past-save-limited-described-compact-tagged&minRestoredFrom=1",
      "fullCategory=past-save-default-plain-compact&hasTags=false&excludeCompleteCategory=past-save-default-plain-compact-untagged",
      "completeCategory=unknown",
      "savedSecond=33&excludeSavedSecond=33",
      "savedSecond=60",
      "minMedianLength=10&maxMedianLength=9",
      "minMedianLength=10&maxLongestLength=9",
      "maxMedianLength=3&minShortestLength=4",
      "minNameWords=3&maxNameWords=2",
      "minNameWords=2&maxNameLength=2",
      "minNameWords=2&fullCategory=past-save-default-plain-compact",
      "minDescriptionWords=3&maxDescriptionWords=2",
      "minDescriptionWords=1&hasDescription=false",
      "maxDescriptionWords=0&hasDescription=true",
      "sort=unknown",
      "unknown=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
      assert.equal(result.body.error.code, "INVALID_QUERY", query);
    }
  });
});
