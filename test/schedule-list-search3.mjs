// 📋 スケジュール一覧の検索拡充3のテスト
// 条件変換・画面接続と、API の複合区分・更新年／最終実行年・
// 変更記録の有無・エラー文字数範囲・並び順・集計を固定する。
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
const PORT = 3295;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search3-data-"));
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

describe("schedule list search 3", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      lifecycle: "enabled-overdue",
      excludeLifecycle: "disabled",
      updatedYear: "2026",
      excludeUpdatedYear: "2025",
      lastRunYear: "2026",
      excludeLastRunYear: "2025",
      editedPresence: "with",
      minErrorLength: "1",
      maxErrorLength: "20",
      sort: "lifecycle",
    });
    assert.equal(params.get("lifecycle"), "enabled-overdue");
    assert.equal(params.get("excludeLifecycle"), "disabled");
    assert.equal(params.get("updatedYear"), "2026");
    assert.equal(params.get("excludeUpdatedYear"), "2025");
    assert.equal(params.get("lastRunYear"), "2026");
    assert.equal(params.get("excludeLastRunYear"), "2025");
    assert.equal(params.get("edited"), "true");
    assert.equal(params.get("minErrorLength"), "1");
    assert.equal(params.get("maxErrorLength"), "20");
    assert.equal(params.get("sort"), "lifecycle");
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        lifecycle: "disabled",
        updatedYear: "2026",
        lastRunYear: "2025",
        editedPresence: "without",
        minErrorLength: "1",
      }),
      5,
    );
    for (const [patch, expected] of [
      [{ lifecycle: "disabled", excludeLifecycle: "disabled" }, "lifecycle"],
      [{ lifecycle: "disabled", enabled: "true" }, "lifecycle"],
      [{ lifecycle: "enabled-overdue", dueState: "upcoming" }, "lifecycle"],
      [{ lifecycle: "enabled-upcoming", enabled: "false" }, "lifecycle"],
      [{ excludeLifecycle: "disabled", enabled: "false" }, "lifecycle"],
      [{ updatedYear: "2026", excludeUpdatedYear: "2026" }, "updatedYear"],
      [{ lastRunYear: "2026", excludeLastRunYear: "2026" }, "lastRunYear"],
      [{ runPresence: "without", lastRunYear: "2026" }, "lastRunYear"],
      [{ minErrorLength: "9", maxErrorLength: "3" }, "errorLength"],
      [
        { errorPresence: "without", minErrorLength: "1" },
        "errorLength",
      ],
      [{ errorPresence: "with", maxErrorLength: "0" }, "errorLength"],
    ]) {
      assert.equal(
        scheduleListFilterError({ ...emptyScheduleListFilters, ...patch }),
        expected,
      );
    }
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの複合区分で絞り込み",
      "スケジュールの除外複合区分で絞り込み",
      "スケジュールの更新年で絞り込み",
      "スケジュールの除外更新年で絞り込み",
      "スケジュールの最終実行年で絞り込み",
      "スケジュールの除外最終実行年で絞り込み",
      "スケジュールの変更記録の有無で絞り込み",
      "スケジュールエラーの文字数下限",
      "スケジュールエラーの文字数上限",
      "有効・期限切れ",
      "有効・今後実行",
      "変更記録あり",
      "複合区分順",
      "エラーの長い順",
      "変更記録あり優先",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複合区分とその除外で絞り込む", async () => {
    const overdue = await api(`${listPath}?lifecycle=enabled-overdue`);
    assert.deepEqual(ids(overdue.body), ["gamma-schedule"]);
    const upcoming = await api(`${listPath}?lifecycle=enabled-upcoming`);
    assert.deepEqual(ids(upcoming.body), ["alpha-schedule", "beta-schedule"]);
    const disabled = await api(`${listPath}?lifecycle=disabled`);
    assert.deepEqual(ids(disabled.body), ["delta-schedule"]);
    const notDisabled = await api(`${listPath}?excludeLifecycle=disabled`);
    assert.deepEqual(ids(notDisabled.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
    ]);
  });

  it("更新年・最終実行年・変更記録・エラー文字数で絞り込む", async () => {
    const updated = await api(`${listPath}?updatedYear=2025`);
    assert.deepEqual(ids(updated.body), ["delta-schedule"]);
    const notUpdated = await api(`${listPath}?excludeUpdatedYear=2026`);
    assert.deepEqual(ids(notUpdated.body), ["delta-schedule"]);
    const lastRun = await api(`${listPath}?lastRunYear=2025`);
    assert.deepEqual(ids(lastRun.body), ["alpha-schedule"]);
    const notLastRun = await api(`${listPath}?excludeLastRunYear=2026`);
    assert.deepEqual(ids(notLastRun.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const edited = await api(`${listPath}?edited=true`);
    assert.deepEqual(ids(edited.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const unedited = await api(`${listPath}?edited=false`);
    assert.deepEqual(ids(unedited.body), ["beta-schedule"]);
    const errorLength = await api(
      `${listPath}?minErrorLength=1&maxErrorLength=20`,
    );
    assert.deepEqual(ids(errorLength.body), ["gamma-schedule"]);
    const noErrorLength = await api(`${listPath}?maxErrorLength=0`);
    assert.deepEqual(ids(noErrorLength.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
  });

  it("複合区分・ID・エラー文字数・変更記録順に並べ替え、集計を返す", async () => {
    const lifecycle = await api(`${listPath}?sort=lifecycle`);
    assert.deepEqual(ids(lifecycle.body), [
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
      "delta-schedule",
    ]);
    const lifecycleDesc = await api(`${listPath}?sort=lifecycle-desc`);
    assert.deepEqual(ids(lifecycleDesc.body), [
      "delta-schedule",
      "beta-schedule",
      "alpha-schedule",
      "gamma-schedule",
    ]);
    const idAsc = await api(`${listPath}?sort=id-asc`);
    assert.deepEqual(ids(idAsc.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
      "gamma-schedule",
    ]);
    const errorDesc = await api(`${listPath}?sort=error-length-desc`);
    assert.equal(ids(errorDesc.body)[0], "gamma-schedule");
    const editedFirst = await api(`${listPath}?sort=edited-first`);
    assert.deepEqual(ids(editedFirst.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const uneditedFirst = await api(`${listPath}?sort=unedited-first`);
    assert.deepEqual(ids(uneditedFirst.body), [
      "beta-schedule",
      "delta-schedule",
      "alpha-schedule",
      "gamma-schedule",
    ]);
    assert.deepEqual(lifecycle.body.lifecycles, [
      { lifecycle: "enabled-overdue", count: 1 },
      { lifecycle: "enabled-upcoming", count: 2 },
      { lifecycle: "disabled", count: 1 },
    ]);
    assert.deepEqual(lifecycle.body.updatedYears, [
      { year: 2026, count: 3 },
      { year: 2025, count: 1 },
    ]);
    assert.deepEqual(lifecycle.body.lastRunYears, [
      { year: 2026, count: 1 },
      { year: 2025, count: 1 },
    ]);
    assert.deepEqual(lifecycle.body.editedPresence, [
      { edited: true, count: 3 },
      { edited: false, count: 1 },
    ]);
    assert.equal(lifecycle.body.totalAll, 4);
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "lifecycle=disabled&excludeLifecycle=disabled",
      "lifecycle=disabled&enabled=true",
      "lifecycle=enabled-overdue&dueState=upcoming",
      "lifecycle=enabled-upcoming&enabled=false",
      "excludeLifecycle=disabled&enabled=false",
      "updatedYear=2026&excludeUpdatedYear=2026",
      "lastRunYear=2026&excludeLastRunYear=2026",
      "hasLastRun=false&lastRunYear=2026",
      "minErrorLength=9&maxErrorLength=3",
      "hasError=false&minErrorLength=1",
      "hasError=true&maxErrorLength=0",
      "lifecycle=paused",
      "edited=yes",
      "updatedYear=1800",
      "sort=lifecycle-asc",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
