// 📋 監査ログのテスト
// 管理操作が記録されること、owner のみ閲覧できること、
// 秘密情報が記録に含まれないことを固定する。

import assert from "node:assert/strict";
import { describe, it } from "node:test";

const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210";

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers, text };
}
function sessionCookie(headers) {
  const cookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}

describe("監査ログ", () => {
  const ctx = {};

  it("未認証では閲覧できない", async () => {
    const result = await api("/api/workspace/audit-log");
    assert.equal(result.status, 401);
  });

  it("管理操作が記録され、owner が閲覧できる", async () => {
    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "audit-owner@example.com",
        password: "audit-password-1",
        name: "Audit Owner",
      }),
    });
    assert.equal(registered.status, 201);
    ctx.ownerCookie = sessionCookie(registered.headers);

    // 👥 招待と受諾
    const invitation = await api("/api/workspace/invitations", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({
        email: "audit-editor@example.com",
        name: "Audit Editor",
        role: "editor",
      }),
    });
    assert.equal(invitation.status, 201);
    ctx.inviteToken = invitation.body.invitation.token;
    const accepted = await api("/api/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({
        token: ctx.inviteToken,
        password: "audit-password-2",
      }),
    });
    assert.equal(accepted.status, 201);
    ctx.editorCookie = sessionCookie(accepted.headers);
    ctx.editorId = accepted.body.user.id;

    // 🔑 API キーの発行と失効
    const created = await api("/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ name: "監査テストキー" }),
    });
    assert.equal(created.status, 201);
    ctx.apiKeyToken = created.body.token;
    const revoked = await api(
      `/api/workspace/api-keys/${created.body.key.id}`,
      { method: "DELETE", headers: { cookie: ctx.ownerCookie } },
    );
    assert.equal(revoked.status, 200);

    // 👥 ロール変更とメンバー削除
    const roleChanged = await api(
      `/api/workspace/members/${ctx.editorId}`,
      {
        method: "PATCH",
        headers: { cookie: ctx.ownerCookie },
        body: JSON.stringify({ role: "viewer" }),
      },
    );
    assert.equal(roleChanged.status, 200);
    const removed = await api(`/api/workspace/members/${ctx.editorId}`, {
      method: "DELETE",
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(removed.status, 204);

    const log = await api("/api/workspace/audit-log?limit=200", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(log.status, 200);
    const actions = log.body.entries.map((entry) => entry.action);
    for (const action of [
      "member.invited",
      "member.joined",
      "member.role_changed",
      "member.removed",
      "api_key.created",
      "api_key.revoked",
    ])
      assert.ok(actions.includes(action), `${action} が記録されていること`);
    // 🔐 秘密情報が記録に含まれないこと。
    const serialized = JSON.stringify(log.body);
    assert.ok(!serialized.includes(ctx.inviteToken), "招待トークンを含まない");
    assert.ok(!serialized.includes(ctx.apiKeyToken), "API キーを含まない");
    assert.ok(!serialized.includes("audit-password"), "パスワードを含まない");
    // 👤 操作者が残ること。
    const invited = log.body.entries.find(
      (entry) => entry.action === "member.invited",
    );
    assert.equal(invited.actor.role, "owner");
    assert.equal(invited.target, "audit-editor@example.com");

    // 🔎 操作種別で絞り込めること。
    const filtered = await api(
      "/api/workspace/audit-log?action=api_key.created",
      { headers: { cookie: ctx.ownerCookie } },
    );
    assert.equal(filtered.status, 200);
    assert.ok(
      filtered.body.entries.every(
        (entry) => entry.action === "api_key.created",
      ),
    );
    const invalid = await api("/api/workspace/audit-log?action=nope", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(invalid.status, 400);
  });

  it("editor / viewer は閲覧できない", async () => {
    const invitation = await api("/api/workspace/invitations", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({
        email: "audit-viewer@example.com",
        name: "Audit Viewer",
        role: "viewer",
      }),
    });
    assert.equal(invitation.status, 201);
    const accepted = await api("/api/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({
        token: invitation.body.invitation.token,
        password: "audit-password-3",
      }),
    });
    assert.equal(accepted.status, 201);
    const viewerCookie = sessionCookie(accepted.headers);
    const result = await api("/api/workspace/audit-log", {
      headers: { cookie: viewerCookie },
    });
    assert.equal(result.status, 403);
  });
});
