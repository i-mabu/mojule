// 📋 ジョブ一覧の検索拡充6のテスト
// 条件変換・画面接続と、API の詳細区分・投入／開始／終了時・合計（ID含む）／最短項目文字数範囲・並び順・集計を固定する。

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
const PORT = 3324;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search6-data-"));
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
        createdAt: "2025-06-01T03:00:00.000Z",
        startedAt: "2025-06-01T04:00:01.000Z",
        finishedAt: "2025-06-01T05:00:03.000Z",
        message: "hi", recipeId: "a-recipe", recipeName: "A",
        actor: { kind: "member", id: "user-1", name: "Alpha", role: "owner" },
      }),
      seedJob({
        id: "beta-job", status: "failed",
        createdAt: "2026-01-03T10:00:00.000Z",
        startedAt: "2026-01-03T11:00:05.000Z",
        finishedAt: "2026-01-03T12:00:15.000Z",
        message: "longer message here", recipeId: "long-recipe",
        recipeName: "Long Recipe Name",
        actor: { kind: "api_key", id: "key-1", name: "Beta", role: "editor" },
        error: { code: "TIMEOUT", message: "timed out" },
        progressMessage: "a very long progress message",
        cancelRequested: true,
      }),
      seedJob({
        id: "gamma-job", status: "cancelled",
        createdAt: "2026-01-02T03:00:00.000Z",
        message: "mid msg", progressMessage: "x",
        recipeId: "mid-recipe", recipeName: "Mid Recipe",
      }),
      seedJob({
        id: "delta-job", status: "completed",
        createdAt: "2024-03-01T20:00:00.000Z",
        startedAt: "2024-03-01T21:00:10.000Z",
        message: "x", recipeId: "delta-recipe", recipeName: "Delta",
        actor: { kind: "member", id: "user-2", name: "Delta", role: "viewer" },
      }),
      seedJob({
        id: "epsilon-job", status: "completed",
        createdAt: "2026-01-04T10:00:00.000Z",
        startedAt: "2026-01-04T10:00:01.000Z",
        finishedAt: "2026-01-04T11:00:02.000Z",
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

describe("job list search 6", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      detailCategory: "finished-error-cancel-requested-actor",
      excludeDetailCategory: "active-no-error-no-cancel-no-actor",
      createdHour: "3", excludeCreatedHour: "10",
      startedHour: "4", excludeStartedHour: "11",
      finishedHour: "5", excludeFinishedHour: "12",
      minCombinedLength: "18", maxCombinedLength: "54",
      minShortestLength: "1", maxShortestLength: "8",
      sort: "detail-category",
    });
    for (const [name, value] of [
      ["detailCategory", "finished-error-cancel-requested-actor"],
      ["excludeDetailCategory", "active-no-error-no-cancel-no-actor"],
      ["createdHour", "3"], ["excludeCreatedHour", "10"],
      ["startedHour", "4"], ["excludeStartedHour", "11"],
      ["finishedHour", "5"], ["excludeFinishedHour", "12"],
      ["minCombinedLength", "18"], ["maxCombinedLength", "54"],
      ["minShortestLength", "1"], ["maxShortestLength", "8"],
      ["sort", "detail-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        detailCategory: "finished-error-cancel-requested-actor",
        createdHour: "3",
        minCombinedLength: "18", maxCombinedLength: "54",
        sort: "detail-category",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ detailCategory: "finished-error-no-cancel-actor", excludeDetailCategory: "finished-error-no-cancel-actor" }, "overlap"],
      [{ detailCategory: "active-no-error-no-cancel-actor", lifecycle: "finished" }, "detail-category"],
      [{ detailCategory: "finished-no-error-no-cancel-actor", errorCode: "TIMEOUT" }, "detail-category"],
      [{ detailCategory: "finished-error-no-cancel-actor", category: "finished-no-error" }, "detail-category"],
      [{ detailCategory: "finished-error-no-cancel-actor", stateCategory: "finished-error-cancel-requested" }, "detail-category"],
      [{ detailCategory: "finished-no-error-no-cancel-no-actor", actorKind: "member" }, "detail-category"],
      [{ detailCategory: "finished-no-error-no-cancel-no-actor", actorRole: "owner" }, "detail-category"],
      [{ excludeDetailCategory: "finished-error-cancel-requested-actor", stateCategory: "finished-error-cancel-requested", actorKind: "member" }, "detail-category"],
      [{ createdHour: "3", excludeCreatedHour: "3" }, "overlap"],
      [{ startedPresence: "without", startedHour: "4" }, "presence"],
      [{ finishedPresence: "without", excludeFinishedHour: "5" }, "presence"],
      [{ minCombinedLength: "10", maxCombinedLength: "2" }, "length"],
      [{ minMessageLength: "10", maxCombinedLength: "5" }, "length"],
      [{ minShortestLength: "10", maxCombinedLength: "20" }, "length"],
      [{ minCombinedLength: "50", maxShortestLength: "10" }, "length"],
    ])
      assert.equal(
        jobListFilterError({ ...emptyJobListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
    // 👥 実行者記録なしと unknown は矛盾ではない。
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        detailCategory: "finished-no-error-no-cancel-no-actor",
        actorKind: "unknown",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの詳細区分で絞り込み",
      "詳細区分すべて",
      "ジョブの除外詳細区分で絞り込み",
      "除外詳細区分なし",
      "ジョブの投入時で絞り込み",
      "投入時すべて",
      "ジョブの除外投入時で絞り込み",
      "除外投入時なし",
      "ジョブの開始時で絞り込み",
      "開始時すべて",
      "ジョブの除外開始時で絞り込み",
      "除外開始時なし",
      "ジョブの終了時で絞り込み",
      "終了時すべて",
      "ジョブの除外終了時で絞り込み",
      "除外終了時なし",
      "ジョブの入力とレシピ名とIDとレシピIDの合計最小文字数",
      "合計（ID含む）文字数 ≥",
      "ジョブの入力とレシピ名とIDとレシピIDの合計最大文字数",
      "合計（ID含む）文字数 ≤",
      "ジョブの最短項目の最小文字数",
      "最短項目文字数 ≥",
      "ジョブの最短項目の最大文字数",
      "最短項目文字数 ≤",
      "実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり",
      "終了済み／エラーあり／キャンセル要求あり／実行者記録なし",
      "詳細区分と他の条件が矛盾しています。",
      "詳細区分順",
      "詳細区分逆順",
      "投入時の早い順",
      "投入時の遅い順",
      "開始時の早い順",
      "開始時の遅い順",
      "終了時の早い順",
      "終了時の遅い順",
      "合計（ID含む）の短い順",
      "合計（ID含む）の長い順",
      "最短項目の短い順",
      "最短項目の長い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("詳細区分と除外詳細区分で絞り込む", async () => {
    const detail = await api(
      "/api/jobs?detailCategory=finished-error-cancel-requested-actor",
    );
    assert.deepEqual(ids(detail.body), ["beta-job"]);
    const noActor = await api(
      "/api/jobs?detailCategory=finished-no-error-no-cancel-no-actor",
    );
    assert.deepEqual(ids(noActor.body), ["gamma-job"]);
    const exclude = await api(
      "/api/jobs?excludeDetailCategory=finished-no-error-no-cancel-actor",
    );
    assert.deepEqual(ids(exclude.body), ["epsilon-job", "beta-job", "gamma-job"]);
  });

  it("投入・開始・終了時で絞り込む", async () => {
    const created = await api("/api/jobs?createdHour=3");
    assert.deepEqual(ids(created.body), ["gamma-job", "alpha-job"]);
    const excludeCreated = await api("/api/jobs?excludeCreatedHour=3");
    assert.deepEqual(ids(excludeCreated.body), [
      "epsilon-job", "beta-job", "delta-job",
    ]);
    const started = await api("/api/jobs?startedHour=10");
    assert.deepEqual(ids(started.body), ["epsilon-job"]);
    // 🕒 開始記録のない gamma は除外開始時では残る。
    const excludeStarted = await api("/api/jobs?excludeStartedHour=10");
    assert.deepEqual(ids(excludeStarted.body), [
      "beta-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const finished = await api("/api/jobs?finishedHour=12");
    assert.deepEqual(ids(finished.body), ["beta-job"]);
    const excludeFinished = await api("/api/jobs?excludeFinishedHour=12");
    assert.deepEqual(ids(excludeFinished.body), [
      "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
  });

  it("合計（ID含む）・最短項目の文字数範囲で絞り込む", async () => {
    const combined = await api(
      "/api/jobs?minCombinedLength=20&maxCombinedLength=36",
    );
    assert.deepEqual(ids(combined.body), ["gamma-job", "alpha-job", "delta-job"]);
    const shortest = await api(
      "/api/jobs?minShortestLength=7&maxShortestLength=8",
    );
    assert.deepEqual(ids(shortest.body), ["beta-job", "gamma-job"]);
  });

  it("新しい並び順で並べ、記録なしは末尾に置く", async () => {
    const byDetail = await api("/api/jobs?sort=detail-category");
    assert.deepEqual(ids(byDetail.body), [
      "alpha-job", "delta-job", "gamma-job", "epsilon-job", "beta-job",
    ]);
    const byDetailDesc = await api("/api/jobs?sort=detail-category-desc");
    assert.deepEqual(ids(byDetailDesc.body), [
      "beta-job", "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const createdHour = await api("/api/jobs?sort=created-hour-asc");
    assert.deepEqual(ids(createdHour.body), [
      "gamma-job", "alpha-job", "epsilon-job", "beta-job", "delta-job",
    ]);
    const startedHour = await api("/api/jobs?sort=started-hour-asc");
    assert.deepEqual(ids(startedHour.body), [
      "alpha-job", "epsilon-job", "beta-job", "delta-job", "gamma-job",
    ]);
    const finishedHourDesc = await api("/api/jobs?sort=finished-hour-desc");
    assert.deepEqual(ids(finishedHourDesc.body), [
      "beta-job", "epsilon-job", "alpha-job", "gamma-job", "delta-job",
    ]);
    const combinedAsc = await api("/api/jobs?sort=combined-length-asc");
    assert.deepEqual(ids(combinedAsc.body), [
      "epsilon-job", "alpha-job", "delta-job", "gamma-job", "beta-job",
    ]);
    const shortestDesc = await api("/api/jobs?sort=shortest-length-desc");
    assert.deepEqual(ids(shortestDesc.body), [
      "beta-job", "gamma-job", "epsilon-job", "alpha-job", "delta-job",
    ]);
    for (const sort of [
      "created-hour-desc", "started-hour-desc", "finished-hour-asc",
      "combined-length-desc", "shortest-length-asc",
    ]) {
      const sorted = await api(`/api/jobs?sort=${sort}`);
      assert.equal(sorted.status, 200, sort);
      assert.equal(sorted.body.total, 5, sort);
    }
  });

  it("集計と全件数は絞り込み前から数える", async () => {
    const filtered = await api(
      "/api/jobs?detailCategory=finished-error-cancel-requested-actor",
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 5);
    assert.equal(filtered.body.detailCategories.length, 16);
    assert.deepEqual(
      filtered.body.detailCategories.filter((entry) => entry.count > 0),
      [
        { detailCategory: "finished-no-error-no-cancel-actor", count: 2 },
        { detailCategory: "finished-no-error-no-cancel-no-actor", count: 1 },
        { detailCategory: "finished-no-error-cancel-requested-no-actor", count: 1 },
        { detailCategory: "finished-error-cancel-requested-actor", count: 1 },
      ],
    );
    assert.deepEqual(filtered.body.createdHours, [
      { hour: 3, count: 2 },
      { hour: 10, count: 2 },
      { hour: 20, count: 1 },
    ]);
    assert.deepEqual(filtered.body.startedHours, [
      { hour: 4, count: 1 },
      { hour: 10, count: 1 },
      { hour: 11, count: 1 },
      { hour: 21, count: 1 },
    ]);
    assert.deepEqual(filtered.body.finishedHours, [
      { hour: 5, count: 1 },
      { hour: 11, count: 1 },
      { hour: 12, count: 1 },
    ]);
    // 📖 レシピ本体は一覧に含まれない。
    assert.equal(filtered.body.jobs[0].recipe, undefined);
  });

  it("不正・矛盾した条件は 400 を返す", async () => {
    for (const query of [
      "detailCategory=finished-error-no-cancel-actor&excludeDetailCategory=finished-error-no-cancel-actor",
      "detailCategory=active-no-error-no-cancel-actor&lifecycle=finished",
      "detailCategory=finished-no-error-no-cancel-actor&errorCode=TIMEOUT",
      "detailCategory=finished-no-error-no-cancel-no-actor&actorKind=member",
      "detailCategory=finished-no-error-no-cancel-no-actor&actorRole=owner",
      "excludeDetailCategory=finished-error-cancel-requested-actor&stateCategory=finished-error-cancel-requested&actorKind=member",
      "createdHour=3&excludeCreatedHour=3",
      "createdHour=24",
      "hasStarted=false&startedHour=4",
      "hasFinished=false&excludeFinishedHour=5",
      "minCombinedLength=10&maxCombinedLength=2",
      "minMessageLength=10&maxCombinedLength=5",
      "minShortestLength=10&maxCombinedLength=20",
      "minCombinedLength=50&maxShortestLength=10",
      "unknown=1",
      "sort=unknown",
    ]) {
      const response = await api(`/api/jobs?${query}`);
      assert.equal(response.status, 400, query);
    }
    const unknownActor = await api(
      "/api/jobs?detailCategory=finished-no-error-no-cancel-no-actor&actorKind=unknown",
    );
    assert.equal(unknownActor.status, 200);
    assert.deepEqual(ids(unknownActor.body), ["gamma-job"]);
  });
});
