// 📜 実行履歴の保存ストア
// 保存先は RUN_HISTORY_FILE（既定: data/runs.json）。
// 保持は既定で最新 100 件まで・期間は無制限。件数上限
// （MOJULE_RUN_RETENTION_MAX）と保持日数（MOJULE_RUN_RETENTION_DAYS）は
// 環境変数で変えられ、どちらも 0 で無効化できる。整理は記録時・
// 復元時・起動時に行い、消えた件数はメタファイルとログに残す。
// 詳細には各ステップの入出力を含む。検索・集計・エクスポートは
// 同じ絞り込み条件を共有する。実行者（メンバー・API キー等）の
// 識別情報だけを履歴に残し、利用状況の集計に使う。

import { randomUUID } from "node:crypto";
import path from "node:path";
import type { RecipeResult } from "../shared/module";
import { createJsonStore } from "./store";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
} from "./keyword-search";
import type { KeywordField } from "./keyword-search";

const filePath =
  process.env.RUN_HISTORY_FILE || path.resolve(process.cwd(), "data/runs.json");

// 🧹 保持ポリシー。不正な値は黙って既定へ戻さず起動時に止める
// （設定ミスで履歴が消え続ける／増え続ける事態に気付けるように）。
function retentionEnv(name: string, fallback: number, max: number) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0 || value > max)
    throw new Error(`${name} must be an integer between 0 and ${max}`);
  return value;
}
// 📌 件数上限の上限はバックアップ復元の履歴件数上限（1000 件）にそろえる。
export const runRetention = {
  maxRuns: retentionEnv("MOJULE_RUN_RETENTION_MAX", 100, 1000),
  retentionDays: retentionEnv("MOJULE_RUN_RETENTION_DAYS", 0, 3650),
};
// 📄 一覧の既定ページ件数。保持上限を上げても応答が際限なく大きく
// ならないよう固定し、limit 指定（最大 1000 件）で広げられる。
const DEFAULT_LIST_LIMIT = 100;

// 📌 成否はレコードに持つ。status の無い旧レコードは、
// 成功した実行だけを保存していた頃のものなので success として扱う。
export type RunStatus = "success" | "failed";
// 📊 実行者の識別情報。ID・名前・接頭辞などの公開情報だけを持ち、
// トークン・パスワード等の秘密情報は含めない。名前は実行時点の
// スナップショットで、削除・失効後も集計で追えるようにする。
// actor の無い旧レコードは、起動経路（source）から分かる範囲だけ
// 補い、それ以外は「不明」として集計する（推測で帰属させない）。
export type RunActorKind =
  | "member"
  | "api_key"
  | "webhook"
  | "schedule"
  | "anonymous"
  | "unknown";
export type RunActor = {
  kind: RunActorKind;
  id?: string;
  name?: string;
  // 🔑 API キー・Webhook トリガーの公開接頭辞（生の値ではない）。
  prefix?: string;
  // 👥 メンバー実行時のロール（実行時点）。
  role?: string;
  // 🏢 メンバー・API キーの所属ワークスペース。集計の閲覧時に
  // 自分のワークスペース分だけへ絞るために使う。
  workspaceId?: string;
};
export type RunRecord = {
  id: string;
  recipeId: string;
  message: string;
  createdAt: string;
  status?: RunStatus;
  error?: string;
  // ⏱️ タイムアウトによる失敗だけ errorCode で区別する
  // （手動キャンセルは履歴自体に残さない）。
  errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  // 🪝 起動経路。Webhook トリガー・定期実行経由の実行だけ source と
  // 対応する ID を残し、通常実行（旧レコード含む）は付けない。
  source?: "webhook" | "schedule";
  triggerId?: string;
  scheduleId?: string;
  // 🕘 保存済みレシピの実行では、実行時点の版を残す。
  // 未保存レシピの実行と旧レコードには付けない。
  recipeVersion?: number;
  // 📊 実行者。導入前の旧レコードには付かない。
  actor?: RunActor;
  result: RecipeResult;
};

// 🔎 絞り込み条件。検証は shared/validation.ts のスキーマ側で行う。
export type RunFilter = {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべてを対象にする。
  match?:
    | "all"
    | "id"
    | "message"
    | "recipe"
    | "output"
    | "error"
    | "actor"
    | "module";
  recipeId?: string;
  excludeRecipeId?: string;
  status?: RunStatus;
  excludeStatus?: RunStatus;
  mode?: "demo" | "llm";
  excludeMode?: "demo" | "llm";
  actorKind?: RunActorKind;
  excludeActorKind?: RunActorKind;
  actorId?: string;
  actor?: string;
  source?: "direct" | "webhook" | "schedule";
  excludeSource?: "direct" | "webhook" | "schedule";
  errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  excludeErrorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  // 👥 実行者のロール・実行年（UTC）・入力文字数の範囲。
  role?: string;
  excludeRole?: string;
  createdYear?: number;
  excludeCreatedYear?: number;
  // 📊 成否×モードの複合区分・実行月（UTC）・出力／エラー文字数の範囲。
  resultKind?: RunResultKind;
  excludeResultKind?: RunResultKind;
  createdMonth?: number;
  excludeCreatedMonth?: number;
  minOutputLength?: number;
  maxOutputLength?: number;
  minErrorLength?: number;
  maxErrorLength?: number;
  minMessageLength?: number;
  maxMessageLength?: number;
  // 📊 起動経路×成否の実行区分・実行年月（UTC）・実行曜日（UTC）と、
  // ID／レシピID／実行者名の文字数範囲。
  originKind?: RunOriginKind;
  excludeOriginKind?: RunOriginKind;
  createdYearMonth?: string;
  excludeCreatedYearMonth?: string;
  createdWeekday?: number;
  excludeCreatedWeekday?: number;
  minIdLength?: number;
  maxIdLength?: number;
  minRecipeIdLength?: number;
  maxRecipeIdLength?: number;
  minActorNameLength?: number;
  maxActorNameLength?: number;
  // 📊 起動経路×成否×モードの詳細区分・実行日（UTC）と、
  // ID／レシピID／実行者名の合計・最長項目の文字数範囲。
  detailCategory?: RunDetailCategory;
  excludeDetailCategory?: RunDetailCategory;
  createdDay?: number;
  excludeCreatedDay?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  // 📊 詳細区分×レシピ版記録の有無の拡張区分・実行時（UTC）と、
  // ID／レシピID／実行者名の最短項目の文字数範囲。
  extendedCategory?: RunExtendedCategory;
  excludeExtendedCategory?: RunExtendedCategory;
  createdHour?: number;
  excludeCreatedHour?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 📊 拡張区分×実行者名の空白の有無の全区分・実行分（UTC）と、
  // ID／レシピID／実行者名の最長と最短の文字数差の範囲。
  fullCategory?: RunFullCategory;
  excludeFullCategory?: RunFullCategory;
  createdMinute?: number;
  excludeCreatedMinute?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 📊 全区分×エラー文の記録の有無の完全区分・実行秒（UTC）と、
  // ID／レシピID／実行者名の中央値項目、実行者名・入力の単語数の範囲。
  completeCategory?: RunCompleteCategory;
  excludeCompleteCategory?: RunCompleteCategory;
  createdSecond?: number;
  excludeCreatedSecond?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minActorNameWords?: number;
  maxActorNameWords?: number;
  minMessageWords?: number;
  maxMessageWords?: number;
  // ⚠️ エラー文・レシピ版の記録の有無。
  hasError?: boolean;
  hasRecipeVersion?: boolean;
  recipeVersion?: number;
  minDurationMs?: number;
  maxDurationMs?: number;
  // 🧩 使用モジュール（ステップに含まれるか）とステップ数の範囲。
  moduleId?: string;
  excludeModuleId?: string;
  minModules?: number;
  maxModules?: number;
  minSteps?: number;
  maxSteps?: number;
  order?: "newest" | "oldest";
  // 🔃 所要時間・ステップ数での並び替え。指定時は order より優先する。
  sort?:
    | "relevance"
    | "duration-desc"
    | "duration-asc"
    | "steps-desc"
    | "steps-asc"
    | "recipe-asc"
    | "recipe-desc"
    | "version-desc"
    | "version-asc"
    | "failed-first"
    | "success-first"
    | "message-length-asc"
    | "message-length-desc"
    | "modules-asc"
    | "modules-desc"
    | "result-kind"
    | "result-kind-desc"
    | "output-length-asc"
    | "output-length-desc"
    | "error-length-asc"
    | "error-length-desc"
    | "id-asc"
    | "id-desc"
    | "origin-kind"
    | "origin-kind-desc"
    | "created-year-month-asc"
    | "created-year-month-desc"
    | "created-weekday-asc"
    | "created-weekday-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "recipe-id-length-asc"
    | "recipe-id-length-desc"
    | "actor-name-length-asc"
    | "actor-name-length-desc"
    | "detail-category"
    | "detail-category-desc"
    | "created-day-asc"
    | "created-day-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "created-hour-asc"
    | "created-hour-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "full-category"
    | "full-category-desc"
    | "created-minute-asc"
    | "created-minute-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "complete-category"
    | "complete-category-desc"
    | "created-second-asc"
    | "created-second-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "actor-name-words-asc"
    | "actor-name-words-desc"
    | "message-words-asc"
    | "message-words-desc";
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};

// 📊 成否×モードの複合区分。順序は成功・デモ→成功・LLM→
// 失敗・デモ→失敗・LLM とする。
export type RunResultKind =
  | "success-demo"
  | "success-llm"
  | "failed-demo"
  | "failed-llm";

// 📊 起動経路×成否の実行区分。順序は通常・成功→通常・失敗→
// Webhook・成功→Webhook・失敗→定期実行・成功→定期実行・失敗とする。
export type RunOriginKind =
  | "direct-success"
  | "direct-failed"
  | "webhook-success"
  | "webhook-failed"
  | "schedule-success"
  | "schedule-failed";
const runOriginKinds: RunOriginKind[] = [
  "direct-success",
  "direct-failed",
  "webhook-success",
  "webhook-failed",
  "schedule-success",
  "schedule-failed",
];

// 📊 起動経路×成否×モードの詳細区分。順序は通常・成功・デモを
// 先に、起動経路→成否→モードの順に並べる。
export type RunDetailCategory =
  | "direct-success-demo"
  | "direct-success-llm"
  | "direct-failed-demo"
  | "direct-failed-llm"
  | "webhook-success-demo"
  | "webhook-success-llm"
  | "webhook-failed-demo"
  | "webhook-failed-llm"
  | "schedule-success-demo"
  | "schedule-success-llm"
  | "schedule-failed-demo"
  | "schedule-failed-llm";
// 📊 詳細区分×レシピ版記録の有無の拡張区分。詳細区分の順に、
// 版の記録あり・なしを並べる。
export type RunExtendedCategory =
  `${RunDetailCategory}-${"versioned" | "unversioned"}`;
const runDetailCategories: RunDetailCategory[] = [
  "direct-success-demo",
  "direct-success-llm",
  "direct-failed-demo",
  "direct-failed-llm",
  "webhook-success-demo",
  "webhook-success-llm",
  "webhook-failed-demo",
  "webhook-failed-llm",
  "schedule-success-demo",
  "schedule-success-llm",
  "schedule-failed-demo",
  "schedule-failed-llm",
];
const runExtendedCategories: RunExtendedCategory[] =
  runDetailCategories.flatMap((detailCategory) => [
    `${detailCategory}-versioned` as RunExtendedCategory,
    `${detailCategory}-unversioned` as RunExtendedCategory,
  ]);
// 📊 拡張区分×実行者名の空白の有無の全区分。拡張区分の順に、
// 空白あり（spaced）を空白なし（compact）より先に並べる。
export type RunFullCategory =
  `${RunExtendedCategory}-${"spaced" | "compact"}`;
const runFullCategories: RunFullCategory[] = runExtendedCategories.flatMap(
  (extendedCategory) => [
    `${extendedCategory}-spaced` as RunFullCategory,
    `${extendedCategory}-compact` as RunFullCategory,
  ],
);
// 📊 全区分×エラー文の記録の有無の完全区分。全区分の順に、
// エラー文の記録あり（with-error）を記録なし（without-error）より
// 先に並べる。
export type RunCompleteCategory =
  `${RunFullCategory}-${"with-error" | "without-error"}`;
const runCompleteCategories: RunCompleteCategory[] =
  runFullCategories.flatMap((fullCategory) => [
    `${fullCategory}-with-error` as RunCompleteCategory,
    `${fullCategory}-without-error` as RunCompleteCategory,
  ]);

export type RecipeRunStats = {
  recipeId: string;
  total: number;
  success: number;
  failed: number;
  successRate: number;
  lastRunAt: string;
  averageDurationMs: number;
  modes: { demo: number; llm: number };
};

