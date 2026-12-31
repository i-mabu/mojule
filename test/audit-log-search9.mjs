// 📋 監査ログの検索拡充9のテスト
// 完全区分・記録ミリ秒とその除外、中央値項目の文字数、
// 操作者名・補足の単語数、対応する並び順が既存条件と併せて
// 効くことを固定する。補足などの値は集計に含めない。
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
const PORT = 3349;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-audit-search9-data-"));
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
      seedEntry("a1", "2025-01-01T05:10:11.101Z", "recipe.deleted", {
        actor: owner,
        target: "recipe-1",
        detail: "cleanup of old flow",
      }),
      seedEntry("entry-22", "2026-02-02T23:20:22.202Z", "api_key.created", {
        actor: editor,
        target: "key-1",
        detail: "deploy key",
      }),
      seedEntry("e3", "2026-02-03T00:30:33.303Z", "auth.login_locked", {
        detail: "cleanup lockout",
      }),
      seedEntry("entry-4444", "2026-03-04T12:40:44.404Z", "backup.exported", {
        actor: owner,
      }),
      seedEntry("entry-5", "2026-03-05T12:50:55.505Z", "recipe.pinned", {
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
      email: "audit-search9-owner@example.com",
      password: "audit-search9-password",
      name: "Audit Search9 Owner",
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
    seedEntry("entry-666666", "2026-03-06T01:05:06.606Z", "schedule.created", {
      actor: owner,
      workspaceId,
      target: "schedule-1",
      detail: "nightly cleanup",
    }),
    seedEntry("e7", "2026-04-07T01:15:17.707Z", "schedule.updated", {
      actor: editor,
      workspaceId,
      target: "schedule-1",
    }),
    seedEntry("entry-88", "2026-04-08T23:25:28.808Z", "backup.restored", {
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

describe("audit log search expansion 9", () => {
  it("画面の新条件を API のクエリへ変換し、重なりを知らせる", () => {
    const params = auditLogParams({
      ...emptyAuditLogFilters,
      completeCategory: "workspace-owner-complete-spaced-detail-spaced",
      excludeCompleteCategory: "local-local-bare-compact-detail-compact",
      createdMillisecond: "606",
      excludeCreatedMillisecond: "0",
      minMedianLength: "2",
      maxMedianLength: "12",
      minActorNameWords: "0",
      maxActorNameWords: "2",
      minDetailWords: "0",
      maxDetailWords: "4",
      order: "complete-category-desc",
    });
    assert.equal(
      params.get("completeCategory"),
      "workspace-owner-complete-spaced-detail-spaced",
    );
    assert.equal(
      params.get("excludeCompleteCategory"),
      "local-local-bare-compact-detail-compact",
    );
    assert.equal(params.get("createdMillisecond"), "606");
    assert.equal(params.get("excludeCreatedMillisecond"), "0");
    assert.equal(params.get("minMedianLength"), "2");
    assert.equal(params.get("maxMedianLength"), "12");
    assert.equal(params.get("minActorNameWords"), "0");
    assert.equal(params.get("maxActorNameWords"), "2");
    assert.equal(params.get("minDetailWords"), "0");
    assert.equal(params.get("maxDetailWords"), "4");
    assert.equal(params.get("sort"), "complete-category-desc");
    assert.equal(auditLogParams(emptyAuditLogFilters).size, 0);
    assert.equal(
      activeAuditLogFilterCount({
        ...emptyAuditLogFilters,
        completeCategory: "local-editor-complete-compact-detail-spaced",
        createdMillisecond: "0",
        minMedianLength: "0",
        minDetailWords: "0",
        order: "created-millisecond-asc",
      }),
      5,
    );
    for (const filters of [
      { completeCategory: "local-owner-bare-spaced-detail-compact", excludeCompleteCategory: "local-owner-bare-spaced-detail-compact" },
      { createdMillisecond: "606", excludeCreatedMillisecond: "606" },
      { completeCategory: "workspace-owner-complete-spaced-detail-spaced", fullCategory: "workspace-owner-bare-spaced" },
      { completeCategory: "workspace-owner-complete-spaced-detail-spaced", excludeFullCategory: "workspace-owner-complete-spaced" },
      { completeCategory: "workspace-owner-complete-spaced-detail-spaced", scope: "local" },
      { completeCategory: "workspace-editor-target-only-compact-detail-spaced" },
      { completeCategory: "workspace-owner-complete-spaced-detail-spaced", hasDetail: "no" },
      { completeCategory: "workspace-owner-complete-spaced-detail-spaced", maxDetailWords: "1" },
      { completeCategory: "local-viewer-complete-compact-detail-compact", minDetailWords: "2" },
      { completeCategory: "local-local-detail-only-compact-detail-spaced", maxActorNameWords: "1", fullCategory: "local-local-detail-only-spaced" },
      // 📋 除外完全区分が他の条件で固定される場合も知らせる。
      { fullCategory: "workspace-local-bare-compact", excludeCompleteCategory: "workspace-local-bare-compact-detail-compact" },
      { scope: "workspace", actorRole: "local", hasTarget: "no", hasDetail: "no", excludeCompleteCategory: "workspace-local-bare-compact-detail-compact" },
      { minMedianLength: "12", maxMedianLength: "2" },
      { minMedianLength: "13", maxLongestLength: "12" },
      { maxMedianLength: "1", minShortestLength: "2" },
      { minMedianLength: "10", maxTotalLength: "19" },
      { minIdLength: "20", maxActorIdLength: "5", maxActionLength: "16", minMedianLength: "17" },
      { minActorNameWords: "3", maxActorNameWords: "2" },
      { minActorNameWords: "2", maxActorNameLength: "2" },
      { minActorNameWords: "1", hasActor: "no" },
      { maxActorNameWords: "0", minActorNameLength: "1" },
      { minDetailWords: "3", maxDetailWords: "2" },
      { minDetailWords: "2", maxDetailLength: "2" },
      { minDetailWords: "1", hasDetail: "no" },
      { maxDetailWords: "0", detail: "cleanup" },
    ])
      assert.equal(
        auditLogFilterError({ ...emptyAuditLogFilters, ...filters }),
        "conflict",
        JSON.stringify(filters),
      );
    assert.match(app, /監査ログの完全区分/);
    assert.match(app, /監査ログの記録ミリ秒/);
    assert.match(app, /監査ログの中央値項目文字数下限/);
    assert.match(app, /監査ログの補足の単語数下限/);
    assert.match(i18n, /Audit log complete category/);
    assert.match(i18n, /Audit log entry millisecond/);
  });

  it("完全区分とその除外で絞り込み、件数を集計する", async () => {
    const workspaceOwner = await api(
      "/api/workspace/audit-log?completeCategory=workspace-owner-complete-spaced-detail-spaced",
    );
    assert.deepEqual(idsOf(workspaceOwner.body), ["entry-666666"]);
    const editorCompact = await api(
      "/api/workspace/audit-log?completeCategory=local-editor-complete-compact-detail-spaced",
    );
    assert.deepEqual(idsOf(editorCompact.body), ["entry-22"]);
    const detailCompact = await api(
      "/api/workspace/audit-log?completeCategory=local-viewer-complete-compact-detail-compact",
    );
    assert.deepEqual(idsOf(detailCompact.body), ["entry-5"]);
    const excludeWorkspaceLocal = await api(
      "/api/workspace/audit-log?excludeCompleteCategory=workspace-local-bare-compact-detail-compact",
    );
    assert.equal(excludeWorkspaceLocal.body.total, 7);
    // 🔢 完全区分の件数は絞り込み前の全件から固定順で数える。
    assert.equal(workspaceOwner.body.counts.completeCategories.length, 128);
    assert.equal(
      workspaceOwner.body.counts.completeCategories[0].value,
      "workspace-owner-complete-spaced-detail-spaced",
    );
    assert.equal(
      workspaceOwner.body.counts.completeCategories[127].value,
      "local-local-bare-compact-detail-compact",
    );
    assert.deepEqual(
      workspaceOwner.body.counts.completeCategories
        .filter((entry) => entry.count > 0)
        .map((entry) => [entry.value, entry.count]),
      [
        ["workspace-owner-complete-spaced-detail-spaced", 1],
        ["workspace-editor-target-only-compact-detail-compact", 1],
        ["workspace-local-bare-compact-detail-compact", 1],
        ["local-owner-complete-spaced-detail-spaced", 1],
        ["local-owner-bare-spaced-detail-compact", 1],
        ["local-editor-complete-compact-detail-spaced", 1],
        ["local-viewer-complete-compact-detail-compact", 1],
        ["local-local-detail-only-compact-detail-spaced", 1],
      ],
    );
    // 🔐 補足などの値は集計に含めない。
    const countsText = JSON.stringify(workspaceOwner.body.counts);
    assert.ok(!countsText.includes("cleanup"));
    assert.ok(!countsText.includes("nightly"));
    assert.ok(!countsText.includes("deploy"));
  });

  it("記録ミリ秒とその除外で絞り込み、件数を集計する", async () => {
    const target = await api(
      "/api/workspace/audit-log?createdMillisecond=606",
    );
    assert.deepEqual(idsOf(target.body), ["entry-666666"]);
    const exclude = await api(
      "/api/workspace/audit-log?excludeCreatedMillisecond=606",
    );
    assert.equal(exclude.body.total, 7);
    assert.deepEqual(target.body.counts.milliseconds, [
      { millisecond: 101, count: 1 },
      { millisecond: 202, count: 1 },
      { millisecond: 303, count: 1 },
      { millisecond: 404, count: 1 },
      { millisecond: 505, count: 1 },
      { millisecond: 606, count: 1 },
      { millisecond: 707, count: 1 },
      { millisecond: 808, count: 1 },
    ]);
  });

  it("中央値項目の文字数範囲で絞り込める", async () => {
    // 🔢 中央値項目は記録ID・操作者ID（操作者なしは 0）・操作種別の真ん中。
    const minMedian = await api(
      "/api/workspace/audit-log?minMedianLength=10",
    );
    assert.deepEqual(idsOf(minMedian.body), [
      "entry-666666",
      "entry-5",
      "entry-4444",
    ]);
    const maxMedian = await api(
      "/api/workspace/audit-log?maxMedianLength=5",
    );
    assert.deepEqual(idsOf(maxMedian.body), ["e7", "e3"]);
    const exact = await api(
      "/api/workspace/audit-log?minMedianLength=8&maxMedianLength=8",
    );
    assert.deepEqual(idsOf(exact.body), ["entry-88", "entry-22"]);
  });

  it("操作者名・補足の単語数範囲で絞り込める", async () => {
    const actorMin = await api(
      "/api/workspace/audit-log?minActorNameWords=2",
    );
    assert.deepEqual(idsOf(actorMin.body), [
      "entry-666666",
      "entry-4444",
      "a1",
    ]);
    const actorMax = await api(
      "/api/workspace/audit-log?maxActorNameWords=0",
    );
    assert.deepEqual(idsOf(actorMax.body), ["entry-88", "e3"]);
    const detailMin = await api(
      "/api/workspace/audit-log?minDetailWords=2",
    );
    assert.deepEqual(idsOf(detailMin.body), [
      "entry-666666",
      "e3",
      "entry-22",
      "a1",
    ]);
    const detailMax = await api(
      "/api/workspace/audit-log?maxDetailWords=1",
    );
    assert.deepEqual(idsOf(detailMax.body), [
      "entry-88",
      "e7",
      "entry-5",
      "entry-4444",
    ]);
  });

  it("完全区分・記録ミリ秒・中央値項目・単語数順に並べ替える", async () => {
    const cases = {
      "complete-category": ["entry-666666", "e7", "entry-88", "a1", "entry-4444", "entry-22", "entry-5", "e3"],
      "complete-category-desc": ["e3", "entry-5", "entry-22", "entry-4444", "a1", "entry-88", "e7", "entry-666666"],
      "created-millisecond-asc": ["a1", "entry-22", "e3", "entry-4444", "entry-5", "entry-666666", "e7", "entry-88"],
      "created-millisecond-desc": ["entry-88", "e7", "entry-666666", "entry-5", "entry-4444", "e3", "entry-22", "a1"],
      "median-length-asc": ["e3", "e7", "a1", "entry-88", "entry-22", "entry-5", "entry-4444", "entry-666666"],
      "median-length-desc": ["entry-666666", "entry-5", "entry-4444", "entry-88", "entry-22", "a1", "e7", "e3"],
      "actor-name-words-asc": ["entry-88", "e3", "e7", "entry-5", "entry-22", "entry-666666", "entry-4444", "a1"],
      "actor-name-words-desc": ["entry-666666", "entry-4444", "a1", "e7", "entry-5", "entry-22", "entry-88", "e3"],
      "detail-words-asc": ["entry-88", "e7", "entry-4444", "entry-5", "entry-666666", "e3", "entry-22", "a1"],
      "detail-words-desc": ["a1", "entry-666666", "e3", "entry-22", "entry-5", "entry-88", "e7", "entry-4444"],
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
      "completeCategory",
      "excludeCompleteCategory",
      "createdMillisecond",
      "excludeCreatedMillisecond",
      "minMedianLength",
      "maxMedianLength",
      "minActorNameWords",
      "maxActorNameWords",
      "minDetailWords",
      "maxDetailWords",
    ])
      assert.ok(parameters.includes(name), name);
    const counts =
      spec.body.components.schemas.AuditLog.properties.counts.properties;
    assert.ok(counts.completeCategories);
    assert.ok(counts.milliseconds);
  });

  it("不正な新条件・矛盾・未知パラメータは 400 で返す", async () => {
    for (const query of [
      "completeCategory=owner-complete-spaced-detail-spaced",
      "excludeCompleteCategory=all",
      "createdMillisecond=-1",
      "createdMillisecond=1000",
      "excludeCreatedMillisecond=abc",
      "minMedianLength=-1",
      "maxMedianLength=1001",
      "minActorNameWords=-1",
      "maxDetailWords=1001",
      "completeCategory=local-owner-bare-spaced-detail-compact&excludeCompleteCategory=local-owner-bare-spaced-detail-compact",
      "createdMillisecond=606&excludeCreatedMillisecond=606",
      "completeCategory=workspace-owner-complete-spaced-detail-spaced&fullCategory=workspace-owner-bare-spaced",
      "completeCategory=workspace-owner-complete-spaced-detail-spaced&excludeFullCategory=workspace-owner-complete-spaced",
      "completeCategory=workspace-owner-complete-spaced-detail-spaced&scope=local",
      "completeCategory=workspace-editor-target-only-compact-detail-spaced",
      "completeCategory=workspace-owner-complete-spaced-detail-spaced&hasDetail=no",
      "completeCategory=workspace-owner-complete-spaced-detail-spaced&maxDetailWords=1",
      "completeCategory=local-viewer-complete-compact-detail-compact&minDetailWords=2",
      "fullCategory=workspace-local-bare-compact&excludeCompleteCategory=workspace-local-bare-compact-detail-compact",
      "scope=workspace&actorRole=local&hasTarget=no&hasDetail=no&excludeCompleteCategory=workspace-local-bare-compact-detail-compact",
      "minMedianLength=12&maxMedianLength=2",
      "minMedianLength=13&maxLongestLength=12",
      "maxMedianLength=1&minShortestLength=2",
      "minMedianLength=10&maxTotalLength=19",
      "minIdLength=20&maxActorIdLength=5&maxActionLength=16&minMedianLength=17",
      "minActorNameWords=3&maxActorNameWords=2",
      "minActorNameWords=2&maxActorNameLength=2",
      "minActorNameWords=1&hasActor=no",
      "maxActorNameWords=0&minActorNameLength=1",
      "minDetailWords=3&maxDetailWords=2",
      "minDetailWords=2&maxDetailLength=2",
      "minDetailWords=1&hasDetail=no",
      "maxDetailWords=0&detail=cleanup",
      "sort=complete",
      "unknown=1",
    ]) {
      const result = await api(`/api/workspace/audit-log?${query}`);
      assert.equal(result.status, 400, query);
    }
  });
});
