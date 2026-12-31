// 📋 スケジュール一覧の検索拡充8のテスト
// 条件変換・画面接続と、API の全区分・登録／更新／最終実行／
// 次回秒・中央値項目・入力の単語数範囲・並び順・集計を固定する。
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
const PORT = 3345;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search8-data-"));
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
        nextRunAt: "2099-01-03T03:13:37.000Z",
        lastRunAt: "2025-12-02T02:12:27.000Z",
        lastStatus: "success",
        createdAt: "2025-06-01T01:11:07.000Z",
        updatedAt: "2026-01-05T05:15:17.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "the weekly summary report",
        intervalMinutes: 720,
        nextRunAt: "2099-01-01T07:23:38.000Z",
        createdAt: "2026-01-03T06:21:08.000Z",
        updatedAt: "2026-01-03T06:21:08.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma",
        message: "monthly report",
        intervalMinutes: 10080,
        nextRunAt: "2020-01-01T10:33:39.000Z",
        lastRunAt: "2026-01-04T09:32:29.000Z",
        lastStatus: "failed",
        lastError: "gamma failed",
        createdAt: "2026-01-02T08:31:09.000Z",
        updatedAt: "2026-01-04T09:35:19.000Z",
      }),
      seedSchedule({
        id: "delta-schedule",
        name: "Delta long name",
        message: "the weekly report",
        intervalMinutes: 60,
        enabled: false,
        nextRunAt: "2020-01-01T10:43:40.000Z",
        createdAt: "2024-03-01T11:41:10.000Z",
        updatedAt: "2025-03-01T12:45:20.000Z",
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

describe("schedule list search 8", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      fullCategory: "enabled-error-run-edited-spaced-name-compact",
      excludeFullCategory: "disabled-no-error-no-run-edited-spaced-name-spaced",
      createdSecond: "9",
      excludeCreatedSecond: "7",
      updatedSecond: "19",
      excludeUpdatedSecond: "8",
      lastRunSecond: "29",
      excludeLastRunSecond: "27",
      nextSecond: "39",
      excludeNextSecond: "37",
      minMedianLength: "13",
      maxMedianLength: "14",
      minMessageWords: "2",
      maxMessageWords: "3",
      sort: "full-category",
    });
    for (const [name, value] of [
      ["fullCategory", "enabled-error-run-edited-spaced-name-compact"],
      ["excludeFullCategory", "disabled-no-error-no-run-edited-spaced-name-spaced"],
      ["createdSecond", "9"],
      ["excludeCreatedSecond", "7"],
      ["updatedSecond", "19"],
      ["excludeUpdatedSecond", "8"],
      ["lastRunSecond", "29"],
      ["excludeLastRunSecond", "27"],
      ["nextSecond", "39"],
      ["excludeNextSecond", "37"],
      ["minMedianLength", "13"],
      ["maxMedianLength", "14"],
      ["minMessageWords", "2"],
      ["maxMessageWords", "3"],
      ["sort", "full-category"],
    ]) {
      assert.equal(params.get(name), value, name);
    }
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        fullCategory: "enabled-error-run-edited-spaced-name-compact",
        createdSecond: "9",
        nextSecond: "39",
        minMedianLength: "13",
        minMessageWords: "2",
      }),
      5,
    );
    for (const [patch, expected] of [
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
          excludeFullCategory: "enabled-error-run-edited-spaced-name-compact",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
          extendedCategory: "enabled-no-error-run-edited-spaced",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
          detailCategory: "enabled-no-error-run-edited",
        },
        "full-category",
      ],
      [
        { fullCategory: "enabled-error-run-edited-spaced-name-compact", enabled: "false" },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-no-error-run-edited-compact-name-compact",
          errorPresence: "with",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-no-error-no-run-unedited-spaced-name-spaced",
          runPresence: "with",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-no-error-no-run-unedited-spaced-name-spaced",
          editedPresence: "with",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "disabled-no-error-no-run-edited-spaced-name-spaced",
          lifecycle: "enabled-overdue",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
          stateCategory: "enabled-no-error-run",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
          maxMessageLength: "1",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-spaced-name-spaced",
          maxNameLength: "1",
        },
        "full-category",
      ],
      [
        {
          fullCategory: "enabled-error-run-edited-compact-name-compact",
          minMessageWords: "2",
        },
        "full-category",
      ],
      [
        {
          excludeFullCategory: "enabled-error-run-edited-spaced-name-compact",
          extendedCategory: "enabled-error-run-edited-spaced",
          maxNameLength: "1",
        },
        "full-category",
      ],
      [
        {
          excludeFullCategory: "enabled-error-run-edited-compact-name-compact",
          detailCategory: "enabled-error-run-edited",
          maxMessageLength: "1",
          maxNameLength: "1",
        },
        "full-category",
      ],
      [{ createdSecond: "9", excludeCreatedSecond: "9" }, "created-second"],
      [{ updatedSecond: "19", excludeUpdatedSecond: "19" }, "updated-second"],
      [
        { lastRunSecond: "29", excludeLastRunSecond: "29" },
        "last-run-second",
      ],
      [{ runPresence: "without", lastRunSecond: "29" }, "last-run-second"],
      [
        { runPresence: "without", excludeLastRunSecond: "27" },
        "last-run-second",
      ],
      [{ nextSecond: "39", excludeNextSecond: "39" }, "next-second"],
      [{ minMedianLength: "14", maxMedianLength: "13" }, "median-length"],
      [
        {
          minMedianLength: "20",
          maxNameLength: "10",
          maxMessageLength: "10",
          maxIdLength: "10",
        },
        "median-length",
      ],
      [{ minMedianLength: "20", maxCombinedLength: "10" }, "median-length"],
      [
        { maxMedianLength: "5", minShortestLength: "10" },
        "median-length",
      ],
      [{ minMessageWords: "3", maxMessageWords: "2" }, "message-words"],
      [
        { minMessageWords: "3", maxMessageLength: "4" },
        "message-words",
      ],
      [
        {
          minMessageWords: "2",
          extendedCategory: "enabled-error-run-edited-compact",
        },
        "message-words",
      ],
      [
        {
          maxMessageWords: "0",
          fullCategory: "enabled-error-run-edited-spaced-name-compact",
        },
        "full-category",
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
      "スケジュールの全区分で絞り込み",
      "スケジュールの除外全区分で絞り込み",
      "スケジュールの登録秒で絞り込み",
      "スケジュールの除外登録秒で絞り込み",
      "スケジュールの更新秒で絞り込み",
      "スケジュールの除外更新秒で絞り込み",
      "スケジュールの最終実行秒で絞り込み",
      "スケジュールの除外最終実行秒で絞り込み",
      "スケジュールの次回秒で絞り込み",
      "スケジュールの除外次回秒で絞り込み",
      "スケジュールの中央値項目の最小文字数",
      "スケジュールの中央値項目の最大文字数",
      "スケジュールの入力の単語数の最小値",
      "スケジュールの入力の単語数の最大値",
      "有効／エラーなし／最終実行あり／変更記録あり／入力の空白なし／名前の空白なし",
      "有効／エラーあり／最終実行あり／変更記録あり／入力の空白あり／名前の空白なし",
      "無効／エラーなし／最終実行なし／変更記録あり／入力の空白あり／名前の空白あり",
      "全区分順",
      "登録秒の早い順",
      "最終実行秒の遅い順",
      "次回秒の早い順",
      "中央値項目の短い順",
      "入力の単語数の多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("全区分とその除外で絞り込む", async () => {
    const compact = await api(
      `${listPath}?fullCategory=enabled-no-error-run-edited-compact-name-compact`,
    );
    assert.deepEqual(ids(compact.body), ["alpha-schedule"]);
    const spaced = await api(
      `${listPath}?fullCategory=enabled-no-error-no-run-unedited-spaced-name-spaced`,
    );
    assert.deepEqual(ids(spaced.body), ["beta-schedule"]);
    const excluded = await api(
      `${listPath}?excludeFullCategory=enabled-no-error-no-run-unedited-spaced-name-spaced`,
    );
    assert.deepEqual(ids(excluded.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
  });

  it("秒で絞り込む（記録なしは対象外・除外では残る）", async () => {
    const created = await api(`${listPath}?createdSecond=9`);
    assert.deepEqual(ids(created.body), ["gamma-schedule"]);
    const updated = await api(`${listPath}?updatedSecond=8`);
    assert.deepEqual(ids(updated.body), ["beta-schedule"]);
    const lastRun = await api(`${listPath}?lastRunSecond=29`);
    assert.deepEqual(ids(lastRun.body), ["gamma-schedule"]);
    const notLastRun = await api(`${listPath}?excludeLastRunSecond=29`);
    assert.deepEqual(ids(notLastRun.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const next = await api(`${listPath}?nextSecond=40`);
    assert.deepEqual(ids(next.body), ["delta-schedule"]);
  });

  it("中央値項目と入力の単語数で絞り込む", async () => {
    const median = await api(
      `${listPath}?minMedianLength=13&maxMedianLength=14`,
    );
    assert.deepEqual(ids(median.body), ["beta-schedule", "gamma-schedule"]);
    const words = await api(`${listPath}?minMessageWords=3`);
    assert.deepEqual(ids(words.body), ["beta-schedule", "delta-schedule"]);
    const fewWords = await api(`${listPath}?maxMessageWords=2`);
    assert.deepEqual(ids(fewWords.body), ["alpha-schedule", "gamma-schedule"]);
  });

  it("全区分・秒・中央値・単語数順に並べ替え、集計を返す", async () => {
    const full = await api(`${listPath}?sort=full-category`);
    assert.deepEqual(ids(full.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    assert.equal(full.body.fullCategories.length, 64);
    assert.equal(
      full.body.fullCategories.find(
        (entry) =>
          entry.fullCategory ===
          "enabled-no-error-run-edited-compact-name-compact",
      ).count,
      1,
    );
    assert.deepEqual(full.body.createdSeconds, [
      { second: 7, count: 1 },
      { second: 8, count: 1 },
      { second: 9, count: 1 },
      { second: 10, count: 1 },
    ]);
    assert.deepEqual(full.body.lastRunSeconds, [
      { second: 27, count: 1 },
      { second: 29, count: 1 },
    ]);
    assert.deepEqual(full.body.nextSeconds, [
      { second: 37, count: 1 },
      { second: 38, count: 1 },
      { second: 39, count: 1 },
      { second: 40, count: 1 },
    ]);
    const fullDesc = await api(`${listPath}?sort=full-category-desc`);
    assert.deepEqual(ids(fullDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const createdSecond = await api(`${listPath}?sort=created-second-asc`);
    assert.deepEqual(ids(createdSecond.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const updatedSecondDesc = await api(
      `${listPath}?sort=updated-second-desc`,
    );
    assert.deepEqual(ids(updatedSecondDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "alpha-schedule",
      "beta-schedule",
    ]);
    const lastRunSecondDesc = await api(
      `${listPath}?sort=last-run-second-desc`,
    );
    // 🕒 記録なしは向きによらず後ろ。同点は登録の古い順。
    assert.deepEqual(ids(lastRunSecondDesc.body), [
      "gamma-schedule",
      "alpha-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    const nextSecondDesc = await api(`${listPath}?sort=next-second-desc`);
    assert.deepEqual(ids(nextSecondDesc.body), [
      "delta-schedule",
      "gamma-schedule",
      "beta-schedule",
      "alpha-schedule",
    ]);
    const median = await api(`${listPath}?sort=median-length-asc`);
    assert.deepEqual(ids(median.body), [
      "alpha-schedule",
      "beta-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const wordsDesc = await api(`${listPath}?sort=message-words-desc`);
    assert.deepEqual(ids(wordsDesc.body), [
      "beta-schedule",
      "delta-schedule",
      "gamma-schedule",
      "alpha-schedule",
    ]);
    // 📊 集計は絞り込み前の全件から数える。
    const filtered = await api(
      `${listPath}?fullCategory=enabled-no-error-run-edited-compact-name-compact`,
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 4);
    assert.equal(
      filtered.body.fullCategories.reduce(
        (sum, entry) => sum + entry.count,
        0,
      ),
      4,
    );
    assert.deepEqual(filtered.body.createdSeconds, full.body.createdSeconds);
  });

  it("矛盾・不正な条件は 400 で返す", async () => {
    for (const query of [
      "fullCategory=enabled-error-run-edited-spaced-name-compact&excludeFullCategory=enabled-error-run-edited-spaced-name-compact",
      "fullCategory=enabled-error-run-edited-spaced-name-compact&extendedCategory=enabled-no-error-run-edited-spaced",
      "fullCategory=enabled-error-run-edited-spaced-name-compact&enabled=false",
      "fullCategory=enabled-error-run-edited-spaced-name-spaced&maxNameLength=1",
      "excludeFullCategory=enabled-error-run-edited-spaced-name-compact&extendedCategory=enabled-error-run-edited-spaced&maxNameLength=1",
      "createdSecond=9&excludeCreatedSecond=9",
      "updatedSecond=19&excludeUpdatedSecond=19",
      "lastRunSecond=29&excludeLastRunSecond=29",
      "hasLastRun=false&lastRunSecond=29",
      "hasLastRun=false&excludeLastRunSecond=27",
      "nextSecond=39&excludeNextSecond=39",
      "createdSecond=60",
      "minMedianLength=14&maxMedianLength=13",
      "minMedianLength=20&maxNameLength=10&maxMessageLength=10&maxIdLength=10",
      "minMessageWords=3&maxMessageWords=2",
      "minMessageWords=3&maxMessageLength=4",
      "minMessageWords=2&extendedCategory=enabled-error-run-edited-compact",
      "maxMessageWords=0&fullCategory=enabled-error-run-edited-spaced-name-compact",
      "fullCategory=unknown",
      "unknownParam=1",
    ]) {
      const response = await api(`${listPath}?${query}`);
      assert.equal(response.status, 400, query);
    }
  });

  it("一覧と集計に秘密値を含めない", async () => {
    const response = await api(`${listPath}?sort=full-category`);
    assert.equal(response.status, 200);
    const text = JSON.stringify(response.body);
    for (const secret of ["token", "password", "digest", "apiKey"]) {
      assert.ok(!text.includes(secret), secret);
    }
  });
});
