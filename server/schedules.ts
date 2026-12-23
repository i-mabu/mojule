// ⏰ レシピの定期実行スケジュール
// 保存先は SCHEDULES_FILE（既定: data/schedules.json）。
// 既定では何も登録されておらず、登録された分だけが実行される。
//
// 📌 実行の約束事:
// - 間隔は分単位。次回時刻は実行開始前に先へ進める（重複実行防止）。
// - 同じスケジュールの同時実行はしない。実行中に来た回は飛ばす。
// - サーバー停止中の取りこぼしは、再開後に 1 回だけ実行して
//   次回を現在時刻から数え直す（溜まった分を一気に実行しない）。
// - 失敗しても自動では再試行せず、次の間隔で通常どおり実行する。

import { randomUUID } from "node:crypto";
import path from "node:path";
import { createJsonStore } from "./store";

const filePath =
  process.env.SCHEDULES_FILE || path.resolve(process.cwd(), "data/schedules.json");

// ⏱️ 確認間隔。テストでは短くできるよう環境変数で上書きできる。
const tickMs = (() => {
  const parsed = Number(process.env.MOJULE_SCHEDULE_TICK_MS);
  return Number.isInteger(parsed) && parsed >= 100 && parsed <= 60_000
    ? parsed
    : 15_000;
})();

export type ScheduleStatus = "success" | "failed" | "skipped";
export type RecipeSchedule = {
  id: string;
  recipeId: string;
  name: string;
  message: string;
  intervalMinutes: number;
  enabled: boolean;
  nextRunAt: string;
  lastRunAt?: string;
  lastStatus?: ScheduleStatus;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
};
export type ScheduleInput = {
  name: string;
  message: string;
  intervalMinutes: number;
  enabled?: boolean;
  startsAt?: string;
};
export type SchedulePatch = Partial<ScheduleInput>;

const store = createJsonStore<RecipeSchedule[]>(filePath, () => []);
// 🏃 実行中のスケジュール ID。プロセス内の同時実行防止にだけ使う。
const running = new Set<string>();

function nextFrom(from: Date, intervalMinutes: number) {
  return new Date(from.getTime() + intervalMinutes * 60_000).toISOString();
}

