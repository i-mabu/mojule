// ✉️ 招待一覧の検索拡充7のテスト
// 条件変換・画面接続と、API の拡張区分・発行／期限分・文字数差・集計を固定する。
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
const PORT = 3334;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search7-"));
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

describe("invitation list search 7", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      extendedCategory: "editor-active-recorded-single-compact",
      excludeExtendedCategory: "viewer-expired-missing-multi-spaced",
      createdMinute: "5",
      excludeCreatedMinute: "25",
      expiresMinute: "15",
      excludeExpiresMinute: "45",
      minLengthSpread: "3",
      maxLengthSpread: "9",
      sort: "extended-category",
    });
    for (const [name, value] of [
      ["extendedCategory", "editor-active-recorded-single-compact"],
      ["excludeExtendedCategory", "viewer-expired-missing-multi-spaced"],
      ["createdMinute", "5"],
      ["excludeCreatedMinute", "25"],
      ["expiresMinute", "15"],
      ["excludeExpiresMinute", "45"],
      ["minLengthSpread", "3"],
      ["maxLengthSpread", "9"],
      ["sort", "extended-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        extendedCategory: "editor-active-recorded-single-compact",
        createdMinute: "5",
        expiresMinute: "15",
        minLengthSpread: "3",
      }),
      4,
    );
    for (const [filters, error] of [
      [
        {
          extendedCategory: "editor-active-recorded-single-compact",
          excludeExtendedCategory: "editor-active-recorded-single-compact",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "editor-active-recorded-single-compact", role: "viewer" },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "editor-active-missing-single-compact",
          createdRecord: "recorded",
        },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "editor-active-recorded-single-compact",
          detailCategory: "viewer-active-recorded-single",
        },
        "extendedCategory",
      ],
      [
        { extendedCategory: "editor-active-recorded-multi-compact", maxDomainLabels: "2" },
        "extendedCategory",
      ],
      [
        { extendedCategory: "editor-active-recorded-multi-compact", domain: "example.com" },
        "extendedCategory",
      ],
      [
        {
          extendedCategory: "editor-active-recorded-single-spaced",
          maxNameLength: "1",
        },
        "extendedCategory",
      ],
      [
        {
          excludeExtendedCategory: "editor-active-recorded-single-compact",
          detailCategory: "editor-active-recorded-single",
          maxNameLength: "1",
        },
        "extendedCategory",
      ],
      [{ createdMinute: "5", excludeCreatedMinute: "5" }, "createdMinute"],
      [{ createdRecord: "missing", createdMinute: "5" }, "createdMinute"],
      [{ expiresMinute: "15", excludeExpiresMinute: "15" }, "expiresMinute"],
      [{ minLengthSpread: "9", maxLengthSpread: "3" }, "lengthSpread"],
      [{ minLengthSpread: "9", maxLongestLength: "5" }, "lengthSpread"],
      [
        { minLengthSpread: "9", maxLongestLength: "10", minShortestLength: "5" },
        "lengthSpread",
      ],
      [
        {
          minLengthSpread: "9",
          maxNameLength: "5",
          maxLocalLength: "5",
          maxDomainLength: "5",
        },
        "lengthSpread",
      ],
      [
        { maxLengthSpread: "3", minLongestLength: "10", maxShortestLength: "5" },
        "lengthSpread",
      ],
      [
        {
          maxLengthSpread: "3",
          minNameLength: "10",
          maxLocalLength: "5",
          maxDomainLength: "5",
        },
        "lengthSpread",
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
      "招待の拡張区分で絞り込み",
      "拡張区分すべて",
      "editor・有効・記録あり・ラベル3つ以上・名前の空白あり",
      "viewer・期限切れ・記録なし・ラベル2つ以下・名前の空白なし",
      "招待の除外拡張区分で絞り込み",
      "除外拡張区分なし",
      "招待の発行分で絞り込み",
      "発行分すべて",
      "招待の除外発行分で絞り込み",
      "除外発行分なし",
      "招待の期限分で絞り込み",
      "期限分すべて",
      "招待の除外期限分で絞り込み",
      "除外期限分なし",
      "招待の文字数差の最小値",
      "招待の文字数差の最大値",
      "拡張区分順",
      "拡張区分逆順",
      "発行分の早い順",
      "発行分の遅い順",
      "期限分の早い順",
      "期限分の遅い順",
      "文字数差の小さい順",
      "文字数差の大きい順",
      "拡張区分と詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白の条件が矛盾しています。",
      "発行分と除外発行分・発行日時の記録の条件を確認してください。",
      "期限分と除外期限分は違うものにしてください。",
      "文字数差の範囲と個別の文字数範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationExtendedCategoryCounts"));
    assert.ok(app.includes("invitationCreatedMinuteCounts"));
    assert.ok(app.includes("invitationExpiresMinuteCounts"));
    // 📄 招待用パラメータは招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(invitationSection.includes('"editor-active-recorded-multi-spaced"'));
    assert.ok(invitationSection.includes("extendedCategories:"));
    assert.ok(invitationSection.includes('"createdMinute"'));
    assert.ok(invitationSection.includes('"expiresMinute"'));
    assert.ok(!invitationSection.includes('"active-admin-limited-used"'));
  });

  it("招待一覧 API が拡張区分・発行／期限分・文字数差・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search7-owner@example.com",
        password: "invitation-search7-owner-password",
        name: "Invite Search7 Owner",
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
    // 🕒 発行／期限分・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "al@example.com") {
        invitation.createdAt = "2026-12-01T03:05:00.000Z";
        invitation.expiresAt = "2027-01-15T10:15:00.000Z";
      }
      if (invitation.email === "beta@sample.org") {
        invitation.createdAt = "2026-12-01T03:25:00.000Z";
        invitation.expiresAt = "2026-12-08T10:45:00.000Z";
      }
      if (invitation.email === "gamma@long-domain.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T22:35:00.000Z";
      }
      if (invitation.email === "delta@sample.org") {
        invitation.createdAt = "2026-01-01T18:55:00.000Z";
        invitation.expiresAt = "2026-01-08T22:05:00.000Z";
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
    assert.equal(all.extendedCategories.length, 32);
    assert.deepEqual(
      all.extendedCategories.filter((entry) => entry.count > 0),
      [
        { category: "editor-active-recorded-single-compact", count: 1 },
        { category: "editor-active-missing-multi-compact", count: 1 },
        { category: "viewer-expired-recorded-single-spaced", count: 1 },
        { category: "viewer-expired-recorded-single-compact", count: 1 },
      ],
    );
    assert.deepEqual(all.createdMinutes, [
      { minute: 5, count: 1 },
      { minute: 25, count: 1 },
      { minute: 55, count: 1 },
    ]);
    assert.deepEqual(all.expiresMinutes, [
      { minute: 5, count: 1 },
      { minute: 15, count: 1 },
      { minute: 35, count: 1 },
      { minute: 45, count: 1 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all).includes(invitation.token));
    assert.ok(!JSON.stringify(all).includes("tokenHash"));

    assert.deepEqual(
      names(await get("extendedCategory=viewer-expired-recorded-single-spaced")),
      ["Beta Viewer"],
    );
    assert.deepEqual(
      names(await get("extendedCategory=editor-active-missing-multi-compact")),
      ["Gamma"],
    );
    assert.equal(
      (await get("excludeExtendedCategory=editor-active-recorded-single-compact")).total,
      3,
    );
    assert.deepEqual(names(await get("createdMinute=5")), ["Al"]);
    assert.deepEqual(names(await get("excludeCreatedMinute=5")).sort(), [
      "Beta Viewer",
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("expiresMinute=35")), ["Gamma"]);
    assert.deepEqual(names(await get("excludeExpiresMinute=35")).sort(), [
      "Al",
      "Beta Viewer",
      "Delta",
    ]);
    // 🔤 文字数差（最長−最短）: Delta 5 / Beta 7 / Al 9 / Gamma 18。
    assert.deepEqual(
      names(await get("minLengthSpread=7&maxLengthSpread=9")).sort(),
      ["Al", "Beta Viewer"],
    );
    assert.deepEqual(names(await get("maxLengthSpread=5")), ["Delta"]);
    assert.deepEqual(names(await get("minLengthSpread=18")), ["Gamma"]);

    assert.deepEqual(names(await get("sort=extended-category")), [
      "Al",
      "Gamma",
      "Beta Viewer",
      "Delta",
    ]);
    assert.equal(names(await get("sort=extended-category-desc")).at(-1), "Al");
    // 🕒 発行分順では記録なしが向きによらず後ろになる。
    assert.deepEqual(names(await get("sort=created-minute-asc")), [
      "Al",
      "Beta Viewer",
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=created-minute-desc")), [
      "Delta",
      "Beta Viewer",
      "Al",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-minute-asc")), [
      "Delta",
      "Al",
      "Gamma",
      "Beta Viewer",
    ]);
    assert.deepEqual(names(await get("sort=expires-minute-desc")), [
      "Beta Viewer",
      "Gamma",
      "Al",
      "Delta",
    ]);
    assert.deepEqual(names(await get("sort=length-spread-asc")), [
      "Delta",
      "Beta Viewer",
      "Al",
      "Gamma",
    ]);
    assert.equal(names(await get("sort=length-spread-desc"))[0], "Gamma");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "extendedCategory=editor-active-recorded-single-compact&excludeExtendedCategory=editor-active-recorded-single-compact",
      "extendedCategory=editor-active-recorded-single-compact&role=viewer",
      "extendedCategory=editor-active-missing-single-compact&hasCreated=true",
      "extendedCategory=editor-active-recorded-single-compact&detailCategory=viewer-active-recorded-single",
      "extendedCategory=editor-active-recorded-multi-compact&maxDomainLabels=2",
      "extendedCategory=editor-active-recorded-multi-compact&domain=example.com",
      "extendedCategory=editor-active-recorded-single-spaced&maxNameLength=1",
      "excludeExtendedCategory=editor-active-recorded-single-compact&detailCategory=editor-active-recorded-single&maxNameLength=1",
      "createdMinute=5&excludeCreatedMinute=5",
      "hasCreated=false&createdMinute=5",
      "expiresMinute=15&excludeExpiresMinute=15",
      "minLengthSpread=9&maxLengthSpread=3",
      "minLengthSpread=9&maxLongestLength=5",
      "minLengthSpread=9&maxLongestLength=10&minShortestLength=5",
      "minLengthSpread=9&maxNameLength=5&maxLocalLength=5&maxDomainLength=5",
      "maxLengthSpread=3&minLongestLength=10&maxShortestLength=5",
      "maxLengthSpread=3&minNameLength=10&maxLocalLength=5&maxDomainLength=5",
      "extendedCategory=editor-active-recorded-single",
      "createdMinute=60",
      "expiresMinute=-1",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
