// 👥 メンバー一覧の検索拡充9のテスト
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
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const PORT = 3350;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search9-data-"));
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

describe("member list search 9", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      completeCategory: "viewer-unique-single-compact-plain-domain-digit",
      excludeCompleteCategory: "owner-shared-single-compact-plain-domain-nodigit",
      joinedMillisecond: "5",
      excludeJoinedMillisecond: "0",
      tldLength: "3",
      excludeTldLength: "7",
      minLocalSegments: "1",
      maxLocalSegments: "3",
      minEmailWords: "3",
      maxEmailWords: "5",
      minNameLongestWordLength: "3",
      maxNameLongestWordLength: "6",
      sort: "complete-category",
    });
    assert.equal(
      params.get("completeCategory"),
      "viewer-unique-single-compact-plain-domain-digit",
    );
    assert.equal(
      params.get("excludeCompleteCategory"),
      "owner-shared-single-compact-plain-domain-nodigit",
    );
    assert.equal(params.get("joinedMillisecond"), "5");
    assert.equal(params.get("excludeJoinedMillisecond"), "0");
    assert.equal(params.get("tldLength"), "3");
    assert.equal(params.get("excludeTldLength"), "7");
    assert.equal(params.get("minLocalSegments"), "1");
    assert.equal(params.get("maxLocalSegments"), "3");
    assert.equal(params.get("minEmailWords"), "3");
    assert.equal(params.get("maxEmailWords"), "5");
    assert.equal(params.get("minNameLongestWordLength"), "3");
    assert.equal(params.get("maxNameLongestWordLength"), "6");
    assert.equal(params.get("sort"), "complete-category");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        completeCategory: "viewer-unique-single-compact-plain-domain-digit",
        joinedMillisecond: "5",
        tldLength: "3",
        minLocalSegments: "1",
        maxLocalSegments: "3",
        minEmailWords: "3",
        maxEmailWords: "5",
        minNameLongestWordLength: "3",
        maxNameLongestWordLength: "6",
      }),
      6,
    );
    for (const [patch, expected] of [
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", excludeCompleteCategory: "viewer-unique-single-compact-plain-domain-digit" }, "completeCategory"],
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", fullCategory: "viewer-unique-single-compact-plain" }, null],
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", fullCategory: "viewer-shared-single-compact-plain" }, "completeCategory"],
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", role: "owner" }, "completeCategory"],
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", domain: "example.com" }, "completeCategory"],
      [{ completeCategory: "viewer-unique-single-compact-plain-domain-digit", maxDomainLength: "0" }, "completeCategory"],
      [{ excludeCompleteCategory: "viewer-shared-single-compact-plain-domain-nodigit", fullCategory: "viewer-shared-single-compact-plain", domain: "example.com" }, "completeCategory"],
      [{ joinedMillisecond: "5", excludeJoinedMillisecond: "5" }, "millisecond"],
      [{ tldLength: "3", excludeTldLength: "3" }, "tldLength"],
      [{ tldLength: "7", domain: "example.com" }, "tldLength"],
      [{ excludeTldLength: "3", domain: "example.com" }, "tldLength"],
      [{ tldLength: "7", maxDomainLength: "5" }, "tldLength"],
      [{ minLocalSegments: "3", maxLocalSegments: "2" }, "localSegments"],
      [{ minLocalSegments: "3", maxLocalLength: "4" }, "localSegments"],
      [{ minEmailWords: "5", maxEmailWords: "4" }, "emailWords"],
      [{ minEmailWords: "5", maxEmailLength: "8" }, "emailWords"],
      [{ maxEmailWords: "3", minLocalSegments: "2", minDomainLabels: "2" }, "emailWords"],
      [{ minNameLongestWordLength: "7", maxNameLongestWordLength: "6" }, "nameLongestWord"],
      [{ minNameLongestWordLength: "7", maxNameLength: "6" }, "nameLongestWord"],
      [{ minNameLongestWordLength: "1", maxNameWords: "0" }, "nameLongestWord"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に検索拡充9の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの完全区分で絞り込み",
      "メンバーの除外完全区分で絞り込み",
      "参加ミリ秒で絞り込み",
      "除外参加ミリ秒で絞り込み",
      "メンバーのトップレベルドメインの文字数で絞り込み",
      "メンバーの除外トップレベルドメインの文字数で絞り込み",
      "メンバーの@より前の区分数の最小値",
      "メンバーの@より前の区分数の最大値",
      "メンバーのメールの単語数の最小値",
      "メンバーのメールの単語数の最大値",
      "メンバーの名前の最長単語の最小文字数",
      "メンバーの名前の最長単語の最大文字数",
      "完全区分・除外完全区分・全区分・ドメインの数字は矛盾しない組み合わせにしてください。",
      "参加ミリ秒と除外参加ミリ秒は違うものにしてください。",
      "トップレベルドメインの文字数は矛盾しない組み合わせにしてください。",
      "@より前の区分数の範囲は矛盾しない組み合わせにしてください。",
      "メールの単語数の範囲は矛盾しない組み合わせにしてください。",
      "名前の最長単語の文字数の範囲は矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が完全区分・参加ミリ秒・トップレベルドメイン・区分数・単語数・最長単語・新並び順を返す", async () => {
    const pw = "member-search9-pass-1";
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "owner@example.com",
        password: pw,
        name: "Zulu",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    for (const member of [
      { email: "alice.smith@corp.example", name: "Alice Editor", role: "editor" },
      { email: "bob@example.com", name: "Bob", role: "viewer" },
      { email: "carol.j@corp.example", name: "Carol Viewer", role: "viewer" },
      { email: "dave@solo.example.test", name: "Dave", role: "viewer" },
      { email: "erin.v@sub.local.host", name: "Erin Viewer", role: "viewer" },
      { email: "frank@sub.local.host", name: "Frank", role: "editor" },
      { email: "heidi@node1.example", name: "Heidi", role: "viewer" },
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
    assert.equal(all.total, 8);
    // 🔐 秘密値は一覧・集計に含めない。
    assert.ok(!JSON.stringify(all).includes(pw));
    assert.ok(!JSON.stringify(all).includes("passwordHash"));
    // 🧩 完全区分は全区分×ドメインの数字の有無で96区分。
    assert.equal(all.completeCategories.length, 96);
    const complete = Object.fromEntries(
      all.completeCategories.map((entry) => [entry.completeCategory, entry.count]),
    );
    assert.equal(complete["owner-shared-single-compact-plain-domain-nodigit"], 1);
    assert.equal(complete["editor-shared-single-spaced-dotted-domain-nodigit"], 1);
    assert.equal(complete["viewer-unique-single-compact-plain-domain-digit"], 1);
    assert.equal(
      all.completeCategories.reduce((sum, entry) => sum + entry.count, 0),
      8,
    );
    // 🧩 集計は絞り込み前の全件から数える。
    const filtered = await emails(
      "completeCategory=viewer-unique-single-compact-plain-domain-digit",
    );
    assert.deepEqual(
      filtered.members.map((m) => m.email),
      ["heidi@node1.example"],
    );
    assert.equal(
      filtered.completeCategories.reduce((sum, entry) => sum + entry.count, 0),
      8,
    );
    assert.equal(
      (await emails("excludeCompleteCategory=owner-shared-single-compact-plain-domain-nodigit")).total,
      7,
    );
    // 🗓️ 参加ミリ秒は登録時刻のミリ秒で集計する。
    assert.equal(
      all.milliseconds.reduce((sum, entry) => sum + entry.count, 0),
      8,
    );
    const millisecond = new Date(all.members[0].createdAt).getUTCMilliseconds();
    const sameMillisecond = (await emails(`joinedMillisecond=${millisecond}`)).total;
    assert.ok(sameMillisecond >= 1);
    assert.equal(
      (await emails(`excludeJoinedMillisecond=${millisecond}`)).total,
      8 - sameMillisecond,
    );
    // 📧 トップレベルドメインの文字数。
    assert.deepEqual(all.tldLengths, [
      { tldLength: 3, count: 2 },
      { tldLength: 4, count: 3 },
      { tldLength: 7, count: 3 },
    ]);
    assert.deepEqual(
      (await emails("tldLength=3")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    assert.equal((await emails("excludeTldLength=3")).total, 6);
    // 🔤 @より前の区分数はドット等で区切る。
    assert.deepEqual(
      (await emails("minLocalSegments=2")).members.map((m) => m.email),
      ["alice.smith@corp.example", "carol.j@corp.example", "erin.v@sub.local.host"],
    );
    assert.equal((await emails("maxLocalSegments=1")).total, 5);
    // 🔤 メールの単語数は英数字以外の区切りで数える。
    assert.deepEqual(
      (await emails("minEmailWords=5")).members.map((m) => m.email),
      ["erin.v@sub.local.host"],
    );
    assert.equal((await emails("maxEmailWords=3")).total, 3);
    // 🔤 名前の最長単語の文字数。
    assert.deepEqual(
      (await emails("minNameLongestWordLength=6")).members.map((m) => m.email),
      ["alice.smith@corp.example", "carol.j@corp.example", "erin.v@sub.local.host"],
    );
    assert.equal((await emails("maxNameLongestWordLength=4")).total, 3);
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=complete-category")).members.map((m) => m.email),
      [
        "owner@example.com",
        "frank@sub.local.host",
        "alice.smith@corp.example",
        "erin.v@sub.local.host",
        "carol.j@corp.example",
        "bob@example.com",
        "dave@solo.example.test",
        "heidi@node1.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=tld-length-asc")).members.map((m) => m.email),
      [
        "owner@example.com",
        "bob@example.com",
        "dave@solo.example.test",
        "erin.v@sub.local.host",
        "frank@sub.local.host",
        "alice.smith@corp.example",
        "carol.j@corp.example",
        "heidi@node1.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=email-words-asc")).members.map((m) => m.email),
      [
        "owner@example.com",
        "bob@example.com",
        "heidi@node1.example",
        "alice.smith@corp.example",
        "carol.j@corp.example",
        "dave@solo.example.test",
        "frank@sub.local.host",
        "erin.v@sub.local.host",
      ],
    );
    for (const sort of [
      "complete-category-desc",
      "joined-millisecond-asc",
      "joined-millisecond-desc",
      "tld-length-desc",
      "local-segments-asc",
      "local-segments-desc",
      "email-words-desc",
      "name-longest-word-asc",
      "name-longest-word-desc",
    ])
      assert.equal((await emails(`sort=${sort}`)).total, 8, sort);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "completeCategory=viewer-unique-single-compact-plain-domain-digit&excludeCompleteCategory=viewer-unique-single-compact-plain-domain-digit",
      "completeCategory=viewer-unique-single-compact-plain-domain-digit&fullCategory=viewer-shared-single-compact-plain",
      "completeCategory=viewer-unique-single-compact-plain-domain-digit&role=owner",
      "completeCategory=viewer-unique-single-compact-plain-domain-digit&domain=example.com",
      "completeCategory=nope",
      `joinedMillisecond=${millisecond}&excludeJoinedMillisecond=${millisecond}`,
      "joinedMillisecond=1000",
      "tldLength=3&excludeTldLength=3",
      "tldLength=7&domain=example.com",
      "minLocalSegments=3&maxLocalSegments=2",
      "minLocalSegments=3&maxLocalLength=4",
      "minEmailWords=5&maxEmailWords=4",
      "minEmailWords=5&maxEmailLength=8",
      "minNameLongestWordLength=7&maxNameLongestWordLength=6",
      "minNameLongestWordLength=7&maxNameLength=6",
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
