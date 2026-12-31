// 👥 メンバー一覧の検索拡充5のテスト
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
const PORT = 3308;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search5-data-"));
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


describe("member list search 5", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      category: "owner-shared",
      excludeCategory: "viewer-unique",
      joinedWeekday: "1",
      excludeJoinedWeekday: "0",
      joinedDay: "24",
      excludeJoinedDay: "1",
      minTotalLength: "10",
      maxTotalLength: "60",
      minLongestLength: "5",
      maxLongestLength: "40",
      minDomainLabels: "2",
      maxDomainLabels: "3",
      sort: "category",
    });
    assert.equal(params.get("category"), "owner-shared");
    assert.equal(params.get("excludeCategory"), "viewer-unique");
    assert.equal(params.get("joinedWeekday"), "1");
    assert.equal(params.get("excludeJoinedWeekday"), "0");
    assert.equal(params.get("joinedDay"), "24");
    assert.equal(params.get("excludeJoinedDay"), "1");
    assert.equal(params.get("minTotalLength"), "10");
    assert.equal(params.get("maxLongestLength"), "40");
    assert.equal(params.get("minDomainLabels"), "2");
    assert.equal(params.get("maxDomainLabels"), "3");
    assert.equal(params.get("sort"), "category");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        category: "viewer-shared",
        joinedWeekday: "1",
        joinedDay: "24",
        minTotalLength: "10",
        maxTotalLength: "60",
        minDomainLabels: "2",
      }),
      5,
    );
    for (const [patch, expected] of [
      [{ category: "viewer-shared", excludeCategory: "viewer-shared" }, "category"],
      [{ category: "viewer-shared", role: "owner" }, "category"],
      [{ category: "owner-shared", excludeRole: "owner" }, "category"],
      [{ category: "viewer-shared", privilege: "manager" }, "category"],
      [{ category: "editor-shared", lifecycle: "manager-unique" }, "category"],
      [{ category: "editor-shared", excludeLifecycle: "manager-shared" }, "category"],
      [{ excludeCategory: "editor-shared", role: "editor", lifecycle: "manager-shared" }, "category"],
      [{ joinedWeekday: "1", excludeJoinedWeekday: "1" }, "weekday"],
      [{ joinedDay: "24", excludeJoinedDay: "24" }, "day"],
      [{ joinedDay: "31", joinedMonth: "2" }, "day"],
      [{ joinedDay: "31", joinedYearMonth: "2026-04" }, "day"],
      [{ minTotalLength: "61", maxTotalLength: "60" }, "totalLength"],
      [{ maxTotalLength: "10", minNameLength: "6", minEmailLength: "6" }, "totalLength"],
      [{ minLongestLength: "41", maxLongestLength: "40" }, "longestLength"],
      [{ maxLongestLength: "5", minEmailLength: "6" }, "longestLength"],
      [{ minDomainLabels: "4", maxDomainLabels: "3" }, "domainLabels"],
      [{ domain: "example.com", minDomainLabels: "3" }, "domainLabels"],
      [{ minDomainLabels: "1", maxDomainLength: "0" }, "domainLabels"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に検索拡充5の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの状態区分で絞り込み",
      "メンバーの除外状態区分で絞り込み",
      "参加曜日で絞り込み",
      "除外参加曜日で絞り込み",
      "参加日で絞り込み",
      "除外参加日で絞り込み",
      "メンバーの名前とメールの合計最小文字数",
      "メンバーの最長項目の最大文字数",
      "メンバーのドメインの最小ラベル数",
      "状態区分・除外状態区分・ロール・権限区分・複合区分は矛盾しない組み合わせにしてください。",
      "参加日・除外参加日・参加月は矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が状態区分・参加曜日・参加日・派生文字数・新並び順を返す", async () => {
    const pw = "member-search5-pass-1";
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
      { email: "dave@solo.example.test", name: "Dave Viewer", role: "viewer" },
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
    assert.deepEqual(all.categories, [
      { category: "owner-shared", count: 1 },
      { category: "owner-unique", count: 0 },
      { category: "editor-shared", count: 1 },
      { category: "editor-unique", count: 0 },
      { category: "viewer-shared", count: 2 },
      { category: "viewer-unique", count: 1 },
    ]);
    const joined = new Date(all.members[0].createdAt);
    const weekday = joined.getUTCDay();
    const day = joined.getUTCDate();
    assert.deepEqual(all.weekdays, [{ weekday, count: 5 }]);
    assert.deepEqual(all.days, [{ day, count: 5 }]);
    assert.deepEqual(
      (await emails("category=viewer-shared")).members.map((m) => m.email),
      ["bob@example.com", "carol@corp.example"],
    );
    assert.deepEqual(
      (await emails("excludeCategory=viewer-shared")).members.map((m) => m.email),
      ["owner@example.com", "alice@corp.example", "dave@solo.example.test"],
    );
    assert.equal((await emails(`joinedWeekday=${weekday}`)).total, 5);
    assert.equal((await emails(`joinedWeekday=${(weekday + 1) % 7}`)).total, 0);
    assert.equal((await emails(`excludeJoinedWeekday=${weekday}`)).total, 0);
    assert.equal((await emails(`joinedDay=${day}`)).total, 5);
    assert.equal((await emails(`excludeJoinedDay=${day}`)).total, 0);
    // 🔤 合計（名前+メール）: bob 25 / owner 27 / alice・carol 30 / dave 32。
    assert.deepEqual(
      (await emails("maxTotalLength=27")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    assert.deepEqual(
      (await emails("minTotalLength=30")).members.map((m) => m.email),
      ["alice@corp.example", "carol@corp.example", "dave@solo.example.test"],
    );
    const idLength = all.members[0].id.length;
    assert.equal((await emails(`minLongestLength=${idLength}`)).total, 5);
    assert.equal((await emails(`maxLongestLength=${idLength - 1}`)).total, 0);
    // 📧 ドメインのラベル数: dave だけ 3、他は 2。
    assert.deepEqual(
      (await emails("minDomainLabels=3")).members.map((m) => m.email),
      ["dave@solo.example.test"],
    );
    assert.equal((await emails("maxDomainLabels=2")).total, 4);
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=category")).members.map((m) => m.email),
      [
        "owner@example.com",
        "alice@corp.example",
        "bob@example.com",
        "carol@corp.example",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=category-desc")).members.map((m) => m.email),
      [
        "dave@solo.example.test",
        "bob@example.com",
        "carol@corp.example",
        "alice@corp.example",
        "owner@example.com",
      ],
    );
    assert.deepEqual(
      (await emails("sort=total-length-asc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "alice@corp.example",
        "carol@corp.example",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=domain-labels-desc")).members.map((m) => m.email),
      [
        "dave@solo.example.test",
        "owner@example.com",
        "alice@corp.example",
        "bob@example.com",
        "carol@corp.example",
      ],
    );
    assert.equal((await emails("sort=joined-weekday-asc")).total, 5);
    assert.equal((await emails("sort=joined-day-desc")).total, 5);
    assert.equal((await emails("sort=longest-length-desc")).total, 5);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "category=viewer-shared&excludeCategory=viewer-shared",
      "category=viewer-shared&role=owner",
      "category=owner-shared&excludeRole=owner",
      "category=viewer-shared&privilege=manager",
      "category=editor-shared&lifecycle=manager-unique",
      "category=nope",
      `joinedWeekday=${weekday}&excludeJoinedWeekday=${weekday}`,
      "joinedWeekday=7",
      `joinedDay=${day}&excludeJoinedDay=${day}`,
      "joinedDay=31&joinedMonth=2",
      "joinedDay=0",
      "minTotalLength=61&maxTotalLength=60",
      "maxTotalLength=10&minNameLength=6&minEmailLength=6",
      "minLongestLength=41&maxLongestLength=40",
      "maxLongestLength=5&minEmailLength=6",
      "minDomainLabels=4&maxDomainLabels=3",
      "domain=example.com&minDomainLabels=3",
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
