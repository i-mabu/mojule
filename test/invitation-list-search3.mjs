// ✉️ 招待一覧の検索拡充3のテスト
// 条件変換・画面接続と、API の複数語・検索対象・除外・集計を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立てる。
// 秘密値は応答へ含まれないことも確認する（値は出力しない）。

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
const source = read("client/src/invitation-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeInvitationListFilterCount,
  emptyInvitationListFilters,
  invitationListFilterError,
  invitationListParams,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3293;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search3-"));
let child;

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
      if (response.ok) return;
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
});
after(() => {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
});
async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers };
}
function sessionCookie(response) {
  return response.headers.get("set-cookie")?.split(";")[0] || "";
}

describe("invitation list search 3", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      lifecycle: "editor-active",
      excludeLifecycle: "viewer-expired",
      expiresYear: "2027",
      excludeExpiresYear: "2026",
      minEmailLength: "10",
      maxEmailLength: "30",
      minValidityDays: "7",
      maxValidityDays: "90",
      sort: "validity-asc",
    });
    assert.equal(params.get("lifecycle"), "editor-active");
    assert.equal(params.get("excludeLifecycle"), "viewer-expired");
    assert.equal(params.get("expiresYear"), "2027");
    assert.equal(params.get("excludeExpiresYear"), "2026");
    assert.equal(params.get("minEmailLength"), "10");
    assert.equal(params.get("maxEmailLength"), "30");
    assert.equal(params.get("minValidityDays"), "7");
    assert.equal(params.get("maxValidityDays"), "90");
    assert.equal(params.get("sort"), "validity-asc");
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        lifecycle: "editor-active",
        expiresYear: "2027",
        minEmailLength: "10",
        minValidityDays: "7",
      }),
      4,
    );
    for (const [filters, error] of [
      [{ lifecycle: "editor-active", excludeLifecycle: "editor-active" }, "lifecycle"],
      [{ lifecycle: "editor-active", role: "viewer" }, "lifecycle"],
      [{ lifecycle: "editor-active", excludeStatus: "active" }, "lifecycle"],
      [
        {
          excludeLifecycle: "editor-active",
          role: "editor",
          status: "active",
        },
        "lifecycle",
      ],
      [{ expiresYear: "2027", excludeExpiresYear: "2027" }, "expiresYear"],
      [{ minEmailLength: "30", maxEmailLength: "10" }, "emailLength"],
      [{ minValidityDays: "90", maxValidityDays: "7" }, "validity"],
      [{ createdRecord: "missing", minValidityDays: "7" }, "validity"],
    ])
      assert.equal(
        invitationListFilterError({
          ...emptyInvitationListFilters,
          ...filters,
        }),
        error,
      );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "招待の複合区分で絞り込み",
      "招待の除外複合区分で絞り込み",
      "除外複合区分なし",
      "editor・有効",
      "viewer・期限切れ",
      "招待の期限年で絞り込み",
      "期限年すべて",
      "招待の除外期限年で絞り込み",
      "除外期限年なし",
      "招待のメールの最小文字数",
      "招待のメールの最大文字数",
      "招待の最小有効期間（日）",
      "招待の最大有効期間（日）",
      "複合区分順",
      "ドメインの短い順",
      "有効期間の短い順",
      "複合区分とロール・状態の条件が矛盾しています。",
      "期限年と除外期限年は違うものにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationLifecycleCounts"));
    assert.ok(app.includes("invitationExpiryYearCounts"));
  });

  it("招待一覧 API が複合区分・期限年・文字数・有効期間・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search3-owner@example.com",
        password: "correct horse battery staple",
        name: "Invite Search3 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "al@example.com", name: "Al", role: "editor" },
      { email: "beta@sample.org", name: "Beta Viewer", role: "viewer" },
      { email: "gamma@long-domain.example.com", name: "Gamma", role: "editor" },
      { email: "delta@sample.org", name: "Delta", role: "viewer" },
    ]) {
      const created = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body.invitation);
    }
    // 🕒 期限年・有効期間・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "al@example.com") {
        invitation.createdAt = "2026-12-01T00:00:00.000Z";
        invitation.expiresAt = "2027-01-15T00:00:00.000Z";
      }
      if (invitation.email === "beta@sample.org") {
        invitation.createdAt = "2026-12-01T00:00:00.000Z";
        invitation.expiresAt = "2026-12-08T00:00:00.000Z";
      }
      if (invitation.email === "gamma@long-domain.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T00:00:00.000Z";
      }
      if (invitation.email === "delta@sample.org") {
        invitation.createdAt = "2026-01-01T00:00:00.000Z";
        invitation.expiresAt = "2026-01-08T00:00:00.000Z";
      }
    }
    writeFileSync(authFile, JSON.stringify(stored));

    const names = (body) =>
      body.invitations.map((invitation) => invitation.name);
    const all = await api("/api/workspace/invitations", {
      headers: { cookie },
    });
    assert.equal(all.status, 200);
    assert.equal(all.body.totalAll, 4);
    assert.deepEqual(all.body.lifecycles, [
      { lifecycle: "editor-active", count: 2 },
      { lifecycle: "viewer-active", count: 0 },
      { lifecycle: "editor-expired", count: 0 },
      { lifecycle: "viewer-expired", count: 2 },
    ]);
    assert.deepEqual(all.body.expiryYears, [
      { year: 2026, count: 2 },
      { year: 2027, count: 2 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all.body).includes(invitation.token));
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    const lifecycle = await api(
      "/api/workspace/invitations?lifecycle=viewer-expired",
      { headers: { cookie } },
    );
    assert.deepEqual(names(lifecycle.body).sort(), ["Beta Viewer", "Delta"]);
    const excludeLifecycle = await api(
      "/api/workspace/invitations?excludeLifecycle=editor-active",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeLifecycle.body).sort(), [
      "Beta Viewer",
      "Delta",
    ]);
    const expiresYear = await api(
      "/api/workspace/invitations?expiresYear=2027",
      { headers: { cookie } },
    );
    assert.deepEqual(names(expiresYear.body).sort(), ["Al", "Gamma"]);
    const excludeExpiresYear = await api(
      "/api/workspace/invitations?excludeExpiresYear=2027",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeExpiresYear.body).sort(), [
      "Beta Viewer",
      "Delta",
    ]);
    const emailLength = await api(
      "/api/workspace/invitations?minEmailLength=15&maxEmailLength=16",
      { headers: { cookie } },
    );
    assert.deepEqual(names(emailLength.body).sort(), ["Beta Viewer", "Delta"]);
    // ⏳ 有効期間は記録なしの招待を対象外にする（Al は 45 日、他は 7 日）。
    const validity = await api(
      "/api/workspace/invitations?minValidityDays=30",
      { headers: { cookie } },
    );
    assert.deepEqual(names(validity.body), ["Al"]);
    const validityMax = await api(
      "/api/workspace/invitations?maxValidityDays=7",
      { headers: { cookie } },
    );
    assert.deepEqual(names(validityMax.body).sort(), ["Beta Viewer", "Delta"]);

    const lifecycleSort = await api(
      "/api/workspace/invitations?sort=lifecycle",
      { headers: { cookie } },
    );
    assert.equal(lifecycleSort.body.invitations.at(-1).role, "viewer");
    const lifecycleDesc = await api(
      "/api/workspace/invitations?sort=lifecycle-desc",
      { headers: { cookie } },
    );
    assert.equal(lifecycleDesc.body.invitations[0].role, "viewer");
    const domainLengthAsc = await api(
      "/api/workspace/invitations?sort=domain-length-asc",
      { headers: { cookie } },
    );
    assert.equal(domainLengthAsc.body.invitations[0].email, "beta@sample.org");
    const domainLengthDesc = await api(
      "/api/workspace/invitations?sort=domain-length-desc",
      { headers: { cookie } },
    );
    assert.equal(
      domainLengthDesc.body.invitations[0].email,
      "gamma@long-domain.example.com",
    );
    // ⏳ 有効期間順では記録なしが向きによらず後ろになる。
    const validityAsc = await api(
      "/api/workspace/invitations?sort=validity-asc",
      { headers: { cookie } },
    );
    assert.equal(validityAsc.body.invitations.at(-1).name, "Gamma");
    assert.equal(validityAsc.body.invitations.at(-2).name, "Al");
    const validityDesc = await api(
      "/api/workspace/invitations?sort=validity-desc",
      { headers: { cookie } },
    );
    assert.equal(validityDesc.body.invitations[0].name, "Al");
    assert.equal(validityDesc.body.invitations.at(-1).name, "Gamma");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "lifecycle=editor-active&excludeLifecycle=editor-active",
      "lifecycle=editor-active&role=viewer",
      "lifecycle=editor-active&excludeStatus=active",
      "excludeLifecycle=editor-active&role=editor&status=active",
      "expiresYear=2027&excludeExpiresYear=2027",
      "minEmailLength=30&maxEmailLength=10",
      "minValidityDays=90&maxValidityDays=7",
      "hasCreated=false&minValidityDays=7",
      "lifecycle=owner-active",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
