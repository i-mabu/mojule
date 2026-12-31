// 📋 監査ログの検索拡充のテスト
// 補足検索・対象／補足の有無・操作／操作者順・選択肢の件数集計と
// 全件数が、既存条件と併せて効くことを固定する。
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
const { activeAuditLogFilterCount, auditLogParams, emptyAuditLogFilters } =
  await import(
    `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
  );

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3272;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search-data-"));
let child;
let ownerCookie = "";

function seedEntry(id, createdAt, action, extra = {}) {
  return {
    id,
    createdAt,
    action,
    actor: extra.actor ?? null,
    workspaceId: null,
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
      email: "audit-search-owner@example.com",
      password: "audit-search-password-1",
      name: "Audit Search Owner",
    }),
  });
  assert.equal(registered.status, 201);
  const cookies =
    typeof registered.headers.getSetCookie === "function"
      ? registered.headers.getSetCookie()
      : [registered.headers.get("set-cookie")].filter(Boolean);
  ownerCookie = cookies[0].split(";")[0];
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

describe("audit log search expansion", () => {
  it("画面の新条件を API のクエリへ変換する", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      detail: " cleanup ",
      hasTarget: "yes",
      hasDetail: "no",
      order: "actor-asc",
    });
    assert.equal(params.get("detail"), "cleanup");
    assert.equal(params.get("hasTarget"), "yes");
    assert.equal(params.get("hasDetail"), "no");
    assert.equal(params.get("sort"), "actor-asc");
    assert.equal(params.get("order"), null);
    // 📌 従来の新旧は order のまま送り、既定は送らない。
    assert.equal(
      auditLogParams({ ...emptyAuditLogFilters, order: "oldest" }).get(
        "order",
      ),
      "oldest",
    );
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        detail: "x",
        hasTarget: "no",
        order: "action-desc",
      }),
      3,
    );
    assert.match(app, /監査ログの補足検索/);
    assert.match(app, /監査ログの対象の有無/);
    assert.match(app, /auditCounts/);
    assert.match(i18n, /Search audit log details/);
    assert.match(i18n, /Actor name ascending/);
  });

  it("補足検索と対象・補足の有無で絞り込める", async () => {
    const byDetail = await api("/api/workspace/audit-log?detail=cleanup");
    assert.equal(byDetail.status, 200);
    assert.deepEqual(idsOf(byDetail.body), ["entry-3", "entry-1"]);
    assert.equal(byDetail.body.total, 2);
    assert.equal(byDetail.body.totalAll, 4);

    const noTarget = await api("/api/workspace/audit-log?hasTarget=no");
    assert.deepEqual(idsOf(noTarget.body), ["entry-4", "entry-3"]);

    const noDetail = await api("/api/workspace/audit-log?hasDetail=no");
    assert.deepEqual(idsOf(noDetail.body), ["entry-4"]);

    const combined = await api(
      "/api/workspace/audit-log?hasTarget=yes&hasDetail=yes&detail=key",
    );
    assert.deepEqual(idsOf(combined.body), ["entry-2"]);
  });

  it("操作種別・操作者名順に並べ替え、ローカル操作は後ろに置く", async () => {
    const byAction = await api("/api/workspace/audit-log?sort=action-asc");
    assert.deepEqual(idsOf(byAction.body), [
      "entry-2",
      "entry-3",
      "entry-4",
      "entry-1",
    ]);

    const byActor = await api("/api/workspace/audit-log?sort=actor-asc");
    assert.deepEqual(idsOf(byActor.body), [
      "entry-2",
      "entry-4",
      "entry-1",
      "entry-3",
    ]);

    const byActorDesc = await api(
      "/api/workspace/audit-log?sort=actor-desc&order=oldest",
    );
    assert.deepEqual(idsOf(byActorDesc.body), [
      "entry-4",
      "entry-1",
      "entry-2",
      "entry-3",
    ]);
  });

  it("選択肢の件数は絞り込み前の全件から数える", async () => {
    const filtered = await api(
      "/api/workspace/audit-log?action=recipe.deleted",
    );
    assert.equal(filtered.body.total, 1);
    assert.equal(filtered.body.totalAll, 4);
    const counts = filtered.body.counts;
    assert.deepEqual(
      counts.actionGroups.find((entry) => entry.group === "recipe"),
      { group: "recipe", count: 1 },
    );
    assert.deepEqual(
      counts.actions.find((entry) => entry.action === "api_key.created"),
      { action: "api_key.created", count: 1 },
    );
    assert.deepEqual(
      counts.actorRoles.find((entry) => entry.role === "owner"),
      { role: "owner", count: 2 },
    );
    assert.deepEqual(
      counts.actorRoles.find((entry) => entry.role === "local"),
      { role: "local", count: 1 },
    );
    assert.ok(
      counts.actors.some(
        (entry) => entry.actor === "Zoe Owner" && entry.count === 2,
      ),
    );
    assert.deepEqual(
      counts.hasTarget.find((entry) => entry.value === "yes"),
      { value: "yes", count: 2 },
    );
    assert.deepEqual(
      counts.hasDetail.find((entry) => entry.value === "no"),
      { value: "no", count: 1 },
    );
  });

  it("不正な新条件と未知パラメータは 400 で返す", async () => {
    for (const query of [
      "hasTarget=maybe",
      "hasDetail=1",
      "sort=name",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
