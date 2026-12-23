// 💾 ワークスペースのバックアップ／復元
// 書き出しは JSON（schemaVersion: 1）で、レシピ（版履歴含む）・
// スケジュール・実行履歴・メンバー情報（参照用）だけを含む。
// 秘密情報（パスワードハッシュ・セッション・招待・API キー・
// Webhook トリガートークン）は形式自体に含めず、復元後も再発行が必要。
// 復元は項目ごとに検証し、不正な項目は取り込まない。既存 ID との
// 衝突は mode（skip: 既存を残す / overwrite: 置き換える）で決める。
// スケジュールは復元直後に勝手に実行されないよう無効化して取り込む。

import { auth } from "./auth";
import { validateRecipe } from "./modules";
import { recipes, type BackupRecipeRecord } from "./recipes";
import { runs, type RunRecord } from "./runs";
import { schedules, type RecipeSchedule } from "./schedules";
import {
  backupMemberSchema,
  backupRecipeSchema,
  backupRunSchema,
  backupScheduleSchema,
  recipeExportSchema,
  workspaceBackupSchema,
} from "../shared/validation";

// 📦 復元リクエストのサイズ上限。通常 API の 1MB より大きく取るが、
// 無制限にはしない（項目数の上限と合わせて暴走を防ぐ）。
export const BACKUP_MAX_BYTES = 5 * 1024 * 1024;

export type BackupMode = "skip" | "overwrite";
type Rejected = { kind: string; index: number; reason: string };
type Counts = { imported: number; overwritten: number; skipped: number };

// 🚫 書き出しに含めないもの。形式の自己説明としてファイルにも残す。
const EXCLUDED = [
  "passwords",
  "sessions",
  "invitations",
  "apiKeys",
  "webhookTriggers",
];

// 📖 書き出し用のレシピ項目。明示的に組み立て、保存形式に将来
// 秘密情報が増えても混入しないようにする（版履歴・タグ・
// お気に入りは含める）。
function exportRecipeRecord(record: BackupRecipeRecord) {
  return {
    id: record.id,
    name: record.name,
    description: record.description,
    tags: record.tags || [],
    // ⏱️ タイムアウト指定も書き出す（版履歴内の各版は history 側）。
    ...(record.timeoutMs !== undefined
      ? { timeoutMs: record.timeoutMs }
      : {}),
    nodes: record.nodes,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    version: record.version,
    // 📌 お気に入り（ワークスペース共有）も書き出す。
    pinned: record.pinned,
    ...(record.pinned && record.pinnedAt
      ? { pinnedAt: record.pinnedAt }
      : {}),
    history: record.history,
  };
}

export async function createWorkspaceBackup(
  workspaceId: string,
  appVersion: string,
) {
  const [workspace, members, recipeRecords, scheduleRecords, runRecords] =
    await Promise.all([
      auth.workspace(workspaceId),
      auth.members(workspaceId),
      recipes.exportAll(),
      schedules.listAll(),
      runs.export(),
    ]);
  return {
    schemaVersion: 1 as const,
    exportedAt: new Date().toISOString(),
    appVersion,
    workspace: { name: workspace?.name || "mojule workspace" },
    // 📖 レシピは版履歴ごと書き出す。
    recipes: recipeRecords.map(exportRecipeRecord),
    schedules: scheduleRecords,
    runs: runRecords,
    // 👥 メンバーは名前・メール・ロールだけ（参照用）。
    members: members.map((member) => ({
      name: member.name,
      email: member.email,
      role: member.role,
    })),
    excluded: EXCLUDED,
  };
}

// ✅ 項目ごとの検証。不正項目は理由つきで数え、残りは取り込む。
function validateItems<T>(
  kind: string,
  items: unknown[],
  parse: (item: unknown) => T | null,
  rejected: Rejected[],
): T[] {
  const accepted: T[] = [];
  items.forEach((item, index) => {
    const parsed = parse(item);
    if (parsed === null) {
      rejected.push({ kind, index, reason: "invalid" });
      return;
    }
    accepted.push(parsed);
  });
  return accepted;
}
function dedupeById<T extends { id: string }>(
  kind: string,
  items: T[],
  rejected: Rejected[],
): T[] {
  const seen = new Set<string>();
  return items.filter((item, index) => {
    if (seen.has(item.id)) {
      rejected.push({ kind, index, reason: "duplicate-id" });
      return false;
    }
    seen.add(item.id);
    return true;
  });
}

