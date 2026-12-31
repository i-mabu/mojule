// ✉️ 招待一覧の検索拡充2のテスト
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
const PORT = 3281;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search2-"));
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

describe("invitation list search 2", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      excludeStatus: "expired",
      excludeDomain: "sample.org",
      createdYear: "2026",
      excludeCreatedYear: "2025",
      minNameLength: "3",
      maxNameLength: "10",
      sort: "domain-asc",
    });
    assert.equal(params.get("excludeStatus"), "expired");
    assert.equal(params.get("excludeDomain"), "sample.org");
    assert.equal(params.get("createdYear"), "2026");
    assert.equal(params.get("excludeCreatedYear"), "2025");
    assert.equal(params.get("minNameLength"), "3");
    assert.equal(params.get("maxNameLength"), "10");
    assert.equal(params.get("sort"), "domain-asc");
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        excludeStatus: "expired",
        excludeDomain: "sample.org",
        createdYear: "2026",
        minNameLength: "3",
        maxNameLength: "10",
      }),
      4,
    );
    for (const [filters, error] of [
      [{ status: "active", excludeStatus: "active" }, "status"],
      [{ domain: "Example.com", excludeDomain: "example.com" }, "domain"],
      [{ createdYear: "2026", excludeCreatedYear: "2026" }, "year"],
      [{ minNameLength: "10", maxNameLength: "3" }, "nameLength"],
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
      "招待の除外状態で絞り込み",
      "招待の除外ドメインで絞り込み",
      "招待の発行年で絞り込み",
      "発行年すべて",
      "招待の除外発行年で絞り込み",
      "除外発行年なし",
      "招待の名前の最小文字数",
      "招待の名前の最大文字数",
      "有効の優先",
      "期限切れの優先",
      "状態と除外状態は違うものにしてください。",
      "発行年と除外発行年は違うものにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationYearCounts"));
  });

  it("招待一覧 API が除外・発行年・文字数・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search2-owner@example.com",
        password: "invitation-search2-password",
        name: "Invite Search2 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "al@example.com", name: "Al", role: "editor" },
      { email: "beta@sample.org", name: "Beta Viewer", role: "viewer" },
      { email: "gamma@example.com", name: "Gamma Longname", role: "editor" },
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
    // 🕒 発行年・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "al@example.com")
        invitation.createdAt = "2025-06-01T00:00:00.000Z";
      if (invitation.email === "beta@sample.org")
        invitation.createdAt = "2026-06-01T00:00:00.000Z";
      if (invitation.email === "gamma@example.com")
        delete invitation.createdAt;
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
    assert.deepEqual(all.body.years, [
      { year: 2025, count: 1 },
      { year: 2026, count: 2 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all.body).includes(invitation.token));
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    const excludeStatus = await api(
      "/api/workspace/invitations?excludeStatus=expired",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeStatus.body).sort(), [
      "Al",
      "Beta Viewer",
      "Gamma Longname",
    ]);
    const excludeDomain = await api(
      "/api/workspace/invitations?excludeDomain=SAMPLE.org",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeDomain.body).sort(), [
      "Al",
      "Gamma Longname",
    ]);
    const year = await api("/api/workspace/invitations?createdYear=2026", {
      headers: { cookie },
    });
    assert.deepEqual(names(year.body).sort(), ["Beta Viewer", "Delta"]);
    // 🗓️ 除外発行年では記録なしの招待が残る。
    const excludeYear = await api(
      "/api/workspace/invitations?excludeCreatedYear=2026",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeYear.body).sort(), [
      "Al",
      "Gamma Longname",
    ]);
    const length = await api(
      "/api/workspace/invitations?minNameLength=3&maxNameLength=11",
      { headers: { cookie } },
    );
    assert.deepEqual(names(length.body).sort(), ["Beta Viewer", "Delta"]);

    const domainAsc = await api(
      "/api/workspace/invitations?sort=domain-asc",
      { headers: { cookie } },
    );
    assert.equal(domainAsc.body.invitations[0].email, "al@example.com");
    const domainDesc = await api(
      "/api/workspace/invitations?sort=domain-desc",
      { headers: { cookie } },
    );
    assert.equal(domainDesc.body.invitations[0].email, "beta@sample.org");
    const nameLengthAsc = await api(
      "/api/workspace/invitations?sort=name-length-asc",
      { headers: { cookie } },
    );
    assert.equal(nameLengthAsc.body.invitations[0].name, "Al");
    const nameLengthDesc = await api(
      "/api/workspace/invitations?sort=name-length-desc",
      { headers: { cookie } },
    );
    assert.equal(nameLengthDesc.body.invitations[0].name, "Gamma Longname");
    const emailLengthAsc = await api(
      "/api/workspace/invitations?sort=email-length-asc",
      { headers: { cookie } },
    );
    assert.equal(emailLengthAsc.body.invitations[0].email, "al@example.com");
    const activeFirst = await api(
      "/api/workspace/invitations?sort=active-first",
      { headers: { cookie } },
    );
    assert.equal(activeFirst.body.invitations.at(-1).name, "Delta");
    const expiredFirst = await api(
      "/api/workspace/invitations?sort=expired-first",
      { headers: { cookie } },
    );
    assert.equal(expiredFirst.body.invitations[0].name, "Delta");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "status=active&excludeStatus=active",
      "domain=example.com&excludeDomain=EXAMPLE.com",
      "createdYear=2026&excludeCreatedYear=2026",
      "hasCreated=false&createdYear=2026",
      "minNameLength=10&maxNameLength=3",
      "createdYear=1800",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
