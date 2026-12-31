// 📋 監査ログの検索拡充6のテスト
// 詳細区分・記録時とその除外、記録ID・操作者ID・操作種別の
// 合計／最長項目の文字数範囲、詳細区分・記録時・合計／最長順が既存条件と併せて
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
const PORT = 3320;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search6-data-"));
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
      seedEntry("a1", "2025-01-01T05:00:00.000Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-22", "2026-02-02T23:00:00.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("e3", "2026-02-03T00:00:00.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4444", "2026-03-04T12:00:00.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T12:00:00.000Z", "recipe.pinned", {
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
      email: "audit-search6-owner@example.com",
      password: "audit-search6-password-1",
      name: "Audit Search6 Owner",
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
    seedEntry("entry-666666", "2026-03-06T01:00:00.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
    seedEntry("e7", "2026-04-07T01:00:00.000Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-88", "2026-04-08T23:00:00.000Z", "backup.restored", {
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

describe("audit log search expansion 6", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      detailCategory: "workspace-owner-complete",
      excludeDetailCategory: "local-local-bare",
      createdHour: "12",
      excludeCreatedHour: "0",
      minTotalLength: "19",
      maxTotalLength: "35",
      minLongestLength: "13",
      maxLongestLength: "17",
      order: "detail-category-desc",
    });
    assert.equal(params.get("detailCategory"), "workspace-owner-complete");
    assert.equal(params.get("excludeDetailCategory"), "local-local-bare");
    assert.equal(params.get("createdHour"), "12");
    assert.equal(params.get("excludeCreatedHour"), "0");
    assert.equal(params.get("minTotalLength"), "19");
    assert.equal(params.get("maxTotalLength"), "35");
    assert.equal(params.get("minLongestLength"), "13");
    assert.equal(params.get("maxLongestLength"), "17");
    assert.equal(params.get("sort"), "detail-category-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        detailCategory: "local-editor-complete",
        createdHour: "0",
        minTotalLength: "0",
        maxLongestLength: "17",
        order: "created-hour-asc",
      }),
      5,
    );
    for (const filters of [
      {
        detailCategory: "local-owner-bare",
        excludeDetailCategory: "local-owner-bare",
      },
      { createdHour: "12", excludeCreatedHour: "12" },
      { detailCategory: "workspace-owner-complete", scope: "local" },
      { detailCategory: "workspace-owner-complete", excludeScope: "workspace" },
      { detailCategory: "workspace-owner-complete", actorRole: "editor" },
      { detailCategory: "workspace-owner-complete", excludeActorRole: "owner" },
      { detailCategory: "workspace-owner-complete", recordKind: "workspace-bare" },
      { detailCategory: "workspace-owner-complete", excludeRecordKind: "workspace-complete" },
      { detailCategory: "workspace-owner-complete", category: "owner-bare" },
      { detailCategory: "workspace-owner-complete", excludeCategory: "owner-complete" },
      { detailCategory: "workspace-owner-complete", hasTarget: "no" },
      { detailCategory: "local-local-bare", hasDetail: "yes" },
      { detailCategory: "local-local-bare", target: "recipe" },
      { detailCategory: "workspace-editor-partial", hasTarget: "yes", hasDetail: "yes" },
      { detailCategory: "workspace-editor-partial", hasTarget: "no", hasDetail: "no" },
      { detailCategory: "local-local-partial", hasActor: "yes" },
      { detailCategory: "local-local-partial", actor: "amy" },
      { detailCategory: "local-local-partial", minActorIdLength: "1" },
      { detailCategory: "local-owner-bare", hasActor: "no" },
      { detailCategory: "local-owner-bare", maxActorIdLength: "0" },
      { minTotalLength: "35", maxTotalLength: "19" },
      { minLongestLength: "17", maxLongestLength: "13" },
      { minIdLength: "10", minActorIdLength: "10", maxTotalLength: "19" },
      {
        minTotalLength: "36",
        maxIdLength: "12",
        maxActorIdLength: "10",
        maxActionLength: "13",
      },
      { minActionLength: "17", maxLongestLength: "16" },
      {
        minLongestLength: "18",
        maxIdLength: "12",
        maxActorIdLength: "10",
        maxActionLength: "17",
      },
      { minLongestLength: "18", maxTotalLength: "17" },
      { minTotalLength: "40", maxLongestLength: "13" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.match(app, /監査ログの詳細区分/);
    assert.match(app, /監査ログの記録時/);
    assert.match(app, /監査ログの合計文字数下限/);
    assert.match(app, /監査ログの最長項目文字数下限/);
    assert.match(i18n, /Audit log detail category/);
    assert.match(i18n, /Audit log entry hour/);
  });

  it("詳細区分とその除外で絞り込み、件数を集計する", async () => {
    const workspaceOwner = await api(
      "/api/workspace/audit-log?detailCategory=workspace-owner-complete",
    );
    assert.deepEqual(idsOf(workspaceOwner.body), ["entry-666666"]);
    const localOwnerComplete = await api(
      "/api/workspace/audit-log?detailCategory=local-owner-complete",
    );
    assert.deepEqual(idsOf(localOwnerComplete.body), ["a1"]);
    const excludeWorkspaceLocal = await api(
      "/api/workspace/audit-log?excludeDetailCategory=workspace-local-bare",
    );
    assert.equal(excludeWorkspaceLocal.body.total, 7);
    // 🔢 詳細区分の件数は絞り込み前の全件から固定順で数える。
    const expected = Object.fromEntries(
      workspaceOwner.body.counts.detailCategories.map((entry) => [
        entry.value,
        entry.count,
      ]),
    );
    assert.equal(workspaceOwner.body.counts.detailCategories.length, 24);
    assert.equal(
      workspaceOwner.body.counts.detailCategories[0].value,
      "workspace-owner-complete",
    );
    assert.equal(
      workspaceOwner.body.counts.detailCategories[23].value,
      "local-local-bare",
    );
    assert.deepEqual(
      Object.entries(expected).filter(([, count]) => count > 0),
      [
        ["workspace-owner-complete", 1],
        ["workspace-editor-partial", 1],
        ["workspace-local-bare", 1],
        ["local-owner-complete", 1],
        ["local-owner-bare", 1],
        ["local-editor-complete", 1],
        ["local-viewer-complete", 1],
        ["local-local-partial", 1],
      ],
    );
  });

  it("記録時とその除外で絞り込み、件数を集計する", async () => {
    const noon = await api("/api/workspace/audit-log?createdHour=12");
    assert.deepEqual(idsOf(noon.body), ["entry-5", "entry-4444"]);
    const excludeMidnight = await api(
      "/api/workspace/audit-log?excludeCreatedHour=0",
    );
    assert.equal(excludeMidnight.body.total, 7);
    assert.deepEqual(noon.body.counts.hours, [
      { hour: 0, count: 1 },
      { hour: 1, count: 2 },
      { hour: 5, count: 1 },
      { hour: 12, count: 2 },
      { hour: 23, count: 2 },
    ]);
  });

  it("合計・最長項目の文字数範囲で絞り込める", async () => {
    // 🔢 合計は記録ID・操作者ID（操作者なしは 0）・操作種別の合計、
    // 最長項目はそのうち最長として数える。
    const minTotal = await api("/api/workspace/audit-log?minTotalLength=30");
    assert.deepEqual(idsOf(minTotal.body), [
      "entry-666666",
      "entry-5",
      "entry-4444",
    ]);
    const maxTotal = await api("/api/workspace/audit-log?maxTotalLength=23");
    assert.deepEqual(idsOf(maxTotal.body), ["entry-88", "e7", "e3", "a1"]);
    const minLongest = await api(
      "/api/workspace/audit-log?minLongestLength=16",
    );
    assert.deepEqual(idsOf(minLongest.body), ["e7", "entry-666666", "e3"]);
    const maxLongest = await api(
      "/api/workspace/audit-log?maxLongestLength=14",
    );
    assert.deepEqual(idsOf(maxLongest.body), ["entry-5", "a1"]);
  });

  it("詳細区分・記録時・合計・最長項目順に並べ替える", async () => {
    const cases = {
      "detail-category": ["entry-666666", "e7", "entry-88", "a1", "entry-4444", "entry-22", "entry-5", "e3"],
      "detail-category-desc": ["e3", "entry-5", "entry-22", "entry-4444", "a1", "entry-88", "e7", "entry-666666"],
      "created-hour-asc": ["e3", "e7", "entry-666666", "a1", "entry-5", "entry-4444", "entry-88", "entry-22"],
      "created-hour-desc": ["entry-88", "entry-22", "entry-5", "entry-4444", "a1", "e7", "entry-666666", "e3"],
      "total-length-asc": ["e3", "entry-88", "e7", "a1", "entry-22", "entry-5", "entry-4444", "entry-666666"],
      "total-length-desc": ["entry-666666", "entry-4444", "entry-5", "entry-22", "entry-88", "e7", "a1", "e3"],
      "longest-length-asc": ["entry-5", "a1", "entry-88", "entry-4444", "entry-22", "e7", "entry-666666", "e3"],
      "longest-length-desc": ["e3", "e7", "entry-666666", "entry-88", "entry-4444", "entry-22", "a1", "entry-5"],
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
      "detailCategory",
      "excludeDetailCategory",
      "createdHour",
      "excludeCreatedHour",
      "minTotalLength",
      "maxTotalLength",
      "minLongestLength",
      "maxLongestLength",
    ])
      assert.ok(parameters.includes(name), name);
    const counts =
      spec.body.components.schemas.AuditLog.properties.counts.properties;
    assert.ok(counts.detailCategories);
    assert.ok(counts.hours);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "detailCategory=owner-complete",
      "excludeDetailCategory=all",
      "createdHour=-1",
      "createdHour=24",
      "excludeCreatedHour=abc",
      "minTotalLength=-1",
      "maxTotalLength=3001",
      "minLongestLength=abc",
      "maxLongestLength=1001",
      "detailCategory=local-owner-bare&excludeDetailCategory=local-owner-bare",
      "createdHour=12&excludeCreatedHour=12",
      "detailCategory=workspace-owner-complete&scope=local",
      "detailCategory=workspace-owner-complete&excludeScope=workspace",
      "detailCategory=workspace-owner-complete&actorRole=editor",
      "detailCategory=workspace-owner-complete&excludeActorRole=owner",
      "detailCategory=workspace-owner-complete&recordKind=workspace-bare",
      "detailCategory=workspace-owner-complete&excludeRecordKind=workspace-complete",
      "detailCategory=workspace-owner-complete&category=owner-bare",
      "detailCategory=workspace-owner-complete&excludeCategory=owner-complete",
      "detailCategory=workspace-owner-complete&hasTarget=no",
      "detailCategory=local-local-bare&hasDetail=yes",
      "detailCategory=local-local-bare&target=recipe",
      "detailCategory=workspace-editor-partial&hasTarget=yes&hasDetail=yes",
      "detailCategory=workspace-editor-partial&hasTarget=no&hasDetail=no",
      "detailCategory=local-local-partial&hasActor=yes",
      "detailCategory=local-local-partial&actor=amy",
      "detailCategory=local-local-partial&actorId=ed-22",
      "detailCategory=local-local-partial&minActorIdLength=1",
      "detailCategory=local-owner-bare&hasActor=no",
      "detailCategory=local-owner-bare&maxActorIdLength=0",
      "minTotalLength=35&maxTotalLength=19",
      "minLongestLength=17&maxLongestLength=13",
      "minIdLength=10&minActorIdLength=10&maxTotalLength=19",
      "minTotalLength=36&maxIdLength=12&maxActorIdLength=10&maxActionLength=13",
      "minActionLength=17&maxLongestLength=16",
      "minLongestLength=18&maxIdLength=12&maxActorIdLength=10&maxActionLength=17",
      "minLongestLength=18&maxTotalLength=17",
      "minTotalLength=40&maxLongestLength=13",
      "sort=detail",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