// 📊 利用状況の集計。メンバー別・API キー別に、回数・成否・
// 成功率・平均所要時間・モード内訳・最終実行時刻を数える。
export type UsageBucket = {
  total: number;
  success: number;
  failed: number;
  successRate: number;
  averageDurationMs: number;
  lastRunAt: string | null;
  modes: { demo: number; llm: number };
};
export type MemberUsage = UsageBucket & {
  userId: string;
  name: string;
  role: string | null;
};
export type ApiKeyUsage = UsageBucket & {
  apiKeyId: string;
  name: string;
  prefix: string | null;
};
export type UsageSort =
  | "relevance"
  | "total-desc"
  | "total-asc"
  | "name-asc"
  | "name-desc"
  | "success-rate-desc"
  | "success-rate-asc"
  | "duration-desc"
  | "duration-asc"
  | "last-run-desc"
  | "last-run-asc"
  | "failed-desc"
  | "failed-asc"
  | "success-desc"
  | "success-asc"
  | "llm-desc"
  | "llm-asc"
  | "demo-desc"
  | "demo-asc"
  | "outcome"
  | "outcome-desc"
  | "name-length-asc"
  | "name-length-desc"
  | "llm-share-desc"
  | "llm-share-asc"
  | "category"
  | "category-desc"
  | "last-run-month-asc"
  | "last-run-month-desc"
  | "id-length-asc"
  | "id-length-desc"
  | "state-category"
  | "state-category-desc"
  | "last-run-weekday-asc"
  | "last-run-weekday-desc"
  | "last-run-day-asc"
  | "last-run-day-desc"
  | "total-length-asc"
  | "total-length-desc"
  | "longest-length-asc"
  | "longest-length-desc"
  | "detail-category"
  | "detail-category-desc"
  | "last-run-hour-asc"
  | "last-run-hour-desc"
  | "first-run-hour-asc"
  | "first-run-hour-desc"
  | "shortest-length-asc"
  | "shortest-length-desc"
  | "extended-category"
  | "extended-category-desc"
  | "last-run-minute-asc"
  | "last-run-minute-desc"
  | "first-run-minute-asc"
  | "first-run-minute-desc"
  | "length-spread-asc"
  | "length-spread-desc"
  | "full-category"
  | "full-category-desc"
  | "last-run-second-asc"
  | "last-run-second-desc"
  | "first-run-second-asc"
  | "first-run-second-desc"
  | "median-length-asc"
  | "median-length-desc"
  | "name-words-asc"
  | "name-words-desc";
// 📊 集計後の成否区分。全成功・成功と失敗の混在・全失敗。
export type UsageOutcome = "all-success" | "mixed" | "all-failed";
// 📊 集計後の複合区分。成否区分×モード構成（LLMのみ／
// LLMとデモの混在／デモのみ）の組み合わせ。
export type UsageCategory =
  | "all-success-llm-only"
  | "all-success-mixed-mode"
  | "all-success-demo-only"
  | "mixed-llm-only"
  | "mixed-mixed-mode"
  | "mixed-demo-only"
  | "all-failed-llm-only"
  | "all-failed-mixed-mode"
  | "all-failed-demo-only";
// 📊 複合区分の並び。全成功・混在・全失敗の順に、
// LLMのみ・混在・デモのみを並べる。
const usageCategories: UsageCategory[] = [
  "all-success-llm-only",
  "all-success-mixed-mode",
  "all-success-demo-only",
  "mixed-llm-only",
  "mixed-mixed-mode",
  "mixed-demo-only",
  "all-failed-llm-only",
  "all-failed-mixed-mode",
  "all-failed-demo-only",
];
// 📊 集計後の詳細状態区分。失敗の有無×LLM実行の有無×
// 回数（1回／2回以上）の組み合わせで、失敗なし・LLMあり・
// 2回以上を先に並べる。
export type UsageStateCategory =
  | "clean-llm-multiple"
  | "clean-llm-single"
  | "clean-demo-multiple"
  | "clean-demo-single"
  | "failed-llm-multiple"
  | "failed-llm-single"
  | "failed-demo-multiple"
  | "failed-demo-single";
const usageStateCategories: UsageStateCategory[] = [
  "clean-llm-multiple",
  "clean-llm-single",
  "clean-demo-multiple",
  "clean-demo-single",
  "failed-llm-multiple",
  "failed-llm-single",
  "failed-demo-multiple",
  "failed-demo-single",
];
// 📊 集計後の詳細区分。実行者種別（メンバー／API キー）×
// 詳細状態区分の組み合わせで、メンバー・失敗なし・LLMあり・
// 2回以上を先に並べる。
export type UsageDetailCategory =
  "member-clean-llm-multiple" |
  "member-clean-llm-single" |
  "member-clean-demo-multiple" |
  "member-clean-demo-single" |
  "member-failed-llm-multiple" |
  "member-failed-llm-single" |
  "member-failed-demo-multiple" |
  "member-failed-demo-single" |
  "api-key-clean-llm-multiple" |
  "api-key-clean-llm-single" |
  "api-key-clean-demo-multiple" |
  "api-key-clean-demo-single" |
  "api-key-failed-llm-multiple" |
  "api-key-failed-llm-single" |
  "api-key-failed-demo-multiple" |
  "api-key-failed-demo-single";
const usageDetailCategories: UsageDetailCategory[] = [
  "member-clean-llm-multiple",
  "member-clean-llm-single",
  "member-clean-demo-multiple",
  "member-clean-demo-single",
  "member-failed-llm-multiple",
  "member-failed-llm-single",
  "member-failed-demo-multiple",
  "member-failed-demo-single",
  "api-key-clean-llm-multiple",
  "api-key-clean-llm-single",
  "api-key-clean-demo-multiple",
  "api-key-clean-demo-single",
  "api-key-failed-llm-multiple",
  "api-key-failed-llm-single",
  "api-key-failed-demo-multiple",
  "api-key-failed-demo-single",
];
// 📊 集計後の拡張区分。詳細区分×名前の空白の有無の組み合わせで、
// 詳細区分の順に空白あり（spaced）を空白なし（compact）より先に並べる。
export type UsageExtendedCategory =
  `${UsageDetailCategory}-${"spaced" | "compact"}`;
const usageExtendedCategories: UsageExtendedCategory[] =
  usageDetailCategories.flatMap((detailCategory) => [
    `${detailCategory}-spaced` as UsageExtendedCategory,
    `${detailCategory}-compact` as UsageExtendedCategory,
  ]);
// 📊 集計後の全区分。拡張区分×ロール／公開接頭辞の記録の有無の
// 組み合わせで、拡張区分の順に記録あり（detail-recorded）を
// 記録なし（detail-missing）より先に並べる。
export type UsageFullCategory =
  `${UsageExtendedCategory}-${"detail-recorded" | "detail-missing"}`;
const usageFullCategories: UsageFullCategory[] =
  usageExtendedCategories.flatMap((extendedCategory) => [
    `${extendedCategory}-detail-recorded` as UsageFullCategory,
    `${extendedCategory}-detail-missing` as UsageFullCategory,
  ]);
// 🔎 利用状況の集計条件。期間以外の条件も実行記録へ適用してから
// 集計し、limit / offset はメンバー・API キーの各一覧へ適用する。
export type UsageQuery = {
  q?: string;
  // 🔎 キーワードの対象。省略時はすべてを対象にする。
  match?: "all" | "name" | "prefix" | "id" | "recipe" | "role";
  actorKind?: RunActorKind;
  excludeActorKind?: RunActorKind;
  source?: "direct" | "webhook" | "schedule";
  errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
  moduleId?: string;
  // 📊 集計後のメンバー・API キー一覧への回数範囲。
  minTotal?: number;
  maxTotal?: number;
  status?: RunStatus;
  excludeStatus?: RunStatus;
  mode?: "demo" | "llm";
  excludeMode?: "demo" | "llm";
  recipeId?: string;
  excludeRecipeId?: string;
  excludeSource?: "direct" | "webhook" | "schedule";
  excludeModuleId?: string;
  role?: string;
  excludeRole?: string;
  hasError?: boolean;
  hasRecipeVersion?: boolean;
  recipeVersion?: number;
  // 📊 集計後の各一覧への失敗数・成功率（%）・平均所要時間の範囲。
  minFailed?: number;
  maxFailed?: number;
  minSuccessRate?: number;
  maxSuccessRate?: number;
  minAverageDurationMs?: number;
  maxAverageDurationMs?: number;
  // 📊 集計後の成否区分・最終実行年（UTC）・成功数・名前文字数の範囲。
  outcome?: UsageOutcome;
  excludeOutcome?: UsageOutcome;
  lastRunYear?: number;
  excludeLastRunYear?: number;
  minSuccess?: number;
  maxSuccess?: number;
  minNameLength?: number;
  maxNameLength?: number;
  // 📊 集計後の複合区分・最終実行年月（UTC）・ID文字数・
  // LLM割合（%）の範囲。
  category?: UsageCategory;
  excludeCategory?: UsageCategory;
  lastRunMonth?: string;
  excludeLastRunMonth?: string;
  minIdLength?: number;
  maxIdLength?: number;
  minLlmShare?: number;
  maxLlmShare?: number;
  // 📊 集計後の詳細状態区分・最終実行曜日／日（UTC）・合計／
  // 最長項目（名前・ID・ロール／公開接頭辞）の文字数・
  // LLM／デモ実行回数の範囲。
  stateCategory?: UsageStateCategory;
  excludeStateCategory?: UsageStateCategory;
  lastRunWeekday?: number;
  excludeLastRunWeekday?: number;
  lastRunDay?: number;
  excludeLastRunDay?: number;
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  minLlmCount?: number;
  maxLlmCount?: number;
  minDemoCount?: number;
  maxDemoCount?: number;
  // 📊 集計後の詳細区分・最終／最初の実行時（UTC）・
  // 最短項目（名前・ID・ロール／公開接頭辞）の文字数の範囲。
  detailCategory?: UsageDetailCategory;
  excludeDetailCategory?: UsageDetailCategory;
  lastRunHour?: number;
  excludeLastRunHour?: number;
  firstRunHour?: number;
  excludeFirstRunHour?: number;
  minShortestLength?: number;
  maxShortestLength?: number;
  // 📊 集計後の拡張区分・最終／最初の実行分（UTC）・
  // 最長と最短項目の文字数差の範囲。
  extendedCategory?: UsageExtendedCategory;
  excludeExtendedCategory?: UsageExtendedCategory;
  lastRunMinute?: number;
  excludeLastRunMinute?: number;
  firstRunMinute?: number;
  excludeFirstRunMinute?: number;
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 📊 集計後の全区分・最終／最初の実行秒（UTC）・
  // 中央値項目（名前・ID・ロール／公開接頭辞の真ん中）の文字数・
  // 名前の単語数の範囲。
  fullCategory?: UsageFullCategory;
  excludeFullCategory?: UsageFullCategory;
  lastRunSecond?: number;
  excludeLastRunSecond?: number;
  firstRunSecond?: number;
  excludeFirstRunSecond?: number;
  minMedianLength?: number;
  maxMedianLength?: number;
  minNameWords?: number;
  maxNameWords?: number;
  sort?: UsageSort;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
};
export type UsageSummary = {
  period: { from: string | null; to: string | null };
  totals: UsageBucket;
  members: MemberUsage[];
  apiKeys: ApiKeyUsage[];
  // 📊 メンバー・API キーへ帰属しない実行（Webhook・定期実行・
  // 未ログイン・帰属不明）の内訳。
  unattributed: UsageBucket & {
    byKind: Array<{ kind: RunActorKind; total: number }>;
  };
  // 🔎 選択肢が絞り込みで消えないよう、期間・ワークスペースで
  // 絞った全件から数えた集計と、条件一致／全件の内訳件数。
  counts: {
    members: { total: number; totalAll: number };
    apiKeys: { total: number; totalAll: number };
    actorKinds: Array<{ kind: RunActorKind; count: number }>;
    statuses: Array<{ status: RunStatus; count: number }>;
    modes: Array<{ mode: "demo" | "llm"; count: number }>;
    sources: Array<{
      source: "direct" | "webhook" | "schedule";
      count: number;
    }>;
    errorCodes: Array<{
      errorCode: "TIMEOUT" | "CONCURRENCY_LIMIT";
      count: number;
    }>;
    recipes: Array<{ recipeId: string; count: number }>;
    modules: Array<{ moduleId: string; count: number }>;
    roles: Array<{ role: string; count: number }>;
    errorPresence: Array<{ hasError: boolean; count: number }>;
    versionPresence: Array<{
      hasRecipeVersion: boolean;
      count: number;
    }>;
    // 📊 集計後の成否区分・最終実行年の内訳（メンバー＋API キーの件数）。
    outcomes: Array<{ outcome: UsageOutcome; count: number }>;
    lastRunYears: Array<{ year: number; count: number }>;
    categories: Array<{ category: UsageCategory; count: number }>;
    lastRunMonths: Array<{ month: string; count: number }>;
    stateCategories: Array<{
      stateCategory: UsageStateCategory;
      count: number;
    }>;
    lastRunWeekdays: Array<{ weekday: number; count: number }>;
    lastRunDays: Array<{ day: number; count: number }>;
    detailCategories: Array<{
      detailCategory: UsageDetailCategory;
      count: number;
    }>;
    lastRunHours: Array<{ hour: number; count: number }>;
    firstRunHours: Array<{ hour: number; count: number }>;
    extendedCategories: Array<{
      extendedCategory: UsageExtendedCategory;
      count: number;
    }>;
    lastRunMinutes: Array<{ minute: number; count: number }>;
    firstRunMinutes: Array<{ minute: number; count: number }>;
    fullCategories: Array<{
      fullCategory: UsageFullCategory;
      count: number;
    }>;
    lastRunSeconds: Array<{ second: number; count: number }>;
    firstRunSeconds: Array<{ second: number; count: number }>;
  };
};

const store = createJsonStore<RunRecord[]>(filePath, () => []);

