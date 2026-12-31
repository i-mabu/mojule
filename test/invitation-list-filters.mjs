// ✉️ 招待一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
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
  invitationListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3265;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitations-data-"));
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

describe("invitation list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams(
      {
        ...emptyInvitationListFilters,
        query: "  alpha  ",
        role: "editor",
        status: "active",
        sort: "expires-asc",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alpha");
    assert.equal(params.get("role"), "editor");
    assert.equal(params.get("status"), "active");
    assert.equal(params.get("sort"), "expires-asc");
    assert.ok(params.get("createdFrom"));
    assert.ok(params.get("createdTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeInvitationListFilterCount(emptyInvitationListFilters), 0);
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        query: "x",
        role: "viewer",
        status: "expired",
        sort: "name-desc",
        from: "2026-01-01",
        to: "2026-01-02",
      }),
      5,
    );
    assert.deepEqual(
      invitationListPeriodRange("last7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-02", to: "2026-01-08" },
    );
    assert.equal(
      invitationListFilterError({
        ...emptyInvitationListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "招待検索",
      "招待のロールで絞り込み",
      "招待の状態で絞り込み",
      "招待の並び順",
      "招待の発行期間プリセット",
      "条件に合う招待はありません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationListParams(filters"));
    assert.ok(app.includes("refreshInvitations(debouncedInvitationFilters)"));
  });

  it("招待一覧 API が絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-filter-owner@example.com",
        password: "password-123",
        name: "Invite Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "alpha@example.com", name: "Alpha Editor", role: "editor" },
      { email: "beta@example.com", name: "Beta Viewer", role: "viewer" },
      { email: "gamma@example.com", name: "Gamma Editor", role: "editor" },
    ]) {
      const created = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body.invitation);
    }
    // 🕒 期限切れと発行日時の違いは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "alpha@example.com") {
        invitation.createdAt = "2026-01-01T00:00:00.000Z";
        invitation.expiresAt = "2026-01-08T00:00:00.000Z";
      }
      if (invitation.email === "beta@example.com")
        invitation.createdAt = "2026-01-03T00:00:00.000Z";
      if (invitation.email === "gamma@example.com")
        delete invitation.createdAt;
    }
    writeFileSync(authFile, JSON.stringify(stored));

    const all = await api("/api/workspace/invitations", {
      headers: { cookie },
    });
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    assert.deepEqual(all.body.roles, [
      { role: "editor", count: 2 },
      { role: "viewer", count: 1 },
    ]);
    assert.deepEqual(all.body.statuses, [
      { status: "active", count: 2 },
      { status: "expired", count: 1 },
    ]);
    // 📌 条件なしは発行の古い順で、発行日時不明は後ろ。秘密値は含まない。
    assert.deepEqual(
      all.body.invitations.map((invitation) => invitation.name),
      ["Alpha Editor", "Beta Viewer", "Gamma Editor"],
    );
    assert.equal(all.body.invitations[2].createdAt, null);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all.body).includes(invitation.token));
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    const byKeyword = await api("/api/workspace/invitations?q=beta", {
      headers: { cookie },
    });
    assert.deepEqual(
      byKeyword.body.invitations.map((invitation) => invitation.name),
      ["Beta Viewer"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.roles, all.body.roles);

    const byRole = await api("/api/workspace/invitations?role=editor", {
      headers: { cookie },
    });
    assert.deepEqual(
      byRole.body.invitations.map((invitation) => invitation.name),
      ["Alpha Editor", "Gamma Editor"],
    );

    const byStatus = await api("/api/workspace/invitations?status=expired", {
      headers: { cookie },
    });
    assert.deepEqual(
      byStatus.body.invitations.map((invitation) => invitation.name),
      ["Alpha Editor"],
    );

    const sorted = await api("/api/workspace/invitations?sort=name-desc", {
      headers: { cookie },
    });
    assert.deepEqual(
      sorted.body.invitations.map((invitation) => invitation.name),
      ["Gamma Editor", "Beta Viewer", "Alpha Editor"],
    );

    const createdRange = await api(
      "/api/workspace/invitations?createdFrom=2026-01-02T00:00:00.000Z",
      { headers: { cookie } },
    );
    assert.deepEqual(
      createdRange.body.invitations.map((invitation) => invitation.name),
      ["Beta Viewer"],
    );

    const page = await api("/api/workspace/invitations?limit=1&offset=1", {
      headers: { cookie },
    });
    assert.equal(page.body.invitations.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api("/api/workspace/invitations?status=nope", {
      headers: { cookie },
    });
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/workspace/invitations?bogus=1", {
      headers: { cookie },
    });
    assert.equal(unknown.status, 400);
    const anonymous = await api("/api/workspace/invitations");
    assert.equal(anonymous.status, 401);
  });
});
