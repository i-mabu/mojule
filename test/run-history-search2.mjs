// 📜 実行履歴の検索拡充2のテスト
// 複数語・引用句・除外語のキーワードと検索対象、除外条件、
// エラー・版の記録の有無、関連度・レシピ・版順の並び替え、
// 件数集計と矛盾条件の 400 を固定する。
// 専用サーバーへ実行履歴を種として入れて確認する。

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
const source = read("client/src/run-history.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeRunHistoryFilterCount,
  emptyRunHistoryFilters,
  runHistoryFilterError,
  runHistoryParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3281;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-runs-search2-data-"));
let child;

function seedRun(id, createdAt, extra = {}) {
  return {
    id,
    recipeId: extra.recipeId || "alpha-flow",
    message: extra.message || `${id} message`,
    createdAt,
    status: extra.status || "success",
    ...(extra.error ? { error: extra.error } : {}),
    ...(extra.errorCode ? { errorCode: extra.errorCode } : {}),
    ...(extra.source ? { source: extra.source } : {}),
    ...(extra.recipeVersion ? { recipeVersion: extra.recipeVersion } : {}),
    ...(extra.actor ? { actor: extra.actor } : {}),
    result: {
      output: { markdown: extra.output || `${id} output` },
      steps: (extra.modules || ["input.message"]).map((moduleId) => ({
        moduleId,
        durationMs: 10,
      })),
      mode: extra.mode || "demo",
    },
  };
}

before(async () => {
  writeFileSync(
    path.join(dataDir, "runs.json"),
    JSON.stringify([
      seedRun("run-alpha", "2026-01-01T00:00:00.000Z", {
        message: "weekly report draft",
        output: "report ready",
        recipeVersion: 3,
        actor: { kind: "member", id: "member-1", name: "Alice" },
      }),
      seedRun("run-beta", "2026-01-02T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "weekly summary",
        output: "summary ready",
        mode: "llm",
        recipeVersion: 1,
        modules: ["input.message", "ai.respond"],
      }),
      seedRun("run-gamma", "2026-01-03T00:00:00.000Z", {
        recipeId: "beta-flow",
        message: "monthly report",
        status: "failed",
        error: "report generation timed out",
        errorCode: "TIMEOUT",
        source: "schedule",
      }),
      seedRun("run-delta", "2026-01-04T00:00:00.000Z", {
        recipeId: "gamma-flow",
        message: "plain note",
        output: "note saved",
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
const idsOf = (body) => body.runs.map((run) => run.id);

describe("run history search expansion 2", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = runHistoryParams({
      ...emptyRunHistoryFilters,
      query: "weekly -summary",
      match: "message",
      excludeStatus: "failed",
      excludeMode: "llm",
      excludeActorKind: "unknown",
      excludeSource: "schedule",
      hasError: "false",
      hasRecipeVersion: "true",
      order: "relevance",
    });
    assert.equal(params.get("q"), "weekly -summary");
    assert.equal(params.get("match"), "message");
    assert.equal(params.get("excludeStatus"), "failed");
    assert.equal(params.get("excludeMode"), "llm");
    assert.equal(params.get("excludeActorKind"), "unknown");
    assert.equal(params.get("excludeSource"), "schedule");
    assert.equal(params.get("hasError"), "false");
    assert.equal(params.get("hasRecipeVersion"), "true");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(params.get("order"), null);
    assert.equal(runHistoryParams(emptyRunHistoryFilters).size, 0);
    assert.equal(
      activeRunHistoryFilterCount({
        ...emptyRunHistoryFilters,
        match: "error",
        excludeStatus: "success",
        hasError: "true",
        order: "version-asc",
      }),
      4,
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        status: "failed",
        excludeStatus: "failed",
      }),
      "overlap",
    );
    assert.equal(
      runHistoryFilterError({
        ...emptyRunHistoryFilters,
        hasError: "false",
        errorCode: "TIMEOUT",
      }),
      "overlap",
    );
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    // 🔎 複数語はすべて含むものだけ。
    assert.deepEqual(
      idsOf((await api("/api/runs?q=weekly%20report")).body),
      ["run-alpha"],
    );
    // 🔎 引用句はそのままの並び。
    assert.deepEqual(
      idsOf((await api("/api/runs?q=%22weekly%20report%22")).body),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?q=%22report%20weekly%22")).body),
      [],
    );
    // 🔎 除外語。
    assert.deepEqual(
      idsOf((await api("/api/runs?q=report%20-monthly")).body),
      ["run-alpha"],
    );
    // 🎯 検索対象を絞ると、他所の一致では拾わない。
    assert.deepEqual(
      idsOf((await api("/api/runs?q=ready&match=output")).body),
      ["run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?q=ready&match=message")).body),
      [],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?q=alice&match=actor")).body),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?q=ai.respond&match=module")).body),
      ["run-beta"],
    );
    // 👤 実行者キーワードも複数語・除外語として解釈する。
    assert.deepEqual(
      idsOf((await api("/api/runs?actor=member%20alice")).body),
      ["run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?actor=member%20-alice")).body),
      [],
    );
  });

  it("除外条件とエラー・版の記録の有無で絞り込む", async () => {
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeStatus=success")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeMode=demo")).body),
      ["run-beta"],
    );
    // 📌 定期実行の旧履歴は実行者 schedule として補われる。
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeActorKind=unknown")).body),
      ["run-gamma", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?excludeSource=direct")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?hasError=true")).body),
      ["run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?hasRecipeVersion=true")).body),
      ["run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?hasRecipeVersion=false")).body),
      ["run-delta", "run-gamma"],
    );
    // 📊 同じ条件は集計とエクスポートにも効く。
    const stats = await api("/api/runs/stats?excludeStatus=success");
    assert.equal(stats.body.totals.total, 1);
    const exported = await api(
      "/api/runs/export?format=json&hasError=true",
    );
    assert.equal(exported.body.total, 1);
  });

  it("関連度・レシピ・版で並べ替え、版なしは後ろに置く", async () => {
    // ⭐ 入力と出力の両方に当たる run-alpha が先。
    const relevance = await api("/api/runs?q=report&sort=relevance");
    assert.equal(idsOf(relevance.body)[0], "run-alpha");
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=recipe-asc")).body),
      ["run-alpha", "run-gamma", "run-beta", "run-delta"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=recipe-desc")).body),
      ["run-delta", "run-gamma", "run-beta", "run-alpha"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=version-desc")).body),
      ["run-alpha", "run-beta", "run-delta", "run-gamma"],
    );
    assert.deepEqual(
      idsOf((await api("/api/runs?sort=version-asc")).body),
      ["run-beta", "run-alpha", "run-delta", "run-gamma"],
    );
  });

  it("エラー・版の有無の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api("/api/runs?status=failed");
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 4);
    assert.deepEqual(filtered.body.counts.errorPresence, [
      { hasError: true, count: 1 },
      { hasError: false, count: 3 },
    ]);
    assert.deepEqual(filtered.body.counts.versionPresence, [
      { hasRecipeVersion: true, count: 2 },
      { hasRecipeVersion: false, count: 2 },
    ]);
  });

  it("不正な新条件と矛盾は 400 で返す", async () => {
    for (const pathname of [
      "/api/runs?match=progress",
      "/api/runs?excludeStatus=done",
      "/api/runs?hasError=yes",
      "/api/runs?status=failed&excludeStatus=failed",
      "/api/runs?mode=demo&excludeMode=demo",
      "/api/runs?actorKind=member&excludeActorKind=member",
      "/api/runs?source=direct&excludeSource=direct",
      "/api/runs?hasError=false&errorCode=TIMEOUT",
      "/api/runs?hasRecipeVersion=false&recipeVersion=1",
      "/api/runs?sort=progress-desc",
      "/api/runs?order=relevance",
    ]) {
      const result = await api(pathname);
      assert.equal(result.status, 400, pathname);
      assert.equal(result.body.error.code, "INVALID_QUERY", pathname);
    }
  });

  it("新条件の部品を画面へ組み込み、英語文言も持つ", () => {
    assert.match(app, /実行履歴の検索対象/);
    assert.match(app, /実行履歴の除外成否で絞り込み/);
    assert.match(app, /実行履歴のエラーの有無で絞り込み/);
    assert.match(app, /実行履歴のレシピ版の記録で絞り込み/);
    assert.match(app, /条件と除外条件は別のものにしてください/);
    assert.match(i18n, /Run history search target/);
    assert.match(i18n, /Filter run history by error presence/);
  });
});
