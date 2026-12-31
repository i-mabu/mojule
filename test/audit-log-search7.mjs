// 📋 監査ログの検索拡充7のテスト
// 拡張区分・記録分とその除外、記録ID・操作者ID・操作種別の
// 最短項目の文字数範囲、拡張区分・記録分・最短順が既存条件と併せて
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
const PORT = 3321;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search7-data-"));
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
      seedEntry("a1", "2025-01-01T05:10:00.000Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-22", "2026-02-02T23:20:00.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("e3", "2026-02-03T00:30:00.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4444", "2026-03-04T12:40:00.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T12:50:00.000Z", "recipe.pinned", {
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
      email: "audit-search7-owner@example.com",
      password: "audit-search7-password-1",
      name: "Audit Search7 Owner",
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
    seedEntry("entry-666666", "2026-03-06T01:05:00.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
    seedEntry("e7", "2026-04-07T01:15:00.000Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-88", "2026-04-08T23:25:00.000Z", "backup.restored", {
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

describe("audit log search expansion 7", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      extendedCategory: "workspace-owner-complete",
      excludeExtendedCategory: "local-local-bare",
      createdMinute: "5",
      excludeCreatedMinute: "0",
      minShortestLength: "2",
      maxShortestLength: "7",
      order: "extended-category-desc",
    });
    assert.equal(params.get("extendedCategory"), "workspace-owner-complete");
    assert.equal(params.get("excludeExtendedCategory"), "local-local-bare");
    assert.equal(params.get("createdMinute"), "5");
    assert.equal(params.get("excludeCreatedMinute"), "0");
    assert.equal(params.get("minShortestLength"), "2");
    assert.equal(params.get("maxShortestLength"), "7");
    assert.equal(params.get("sort"), "extended-category-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        extendedCategory: "local-editor-complete",
        createdMinute: "0",
        minShortestLength: "0",
        order: "created-minute-asc",
      }),
      4,
    );
    for (const filters of [
      { extendedCategory: "local-owner-bare", excludeExtendedCategory: "local-owner-bare" },
      { createdMinute: "5", excludeCreatedMinute: "5" },
      { extendedCategory: "workspace-owner-complete", scope: "local" },
      { extendedCategory: "workspace-owner-complete", excludeScope: "workspace" },
      { extendedCategory: "workspace-owner-complete", actorRole: "editor" },
      { extendedCategory: "workspace-owner-complete", excludeActorRole: "owner" },
      { extendedCategory: "workspace-editor-target-only", recordKind: "workspace-complete" },
      { extendedCategory: "workspace-editor-target-only", excludeRecordKind: "workspace-partial" },
      { extendedCategory: "workspace-editor-target-only", category: "editor-complete" },
      { extendedCategory: "workspace-editor-target-only", excludeCategory: "editor-partial" },
      { extendedCategory: "workspace-editor-target-only", detailCategory: "workspace-editor-complete" },
      { extendedCategory: "workspace-editor-target-only", excludeDetailCategory: "workspace-editor-partial" },
      { extendedCategory: "workspace-editor-target-only", hasTarget: "no" },
      { extendedCategory: "workspace-editor-target-only", hasDetail: "yes" },
      { extendedCategory: "workspace-editor-target-only", detail: "nightly" },
      { extendedCategory: "workspace-editor-detail-only", target: "schedule" },
      { extendedCategory: "workspace-editor-target-only", maxTargetLength: "0" },
      { extendedCategory: "workspace-editor-target-only", minDetailLength: "1" },
      { extendedCategory: "local-local-detail-only", hasActor: "yes" },
      { extendedCategory: "local-local-detail-only", actor: "amy" },
      { extendedCategory: "local-local-detail-only", minActorIdLength: "1" },
      { extendedCategory: "local-local-detail-only", minShortestLength: "1" },
      { extendedCategory: "local-owner-bare", hasActor: "no" },
      { extendedCategory: "local-owner-bare", maxActorIdLength: "0" },
      // 📋 除外拡張区分が他の条件で固定される場合も知らせる。
      { scope: "workspace", actorRole: "owner", hasTarget: "yes", hasDetail: "yes", excludeExtendedCategory: "workspace-owner-complete" },
      { detailCategory: "workspace-editor-partial", hasTarget: "yes", hasDetail: "no", excludeExtendedCategory: "workspace-editor-target-only" },
      { minShortestLength: "7", maxShortestLength: "2" },
      { maxIdLength: "1", minShortestLength: "2" },
      { minIdLength: "3", minActorIdLength: "3", minActionLength: "3", maxShortestLength: "2" },
      { minShortestLength: "12", maxTotalLength: "35" },
      { minShortestLength: "14", maxLongestLength: "13" },
      { hasActor: "no", minShortestLength: "1" },
      { actorRole: "local", minShortestLength: "1" },
      { action: "recipe.pinned", minShortestLength: "14" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.match(app, /監査ログの拡張区分/);
    assert.match(app, /監査ログの記録分/);
    assert.match(app, /監査ログの最短項目文字数下限/);
    assert.match(i18n, /Audit log extended category/);
    assert.match(i18n, /Audit log entry minute/);
  });

  it("拡張区分とその除外で絞り込み、件数を集計する", async () => {
    const workspaceOwner = await api(
      "/api/workspace/audit-log?extendedCategory=workspace-owner-complete",
    );
    assert.deepEqual(idsOf(workspaceOwner.body), ["entry-666666"]);
    const targetOnly = await api(
      "/api/workspace/audit-log?extendedCategory=workspace-editor-target-only",
    );
    assert.deepEqual(idsOf(targetOnly.body), ["e7"]);
    const detailOnly = await api(
      "/api/workspace/audit-log?extendedCategory=local-local-detail-only",
    );
    assert.deepEqual(idsOf(detailOnly.body), ["e3"]);
    const excludeWorkspaceLocal = await api(
      "/api/workspace/audit-log?excludeExtendedCategory=workspace-local-bare",
    );
    assert.equal(excludeWorkspaceLocal.body.total, 7);
    // 🔢 拡張区分の件数は絞り込み前の全件から固定順で数える。
    const expected = Object.fromEntries(
      workspaceOwner.body.counts.extendedCategories.map((entry) => [
        entry.value,
        entry.count,
      ]),
    );
    assert.equal(workspaceOwner.body.counts.extendedCategories.length, 32);
    assert.equal(
      workspaceOwner.body.counts.extendedCategories[0].value,
      "workspace-owner-complete",
    );
    assert.equal(
      workspaceOwner.body.counts.extendedCategories[31].value,
      "local-local-bare",
    );
    assert.deepEqual(
      Object.entries(expected).filter(([, count]) => count > 0),
      [
        ["workspace-owner-complete", 1],
        ["workspace-editor-target-only", 1],
        ["workspace-local-bare", 1],
        ["local-owner-complete", 1],
        ["local-owner-bare", 1],
        ["local-editor-complete", 1],
        ["local-viewer-complete", 1],
        ["local-local-detail-only", 1],
      ],
    );
  });

  it("記録分とその除外で絞り込み、件数を集計する", async () => {
    const five = await api("/api/workspace/audit-log?createdMinute=5");
    assert.deepEqual(idsOf(five.body), ["entry-666666"]);
    const excludeFive = await api(
      "/api/workspace/audit-log?excludeCreatedMinute=5",
    );
    assert.equal(excludeFive.body.total, 7);
    assert.deepEqual(five.body.counts.minutes, [
      { minute: 5, count: 1 },
      { minute: 10, count: 1 },
      { minute: 15, count: 1 },
      { minute: 20, count: 1 },
      { minute: 25, count: 1 },
      { minute: 30, count: 1 },
      { minute: 40, count: 1 },
      { minute: 50, count: 1 },
    ]);
  });

  it("最短項目の文字数範囲で絞り込める", async () => {
    // 🔢 最短項目は記録ID・操作者ID（操作者なしは 0）・操作種別のうち最短。
    const minShortest = await api(
      "/api/workspace/audit-log?minShortestLength=7",
    );
    assert.deepEqual(idsOf(minShortest.body), [
      "entry-666666",
      "entry-5",
      "entry-4444",
    ]);
    const maxShortest = await api(
      "/api/workspace/audit-log?maxShortestLength=2",
    );
    assert.deepEqual(idsOf(maxShortest.body), ["entry-88", "e7", "e3", "a1"]);
    const exact = await api(
      "/api/workspace/audit-log?minShortestLength=5&maxShortestLength=5",
    );
    assert.deepEqual(idsOf(exact.body), ["entry-22"]);
  });

  it("拡張区分・記録分・最短項目順に並べ替える", async () => {
    const cases = {
      "extended-category": ["entry-666666", "e7", "entry-88", "a1", "entry-4444", "entry-22", "entry-5", "e3"],
      "extended-category-desc": ["e3", "entry-5", "entry-22", "entry-4444", "a1", "entry-88", "e7", "entry-666666"],
      "created-minute-asc": ["entry-666666", "a1", "e7", "entry-22", "entry-88", "e3", "entry-4444", "entry-5"],
      "created-minute-desc": ["entry-5", "entry-4444", "e3", "entry-88", "entry-22", "e7", "a1", "entry-666666"],
      "shortest-length-asc": ["entry-88", "e3", "e7", "a1", "entry-22", "entry-666666", "entry-5", "entry-4444"],
      "shortest-length-desc": ["entry-666666", "entry-5", "entry-4444", "entry-22", "e7", "a1", "entry-88", "e3"],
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
      "extendedCategory",
      "excludeExtendedCategory",
      "createdMinute",
      "excludeCreatedMinute",
      "minShortestLength",
      "maxShortestLength",
    ])
      assert.ok(parameters.includes(name), name);
    const counts =
      spec.body.components.schemas.AuditLog.properties.counts.properties;
    assert.ok(counts.extendedCategories);
    assert.ok(counts.minutes);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "extendedCategory=owner-complete",
      "excludeExtendedCategory=all",
      "createdMinute=-1",
      "createdMinute=60",
      "excludeCreatedMinute=abc",
      "minShortestLength=-1",
      "maxShortestLength=1001",
      "extendedCategory=local-owner-bare&excludeExtendedCategory=local-owner-bare",
      "createdMinute=5&excludeCreatedMinute=5",
      "extendedCategory=workspace-owner-complete&scope=local",
      "extendedCategory=workspace-owner-complete&excludeScope=workspace",
      "extendedCategory=workspace-owner-complete&actorRole=editor",
      "extendedCategory=workspace-owner-complete&excludeActorRole=owner",
      "extendedCategory=workspace-editor-target-only&recordKind=workspace-complete",
      "extendedCategory=workspace-editor-target-only&excludeRecordKind=workspace-partial",
      "extendedCategory=workspace-editor-target-only&category=editor-complete",
      "extendedCategory=workspace-editor-target-only&excludeCategory=editor-partial",
      "extendedCategory=workspace-editor-target-only&detailCategory=workspace-editor-complete",
      "extendedCategory=workspace-editor-target-only&excludeDetailCategory=workspace-editor-partial",
      "extendedCategory=workspace-editor-target-only&hasTarget=no",
      "extendedCategory=workspace-editor-target-only&hasDetail=yes",
      "extendedCategory=workspace-editor-target-only&detail=nightly",
      "extendedCategory=workspace-editor-detail-only&target=schedule",
      "extendedCategory=workspace-editor-target-only&maxTargetLength=0",
      "extendedCategory=workspace-editor-target-only&minDetailLength=1",
      "extendedCategory=local-local-detail-only&hasActor=yes",
      "extendedCategory=local-local-detail-only&actor=amy",
      "extendedCategory=local-local-detail-only&actorId=ed-22",
      "extendedCategory=local-local-detail-only&minActorIdLength=1",
      "extendedCategory=local-local-detail-only&minShortestLength=1",
      "extendedCategory=local-owner-bare&hasActor=no",
      "extendedCategory=local-owner-bare&maxActorIdLength=0",
      "scope=workspace&actorRole=owner&hasTarget=yes&hasDetail=yes&excludeExtendedCategory=workspace-owner-complete",
      "detailCategory=workspace-editor-partial&hasTarget=yes&hasDetail=no&excludeExtendedCategory=workspace-editor-target-only",
      "minShortestLength=7&maxShortestLength=2",
      "maxIdLength=1&minShortestLength=2",
      "minIdLength=3&minActorIdLength=3&minActionLength=3&maxShortestLength=2",
      "minShortestLength=12&maxTotalLength=35",
      "minShortestLength=14&maxLongestLength=13",
      "hasActor=no&minShortestLength=1",
      "actorRole=local&minShortestLength=1",
      "action=recipe.pinned&minShortestLength=14",
      "sort=extended",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
