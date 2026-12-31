// 👥 メンバー一覧の検索拡充8のテスト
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
const PORT = 3341;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search8-data-"));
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

describe("member list search 8", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      fullCategory: "viewer-shared-single-spaced-dotted",
      excludeFullCategory: "owner-shared-single-compact-plain",
      joinedSecond: "5",
      excludeJoinedSecond: "0",
      minMedianLength: "10",
      maxMedianLength: "40",
      minNameWords: "1",
      maxNameWords: "3",
      sort: "full-category",
    });
    assert.equal(params.get("fullCategory"), "viewer-shared-single-spaced-dotted");
    assert.equal(
      params.get("excludeFullCategory"),
      "owner-shared-single-compact-plain",
    );
    assert.equal(params.get("joinedSecond"), "5");
    assert.equal(params.get("excludeJoinedSecond"), "0");
    assert.equal(params.get("minMedianLength"), "10");
    assert.equal(params.get("maxMedianLength"), "40");
    assert.equal(params.get("minNameWords"), "1");
    assert.equal(params.get("maxNameWords"), "3");
    assert.equal(params.get("sort"), "full-category");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        fullCategory: "viewer-shared-single-spaced-dotted",
        joinedSecond: "5",
        minMedianLength: "10",
        maxMedianLength: "40",
        minNameWords: "1",
        maxNameWords: "3",
      }),
      4,
    );
    for (const [patch, expected] of [
      [{ fullCategory: "viewer-shared-single-spaced-dotted", excludeFullCategory: "viewer-shared-single-spaced-dotted" }, "fullCategory"],
      [{ fullCategory: "viewer-shared-single-spaced-dotted", extendedCategory: "viewer-shared-single-compact" }, "fullCategory"],
      [{ fullCategory: "viewer-shared-single-spaced-dotted", detailCategory: "viewer-shared-multi" }, "fullCategory"],
      [{ fullCategory: "viewer-shared-single-spaced-dotted", role: "owner" }, "fullCategory"],
      [{ fullCategory: "editor-shared-single-spaced-dotted", category: "editor-unique" }, "fullCategory"],
      [{ fullCategory: "editor-shared-single-spaced-dotted", domain: "sub.example.com" }, "fullCategory"],
      [{ fullCategory: "editor-shared-single-spaced-dotted", maxLocalLength: "2" }, "fullCategory"],
      [{ fullCategory: "editor-shared-single-compact-plain", minNameWords: "2" }, "fullCategory"],
      [{ excludeFullCategory: "viewer-shared-single-compact-plain", extendedCategory: "viewer-shared-single-compact", maxLocalLength: "2" }, "fullCategory"],
      [{ joinedSecond: "5", excludeJoinedSecond: "5" }, "second"],
      [{ minMedianLength: "41", maxMedianLength: "40" }, "medianLength"],
      [{ minMedianLength: "31", maxLongestLength: "30" }, "medianLength"],
      [{ maxMedianLength: "5", minShortestLength: "10" }, "medianLength"],
      [{ minMedianLength: "21", maxNameLength: "10", maxEmailLength: "20", maxIdLength: "30" }, "medianLength"],
      [{ maxMedianLength: "5", minNameLength: "10", minEmailLength: "20", minIdLength: "30" }, "medianLength"],
      [{ minNameWords: "3", maxNameWords: "2" }, "nameWords"],
      [{ minNameWords: "3", maxNameLength: "4" }, "nameWords"],
      [{ minNameWords: "2", extendedCategory: "viewer-shared-single-compact" }, "nameWords"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に検索拡充8の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの全区分で絞り込み",
      "メンバーの除外全区分で絞り込み",
      "参加秒で絞り込み",
      "除外参加秒で絞り込み",
      "メンバーの中央値項目の最小文字数",
      "メンバーの中央値項目の最大文字数",
      "メンバーの名前の単語数の最小値",
      "メンバーの名前の単語数の最大値",
      "全区分・除外全区分・拡張区分・@より前のドットは矛盾しない組み合わせにしてください。",
      "参加秒と除外参加秒は違うものにしてください。",
      "中央値項目の文字数の範囲は矛盾しない組み合わせにしてください。",
      "名前の単語数の範囲は矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が全区分・参加秒・中央値・単語数・新並び順を返す", async () => {
    const pw = "member-search8-pass-1";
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
    // 🔐 秘密値は一覧・集計に含めない。
    assert.ok(!JSON.stringify(all).includes(pw));
    assert.ok(!JSON.stringify(all).includes("passwordHash"));
    // 🧩 全区分は拡張区分×@より前のドットの有無で48区分。
    assert.equal(all.fullCategories.length, 48);
    const full = Object.fromEntries(
      all.fullCategories.map((entry) => [entry.fullCategory, entry.count]),
    );
    assert.equal(full["owner-shared-single-compact-plain"], 1);
    assert.equal(full["editor-shared-single-spaced-dotted"], 1);
    assert.equal(full["editor-shared-multi-compact-plain"], 1);
    assert.equal(full["viewer-shared-single-spaced-dotted"], 1);
    assert.equal(full["viewer-shared-single-compact-plain"], 1);
    assert.equal(full["viewer-shared-multi-spaced-dotted"], 1);
    assert.equal(full["viewer-unique-multi-compact-plain"], 1);
    assert.equal(
      all.fullCategories.reduce((sum, entry) => sum + entry.count, 0),
      7,
    );
    assert.deepEqual(
      (await emails("fullCategory=viewer-shared-single-spaced-dotted")).members.map((m) => m.email),
      ["carol.j@corp.example"],
    );
    assert.equal(
      (await emails("excludeFullCategory=viewer-shared-single-compact-plain")).total,
      6,
    );
    // 🗓️ 参加秒は登録時刻の秒で集計する（秒の境目をまたいでも合計は全件）。
    assert.equal(
      all.seconds.reduce((sum, entry) => sum + entry.count, 0),
      7,
    );
    const second = new Date(all.members[0].createdAt).getUTCSeconds();
    const sameSecond = (await emails(`joinedSecond=${second}`)).total;
    assert.ok(sameSecond >= 1);
    assert.equal(
      (await emails(`excludeJoinedSecond=${second}`)).total,
      7 - sameSecond,
    );
    // 🔤 中央値項目は名前・メール・ID の真ん中の文字数。
    assert.equal((await emails("minMedianLength=20")).total, 5);
    assert.deepEqual(
      (await emails("maxMedianLength=17")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    // 🔤 名前の単語数は空白区切りで数える。
    assert.deepEqual(
      (await emails("minNameWords=2")).members.map((m) => m.email),
      ["alice.smith@corp.example", "carol.j@corp.example", "erin.v@sub.local.host"],
    );
    assert.equal((await emails("maxNameWords=1")).total, 4);
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=full-category")).members.map((m) => m.email),
      [
        "owner@example.com",
        "frank@sub.local.host",
        "alice.smith@corp.example",
        "erin.v@sub.local.host",
        "carol.j@corp.example",
        "bob@example.com",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=median-length-asc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "carol.j@corp.example",
        "frank@sub.local.host",
        "erin.v@sub.local.host",
        "dave@solo.example.test",
        "alice.smith@corp.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=name-words-asc")).members.map((m) => m.email),
      [
        "owner@example.com",
        "bob@example.com",
        "dave@solo.example.test",
        "frank@sub.local.host",
        "alice.smith@corp.example",
        "carol.j@corp.example",
        "erin.v@sub.local.host",
      ],
    );
    assert.equal((await emails("sort=full-category-desc")).total, 7);
    assert.equal((await emails("sort=joined-second-asc")).total, 7);
    assert.equal((await emails("sort=joined-second-desc")).total, 7);
    assert.equal((await emails("sort=median-length-desc")).total, 7);
    assert.equal((await emails("sort=name-words-desc")).total, 7);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "fullCategory=viewer-shared-single-spaced-dotted&excludeFullCategory=viewer-shared-single-spaced-dotted",
      "fullCategory=viewer-shared-single-spaced-dotted&extendedCategory=viewer-shared-single-compact",
      "fullCategory=viewer-shared-single-spaced-dotted&role=owner",
      "fullCategory=editor-shared-single-spaced-dotted&domain=sub.example.com",
      "fullCategory=editor-shared-single-spaced-dotted&maxLocalLength=2",
      "fullCategory=editor-shared-single-compact-plain&minNameWords=2",
      "excludeFullCategory=viewer-shared-single-compact-plain&extendedCategory=viewer-shared-single-compact&maxLocalLength=2",
      "fullCategory=nope",
      `joinedSecond=${second}&excludeJoinedSecond=${second}`,
      "joinedSecond=60",
      "minMedianLength=41&maxMedianLength=40",
      "minMedianLength=31&maxLongestLength=30",
      "maxMedianLength=5&minShortestLength=10",
      "minNameWords=3&maxNameWords=2",
      "minNameWords=3&maxNameLength=4",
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
