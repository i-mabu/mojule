// 💾 ワークスペースのバックアップ／復元のテスト
// 書き出しに秘密情報が含まれないこと、owner のみであること、
// 衝突モード（skip / overwrite）と不正項目の拒否を固定する。

import assert from "node:assert/strict";
import { describe, it } from "node:test";

const base = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3210";

async function api(pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: response.status, body, headers: response.headers, text };
}
function sessionCookie(headers) {
  const cookies =
    typeof headers.getSetCookie === "function"
      ? headers.getSetCookie()
      : [headers.get("set-cookie")].filter(Boolean);
  assert.ok(cookies.length > 0, "セッション Cookie が返ること");
  return cookies[0].split(";")[0];
}
const recipe = {
  id: "backup-recipe",
  name: "Backup recipe",
  description: "バックアップテスト用",
  tags: ["backup", "重要"],
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};

describe("ワークスペースのバックアップ／復元", () => {
  const ctx = {};

  it("未認証では書き出しも復元もできない", async () => {
    const backup = await api("/api/workspace/backup");
    assert.equal(backup.status, 401);
    const restore = await api("/api/workspace/restore", {
      method: "POST",
      body: "{}",
    });
    assert.equal(restore.status, 401);
  });

  it("owner が書き出せて、秘密情報が含まれない", async () => {
    const registered = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        email: "backup-owner@example.com",
        password: "backup-password-123",
        name: "Backup Owner",
      }),
    });
    assert.equal(registered.status, 201);
    ctx.ownerCookie = sessionCookie(registered.headers);

    const saved = await api("/api/recipes", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify(recipe),
    });
    assert.equal(saved.status, 201);
    // 📌 お気に入りも書き出しに含まれることを確認する。
    const pinned = await api("/api/recipes/backup-recipe/pin", {
      method: "PUT",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ pinned: true }),
    });
    assert.equal(pinned.status, 200);
    const schedule = await api("/api/recipes/backup-recipe/schedules", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({
        name: "バックアップ確認",
        message: "定期実行",
        intervalMinutes: 60,
        enabled: true,
        startsAt: new Date(Date.now() + 3_600_000).toISOString(),
      }),
    });
    assert.equal(schedule.status, 201);
    ctx.scheduleId = schedule.body.schedule.id;
    // 🔐 秘密情報を発行しておき、書き出しへ混入しないことを確認する。
    const apiKey = await api("/api/workspace/api-keys", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ name: "backup check" }),
    });
    assert.equal(apiKey.status, 201);
    ctx.apiKeyToken = apiKey.body.token;
    const trigger = await api("/api/recipes/backup-recipe/triggers", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ name: "バックアップ確認" }),
    });
    assert.equal(trigger.status, 201);
    ctx.triggerToken = trigger.body.token;
    const run = await api("/api/recipes/backup-recipe/run", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ message: "バックアップ前の実行" }),
    });
    assert.equal(run.status, 200);

    const backup = await api("/api/workspace/backup", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(backup.status, 200);
    assert.match(
      backup.headers.get("content-disposition") || "",
      /mojule-workspace-backup-\d{8}\.json/,
    );
    assert.equal(backup.body.schemaVersion, 1);
    assert.ok(
      backup.body.recipes.some((item) => item.id === "backup-recipe"),
    );
    // 🏷️ タグも版履歴と一緒に書き出される。
    assert.deepEqual(
      backup.body.recipes.find((item) => item.id === "backup-recipe").tags,
      ["backup", "重要"],
    );
    assert.equal(
      backup.body.recipes.find((item) => item.id === "backup-recipe").pinned,
      true,
    );
    assert.ok(
      backup.body.schedules.some((item) => item.id === ctx.scheduleId),
    );
    assert.ok(backup.body.runs.length > 0);
    assert.ok(
      backup.body.members.some(
        (member) => member.email === "backup-owner@example.com",
      ),
    );
    // 🚫 生の秘密情報もハッシュ類も含まれない。
    for (const secret of [
      ctx.apiKeyToken,
      ctx.triggerToken,
      "backup-password-123",
      "passwordHash",
      "tokenHash",
      "keyHash",
      "salt",
    ])
      assert.ok(!backup.text.includes(secret), `含まれないこと: ${secret}`);
    ctx.backup = backup.body;
  });

  it("editor / viewer は書き出しも復元もできない", async () => {
    const invitation = await api("/api/workspace/invitations", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({
        email: "backup-editor@example.com",
        name: "Backup Editor",
        role: "editor",
      }),
    });
    assert.equal(invitation.status, 201);
    const accepted = await api("/api/auth/accept-invite", {
      method: "POST",
      body: JSON.stringify({
        token: invitation.body.invitation.token,
        password: "editor-password-123",
      }),
    });
    assert.equal(accepted.status, 201);
    const editorCookie = sessionCookie(accepted.headers);
    const backup = await api("/api/workspace/backup", {
      headers: { cookie: editorCookie },
    });
    assert.equal(backup.status, 403);
    const restore = await api("/api/workspace/restore", {
      method: "POST",
      headers: { cookie: editorCookie },
      body: JSON.stringify(ctx.backup),
    });
    assert.equal(restore.status, 403);
  });

  it("skip モードでは既存を残し、不正項目は取り込まない", async () => {
    const modified = structuredClone(ctx.backup);
    modified.recipes.find((item) => item.id === "backup-recipe").name =
      "上書きされてはいけない名前";
    modified.recipes.push({ id: "BAD ID!", name: "不正" });
    modified.schedules.push({
      id: "orphan-schedule",
      recipeId: "missing-recipe",
      name: "孤児",
      message: "実行",
      intervalMinutes: 60,
      enabled: true,
      nextRunAt: new Date(Date.now() + 3_600_000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    modified.members.push({
      name: "Evil",
      email: "evil@example.com",
      role: "owner",
      passwordHash: "should-not-import",
    });
    const restored = await api("/api/workspace/restore", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify(modified),
    });
    assert.equal(restored.status, 200);
    assert.equal(restored.body.restore.mode, "skip");
    assert.ok(restored.body.restore.recipes.skipped >= 1);
    assert.ok(restored.body.restore.rejectedCount >= 3);
    const current = await api("/api/recipes/backup-recipe", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(current.body.recipe.name, "Backup recipe");
    // 👥 メンバーは復元されず、新規アカウントも作られない。
    const members = await api("/api/workspace/members", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.ok(
      !members.body.members.some((member) => member.email === "evil@example.com"),
    );
  });

  it("overwrite モードで置き換わり、スケジュールは無効化される", async () => {
    const modified = structuredClone(ctx.backup);
    modified.workspace.name = "Restored workspace";
    modified.recipes.find((item) => item.id === "backup-recipe").name =
      "Restored recipe";
    const restored = await api("/api/workspace/restore?mode=overwrite", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify(modified),
    });
    assert.equal(restored.status, 200);
    assert.ok(restored.body.restore.recipes.overwritten >= 1);
    assert.equal(restored.body.restore.schedules.disabledOnImport, true);
    const current = await api("/api/recipes/backup-recipe", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(current.body.recipe.name, "Restored recipe");
    assert.deepEqual(current.body.recipe.tags, ["backup", "重要"]);
    const schedules = await api("/api/recipes/backup-recipe/schedules", {
      headers: { cookie: ctx.ownerCookie },
    });
    const schedule = schedules.body.schedules.find(
      (item) => item.id === ctx.scheduleId,
    );
    assert.equal(schedule.enabled, false);
    const workspace = await api("/api/workspace", {
      headers: { cookie: ctx.ownerCookie },
    });
    assert.equal(workspace.body.workspace.name, "Restored workspace");
  });

  it("形式が不正なバックアップと不正なモードは 400 になる", async () => {
    const invalid = await api("/api/workspace/restore", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify({ schemaVersion: 99 }),
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "INVALID_BACKUP");
    const badMode = await api("/api/workspace/restore?mode=replace-all", {
      method: "POST",
      headers: { cookie: ctx.ownerCookie },
      body: JSON.stringify(ctx.backup),
    });
    assert.equal(badMode.status, 400);
    assert.equal(badMode.body.error.code, "INVALID_QUERY");
  });
});
