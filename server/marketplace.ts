// 🏪 マーケットプレイスのカタログ
// 同梱カタログに、環境変数で明示した場合だけ外部カタログを統合する。
// 外部カタログは knowledge.fetch と同じ取得基盤（許可ドメイン制・
// SSRF 対策・サイズ上限・タイムアウト）を通し、項目ごとに検証する。
// 外部モジュールのコード取得・実行はせず、メタデータ表示と
// 既存モジュールへの対応付けまでを行う。取得や検証に失敗した場合は
// 同梱カタログだけで動作を続ける。
// 検索は ID・名前・説明・作者・タグを対象にした部分一致で行う。

import { z } from "zod";
import type {
  MarketplaceCatalogStatus,
  MarketplaceModule,
  MarketplaceResponse,
} from "../shared/marketplace";
import { fetchExternalText } from "./fetch";
import { listModules } from "./modules";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

const SAMPLES = "https://github.com/mojuleagent/mojule-sample-modules";
const CORE = "https://github.com/mojuleagent/mojule";

type BundledModule = Omit<
  MarketplaceModule,
  "moduleId" | "source" | "available"
>;

const catalog: BundledModule[] = [
  {
    id: "input.message",
    name: "ユーザー入力",
    version: "1.0.0",
    category: "input",
    description: "ユーザーの指示をレシピへ渡します。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["core", "input"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [{ name: "text", type: "text", description: "入力テキスト" }],
  },
  {
    id: "text.context",
    name: "コンテキスト付与",
    version: "1.0.0",
    category: "knowledge",
    description: "背景コンテキストを追加します。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["knowledge", "context"],
    inputs: [
      {
        name: "text",
        type: "text",
        required: true,
        description: "元のテキスト",
      },
    ],
    outputs: [{ name: "text", type: "text", description: "追加後のテキスト" }],
  },
  {
    id: "ai.respond",
    name: "AI応答",
    version: "1.0.0",
    category: "reasoning",
    description: "接続済みLLMまたはデモエンジンで回答します。",
    author: "mojuleagent",
    license: "MIT",
    repository: CORE,
    tags: ["core", "llm", "reasoning"],
    inputs: [
      { name: "text", type: "text", required: true, description: "質問" },
    ],
    outputs: [{ name: "answer", type: "text", description: "回答" }],
  },
  {
    id: "output.markdown",
    name: "Markdown出力",
    version: "1.0.0",
    category: "output",
    description: "回答を表示用テキストにします。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["core", "output", "markdown"],
    inputs: [
      { name: "answer", type: "text", required: true, description: "回答" },
    ],
    outputs: [{ name: "markdown", type: "text", description: "表示結果" }],
  },
  {
    id: "text.summarize",
    name: "要約",
    version: "1.0.0",
    category: "transform",
    description: "入力文の先頭文を使う決定的な要約です。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["text", "summary", "transform"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [{ name: "summary", type: "text", description: "要約" }],
  },
  {
    id: "text.keyword-extract",
    name: "キーワード抽出",
    version: "1.0.0",
    category: "transform",
    description: "入力から簡易キーワードを抽出します。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["text", "keywords", "transform"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [{ name: "keywords", type: "text", description: "キーワード" }],
  },
  {
    id: "knowledge.glossary",
    name: "用語集コンテキスト",
    version: "1.0.0",
    category: "knowledge",
    description: "設定した用語集を入力へ付加します。",
    author: "mojuleagent",
    license: "MIT",
    repository: SAMPLES,
    tags: ["knowledge", "glossary", "context"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [{ name: "text", type: "text", description: "拡張入力" }],
  },
  {
    id: "control.branch",
    name: "条件分岐",
    version: "1.0.0",
    category: "control",
    description: "条件で真/偽を判定し、後段へ流すテキストを切り替えます。",
    author: "mojuleagent",
    license: "MIT",
    repository: CORE,
    tags: ["control", "branch", "condition"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [
      { name: "text", type: "text", description: "分岐後のテキスト" },
      { name: "branch", type: "text", description: "true または false" },
      { name: "matched", type: "json", description: "条件に一致したか" },
    ],
  },
  {
    id: "knowledge.fetch",
    name: "外部データ取得",
    version: "1.0.0",
    category: "knowledge",
    description: "許可ドメインの URL からテキストを取得し、入力へ付加します。",
    author: "mojuleagent",
    license: "MIT",
    repository: CORE,
    tags: ["knowledge", "fetch", "url", "external"],
    inputs: [
      { name: "text", type: "text", required: true, description: "入力" },
    ],
    outputs: [
      { name: "text", type: "text", description: "取得結果を付加した入力" },
      { name: "source", type: "text", description: "取得元 URL（クエリ除く）" },
      { name: "status", type: "json", description: "HTTP ステータス" },
    ],
  },
];

// 📌 外部カタログ設定。URL を明示したときだけ取得し、取得先ドメインは
// MOJULE_FETCH_ALLOWED_HOSTS への明示も必要（取得基盤の許可リスト制）。
const externalCatalogUrl = (
  process.env.MOJULE_MARKETPLACE_CATALOG_URL || ""
).trim();
export const marketplaceExternalEnabled = externalCatalogUrl.length > 0;

function boundedEnv(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return value;
}

// 🕒 外部カタログのキャッシュ保持時間。検索のたびに外部へ出ないための上限で、
// 0 ならキャッシュしない。失敗結果は短時間だけ保持して再試行の間隔を空ける。
const cacheTtlMs = boundedEnv(
  "MOJULE_MARKETPLACE_CACHE_TTL_MS",
  300_000,
  0,
  3_600_000,
);
const failureCacheTtlMs = Math.min(cacheTtlMs, 30_000);

// ✅ 設定ミスは起動時に表面化させる。URL 自体はエラー文へ出さない
// （クエリにトークンが入っている可能性があるため）。
if (marketplaceExternalEnabled) {
  let parsed: URL;
  try {
    parsed = new URL(externalCatalogUrl);
  } catch {
    throw new Error("MOJULE_MARKETPLACE_CATALOG_URL must be a valid URL");
  }
  if (!["http:", "https:"].includes(parsed.protocol))
    throw new Error("MOJULE_MARKETPLACE_CATALOG_URL must use http or https");
  if (parsed.username || parsed.password)
    throw new Error(
      "MOJULE_MARKETPLACE_CATALOG_URL must not contain credentials",
    );
  if (externalCatalogUrl.length > 2048)
    throw new Error("MOJULE_MARKETPLACE_CATALOG_URL is too long");
}

// 🔎 外部カタログ形式（schemaVersion 1）。
// 未知フィールドは項目ごと拒否し、コード配布に使える形へ広げない。
const portSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(64)
      .regex(/^[A-Za-z][A-Za-z0-9_-]*$/),
    type: z.enum(["text", "json"]),
    required: z.boolean().optional(),
    description: z.string().trim().min(1).max(300),
  })
  .strict();

const repositorySchema = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return (
        ["http:", "https:"].includes(parsed.protocol) &&
        !parsed.username &&
        !parsed.password
      );
    } catch {
      return false;
    }
  }, "repository must be an http/https URL without credentials");

const externalModuleSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/),
    moduleId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
      .optional(),
    name: z.string().trim().min(1).max(120),
    version: z
      .string()
      .trim()
      .max(64)
      .regex(/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/),
    category: z.enum([
      "input",
      "knowledge",
      "reasoning",
      "transform",
      "control",
      "output",
    ]),
    description: z.string().trim().min(1).max(1000),
    author: z.string().trim().min(1).max(120),
    license: z.string().trim().min(1).max(64),
    repository: repositorySchema,
    tags: z
      .array(z.string().trim().min(1).max(48))
      .max(20)
      .default([]),
    inputs: z.array(portSchema).max(20).default([]),
    outputs: z.array(portSchema).max(20).default([]),
  })
  .strict();

const externalCatalogSchema = z
  .object({
    schemaVersion: z.literal(1),
    modules: z.array(z.unknown()).max(200),
  })
  .strict();

type ExternalCatalog = {
  modules: MarketplaceModule[];
  status: MarketplaceCatalogStatus;
};

let cachedExternal: { expiresAt: number; value: ExternalCatalog } | null =
  null;
let pendingExternal: Promise<ExternalCatalog> | null = null;

function registeredModuleIds() {
  return new Set(listModules().map((module) => module.id));
}

function bundledModules(): MarketplaceModule[] {
  const registered = registeredModuleIds();
  return catalog.map((item) => ({
    ...item,
    moduleId: item.id,
    source: "bundled",
    available: registered.has(item.id),
  }));
}

// 🧹 検証を通った項目だけを取り込む。同梱 ID との衝突や外部カタログ内の
// 重複は、同梱・先行項目を優先して後続を捨てる（なりすまし・上書き防止）。
function parseExternalCatalog(
  text: string,
  source: string,
): ExternalCatalog {
  const parsed = externalCatalogSchema.safeParse(JSON.parse(text));
  if (!parsed.success) throw new Error("外部カタログの形式が不正です");
  const registered = registeredModuleIds();
  const seen = new Set(catalog.map((item) => item.id));
  const modules: MarketplaceModule[] = [];
  let rejectedCount = 0;
  for (const raw of parsed.data.modules) {
    const item = externalModuleSchema.safeParse(raw);
    if (!item.success || seen.has(item.data.id)) {
      rejectedCount += 1;
      continue;
    }
    seen.add(item.data.id);
    modules.push({
      ...item.data,
      source: "external",
      available: Boolean(
        item.data.moduleId && registered.has(item.data.moduleId),
      ),
    });
  }
  return {
    modules,
    status: {
      external: "ok",
      externalCount: modules.length,
      rejectedCount,
      fetchedAt: new Date().toISOString(),
      source,
    },
  };
}

async function loadExternalCatalog(): Promise<ExternalCatalog> {
  if (!marketplaceExternalEnabled)
    return {
      modules: [],
      status: { external: "disabled", externalCount: 0, rejectedCount: 0 },
    };
  const now = Date.now();
  if (cachedExternal && cachedExternal.expiresAt > now)
    return cachedExternal.value;
  if (pendingExternal) return pendingExternal;
  pendingExternal = (async () => {
    try {
      const fetched = await fetchExternalText(externalCatalogUrl);
      const value = parseExternalCatalog(fetched.text, fetched.source);
      cachedExternal = { expiresAt: Date.now() + cacheTtlMs, value };
      return value;
    } catch {
      // 🛟 取得・形式の失敗では同梱カタログへ倒す。詳細や URL は返さない。
      const value: ExternalCatalog = {
        modules: [],
        status: { external: "failed", externalCount: 0, rejectedCount: 0 },
      };
      cachedExternal = {
        expiresAt: Date.now() + failureCacheTtlMs,
        value,
      };
      return value;
    } finally {
      pendingExternal = null;
    }
  })();
  return pendingExternal;
}

// 🔎 マーケットプレイス一覧の絞り込み条件。検証は
// shared/validation.ts が担う。
export type MarketplaceListMatch =
  | "all"
  | "name"
  | "description"
  | "id"
  | "category"
  | "tag"
  | "author";
export type MarketplaceShape =
  | "multi-multi"
  | "multi-single"
  | "multi-none"
  | "single-multi"
  | "single-single"
  | "single-none"
  | "none-multi"
  | "none-single"
  | "none-none";
export type MarketplaceProfile =
  | "bundled-available"
  | "bundled-unavailable"
  | "external-available"
  | "external-unavailable";
export type MarketplaceDetailCategory =
  | "bundled-available-tagged"
  | "bundled-available-untagged"
  | "bundled-unavailable-tagged"
  | "bundled-unavailable-untagged"
  | "external-available-tagged"
  | "external-available-untagged"
  | "external-unavailable-tagged"
  | "external-unavailable-untagged";
export type MarketplaceExtendedCategory =
  | "bundled-available-tagged-linked"
  | "bundled-available-tagged-unlinked"
  | "bundled-available-untagged-linked"
  | "bundled-available-untagged-unlinked"
  | "bundled-unavailable-tagged-linked"
  | "bundled-unavailable-tagged-unlinked"
  | "bundled-unavailable-untagged-linked"
  | "bundled-unavailable-untagged-unlinked"
  | "external-available-tagged-linked"
  | "external-available-tagged-unlinked"
  | "external-available-untagged-linked"
  | "external-available-untagged-unlinked"
  | "external-unavailable-tagged-linked"
  | "external-unavailable-tagged-unlinked"
  | "external-unavailable-untagged-linked"
  | "external-unavailable-untagged-unlinked";
export type MarketplaceFullCategory =
  | "bundled-available-tagged-linked-spaced"
  | "bundled-available-tagged-linked-compact"
  | "bundled-available-tagged-unlinked-spaced"
  | "bundled-available-tagged-unlinked-compact"
  | "bundled-available-untagged-linked-spaced"
  | "bundled-available-untagged-linked-compact"
  | "bundled-available-untagged-unlinked-spaced"
  | "bundled-available-untagged-unlinked-compact"
  | "bundled-unavailable-tagged-linked-spaced"
  | "bundled-unavailable-tagged-linked-compact"
  | "bundled-unavailable-tagged-unlinked-spaced"
  | "bundled-unavailable-tagged-unlinked-compact"
  | "bundled-unavailable-untagged-linked-spaced"
  | "bundled-unavailable-untagged-linked-compact"
  | "bundled-unavailable-untagged-unlinked-spaced"
  | "bundled-unavailable-untagged-unlinked-compact"
  | "external-available-tagged-linked-spaced"
  | "external-available-tagged-linked-compact"
  | "external-available-tagged-unlinked-spaced"
  | "external-available-tagged-unlinked-compact"
  | "external-available-untagged-linked-spaced"
  | "external-available-untagged-linked-compact"
  | "external-available-untagged-unlinked-spaced"
  | "external-available-untagged-unlinked-compact"
  | "external-unavailable-tagged-linked-spaced"
  | "external-unavailable-tagged-linked-compact"
  | "external-unavailable-tagged-unlinked-spaced"
  | "external-unavailable-tagged-unlinked-compact"
  | "external-unavailable-untagged-linked-spaced"
  | "external-unavailable-untagged-linked-compact"
  | "external-unavailable-untagged-unlinked-spaced"
  | "external-unavailable-untagged-unlinked-compact";
