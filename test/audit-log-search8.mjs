// 📋 監査ログの検索拡充8のテスト
// 全区分・記録秒とその除外、記録ID・操作者ID・操作種別の
// 最長と最短の文字数差、全区分・記録秒・文字数差順が既存条件と
// 併せて効くことを固定する。専用サーバーへ監査ログを種として入れて確認する。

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
const PORT = 3340;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search8-data-"));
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
const editor = { id: "ed-22", name: "Amy", role: "editor" };
const viewer = { id: "viewer-333", name: "VicViewer", role: "viewer" };

before(async () => {
  writeFileSync(
    path.join(dataDir, "audit.json"),
    JSON.stringify([
      seedEntry("a1", "2025-01-01T05:10:11.000Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-22", "2026-02-02T23:20:22.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("e3", "2026-02-03T00:30:33.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4444", "2026-03-04T12:40:44.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T12:50:55.000Z", "recipe.pinned", {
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
      email: "audit-search8-owner@example.com",
      password: "audit-search8-password",
      name: "Audit Search8 Owner",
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
    seedEntry("entry-666666", "2026-03-06T01:05:06.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
    seedEntry("e7", "2026-04-07T01:15:17.000Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-88", "2026-04-08T23:25:28.000Z", "backup.restored", {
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

describe("audit log search expansion 8", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      fullCategory: "workspace-owner-complete-spaced",
      excludeFullCategory: "local-local-bare-compact",
      createdSecond: "6",
      excludeCreatedSecond: "0",
      minLengthSpread: "2",
      maxLengthSpread: "14",
      order: "full-category-desc",
    });
    assert.equal(params.get("fullCategory"), "workspace-owner-complete-spaced");
    assert.equal(params.get("excludeFullCategory"), "local-local-bare-compact");
    assert.equal(params.get("createdSecond"), "6");
    assert.equal(params.get("excludeCreatedSecond"), "0");
    assert.equal(params.get("minLengthSpread"), "2");
    assert.equal(params.get("maxLengthSpread"), "14");
    assert.equal(params.get("sort"), "full-category-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        fullCategory: "local-editor-complete-compact",
        createdSecond: "0",
        minLengthSpread: "0",
        order: "created-second-asc",
      }),
      4,
    );
    for (const filters of [
      { fullCategory: "local-owner-bare-spaced", excludeFullCategory: "local-owner-bare-spaced" },
      { createdSecond: "6", excludeCreatedSecond: "6" },
      { fullCategory: "workspace-owner-complete-spaced", extendedCategory: "workspace-owner-bare" },
      { fullCategory: "workspace-owner-complete-spaced", excludeExtendedCategory: "workspace-owner-complete" },
      { fullCategory: "workspace-owner-complete-spaced", scope: "local" },
      { fullCategory: "workspace-owner-complete-spaced", actorRole: "editor" },
      { fullCategory: "workspace-editor-target-only-compact", detailCategory: "workspace-editor-complete" },
      { fullCategory: "workspace-editor-target-only-compact", hasDetail: "yes" },
      { fullCategory: "local-local-detail-only-spaced" },
      { fullCategory: "local-owner-bare-spaced", hasActor: "no" },
      { fullCategory: "local-owner-bare-spaced", maxActorNameLength: "0" },
      // 📋 除外全区分が他の条件で固定される場合も知らせる。
      { extendedCategory: "workspace-local-bare", hasActor: "no", excludeFullCategory: "workspace-local-bare-compact" },
      { scope: "workspace", actorRole: "local", hasTarget: "no", hasDetail: "no", excludeFullCategory: "workspace-local-bare-compact" },
      { minLengthSpread: "14", maxLengthSpread: "2" },
      { minLengthSpread: "15", maxLongestLength: "14" },
      { minLengthSpread: "36", maxTotalLength: "35" },
      { minLongestLength: "14", maxShortestLength: "2", maxLengthSpread: "11" },
      { minIdLength: "20", maxActorIdLength: "5", maxActionLength: "16", maxLengthSpread: "3" },
      { minTotalLength: "40", maxShortestLength: "2", maxLengthSpread: "11" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.match(app, /監査ログの全区分/);
    assert.match(app, /監査ログの記録秒/);
    assert.match(app, /監査ログの文字数差下限/);
    assert.match(i18n, /Audit log full category/);
    assert.match(i18n, /Audit log entry second/);
  });

  it("全区分とその除外で絞り込み、件数を集計する", async () => {
    const workspaceOwner = await api(
      "/api/workspace/audit-log?fullCategory=workspace-owner-complete-spaced",
    );
    assert.deepEqual(idsOf(workspaceOwner.body), ["entry-666666"]);
    const editorCompact = await api(
      "/api/workspace/audit-log?fullCategory=local-editor-complete-compact",
    );
    assert.deepEqual(idsOf(editorCompact.body), ["entry-22"]);
    const detailOnly = await api(
      "/api/workspace/audit-log?fullCategory=local-local-detail-only-compact",
    );
    assert.deepEqual(idsOf(detailOnly.body), ["e3"]);
    const excludeWorkspaceLocal = await api(
      "/api/workspace/audit-log?excludeFullCategory=workspace-local-bare-compact",
    );
    assert.equal(excludeWorkspaceLocal.body.total, 7);
    // 🔢 全区分の件数は絞り込み前の全件から固定順で数える。
    assert.equal(workspaceOwner.body.counts.fullCategories.length, 64);
    assert.equal(
      workspaceOwner.body.counts.fullCategories[0].value,
      "workspace-owner-complete-spaced",
    );
    assert.equal(
      workspaceOwner.body.counts.fullCategories[63].value,
      "local-local-bare-compact",
    );
    assert.deepEqual(
      workspaceOwner.body.counts.fullCategories
        .filter((entry) => entry.count > 0)
        .map((entry) => [entry.value, entry.count]),
      [
        ["workspace-owner-complete-spaced", 1],
        ["workspace-editor-target-only-compact", 1],
        ["workspace-local-bare-compact", 1],
        ["local-owner-complete-spaced", 1],
        ["local-owner-bare-spaced", 1],
        ["local-editor-complete-compact", 1],
        ["local-viewer-complete-compact", 1],
        ["local-local-detail-only-compact", 1],
      ],
    );
  });

  it("記録秒とその除外で絞り込み、件数を集計する", async () => {
    const six = await api("/api/workspace/audit-log?createdSecond=6");
    assert.deepEqual(idsOf(six.body), ["entry-666666"]);
    const excludeSix = await api(
      "/api/workspace/audit-log?excludeCreatedSecond=6",
    );
    assert.equal(excludeSix.body.total, 7);
    assert.deepEqual(six.body.counts.seconds, [
      { second: 6, count: 1 },
      { second: 11, count: 1 },
      { second: 17, count: 1 },
      { second: 22, count: 1 },
      { second: 28, count: 1 },
      { second: 33, count: 1 },
      { second: 44, count: 1 },
      { second: 55, count: 1 },
    ]);
  });

  it("文字数差の範囲で絞り込める", async () => {
    // 🔢 文字数差は記録ID・操作者ID（操作者なしは 0）・操作種別の最長−最短。
    const minSpread = await api(
      "/api/workspace/audit-log?minLengthSpread=12",
    );
    assert.deepEqual(idsOf(minSpread.body), ["entry-88", "e7", "e3", "a1"]);
    const maxSpread = await api(
      "/api/workspace/audit-log?maxLengthSpread=9",
    );
    assert.deepEqual(idsOf(maxSpread.body), [
      "entry-666666",
      "entry-5",
      "entry-4444",
    ]);
    const exact = await api(
      "/api/workspace/audit-log?minLengthSpread=10&maxLengthSpread=10",
    );
    assert.deepEqual(idsOf(exact.body), ["entry-22"]);
  });

  it("全区分・記録秒・文字数差順に並べ替える", async () => {
    const cases = {
      "full-category": ["entry-666666", "e7", "entry-88", "a1", "entry-4444", "entry-22", "entry-5", "e3"],
      "full-category-desc": ["e3", "entry-5", "entry-22", "entry-4444", "a1", "entry-88", "e7", "entry-666666"],
      "created-second-asc": ["entry-666666", "a1", "e7", "entry-22", "entry-88", "e3", "entry-4444", "entry-5"],
      "created-second-desc": ["entry-5", "entry-4444", "e3", "entry-88", "entry-22", "e7", "a1", "entry-666666"],
      "length-spread-asc": ["entry-5", "entry-4444", "entry-666666", "entry-22", "a1", "e7", "entry-88", "e3"],
      "length-spread-desc": ["e3", "entry-88", "e7", "a1", "entry-22", "entry-666666", "entry-4444", "entry-5"],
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
      "fullCategory",
      "excludeFullCategory",
      "createdSecond",
      "excludeCreatedSecond",
      "minLengthSpread",
      "maxLengthSpread",
    ])
      assert.ok(parameters.includes(name), name);
    const counts =
      spec.body.components.schemas.AuditLog.properties.counts.properties;
    assert.ok(counts.fullCategories);
    assert.ok(counts.seconds);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "fullCategory=owner-complete-spaced",
      "excludeFullCategory=all",
      "createdSecond=-1",
      "createdSecond=60",
      "excludeCreatedSecond=abc",
      "minLengthSpread=-1",
      "maxLengthSpread=1001",
      "fullCategory=local-owner-bare-spaced&excludeFullCategory=local-owner-bare-spaced",
      "createdSecond=6&excludeCreatedSecond=6",
      "fullCategory=workspace-owner-complete-spaced&extendedCategory=workspace-owner-bare",
      "fullCategory=workspace-owner-complete-spaced&excludeExtendedCategory=workspace-owner-complete",
      "fullCategory=workspace-owner-complete-spaced&scope=local",
      "fullCategory=workspace-owner-complete-spaced&actorRole=editor",
      "fullCategory=workspace-editor-target-only-compact&detailCategory=workspace-editor-complete",
      "fullCategory=workspace-editor-target-only-compact&hasDetail=yes",
      "fullCategory=local-local-detail-only-spaced",
      "fullCategory=local-owner-bare-spaced&hasActor=no",
      "fullCategory=local-owner-bare-spaced&maxActorNameLength=0",
      "extendedCategory=workspace-local-bare&hasActor=no&excludeFullCategory=workspace-local-bare-compact",
      "scope=workspace&actorRole=local&hasTarget=no&hasDetail=no&excludeFullCategory=workspace-local-bare-compact",
      "minLengthSpread=14&maxLengthSpread=2",
      "minLengthSpread=15&maxLongestLength=14",
      "minLengthSpread=36&maxTotalLength=35",
      "minLongestLength=14&maxShortestLength=2&maxLengthSpread=11",
      "minIdLength=20&maxActorIdLength=5&maxActionLength=16&maxLengthSpread=3",
      "minTotalLength=40&maxShortestLength=2&maxLengthSpread=11",
      "sort=full",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
