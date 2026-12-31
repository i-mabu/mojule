// 👥 メンバー一覧の検索拡充4のテスト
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
const PORT = 3300;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search4-data-"));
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


describe("member list search 4", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      lifecycle: "manager-shared",
      excludeLifecycle: "viewer-unique",
      joinedYearMonth: "2026-12",
      excludeJoinedYearMonth: "2026-11",
      minIdLength: "3",
      maxIdLength: "40",
      minDomainLength: "5",
      maxDomainLength: "20",
      sort: "lifecycle",
    });
    assert.equal(params.get("lifecycle"), "manager-shared");
    assert.equal(params.get("excludeLifecycle"), "viewer-unique");
    assert.equal(params.get("joinedYearMonth"), "2026-12");
    assert.equal(params.get("excludeJoinedYearMonth"), "2026-11");
    assert.equal(params.get("minIdLength"), "3");
    assert.equal(params.get("maxDomainLength"), "20");
    assert.equal(params.get("sort"), "lifecycle");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        lifecycle: "viewer-shared",
        joinedYearMonth: "2026-12",
        minIdLength: "3",
        maxIdLength: "40",
      }),
      3,
    );
    for (const [patch, expected] of [
      [{ lifecycle: "viewer-shared", excludeLifecycle: "viewer-shared" }, "lifecycle"],
      [{ lifecycle: "viewer-shared", privilege: "manager" }, "lifecycle"],
      [{ lifecycle: "manager-shared", excludePrivilege: "manager" }, "lifecycle"],
      [{ lifecycle: "viewer-shared", role: "owner" }, "lifecycle"],
      [{ joinedYearMonth: "2026-12", excludeJoinedYearMonth: "2026-12" }, "yearMonth"],
      [{ joinedYearMonth: "2026-12", joinedYear: "2025" }, "yearMonth"],
      [{ joinedYearMonth: "2026-12", excludeJoinedMonth: "12" }, "yearMonth"],
      [{ minIdLength: "41", maxIdLength: "40" }, "idLength"],
      [{ minDomainLength: "21", maxDomainLength: "20" }, "domainLength"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
      );
  });

  it("画面に検索拡充4の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの複合区分で絞り込み",
      "メンバーの除外複合区分で絞り込み",
      "参加年月で絞り込み",
      "除外参加年月で絞り込み",
      "メンバーのIDの最小文字数",
      "メンバーのドメインの最大文字数",
      "複合区分・除外複合区分・権限区分・ロールは矛盾しない組み合わせにしてください。",
      "参加年月・除外参加年月・参加年・参加月は矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が複合区分・参加年月・文字数・新並び順を返す", async () => {
    const pw = "member-search4-pass-1";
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
      { email: "dave@solo.test", name: "Dave Viewer", role: "viewer" },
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
    assert.equal(all.total, 5);
    // 🧩 example.com は owner/bob、corp.example は alice/carol で共有。
    assert.deepEqual(all.lifecycles, [
      { lifecycle: "manager-shared", count: 2 },
      { lifecycle: "manager-unique", count: 0 },
      { lifecycle: "viewer-shared", count: 2 },
      { lifecycle: "viewer-unique", count: 1 },
    ]);
    const joined = new Date(all.members[0].createdAt);
    const yearMonth = `${joined.getUTCFullYear()}-${String(joined.getUTCMonth() + 1).padStart(2, "0")}`;
    assert.deepEqual(all.yearMonths, [{ month: yearMonth, count: 5 }]);
    assert.deepEqual(
      (await emails("lifecycle=manager-shared")).members.map((m) => m.email),
      ["owner@example.com", "alice@corp.example"],
    );
    assert.deepEqual(
      (await emails("excludeLifecycle=viewer-shared")).members.map((m) => m.email),
      ["owner@example.com", "alice@corp.example", "dave@solo.test"],
    );
    assert.equal((await emails(`joinedYearMonth=${yearMonth}`)).total, 5);
    assert.equal((await emails("joinedYearMonth=1999-01")).total, 0);
    assert.equal((await emails(`excludeJoinedYearMonth=${yearMonth}`)).total, 0);
    // 📧 ドメイン文字数: solo.test 9 / example.com 11 / corp.example 12。
    assert.deepEqual(
      (await emails("maxDomainLength=11")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com", "dave@solo.test"],
    );
    assert.deepEqual(
      (await emails("minDomainLength=12")).members.map((m) => m.email),
      ["alice@corp.example", "carol@corp.example"],
    );
    const idLength = all.members[0].id.length;
    assert.equal((await emails(`minIdLength=${idLength}`)).total, 5);
    assert.equal((await emails(`maxIdLength=${idLength - 1}`)).total, 0);
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=lifecycle")).members.map((m) => m.email),
      [
        "owner@example.com",
        "alice@corp.example",
        "bob@example.com",
        "carol@corp.example",
        "dave@solo.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=lifecycle-desc")).members.map((m) => m.email),
      [
        "dave@solo.test",
        "bob@example.com",
        "carol@corp.example",
        "owner@example.com",
        "alice@corp.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=domain-length-asc")).members.map((m) => m.email),
      [
        "dave@solo.test",
        "owner@example.com",
        "bob@example.com",
        "alice@corp.example",
        "carol@corp.example",
      ],
    );
    assert.equal((await emails("sort=joined-year-month-asc")).total, 5);
    assert.equal((await emails("sort=id-length-desc")).total, 5);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "lifecycle=viewer-shared&excludeLifecycle=viewer-shared",
      "lifecycle=viewer-shared&privilege=manager",
      "lifecycle=manager-shared&excludePrivilege=manager",
      "lifecycle=viewer-shared&role=owner",
      "lifecycle=nope",
      `joinedYearMonth=${yearMonth}&excludeJoinedYearMonth=${yearMonth}`,
      `joinedYearMonth=${yearMonth}&joinedYear=1999`,
      "joinedYearMonth=2026-13",
      "joinedYearMonth=2026-1",
      "minIdLength=41&maxIdLength=40",
      "minDomainLength=21&maxDomainLength=20",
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
