// 📋 スケジュール一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 専用サーバーへ対象レシピのスケジュールを種として入れて確認する。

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
  scheduleListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3267;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-filter-data-"));
let child;

function seedSchedule(overrides) {
  return {
    recipeId: "filter-recipe",
    message: "確認して",
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "schedules.json"),
    JSON.stringify([
      seedSchedule({
        id: "alpha-schedule",
        name: "Alpha check",
        message: "alpha message",
        intervalMinutes: 60,
        nextRunAt: "2099-01-03T00:00:00.000Z",
        lastRunAt: "2026-01-02T00:00:00.000Z",
        lastStatus: "success",
        createdAt: "2026-01-01T00:00:00.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "beta message",
        intervalMinutes: 1440,
        enabled: false,
        nextRunAt: "2099-01-01T00:00:00.000Z",
        lastRunAt: "2026-01-04T00:00:00.000Z",
        lastStatus: "failed",
        lastError: "beta failed",
        createdAt: "2026-01-03T00:00:00.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma check",
        message: "gamma message",
        intervalMinutes: 15,
        nextRunAt: "2099-01-02T00:00:00.000Z",
        createdAt: "2026-01-02T00:00:00.000Z",
      }),
      seedSchedule({
        id: "other-schedule",
        recipeId: "other-recipe",
        name: "Other check",
        intervalMinutes: 30,
        nextRunAt: "2099-01-01T00:00:00.000Z",
      }),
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
  const saved = await fetch(`${base}/api/recipes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: "filter-recipe",
      name: "Filter recipe",
      description: "絞り込み確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    }),
  });
  assert.equal(saved.status, 201);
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
const listPath = "/api/recipes/filter-recipe/schedules";

describe("schedule list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams(
      {
        ...emptyScheduleListFilters,
        query: "  alpha  ",
        enabled: "true",
        lastStatus: "success",
        sort: "next-asc",
        minInterval: "30",
        maxInterval: "120",
        from: "2099-01-02",
        to: "2099-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("enabled"), "true");
    assert.equal(params.get("lastStatus"), "success");
    assert.equal(params.get("sort"), "next-asc");
    assert.equal(params.get("minIntervalMinutes"), "30");
    assert.equal(params.get("maxIntervalMinutes"), "120");
    assert.ok(params.get("nextFrom"));
    assert.ok(params.get("nextTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(scheduleListParams(emptyScheduleListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeScheduleListFilterCount(emptyScheduleListFilters), 0);
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        query: "x",
        enabled: "true",
        lastStatus: "failed",
        sort: "next-asc",
        minInterval: "30",
        maxInterval: "60",
        from: "2099-01-01",
        to: "2099-01-02",
      }),
      6,
    );
    assert.deepEqual(
      scheduleListPeriodRange("next7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-08", to: "2026-01-14" },
    );
    assert.equal(
      scheduleListFilterError({
        ...emptyScheduleListFilters,
        from: "2099-01-03",
        to: "2099-01-02",
      }),
      "period",
    );
    assert.equal(
      scheduleListFilterError({
        ...emptyScheduleListFilters,
        minInterval: "120",
        maxInterval: "60",
      }),
      "interval",
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "スケジュール検索",
      "スケジュールの有効状態で絞り込み",
      "スケジュールの最終結果で絞り込み",
      "スケジュールの並び順",
      "スケジュールの次回期間プリセット",
      "条件に合うスケジュールはありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("scheduleListParams(filters"));
    assert.ok(app.includes("refreshSchedules(scheduleRecipeId, debouncedScheduleFilters)"));
  });

  it("スケジュール一覧 API が絞り込み・並び順・集計を返す", async () => {
    const all = await api(listPath);
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    // 📌 条件なしは従来どおり登録順で、他レシピ分は含めない。
    assert.deepEqual(
      all.body.schedules.map((schedule) => schedule.id),
      ["alpha-schedule", "beta-schedule", "gamma-schedule"],
    );
    assert.deepEqual(all.body.enabledStates, [
      { enabled: true, count: 2 },
      { enabled: false, count: 1 },
    ]);
    assert.deepEqual(all.body.lastStatuses, [
      { status: "success", count: 1 },
      { status: "failed", count: 1 },
      { status: "skipped", count: 0 },
      { status: "none", count: 1 },
    ]);

    const byKeyword = await api(`${listPath}?q=beta%20failed`);
    assert.deepEqual(
      byKeyword.body.schedules.map((schedule) => schedule.id),
      ["beta-schedule"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.enabledStates, all.body.enabledStates);

    const byEnabled = await api(`${listPath}?enabled=false`);
    assert.deepEqual(
      byEnabled.body.schedules.map((schedule) => schedule.id),
      ["beta-schedule"],
    );
    const byStatus = await api(`${listPath}?lastStatus=none`);
    assert.deepEqual(
      byStatus.body.schedules.map((schedule) => schedule.id),
      ["gamma-schedule"],
    );
    const byInterval = await api(
      `${listPath}?minIntervalMinutes=30&maxIntervalMinutes=120`,
    );
    assert.deepEqual(
      byInterval.body.schedules.map((schedule) => schedule.id),
      ["alpha-schedule"],
    );

    const nextSorted = await api(`${listPath}?sort=next-asc`);
    assert.deepEqual(
      nextSorted.body.schedules.map((schedule) => schedule.id),
      ["beta-schedule", "gamma-schedule", "alpha-schedule"],
    );
    const lastRunSorted = await api(`${listPath}?sort=last-run-desc`);
    assert.deepEqual(
      lastRunSorted.body.schedules.map((schedule) => schedule.id),
      ["beta-schedule", "alpha-schedule", "gamma-schedule"],
    );
    const enabledSorted = await api(`${listPath}?sort=enabled`);
    assert.deepEqual(
      enabledSorted.body.schedules.map((schedule) => schedule.id),
      ["gamma-schedule", "alpha-schedule", "beta-schedule"],
    );

    const nextRange = await api(
      `${listPath}?nextFrom=2099-01-02T00:00:00.000Z&nextTo=2099-01-02T23:59:59.000Z`,
    );
    assert.deepEqual(
      nextRange.body.schedules.map((schedule) => schedule.id),
      ["gamma-schedule"],
    );
    const lastRunRange = await api(
      `${listPath}?lastRunFrom=2099-01-01T00:00:00.000Z`,
    );
    assert.deepEqual(lastRunRange.body.schedules, []);

    const page = await api(`${listPath}?limit=1&offset=1`);
    assert.equal(page.body.schedules.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api(`${listPath}?lastStatus=done`);
    assert.equal(invalid.status, 400);
    const unknown = await api(`${listPath}?bogus=1`);
    assert.equal(unknown.status, 400);
    const reversed = await api(
      `${listPath}?minIntervalMinutes=120&maxIntervalMinutes=60`,
    );
    assert.equal(reversed.status, 400);
  });
});
