// 📋 監査ログの検索拡充4のテスト
// 複合区分・記録月・記録曜日とその除外、操作者の有無・操作者名文字数範囲、
// 複合区分・操作者名文字数・記録ID順が既存条件と併せて効くことを固定する。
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
const PORT = 3291;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search4-data-"));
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
      seedEntry("entry-2", "2026-02-02T00:00:00.000Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("entry-3", "2026-02-03T00:00:00.000Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4", "2026-03-04T00:00:00.000Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T00:00:00.000Z", "recipe.pinned", {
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
      email: "audit-search4-owner@example.com",
      password: "audit-search4-password-1",
      name: "Audit Search4 Owner",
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
    seedEntry("entry-6", "2026-03-06T00:00:00.000Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
  );
  entries.push(
    seedEntry("entry-7", "2026-04-07T00:00:00.000Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-8", "2026-04-08T00:00:00.000Z", "backup.restored", {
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

describe("audit log search expansion 4", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      recordKind: "workspace-complete",
      excludeRecordKind: "local-bare",
      createdMonth: "3",
      excludeCreatedMonth: "2",
      createdWeekday: "3",
      excludeCreatedWeekday: "0",
      hasActor: "yes",
      minActorNameLength: "1",
      maxActorNameLength: "20",
      order: "record-kind-desc",
    });
    assert.equal(params.get("recordKind"), "workspace-complete");
    assert.equal(params.get("excludeRecordKind"), "local-bare");
    assert.equal(params.get("createdMonth"), "3");
    assert.equal(params.get("excludeCreatedMonth"), "2");
    assert.equal(params.get("createdWeekday"), "3");
    assert.equal(params.get("excludeCreatedWeekday"), "0");
    assert.equal(params.get("hasActor"), "yes");
    assert.equal(params.get("minActorNameLength"), "1");
    assert.equal(params.get("maxActorNameLength"), "20");
    assert.equal(params.get("sort"), "record-kind-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        recordKind: "local-partial",
        createdMonth: "2",
        createdWeekday: "2",
        hasActor: "no",
        minActorNameLength: "0",
        maxActorNameLength: "9",
        order: "id-asc",
      }),
      6,
    );
    for (const filters of [
      { recordKind: "local-bare", excludeRecordKind: "local-bare" },
      { createdMonth: "3", excludeCreatedMonth: "3" },
      { createdWeekday: "3", excludeCreatedWeekday: "3" },
      { recordKind: "local-complete", scope: "workspace" },
      { recordKind: "workspace-bare", excludeScope: "workspace" },
      { recordKind: "local-complete", hasTarget: "no" },
      { recordKind: "local-bare", hasDetail: "yes" },
      { recordKind: "local-bare", target: "recipe" },
      { recordKind: "workspace-partial", hasTarget: "yes", hasDetail: "yes" },
      { recordKind: "workspace-partial", hasTarget: "no", hasDetail: "no" },
      { hasActor: "no", actor: "amy" },
      { hasActor: "no", actorRole: "owner" },
      { hasActor: "no", minActorNameLength: "1" },
      { hasActor: "yes", actorRole: "local" },
      { hasActor: "yes", maxActorNameLength: "0" },
      { minActorNameLength: "9", maxActorNameLength: "1" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
      );
    assert.match(app, /監査ログの複合区分/);
    assert.match(app, /監査ログの記録月/);
    assert.match(app, /監査ログの記録曜日/);
    assert.match(app, /監査ログの操作者の有無/);
    assert.match(app, /監査ログの操作者名文字数下限/);
    assert.match(i18n, /Audit log record kind/);
    assert.match(i18n, /Audit log entry weekday/);
  });

  it("複合区分とその除外で絞り込み、件数を集計する", async () => {
    const workspaceComplete = await api(
      "/api/workspace/audit-log?recordKind=workspace-complete",
    );
    assert.deepEqual(idsOf(workspaceComplete.body), ["entry-6"]);
    const localPartial = await api(
      "/api/workspace/audit-log?recordKind=local-partial",
    );
    assert.deepEqual(idsOf(localPartial.body), ["entry-3"]);
    const excludeLocalComplete = await api(
      "/api/workspace/audit-log?excludeRecordKind=local-complete",
    );
    assert.deepEqual(idsOf(excludeLocalComplete.body), [
      "entry-8",
      "entry-7",
      "entry-6",
      "entry-4",
      "entry-3",
    ]);
    // 🔢 複合区分の件数は絞り込み前の全件から数える。
    assert.deepEqual(workspaceComplete.body.counts.recordKinds, [
      { value: "workspace-complete", count: 1 },
      { value: "workspace-partial", count: 1 },
      { value: "workspace-bare", count: 1 },
      { value: "local-complete", count: 3 },
      { value: "local-partial", count: 1 },
      { value: "local-bare", count: 1 },
    ]);
  });

  it("記録月・記録曜日とその除外で絞り込み、件数を集計する", async () => {
    const march = await api("/api/workspace/audit-log?createdMonth=3");
    assert.deepEqual(idsOf(march.body), ["entry-6", "entry-5", "entry-4"]);
    const excludeFebruary = await api(
      "/api/workspace/audit-log?excludeCreatedMonth=2",
    );
    assert.equal(excludeFebruary.body.total, 6);
    const wednesday = await api(
      "/api/workspace/audit-log?createdWeekday=3",
    );
    assert.deepEqual(idsOf(wednesday.body), ["entry-8", "entry-4", "entry-1"]);
    const excludeTuesday = await api(
      "/api/workspace/audit-log?excludeCreatedWeekday=2",
    );
    assert.equal(excludeTuesday.body.total, 6);
    assert.deepEqual(march.body.counts.months, [
      { month: 1, count: 1 },
      { month: 2, count: 2 },
      { month: 3, count: 3 },
      { month: 4, count: 2 },
    ]);
    assert.deepEqual(march.body.counts.weekdays, [
      { weekday: 1, count: 1 },
      { weekday: 2, count: 2 },
      { weekday: 3, count: 3 },
      { weekday: 4, count: 1 },
      { weekday: 5, count: 1 },
    ]);
  });

  it("操作者の有無・操作者名文字数範囲で絞り込める", async () => {
    const withActor = await api("/api/workspace/audit-log?hasActor=yes");
    assert.equal(withActor.body.total, 6);
    const withoutActor = await api("/api/workspace/audit-log?hasActor=no");
    assert.deepEqual(idsOf(withoutActor.body), ["entry-8", "entry-3"]);
    // 👤 操作者名は Zoe Owner が 9 文字、Amy Editor が 10 文字、なしは 0。
    const minName = await api(
      "/api/workspace/audit-log?minActorNameLength=10",
    );
    assert.deepEqual(idsOf(minName.body), ["entry-7", "entry-5", "entry-2"]);
    const maxName = await api(
      "/api/workspace/audit-log?maxActorNameLength=0",
    );
    assert.deepEqual(idsOf(maxName.body), ["entry-8", "entry-3"]);
    assert.deepEqual(withActor.body.counts.actorPresence, [
      { value: "yes", count: 6 },
      { value: "no", count: 2 },
    ]);
  });

  it("複合区分・操作者名文字数・記録ID順に並べ替える", async () => {
    const kind = await api("/api/workspace/audit-log?sort=record-kind");
    assert.deepEqual(idsOf(kind.body), [
      "entry-6",
      "entry-7",
      "entry-8",
      "entry-5",
      "entry-2",
      "entry-1",
      "entry-3",
      "entry-4",
    ]);
    const kindDesc = await api(
      "/api/workspace/audit-log?sort=record-kind-desc",
    );
    assert.deepEqual(idsOf(kindDesc.body), [
      "entry-4",
      "entry-3",
      "entry-5",
      "entry-2",
      "entry-1",
      "entry-8",
      "entry-7",
      "entry-6",
    ]);
    const actorLength = await api(
      "/api/workspace/audit-log?sort=actor-length-asc",
    );
    assert.deepEqual(idsOf(actorLength.body), [
      "entry-8",
      "entry-3",
      "entry-6",
      "entry-4",
      "entry-1",
      "entry-7",
      "entry-5",
      "entry-2",
    ]);
    const actorLengthDesc = await api(
      "/api/workspace/audit-log?sort=actor-length-desc",
    );
    assert.deepEqual(idsOf(actorLengthDesc.body), [
      "entry-7",
      "entry-5",
      "entry-2",
      "entry-6",
      "entry-4",
      "entry-1",
      "entry-8",
      "entry-3",
    ]);
    const idAsc = await api("/api/workspace/audit-log?sort=id-asc");
    assert.deepEqual(idsOf(idAsc.body), [
      "entry-1",
      "entry-2",
      "entry-3",
      "entry-4",
      "entry-5",
      "entry-6",
      "entry-7",
      "entry-8",
    ]);
    const idDesc = await api("/api/workspace/audit-log?sort=id-desc");
    assert.deepEqual(idsOf(idDesc.body), [
      "entry-8",
      "entry-7",
      "entry-6",
      "entry-5",
      "entry-4",
      "entry-3",
      "entry-2",
      "entry-1",
    ]);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "recordKind=workspace",
      "excludeRecordKind=all",
      "createdMonth=0",
      "createdMonth=13",
      "excludeCreatedMonth=abc",
      "createdWeekday=7",
      "excludeCreatedWeekday=-1",
      "hasActor=maybe",
      "minActorNameLength=-1",
      "maxActorNameLength=1001",
      "recordKind=local-bare&excludeRecordKind=local-bare",
      "createdMonth=3&excludeCreatedMonth=3",
      "createdWeekday=3&excludeCreatedWeekday=3",
      "recordKind=local-complete&scope=workspace",
      "recordKind=workspace-bare&excludeScope=workspace",
      "recordKind=local-complete&hasTarget=no",
      "recordKind=local-bare&hasDetail=yes",
      "recordKind=local-bare&target=recipe",
      "recordKind=workspace-partial&hasTarget=yes&hasDetail=yes",
      "recordKind=workspace-partial&hasTarget=no&hasDetail=no",
      "hasActor=no&actor=amy",
      "hasActor=no&actorRole=owner",
      "hasActor=no&minActorNameLength=1",
      "hasActor=yes&actorRole=local",
      "hasActor=yes&maxActorNameLength=0",
      "minActorNameLength=9&maxActorNameLength=1",
      "sort=record",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
