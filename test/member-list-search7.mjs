// 👥 メンバー一覧の検索拡充7のテスト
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
const PORT = 3332;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search7-data-"));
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

describe("member list search 7", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      extendedCategory: "viewer-shared-single-spaced",
      excludeExtendedCategory: "owner-shared-single-compact",
      joinedMinute: "5",
      excludeJoinedMinute: "0",
      minLengthSpread: "10",
      maxLengthSpread: "40",
      sort: "extended-category",
    });
    assert.equal(params.get("extendedCategory"), "viewer-shared-single-spaced");
    assert.equal(
      params.get("excludeExtendedCategory"),
      "owner-shared-single-compact",
    );
    assert.equal(params.get("joinedMinute"), "5");
    assert.equal(params.get("excludeJoinedMinute"), "0");
    assert.equal(params.get("minLengthSpread"), "10");
    assert.equal(params.get("maxLengthSpread"), "40");
    assert.equal(params.get("sort"), "extended-category");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        extendedCategory: "viewer-shared-single-spaced",
        joinedMinute: "5",
        minLengthSpread: "10",
        maxLengthSpread: "40",
      }),
      3,
    );
    for (const [patch, expected] of [
      [{ extendedCategory: "viewer-shared-single-spaced", excludeExtendedCategory: "viewer-shared-single-spaced" }, "extendedCategory"],
      [{ extendedCategory: "viewer-shared-single-spaced", detailCategory: "viewer-shared-multi" }, "extendedCategory"],
      [{ extendedCategory: "viewer-shared-single-spaced", excludeDetailCategory: "viewer-shared-single" }, "extendedCategory"],
      [{ extendedCategory: "viewer-shared-single-spaced", role: "owner" }, "extendedCategory"],
      [{ extendedCategory: "editor-shared-single-spaced", category: "editor-unique" }, "extendedCategory"],
      [{ extendedCategory: "editor-shared-single-spaced", domain: "sub.example.com" }, "extendedCategory"],
      [{ extendedCategory: "editor-shared-single-spaced", maxNameLength: "1" }, "extendedCategory"],
      [{ excludeExtendedCategory: "viewer-shared-single-compact", detailCategory: "viewer-shared-single", maxNameLength: "1" }, "extendedCategory"],
      [{ joinedMinute: "5", excludeJoinedMinute: "5" }, "minute"],
      [{ minLengthSpread: "41", maxLengthSpread: "40" }, "lengthSpread"],
      [{ minLengthSpread: "31", maxLongestLength: "30" }, "lengthSpread"],
      [{ minLengthSpread: "21", maxLongestLength: "30", minShortestLength: "10" }, "lengthSpread"],
      [{ maxLengthSpread: "5", minLongestLength: "20", maxShortestLength: "10" }, "lengthSpread"],
      [{ maxLengthSpread: "5", minNameLength: "30", maxEmailLength: "10", maxIdLength: "10" }, "lengthSpread"],
    ])
      assert.equal(
        memberListFilterError({ ...emptyMemberListFilters, ...patch }),
        expected,
        JSON.stringify(patch),
      );
  });

  it("画面に検索拡充7の部品と英語文言がある", () => {
    for (const label of [
      "メンバーの拡張区分で絞り込み",
      "メンバーの除外拡張区分で絞り込み",
      "参加分で絞り込み",
      "除外参加分で絞り込み",
      "メンバーの文字数差の最小値",
      "メンバーの文字数差の最大値",
      "拡張区分・除外拡張区分・詳細区分・名前の空白は矛盾しない組み合わせにしてください。",
      "参加分と除外参加分は違うものにしてください。",
      "文字数差の範囲は矛盾しない組み合わせにしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が拡張区分・参加分・文字数差・新並び順を返す", async () => {
    const pw = "member-search7-pass-1";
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
      { email: "alice@corp.example", name: "Alice Editor", role: "editor" },
      { email: "bob@example.com", name: "Bob", role: "viewer" },
      { email: "carol@corp.example", name: "Carol Viewer", role: "viewer" },
      { email: "dave@solo.example.test", name: "Dave", role: "viewer" },
      { email: "erin@sub.local.host", name: "Erin Viewer", role: "viewer" },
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
    // 🧩 拡張区分は詳細区分×名前の空白の有無で24区分。
    assert.equal(all.extendedCategories.length, 24);
    const extended = Object.fromEntries(
      all.extendedCategories.map((entry) => [entry.extendedCategory, entry.count]),
    );
    assert.equal(extended["owner-shared-single-compact"], 1);
    assert.equal(extended["editor-shared-single-spaced"], 1);
    assert.equal(extended["editor-shared-multi-compact"], 1);
    assert.equal(extended["viewer-shared-single-spaced"], 1);
    assert.equal(extended["viewer-shared-single-compact"], 1);
    assert.equal(extended["viewer-shared-multi-spaced"], 1);
    assert.equal(extended["viewer-unique-multi-compact"], 1);
    assert.equal(
      all.extendedCategories.reduce((sum, entry) => sum + entry.count, 0),
      7,
    );
    assert.deepEqual(
      (await emails("extendedCategory=viewer-shared-single-spaced")).members.map((m) => m.email),
      ["carol@corp.example"],
    );
    assert.equal(
      (await emails("excludeExtendedCategory=viewer-shared-single-compact")).total,
      6,
    );
    // 🗓️ 参加分は登録時刻の分で集計する（分の境目をまたいでも合計は全件）。
    assert.equal(
      all.minutes.reduce((sum, entry) => sum + entry.count, 0),
      7,
    );
    const minute = new Date(all.members[0].createdAt).getUTCMinutes();
    const sameMinute = (await emails(`joinedMinute=${minute}`)).total;
    assert.ok(sameMinute >= 1);
    assert.equal(
      (await emails(`excludeJoinedMinute=${minute}`)).total,
      7 - sameMinute,
    );
    // 🔤 文字数差は最長（ID 36文字）と最短（名前）の差。
    assert.deepEqual(
      (await emails("minLengthSpread=33")).members.map((m) => m.email),
      ["bob@example.com"],
    );
    assert.deepEqual(
      (await emails("maxLengthSpread=24")).members.map((m) => m.email),
      ["alice@corp.example", "carol@corp.example"],
    );
    // ↕️ 新しい並び順。
    assert.deepEqual(
      (await emails("sort=extended-category")).members.map((m) => m.email),
      [
        "owner@example.com",
        "frank@sub.local.host",
        "alice@corp.example",
        "erin@sub.local.host",
        "carol@corp.example",
        "bob@example.com",
        "dave@solo.example.test",
      ],
    );
    assert.deepEqual(
      (await emails("sort=length-spread-asc")).members.map((m) => m.email),
      [
        "alice@corp.example",
        "carol@corp.example",
        "erin@sub.local.host",
        "frank@sub.local.host",
        "owner@example.com",
        "dave@solo.example.test",
        "bob@example.com",
      ],
    );
    assert.equal((await emails("sort=extended-category-desc")).total, 7);
    assert.equal((await emails("sort=joined-minute-asc")).total, 7);
    assert.equal((await emails("sort=joined-minute-desc")).total, 7);
    assert.equal((await emails("sort=length-spread-desc")).total, 7);
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "extendedCategory=viewer-shared-single-spaced&excludeExtendedCategory=viewer-shared-single-spaced",
      "extendedCategory=viewer-shared-single-spaced&detailCategory=viewer-shared-multi",
      "extendedCategory=viewer-shared-single-spaced&role=owner",
      "extendedCategory=editor-shared-single-spaced&domain=sub.example.com",
      "extendedCategory=editor-shared-single-spaced&maxNameLength=1",
      "excludeExtendedCategory=viewer-shared-single-compact&detailCategory=viewer-shared-single&maxNameLength=1",
      "extendedCategory=nope",
      `joinedMinute=${minute}&excludeJoinedMinute=${minute}`,
      "joinedMinute=60",
      "minLengthSpread=41&maxLengthSpread=40",
      "minLengthSpread=31&maxLongestLength=30",
      "maxLengthSpread=5&minLongestLength=20&maxShortestLength=10",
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
