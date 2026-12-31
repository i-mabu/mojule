// 📋 監査ログの検索拡充5のテスト
// 操作者区分・記録年月・記録日とその除外、記録ID・操作者ID・操作種別の
// 文字数範囲、操作者区分・記録年月・記録日・文字数順が既存条件と併せて
// 効くことを固定する。専用サーバーへ監査ログを種として入れて確認する。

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
const PORT = 3306;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search5-data-"));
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
const editor = { id: "ed-22", name: "Amy Editor", role: "editor" };
const viewer = { id: "viewer-333", name: "Vic Viewer", role: "viewer" };

before(async () => {
  writeFileSync(
    path.join(dataDir, "audit.json"),
    JSON.stringify([
      seedEntry("a1", "2025-01-01T00:00:00.000Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-22", "2026-02-02T00:00:00.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("e3", "2026-02-03T00:00:00.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4444", "2026-03-04T00:00:00.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T00:00:00.000Z", "recipe.pinned", {
        actor: viewer,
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
      email: "audit-search5-owner@example.com",
      password: "audit-search5-password-1",
      name: "Audit Search5 Owner",
    }),
  });
  assert.equal(registered.status, 201);
  const cookies =
    typeof registered.headers.getSetCookie === "function"
      ? registered.headers.getSetCookie()
      : [registered.headers.get("set-cookie")].filter(Boolean);
  ownerCookie = cookies[0].split(";")[0];
  // 🏠 ワークスペースの記録を足し、記録範囲との組み合わせも確認できるようにする。
  const auth = JSON.parse(readFileSync(path.join(dataDir, "auth.json"), "utf8"));
  const workspaceId = auth.users[0].workspaceId;
  const entries = JSON.parse(
    readFileSync(path.join(dataDir, "audit.json"), "utf8"),
  );
  entries.push(
    seedEntry("entry-666666", "2026-03-06T00:00:00.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
    seedEntry("e7", "2026-04-07T00:00:00.000Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-88", "2026-04-08T00:00:00.000Z", "backup.restored", {
      workspaceId,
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

describe("audit log search expansion 5", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      category: "owner-complete",
      excludeCategory: "local-bare",
      createdYearMonth: "2026-03",
      excludeCreatedYearMonth: "2026-02",
      createdDay: "6",
      excludeCreatedDay: "1",
      minIdLength: "2",
      maxIdLength: "12",
      minActorIdLength: "0",
      maxActorIdLength: "10",
      minActionLength: "13",
      maxActionLength: "17",
      order: "category-desc",
    });
    assert.equal(params.get("category"), "owner-complete");
    assert.equal(params.get("excludeCategory"), "local-bare");
    assert.equal(params.get("createdYearMonth"), "2026-03");
    assert.equal(params.get("excludeCreatedYearMonth"), "2026-02");
    assert.equal(params.get("createdDay"), "6");
    assert.equal(params.get("excludeCreatedDay"), "1");
    assert.equal(params.get("minIdLength"), "2");
    assert.equal(params.get("maxIdLength"), "12");
    assert.equal(params.get("minActorIdLength"), "0");
    assert.equal(params.get("maxActorIdLength"), "10");
    assert.equal(params.get("minActionLength"), "13");
    assert.equal(params.get("maxActionLength"), "17");
    assert.equal(params.get("sort"), "category-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        category: "local-partial",
        createdYearMonth: "2026-02",
        createdDay: "3",
        minIdLength: "0",
        maxIdLength: "9",
        minActorIdLength: "0",
        minActionLength: "1",
        order: "created-day-asc",
      }),
      7,
    );
    for (const filters of [
      { category: "local-bare", excludeCategory: "local-bare" },
      { createdYearMonth: "2026-03", excludeCreatedYearMonth: "2026-03" },
      { createdDay: "3", excludeCreatedDay: "3" },
      { category: "owner-complete", actorRole: "editor" },
      { category: "owner-complete", excludeActorRole: "owner" },
      { category: "owner-complete", recordKind: "workspace-bare" },
      { category: "owner-complete", hasTarget: "no" },
      { category: "local-bare", hasDetail: "yes" },
      { category: "local-bare", target: "recipe" },
      { category: "editor-partial", hasTarget: "yes", hasDetail: "yes" },
      { category: "editor-partial", hasTarget: "no", hasDetail: "no" },
      { category: "local-partial", hasActor: "yes" },
      { category: "local-partial", actor: "amy" },
      { category: "local-partial", minActorIdLength: "1" },
      { category: "owner-bare", hasActor: "no" },
      { category: "owner-bare", maxActorIdLength: "0" },
      { createdYearMonth: "2026-03", createdYear: "2025" },
      { createdYearMonth: "2026-03", excludeCreatedYear: "2026" },
      { createdYearMonth: "2026-03", createdMonth: "2" },
      { createdYearMonth: "2026-03", excludeCreatedMonth: "3" },
      { hasActor: "no", minActorIdLength: "1" },
      { hasActor: "yes", maxActorIdLength: "0" },
      { minIdLength: "9", maxIdLength: "1" },
      { minActorIdLength: "9", maxActorIdLength: "1" },
      { minActionLength: "9", maxActionLength: "1" },
      { action: "recipe.pinned", minActionLength: "14" },
      { action: "recipe.pinned", maxActionLength: "12" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.match(app, /監査ログの操作者区分/);
    assert.match(app, /監査ログの記録年月/);
    assert.match(app, /監査ログの記録日/);
    assert.match(app, /監査ログの記録ID文字数下限/);
    assert.match(app, /監査ログの操作者ID文字数下限/);
    assert.match(app, /監査ログの操作種別文字数下限/);
    assert.match(i18n, /Audit log operator category/);
    assert.match(i18n, /Audit log entry year and month/);
  });

  it("操作者区分とその除外で絞り込み、件数を集計する", async () => {
    const ownerComplete = await api(
      "/api/workspace/audit-log?category=owner-complete",
    );
    assert.deepEqual(idsOf(ownerComplete.body), ["entry-666666", "a1"]);
    const localPartial = await api(
      "/api/workspace/audit-log?category=local-partial",
    );
    assert.deepEqual(idsOf(localPartial.body), ["e3"]);
    const excludeEditorComplete = await api(
      "/api/workspace/audit-log?excludeCategory=editor-complete",
    );
    assert.equal(excludeEditorComplete.body.total, 7);
    // 🔢 操作者区分の件数は絞り込み前の全件から固定順で数える。
    assert.deepEqual(ownerComplete.body.counts.categories, [
      { value: "owner-complete", count: 2 },
      { value: "owner-partial", count: 0 },
      { value: "owner-bare", count: 1 },
      { value: "editor-complete", count: 1 },
      { value: "editor-partial", count: 1 },
      { value: "editor-bare", count: 0 },
      { value: "viewer-complete", count: 1 },
      { value: "viewer-partial", count: 0 },
      { value: "viewer-bare", count: 0 },
      { value: "local-complete", count: 0 },
      { value: "local-partial", count: 1 },
      { value: "local-bare", count: 1 },
    ]);
  });

  it("記録年月・記録日とその除外で絞り込み、件数を集計する", async () => {
    const march = await api(
      "/api/workspace/audit-log?createdYearMonth=2026-03",
    );
    assert.deepEqual(idsOf(march.body), [
      "entry-666666",
      "entry-5",
      "entry-4444",
    ]);
    const excludeFebruary = await api(
      "/api/workspace/audit-log?excludeCreatedYearMonth=2026-02",
    );
    assert.equal(excludeFebruary.body.total, 6);
    const day6 = await api("/api/workspace/audit-log?createdDay=6");
    assert.deepEqual(idsOf(day6.body), ["entry-666666"]);
    const excludeDay1 = await api(
      "/api/workspace/audit-log?excludeCreatedDay=1",
    );
    assert.equal(excludeDay1.body.total, 7);
    assert.deepEqual(march.body.counts.yearMonths, [
      { yearMonth: "2026-04", count: 2 },
      { yearMonth: "2026-03", count: 3 },
      { yearMonth: "2026-02", count: 2 },
      { yearMonth: "2025-01", count: 1 },
    ]);
    assert.deepEqual(
      march.body.counts.days,
      [1, 2, 3, 4, 5, 6, 7, 8].map((day) => ({ day, count: 1 })),
    );
  });

  it("記録ID・操作者ID・操作種別の文字数範囲で絞り込める", async () => {
    const minId = await api("/api/workspace/audit-log?minIdLength=8");
    assert.deepEqual(idsOf(minId.body), [
      "entry-88",
      "entry-666666",
      "entry-4444",
      "entry-22",
    ]);
    const maxId = await api("/api/workspace/audit-log?maxIdLength=2");
    assert.deepEqual(idsOf(maxId.body), ["e7", "e3", "a1"]);
    // 👤 操作者IDは owner-1 が 7 文字、ed-22 が 5 文字、viewer-333 が
    // 10 文字、操作者なしは 0 文字として数える。
    const noActorId = await api(
      "/api/workspace/audit-log?maxActorIdLength=0",
    );
    assert.deepEqual(idsOf(noActorId.body), ["entry-88", "e3"]);
    const minActorId = await api(
      "/api/workspace/audit-log?minActorIdLength=10",
    );
    assert.deepEqual(idsOf(minActorId.body), ["entry-5"]);
    const minAction = await api(
      "/api/workspace/audit-log?minActionLength=16",
    );
    assert.deepEqual(idsOf(minAction.body), ["e7", "entry-666666", "e3"]);
    const maxAction = await api(
      "/api/workspace/audit-log?maxActionLength=13",
    );
    assert.deepEqual(idsOf(maxAction.body), ["entry-5"]);
  });

  it("操作者区分・記録年月・記録日・文字数順に並べ替える", async () => {
    const cases = {
      category: ["entry-666666", "a1", "entry-4444", "entry-22", "e7", "entry-5", "e3", "entry-88"],
      "category-desc": ["entry-88", "e3", "entry-5", "e7", "entry-22", "entry-4444", "entry-666666", "a1"],
      "created-year-month-asc": ["a1", "e3", "entry-22", "entry-666666", "entry-5", "entry-4444", "entry-88", "e7"],
      "created-year-month-desc": ["entry-88", "e7", "entry-666666", "entry-5", "entry-4444", "e3", "entry-22", "a1"],
      "created-day-asc": ["a1", "entry-22", "e3", "entry-4444", "entry-5", "entry-666666", "e7", "entry-88"],
      "created-day-desc": ["entry-88", "e7", "entry-666666", "entry-5", "entry-4444", "e3", "entry-22", "a1"],
      "id-length-asc": ["e7", "e3", "a1", "entry-5", "entry-88", "entry-22", "entry-4444", "entry-666666"],
      "id-length-desc": ["entry-666666", "entry-4444", "entry-88", "entry-22", "entry-5", "e7", "e3", "a1"],
      "actor-id-length-asc": ["entry-88", "e3", "e7", "entry-22", "entry-666666", "entry-4444", "a1", "entry-5"],
      "actor-id-length-desc": ["entry-5", "entry-666666", "entry-4444", "a1", "e7", "entry-22", "entry-88", "e3"],
      "action-length-asc": ["entry-5", "a1", "entry-88", "entry-4444", "entry-22", "e7", "entry-666666", "e3"],
      "action-length-desc": ["e3", "e7", "entry-666666", "entry-88", "entry-4444", "entry-22", "a1", "entry-5"],
    };
    for (const [sort, expected] of Object.entries(cases)) {
      const result = await api(`/api/workspace/audit-log?sort=${sort}`);
      assert.deepEqual(idsOf(result.body), expected, sort);
    }
  });

  it("OpenAPI に新パラメータと集計が監査ログ側へ置かれている", async () => {
    const spec = await api("/api/openapi.json");
    const parameters =
      spec.body.paths["/api/workspace/audit-log"].get.parameters.map(
        (parameter) => parameter.name,
      );
    for (const name of [
      "category",
      "excludeCategory",
      "createdYearMonth",
      "excludeCreatedYearMonth",
      "createdDay",
      "excludeCreatedDay",
      "minIdLength",
      "maxIdLength",
      "minActorIdLength",
      "maxActorIdLength",
      "minActionLength",
      "maxActionLength",
    ])
      assert.ok(parameters.includes(name), name);
    const counts =
      spec.body.components.schemas.AuditLog.properties.counts.properties;
    assert.ok(counts.categories);
    assert.ok(counts.yearMonths);
    assert.ok(counts.days);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "category=owner",
      "excludeCategory=all",
      "createdYearMonth=2026-13",
      "createdYearMonth=2026-3",
      "excludeCreatedYearMonth=abc",
      "createdDay=0",
      "createdDay=32",
      "excludeCreatedDay=abc",
      "minIdLength=-1",
      "maxActorIdLength=1001",
      "minActionLength=abc",
      "category=local-bare&excludeCategory=local-bare",
      "createdYearMonth=2026-03&excludeCreatedYearMonth=2026-03",
      "createdDay=3&excludeCreatedDay=3",
      "category=owner-complete&actorRole=editor",
      "category=owner-complete&excludeActorRole=owner",
      "category=owner-complete&recordKind=workspace-bare",
      "category=owner-complete&hasTarget=no",
      "category=local-bare&hasDetail=yes",
      "category=local-bare&target=recipe",
      "category=editor-partial&hasTarget=yes&hasDetail=yes",
      "category=editor-partial&hasTarget=no&hasDetail=no",
      "category=local-partial&hasActor=yes",
      "category=local-partial&actor=amy",
      "category=local-partial&actorId=ed-22",
      "category=local-partial&minActorIdLength=1",
      "category=owner-bare&hasActor=no",
      "category=owner-bare&maxActorIdLength=0",
      "createdYearMonth=2026-03&createdYear=2025",
      "createdYearMonth=2026-03&excludeCreatedYear=2026",
      "createdYearMonth=2026-03&createdMonth=2",
      "createdYearMonth=2026-03&excludeCreatedMonth=3",
      "hasActor=no&minActorIdLength=1",
      "hasActor=yes&maxActorIdLength=0",
      "minIdLength=9&maxIdLength=1",
      "minActorIdLength=9&maxActorIdLength=1",
      "minActionLength=9&maxActionLength=1",
      "action=recipe.pinned&minActionLength=14",
      "action=recipe.pinned&maxActionLength=12",
      "actorId=ed-22&minActorIdLength=6",
      "actorId=ed-22&maxActorIdLength=4",
      "sort=operator",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
