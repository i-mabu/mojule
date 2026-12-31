// 📋 ジョブ一覧の検索拡充3のテスト
// 条件変換・画面接続と、API の投入年・実行者ロール・文字数範囲・
// 開始／終了記録の有無・終了期間・並び順・集計を固定する。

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
const PORT = 3294;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-jobs-search3-data-"));
let child;

function seedJob({
  id,
  status,
  createdAt,
  startedAt,
  finishedAt,
  message,
  recipeId,
  recipeName,
  actor,
  error,
}) {
  return {
    id,
    recipe: {
      id: recipeId,
      name: recipeName,
      description: "検索確認用",
      nodes: [
        { id: "in", moduleId: "input.message" },
        { id: "out", moduleId: "output.markdown" },
      ],
    },
    message,
    status,
    createdAt,
    ...(startedAt ? { startedAt } : {}),
    ...(finishedAt ? { finishedAt } : {}),
    progress: { percent: 50, stage: status, message: "進行中" },
    ...(actor ? { actor } : {}),
    ...(error ? { error } : {}),
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "jobs.json"),
    JSON.stringify([
      seedJob({
        id: "alpha-job",
        status: "completed",
        createdAt: "2025-06-01T00:00:00.000Z",
        startedAt: "2025-06-01T00:00:01.000Z",
        finishedAt: "2025-06-01T00:00:03.000Z",
        message: "hi",
        recipeId: "a-recipe",
        recipeName: "A",
        actor: { kind: "member", id: "user-1", name: "Alpha", role: "owner" },
      }),
      seedJob({
        id: "beta-job",
        status: "failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        startedAt: "2026-01-03T00:00:05.000Z",
        finishedAt: "2026-01-03T00:00:15.000Z",
        message: "longer message here",
        recipeId: "long-recipe",
        recipeName: "Long Recipe Name",
        actor: { kind: "api_key", id: "key-1", name: "Beta", role: "editor" },
        error: { code: "TIMEOUT", message: "timed out" },
      }),
      seedJob({
        id: "gamma-job",
        status: "cancelled",
        createdAt: "2026-01-02T00:00:00.000Z",
        message: "mid msg",
        recipeId: "mid-recipe",
        recipeName: "Mid Recipe",
      }),
      seedJob({
        id: "delta-job",
        status: "completed",
        createdAt: "2024-03-01T00:00:00.000Z",
        startedAt: "2024-03-01T00:00:10.000Z",
        message: "x",
        recipeId: "delta-recipe",
        recipeName: "Delta",
        actor: { kind: "member", id: "user-2", name: "Delta", role: "viewer" },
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

describe("job list search 3", () => {
  it("画面の新しい条件を API のクエリへ変換する", () => {
    const params = jobListParams({
      ...emptyJobListFilters,
      createdYear: "2026",
      excludeCreatedYear: "2024",
      actorRole: "owner",
      excludeActorRole: "viewer",
      minMessageLength: "2",
      maxMessageLength: "10",
      minRecipeNameLength: "1",
      maxRecipeNameLength: "10",
      startedPresence: "with",
      finishedPresence: "without",
      sort: "message-length-asc",
      finishedFrom: "2026-01-01",
      finishedTo: "2026-01-31",
    });
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2024");
    assert.equal(params.get("actorRole"), "owner");
    assert.equal(params.get("excludeActorRole"), "viewer");
    assert.equal(params.get("minMessageLength"), "2");
    assert.equal(params.get("maxMessageLength"), "10");
    assert.equal(params.get("minRecipeNameLength"), "1");
    assert.equal(params.get("maxRecipeNameLength"), "10");
    assert.equal(params.get("hasStarted"), "true");
    assert.equal(params.get("hasFinished"), "false");
    assert.equal(params.get("sort"), "message-length-asc");
    assert.ok(params.get("finishedFrom"));
    assert.ok(params.get("finishedTo"));
    assert.equal(jobListParams(emptyJobListFilters).toString(), "");
    assert.equal(
      activeJobListFilterCount({
        ...emptyJobListFilters,
        createdYear: "2026",
        actorRole: "owner",
        minMessageLength: "2",
        maxMessageLength: "10",
        startedPresence: "with",
        finishedFrom: "2026-01-01",
      }),
      5,
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        createdYear: "2026",
        excludeCreatedYear: "2026",
      }),
      "overlap",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        minMessageLength: "10",
        maxMessageLength: "2",
      }),
      "length",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        startedPresence: "without",
        finishedPresence: "with",
      }),
      "presence",
    );
    assert.equal(
      jobListFilterError({
        ...emptyJobListFilters,
        finishedFrom: "2026-02-01",
        finishedTo: "2026-01-01",
      }),
      "finished-period",
    );
  });

  it("画面に新しい絞り込み部品と英語文言があり、使えない並び順が無い", () => {
    for (const label of [
      "ジョブの投入年で絞り込み",
      "ジョブの除外投入年で絞り込み",
      "ジョブの実行者ロールで絞り込み",
      "ジョブの除外実行者ロールで絞り込み",
      "ジョブの最小入力文字数",
      "ジョブの最大入力文字数",
      "ジョブの最小レシピ名文字数",
      "ジョブの最大レシピ名文字数",
      "ジョブの開始記録の有無で絞り込み",
      "ジョブの終了記録の有無で絞り込み",
      "ジョブ終了開始日",
      "ジョブ終了終了日",
      "レシピ名の短い順",
      "実行中・待機中を優先",
      "エラーありを優先",
      "最小文字数は最大文字数以下にしてください。",
      "開始・終了記録の有無と他の条件が矛盾しています。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    // 🚫 ジョブ一覧では使えない並び順の選択肢を残さない。
    const jobPanel = app.slice(
      app.indexOf('aria-label={t("ジョブの並び順")}'),
      app.indexOf('aria-label={t("ジョブの投入期間プリセット")}'),
    );
    assert.ok(!jobPanel.includes('value="disabled"'));
    assert.ok(!jobPanel.includes('value="overdue-first"'));
    assert.ok(!jobPanel.includes('value="name-length-asc"'));
  });

  it("投入年・実行者ロール・文字数範囲で絞り込む", async () => {
    const year = await api("/api/jobs?createdYear=2026");
    assert.deepEqual(ids(year.body), ["beta-job", "gamma-job"]);
    const excludeYear = await api("/api/jobs?excludeCreatedYear=2026");
    assert.deepEqual(ids(excludeYear.body), ["alpha-job", "delta-job"]);
    const role = await api("/api/jobs?actorRole=owner");
    assert.deepEqual(ids(role.body), ["alpha-job"]);
    // 👥 ロールの記録が無いジョブは除外ロールでは残る。
    const excludeRole = await api("/api/jobs?excludeActorRole=owner");
    assert.deepEqual(ids(excludeRole.body), [
      "beta-job",
      "gamma-job",
      "delta-job",
    ]);
    const messageLength = await api(
      "/api/jobs?minMessageLength=2&maxMessageLength=10",
    );
    assert.deepEqual(ids(messageLength.body), ["gamma-job", "alpha-job"]);
    const recipeLength = await api(
      "/api/jobs?minRecipeNameLength=5&maxRecipeNameLength=10",
    );
    assert.deepEqual(ids(recipeLength.body), ["gamma-job", "delta-job"]);
    // 📌 集計は絞り込み前の全件から数える。
    assert.deepEqual(year.body.years, [
      { year: 2026, count: 2 },
      { year: 2025, count: 1 },
      { year: 2024, count: 1 },
    ]);
    assert.deepEqual(year.body.actorRoles, [
      { role: "editor", count: 1 },
      { role: "owner", count: 1 },
      { role: "viewer", count: 1 },
    ]);
    assert.equal(year.body.totalAll, 4);
  });

  it("開始・終了記録の有無と終了期間で絞り込む", async () => {
    const started = await api("/api/jobs?hasStarted=true");
    assert.deepEqual(ids(started.body), [
      "beta-job",
      "alpha-job",
      "delta-job",
    ]);
    const notStarted = await api("/api/jobs?hasStarted=false");
    assert.deepEqual(ids(notStarted.body), ["gamma-job"]);
    const finished = await api("/api/jobs?hasFinished=true");
    assert.deepEqual(ids(finished.body), ["beta-job", "alpha-job"]);
    const notFinished = await api("/api/jobs?hasFinished=false");
    assert.deepEqual(ids(notFinished.body), ["gamma-job", "delta-job"]);
    const period = await api(
      "/api/jobs?finishedFrom=2026-01-01T00:00:00.000Z&finishedTo=2026-01-31T23:59:59.000Z",
    );
    assert.deepEqual(ids(period.body), ["beta-job"]);
    assert.deepEqual(finished.body.startedPresence, [
      { hasStarted: true, count: 3 },
      { hasStarted: false, count: 1 },
    ]);
    assert.deepEqual(finished.body.finishedPresence, [
      { hasFinished: true, count: 2 },
      { hasFinished: false, count: 2 },
    ]);
  });

  it("文字数・ID・実行中／終了済み・エラー優先順に並べ替え、不正な条件は 400", async () => {
    const messageAsc = await api("/api/jobs?sort=message-length-asc");
    assert.deepEqual(ids(messageAsc.body), [
      "delta-job",
      "alpha-job",
      "gamma-job",
      "beta-job",
    ]);
    const messageDesc = await api("/api/jobs?sort=message-length-desc");
    assert.deepEqual(ids(messageDesc.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const recipeAsc = await api("/api/jobs?sort=recipe-name-length-asc");
    assert.deepEqual(ids(recipeAsc.body), [
      "alpha-job",
      "delta-job",
      "gamma-job",
      "beta-job",
    ]);
    const idAsc = await api("/api/jobs?sort=id-asc");
    assert.deepEqual(ids(idAsc.body), [
      "alpha-job",
      "beta-job",
      "delta-job",
      "gamma-job",
    ]);
    const idDesc = await api("/api/jobs?sort=id-desc");
    assert.deepEqual(ids(idDesc.body), [
      "gamma-job",
      "delta-job",
      "beta-job",
      "alpha-job",
    ]);
    // 📌 種データは再起動後も残る終了済みだけなので、同点は投入の新しい順。
    const activeFirst = await api("/api/jobs?sort=active-first");
    assert.deepEqual(ids(activeFirst.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const finishedFirst = await api("/api/jobs?sort=finished-first");
    assert.deepEqual(ids(finishedFirst.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const errorFirst = await api("/api/jobs?sort=error-first");
    assert.deepEqual(ids(errorFirst.body), [
      "beta-job",
      "gamma-job",
      "alpha-job",
      "delta-job",
    ]);
    const noErrorFirst = await api("/api/jobs?sort=no-error-first");
    assert.deepEqual(ids(noErrorFirst.body), [
      "gamma-job",
      "alpha-job",
      "delta-job",
      "beta-job",
    ]);

    for (const pathname of [
      "/api/jobs?createdYear=2026&excludeCreatedYear=2026",
      "/api/jobs?actorRole=owner&excludeActorRole=owner",
      "/api/jobs?minMessageLength=10&maxMessageLength=2",
      "/api/jobs?minRecipeNameLength=10&maxRecipeNameLength=2",
      "/api/jobs?hasStarted=false&hasFinished=true",
      "/api/jobs?hasStarted=false&minWaitMs=1000",
      "/api/jobs?hasFinished=false&lifecycle=finished",
      "/api/jobs?hasFinished=false&minDurationMs=1000",
      "/api/jobs?createdYear=1800",
      "/api/jobs?hasStarted=yes",
      "/api/jobs?sort=disabled",
      "/api/jobs?bogus=1",
    ]) {
      const invalid = await api(pathname);
      assert.equal(invalid.status, 400, pathname);
    }
  });
});
