// 📋 スケジュール一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の拡張区分・登録／更新／最終実行／
// 次回分・文字数差範囲・並び順・集計を固定する。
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
const PORT = 3336;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search7-data-"));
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
        nextRunAt: "2099-01-03T03:13:00.000Z",
        lastRunAt: "2025-12-02T02:12:00.000Z",
        lastStatus: "success",
        createdAt: "2025-06-01T01:11:00.000Z",
        updatedAt: "2026-01-05T05:15:00.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "the weekly summary report",
        intervalMinutes: 720,
        nextRunAt: "2099-01-01T07:23:00.000Z",
        createdAt: "2026-01-03T06:21:00.000Z",
        updatedAt: "2026-01-03T06:21:00.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma",
        message: "monthly report",
        intervalMinutes: 10080,
        nextRunAt: "2020-01-01T10:33:00.000Z",
        lastRunAt: "2026-01-04T09:32:00.000Z",
        lastStatus: "failed",
        lastError: "gamma failed",
        createdAt: "2026-01-02T08:31:00.000Z",
        updatedAt: "2026-01-04T09:35:00.000Z",
      }),
      seedSchedule({
        id: "delta-schedule",
        name: "Delta long name",
        message: "the weekly report",
        intervalMinutes: 60,
        enabled: false,
        nextRunAt: "2020-01-01T10:43:00.000Z",
        createdAt: "2024-03-01T11:41:00.000Z",
        updatedAt: "2025-03-01T12:45:00.000Z",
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

describe("schedule list search 7", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      extendedCategory: "enabled-error-run-edited-spaced",
      excludeExtendedCategory: "disabled-no-error-no-run-edited-spaced",
      createdMinute: "31",
      excludeCreatedMinute: "11",
      updatedMinute: "35",
      excludeUpdatedMinute: "21",
      lastRunMinute: "32",
      excludeLastRunMinute: "12",
      nextMinute: "33",
      excludeNextMinute: "13",
      minLengthSpread: "9",
      maxLengthSpread: "12",
      sort: "extended-category",
    });
    for (const [name, value] of [
      ["extendedCategory", "enabled-error-run-edited-spaced"],
      ["excludeExtendedCategory", "disabled-no-error-no-run-edited-spaced"],
      ["createdMinute", "31"],
      ["excludeCreatedMinute", "11"],
      ["updatedMinute", "35"],
      ["excludeUpdatedMinute", "21"],
      ["lastRunMinute", "32"],
      ["excludeLastRunMinute", "12"],
      ["nextMinute", "33"],
      ["excludeNextMinute", "13"],
      ["minLengthSpread", "9"],
      ["maxLengthSpread", "12"],
      ["sort", "extended-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        extendedCategory: "enabled-error-run-edited-spaced",
        createdMinute: "31",
        nextMinute: "33",
        minLengthSpread: "9",
      }),
      4,
    );
    for (const [patch, expected] of [
      [
        {
          extendedCategory: "enabled-error-run-edited-spaced",
          excludeExtendedCategory: "enabled-error-run-edited-spaced",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-error-run-edited-spaced",
          detailCategory: "enabled-no-error-run-edited",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-error-run-edited-spaced",
          excludeDetailCategory: "enabled-error-run-edited",
        },
        "extended-category",
      ],
      [
        { extendedCategory: "enabled-error-run-edited-spaced", enabled: "false" },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-no-error-run-edited-compact",
          errorPresence: "with",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-no-error-no-run-unedited-spaced",
          runPresence: "with",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-no-error-no-run-unedited-spaced",
          editedPresence: "with",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "disabled-no-error-no-run-edited-spaced",
          lifecycle: "enabled-overdue",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-error-run-edited-spaced",
          stateCategory: "enabled-no-error-run",
        },
        "extended-category",
      ],
      [
        {
          extendedCategory: "enabled-error-run-edited-spaced",
          maxMessageLength: "1",
        },
        "extended-category",
      ],
      [
        {
          excludeExtendedCategory: "enabled-error-run-edited-compact",
          detailCategory: "enabled-error-run-edited",
          maxMessageLength: "1",
        },
        "extended-category",
      ],
      [
        {
          excludeExtendedCategory: "enabled-error-run-edited-compact",
          stateCategory: "enabled-error-run",
          editedPresence: "with",
          maxMessageLength: "1",
        },
        "extended-category",
      ],
      [{ createdMinute: "31", excludeCreatedMinute: "31" }, "created-minute"],
      [{ updatedMinute: "35", excludeUpdatedMinute: "35" }, "updated-minute"],
      [
        { lastRunMinute: "32", excludeLastRunMinute: "32" },
        "last-run-minute",
      ],
      [{ runPresence: "without", lastRunMinute: "32" }, "last-run-minute"],
      [
        { runPresence: "without", excludeLastRunMinute: "12" },
        "last-run-minute",
      ],
      [{ nextMinute: "33", excludeNextMinute: "33" }, "next-minute"],
      [{ minLengthSpread: "12", maxLengthSpread: "9" }, "length-spread"],
      [{ minLengthSpread: "20", maxCombinedLength: "10" }, "length-spread"],
      [
        {
          minLengthSpread: "10",
          maxCombinedLength: "20",
          minShortestLength: "5",
        },
        "length-spread",
      ],
      [{ minLengthSpread: "20", maxLongestLength: "10" }, "length-spread"],
      [
        {
          minLengthSpread: "20",
          maxNameLength: "10",
          maxMessageLength: "10",
          maxIdLength: "10",
          maxRecipeIdLength: "10",
        },
        "length-spread",
      ],
      [
        {
          maxLengthSpread: "1",
          minNameLength: "20",
          maxMessageLength: "10",
          maxIdLength: "10",
          maxRecipeIdLength: "10",
        },
        "length-spread",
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
      "スケジュールの拡張区分で絞り込み",
      "スケジュールの除外拡張区分で絞り込み",
      "スケジュールの登録分で絞り込み",
      "スケジュールの除外登録分で絞り込み",
      "スケジュールの更新分で絞り込み",
      "スケジュールの除外更新分で絞り込み",
      "スケジュールの最終実行分で絞り込み",
      "スケジュールの除外最終実行分で絞り込み",
      "スケジュールの次回分で絞り込み",
      "スケジュールの除外次回分で絞り込み",
      "スケジュールの文字数差の最小値",
      "スケジュールの文字数差の最大値",
      "有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし",
      "有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり",
      "無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり",
      "拡張区分順",
      "登録分の早い順",
      "最終実行分の遅い順",
      "次回分の早い順",
      "文字数差の小さい順",
      "文字数差の大きい順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("拡張区分とその除外で絞り込む", async () => {
    const compact = await api(
      `${listPath}?extendedCategory=enabled-no-error-run-edited-compact`,
    );
    assert.deepEqual(ids(compact.body), ["alpha-schedule"]);
    const spaced = await api(
      `${listPath}?extendedCategory=enabled-error-run-edited-spaced`,
    );
    assert.deepEqual(ids(spaced.body), ["gamma-schedule"]);
    const excluded = await api(
      `${listPath}?excludeExtendedCategory=enabled-no-error-no-run-unedited-spaced`,
    );
    assert.deepEqual(ids(excluded.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("分で絞り込む（記録なしは対象外・除外では残る）", async () => {
    const created = await api(`${listPath}?createdMinute=31`);
    assert.deepEqual(ids(created.body), ["gamma-schedule"]);
    const updated = await api(`${listPath}?updatedMinute=21`);
    assert.deepEqual(ids(updated.body), ["beta-schedule"]);
    const lastRun = await api(`${listPath}?lastRunMinute=32`);
    assert.deepEqual(ids(lastRun.body), ["gamma-schedule"]);
    const notLastRun = await api(`${listPath}?excludeLastRunMinute=32`);
    assert.deepEqual(ids(notLastRun.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const next = await api(`${listPath}?nextMinute=43`);
    assert.deepEqual(ids(next.body), ["delta-schedule"]);
  });

  it("文字数差で絞り込む", async () => {
    const large = await api(`${listPath}?minLengthSpread=12`);
    assert.deepEqual(ids(large.body), ["alpha-schedule", "beta-schedule"]);
    const small = await api(`${listPath}?maxLengthSpread=9`);
    assert.deepEqual(ids(small.body), ["gamma-schedule", "delta-schedule"]);
    const range = await api(
      `${listPath}?minLengthSpread=9&maxLengthSpread=12`,
    );
    assert.deepEqual(ids(range.body), ["alpha-schedule", "gamma-schedule"]);
  });

  it("拡張区分・分・文字数差順に並べ替え、集計を返す", async () => {
    const extended = await api(`${listPath}?sort=extended-category`);
    assert.deepEqual(ids(extended.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const extendedDesc = await api(`${listPath}?sort=extended-category-desc`);
    assert.deepEqual(ids(extendedDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const createdMinute = await api(`${listPath}?sort=created-minute-asc`);
    assert.deepEqual(ids(createdMinute.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const updatedMinuteDesc = await api(
      `${listPath}?sort=updated-minute-desc`,
    );
    assert.deepEqual(ids(updatedMinuteDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const lastRunMinuteDesc = await api(
      `${listPath}?sort=last-run-minute-desc`,
    );
    // 🕒 記録なしは向きによらず後ろ。同点は登録の古い順。
    assert.deepEqual(ids(lastRunMinuteDesc.body), [
      "gamma-schedule",
      "alpha-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const nextMinuteDesc = await api(`${listPath}?sort=next-minute-desc`);
    assert.deepEqual(ids(nextMinuteDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const spread = await api(`${listPath}?sort=length-spread-asc`);
    assert.deepEqual(ids(spread.body), [
      "delta-schedule",
      "gamma-schedule",
      "alpha-schedule",
      "beta-schedule",
    ]);
    const spreadDesc = await api(`${listPath}?sort=length-spread-desc`);
    assert.deepEqual(ids(spreadDesc.body), [
      "beta-schedule",
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    assert.equal(extended.body.extendedCategories.length, 32);
    assert.deepEqual(
      extended.body.extendedCategories.filter((entry) => entry.count > 0),
      [
        {
          extendedCategory: "enabled-no-error-run-edited-compact",
          count: 1,
        },
        {
          extendedCategory: "enabled-no-error-no-run-unedited-spaced",
          count: 1,
        },
        { extendedCategory: "enabled-error-run-edited-spaced", count: 1 },
        {
          extendedCategory: "disabled-no-error-no-run-edited-spaced",
          count: 1,
        },
      ],
    );
    assert.deepEqual(extended.body.createdMinutes, [
      { minute: 11, count: 1 },
      { minute: 21, count: 1 },
      { minute: 31, count: 1 },
      { minute: 41, count: 1 },
    ]);
    assert.deepEqual(extended.body.updatedMinutes, [
      { minute: 15, count: 1 },
      { minute: 21, count: 1 },
      { minute: 35, count: 1 },
      { minute: 45, count: 1 },
    ]);
    assert.deepEqual(extended.body.lastRunMinutes, [
      { minute: 12, count: 1 },
      { minute: 32, count: 1 },
    ]);
    assert.deepEqual(extended.body.nextMinutes, [
      { minute: 13, count: 1 },
      { minute: 23, count: 1 },
      { minute: 33, count: 1 },
      { minute: 43, count: 1 },
    ]);
    assert.equal(extended.body.totalAll, 4);
    // 📄 OpenAPI にも新しい条件と集計が載る。
    const spec = await api("/api/openapi.json");
    const schedulesPath = spec.body.paths["/api/recipes/{id}/schedules"].get;
    const parameterNames = schedulesPath.parameters.map(
      (parameter) => parameter.name,
    );
    for (const name of [
      "extendedCategory",
      "excludeExtendedCategory",
      "createdMinute",
      "excludeCreatedMinute",
      "updatedMinute",
      "excludeUpdatedMinute",
      "lastRunMinute",
      "excludeLastRunMinute",
      "nextMinute",
      "excludeNextMinute",
      "minLengthSpread",
      "maxLengthSpread",
    ]) {
      assert.ok(parameterNames.includes(name), name);
    }
    const sortEnum = schedulesPath.parameters.find(
      (parameter) => parameter.name === "sort",
    ).schema.enum;
    for (const value of [
      "extended-category",
      "created-minute-asc",
      "last-run-minute-desc",
      "next-minute-desc",
      "length-spread-asc",
    ]) {
      assert.ok(sortEnum.includes(value), value);
    }
    const required =
      schedulesPath.responses["200"].content["application/json"].schema
        .required;
    for (const name of [
      "extendedCategories",
      "createdMinutes",
      "updatedMinutes",
      "lastRunMinutes",
      "nextMinutes",
    ]) {
      assert.ok(required.includes(name), name);
    }
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "extendedCategory=enabled-error-run-edited-spaced&excludeExtendedCategory=enabled-error-run-edited-spaced",
      "extendedCategory=enabled-error-run-edited-spaced&detailCategory=enabled-no-error-run-edited",
      "extendedCategory=enabled-error-run-edited-spaced&excludeDetailCategory=enabled-error-run-edited",
      "extendedCategory=enabled-error-run-edited-spaced&enabled=false",
      "extendedCategory=enabled-no-error-run-edited-compact&hasError=true",
      "extendedCategory=enabled-no-error-no-run-unedited-spaced&hasLastRun=true",
      "extendedCategory=enabled-no-error-no-run-unedited-spaced&edited=true",
      "extendedCategory=disabled-no-error-no-run-edited-spaced&lifecycle=enabled-overdue",
      "extendedCategory=enabled-error-run-edited-spaced&stateCategory=enabled-no-error-run",
      "extendedCategory=enabled-error-run-edited-spaced&maxMessageLength=1",
      "excludeExtendedCategory=enabled-error-run-edited-compact&detailCategory=enabled-error-run-edited&maxMessageLength=1",
      "excludeExtendedCategory=enabled-error-run-edited-compact&stateCategory=enabled-error-run&edited=true&maxMessageLength=1",
      "createdMinute=31&excludeCreatedMinute=31",
      "updatedMinute=35&excludeUpdatedMinute=35",
      "lastRunMinute=32&excludeLastRunMinute=32",
      "hasLastRun=false&lastRunMinute=32",
      "hasLastRun=false&excludeLastRunMinute=12",
      "nextMinute=33&excludeNextMinute=33",
      "minLengthSpread=12&maxLengthSpread=9",
      "minLengthSpread=20&maxCombinedLength=10",
      "minLengthSpread=10&maxCombinedLength=20&minShortestLength=5",
      "minLengthSpread=20&maxLongestLength=10",
      "extendedCategory=paused",
      "createdMinute=60",
      "sort=extended-category-asc",
      "unknownFilter=1",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
