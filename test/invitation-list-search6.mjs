// ✉️ 招待一覧の検索拡充6のテスト
// 条件変換・画面接続と、API の詳細区分・発行／期限時・文字数・集計を固定する。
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
const PORT = 3323;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search6-"));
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

describe("invitation list search 6", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      detailCategory: "editor-active-recorded-single",
      excludeDetailCategory: "viewer-expired-missing-multi",
      createdHour: "3",
      excludeCreatedHour: "18",
      expiresHour: "10",
      excludeExpiresHour: "22",
      minCombinedLength: "10",
      maxCombinedLength: "40",
      minShortestLength: "2",
      maxShortestLength: "5",
      sort: "detail-category",
    });
    for (const [name, value] of [
      ["detailCategory", "editor-active-recorded-single"],
      ["excludeDetailCategory", "viewer-expired-missing-multi"],
      ["createdHour", "3"],
      ["excludeCreatedHour", "18"],
      ["expiresHour", "10"],
      ["excludeExpiresHour", "22"],
      ["minCombinedLength", "10"],
      ["maxCombinedLength", "40"],
      ["minShortestLength", "2"],
      ["maxShortestLength", "5"],
      ["sort", "detail-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        detailCategory: "editor-active-recorded-single",
        createdHour: "3",
        expiresHour: "10",
        minCombinedLength: "10",
        minShortestLength: "2",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          detailCategory: "editor-active-recorded-single",
          excludeDetailCategory: "editor-active-recorded-single",
        },
        "detailCategory",
      ],
      [
        { detailCategory: "editor-active-recorded-single", role: "viewer" },
        "detailCategory",
      ],
      [
        {
          detailCategory: "editor-active-missing-single",
          createdRecord: "recorded",
        },
        "detailCategory",
      ],
      [
        {
          detailCategory: "editor-active-recorded-single",
          stateCategory: "viewer-active-recorded",
        },
        "detailCategory",
      ],
      [
        { detailCategory: "editor-active-recorded-multi", maxDomainLabels: "2" },
        "detailCategory",
      ],
      [
        { detailCategory: "editor-active-recorded-multi", domain: "example.com" },
        "detailCategory",
      ],
      [
        {
          excludeDetailCategory: "editor-active-recorded-single",
          role: "editor",
          status: "active",
          createdRecord: "recorded",
          maxDomainLabels: "2",
        },
        "detailCategory",
      ],
      [{ createdHour: "3", excludeCreatedHour: "3" }, "createdHour"],
      [{ createdRecord: "missing", createdHour: "3" }, "createdHour"],
      [{ expiresHour: "10", excludeExpiresHour: "10" }, "expiresHour"],
      [{ minCombinedLength: "40", maxCombinedLength: "10" }, "combinedLength"],
      [
        {
          minNameLength: "10",
          minLocalLength: "10",
          minDomainLength: "10",
          maxCombinedLength: "25",
        },
        "combinedLength",
      ],
      [
        { minCombinedLength: "30", maxTotalLength: "20" },
        "combinedLength",
      ],
      [{ minShortestLength: "5", maxShortestLength: "2" }, "shortestLength"],
      [{ minShortestLength: "5", maxNameLength: "2" }, "shortestLength"],
      [{ minShortestLength: "5", maxLongestLength: "2" }, "shortestLength"],
      [
        { minShortestLength: "5", maxCombinedLength: "10" },
        "shortestLength",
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
      "招待の詳細区分で絞り込み",
      "詳細区分すべて",
      "editor・有効・記録あり・ラベル3つ以上",
      "viewer・期限切れ・記録なし・ラベル2つ以下",
      "招待の除外詳細区分で絞り込み",
      "除外詳細区分なし",
      "招待の発行時で絞り込み",
      "発行時すべて",
      "招待の除外発行時で絞り込み",
      "除外発行時なし",
      "招待の期限時で絞り込み",
      "期限時すべて",
      "招待の除外期限時で絞り込み",
      "除外期限時なし",
      "招待の名前と@より前とドメインの合計最小文字数",
      "招待の名前と@より前とドメインの合計最大文字数",
      "招待の最短項目の最小文字数",
      "招待の最短項目の最大文字数",
      "詳細区分順",
      "詳細区分逆順",
      "発行時の早い順",
      "発行時の遅い順",
      "期限時の早い順",
      "期限時の遅い順",
      "合計（項目別）の短い順",
      "合計（項目別）の長い順",
      "最短項目の短い順",
      "最短項目の長い順",
      "詳細区分とロール・状態・発行日時の記録・ドメイン形状の条件が矛盾しています。",
      "発行時と除外発行時・発行日時の記録の条件を確認してください。",
      "期限時と除外期限時は違うものにしてください。",
      "名前と@より前とドメインの合計文字数の範囲と個別の文字数範囲を確認してください。",
      "最短項目の文字数の範囲と個別の文字数範囲を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationDetailCategoryCounts"));
    assert.ok(app.includes("invitationCreatedHourCounts"));
    assert.ok(app.includes("invitationExpiresHourCounts"));
    // 📄 招待用パラメータは招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(invitationSection.includes('"editor-active-recorded-multi"'));
    assert.ok(invitationSection.includes("detailCategories:"));
    assert.ok(invitationSection.includes('"createdHour"'));
    assert.ok(invitationSection.includes('"expiresHour"'));
    assert.ok(!invitationSection.includes('"active-admin-limited"'));
  });

  it("招待一覧 API が詳細区分・発行／期限時・文字数・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search6-owner@example.com",
        password: "invitation-search6-password",
        name: "Invite Search6 Owner",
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
    // 🕒 発行／期限時・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "al@example.com") {
        invitation.createdAt = "2026-12-01T03:00:00.000Z";
        invitation.expiresAt = "2027-01-15T10:00:00.000Z";
      }
      if (invitation.email === "beta@sample.org") {
        invitation.createdAt = "2026-12-01T03:00:00.000Z";
        invitation.expiresAt = "2026-12-08T10:00:00.000Z";
      }
      if (invitation.email === "gamma@long-domain.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T22:00:00.000Z";
      }
      if (invitation.email === "delta@sample.org") {
        invitation.createdAt = "2026-01-01T18:00:00.000Z";
        invitation.expiresAt = "2026-01-08T22:00:00.000Z";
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
    assert.equal(all.detailCategories.length, 16);
    assert.deepEqual(
      all.detailCategories.filter((entry) => entry.count > 0),
      [
        { category: "editor-active-recorded-single", count: 1 },
        { category: "editor-active-missing-multi", count: 1 },
        { category: "viewer-expired-recorded-single", count: 2 },
      ],
    );
    assert.deepEqual(all.createdHours, [
      { hour: 3, count: 2 },
      { hour: 18, count: 1 },
    ]);
    assert.deepEqual(all.expiresHours, [
      { hour: 10, count: 2 },
      { hour: 22, count: 2 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all).includes(invitation.token));
    assert.ok(!JSON.stringify(all).includes("tokenHash"));

    assert.deepEqual(
      names(await get("detailCategory=viewer-expired-recorded-single")).sort(),
      ["Beta Viewer", "Delta"],
    );
    assert.deepEqual(
      names(await get("detailCategory=editor-active-missing-multi")),
      ["Gamma"],
    );
    assert.equal(
      (await get("excludeDetailCategory=editor-active-recorded-single")).total,
      3,
    );
    assert.deepEqual(names(await get("createdHour=3")).sort(), [
      "Al",
      "Beta Viewer",
    ]);
    assert.deepEqual(names(await get("excludeCreatedHour=3")).sort(), [
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("expiresHour=22")).sort(), [
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("excludeExpiresHour=22")).sort(), [
      "Al",
      "Beta Viewer",
    ]);
    // 🔤 合計（名前・@より前・ドメイン）: Al 15 / Delta 20 / Beta 25 / Gamma 33。
    assert.deepEqual(
      names(await get("minCombinedLength=20&maxCombinedLength=25")).sort(),
      ["Beta Viewer", "Delta"],
    );
    // 🔤 最短項目: Al 2 / Beta 4 / Gamma・Delta 5。
    assert.deepEqual(names(await get("maxShortestLength=2")), ["Al"]);
    assert.deepEqual(names(await get("minShortestLength=5")).sort(), [
      "Delta",
      "Gamma",
    ]);

    assert.deepEqual(names(await get("sort=detail-category")), [
      "Al",
      "Gamma",
      "Delta",
      "Beta Viewer",
    ]);
    assert.equal(names(await get("sort=detail-category-desc")).at(-1), "Al");
    // 🕒 発行時順では記録なしが向きによらず後ろになる。
    assert.deepEqual(names(await get("sort=created-hour-asc")), [
      "Al",
      "Beta Viewer",
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=created-hour-desc")), [
      "Delta",
      "Al",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-hour-asc")), [
      "Beta Viewer",
      "Al",
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-hour-desc")), [
      "Delta",
      "Gamma",
      "Beta Viewer",
      "Al",
    ]);
    assert.deepEqual(names(await get("sort=combined-length-asc")), [
      "Al",
      "Delta",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=shortest-length-asc")), [
      "Al",
      "Beta Viewer",
      "Delta",
      "Gamma",
    ]);
    assert.equal(names(await get("sort=shortest-length-desc"))[0], "Delta");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "detailCategory=editor-active-recorded-single&excludeDetailCategory=editor-active-recorded-single",
      "detailCategory=editor-active-recorded-single&role=viewer",
      "detailCategory=editor-active-missing-single&hasCreated=true",
      "detailCategory=editor-active-recorded-single&stateCategory=viewer-active-recorded",
      "detailCategory=editor-active-recorded-multi&maxDomainLabels=2",
      "detailCategory=editor-active-recorded-multi&domain=example.com",
      "excludeDetailCategory=editor-active-recorded-single&role=editor&status=active&hasCreated=true&maxDomainLabels=2",
      "createdHour=3&excludeCreatedHour=3",
      "hasCreated=false&createdHour=3",
      "expiresHour=10&excludeExpiresHour=10",
      "minCombinedLength=40&maxCombinedLength=10",
      "minNameLength=10&minLocalLength=10&minDomainLength=10&maxCombinedLength=25",
      "minCombinedLength=30&maxTotalLength=20",
      "minShortestLength=5&maxShortestLength=2",
      "minShortestLength=5&maxNameLength=2",
      "minShortestLength=5&maxLongestLength=2",
      "minShortestLength=5&maxCombinedLength=10",
      "detailCategory=editor-active-recorded-limited",
      "createdHour=24",
      "expiresHour=-1",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
