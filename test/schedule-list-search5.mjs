// 📋 スケジュール一覧の検索拡充5のテスト
// 条件変換・画面接続と、API の詳細状態区分・登録／更新／最終実行／
// 次回曜日・日・合計／最長項目／レシピ ID 文字数範囲・並び順・集計を固定する。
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
const PORT = 3316;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search5-data-"));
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
        nextRunAt: "2099-01-03T00:00:00.000Z",
        lastRunAt: "2025-12-02T00:00:00.000Z",
        lastStatus: "success",
        createdAt: "2025-06-01T00:00:00.000Z",
        updatedAt: "2026-01-05T00:00:00.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "the weekly summary report",
        intervalMinutes: 720,
        nextRunAt: "2099-01-01T00:00:00.000Z",
        createdAt: "2026-01-03T00:00:00.000Z",
        updatedAt: "2026-01-03T00:00:00.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma",
        message: "monthly report",
        intervalMinutes: 10080,
        nextRunAt: "2020-01-01T00:00:00.000Z",
        lastRunAt: "2026-01-04T00:00:00.000Z",
        lastStatus: "failed",
        lastError: "gamma failed",
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-04T00:00:00.000Z",
      }),
      seedSchedule({
        id: "delta-schedule",
        name: "Delta long name",
        message: "the weekly report",
        intervalMinutes: 60,
        enabled: false,
        nextRunAt: "2020-01-01T00:00:00.000Z",
        createdAt: "2024-03-01T00:00:00.000Z",
        updatedAt: "2025-03-01T00:00:00.000Z",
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

describe("schedule list search 5", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      stateCategory: "enabled-error-run",
      excludeStateCategory: "disabled-no-error-no-run",
      createdWeekday: "5",
      excludeCreatedWeekday: "0",
      updatedWeekday: "0",
      excludeUpdatedWeekday: "6",
      lastRunWeekday: "0",
      excludeLastRunWeekday: "2",
      nextWeekday: "3",
      excludeNextWeekday: "6",
      createdDay: "1",
      excludeCreatedDay: "3",
      updatedDay: "4",
      excludeUpdatedDay: "1",
      lastRunDay: "4",
      excludeLastRunDay: "2",
      nextDay: "1",
      excludeNextDay: "3",
      minTotalLength: "40",
      maxTotalLength: "50",
      minLongestLength: "14",
      maxLongestLength: "25",
      minRecipeIdLength: "13",
      maxRecipeIdLength: "13",
      sort: "state-category",
    });
    for (const [name, value] of [
      ["stateCategory", "enabled-error-run"],
      ["excludeStateCategory", "disabled-no-error-no-run"],
      ["createdWeekday", "5"],
      ["excludeCreatedWeekday", "0"],
      ["updatedWeekday", "0"],
      ["excludeUpdatedWeekday", "6"],
      ["lastRunWeekday", "0"],
      ["excludeLastRunWeekday", "2"],
      ["nextWeekday", "3"],
      ["excludeNextWeekday", "6"],
      ["createdDay", "1"],
      ["excludeCreatedDay", "3"],
      ["updatedDay", "4"],
      ["excludeUpdatedDay", "1"],
      ["lastRunDay", "4"],
      ["excludeLastRunDay", "2"],
      ["nextDay", "1"],
      ["excludeNextDay", "3"],
      ["minTotalLength", "40"],
      ["maxTotalLength", "50"],
      ["minLongestLength", "14"],
      ["maxLongestLength", "25"],
      ["minRecipeIdLength", "13"],
      ["maxRecipeIdLength", "13"],
      ["sort", "state-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        stateCategory: "enabled-error-run",
        createdWeekday: "5",
        updatedDay: "4",
        minTotalLength: "40",
        minLongestLength: "14",
        minRecipeIdLength: "13",
      }),
      6,
    );
    for (const [patch, expected] of [
      [
        {
          stateCategory: "enabled-error-run",
          excludeStateCategory: "enabled-error-run",
        },
        "state-category",
      ],
      [{ stateCategory: "enabled-error-run", enabled: "false" }, "state-category"],
      [
        { stateCategory: "enabled-no-error-run", errorPresence: "with" },
        "state-category",
      ],
      [
        { stateCategory: "enabled-no-error-no-run", runPresence: "with" },
        "state-category",
      ],
      [
        { stateCategory: "disabled-no-error-no-run", lifecycle: "enabled-overdue" },
        "state-category",
      ],
      [
        { stateCategory: "disabled-no-error-no-run", dueState: "upcoming" },
        "state-category",
      ],
      [
        { stateCategory: "enabled-error-run", category: "enabled-no-error" },
        "state-category",
      ],
      [
        { stateCategory: "enabled-no-error-no-run", lastStatus: "success" },
        "state-category",
      ],
      [
        { stateCategory: "enabled-no-error-run", lastStatus: "none" },
        "state-category",
      ],
      [
        {
          excludeStateCategory: "enabled-error-run",
          enabled: "true",
          errorPresence: "with",
          runPresence: "with",
        },
        "state-category",
      ],
      [{ createdWeekday: "5", excludeCreatedWeekday: "5" }, "weekday"],
      [{ runPresence: "without", lastRunWeekday: "0" }, "weekday"],
      [{ createdDay: "1", excludeCreatedDay: "1" }, "day"],
      [{ createdMonth: "2026-02", createdDay: "30" }, "day"],
      [{ runPresence: "without", excludeLastRunDay: "2" }, "day"],
      [{ minTotalLength: "50", maxTotalLength: "40" }, "totalLength"],
      [{ minNameLength: "10", maxTotalLength: "5" }, "totalLength"],
      [{ minLongestLength: "30", maxLongestLength: "20" }, "longestLength"],
      [{ minMessageLength: "20", maxLongestLength: "10" }, "longestLength"],
      [{ minRecipeIdLength: "14", maxRecipeIdLength: "13" }, "recipeIdLength"],
    ]) {
      assert.equal(
        scheduleListFilterError({ ...emptyScheduleListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
    }
    // 🗓️ 2月29日はうるう年を許容する。
    assert.equal(
      scheduleListFilterError({
        ...emptyScheduleListFilters,
        createdMonth: "2026-02",
        createdDay: "29",
      }),
      null,
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの詳細状態区分で絞り込み",
      "スケジュールの除外詳細状態区分で絞り込み",
      "スケジュールの登録曜日で絞り込み",
      "スケジュールの除外登録曜日で絞り込み",
      "スケジュールの更新曜日で絞り込み",
      "スケジュールの除外更新曜日で絞り込み",
      "スケジュールの最終実行曜日で絞り込み",
      "スケジュールの除外最終実行曜日で絞り込み",
      "スケジュールの次回曜日で絞り込み",
      "スケジュールの除外次回曜日で絞り込み",
      "スケジュールの登録日で絞り込み",
      "スケジュールの除外登録日で絞り込み",
      "スケジュールの更新日で絞り込み",
      "スケジュールの除外更新日で絞り込み",
      "スケジュールの最終実行日で絞り込み",
      "スケジュールの除外最終実行日で絞り込み",
      "スケジュールの次回日で絞り込み",
      "スケジュールの除外次回日で絞り込み",
      "スケジュールの最小合計文字数",
      "スケジュールの最大合計文字数",
      "スケジュールの最小最長項目文字数",
      "スケジュールの最大最長項目文字数",
      "スケジュールの最小レシピID文字数",
      "スケジュールの最大レシピID文字数",
      "有効／エラーなし／最終実行あり",
      "有効／エラーあり／最終実行なし",
      "無効／エラーなし／最終実行なし",
      "詳細状態区分順",
      "登録曜日の早い順",
      "最終実行曜日の遅い順",
      "次回日の早い順",
      "合計の短い順",
      "最長項目の長い順",
      "レシピIDの短い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細状態区分とその除外で絞り込む", async () => {
    const run = await api(`${listPath}?stateCategory=enabled-no-error-run`);
    assert.deepEqual(ids(run.body), ["alpha-schedule"]);
    const errorRun = await api(`${listPath}?stateCategory=enabled-error-run`);
    assert.deepEqual(ids(errorRun.body), ["gamma-schedule"]);
    const disabled = await api(
      `${listPath}?stateCategory=disabled-no-error-no-run`,
    );
    assert.deepEqual(ids(disabled.body), ["delta-schedule"]);
    const excluded = await api(
      `${listPath}?excludeStateCategory=enabled-no-error-run`,
    );
    assert.deepEqual(ids(excluded.body), [
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("曜日・日で絞り込む（記録なしは対象外・除外では残る）", async () => {
    const createdWeekday = await api(`${listPath}?createdWeekday=5`);
    assert.deepEqual(ids(createdWeekday.body), [
      "gamma-schedule",
      "delta-schedule",
    ]);
    const updatedWeekday = await api(`${listPath}?updatedWeekday=6`);
    assert.deepEqual(ids(updatedWeekday.body), [
      "beta-schedule",
      "delta-schedule",
    ]);
    const lastRunWeekday = await api(`${listPath}?lastRunWeekday=0`);
    assert.deepEqual(ids(lastRunWeekday.body), ["gamma-schedule"]);
    const notLastRunWeekday = await api(`${listPath}?excludeLastRunWeekday=0`);
    assert.deepEqual(ids(notLastRunWeekday.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const nextWeekday = await api(`${listPath}?nextWeekday=3`);
    assert.deepEqual(ids(nextWeekday.body), [
      "gamma-schedule",
      "delta-schedule",
    ]);
    const createdDay = await api(`${listPath}?createdDay=1`);
    assert.deepEqual(ids(createdDay.body), [
      "alpha-schedule",
      "delta-schedule",
    ]);
    const updatedDay = await api(`${listPath}?updatedDay=4`);
    assert.deepEqual(ids(updatedDay.body), ["gamma-schedule"]);
    const lastRunDay = await api(`${listPath}?lastRunDay=2`);
    assert.deepEqual(ids(lastRunDay.body), ["alpha-schedule"]);
    const notLastRunDay = await api(`${listPath}?excludeLastRunDay=2`);
    assert.deepEqual(ids(notLastRunDay.body), [
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const nextDay = await api(`${listPath}?nextDay=1`);
    assert.deepEqual(ids(nextDay.body), [
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("合計・最長項目・レシピ ID 文字数で絞り込む", async () => {
    const total = await api(`${listPath}?minTotalLength=45&maxTotalLength=46`);
    assert.deepEqual(ids(total.body), ["gamma-schedule", "delta-schedule"]);
    const longest = await api(`${listPath}?minLongestLength=17`);
    assert.deepEqual(ids(longest.body), ["beta-schedule", "delta-schedule"]);
    const recipeId = await api(
      `${listPath}?minRecipeIdLength=13&maxRecipeIdLength=13`,
    );
    assert.equal(recipeId.body.total, 4);
    const none = await api(`${listPath}?minRecipeIdLength=14`);
    assert.equal(none.body.total, 0);
  });

  it("詳細状態区分・曜日・日・文字数順に並べ替え、集計を返す", async () => {
    const stateCategory = await api(`${listPath}?sort=state-category`);
    assert.deepEqual(ids(stateCategory.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const stateCategoryDesc = await api(
      `${listPath}?sort=state-category-desc`,
    );
    assert.deepEqual(ids(stateCategoryDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const createdWeekday = await api(`${listPath}?sort=created-weekday-asc`);
    assert.deepEqual(ids(createdWeekday.body), [
      "alpha-schedule",
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
    ]);
    const lastRunWeekdayDesc = await api(
      `${listPath}?sort=last-run-weekday-desc`,
    );
    // 🕒 記録なしは向きによらず後ろ。同点は登録の古い順。
    assert.deepEqual(ids(lastRunWeekdayDesc.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const nextDay = await api(`${listPath}?sort=next-day-desc`);
    assert.deepEqual(ids(nextDay.body), [
      "alpha-schedule",
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
    ]);
    const total = await api(`${listPath}?sort=total-length-asc`);
    assert.deepEqual(ids(total.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const longest = await api(`${listPath}?sort=longest-length-desc`);
    assert.deepEqual(ids(longest.body), [
      "beta-schedule",
      "delta-schedule",
      "alpha-schedule",
      "gamma-schedule",
    ]);
    assert.deepEqual(stateCategory.body.stateCategories, [
      { stateCategory: "enabled-no-error-run", count: 1 },
      { stateCategory: "enabled-no-error-no-run", count: 1 },
      { stateCategory: "enabled-error-run", count: 1 },
      { stateCategory: "enabled-error-no-run", count: 0 },
      { stateCategory: "disabled-no-error-run", count: 0 },
      { stateCategory: "disabled-no-error-no-run", count: 1 },
      { stateCategory: "disabled-error-run", count: 0 },
      { stateCategory: "disabled-error-no-run", count: 0 },
    ]);
    assert.deepEqual(stateCategory.body.createdWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 5, count: 2 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.updatedWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 1, count: 1 },
      { weekday: 6, count: 2 },
    ]);
    assert.deepEqual(stateCategory.body.lastRunWeekdays, [
      { weekday: 0, count: 1 },
      { weekday: 2, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.nextWeekdays, [
      { weekday: 3, count: 2 },
      { weekday: 4, count: 1 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.createdDays, [
      { day: 1, count: 2 },
      { day: 2, count: 1 },
      { day: 3, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.updatedDays, [
      { day: 1, count: 1 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
      { day: 5, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.lastRunDays, [
      { day: 2, count: 1 },
      { day: 4, count: 1 },
    ]);
    assert.deepEqual(stateCategory.body.nextDays, [
      { day: 1, count: 3 },
      { day: 3, count: 1 },
    ]);
    assert.equal(stateCategory.body.totalAll, 4);
    // 📄 OpenAPI にも新しい条件と集計が載る。
    const spec = await api("/api/openapi.json");
    const schedulesPath = spec.body.paths["/api/recipes/{id}/schedules"].get;
    const parameterNames = schedulesPath.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "stateCategory",
      "excludeStateCategory",
      "createdWeekday",
      "excludeCreatedWeekday",
      "updatedWeekday",
      "excludeUpdatedWeekday",
      "lastRunWeekday",
      "excludeLastRunWeekday",
      "nextWeekday",
      "excludeNextWeekday",
      "createdDay",
      "excludeCreatedDay",
      "updatedDay",
      "excludeUpdatedDay",
      "lastRunDay",
      "excludeLastRunDay",
      "nextDay",
      "excludeNextDay",
      "minTotalLength",
      "maxTotalLength",
      "minLongestLength",
      "maxLongestLength",
      "minRecipeIdLength",
      "maxRecipeIdLength",
    ]) {
      assert.ok(parameterNames.includes(name), name);
    }
    const required =
      schedulesPath.responses["200"].content["application/json"].schema
        .required;
    for (const name of [
      "stateCategories",
      "createdWeekdays",
      "updatedWeekdays",
      "lastRunWeekdays",
      "nextWeekdays",
      "createdDays",
      "updatedDays",
      "lastRunDays",
      "nextDays",
    ]) {
      assert.ok(required.includes(name), name);
    }
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "stateCategory=enabled-error-run&excludeStateCategory=enabled-error-run",
      "stateCategory=enabled-error-run&enabled=false",
      "stateCategory=enabled-no-error-run&hasError=true",
      "stateCategory=enabled-no-error-no-run&hasLastRun=true",
      "stateCategory=disabled-no-error-no-run&lifecycle=enabled-overdue",
      "stateCategory=disabled-no-error-no-run&dueState=upcoming",
      "stateCategory=enabled-error-run&category=enabled-no-error",
      "stateCategory=enabled-no-error-no-run&lastStatus=success",
      "stateCategory=enabled-no-error-run&lastStatus=none",
      "excludeStateCategory=enabled-error-run&enabled=true&hasError=true&hasLastRun=true",
      "createdWeekday=5&excludeCreatedWeekday=5",
      "hasLastRun=false&lastRunWeekday=0",
      "hasLastRun=false&excludeLastRunDay=2",
      "createdDay=1&excludeCreatedDay=1",
      "createdMonth=2026-02&createdDay=30",
      "nextMonth=2099-04&nextDay=31",
      "minTotalLength=50&maxTotalLength=40",
      "minNameLength=10&maxTotalLength=5",
      "minLongestLength=30&maxLongestLength=20",
      "minMessageLength=20&maxLongestLength=10",
      "minRecipeIdLength=14&maxRecipeIdLength=13",
      "stateCategory=paused",
      "createdWeekday=7",
      "createdDay=32",
      "sort=state-category-asc",
      "unknownFilter=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
    // 🗓️ 2月29日はうるう年を許容する。
    const leap = await api(`${listPath}?createdMonth=2026-02&createdDay=29`);
    assert.equal(leap.status, 200);
  });
});
