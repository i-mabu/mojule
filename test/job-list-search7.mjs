// 📋 ジョブ一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の拡張区分・投入／開始／終了分・文字数差範囲・並び順・集計を固定する。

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
const PORT = 3335;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search7-data-"));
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
        createdAt: "2025-06-01T03:10:00.000Z",
        startedAt: "2025-06-01T04:11:01.000Z",
        finishedAt: "2025-06-01T05:12:03.000Z",
        message: "hi", recipeId: "a-recipe", recipeName: "A",
        actor: { kind: "member", id: "user-1", name: "Alpha", role: "owner" },
      }),
      seedJob({
        id: "beta-job", status: "failed",
        createdAt: "2026-01-03T10:20:00.000Z",
        startedAt: "2026-01-03T11:21:05.000Z",
        finishedAt: "2026-01-03T12:22:15.000Z",
        message: "longer message here", recipeId: "long-recipe",
        recipeName: "Long Recipe Name",
        actor: { kind: "api_key", id: "key-1", name: "Beta", role: "editor" },
        error: { code: "TIMEOUT", message: "timed out" },
        progressMessage: "a very long progress message",
        cancelRequested: true,
      }),
      seedJob({
        id: "gamma-job", status: "cancelled",
        createdAt: "2026-01-02T03:10:00.000Z",
        message: "mid msg", progressMessage: "x",
        recipeId: "mid-recipe", recipeName: "Mid Recipe",
      }),
      seedJob({
        id: "delta-job", status: "completed",
        createdAt: "2024-03-01T20:30:00.000Z",
        startedAt: "2024-03-01T21:31:10.000Z",
        message: "x", recipeId: "delta-recipe", recipeName: "Delta",
        actor: { kind: "member", id: "user-2", name: "Delta", role: "viewer" },
      }),
      seedJob({
        id: "epsilon-job", status: "completed",
        createdAt: "2026-01-04T10:20:00.000Z",
        startedAt: "2026-01-04T10:21:01.000Z",
        finishedAt: "2026-01-04T11:22:02.000Z",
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

describe("job list search 7", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      extendedCategory: "finished-error-cancel-requested-actor-spaced",
      excludeExtendedCategory: "active-no-error-no-cancel-no-actor-compact",
      createdMinute: "10", excludeCreatedMinute: "20",
      startedMinute: "21", excludeStartedMinute: "11",
      finishedMinute: "22", excludeFinishedMinute: "12",
      minLengthSpread: "8", maxLengthSpread: "11",
      sort: "extended-category",
    });
    for (const [name, value] of [
      ["extendedCategory", "finished-error-cancel-requested-actor-spaced"],
      ["excludeExtendedCategory", "active-no-error-no-cancel-no-actor-compact"],
      ["createdMinute", "10"], ["excludeCreatedMinute", "20"],
      ["startedMinute", "21"], ["excludeStartedMinute", "11"],
      ["finishedMinute", "22"], ["excludeFinishedMinute", "12"],
      ["minLengthSpread", "8"], ["maxLengthSpread", "11"],
      ["sort", "extended-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        extendedCategory: "finished-error-cancel-requested-actor-spaced",
        createdMinute: "10",
        minLengthSpread: "8", maxLengthSpread: "11",
        sort: "extended-category",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ extendedCategory: "finished-error-no-cancel-actor-spaced", excludeExtendedCategory: "finished-error-no-cancel-actor-spaced" }, "extended-category"],
      [{ extendedCategory: "active-no-error-no-cancel-actor-compact", lifecycle: "finished" }, "extended-category"],
      [{ extendedCategory: "finished-no-error-no-cancel-actor-compact", errorCode: "TIMEOUT" }, "extended-category"],
      [{ extendedCategory: "finished-error-no-cancel-actor-spaced", category: "finished-no-error" }, "extended-category"],
      [{ extendedCategory: "finished-error-no-cancel-actor-spaced", stateCategory: "finished-error-cancel-requested" }, "extended-category"],
      [{ extendedCategory: "finished-no-error-no-cancel-no-actor-spaced", actorKind: "member" }, "extended-category"],
      [{ extendedCategory: "finished-no-error-no-cancel-no-actor-spaced", actorRole: "owner" }, "extended-category"],
      [{ extendedCategory: "finished-no-error-no-cancel-actor-spaced", maxMessageLength: "1" }, "extended-category"],
      [{ excludeExtendedCategory: "finished-no-error-no-cancel-actor-compact", detailCategory: "finished-no-error-no-cancel-actor", maxMessageLength: "1" }, "extended-category"],
      [{ createdMinute: "10", excludeCreatedMinute: "10" }, "created-minute"],
      [{ startedMinute: "21", excludeStartedMinute: "21" }, "started-minute"],
      [{ startedPresence: "without", startedMinute: "21" }, "started-minute"],
      [{ finishedPresence: "without", excludeFinishedMinute: "22" }, "finished-minute"],
      [{ minLengthSpread: "10", maxLengthSpread: "2" }, "length-spread"],
      [{ minLengthSpread: "50", maxCombinedLength: "20" }, "length-spread"],
      [{ minMessageLength: "20", maxLengthSpread: "5", maxRecipeNameLength: "5", maxIdLength: "5", maxRecipeIdLength: "5" }, "length-spread"],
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
        extendedCategory: "finished-no-error-no-cancel-no-actor-spaced",
        actorKind: "unknown",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの拡張区分で絞り込み",
      "拡張区分すべて",
      "ジョブの除外拡張区分で絞り込み",
      "除外拡張区分なし",
      "ジョブの投入分で絞り込み",
      "投入分すべて",
      "ジョブの除外投入分で絞り込み",
      "除外投入分なし",
      "ジョブの開始分で絞り込み",
      "開始分すべて",
      "ジョブの除外開始分で絞り込み",
      "除外開始分なし",
      "ジョブの終了分で絞り込み",
      "終了分すべて",
      "ジョブの除外終了分で絞り込み",
      "除外終了分なし",
      "ジョブの文字数差の最小値",
      "文字数差の最小値",
      "ジョブの文字数差の最大値",
      "文字数差の最大値",
      "実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり",
      "終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし",
      "拡張区分と他の条件が矛盾しています。",
      "投入分と除外投入分は違うものにしてください。",
      "開始分と除外開始分・開始記録の条件を確認してください。",
      "終了分と除外終了分・終了記録の条件を確認してください。",
      "文字数差の範囲と個別の文字数範囲を確認してください。",
      "拡張区分順",
      "拡張区分逆順",
      "投入分の早い順",
      "投入分の遅い順",
      "開始分の早い順",
      "開始分の遅い順",
      "終了分の早い順",
      "終了分の遅い順",
      "文字数差の小さい順",
      "文字数差の大きい順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    // 🧹 参加分の並び順はメンバー一覧の選択肢だけに残っている。
    assert.equal(app.split('value="joined-minute-asc"').length - 1, 1);
  });

  it("拡張区分と除外拡張区分で絞り込む", async () => {
    const extended = await api(
      "/api/jobs?extendedCategory=finished-error-cancel-requested-actor-spaced",
    );
    assert.deepEqual(ids(extended.body), ["beta-job"]);
    const spaced = await api(
      "/api/jobs?extendedCategory=finished-no-error-no-cancel-no-actor-spaced",
    );
    assert.deepEqual(ids(spaced.body), ["gamma-job"]);
    const exclude = await api(
      "/api/jobs?excludeExtendedCategory=finished-no-error-no-cancel-actor-compact",
    );
    assert.deepEqual(ids(exclude.body), ["epsilon-job", "beta-job", "gamma-job"]);
  });

  it("投入・開始・終了分で絞り込む", async () => {
    const created = await api("/api/jobs?createdMinute=10");
    assert.deepEqual(ids(created.body), ["gamma-job", "alpha-job"]);
    const excludeCreated = await api("/api/jobs?excludeCreatedMinute=10");
    assert.deepEqual(ids(excludeCreated.body), [
      "epsilon-job", "beta-job", "delta-job",
    ]);
    const started = await api("/api/jobs?startedMinute=21");
    assert.deepEqual(ids(started.body), ["epsilon-job", "beta-job"]);
    // 🕒 開始記録のない gamma は除外開始分では残る。
    const excludeStarted = await api("/api/jobs?excludeStartedMinute=21");
    assert.deepEqual(ids(excludeStarted.body), [
      "gamma-job", "alpha-job", "delta-job",
    ]);
    const finished = await api("/api/jobs?finishedMinute=22");
    assert.deepEqual(ids(finished.body), ["epsilon-job", "beta-job"]);
    const excludeFinished = await api("/api/jobs?excludeFinishedMinute=22");
    assert.deepEqual(ids(excludeFinished.body), [
      "gamma-job", "alpha-job", "delta-job",
    ]);
  });

  it("文字数差の範囲で絞り込む", async () => {
    const spread = await api(
      "/api/jobs?minLengthSpread=8&maxLengthSpread=10",
    );
    assert.deepEqual(ids(spread.body), ["epsilon-job", "alpha-job"]);
    const large = await api("/api/jobs?minLengthSpread=11");
    assert.deepEqual(ids(large.body), ["beta-job", "delta-job"]);
  });

  it("新しい並び順で並べ、記録なしは末尾に置く", async () => {
    const byExtended = await api("/api/jobs?sort=extended-category");
    assert.deepEqual(ids(byExtended.body), [
      "alpha-job", "delta-job", "gamma-job", "epsilon-job", "beta-job",
    ]);
    const byExtendedDesc = await api("/api/jobs?sort=extended-category-desc");
    assert.deepEqual(ids(byExtendedDesc.body), [
      "beta-job", "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const createdMinute = await api("/api/jobs?sort=created-minute-asc");
    assert.deepEqual(ids(createdMinute.body), [
      "gamma-job", "alpha-job", "epsilon-job", "beta-job", "delta-job",
    ]);
    const startedMinute = await api("/api/jobs?sort=started-minute-asc");
    assert.deepEqual(ids(startedMinute.body), [
      "alpha-job", "epsilon-job", "beta-job", "delta-job", "gamma-job",
    ]);
    const finishedMinuteDesc = await api(
      "/api/jobs?sort=finished-minute-desc",
    );
    assert.deepEqual(ids(finishedMinuteDesc.body), [
      "epsilon-job", "beta-job", "alpha-job", "gamma-job", "delta-job",
    ]);
    const spreadAsc = await api("/api/jobs?sort=length-spread-asc");
    assert.deepEqual(ids(spreadAsc.body), [
      "gamma-job", "alpha-job", "epsilon-job", "beta-job", "delta-job",
    ]);
    const spreadDesc = await api("/api/jobs?sort=length-spread-desc");
    assert.deepEqual(ids(spreadDesc.body), [
      "beta-job", "delta-job", "epsilon-job", "alpha-job", "gamma-job",
    ]);
    for (const sort of [
      "created-minute-desc", "started-minute-desc", "finished-minute-asc",
    ]) {
      const sorted = await api(`/api/jobs?sort=${sort}`);
      assert.equal(sorted.status, 200, sort);
      assert.equal(sorted.body.total, 5, sort);
    }
  });

  it("集計と全件数は絞り込み前から数える", async () => {
    const filtered = await api(
      "/api/jobs?extendedCategory=finished-error-cancel-requested-actor-spaced",
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 5);
    assert.equal(filtered.body.extendedCategories.length, 32);
    assert.deepEqual(
      filtered.body.extendedCategories.filter((entry) => entry.count > 0),
      [
        { extendedCategory: "finished-no-error-no-cancel-actor-compact", count: 2 },
        { extendedCategory: "finished-no-error-no-cancel-no-actor-spaced", count: 1 },
        { extendedCategory: "finished-no-error-cancel-requested-no-actor-compact", count: 1 },
        { extendedCategory: "finished-error-cancel-requested-actor-spaced", count: 1 },
      ],
    );
    assert.deepEqual(filtered.body.createdMinutes, [
      { minute: 10, count: 2 },
      { minute: 20, count: 2 },
      { minute: 30, count: 1 },
    ]);
    assert.deepEqual(filtered.body.startedMinutes, [
      { minute: 11, count: 1 },
      { minute: 21, count: 2 },
      { minute: 31, count: 1 },
    ]);
    assert.deepEqual(filtered.body.finishedMinutes, [
      { minute: 12, count: 1 },
      { minute: 22, count: 2 },
    ]);
    // 📖 レシピ本体は一覧に含まれない。
    assert.equal(filtered.body.jobs[0].recipe, undefined);
  });

  it("OpenAPI に新しいクエリと応答項目がある", async () => {
    const spec = await api("/api/openapi.json");
    assert.equal(spec.status, 200);
    const operation = spec.body.paths["/api/jobs"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "extendedCategory", "excludeExtendedCategory",
      "createdMinute", "excludeCreatedMinute",
      "startedMinute", "excludeStartedMinute",
      "finishedMinute", "excludeFinishedMinute",
      "minLengthSpread", "maxLengthSpread",
    ])
      assert.ok(names.includes(name), name);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "detail-category", "created-hour-asc", "combined-length-asc",
      "shortest-length-asc", "extended-category", "created-minute-asc",
      "started-minute-desc", "finished-minute-asc", "length-spread-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const schema =
      operation.responses["200"].content["application/json"].schema;
    for (const name of [
      "extendedCategories", "createdMinutes", "startedMinutes",
      "finishedMinutes",
    ]) {
      assert.ok(schema.required.includes(name), name);
      assert.ok(schema.properties[name], name);
    }
  });

  it("不正・矛盾した条件は 400 を返す", async () => {
    for (const query of [
      "extendedCategory=finished-error-no-cancel-actor-spaced&excludeExtendedCategory=finished-error-no-cancel-actor-spaced",
      "extendedCategory=active-no-error-no-cancel-actor-compact&lifecycle=finished",
      "extendedCategory=finished-no-error-no-cancel-actor-compact&errorCode=TIMEOUT",
      "extendedCategory=finished-no-error-no-cancel-no-actor-spaced&actorKind=member",
      "extendedCategory=finished-no-error-no-cancel-no-actor-spaced&actorRole=owner",
      "extendedCategory=finished-no-error-no-cancel-actor-spaced&maxMessageLength=1",
      "excludeExtendedCategory=finished-no-error-no-cancel-actor-compact&detailCategory=finished-no-error-no-cancel-actor&maxMessageLength=1",
      "createdMinute=10&excludeCreatedMinute=10",
      "createdMinute=60",
      "hasStarted=false&startedMinute=21",
      "hasFinished=false&excludeFinishedMinute=22",
      "minLengthSpread=10&maxLengthSpread=2",
      "minLengthSpread=50&maxCombinedLength=20",
      "minMessageLength=20&maxLengthSpread=5&maxRecipeNameLength=5&maxIdLength=5&maxRecipeIdLength=5",
      "unknown=1",
      "sort=unknown",
    ]) {
      const response = await api(`/api/jobs?${query}`);
      assert.equal(response.status, 400, query);
    }
    const unknownActor = await api(
      "/api/jobs?extendedCategory=finished-no-error-no-cancel-no-actor-spaced&actorKind=unknown",
    );
    assert.equal(unknownActor.status, 200);
    assert.deepEqual(ids(unknownActor.body), ["gamma-job"]);
  });
});
