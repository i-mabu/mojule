// 📋 スケジュール一覧の検索拡充のテスト
// 条件変換・画面接続と、API の複数語・検索対象・除外最終結果・
// エラーの有無・期限状態・登録／更新期間・関連度順・集計を固定する。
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
const PORT = 3277;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-schedules-search-data-"));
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
        name: "Alpha check",
        message: "the weekly report",
        nextRunAt: "2099-01-03T00:00:00.000Z",
        lastRunAt: "2026-01-02T00:00:00.000Z",
        lastStatus: "success",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-05T00:00:00.000Z",
      }),
      seedSchedule({
        id: "beta-schedule",
        name: "Beta check",
        message: "the weekly summary",
        nextRunAt: "2099-01-01T00:00:00.000Z",
        lastRunAt: "2026-01-04T00:00:00.000Z",
        lastStatus: "failed",
        lastError: "beta failed",
        createdAt: "2026-01-03T00:00:00.000Z",
        updatedAt: "2026-01-03T00:00:00.000Z",
      }),
      seedSchedule({
        id: "gamma-schedule",
        name: "Gamma weekly",
        message: "monthly report",
        nextRunAt: "2020-01-01T00:00:00.000Z",
        createdAt: "2026-01-02T00:00:00.000Z",
        updatedAt: "2026-01-04T00:00:00.000Z",
      }),
      seedSchedule({
        id: "delta-schedule",
        name: "Delta check",
        message: "the weekly report",
        enabled: false,
        nextRunAt: "2020-01-01T00:00:00.000Z",
        lastRunAt: "2026-01-03T00:00:00.000Z",
        lastStatus: "skipped",
        createdAt: "2026-01-04T00:00:00.000Z",
        updatedAt: "2026-01-02T00:00:00.000Z",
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

describe("schedule list search", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = scheduleListParams({
      ...emptyScheduleListFilters,
      query: '  "weekly report" -summary  ',
      match: "message",
      excludeLastStatus: "failed",
      errorPresence: "without",
      dueState: "upcoming",
      sort: "relevance",
    });
    assert.equal(params.get("q"), '"weekly report" -summary');
    assert.equal(params.get("match"), "message");
    assert.equal(params.get("excludeLastStatus"), "failed");
    assert.equal(params.get("hasError"), "false");
    assert.equal(params.get("dueState"), "upcoming");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(scheduleListParams(emptyScheduleListFilters).toString(), "");
    assert.equal(
      activeScheduleListFilterCount({
        ...emptyScheduleListFilters,
        match: "name",
        excludeLastStatus: "failed",
        errorPresence: "with",
        dueState: "overdue",
      }),
      4,
    );
    assert.equal(
      scheduleListFilterError({
        ...emptyScheduleListFilters,
        lastStatus: "failed",
        excludeLastStatus: "failed",
      }),
      "status",
    );
    assert.equal(
      scheduleListFilterError({
        ...emptyScheduleListFilters,
        enabled: "false",
        dueState: "overdue",
      }),
      "due",
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "スケジュールの検索対象",
      "スケジュールの除外最終結果で絞り込み",
      "スケジュールのエラーの有無で絞り込み",
      "スケジュールの期限状態で絞り込み",
      "除外最終結果なし",
      "期限状態すべて",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("複数語・引用句・除外語と検索対象で絞り込む", async () => {
    const quoted = await api(
      `${listPath}?q=${encodeURIComponent('"weekly report"')}`,
    );
    assert.deepEqual(ids(quoted.body), ["alpha-schedule", "delta-schedule"]);
    const excluded = await api(
      `${listPath}?q=${encodeURIComponent("weekly -summary")}`,
    );
    assert.deepEqual(ids(excluded.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const byName = await api(`${listPath}?q=weekly&match=name`);
    assert.deepEqual(ids(byName.body), ["gamma-schedule"]);
    const byMessage = await api(`${listPath}?q=weekly&match=message`);
    assert.deepEqual(ids(byMessage.body), [
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const byState = await api(`${listPath}?q=disabled&match=state`);
    assert.deepEqual(ids(byState.body), ["delta-schedule"]);
  });

  it("除外最終結果・エラーの有無・期限状態・期間で絞り込む", async () => {
    const excluded = await api(`${listPath}?excludeLastStatus=failed`);
    assert.deepEqual(ids(excluded.body), [
      "alpha-schedule",
      "gamma-schedule",
      "delta-schedule",
    ]);
    const withError = await api(`${listPath}?hasError=true`);
    assert.deepEqual(ids(withError.body), ["beta-schedule"]);
    const overdue = await api(`${listPath}?dueState=overdue`);
    assert.deepEqual(ids(overdue.body), ["gamma-schedule"]);
    const upcoming = await api(`${listPath}?dueState=upcoming`);
    assert.deepEqual(ids(upcoming.body), ["alpha-schedule", "beta-schedule"]);
    const created = await api(
      `${listPath}?createdFrom=2026-01-02T00:00:00.000Z&createdTo=2026-01-03T23:59:59.000Z`,
    );
    assert.deepEqual(ids(created.body), ["beta-schedule", "gamma-schedule"]);
    const updated = await api(
      `${listPath}?updatedFrom=2026-01-04T00:00:00.000Z`,
    );
    assert.deepEqual(ids(updated.body), ["alpha-schedule", "gamma-schedule"]);
  });

  it("関連度・更新・入力順に並べ替え、集計を返す", async () => {
    const relevance = await api(`${listPath}?q=weekly&sort=relevance`);
    assert.deepEqual(ids(relevance.body), [
      "gamma-schedule",
      "alpha-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const updated = await api(`${listPath}?sort=updated-desc`);
    assert.deepEqual(ids(updated.body), [
      "alpha-schedule",
      "gamma-schedule",
      "beta-schedule",
      "delta-schedule",
    ]);
    const message = await api(`${listPath}?sort=message-asc`);
    assert.deepEqual(ids(message.body), [
      "gamma-schedule",
      "alpha-schedule",
      "delta-schedule",
      "beta-schedule",
    ]);
    assert.deepEqual(relevance.body.errorPresence, [
      { hasError: true, count: 1 },
      { hasError: false, count: 3 },
    ]);
    assert.deepEqual(relevance.body.dueStates, [
      { dueState: "overdue", count: 1 },
      { dueState: "upcoming", count: 2 },
    ]);
    assert.equal(relevance.body.totalAll, 4);
  });

  it("矛盾・逆転・不正な条件は 400 で返す", async () => {
    for (const query of [
      "lastStatus=failed&excludeLastStatus=failed",
      "enabled=false&dueState=overdue",
      "match=bogus",
      "dueState=later",
      "createdFrom=2026-01-03T00:00:00.000Z&createdTo=2026-01-01T00:00:00.000Z",
      "updatedFrom=2026-01-03T00:00:00.000Z&updatedTo=2026-01-01T00:00:00.000Z",
    ]) {
      const result = await api(`${listPath}?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