export async function restoreWorkspaceBackup(
  workspaceId: string,
  body: unknown,
  mode: BackupMode,
) {
  const parsed = workspaceBackupSchema.safeParse(body);
  if (!parsed.success) return null;
  const backup = parsed.data;
  const rejected: Rejected[] = [];

  // 📖 レシピ: 形式検証に加え、モジュール接続の検証も通す。
  // 版履歴の各版も同じ検証を通し、不正な版だけを落とす。
  const recipeRecords = dedupeById(
    "recipes",
    validateItems(
      "recipes",
      backup.recipes,
      (item): BackupRecipeRecord | null => {
        const result = backupRecipeSchema.safeParse(item);
        if (!result.success) return null;
        const record = result.data;
        if (validateRecipe(record).length > 0) return null;
        const history = (record.history || []).filter(
          (entry) =>
            entry.recipe.id === record.id &&
            validateRecipe(entry.recipe).length === 0,
        );
        return {
          ...record,
          history:
            history.length > 0
              ? history
              : [
                  {
                    version: record.version,
                    savedAt: record.updatedAt,
                    source: "save" as const,
                    recipe: {
                      id: record.id,
                      name: record.name,
                      description: record.description,
                      tags: record.tags || [],
                      ...(record.timeoutMs !== undefined
                        ? { timeoutMs: record.timeoutMs }
                        : {}),
                      nodes: record.nodes,
                    },
                  },
                ],
        };
      },
      rejected,
    ),
    rejected,
  );
  const recipeCounts: Counts = await recipes.importMany(recipeRecords, mode);
  // ⏰ スケジュール: 対象レシピが（既存・取り込み後とも）存在する分だけ。
  const knownRecipeIds = new Set(
    (await recipes.list()).map((recipe) => recipe.id),
  );
  const scheduleRecords = dedupeById(
    "schedules",
    validateItems(
      "schedules",
      backup.schedules,
      (item): RecipeSchedule | null => {
        const result = backupScheduleSchema.safeParse(item);
        if (!result.success) return null;
        if (!knownRecipeIds.has(result.data.recipeId)) return null;
        return result.data;
      },
      rejected,
    ),
    rejected,
  );
  const scheduleCounts: Counts = await schedules.importMany(
    scheduleRecords,
    mode,
  );
  // 📜 実行履歴: 形式検証を通った分だけ。保持上限はストア側で守る。
  const runRecords = dedupeById(
    "runs",
    validateItems(
      "runs",
      backup.runs,
      (item): RunRecord | null => {
        const result = backupRunSchema.safeParse(item);
        return result.success ? (result.data as RunRecord) : null;
      },
      rejected,
    ),
    rejected,
  );
  const runCounts: Counts = await runs.importMany(runRecords, mode);
  // 👥 メンバーはパスワードを持たないため復元しない（件数だけ報告）。
  const validMembers = validateItems(
    "members",
    backup.members,
    (item) => {
      const result = backupMemberSchema.safeParse(item);
      return result.success ? result.data : null;
    },
    rejected,
  );
  const nameUpdated = await auth.renameWorkspace(
    workspaceId,
    backup.workspace.name,
  );
  return {
    mode,
    workspace: { name: backup.workspace.name, nameUpdated },
    recipes: recipeCounts,
    // ⏰ 取り込んだスケジュールはすべて無効化済み（再有効化は手動）。
    schedules: { ...scheduleCounts, disabledOnImport: true },
    runs: runCounts,
    members: { skipped: validMembers.length },
    rejectedCount: rejected.length,
    // 📋 理由の内訳は上限つきで返す（応答を膨らませない）。
    rejected: rejected.slice(0, 20),
  };
}

// 📤 レシピ単体の書き出し。共有・移行用に 1 件だけを JSON 化する。
// レシピ本体はバックアップ内の項目と同一形式で、Webhook トリガーと
// スケジュールは含めない（取り込み先で改めて発行・登録が必要）。
// レシピが無ければ null。
export async function createRecipeExport(id: string, appVersion: string) {
  const record = await recipes.exportOne(id);
  if (!record) return null;
  return {
    schemaVersion: 1 as const,
    kind: "mojule.recipe" as const,
    exportedAt: new Date().toISOString(),
    appVersion,
    recipe: exportRecipeRecord(record),
    excluded: ["webhookTriggers", "schedules"],
  };
}

// 📥 レシピ単体の取り込み。形式検証に加え、モジュール接続と
// 版履歴の整合（対象 ID・版の重複）も通す。単体では項目を
// 黙って落とさず、不正なら全体を拒否する。
// 戻り値: 成功時は取り込み結果、形式不正は "invalid-format"、
// 接続不正は issues 配列。
export async function importRecipeExport(body: unknown) {
  const parsed = recipeExportSchema.safeParse(body);
  if (!parsed.success) return "invalid-format" as const;
  const record = parsed.data.recipe;
  const history = record.history || [];
  const versions = new Set<number>();
  for (const entry of history) {
    if (entry.recipe.id !== record.id || versions.has(entry.version))
      return "invalid-format" as const;
    versions.add(entry.version);
  }
  const issues = [
    ...validateRecipe(record),
    ...history.flatMap((entry) => validateRecipe(entry.recipe)),
  ];
  if (issues.length > 0) return { issues };
  return recipes.importOne({
    ...record,
    history:
      history.length > 0
        ? history
        : [
            {
              version: record.version,
              savedAt: record.updatedAt,
              source: "save" as const,
              recipe: {
                id: record.id,
                name: record.name,
                description: record.description,
                tags: record.tags || [],
                ...(record.timeoutMs !== undefined
                  ? { timeoutMs: record.timeoutMs }
                  : {}),
                nodes: record.nodes,
              },
            },
          ],
  });
}
