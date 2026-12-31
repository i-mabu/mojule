// ✉️ 招待一覧の検索拡充4のテスト
// 条件変換・画面接続と、API の記録区分・年月・文字数・集計を固定する。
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
import { readAppSource, readI18nSource, readOpenapiSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const app = readAppSource(root);
const i18n = readI18nSource(root);
const openapi = readOpenapiSource(root);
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
const PORT = 3302;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search4-"));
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

describe("invitation list search 4", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      category: "active-recorded",
      excludeCategory: "expired-missing",
      createdMonth: "2026-12",
      excludeCreatedMonth: "2026-01",
      expiresMonth: "2027-01",
      excludeExpiresMonth: "2027-06",
      minLocalLength: "2",
      maxLocalLength: "5",
      minDomainLength: "10",
      maxDomainLength: "30",
      sort: "category",
    });
    assert.equal(params.get("category"), "active-recorded");
    assert.equal(params.get("excludeCategory"), "expired-missing");
    assert.equal(params.get("createdMonth"), "2026-12");
    assert.equal(params.get("excludeCreatedMonth"), "2026-01");
    assert.equal(params.get("expiresMonth"), "2027-01");
    assert.equal(params.get("excludeExpiresMonth"), "2027-06");
    assert.equal(params.get("minLocalLength"), "2");
    assert.equal(params.get("maxLocalLength"), "5");
    assert.equal(params.get("minDomainLength"), "10");
    assert.equal(params.get("maxDomainLength"), "30");
    assert.equal(params.get("sort"), "category");
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        category: "active-recorded",
        createdMonth: "2026-12",
        expiresMonth: "2027-01",
        minLocalLength: "2",
        minDomainLength: "10",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        { category: "active-recorded", excludeCategory: "active-recorded" },
        "category",
      ],
      [{ category: "active-recorded", status: "expired" }, "category"],
      [{ category: "active-missing", createdRecord: "recorded" }, "category"],
      [
        {
          excludeCategory: "active-recorded",
          status: "active",
          createdRecord: "recorded",
        },
        "category",
      ],
      [
        { createdMonth: "2026-12", excludeCreatedMonth: "2026-12" },
        "createdMonth",
      ],
      [
        { createdRecord: "missing", createdMonth: "2026-12" },
        "createdMonth",
      ],
      [{ createdMonth: "2026-12", createdYear: "2025" }, "createdMonth"],
      [
        { expiresMonth: "2027-01", excludeExpiresMonth: "2027-01" },
        "expiresMonth",
      ],
      [{ expiresMonth: "2027-01", expiresYear: "2026" }, "expiresMonth"],
      [{ minLocalLength: "5", maxLocalLength: "2" }, "localLength"],
      [{ minDomainLength: "30", maxDomainLength: "10" }, "domainLength"],
    ])
      assert.equal(
        invitationListFilterError({
          ...emptyInvitationListFilters,
          ...filters,
        }),
        error,
      );
  });

  it("画面に検索部品と英語文言があり、OpenAPI の配置が正しい", () => {
    for (const label of [
      "招待の記録区分で絞り込み",
      "記録区分すべて",
      "有効・記録あり",
      "期限切れ・記録なし",
      "招待の除外記録区分で絞り込み",
      "除外記録区分なし",
      "招待の発行年月で絞り込み",
      "発行年月すべて",
      "招待の除外発行年月で絞り込み",
      "除外発行年月なし",
      "招待の期限年月で絞り込み",
      "期限年月すべて",
      "招待の除外期限年月で絞り込み",
      "除外期限年月なし",
      "招待の@より前の最小文字数",
      "招待の@より前の最大文字数",
      "招待のドメインの最小文字数",
      "招待のドメインの最大文字数",
      "記録区分順",
      "記録区分逆順",
      "発行年月の古い順",
      "期限年月の新しい順",
      "@より前の短い順",
      "記録区分と状態・発行日時の記録の条件が矛盾しています。",
      "発行年月と発行年・発行日時の記録の条件を確認してください。",
      "期限年月と期限年の条件を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationCategoryCounts"));
    assert.ok(app.includes("invitationCreatedMonthCounts"));
    assert.ok(app.includes("invitationExpiresMonthCounts"));
    // 📄 APIキー用パラメータは APIキー側、招待用は招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(invitationSection.includes('"active-recorded"'));
    assert.ok(!invitationSection.includes('"active-limited"'));
    assert.ok(!invitationSection.includes('"lastUsedMonth"'));
    assert.ok(openapi.slice(apiKeysAt).includes('"active-limited"'));
  });

  it("招待一覧 API が記録区分・年月・文字数・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search4-owner@example.com",
        password: "correct horse battery staple",
        name: "Invite Search4 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "al@example.com", name: "Al", role: "editor" },
      { email: "beta@sample.org", name: "Beta Viewer", role: "viewer" },
      { email: "gamma@long-domain.example.com", name: "Gamma", role: "editor" },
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
    // 🕒 年月・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "al@example.com") {
        invitation.createdAt = "2026-12-01T00:00:00.000Z";
        invitation.expiresAt = "2027-01-15T00:00:00.000Z";
      }
      if (invitation.email === "beta@sample.org") {
        invitation.createdAt = "2026-12-01T00:00:00.000Z";
        invitation.expiresAt = "2026-12-08T00:00:00.000Z";
      }
      if (invitation.email === "gamma@long-domain.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T00:00:00.000Z";
      }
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
    assert.deepEqual(all.body.categories, [
      { category: "active-recorded", count: 1 },
      { category: "active-missing", count: 1 },
      { category: "expired-recorded", count: 2 },
      { category: "expired-missing", count: 0 },
    ]);
    assert.deepEqual(all.body.createdMonths, [
      { month: "2026-01", count: 1 },
      { month: "2026-12", count: 2 },
    ]);
    assert.deepEqual(all.body.expiresMonths, [
      { month: "2026-01", count: 1 },
      { month: "2026-12", count: 1 },
      { month: "2027-01", count: 1 },
      { month: "2027-06", count: 1 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all.body).includes(invitation.token));
    assert.ok(!JSON.stringify(all.body).includes("tokenHash"));

    const category = await api(
      "/api/workspace/invitations?category=expired-recorded",
      { headers: { cookie } },
    );
    assert.deepEqual(names(category.body).sort(), ["Beta Viewer", "Delta"]);
    const excludeCategory = await api(
      "/api/workspace/invitations?excludeCategory=active-recorded",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeCategory.body).sort(), [
      "Beta Viewer",
      "Delta",
      "Gamma",
    ]);
    const createdMonth = await api(
      "/api/workspace/invitations?createdMonth=2026-12",
      { headers: { cookie } },
    );
    assert.deepEqual(names(createdMonth.body).sort(), ["Al", "Beta Viewer"]);
    const excludeCreatedMonth = await api(
      "/api/workspace/invitations?excludeCreatedMonth=2026-12",
      { headers: { cookie } },
    );
    assert.deepEqual(names(excludeCreatedMonth.body).sort(), ["Delta", "Gamma"]);
    const expiresMonth = await api(
      "/api/workspace/invitations?expiresMonth=2027-06",
      { headers: { cookie } },
    );
    assert.deepEqual(names(expiresMonth.body), ["Gamma"]);
    const excludeExpiresMonth = await api(
      "/api/workspace/invitations?excludeExpiresMonth=2027-06",
      { headers: { cookie } },
    );
    assert.equal(excludeExpiresMonth.body.total, 3);
    const localLength = await api(
      "/api/workspace/invitations?minLocalLength=4&maxLocalLength=4",
      { headers: { cookie } },
    );
    assert.deepEqual(names(localLength.body), ["Beta Viewer"]);
    const domainLength = await api(
      "/api/workspace/invitations?minDomainLength=20",
      { headers: { cookie } },
    );
    assert.deepEqual(names(domainLength.body), ["Gamma"]);

    const categorySort = await api(
      "/api/workspace/invitations?sort=category",
      { headers: { cookie } },
    );
    assert.equal(categorySort.body.invitations[0].name, "Al");
    assert.equal(categorySort.body.invitations[1].name, "Gamma");
    const categoryDesc = await api(
      "/api/workspace/invitations?sort=category-desc",
      { headers: { cookie } },
    );
    assert.equal(categoryDesc.body.invitations.at(-1).name, "Al");
    // 🗓️ 発行年月順では記録なしが向きによらず後ろになる。
    const createdMonthAsc = await api(
      "/api/workspace/invitations?sort=created-month-asc",
      { headers: { cookie } },
    );
    assert.equal(createdMonthAsc.body.invitations[0].name, "Delta");
    assert.equal(createdMonthAsc.body.invitations.at(-1).name, "Gamma");
    const createdMonthDesc = await api(
      "/api/workspace/invitations?sort=created-month-desc",
      { headers: { cookie } },
    );
    assert.equal(createdMonthDesc.body.invitations.at(-1).name, "Gamma");
    assert.equal(createdMonthDesc.body.invitations.at(-2).name, "Delta");
    const expiresMonthAsc = await api(
      "/api/workspace/invitations?sort=expires-month-asc",
      { headers: { cookie } },
    );
    assert.equal(expiresMonthAsc.body.invitations[0].name, "Delta");
    const expiresMonthDesc = await api(
      "/api/workspace/invitations?sort=expires-month-desc",
      { headers: { cookie } },
    );
    assert.equal(expiresMonthDesc.body.invitations[0].name, "Gamma");
    const localAsc = await api(
      "/api/workspace/invitations?sort=local-length-asc",
      { headers: { cookie } },
    );
    assert.equal(localAsc.body.invitations[0].name, "Al");
    const localDesc = await api(
      "/api/workspace/invitations?sort=local-length-desc",
      { headers: { cookie } },
    );
    assert.deepEqual(
      names(localDesc.body).slice(0, 2).sort(),
      ["Delta", "Gamma"],
    );

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "category=active-recorded&excludeCategory=active-recorded",
      "category=active-recorded&status=expired",
      "category=active-missing&hasCreated=true",
      "excludeCategory=active-recorded&status=active&hasCreated=true",
      "createdMonth=2026-12&excludeCreatedMonth=2026-12",
      "hasCreated=false&createdMonth=2026-12",
      "createdMonth=2026-12&createdYear=2025",
      "expiresMonth=2027-01&excludeExpiresMonth=2027-01",
      "expiresMonth=2027-01&expiresYear=2026",
      "minLocalLength=5&maxLocalLength=2",
      "minDomainLength=30&maxDomainLength=10",
      "category=active-limited",
      "createdMonth=2026-13",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
