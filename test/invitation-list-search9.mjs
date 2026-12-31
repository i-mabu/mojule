// ✉️ 招待一覧の検索拡充9のテスト
// 条件変換・画面接続と、API の完全区分・発行／期限ミリ秒・トップレベルドメインの文字数・@より前の区分数・名前の最長単語・集計を固定する。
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
const PORT = 3352;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search9-"));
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


describe("invitation list search 9", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      completeCategory:
        "editor-active-recorded-single-spaced-dotted-domain-nodigit",
      excludeCompleteCategory:
        "viewer-expired-recorded-single-compact-plain-domain-digit",
      createdMillisecond: "123",
      excludeCreatedMillisecond: "789",
      expiresMillisecond: "456",
      excludeExpiresMillisecond: "12",
      tldLength: "3",
      excludeTldLength: "6",
      minLocalSegments: "1",
      maxLocalSegments: "2",
      minNameLongestWordLength: "2",
      maxNameLongestWordLength: "5",
      sort: "complete-category",
    });
    for (const [name, value] of [
      [
        "completeCategory",
        "editor-active-recorded-single-spaced-dotted-domain-nodigit",
      ],
      [
        "excludeCompleteCategory",
        "viewer-expired-recorded-single-compact-plain-domain-digit",
      ],
      ["createdMillisecond", "123"],
      ["excludeCreatedMillisecond", "789"],
      ["expiresMillisecond", "456"],
      ["excludeExpiresMillisecond", "12"],
      ["tldLength", "3"],
      ["excludeTldLength", "6"],
      ["minLocalSegments", "1"],
      ["maxLocalSegments", "2"],
      ["minNameLongestWordLength", "2"],
      ["maxNameLongestWordLength", "5"],
      ["sort", "complete-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        completeCategory:
          "editor-active-recorded-single-spaced-dotted-domain-nodigit",
        createdMillisecond: "123",
        expiresMillisecond: "456",
        tldLength: "3",
        minLocalSegments: "1",
        minNameLongestWordLength: "2",
      }),
      6,
    );
    for (const [filters, error] of [
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
          excludeCompleteCategory:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
          fullCategory: "editor-active-recorded-single-spaced-plain",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
          role: "viewer",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-missing-single-spaced-dotted-domain-nodigit",
          createdRecord: "recorded",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-multi-compact-plain-domain-nodigit",
          maxDomainLabels: "2",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-digit",
          domain: "example.com",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-digit",
          maxDomainLength: "0",
        },
        "completeCategory",
      ],
      [
        {
          completeCategory:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
          maxNameWords: "0",
        },
        "completeCategory",
      ],
      [
        {
          excludeCompleteCategory:
            "editor-active-recorded-single-spaced-plain-domain-nodigit",
          fullCategory: "editor-active-recorded-single-spaced-plain",
          domain: "example.com",
        },
        "completeCategory",
      ],
      [
        { createdMillisecond: "123", excludeCreatedMillisecond: "123" },
        "createdMillisecond",
      ],
      [
        { createdRecord: "missing", createdMillisecond: "123" },
        "createdMillisecond",
      ],
      [
        { expiresMillisecond: "456", excludeExpiresMillisecond: "456" },
        "expiresMillisecond",
      ],
      [{ tldLength: "3", excludeTldLength: "3" }, "tldLength"],
      [{ tldLength: "6", domain: "example.com" }, "tldLength"],
      [{ excludeTldLength: "3", domain: "example.com" }, "tldLength"],
      [{ tldLength: "6", maxDomainLength: "5" }, "tldLength"],
      [{ tldLength: "0", minDomainLabels: "1" }, "tldLength"],
      [{ tldLength: "3", maxDomainLabels: "0" }, "tldLength"],
      [{ minLocalSegments: "3", maxLocalSegments: "1" }, "localSegments"],
      [{ minLocalSegments: "3", maxLocalLength: "4" }, "localSegments"],
      [{ maxLocalSegments: "0", minLocalLength: "1" }, "localSegments"],
      [
        { minNameLongestWordLength: "6", maxNameLongestWordLength: "2" },
        "nameLongestWord",
      ],
      [
        { minNameLongestWordLength: "6", maxNameLength: "5" },
        "nameLongestWord",
      ],
      [
        { minNameLongestWordLength: "1", maxNameWords: "0" },
        "nameLongestWord",
      ],
      [
        {
          maxNameLongestWordLength: "2",
          maxNameWords: "2",
          minNameLength: "6",
        },
        "nameLongestWord",
      ],
    ])
      assert.equal(
        invitationListFilterError({
          ...emptyInvitationListFilters,
          ...filters,
        }),
        error,
        JSON.stringify(filters),
      );
  });

  it("画面に検索部品と英語文言があり、OpenAPI の配置が正しい", () => {
    for (const label of [
      "招待の完全区分で絞り込み",
      "完全区分すべて",
      "招待の除外完全区分で絞り込み",
      "除外完全区分なし",
      "招待の発行ミリ秒で絞り込み",
      "発行ミリ秒すべて",
      "招待の除外発行ミリ秒で絞り込み",
      "除外発行ミリ秒なし",
      "招待の期限ミリ秒で絞り込み",
      "期限ミリ秒すべて",
      "招待の除外期限ミリ秒で絞り込み",
      "除外期限ミリ秒なし",
      "招待のトップレベルドメインの文字数で絞り込み",
      "トップレベルドメインの文字数すべて",
      "招待の除外トップレベルドメインの文字数で絞り込み",
      "除外トップレベルドメインの文字数なし",
      "招待の@より前の区分数の最小値",
      "招待の@より前の区分数の最大値",
      "招待の名前の最長単語の最小文字数",
      "招待の名前の最長単語の最大文字数",
      "完全区分順",
      "完全区分逆順",
      "発行ミリ秒の早い順",
      "発行ミリ秒の遅い順",
      "期限ミリ秒の早い順",
      "期限ミリ秒の遅い順",
      "トップレベルドメインの短い順",
      "トップレベルドメインの長い順",
      "@より前の区分数の少ない順",
      "@より前の区分数の多い順",
      "名前の最長単語の短い順",
      "名前の最長単語の長い順",
      "完全区分と全区分・拡張区分・詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白・@より前のドット・ドメインの数字の条件が矛盾しています。",
      "発行ミリ秒と除外発行ミリ秒・発行日時の記録の条件を確認してください。",
      "期限ミリ秒と除外期限ミリ秒は違うものにしてください。",
      "トップレベルドメインの文字数とドメイン・ドメイン文字数・ラベル数の条件を確認してください。",
      "@より前の区分数の範囲と@より前の文字数の条件を確認してください。",
      "名前の最長単語の文字数の範囲と名前文字数・名前の単語数の条件を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationCompleteCategoryCounts"));
    assert.ok(app.includes("invitationCreatedMillisecondCounts"));
    assert.ok(app.includes("invitationExpiresMillisecondCounts"));
    assert.ok(app.includes("invitationTldLengthCounts"));
    // 📄 招待用パラメータは招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(
      invitationSection.includes(
        '"editor-active-recorded-single-spaced-dotted-domain-nodigit"',
      ),
    );
    assert.ok(invitationSection.includes("completeCategories:"));
    assert.ok(invitationSection.includes('"createdMillisecond"'));
    assert.ok(invitationSection.includes('"expiresMillisecond"'));
    assert.ok(invitationSection.includes('"tldLength"'));
    assert.ok(invitationSection.includes("createdMilliseconds:"));
    assert.ok(invitationSection.includes("expiresMilliseconds:"));
    assert.ok(invitationSection.includes("tldLengths:"));
    assert.ok(!invitationSection.includes('"active-admin-limited-used"'));
  });

  it("招待一覧 API が完全区分・発行／期限ミリ秒・TLD・区分数・最長単語・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search9-owner@example.com",
        password: "invitation-search9-owner-password",
        name: "Invite Search9 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "a.b@example.com", name: "Al Bo", role: "editor" },
      { email: "beta@sample2.org", name: "Beta", role: "viewer" },
      {
        email: "gamma.x@long-domain9.example.com",
        name: "Gamma",
        role: "editor",
      },
      { email: "delta@sample.museum", name: "Delta Ray", role: "viewer" },
    ]) {
      const created = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body.invitation);
    }
    // 🕒 発行／期限ミリ秒・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "a.b@example.com") {
        invitation.createdAt = "2026-12-01T03:05:07.123Z";
        invitation.expiresAt = "2027-01-15T10:15:17.456Z";
      }
      if (invitation.email === "beta@sample2.org") {
        invitation.createdAt = "2026-12-01T03:25:27.789Z";
        invitation.expiresAt = "2026-12-08T10:45:47.012Z";
      }
      if (invitation.email === "gamma.x@long-domain9.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T22:35:37.345Z";
      }
      if (invitation.email === "delta@sample.museum") {
        invitation.createdAt = "2026-01-01T18:55:57.234Z";
        invitation.expiresAt = "2026-01-08T22:05:07.678Z";
      }
    }
    writeFileSync(authFile, JSON.stringify(stored));

    const names = (body) =>
      body.invitations.map((invitation) => invitation.name);
    const get = async (query) => {
      const result = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(result.status, 200, query);
      return result.body;
    };
    const all = await get("");
    assert.equal(all.totalAll, 4);
    assert.equal(all.completeCategories.length, 128);
    assert.deepEqual(
      all.completeCategories.filter((entry) => entry.count > 0),
      [
        {
          category:
            "editor-active-recorded-single-spaced-dotted-domain-nodigit",
          count: 1,
        },
        {
          category: "editor-active-missing-multi-compact-dotted-domain-digit",
          count: 1,
        },
        {
          category:
            "viewer-expired-recorded-single-spaced-plain-domain-nodigit",
          count: 1,
        },
        {
          category: "viewer-expired-recorded-single-compact-plain-domain-digit",
          count: 1,
        },
      ],
    );
    assert.deepEqual(all.createdMilliseconds, [
      { millisecond: 123, count: 1 },
      { millisecond: 234, count: 1 },
      { millisecond: 789, count: 1 },
    ]);
    assert.deepEqual(all.expiresMilliseconds, [
      { millisecond: 12, count: 1 },
      { millisecond: 345, count: 1 },
      { millisecond: 456, count: 1 },
      { millisecond: 678, count: 1 },
    ]);
    assert.deepEqual(all.tldLengths, [
      { tldLength: 3, count: 3 },
      { tldLength: 6, count: 1 },
    ]);
    // 🔐 秘密値（招待トークン・ダイジェスト）は一覧にも集計にも含めない。
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all).includes(invitation.token));
    assert.ok(!JSON.stringify(all).includes("tokenHash"));

    assert.deepEqual(
      names(
        await get(
          "completeCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit",
        ),
      ),
      ["Al Bo"],
    );
    assert.deepEqual(
      names(
        await get(
          "completeCategory=editor-active-missing-multi-compact-dotted-domain-digit",
        ),
      ),
      ["Gamma"],
    );
    assert.equal(
      (
        await get(
          "excludeCompleteCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit",
        )
      ).total,
      3,
    );
    assert.deepEqual(names(await get("createdMillisecond=123")), ["Al Bo"]);
    assert.deepEqual(
      names(await get("excludeCreatedMillisecond=123")).sort(),
      ["Beta", "Delta Ray", "Gamma"],
    );
    assert.deepEqual(names(await get("expiresMillisecond=345")), ["Gamma"]);
    assert.deepEqual(
      names(await get("excludeExpiresMillisecond=345")).sort(),
      ["Al Bo", "Beta", "Delta Ray"],
    );
    assert.deepEqual(names(await get("tldLength=6")), ["Delta Ray"]);
    assert.deepEqual(names(await get("excludeTldLength=3")), ["Delta Ray"]);
    assert.deepEqual(names(await get("minLocalSegments=2")).sort(), [
      "Al Bo",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("maxLocalSegments=1")).sort(), [
      "Beta",
      "Delta Ray",
    ]);
    assert.deepEqual(
      names(await get("minNameLongestWordLength=5")).sort(),
      ["Delta Ray", "Gamma"],
    );
    assert.deepEqual(names(await get("maxNameLongestWordLength=2")), [
      "Al Bo",
    ]);

    assert.deepEqual(names(await get("sort=complete-category")), [
      "Al Bo",
      "Gamma",
      "Delta Ray",
      "Beta",
    ]);
    assert.deepEqual(names(await get("sort=complete-category-desc")), [
      "Beta",
      "Delta Ray",
      "Gamma",
      "Al Bo",
    ]);
    // 🕒 発行ミリ秒順では記録なしが向きによらず後ろになる。
    assert.deepEqual(names(await get("sort=created-millisecond-asc")), [
      "Al Bo",
      "Delta Ray",
      "Beta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=created-millisecond-desc")), [
      "Beta",
      "Delta Ray",
      "Al Bo",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-millisecond-asc")), [
      "Beta",
      "Gamma",
      "Al Bo",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=expires-millisecond-desc")), [
      "Delta Ray",
      "Al Bo",
      "Gamma",
      "Beta",
    ]);
    assert.deepEqual(names(await get("sort=tld-length-asc")), [
      "Al Bo",
      "Beta",
      "Gamma",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=tld-length-desc")), [
      "Delta Ray",
      "Al Bo",
      "Beta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=local-segments-asc")), [
      "Beta",
      "Delta Ray",
      "Al Bo",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=local-segments-desc")), [
      "Al Bo",
      "Gamma",
      "Beta",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=name-longest-word-asc")), [
      "Al Bo",
      "Beta",
      "Delta Ray",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=name-longest-word-desc")), [
      "Delta Ray",
      "Gamma",
      "Beta",
      "Al Bo",
    ]);

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit&excludeCompleteCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit",
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit&fullCategory=editor-active-recorded-single-spaced-plain",
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit&role=viewer",
      "completeCategory=editor-active-missing-single-spaced-dotted-domain-nodigit&hasCreated=true",
      "completeCategory=editor-active-recorded-multi-compact-plain-domain-nodigit&maxDomainLabels=2",
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-digit&domain=example.com",
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-digit&maxDomainLength=0",
      "completeCategory=editor-active-recorded-single-spaced-dotted-domain-nodigit&maxNameWords=0",
      "excludeCompleteCategory=editor-active-recorded-single-spaced-plain-domain-nodigit&fullCategory=editor-active-recorded-single-spaced-plain&domain=example.com",
      "createdMillisecond=123&excludeCreatedMillisecond=123",
      "hasCreated=false&createdMillisecond=123",
      "expiresMillisecond=456&excludeExpiresMillisecond=456",
      "tldLength=3&excludeTldLength=3",
      "tldLength=6&domain=example.com",
      "excludeTldLength=3&domain=example.com",
      "tldLength=6&maxDomainLength=5",
      "tldLength=0&minDomainLabels=1",
      "tldLength=3&maxDomainLabels=0",
      "minLocalSegments=3&maxLocalSegments=1",
      "minLocalSegments=3&maxLocalLength=4",
      "maxLocalSegments=0&minLocalLength=1",
      "minNameLongestWordLength=6&maxNameLongestWordLength=2",
      "minNameLongestWordLength=6&maxNameLength=5",
      "minNameLongestWordLength=1&maxNameWords=0",
      "maxNameLongestWordLength=2&maxNameWords=2&minNameLength=6",
      "completeCategory=editor-active-recorded-single-spaced-dotted",
      "createdMillisecond=1000",
      "expiresMillisecond=-1",
      "tldLength=-1",
      "minLocalSegments=-1",
      "minNameLongestWordLength=-1",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
