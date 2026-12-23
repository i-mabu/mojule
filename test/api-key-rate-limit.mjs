// ⏱️ API キー単位のレート制限のテスト
// 発行時に上限を指定したキーだけが 1 分窓で制限され、未指定のキーは
// 従来どおり制限なしであること、超過時に 429 と再試行までの時間が
// 返ることを固定する。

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

describe("API キー単位のレート制限", () => {
  it("上限つきキーだけが制限され、超過で 429 と再試行時間が返る", async () => {
    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "rate-limit-owner@example.com",
        password: "rate-limit-owner-password",
        name: "Rate Limit Owner",
      }),
    });
    assert.equal(registered.status, 201);
    const cookie = sessionCookie(registered);
    const issue = async (body) => {
      const created = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(body),
      });
      assert.equal(created.status, 201);
      return created.body;
    };
    const bearer = (key) => ({ authorization: `Bearer ${key.token}` });

    // ⏱️ 上限 2 回/分のキー: 2 回まで通り、3 回目は 429。
    const limited = await issue({
      name: "limited key",
      scopes: ["read"],
      rateLimitPerMinute: 2,
    });
    assert.equal(limited.key.rateLimitPerMinute, 2);
    const first = await api("/api/recipes", { headers: bearer(limited) });
    assert.equal(first.status, 200);
    assert.equal(first.headers.get("x-apikey-ratelimit-limit"), "2");
    assert.equal(first.headers.get("x-apikey-ratelimit-remaining"), "1");
    assert.match(
      first.headers.get("x-apikey-ratelimit-reset") || "",
      /^\d+$/,
    );
    const second = await api("/api/recipes", { headers: bearer(limited) });
    assert.equal(second.status, 200);
    assert.equal(second.headers.get("x-apikey-ratelimit-remaining"), "0");
    const exceeded = await api("/api/recipes", { headers: bearer(limited) });
    assert.equal(exceeded.status, 429);
    assert.equal(exceeded.body.error.code, "API_KEY_RATE_LIMITED");
    assert.equal(exceeded.body.error.rateLimitPerMinute, 2);
    assert.ok(
      Number.isInteger(exceeded.body.error.retryAfterSeconds) &&
        exceeded.body.error.retryAfterSeconds >= 1 &&
        exceeded.body.error.retryAfterSeconds <= 60,
    );
    assert.equal(
      exceeded.headers.get("retry-after"),
      String(exceeded.body.error.retryAfterSeconds),
    );

    // 🔑 キーの確認と公開情報は枠を消費せず、上限超過後も通る。
    const me = await api("/api/auth/me", { headers: bearer(limited) });
    assert.equal(me.status, 200);
    assert.equal(me.body.apiKey.rateLimitPerMinute, 2);
    assert.equal(
      (await api("/api/health", { headers: bearer(limited) })).status,
      200,
    );

    // 🚫 スコープ外の 403 は枠を消費しない（上限 1 回でも次が通る）。
    const scopeLimited = await issue({
      name: "scope limited key",
      scopes: ["read"],
      rateLimitPerMinute: 1,
    });
    const denied = await api("/api/run", {
      method: "POST",
      headers: bearer(scopeLimited),
      body: JSON.stringify({ message: "hello" }),
    });
    assert.equal(denied.status, 403);
    assert.equal(
      (await api("/api/recipes", { headers: bearer(scopeLimited) })).status,
      200,
    );
    assert.equal(
      (await api("/api/recipes", { headers: bearer(scopeLimited) })).status,
      429,
    );

    // 🔓 上限未指定のキーは従来どおり制限なしで、ヘッダーも付かない。
    const unlimited = await issue({ name: "unlimited key", scopes: ["read"] });
    assert.equal(unlimited.key.rateLimitPerMinute, null);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await api("/api/recipes", {
        headers: bearer(unlimited),
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("x-apikey-ratelimit-limit"), null);
    }

    // 📋 一覧でも上限を確認でき、未指定は null。
    const listed = await api("/api/workspace/api-keys", {
      headers: { cookie },
    });
    assert.equal(listed.status, 200);
    const byName = new Map(listed.body.keys.map((key) => [key.name, key]));
    assert.equal(byName.get("limited key").rateLimitPerMinute, 2);
    assert.equal(byName.get("unlimited key").rateLimitPerMinute, null);

    // 🚫 範囲外・小数・文字列の上限は 400。
    for (const rateLimitPerMinute of [0, -1, 10001, 1.5, "10"]) {
      const rejected = await api("/api/workspace/api-keys", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify({ name: "bad", rateLimitPerMinute }),
      });
      assert.equal(rejected.status, 400);
      assert.equal(rejected.body.error.code, "INVALID_API_KEY");
    }
  });
});
