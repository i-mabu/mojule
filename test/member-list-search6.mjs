// 👥 メンバー一覧の検索拡充6のテスト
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
const PORT = 3321;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search6-data-"));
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


describe("member list search 6", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      detailCategory: "viewer-shared-multi",
      excludeDetailCategory: "owner-shared-multi",
      joinedHour: "9",
      excludeJoinedHour: "0",
      minCombinedLength: "50",
      maxCombinedLength: "80",
      minShortestLength: "5",
      maxShortestLength: "20",
      sort: "detail-category",
    });
    assert.equal(params.get("detailCategory"), "viewer-shared-multi");
    assert.equal(params.get("excludeDetailCategory"), "owner-shared-multi");
    assert.equal(params.get("joinedHour"), "9");
    assert.equal(params.get("excludeJoinedHour"), "0");
    assert.equal(params.get("minCombinedLength"), "50");
    assert.equal(params.get("maxCombinedLength"), "80");
    assert.equal(params.get("minShortestLength"), "5");
    assert.equal(params.get("maxShortestLength"), "20");
    assert.equal(params.get("sort"), "detail-category");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        detailCategory: "viewer-shared-multi",
        joinedHour: "9",
        minCombinedLength: "50",
        maxCombinedLength: "80",
        minShortestLength: "5",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ detailCategory: "viewer-shared-multi", excludeDetailCategory: "viewer-shared-multi" }, "detailCategory"],
      [{ detailCategory: "viewer-shared-multi", role: "owner" }, "detailCategory"],
      [{ detailCategory: "owner-shared-multi", excludeRole: "owner" }, "detailCategory"],
      [{ detailCategory: "viewer-shared-multi", privilege: "manager" }, "detailCategory"],
      [{ detailCategory: "editor-shared-multi", lifecycle: "manager-unique" }, "detailCategory"],
      [{ detailCategory: "editor-shared-multi", category: "editor-unique" }, "detailCategory"],
      [{ detailCategory: "editor-shared-multi", domain: "example.com" }, "detailCategory"],
      [{ detailCategory: "editor-shared-single", minDomainLabels: "3" }, "detailCategory"],
      [{ detailCategory: "editor-shared-multi", maxDomainLabels: "2" }, "detailCategory"],
      [{ detailCategory: "editor-shared-multi", maxDomainLength: "4" }, "detailCategory"],
      [{ excludeDetailCategory: "viewer-shared-multi", category: "viewer-shared", minDomainLabels: "3" }, "detailCategory"],
      [{ joinedHour: "9", excludeJoinedHour: "9" }, "hour"],
      [{ minCombinedLength: "81", maxCombinedLength: "80" }, "combinedLength"],
      [{ maxCombinedLength: "10", minNameLength: "4", minEmailLength: "4", minIdLength: "4" }, "combinedLength"],
      [{ minCombinedLength: "100", maxLongestLength: "30" }, "combinedLength"],
      [{ maxCombinedLength: "10", minShortestLength: "4" }, "combinedLength"],
      [{ minShortestLength: "21", maxShortestLength: "20" }, "shortestLength"],
      [{ minShortestLength: "11", maxNameLength: "10" }, "shortestLength"],
      [{ maxShortestLength: "5", minNameLength: "6", minEmailLength: "6", minIdLength: "6" }, "shortestLength"],
      [{ minShortestLength: "11", maxTotalLength: "20" }, "shortestLength"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に検索拡充6の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの詳細区分で絞り込み",
      "メンバーの除外詳細区分で絞り込み",
      "参加時で絞り込み",
      "除外参加時で絞り込み",
      "メンバーの名前とメールとIDの合計最小文字数",
      "メンバーの最短項目の最大文字数",
      "詳細区分・除外詳細区分・ロール・状態区分・ドメイン形状は矛盾しない組み合わせにしてください。",
      "参加時と除外参加時は違うものにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が詳細区分・参加時・派生文字数・新並び順を返す", async () => {
    const pw = "member-search6-pass-1";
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
      { email: "erin@sub.local.host", name: "Erin Viewer", role: "viewer" },
      { email: "frank@sub.local.host", name: "Frank Editor", role: "editor" },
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
    assert.equal(all.total, 7);
    // 🧩 sub.local.host と solo.example.test はラベル3つ、それ以外は2つ。
    assert.deepEqual(all.detailCategories, [
      { detailCategory: "owner-shared-multi", count: 0 },
      { detailCategory: "owner-shared-single", count: 1 },
      { detailCategory: "owner-unique-multi", count: 0 },
      { detailCategory: "owner-unique-single", count: 0 },
      { detailCategory: "editor-shared-multi", count: 1 },
      { detailCategory: "editor-shared-single", count: 1 },
      { detailCategory: "editor-unique-multi", count: 0 },
      { detailCategory: "editor-unique-single", count: 0 },
      { detailCategory: "viewer-shared-multi", count: 1 },
      { detailCategory: "viewer-shared-single", count: 2 },
      { detailCategory: "viewer-unique-multi", count: 1 },
      { detailCategory: "viewer-unique-single", count: 0 },
    ]);
    const hour = new Date(all.members[0].createdAt).getUTCHours();
    assert.deepEqual(all.hours, [{ hour, count: 7 }]);
    assert.deepEqual(
      (await emails("detailCategory=viewer-shared-single")).members.map((m) => m.email),
      ["bob@example.com", "carol@corp.example"],
    );
    assert.deepEqual(
      (await emails("detailCategory=editor-shared-multi")).members.map((m) => m.email),
      ["frank@sub.local.host"],
    );
    assert.equal((await emails("excludeDetailCategory=viewer-shared-single")).total, 5);
    assert.equal((await emails(`joinedHour=${hour}`)).total, 7);
    assert.equal((await emails(`joinedHour=${(hour + 1) % 24}`)).total, 0);
    assert.equal((await emails(`excludeJoinedHour=${hour}`)).total, 0);
    const idLength = all.members[0].id.length;
    // 🔤 合計（名前+メール+ID）: bob が 25+ID で最小。
    assert.deepEqual(
      (await emails(`maxCombinedLength=${25 + idLength}`)).members.map((m) => m.email),
      ["bob@example.com"],
    );
    assert.equal((await emails(`minCombinedLength=${34 + idLength}`)).total, 0);
    // 🔤 最短項目は名前の文字数（10〜12）。
    assert.deepEqual(
      (await emails("minShortestLength=12")).members.map((m) => m.email),
      ["alice@corp.example", "carol@corp.example", "frank@sub.local.host"],
    );
    assert.deepEqual(
      (await emails("maxShortestLength=10")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=detail-category")).members.map((m) => m.email),
      [
        "owner@example.com",
        "frank@sub.local.host",
        "alice@corp.example",
        "erin@sub.local.host",
        "bob@example.com",
        "carol@corp.example",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=detail-category-desc")).members.map((m) => m.email),
      [
        "dave@solo.example.test",
        "bob@example.com",
        "carol@corp.example",
        "erin@sub.local.host",
        "alice@corp.example",
        "frank@sub.local.host",
        "owner@example.com",
      ],
    );
    assert.deepEqual(
      (await emails("sort=combined-length-asc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "alice@corp.example",
        "carol@corp.example",
        "erin@sub.local.host",
        "frank@sub.local.host",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=shortest-length-asc")).members.map((m) => m.email),
      [
        "owner@example.com",
        "bob@example.com",
        "dave@solo.example.test",
        "erin@sub.local.host",
        "alice@corp.example",
        "carol@corp.example",
        "frank@sub.local.host",
      ],
    );
    assert.equal((await emails("sort=joined-hour-asc")).total, 7);
    assert.equal((await emails("sort=joined-hour-desc")).total, 7);
    assert.equal((await emails("sort=combined-length-desc")).total, 7);
    assert.equal((await emails("sort=shortest-length-desc")).total, 7);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "detailCategory=viewer-shared-multi&excludeDetailCategory=viewer-shared-multi",
      "detailCategory=viewer-shared-multi&role=owner",
      "detailCategory=owner-shared-multi&excludeRole=owner",
      "detailCategory=viewer-shared-multi&privilege=manager",
      "detailCategory=editor-shared-multi&lifecycle=manager-unique",
      "detailCategory=editor-shared-multi&category=editor-unique",
      "detailCategory=editor-shared-multi&domain=example.com",
      "detailCategory=editor-shared-single&minDomainLabels=3",
      "detailCategory=editor-shared-multi&maxDomainLabels=2",
      "excludeDetailCategory=viewer-shared-multi&category=viewer-shared&minDomainLabels=3",
      "detailCategory=nope",
      `joinedHour=${hour}&excludeJoinedHour=${hour}`,
      "joinedHour=24",
      "minCombinedLength=81&maxCombinedLength=80",
      "maxCombinedLength=10&minNameLength=4&minEmailLength=4&minIdLength=4",
      "minCombinedLength=100&maxLongestLength=30",
      "minShortestLength=21&maxShortestLength=20",
      "minShortestLength=11&maxNameLength=10",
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
