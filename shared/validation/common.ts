// ✅ リクエスト入力のスキーマ（共通・レシピ本体）
// HTTP 層が受け取る JSON は、必ずここのスキーマを通してから扱う。
// 上限値（文字数・ノード数）は API の公開仕様の一部として固定する。

import { z } from "zod";

// 🧩 モジュール ID はドット区切りの小文字識別子に限る。
export const moduleId = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/);

// 📖 レシピ ID は保存時とパス参照時で同じ規則にする。保存時だけ緩いと、
// 作成できたのに GET / PUT / DELETE / run で到達できないレシピが生まれる。
export const recipeIdPattern = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

// 🏷️ タグは前後の空白を落とし、大文字小文字を区別せず重複を取り除く。
// 件数・文字数の上限は API の公開仕様として固定する。
export const MAX_RECIPE_TAGS = 10;
export const MAX_RECIPE_TAG_LENGTH = 40;
export const recipeTagsSchema = z
  .array(z.string().trim().min(1).max(MAX_RECIPE_TAG_LENGTH))
  .max(MAX_RECIPE_TAGS)
  .transform((tags) => {
    const seen = new Set<string>();
    return tags.filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  })
  .default([]);

// ⏱️ レシピ実行のタイムアウト。0 は無制限の明示指定で、
// 設定する場合は 100 ミリ秒〜1 時間。省略時はサーバー既定に従う。
export const RECIPE_TIMEOUT_MIN_MS = 100;
export const RECIPE_TIMEOUT_MAX_MS = 3_600_000;
export const recipeTimeoutSchema = z
  .number()
  .int()
  .refine(
    (value) =>
      value === 0 ||
      (value >= RECIPE_TIMEOUT_MIN_MS && value <= RECIPE_TIMEOUT_MAX_MS),
    "timeoutMs must be 0 or between 100 and 3600000",
  );

export const recipeSchema = z
  .object({
    id: z.string().min(1).max(120).regex(recipeIdPattern),
    name: z.string().min(1).max(160),
    description: z.string().max(500),
    tags: recipeTagsSchema,
    timeoutMs: recipeTimeoutSchema.optional(),
    nodes: z
      .array(
        z.object({
          id: z.string().min(1).max(120),
          moduleId,
          config: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .min(1)
      .max(24),
  })
  // 🔑 ノード ID の重複は接続検証では拾いきれないため、スキーマ側でも弾く。
  .superRefine((recipe, context) => {
    const ids = new Set<string>();
    for (const [index, node] of recipe.nodes.entries()) {
      if (ids.has(node.id))
        context.addIssue({
          code: "custom",
          path: ["nodes", index, "id"],
          message: "node id must be unique",
        });
      ids.add(node.id);
    }
  });

export const runRequestSchema = z.object({
  message: z.string().trim().min(1, "message is required").max(12000),
  recipe: recipeSchema.optional(),
});

export const recipeIdSchema = z.string().min(1).max(120).regex(recipeIdPattern);

// 🕘 版番号は 1 以上の整数。パス文字列のまま検証し、数値へ変換して返す。
export const recipeVersionSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/)
  .transform((value) => Number(value));

// 📜 実行履歴の検索条件。クエリ文字列はすべて文字列で届くため、
// 数値は coerce し、日時は ISO 形式として検証してから比較に使う。
export const isoDateTime = z
  .string()
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), "invalid datetime")
  .transform((value) => new Date(value).toISOString());
// ✅ 真偽クエリは "true" / "false" の文字列だけを受け付ける。
export const booleanQuery = z
  .enum(["true", "false"])
  .transform((value) => value === "true");
