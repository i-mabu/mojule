// 👥 メンバー一覧の絞り込みのテスト
// 条件変換・画面接続と、API の絞り込み・並び順・集計を固定する。
// 認証系レート制限を他テストと共有しないよう専用サーバーを立てる。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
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
const source = read("client/src/member-list.ts");
const compiled = transformSync(source, { loader: "ts", format: "esm" }).code;
const {
  activeMemberListFilterCount,
  emptyMemberListFilters,
  memberListFilterError,
  memberListParams,
  memberListPeriodRange,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3263;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-members-data-"));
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

describe("member list filters", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams(
      {
        ...emptyMemberListFilters,
        query: "  alice  ",
        role: "editor",
        sort: "name-desc",
        from: "2026-01-02",
        to: "2026-01-03",
      },
      { limit: 100, offset: 8 },
    );
    assert.equal(params.get("q"), "alice");
    assert.equal(params.get("role"), "editor");
    assert.equal(params.get("sort"), "name-desc");
    assert.ok(params.get("joinedFrom"));
    assert.ok(params.get("joinedTo"));
    assert.equal(params.get("limit"), "100");
    assert.equal(params.get("offset"), "8");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
  });

  it("有効な条件数・期間プリセット・逆転判定を返す", () => {
    assert.equal(activeMemberListFilterCount(emptyMemberListFilters), 0);
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        query: "x",
        role: "viewer",
        sort: "role",
        from: "2026-01-01",
        to: "2026-01-02",
      }),
      4,
    );
    assert.deepEqual(
      memberListPeriodRange("last7", new Date(2026, 0, 8, 12)),
      { from: "2026-01-02", to: "2026-01-08" },
    );
    assert.equal(
      memberListFilterError({
        ...emptyMemberListFilters,
        from: "2026-01-03",
        to: "2026-01-02",
      }),
      "period",
    );
  });

  it("画面に絞り込み部品と英語文言がある", () => {
    for (const label of [
      "メンバー検索",
      "メンバーのロールで絞り込み",
      "メンバーの並び順",
      "メンバーの参加期間プリセット",
      "条件に合うメンバーはいません。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("memberListParams(filters"));
    assert.ok(app.includes("refreshMembers(debouncedMemberFilters)"));
  });

  it("メンバー一覧 API が絞り込み・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "member-filter-owner@example.com",
        password: "password-123",
        name: "Zulu Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    for (const member of [
      { email: "alice@example.com", name: "Alice Editor", role: "editor" },
      { email: "bob@example.com", name: "Bob Viewer", role: "viewer" },
    ]) {
      const invitation = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(member),
      });
      assert.equal(invitation.status, 201);
      const accepted = await api("/api/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({
          token: invitation.body.invitation.token,
          password: "password-123",
        }),
      });
      assert.equal(accepted.status, 201);
    }

    const all = await api("/api/workspace/members", { headers: { cookie } });
    assert.equal(all.status, 200);
    assert.equal(all.body.total, 3);
    assert.equal(all.body.totalAll, 3);
    assert.deepEqual(all.body.roles, [
      { role: "owner", count: 1 },
      { role: "editor", count: 1 },
      { role: "viewer", count: 1 },
    ]);
    // 📌 条件なしは従来どおり参加の古い順。
    assert.equal(all.body.members[0].role, "owner");

    const byKeyword = await api("/api/workspace/members?q=alice", {
      headers: { cookie },
    });
    assert.deepEqual(
      byKeyword.body.members.map((member) => member.email),
      ["alice@example.com"],
    );
    assert.equal(byKeyword.body.totalAll, 3);
    assert.deepEqual(byKeyword.body.roles, all.body.roles);

    const byRole = await api("/api/workspace/members?role=viewer", {
      headers: { cookie },
    });
    assert.deepEqual(
      byRole.body.members.map((member) => member.name),
      ["Bob Viewer"],
    );

    const sorted = await api("/api/workspace/members?sort=name-asc", {
      headers: { cookie },
    });
    assert.deepEqual(
      sorted.body.members.map((member) => member.name),
      ["Alice Editor", "Bob Viewer", "Zulu Owner"],
    );

    const page = await api("/api/workspace/members?limit=1&offset=1", {
      headers: { cookie },
    });
    assert.equal(page.body.members.length, 1);
    assert.equal(page.body.total, 3);

    const invalid = await api("/api/workspace/members?role=nope", {
      headers: { cookie },
    });
    assert.equal(invalid.status, 400);
    const unknown = await api("/api/workspace/members?bogus=1", {
      headers: { cookie },
    });
    assert.equal(unknown.status, 400);
  });
});
