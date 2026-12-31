// 📋 監査ログの検索拡充3のテスト
// 除外操作者・除外対象・除外補足、除外記録範囲、記録年／除外記録年、
// 対象・補足の文字数範囲、補足・文字数・記録範囲順が既存条件と併せて効くことを固定する。
// 専用サーバーへ監査ログを種として入れて確認する。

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
const source = read("client/src/audit-log.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeAuditLogFilterCount,
  auditLogFilterError,
  auditLogParams,
  emptyAuditLogFilters,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3287;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search3-data-"));
let child;
let ownerCookie = "";

function seedEntry(id, createdAt, action, extra = {}) {
  return {
    id,
    createdAt,
    action,
    actor: extra.actor ?? null,
    workspaceId: extra.workspaceId ?? null,
    ...(extra.target ? { target: extra.target } : {}),
    ...(extra.detail ? { detail: extra.detail } : {}),
  };
}
const owner = { id: "owner-1", name: "Zoe Owner", role: "owner" };
const editor = { id: "editor-1", name: "Amy Editor", role: "editor" };

before(async () => {
  writeFileSync(
    path.join(dataDir, "audit.json"),
    JSON.stringify([
      seedEntry("entry-1", "2025-01-01T00:00:00.000Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-2", "2026-01-02T00:00:00.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("entry-3", "2026-01-03T00:00:00.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4", "2026-01-04T00:00:00.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-01-05T00:00:00.000Z", "recipe.pinned", {
        actor: editor,
        target: "recipe-2",
        detail: "cleanup",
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
  const registered = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: "audit-search3-owner@example.com",
      password: "audit-search3-password-1",
      name: "Audit Search3 Owner",
    }),
  });
  assert.equal(registered.status, 201);
  const cookies =
    typeof registered.headers.getSetCookie === "function"
      ? registered.headers.getSetCookie()
      : [registered.headers.get("set-cookie")].filter(Boolean);
  ownerCookie = cookies[0].split(";")[0];
  // 🏠 ワークスペースの記録を1件足し、記録範囲の絞り込みを確認できるようにする。
  const auth = JSON.parse(readFileSync(path.join(dataDir, "auth.json"), "utf8"));
  const workspaceId = auth.users[0].workspaceId;
  const entries = JSON.parse(
    readFileSync(path.join(dataDir, "audit.json"), "utf8"),
  );
  entries.push(
    seedEntry("entry-6", "2026-01-06T00:00:00.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
  );
  writeFileSync(
    path.join(dataDir, "audit.json"),
    JSON.stringify(entries),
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
  const response = await fetch(`${base}${pathname}`, {
    headers: { cookie: ownerCookie },
  });
  return { status: response.status, body: await response.json() };
}
const idsOf = (body) => body.entries.map((entry) => entry.id);

describe("audit log search expansion 3", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      excludeActor: " amy ",
      excludeScope: "local",
      createdYear: "2026",
      excludeCreatedYear: "2025",
      excludeTarget: " recipe ",
      excludeDetail: " cleanup ",
      minTargetLength: "1",
      maxTargetLength: "20",
      minDetailLength: "0",
      maxDetailLength: "30",
      order: "detail-length-desc",
    });
    assert.equal(params.get("excludeActor"), "amy");
    assert.equal(params.get("excludeScope"), "local");
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("excludeTarget"), "recipe");
    assert.equal(params.get("excludeDetail"), "cleanup");
    assert.equal(params.get("minTargetLength"), "1");
    assert.equal(params.get("maxTargetLength"), "20");
    assert.equal(params.get("minDetailLength"), "0");
    assert.equal(params.get("maxDetailLength"), "30");
    assert.equal(params.get("sort"), "detail-length-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        excludeActor: "amy",
        excludeScope: "local",
        createdYear: "2026",
        minTargetLength: "1",
        maxTargetLength: "9",
        order: "local-first",
      }),
      5,
    );
    for (const filters of [
      { scope: "local", excludeScope: "local" },
      { createdYear: "2026", excludeCreatedYear: "2026" },
      { actor: "Amy", excludeActor: "amy" },
      { target: "Recipe", excludeTarget: "recipe" },
      { detail: "Cleanup", excludeDetail: "cleanup" },
      { hasTarget: "no", minTargetLength: "1" },
      { hasDetail: "yes", maxDetailLength: "0" },
      { minTargetLength: "9", maxTargetLength: "1" },
      { minDetailLength: "9", maxDetailLength: "1" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
      );
    assert.match(app, /監査ログの除外操作者検索/);
    assert.match(app, /監査ログの除外記録範囲/);
    assert.match(app, /監査ログの記録年/);
    assert.match(app, /監査ログの対象文字数下限/);
    assert.match(i18n, /Excluded audit log record scope/);
    assert.match(i18n, /Audit log entry year/);
  });

  it("除外操作者・除外対象・除外補足で絞り込める", async () => {
    const excludeActor = await api(
      "/api/workspace/audit-log?excludeActor=amy",
    );
    assert.deepEqual(idsOf(excludeActor.body), [
      "entry-6",
      "entry-4",
      "entry-3",
      "entry-1",
    ]);
    const excludeTarget = await api(
      "/api/workspace/audit-log?excludeTarget=recipe",
    );
    assert.deepEqual(idsOf(excludeTarget.body), [
      "entry-6",
      "entry-4",
      "entry-3",
      "entry-2",
    ]);
    const excludeDetail = await api(
      "/api/workspace/audit-log?excludeDetail=cleanup",
    );
    assert.deepEqual(idsOf(excludeDetail.body), ["entry-4", "entry-2"]);
  });

  it("除外記録範囲・記録年／除外記録年で絞り込み、年を集計する", async () => {
    const excludeLocal = await api(
      "/api/workspace/audit-log?excludeScope=local",
    );
    assert.deepEqual(idsOf(excludeLocal.body), ["entry-6"]);
    const excludeWorkspace = await api(
      "/api/workspace/audit-log?excludeScope=workspace",
    );
    assert.equal(excludeWorkspace.body.total, 5);
    const year = await api("/api/workspace/audit-log?createdYear=2025");
    assert.deepEqual(idsOf(year.body), ["entry-1"]);
    const excludeYear = await api(
      "/api/workspace/audit-log?excludeCreatedYear=2026",
    );
    assert.deepEqual(idsOf(excludeYear.body), ["entry-1"]);
    // 🔢 記録年の件数は絞り込み前の全件から数える。
    assert.deepEqual(year.body.counts.years, [
      { year: 2026, count: 5 },
      { year: 2025, count: 1 },
    ]);
  });

  it("対象・補足の文字数範囲で絞り込める（無い記録は 0 文字）", async () => {
    const minTarget = await api(
      "/api/workspace/audit-log?minTargetLength=8",
    );
    assert.deepEqual(idsOf(minTarget.body), ["entry-6", "entry-5", "entry-1"]);
    const noTarget = await api("/api/workspace/audit-log?maxTargetLength=0");
    assert.deepEqual(idsOf(noTarget.body), ["entry-4", "entry-3"]);
    const minDetail = await api(
      "/api/workspace/audit-log?minDetailLength=15",
    );
    assert.deepEqual(idsOf(minDetail.body), ["entry-6", "entry-3", "entry-1"]);
    const maxDetail = await api("/api/workspace/audit-log?maxDetailLength=7");
    assert.deepEqual(idsOf(maxDetail.body), ["entry-5", "entry-4"]);
  });

  it("補足・文字数・記録範囲順に並べ替える", async () => {
    const detailAsc = await api("/api/workspace/audit-log?sort=detail-asc");
    assert.deepEqual(idsOf(detailAsc.body), [
      "entry-5",
      "entry-3",
      "entry-1",
      "entry-2",
      "entry-6",
      "entry-4",
    ]);
    const detailDesc = await api("/api/workspace/audit-log?sort=detail-desc");
    assert.deepEqual(idsOf(detailDesc.body), [
      "entry-6",
      "entry-2",
      "entry-1",
      "entry-3",
      "entry-5",
      "entry-4",
    ]);
    const targetLength = await api(
      "/api/workspace/audit-log?sort=target-length-asc",
    );
    assert.deepEqual(idsOf(targetLength.body), [
      "entry-4",
      "entry-3",
      "entry-2",
      "entry-5",
      "entry-1",
      "entry-6",
    ]);
    const detailLength = await api(
      "/api/workspace/audit-log?sort=detail-length-desc",
    );
    assert.deepEqual(idsOf(detailLength.body), [
      "entry-1",
      "entry-6",
      "entry-3",
      "entry-2",
      "entry-5",
      "entry-4",
    ]);
    const workspaceFirst = await api(
      "/api/workspace/audit-log?sort=workspace-first",
    );
    assert.deepEqual(idsOf(workspaceFirst.body), [
      "entry-6",
      "entry-5",
      "entry-4",
      "entry-3",
      "entry-2",
      "entry-1",
    ]);
    const localFirst = await api("/api/workspace/audit-log?sort=local-first");
    assert.deepEqual(idsOf(localFirst.body), [
      "entry-5",
      "entry-4",
      "entry-3",
      "entry-2",
      "entry-1",
      "entry-6",
    ]);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "excludeScope=all",
      "createdYear=1800",
      "excludeCreatedYear=abc",
      "minTargetLength=-1",
      "maxDetailLength=1001",
      "scope=local&excludeScope=local",
      "createdYear=2026&excludeCreatedYear=2026",
      "actor=Amy&excludeActor=amy",
      "target=Recipe&excludeTarget=recipe",
      "detail=Cleanup&excludeDetail=cleanup",
      "hasTarget=no&minTargetLength=1",
      "hasTarget=yes&maxTargetLength=0",
      "hasDetail=no&minDetailLength=1",
      "hasDetail=yes&maxDetailLength=0",
      "minTargetLength=9&maxTargetLength=1",
      "minDetailLength=9&maxDetailLength=1",
      "sort=detail",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
