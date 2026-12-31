// 👥 メンバー一覧の検索拡充2のテスト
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
const PORT = 3282;
const base = `http://127.0.0.1:${PORT}`;
let child;

before(async () => {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-member-search2-data-"));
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

describe("member list search 2", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = memberListParams({
      ...emptyMemberListFilters,
      excludeDomain: "example.com",
      joinedYear: "2026",
      excludeJoinedYear: "2025",
      minNameLength: "5",
      maxNameLength: "12",
      sort: "domain-asc",
    });
    assert.equal(params.get("excludeDomain"), "example.com");
    assert.equal(params.get("joinedYear"), "2026");
    assert.equal(params.get("excludeJoinedYear"), "2025");
    assert.equal(params.get("minNameLength"), "5");
    assert.equal(params.get("maxNameLength"), "12");
    assert.equal(params.get("sort"), "domain-asc");
    assert.equal(memberListParams(emptyMemberListFilters).toString(), "");
    assert.equal(
      activeMemberListFilterCount({
        ...emptyMemberListFilters,
        excludeDomain: "example.com",
        joinedYear: "2026",
        minNameLength: "5",
        maxNameLength: "12",
      }),
      3,
    );
    assert.equal(
      memberListFilterError({
        ...emptyMemberListFilters,
        domain: "example.com",
        excludeDomain: "example.com",
      }),
      "domain",
    );
    assert.equal(
      memberListFilterError({
        ...emptyMemberListFilters,
        joinedYear: "2026",
        excludeJoinedYear: "2026",
      }),
      "year",
    );
    assert.equal(
      memberListFilterError({
        ...emptyMemberListFilters,
        minNameLength: "13",
        maxNameLength: "12",
      }),
      "nameLength",
    );
  });

  it("画面に検索拡充2の部品と英語文言がある", () => {
    for (const label of [
      "除外ドメインで絞り込み",
      "参加年で絞り込み",
      "除外参加年で絞り込み",
      "メンバーの名前の最小文字数",
      "メンバーの名前の最大文字数",
      "ドメインと除外ドメインは違うものにしてください。",
      "参加年と除外参加年は違うものにしてください。",
      "名前の最小文字数は最大文字数以下にしてください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
  });

  it("メンバー一覧 API が除外ドメイン・参加年・名前文字数・新並び順を返す", async () => {
    const pw = "member-search2-pass-1";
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
    const year = new Date(all.members[0].createdAt).getUTCFullYear();
    assert.deepEqual(all.years, [{ year, count: 4 }]);

    // 🚫 除外ドメインは大文字小文字を区別しない。
    assert.deepEqual(
      (await emails("excludeDomain=EXAMPLE.com")).members.map((m) => m.email),
      ["alice@corp.example", "carol@corp.example"],
    );
    // 🗓️ 参加年と除外参加年。
    assert.equal((await emails(`joinedYear=${year}`)).total, 4);
    assert.equal((await emails("joinedYear=2000")).total, 0);
    assert.equal((await emails(`excludeJoinedYear=${year}`)).total, 0);
    assert.equal((await emails("excludeJoinedYear=2000")).total, 4);
    // 🔤 名前の文字数範囲（Zulu Owner / Bob Viewer は 10、他は 12）。
    assert.deepEqual(
      (await emails("maxNameLength=10")).members.map((m) => m.email),
      ["owner@example.com", "bob@example.com"],
    );
    assert.deepEqual(
      (await emails("minNameLength=11&maxNameLength=12")).members.map(
        (m) => m.email,
      ),
      ["alice@corp.example", "carol@corp.example"],
    );
    // ↕️ ドメイン・名前文字数・メール文字数の並び順。
    assert.deepEqual(
      (await emails("sort=domain-asc")).members.map((m) => m.email),
      [
        "alice@corp.example",
        "carol@corp.example",
        "bob@example.com",
        "owner@example.com",
      ],
    );
    assert.deepEqual(
      (await emails("sort=domain-desc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "alice@corp.example",
        "carol@corp.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=name-length-asc")).members.map((m) => m.email),
      [
        "owner@example.com",
        "bob@example.com",
        "alice@corp.example",
        "carol@corp.example",
      ],
    );
    assert.deepEqual(
      (await emails("sort=name-length-desc")).members.map((m) => m.email),
      [
        "alice@corp.example",
        "carol@corp.example",
        "owner@example.com",
        "bob@example.com",
      ],
    );
    assert.deepEqual(
      (await emails("sort=email-length-asc")).members.map((m) => m.email),
      [
        "bob@example.com",
        "owner@example.com",
        "alice@corp.example",
        "carol@corp.example",
      ],
    );
    // ⚠️ 不正な条件・矛盾は 400。
    for (const query of [
      "domain=example.com&excludeDomain=EXAMPLE.com",
      `joinedYear=${year}&excludeJoinedYear=${year}`,
      "joinedYear=abc",
      "minNameLength=13&maxNameLength=12",
      "minNameLength=-1",
      "excludeDomain=a%40b.example",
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
