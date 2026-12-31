// 📋 監査ログの検索拡充2のテスト
// 複数語・引用句・除外語のキーワードと検索対象、除外分類・除外操作・
// 除外ロール・記録範囲、関連度・対象順が既存条件と併せて効くことを固定する。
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
const PORT = 3273;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search2-data-"));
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
      seedEntry("entry-1", "2026-01-01T00:00:00.000Z", "recipe.deleted", {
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
      email: "audit-search2-owner@example.com",
      password: "audit-search2-password-1",
      name: "Audit Search2 Owner",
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

describe("audit log search expansion 2", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      query: " cleanup -lockout ",
      match: "detail",
      excludeActionGroup: "auth",
      excludeAction: "backup.exported",
      excludeActorRole: "viewer",
      scope: "local",
      order: "relevance",
    });
    assert.equal(params.get("q"), "cleanup -lockout");
    assert.equal(params.get("match"), "detail");
    assert.equal(params.get("excludeActionGroup"), "auth");
    assert.equal(params.get("excludeAction"), "backup.exported");
    assert.equal(params.get("excludeActorRole"), "viewer");
    assert.equal(params.get("scope"), "local");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        match: "actor",
        excludeAction: "recipe.deleted",
        scope: "workspace",
        order: "target-asc",
      }),
      4,
    );
    assert.equal(
      auditLogFilterError({
        ...emptyAuditLogFilters,
        action: "recipe.deleted",
        excludeActionGroup: "recipe",
      }),
      "conflict",
    );
    assert.equal(
      auditLogFilterError({
        ...emptyAuditLogFilters,
        scope: "workspace",
        actorRole: "local",
      }),
      "conflict",
    );
    assert.match(app, /監査ログ検索の対象/);
    assert.match(app, /監査ログの除外操作種別/);
    assert.match(app, /監査ログの記録範囲/);
    assert.match(i18n, /Audit log search target/);
    assert.match(i18n, /Excluded audit log action/);
  });

  it("複数語・引用句・除外語と検索対象で絞り込める", async () => {
    const multi = await api(
      `/api/workspace/audit-log?q=${encodeURIComponent("cleanup -lockout")}`,
    );
    assert.equal(multi.status, 200);
    assert.deepEqual(idsOf(multi.body), ["entry-6", "entry-5", "entry-1"]);
    assert.equal(multi.body.totalAll, 6);

    const phrase = await api(
      `/api/workspace/audit-log?q=${encodeURIComponent('"old flow"')}`,
    );
    assert.deepEqual(idsOf(phrase.body), ["entry-1"]);

    const byAction = await api("/api/workspace/audit-log?q=recipe&match=action");
    assert.deepEqual(idsOf(byAction.body), ["entry-5", "entry-1"]);

    const byDetail = await api("/api/workspace/audit-log?q=recipe&match=detail");
    assert.deepEqual(idsOf(byDetail.body), []);

    const byActor = await api("/api/workspace/audit-log?q=amy&match=actor");
    assert.deepEqual(idsOf(byActor.body), ["entry-5", "entry-2"]);

    const byId = await api("/api/workspace/audit-log?q=entry-3&match=id");
    assert.deepEqual(idsOf(byId.body), ["entry-3"]);
  });

  it("除外分類・除外操作・除外ロール・記録範囲で絞り込める", async () => {
    const excludeGroup = await api(
      "/api/workspace/audit-log?excludeActionGroup=recipe",
    );
    assert.deepEqual(idsOf(excludeGroup.body), [
      "entry-6",
      "entry-4",
      "entry-3",
      "entry-2",
    ]);

    const excludeAction = await api(
      "/api/workspace/audit-log?excludeAction=recipe.deleted",
    );
    assert.equal(excludeAction.body.total, 5);
    assert.ok(!idsOf(excludeAction.body).includes("entry-1"));

    const excludeRole = await api(
      "/api/workspace/audit-log?excludeActorRole=owner",
    );
    assert.deepEqual(idsOf(excludeRole.body), ["entry-5", "entry-3", "entry-2"]);

    const local = await api("/api/workspace/audit-log?scope=local");
    assert.equal(local.body.total, 5);
    const workspace = await api("/api/workspace/audit-log?scope=workspace");
    assert.deepEqual(idsOf(workspace.body), ["entry-6"]);

    // 🔢 記録範囲の件数は絞り込み前の全件から数える。
    assert.deepEqual(
      local.body.counts.scopes.find((entry) => entry.value === "workspace"),
      { value: "workspace", count: 1 },
    );
    assert.deepEqual(
      local.body.counts.scopes.find((entry) => entry.value === "local"),
      { value: "local", count: 5 },
    );
  });

  it("関連度・対象順に並べ替え、対象なしは後ろに置く", async () => {
    const relevance = await api(
      "/api/workspace/audit-log?q=cleanup&sort=relevance",
    );
    // ⭐ 補足が完全一致する entry-5、前方一致の entry-3・entry-1、
    // 部分一致の entry-6 の順になり、新しさだけでは決まらない。
    assert.deepEqual(idsOf(relevance.body), [
      "entry-5",
      "entry-3",
      "entry-1",
      "entry-6",
    ]);

    const targetAsc = await api("/api/workspace/audit-log?sort=target-asc");
    assert.deepEqual(idsOf(targetAsc.body), [
      "entry-2",
      "entry-1",
      "entry-5",
      "entry-6",
      "entry-4",
      "entry-3",
    ]);

    const targetDesc = await api("/api/workspace/audit-log?sort=target-desc");
    assert.deepEqual(idsOf(targetDesc.body), [
      "entry-6",
      "entry-5",
      "entry-1",
      "entry-2",
      "entry-4",
      "entry-3",
    ]);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "match=name",
      "scope=all",
      "excludeActionGroup=unknown",
      "excludeAction=recipe.unknown",
      "excludeActorRole=admin",
      "action=recipe.deleted&excludeAction=recipe.deleted",
      "actionGroup=recipe&excludeActionGroup=recipe",
      "actorRole=owner&excludeActorRole=owner",
      "action=recipe.deleted&excludeActionGroup=recipe",
      "actionGroup=recipe&excludeAction=recipe.deleted",
      "hasTarget=no&target=recipe-1",
      "hasDetail=no&detail=cleanup",
      "scope=local&actorRole=owner",
      "scope=workspace&actorRole=local",
      "sort=name",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
