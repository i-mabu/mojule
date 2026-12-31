// 👥 メンバー一覧の検索拡充3のテスト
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
const PORT = 3291;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search3-data-"));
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

describe("member list search 3", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      joinedMonth: "12",
      excludeJoinedMonth: "1",
      minEmailLength: "10",
      maxEmailLength: "30",
      minLocalLength: "3",
      maxLocalLength: "8",
      privilege: "manager",
      sort: "manager-first",
    });
    assert.equal(params.get("joinedMonth"), "12");
    assert.equal(params.get("excludeJoinedMonth"), "1");
    assert.equal(params.get("minEmailLength"), "10");
    assert.equal(params.get("maxLocalLength"), "8");
    assert.equal(params.get("privilege"), "manager");
    assert.equal(params.get("sort"), "manager-first");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        joinedMonth: "12",
        minEmailLength: "10",
        maxEmailLength: "30",
        privilege: "viewer",
      }),
      3,
    );
    for (const [patch, expected] of [
      [{ joinedMonth: "5", excludeJoinedMonth: "5" }, "month"],
      [{ minEmailLength: "31", maxEmailLength: "30" }, "emailLength"],
      [{ minLocalLength: "9", maxLocalLength: "8" }, "localLength"],
      [{ privilege: "viewer", excludePrivilege: "viewer" }, "privilege"],
      [{ role: "viewer", privilege: "manager" }, "privilege"],
      [{ role: "owner", excludePrivilege: "manager" }, "privilege"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
      );
  });

  it("画面に検索拡充3の部品と英語文言がある", () => {
    for (const label of [
      "参加月で絞り込み",
      "除外参加月で絞り込み",
      "メンバーのメールの最小文字数",
      "メンバーの@より前の最大文字数",
      "権限区分で絞り込み",
      "除外権限区分で絞り込み",
      "参加月と除外参加月は違うものにしてください。",
      "権限区分・除外権限区分・ロールは矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が参加月・文字数・権限区分・新並び順を返す", async () => {
    const pw = "member-search3-pass-1";
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "owner@example.com",
        password: pw,
        name: "Zulu Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    for (const member of [
      { email: "alice@corp.example", name: "Alice Editor", role: "editor" },
      { email: "bob@example.com", name: "Bob Viewer", role: "viewer" },
      { email: "carol@corp.example", name: "Carol Viewer", role: "viewer" },
    ]) {
      const invitation = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(member),
      });
      assert.equal(invitation.status, 201);
      const accepted = await api("/api/auth/accept-invite", {
        method: "POST",
        body: JSON.stringify({ token: invitation.body.invitation.token, password: pw }),
      });
      assert.equal(accepted.status, 201);
    }
    const emails = async (query) => {
      const result = await api(`/api/workspace/members?${query}`, {
        headers: { cookie },
      });
      assert.equal(result.status, 200, query);
      return result.body;
    };

    const all = await emails("");
    assert.equal(all.total, 4);
    const month = new Date(all.members[0].createdAt).getUTCMonth() + 1;
    const otherMonth = month === 12 ? 1 : month + 1;
    assert.deepEqual(all.months, [{ month, count: 4 }]);
    assert.deepEqual(all.privileges, [
      { privilege: "manager", count: 2 },
      { privilege: "viewer", count: 2 },
    ]);
    // 🗓️ 参加月と除外参加月。
    assert.equal((await emails(`joinedMonth=${month}`)).total, 4);
    assert.equal((await emails(`joinedMonth=${otherMonth}`)).total, 0);
    assert.equal((await emails(`excludeJoinedMonth=${month}`)).total, 0);
    // 📧 メール全体（bob 15 / owner 17 / alice・carol 18）と
    // @ より前（bob 3 / alice・carol 5 / owner 5）の文字数範囲。
    assert.deepEqual(
      (await emails("maxEmailLength=17")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    assert.deepEqual(
      (await emails("maxLocalLength=3")).members.map((m) => m.email),
      ["bob@example.com"],
    );
    assert.deepEqual(
      (await emails("minLocalLength=5")).members.map((m) => m.email),
      ["owner@example.com", "alice@corp.example", "carol@corp.example"],
    );
    // 🔐 権限区分と除外。
    assert.deepEqual(
      (await emails("privilege=manager")).members.map((m) => m.email),
      ["owner@example.com", "alice@corp.example"],
    );
    assert.deepEqual(
      (await emails("excludePrivilege=manager")).members.map((m) => m.email),
      ["bob@example.com", "carol@corp.example"],
    );
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=viewer-first")).members.map((m) => m.email),
      [
        "bob@example.com",
        "carol@corp.example",
        "owner@example.com",
        "alice@corp.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=local-length-asc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "alice@corp.example",
        "carol@corp.example",
      ],
    );
    const byId = [...all.members].sort((a, b) => a.id.localeCompare(b.id));
    assert.deepEqual(
      (await emails("sort=id-asc")).members.map((m) => m.id),
      byId.map((m) => m.id),
    );
    assert.deepEqual(
      (await emails("sort=id-desc")).members.map((m) => m.id),
      byId.map((m) => m.id).reverse(),
    );
    assert.equal((await emails("sort=joined-month-asc")).total, 4);
    assert.equal((await emails("sort=manager-first")).total, 4);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      `joinedMonth=${month}&excludeJoinedMonth=${month}`,
      "joinedMonth=13",
      "joinedMonth=0",
      "minEmailLength=31&maxEmailLength=30",
      "minLocalLength=9&maxLocalLength=8",
      "privilege=viewer&excludePrivilege=viewer",
      "role=viewer&privilege=manager",
      "role=owner&excludePrivilege=manager",
      "privilege=nope",
      "sort=nope",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/members?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