// 🧾 整理の記録。履歴本体とは別ファイルに、最後の整理と累計の
// 削除件数だけを残す（入力・出力などの中身は含めない）。
export type RunPruneSummary = {
  at: string;
  removed: number;
  removedByAge: number;
  removedByCount: number;
  kept: number;
};
type RunRetentionMeta = {
  totalPruned: number;
  lastPrune: RunPruneSummary | null;
};
const metaStore = createJsonStore<RunRetentionMeta>(
  `${filePath}.meta.json`,
  () => ({ totalPruned: 0, lastPrune: null }),
);

// 🧹 保持ポリシーの適用。期間切れを先に落とし、次に新しい順で
// 件数上限に収める。日時として読めない旧レコードは消さない。
function pruneRecords(records: RunRecord[], now = Date.now()) {
  const sorted = [...records].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  let removedByAge = 0;
  let kept = sorted;
  if (runRetention.retentionDays > 0) {
    const cutoff = now - runRetention.retentionDays * 24 * 60 * 60 * 1000;
    kept = sorted.filter((record) => {
      const created = Date.parse(record.createdAt);
      const expired = !Number.isNaN(created) && created < cutoff;
      if (expired) removedByAge += 1;
      return !expired;
    });
  }
  let removedByCount = 0;
  if (runRetention.maxRuns > 0 && kept.length > runRetention.maxRuns) {
    removedByCount = kept.length - runRetention.maxRuns;
    kept = kept.slice(0, runRetention.maxRuns);
  }
  return { kept, removedByAge, removedByCount };
}

// 🧾 整理で消えたことが分かるよう、メタファイルとサーバーログへ残す。
// 記録の失敗で本来の実行・復元を失敗させない（ベストエフォート）。
async function recordPrune(
  removedByAge: number,
  removedByCount: number,
  kept: number,
) {
  const removed = removedByAge + removedByCount;
  if (removed === 0) return;
  const summary: RunPruneSummary = {
    at: new Date().toISOString(),
    removed,
    removedByAge,
    removedByCount,
    kept,
  };
  console.info(
    `run history pruned: removed ${removed} (age ${removedByAge}, limit ${removedByCount}), kept ${kept}`,
  );
  try {
    const meta = await metaStore.read();
    await metaStore.write({
      totalPruned: (meta.totalPruned || 0) + removed,
      lastPrune: summary,
    });
  } catch (error) {
    console.error("run retention meta write failed:", error);
  }
}

function statusOf(record: RunRecord): RunStatus {
  return record.status === "failed" ? "failed" : "success";
}
function durationMsOf(record: RunRecord) {
  return (record.result?.steps || []).reduce(
    (sum, step) => sum + (step.durationMs || 0),
    0,
  );
}
function stepsOf(record: RunRecord) {
  return record.result?.steps || [];
}
// 🧩 実行で使われたモジュール。同じモジュールを複数回使っても
// 件数集計では 1 件として数えるため、重複を取り除いて返す。
function moduleIdsOf(record: RunRecord) {
  return [...new Set(stepsOf(record).map((step) => step.moduleId))];
}
// 🗓️ 実行年は UTC の年。日時として読めない旧レコードは対象外。
function createdYearOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCFullYear();
}
// 🔤 入力の文字数はコードポイント数で数える。
function messageLengthOf(record: RunRecord) {
  return [...(record.message || "")].length;
}
// 📊 成否×モードの複合区分。モード判定は件数集計とそろえ、
// llm 以外はデモとして扱う。
function resultKindOf(record: RunRecord): RunResultKind {
  const mode = record.result?.mode === "llm" ? "llm" : "demo";
  return `${statusOf(record)}-${mode}` as RunResultKind;
}
const resultKindRank = (record: RunRecord) =>
  ["success-demo", "success-llm", "failed-demo", "failed-llm"].indexOf(
    resultKindOf(record),
  );
// 🗓️ 実行月は UTC の月。日時として読めない旧レコードは対象外。
function createdMonthOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCMonth() + 1;
}
// 🔤 出力の文字数は、キーワード検索と同じく出力値をつないだ
// 文字列のコードポイント数。エラーが無い実行は 0 文字。
function outputLengthOf(record: RunRecord) {
  const output = Object.values(record.result?.output || {})
    .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
    .join(" ");
  return [...output].length;
}
function errorLengthOf(record: RunRecord) {
  return [...(record.error || "")].length;
}
// 📊 起動経路×成否の実行区分。起動経路は件数集計とそろえる。
function originKindOf(record: RunRecord): RunOriginKind {
  return `${sourceOf(record)}-${statusOf(record)}` as RunOriginKind;
}
const originKindRank = (record: RunRecord) =>
  runOriginKinds.indexOf(originKindOf(record));
// 🗓️ 実行年月は UTC の年月。日時として読めない旧レコードは対象外。
function createdYearMonthOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  if (Number.isNaN(created)) return null;
  const date = new Date(created);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}
// 🗓️ 実行曜日は UTC の曜日（日曜が 0）。読めない旧レコードは対象外。
function createdWeekdayOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCDay();
}
// 🔤 ID・レシピID・実行者名の文字数はコードポイント数。
// 実行者名の記録が無い実行は 0 文字として数える。
function idLengthOf(record: RunRecord) {
  return [...record.id].length;
}
function recipeIdLengthOf(record: RunRecord) {
  return [...record.recipeId].length;
}
function actorNameLengthOf(record: RunRecord) {
  return [...(actorOf(record).name || "")].length;
}
// 📊 起動経路×成否×モードの詳細区分。モード判定は件数集計と
// そろえ、llm 以外はデモとして扱う。
function detailCategoryOf(record: RunRecord): RunDetailCategory {
  const mode = record.result?.mode === "llm" ? "llm" : "demo";
  return `${sourceOf(record)}-${statusOf(record)}-${mode}` as RunDetailCategory;
}
const detailCategoryRank = (record: RunRecord) =>
  runDetailCategories.indexOf(detailCategoryOf(record));
// 🗓️ 実行日は UTC の日。日時として読めない旧レコードは対象外。
function createdDayOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCDate();
}
// 🔤 合計は ID・レシピID・実行者名の合計、最長項目はそのうち最長。
function totalLengthOf(record: RunRecord) {
  return (
    idLengthOf(record) + recipeIdLengthOf(record) + actorNameLengthOf(record)
  );
}
function longestLengthOf(record: RunRecord) {
  return Math.max(
    idLengthOf(record),
    recipeIdLengthOf(record),
    actorNameLengthOf(record),
  );
}
// 📊 拡張区分は詳細区分にレシピ版記録の有無を重ねる。
function extendedCategoryOf(record: RunRecord): RunExtendedCategory {
  return `${detailCategoryOf(record)}-${
    record.recipeVersion !== undefined ? "versioned" : "unversioned"
  }` as RunExtendedCategory;
}
const extendedCategoryRank = (record: RunRecord) =>
  runExtendedCategories.indexOf(extendedCategoryOf(record));
// 🗓️ 実行時は UTC の時。日時として読めない旧レコードは対象外。
function createdHourOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCHours();
}
// 🔤 最短項目は ID・レシピID・実行者名のうち最短。
// 実行者名の記録が無い実行は 0 文字になる。
function shortestLengthOf(record: RunRecord) {
  return Math.min(
    idLengthOf(record),
    recipeIdLengthOf(record),
    actorNameLengthOf(record),
  );
}
// 📊 全区分は拡張区分に実行者名の空白の有無を重ねる。
// 実行者名の記録が無い実行は空白なしとして数える。
function fullCategoryOf(record: RunRecord): RunFullCategory {
  return `${extendedCategoryOf(record)}-${
    /\s/.test(actorOf(record).name || "") ? "spaced" : "compact"
  }` as RunFullCategory;
}
const fullCategoryRank = (record: RunRecord) =>
  runFullCategories.indexOf(fullCategoryOf(record));
// 🗓️ 実行分は UTC の分。日時として読めない旧レコードは対象外。
function createdMinuteOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCMinutes();
}
// 🔤 文字数差は ID・レシピID・実行者名の最長と最短の差。
function lengthSpreadOf(record: RunRecord) {
  return longestLengthOf(record) - shortestLengthOf(record);
}
// 📊 完全区分は全区分にエラー文の記録の有無を重ねる。
// エラー文そのものは集計へ含めない。
function completeCategoryOf(record: RunRecord): RunCompleteCategory {
  return `${fullCategoryOf(record)}-${
    record.error ? "with-error" : "without-error"
  }` as RunCompleteCategory;
}
const completeCategoryRank = (record: RunRecord) =>
  runCompleteCategories.indexOf(completeCategoryOf(record));