export const schedules = {
  listForRecipe: async (recipeId: string) =>
    (await store.read()).filter((schedule) => schedule.recipeId === recipeId),
  enabledCount: async () =>
    (await store.read()).filter((schedule) => schedule.enabled).length,
  create: (recipeId: string, input: ScheduleInput) =>
    store.serialized(async () => {
      const now = new Date();
      const schedule: RecipeSchedule = {
        id: randomUUID(),
        recipeId,
        name: input.name.trim(),
        message: input.message.trim(),
        intervalMinutes: input.intervalMinutes,
        enabled: input.enabled !== false,
        // 🕐 startsAt が過去なら期限切れとして扱い、次の確認で 1 回実行する。
        nextRunAt: input.startsAt || nextFrom(now, input.intervalMinutes),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      await store.write([...(await store.read()), schedule]);
      return schedule;
    }),
  update: (recipeId: string, id: string, patch: SchedulePatch) =>
    store.serialized(async () => {
      const all = await store.read();
      const schedule = all.find(
        (item) => item.id === id && item.recipeId === recipeId,
      );
      if (!schedule) return null;
      const now = new Date();
      const wasEnabled = schedule.enabled;
      if (patch.name !== undefined) schedule.name = patch.name.trim();
      if (patch.message !== undefined) schedule.message = patch.message.trim();
      if (patch.intervalMinutes !== undefined)
        schedule.intervalMinutes = patch.intervalMinutes;
      if (patch.enabled !== undefined) schedule.enabled = patch.enabled;
      // 🕐 再有効化・間隔変更・開始時刻指定のときは次回を数え直す。
      // 無効化しただけのときは次回時刻を残し、再有効化時に数え直す。
      if (patch.startsAt) schedule.nextRunAt = patch.startsAt;
      else if (
        schedule.enabled &&
        (!wasEnabled || patch.intervalMinutes !== undefined)
      )
        schedule.nextRunAt = nextFrom(now, schedule.intervalMinutes);
      schedule.updatedAt = now.toISOString();
      await store.write(all);
      return schedule;
    }),
  delete: (recipeId: string, id: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const schedule = all.find(
        (item) => item.id === id && item.recipeId === recipeId,
      );
      if (!schedule) return null;
      await store.write(all.filter((item) => item.id !== id));
      return schedule;
    }),
  // 🧹 レシピ削除時は、そのレシピのスケジュールも一緒に消す。
  // 残すと、同じ ID でレシピを作り直したときに旧スケジュールが復活する。
  deleteForRecipe: (recipeId: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const next = all.filter((schedule) => schedule.recipeId !== recipeId);
      if (next.length !== all.length) await store.write(next);
    }),
  // 🔒 期限が来た分を確保する。次回時刻を実行前に進めるため、
  // 実行が長引いても同じ回が二重に確保されることはない。
  claimDue: (now = new Date()) =>
    store.serialized(async () => {
      const all = await store.read();
      const claimed: RecipeSchedule[] = [];
      let changed = false;
      for (const schedule of all) {
        if (!schedule.enabled) continue;
        if (new Date(schedule.nextRunAt).getTime() > now.getTime()) continue;
        changed = true;
        // 🕐 取りこぼしは 1 回分だけ。次回は現在時刻から数え直す。
        schedule.nextRunAt = nextFrom(now, schedule.intervalMinutes);
        schedule.updatedAt = now.toISOString();
        if (running.has(schedule.id)) {
          // 🏃 前回がまだ実行中ならこの回は飛ばす（重ねて実行しない）。
          schedule.lastStatus = "skipped";
          continue;
        }
        running.add(schedule.id);
        schedule.lastRunAt = now.toISOString();
        claimed.push({ ...schedule });
      }
      if (changed) await store.write(all);
      return claimed;
    }),
  complete: (id: string, status: "success" | "failed", error?: string) =>
    store.serialized(async () => {
      running.delete(id);
      const all = await store.read();
      const schedule = all.find((item) => item.id === id);
      if (!schedule) return;
      schedule.lastStatus = status;
      if (error) schedule.lastError = error;
      else delete schedule.lastError;
      schedule.updatedAt = new Date().toISOString();
      await store.write(all);
    }),
  // 💾 バックアップ用に全件を返す。
  listAll: async (): Promise<RecipeSchedule[]> => store.read(),
  // 💾 バックアップ復元用の一括取り込み。検証済みレコードだけを受け取る。
  // 復元直後に勝手に実行されないよう、有効・無効によらず無効化して取り込む。
  importMany: (
    records: RecipeSchedule[],
    mode: "skip" | "overwrite",
  ): Promise<{ imported: number; overwritten: number; skipped: number }> =>
    store.serialized(async () => {
      const all = await store.read();
      const byId = new Map(all.map((item) => [item.id, item]));
      let imported = 0;
      let overwritten = 0;
      let skipped = 0;
      for (const record of records) {
        if (byId.has(record.id)) {
          if (mode === "skip") {
            skipped += 1;
            continue;
          }
          overwritten += 1;
        } else imported += 1;
        byId.set(record.id, { ...record, enabled: false });
      }
      await store.write([...byId.values()]);
      return { imported, overwritten, skipped };
    }),
  // 🚫 レシピが見つからないスケジュールは無効化して止める。
  // 有効なまま残すと、間隔のたびに失敗を繰り返してしまう。
  disable: (id: string, error: string) =>
    store.serialized(async () => {
      running.delete(id);
      const all = await store.read();
      const schedule = all.find((item) => item.id === id);
      if (!schedule) return;
      schedule.enabled = false;
      schedule.lastStatus = "failed";
      schedule.lastError = error;
      schedule.updatedAt = new Date().toISOString();
      await store.write(all);
    }),
};

// ⏰ 定期実行の駆動部。実行そのものは呼び出し側（index.ts）へ委ね、
// ここでは期限の確認と成否の記録だけを行う。
let timer: NodeJS.Timeout | undefined;
export function startScheduleRunner(
  run: (schedule: RecipeSchedule) => Promise<void>,
) {
  const tick = async () => {
    let due: RecipeSchedule[] = [];
    try {
      due = await schedules.claimDue();
    } catch {
      // 💾 保存先が読めない回は飛ばし、次の確認で再試行する。
      return;
    }
    for (const schedule of due) {
      void (async () => {
        try {
          await run(schedule);
          await schedules.complete(schedule.id, "success");
        } catch (error) {
          await schedules
            .complete(
              schedule.id,
              "failed",
              error instanceof Error ? error.message : "実行に失敗しました",
            )
            .catch(() => undefined);
        }
      })();
    }
  };
  // 🔁 起動直後にも一度確認し、停止中の取りこぼしを 1 回だけ実行する。
  void tick();
  timer = setInterval(() => void tick(), tickMs);
  timer.unref?.();
}
export function stopScheduleRunner() {
  if (timer) clearInterval(timer);
  timer = undefined;
}