export type MarketplaceCompleteCategory =
  `${MarketplaceFullCategory}-description-${"spaced" | "compact"}`;
export type MarketplaceListQuery = {
  q?: string;
  category?: MarketplaceModule["category"];
  // 🚫 除外カテゴリ（このカテゴリの項目を除く）。
  excludeCategory?: MarketplaceModule["category"];
  tags?: string[];
  // 🚫 除外タグ（いずれかを含む項目を除く）。
  excludeTags?: string[];
  source?: MarketplaceModule["source"];
  available?: boolean;
  // 🔎 キーワードの対象。省略時はすべて（作者・ライセンス等を含む）。
  match?: MarketplaceListMatch;
  // ✍️ 作者の完全一致。
  author?: string;
  // 🚫 除外作者（この作者の項目を除く）。
  excludeAuthor?: string;
  // 📜 ライセンスの完全一致と除外ライセンス。
  license?: string;
  excludeLicense?: string;
  // 🏷️ タグの有無。
  hasTags?: boolean;
  // 🏷️ 版の完全一致と除外版。
  version?: string;
  excludeVersion?: string;
  // 🚫 除外出所。
  excludeSource?: MarketplaceModule["source"];
  // 🔗 対応モジュールへの対応付けの有無。
  hasModuleId?: boolean;
  // 📌 必須入力ポートの有無。
  hasRequiredInput?: boolean;
  // 🔢 入力／出力・必須入力ポート数と名前／説明文字数の範囲。
  minInputs?: number;
  maxInputs?: number;
  minOutputs?: number;
  maxOutputs?: number;
  minRequiredInputs?: number;
  maxRequiredInputs?: number;
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  // 🔢 タグ数とポート総数（入力＋出力）の範囲。
  minTags?: number;
  maxTags?: number;
  minPorts?: number;
  maxPorts?: number;
  // 🧩 複合区分（出所×追加可否）と除外。
  profile?: MarketplaceProfile;
  excludeProfile?: MarketplaceProfile;
  // 🔢 ID・作者・最長タグの文字数、任意入力・text／json ポート数の範囲。
  minIdLength?: number;
  maxIdLength?: number;
  minAuthorLength?: number;
  maxAuthorLength?: number;
  minLongestTagLength?: number;
  maxLongestTagLength?: number;
  minOptionalInputs?: number;
  maxOptionalInputs?: number;
  minTextPorts?: number;
  maxTextPorts?: number;
  minJsonPorts?: number;
  maxJsonPorts?: number;
  // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
  shape?: MarketplaceShape;
  excludeShape?: MarketplaceShape;
  // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
  minTotalPortNameLength?: number;
  maxTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  maxTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
  maxLongestPortDescriptionLength?: number;
  // 🧩 詳細区分（出所×追加可否×タグの有無）と除外。
  detailCategory?: MarketplaceDetailCategory;
  excludeDetailCategory?: MarketplaceDetailCategory;
  // 🔢 名前・説明・ID の合計／最長項目の文字数範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  // 🧩 拡張区分（詳細区分×対応付けの有無）と除外。
  extendedCategory?: MarketplaceExtendedCategory;
  excludeExtendedCategory?: MarketplaceExtendedCategory;
  // 🔢 IDの区分数（ドット区切り）と除外。
  idSegments?: number;
  excludeIdSegments?: number;
  // 🔢 名前・説明・ID の最短項目の文字数範囲。
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外。
  fullCategory?: MarketplaceFullCategory;
  excludeFullCategory?: MarketplaceFullCategory;
  // 🔢 IDの最初／最後の区分の文字数と除外（日時記録が無い代替）。
  idFirstSegmentLength?: number;
  excludeIdFirstSegmentLength?: number;
  idLastSegmentLength?: number;
  excludeIdLastSegmentLength?: number;
  // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 完全区分（全区分×説明の空白の有無）と除外。
  completeCategory?: MarketplaceCompleteCategory;
  excludeCompleteCategory?: MarketplaceCompleteCategory;
  // 🔢 カテゴリ・版の文字数と除外（日時記録が無い代替）。
  categoryLength?: number;
  excludeCategoryLength?: number;
  versionLength?: number;
  excludeVersionLength?: number;
  // 🔤 名前・説明・ID の中央値項目の文字数範囲。
  minMedianLength?: number;
  maxMedianLength?: number;
  // 🔤 名前・説明の単語数の範囲。
  minNameWords?: number;
  maxNameWords?: number;
  minDescriptionWords?: number;
  maxDescriptionWords?: number;
  sort?:
    | "catalog"
    | "relevance"
    | "name-asc"
    | "name-desc"
    | "category"
    | "id-asc"
    | "id-desc"
    | "author-asc"
    | "author-desc"
    | "tags-asc"
    | "tags-desc"
    | "ports-asc"
    | "ports-desc"
    | "category-desc"
    | "license-asc"
    | "license-desc"
    | "version-asc"
    | "version-desc"
    | "inputs-asc"
    | "inputs-desc"
    | "outputs-asc"
    | "outputs-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "description-length-asc"
    | "description-length-desc"
    | "required-inputs-asc"
    | "required-inputs-desc"
    | "available-first"
    | "unavailable-first"
    | "bundled-first"
    | "external-first"
    | "linked-first"
    | "unlinked-first"
    | "profile"
    | "profile-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "author-length-asc"
    | "author-length-desc"
    | "longest-tag-asc"
    | "longest-tag-desc"
    | "optional-inputs-asc"
    | "optional-inputs-desc"
    | "text-ports-asc"
    | "text-ports-desc"
    | "json-ports-asc"
    | "json-ports-desc"
    | "shape"
    | "shape-desc"
    | "total-port-name-asc"
    | "total-port-name-desc"
    | "total-port-description-asc"
    | "total-port-description-desc"
    | "longest-port-description-asc"
    | "longest-port-description-desc"
    | "detail-category"
    | "detail-category-desc"
    | "total-length-asc"
    | "total-length-desc"
    | "longest-length-asc"
    | "longest-length-desc"
    | "extended-category"
    | "extended-category-desc"
    | "id-segments-asc"
    | "id-segments-desc"
    | "shortest-length-asc"
    | "shortest-length-desc"
    | "full-category"
    | "full-category-desc"
    | "id-first-segment-length-asc"
    | "id-first-segment-length-desc"
    | "id-last-segment-length-asc"
    | "id-last-segment-length-desc"
    | "length-spread-asc"
    | "length-spread-desc"
    | "complete-category"
    | "complete-category-desc"
    | "category-length-asc"
    | "category-length-desc"
    | "version-length-asc"
    | "version-length-desc"
    | "median-length-asc"
    | "median-length-desc"
    | "name-words-asc"
    | "name-words-desc"
    | "description-words-asc"
    | "description-words-desc";
};