// 🗓️ 実行秒は UTC の秒。日時として読めない旧レコードは対象外。
function createdSecondOf(record: RunRecord) {
  const created = Date.parse(record.createdAt);
  return Number.isNaN(created) ? null : new Date(created).getUTCSeconds();
}
// 🔤 中央値項目は ID・レシピID・実行者名の真ん中の文字数。
function medianLengthOf(record: RunRecord) {
  const lengths = [
    idLengthOf(record),
    recipeIdLengthOf(record),
    actorNameLengthOf(record),
  ].sort((a, b) => a - b);
  return lengths[1];
}
// 🔤 単語数は空白区切りで数える（空白だけは 0）。
function wordsOf(value: string) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}
function actorNameWordsOf(record: RunRecord) {
  return wordsOf(actorOf(record).name || "");
}
function messageWordsOf(record: RunRecord) {
  return wordsOf(record.message || "");
}
// 🔎 キーワードは複数語・引用句・除外語として解釈し、match で
// 対象を絞れる。すべて検索では成否・モード・起動経路・エラー種別・
// 各種 ID も拾う（従来の対象を落とさない）。
function runKeywordFields(
  record: RunRecord,
  match: RunFilter["match"],
): KeywordField[] {
  const actor = actorOf(record);
  const output = Object.values(record.result?.output || {})
    .map((value) => (typeof value === "string" ? value : JSON.stringify(value)))
    .join(" ");
  const fields: KeywordField[] = [
    { kind: "id", value: record.id.toLowerCase() },
    { kind: "message", value: record.message.toLowerCase() },
    { kind: "recipe", value: record.recipeId.toLowerCase() },
    { kind: "output", value: output.toLowerCase() },
    {
      kind: "error",
      value: [record.error || "", record.errorCode || ""]
        .join(" ")
        .toLowerCase(),
    },
    {
      kind: "actor",
      value: [
        actor.kind,
        actor.id || "",
        actor.name || "",
        actor.prefix || "",
        actor.role || "",
      ]
        .join(" ")
        .toLowerCase(),
    },
    ...moduleIdsOf(record).map((moduleId) => ({
      kind: "module",
      value: moduleId.toLowerCase(),
    })),
    { kind: "status", value: statusOf(record) },
    {
      kind: "mode",
      value: record.result?.mode === "llm" ? "llm" : "demo",
    },
    { kind: "source", value: sourceOf(record) },
    {
      kind: "trigger",
      value: [record.triggerId || "", record.scheduleId || ""]
        .join(" ")
        .toLowerCase(),
    },
  ];
  return !match || match === "all"
    ? fields
    : fields.filter((field) => field.kind === match);
}
// ⭐ 関連度はレシピ・入力・出力・エラー・実行者・使用モジュール・
// ID の順に一致を重く数える。
const runRelevanceWeights = {
  recipe: 40,
  message: 35,
  output: 30,
  error: 25,
  actor: 20,
  module: 15,
  id: 10,
  status: 5,
  mode: 5,
  source: 5,
  trigger: 5,
};
// 👤 実行者キーワードも複数語・引用句・除外語として解釈する。
function matchesActor(record: RunRecord, q: string) {
  return keywordTermsMatch(
    runKeywordFields(record, "actor"),
    parseKeywordTerms(q),
  );
}
// 🪝 起動経路。direct は Webhook・定期実行以外で、actor の無い
// 旧履歴も direct として扱う。
function sourceOf(record: RunRecord): "direct" | "webhook" | "schedule" {
  const kind = actorOf(record).kind;
  if (record.source === "webhook" || kind === "webhook") return "webhook";
  if (record.source === "schedule" || kind === "schedule") return "schedule";
  return "direct";
}
function applyFilter(records: RunRecord[], filter: RunFilter) {
  const direction = filter.order === "oldest" ? 1 : -1;
  const terms = parseKeywordTerms(filter.q);
  const relevanceOf = (record: RunRecord) =>
    keywordRelevanceScore(
      runKeywordFields(record, filter.match),
      terms,
      runRelevanceWeights,
    );
  return records
    .filter((record) => !filter.recipeId || record.recipeId === filter.recipeId)
    .filter(
      (record) =>
        !filter.excludeRecipeId || record.recipeId !== filter.excludeRecipeId,
    )
    .filter((record) => !filter.status || statusOf(record) === filter.status)
    .filter(
      (record) =>
        !filter.excludeStatus || statusOf(record) !== filter.excludeStatus,
    )
    .filter(
      (record) =>
        !filter.mode ||
        (record.result?.mode === "llm" ? "llm" : "demo") === filter.mode,
    )
    .filter(
      (record) =>
        !filter.excludeMode ||
        (record.result?.mode === "llm" ? "llm" : "demo") !==
          filter.excludeMode,
    )
    .filter(
      (record) => !filter.actorKind || actorOf(record).kind === filter.actorKind,
    )
    .filter(
      (record) =>
        !filter.excludeActorKind ||
        actorOf(record).kind !== filter.excludeActorKind,
    )
    .filter(
      (record) => !filter.actorId || actorOf(record).id === filter.actorId,
    )
    .filter((record) => !filter.actor || matchesActor(record, filter.actor))
    .filter((record) => !filter.source || sourceOf(record) === filter.source)
    .filter(
      (record) =>
        !filter.excludeSource || sourceOf(record) !== filter.excludeSource,
    )
    .filter(
      (record) => !filter.errorCode || record.errorCode === filter.errorCode,
    )
    .filter(
      (record) =>
        !filter.excludeErrorCode || record.errorCode !== filter.excludeErrorCode,
    )
    .filter((record) => !filter.role || actorOf(record).role === filter.role)
    .filter(
      (record) => !filter.excludeRole || actorOf(record).role !== filter.excludeRole,
    )
    .filter(
      (record) =>
        filter.createdYear === undefined ||
        createdYearOf(record) === filter.createdYear,
    )
    .filter(
      (record) =>
        filter.excludeCreatedYear === undefined ||
        createdYearOf(record) !== filter.excludeCreatedYear,
    )
    .filter(
      (record) =>
        !filter.resultKind || resultKindOf(record) === filter.resultKind,
    )
    .filter(
      (record) =>
        !filter.excludeResultKind ||
        resultKindOf(record) !== filter.excludeResultKind,
    )
    .filter(
      (record) =>
        filter.createdMonth === undefined ||
        createdMonthOf(record) === filter.createdMonth,
    )
    .filter(
      (record) =>
        filter.excludeCreatedMonth === undefined ||
        createdMonthOf(record) !== filter.excludeCreatedMonth,
    )
    .filter(
      (record) =>
        filter.minOutputLength === undefined ||
        outputLengthOf(record) >= filter.minOutputLength,
    )
    .filter(
      (record) =>
        filter.maxOutputLength === undefined ||
        outputLengthOf(record) <= filter.maxOutputLength,
    )
    .filter(
      (record) =>
        filter.minErrorLength === undefined ||
        errorLengthOf(record) >= filter.minErrorLength,
    )
    .filter(
      (record) =>
        filter.maxErrorLength === undefined ||
        errorLengthOf(record) <= filter.maxErrorLength,
    )
    .filter(
      (record) =>
        filter.minMessageLength === undefined ||
        messageLengthOf(record) >= filter.minMessageLength,
    )
    .filter(
      (record) =>
        filter.maxMessageLength === undefined ||
        messageLengthOf(record) <= filter.maxMessageLength,
    )
    .filter(
      (record) =>
        !filter.originKind || originKindOf(record) === filter.originKind,
    )
    .filter(
      (record) =>
        !filter.excludeOriginKind ||
        originKindOf(record) !== filter.excludeOriginKind,
    )
    .filter(
      (record) =>
        !filter.createdYearMonth ||
        createdYearMonthOf(record) === filter.createdYearMonth,
    )
    .filter(
      (record) =>
        !filter.excludeCreatedYearMonth ||
        createdYearMonthOf(record) !== filter.excludeCreatedYearMonth,
    )
    .filter(
      (record) =>
        filter.createdWeekday === undefined ||
        createdWeekdayOf(record) === filter.createdWeekday,
    )
    .filter(
      (record) =>
        filter.excludeCreatedWeekday === undefined ||
        createdWeekdayOf(record) !== filter.excludeCreatedWeekday,
    )
    .filter(
      (record) =>
        filter.minIdLength === undefined ||
        idLengthOf(record) >= filter.minIdLength,
    )
    .filter(
      (record) =>
        filter.maxIdLength === undefined ||
        idLengthOf(record) <= filter.maxIdLength,
    )
    .filter(
      (record) =>
        filter.minRecipeIdLength === undefined ||
        recipeIdLengthOf(record) >= filter.minRecipeIdLength,
    )
    .filter(
      (record) =>
        filter.maxRecipeIdLength === undefined ||
        recipeIdLengthOf(record) <= filter.maxRecipeIdLength,
    )
    .filter(
      (record) =>
        filter.minActorNameLength === undefined ||
        actorNameLengthOf(record) >= filter.minActorNameLength,
    )
    .filter(
      (record) =>
        filter.maxActorNameLength === undefined ||
        actorNameLengthOf(record) <= filter.maxActorNameLength,
    )
    .filter(
      (record) =>
        !filter.detailCategory ||
        detailCategoryOf(record) === filter.detailCategory,
    )
    .filter(
      (record) =>
        !filter.excludeDetailCategory ||
        detailCategoryOf(record) !== filter.excludeDetailCategory,
    )
    .filter(
      (record) =>
        filter.createdDay === undefined ||
        createdDayOf(record) === filter.createdDay,
    )
    .filter(
      (record) =>
        filter.excludeCreatedDay === undefined ||
        createdDayOf(record) !== filter.excludeCreatedDay,
    )
    .filter(
      (record) =>
        filter.minTotalLength === undefined ||
        totalLengthOf(record) >= filter.minTotalLength,
    )
    .filter(
      (record) =>
        filter.maxTotalLength === undefined ||
        totalLengthOf(record) <= filter.maxTotalLength,
    )
    .filter(
      (record) =>
        filter.minLongestLength === undefined ||
        longestLengthOf(record) >= filter.minLongestLength,
    )
    .filter(
      (record) =>
        filter.maxLongestLength === undefined ||
        longestLengthOf(record) <= filter.maxLongestLength,
    )
    .filter(
      (record) =>
        !filter.extendedCategory ||
        extendedCategoryOf(record) === filter.extendedCategory,
    )
    .filter(
      (record) =>
        !filter.excludeExtendedCategory ||
        extendedCategoryOf(record) !== filter.excludeExtendedCategory,
    )
    .filter(
      (record) =>
        filter.createdHour === undefined ||
        createdHourOf(record) === filter.createdHour,
    )
    .filter(
      (record) =>
        filter.excludeCreatedHour === undefined ||
        createdHourOf(record) !== filter.excludeCreatedHour,
    )
    .filter(
      (record) =>
        filter.minShortestLength === undefined ||
        shortestLengthOf(record) >= filter.minShortestLength,
    )
    .filter(
      (record) =>
        filter.maxShortestLength === undefined ||
        shortestLengthOf(record) <= filter.maxShortestLength,
    )
    .filter(
      (record) =>
        !filter.fullCategory || fullCategoryOf(record) === filter.fullCategory,
    )
    .filter(
      (record) =>
        !filter.excludeFullCategory ||
        fullCategoryOf(record) !== filter.excludeFullCategory,
    )
    .filter(
      (record) =>
        filter.createdMinute === undefined ||
        createdMinuteOf(record) === filter.createdMinute,
    )
    .filter(
      (record) =>
        filter.excludeCreatedMinute === undefined ||
        createdMinuteOf(record) !== filter.excludeCreatedMinute,
    )
    .filter(
      (record) =>
        filter.minLengthSpread === undefined ||
        lengthSpreadOf(record) >= filter.minLengthSpread,
    )
    .filter(
      (record) =>
        filter.maxLengthSpread === undefined ||
        lengthSpreadOf(record) <= filter.maxLengthSpread,
    )
    .filter(
      (record) =>
        !filter.completeCategory ||
        completeCategoryOf(record) === filter.completeCategory,
    )
    .filter(
      (record) =>
        !filter.excludeCompleteCategory ||
        completeCategoryOf(record) !== filter.excludeCompleteCategory,
    )
    .filter(
      (record) =>
        filter.createdSecond === undefined ||
        createdSecondOf(record) === filter.createdSecond,
    )
    .filter(
      (record) =>
        filter.excludeCreatedSecond === undefined ||
        createdSecondOf(record) !== filter.excludeCreatedSecond,
    )
    .filter(
      (record) =>
        filter.minMedianLength === undefined ||
        medianLengthOf(record) >= filter.minMedianLength,
    )
    .filter(
      (record) =>
        filter.maxMedianLength === undefined ||
        medianLengthOf(record) <= filter.maxMedianLength,
    )
    .filter(
      (record) =>
        filter.minActorNameWords === undefined ||
        actorNameWordsOf(record) >= filter.minActorNameWords,
    )
    .filter(
      (record) =>
        filter.maxActorNameWords === undefined ||
        actorNameWordsOf(record) <= filter.maxActorNameWords,
    )
    .filter(
      (record) =>
        filter.minMessageWords === undefined ||
        messageWordsOf(record) >= filter.minMessageWords,
    )
    .filter(
      (record) =>
        filter.maxMessageWords === undefined ||
        messageWordsOf(record) <= filter.maxMessageWords,
    )
    .filter(
      (record) =>
        filter.hasError === undefined ||
        Boolean(record.error) === filter.hasError,
    )
    .filter(
      (record) =>
        filter.hasRecipeVersion === undefined ||
        (record.recipeVersion !== undefined) === filter.hasRecipeVersion,
    )
    .filter(
      (record) =>
        filter.recipeVersion === undefined ||
        record.recipeVersion === filter.recipeVersion,
    )
    .filter(
      (record) =>
        filter.minDurationMs === undefined ||
        durationMsOf(record) >= filter.minDurationMs,
    )
    .filter(
      (record) =>
        filter.maxDurationMs === undefined ||
        durationMsOf(record) <= filter.maxDurationMs,
    )
    .filter(
      (record) =>
        !filter.moduleId || moduleIdsOf(record).includes(filter.moduleId),
    )
    .filter(
      (record) =>
        !filter.excludeModuleId ||
        !moduleIdsOf(record).includes(filter.excludeModuleId),
    )
    .filter(
      (record) =>
        filter.minModules === undefined ||
        moduleIdsOf(record).length >= filter.minModules,
    )
    .filter(
      (record) =>
        filter.maxModules === undefined ||
        moduleIdsOf(record).length <= filter.maxModules,
    )
    .filter(
      (record) =>
        filter.minSteps === undefined || stepsOf(record).length >= filter.minSteps,
    )
    .filter(
      (record) =>
        filter.maxSteps === undefined || stepsOf(record).length <= filter.maxSteps,
    )
    .filter((record) => !filter.from || record.createdAt >= filter.from)
    .filter((record) => !filter.to || record.createdAt <= filter.to)
    .filter(
      (record) =>
        !terms.length ||
        keywordTermsMatch(runKeywordFields(record, filter.match), terms),
    )
    .sort((a, b) => {
      // 🔃 所要時間・ステップ数順は同点なら新しい順で安定させる。
      const newest =
        b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
      switch (filter.sort) {
        case "relevance":
          return relevanceOf(b) - relevanceOf(a) || newest;
        case "recipe-asc":
          return a.recipeId.localeCompare(b.recipeId) || newest;
        case "recipe-desc":
          return b.recipeId.localeCompare(a.recipeId) || newest;
        // 📌 版の記録が無い実行は、どちらの向きでも後ろに置く。
        case "version-desc":
          return (b.recipeVersion ?? -1) - (a.recipeVersion ?? -1) || newest;
        case "version-asc":
          return (
            (a.recipeVersion ?? Number.MAX_SAFE_INTEGER) -
              (b.recipeVersion ?? Number.MAX_SAFE_INTEGER) || newest
          );
        case "duration-desc":
          return durationMsOf(b) - durationMsOf(a) || newest;
        case "duration-asc":
          return durationMsOf(a) - durationMsOf(b) || newest;
        case "steps-desc":
          return stepsOf(b).length - stepsOf(a).length || newest;
        case "steps-asc":
          return stepsOf(a).length - stepsOf(b).length || newest;
        case "failed-first":
          return (
            (statusOf(a) === "failed" ? 0 : 1) -
              (statusOf(b) === "failed" ? 0 : 1) || newest
          );
        case "success-first":
          return (
            (statusOf(a) === "success" ? 0 : 1) -
              (statusOf(b) === "success" ? 0 : 1) || newest
          );
        case "message-length-asc":
          return messageLengthOf(a) - messageLengthOf(b) || newest;
        case "message-length-desc":
          return messageLengthOf(b) - messageLengthOf(a) || newest;
        case "modules-asc":
          return moduleIdsOf(a).length - moduleIdsOf(b).length || newest;
        case "modules-desc":
          return moduleIdsOf(b).length - moduleIdsOf(a).length || newest;
        case "result-kind":
          return resultKindRank(a) - resultKindRank(b) || newest;
        case "result-kind-desc":
          return resultKindRank(b) - resultKindRank(a) || newest;
        case "output-length-asc":
          return outputLengthOf(a) - outputLengthOf(b) || newest;
        case "output-length-desc":
          return outputLengthOf(b) - outputLengthOf(a) || newest;
        case "error-length-asc":
          return errorLengthOf(a) - errorLengthOf(b) || newest;
        case "error-length-desc":
          return errorLengthOf(b) - errorLengthOf(a) || newest;
        case "id-asc":
          return a.id.localeCompare(b.id) || newest;
        case "id-desc":
          return b.id.localeCompare(a.id) || newest;
        case "origin-kind":
          return originKindRank(a) - originKindRank(b) || newest;
        case "origin-kind-desc":
          return originKindRank(b) - originKindRank(a) || newest;
        // 🗓️ 年月・曜日の記録が無い実行は、どちらの向きでも後ろ。
        case "created-year-month-asc":
          return (
            (createdYearMonthOf(a) || "9999-99").localeCompare(
              createdYearMonthOf(b) || "9999-99",
            ) || newest
          );
        case "created-year-month-desc":
          return (
            (createdYearMonthOf(b) || "").localeCompare(
              createdYearMonthOf(a) || "",
            ) || newest
          );
        case "created-weekday-asc":
          return (
            (createdWeekdayOf(a) ?? 7) - (createdWeekdayOf(b) ?? 7) || newest
          );
        case "created-weekday-desc":
          return (
            (createdWeekdayOf(b) ?? -1) - (createdWeekdayOf(a) ?? -1) ||
            newest
          );
        case "id-length-asc":
          return idLengthOf(a) - idLengthOf(b) || newest;
        case "id-length-desc":
          return idLengthOf(b) - idLengthOf(a) || newest;
        case "recipe-id-length-asc":
          return recipeIdLengthOf(a) - recipeIdLengthOf(b) || newest;
        case "recipe-id-length-desc":
          return recipeIdLengthOf(b) - recipeIdLengthOf(a) || newest;
        case "actor-name-length-asc":
          return actorNameLengthOf(a) - actorNameLengthOf(b) || newest;
        case "actor-name-length-desc":
          return actorNameLengthOf(b) - actorNameLengthOf(a) || newest;
        case "detail-category":
          return detailCategoryRank(a) - detailCategoryRank(b) || newest;
        case "detail-category-desc":
          return detailCategoryRank(b) - detailCategoryRank(a) || newest;
        // 🗓️ 日の記録が無い実行は、どちらの向きでも後ろ。
        case "created-day-asc":
          return (createdDayOf(a) ?? 32) - (createdDayOf(b) ?? 32) || newest;
        case "created-day-desc":
          return (createdDayOf(b) ?? 0) - (createdDayOf(a) ?? 0) || newest;
        case "total-length-asc":
          return totalLengthOf(a) - totalLengthOf(b) || newest;
        case "total-length-desc":
          return totalLengthOf(b) - totalLengthOf(a) || newest;
        case "longest-length-asc":
          return longestLengthOf(a) - longestLengthOf(b) || newest;
        case "longest-length-desc":
          return longestLengthOf(b) - longestLengthOf(a) || newest;
        case "extended-category":
          return extendedCategoryRank(a) - extendedCategoryRank(b) || newest;
        case "extended-category-desc":
          return extendedCategoryRank(b) - extendedCategoryRank(a) || newest;
        // 🗓️ 時の記録が無い実行は、どちらの向きでも後ろ。
        case "created-hour-asc":
          return (createdHourOf(a) ?? 24) - (createdHourOf(b) ?? 24) || newest;
        case "created-hour-desc":
          return (createdHourOf(b) ?? -1) - (createdHourOf(a) ?? -1) || newest;
        case "shortest-length-asc":
          return shortestLengthOf(a) - shortestLengthOf(b) || newest;
        case "shortest-length-desc":
          return shortestLengthOf(b) - shortestLengthOf(a) || newest;
        case "full-category":
          return fullCategoryRank(a) - fullCategoryRank(b) || newest;
        case "full-category-desc":
          return fullCategoryRank(b) - fullCategoryRank(a) || newest;
        // 🗓️ 分の記録が無い実行は、どちらの向きでも後ろ。
        case "created-minute-asc":
          return (
            (createdMinuteOf(a) ?? 60) - (createdMinuteOf(b) ?? 60) || newest
          );
        case "created-minute-desc":
          return (
            (createdMinuteOf(b) ?? -1) - (createdMinuteOf(a) ?? -1) || newest
          );
        case "length-spread-asc":
          return lengthSpreadOf(a) - lengthSpreadOf(b) || newest;
        case "length-spread-desc":
          return lengthSpreadOf(b) - lengthSpreadOf(a) || newest;
        case "complete-category":
          return completeCategoryRank(a) - completeCategoryRank(b) || newest;
        case "complete-category-desc":
          return completeCategoryRank(b) - completeCategoryRank(a) || newest;
        // 🗓️ 秒の記録が無い実行は、どちらの向きでも後ろ。
        case "created-second-asc":
          return (
            (createdSecondOf(a) ?? 60) - (createdSecondOf(b) ?? 60) || newest
          );
        case "created-second-desc":
          return (
            (createdSecondOf(b) ?? -1) - (createdSecondOf(a) ?? -1) || newest
          );
        case "median-length-asc":
          return medianLengthOf(a) - medianLengthOf(b) || newest;
        case "median-length-desc":
          return medianLengthOf(b) - medianLengthOf(a) || newest;
        case "actor-name-words-asc":
          return actorNameWordsOf(a) - actorNameWordsOf(b) || newest;
        case "actor-name-words-desc":
          return actorNameWordsOf(b) - actorNameWordsOf(a) || newest;
        case "message-words-asc":
          return messageWordsOf(a) - messageWordsOf(b) || newest;
        case "message-words-desc":
          return messageWordsOf(b) - messageWordsOf(a) || newest;
        default:
          return (
            direction *
            (a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
          );
      }
    })
    .map((record) => ({ ...record, status: statusOf(record) }));
}

// 📊 実行者の解決。actor が無い旧レコードは起動経路から分かる
// 範囲だけ補い（Webhook・定期実行は対応 ID つき）、それ以外は
// 不明とする。手編集等で形の違う actor が混ざっても集計を壊さず、
// 不明として扱う。
function actorOf(record: RunRecord): RunActor {
  const actor = record.actor;
  if (
    actor &&
    typeof actor === "object" &&
    ["member", "api_key", "webhook", "schedule", "anonymous"].includes(
      actor.kind,
    )
  )
    return actor;
  if (record.source === "webhook")
    return { kind: "webhook", id: record.triggerId };
  if (record.source === "schedule")
    return { kind: "schedule", id: record.scheduleId };
  return { kind: "unknown" };
}

type UsageAccumulator = UsageBucket & {
  duration: number;
  // 🗓️ 最初の実行時刻。集計後の絞り込み・並び替えだけに使い、
  // 応答へは含めない。
  firstRunAt: string | null;
};
function newUsageBucket(): UsageAccumulator {
  return {
    total: 0,
    success: 0,
    failed: 0,
    successRate: 0,
    averageDurationMs: 0,
    lastRunAt: null,
    modes: { demo: 0, llm: 0 },
    duration: 0,
    firstRunAt: null,
  };
}
function addToBucket(bucket: UsageAccumulator, record: RunRecord) {
  bucket.total += 1;
  bucket[statusOf(record)] += 1;
  if (record.result?.mode === "llm") bucket.modes.llm += 1;
  else bucket.modes.demo += 1;
  bucket.duration += durationMsOf(record);
  if (!bucket.lastRunAt || record.createdAt > bucket.lastRunAt)
    bucket.lastRunAt = record.createdAt;
  if (!bucket.firstRunAt || record.createdAt < bucket.firstRunAt)
    bucket.firstRunAt = record.createdAt;
}
function finishBucket(bucket: UsageAccumulator): UsageBucket {
  const { duration, firstRunAt, ...rest } = bucket;
  return {
    ...rest,
    successRate: bucket.total ? bucket.success / bucket.total : 0,
    averageDurationMs: bucket.total
      ? Math.round(duration / bucket.total)
      : 0,
  };
}

// 🧹 現在の保持ポリシーと、整理の累計・最後の整理の記録。
async function retentionInfo() {
  let meta: RunRetentionMeta = { totalPruned: 0, lastPrune: null };
  try {
    meta = await metaStore.read();
  } catch {
    // 🧾 メタが読めなくても履歴の閲覧自体は止めない。
  }
  return {
    maxRuns: runRetention.maxRuns,
    retentionDays: runRetention.retentionDays,
    totalPruned: meta.totalPruned || 0,
    lastPrune: meta.lastPrune ?? null,
  };
}

// 🔎 選択肢が絞り込みで消えないよう、件数集計は絞り込み前の
// 全件（保持済み履歴）から数える。
function runHistoryCounts(records: RunRecord[]) {
  const countWhere = (matches: (record: RunRecord) => boolean) =>
    records.filter(matches).length;
  const tally = (keysOf: (record: RunRecord) => string[]) => {
    const counts = new Map<string, number>();
    for (const record of records)
      for (const key of keysOf(record))
        counts.set(key, (counts.get(key) || 0) + 1);
    return [...counts.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
  };
  return {
    statuses: (["success", "failed"] as RunStatus[]).map((status) => ({
      status,
      count: countWhere((record) => statusOf(record) === status),
    })),
    modes: (["demo", "llm"] as const).map((mode) => ({
      mode,
      count: countWhere(
        (record) => (record.result?.mode === "llm" ? "llm" : "demo") === mode,
      ),
    })),
    sources: (["direct", "webhook", "schedule"] as const).map((source) => ({
      source,
      count: countWhere((record) => sourceOf(record) === source),
    })),
    actorKinds: (
      [
        "member",
        "api_key",
        "webhook",
        "schedule",
        "anonymous",
        "unknown",
      ] as RunActorKind[]
    ).map((kind) => ({
      kind,
      count: countWhere((record) => actorOf(record).kind === kind),
    })),
    errorCodes: (["TIMEOUT", "CONCURRENCY_LIMIT"] as const).map(
      (errorCode) => ({
        errorCode,
        count: countWhere((record) => record.errorCode === errorCode),
      }),
    ),
    recipes: tally((record) => [record.recipeId]).map(({ key, count }) => ({
      recipeId: key,
      count,
    })),
    modules: tally(moduleIdsOf).map(({ key, count }) => ({
      moduleId: key,
      count,
    })),
    // ⚠️ エラー文・レシピ版の記録の有無。
    errorPresence: [true, false].map((hasError) => ({
      hasError,
      count: countWhere((record) => Boolean(record.error) === hasError),
    })),
    versionPresence: [true, false].map((hasRecipeVersion) => ({
      hasRecipeVersion,
      count: countWhere(
        (record) => (record.recipeVersion !== undefined) === hasRecipeVersion,
      ),
    })),
    // 👥 ロール・実行年の集計。記録が無い実行は数えない。
    roles: tally((record) => {
      const role = actorOf(record).role;
      return role ? [role] : [];
    }).map(({ key, count }) => ({ role: key, count })),
    years: tally((record) => {
      const year = createdYearOf(record);
      return year === null ? [] : [String(year)];
    })
      .map(({ key, count }) => ({ year: Number(key), count }))
      .sort((a, b) => b.year - a.year),
    // 📊 複合区分・実行月の集計。月は記録がある実行だけ数える。
    resultKinds: (
      ["success-demo", "success-llm", "failed-demo", "failed-llm"] as const
    ).map((resultKind) => ({
      resultKind,
      count: countWhere((record) => resultKindOf(record) === resultKind),
    })),
    months: tally((record) => {
      const month = createdMonthOf(record);
      return month === null ? [] : [String(month)];
    })
      .map(({ key, count }) => ({ month: Number(key), count }))
      .sort((a, b) => a.month - b.month),
    // 📊 実行区分・実行年月・実行曜日の集計。
    // 年月・曜日は記録がある実行だけ数える。
    originKinds: runOriginKinds.map((originKind) => ({
      originKind,
      count: countWhere((record) => originKindOf(record) === originKind),
    })),
    yearMonths: tally((record) => {
      const yearMonth = createdYearMonthOf(record);
      return yearMonth === null ? [] : [yearMonth];
    })
      .map(({ key, count }) => ({ yearMonth: key, count }))
      .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth)),
    weekdays: tally((record) => {
      const weekday = createdWeekdayOf(record);
      return weekday === null ? [] : [String(weekday)];
    })
      .map(({ key, count }) => ({ weekday: Number(key), count }))
      .sort((a, b) => a.weekday - b.weekday),
    // 📊 詳細区分・実行日の集計。日は記録がある実行だけ数える。
    detailCategories: runDetailCategories.map((detailCategory) => ({
      detailCategory,
      count: countWhere(
        (record) => detailCategoryOf(record) === detailCategory,
      ),
    })),
    days: tally((record) => {
      const day = createdDayOf(record);
      return day === null ? [] : [String(day)];
    })
      .map(({ key, count }) => ({ day: Number(key), count }))
      .sort((a, b) => a.day - b.day),
    // 📊 拡張区分・実行時の集計。時は記録がある実行だけ数える。
    extendedCategories: runExtendedCategories.map((extendedCategory) => ({
      extendedCategory,
      count: countWhere(
        (record) => extendedCategoryOf(record) === extendedCategory,
      ),
    })),
    hours: tally((record) => {
      const hour = createdHourOf(record);
      return hour === null ? [] : [String(hour)];
    })
      .map(({ key, count }) => ({ hour: Number(key), count }))
      .sort((a, b) => a.hour - b.hour),
    // 📊 全区分・実行分の集計。分は記録がある実行だけ数える。
    fullCategories: runFullCategories.map((fullCategory) => ({
      fullCategory,
      count: countWhere(
        (record) => fullCategoryOf(record) === fullCategory,
      ),
    })),
    minutes: tally((record) => {
      const minute = createdMinuteOf(record);
      return minute === null ? [] : [String(minute)];
    })
      .map(({ key, count }) => ({ minute: Number(key), count }))
      .sort((a, b) => a.minute - b.minute),
    // 📊 完全区分・実行秒の集計。秒は記録がある実行だけ数える。
    // エラー文そのものは集計へ含めない。
    completeCategories: runCompleteCategories.map((completeCategory) => ({
      completeCategory,
      count: countWhere(
        (record) => completeCategoryOf(record) === completeCategory,
      ),
    })),
    seconds: tally((record) => {
      const second = createdSecondOf(record);
      return second === null ? [] : [String(second)];
    })
      .map(({ key, count }) => ({ second: Number(key), count }))
      .sort((a, b) => a.second - b.second),
  };
}

