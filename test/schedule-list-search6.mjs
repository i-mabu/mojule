// 📋 スケジュール一覧の検索拡充6のテスト
// 条件変換・画面接続と、API の詳細区分・登録／更新／最終実行／
// 次回時・合計（レシピ ID 含む）／最短項目文字数範囲・並び順・集計を固定する。
// 期限切れの種が実行されないよう、起動後に種を入れて確認する。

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
const source = read("client/src/schedule-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeScheduleListFilterCount,
  emptyScheduleListFilters,
  scheduleListFilterError,
  scheduleListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3325;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search6-data-"));
let child;

function seedSchedule(overrides) {
  return {
    recipeId: "search-recipe",
    intervalMinutes: 60,
    enabled: true,
    ...overrides,
  };
}

before(async () => {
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
      // ⏰ 期限確認を最長にして、種入れ後の実行を避ける。
      MOJULE_SCHEDULE_TICK_MS: "60000",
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
  const saved = await fetch(`${base}/api/recipes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "search-recipe",
      name: "Search recipe",
      description: "検索確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    }),
  });
  assert.equal(saved.status, 201);
  // 🌱 起動直後の期限確認を過ぎてから種を入れ、期限切れ分を実行させない。
  writeFileSync(
    path.join(dataDir, "schedules.json"),
    JSON.stringify([
      seedSchedule({
        id: "alpha-schedule",
        name: "Al",
        message: "hi",
        intervalMinutes: 30,
        nextRunAt: "2099-01-03T03:00:00.000Z",
        lastRunAt: "2025-12-02T02:00:00.000Z",
        lastStatus: "success",
        createdAt: "2025-06-01T01:00:00.000Z",
        updatedAt: "2026-01-05T05:00:00.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "the weekly summary report",
        intervalMinutes: 720,
        nextRunAt: "2099-01-01T07:00:00.000Z",
        createdAt: "2026-01-03T06:00:00.000Z",
        updatedAt: "2026-01-03T06:00:00.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma",
        message: "monthly report",
        intervalMinutes: 10080,
        nextRunAt: "2020-01-01T10:00:00.000Z",
        lastRunAt: "2026-01-04T09:00:00.000Z",
        lastStatus: "failed",
        lastError: "gamma failed",
        createdAt: "2026-01-02T08:00:00.000Z",
        updatedAt: "2026-01-04T09:00:00.000Z",
      }),
      seedSchedule({
        id: "delta-schedule",
        name: "Delta long name",
        message: "the weekly report",
        intervalMinutes: 60,
        enabled: false,
        nextRunAt: "2020-01-01T10:00:00.000Z",
        createdAt: "2024-03-01T11:00:00.000Z",
        updatedAt: "2025-03-01T12:00:00.000Z",
      }),
    ]),
    "utf8",
  );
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
const listPath = "/api/recipes/search-recipe/schedules";
const ids = (body) => body.schedules.map((schedule) => schedule.id);

describe("schedule list search 6", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      detailCategory: "enabled-error-run-edited",
      excludeDetailCategory: "disabled-no-error-no-run-edited",
      createdHour: "8",
      excludeCreatedHour: "1",
      updatedHour: "9",
      excludeUpdatedHour: "6",
      lastRunHour: "9",
      excludeLastRunHour: "2",
      nextHour: "10",
      excludeNextHour: "3",
      minCombinedLength: "58",
      maxCombinedLength: "61",
      minShortestLength: "5",
      maxShortestLength: "13",
      sort: "detail-category",
    });
    for (const [name, value] of [
      ["detailCategory", "enabled-error-run-edited"],
      ["excludeDetailCategory", "disabled-no-error-no-run-edited"],
      ["createdHour", "8"],
      ["excludeCreatedHour", "1"],
      ["updatedHour", "9"],
      ["excludeUpdatedHour", "6"],
      ["lastRunHour", "9"],
      ["excludeLastRunHour", "2"],
      ["nextHour", "10"],
      ["excludeNextHour", "3"],
      ["minCombinedLength", "58"],
      ["maxCombinedLength", "61"],
      ["minShortestLength", "5"],
      ["maxShortestLength", "13"],
      ["sort", "detail-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        detailCategory: "enabled-error-run-edited",
        createdHour: "8",
        nextHour: "10",
        minCombinedLength: "58",
        minShortestLength: "5",
      }),
      5,
    );
    for (const [patch, expected] of [
      [
        {
          detailCategory: "enabled-error-run-edited",
          excludeDetailCategory: "enabled-error-run-edited",
        },
        "detail-category",
      ],
      [
        { detailCategory: "enabled-error-run-edited", enabled: "false" },
        "detail-category",
      ],
      [
        {
          detailCategory: "enabled-no-error-run-edited",
          errorPresence: "with",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "enabled-no-error-no-run-unedited",
          runPresence: "with",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "enabled-no-error-no-run-unedited",
          editedPresence: "with",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "disabled-no-error-no-run-edited",
          lifecycle: "enabled-overdue",
        },
        "detail-category",
      ],
      [
        {
          detailCategory: "enabled-error-run-edited",
          stateCategory: "enabled-no-error-run",
        },
        "detail-category",
      ],
      [
        {
          excludeDetailCategory: "enabled-error-run-edited",
          stateCategory: "enabled-error-run",
          editedPresence: "with",
        },
        "detail-category",
      ],
      [{ createdHour: "8", excludeCreatedHour: "8" }, "hour"],
      [{ runPresence: "without", lastRunHour: "9" }, "hour"],
      [{ runPresence: "without", excludeLastRunHour: "2" }, "hour"],
      [{ minCombinedLength: "61", maxCombinedLength: "58" }, "combinedLength"],
      [{ minNameLength: "10", maxCombinedLength: "5" }, "combinedLength"],
      [
        {
          minCombinedLength: "100",
          maxTotalLength: "50",
          maxRecipeIdLength: "13",
        },
        "combinedLength",
      ],
      [{ minShortestLength: "13", maxShortestLength: "5" }, "shortestLength"],
      [{ minNameLength: "10", maxShortestLength: "5" }, "shortestLength"],
      [
        { minShortestLength: "10", maxLongestLength: "5" },
        "shortestLength",
      ],
    ]) {
      assert.equal(
        scheduleListFilterError({ ...emptyScheduleListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
    }
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの詳細区分で絞り込み",
      "スケジュールの除外詳細区分で絞り込み",
      "スケジュールの登録時で絞り込み",
      "スケジュールの除外登録時で絞り込み",
      "スケジュールの更新時で絞り込み",
      "スケジュールの除外更新時で絞り込み",
      "スケジュールの最終実行時で絞り込み",
      "スケジュールの除外最終実行時で絞り込み",
      "スケジュールの次回時で絞り込み",
      "スケジュールの除外次回時で絞り込み",
      "スケジュールの最小合計（レシピID含む）文字数",
      "スケジュールの最大合計（レシピID含む）文字数",
      "スケジュールの最小最短項目文字数",
      "スケジュールの最大最短項目文字数",
      "有効／エラーなし／最終実行あり／変更記録あり",
      "有効／エラーあり／最終実行なし／変更記録なし",
      "無効／エラーなし／最終実行なし／変更記録あり",
      "詳細区分順",
      "登録時の早い順",
      "最終実行時の遅い順",
      "次回時の早い順",
      "合計（ID含む）の短い順",
      "最短項目の長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細区分とその除外で絞り込む", async () => {
    const edited = await api(
      `${listPath}?detailCategory=enabled-no-error-run-edited`,
    );
    assert.deepEqual(ids(edited.body), ["alpha-schedule"]);
    const unedited = await api(
      `${listPath}?detailCategory=enabled-no-error-no-run-unedited`,
    );
    assert.deepEqual(ids(unedited.body), ["beta-schedule"]);
    const errorRun = await api(
      `${listPath}?detailCategory=enabled-error-run-edited`,
    );
    assert.deepEqual(ids(errorRun.body), ["gamma-schedule"]);
    const excluded = await api(
      `${listPath}?excludeDetailCategory=enabled-no-error-run-edited`,
    );
    assert.deepEqual(ids(excluded.body), [
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("時で絞り込む（記録なしは対象外・除外では残る）", async () => {
    const created = await api(`${listPath}?createdHour=8`);
    assert.deepEqual(ids(created.body), ["gamma-schedule"]);
    const updated = await api(`${listPath}?updatedHour=6`);
    assert.deepEqual(ids(updated.body), ["beta-schedule"]);
    const lastRun = await api(`${listPath}?lastRunHour=9`);
    assert.deepEqual(ids(lastRun.body), ["gamma-schedule"]);
    const notLastRun = await api(`${listPath}?excludeLastRunHour=9`);
    assert.deepEqual(ids(notLastRun.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const next = await api(`${listPath}?nextHour=10`);
    assert.deepEqual(ids(next.body), ["gamma-schedule", "delta-schedule"]);
  });

  it("合計（レシピ ID 含む）・最短項目文字数で絞り込む", async () => {
    const combined = await api(
      `${listPath}?minCombinedLength=58&maxCombinedLength=59`,
    );
    assert.deepEqual(ids(combined.body), [
      "gamma-schedule",
      "delta-schedule",
    ]);
    const shortest = await api(`${listPath}?minShortestLength=10`);
    assert.deepEqual(ids(shortest.body), [
      "beta-schedule",
      "delta-schedule",
    ]);
    const shortestMax = await api(`${listPath}?maxShortestLength=5`);
    assert.deepEqual(ids(shortestMax.body), [
      "alpha-schedule",
      "gamma-schedule",
    ]);
  });

  it("詳細区分・時・文字数順に並べ替え、集計を返す", async () => {
    const detail = await api(`${listPath}?sort=detail-category`);
    assert.deepEqual(ids(detail.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const detailDesc = await api(`${listPath}?sort=detail-category-desc`);
    assert.deepEqual(ids(detailDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const createdHour = await api(`${listPath}?sort=created-hour-asc`);
    assert.deepEqual(ids(createdHour.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const lastRunHourDesc = await api(`${listPath}?sort=last-run-hour-desc`);
    // 🕒 記録なしは向きによらず後ろ。同点は登録の古い順。
    assert.deepEqual(ids(lastRunHourDesc.body), [
      "gamma-schedule",
      "alpha-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const nextHour = await api(`${listPath}?sort=next-hour-desc`);
    assert.deepEqual(ids(nextHour.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const combined = await api(`${listPath}?sort=combined-length-asc`);
    assert.deepEqual(ids(combined.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const shortest = await api(`${listPath}?sort=shortest-length-desc`);
    assert.deepEqual(ids(shortest.body), [
      "delta-schedule",
      "beta-schedule",
      "gamma-schedule",
      "alpha-schedule",
    ]);
    assert.equal(detail.body.detailCategories.length, 16);
    assert.deepEqual(
      detail.body.detailCategories.filter((entry) => entry.count > 0),
      [
        { detailCategory: "enabled-no-error-run-edited", count: 1 },
        { detailCategory: "enabled-no-error-no-run-unedited", count: 1 },
        { detailCategory: "enabled-error-run-edited", count: 1 },
        { detailCategory: "disabled-no-error-no-run-edited", count: 1 },
      ],
    );
    assert.deepEqual(detail.body.createdHours, [
      { hour: 1, count: 1 },
      { hour: 6, count: 1 },
      { hour: 8, count: 1 },
      { hour: 11, count: 1 },
    ]);
    assert.deepEqual(detail.body.updatedHours, [
      { hour: 5, count: 1 },
      { hour: 6, count: 1 },
      { hour: 9, count: 1 },
      { hour: 12, count: 1 },
    ]);
    assert.deepEqual(detail.body.lastRunHours, [
      { hour: 2, count: 1 },
      { hour: 9, count: 1 },
    ]);
    assert.deepEqual(detail.body.nextHours, [
      { hour: 3, count: 1 },
      { hour: 7, count: 1 },
      { hour: 10, count: 2 },
    ]);
    assert.equal(detail.body.totalAll, 4);
    // 📄 OpenAPI にも新しい条件と集計が載る。
    const spec = await api("/api/openapi.json");
    const schedulesPath = spec.body.paths["/api/recipes/{id}/schedules"].get;
    const parameterNames = schedulesPath.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "detailCategory",
      "excludeDetailCategory",
      "createdHour",
      "excludeCreatedHour",
      "updatedHour",
      "excludeUpdatedHour",
      "lastRunHour",
      "excludeLastRunHour",
      "nextHour",
      "excludeNextHour",
      "minCombinedLength",
      "maxCombinedLength",
      "minShortestLength",
      "maxShortestLength",
    ]) {
      assert.ok(parameterNames.includes(name), name);
    }
    const required =
      schedulesPath.responses["200"].content["application/json"].schema
        .required;
    for (const name of [
      "detailCategories",
      "createdHours",
      "updatedHours",
      "lastRunHours",
      "nextHours",
    ]) {
      assert.ok(required.includes(name), name);
    }
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "detailCategory=enabled-error-run-edited&excludeDetailCategory=enabled-error-run-edited",
      "detailCategory=enabled-error-run-edited&enabled=false",
      "detailCategory=enabled-no-error-run-edited&hasError=true",
      "detailCategory=enabled-no-error-no-run-unedited&hasLastRun=true",
      "detailCategory=enabled-no-error-no-run-unedited&edited=true",
      "detailCategory=disabled-no-error-no-run-edited&lifecycle=enabled-overdue",
      "detailCategory=enabled-error-run-edited&stateCategory=enabled-no-error-run",
      "excludeDetailCategory=enabled-error-run-edited&stateCategory=enabled-error-run&edited=true",
      "createdHour=8&excludeCreatedHour=8",
      "hasLastRun=false&lastRunHour=9",
      "hasLastRun=false&excludeLastRunHour=2",
      "minCombinedLength=61&maxCombinedLength=58",
      "minNameLength=10&maxCombinedLength=5",
      "minCombinedLength=100&maxTotalLength=50&maxRecipeIdLength=13",
      "minShortestLength=13&maxShortestLength=5",
      "minNameLength=10&maxShortestLength=5",
      "minShortestLength=10&maxLongestLength=5",
      "detailCategory=paused",
      "createdHour=24",
      "sort=detail-category-asc",
      "unknownFilter=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