// 🔎 キーワード対象の項目を集める。
function marketplaceSearchFields(
  item: MarketplaceModule,
  match: MarketplaceListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "id", value: item.id.toLowerCase() },
    ...(item.moduleId
      ? [{ kind: "id", value: item.moduleId.toLowerCase() }]
      : []),
    { kind: "name", value: item.name.toLowerCase() },
    { kind: "description", value: item.description.toLowerCase() },
    { kind: "author", value: item.author.toLowerCase() },
    { kind: "category", value: item.category.toLowerCase() },
    ...item.tags.map((tag) => ({ kind: "tag", value: tag.toLowerCase() })),
    // 📌 ライセンス・版・ポート名は「すべて」のときだけ対象にする。
    { kind: "other", value: item.license.toLowerCase() },
    { kind: "other", value: item.version.toLowerCase() },
    ...[...item.inputs, ...item.outputs].map((port) => ({
      kind: "other",
      value: port.name.toLowerCase(),
    })),
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🏪 同梱＋外部を統合して検索する。外部取得が失敗しても例外にしない。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// カテゴリ・タグ集計と全件数は絞り込み前の全件から数え、
// 画面の選択肢が絞り込みで消えないようにする。
export async function searchMarketplace(
  query: MarketplaceListQuery = {},
): Promise<MarketplaceResponse> {
  const external = await loadExternalCatalog();
  const all = [...bundledModules(), ...external.modules];
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const wantedTags = (query.tags || []).map((tag) => tag.toLowerCase());
  const excludedTags = (query.excludeTags || []).map((tag) =>
    tag.toLowerCase(),
  );
  const requiredCount = (item: MarketplaceModule) =>
    item.inputs.filter((port) => port.required).length;
  // 🔤 文字数はコードポイント数で数える。
  const textLength = (value: string) => [...value].length;
  // 🧩 複合区分は同梱・追加できるものを先に並べる。
  const profileOf = (item: MarketplaceModule): MarketplaceProfile =>
    item.source === "bundled"
      ? item.available
        ? "bundled-available"
        : "bundled-unavailable"
      : item.available
        ? "external-available"
        : "external-unavailable";
  const profileRank = (item: MarketplaceModule) =>
    [
      "bundled-available",
      "bundled-unavailable",
      "external-available",
      "external-unavailable",
    ].indexOf(profileOf(item));
  const optionalCount = (item: MarketplaceModule) =>
    item.inputs.filter((port) => !port.required).length;
  const portsOfType = (item: MarketplaceModule, type: "text" | "json") =>
    [...item.inputs, ...item.outputs].filter((port) => port.type === type)
      .length;
  const longestTag = (item: MarketplaceModule) =>
    Math.max(0, ...item.tags.map((tag) => textLength(tag)));
  // 🧩 入出力の形区分は入力複数・出力複数を先に並べる。
  const shapeOf = (item: MarketplaceModule): MarketplaceShape => {
    const bucket = (count: number) =>
      count === 0 ? "none" : count === 1 ? "single" : "multi";
    return `${bucket(item.inputs.length)}-${bucket(item.outputs.length)}` as MarketplaceShape;
  };
  const shapeRank = (item: MarketplaceModule) =>
    [
      "multi-multi",
      "multi-single",
      "multi-none",
      "single-multi",
      "single-single",
      "single-none",
      "none-multi",
      "none-single",
      "none-none",
    ].indexOf(shapeOf(item));
  const totalPortNameLength = (item: MarketplaceModule) =>
    [...item.inputs, ...item.outputs].reduce(
      (sum, port) => sum + textLength(port.name),
      0,
    );
  const totalPortDescriptionLength = (item: MarketplaceModule) =>
    [...item.inputs, ...item.outputs].reduce(
      (sum, port) => sum + textLength(port.description),
      0,
    );
  const longestPortDescriptionLength = (item: MarketplaceModule) =>
    Math.max(
      0,
      ...[...item.inputs, ...item.outputs].map((port) =>
        textLength(port.description),
      ),
    );
  // 🧩 詳細区分は同梱・追加できる・タグありを先に並べる。
  const detailOf = (item: MarketplaceModule): MarketplaceDetailCategory =>
    `${item.source}-${item.available ? "available" : "unavailable"}-${
      item.tags.length > 0 ? "tagged" : "untagged"
    }` as MarketplaceDetailCategory;
  const detailRank = (item: MarketplaceModule) =>
    [
      "bundled-available-tagged",
      "bundled-available-untagged",
      "bundled-unavailable-tagged",
      "bundled-unavailable-untagged",
      "external-available-tagged",
      "external-available-untagged",
      "external-unavailable-tagged",
      "external-unavailable-untagged",
    ].indexOf(detailOf(item));
  // 🔤 合計は名前・説明・ID の合計、最長項目はそのうち最長。
  const totalLength = (item: MarketplaceModule) =>
    textLength(item.name) + textLength(item.description) + textLength(item.id);
  const longestLength = (item: MarketplaceModule) =>
    Math.max(
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    );
  // 🧩 拡張区分と、ID区分数・最短項目。
  const extendedOf = (item: MarketplaceModule): MarketplaceExtendedCategory =>
    `${detailOf(item)}-${item.moduleId ? "linked" : "unlinked"}` as MarketplaceExtendedCategory;
  const extendedCategoryValues = [
      "bundled-available-tagged-linked",
      "bundled-available-tagged-unlinked",
      "bundled-available-untagged-linked",
      "bundled-available-untagged-unlinked",
      "bundled-unavailable-tagged-linked",
      "bundled-unavailable-tagged-unlinked",
      "bundled-unavailable-untagged-linked",
      "bundled-unavailable-untagged-unlinked",
      "external-available-tagged-linked",
      "external-available-tagged-unlinked",
      "external-available-untagged-linked",
      "external-available-untagged-unlinked",
      "external-unavailable-tagged-linked",
      "external-unavailable-tagged-unlinked",
      "external-unavailable-untagged-linked",
      "external-unavailable-untagged-unlinked",
    ] as const;
  const extendedRank = (item: MarketplaceModule) =>
    extendedCategoryValues.indexOf(extendedOf(item));
  // 🧩 全区分は拡張区分の順に名前の空白ありを空白なしより先に並べる。
  const fullCategoryValues = extendedCategoryValues.flatMap((extended) => [
    `${extended}-spaced`,
    `${extended}-compact`,
  ]) as readonly MarketplaceFullCategory[];
  const fullOf = (item: MarketplaceModule): MarketplaceFullCategory =>
    `${extendedOf(item)}-${/\s/.test(item.name) ? "spaced" : "compact"}` as MarketplaceFullCategory;
  const fullRank = (item: MarketplaceModule) =>
    fullCategoryValues.indexOf(fullOf(item));
  const idSegments = (item: MarketplaceModule) => item.id.split(".").length;
  const idFirstSegmentLength = (item: MarketplaceModule) =>
    textLength(item.id.split(".")[0] ?? "");
  const idLastSegmentLength = (item: MarketplaceModule) =>
    textLength(item.id.split(".").at(-1) ?? "");
  const shortestLength = (item: MarketplaceModule) =>
    Math.min(
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    );
  const lengthSpread = (item: MarketplaceModule) =>
    longestLength(item) - shortestLength(item);
  // 🧩 完全区分は全区分の順に説明の空白ありを空白なしより先に並べる。
  const completeCategoryValues = fullCategoryValues.flatMap((full) => [
    `${full}-description-spaced`,
    `${full}-description-compact`,
  ]) as readonly MarketplaceCompleteCategory[];
  const completeOf = (item: MarketplaceModule): MarketplaceCompleteCategory =>
    `${fullOf(item)}-description-${/\s/.test(item.description) ? "spaced" : "compact"}` as MarketplaceCompleteCategory;
  const completeRank = (item: MarketplaceModule) =>
    completeCategoryValues.indexOf(completeOf(item));
  const categoryLength = (item: MarketplaceModule) => textLength(item.category);
  const versionLength = (item: MarketplaceModule) => textLength(item.version);
  // 🔤 中央値項目は名前・説明・ID の真ん中の文字数、単語数は空白区切り。
  const medianLength = (item: MarketplaceModule) =>
    [
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    ].sort((a, b) => a - b)[1];
  const wordCount = (value: string) =>
    value.trim() === "" ? 0 : value.trim().split(/\s+/).length;
  const nameWords = (item: MarketplaceModule) => wordCount(item.name);
  const descriptionWords = (item: MarketplaceModule) => wordCount(item.description);
  const modules = all.filter((item) => {
    if (query.category && item.category !== query.category) return false;
    if (query.excludeCategory && item.category === query.excludeCategory)
      return false;
    if (query.source && item.source !== query.source) return false;
    if (query.excludeSource && item.source === query.excludeSource)
      return false;
    if (query.version && item.version !== query.version) return false;
    if (query.excludeVersion && item.version === query.excludeVersion)
      return false;
    if (
      query.hasModuleId !== undefined &&
      Boolean(item.moduleId) !== query.hasModuleId
    )
      return false;
    if (
      query.hasRequiredInput !== undefined &&
      requiredCount(item) > 0 !== query.hasRequiredInput
    )
      return false;
    if (query.minInputs !== undefined && item.inputs.length < query.minInputs)
      return false;
    if (query.maxInputs !== undefined && item.inputs.length > query.maxInputs)
      return false;
    if (
      query.minOutputs !== undefined &&
      item.outputs.length < query.minOutputs
    )
      return false;
    if (
      query.maxOutputs !== undefined &&
      item.outputs.length > query.maxOutputs
    )
      return false;
    if (
      query.minRequiredInputs !== undefined &&
      requiredCount(item) < query.minRequiredInputs
    )
      return false;
    if (
      query.maxRequiredInputs !== undefined &&
      requiredCount(item) > query.maxRequiredInputs
    )
      return false;
    if (
      query.minNameLength !== undefined &&
      textLength(item.name) < query.minNameLength
    )
      return false;
    if (
      query.maxNameLength !== undefined &&
      textLength(item.name) > query.maxNameLength
    )
      return false;
    if (
      query.minDescriptionLength !== undefined &&
      textLength(item.description) < query.minDescriptionLength
    )
      return false;
    if (
      query.maxDescriptionLength !== undefined &&
      textLength(item.description) > query.maxDescriptionLength
    )
      return false;
    if (query.available !== undefined && item.available !== query.available)
      return false;
    if (query.author && item.author !== query.author) return false;
    if (query.excludeAuthor && item.author === query.excludeAuthor)
      return false;
    if (query.license && item.license !== query.license) return false;
    if (query.excludeLicense && item.license === query.excludeLicense)
      return false;
    if (query.minTags !== undefined && item.tags.length < query.minTags)
      return false;
    if (query.maxTags !== undefined && item.tags.length > query.maxTags)
      return false;
    const ports = item.inputs.length + item.outputs.length;
    if (query.minPorts !== undefined && ports < query.minPorts) return false;
    if (query.maxPorts !== undefined && ports > query.maxPorts) return false;
    if (
      query.hasTags !== undefined &&
      item.tags.length > 0 !== query.hasTags
    )
      return false;
    if (query.profile && profileOf(item) !== query.profile) return false;
    if (query.excludeProfile && profileOf(item) === query.excludeProfile)
      return false;
    if (
      query.minIdLength !== undefined &&
      textLength(item.id) < query.minIdLength
    )
      return false;
    if (
      query.maxIdLength !== undefined &&
      textLength(item.id) > query.maxIdLength
    )
      return false;
    if (
      query.minAuthorLength !== undefined &&
      textLength(item.author) < query.minAuthorLength
    )
      return false;
    if (
      query.maxAuthorLength !== undefined &&
      textLength(item.author) > query.maxAuthorLength
    )
      return false;
    if (
      query.minLongestTagLength !== undefined &&
      longestTag(item) < query.minLongestTagLength
    )
      return false;
    if (
      query.maxLongestTagLength !== undefined &&
      longestTag(item) > query.maxLongestTagLength
    )
      return false;
    if (
      query.minOptionalInputs !== undefined &&
      optionalCount(item) < query.minOptionalInputs
    )
      return false;
    if (
      query.maxOptionalInputs !== undefined &&
      optionalCount(item) > query.maxOptionalInputs
    )
      return false;
    if (
      query.minTextPorts !== undefined &&
      portsOfType(item, "text") < query.minTextPorts
    )
      return false;
    if (
      query.maxTextPorts !== undefined &&
      portsOfType(item, "text") > query.maxTextPorts
    )
      return false;
    if (
      query.minJsonPorts !== undefined &&
      portsOfType(item, "json") < query.minJsonPorts
    )
      return false;
    if (
      query.maxJsonPorts !== undefined &&
      portsOfType(item, "json") > query.maxJsonPorts
    )
      return false;
    if (query.shape && shapeOf(item) !== query.shape) return false;
    if (query.excludeShape && shapeOf(item) === query.excludeShape)
      return false;
    if (
      query.minTotalPortNameLength !== undefined &&
      totalPortNameLength(item) < query.minTotalPortNameLength
    )
      return false;
    if (
      query.maxTotalPortNameLength !== undefined &&
      totalPortNameLength(item) > query.maxTotalPortNameLength
    )
      return false;
    if (
      query.minTotalPortDescriptionLength !== undefined &&
      totalPortDescriptionLength(item) < query.minTotalPortDescriptionLength
    )
      return false;
    if (
      query.maxTotalPortDescriptionLength !== undefined &&
      totalPortDescriptionLength(item) > query.maxTotalPortDescriptionLength
    )
      return false;
    if (
      query.minLongestPortDescriptionLength !== undefined &&
      longestPortDescriptionLength(item) <
        query.minLongestPortDescriptionLength
    )
      return false;
    if (
      query.maxLongestPortDescriptionLength !== undefined &&
      longestPortDescriptionLength(item) >
        query.maxLongestPortDescriptionLength
    )
      return false;
    if (query.detailCategory && detailOf(item) !== query.detailCategory)
      return false;
    if (
      query.excludeDetailCategory &&
      detailOf(item) === query.excludeDetailCategory
    )
      return false;
    if (
      query.minTotalLength !== undefined &&
      totalLength(item) < query.minTotalLength
    )
      return false;
    if (
      query.maxTotalLength !== undefined &&
      totalLength(item) > query.maxTotalLength
    )
      return false;
    if (
      query.minLongestLength !== undefined &&
      longestLength(item) < query.minLongestLength
    )
      return false;
    if (
      query.maxLongestLength !== undefined &&
      longestLength(item) > query.maxLongestLength
    )
      return false;
    if (query.extendedCategory && extendedOf(item) !== query.extendedCategory)
      return false;
    if (
      query.excludeExtendedCategory &&
      extendedOf(item) === query.excludeExtendedCategory
    )
      return false;
    if (query.idSegments !== undefined && idSegments(item) !== query.idSegments)
      return false;
    if (
      query.excludeIdSegments !== undefined &&
      idSegments(item) === query.excludeIdSegments
    )
      return false;
    if (
      query.minShortestLength !== undefined &&
      shortestLength(item) < query.minShortestLength
    )
      return false;
    if (
      query.maxShortestLength !== undefined &&
      shortestLength(item) > query.maxShortestLength
    )
      return false;
    if (query.fullCategory && fullOf(item) !== query.fullCategory)
      return false;
    if (
      query.excludeFullCategory &&
      fullOf(item) === query.excludeFullCategory
    )
      return false;
    if (
      query.idFirstSegmentLength !== undefined &&
      idFirstSegmentLength(item) !== query.idFirstSegmentLength
    )
      return false;
    if (
      query.excludeIdFirstSegmentLength !== undefined &&
      idFirstSegmentLength(item) === query.excludeIdFirstSegmentLength
    )
      return false;
    if (
      query.idLastSegmentLength !== undefined &&
      idLastSegmentLength(item) !== query.idLastSegmentLength
    )
      return false;
    if (
      query.excludeIdLastSegmentLength !== undefined &&
      idLastSegmentLength(item) === query.excludeIdLastSegmentLength
    )
      return false;
    if (
      query.minLengthSpread !== undefined &&
      lengthSpread(item) < query.minLengthSpread
    )
      return false;
    if (
      query.maxLengthSpread !== undefined &&
      lengthSpread(item) > query.maxLengthSpread
    )
      return false;
    if (query.completeCategory && completeOf(item) !== query.completeCategory)
      return false;
    if (
      query.excludeCompleteCategory &&
      completeOf(item) === query.excludeCompleteCategory
    )
      return false;
    if (
      query.categoryLength !== undefined &&
      categoryLength(item) !== query.categoryLength
    )
      return false;
    if (
      query.excludeCategoryLength !== undefined &&
      categoryLength(item) === query.excludeCategoryLength
    )
      return false;
    if (
      query.versionLength !== undefined &&
      versionLength(item) !== query.versionLength
    )
      return false;
    if (
      query.excludeVersionLength !== undefined &&
      versionLength(item) === query.excludeVersionLength
    )
      return false;
    if (
      query.minMedianLength !== undefined &&
      medianLength(item) < query.minMedianLength
    )
      return false;
    if (
      query.maxMedianLength !== undefined &&
      medianLength(item) > query.maxMedianLength
    )
      return false;
    if (query.minNameWords !== undefined && nameWords(item) < query.minNameWords)
      return false;
    if (query.maxNameWords !== undefined && nameWords(item) > query.maxNameWords)
      return false;
    if (
      query.minDescriptionWords !== undefined &&
      descriptionWords(item) < query.minDescriptionWords
    )
      return false;
    if (
      query.maxDescriptionWords !== undefined &&
      descriptionWords(item) > query.maxDescriptionWords
    )
      return false;
    const owned = new Set(item.tags.map((tag) => tag.toLowerCase()));
    if (!wantedTags.every((tag) => owned.has(tag))) return false;
    if (excludedTags.some((tag) => owned.has(tag))) return false;
    if (terms.length === 0) return true;
    return keywordTermsMatch(marketplaceSearchFields(item, match), terms);
  });
  // ↕️ 既定はカタログ順（同梱→外部）のまま。名前順は ID で安定させる。
  // 関連度順は名前・ID・タグ・作者・カテゴリ・説明の順に一致を重く数え、
  // 同点はカタログ順で安定させる。
  const catalogOrder = new Map(
    all.map((item, index) => [`${item.source}:${item.id}`, index]),
  );
  const byCatalog = (a: MarketplaceModule, b: MarketplaceModule) =>
    (catalogOrder.get(`${a.source}:${a.id}`) ?? 0) -
    (catalogOrder.get(`${b.source}:${b.id}`) ?? 0);
  const tie = (a: MarketplaceModule, b: MarketplaceModule) =>
    a.name.localeCompare(b.name, "ja") || a.id.localeCompare(b.id);
  if (query.sort === "relevance") {
    const weights = {
      name: 40,
      id: 25,
      tag: 20,
      author: 15,
      category: 15,
      description: 10,
      other: 5,
    };
    modules.sort(
      (a, b) =>
        keywordRelevanceScore(
          marketplaceSearchFields(b, match),
          terms,
          weights,
        ) -
          keywordRelevanceScore(
            marketplaceSearchFields(a, match),
            terms,
            weights,
          ) || byCatalog(a, b),
    );
  } else if (query.sort === "name-asc" || query.sort === "name-desc") {
    const direction = query.sort === "name-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction *
        (a.name.localeCompare(b.name, "ja") || a.id.localeCompare(b.id)),
    );
  } else if (query.sort === "category") {
    modules.sort(
      (a, b) => a.category.localeCompare(b.category) || tie(a, b),
    );
  } else if (query.sort === "id-asc" || query.sort === "id-desc") {
    const direction = query.sort === "id-asc" ? 1 : -1;
    modules.sort((a, b) => direction * a.id.localeCompare(b.id));
  } else if (query.sort === "author-asc" || query.sort === "author-desc") {
    const direction = query.sort === "author-asc" ? 1 : -1;
    modules.sort(
      (a, b) => direction * a.author.localeCompare(b.author) || tie(a, b),
    );
  } else if (query.sort === "tags-asc" || query.sort === "tags-desc") {
    const direction = query.sort === "tags-asc" ? 1 : -1;
    modules.sort(
      (a, b) => direction * (a.tags.length - b.tags.length) || tie(a, b),
    );
  } else if (query.sort === "ports-asc" || query.sort === "ports-desc") {
    const direction = query.sort === "ports-asc" ? 1 : -1;
    const ports = (item: MarketplaceModule) =>
      item.inputs.length + item.outputs.length;
    modules.sort((a, b) => direction * (ports(a) - ports(b)) || tie(a, b));
  } else if (query.sort === "category-desc") {
    modules.sort(
      (a, b) => b.category.localeCompare(a.category) || tie(a, b),
    );
  } else if (query.sort === "license-asc" || query.sort === "license-desc") {
    const direction = query.sort === "license-asc" ? 1 : -1;
    modules.sort(
      (a, b) => direction * a.license.localeCompare(b.license) || tie(a, b),
    );
  } else if (query.sort === "version-asc" || query.sort === "version-desc") {
    const direction = query.sort === "version-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction *
          a.version.localeCompare(b.version, undefined, { numeric: true }) ||
        tie(a, b),
    );
  } else if (
    query.sort === "inputs-asc" ||
    query.sort === "inputs-desc" ||
    query.sort === "outputs-asc" ||
    query.sort === "outputs-desc" ||
    query.sort === "name-length-asc" ||
    query.sort === "name-length-desc" ||
    query.sort === "description-length-asc" ||
    query.sort === "description-length-desc" ||
    query.sort === "required-inputs-asc" ||
    query.sort === "required-inputs-desc"
  ) {
    const direction = query.sort.endsWith("-asc") ? 1 : -1;
    const measure = (item: MarketplaceModule) =>
      query.sort?.startsWith("inputs-")
        ? item.inputs.length
        : query.sort?.startsWith("outputs-")
          ? item.outputs.length
          : query.sort?.startsWith("name-length")
            ? textLength(item.name)
            : query.sort?.startsWith("description-length")
              ? textLength(item.description)
              : requiredCount(item);
    modules.sort(
      (a, b) => direction * (measure(a) - measure(b)) || tie(a, b),
    );
  } else if (
    query.sort === "available-first" ||
    query.sort === "unavailable-first" ||
    query.sort === "bundled-first" ||
    query.sort === "external-first" ||
    query.sort === "linked-first" ||
    query.sort === "unlinked-first"
  ) {
    const preferred = (item: MarketplaceModule) =>
      query.sort === "available-first"
        ? item.available
        : query.sort === "unavailable-first"
          ? !item.available
          : query.sort === "bundled-first"
            ? item.source === "bundled"
            : query.sort === "external-first"
              ? item.source === "external"
              : query.sort === "linked-first"
                ? Boolean(item.moduleId)
                : !item.moduleId;
    modules.sort(
      (a, b) =>
        Number(preferred(b)) - Number(preferred(a)) || tie(a, b),
    );
  }
  if (query.sort === "profile" || query.sort === "profile-desc") {
    const direction = query.sort === "profile" ? 1 : -1;
    modules.sort(
      (a, b) => direction * (profileRank(a) - profileRank(b)) || tie(a, b),
    );
  } else if (
    query.sort === "id-length-asc" ||
    query.sort === "id-length-desc" ||
    query.sort === "author-length-asc" ||
    query.sort === "author-length-desc" ||
    query.sort === "longest-tag-asc" ||
    query.sort === "longest-tag-desc" ||
    query.sort === "optional-inputs-asc" ||
    query.sort === "optional-inputs-desc" ||
    query.sort === "text-ports-asc" ||
    query.sort === "text-ports-desc" ||
    query.sort === "json-ports-asc" ||
    query.sort === "json-ports-desc" ||
    query.sort === "total-port-name-asc" ||
    query.sort === "total-port-name-desc" ||
    query.sort === "total-port-description-asc" ||
    query.sort === "total-port-description-desc" ||
    query.sort === "longest-port-description-asc" ||
    query.sort === "longest-port-description-desc" ||
    query.sort === "total-length-asc" ||
    query.sort === "total-length-desc" ||
    query.sort === "longest-length-asc" ||
    query.sort === "longest-length-desc" ||
    query.sort === "id-segments-asc" ||
    query.sort === "id-segments-desc" ||
    query.sort === "shortest-length-asc" ||
    query.sort === "shortest-length-desc" ||
    query.sort === "id-first-segment-length-asc" ||
    query.sort === "id-first-segment-length-desc" ||
    query.sort === "id-last-segment-length-asc" ||
    query.sort === "id-last-segment-length-desc" ||
    query.sort === "length-spread-asc" ||
    query.sort === "length-spread-desc" ||
    query.sort === "category-length-asc" ||
    query.sort === "category-length-desc" ||
    query.sort === "version-length-asc" ||
    query.sort === "version-length-desc" ||
    query.sort === "median-length-asc" ||
    query.sort === "median-length-desc" ||
    query.sort === "name-words-asc" ||
    query.sort === "name-words-desc" ||
    query.sort === "description-words-asc" ||
    query.sort === "description-words-desc"
  ) {
    const direction = query.sort.endsWith("-asc") ? 1 : -1;
    const measure = (item: MarketplaceModule) =>
      query.sort?.startsWith("id-length")
        ? textLength(item.id)
        : query.sort?.startsWith("author-length")
          ? textLength(item.author)
          : query.sort?.startsWith("longest-tag")
            ? longestTag(item)
            : query.sort?.startsWith("optional-inputs")
              ? optionalCount(item)
              : query.sort?.startsWith("text-ports")
                ? portsOfType(item, "text")
                : query.sort?.startsWith("json-ports")
                  ? portsOfType(item, "json")
                  : query.sort?.startsWith("total-port-name")
                    ? totalPortNameLength(item)
                    : query.sort?.startsWith("total-port-description")
                      ? totalPortDescriptionLength(item)
                      : query.sort?.startsWith("total-length")
                      ? totalLength(item)
                      : query.sort?.startsWith("longest-length")
                        ? longestLength(item)
                        : query.sort?.startsWith("id-segments")
                          ? idSegments(item)
                          : query.sort?.startsWith("shortest-length")
                            ? shortestLength(item)
                            : query.sort?.startsWith(
                                  "id-first-segment-length",
                                )
                              ? idFirstSegmentLength(item)
                              : query.sort?.startsWith(
                                    "id-last-segment-length",
                                  )
                                ? idLastSegmentLength(item)
                                : query.sort?.startsWith("length-spread")
                                  ? lengthSpread(item)
                            : query.sort?.startsWith("category-length")
                              ? categoryLength(item)
                            : query.sort?.startsWith("version-length")
                              ? versionLength(item)
                            : query.sort?.startsWith("median-length")
                              ? medianLength(item)
                            : query.sort?.startsWith("name-words")
                              ? nameWords(item)
                            : query.sort?.startsWith("description-words")
                              ? descriptionWords(item)
                            : longestPortDescriptionLength(item);
    modules.sort(
      (a, b) => direction * (measure(a) - measure(b)) || tie(a, b),
    );
  }
  if (query.sort === "shape" || query.sort === "shape-desc") {
    const direction = query.sort === "shape" ? 1 : -1;
    modules.sort(
      (a, b) => direction * (shapeRank(a) - shapeRank(b)) || tie(a, b),
    );
  }
  if (
    query.sort === "detail-category" ||
    query.sort === "detail-category-desc"
  ) {
    const direction = query.sort === "detail-category" ? 1 : -1;
    modules.sort(
      (a, b) => direction * (detailRank(a) - detailRank(b)) || tie(a, b),
    );
  }
  if (
    query.sort === "extended-category" ||
    query.sort === "extended-category-desc"
  ) {
    const direction = query.sort === "extended-category" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (extendedRank(a) - extendedRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  if (query.sort === "full-category" || query.sort === "full-category-desc") {
    const direction = query.sort === "full-category" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (fullRank(a) - fullRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  if (
    query.sort === "complete-category" ||
    query.sort === "complete-category-desc"
  ) {
    const direction = query.sort === "complete-category" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (completeRank(a) - completeRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  const categoryCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  const authorCounts = new Map<string, number>();
  const licenseCounts = new Map<string, number>();
  const versionCounts = new Map<string, number>();
  for (const item of all) {
    categoryCounts.set(
      item.category,
      (categoryCounts.get(item.category) || 0) + 1,
    );
    for (const tag of item.tags)
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    authorCounts.set(item.author, (authorCounts.get(item.author) || 0) + 1);
    licenseCounts.set(
      item.license,
      (licenseCounts.get(item.license) || 0) + 1,
    );
    versionCounts.set(item.version, (versionCounts.get(item.version) || 0) + 1);
  }
  return {
    modules,
    catalog: external.status,
    total: modules.length,
    totalAll: all.length,
    categories: [...categoryCounts.entries()]
      .map(([category, count]) => ({
        category: category as MarketplaceModule["category"],
        count,
      }))
      .sort((a, b) => a.category.localeCompare(b.category)),
    tags: [...tagCounts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
    authors: [...authorCounts.entries()]
      .map(([author, count]) => ({ author, count }))
      .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author)),
    licenses: [...licenseCounts.entries()]
      .map(([license, count]) => ({ license, count }))
      .sort((a, b) => b.count - a.count || a.license.localeCompare(b.license)),
    versions: [...versionCounts.entries()]
      .map(([version, count]) => ({ version, count }))
      .sort((a, b) =>
        a.version.localeCompare(b.version, undefined, { numeric: true }),
      ),
    // 🔢 選択肢の件数は絞り込み前の全件から数える。
    counts: {
      source: {
        bundled: all.filter((item) => item.source === "bundled").length,
        external: all.filter((item) => item.source === "external").length,
      },
      available: {
        available: all.filter((item) => item.available).length,
        unavailable: all.filter((item) => !item.available).length,
      },
      tags: {
        with: all.filter((item) => item.tags.length > 0).length,
        without: all.filter((item) => item.tags.length === 0).length,
      },
      linked: {
        with: all.filter((item) => item.moduleId).length,
        without: all.filter((item) => !item.moduleId).length,
      },
      profiles: {
        bundledAvailable: all.filter(
          (item) => profileOf(item) === "bundled-available",
        ).length,
        bundledUnavailable: all.filter(
          (item) => profileOf(item) === "bundled-unavailable",
        ).length,
        externalAvailable: all.filter(
          (item) => profileOf(item) === "external-available",
        ).length,
        externalUnavailable: all.filter(
          (item) => profileOf(item) === "external-unavailable",
        ).length,
      },
      requiredInput: {
        with: all.filter((item) => requiredCount(item) > 0).length,
        without: all.filter((item) => requiredCount(item) === 0).length,
      },
      detailCategories: {
        bundledAvailableTagged: all.filter((item) => detailOf(item) === "bundled-available-tagged").length,
        bundledAvailableUntagged: all.filter((item) => detailOf(item) === "bundled-available-untagged").length,
        bundledUnavailableTagged: all.filter((item) => detailOf(item) === "bundled-unavailable-tagged").length,
        bundledUnavailableUntagged: all.filter((item) => detailOf(item) === "bundled-unavailable-untagged").length,
        externalAvailableTagged: all.filter((item) => detailOf(item) === "external-available-tagged").length,
        externalAvailableUntagged: all.filter((item) => detailOf(item) === "external-available-untagged").length,
        externalUnavailableTagged: all.filter((item) => detailOf(item) === "external-unavailable-tagged").length,
        externalUnavailableUntagged: all.filter((item) => detailOf(item) === "external-unavailable-untagged").length,
      },
      extendedCategories: [
        { value: "bundled-available-tagged-linked", count: all.filter((item) => extendedOf(item) === "bundled-available-tagged-linked").length },
        { value: "bundled-available-tagged-unlinked", count: all.filter((item) => extendedOf(item) === "bundled-available-tagged-unlinked").length },
        { value: "bundled-available-untagged-linked", count: all.filter((item) => extendedOf(item) === "bundled-available-untagged-linked").length },
        { value: "bundled-available-untagged-unlinked", count: all.filter((item) => extendedOf(item) === "bundled-available-untagged-unlinked").length },
        { value: "bundled-unavailable-tagged-linked", count: all.filter((item) => extendedOf(item) === "bundled-unavailable-tagged-linked").length },
        { value: "bundled-unavailable-tagged-unlinked", count: all.filter((item) => extendedOf(item) === "bundled-unavailable-tagged-unlinked").length },
        { value: "bundled-unavailable-untagged-linked", count: all.filter((item) => extendedOf(item) === "bundled-unavailable-untagged-linked").length },
        { value: "bundled-unavailable-untagged-unlinked", count: all.filter((item) => extendedOf(item) === "bundled-unavailable-untagged-unlinked").length },
        { value: "external-available-tagged-linked", count: all.filter((item) => extendedOf(item) === "external-available-tagged-linked").length },
        { value: "external-available-tagged-unlinked", count: all.filter((item) => extendedOf(item) === "external-available-tagged-unlinked").length },
        { value: "external-available-untagged-linked", count: all.filter((item) => extendedOf(item) === "external-available-untagged-linked").length },
        { value: "external-available-untagged-unlinked", count: all.filter((item) => extendedOf(item) === "external-available-untagged-unlinked").length },
        { value: "external-unavailable-tagged-linked", count: all.filter((item) => extendedOf(item) === "external-unavailable-tagged-linked").length },
        { value: "external-unavailable-tagged-unlinked", count: all.filter((item) => extendedOf(item) === "external-unavailable-tagged-unlinked").length },
        { value: "external-unavailable-untagged-linked", count: all.filter((item) => extendedOf(item) === "external-unavailable-untagged-linked").length },
        { value: "external-unavailable-untagged-unlinked", count: all.filter((item) => extendedOf(item) === "external-unavailable-untagged-unlinked").length },
      ],
      idSegments: [...new Set(all.map(idSegments))]
        .sort((a, b) => a - b)
        .map((segments) => ({
          segments,
          count: all.filter((item) => idSegments(item) === segments).length,
        })),
      fullCategories: fullCategoryValues.map((value) => ({
        value,
        count: all.filter((item) => fullOf(item) === value).length,
      })),
      idSegmentLengths: {
        first: [...new Set(all.map(idFirstSegmentLength))]
          .sort((a, b) => a - b)
          .map((length) => ({
            length,
            count: all.filter(
              (item) => idFirstSegmentLength(item) === length,
            ).length,
          })),
        last: [...new Set(all.map(idLastSegmentLength))]
          .sort((a, b) => a - b)
          .map((length) => ({
            length,
            count: all.filter(
              (item) => idLastSegmentLength(item) === length,
            ).length,
          })),
      },
      completeCategories: completeCategoryValues.map((value) => ({
        value,
        count: all.filter((item) => completeOf(item) === value).length,
      })),
      categoryLengths: [...new Set(all.map(categoryLength))]
        .sort((a, b) => a - b)
        .map((length) => ({
          length,
          count: all.filter((item) => categoryLength(item) === length).length,
        })),
      versionLengths: [...new Set(all.map(versionLength))]
        .sort((a, b) => a - b)
        .map((length) => ({
          length,
          count: all.filter((item) => versionLength(item) === length).length,
        })),
      shapes: {
        multiMulti: all.filter((item) => shapeOf(item) === "multi-multi").length,
        multiSingle: all.filter((item) => shapeOf(item) === "multi-single").length,
        multiNone: all.filter((item) => shapeOf(item) === "multi-none").length,
        singleMulti: all.filter((item) => shapeOf(item) === "single-multi").length,
        singleSingle: all.filter((item) => shapeOf(item) === "single-single").length,
        singleNone: all.filter((item) => shapeOf(item) === "single-none").length,
        noneMulti: all.filter((item) => shapeOf(item) === "none-multi").length,
        noneSingle: all.filter((item) => shapeOf(item) === "none-single").length,
        noneNone: all.filter((item) => shapeOf(item) === "none-none").length,
      },
    },
  };
}