export const runs = {
  list: async (filter: RunFilter = {}) => {
    const all = await store.read();
    const filtered = applyFilter(all, filter);
    const offset = filter.offset || 0;
    const limit = filter.limit || DEFAULT_LIST_LIMIT;
    return {
      runs: filtered.slice(offset, offset + limit),
      total: filtered.length,
      totalAll: all.length,
      counts: runHistoryCounts(all),
      limit,
      offset,
      // 🧹 現在の保持ポリシーと整理の記録。画面表示にも使う。
      retention: await retentionInfo(),
    };
  },
  // 📤 エクスポートはページングせず、絞り込みに一致する全件を返す。
  export: async (filter: RunFilter = {}) =>
    applyFilter(await store.read(), filter),
  // 📊 レシピ単位の集計。絞り込み条件を反映したうえで数える。
  stats: async (filter: RunFilter = {}) => {
    const filtered = applyFilter(await store.read(), filter);
    const byRecipe = new Map<string, RecipeRunStats & { duration: number }>();
    for (const record of filtered) {
      const entry =
        byRecipe.get(record.recipeId) ||
        {
          recipeId: record.recipeId,
          total: 0,
          success: 0,
          failed: 0,
          successRate: 0,
          lastRunAt: record.createdAt,
          averageDurationMs: 0,
          modes: { demo: 0, llm: 0 },
          duration: 0,
        };
      entry.total += 1;
      entry[record.status] += 1;
      if (record.result?.mode === "llm") entry.modes.llm += 1;
      else entry.modes.demo += 1;
      entry.duration += durationMsOf(record);
      if (record.createdAt > entry.lastRunAt)
        entry.lastRunAt = record.createdAt;
      byRecipe.set(record.recipeId, entry);
    }
    const stats = [...byRecipe.values()]
      .map(({ duration, ...entry }) => ({
        ...entry,
        successRate: entry.total ? entry.success / entry.total : 0,
        averageDurationMs: entry.total
          ? Math.round(duration / entry.total)
          : 0,
      }))
      .sort((a, b) => b.total - a.total || a.recipeId.localeCompare(b.recipeId));
    return {
      stats,
      totals: {
        total: filtered.length,
        success: filtered.filter((r) => r.status === "success").length,
        failed: filtered.filter((r) => r.status === "failed").length,
      },
    };
  },
  // 📊 利用状況の集計（メンバー別・API キー別）。期間・キーワード・
  // 実行者種別・成否・モード・レシピで実行記録を絞ってから集計し、
  // ワークスペースが記録された実行は閲覧者のワークスペース分だけを
  // 数える（帰属不明・Webhook・定期実行・未ログインは従来の履歴と
  // 同じく全体を対象にし、内訳を unattributed に分けて返す）。
  // 選択肢用の集計は期間・ワークスペースだけを適用した全件から数える。
  usage: async (
    workspaceId: string,
    filter: UsageQuery = {},
  ): Promise<UsageSummary> => {
    const inPeriod = (await store.read())
      .filter((record) => !filter.from || record.createdAt >= filter.from)
      .filter((record) => !filter.to || record.createdAt <= filter.to)
      .filter((record) => {
        const actor = actorOf(record);
        return !actor.workspaceId || actor.workspaceId === workspaceId;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    // 🔎 キーワードは複数語・引用句・除外語として解釈し、
    // match で対象を絞れる。関連度は実行者ごとの最大値を残す。
    const terms = parseKeywordTerms(filter.q);
    const fieldsOf = (record: RunRecord): KeywordField[] => {
      const actor = actorOf(record);
      const fields: KeywordField[] = [
        { kind: "name", value: (actor.name || "").toLowerCase() },
        { kind: "prefix", value: (actor.prefix || "").toLowerCase() },
        { kind: "id", value: (actor.id || "").toLowerCase() },
        { kind: "recipe", value: record.recipeId.toLowerCase() },
        { kind: "role", value: (actor.role || "").toLowerCase() },
        { kind: "kind", value: actor.kind },
        { kind: "status", value: statusOf(record) },
        {
          kind: "mode",
          value: record.result?.mode === "llm" ? "llm" : "demo",
        },
      ];
      return !filter.match || filter.match === "all"
        ? fields
        : fields.filter((field) => field.kind === filter.match);
    };
    const relevanceWeights = {
      name: 40,
      prefix: 30,
      id: 25,
      recipe: 20,
      role: 15,
      kind: 10,
      status: 5,
      mode: 5,
    };
    const relevanceOf = (record: RunRecord) =>
      keywordRelevanceScore(fieldsOf(record), terms, relevanceWeights);
    const records = inPeriod.filter((record) => {
      const actor = actorOf(record);
      if (filter.actorKind && actor.kind !== filter.actorKind) return false;
      if (filter.excludeActorKind && actor.kind === filter.excludeActorKind)
        return false;
      if (filter.status && statusOf(record) !== filter.status) return false;
      if (filter.excludeStatus && statusOf(record) === filter.excludeStatus)
        return false;
      const mode = record.result?.mode === "llm" ? "llm" : "demo";
      if (filter.mode && mode !== filter.mode) return false;
      if (filter.excludeMode && mode === filter.excludeMode) return false;
      if (filter.recipeId && record.recipeId !== filter.recipeId)
        return false;
      if (filter.excludeRecipeId && record.recipeId === filter.excludeRecipeId)
        return false;
      if (filter.source && sourceOf(record) !== filter.source) return false;
      if (filter.excludeSource && sourceOf(record) === filter.excludeSource)
        return false;
      if (filter.errorCode && record.errorCode !== filter.errorCode)
        return false;
      if (filter.moduleId && !moduleIdsOf(record).includes(filter.moduleId))
        return false;
      if (
        filter.excludeModuleId &&
        moduleIdsOf(record).includes(filter.excludeModuleId)
      )
        return false;
      if (filter.role && actor.role !== filter.role) return false;
      if (filter.excludeRole && actor.role === filter.excludeRole)
        return false;
      if (
        filter.hasError !== undefined &&
        Boolean(record.error) !== filter.hasError
      )
        return false;
      if (
        filter.hasRecipeVersion !== undefined &&
        (record.recipeVersion !== undefined) !== filter.hasRecipeVersion
      )
        return false;
      if (
        filter.recipeVersion !== undefined &&
        record.recipeVersion !== filter.recipeVersion
      )
        return false;
      if (terms.length && !keywordTermsMatch(fieldsOf(record), terms))
        return false;
      return true;
    });
    const totals = newUsageBucket();
    const unattributed = newUsageBucket();
    const byKind = new Map<RunActorKind, number>();
    const members = new Map<
      string,
      UsageAccumulator & { name: string; role: string | null; relevance: number }
    >();
    const apiKeys = new Map<
      string,
      UsageAccumulator & {
        name: string;
        prefix: string | null;
        relevance: number;
      }
    >();
    for (const record of records) {
      const actor = actorOf(record);
      addToBucket(totals, record);
      if (actor.kind === "member" && actor.id) {
        // 👥 名前・ロールは新しい記録のスナップショットを優先する
        // （records は新しい順のため、初回だけ採用する）。
        const entry =
          members.get(actor.id) ||
          Object.assign(newUsageBucket(), {
            name: actor.name || actor.id,
            role: actor.role || null,
            relevance: 0,
          });
        addToBucket(entry, record);
        entry.relevance = Math.max(entry.relevance, relevanceOf(record));
        members.set(actor.id, entry);
      } else if (actor.kind === "api_key" && actor.id) {
        const entry =
          apiKeys.get(actor.id) ||
          Object.assign(newUsageBucket(), {
            name: actor.name || actor.id,
            prefix: actor.prefix || null,
            relevance: 0,
          });
        addToBucket(entry, record);
        entry.relevance = Math.max(entry.relevance, relevanceOf(record));
        apiKeys.set(actor.id, entry);
      } else {
        addToBucket(unattributed, record);
        byKind.set(actor.kind, (byKind.get(actor.kind) || 0) + 1);
      }
    }
    // 📊 集計後の成否区分と LLM 実行の割合。
    const outcomeOf = (entry: UsageBucket): UsageOutcome =>
      entry.failed === 0
        ? "all-success"
        : entry.success === 0
          ? "all-failed"
          : "mixed";
    const outcomeRank = (entry: UsageBucket) =>
      outcomeOf(entry) === "all-success"
        ? 0
        : outcomeOf(entry) === "mixed"
          ? 1
          : 2;
    const llmShare = (entry: UsageBucket) =>
      entry.total ? entry.modes.llm / entry.total : 0;
    const lastRunYearOf = (entry: UsageBucket) => {
      if (!entry.lastRunAt) return null;
      const year = new Date(entry.lastRunAt).getUTCFullYear();
      return Number.isNaN(year) ? null : year;
    };
    // 📊 複合区分と最終実行年月（UTC）。記録が無い・読めない
    // 日時は年月なしとして扱う。
    const categoryOf = (entry: UsageBucket): UsageCategory => {
      const mode =
        entry.modes.demo === 0
          ? "llm-only"
          : entry.modes.llm === 0
            ? "demo-only"
            : "mixed-mode";
      return `${outcomeOf(entry)}-${mode}` as UsageCategory;
    };
    const categoryRank = (entry: UsageBucket) =>
      usageCategories.indexOf(categoryOf(entry));
    const lastRunMonthOf = (entry: UsageBucket) => {
      if (!entry.lastRunAt) return null;
      const date = new Date(entry.lastRunAt);
      if (Number.isNaN(date.getTime())) return null;
      return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    };
    // 📊 詳細状態区分と最終実行曜日／日（UTC）。記録が無い・
    // 読めない日時は曜日・日なしとして扱う。
    const stateCategoryOf = (entry: UsageBucket): UsageStateCategory =>
      `${entry.failed === 0 ? "clean" : "failed"}-${
        entry.modes.llm > 0 ? "llm" : "demo"
      }-${entry.total >= 2 ? "multiple" : "single"}` as UsageStateCategory;
    const stateCategoryRank = (entry: UsageBucket) =>
      usageStateCategories.indexOf(stateCategoryOf(entry));
    const lastRunWeekdayOf = (entry: UsageBucket) => {
      if (!entry.lastRunAt) return null;
      const date = new Date(entry.lastRunAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCDay();
    };
    const lastRunDayOf = (entry: UsageBucket) => {
      if (!entry.lastRunAt) return null;
      const date = new Date(entry.lastRunAt);
      return Number.isNaN(date.getTime()) ? null : date.getUTCDate();
    };
    // 🔤 合計・最長項目の文字数（コードポイント数）。項目は
    // 名前・ID・ロール（メンバー）／公開接頭辞（API キー）で、
    // 記録が無い項目は 0 文字として数える。
    const lengthPartsOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => [entry.name, entry.id, entry.detail].map((value) => [...value].length);
    const totalLengthOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => lengthPartsOf(entry).reduce((sum, length) => sum + length, 0);
    const longestLengthOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => Math.max(...lengthPartsOf(entry));
    const shortestLengthOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => Math.min(...lengthPartsOf(entry));
    // 📊 詳細区分と最終／最初の実行時（UTC）。記録が無い・
    // 読めない日時は時なしとして扱う。
    const detailCategoryOf = (entry: UsageBucket & { kind: string }) =>
      `${entry.kind === "member" ? "member" : "api-key"}-${stateCategoryOf(entry)}` as UsageDetailCategory;
    const detailCategoryRank = (entry: UsageBucket & { kind: string }) =>
      usageDetailCategories.indexOf(detailCategoryOf(entry));
    const hourOf = (value: string | null) => {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.getUTCHours();
    };
    // 📊 拡張区分と最終／最初の実行分（UTC）・文字数差。
    // 記録が無い・読めない日時は分なしとして扱う。
    const extendedCategoryOf = (
      entry: UsageBucket & { kind: string; name: string },
    ) =>
      `${detailCategoryOf(entry)}-${/\s/.test(entry.name) ? "spaced" : "compact"}` as UsageExtendedCategory;
    const extendedCategoryRank = (
      entry: UsageBucket & { kind: string; name: string },
    ) => usageExtendedCategories.indexOf(extendedCategoryOf(entry));
    const minuteOf = (value: string | null) => {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.getUTCMinutes();
    };
    const lengthSpreadOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => longestLengthOf(entry) - shortestLengthOf(entry);
    // 📊 全区分と最終／最初の実行秒（UTC）・中央値項目の文字数・
    // 名前の単語数。記録が無い・読めない日時は秒なしとして扱い、
    // 単語数は空白区切りで数える（空白だけは 0）。
    const fullCategoryOf = (
      entry: UsageBucket & { kind: string; name: string; detail: string },
    ) =>
      `${extendedCategoryOf(entry)}-${entry.detail ? "detail-recorded" : "detail-missing"}` as UsageFullCategory;
    const fullCategoryRank = (
      entry: UsageBucket & { kind: string; name: string; detail: string },
    ) => usageFullCategories.indexOf(fullCategoryOf(entry));
    const secondOf = (value: string | null) => {
      if (!value) return null;
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? null : date.getUTCSeconds();
    };
    const medianLengthOf = (entry: {
      name: string;
      id: string;
      detail: string;
    }) => [...lengthPartsOf(entry)].sort((a, b) => a - b)[1];
    const nameWordsOf = (entry: { name: string }) =>
      entry.name.trim() ? entry.name.trim().split(/\s+/).length : 0;
    // 📌 既定は従来どおり回数の多い順。同点は名前順で安定させる。
    const compareUsage = <
      T extends UsageBucket & {
        name: string;
        id: string;
        detail: string;
        kind: string;
        firstRunAt: string | null;
        relevance: number;
      },
    >(
      a: T,
      b: T,
    ) => {
      switch (filter.sort) {
        case "relevance":
          return (
            b.relevance - a.relevance ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "failed-desc":
          return (
            b.failed - a.failed ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "failed-asc":
          return (
            a.failed - b.failed ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "total-asc":
          return a.total - b.total || a.name.localeCompare(b.name, "ja");
        case "name-asc":
          return a.name.localeCompare(b.name, "ja") || b.total - a.total;
        case "name-desc":
          return b.name.localeCompare(a.name, "ja") || b.total - a.total;
        case "success-rate-desc":
          return (
            b.successRate - a.successRate ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "success-rate-asc":
          return (
            a.successRate - b.successRate ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "duration-desc":
          return (
            b.averageDurationMs - a.averageDurationMs ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "duration-asc":
          return (
            a.averageDurationMs - b.averageDurationMs ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "last-run-desc":
          return (
            (b.lastRunAt || "").localeCompare(a.lastRunAt || "") ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "last-run-asc":
          return (
            (a.lastRunAt || "").localeCompare(b.lastRunAt || "") ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "success-desc":
          return b.success - a.success || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "success-asc":
          return a.success - b.success || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "llm-desc":
          return b.modes.llm - a.modes.llm || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "llm-asc":
          return a.modes.llm - b.modes.llm || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "demo-desc":
          return b.modes.demo - a.modes.demo || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "demo-asc":
          return a.modes.demo - b.modes.demo || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "outcome":
          return outcomeRank(a) - outcomeRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "outcome-desc":
          return outcomeRank(b) - outcomeRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "name-length-asc":
          return [...a.name].length - [...b.name].length || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "name-length-desc":
          return [...b.name].length - [...a.name].length || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "llm-share-desc":
          return llmShare(b) - llmShare(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "llm-share-asc":
          return llmShare(a) - llmShare(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "category":
          return categoryRank(a) - categoryRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "category-desc":
          return categoryRank(b) - categoryRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        // 📌 最終実行の記録が無いものは、どちらの向きでも後ろに置く。
        case "last-run-month-asc":
          return (
            (lastRunMonthOf(a) || "9999-99").localeCompare(
              lastRunMonthOf(b) || "9999-99",
            ) ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "last-run-month-desc":
          return (
            (lastRunMonthOf(b) || "").localeCompare(
              lastRunMonthOf(a) || "",
            ) ||
            b.total - a.total ||
            a.name.localeCompare(b.name, "ja")
          );
        case "id-length-asc":
          return [...a.id].length - [...b.id].length || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "id-length-desc":
          return [...b.id].length - [...a.id].length || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "state-category":
          return stateCategoryRank(a) - stateCategoryRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "state-category-desc":
          return stateCategoryRank(b) - stateCategoryRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        // 📌 最終実行の記録が無いものは、どちらの向きでも後ろに置く。
        case "last-run-weekday-asc":
          return (lastRunWeekdayOf(a) ?? 7) - (lastRunWeekdayOf(b) ?? 7) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-weekday-desc":
          return (lastRunWeekdayOf(b) ?? -1) - (lastRunWeekdayOf(a) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-day-asc":
          return (lastRunDayOf(a) ?? 32) - (lastRunDayOf(b) ?? 32) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-day-desc":
          return (lastRunDayOf(b) ?? 0) - (lastRunDayOf(a) ?? 0) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "total-length-asc":
          return totalLengthOf(a) - totalLengthOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "total-length-desc":
          return totalLengthOf(b) - totalLengthOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "longest-length-asc":
          return longestLengthOf(a) - longestLengthOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "longest-length-desc":
          return longestLengthOf(b) - longestLengthOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "detail-category":
          return detailCategoryRank(a) - detailCategoryRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "detail-category-desc":
          return detailCategoryRank(b) - detailCategoryRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        // 📌 最終／最初の実行の記録が無いものは、どちらの向きでも後ろに置く。
        case "last-run-hour-asc":
          return (hourOf(a.lastRunAt) ?? 24) - (hourOf(b.lastRunAt) ?? 24) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-hour-desc":
          return (hourOf(b.lastRunAt) ?? -1) - (hourOf(a.lastRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-hour-asc":
          return (hourOf(a.firstRunAt) ?? 24) - (hourOf(b.firstRunAt) ?? 24) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-hour-desc":
          return (hourOf(b.firstRunAt) ?? -1) - (hourOf(a.firstRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "shortest-length-asc":
          return shortestLengthOf(a) - shortestLengthOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "shortest-length-desc":
          return shortestLengthOf(b) - shortestLengthOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "extended-category":
          return extendedCategoryRank(a) - extendedCategoryRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "extended-category-desc":
          return extendedCategoryRank(b) - extendedCategoryRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        // 📌 最終／最初の実行の記録が無いものは、どちらの向きでも後ろに置く。
        case "last-run-minute-asc":
          return (minuteOf(a.lastRunAt) ?? 60) - (minuteOf(b.lastRunAt) ?? 60) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-minute-desc":
          return (minuteOf(b.lastRunAt) ?? -1) - (minuteOf(a.lastRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-minute-asc":
          return (minuteOf(a.firstRunAt) ?? 60) - (minuteOf(b.firstRunAt) ?? 60) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-minute-desc":
          return (minuteOf(b.firstRunAt) ?? -1) - (minuteOf(a.firstRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "length-spread-asc":
          return lengthSpreadOf(a) - lengthSpreadOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "length-spread-desc":
          return lengthSpreadOf(b) - lengthSpreadOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "full-category":
          return fullCategoryRank(a) - fullCategoryRank(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "full-category-desc":
          return fullCategoryRank(b) - fullCategoryRank(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        // 📌 最終／最初の実行の記録が無いものは、どちらの向きでも後ろに置く。
        case "last-run-second-asc":
          return (secondOf(a.lastRunAt) ?? 60) - (secondOf(b.lastRunAt) ?? 60) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "last-run-second-desc":
          return (secondOf(b.lastRunAt) ?? -1) - (secondOf(a.lastRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-second-asc":
          return (secondOf(a.firstRunAt) ?? 60) - (secondOf(b.firstRunAt) ?? 60) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "first-run-second-desc":
          return (secondOf(b.firstRunAt) ?? -1) - (secondOf(a.firstRunAt) ?? -1) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "median-length-asc":
          return medianLengthOf(a) - medianLengthOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "median-length-desc":
          return medianLengthOf(b) - medianLengthOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "name-words-asc":
          return nameWordsOf(a) - nameWordsOf(b) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        case "name-words-desc":
          return nameWordsOf(b) - nameWordsOf(a) || b.total - a.total || a.name.localeCompare(b.name, "ja");
        default:
          return b.total - a.total || a.name.localeCompare(b.name, "ja");
      }
    };
    // 📊 回数範囲は集計後の各一覧へ適用する（全体の集計は変えない）。
    const withinTotal = (
      entry: UsageBucket & {
        name: string;
        id: string;
        detail: string;
        kind: string;
        firstRunAt: string | null;
      },
    ) =>
      (filter.minTotal === undefined || entry.total >= filter.minTotal) &&
      (filter.maxTotal === undefined || entry.total <= filter.maxTotal) &&
      (filter.minFailed === undefined || entry.failed >= filter.minFailed) &&
      (filter.maxFailed === undefined || entry.failed <= filter.maxFailed) &&
      (filter.minSuccessRate === undefined ||
        entry.successRate * 100 >= filter.minSuccessRate) &&
      (filter.maxSuccessRate === undefined ||
        entry.successRate * 100 <= filter.maxSuccessRate) &&
      (filter.minAverageDurationMs === undefined ||
        entry.averageDurationMs >= filter.minAverageDurationMs) &&
      (filter.maxAverageDurationMs === undefined ||
        entry.averageDurationMs <= filter.maxAverageDurationMs) &&
      (!filter.outcome || outcomeOf(entry) === filter.outcome) &&
      (!filter.excludeOutcome || outcomeOf(entry) !== filter.excludeOutcome) &&
      (filter.lastRunYear === undefined ||
        lastRunYearOf(entry) === filter.lastRunYear) &&
      (filter.excludeLastRunYear === undefined ||
        lastRunYearOf(entry) !== filter.excludeLastRunYear) &&
      (filter.minSuccess === undefined || entry.success >= filter.minSuccess) &&
      (filter.maxSuccess === undefined || entry.success <= filter.maxSuccess) &&
      (filter.minNameLength === undefined ||
        [...entry.name].length >= filter.minNameLength) &&
      (filter.maxNameLength === undefined ||
        [...entry.name].length <= filter.maxNameLength) &&
      (!filter.category || categoryOf(entry) === filter.category) &&
      (!filter.excludeCategory ||
        categoryOf(entry) !== filter.excludeCategory) &&
      (!filter.lastRunMonth ||
        lastRunMonthOf(entry) === filter.lastRunMonth) &&
      (!filter.excludeLastRunMonth ||
        lastRunMonthOf(entry) !== filter.excludeLastRunMonth) &&
      (filter.minIdLength === undefined ||
        [...entry.id].length >= filter.minIdLength) &&
      (filter.maxIdLength === undefined ||
        [...entry.id].length <= filter.maxIdLength) &&
      (filter.minLlmShare === undefined ||
        llmShare(entry) * 100 >= filter.minLlmShare) &&
      (filter.maxLlmShare === undefined ||
        llmShare(entry) * 100 <= filter.maxLlmShare) &&
      (!filter.stateCategory ||
        stateCategoryOf(entry) === filter.stateCategory) &&
      (!filter.excludeStateCategory ||
        stateCategoryOf(entry) !== filter.excludeStateCategory) &&
      (filter.lastRunWeekday === undefined ||
        lastRunWeekdayOf(entry) === filter.lastRunWeekday) &&
      (filter.excludeLastRunWeekday === undefined ||
        lastRunWeekdayOf(entry) !== filter.excludeLastRunWeekday) &&
      (filter.lastRunDay === undefined ||
        lastRunDayOf(entry) === filter.lastRunDay) &&
      (filter.excludeLastRunDay === undefined ||
        lastRunDayOf(entry) !== filter.excludeLastRunDay) &&
      (filter.minTotalLength === undefined ||
        totalLengthOf(entry) >= filter.minTotalLength) &&
      (filter.maxTotalLength === undefined ||
        totalLengthOf(entry) <= filter.maxTotalLength) &&
      (filter.minLongestLength === undefined ||
        longestLengthOf(entry) >= filter.minLongestLength) &&
      (filter.maxLongestLength === undefined ||
        longestLengthOf(entry) <= filter.maxLongestLength) &&
      (filter.minLlmCount === undefined ||
        entry.modes.llm >= filter.minLlmCount) &&
      (filter.maxLlmCount === undefined ||
        entry.modes.llm <= filter.maxLlmCount) &&
      (filter.minDemoCount === undefined ||
        entry.modes.demo >= filter.minDemoCount) &&
      (filter.maxDemoCount === undefined ||
        entry.modes.demo <= filter.maxDemoCount) &&
      (!filter.detailCategory ||
        detailCategoryOf(entry) === filter.detailCategory) &&
      (!filter.excludeDetailCategory ||
        detailCategoryOf(entry) !== filter.excludeDetailCategory) &&
      (filter.lastRunHour === undefined ||
        hourOf(entry.lastRunAt) === filter.lastRunHour) &&
      (filter.excludeLastRunHour === undefined ||
        hourOf(entry.lastRunAt) !== filter.excludeLastRunHour) &&
      (filter.firstRunHour === undefined ||
        hourOf(entry.firstRunAt) === filter.firstRunHour) &&
      (filter.excludeFirstRunHour === undefined ||
        hourOf(entry.firstRunAt) !== filter.excludeFirstRunHour) &&
      (filter.minShortestLength === undefined ||
        shortestLengthOf(entry) >= filter.minShortestLength) &&
      (filter.maxShortestLength === undefined ||
        shortestLengthOf(entry) <= filter.maxShortestLength) &&
      (!filter.extendedCategory ||
        extendedCategoryOf(entry) === filter.extendedCategory) &&
      (!filter.excludeExtendedCategory ||
        extendedCategoryOf(entry) !== filter.excludeExtendedCategory) &&
      (filter.lastRunMinute === undefined ||
        minuteOf(entry.lastRunAt) === filter.lastRunMinute) &&
      (filter.excludeLastRunMinute === undefined ||
        minuteOf(entry.lastRunAt) !== filter.excludeLastRunMinute) &&
      (filter.firstRunMinute === undefined ||
        minuteOf(entry.firstRunAt) === filter.firstRunMinute) &&
      (filter.excludeFirstRunMinute === undefined ||
        minuteOf(entry.firstRunAt) !== filter.excludeFirstRunMinute) &&
      (filter.minLengthSpread === undefined ||
        lengthSpreadOf(entry) >= filter.minLengthSpread) &&
      (filter.maxLengthSpread === undefined ||
        lengthSpreadOf(entry) <= filter.maxLengthSpread) &&
      (!filter.fullCategory ||
        fullCategoryOf(entry) === filter.fullCategory) &&
      (!filter.excludeFullCategory ||
        fullCategoryOf(entry) !== filter.excludeFullCategory) &&
      (filter.lastRunSecond === undefined ||
        secondOf(entry.lastRunAt) === filter.lastRunSecond) &&
      (filter.excludeLastRunSecond === undefined ||
        secondOf(entry.lastRunAt) !== filter.excludeLastRunSecond) &&
      (filter.firstRunSecond === undefined ||
        secondOf(entry.firstRunAt) === filter.firstRunSecond) &&
      (filter.excludeFirstRunSecond === undefined ||
        secondOf(entry.firstRunAt) !== filter.excludeFirstRunSecond) &&
      (filter.minMedianLength === undefined ||
        medianLengthOf(entry) >= filter.minMedianLength) &&
      (filter.maxMedianLength === undefined ||
        medianLengthOf(entry) <= filter.maxMedianLength) &&
      (filter.minNameWords === undefined ||
        nameWordsOf(entry) >= filter.minNameWords) &&
      (filter.maxNameWords === undefined ||
        nameWordsOf(entry) <= filter.maxNameWords);
    const memberEntries = [...members.entries()]
      .map(([userId, entry]) => ({
        userId,
        id: userId,
        name: entry.name,
        detail: entry.role || "",
        kind: "member",
        firstRunAt: entry.firstRunAt,
        role: entry.role,
        relevance: entry.relevance,
        ...finishBucket(entry),
      }))
      .filter(withinTotal)
      .sort(compareUsage);
    const apiKeyEntries = [...apiKeys.entries()]
      .map(([apiKeyId, entry]) => ({
        apiKeyId,
        id: apiKeyId,
        name: entry.name,
        detail: entry.prefix || "",
        kind: "api_key",
        firstRunAt: entry.firstRunAt,
        prefix: entry.prefix,
        relevance: entry.relevance,
        ...finishBucket(entry),
      }))
      .filter(withinTotal)
      .sort(compareUsage);
    const offset = filter.offset || 0;
    const page = <T,>(entries: T[]) =>
      filter.limit === undefined
        ? entries.slice(offset)
        : entries.slice(offset, offset + filter.limit);
    // 🔎 全件側の内訳人数。期間・ワークスペースだけを適用する。
    const allMemberIds = new Set<string>();
    const allApiKeyIds = new Set<string>();
    for (const record of inPeriod) {
      const actor = actorOf(record);
      if (actor.kind === "member" && actor.id) allMemberIds.add(actor.id);
      if (actor.kind === "api_key" && actor.id) allApiKeyIds.add(actor.id);
    }
    const historyCounts = runHistoryCounts(inPeriod);
    // 📊 成否区分・最終実行年は集計後の内訳なので、期間・
    // ワークスペースだけを適用した全件を集計し直して数える。
    const allEntries = new Map<
      string,
      UsageAccumulator & { kind: string; name: string; detail: string }
    >();
    for (const record of inPeriod) {
      const actor = actorOf(record);
      if (
        (actor.kind !== "member" && actor.kind !== "api_key") ||
        !actor.id
      )
        continue;
      const key = `${actor.kind}:${actor.id}`;
      const entry =
        allEntries.get(key) ||
        Object.assign(newUsageBucket(), {
          kind: actor.kind,
          name: actor.name || actor.id,
          // 📌 ロール／公開接頭辞は新しい記録のスナップショットを
          // 優先する（inPeriod は新しい順のため、初回だけ採用する）。
          detail:
            actor.kind === "member"
              ? actor.role || ""
              : actor.prefix || "",
        });
      addToBucket(entry, record);
      allEntries.set(key, entry);
    }
    const allBuckets = [...allEntries.values()].map((entry) => ({
      ...finishBucket(entry),
      kind: entry.kind,
      name: entry.name,
      detail: entry.detail,
      firstRunAt: entry.firstRunAt,
    }));
    const actorKinds: RunActorKind[] = [
      "member",
      "api_key",
      "webhook",
      "schedule",
      "anonymous",
      "unknown",
    ];
    return {
      period: { from: filter.from || null, to: filter.to || null },
      totals: finishBucket(totals),
      members: page(memberEntries).map(
        ({ relevance, id, detail, kind, firstRunAt, ...entry }) => entry,
      ),
      apiKeys: page(apiKeyEntries).map(
        ({ relevance, id, detail, kind, firstRunAt, ...entry }) => entry,
      ),
      unattributed: {
        ...finishBucket(unattributed),
        byKind: [...byKind.entries()]
          .map(([kind, total]) => ({ kind, total }))
          .sort((a, b) => b.total - a.total),
      },
      counts: {
        members: {
          total: memberEntries.length,
          totalAll: allMemberIds.size,
        },
        apiKeys: {
          total: apiKeyEntries.length,
          totalAll: allApiKeyIds.size,
        },
        actorKinds: actorKinds.map((kind) => ({
          kind,
          count: inPeriod.filter((record) => actorOf(record).kind === kind)
            .length,
        })),
        statuses: (["success", "failed"] as RunStatus[]).map((status) => ({
          status,
          count: inPeriod.filter((record) => statusOf(record) === status)
            .length,
        })),
        modes: (["demo", "llm"] as const).map((mode) => ({
          mode,
          count: inPeriod.filter(
            (record) =>
              (record.result?.mode === "llm" ? "llm" : "demo") === mode,
          ).length,
        })),
        sources: historyCounts.sources,
        errorCodes: historyCounts.errorCodes,
        recipes: historyCounts.recipes,
        modules: historyCounts.modules,
        roles: [...new Set(inPeriod.map((r) => actorOf(r).role).filter(Boolean) as string[])]
          .sort()
          .map((role) => ({
            role,
            count: inPeriod.filter((r) => actorOf(r).role === role).length,
          })),
        errorPresence: historyCounts.errorPresence,
        versionPresence: historyCounts.versionPresence,
        outcomes: (
          ["all-success", "mixed", "all-failed"] as UsageOutcome[]
        ).map((outcome) => ({
          outcome,
          count: allBuckets.filter((entry) => outcomeOf(entry) === outcome)
            .length,
        })),
        lastRunYears: [
          ...new Set(
            allBuckets
              .map(lastRunYearOf)
              .filter((year): year is number => year !== null),
          ),
        ]
          .sort((a, b) => b - a)
          .map((year) => ({
            year,
            count: allBuckets.filter(
              (entry) => lastRunYearOf(entry) === year,
            ).length,
          })),
        categories: usageCategories.map((category) => ({
          category,
          count: allBuckets.filter(
            (entry) => categoryOf(entry) === category,
          ).length,
        })),
        lastRunMonths: [
          ...new Set(
            allBuckets
              .map(lastRunMonthOf)
              .filter((month): month is string => month !== null),
          ),
        ]
          .sort((a, b) => b.localeCompare(a))
          .map((month) => ({
            month,
            count: allBuckets.filter(
              (entry) => lastRunMonthOf(entry) === month,
            ).length,
          })),
        stateCategories: usageStateCategories.map((stateCategory) => ({
          stateCategory,
          count: allBuckets.filter(
            (entry) => stateCategoryOf(entry) === stateCategory,
          ).length,
        })),
        lastRunWeekdays: [
          ...new Set(
            allBuckets
              .map(lastRunWeekdayOf)
              .filter((weekday): weekday is number => weekday !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((weekday) => ({
            weekday,
            count: allBuckets.filter(
              (entry) => lastRunWeekdayOf(entry) === weekday,
            ).length,
          })),
        lastRunDays: [
          ...new Set(
            allBuckets
              .map(lastRunDayOf)
              .filter((day): day is number => day !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((day) => ({
            day,
            count: allBuckets.filter(
              (entry) => lastRunDayOf(entry) === day,
            ).length,
          })),
        detailCategories: usageDetailCategories.map((detailCategory) => ({
          detailCategory,
          count: allBuckets.filter(
            (entry) => detailCategoryOf(entry) === detailCategory,
          ).length,
        })),
        lastRunHours: [
          ...new Set(
            allBuckets
              .map((entry) => hourOf(entry.lastRunAt))
              .filter((hour): hour is number => hour !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((hour) => ({
            hour,
            count: allBuckets.filter(
              (entry) => hourOf(entry.lastRunAt) === hour,
            ).length,
          })),
        firstRunHours: [
          ...new Set(
            allBuckets
              .map((entry) => hourOf(entry.firstRunAt))
              .filter((hour): hour is number => hour !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((hour) => ({
            hour,
            count: allBuckets.filter(
              (entry) => hourOf(entry.firstRunAt) === hour,
            ).length,
          })),
        extendedCategories: usageExtendedCategories.map(
          (extendedCategory) => ({
            extendedCategory,
            count: allBuckets.filter(
              (entry) => extendedCategoryOf(entry) === extendedCategory,
            ).length,
          }),
        ),
        lastRunMinutes: [
          ...new Set(
            allBuckets
              .map((entry) => minuteOf(entry.lastRunAt))
              .filter((minute): minute is number => minute !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((minute) => ({
            minute,
            count: allBuckets.filter(
              (entry) => minuteOf(entry.lastRunAt) === minute,
            ).length,
          })),
        firstRunMinutes: [
          ...new Set(
            allBuckets
              .map((entry) => minuteOf(entry.firstRunAt))
              .filter((minute): minute is number => minute !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((minute) => ({
            minute,
            count: allBuckets.filter(
              (entry) => minuteOf(entry.firstRunAt) === minute,
            ).length,
          })),
        fullCategories: usageFullCategories.map((fullCategory) => ({
          fullCategory,
          count: allBuckets.filter(
            (entry) => fullCategoryOf(entry) === fullCategory,
          ).length,
        })),
        lastRunSeconds: [
          ...new Set(
            allBuckets
              .map((entry) => secondOf(entry.lastRunAt))
              .filter((second): second is number => second !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((second) => ({
            second,
            count: allBuckets.filter(
              (entry) => secondOf(entry.lastRunAt) === second,
            ).length,
          })),
        firstRunSeconds: [
          ...new Set(
            allBuckets
              .map((entry) => secondOf(entry.firstRunAt))
              .filter((second): second is number => second !== null),
          ),
        ]
          .sort((a, b) => a - b)
          .map((second) => ({
            second,
            count: allBuckets.filter(
              (entry) => secondOf(entry.firstRunAt) === second,
            ).length,
          })),
      },
    };
  },
  get: async (id: string) => {
    const record = (await store.read()).find((item) => item.id === id);
    return record ? { ...record, status: statusOf(record) } : null;
  },
  create: (
    recipeId: string,
    message: string,
    result: RecipeResult,
    outcome: {
      status?: RunStatus;
      error?: string;
      errorCode?: "TIMEOUT" | "CONCURRENCY_LIMIT";
      source?: "webhook" | "schedule";
      triggerId?: string;
      scheduleId?: string;
      recipeVersion?: number;
      actor?: RunActor;
    } = {},
  ) =>
    store.serialized(async () => {
      const records = await store.read();
      const record: RunRecord = {
        id: randomUUID(),
        recipeId,
        message,
        createdAt: new Date().toISOString(),
        status: outcome.status || "success",
        ...(outcome.error ? { error: outcome.error } : {}),
        ...(outcome.errorCode ? { errorCode: outcome.errorCode } : {}),
        ...(outcome.source ? { source: outcome.source } : {}),
        ...(outcome.triggerId ? { triggerId: outcome.triggerId } : {}),
        ...(outcome.scheduleId ? { scheduleId: outcome.scheduleId } : {}),
        ...(outcome.recipeVersion
          ? { recipeVersion: outcome.recipeVersion }
          : {}),
        ...(outcome.actor ? { actor: outcome.actor } : {}),
        result,
      };
      const pruned = pruneRecords([record, ...records]);
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      return record;
    }),
  // 💾 バックアップ復元用の一括取り込み。検証済みレコードだけを受け取り、
  // 保持ポリシー（件数・期間）は通常の記録と同じく守る。
  importMany: (
    records: RunRecord[],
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
        byId.set(record.id, { ...record, status: statusOf(record) });
      }
      const pruned = pruneRecords([...byId.values()]);
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      return { imported, overwritten, skipped };
    }),
  retention: retentionInfo,
  // 🧹 起動時の整理。ポリシーを変えて再起動した場合や、停止中に
  // 期間切れになった分を、次回の実行を待たずに片付ける。
  prune: (): Promise<RunPruneSummary | null> =>
    store.serialized(async () => {
      const records = await store.read();
      const pruned = pruneRecords(records);
      const removed = pruned.removedByAge + pruned.removedByCount;
      if (removed === 0) return null;
      await store.write(pruned.kept);
      await recordPrune(
        pruned.removedByAge,
        pruned.removedByCount,
        pruned.kept.length,
      );
      const meta = await metaStore.read().catch(() => null);
      return meta?.lastPrune ?? null;
    }),
};

// 📤 CSV 変換。表計算ソフトの数式として解釈されないよう、
// 先頭が = + - @ やタブのセルにはシングルクォートを付ける。
function csvCell(value: unknown) {
  let text =
    value === null || value === undefined
      ? ""
      : typeof value === "string"
        ? value
        : JSON.stringify(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function runsToCsv(records: RunRecord[]) {
  const header = [
    "id",
    "createdAt",
    "recipeId",
    "recipeVersion",
    "status",
    "mode",
    "message",
    "output",
    "error",
    "errorCode",
    "durationMs",
    "steps",
    "source",
    "actorKind",
    "actorName",
  ];
  const rows = records.map((record) =>
    [
      record.id,
      record.createdAt,
      record.recipeId,
      record.recipeVersion ?? "",
      statusOf(record),
      record.result?.mode || "",
      record.message,
      record.result?.output?.markdown ?? record.result?.output ?? "",
      record.error || "",
      record.errorCode || "",
      durationMsOf(record),
      record.result?.steps?.length || 0,
      record.source || "",
      actorOf(record).kind,
      actorOf(record).name || "",
    ]
      .map(csvCell)
      .join(","),
  );
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}
