// ✉️ 招待一覧の検索拡充8のテスト
// 条件変換・画面接続と、API の全区分・発行／期限秒・中央値項目・名前の単語数・集計を固定する。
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
const PORT = 3343;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search8-"));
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


describe("invitation list search 8", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      fullCategory: "editor-active-recorded-single-spaced-dotted",
      excludeFullCategory: "viewer-expired-recorded-single-compact-plain",
      createdSecond: "7",
      excludeCreatedSecond: "27",
      expiresSecond: "17",
      excludeExpiresSecond: "47",
      minMedianLength: "5",
      maxMedianLength: "7",
      minNameWords: "1",
      maxNameWords: "2",
      sort: "full-category",
    });
    for (const [name, value] of [
      ["fullCategory", "editor-active-recorded-single-spaced-dotted"],
      ["excludeFullCategory", "viewer-expired-recorded-single-compact-plain"],
      ["createdSecond", "7"],
      ["excludeCreatedSecond", "27"],
      ["expiresSecond", "17"],
      ["excludeExpiresSecond", "47"],
      ["minMedianLength", "5"],
      ["maxMedianLength", "7"],
      ["minNameWords", "1"],
      ["maxNameWords", "2"],
      ["sort", "full-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        fullCategory: "editor-active-recorded-single-spaced-dotted",
        createdSecond: "7",
        expiresSecond: "17",
        minMedianLength: "5",
        minNameWords: "1",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          excludeFullCategory: "editor-active-recorded-single-spaced-dotted",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "editor-active-recorded-single-spaced-dotted", role: "viewer" },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-missing-single-spaced-dotted",
          createdRecord: "recorded",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          detailCategory: "viewer-active-recorded-single",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          extendedCategory: "editor-active-recorded-single-compact",
        },
        "fullCategory",
      ],
      [
        { fullCategory: "editor-active-recorded-multi-compact-plain", maxDomainLabels: "2" },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          maxNameLength: "1",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          maxNameWords: "0",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-compact-dotted",
          minNameWords: "2",
        },
        "fullCategory",
      ],
      [
        {
          fullCategory: "editor-active-recorded-single-spaced-dotted",
          maxLocalLength: "2",
        },
        "fullCategory",
      ],
      [
        {
          excludeFullCategory: "editor-active-recorded-single-spaced-plain",
          extendedCategory: "editor-active-recorded-single-spaced",
          maxLocalLength: "2",
        },
        "fullCategory",
      ],
      [{ createdSecond: "7", excludeCreatedSecond: "7" }, "createdSecond"],
      [{ createdRecord: "missing", createdSecond: "7" }, "createdSecond"],
      [{ expiresSecond: "17", excludeExpiresSecond: "17" }, "expiresSecond"],
      [{ minMedianLength: "9", maxMedianLength: "3" }, "medianLength"],
      [{ minMedianLength: "9", maxLongestLength: "5" }, "medianLength"],
      [{ maxMedianLength: "3", minShortestLength: "5" }, "medianLength"],
      [
        {
          minMedianLength: "9",
          maxNameLength: "5",
          maxLocalLength: "5",
          maxDomainLength: "5",
        },
        "medianLength",
      ],
      [
        {
          maxMedianLength: "3",
          minNameLength: "5",
          minLocalLength: "5",
          minDomainLength: "5",
        },
        "medianLength",
      ],
      [{ minMedianLength: "6", maxCombinedLength: "10" }, "medianLength"],
      [{ minMedianLength: "9", maxTotalLength: "5" }, "medianLength"],
      [
        { minMedianLength: "9", maxShortestLength: "5", maxLengthSpread: "3" },
        "medianLength",
      ],
      [
        { maxMedianLength: "3", minLongestLength: "10", maxLengthSpread: "3" },
        "medianLength",
      ],
      [{ minNameWords: "3", maxNameWords: "1" }, "nameWords"],
      [{ minNameWords: "2", maxNameLength: "2" }, "nameWords"],
      [
        {
          minNameWords: "2",
          extendedCategory: "editor-active-recorded-single-compact",
        },
        "nameWords",
      ],
      [
        {
          maxNameWords: "0",
          extendedCategory: "editor-active-recorded-single-spaced",
        },
        "nameWords",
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
      "招待の全区分で絞り込み",
      "全区分すべて",
      "招待の除外全区分で絞り込み",
      "除外全区分なし",
      "招待の発行秒で絞り込み",
      "発行秒すべて",
      "招待の除外発行秒で絞り込み",
      "除外発行秒なし",
      "招待の期限秒で絞り込み",
      "期限秒すべて",
      "招待の除外期限秒で絞り込み",
      "除外期限秒なし",
      "招待の中央値項目の最小文字数",
      "招待の中央値項目の最大文字数",
      "招待の名前の単語数の最小値",
      "招待の名前の単語数の最大値",
      "全区分順",
      "全区分逆順",
      "発行秒の早い順",
      "発行秒の遅い順",
      "期限秒の早い順",
      "期限秒の遅い順",
      "中央値項目の短い順",
      "中央値項目の長い順",
      "名前の単語数の少ない順",
      "名前の単語数の多い順",
      "全区分と拡張区分・詳細区分・ロール・状態・発行日時の記録・ドメイン形状・名前の空白・@より前のドットの条件が矛盾しています。",
      "発行秒と除外発行秒・発行日時の記録の条件を確認してください。",
      "期限秒と除外期限秒は違うものにしてください。",
      "中央値項目の文字数の範囲と個別の文字数範囲を確認してください。",
      "名前の単語数の範囲と名前文字数・名前の空白の条件を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationFullCategoryCounts"));
    assert.ok(app.includes("invitationCreatedSecondCounts"));
    assert.ok(app.includes("invitationExpiresSecondCounts"));
    // 📄 招待用パラメータは招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(
      invitationSection.includes(
        '"editor-active-recorded-single-spaced-dotted"',
      ),
    );
    assert.ok(invitationSection.includes("fullCategories:"));
    assert.ok(invitationSection.includes('"createdSecond"'));
    assert.ok(invitationSection.includes('"expiresSecond"'));
    assert.ok(invitationSection.includes("createdSeconds:"));
    assert.ok(invitationSection.includes("expiresSeconds:"));
    assert.ok(!invitationSection.includes('"active-admin-limited-used"'));
  });

  it("招待一覧 API が全区分・発行／期限秒・中央値項目・名前の単語数・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search8-owner@example.com",
        password: "invitation-search7-owner-password",
        name: "Invite Search8 Owner",
      }),
    });
    assert.equal(owner.status, 201);
    const cookie = sessionCookie(owner);
    const issued = [];
    for (const input of [
      { email: "a.b@example.com", name: "Al Bo", role: "editor" },
      { email: "beta@sample.org", name: "Beta", role: "viewer" },
      { email: "gamma.x@long-domain.example.com", name: "Gamma", role: "editor" },
      { email: "delta@sample.org", name: "Delta Ray", role: "viewer" },
    ]) {
      const created = await api("/api/workspace/invitations", {
        method: "POST",
        headers: { cookie },
        body: JSON.stringify(input),
      });
      assert.equal(created.status, 201);
      issued.push(created.body.invitation);
    }
    // 🕒 発行／期限秒・記録なし・期限切れは保存形を直接調整して再現する。
    const authFile = path.join(dataDir, "auth.json");
    const stored = JSON.parse(readFileSync(authFile, "utf8"));
    for (const invitation of stored.invitations) {
      if (invitation.email === "a.b@example.com") {
        invitation.createdAt = "2026-12-01T03:05:07.000Z";
        invitation.expiresAt = "2027-01-15T10:15:17.000Z";
      }
      if (invitation.email === "beta@sample.org") {
        invitation.createdAt = "2026-12-01T03:25:27.000Z";
        invitation.expiresAt = "2026-12-08T10:45:47.000Z";
      }
      if (invitation.email === "gamma.x@long-domain.example.com") {
        delete invitation.createdAt;
        invitation.expiresAt = "2027-06-01T22:35:37.000Z";
      }
      if (invitation.email === "delta@sample.org") {
        invitation.createdAt = "2026-01-01T18:55:57.000Z";
        invitation.expiresAt = "2026-01-08T22:05:07.000Z";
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
    assert.equal(all.fullCategories.length, 64);
    assert.deepEqual(
      all.fullCategories.filter((entry) => entry.count > 0),
      [
        { category: "editor-active-recorded-single-spaced-dotted", count: 1 },
        { category: "editor-active-missing-multi-compact-dotted", count: 1 },
        { category: "viewer-expired-recorded-single-spaced-plain", count: 1 },
        { category: "viewer-expired-recorded-single-compact-plain", count: 1 },
      ],
    );
    assert.deepEqual(all.createdSeconds, [
      { second: 7, count: 1 },
      { second: 27, count: 1 },
      { second: 57, count: 1 },
    ]);
    assert.deepEqual(all.expiresSeconds, [
      { second: 7, count: 1 },
      { second: 17, count: 1 },
      { second: 37, count: 1 },
      { second: 47, count: 1 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all).includes(invitation.token));
    assert.ok(!JSON.stringify(all).includes("tokenHash"));

    assert.deepEqual(
      names(
        await get(
          "fullCategory=editor-active-recorded-single-spaced-dotted",
        ),
      ),
      ["Al Bo"],
    );
    assert.deepEqual(
      names(await get("fullCategory=editor-active-missing-multi-compact-dotted")),
      ["Gamma"],
    );
    assert.equal(
      (
        await get(
          "excludeFullCategory=editor-active-recorded-single-spaced-dotted",
        )
      ).total,
      3,
    );
    assert.deepEqual(names(await get("createdSecond=7")), ["Al Bo"]);
    assert.deepEqual(names(await get("excludeCreatedSecond=7")).sort(), [
      "Beta",
      "Delta Ray",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("expiresSecond=37")), ["Gamma"]);
    assert.deepEqual(names(await get("excludeExpiresSecond=37")).sort(), [
      "Al Bo",
      "Beta",
      "Delta Ray",
    ]);
    // 🔤 中央値項目: Beta 4 / Al Bo 5 / Gamma 7 / Delta Ray 9。
    assert.deepEqual(
      names(await get("minMedianLength=5&maxMedianLength=7")).sort(),
      ["Al Bo", "Gamma"],
    );
    assert.deepEqual(names(await get("maxMedianLength=4")), ["Beta"]);
    assert.deepEqual(names(await get("minMedianLength=9")), ["Delta Ray"]);
    assert.deepEqual(names(await get("minNameWords=2")).sort(), [
      "Al Bo",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("maxNameWords=1")).sort(), [
      "Beta",
      "Gamma",
    ]);

    assert.deepEqual(names(await get("sort=full-category")), [
      "Al Bo",
      "Gamma",
      "Delta Ray",
      "Beta",
    ]);
    assert.deepEqual(names(await get("sort=full-category-desc")), [
      "Beta",
      "Delta Ray",
      "Gamma",
      "Al Bo",
    ]);
    // 🕒 発行秒順では記録なしが向きによらず後ろになる。
    assert.deepEqual(names(await get("sort=created-second-asc")), [
      "Al Bo",
      "Beta",
      "Delta Ray",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=created-second-desc")), [
      "Delta Ray",
      "Beta",
      "Al Bo",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-second-asc")), [
      "Delta Ray",
      "Al Bo",
      "Gamma",
      "Beta",
    ]);
    assert.deepEqual(names(await get("sort=expires-second-desc")), [
      "Beta",
      "Gamma",
      "Al Bo",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=median-length-asc")), [
      "Beta",
      "Al Bo",
      "Gamma",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=median-length-desc")), [
      "Delta Ray",
      "Gamma",
      "Al Bo",
      "Beta",
    ]);
    assert.deepEqual(names(await get("sort=name-words-asc")), [
      "Beta",
      "Gamma",
      "Al Bo",
      "Delta Ray",
    ]);
    assert.deepEqual(names(await get("sort=name-words-desc")), [
      "Al Bo",
      "Delta Ray",
      "Beta",
      "Gamma",
    ]);

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "fullCategory=editor-active-recorded-single-spaced-dotted&excludeFullCategory=editor-active-recorded-single-spaced-dotted",
      "fullCategory=editor-active-recorded-single-spaced-dotted&role=viewer",
      "fullCategory=editor-active-missing-single-spaced-dotted&hasCreated=true",
      "fullCategory=editor-active-recorded-single-spaced-dotted&detailCategory=viewer-active-recorded-single",
      "fullCategory=editor-active-recorded-single-spaced-dotted&extendedCategory=editor-active-recorded-single-compact",
      "fullCategory=editor-active-recorded-multi-compact-plain&maxDomainLabels=2",
      "fullCategory=editor-active-recorded-single-spaced-dotted&maxNameLength=1",
      "fullCategory=editor-active-recorded-single-spaced-dotted&maxNameWords=0",
      "fullCategory=editor-active-recorded-single-compact-dotted&minNameWords=2",
      "fullCategory=editor-active-recorded-single-spaced-dotted&maxLocalLength=2",
      "excludeFullCategory=editor-active-recorded-single-spaced-plain&extendedCategory=editor-active-recorded-single-spaced&maxLocalLength=2",
      "createdSecond=7&excludeCreatedSecond=7",
      "hasCreated=false&createdSecond=7",
      "expiresSecond=17&excludeExpiresSecond=17",
      "minMedianLength=9&maxMedianLength=3",
      "minMedianLength=9&maxLongestLength=5",
      "maxMedianLength=3&minShortestLength=5",
      "minMedianLength=9&maxNameLength=5&maxLocalLength=5&maxDomainLength=5",
      "maxMedianLength=3&minNameLength=5&minLocalLength=5&minDomainLength=5",
      "minMedianLength=6&maxCombinedLength=10",
      "minMedianLength=9&maxTotalLength=5",
      "minMedianLength=9&maxShortestLength=5&maxLengthSpread=3",
      "maxMedianLength=3&minLongestLength=10&maxLengthSpread=3",
      "minNameWords=3&maxNameWords=1",
      "minNameWords=2&maxNameLength=2",
      "minNameWords=2&extendedCategory=editor-active-recorded-single-compact",
      "maxNameWords=0&extendedCategory=editor-active-recorded-single-spaced",
      "fullCategory=editor-active-recorded-single-spaced",
      "createdSecond=60",
      "expiresSecond=-1",
      "minMedianLength=-1",
      "minNameWords=-1",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
