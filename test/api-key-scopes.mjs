// 🔑 API キーのスコープ（権限範囲）のテスト
// read / run / write / admin の判定がサーバー側で一元化されていること、
// スコープ未指定のキーが従来どおり全権であることを固定する。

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
  return { status: response.status, body, headers: response.headers };
}
function sessionCookie(response) {
  const cookies =
    typeof response.headers.getSetCookie === "function"
      ? response.headers.getSetCookie()
      : [response.headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}
const recipe = {
  id: "scope-target",
  name: "Scope target",
  description: "スコープテスト用",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

describe("API キーのスコープ", () => {
  it("スコープごとに許可範囲が変わり、未指定は全権のまま", async () => {
    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "scope-owner@example.com",
        password: "scope-owner-password",
        name: "Scope Owner",
      }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const issue = async (name, scopes) => {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(
          scopes === undefined ? { name } : { name, scopes },
        ),
      });
      assert.equal(created.status, 201);
      return created.body;
    };
    const bearer = (key) => ({ authorization: `Bearer ${key.token}` });

    // 📖 read のみ: 閲覧はでき、実行・書き込み・管理は 403。
    const readKey = await issue("read key", ["read"]);
    assert.deepEqual(readKey.key.scopes, ["read"]);
    assert.equal(
      (await api("/api/recipes", { headers: bearer(readKey) })).status,
      200,
    );
    assert.equal(
      (await api("/api/workspace", { headers: bearer(readKey) })).status,
      200,
    );
    const deniedRun = await api("/api/run", {
      method: "POST",
      headers: bearer(readKey),
      body: JSON.stringify({ message: "hello" }),
    });
    assert.equal(deniedRun.status, 403);
    assert.equal(deniedRun.body.error.code, "API_KEY_SCOPE_FORBIDDEN");
    assert.equal(deniedRun.body.error.requiredScope, "run");
    assert.equal(
      (
        await api("/api/recipes", {
          method: "POST",
          headers: bearer(readKey),
          body: JSON.stringify(recipe),
        })
      ).status,
      403,
    );
    assert.equal(
      (await api("/api/workspace/api-keys", { headers: bearer(readKey) }))
        .status,
      403,
    );
    assert.equal(
      (await api("/api/workspace/members", { headers: bearer(readKey) }))
        .status,
      403,
    );
    const me = await api("/api/auth/me", { headers: bearer(readKey) });
    assert.equal(me.status, 200);
    assert.deepEqual(me.body.apiKey.scopes, ["read"]);

    // ▶️ run は read を含む形に正規化され、実行できるが書き込めない。
    const runKey = await issue("run key", ["run"]);
    assert.deepEqual(runKey.key.scopes, ["read", "run"]);
    assert.equal(
      (
        await api("/api/run", {
          method: "POST",
          headers: bearer(runKey),
          body: JSON.stringify({ message: "hello" }),
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await api("/api/recipes", {
          method: "POST",
          headers: bearer(runKey),
          body: JSON.stringify(recipe),
        })
      ).status,
      403,
    );

    // ✏️ write は read を含み、保存できるが実行・管理はできない。
    const writeKey = await issue("write key", ["write"]);
    assert.deepEqual(writeKey.key.scopes, ["read", "write"]);
    assert.equal(
      (
        await api("/api/recipes", {
          method: "POST",
          headers: bearer(writeKey),
          body: JSON.stringify(recipe),
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await api("/api/run", {
          method: "POST",
          headers: bearer(writeKey),
          body: JSON.stringify({ message: "hello" }),
        })
      ).status,
      403,
    );
    assert.equal(
      (await api("/api/workspace/audit-log", { headers: bearer(writeKey) }))
        .status,
      403,
    );

    // 🛡️ admin は全権で、キー管理もできる。
    const adminKey = await issue("admin key", ["admin"]);
    assert.deepEqual(adminKey.key.scopes, ["read", "run", "write", "admin"]);
    const listed = await api("/api/workspace/api-keys", {
      headers: bearer(adminKey),
    });
    assert.equal(listed.status, 200);
    assert.ok(listed.body.keys.every((key) => Array.isArray(key.scopes)));

    // 🔑 スコープ未指定の発行は従来互換で全権。
    const legacyKey = await issue("legacy key");
    assert.deepEqual(legacyKey.key.scopes, ["read", "run", "write", "admin"]);
    assert.equal(
      (await api("/api/workspace/api-keys", { headers: bearer(legacyKey) }))
        .status,
      200,
    );

    // 🚫 不正なスコープ・空・未知フィールドは 400。
    for (const body of [
      { name: "bad", scopes: ["root"] },
      { name: "bad", scopes: [] },
      { name: "bad", scopes: ["read"], extra: true },
    ]) {
      const rejected = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(body),
      });
      assert.equal(rejected.status, 400);
      assert.equal(rejected.body.error.code, "INVALID_API_KEY");
    }
  });
});
