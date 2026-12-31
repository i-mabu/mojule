// 📋 ジョブ一覧の検索拡充5のテスト
// 条件変換・画面接続と、API の状態区分・投入／開始／終了曜日／日・合計／最長項目／レシピ ID 文字数範囲・並び順・集計を固定する。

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
const source = read("client/src/job-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeJobListFilterCount,
  emptyJobListFilters,
  jobListFilterError,
  jobListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3315;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search5-data-"));
let child;

function seedJob({
  id, status, createdAt, startedAt, finishedAt, message, recipeId,
  recipeName, actor, error, progressMessage, cancelRequested,
}) {
  return {
    id,
    recipe: {
      id: recipeId, name: recipeName, description: "検索確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    },
    message, status, createdAt,
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    progress: { percent: 50, stage: status, message: progressMessage || "進行中" },
    ...(actor ? { actor } : {}),
    ...(error ? { error } : {}),
    ...(cancelRequested ? { cancelRequested } : {}),
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "jobs.json"),
    JSON.stringify([
      seedJob({
        id: "alpha-job", status: "completed",
        createdAt: "2025-06-01T00:00:00.000Z",
        startedAt: "2025-06-01T00:00:01.000Z",
        finishedAt: "2025-06-01T00:00:03.000Z",
        message: "hi", recipeId: "a-recipe", recipeName: "A",
        actor: { kind: "member", id: "user-1", name: "Alpha", role: "owner" },
      }),
      seedJob({
        id: "beta-job", status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:05.000Z",
        finishedAt: "2026-01-03T00:00:15.000Z",
        message: "longer message here", recipeId: "long-recipe",
        recipeName: "Long Recipe Name",
        actor: { kind: "api_key", id: "key-1", name: "Beta", role: "editor" },
        error: { code: "TIMEOUT", message: "timed out" },
        progressMessage: "a very long progress message",
        cancelRequested: true,
      }),
      seedJob({
        id: "gamma-job", status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        message: "mid msg", progressMessage: "x",
        recipeId: "mid-recipe", recipeName: "Mid Recipe",
      }),
      seedJob({
        id: "delta-job", status: "completed",
        createdAt: "2024-03-01T00:00:00.000Z",
        startedAt: "2024-03-01T00:00:10.000Z",
        message: "x", recipeId: "delta-recipe", recipeName: "Delta",
        actor: { kind: "member", id: "user-2", name: "Delta", role: "viewer" },
      }),
      seedJob({
        id: "epsilon-job", status: "completed",
        createdAt: "2026-01-04T00:00:00.000Z",
        startedAt: "2026-01-04T00:00:01.000Z",
        finishedAt: "2026-01-04T00:00:02.000Z",
        message: "run", recipeId: "r", recipeName: "Run",
        progressMessage: "go", cancelRequested: true,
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
      MOJULE_JOB_RETENTION_MAX: "0",
      MOJULE_JOB_RETENTION_DAYS: "0",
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
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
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
const ids = (body) => body.jobs.map((job) => job.id);

describe("job list search 5", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      stateCategory: "finished-error-cancel-requested",
      excludeStateCategory: "active-no-error-no-cancel",
      createdWeekday: "0", excludeCreatedWeekday: "6",
      startedWeekday: "5", excludeStartedWeekday: "0",
      finishedWeekday: "6", excludeFinishedWeekday: "0",
      createdDay: "1", excludeCreatedDay: "3",
      startedDay: "2", excludeStartedDay: "4",
      finishedDay: "3", excludeFinishedDay: "1",
      minTotalLength: "6", maxTotalLength: "72",
      minLongestLength: "3", maxLongestLength: "28",
      minRecipeIdLength: "1", maxRecipeIdLength: "12",
      sort: "state-category",
    });
    for (const [name, value] of [
      ["stateCategory", "finished-error-cancel-requested"],
      ["excludeStateCategory", "active-no-error-no-cancel"],
      ["createdWeekday", "0"], ["excludeCreatedWeekday", "6"],
      ["startedWeekday", "5"], ["excludeStartedWeekday", "0"],
      ["finishedWeekday", "6"], ["excludeFinishedWeekday", "0"],
      ["createdDay", "1"], ["excludeCreatedDay", "3"],
      ["startedDay", "2"], ["excludeStartedDay", "4"],
      ["finishedDay", "3"], ["excludeFinishedDay", "1"],
      ["minTotalLength", "6"], ["maxTotalLength", "72"],
      ["minLongestLength", "3"], ["maxLongestLength", "28"],
      ["minRecipeIdLength", "1"], ["maxRecipeIdLength", "12"],
      ["sort", "state-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        stateCategory: "finished-error-cancel-requested",
        createdWeekday: "0",
        minTotalLength: "6", maxTotalLength: "72",
        sort: "state-category",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ stateCategory: "finished-error-no-cancel", excludeStateCategory: "finished-error-no-cancel" }, "overlap"],
      [{ stateCategory: "active-no-error-no-cancel", lifecycle: "finished" }, "state-category"],
      [{ stateCategory: "finished-no-error-no-cancel", errorCode: "TIMEOUT" }, "state-category"],
      [{ stateCategory: "finished-error-no-cancel", category: "finished-no-error" }, "state-category"],
      [{ excludeStateCategory: "finished-error-cancel-requested", category: "finished-error", cancelRequest: "requested" }, "state-category"],
      [{ createdWeekday: "0", excludeCreatedWeekday: "0" }, "overlap"],
      [{ createdMonth: "2026-02", createdDay: "30" }, "overlap"],
      [{ startedPresence: "without", startedWeekday: "0" }, "presence"],
      [{ finishedPresence: "without", excludeFinishedDay: "1" }, "presence"],
      [{ minTotalLength: "10", maxTotalLength: "2" }, "length"],
      [{ minMessageLength: "10", maxTotalLength: "5" }, "length"],
      [{ minLongestLength: "10", maxTotalLength: "5" }, "length"],
      [{ recipeId: "r", minRecipeIdLength: "2" }, "length"],
    ])
      assert.equal(
        jobListFilterError({ ...emptyJobListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
    // 🗓️ うるう年の2月29日は矛盾ではない。
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters, createdMonth: "2024-02", createdDay: "29",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの状態区分で絞り込み",
      "状態区分すべて",
      "ジョブの除外状態区分で絞り込み",
      "除外状態区分なし",
      "ジョブの投入曜日で絞り込み",
      "投入曜日すべて",
      "ジョブの除外投入曜日で絞り込み",
      "除外投入曜日なし",
      "ジョブの開始曜日で絞り込み",
      "開始曜日すべて",
      "ジョブの除外開始曜日で絞り込み",
      "除外開始曜日なし",
      "ジョブの終了曜日で絞り込み",
      "終了曜日すべて",
      "ジョブの除外終了曜日で絞り込み",
      "除外終了曜日なし",
      "ジョブの投入日で絞り込み",
      "投入日すべて",
      "ジョブの除外投入日で絞り込み",
      "除外投入日なし",
      "ジョブの開始日で絞り込み",
      "開始日すべて",
      "ジョブの除外開始日で絞り込み",
      "除外開始日なし",
      "ジョブの終了日で絞り込み",
      "終了日すべて",
      "ジョブの除外終了日で絞り込み",
      "除外終了日なし",
      "ジョブの最小合計文字数",
      "合計文字数 ≥",
      "ジョブの最大合計文字数",
      "合計文字数 ≤",
      "ジョブの最小最長項目文字数",
      "最長項目文字数 ≥",
      "ジョブの最大最長項目文字数",
      "最長項目文字数 ≤",
      "ジョブの最小レシピID文字数",
      "レシピID文字数 ≥",
      "ジョブの最大レシピID文字数",
      "レシピID文字数 ≤",
      "実行中・待機中／エラーなし／キャンセル要求なし",
      "実行中・待機中／エラーなし／キャンセル要求あり",
      "実行中・待機中／エラーあり／キャンセル要求なし",
      "実行中・待機中／エラーあり／キャンセル要求あり",
      "終了済み／エラーなし／キャンセル要求なし",
      "終了済み／エラーなし／キャンセル要求あり",
      "終了済み／エラーあり／キャンセル要求なし",
      "終了済み／エラーあり／キャンセル要求あり",
      "状態区分と他の条件が矛盾しています。",
      "状態区分順",
      "状態区分逆順",
      "投入曜日の早い順",
      "投入曜日の遅い順",
      "開始曜日の早い順",
      "開始曜日の遅い順",
      "終了曜日の早い順",
      "終了曜日の遅い順",
      "投入日の早い順",
      "投入日の遅い順",
      "開始日の早い順",
      "開始日の遅い順",
      "終了日の早い順",
      "終了日の遅い順",
      "合計の短い順",
      "合計の長い順",
      "最長項目の短い順",
      "最長項目の長い順",
      "レシピIDの短い順",
      "レシピIDの長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("状態区分と除外状態区分で絞り込む", async () => {
    const state = await api(
      "/api/jobs?stateCategory=finished-error-cancel-requested",
    );
    assert.deepEqual(ids(state.body), ["beta-job"]);
    const active = await api(
      "/api/jobs?stateCategory=finished-no-error-cancel-requested",
    );
    assert.deepEqual(ids(active.body), ["epsilon-job"]);
    const exclude = await api(
      "/api/jobs?excludeStateCategory=finished-no-error-no-cancel",
    );
    assert.deepEqual(ids(exclude.body), ["epsilon-job", "beta-job"]);
  });

  it("投入・開始・終了曜日と日で絞り込む", async () => {
    // 🗓️ 2025-06-01 と 2026-01-04 は日曜、2026-01-03 は土曜。
    const sunday = await api("/api/jobs?createdWeekday=0");
    assert.deepEqual(ids(sunday.body), ["epsilon-job", "alpha-job"]);
    const excludeSaturday = await api("/api/jobs?excludeCreatedWeekday=6");
    assert.deepEqual(ids(excludeSaturday.body), [
      "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const startedFriday = await api("/api/jobs?startedWeekday=5");
    assert.deepEqual(ids(startedFriday.body), ["delta-job"]);
    // 🚫 開始記録のない gamma は除外曜日では残る。
    const excludeStartedSunday = await api(
      "/api/jobs?excludeStartedWeekday=0",
    );
    assert.deepEqual(ids(excludeStartedSunday.body), [
      "beta-job", "gamma-job", "delta-job",
    ]);
    const finishedSaturday = await api("/api/jobs?finishedWeekday=6");
    assert.deepEqual(ids(finishedSaturday.body), ["beta-job"]);
    const createdDay = await api("/api/jobs?createdDay=1");
    assert.deepEqual(ids(createdDay.body), ["alpha-job", "delta-job"]);
    const excludeCreatedDay = await api("/api/jobs?excludeCreatedDay=1");
    assert.deepEqual(ids(excludeCreatedDay.body), [
      "epsilon-job", "beta-job", "gamma-job",
    ]);
    const startedDay = await api("/api/jobs?startedDay=4");
    assert.deepEqual(ids(startedDay.body), ["epsilon-job"]);
    const finishedDay = await api("/api/jobs?finishedDay=3");
    assert.deepEqual(ids(finishedDay.body), ["beta-job"]);
    const excludeFinishedDay = await api("/api/jobs?excludeFinishedDay=3");
    assert.deepEqual(ids(excludeFinishedDay.body), [
      "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
  });

  it("合計・最長項目・レシピ ID の文字数範囲で絞り込む", async () => {
    const total = await api("/api/jobs?minTotalLength=9&maxTotalLength=18");
    assert.deepEqual(ids(total.body), ["gamma-job", "delta-job"]);
    const longest = await api(
      "/api/jobs?minLongestLength=10&maxLongestLength=28",
    );
    assert.deepEqual(ids(longest.body), ["beta-job", "gamma-job"]);
    const recipeId = await api(
      "/api/jobs?minRecipeIdLength=11&maxRecipeIdLength=12",
    );
    assert.deepEqual(ids(recipeId.body), ["beta-job", "delta-job"]);
  });

  it("新しい並び順で並べ、記録なしは末尾に置く", async () => {
    const byState = await api("/api/jobs?sort=state-category");
    assert.deepEqual(ids(byState.body), [
      "gamma-job", "alpha-job", "delta-job", "epsilon-job", "beta-job",
    ]);
    const byStateDesc = await api("/api/jobs?sort=state-category-desc");
    assert.deepEqual(ids(byStateDesc.body), [
      "beta-job", "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const createdWeekday = await api("/api/jobs?sort=created-weekday-asc");
    assert.deepEqual(ids(createdWeekday.body), [
      "epsilon-job", "alpha-job", "gamma-job", "delta-job", "beta-job",
    ]);
    const startedWeekdayDesc = await api(
      "/api/jobs?sort=started-weekday-desc",
    );
    assert.deepEqual(ids(startedWeekdayDesc.body), [
      "beta-job", "delta-job", "epsilon-job", "alpha-job", "gamma-job",
    ]);
    const finishedDayAsc = await api("/api/jobs?sort=finished-day-asc");
    assert.deepEqual(ids(finishedDayAsc.body), [
      "alpha-job", "beta-job", "epsilon-job", "gamma-job", "delta-job",
    ]);
    const totalAsc = await api("/api/jobs?sort=total-length-asc");
    assert.deepEqual(ids(totalAsc.body), [
      "alpha-job", "epsilon-job", "delta-job", "gamma-job", "beta-job",
    ]);
    const longestDesc = await api("/api/jobs?sort=longest-length-desc");
    assert.deepEqual(ids(longestDesc.body), [
      "beta-job", "gamma-job", "delta-job", "epsilon-job", "alpha-job",
    ]);
    const recipeIdAsc = await api("/api/jobs?sort=recipe-id-length-asc");
    assert.deepEqual(ids(recipeIdAsc.body), [
      "epsilon-job", "alpha-job", "gamma-job", "beta-job", "delta-job",
    ]);
    for (const sort of [
      "created-weekday-desc", "started-weekday-asc",
      "finished-weekday-asc", "finished-weekday-desc",
      "created-day-asc", "created-day-desc",
      "started-day-asc", "started-day-desc", "finished-day-desc",
      "total-length-desc", "longest-length-asc", "recipe-id-length-desc",
    ]) {
      const sorted = await api(`/api/jobs?sort=${sort}`);
      assert.equal(sorted.status, 200, sort);
      assert.equal(sorted.body.total, 5, sort);
    }
  });

  it("集計と全件数は絞り込み前から数える", async () => {
    const filtered = await api(
      "/api/jobs?stateCategory=finished-error-cancel-requested",
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 5);
    assert.deepEqual(filtered.body.stateCategories, [
      { stateCategory: "active-no-error-no-cancel", count: 0 },
      { stateCategory: "active-no-error-cancel-requested", count: 0 },
      { stateCategory: "active-error-no-cancel", count: 0 },
      { stateCategory: "active-error-cancel-requested", count: 0 },
      { stateCategory: "finished-no-error-no-cancel", count: 3 },
      { stateCategory: "finished-no-error-cancel-requested", count: 1 },
      { stateCategory: "finished-error-no-cancel", count: 0 },
      { stateCategory: "finished-error-cancel-requested", count: 1 },
    ]);
    assert.deepEqual(filtered.body.createdWeekdays, [
      { weekday: 0, count: 2 },
      { weekday: 5, count: 2 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(filtered.body.startedWeekdays, [
      { weekday: 0, count: 2 },
      { weekday: 5, count: 1 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(filtered.body.finishedWeekdays, [
      { weekday: 0, count: 2 },
      { weekday: 6, count: 1 },
    ]);
    assert.deepEqual(filtered.body.createdDays, [
      { day: 1, count: 2 },
      { day: 2, count: 1 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
    ]);
    assert.deepEqual(filtered.body.startedDays, [
      { day: 1, count: 2 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
    ]);
    assert.deepEqual(filtered.body.finishedDays, [
      { day: 1, count: 1 },
      { day: 3, count: 1 },
      { day: 4, count: 1 },
    ]);
  });

  it("不正・矛盾した条件は 400 を返す", async () => {
    for (const query of [
      "stateCategory=finished-error-no-cancel&excludeStateCategory=finished-error-no-cancel",
      "stateCategory=active-no-error-no-cancel&lifecycle=finished",
      "stateCategory=finished-no-error-no-cancel&errorCode=TIMEOUT",
      "excludeStateCategory=finished-error-cancel-requested&category=finished-error&cancelRequested=true",
      "createdWeekday=0&excludeCreatedWeekday=0",
      "createdWeekday=7",
      "createdDay=0",
      "createdMonth=2026-02&createdDay=30",
      "hasStarted=false&startedWeekday=0",
      "hasFinished=false&excludeFinishedDay=1",
      "minTotalLength=10&maxTotalLength=2",
      "minMessageLength=10&maxTotalLength=5",
      "minLongestLength=10&maxTotalLength=5",
      "recipeId=r&minRecipeIdLength=2",
      "sort=unknown",
    ]) {
      const response = await api(`/api/jobs?${query}`);
      assert.equal(response.status, 400, query);
    }
    const leap = await api("/api/jobs?createdMonth=2024-02&createdDay=29");
    assert.equal(leap.status, 200);
  });
});
