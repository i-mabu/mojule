// 📋 スケジュール一覧の検索拡充4のテスト
// 条件変換・画面接続と、API の状態区分・登録／更新／最終実行／
// 次回年月・ID文字数範囲・並び順・集計を固定する。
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
const PORT = 3296;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search4-data-"));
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

describe("schedule list search 4", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      category: "enabled-error",
      excludeCategory: "disabled-no-error",
      createdMonth: "2026-01",
      excludeCreatedMonth: "2025-06",
      updatedMonth: "2026-01",
      excludeUpdatedMonth: "2025-03",
      lastRunMonth: "2026-01",
      excludeLastRunMonth: "2025-12",
      nextMonth: "2099-01",
      excludeNextMonth: "2020-01",
      minIdLength: "13",
      maxIdLength: "14",
      sort: "category",
    });
    assert.equal(params.get("category"), "enabled-error");
    assert.equal(params.get("excludeCategory"), "disabled-no-error");
    assert.equal(params.get("createdMonth"), "2026-01");
    assert.equal(params.get("excludeCreatedMonth"), "2025-06");
    assert.equal(params.get("updatedMonth"), "2026-01");
    assert.equal(params.get("excludeUpdatedMonth"), "2025-03");
    assert.equal(params.get("lastRunMonth"), "2026-01");
    assert.equal(params.get("excludeLastRunMonth"), "2025-12");
    assert.equal(params.get("nextMonth"), "2099-01");
    assert.equal(params.get("excludeNextMonth"), "2020-01");
    assert.equal(params.get("minIdLength"), "13");
    assert.equal(params.get("maxIdLength"), "14");
    assert.equal(params.get("sort"), "category");
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        category: "enabled-error",
        createdMonth: "2026-01",
        updatedMonth: "2026-01",
        lastRunMonth: "2026-01",
        nextMonth: "2099-01",
        minIdLength: "13",
      }),
      6,
    );
    for (const [patch, expected] of [
      [
        { category: "enabled-error", excludeCategory: "enabled-error" },
        "category",
      ],
      [{ category: "enabled-error", enabled: "false" }, "category"],
      [
        { category: "enabled-no-error", errorPresence: "with" },
        "category",
      ],
      [{ category: "disabled-error", lifecycle: "enabled-overdue" }, "category"],
      [{ category: "disabled-no-error", dueState: "upcoming" }, "category"],
      [
        {
          excludeCategory: "enabled-error",
          enabled: "true",
          errorPresence: "with",
        },
        "category",
      ],
      [{ createdMonth: "2026-01", excludeCreatedMonth: "2026-01" }, "createdMonth"],
      [{ createdMonth: "2026-01", createdYear: "2025" }, "createdMonth"],
      [{ updatedMonth: "2026-01", excludeUpdatedYear: "2026" }, "updatedMonth"],
      [{ lastRunMonth: "2026-01", excludeLastRunMonth: "2026-01" }, "lastRunMonth"],
      [{ runPresence: "without", lastRunMonth: "2026-01" }, "lastRunMonth"],
      [{ nextMonth: "2099-01", excludeNextMonth: "2099-01" }, "nextMonth"],
      [{ minIdLength: "9", maxIdLength: "3" }, "idLength"],
    ]) {
      assert.equal(
        scheduleListFilterError({ ...emptyScheduleListFilters, ...patch }),
        expected,
      );
    }
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの状態区分で絞り込み",
      "スケジュールの除外状態区分で絞り込み",
      "スケジュールの登録年月で絞り込み",
      "スケジュールの除外登録年月で絞り込み",
      "スケジュールの更新年月で絞り込み",
      "スケジュールの除外更新年月で絞り込み",
      "スケジュールの最終実行年月で絞り込み",
      "スケジュールの除外最終実行年月で絞り込み",
      "スケジュールの次回年月で絞り込み",
      "スケジュールの除外次回年月で絞り込み",
      "スケジュールIDの文字数下限",
      "スケジュールIDの文字数上限",
      "有効・エラーなし",
      "有効・エラーあり",
      "無効・エラーなし",
      "無効・エラーあり",
      "状態区分順",
      "登録年月の古い順",
      "最終実行年月の新しい順",
      "次回年月の古い順",
      "IDの短い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("状態区分とその除外で絞り込む", async () => {
    const enabledNoError = await api(`${listPath}?category=enabled-no-error`);
    assert.deepEqual(ids(enabledNoError.body), [
      "alpha-schedule",
      "beta-schedule",
    ]);
    const enabledError = await api(`${listPath}?category=enabled-error`);
    assert.deepEqual(ids(enabledError.body), ["gamma-schedule"]);
    const disabled = await api(`${listPath}?category=disabled-no-error`);
    assert.deepEqual(ids(disabled.body), ["delta-schedule"]);
    const notEnabledNoError = await api(
      `${listPath}?excludeCategory=enabled-no-error`,
    );
    assert.deepEqual(ids(notEnabledNoError.body), [
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("登録・更新・最終実行・次回年月と ID 文字数で絞り込む", async () => {
    const created = await api(`${listPath}?createdMonth=2026-01`);
    assert.deepEqual(ids(created.body), ["beta-schedule", "gamma-schedule"]);
    const notCreated = await api(`${listPath}?excludeCreatedMonth=2026-01`);
    assert.deepEqual(ids(notCreated.body), [
      "alpha-schedule",
      "delta-schedule",
    ]);
    const updated = await api(`${listPath}?updatedMonth=2025-03`);
    assert.deepEqual(ids(updated.body), ["delta-schedule"]);
    const lastRun = await api(`${listPath}?lastRunMonth=2025-12`);
    assert.deepEqual(ids(lastRun.body), ["alpha-schedule"]);
    const notLastRun = await api(`${listPath}?excludeLastRunMonth=2026-01`);
    assert.deepEqual(ids(notLastRun.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const next = await api(`${listPath}?nextMonth=2099-01`);
    assert.deepEqual(ids(next.body), ["alpha-schedule", "beta-schedule"]);
    const notNext = await api(`${listPath}?excludeNextMonth=2099-01`);
    assert.deepEqual(ids(notNext.body), ["gamma-schedule", "delta-schedule"]);
    const idLength = await api(`${listPath}?minIdLength=14&maxIdLength=14`);
    assert.deepEqual(ids(idLength.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const shortId = await api(`${listPath}?maxIdLength=13`);
    assert.deepEqual(ids(shortId.body), ["beta-schedule"]);
  });

  it("状態区分・年月・ID文字数順に並べ替え、集計を返す", async () => {
    const category = await api(`${listPath}?sort=category`);
    assert.deepEqual(ids(category.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const categoryDesc = await api(`${listPath}?sort=category-desc`);
    assert.deepEqual(ids(categoryDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "alpha-schedule",
      "beta-schedule",
    ]);
    const createdMonth = await api(`${listPath}?sort=created-month-asc`);
    assert.deepEqual(ids(createdMonth.body), [
      "delta-schedule",
      "alpha-schedule",
      "gamma-schedule",
      "beta-schedule",
    ]);
    const lastRunMonth = await api(`${listPath}?sort=last-run-month-desc`);
    assert.deepEqual(ids(lastRunMonth.body), [
      "gamma-schedule",
      "alpha-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const nextMonth = await api(`${listPath}?sort=next-month-asc`);
    assert.deepEqual(ids(nextMonth.body), [
      "gamma-schedule",
      "delta-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const idLength = await api(`${listPath}?sort=id-length-asc`);
    assert.equal(ids(idLength.body)[0], "beta-schedule");
    assert.deepEqual(category.body.categories, [
      { category: "enabled-no-error", count: 2 },
      { category: "enabled-error", count: 1 },
      { category: "disabled-no-error", count: 1 },
      { category: "disabled-error", count: 0 },
    ]);
    assert.deepEqual(category.body.createdMonths, [
      { month: "2026-01", count: 2 },
      { month: "2025-06", count: 1 },
      { month: "2024-03", count: 1 },
    ]);
    assert.deepEqual(category.body.updatedMonths, [
      { month: "2026-01", count: 3 },
      { month: "2025-03", count: 1 },
    ]);
    assert.deepEqual(category.body.lastRunMonths, [
      { month: "2026-01", count: 1 },
      { month: "2025-12", count: 1 },
    ]);
    assert.deepEqual(category.body.nextMonths, [
      { month: "2099-01", count: 2 },
      { month: "2020-01", count: 2 },
    ]);
    assert.equal(category.body.totalAll, 4);
    // 📄 OpenAPI にも新しい条件と集計が載る。
    const spec = await api("/api/openapi.json");
    const schedulesPath = spec.body.paths["/api/recipes/{id}/schedules"].get;
    const parameterNames = schedulesPath.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "category",
      "excludeCategory",
      "createdMonth",
      "excludeCreatedMonth",
      "updatedMonth",
      "excludeUpdatedMonth",
      "lastRunMonth",
      "excludeLastRunMonth",
      "nextMonth",
      "excludeNextMonth",
      "minIdLength",
      "maxIdLength",
    ]) {
      assert.ok(parameterNames.includes(name), name);
    }
    const required =
      schedulesPath.responses["200"].content["application/json"].schema
        .required;
    for (const name of [
      "categories",
      "createdMonths",
      "updatedMonths",
      "lastRunMonths",
      "nextMonths",
    ]) {
      assert.ok(required.includes(name), name);
    }
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "category=enabled-error&excludeCategory=enabled-error",
      "category=enabled-error&enabled=false",
      "category=enabled-no-error&hasError=true",
      "category=disabled-error&lifecycle=enabled-overdue",
      "category=disabled-no-error&dueState=upcoming",
      "excludeCategory=enabled-error&enabled=true&hasError=true",
      "createdMonth=2026-01&excludeCreatedMonth=2026-01",
      "createdMonth=2026-01&createdYear=2025",
      "updatedMonth=2026-01&excludeUpdatedYear=2026",
      "lastRunMonth=2026-01&excludeLastRunMonth=2026-01",
      "hasLastRun=false&lastRunMonth=2026-01",
      "nextMonth=2099-01&excludeNextMonth=2099-01",
      "minIdLength=9&maxIdLength=3",
      "category=paused",
      "createdMonth=2026-13",
      "nextMonth=2099/01",
      "sort=category-asc",
      "unknownFilter=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
