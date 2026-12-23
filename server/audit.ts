// 📋 監査ログの保存ストア
// 保存先は AUDIT_LOG_FILE（既定: data/audit.json）。保持は最新 1000 件まで。
// 記録対象は管理操作とログインロックだけに絞り、秘密情報（トークン・パスワード）は
// 呼び出し側でもここでも含めない。閲覧は owner のみ（認可は HTTP 層）。

import { randomUUID } from "node:crypto";
import path from "node:path";
import { createJsonStore } from "./store";
import type { User } from "./auth";

const filePath =
  process.env.AUDIT_LOG_FILE ||
  path.resolve(process.cwd(), "data/audit.json");
export const MAX_AUDIT_ENTRIES = 1000;

// 📌 記録する操作の一覧。新しい管理操作を足したらここにも追加する。
export const AUDIT_ACTIONS = [
  "member.invited",
  "member.joined",
  "member.role_changed",
  "member.removed",
  "api_key.created",
  "api_key.revoked",
  "trigger.created",
  "trigger.revoked",
  "schedule.created",
  "schedule.updated",
  "schedule.deleted",
  "backup.exported",
  "backup.restored",
  "recipe.deleted",
  "recipe.restored",
  "recipe.duplicated",
  "recipe.pinned",
  "recipe.unpinned",
  "recipe.exported",
  "recipe.imported",
  "session.revoked",
  "member.password_changed",
  "auth.login_locked",
  "member.totp_enabled",
  "member.totp_disabled",
  "member.totp_recovery_regenerated",
  "member.totp_recovery_used",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditEntry = {
  id: string;
  createdAt: string;
  action: AuditAction;
  // 👤 操作者。AUTH_REQUIRED=false のローカル操作では未ログインのため null。
  actor: { id: string; name: string; role: User["role"] } | null;
  // 🏠 所属ワークスペース。ローカル操作では特定できないため null。
  workspaceId: string | null;
  // 🎯 対象の識別子（メンバー ID・レシピ ID 等）。秘密情報は入れない。
  target?: string;
  // 📝 補足（対象名・変更内容の要約）。秘密情報は入れない。
  detail?: string;
};

const store = createJsonStore<AuditEntry[]>(filePath, () => []);

// 📝 記録はベストエフォートにする。監査ログの書き込み失敗で
// 本来の管理操作まで失敗させない（失敗はサーバーログにだけ残す）。
async function record(
  actor: User | null | undefined,
  action: AuditAction,
  target?: string,
  detail?: string,
  // 🏠 操作者がいない記録（ログインロック等）の宛先ワークスペース。
  // 指定が無ければ操作者の所属、どちらも無ければ null。
  workspaceId?: string | null,
) {
  try {
    await store.serialized(async () => {
      const entries = await store.read();
      entries.push({
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        action,
        actor: actor
          ? { id: actor.id, name: actor.name, role: actor.role }
          : null,
        workspaceId: workspaceId ?? actor?.workspaceId ?? null,
        ...(target ? { target: target.slice(0, 200) } : {}),
        ...(detail ? { detail: detail.slice(0, 500) } : {}),
      });
      // 🧹 保持上限を超えたら古い記録から捨てる。
      await store.write(entries.slice(-MAX_AUDIT_ENTRIES));
    });
  } catch (error) {
    console.error("audit log write failed:", error);
  }
}

export const audit = {
  record,
  // 📋 新しい順に返す。自分のワークスペースの記録と、
  // ワークスペース不明のローカル操作の記録だけが見える。
  list: async (
    workspaceId: string,
    filter: { action?: AuditAction; limit?: number; offset?: number } = {},
  ) => {
    const entries = (await store.read())
      .filter(
        (entry) =>
          entry.workspaceId === workspaceId || entry.workspaceId === null,
      )
      .filter((entry) => !filter.action || entry.action === filter.action)
      .reverse();
    const offset = filter.offset ?? 0;
    const limit = filter.limit ?? 100;
    return {
      entries: entries.slice(offset, offset + limit),
      total: entries.length,
    };
  },
};
