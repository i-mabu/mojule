// 📋 スケジュール一覧の検索拡充2のテスト
// 条件変換・画面接続と、API の除外期限状態・間隔帯・最終実行の有無・
// 登録年・名前／入力の文字数範囲・並び順・集計を固定する。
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
const PORT = 3283;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search2-data-"));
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
        lastRunAt: "2026-01-02T00:00:00.000Z",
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
        updatedAt: "2026-01-02T00:00:00.000Z",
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

describe("schedule list search 2", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      excludeDueState: "overdue",
      intervalBand: "daily",
      excludeIntervalBand: "weekly",
      runPresence: "without",
      createdYear: "2026",
      excludeCreatedYear: "2024",
      minNameLength: "3",
      maxNameLength: "10",
      minMessageLength: "5",
      maxMessageLength: "30",
      sort: "overdue-first",
    });
    assert.equal(params.get("excludeDueState"), "overdue");
    assert.equal(params.get("intervalBand"), "daily");
    assert.equal(params.get("excludeIntervalBand"), "weekly");
    assert.equal(params.get("hasLastRun"), "false");
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2024");
    assert.equal(params.get("minNameLength"), "3");
    assert.equal(params.get("maxNameLength"), "10");
    assert.equal(params.get("minMessageLength"), "5");
    assert.equal(params.get("maxMessageLength"), "30");
    assert.equal(params.get("sort"), "overdue-first");
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        excludeDueState: "overdue",
        intervalBand: "daily",
        runPresence: "with",
        createdYear: "2026",
        minNameLength: "3",
        maxMessageLength: "30",
      }),
      6,
    );
    for (const [patch, expected] of [
      [{ dueState: "overdue", excludeDueState: "overdue" }, "due"],
      [{ intervalBand: "daily", excludeIntervalBand: "daily" }, "band"],
      [{ createdYear: "2026", excludeCreatedYear: "2026" }, "year"],
      [{ runPresence: "without", lastStatus: "failed" }, "run"],
      [{ minNameLength: "9", maxNameLength: "3" }, "nameLength"],
      [{ minMessageLength: "9", maxMessageLength: "3" }, "messageLength"],
    ]) {
      assert.equal(
        scheduleListFilterError({ ...emptyScheduleListFilters, ...patch }),
        expected,
      );
    }
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの除外期限状態で絞り込み",
      "スケジュールの間隔帯で絞り込み",
      "スケジュールの除外間隔帯で絞り込み",
      "スケジュールの最終実行の有無で絞り込み",
      "スケジュールの登録年で絞り込み",
      "スケジュールの除外登録年で絞り込み",
      "除外期限状態なし",
      "間隔帯すべて",
      "最終実行の有無すべて",
      "登録年すべて",
      "期限切れ優先",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("除外期限状態・間隔帯・最終実行の有無で絞り込む", async () => {
    const excludedDue = await api(`${listPath}?excludeDueState=overdue`);
    assert.deepEqual(ids(excludedDue.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const hourly = await api(`${listPath}?intervalBand=hourly`);
    assert.deepEqual(ids(hourly.body), ["alpha-schedule", "delta-schedule"]);
    const notWeekly = await api(`${listPath}?excludeIntervalBand=weekly`);
    assert.deepEqual(ids(notWeekly.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const withRun = await api(`${listPath}?hasLastRun=true`);
    assert.deepEqual(ids(withRun.body), ["alpha-schedule", "gamma-schedule"]);
    const withoutRun = await api(`${listPath}?hasLastRun=false`);
    assert.deepEqual(ids(withoutRun.body), [
      "beta-schedule",
      "delta-schedule",
    ]);
  });

  it("登録年・名前／入力の文字数範囲で絞り込む", async () => {
    const year = await api(`${listPath}?createdYear=2026`);
    assert.deepEqual(ids(year.body), ["beta-schedule", "gamma-schedule"]);
    const notYear = await api(`${listPath}?excludeCreatedYear=2026`);
    assert.deepEqual(ids(notYear.body), ["alpha-schedule", "delta-schedule"]);
    const nameLength = await api(
      `${listPath}?minNameLength=5&maxNameLength=10`,
    );
    assert.deepEqual(ids(nameLength.body), [
      "beta-schedule",
      "gamma-schedule",
    ]);
    const messageLength = await api(
      `${listPath}?minMessageLength=14&maxMessageLength=20`,
    );
    assert.deepEqual(ids(messageLength.body), [
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("無効・期限切れ・文字数順に並べ替え、集計を返す", async () => {
    const disabled = await api(`${listPath}?sort=disabled`);
    assert.equal(ids(disabled.body)[0], "delta-schedule");
    const overdue = await api(`${listPath}?sort=overdue-first`);
    assert.deepEqual(ids(overdue.body), [
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
      "delta-schedule",
    ]);
    const nameLength = await api(`${listPath}?sort=name-length-asc`);
    assert.deepEqual(ids(nameLength.body), [
      "alpha-schedule",
      "gamma-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const messageLength = await api(`${listPath}?sort=message-length-desc`);
    assert.deepEqual(ids(messageLength.body), [
      "beta-schedule",
      "delta-schedule",
      "gamma-schedule",
      "alpha-schedule",
    ]);
    assert.deepEqual(overdue.body.intervalBands, [
      { band: "hourly", count: 2 },
      { band: "daily", count: 1 },
      { band: "weekly", count: 1 },
    ]);
    assert.deepEqual(overdue.body.runPresence, [
      { hasLastRun: true, count: 2 },
      { hasLastRun: false, count: 2 },
    ]);
    assert.deepEqual(overdue.body.years, [
      { year: 2026, count: 2 },
      { year: 2025, count: 1 },
      { year: 2024, count: 1 },
    ]);
    assert.equal(overdue.body.totalAll, 4);
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "dueState=overdue&excludeDueState=overdue",
      "intervalBand=daily&excludeIntervalBand=daily",
      "createdYear=2026&excludeCreatedYear=2026",
      "hasLastRun=false&lastStatus=failed",
      "hasLastRun=false&lastRunFrom=2026-01-01T00:00:00.000Z",
      "minNameLength=9&maxNameLength=3",
      "minMessageLength=9&maxMessageLength=3",
      "intervalBand=monthly",
      "createdYear=1800",
      "sort=name-length",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
