// ✉️ 招待一覧の検索拡充のテスト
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
const PORT = 3275;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search-"));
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

describe("invitation list search", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      query: '  "alpha editor" -beta  ',
      match: "domain",
      excludeRole: "viewer",
      domain: "example.com",
      createdRecord: "missing",
      sort: "relevance",
    });
    assert.equal(params.get("q"), '"alpha editor" -beta');
    assert.equal(params.get("match"), "domain");
    assert.equal(params.get("excludeRole"), "viewer");
    assert.equal(params.get("domain"), "example.com");
    assert.equal(params.get("hasCreated"), "false");
    assert.equal(params.get("sort"), "relevance");
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        match: "name",
        excludeRole: "viewer",
        domain: "example.com",
        createdRecord: "recorded",
      }),
      4,
    );
    assert.equal(
      invitationListFilterError({
        ...emptyInvitationListFilters,
        role: "editor",
        excludeRole: "editor",
      }),
      "role",
    );
  });

  it("画面に検索部品と英語文言がある", () => {
    for (const label of [
      "招待検索の対象",
      "状態だけ",
      "招待の発行日時の記録で絞り込み",
      "発行日時の記録すべて",
      "記録あり",
      "記録なし",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationDomainCounts"));
    assert.ok(app.includes("invitationCreatedCounts"));
  });

  it("招待一覧 API が複数語・対象・除外・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search-owner@example.com",
        password: "password-123",
        name: "Invite Search Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "alpha@example.com", name: "Alpha Editor", role: "editor" },
      { email: "beta@sample.org", name: "Beta Viewer", role: "viewer" },
      { email: "gamma@example.com", name: "Gamma Editor", role: "editor" },
      { email: "delta@sample.org", name: "Alpha Viewer", role: "viewer" },
    ]) {
      const created = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body.invitation);
    }
    // 🕒 発行日時の記録なしは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations)
      if (invitation.email === "gamma@example.com")
        delete invitation.createdAt;
    writeFileSync(authFile, JSON.stringify(stored));

    const names = (body) =>
      body.invitations.map((invitation) => invitation.name);
    const all = await api("/api/workspace/invitations", {
      headers: { cookie },
    });
    assert.equal(all.status, 200);
    assert.equal(all.body.totalAll, 4);
    assert.deepEqual(all.body.domains, [
      { domain: "example.com", count: 2 },
      { domain: "sample.org", count: 2 },
    ]);
    assert.deepEqual(all.body.createdRecords, [
      { record: "recorded", count: 3 },
      { record: "missing", count: 1 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all.body).includes(invitation.token));
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    // 🔎 複数語はすべて含むもの、-語は除外、引用句はそのままの並び。
    const multi = await api(
      `/api/workspace/invitations?q=${encodeURIComponent("alpha editor")}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(multi.body), ["Alpha Editor"]);
    const excluded = await api(
      `/api/workspace/invitations?q=${encodeURIComponent("alpha -viewer")}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(excluded.body), ["Alpha Editor"]);
    const quoted = await api(
      `/api/workspace/invitations?q=${encodeURIComponent('"alpha viewer"')}`,
      { headers: { cookie } },
    );
    assert.deepEqual(names(quoted.body), ["Alpha Viewer"]);

    // 🎯 検索対象を絞ると他の項目の一致では拾わない。
    const byDomain = await api(
      "/api/workspace/invitations?q=sample&match=domain",
      { headers: { cookie } },
    );
    assert.deepEqual(names(byDomain.body).sort(), [
      "Alpha Viewer",
      "Beta Viewer",
    ]);
    const byName = await api(
      "/api/workspace/invitations?q=sample&match=name",
      { headers: { cookie } },
    );
    assert.equal(byName.body.total, 0);
    assert.equal(byName.body.totalAll, 4);
    assert.deepEqual(byName.body.domains, all.body.domains);

    const excludeRole = await api(
      "/api/workspace/invitations?excludeRole=viewer",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeRole.body).sort(), [
      "Alpha Editor",
      "Gamma Editor",
    ]);
    const domain = await api(
      "/api/workspace/invitations?domain=EXAMPLE.com",
      { headers: { cookie } },
    );
    assert.deepEqual(names(domain.body).sort(), [
      "Alpha Editor",
      "Gamma Editor",
    ]);
    const missing = await api(
      "/api/workspace/invitations?hasCreated=false",
      { headers: { cookie } },
    );
    assert.deepEqual(names(missing.body), ["Gamma Editor"]);
    const recorded = await api(
      "/api/workspace/invitations?hasCreated=true",
      { headers: { cookie } },
    );
    assert.equal(recorded.body.total, 3);

    // ⭐ 関連度順は名前の一致を重く数え、同点は発行の古い順。
    const relevance = await api(
      "/api/workspace/invitations?q=alpha&sort=relevance",
      { headers: { cookie } },
    );
    assert.deepEqual(names(relevance.body), ["Alpha Editor", "Alpha Viewer"]);
    const emailDesc = await api(
      "/api/workspace/invitations?sort=email-desc",
      { headers: { cookie } },
    );
    assert.equal(emailDesc.body.invitations[0].email, "gamma@example.com");
    const roleDesc = await api("/api/workspace/invitations?sort=role-desc", {
      headers: { cookie },
    });
    assert.equal(roleDesc.body.invitations[0].role, "viewer");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "role=editor&excludeRole=editor",
      "hasCreated=false&createdFrom=2026-01-01T00:00:00.000Z",
      "match=unknown",
      "hasCreated=yes",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
