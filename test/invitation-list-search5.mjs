// ✉️ 招待一覧の検索拡充5のテスト
// 条件変換・画面接続と、API の状態区分・曜日・日・文字数・集計を固定する。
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
const PORT = 3310;
const base = `http://127.0.0.1:${PORT}`;
const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-invitation-search5-"));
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

describe("invitation list search 5", () => {
  it("画面の条件を API のクエリへ変換する", () => {
    const params = invitationListParams({
      ...emptyInvitationListFilters,
      stateCategory: "editor-active-recorded",
      excludeStateCategory: "viewer-expired-missing",
      createdWeekday: "2",
      excludeCreatedWeekday: "0",
      expiresWeekday: "5",
      excludeExpiresWeekday: "6",
      createdDay: "1",
      excludeCreatedDay: "31",
      expiresDay: "15",
      excludeExpiresDay: "8",
      minTotalLength: "10",
      maxTotalLength: "40",
      minLongestLength: "5",
      maxLongestLength: "30",
      minDomainLabels: "2",
      maxDomainLabels: "3",
      sort: "state-category",
    });
    for (const [name, value] of [
      ["stateCategory", "editor-active-recorded"],
      ["excludeStateCategory", "viewer-expired-missing"],
      ["createdWeekday", "2"],
      ["excludeCreatedWeekday", "0"],
      ["expiresWeekday", "5"],
      ["excludeExpiresWeekday", "6"],
      ["createdDay", "1"],
      ["excludeCreatedDay", "31"],
      ["expiresDay", "15"],
      ["excludeExpiresDay", "8"],
      ["minTotalLength", "10"],
      ["maxTotalLength", "40"],
      ["minLongestLength", "5"],
      ["maxLongestLength", "30"],
      ["minDomainLabels", "2"],
      ["maxDomainLabels", "3"],
      ["sort", "state-category"],
    ])
      assert.equal(params.get(name), value, name);
    assert.equal(invitationListParams(emptyInvitationListFilters).toString(), "");
    assert.equal(
      activeInvitationListFilterCount({
        ...emptyInvitationListFilters,
        stateCategory: "editor-active-recorded",
        createdWeekday: "2",
        expiresDay: "15",
        minTotalLength: "10",
        minDomainLabels: "2",
      }),
      5,
    );
    for (const [filters, error] of [
      [
        {
          stateCategory: "editor-active-recorded",
          excludeStateCategory: "editor-active-recorded",
        },
        "stateCategory",
      ],
      [{ stateCategory: "editor-active-recorded", role: "viewer" }, "stateCategory"],
      [
        { stateCategory: "editor-active-missing", createdRecord: "recorded" },
        "stateCategory",
      ],
      [
        { stateCategory: "editor-active-recorded", lifecycle: "viewer-active" },
        "stateCategory",
      ],
      [
        { stateCategory: "editor-active-recorded", category: "expired-recorded" },
        "stateCategory",
      ],
      [
        {
          excludeStateCategory: "editor-active-recorded",
          role: "editor",
          status: "active",
          createdRecord: "recorded",
        },
        "stateCategory",
      ],
      [
        {
          excludeStateCategory: "editor-active-recorded",
          lifecycle: "editor-active",
          createdRecord: "recorded",
        },
        "stateCategory",
      ],
      [{ createdWeekday: "2", excludeCreatedWeekday: "2" }, "createdWeekday"],
      [
        { createdRecord: "missing", createdWeekday: "2" },
        "createdWeekday",
      ],
      [{ expiresWeekday: "5", excludeExpiresWeekday: "5" }, "expiresWeekday"],
      [{ createdDay: "1", excludeCreatedDay: "1" }, "createdDay"],
      [{ createdRecord: "missing", excludeCreatedDay: "1" }, "createdDay"],
      [{ createdMonth: "2026-02", createdDay: "30" }, "createdDay"],
      [{ expiresDay: "8", excludeExpiresDay: "8" }, "expiresDay"],
      [{ expiresMonth: "2027-04", expiresDay: "31" }, "expiresDay"],
      [{ minTotalLength: "40", maxTotalLength: "10" }, "totalLength"],
      [
        { minNameLength: "10", minEmailLength: "20", maxTotalLength: "25" },
        "totalLength",
      ],
      [{ minLongestLength: "30", maxLongestLength: "5" }, "longestLength"],
      [{ minNameLength: "10", maxLongestLength: "5" }, "longestLength"],
      [{ minLongestLength: "30", maxTotalLength: "20" }, "longestLength"],
      [{ minDomainLabels: "3", maxDomainLabels: "2" }, "domainLabels"],
      [{ domain: "example.com", minDomainLabels: "3" }, "domainLabels"],
      [{ minDomainLabels: "1", maxDomainLength: "0" }, "domainLabels"],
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
      "招待の状態区分で絞り込み",
      "状態区分すべて",
      "editor・有効・記録あり",
      "viewer・期限切れ・記録なし",
      "招待の除外状態区分で絞り込み",
      "除外状態区分なし",
      "招待の発行曜日で絞り込み",
      "発行曜日すべて",
      "招待の除外発行曜日で絞り込み",
      "除外発行曜日なし",
      "招待の期限曜日で絞り込み",
      "期限曜日すべて",
      "招待の除外期限曜日で絞り込み",
      "除外期限曜日なし",
      "招待の発行日で絞り込み",
      "発行日すべて",
      "招待の除外発行日で絞り込み",
      "除外発行日なし",
      "招待の期限日で絞り込み",
      "期限日すべて",
      "招待の除外期限日で絞り込み",
      "除外期限日なし",
      "招待の名前とメールの合計最小文字数",
      "招待の名前とメールの合計最大文字数",
      "招待の最長項目の最小文字数",
      "招待の最長項目の最大文字数",
      "招待のドメインの最小ラベル数",
      "招待のドメインの最大ラベル数",
      "状態区分順",
      "状態区分逆順",
      "発行曜日の早い順",
      "期限曜日の遅い順",
      "発行日の早い順",
      "期限日の遅い順",
      "合計の短い順",
      "最長項目の長い順",
      "ドメインのラベル数の少ない順",
      "ドメインのラベル数の多い順",
      "状態区分とロール・状態・発行日時の記録の条件が矛盾しています。",
      "発行曜日と除外発行曜日・発行日時の記録の条件を確認してください。",
      "期限日と除外期限日・期限年月の条件を確認してください。",
    ]) {
      assert.ok(app.includes(label), label);
      assert.ok(i18n.includes(`"${label}"`), label);
    }
    assert.ok(app.includes("invitationStateCategoryCounts"));
    assert.ok(app.includes("invitationCreatedWeekdayCounts"));
    assert.ok(app.includes("invitationExpiresDayCounts"));
    // 📄 招待用パラメータは招待側に置く。
    const invitationsAt = openapi.indexOf('"/api/workspace/invitations"');
    const apiKeysAt = openapi.indexOf('"/api/workspace/api-keys"');
    assert.ok(invitationsAt >= 0 && apiKeysAt > invitationsAt);
    const invitationSection = openapi.slice(invitationsAt, apiKeysAt);
    assert.ok(invitationSection.includes('"editor-active-recorded"'));
    assert.ok(invitationSection.includes('"stateCategories"') || invitationSection.includes("stateCategories:"));
    assert.ok(invitationSection.includes('"createdWeekday"'));
    assert.ok(invitationSection.includes('"expiresDay"'));
    assert.ok(!invitationSection.includes('"active-limited"'));
  });

  it("招待一覧 API が状態区分・曜日・日・文字数・並び順・集計を返す", async () => {
    const owner = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "invitation-search5-owner@example.com",
        password: "invitation-search5-password",
        name: "Invite Search5 Owner",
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
    // 🕒 曜日・日・記録なし・期限切れは保存形を直接調整して再現する。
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
    const get = async (query) => {
      const result = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(result.status, 200, query);
      return result.body;
    };
    const all = await get("");
    assert.equal(all.totalAll, 4);
    assert.deepEqual(all.stateCategories, [
      { stateCategory: "editor-active-recorded", count: 1 },
      { stateCategory: "viewer-active-recorded", count: 0 },
      { stateCategory: "editor-active-missing", count: 1 },
      { stateCategory: "viewer-active-missing", count: 0 },
      { stateCategory: "editor-expired-recorded", count: 0 },
      { stateCategory: "viewer-expired-recorded", count: 2 },
      { stateCategory: "editor-expired-missing", count: 0 },
      { stateCategory: "viewer-expired-missing", count: 0 },
    ]);
    assert.deepEqual(all.createdWeekdays, [
      { weekday: 2, count: 2 },
      { weekday: 4, count: 1 },
    ]);
    assert.deepEqual(all.expiresWeekdays, [
      { weekday: 2, count: 2 },
      { weekday: 4, count: 1 },
      { weekday: 5, count: 1 },
    ]);
    assert.deepEqual(all.createdDays, [{ day: 1, count: 3 }]);
    assert.deepEqual(all.expiresDays, [
      { day: 1, count: 1 },
      { day: 8, count: 2 },
      { day: 15, count: 1 },
    ]);
    for (const invitation of issued)
      assert.ok(!JSON.stringify(all).includes(invitation.token));
    assert.ok(!JSON.stringify(all).includes("tokenHash"));

    assert.deepEqual(
      names(await get("stateCategory=viewer-expired-recorded")).sort(),
      ["Beta Viewer", "Delta"],
    );
    assert.equal(
      (await get("excludeStateCategory=editor-active-recorded")).total,
      3,
    );
    assert.deepEqual(names(await get("createdWeekday=2")).sort(), [
      "Al",
      "Beta Viewer",
    ]);
    assert.deepEqual(names(await get("excludeCreatedWeekday=2")).sort(), [
      "Delta",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("expiresWeekday=5")), ["Al"]);
    assert.deepEqual(names(await get("excludeExpiresWeekday=2")).sort(), [
      "Al",
      "Delta",
    ]);
    assert.equal((await get("createdDay=1")).total, 3);
    assert.deepEqual(names(await get("excludeCreatedDay=1")), ["Gamma"]);
    assert.deepEqual(names(await get("expiresDay=8")).sort(), [
      "Beta Viewer",
      "Delta",
    ]);
    assert.deepEqual(names(await get("excludeExpiresDay=8")).sort(), [
      "Al",
      "Gamma",
    ]);
    assert.deepEqual(
      names(await get("minTotalLength=26&maxTotalLength=26")),
      ["Beta Viewer"],
    );
    assert.deepEqual(names(await get("minLongestLength=23")), ["Gamma"]);
    assert.deepEqual(names(await get("maxLongestLength=10")), ["Delta"]);
    assert.deepEqual(names(await get("minDomainLabels=3")), ["Gamma"]);
    assert.equal((await get("maxDomainLabels=2")).total, 3);

    assert.deepEqual(names(await get("sort=state-category")), [
      "Al",
      "Gamma",
      "Delta",
      "Beta Viewer",
    ]);
    assert.equal(
      names(await get("sort=state-category-desc")).at(-1),
      "Al",
    );
    // 🗓️ 発行曜日・発行日順では記録なしが向きによらず後ろになる。
    assert.equal(names(await get("sort=created-weekday-asc")).at(-1), "Gamma");
    assert.deepEqual(names(await get("sort=created-weekday-desc")), [
      "Delta",
      "Al",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=created-day-asc")), [
      "Delta",
      "Al",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=expires-weekday-asc")), [
      "Beta Viewer",
      "Gamma",
      "Delta",
      "Al",
    ]);
    assert.deepEqual(names(await get("sort=expires-day-desc")), [
      "Al",
      "Delta",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=total-length-asc")), [
      "Al",
      "Delta",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.deepEqual(names(await get("sort=longest-length-asc")), [
      "Delta",
      "Al",
      "Beta Viewer",
      "Gamma",
    ]);
    assert.equal(names(await get("sort=domain-labels-desc"))[0], "Gamma");

    // 🚫 矛盾する条件と未知パラメータは 400。
    for (const query of [
      "stateCategory=editor-active-recorded&excludeStateCategory=editor-active-recorded",
      "stateCategory=editor-active-recorded&role=viewer",
      "stateCategory=editor-active-missing&hasCreated=true",
      "stateCategory=editor-active-recorded&lifecycle=viewer-active",
      "stateCategory=editor-active-recorded&category=expired-recorded",
      "excludeStateCategory=editor-active-recorded&role=editor&status=active&hasCreated=true",
      "createdWeekday=2&excludeCreatedWeekday=2",
      "hasCreated=false&createdWeekday=2",
      "expiresWeekday=5&excludeExpiresWeekday=5",
      "createdDay=1&excludeCreatedDay=1",
      "hasCreated=false&excludeCreatedDay=1",
      "createdMonth=2026-02&createdDay=30",
      "expiresDay=8&excludeExpiresDay=8",
      "expiresMonth=2027-04&expiresDay=31",
      "minTotalLength=40&maxTotalLength=10",
      "minNameLength=10&minEmailLength=20&maxTotalLength=25",
      "minLongestLength=30&maxLongestLength=5",
      "minNameLength=10&maxLongestLength=5",
      "minLongestLength=30&maxTotalLength=20",
      "minDomainLabels=3&maxDomainLabels=2",
      "domain=example.com&minDomainLabels=3",
      "minDomainLabels=1&maxDomainLength=0",
      "stateCategory=editor-active-limited",
      "createdWeekday=7",
      "expiresDay=32",
      "unknown=1",
    ]) {
      const invalid = await api(`/api/workspace/invitations?${query}`, {
        headers: { cookie },
      });
      assert.equal(invalid.status, 400, query);
    }
  });
});
