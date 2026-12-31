// 📋 ジョブ一覧の検索拡充8のテスト
// 条件変換・画面接続と、API の全区分・投入／開始／終了秒・中央値項目・入力の単語数・並び順・集計を固定する。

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
const PORT = 3344;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search8-data-"));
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

describe("job list search 8", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      fullCategory: "finished-error-cancel-requested-actor-spaced-recipe-spaced",
      excludeFullCategory: "active-no-error-no-cancel-no-actor-compact-recipe-compact",
      createdSecond: "0", excludeCreatedSecond: "30",
      startedSecond: "1", excludeStartedSecond: "5",
      finishedSecond: "2", excludeFinishedSecond: "15",
      minMedianLength: "2", maxMedianLength: "16",
      minMessageWords: "1", maxMessageWords: "3",
      sort: "full-category",
    });
    for (const [name, value] of [
      ["fullCategory", "finished-error-cancel-requested-actor-spaced-recipe-spaced"],
      ["excludeFullCategory", "active-no-error-no-cancel-no-actor-compact-recipe-compact"],
      ["createdSecond", "0"], ["excludeCreatedSecond", "30"],
      ["startedSecond", "1"], ["excludeStartedSecond", "5"],
      ["finishedSecond", "2"], ["excludeFinishedSecond", "15"],
      ["minMedianLength", "2"], ["maxMedianLength", "16"],
      ["minMessageWords", "1"], ["maxMessageWords", "3"],
      ["sort", "full-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        fullCategory: "finished-error-cancel-requested-actor-spaced-recipe-spaced",
        createdSecond: "0",
        minMedianLength: "2", maxMedianLength: "16",
        sort: "full-category",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ fullCategory: "finished-error-no-cancel-actor-spaced-recipe-spaced", excludeFullCategory: "finished-error-no-cancel-actor-spaced-recipe-spaced" }, "full-category"],
      [{ fullCategory: "finished-error-no-cancel-actor-spaced-recipe-spaced", extendedCategory: "finished-error-no-cancel-actor-compact" }, "full-category"],
      [{ fullCategory: "active-no-error-no-cancel-actor-compact-recipe-compact", lifecycle: "finished" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-actor-compact-recipe-compact", status: "running" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-actor-compact-recipe-compact", errorCode: "TIMEOUT" }, "full-category"],
      [{ fullCategory: "finished-error-no-cancel-actor-spaced-recipe-spaced", category: "finished-no-error" }, "full-category"],
      [{ fullCategory: "finished-error-no-cancel-actor-spaced-recipe-spaced", stateCategory: "finished-error-cancel-requested" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", actorKind: "member" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", actorRole: "owner" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-actor-spaced-recipe-spaced", maxMessageLength: "1" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-actor-compact-recipe-compact", minMessageWords: "2" }, "full-category"],
      [{ fullCategory: "finished-no-error-no-cancel-actor-compact-recipe-spaced", maxRecipeNameLength: "1" }, "full-category"],
      [{ excludeFullCategory: "finished-no-error-no-cancel-actor-compact-recipe-compact", extendedCategory: "finished-no-error-no-cancel-actor-compact", maxRecipeNameLength: "1" }, "full-category"],
      [{ createdSecond: "0", excludeCreatedSecond: "0" }, "created-second"],
      [{ startedSecond: "1", excludeStartedSecond: "1" }, "started-second"],
      [{ startedPresence: "without", startedSecond: "1" }, "started-second"],
      [{ finishedPresence: "without", excludeFinishedSecond: "2" }, "finished-second"],
      [{ minMedianLength: "10", maxMedianLength: "2" }, "median-length"],
      [{ minMedianLength: "50", maxCombinedLength: "20" }, "median-length"],
      [{ maxMedianLength: "2", minShortestLength: "5" }, "median-length"],
      [{ minMessageWords: "3", maxMessageWords: "1" }, "message-words"],
      [{ minMessageWords: "3", maxMessageLength: "4" }, "message-words"],
      [{ minMessageWords: "2", extendedCategory: "finished-no-error-no-cancel-actor-compact" }, "message-words"],
      [{ maxMessageWords: "0", extendedCategory: "finished-no-error-no-cancel-actor-spaced" }, "message-words"],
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
        fullCategory: "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced",
        actorKind: "unknown",
      }),
      null,
    );
  });

  it("画面に新しい絞り込み部品と英語文言がある", () => {
    for (const label of [
      "ジョブの全区分で絞り込み",
      "全区分すべて",
      "ジョブの除外全区分で絞り込み",
      "除外全区分なし",
      "ジョブの投入秒で絞り込み",
      "投入秒すべて",
      "ジョブの除外投入秒で絞り込み",
      "除外投入秒なし",
      "ジョブの開始秒で絞り込み",
      "開始秒すべて",
      "ジョブの除外開始秒で絞り込み",
      "除外開始秒なし",
      "ジョブの終了秒で絞り込み",
      "終了秒すべて",
      "ジョブの除外終了秒で絞り込み",
      "除外終了秒なし",
      "ジョブの中央値項目の最小文字数",
      "中央値項目文字数 ≥",
      "ジョブの中央値項目の最大文字数",
      "中央値項目文字数 ≤",
      "ジョブの入力の単語数の最小値",
      "入力の単語数 ≥",
      "ジョブの入力の単語数の最大値",
      "入力の単語数 ≤",
      "実行中・待機中／エラーなし／キャンセル要求なし／実行者記録あり／入力の空白あり／レシピ名の空白あり",
      "終了済み／エラーあり／キャンセル要求あり／実行者記録なし／入力の空白なし／レシピ名の空白なし",
      "全区分と他の条件が矛盾しています。",
      "投入秒と除外投入秒は違うものにしてください。",
      "開始秒と除外開始秒・開始記録の条件を確認してください。",
      "終了秒と除外終了秒・終了記録の条件を確認してください。",
      "中央値項目の文字数の範囲と個別の文字数範囲を確認してください。",
      "入力の単語数の範囲と入力文字数・入力の空白の条件を確認してください。",
      "全区分順",
      "全区分逆順",
      "投入秒の早い順",
      "投入秒の遅い順",
      "開始秒の早い順",
      "開始秒の遅い順",
      "終了秒の早い順",
      "終了秒の遅い順",
      "中央値項目の短い順",
      "中央値項目の長い順",
      "入力の単語数の少ない順",
      "入力の単語数の多い順",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("全区分と除外全区分で絞り込む", async () => {
    const full = await api(
      "/api/jobs?fullCategory=finished-error-cancel-requested-actor-spaced-recipe-spaced",
    );
    assert.deepEqual(ids(full.body), ["beta-job"]);
    const shared = await api(
      "/api/jobs?fullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact",
    );
    assert.deepEqual(ids(shared.body), ["alpha-job", "delta-job"]);
    const exclude = await api(
      "/api/jobs?excludeFullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact",
    );
    assert.deepEqual(ids(exclude.body), ["epsilon-job", "beta-job", "gamma-job"]);
  });

  it("投入・開始・終了秒で絞り込む", async () => {
    const created = await api("/api/jobs?createdSecond=0");
    assert.equal(created.body.total, 5);
    const excludeCreated = await api("/api/jobs?excludeCreatedSecond=0");
    assert.equal(excludeCreated.body.total, 0);
    const started = await api("/api/jobs?startedSecond=1");
    assert.deepEqual(ids(started.body), ["epsilon-job", "alpha-job"]);
    // 🕒 開始記録のない gamma は除外開始秒では残る。
    const excludeStarted = await api("/api/jobs?excludeStartedSecond=1");
    assert.deepEqual(ids(excludeStarted.body), [
      "beta-job", "gamma-job", "delta-job",
    ]);
    const finished = await api("/api/jobs?finishedSecond=2");
    assert.deepEqual(ids(finished.body), ["epsilon-job"]);
    // 🕒 終了記録のない gamma・delta は除外終了秒では残る。
    const excludeFinished = await api("/api/jobs?excludeFinishedSecond=2");
    assert.deepEqual(ids(excludeFinished.body), [
      "beta-job", "gamma-job", "alpha-job", "delta-job",
    ]);
  });

  it("中央値項目と入力の単語数の範囲で絞り込む", async () => {
    const median = await api("/api/jobs?minMedianLength=5&maxMedianLength=9");
    assert.deepEqual(ids(median.body), ["gamma-job", "delta-job"]);
    const smallMedian = await api("/api/jobs?maxMedianLength=3");
    assert.deepEqual(ids(smallMedian.body), ["epsilon-job", "alpha-job"]);
    const words = await api("/api/jobs?minMessageWords=2");
    assert.deepEqual(ids(words.body), ["beta-job", "gamma-job"]);
    const oneWord = await api("/api/jobs?maxMessageWords=1");
    assert.deepEqual(ids(oneWord.body), [
      "epsilon-job", "alpha-job", "delta-job",
    ]);
    const noWords = await api("/api/jobs?maxMessageWords=0");
    assert.equal(noWords.body.total, 0);
  });

  it("新しい並び順で並べ、記録なしは末尾に置く", async () => {
    const byFull = await api("/api/jobs?sort=full-category");
    assert.deepEqual(ids(byFull.body), [
      "alpha-job", "delta-job", "gamma-job", "epsilon-job", "beta-job",
    ]);
    const byFullDesc = await api("/api/jobs?sort=full-category-desc");
    assert.deepEqual(ids(byFullDesc.body), [
      "beta-job", "epsilon-job", "gamma-job", "alpha-job", "delta-job",
    ]);
    const startedAsc = await api("/api/jobs?sort=started-second-asc");
    assert.deepEqual(ids(startedAsc.body), [
      "epsilon-job", "alpha-job", "beta-job", "delta-job", "gamma-job",
    ]);
    const startedDesc = await api("/api/jobs?sort=started-second-desc");
    assert.deepEqual(ids(startedDesc.body), [
      "delta-job", "beta-job", "epsilon-job", "alpha-job", "gamma-job",
    ]);
    const finishedAsc = await api("/api/jobs?sort=finished-second-asc");
    assert.deepEqual(ids(finishedAsc.body), [
      "epsilon-job", "alpha-job", "beta-job", "gamma-job", "delta-job",
    ]);
    const finishedDesc = await api("/api/jobs?sort=finished-second-desc");
    assert.deepEqual(ids(finishedDesc.body), [
      "beta-job", "alpha-job", "epsilon-job", "gamma-job", "delta-job",
    ]);
    const medianAsc = await api("/api/jobs?sort=median-length-asc");
    assert.deepEqual(ids(medianAsc.body), [
      "alpha-job", "epsilon-job", "delta-job", "gamma-job", "beta-job",
    ]);
    const medianDesc = await api("/api/jobs?sort=median-length-desc");
    assert.deepEqual(ids(medianDesc.body), [
      "beta-job", "gamma-job", "delta-job", "epsilon-job", "alpha-job",
    ]);
    const wordsAsc = await api("/api/jobs?sort=message-words-asc");
    assert.deepEqual(ids(wordsAsc.body), [
      "epsilon-job", "alpha-job", "delta-job", "gamma-job", "beta-job",
    ]);
    const wordsDesc = await api("/api/jobs?sort=message-words-desc");
    assert.deepEqual(ids(wordsDesc.body), [
      "beta-job", "gamma-job", "epsilon-job", "alpha-job", "delta-job",
    ]);
    for (const sort of ["created-second-asc", "created-second-desc"]) {
      const sorted = await api(`/api/jobs?sort=${sort}`);
      assert.equal(sorted.status, 200, sort);
      assert.equal(sorted.body.total, 5, sort);
    }
  });

  it("集計と全件数は絞り込み前から数える", async () => {
    const filtered = await api(
      "/api/jobs?fullCategory=finished-error-cancel-requested-actor-spaced-recipe-spaced",
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 5);
    assert.equal(filtered.body.fullCategories.length, 64);
    assert.deepEqual(
      filtered.body.fullCategories.filter((entry) => entry.count > 0),
      [
        { category: "finished-no-error-no-cancel-actor-compact-recipe-compact", count: 2 },
        { category: "finished-no-error-no-cancel-no-actor-spaced-recipe-spaced", count: 1 },
        { category: "finished-no-error-cancel-requested-no-actor-compact-recipe-compact", count: 1 },
        { category: "finished-error-cancel-requested-actor-spaced-recipe-spaced", count: 1 },
      ],
    );
    assert.deepEqual(filtered.body.createdSeconds, [{ second: 0, count: 5 }]);
    assert.deepEqual(filtered.body.startedSeconds, [
      { second: 1, count: 2 },
      { second: 5, count: 1 },
      { second: 10, count: 1 },
    ]);
    assert.deepEqual(filtered.body.finishedSeconds, [
      { second: 2, count: 1 },
      { second: 3, count: 1 },
      { second: 15, count: 1 },
    ]);
    // 📖 レシピ本体は一覧にも集計にも含まれない。
    assert.equal(filtered.body.jobs[0].recipe, undefined);
    assert.ok(!JSON.stringify(filtered.body).includes("input.message"));
    assert.ok(!JSON.stringify(filtered.body).includes("検索確認用"));
  });

  it("OpenAPI に新しいクエリと応答項目がある", async () => {
    const spec = await api("/api/openapi.json");
    assert.equal(spec.status, 200);
    const operation = spec.body.paths["/api/jobs"].get;
    const names = operation.parameters.map((parameter) => parameter.name);
    for (const name of [
      "fullCategory", "excludeFullCategory",
      "createdSecond", "excludeCreatedSecond",
      "startedSecond", "excludeStartedSecond",
      "finishedSecond", "excludeFinishedSecond",
      "minMedianLength", "maxMedianLength",
      "minMessageWords", "maxMessageWords",
    ])
      assert.ok(names.includes(name), name);
    const sort = operation.parameters.find(
      (parameter) => parameter.name === "sort",
    );
    for (const value of [
      "extended-category", "length-spread-desc",
      "full-category", "full-category-desc",
      "created-second-asc", "started-second-desc",
      "finished-second-asc", "median-length-desc",
      "message-words-asc", "message-words-desc",
    ])
      assert.ok(sort.schema.enum.includes(value), value);
    const schema =
      operation.responses["200"].content["application/json"].schema;
    for (const name of [
      "fullCategories", "createdSeconds", "startedSeconds",
      "finishedSeconds",
    ]) {
      assert.ok(schema.required.includes(name), name);
      assert.ok(schema.properties[name], name);
    }
  });

  it("不正・矛盾した条件は 400 を返す", async () => {
    for (const query of [
      "fullCategory=finished-error-no-cancel-actor-spaced-recipe-spaced&excludeFullCategory=finished-error-no-cancel-actor-spaced-recipe-spaced",
      "fullCategory=finished-error-no-cancel-actor-spaced-recipe-spaced&extendedCategory=finished-error-no-cancel-actor-compact",
      "fullCategory=active-no-error-no-cancel-actor-compact-recipe-compact&lifecycle=finished",
      "fullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact&status=running",
      "fullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact&errorCode=TIMEOUT",
      "fullCategory=finished-no-error-no-cancel-no-actor-spaced-recipe-spaced&actorKind=member",
      "fullCategory=finished-no-error-no-cancel-no-actor-spaced-recipe-spaced&actorRole=owner",
      "fullCategory=finished-no-error-no-cancel-actor-spaced-recipe-spaced&maxMessageLength=1",
      "fullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact&minMessageWords=2",
      "fullCategory=finished-no-error-no-cancel-actor-compact-recipe-spaced&maxRecipeNameLength=1",
      "excludeFullCategory=finished-no-error-no-cancel-actor-compact-recipe-compact&extendedCategory=finished-no-error-no-cancel-actor-compact&maxRecipeNameLength=1",
      "createdSecond=0&excludeCreatedSecond=0",
      "createdSecond=60",
      "hasStarted=false&startedSecond=1",
      "hasFinished=false&excludeFinishedSecond=2",
      "minMedianLength=10&maxMedianLength=2",
      "minMedianLength=50&maxCombinedLength=20",
      "maxMedianLength=2&minShortestLength=5",
      "minMessageWords=3&maxMessageWords=1",
      "minMessageWords=3&maxMessageLength=4",
      "minMessageWords=2&extendedCategory=finished-no-error-no-cancel-actor-compact",
      "maxMessageWords=0&extendedCategory=finished-no-error-no-cancel-actor-spaced",
      "unknown=1",
      "sort=unknown",
    ]) {
      const response = await api(`/api/jobs?${query}`);
      assert.equal(response.status, 400, query);
    }
    const unknownActor = await api(
      "/api/jobs?fullCategory=finished-no-error-no-cancel-no-actor-spaced-recipe-spaced&actorKind=unknown",
    );
    assert.equal(unknownActor.status, 200);
    assert.deepEqual(ids(unknownActor.body), ["gamma-job"]);
  });
});
