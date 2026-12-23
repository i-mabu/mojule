// ⏰ 定期実行スケジュールテスト
// 登録・期限到来での実行・履歴記録・無効化・削除カスケードを固定する。
// 時刻は startsAt を過去に置くことで固定し、実時間の経過を待たない。
// 確認間隔はスモークランナーが MOJULE_SCHEDULE_TICK_MS=250 にしている。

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
  return { status: response.status, body };
}
async function waitFor(check, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

const recipe = {
  id: "schedule-recipe",
  name: "Schedule recipe",
  description: "定期実行テスト用",
  nodes: [
    { id: "in", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "out", moduleId: "output.markdown" },
  ],
};
const past = () => new Date(Date.now() - 60_000).toISOString();

describe("定期実行スケジュール", () => {
  it("期限が来ると実行され、履歴と次回時刻に残る", async () => {
    const saved = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(saved.status, 201);

    const created = await api(`/api/recipes/${recipe.id}/schedules`, {
      method: "POST",
      body: JSON.stringify({
        name: "毎時の確認",
        message: "定期実行の質問",
        intervalMinutes: 60,
        startsAt: past(),
      }),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.schedule.enabled, true);
    const scheduleId = created.body.schedule.id;

    // 📜 履歴に定期実行経由であることが残る。
    const run = await waitFor(async () => {
      const history = await api(`/api/runs?recipeId=${recipe.id}`);
      return history.body.runs.find(
        (record) =>
          record.source === "schedule" && record.scheduleId === scheduleId,
      );
    });
    assert.ok(run, "定期実行の履歴が残ること");
    assert.equal(run.message, "定期実行の質問");
    assert.equal(run.status, "success");

    // 🕐 次回は未来へ進み、成否が記録される。取りこぼしの
    // キャッチアップは 1 回だけで、重ねて実行されない。
    const listed = await waitFor(async () => {
      const result = await api(`/api/recipes/${recipe.id}/schedules`);
      const schedule = result.body.schedules.find(
        (item) => item.id === scheduleId,
      );
      return schedule?.lastStatus === "success" ? schedule : null;
    });
    assert.ok(listed);
    assert.ok(new Date(listed.nextRunAt).getTime() > Date.now());
    assert.ok(listed.lastRunAt);
    await new Promise((resolve) => setTimeout(resolve, 700));
    const history = await api(`/api/runs?recipeId=${recipe.id}`);
    assert.equal(
      history.body.runs.filter((record) => record.scheduleId === scheduleId)
        .length,
      1,
    );

    // 🚫 無効化すると期限が過ぎても実行されない。
    const disabled = await api(
      `/api/recipes/${recipe.id}/schedules/${scheduleId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ enabled: false, startsAt: past() }),
      },
    );
    assert.equal(disabled.status, 200);
    assert.equal(disabled.body.schedule.enabled, false);
    await new Promise((resolve) => setTimeout(resolve, 700));
    const afterDisable = await api(`/api/runs?recipeId=${recipe.id}`);
    assert.equal(
      afterDisable.body.runs.filter(
        (record) => record.scheduleId === scheduleId,
      ).length,
      1,
    );

    // 🗑️ 削除できる。
    const deleted = await api(
      `/api/recipes/${recipe.id}/schedules/${scheduleId}`,
      { method: "DELETE" },
    );
    assert.equal(deleted.status, 200);
    const empty = await api(`/api/recipes/${recipe.id}/schedules`);
    assert.equal(empty.body.schedules.length, 0);
  });

  it("不正な間隔・空の変更は 400、存在しない宛先は 404", async () => {
    for (const body of [
      { name: "間隔ゼロ", message: "質問", intervalMinutes: 0 },
      { name: "間隔超過", message: "質問", intervalMinutes: 10081 },
      { name: "入力なし", message: "", intervalMinutes: 60 },
      { name: "未知項目", message: "質問", intervalMinutes: 60, cron: "* *" },
    ]) {
      const result = await api(`/api/recipes/${recipe.id}/schedules`, {
        method: "POST",
        body: JSON.stringify(body),
      });
      assert.equal(result.status, 400, JSON.stringify(body));
      assert.equal(result.body.error.code, "INVALID_SCHEDULE");
    }
    const missingRecipe = await api("/api/recipes/no-such-recipe/schedules", {
      method: "POST",
      body: JSON.stringify({
        name: "宛先なし",
        message: "質問",
        intervalMinutes: 60,
      }),
    });
    assert.equal(missingRecipe.status, 404);
    const missingSchedule = await api(
      `/api/recipes/${recipe.id}/schedules/unknown-schedule`,
      { method: "PATCH", body: JSON.stringify({ enabled: false }) },
    );
    assert.equal(missingSchedule.status, 404);
    assert.equal(missingSchedule.body.error.code, "SCHEDULE_NOT_FOUND");
  });

  it("レシピ削除でスケジュールも消え、作り直しても復活しない", async () => {
    const created = await api(`/api/recipes/${recipe.id}/schedules`, {
      method: "POST",
      body: JSON.stringify({
        name: "削除確認",
        message: "復活しないはず",
        intervalMinutes: 60,
        enabled: false,
      }),
    });
    assert.equal(created.status, 201);
    const deleted = await api(`/api/recipes/${recipe.id}`, {
      method: "DELETE",
    });
    assert.equal(deleted.status, 204);
    const recreated = await api("/api/recipes", {
      method: "POST",
      body: JSON.stringify(recipe),
    });
    assert.equal(recreated.status, 201);
    const listed = await api(`/api/recipes/${recipe.id}/schedules`);
    assert.equal(listed.body.schedules.length, 0);
  });
});
