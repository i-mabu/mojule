// 🪝 レシピの Webhook トリガー
// 保存先は WEBHOOK_TRIGGERS_FILE（既定: data/triggers.json）。
// トークンは API キーと同じく SHA-256 ハッシュだけを保存し、
// 生の値は発行時のレスポンスで一度だけ返す。再表示はしない。

import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import path from "node:path";
import { createJsonStore } from "./store";

const filePath =
  process.env.WEBHOOK_TRIGGERS_FILE ||
  path.resolve(process.cwd(), "data/triggers.json");

export type WebhookTrigger = {
  id: string;
  recipeId: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
type StoredTrigger = WebhookTrigger & { tokenHash: string };

const store = createJsonStore<StoredTrigger[]>(filePath, () => []);

function hashOf(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function publicTrigger(trigger: StoredTrigger): WebhookTrigger {
  const { tokenHash: _hash, ...safe } = trigger;
  return safe;
}

export const triggers = {
  create: (recipeId: string, name: string) =>
    store.serialized(async () => {
      const raw = `wh_${randomBytes(32).toString("base64url")}`;
      const trigger: StoredTrigger = {
        id: randomUUID(),
        recipeId,
        name: name.trim(),
        prefix: raw.slice(0, 12),
        tokenHash: hashOf(raw),
        createdAt: new Date().toISOString(),
      };
      await store.write([...(await store.read()), trigger]);
      return { trigger: publicTrigger(trigger), token: raw };
    }),
  listForRecipe: async (recipeId: string) =>
    (await store.read())
      .filter((trigger) => trigger.recipeId === recipeId)
      .map(publicTrigger),
  revoke: (recipeId: string, id: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const trigger = all.find(
        (item) =>
          item.id === id && item.recipeId === recipeId && !item.revokedAt,
      );
      if (!trigger) return null;
      trigger.revokedAt = new Date().toISOString();
      await store.write(all);
      return publicTrigger(trigger);
    }),
  // 🧹 レシピ削除時は、そのレシピのトリガーも一緒に消す。
  // 残すと、同じ ID でレシピを作り直したときに旧トークンが復活してしまう。
  deleteForRecipe: (recipeId: string) =>
    store.serialized(async () => {
      const all = await store.read();
      const next = all.filter((trigger) => trigger.recipeId !== recipeId);
      if (next.length !== all.length) await store.write(next);
    }),
  // 🔐 トークン検証。未知の ID・失効済み・不一致はすべて null にし、
  // 呼び出し側では同じ 401 で返す（存在の有無を漏らさない）。
  verify: async (id: string, token?: string) => {
    if (!token?.startsWith("wh_")) return null;
    const trigger = (await store.read()).find((item) => item.id === id);
    const expected = trigger
      ? Buffer.from(trigger.tokenHash, "hex")
      : Buffer.alloc(32);
    const actual = Buffer.from(hashOf(token), "hex");
    const matches =
      expected.length === actual.length && timingSafeEqual(expected, actual);
    if (!trigger || trigger.revokedAt || !matches) return null;
    // 💾 lastUsedAt の更新は API キーと同じく 1 時間以上古い場合だけ。
    if (
      !trigger.lastUsedAt ||
      Date.now() - new Date(trigger.lastUsedAt).getTime() > 60 * 60 * 1000
    ) {
      void store
        .serialized(async () => {
          const fresh = await store.read();
          const freshTrigger = fresh.find(
            (item) => item.id === trigger.id && !item.revokedAt,
          );
          if (!freshTrigger) return;
          freshTrigger.lastUsedAt = new Date().toISOString();
          await store.write(fresh);
        })
        .catch(() => undefined);
    }
    return publicTrigger(trigger);
  },
};
